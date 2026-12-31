import fs from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const target = fileURLToPath(new URL('../.env', import.meta.url));
const content = [
  'PORT=5000',
  'NODE_ENV=development',
  'STORAGE_MODE=local',
  'MONGODB_URI=mongodb://127.0.0.1:27017/realtime_communication',
  'CLIENT_ORIGIN=http://localhost:5173',
  'JWT_SECRET=' + randomBytes(48).toString('hex'),
  'FILE_ENCRYPTION_KEY=' + randomBytes(32).toString('hex'),
  'TURN_URL=', 'TURN_USERNAME=', 'TURN_PASSWORD=', ''
].join('\n');
try {
  await fs.writeFile(target, content, { flag: 'wx', mode: 0o600 });
  console.log('Created .env with random development secrets and local storage.');
} catch (e) {
  if (e.code !== 'EEXIST') throw e;
  console.log('.env already exists. Existing settings were kept.');
}
