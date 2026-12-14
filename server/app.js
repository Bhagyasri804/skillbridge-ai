import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/authRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import mentorRoutes from './routes/mentorRoutes.js';
import recruiterRoutes from './routes/recruiterRoutes.js';
import placementRoutes from './routes/placementRoutes.js';
import { runMigrations } from './db/migrate.js';
import { getJwtSecret } from './utils/authConfig.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });

export function createApp() {
  // Validate JWT secret configuration on startup
  getJwtSecret();

  // Ensure database schema is migrated and up-to-date
  runMigrations();

  const app = express();
  const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

  app.use(cors({
    origin: CLIENT_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }));

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // API Health Check
  app.get('/api/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'SkillBridge AI Multi-Role Platform API',
      database: 'SQLite (ACID compliant)',
      timestamp: new Date().toISOString()
    });
  });

  // Domain Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/student', studentRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/mentor', mentorRoutes);
  app.use('/api/recruiter', recruiterRoutes);
  app.use('/api/placement', placementRoutes);

  // 404 Handler for undefined API routes
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({
        success: false,
        message: `API endpoint ${req.method} ${req.originalUrl} not found.`
      });
    }
    next();
  });

  // Global Error Handler
  app.use((err, req, res, next) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error occurred.'
    });
  });

  return app;
}

export default createApp;
