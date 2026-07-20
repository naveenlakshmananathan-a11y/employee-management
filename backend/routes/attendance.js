import express from 'express';
import db from '../database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Helper to run auto-logout checks on stale sessions
const runAutoLogoutCheck = (callback) => {
  db.get("SELECT value FROM settings WHERE key = 'auto_logout_hours'", (err, setting) => {
    if (err) {
      console.error('Error reading auto_logout_hours setting:', err);
      return callback();
    }
    const autoLogoutHours = setting ? parseFloat(setting.value) : 8.0;
    const autoLogoutMs = autoLogoutHours * 60 * 60 * 1000;
    const now = new Date();

    db.all("SELECT id, login_time FROM attendance_logs WHERE logout_time IS NULL", [], (err, rows) => {
      if (err || !rows || rows.length === 0) {
        return callback();
      }

      let pendingUpdates = 0;
      let completedUpdates = 0;

      rows.forEach((row) => {
        const loginTime = new Date(row.login_time);
        const elapsed = now - loginTime;

        if (elapsed > autoLogoutMs) {
          pendingUpdates++;
          const computedLogoutTime = new Date(loginTime.getTime() + autoLogoutMs).toISOString();
          
          db.run(
            `UPDATE attendance_logs 
             SET logout_time = ?, total_hours = ? 
             WHERE id = ?`,
            [computedLogoutTime, autoLogoutHours, row.id],
            (err) => {
              if (err) console.error('Auto logout error updating row:', row.id, err);
              completedUpdates++;
              if (completedUpdates === pendingUpdates) {
                callback();
              }
            }
          );
        }
      });

      if (pendingUpdates === 0) {
        callback();
      }
    });
  });
};

// Clock In
router.post('/clock-in', authenticateToken, (req, res) => {
  const userId = req.user.id;

  // First check and close any stale sessions
  runAutoLogoutCheck(() => {
    // Check if there is an active session
    db.get(
      "SELECT id FROM attendance_logs WHERE user_id = ? AND logout_time IS NULL",
      [userId],
      (err, activeLog) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ error: 'Database error' });
        }

        if (activeLog) {
          return res.status(400).json({ error: 'You are already clocked in' });
        }

        const now = new Date();
        const loginTimeStr = now.toISOString();
        const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
        const day = now.getDate();
        const month = now.getMonth() + 1; // 1-12
        const year = now.getFullYear();

        db.run(
          `INSERT INTO attendance_logs (user_id, login_time, date, day, month, year) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [userId, loginTimeStr, dateStr, day, month, year],
          function (err) {
            if (err) {
              console.error(err);
              return res.status(500).json({ error: 'Database error during clock-in' });
            }
            res.status(201).json({
              message: 'Clocked in successfully',
              logId: this.lastID,
              login_time: loginTimeStr
            });
          }
        );
      }
    );
  });
});

// Clock Out
router.post('/clock-out', authenticateToken, (req, res) => {
  const userId = req.user.id;

  runAutoLogoutCheck(() => {
    // Find active session
    db.get(
      "SELECT * FROM attendance_logs WHERE user_id = ? AND logout_time IS NULL",
      [userId],
      (err, activeLog) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ error: 'Database error' });
        }

        if (!activeLog) {
          return res.status(400).json({ error: 'You are not clocked in' });
        }

        const now = new Date();
        const logoutTimeStr = now.toISOString();
        const loginTime = new Date(activeLog.login_time);
        
        // Calculate hours
        const diffMs = now - loginTime;
        const totalHours = Math.max(0.01, parseFloat((diffMs / (1000 * 60 * 60)).toFixed(2)));

        db.run(
          `UPDATE attendance_logs 
           SET logout_time = ?, total_hours = ? 
           WHERE id = ?`,
          [logoutTimeStr, totalHours, activeLog.id],
          (err) => {
            if (err) {
              console.error(err);
              return res.status(500).json({ error: 'Database error during clock-out' });
            }
            res.json({
              message: 'Clocked out successfully',
              logout_time: logoutTimeStr,
              total_hours: totalHours
            });
          }
        );
      }
    );
  });
});

// Get Current Attendance Status
router.get('/status', authenticateToken, (req, res) => {
  const userId = req.user.id;

  runAutoLogoutCheck(() => {
    db.get(
      "SELECT * FROM attendance_logs WHERE user_id = ? AND logout_time IS NULL",
      [userId],
      (err, activeLog) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ error: 'Database error' });
        }
        res.json({
          clockedIn: !!activeLog,
          activeLog: activeLog || null
        });
      }
    );
  });
});

// Get Attendance Logs (Owner gets all with filters, Employee gets their own only)
router.get('/logs', authenticateToken, (req, res) => {
  runAutoLogoutCheck(() => {
    const isUserOwner = req.user.role === 'Owner';
    
    let query = `
      SELECT a.*, u.name as user_name, u.email as user_email, t.name as team_name, u.team_id
      FROM attendance_logs a
      JOIN users u ON a.user_id = u.id
      LEFT JOIN teams t ON u.team_id = t.id
    `;
    
    const params = [];
    const conditions = [];

    if (!isUserOwner) {
      conditions.push("a.user_id = ?");
      params.push(req.user.id);
    } else {
      // Owner Filters
      const { user_id, team_id, start_date, end_date, month, year } = req.query;

      if (user_id) {
        conditions.push("a.user_id = ?");
        params.push(parseInt(user_id, 10));
      }
      if (team_id) {
        conditions.push("u.team_id = ?");
        params.push(parseInt(team_id, 10));
      }
      if (start_date && end_date) {
        conditions.push("a.date >= ? AND a.date <= ?");
        params.push(start_date, end_date);
      }
      if (month) {
        conditions.push("a.month = ?");
        params.push(parseInt(month, 10));
      }
      if (year) {
        conditions.push("a.year = ?");
        params.push(parseInt(year, 10));
      }
    }

    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }

    query += " ORDER BY a.login_time DESC";

    db.all(query, params, (err, rows) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(rows);
    });
  });
});

// Get Monthly Attendance Summary (Total hours per employee per month)
router.get('/summary', authenticateToken, (req, res) => {
  runAutoLogoutCheck(() => {
    const isUserOwner = req.user.role === 'Owner';

    let query = `
      SELECT a.user_id, u.name as user_name, u.email as user_email, t.name as team_name,
             a.year, a.month, SUM(a.total_hours) as total_hours
      FROM attendance_logs a
      JOIN users u ON a.user_id = u.id
      LEFT JOIN teams t ON u.team_id = t.id
    `;
    
    const params = [];
    const conditions = [];

    if (!isUserOwner) {
      conditions.push("a.user_id = ?");
      params.push(req.user.id);
    } else {
      const { team_id, year, month } = req.query;
      if (team_id) {
        conditions.push("u.team_id = ?");
        params.push(parseInt(team_id, 10));
      }
      if (year) {
        conditions.push("a.year = ?");
        params.push(parseInt(year, 10));
      }
      if (month) {
        conditions.push("a.month = ?");
        params.push(parseInt(month, 10));
      }
    }

    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }

    query += " GROUP BY a.user_id, a.year, a.month ORDER BY a.year DESC, a.month DESC, total_hours DESC";

    db.all(query, params, (err, rows) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(rows);
    });
  });
});

export default router;
