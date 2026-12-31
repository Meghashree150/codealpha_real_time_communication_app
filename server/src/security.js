import jwt from 'jsonwebtoken';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
export const signToken = (id, secret) => jwt.sign({}, secret, { subject: id, expiresIn: '2h', algorithm: 'HS256' });
export function verifyToken(token, secret) {
  const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
  if (typeof payload.sub !== 'string') throw new Error('Invalid token');
  return payload.sub;
}
export function encryptFile(data, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
}
export function decryptFile(data, key) {
  const cipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]);
}
export function authenticate(store, config) {
  return async (req, res, next) => {
    try {
      const match = /^Bearer (.+)$/.exec(req.headers.authorization || '');
      if (!match) return res.status(401).json({ error: 'Sign in required.' });
      const user = await store.userById(verifyToken(match[1], config.secret));
      if (!user) return res.status(401).json({ error: 'Invalid session.' });
      req.user = user;
      next();
    } catch { res.status(401).json({ error: 'Invalid or expired session.' }); }
  };
}
export async function memberRoom(store, code, userId) {
  if (!/^[a-f0-9]{16}$/.test(code || '')) return null;
  const room = await store.findRoom(code);
  return room?.members.includes(userId) ? room : null;
}
