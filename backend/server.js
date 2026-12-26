import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/database.js';
import { requestLogger, logger } from './utils/logger.js';
import trafficRoutes from './routes/trafficRoutes.js';
import signalRoutes from './routes/signalRoutes.js';
import internalRoutes from './routes/internalRoutes.js';
import authRoutes from './routes/authRoutes.js';
import { requireApiKey, requireLogin } from './middleware/auth.js';
import { isDatabaseConnected, requireDatabase } from './middleware/database.js';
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
app.use('/api/traffic', requireLogin, requireDatabase, trafficRoutes);
app.use('/api/signals', requireLogin, requireDatabase, signalRoutes);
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

// Database connection and server initialization
connectDB(MONGODB_URI)
  .then(() => {
    app.listen(PORT, () => {
      logger.info(`REST API Server is running on port ${PORT}`);
    });
  })
  .catch((err) => {
    logger.error(`Server initialization failed: ${err.message}`);
    process.exit(1);
  });

export default app;
