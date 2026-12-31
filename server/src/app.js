import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { z } from 'zod';
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { authenticate, signToken, memberRoom, encryptFile, decryptFile } from './security.js';
import { root } from './config.js';
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const publicUser = u => ({ id: u.id, name: u.name, email: u.email });
const publicFile = f => ({ id: f.id, name: f.name, size: f.size, createdAt: f.createdAt });
const registration = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email().max(254).transform(s => s.toLowerCase()),
  password: z.string().min(10).max(72).refine(s => Buffer.byteLength(s) <= 72, 'Password exceeds 72 bytes.')
});
const login = registration.pick({ email: true, password: true });
export function createApp(store, config) {
  const app = express();
  app.disable('x-powered-by');
  if (config.production) app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: config.origin }));
  app.use(express.json({ limit: '32kb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/public-config', (_req, res) => res.json({ demoNotice: config.demoNotice || '' }));
  const auth = authenticate(store, config);
  app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }));
  app.use('/api/rooms/join', rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }));
  app.post('/api/auth/register', wrap(async (req, res) => {
    const data = registration.parse(req.body);
    if (await store.findUser(data.email)) return res.status(409).json({ error: 'Email already registered.' });
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await store.createUser({ name: data.name, email: data.email, passwordHash });
    res.status(201).json({ user: publicUser(user), token: signToken(user.id, config.secret) });
  }));
  app.post('/api/auth/login', wrap(async (req, res) => {
    const data = login.parse(req.body);
    const user = await store.findUser(data.email);
    if (!user || !await bcrypt.compare(data.password, user.passwordHash)) return res.status(401).json({ error: 'Invalid email or password.' });
    res.json({ user: publicUser(user), token: signToken(user.id, config.secret) });
  }));
  app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));
  app.get('/api/ice', auth, (_req, res) => res.json({ iceServers: [
    { urls: 'stun:stun.l.google.com:19302' }, ...(config.turn ? [config.turn] : [])
  ] }));
  app.post('/api/rooms', auth, wrap(async (req, res) => {
    const code = randomBytes(8).toString('hex');
    await store.createRoom({ code, owner: req.user.id, members: [req.user.id], strokes: [] });
    res.status(201).json({ code });
  }));
  app.post('/api/rooms/join', auth, wrap(async (req, res) => {
    const code = z.string().regex(/^[a-f0-9]{16}$/).parse(req.body.code);
    const room = await store.addMember(code, req.user.id);
    if (!room) return res.status(404).json({ error: 'Meeting not found.' });
    res.json({ code });
  }));
  const roomAccess = wrap(async (req, res, next) => {
    const room = await memberRoom(store, req.params.code, req.user.id);
    if (!room) return res.status(403).json({ error: 'Meeting access denied.' });
    req.room = room;
    next();
  });
  app.get('/api/rooms/:code/files', auth, roomAccess, wrap(async (req, res) => {
    res.json({ files: (await store.listFiles(req.params.code)).map(publicFile) });
  }));
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0 } });
  app.post('/api/rooms/:code/files', auth, roomAccess, upload.single('file'), wrap(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Choose a file.' });
    const name = path.basename(req.file.originalname.replaceAll('\\', '/')).replace(/[\x00-\x1f\x7f]/g, '').slice(0, 180);
    const ext = path.extname(name).toLowerCase();
    if (!['.pdf', '.txt', '.png', '.jpg', '.jpeg', '.webp', '.csv', '.docx', '.pptx', '.xlsx', '.zip'].includes(ext)) {
      return res.status(400).json({ error: 'This file type is not allowed.' });
    }
    const storage = randomUUID();
    const encrypted = encryptFile(req.file.buffer, config.fileKey);
    const location = store.putBlob ? null : path.join(config.uploads, storage);
    if (store.putBlob) await store.putBlob(storage, encrypted);
    else {
      await fs.mkdir(config.uploads, { recursive: true });
      await fs.writeFile(location, encrypted, { flag: 'wx' });
    }
    let file;
    try {
      file = await store.createFile({ room: req.params.code, uploader: req.user.id, storage, name, size: req.file.size });
    } catch (err) {
      if (store.deleteBlob) await store.deleteBlob(storage).catch(() => {});
      else await fs.unlink(location).catch(() => {});
      throw err;
    }
    req.app.get('io')?.to(req.params.code).emit('files:changed');
    res.status(201).json({ file: publicFile(file) });
  }));
  app.get('/api/files/:id', auth, wrap(async (req, res) => {
    const file = await store.findFile(req.params.id);
    if (!file || !await memberRoom(store, file.room, req.user.id)) return res.status(403).json({ error: 'File access denied.' });
    const encrypted = store.getBlob ? await store.getBlob(file.storage) : await fs.readFile(path.join(config.uploads, file.storage));
    const bytes = decryptFile(encrypted, config.fileKey);
    res.setHeader('Cache-Control', 'no-store');
    res.attachment(file.name);
    res.type('application/octet-stream');
    res.send(bytes);
  }));
  if (config.production) {
    const dist = path.join(root, 'client', 'dist');
    app.use(express.static(dist));
    app.get('*', (req, res, next) => req.path.startsWith('/api/') ? next() : res.sendFile(path.join(dist, 'index.html')));
  }
  app.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use((err, _req, res, _next) => {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.issues[0]?.message || 'Invalid input.' });
    if (err instanceof multer.MulterError) return res.status(400).json({ error: 'Upload exceeds the allowed limits.' });
    if (err.code === 11000 || err.code === '23505') return res.status(409).json({ error: 'Email already registered.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  });
  return app;
}
