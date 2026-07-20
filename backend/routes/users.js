import express from 'express';
import bcrypt from 'bcryptjs';
import db from '../database.js';
import { authenticateToken, isOwner } from '../middleware/auth.js';

const router = express.Router();

// Get all users (Authenticated)
router.get('/', authenticateToken, (req, res) => {
  const query = `
    SELECT u.id, u.name, u.email, u.role, u.team_id, t.name as team_name
    FROM users u
    LEFT JOIN teams t ON u.team_id = t.id
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(rows);
  });
});

// Create/Add a new Employee (Owner only)
router.post('/', authenticateToken, isOwner, (req, res) => {
  const { name, email, password, role, team_id } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: 'Name, email, password, and role are required' });
  }

  const targetTeamId = team_id ? parseInt(team_id, 10) : null;

  const proceedToCreate = () => {
    const hashedPassword = bcrypt.hashSync(password, 10);
    const query = `
      INSERT INTO users (name, email, password, role, team_id)
      VALUES (?, ?, ?, ?, ?)
    `;

    db.run(query, [name.trim(), email.trim(), hashedPassword, role, targetTeamId], function (err) {
      if (err) {
        if (err.message.includes('UNIQUE')) {
          return res.status(400).json({ error: 'A user with this email already exists' });
        }
        console.error(err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.status(201).json({
        id: this.lastID,
        name: name.trim(),
        email: email.trim(),
        role,
        team_id: targetTeamId
      });
    });
  };

  // If team_id is provided, validate the 6-member limit
  if (targetTeamId) {
    db.get('SELECT COUNT(*) as count FROM users WHERE team_id = ?', [targetTeamId], (err, row) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Database error checking team limit' });
      }
      if (row && row.count >= 6) {
        return res.status(400).json({ error: 'The selected team already has the maximum of 6 members' });
      }
      proceedToCreate();
    });
  } else {
    proceedToCreate();
  }
});

// Update an Employee (Owner only)
router.put('/:id', authenticateToken, isOwner, (req, res) => {
  const userId = req.params.id;
  const { name, email, role, team_id, password } = req.body;

  if (!name || !email || !role) {
    return res.status(400).json({ error: 'Name, email, and role are required' });
  }

  const targetTeamId = team_id ? parseInt(team_id, 10) : null;

  const proceedToUpdate = () => {
    // Check if we should update password
    if (password && password.trim() !== '') {
      const hashedPassword = bcrypt.hashSync(password, 10);
      const query = `
        UPDATE users 
        SET name = ?, email = ?, role = ?, team_id = ?, password = ?
        WHERE id = ?
      `;
      db.run(query, [name.trim(), email.trim(), role, targetTeamId, hashedPassword, userId], function (err) {
        if (err) {
          if (err.message.includes('UNIQUE')) {
            return res.status(400).json({ error: 'A user with this email already exists' });
          }
          console.error(err);
          return res.status(500).json({ error: 'Database error' });
        }
        res.json({ message: 'User updated successfully' });
      });
    } else {
      const query = `
        UPDATE users 
        SET name = ?, email = ?, role = ?, team_id = ?
        WHERE id = ?
      `;
      db.run(query, [name.trim(), email.trim(), role, targetTeamId, userId], function (err) {
        if (err) {
          if (err.message.includes('UNIQUE')) {
            return res.status(400).json({ error: 'A user with this email already exists' });
          }
          console.error(err);
          return res.status(500).json({ error: 'Database error' });
        }
        res.json({ message: 'User updated successfully' });
      });
    }
  };

  // Validate team assignment changes
  db.get('SELECT team_id FROM users WHERE id = ?', [userId], (err, user) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // If target team is new and not null, verify the 6-member limit
    if (targetTeamId && targetTeamId !== user.team_id) {
      db.get('SELECT COUNT(*) as count FROM users WHERE team_id = ?', [targetTeamId], (err, row) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ error: 'Database error' });
        }
        if (row && row.count >= 6) {
          return res.status(400).json({ error: 'The selected team already has the maximum of 6 members' });
        }
        proceedToUpdate();
      });
    } else {
      proceedToUpdate();
    }
  });
});

// Delete an Employee (Owner only)
router.delete('/:id', authenticateToken, isOwner, (req, res) => {
  const userId = req.params.id;

  if (parseInt(userId, 10) === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own Owner account' });
  }

  db.run(`DELETE FROM users WHERE id = ?`, [userId], function (err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ message: 'User deleted successfully' });
  });
});

export default router;
