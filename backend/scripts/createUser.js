// Creates a dashboard login: npm run create-user
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/database.js';
import User from '../models/User.js';
import { ask, closePrompt } from './prompt.js';

dotenv.config();

const main = async () => {
  const name = (await ask('Name: ')).trim();
  const email = (await ask('Email: ')).trim().toLowerCase();
  const role = (await ask('Role (admin/operator) [operator]: ')).trim() || 'operator';
  const password = await ask('Password (8-72 characters, not shown): ', { secret: true });
  closePrompt();

  if (!name || !email) throw new Error('Name and email are required.');
  // bcrypt ignores everything after 72 bytes
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('The password must be 8 to 72 characters long.');
  }

  await connectDB(process.env.MONGODB_URI || 'mongodb://localhost:27017/smart_traffic');
  if (await User.exists({ email })) throw new Error(`${email} already has an account.`);
  await User.create({ name, email, role, password: await bcrypt.hash(password, 10) });
  console.log(`Created ${role} account for ${email}.`);
};

main()
  .catch((err) => {
    console.error(`Could not create the user: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
