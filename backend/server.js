require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./db');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: '*', // Allow all origins for development and ease of testing
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// API Routes
app.use('/api', routes);

// Base route/Health check
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    message: 'Employee Leave Management System API is running.'
  });
});

// Startup function
async function startServer() {
  try {
    console.log('[Server] Initializing database...');
    await db.initDb();
    console.log('[Server] Database initialization completed.');

    app.listen(PORT, () => {
      console.log(`[Server] Server is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('[Server] Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
