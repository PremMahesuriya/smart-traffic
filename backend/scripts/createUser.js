// Creates a dashboard login: npm run create-user
import readline from 'readline';
import { Writable } from 'stream';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/database.js';
import User from '../models/User.js';

dotenv.config();

let hidden = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (!hidden) process.stdout.write(chunk, encoding);
    done();
  },
});
const rl = readline.createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();

const ask = async (question, { secret = false } = {}) => {
  process.stdout.write(question);
  hidden = secret;
  const { value = '' } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  return value;
};

const main = async () => {
  const name = (await ask('Name: ')).trim();
  const email = (await ask('Email: ')).trim().toLowerCase();
  const role = (await ask('Role (admin/operator) [operator]: ')).trim() || 'operator';
  const password = await ask('Password (8-72 characters, not shown): ', { secret: true });
  rl.close();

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
