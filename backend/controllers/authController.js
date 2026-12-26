import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Compared against when the email is unknown, so both cases take the same time
const UNKNOWN_USER_HASH = bcrypt.hashSync('no-such-user', 10);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sendSession = (res, status, user) => {
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '8h',
  });
  res.status(status).json({ token, user: { name: user.name, role: user.role } });
};

// POST /api/auth/login
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    const matches = await bcrypt.compare(password, user ? user.password : UNKNOWN_USER_HASH);
    if (!user || !matches) {
      return res.status(401).json({ error: 'Wrong email or password' });
    }

    sendSession(res, 200, user);
  } catch (error) {
    next(error);
  }
};

// POST /api/auth/register
export const register = async (req, res, next) => {
  try {
    const fields = [req.body?.name, req.body?.email, req.body?.password];
    if (fields.some((value) => typeof value !== 'string')) {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }
    const name = fields[0].trim();
    const email = fields[1].trim().toLowerCase();
    const password = fields[2];

    if (!name || name.length > 60) {
      return res.status(400).json({ error: 'Enter a name of up to 60 characters' });
    }
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ error: 'Enter a complete email address' });
    }
    // bcrypt ignores everything after 72 bytes
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ error: 'The password must be 8 to 72 characters long' });
    }

    // Registration only ever creates operators; admins are created with npm run create-user
    const user = await User.create({ name, email, role: 'operator', password: await bcrypt.hash(password, 10) });
    sendSession(res, 201, user);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'This email already has an account. Log in instead.' });
    }
    next(error);
  }
};
