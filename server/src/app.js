import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { checkDatabaseReadiness } from './config/database.js';
import './config/env.js';
import authRoutes from './routes/auth.js';
import { csrfProtection } from './middleware/csrfProtection.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import incidentRoutes from './routes/incidents.js';
import healthRoutes from './routes/health.js';
import serviceRoutes from './routes/services.js';

export function createApp({
  clientUrl = process.env.CLIENT_URL ?? false,
  databaseReadiness = checkDatabaseReadiness,
} = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: clientUrl, credentials: true }));
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());
  app.use(requestLogger);
  app.locals.checkDatabaseReadiness = databaseReadiness;
  app.use('/api', csrfProtection);
  app.use('/api', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api', incidentRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp();
