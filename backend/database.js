import sqlite3 from 'sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.VERCEL || process.env.NODE_ENV === 'production'
  ? path.join('/tmp', 'database.db')
  : path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to the SQLite database.');
  }
});

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON;');

db.serialize(() => {
  // 1. Settings Table
  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  // 2. Teams Table
  db.run(`
    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    )
  `);

  // 3. Users Table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT CHECK(role IN ('Owner', 'Team Lead', 'Employee')) NOT NULL DEFAULT 'Employee',
      team_id INTEGER NULL,
      FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL
    )
  `);

  // 4. AttendanceLogs Table
  db.run(`
    CREATE TABLE IF NOT EXISTS attendance_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      login_time TEXT NOT NULL,
      logout_time TEXT,
      date TEXT NOT NULL,
      day INTEGER NOT NULL,
      month INTEGER NOT NULL,
      year INTEGER NOT NULL,
      total_hours REAL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // 5. Goals Table
  db.run(`
    CREATE TABLE IF NOT EXISTS goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      type TEXT CHECK(type IN ('team', 'individual')) NOT NULL,
      team_id INTEGER NULL,
      user_id INTEGER NULL,
      start_date TEXT NOT NULL,
      deadline TEXT NOT NULL,
      completion_percentage INTEGER DEFAULT 0 CHECK(completion_percentage >= 0 AND completion_percentage <= 100),
      status TEXT CHECK(status IN ('Pending', 'In Progress', 'Completed')) NOT NULL DEFAULT 'Pending',
      FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Seed default settings and users if empty
  db.get('SELECT COUNT(*) as count FROM settings', (err, row) => {
    if (err) console.error(err);
    if (row && row.count === 0) {
      db.run("INSERT INTO settings (key, value) VALUES ('auto_logout_hours', '8')");
    }
  });

  db.get('SELECT COUNT(*) as count FROM users', (err, row) => {
    if (err) console.error(err);
    if (row && row.count === 0) {
      console.log('Seeding default users and teams flat in serialized sequence...');
      const ownerPassword = bcrypt.hashSync('admin123', 10);
      const empPassword = bcrypt.hashSync('password123', 10);

      // We wrap the seed statements in their own serialize block
      db.serialize(() => {
        // Seed Teams with explicit IDs
        db.run("INSERT INTO teams (id, name) VALUES (1, 'Alpha Squad')");
        db.run("INSERT INTO teams (id, name) VALUES (2, 'Beta Force')");

        // Seed Users
        // Owner
        db.run("INSERT INTO users (name, email, password, role) VALUES ('Admin Owner', 'owner@company.com', ?, 'Owner')", [ownerPassword]);

        // Alpha Squad members
        db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Alice Smith', 'alice@company.com', ?, 'Team Lead', 1)", [empPassword]);
        db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Bob Jones', 'bob@company.com', ?, 'Employee', 1)", [empPassword]);
        db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Charlie Brown', 'charlie@company.com', ?, 'Employee', 1)", [empPassword]);
        db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('David Miller', 'david@company.com', ?, 'Employee', 1)", [empPassword]);

        // Beta Force members
        db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Grace Davis', 'grace@company.com', ?, 'Team Lead', 2)", [empPassword]);
        db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Henry Wilson', 'henry@company.com', ?, 'Employee', 2)", [empPassword]);
        db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Eva Martinez', 'eva@company.com', ?, 'Employee', 2)", [empPassword]);
        db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Frank Thomas', 'frank@company.com', ?, 'Employee', 2)", [empPassword]);

        // Unaffiliated employees
        db.run("INSERT INTO users (name, email, password, role) VALUES ('Ian Roberts', 'ian@company.com', ?, 'Employee')", [empPassword]);
        db.run("INSERT INTO users (name, email, password, role) VALUES ('Julia White', 'julia@company.com', ?, 'Employee')", [empPassword]);

        // Seed initial goals (ID 2 is Alice Smith, ID 3 is Bob Jones)
        db.run(`
          INSERT INTO goals (title, description, type, team_id, user_id, start_date, deadline, completion_percentage, status)
          VALUES ('Design UI Framework', 'Create CSS layout templates and themes', 'individual', null, 3, '2026-07-16', '2026-07-28', 45, 'In Progress')
        `);
        db.run(`
          INSERT INTO goals (title, description, type, team_id, user_id, start_date, deadline, completion_percentage, status)
          VALUES ('Build Core Platform API', 'Deliver database models and routing handlers', 'team', 1, null, '2026-07-16', '2026-07-30', 25, 'In Progress')
        `);

        console.log('Seeding completed successfully.');
      });
    }
  });
});

export default db;
