import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load routers
import authRouter from './routes/auth.js';
import usersRouter from './routes/users.js';
import teamsRouter from './routes/teams.js';
import goalsRouter from './routes/goals.js';
import attendanceRouter from './routes/attendance.js';
import settingsRouter from './routes/settings.js';

// Init dotenv
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Mount API routes (support both /api/* and /* routes for Vercel serverless functions)
app.use('/api/auth', authRouter);
app.use('/auth', authRouter);

app.use('/api/users', usersRouter);
app.use('/users', usersRouter);

app.use('/api/teams', teamsRouter);
app.use('/teams', teamsRouter);

app.use('/api/goals', goalsRouter);
app.use('/goals', goalsRouter);

app.use('/api/attendance', attendanceRouter);
app.use('/attendance', attendanceRouter);

app.use('/api/settings', settingsRouter);
app.use('/settings', settingsRouter);

// Health Check
app.get(['/api/health', '/health'], (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date() });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('API Error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

// Only start listening when not running as a Vercel serverless function
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Backend server is running on http://localhost:${PORT}`);
  });
}

export default app;
