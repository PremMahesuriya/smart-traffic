// Creates a test login with a random password: npm run create-test-user
// Running it again replaces the password.
import { randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { ask, closePrompt } from './prompt.js';

dotenv.config();

const EMAIL = 'test@example.com';

const main = async () => {
  console.log('Paste the MONGODB_URI of the live site, or press Enter to use the local database.');
  const answer = (await ask('Connection string (not shown): ', { secret: true })).trim();
  closePrompt();

  const uri = answer || process.env.MONGODB_URI || 'mongodb://localhost:27017/smart_traffic';
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });

  const password = randomBytes(9).toString('base64url');
  await User.findOneAndUpdate(
    { email: EMAIL },
    { name: 'Test operator', role: 'operator', password: await bcrypt.hash(password, 10) },
    { upsert: true, runValidators: true }
  );

  console.log(`\nTest login for the ${answer ? 'live site' : 'local dashboard'}:`);
  console.log(`  Email:    ${EMAIL}`);
  console.log(`  Password: ${password}`);
};

main()
  .catch((err) => {
    console.error(`Could not create the test login: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
