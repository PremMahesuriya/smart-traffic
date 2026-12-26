import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectWithRetry } from './config/database.js';
import { requestLogger, logger } from './utils/logger.js';
import trafficRoutes from './routes/trafficRoutes.js';
import signalRoutes from './routes/signalRoutes.js';
import internalRoutes from './routes/internalRoutes.js';
import authRoutes from './routes/authRoutes.js';
import { requireApiKey, requireLogin } from './middleware/auth.js';
import { isDatabaseConnected, requireDatabase } from './middleware/database.js';
import { keepDemoRunning } from './services/demoFeed.js';
import { checkSecrets } from './config/security.js';

dotenv.config();

try {
  checkSecrets();
} catch (err) {
  logger.error(err.message);
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/smart_traffic';

// Only these websites may read the API from a browser
const CORS_ORIGINS = (
  process.env.CORS_ORIGINS || 'http://localhost,http://localhost:3000,http://localhost:5173'
)
  .split(',')
  .map((origin) => origin.trim());

// Render forwards requests through a proxy; use the visitor's address for the login limit
if (process.env.RENDER) app.set('trust proxy', 1);

// Express Middleware
app.use(cors({ origin: CORS_ORIGINS }));
app.use(express.json());
app.use(requestLogger);

// Health check endpoint
app.get('/api/health', (req, res) => {
  const connected = isDatabaseConnected();
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'degraded',
    database: connected ? 'connected' : 'disconnected',
    service: 'smart-traffic-backend-service',
    timestamp: new Date().toISOString(),
  });
});

// REST API Route mapping
app.use('/api/auth', requireDatabase, authRoutes);
app.use('/api/traffic', requireLogin, requireDatabase, keepDemoRunning, trafficRoutes);
app.use('/api/signals', requireLogin, requireDatabase, keepDemoRunning, signalRoutes);
app.use('/api/internal', requireApiKey, requireDatabase, internalRoutes);

// Global error handling middleware
app.use((err, req, res, next) => {
  const status = err.name === 'ValidationError' ? 400 : err.status || 500;
  if (status < 500) {
    return res.status(status).json({ error: err.message });
  }
  logger.error(`Unhandled error: ${err.message}\nStack: ${err.stack}`);
  res.status(status).json({ error: 'Internal Server Error' });
});

// Answer requests right away. Until MongoDB is connected, /api/health reports it and other routes return 503.
app.listen(PORT, () => {
  logger.info(`REST API Server is running on port ${PORT}`);
});
connectWithRetry(MONGODB_URI);

export default app;
