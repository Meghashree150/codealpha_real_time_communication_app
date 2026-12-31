import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
export const root = fileURLToPath(new URL('../../', import.meta.url));
dotenv.config({ path: path.join(root, '.env') });
export function getConfig(env = process.env) {
  const secret = env.JWT_SECRET || '';
  const key = env.FILE_ENCRYPTION_KEY || '';
  if (secret.length < 32 || !/^[a-fA-F0-9]{64}$/.test(key)) {
    throw new Error('Set JWT_SECRET (32+ characters) and FILE_ENCRYPTION_KEY (64 hex characters) in .env.');
  }
  const storageMode = env.STORAGE_MODE || 'mongo';
  if (!['mongo', 'postgres', 'local', 'demo'].includes(storageMode) || (env.NODE_ENV === 'production' && storageMode === 'local')) {
    throw new Error('Use MongoDB or PostgreSQL storage in production.');
  }
  if (storageMode === 'postgres' && !env.DATABASE_URL) throw new Error('Set DATABASE_URL for PostgreSQL.');
  if (storageMode === 'demo' && !env.DEMO_NOTICE) throw new Error('Demo storage requires a visible DEMO_NOTICE.');
  return {
    port: Number(env.PORT || 5000), mongo: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/realtime_communication',
    secret, storageMode, databaseUrl: env.DATABASE_URL, fileKey: Buffer.from(key, 'hex'),
    origin: env.CLIENT_ORIGIN || env.RENDER_EXTERNAL_URL || 'http://localhost:5173',
    demoNotice: env.DEMO_NOTICE || '',
    production: env.NODE_ENV === 'production',
    uploads: storageMode === 'demo' ? path.join(os.tmpdir(), 'rtc-demo-uploads') : path.join(root, 'server', 'uploads'),
    turn: env.TURN_URL && env.TURN_USERNAME && env.TURN_PASSWORD
      ? { urls: env.TURN_URL, username: env.TURN_USERNAME, credential: env.TURN_PASSWORD } : null
  };
}
