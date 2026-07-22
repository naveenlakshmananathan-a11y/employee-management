import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'employee-management-super-secret-key-999';

// Public Register/SignUp Endpoint
router.post('/register', (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }

  const targetRole = (role === 'Team Lead' || role === 'Employee') ? role : 'Employee';

  const hashedPassword = bcrypt.hashSync(password, 10);
  const query = `
    INSERT INTO users (name, email, password, role)
    VALUES (?, ?, ?, ?)
  `;

  db.run(query, [name.trim(), email.trim(), hashedPassword, targetRole], function (err) {
    if (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(400).json({ error: 'A user with this email already exists' });
      }
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }

    // Auto-login with generated JWT token
    const token = jwt.sign(
      {
        id: this.lastID,
        name: name.trim(),
        email: email.trim(),
        role: targetRole,
        team_id: null,
        team_name: null
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      message: 'Registered successfully',
      token,
      user: {
        id: this.lastID,
        name: name.trim(),
        email: email.trim(),
        role: targetRole,
        team_id: null,
        team_name: null
      }
    });
  });
});

// Public Login Endpoint
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const query = `
    SELECT u.*, t.name as team_name 
    FROM users u 
    LEFT JOIN teams t ON u.team_id = t.id 
    WHERE u.email = ?
  `;

  db.get(query, [email], (err, user) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Compare passwords
    const passwordMatch = bcrypt.compareSync(password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Generate JWT Token
    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        team_id: user.team_id,
        team_name: user.team_name
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        team_id: user.team_id,
        team_name: user.team_name
      }
    });
  });
});

// Authenticated Get Self Profile
router.get('/me', authenticateToken, (req, res) => {
  const query = `
    SELECT u.id, u.name, u.email, u.role, u.team_id, t.name as team_name 
    FROM users u 
    LEFT JOIN teams t ON u.team_id = t.id 
    WHERE u.id = ?
  `;

  db.get(query, [req.user.id], (err, user) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user });
  });
});

export default router;
