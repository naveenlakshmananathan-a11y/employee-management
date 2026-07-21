import initSqlJs from 'sql.js';
import bcrypt from 'bcryptjs';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.VERCEL || process.env.NODE_ENV === 'production'
  ? path.join('/tmp', 'database.db')
  : path.join(__dirname, 'database.db');

let SQL = null;
let rawDb = null;
let isReady = false;
const queue = [];

const saveDb = () => {
  if (!rawDb) return;
  try {
    const data = rawDb.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  } catch (e) {
    console.error('Error saving SQLite DB to disk:', e);
  }
};

const processQueue = () => {
  isReady = true;
  while (queue.length > 0) {
    const task = queue.shift();
    task();
  }
};

const db = {
  serialize(callback) {
    if (callback) callback();
  },

  get(sql, params = [], callback) {
    if (typeof params === 'function') {
      callback = params;
      params = [];
    }
    const runGet = () => {
      try {
        const stmt = rawDb.prepare(sql);
        if (params && params.length) {
          stmt.bind(params);
        }
        let result = undefined;
        if (stmt.step()) {
          result = stmt.getAsObject();
        }
        stmt.free();
        if (callback) callback(null, result);
      } catch (err) {
        if (callback) callback(err, null);
      }
    };

    if (isReady) runGet();
    else queue.push(runGet);
  },

  all(sql, params = [], callback) {
    if (typeof params === 'function') {
      callback = params;
      params = [];
    }
    const runAll = () => {
      try {
        const stmt = rawDb.prepare(sql);
        if (params && params.length) {
          stmt.bind(params);
        }
        const results = [];
        while (stmt.step()) {
          results.push(stmt.getAsObject());
        }
        stmt.free();
        if (callback) callback(null, results);
      } catch (err) {
        if (callback) callback(err, null);
      }
    };

    if (isReady) runAll();
    else queue.push(runAll);
  },

  run(sql, params = [], callback) {
    if (typeof params === 'function') {
      callback = params;
      params = [];
    }
    const runExec = () => {
      try {
        rawDb.run(sql, params || []);
        
        let lastID = 0;
        try {
          const res = rawDb.exec("SELECT last_insert_rowid() as id");
          if (res && res.length && res[0].values && res[0].values.length) {
            lastID = res[0].values[0][0];
          }
        } catch (e) {}

        let changes = 0;
        try {
          changes = rawDb.getRowsModified();
        } catch (e) {}

        saveDb();

        if (callback) {
          callback.call({ lastID, changes }, null);
        }
      } catch (err) {
        if (callback) {
          callback(err);
        }
      }
    };

    if (isReady) runExec();
    else queue.push(runExec);
  }
};

const initTablesAndSeed = () => {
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
  db.get('SELECT COUNT(*) as count FROM settings', [], (err, row) => {
    if (row && row.count === 0) {
      db.run("INSERT INTO settings (key, value) VALUES ('auto_logout_hours', '8')");
    }
  });

  db.get('SELECT COUNT(*) as count FROM users', [], (err, row) => {
    if (row && row.count === 0) {
      console.log('Seeding default users and teams into sql.js database...');
      const ownerPassword = bcrypt.hashSync('admin123', 10);
      const empPassword = bcrypt.hashSync('password123', 10);

      // Seed Teams
      db.run("INSERT INTO teams (id, name) VALUES (1, 'Alpha Squad')");
      db.run("INSERT INTO teams (id, name) VALUES (2, 'Beta Force')");

      // Seed Users
      db.run("INSERT INTO users (name, email, password, role) VALUES ('Admin Owner', 'owner@company.com', ?, 'Owner')", [ownerPassword]);
      db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Alice Smith', 'alice@company.com', ?, 'Team Lead', 1)", [empPassword]);
      db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Bob Jones', 'bob@company.com', ?, 'Employee', 1)", [empPassword]);
      db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Charlie Brown', 'charlie@company.com', ?, 'Employee', 1)", [empPassword]);
      db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('David Miller', 'david@company.com', ?, 'Employee', 1)", [empPassword]);
      db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Grace Davis', 'grace@company.com', ?, 'Team Lead', 2)", [empPassword]);
      db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Henry Wilson', 'henry@company.com', ?, 'Employee', 2)", [empPassword]);
      db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Eva Martinez', 'eva@company.com', ?, 'Employee', 2)", [empPassword]);
      db.run("INSERT INTO users (name, email, password, role, team_id) VALUES ('Frank Thomas', 'frank@company.com', ?, 'Employee', 2)", [empPassword]);
      db.run("INSERT INTO users (name, email, password, role) VALUES ('Ian Roberts', 'ian@company.com', ?, 'Employee')", [empPassword]);
      db.run("INSERT INTO users (name, email, password, role) VALUES ('Julia White', 'julia@company.com', ?, 'Employee')", [empPassword]);

      // Seed Goals
      db.run(`
        INSERT INTO goals (title, description, type, team_id, user_id, start_date, deadline, completion_percentage, status)
        VALUES ('Design UI Framework', 'Create CSS layout templates and themes', 'individual', null, 3, '2026-07-16', '2026-07-28', 45, 'In Progress')
      `);
      db.run(`
        INSERT INTO goals (title, description, type, team_id, user_id, start_date, deadline, completion_percentage, status)
        VALUES ('Build Core Platform API', 'Deliver database models and routing handlers', 'team', 1, null, '2026-07-16', '2026-07-30', 25, 'In Progress')
      `);

      console.log('sql.js Database seeding completed.');
    }
  });
};

// Initialize DB Engine
let sqlJsConfig = {};
try {
  const { createRequire } = await import('module');
  const require = createRequire(import.meta.url);
  const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
  if (fs.existsSync(wasmPath)) {
    const wasmBinary = fs.readFileSync(wasmPath);
    sqlJsConfig = { wasmBinary };
  }
} catch (e) {
  // Default fallback loader
}

initSqlJs(sqlJsConfig).then((sql) => {
  SQL = sql;
  if (fs.existsSync(dbPath)) {
    try {
      const fileBuffer = fs.readFileSync(dbPath);
      rawDb = new SQL.Database(fileBuffer);
    } catch (e) {
      console.error('Error loading existing DB file, creating new one:', e);
      rawDb = new SQL.Database();
    }
  } else {
    rawDb = new SQL.Database();
  }

  try {
    rawDb.run('PRAGMA foreign_keys = ON;');
  } catch (e) {}

  initTablesAndSeed();
  processQueue();
}).catch((err) => {
  console.error('Failed to initialize sql.js:', err);
});

export default db;
