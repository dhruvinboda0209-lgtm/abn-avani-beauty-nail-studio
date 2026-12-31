import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '../.env');

const result = dotenv.config({ path: envPath });

export const envStatus = {
  loaded: !result.error,
  error: result.error ? result.error.message : null,
  envPath,
};
