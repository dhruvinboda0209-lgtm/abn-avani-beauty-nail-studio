/**
 * Secure One-Time Initial Administrator Setup Script for ABN Studio (MongoDB).
 *
 * SECURITY:
 * - Reads ADMIN_EMAIL and ADMIN_PASSWORD from server/.env or prompts interactively.
 * - Never hardcodes admin passwords in source files or frontend code.
 *
 * Usage:
 *   npm run setup:admin
 */
import '../config/env.js';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).trim());
}

function validateStrongPassword(pw) {
  if (!pw || pw.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/\d/.test(pw)) {
    return 'Password must contain uppercase, lowercase letters, and at least one number.';
  }
  return null;
}

async function main() {
  const rl = readline.createInterface({ input, output });
  try {
    const adminEmail = (
      process.env.ADMIN_EMAIL?.trim() ||
      (await rl.question('Initial Admin Email: ')).trim()
    ).toLowerCase();

    if (!isValidEmail(adminEmail)) {
      console.error('Error: A valid ADMIN_EMAIL is required.');
      process.exitCode = 1;
      return;
    }

    await connectDB();
    const existing = await User.findOne({ email: adminEmail });

    const rawPhone =
      process.env.ADMIN_PHONE?.trim() ||
      existing?.phone ||
      (await rl.question('Admin Mobile Number (10 digits): ')).trim();
    const adminPhone = rawPhone.replace(/\D/g, '');

    const adminPassword =
      process.env.ADMIN_PASSWORD?.trim() ||
      (await rl.question('Initial Admin Password (min 8 chars, upper, lower, digit): '));
    const adminName =
      process.env.ADMIN_NAME?.trim() ||
      existing?.fullName ||
      'ABN Studio Administrator';

    if (adminPhone.length < 10 || adminPhone.length > 15) {
      console.error('Error: A valid 10–15 digit mobile number is required.');
      process.exitCode = 1;
      return;
    }
    const pwErr = validateStrongPassword(adminPassword);
    if (pwErr) {
      console.error(`Error: ${pwErr}`);
      process.exitCode = 1;
      return;
    }

    const passwordHash = await bcrypt.hash(adminPassword, 12);

    if (existing) {
      existing.fullName = adminName;
      existing.phone = adminPhone;
      existing.passwordHash = passwordHash;
      existing.role = 'admin';
      existing.isActive = true;
      existing.termsAccepted = true;
      existing.termsAcceptedAt = existing.termsAcceptedAt || new Date();
      await existing.save();
      console.log(`Updated administrator account for: ${adminEmail}`);
    } else {
      await User.create({
        fullName: adminName,
        email: adminEmail,
        phone: adminPhone,
        passwordHash,
        role: 'admin',
        isActive: true,
        termsAccepted: true,
        termsAcceptedAt: new Date(),
      });
      console.log(`Created administrator account for: ${adminEmail}`);
    }

    console.log('Sign In URL: /login (redirects automatically to /admin/dashboard)');
  } catch (err) {
    console.error('Failed to configure administrator account:', err.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
