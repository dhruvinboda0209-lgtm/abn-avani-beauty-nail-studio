import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import {
  clearAuthCookie,
  signAuthCookie,
} from '../middleware/authMiddleware.js';
import { User } from '../models/User.js';
import { isSmtpConfigured, sendPasswordResetEmail } from '../utils/email.js';

const BCRYPT_ROUNDS = 12;

function normalizePhone(phone = '') {
  return String(phone).replace(/\D/g, '').slice(0, 15);
}

export async function registerCustomer(req, res, next) {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = normalizePhone(req.body.phone);
    const password = String(req.body.password || '');

    const existing = await User.findOne({
      $or: [{ email }, { phone }],
    }).lean();

    if (existing) {
      if (existing.email === email) {
        return res.status(409).json({
          ok: false,
          message:
            'An account with this email is already registered. Please sign in instead.',
        });
      }
      return res.status(409).json({
        ok: false,
        message: 'An account with this mobile number is already registered.',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Strictly assign role = 'customer' regardless of any extra body payload
    const created = await User.create({
      fullName,
      email,
      phone,
      passwordHash,
      role: 'customer',
      termsAccepted: true,
      termsAcceptedAt: new Date(),
    });

    const token = signAuthCookie(res, created);

    return res.status(201).json({
      ok: true,
      token,
      user: created.toSafeProfile(),
      addresses: created.toSafeAddresses(),
    });
  } catch (err) {
    next(err);
  }
}

export async function loginCustomer(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        ok: false,
        message: 'Incorrect email address or password. Please check and try again.',
      });
    }

    const matched = await bcrypt.compare(password, user.passwordHash);
    if (!matched) {
      return res.status(401).json({
        ok: false,
        message: 'Incorrect email address or password. Please check and try again.',
      });
    }

    if (user.isActive === false) {
      clearAuthCookie(res);
      return res.status(403).json({
        ok: false,
        message:
          'Your account has been deactivated. Please contact ABN Studio.',
      });
    }

    const rememberMe = req.body.rememberMe !== false;
    const token = signAuthCookie(res, user, { rememberMe });

    return res.json({
      ok: true,
      token,
      user: user.toSafeProfile(),
      addresses: user.toSafeAddresses(),
    });
  } catch (err) {
    next(err);
  }
}

export async function loginAdmin(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        ok: false,
        message: 'Invalid administrator credentials.',
      });
    }

    const matched = await bcrypt.compare(password, user.passwordHash);
    if (!matched) {
      return res.status(401).json({
        ok: false,
        message: 'Invalid administrator credentials.',
      });
    }

    if (user.role !== 'admin' && user.role !== 'staff') {
      clearAuthCookie(res);
      return res.status(403).json({
        ok: false,
        message:
          'Access denied. Only authorised ABN administrators can sign in to the Admin Portal.',
      });
    }

    if (user.isActive === false) {
      clearAuthCookie(res);
      return res.status(403).json({
        ok: false,
        message: 'This administrator account is currently deactivated.',
      });
    }

    const rememberMe = req.body.rememberMe !== false;
    const token = signAuthCookie(res, user, { rememberMe });

    return res.json({
      ok: true,
      token,
      user: user.toSafeProfile(),
    });
  } catch (err) {
    next(err);
  }
}

export function logoutUser(_req, res) {
  clearAuthCookie(res);
  return res.json({ ok: true });
}

export function getMe(req, res) {
  return res.json({
    ok: true,
    user: req.user.toSafeProfile(),
    addresses: req.user.toSafeAddresses(),
  });
}

function isTrustedResetOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  const clean = origin.trim().replace(/\/+$/, '');
  const configuredList = (
    process.env.CLIENT_URL || 'http://localhost:5173,http://127.0.0.1:5173'
  )
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (configuredList.includes(clean)) return true;

  if (process.env.NODE_ENV !== 'production') {
    return /^http:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}):(5173|4173)$/i.test(
      clean
    );
  }
  return false;
}

export async function forgotPassword(req, res, next) {
  try {
    if (!isSmtpConfigured()) {
      return res.status(503).json({
        ok: false,
        message:
          'Password recovery email service is unavailable right now because mail delivery is not configured on the server.',
      });
    }

    const email = String(req.body.email || '').trim().toLowerCase();
    const user = await User.findOne({ email });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto
        .createHash('sha256')
        .update(rawToken)
        .digest('hex');

      user.resetPasswordTokenHash = tokenHash;
      user.resetPasswordExpiresAt = new Date(Date.now() + 20 * 60 * 1000);
      await user.save();

      const requestOrigin = req.get('origin')?.trim().replace(/\/+$/, '');
      const fallbackOrigin = (
        process.env.CLIENT_URL?.split(',')[0]?.trim() || 'http://localhost:5173'
      ).replace(/\/+$/, '');
      const clientOrigin = isTrustedResetOrigin(requestOrigin)
        ? requestOrigin
        : fallbackOrigin;
      const resetUrl = `${clientOrigin}/reset-password?token=${rawToken}`;

      try {
        await sendPasswordResetEmail({
          toEmail: user.email,
          fullName: user.fullName,
          resetUrl,
        });
      } catch (mailErr) {
        user.resetPasswordTokenHash = null;
        user.resetPasswordExpiresAt = null;
        await user.save();
        console.error(
          '[Email] Password reset delivery failed:',
          mailErr?.message || 'Unknown mail error'
        );
        return res.status(502).json({
          ok: false,
          message:
            'Unable to deliver the password recovery email right now. Please try again shortly.',
        });
      }
    }

    // Never reveal whether the email exists in the system
    return res.json({
      ok: true,
      message:
        'If an account exists for that email address, a time-limited, single-use recovery link has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

export async function validateResetToken(req, res, next) {
  try {
    const rawToken = String(req.query.token || '').trim();
    if (rawToken.length < 16) {
      return res.status(400).json({
        ok: false,
        message:
          'This password recovery link is invalid or incomplete. Please request a new reset link.',
      });
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');

    const validUser = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    })
      .select('_id')
      .lean();

    if (!validUser) {
      return res.status(400).json({
        ok: false,
        message:
          'This password recovery link is invalid or has expired. Please request a new reset link.',
      });
    }

    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const rawToken = String(req.body.token || '').trim();
    const newPassword = String(req.body.password || '');

    const tokenHash = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

    if (!user) {
      return res.status(400).json({
        ok: false,
        message:
          'This password reset link is invalid or has expired. Please request a new reset link.',
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    clearAuthCookie(res);

    return res.json({
      ok: true,
      message: 'Your password has been updated successfully.',
    });
  } catch (err) {
    next(err);
  }
}
