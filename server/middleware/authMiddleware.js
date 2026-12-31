import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

export const AUTH_COOKIE_NAME = 'abn_token';

const JWT_PLACEHOLDER_PATTERN =
  /(your[_-].*secret|secret[_-]?key|replace[_-]with|change[_-]this|placeholder|example[_-]secret)/i;

export function isJwtSecretConfigured() {
  const secret = process.env.JWT_SECRET?.trim() ?? '';
  return secret.length >= 16 && !JWT_PLACEHOLDER_PATTERN.test(secret);
}

function getJwtSecret() {
  if (!isJwtSecretConfigured()) {
    throw new Error(
      'JWT_SECRET must be set to a real random secret (at least 16 characters, non-placeholder) in server/.env.'
    );
  }
  return process.env.JWT_SECRET.trim();
}

export function getCookieOptions({ rememberMe = true } = {}) {
  const isProduction = process.env.NODE_ENV === 'production';
  const base = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
  if (rememberMe) {
    return { ...base, maxAge: 7 * 24 * 60 * 60 * 1000 };
  }
  return base;
}

export function signAuthCookie(res, user, { rememberMe = true } = {}) {
  const token = jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    getJwtSecret(),
    {
      expiresIn: rememberMe
        ? process.env.JWT_EXPIRES_IN?.trim() || '7d'
        : '12h',
    }
  );
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions({ rememberMe }));
  return token;
}

export function extractAuthToken(req) {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (cookieToken && typeof cookieToken === 'string') {
    return cookieToken;
  }
  const authHeader = req.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return null;
}

export function clearAuthCookie(res) {
  const { maxAge: _unused, ...opts } = getCookieOptions({ rememberMe: true });
  void _unused;
  res.clearCookie(AUTH_COOKIE_NAME, opts);
}

export async function requireAuth(req, res, next) {
  try {
    const token = extractAuthToken(req);
    if (!token) {
      return res.status(401).json({
        ok: false,
        message: 'Authentication required. Please sign in to continue.',
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.sub);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({
        ok: false,
        message: 'Your session is no longer valid. Please sign in again.',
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

    req.user = user;
    next();
  } catch (err) {
    clearAuthCookie(res);
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return res.status(401).json({
        ok: false,
        message: 'Your login session has expired. Please sign in again.',
      });
    }
    next(err);
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractAuthToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.sub);
    req.user = user || null;
    next();
  } catch {
    req.user = null;
    next();
  }
}
