const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

let useFirestore = false;
let firestore = null;
let sqliteDb = null;

// Determine if we should use Firestore
const projectId = process.env.GOOGLE_CLOUD_PROJECT || 'project-b52c00ff-ddb4-4598-8f5';
const forceFirestore = process.env.USE_FIRESTORE === 'true';

// Try loading Firestore if projectId is set or forced
if (forceFirestore || process.env.GOOGLE_CLOUD_PROJECT) {
  try {
    const { Firestore } = require('@google-cloud/firestore');
    firestore = new Firestore({ projectId });
    useFirestore = true;
    console.log(`[Database] Using Cloud Firestore (Project: ${projectId})`);
  } catch (error) {
    console.error('[Database] Failed to initialize Firestore client:', error.message);
    console.log('[Database] Falling back to SQLite...');
  }
}

if (!useFirestore) {
  const sqlite3 = require('sqlite3').verbose();
  const dbPath = path.resolve(__dirname, 'leave_system.db');
  console.log(`[Database] Using SQLite at: ${dbPath}`);
  sqliteDb = new sqlite3.Database(dbPath);
}

// Promisify SQLite methods
const sqlite = {
  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      sqliteDb.run(sql, params, function (err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
    });
  },
  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      sqliteDb.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },
  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      sqliteDb.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },
  exec(sql) {
    return new Promise((resolve, reject) => {
      sqliteDb.exec(sql, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
};

// Seed Data Configuration
const LEAVE_TYPES = ['Annual', 'Sick', 'Casual'];
const DEFAULT_BALANCES = {
  Annual: { allocated: 15, used: 0, pending: 0, remaining: 15 },
  Sick: { allocated: 10, used: 0, pending: 0, remaining: 10 },
  Casual: { allocated: 7, used: 0, pending: 0, remaining: 7 }
};

// Initialize Database Schema and Seed Data
async function initDb() {
  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const employeePasswordHash = await bcrypt.hash('employee123', 10);

  if (useFirestore) {
    // Firestore schema is dynamic. We seed if the 'users' collection is empty.
    const usersSnapshot = await firestore.collection('users').limit(1).get();
    if (usersSnapshot.empty) {
      console.log('[Database] Seeding Firestore with default users and balances...');
      
      // 1. Seed Admin
      const adminId = 'admin-seed-id';
      await firestore.collection('users').doc(adminId).set({
        id: adminId,
        name: 'System Admin',
        email: 'admin@company.com',
        password_hash: adminPasswordHash,
        role: 'admin',
        department: 'HR & Ops',
        created_at: new Date().toISOString()
      });

      // 2. Seed Employee
      const employeeId = 'employee-seed-id';
      await firestore.collection('users').doc(employeeId).set({
        id: employeeId,
        name: 'Jane Doe',
        email: 'employee@company.com',
        password_hash: employeePasswordHash,
        role: 'employee',
        department: 'Engineering',
        created_at: new Date().toISOString()
      });

      // Seed Balances for Jane Doe
      for (const type of LEAVE_TYPES) {
        const balanceId = `${employeeId}_${type}`;
        await firestore.collection('leave_balances').doc(balanceId).set({
          user_id: employeeId,
          leave_type: type,
          ...DEFAULT_BALANCES[type]
        });
      }

      // Seed some history/requests for Jane Doe
      const requestId = 'request-seed-id';
      await firestore.collection('leave_requests').doc(requestId).set({
        id: requestId,
        user_id: employeeId,
        employee_name: 'Jane Doe',
        leave_type: 'Annual',
        start_date: '2026-09-10',
        end_date: '2026-09-12',
        reason: 'Family trip',
        status: 'Pending',
        applied_at: new Date().toISOString(),
        reviewed_by: '',
        reviewed_at: '',
        admin_notes: ''
      });

      // Update Jane Doe's pending balance
      await firestore.collection('leave_balances').doc(`${employeeId}_Annual`).update({
        pending: 3
      });

      console.log('[Database] Firestore seeding completed.');
    }
  } else {
    // SQLite Tables Creation
    await sqlite.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL,
        department TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS leave_balances (
        user_id TEXT NOT NULL,
        leave_type TEXT NOT NULL,
        allocated INTEGER NOT NULL,
        used INTEGER NOT NULL,
        pending INTEGER NOT NULL,
        remaining INTEGER NOT NULL,
        PRIMARY KEY (user_id, leave_type)
      );

      CREATE TABLE IF NOT EXISTS leave_requests (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        employee_name TEXT NOT NULL,
        leave_type TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL,
        applied_at TEXT NOT NULL,
        reviewed_by TEXT,
        reviewed_at TEXT,
        admin_notes TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        message TEXT NOT NULL,
        is_read INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );
    `);

    // Check if tables are empty and seed
    const userCount = await sqlite.get('SELECT COUNT(*) as count FROM users');
    if (userCount.count === 0) {
      console.log('[Database] Seeding SQLite database...');
      
      const adminId = 'admin-seed-id';
      const employeeId = 'employee-seed-id';
      const now = new Date().toISOString();

      await sqlite.run(
        `INSERT INTO users (id, name, email, password_hash, role, department, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [adminId, 'System Admin', 'admin@company.com', adminPasswordHash, 'admin', 'HR & Ops', now]
      );

      await sqlite.run(
        `INSERT INTO users (id, name, email, password_hash, role, department, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [employeeId, 'Jane Doe', 'employee@company.com', employeePasswordHash, 'employee', 'Engineering', now]
      );

      // Seed balances for Jane Doe
      for (const type of LEAVE_TYPES) {
        const bal = DEFAULT_BALANCES[type];
        await sqlite.run(
          `INSERT INTO leave_balances (user_id, leave_type, allocated, used, pending, remaining) VALUES (?, ?, ?, ?, ?, ?)`,
          [employeeId, type, bal.allocated, bal.used, bal.pending, bal.remaining]
        );
      }

      // Seed a pending leave request
      const requestId = 'request-seed-id';
      await sqlite.run(
        `INSERT INTO leave_requests (id, user_id, employee_name, leave_type, start_date, end_date, reason, status, applied_at, reviewed_by, reviewed_at, admin_notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [requestId, employeeId, 'Jane Doe', 'Annual', '2026-09-10', '2026-09-12', 'Family trip', 'Pending', now, '', '', '']
      );

      // Update Jane Doe's pending balance
      await sqlite.run(
        `UPDATE leave_balances SET pending = 3 WHERE user_id = ? AND leave_type = 'Annual'`,
        [employeeId]
      );

      console.log('[Database] SQLite seeding completed.');
    }
  }
}

// Database Methods

async function getUserByEmail(email) {
  if (useFirestore) {
    const snapshot = await firestore.collection('users').where('email', '==', email).limit(1).get();
    if (snapshot.empty) return null;
    return snapshot.docs[0].data();
  } else {
    return await sqlite.get('SELECT * FROM users WHERE email = ?', [email]);
  }
}

async function getUserById(id) {
  if (useFirestore) {
    const doc = await firestore.collection('users').doc(id).get();
    return doc.exists ? doc.data() : null;
  } else {
    return await sqlite.get('SELECT * FROM users WHERE id = ?', [id]);
  }
}

async function getAllUsers() {
  if (useFirestore) {
    const snapshot = await firestore.collection('users').get();
    return snapshot.docs.map(doc => doc.data());
  } else {
    return await sqlite.all('SELECT id, name, email, role, department, created_at FROM users');
  }
}

async function createUser({ name, email, passwordHash, role, department }) {
  const id = 'user_' + Math.random().toString(36).substr(2, 9);
  const now = new Date().toISOString();

  if (useFirestore) {
    await firestore.collection('users').doc(id).set({
      id, name, email, password_hash: passwordHash, role, department, created_at: now
    });
    // Create leave balances for new employee
    if (role === 'employee') {
      for (const type of LEAVE_TYPES) {
        await firestore.collection('leave_balances').doc(`${id}_${type}`).set({
          user_id: id,
          leave_type: type,
          ...DEFAULT_BALANCES[type]
        });
      }
    }
    return { id, name, email, role, department };
  } else {
    await sqlite.run(
      `INSERT INTO users (id, name, email, password_hash, role, department, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, name, email, passwordHash, role, department, now]
    );
    if (role === 'employee') {
      for (const type of LEAVE_TYPES) {
        const bal = DEFAULT_BALANCES[type];
        await sqlite.run(
          `INSERT INTO leave_balances (user_id, leave_type, allocated, used, pending, remaining) VALUES (?, ?, ?, ?, ?, ?)`,
          [id, type, bal.allocated, bal.used, bal.pending, bal.remaining]
        );
      }
    }
    return { id, name, email, role, department };
  }
}

async function getLeaveBalances(userId) {
  if (useFirestore) {
    const snapshot = await firestore.collection('leave_balances').where('user_id', '==', userId).get();
    return snapshot.docs.map(doc => doc.data());
  } else {
    return await sqlite.all('SELECT * FROM leave_balances WHERE user_id = ?', [userId]);
  }
}

async function getAllLeaveBalances() {
  if (useFirestore) {
    const snapshot = await firestore.collection('leave_balances').get();
    return snapshot.docs.map(doc => doc.data());
  } else {
    return await sqlite.all('SELECT * FROM leave_balances');
  }
}

async function updateLeaveBalance(userId, leaveType, updates) {
  if (useFirestore) {
    const balanceId = `${userId}_${leaveType}`;
    await firestore.collection('leave_balances').doc(balanceId).update(updates);
  } else {
    const fields = [];
    const params = [];
    for (const [key, value] of Object.entries(updates)) {
      fields.push(`${key} = ?`);
      params.push(value);
    }
    params.push(userId, leaveType);
    await sqlite.run(
      `UPDATE leave_balances SET ${fields.join(', ')} WHERE user_id = ? AND leave_type = ?`,
      params
    );
  }
}

async function createLeaveRequest({ userId, employeeName, leaveType, startDate, endDate, reason }) {
  const id = 'req_' + Math.random().toString(36).substr(2, 9);
  const now = new Date().toISOString();

  const req = {
    id,
    user_id: userId,
    employee_name: employeeName,
    leave_type: leaveType,
    start_date: startDate,
    end_date: endDate,
    reason,
    status: 'Pending',
    applied_at: now,
    reviewed_by: '',
    reviewed_at: '',
    admin_notes: ''
  };

  if (useFirestore) {
    await firestore.collection('leave_requests').doc(id).set(req);
    return req;
  } else {
    await sqlite.run(
      `INSERT INTO leave_requests (id, user_id, employee_name, leave_type, start_date, end_date, reason, status, applied_at, reviewed_by, reviewed_at, admin_notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, userId, employeeName, leaveType, startDate, endDate, reason, 'Pending', now, '', '', '']
    );
    return req;
  }
}

async function getLeaveRequestById(id) {
  if (useFirestore) {
    const doc = await firestore.collection('leave_requests').doc(id).get();
    return doc.exists ? doc.data() : null;
  } else {
    return await sqlite.get('SELECT * FROM leave_requests WHERE id = ?', [id]);
  }
}

async function getLeaveRequests(userId = null) {
  if (useFirestore) {
    let query = firestore.collection('leave_requests');
    if (userId) {
      query = query.where('user_id', '==', userId);
    }
    // Sort in application code because composite index might be missing in Firestore initially
    const snapshot = await query.get();
    const list = snapshot.docs.map(doc => doc.data());
    return list.sort((a, b) => new Date(b.applied_at) - new Date(a.applied_at));
  } else {
    if (userId) {
      return await sqlite.all('SELECT * FROM leave_requests WHERE user_id = ? ORDER BY applied_at DESC', [userId]);
    } else {
      return await sqlite.all('SELECT * FROM leave_requests ORDER BY applied_at DESC');
    }
  }
}

async function updateLeaveRequestStatus(id, status, reviewedBy, adminNotes) {
  const now = new Date().toISOString();
  const updates = {
    status,
    reviewed_by: reviewedBy,
    reviewed_at: now,
    admin_notes: adminNotes
  };

  if (useFirestore) {
    await firestore.collection('leave_requests').doc(id).update(updates);
    return await getLeaveRequestById(id);
  } else {
    await sqlite.run(
      `UPDATE leave_requests SET status = ?, reviewed_by = ?, reviewed_at = ?, admin_notes = ? WHERE id = ?`,
      [status, reviewedBy, now, adminNotes, id]
    );
    return await getLeaveRequestById(id);
  }
}

async function getNotifications(userId) {
  if (useFirestore) {
    const snapshot = await firestore.collection('notifications')
      .where('user_id', '==', userId)
      .get();
    const list = snapshot.docs.map(doc => doc.data());
    return list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  } else {
    return await sqlite.all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC', [userId]);
  }
}

async function createNotification(userId, message) {
  const id = 'notif_' + Math.random().toString(36).substr(2, 9);
  const now = new Date().toISOString();

  const notif = {
    id,
    user_id: userId,
    message,
    is_read: 0,
    created_at: now
  };

  if (useFirestore) {
    await firestore.collection('notifications').doc(id).set(notif);
    return notif;
  } else {
    await sqlite.run(
      `INSERT INTO notifications (id, user_id, message, is_read, created_at) VALUES (?, ?, ?, ?, ?)`,
      [id, userId, message, 0, now]
    );
    return notif;
  }
}

async function markNotificationAsRead(id) {
  if (useFirestore) {
    await firestore.collection('notifications').doc(id).update({ is_read: 1 });
  } else {
    await sqlite.run('UPDATE notifications SET is_read = 1 WHERE id = ?', [id]);
  }
}

module.exports = {
  initDb,
  getUserByEmail,
  getUserById,
  getAllUsers,
  createUser,
  getLeaveBalances,
  getAllLeaveBalances,
  updateLeaveBalance,
  createLeaveRequest,
  getLeaveRequestById,
  getLeaveRequests,
  updateLeaveRequestStatus,
  getNotifications,
  createNotification,
  markNotificationAsRead
};
