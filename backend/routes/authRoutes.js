import express from 'express';
import rateLimit from 'express-rate-limit';
import { login, register } from '../controllers/authController.js';

const router = express.Router();

// Slow down password guessing: 10 failed attempts per 15 minutes per address
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

// High enough for a class that shares one internet connection
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  message: { error: 'Too many new accounts from this connection. Try again in an hour.' },
});

router.post('/login', loginLimiter, login);
router.post('/register', registerLimiter, register);

export default router;
