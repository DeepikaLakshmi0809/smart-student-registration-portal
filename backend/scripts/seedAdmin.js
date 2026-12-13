import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import User from '../models/User.js';

await connectDatabase();
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const name = process.env.ADMIN_NAME || 'Portal Administrator';
if (!email || !password || password.length < 12) {
  throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in backend/.env.');
}
const hash = await bcrypt.hash(password, 12);
await User.findOneAndUpdate(
  { email },
  { email, password: hash, role: 'admin', isVerified: true },
  { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
);
console.log(`Administrator account ready for ${name} (${email}).`);
await mongoose.disconnect();
