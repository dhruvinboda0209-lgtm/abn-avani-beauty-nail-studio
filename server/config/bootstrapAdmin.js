import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';

const PLACEHOLDER_RE = /(your[-_]|placeholder|choose[-_]?a|example|<|>)/i;

export function isValidAdminEnvConfig() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? '';
  const password = process.env.ADMIN_PASSWORD?.trim() ?? '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return false;
  if (password.length < 8 || PLACEHOLDER_RE.test(password)) return false;
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return false;
  }
  return true;
}

/**
 * Safely provisions or promotes the initial administrator defined by ADMIN_EMAIL and
 * ADMIN_PASSWORD in server/.env without hardcoding secrets in source files.
 * Once the account already holds role === 'admin', startup preserves subsequent
 * admin dashboard password changes unless `npm run setup:admin` is run manually.
 */
export async function syncInitialAdminFromEnv() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? '';
  const adminPassword = process.env.ADMIN_PASSWORD ?? '';
  if (!adminEmail || !adminPassword.trim()) {
    return { status: 'skipped_unconfigured' };
  }

  if (!isValidAdminEnvConfig()) {
    console.warn(
      '[Admin Bootstrap] ADMIN_EMAIL / ADMIN_PASSWORD in server/.env is invalid or too weak (needs valid email + 8+ chars with upper, lower, number).'
    );
    return { status: 'skipped_invalid' };
  }

  const existing = await User.findOne({ email: adminEmail });
  if (existing && existing.role === 'admin') {
    return { status: 'already_admin', email: adminEmail };
  }

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const adminName =
    process.env.ADMIN_NAME?.trim() ||
    existing?.fullName ||
    'ABN Studio Administrator';
  const adminPhone =
    process.env.ADMIN_PHONE?.trim().replace(/\D/g, '') ||
    existing?.phone ||
    '9974253029';

  if (existing) {
    existing.fullName = adminName;
    existing.phone = adminPhone;
    existing.passwordHash = passwordHash;
    existing.role = 'admin';
    existing.isActive = true;
    existing.termsAccepted = true;
    existing.termsAcceptedAt = existing.termsAcceptedAt || new Date();
    await existing.save();
    console.log(`[Admin Bootstrap] Promoted initial admin user: ${adminEmail}`);
    return { status: 'promoted', email: adminEmail };
  }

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
  console.log(`[Admin Bootstrap] Created initial admin account: ${adminEmail}`);
  return { status: 'created', email: adminEmail };
}
