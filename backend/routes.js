const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('./db');
const { authenticateToken, requireAdmin, JWT_SECRET } = require('./auth');

const router = express.Router();

// Helper to calculate business/calendar days between two dates inclusive
function calculateDays(startDateStr, endDateStr) {
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);
  const diffTime = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
  return diffTime > 0 ? diffTime : 0;
}

// Auth Routes

// POST /api/auth/register - Seed/create new users
router.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password, role, department } = req.body;
    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'Missing required fields: name, email, password, role.' });
    }

    const existingUser = await db.getUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: 'User with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.createUser({
      name,
      email,
      passwordHash,
      role,
      department: department || ''
    });

    res.status(201).json({ message: 'User registered successfully.', user });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/auth/login - Log in user and return JWT
router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await db.getUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Sign JWT token
    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, role: user.role, department: user.department },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/auth/me - Verify session token
router.get('/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await db.getUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department
    });
  } catch (error) {
    console.error('Auth check error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Leave Request Routes

// GET /api/leaves - Fetch leave requests (employees see their own, admins see all)
router.get('/leaves', authenticateToken, async (req, res) => {
  try {
    let requests;
    if (req.user.role === 'admin') {
      requests = await db.getLeaveRequests();
    } else {
      requests = await db.getLeaveRequests(req.user.id);
    }
    res.json(requests);
  } catch (error) {
    console.error('Fetch leave requests error:', error);
    res.status(500).json({ error: 'Failed to retrieve leave requests.' });
  }
});

// POST /api/leaves - Apply for a new leave request (Employees only)
router.post('/leaves', authenticateToken, async (req, res) => {
  try {
    const { leaveType, startDate, endDate, reason } = req.body;

    if (!leaveType || !startDate || !endDate || !reason) {
      return res.status(400).json({ error: 'Missing required fields: leaveType, startDate, endDate, reason.' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (start > end) {
      return res.status(400).json({ error: 'Start date cannot be after end date.' });
    }
    if (start < today) {
      return res.status(400).json({ error: 'Start date cannot be in the past.' });
    }

    const requestedDays = calculateDays(startDate, endDate);
    if (requestedDays <= 0) {
      return res.status(400).json({ error: 'Invalid leave dates.' });
    }

    // Get current balances
    const balances = await db.getLeaveBalances(req.user.id);
    const balance = balances.find(b => b.leave_type === leaveType);

    if (!balance) {
      return res.status(400).json({ error: `No leave balance allocated for: ${leaveType}` });
    }

    if (balance.remaining < requestedDays) {
      return res.status(400).json({
        error: `Insufficient leave balance. Requested: ${requestedDays} days, Remaining: ${balance.remaining} days.`
      });
    }

    // Deduct remaining and add to pending balance
    const newPending = balance.pending + requestedDays;
    const newRemaining = balance.remaining - requestedDays;

    await db.updateLeaveBalance(req.user.id, leaveType, {
      pending: newPending,
      remaining: newRemaining
    });

    const newRequest = await db.createLeaveRequest({
      userId: req.user.id,
      employeeName: req.user.name,
      leaveType,
      startDate,
      endDate,
      reason
    });

    res.status(201).json({
      message: 'Leave application submitted successfully.',
      request: newRequest
    });
  } catch (error) {
    console.error('Leave application error:', error);
    res.status(500).json({ error: 'Failed to submit leave application.' });
  }
});

// PUT /api/leaves/:id - Approve or Reject a leave request (Admins only)
router.put('/leaves/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;

    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be Approved or Rejected.' });
    }

    const request = await db.getLeaveRequestById(id);
    if (!request) {
      return res.status(404).json({ error: 'Leave request not found.' });
    }

    if (request.status !== 'Pending') {
      return res.status(400).json({ error: `Request has already been processed (Current status: ${request.status}).` });
    }

    const requestedDays = calculateDays(request.start_date, request.end_date);
    const balances = await db.getLeaveBalances(request.user_id);
    const balance = balances.find(b => b.leave_type === request.leave_type);

    if (!balance) {
      return res.status(500).json({ error: 'Employee leave balance record not found.' });
    }

    // Adjust balances based on decision
    if (status === 'Approved') {
      // Move from Pending to Used
      await db.updateLeaveBalance(request.user_id, request.leave_type, {
        pending: Math.max(0, balance.pending - requestedDays),
        used: balance.used + requestedDays
      });
    } else {
      // Move back from Pending to Remaining
      await db.updateLeaveBalance(request.user_id, request.leave_type, {
        pending: Math.max(0, balance.pending - requestedDays),
        remaining: balance.remaining + requestedDays
      });
    }

    // Update leave request
    const updatedRequest = await db.updateLeaveRequestStatus(id, status, req.user.name, adminNotes || '');

    // Notify employee
    const message = `Your request for ${request.leave_type} leave from ${request.start_date} to ${request.end_date} has been ${status.toLowerCase()} by ${req.user.name}.${adminNotes ? ' Note: ' + adminNotes : ''}`;
    await db.createNotification(request.user_id, message);

    res.json({
      message: `Leave request ${status.toLowerCase()} successfully.`,
      request: updatedRequest
    });
  } catch (error) {
    console.error('Leave review error:', error);
    res.status(500).json({ error: 'Failed to process leave request.' });
  }
});

// Leave Balances

// GET /api/balances - Get leave balances for the logged-in user
router.get('/balances', authenticateToken, async (req, res) => {
  try {
    const balances = await db.getLeaveBalances(req.user.id);
    res.json(balances);
  } catch (error) {
    console.error('Fetch balances error:', error);
    res.status(500).json({ error: 'Failed to retrieve leave balances.' });
  }
});

// Notifications

// GET /api/notifications - Get in-app notifications
router.get('/notifications', authenticateToken, async (req, res) => {
  try {
    const notifications = await db.getNotifications(req.user.id);
    res.json(notifications);
  } catch (error) {
    console.error('Fetch notifications error:', error);
    res.status(500).json({ error: 'Failed to fetch notifications.' });
  }
});

// PUT /api/notifications/:id/read - Mark notification as read
router.put('/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    await db.markNotificationAsRead(req.params.id);
    res.json({ message: 'Notification marked as read.' });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

// Admin management routes

// GET /api/admin/employees - Get all employees and their balances
router.get('/admin/employees', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await db.getAllUsers();
    const employees = users.filter(u => u.role === 'employee');
    const allBalances = await db.getAllLeaveBalances();

    const result = employees.map(emp => {
      const balances = allBalances.filter(b => b.user_id === emp.id);
      return {
        ...emp,
        balances
      };
    });

    res.json(result);
  } catch (error) {
    console.error('Fetch admin employees error:', error);
    res.status(500).json({ error: 'Failed to load employee list.' });
  }
});

// POST /api/admin/balances/adjust - Adjust/Manage allocated leave balance for an employee
router.post('/admin/balances/adjust', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { userId, leaveType, allocated } = req.body;

    if (!userId || !leaveType || allocated === undefined) {
      return res.status(400).json({ error: 'Missing parameters: userId, leaveType, allocated.' });
    }

    const allocatedInt = parseInt(allocated);
    if (isNaN(allocatedInt) || allocatedInt < 0) {
      return res.status(400).json({ error: 'Allocated days must be a non-negative integer.' });
    }

    const balances = await db.getLeaveBalances(userId);
    const balance = balances.find(b => b.leave_type === leaveType);

    if (!balance) {
      return res.status(404).json({ error: 'Leave balance record not found for employee.' });
    }

    // Recalculate remaining leaves
    // remaining = new_allocated - used - pending
    const remaining = Math.max(0, allocatedInt - balance.used - balance.pending);

    await db.updateLeaveBalance(userId, leaveType, {
      allocated: allocatedInt,
      remaining
    });

    // Notify employee of balance adjustment
    const message = `Your total allocated ${leaveType} leave balance has been adjusted to ${allocatedInt} days by the Admin.`;
    await db.createNotification(userId, message);

    res.json({
      message: 'Leave balance adjusted successfully.',
      balance: {
        ...balance,
        allocated: allocatedInt,
        remaining
      }
    });
  } catch (error) {
    console.error('Adjust balances error:', error);
    res.status(500).json({ error: 'Failed to adjust leave balance.' });
  }
});

module.exports = router;
