import dns from 'node:dns';
import mongoose from 'mongoose';

const PLACEHOLDER_PATTERNS = [
  '<username>',
  '<password>',
  '<db_user>',
  '<db_password>',
  '<cluster>',
  'your-cluster',
  'your_cluster',
  'your-username',
  'your_username',
  'your-password',
  'your_password',
  'your_mongodb',
];

let connectionListenersRegistered = false;
let lastDbError = null;
let dbConnecting = false;

export function getLastDatabaseError() {
  return lastDbError;
}

export function isDatabaseConnecting() {
  return dbConnecting || mongoose.connection.readyState === 2;
}

export function isDatabaseConfigured() {
  const uri = process.env.MONGODB_URI?.trim() ?? '';
  if (!uri) return false;
  if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
    return false;
  }
  const lower = uri.toLowerCase();
  return !PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern));
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

function getFallbackDnsServers() {
  const configured = process.env.MONGODB_DNS_SERVERS?.trim();
  if (configured) {
    return configured
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return ['8.8.8.8', '1.1.1.1'];
}

/**
 * Resolves Windows Node.js c-ares SRV ECONNREFUSED errors when Node defaults to
 * loopback 127.0.0.1 DNS while OS DNS works cleanly.
 */
async function ensureAtlasSrvResolvable(uri) {
  if (!uri.startsWith('mongodb+srv://')) return;

  let srvHost = '';
  try {
    srvHost = `_mongodb._tcp.${new URL(uri).hostname}`;
  } catch {
    return;
  }

  const currentServers = dns.getServers();
  const onlyLoopback =
    currentServers.length === 0 ||
    currentServers.every((s) => s === '127.0.0.1' || s === '::1');

  if (onlyLoopback) {
    const fallback = getFallbackDnsServers();
    dns.setServers(fallback);
    console.log(
      `[MongoDB] Node DNS defaulted to loopback; switching DNS resolver to [${fallback.join(', ')}] for Atlas SRV lookup.`
    );
    return;
  }

  try {
    await dns.promises.resolveSrv(srvHost);
  } catch (err) {
    if (
      err?.code === 'ECONNREFUSED' ||
      err?.code === 'EREFUSED' ||
      err?.code === 'ETIMEOUT'
    ) {
      const fallback = getFallbackDnsServers();
      dns.setServers(fallback);
      console.log(
        `[MongoDB] SRV DNS lookup (${err.code}) retried via [${fallback.join(', ')}].`
      );
    }
  }
}

function formatDatabaseError(err) {
  const msg = err?.message || 'Unknown MongoDB connection error.';
  if (/bad auth|authentication failed/i.test(msg)) {
    return 'MongoDB Atlas authentication failed (bad auth). Check database username & password in MongoDB Atlas -> Database Access, URL-encode special characters in MONGODB_URI, and update server/.env.';
  }
  if (/whitelist|ReplicaSetNoPrimary|ETIMEDOUT|Server selection timed out/i.test(msg)) {
    return 'Could not reach MongoDB Atlas cluster. Verify your IP address is allowed in MongoDB Atlas -> Network Access.';
  }
  return msg;
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim() ?? '';
  const dbName = process.env.MONGODB_DB_NAME?.trim() || 'abn_studio';

  if (!isDatabaseConfigured()) {
    lastDbError =
      'MONGODB_URI is missing or still contains placeholder values in server/.env.';
    throw new Error(lastDbError);
  }

  if (!connectionListenersRegistered) {
    connectionListenersRegistered = true;

    mongoose.connection.on('connected', () => {
      dbConnecting = false;
      lastDbError = null;
      const host = mongoose.connection.host || 'unknown-host';
      const name = mongoose.connection.name || dbName;
      console.log(`[MongoDB] Connected cleanly -> host: ${host}, database: ${name}`);
    });

    mongoose.connection.on('error', (err) => {
      lastDbError = formatDatabaseError(err);
      if (!dbConnecting) {
        console.error('[MongoDB] Connection error:', lastDbError);
      }
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[MongoDB] Connection closed / disconnected.');
    });
  }

  dbConnecting = true;
  try {
    await ensureAtlasSrvResolvable(uri);
    await mongoose.connect(uri, {
      dbName,
      serverSelectionTimeoutMS: 8000,
      family: 4,
    });
    lastDbError = null;
    return mongoose.connection;
  } catch (err) {
    lastDbError = formatDatabaseError(err);
    throw new Error(lastDbError);
  } finally {
    dbConnecting = false;
  }
}
