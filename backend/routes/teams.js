import express from 'express';
import db from '../database.js';
import { authenticateToken, isOwner } from '../middleware/auth.js';

const router = express.Router();

// Get all teams and their members
router.get('/', authenticateToken, (req, res) => {
  const query = `
    SELECT t.id as team_id, t.name as team_name,
           u.id as user_id, u.name as user_name, u.email as user_email, u.role as user_role
    FROM teams t
    LEFT JOIN users u ON u.team_id = t.id
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }

    // Process rows into grouped team objects
    const teamsMap = {};
    rows.forEach((row) => {
      if (!teamsMap[row.team_id]) {
        teamsMap[row.team_id] = {
          id: row.team_id,
          name: row.team_name,
          members: []
        };
      }
      if (row.user_id) {
        teamsMap[row.team_id].members.push({
          id: row.user_id,
          name: row.user_name,
          email: row.user_email,
          role: row.user_role
        });
      }
    });

    res.json(Object.values(teamsMap));
  });
});

// Create a new team (Owner only)
router.post('/', authenticateToken, isOwner, (req, res) => {
  const { name } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Team name is required' });
  }

  const query = `INSERT INTO teams (name) VALUES (?)`;
  db.run(query, [name.trim()], function (err) {
    if (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(400).json({ error: 'A team with this name already exists' });
      }
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.status(201).json({ id: this.lastID, name: name.trim(), members: [] });
  });
});

// Delete a team (Owner only)
router.delete('/:id', authenticateToken, isOwner, (req, res) => {
  const teamId = req.params.id;

  db.run(`DELETE FROM teams WHERE id = ?`, [teamId], function (err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ message: 'Team deleted successfully' });
  });
});

// Update/Assign members to a team (Owner only)
// Payload: { memberIds: [1, 2, 3, 4, 5, 6] }
router.put('/:id/members', authenticateToken, isOwner, (req, res) => {
  const teamId = req.params.id;
  const { memberIds } = req.body;

  if (!Array.isArray(memberIds)) {
    return res.status(400).json({ error: 'memberIds must be an array' });
  }

  if (memberIds.length > 6) {
    return res.status(400).json({ error: 'A team cannot have more than 6 members' });
  }

  // Transaction-like operations
  db.serialize(() => {
    // 1. Verify team exists
    db.get(`SELECT id FROM teams WHERE id = ?`, [teamId], (err, team) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Database error' });
      }
      if (!team) {
        return res.status(404).json({ error: 'Team not found' });
      }

      // 2. Set team_id = NULL for anyone currently on this team
      db.run(`UPDATE users SET team_id = NULL WHERE team_id = ?`, [teamId], (err) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ error: 'Database error' });
        }

        if (memberIds.length === 0) {
          return res.json({ message: 'Team members updated successfully (team is now empty)' });
        }

        // 3. Set team_id = teamId for all userIds in memberIds
        const placeholders = memberIds.map(() => '?').join(',');
        const updateQuery = `UPDATE users SET team_id = ? WHERE id IN (${placeholders})`;

        db.run(updateQuery, [teamId, ...memberIds], function (err) {
          if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Database error' });
          }
          res.json({ message: 'Team members updated successfully', count: this.changes });
        });
      });
    });
  });
});

export default router;
