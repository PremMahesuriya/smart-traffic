import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Compared against when the email is unknown, so both cases take the same time
const UNKNOWN_USER_HASH = bcrypt.hashSync('no-such-user', 10);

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

    const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '8h',
    });
    res.json({ token, user: { name: user.name, role: user.role } });
  } catch (error) {
    next(error);
  }
};
