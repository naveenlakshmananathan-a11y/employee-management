import express from 'express';
import db from '../database.js';
import { authenticateToken, isOwner } from '../middleware/auth.js';

const router = express.Router();

// Get settings
router.get('/', authenticateToken, (req, res) => {
  db.all('SELECT key, value FROM settings', [], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    // Convert to object { key: value }
    const settingsObj = {};
    rows.forEach((row) => {
      settingsObj[row.key] = row.value;
    });
    res.json(settingsObj);
  });
});

// Update setting (Owner only)
router.post('/', authenticateToken, isOwner, (req, res) => {
  const { key, value } = req.body;

  if (!key || value === undefined) {
    return res.status(400).json({ error: 'Key and value are required' });
  }

  const query = `
    INSERT INTO settings (key, value)
    VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `;

  db.run(query, [key, String(value)], function (err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error updating settings' });
    }
    res.json({ message: 'Setting updated successfully', key, value });
  });
});

export default router;
