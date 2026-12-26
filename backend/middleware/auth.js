import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const sha256 = (value) => crypto.createHash('sha256').update(value).digest();

// For the AI pipeline: shared key in the X-API-Key header
export const requireApiKey = (req, res, next) => {
  const key = req.get('X-API-Key') || '';
  // Compare hashes in constant time so the key can not be guessed from response times
  if (!crypto.timingSafeEqual(sha256(key), sha256(process.env.AI_API_KEY))) {
    return res.status(401).json({ error: 'Invalid API key' });
  }
  next();
};

// For dashboard users: token from POST /api/auth/login
export const requireLogin = (req, res, next) => {
  const [scheme, token] = (req.get('Authorization') || '').split(' ');
  try {
    if (scheme !== 'Bearer') throw new Error('No token');
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ error: 'Login required' });
  }
  next();
};
