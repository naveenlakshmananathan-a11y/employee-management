import express from 'express';
import db from '../database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Retrieve all goals (Owner/Admin sees all; Team Lead sees all; Employee sees their own + team goals)
router.get('/', authenticateToken, (req, res) => {
  const isOwner = req.user.role === 'Owner';
  const isLead = req.user.role === 'Team Lead';

  let query = `
    SELECT g.*, 
           u.name as user_name, u.email as user_email, 
           t.name as team_name
    FROM goals g
    LEFT JOIN users u ON g.user_id = u.id
    LEFT JOIN teams t ON g.team_id = t.id
  `;
  const params = [];

  if (!isOwner && !isLead) {
    // Regular employee sees only their individual goals and their team goals
    query += ` WHERE g.user_id = ? OR (g.team_id = ? AND g.type = 'team')`;
    params.push(req.user.id, req.user.team_id || -1);
  }

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(rows);
  });
});

// Create a goal (Owner/Admin only)
router.post('/', authenticateToken, (req, res) => {
  if (req.user.role !== 'Owner') {
    return res.status(403).json({ error: 'Only Owner/Admin can create goals' });
  }

  const { title, description, type, team_id, user_id, start_date, deadline } = req.body;

  if (!title || !type || !start_date || !deadline) {
    return res.status(400).json({ error: 'Title, type, start_date, and deadline are required' });
  }

  if (type === 'team' && !team_id) {
    return res.status(400).json({ error: 'Team ID is required for team goals' });
  }

  if (type === 'individual' && !user_id) {
    return res.status(400).json({ error: 'User ID is required for individual goals' });
  }

  const targetTeamId = team_id ? parseInt(team_id, 10) : null;
  const targetUserId = user_id ? parseInt(user_id, 10) : null;

  const query = `
    INSERT INTO goals (title, description, type, team_id, user_id, start_date, deadline, completion_percentage, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'Pending')
  `;

  db.run(
    query,
    [title.trim(), description ? description.trim() : '', type, targetTeamId, targetUserId, start_date, deadline],
    function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Database error creating goal' });
      }
      res.status(201).json({
        id: this.lastID,
        title,
        description,
        type,
        team_id: targetTeamId,
        user_id: targetUserId,
        start_date,
        deadline,
        completion_percentage: 0,
        status: 'Pending'
      });
    }
  );
});

// Update Goal Progress (Owner, Team Lead for their team, or Employee for their individual goal)
router.put('/:id', authenticateToken, (req, res) => {
  const goalId = req.params.id;
  const { completion_percentage } = req.body;

  if (completion_percentage === undefined || completion_percentage === null) {
    return res.status(400).json({ error: 'completion_percentage is required' });
  }

  const pct = parseInt(completion_percentage, 10);
  if (isNaN(pct) || pct < 0 || pct > 100) {
    return res.status(400).json({ error: 'completion_percentage must be an integer between 0 and 100' });
  }

  // Find goal first to check permissions
  db.get(`SELECT * FROM goals WHERE id = ?`, [goalId], (err, goal) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (!goal) {
      return res.status(404).json({ error: 'Goal not found' });
    }

    // Permission check
    const isOwner = req.user.role === 'Owner';
    const isLeadOfThisTeam = req.user.role === 'Team Lead' && req.user.team_id === goal.team_id;
    const isThisEmployee = req.user.role === 'Employee' && goal.user_id === req.user.id;
    // Team lead can also update progress of individual members of their team
    let isLeadOfThisEmployee = false;

    const performUpdate = () => {
      let status = 'In Progress';
      if (pct === 0) status = 'Pending';
      if (pct === 100) status = 'Completed';

      db.run(
        `UPDATE goals 
         SET completion_percentage = ?, status = ? 
         WHERE id = ?`,
        [pct, status, goalId],
        function (err) {
          if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Database error updating goal' });
          }
          res.json({
            message: 'Goal updated successfully',
            goal: { ...goal, completion_percentage: pct, status }
          });
        }
      );
    };

    if (isOwner || isLeadOfThisTeam || isThisEmployee) {
      performUpdate();
    } else if (req.user.role === 'Team Lead' && goal.user_id) {
      // Check if the individual goal belongs to a member of the lead's team
      db.get(`SELECT team_id FROM users WHERE id = ?`, [goal.user_id], (err, user) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ error: 'Database error' });
        }
        if (user && user.team_id === req.user.team_id) {
          performUpdate();
        } else {
          return res.status(403).json({ error: 'Forbidden: You do not have permission to update this goal' });
        }
      });
    } else {
      return res.status(403).json({ error: 'Forbidden: You do not have permission to update this goal' });
    }
  });
});

// Delete a goal (Owner only)
router.delete('/:id', authenticateToken, (req, res) => {
  if (req.user.role !== 'Owner') {
    return res.status(403).json({ error: 'Only Owner/Admin can delete goals' });
  }

  const goalId = req.params.id;

  db.run(`DELETE FROM goals WHERE id = ?`, [goalId], function (err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ message: 'Goal deleted successfully' });
  });
});

export default router;
