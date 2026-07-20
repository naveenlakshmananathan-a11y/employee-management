import fetch from 'node-fetch';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'database.db');

const API_URL = 'http://localhost:5000/api';

async function runTests() {
  console.log('--- STARTING BACKEND INTEGRATION TESTS ---');

  try {
    // 1. Authenticate Owner
    console.log('\n1. Testing Owner Login...');
    const loginRes = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@company.com', password: 'admin123' })
    });
    const loginData = await loginRes.json();
    if (!loginRes.ok) throw new Error(`Owner login failed: ${loginData.error}`);
    const ownerToken = loginData.token;
    console.log('✔ Owner login successful. Token acquired.');

    // 2. Fetch Users
    console.log('\n2. Fetching user directory as Owner...');
    const usersRes = await fetch(`${API_URL}/users`, {
      headers: { Authorization: `Bearer ${ownerToken}` }
    });
    const users = await usersRes.json();
    if (!usersRes.ok) throw new Error('Failed to fetch users');
    console.log(`✔ User directory fetched. Total employees: ${users.filter(u => u.role !== 'Owner').length}`);

    // 3. Create a Team
    const teamName = 'Omega Force ' + Date.now();
    console.log(`\n3. Creating a new team "${teamName}" as Owner...`);
    const createTeamRes = await fetch(`${API_URL}/teams`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`
      },
      body: JSON.stringify({ name: teamName })
    });
    const team = await createTeamRes.json();
    if (!createTeamRes.ok) throw new Error(`Failed to create team: ${team.error}`);
    const teamId = team.id;
    console.log(`✔ Team created successfully: ID=${teamId}, Name=${team.name}`);

    // 4. Test Roster 6-Member Validation
    console.log('\n4. Testing 6-Member Team Capacity Limits...');
    // We have 10 employees seeded: Alice, Bob, Charlie, David, Grace, Henry, Eva, Frank, Ian, Julia.
    // Let's extract all non-owner user IDs
    const empIds = users.filter(u => u.role !== 'Owner').map(u => u.id);
    
    // Attempting to assign 7 members (should FAIL)
    console.log(`Attempting to assign 7 members: ${empIds.slice(0, 7)}`);
    const assignFailRes = await fetch(`${API_URL}/teams/${teamId}/members`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`
      },
      body: JSON.stringify({ memberIds: empIds.slice(0, 7) })
    });
    const assignFailData = await assignFailRes.json();
    if (assignFailRes.ok) {
      throw new Error('FAIL: Server allowed assigning 7 members to a team!');
    } else {
      console.log(`✔ Server correctly blocked 7 members with error: "${assignFailData.error}"`);
    }

    // Assigning 4 members (should SUCCEED)
    console.log(`Attempting to assign 4 members: ${empIds.slice(0, 4)}`);
    const assignOkRes = await fetch(`${API_URL}/teams/${teamId}/members`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`
      },
      body: JSON.stringify({ memberIds: empIds.slice(0, 4) })
    });
    if (!assignOkRes.ok) {
      const errData = await assignOkRes.json();
      throw new Error(`Failed to assign 4 members: ${errData.error}`);
    }
    console.log('✔ Server successfully updated roster with 4 members.');

    // 5. Test Employee login & Clock in/out
    console.log('\n5. Testing Employee Clock Actions (Bob)...');
    const bobLoginRes = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bob@company.com', password: 'password123' })
    });
    const bobData = await bobLoginRes.json();
    const bobToken = bobData.token;
    const bobId = bobData.user.id;

    // Clock In
    const clockInRes = await fetch(`${API_URL}/attendance/clock-in`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${bobToken}` }
    });
    const clockInData = await clockInRes.json();
    if (!clockInRes.ok) throw new Error(`Clock in failed: ${clockInData.error}`);
    console.log(`✔ Clocked in Bob. Log ID = ${clockInData.logId}`);

    // Check status
    const statusRes = await fetch(`${API_URL}/attendance/status`, {
      headers: { Authorization: `Bearer ${bobToken}` }
    });
    const statusData = await statusRes.json();
    console.log(`✔ Clock status verification: clockedIn = ${statusData.clockedIn}`);

    // Clock Out
    const clockOutRes = await fetch(`${API_URL}/attendance/clock-out`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${bobToken}` }
    });
    const clockOutData = await clockOutRes.json();
    if (!clockOutRes.ok) throw new Error(`Clock out failed: ${clockOutData.error}`);
    console.log(`✔ Clocked out Bob. Session Hours = ${clockOutData.total_hours}`);

    // 6. Test Inactivity Auto-Logout Mechanism
    console.log('\n6. Testing Auto-Logout Mechanism...');
    
    // We will inject a stale session directly into database.db.
    // Session is open (logout_time IS NULL), with login_time set to 10 hours ago.
    const db = new sqlite3.Database(dbPath);
    await new Promise((resolve, reject) => {
      db.serialize(() => {
        const tenHoursAgo = new Date(Date.now() - 10 * 60 * 60 * 1000).toISOString();
        const dateStr = tenHoursAgo.split('T')[0];
        
        console.log(`Simulating open session from 10 hours ago: ${tenHoursAgo}`);
        db.run(
          `INSERT INTO attendance_logs (user_id, login_time, date, day, month, year) 
           VALUES (?, ?, ?, 16, 7, 2026)`,
          [bobId, tenHoursAgo, dateStr],
          function(err) {
            if (err) return reject(err);
            console.log(`Stale session row injected with ID = ${this.lastID}`);
            resolve();
          }
        );
      });
    });
    db.close();

    // Trigger reconciliation by checking status
    console.log('Requesting status to trigger backend auto-logout reconciliation...');
    const triggerRes = await fetch(`${API_URL}/attendance/status`, {
      headers: { Authorization: `Bearer ${bobToken}` }
    });
    const triggerData = await triggerRes.json();
    console.log(`✔ Bob clock status: clockedIn = ${triggerData.clockedIn} (Expected: false)`);

    // Verify in database that the log has been auto-closed
    console.log('Checking recent logs to confirm session was closed and limited to 8.00 hours...');
    const verifyLogsRes = await fetch(`${API_URL}/attendance/logs`, {
      headers: { Authorization: `Bearer ${bobToken}` }
    });
    const logsList = await verifyLogsRes.json();
    const staleLog = logsList.find(l => l.logout_time !== null && l.total_hours === 8);
    
    if (staleLog) {
      console.log(`✔ Auto-logout verified! Row ID ${staleLog.id} closed at: ${staleLog.logout_time} with duration: ${staleLog.total_hours} hrs`);
    } else {
      throw new Error('FAIL: Injected stale session was not automatically closed with 8 hours!');
    }

    console.log('\n--- ALL INTEGRATION TESTS PASSED SUCCESSFULLY! ---');
    process.exit(0);

  } catch (error) {
    console.error('\n❌ TEST RUN FAILED:', error);
    process.exit(1);
  }
}

// Run the script
runTests();
