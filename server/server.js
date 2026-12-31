import './config/env.js';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import { syncInitialAdminFromEnv } from './config/bootstrapAdmin.js';
import {
  connectDB,
  getLastDatabaseError,
  isDatabaseConfigured,
  isDatabaseConnected,
  isDatabaseConnecting,
} from './config/db.js';
import { isCloudinaryConfigured } from './config/cloudinary.js';
import { envStatus } from './config/env.js';
import { isJwtSecretConfigured } from './middleware/authMiddleware.js';
import { getEmailProvider, isSmtpConfigured } from './utils/email.js';
import { isRazorpayConfigured } from './utils/razorpay.js';
import {
  errorHandler,
  notFoundHandler,
} from './middleware/errorMiddleware.js';
import { sanitizeRequestInputs } from './middleware/sanitizeMiddleware.js';
import adminRoutes from './routes/adminRoutes.js';
import appointmentRoutes from './routes/appointmentRoutes.js';
import authRoutes from './routes/authRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import productRoutes from './routes/productRoutes.js';
import userRoutes from './routes/userRoutes.js';

function getAllowedOrigins() {
  const configured =
    process.env.CLIENT_URL || 'http://localhost:5173,http://127.0.0.1:5173';
  const list = configured
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (
    list.includes('http://localhost:5173') &&
    !list.includes('http://127.0.0.1:5173')
  ) {
    list.push('http://127.0.0.1:5173');
  }
  return list;
}

const DEV_LAN_ORIGIN_REGEX =
  /^http:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}):(5173|4173)$/i;

function isOriginAllowed(origin, allowedOrigins) {
  const normalized = origin.replace(/\/+$/, '');
  if (allowedOrigins.includes(normalized)) return true;
  if (process.env.NODE_ENV !== 'production' && DEV_LAN_ORIGIN_REGEX.test(normalized)) {
    return true;
  }
  return false;
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = getAllowedOrigins();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (isOriginAllowed(origin, allowedOrigins)) {
          return callback(null, true);
        }
        const err = new Error(`Origin ${origin} is not permitted by CORS.`);
        err.statusCode = 403;
        return callback(err);
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'test' ? 2000 : 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      ok: false,
      message: 'Too many requests from this IP. Please slow down briefly.',
    },
  });

  app.use('/api', apiLimiter);
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(cookieParser());
  app.use(sanitizeRequestInputs);

  app.get('/api/health', (_req, res) => {
    const dbConnected = isDatabaseConnected();
    const dbConnectingNow = isDatabaseConnecting();
    const dbConfigured = isDatabaseConfigured();
    const jwtOk = isJwtSecretConfigured();
    const ready = dbConnected && jwtOk;

    let statusMessage = 'Backend and MongoDB Atlas are connected.';
    if (!dbConfigured) {
      statusMessage =
        'MONGODB_URI in server/.env is missing or still has placeholder values.';
    } else if (dbConnectingNow) {
      statusMessage = 'Connecting to MongoDB Atlas cluster...';
    } else if (!dbConnected) {
      statusMessage =
        getLastDatabaseError() ||
        'MongoDB Atlas connection is not established yet.';
    } else if (!jwtOk) {
      statusMessage =
        'JWT_SECRET in server/.env is missing, placeholder text, or shorter than 16 characters.';
    }

    return res.status(ready ? 200 : 503).json({
      ok: ready,
      service: 'abn-studio-api',
      server: 'online',
      database: dbConnected
        ? 'connected'
        : dbConnectingNow
          ? 'connecting'
          : 'disconnected',
      envLoaded: envStatus.loaded,
      dbConfigured,
      jwtConfigured: jwtOk,
      cloudinaryConfigured: isCloudinaryConfigured(),
      emailConfigured: isSmtpConfigured(),
      emailProvider: getEmailProvider(),
      smtpConfigured: isSmtpConfigured(),
      razorpayConfigured: isRazorpayConfigured(),
      razorpayMode: isRazorpayConfigured()
        ? process.env.RAZORPAY_KEY_ID?.trim().startsWith('rzp_live_')
          ? 'live'
          : 'test'
        : 'unconfigured',
      message: statusMessage,
      timestamp: new Date().toISOString(),
    });
  });

  // Require verified live DB + real JWT secret before handling operational API requests
  app.use('/api', (_req, res, next) => {
    if (!isDatabaseConnected()) {
      const reason = !isDatabaseConfigured()
        ? 'MONGODB_URI in server/.env is missing or still contains placeholder values.'
        : getLastDatabaseError() ||
          'Database connection is unavailable. Check MongoDB Atlas network access and credentials.';
      return res.status(503).json({
        ok: false,
        message: reason,
      });
    }
    if (!isJwtSecretConfigured()) {
      return res.status(503).json({
        ok: false,
        message:
          'JWT_SECRET in server/.env is missing, placeholder text, or too short (min 16 characters).',
      });
    }
    next();
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', productRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

async function isPortOpenLocally(port) {
  const tryConnect = (host) =>
    new Promise((resolve) => {
      const socket = net.createConnection({ port, host });
      socket.setTimeout(700);
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('timeout', () => {
        socket.destroy();
        resolve(false);
      });
      socket.once('error', () => {
        socket.destroy();
        resolve(false);
      });
    });

  return (await tryConnect('127.0.0.1')) || (await tryConnect('::1'));
}

/**
 * Checks safely before listening whether `port` is already occupied by an
 * existing ABN backend instance vs an unrelated app (never kills anything automatically).
 */
export async function probePortStatus(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: AbortSignal.timeout(1000),
    });
    const data = await res.json().catch(() => null);
    if (data && data.service === 'abn-studio-api') {
      return {
        inUse: true,
        isAbnInstance: true,
        healthStatus: res.status,
        database: data.database || 'unknown',
      };
    }
    return { inUse: true, isAbnInstance: false };
  } catch {
    const open = await isPortOpenLocally(port);
    return { inUse: open, isAbnInstance: false };
  }
}

async function startServer() {
  const dbConfigured = isDatabaseConfigured();
  const jwtOk = isJwtSecretConfigured();

  console.log(
    `[Env] server/.env loaded: ${envStatus.loaded} | MONGODB_URI valid format: ${dbConfigured} | JWT_SECRET ready: ${jwtOk} | Cloudinary configured: ${isCloudinaryConfigured()}`
  );

  if (!jwtOk) {
    console.warn(
      '[Auth] JWT_SECRET in server/.env is missing, placeholder text, or shorter than 16 characters.'
    );
  }

  const port = Number.parseInt(String(process.env.PORT || '5000'), 10);
  const portState = await probePortStatus(port);

  if (portState.inUse) {
    if (portState.isAbnInstance) {
      console.warn(
        `[Server] Port ${port} is already occupied by an existing ABN Studio backend instance (HTTP ${portState.healthStatus}, database: ${portState.database}). Skipping duplicate server startup.`
      );
      console.warn(
        `[Server] To stop the existing ABN backend safely in PowerShell: Get-NetTCPConnection -LocalPort ${port} -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess }`
      );
      return;
    }

    console.error(
      `[Server] Port ${port} is occupied by another application (not ABN Studio). Leaving that process untouched.`
    );
    console.error(
      `[Server] Either stop that application manually or change PORT=5001 in server/.env (and VITE_API_URL=http://localhost:5001/api in .env.local).`
    );
    process.exitCode = 1;
    return;
  }

  const app = createApp();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(
      `[Server] ABN Express server listening on http://0.0.0.0:${port} (CORS allowed: ${getAllowedOrigins().join(', ')})`
    );
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[Server] Port ${port} became occupied before startup finished. Avoid running duplicate backend instances.`
      );
    } else {
      console.error(`[Server] Port ${port} listen error:`, err.message);
    }
    process.exitCode = 1;
  });

  if (!dbConfigured) {
    console.warn(
      '[MongoDB] Not connected: MONGODB_URI in server/.env is missing or still contains placeholder values.'
    );
    console.warn(
      '[Server] Running in restricted health-only mode (database endpoints return 503 until MongoDB Atlas connects).'
    );
    return;
  }

  try {
    await connectDB();
    await syncInitialAdminFromEnv().catch((err) => {
      console.warn('[Admin Bootstrap] Skipped:', err?.message || 'Unknown error');
    });
  } catch (err) {
    console.error('[MongoDB] Connection failed:', err.message);
    console.warn(
      '[Server] Running in restricted health-only mode (database endpoints return 503 until MongoDB Atlas connects).'
    );
  }
}

const isEntryScript =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryScript) {
  void startServer();
}
