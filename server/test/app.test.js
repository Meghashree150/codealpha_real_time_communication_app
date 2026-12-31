import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import request from 'supertest';
import { io as connect } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { attachRealtime } from '../src/realtime.js';
import { encryptFile, decryptFile } from '../src/security.js';

function testStore() {
  const users = [], rooms = [], files = [];
  return {
    async createUser(data) { const u = { ...data, id: randomUUID() }; users.push(u); return u; },
    async findUser(email) { return users.find(u => u.email === email); },
    async userById(id) { return users.find(u => u.id === id); },
    async createRoom(data) { rooms.push(data); return data; },
    async findRoom(code) { return rooms.find(r => r.code === code); },
    async addMember(code, id) { const r = rooms.find(r => r.code === code); if (r && !r.members.includes(id)) r.members.push(id); return r; },
    async stroke(code, s) { rooms.find(r => r.code === code).strokes.push(s); },
    async clearBoard(code) { rooms.find(r => r.code === code).strokes = []; },
    async message(code, message) { const r = rooms.find(r => r.code === code); (r.messages ||= []).push(message); },
    async createFile(data) { const f = { ...data, id: randomUUID() }; files.push(f); return f; },
    async listFiles(code) { return files.filter(f => f.room === code); },
    async findFile(id) { return files.find(f => f.id === id); }
  };
}
let app, server, io, config, directory;
before(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), 'realtime-test-'));
  config = { secret: 'test-secret-with-more-than-32-characters', fileKey: randomBytes(32), origin: 'http://localhost:5173', uploads: directory };
  const store = testStore();
  app = createApp(store, config); server = http.createServer(app);
  io = attachRealtime(server, store, config); app.set('io', io);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
});
after(async () => {
  await new Promise(resolve => io.close(resolve));
  await fs.rm(directory, { recursive: true, force: true });
});
const register = async (email, name) => {
  const r = await request(app).post('/api/auth/register').send({ email, name, password: 'secure-password-123' }).expect(201);
  return r.body;
};
const bearer = token => 'Bearer ' + token;
test('authentication validates input and protects private routes', async () => {
  await request(app).post('/api/auth/register').send({ email: 'bad', password: 'x' }).expect(400);
  const user = await register('alice@example.com', 'Alice');
  assert.equal(user.user.passwordHash, undefined);
  await request(app).get('/api/auth/me').expect(401);
  await request(app).get('/api/auth/me').set('Authorization', bearer(user.token)).expect(200);
  await request(app).post('/api/auth/login').send({ email: 'alice@example.com', password: 'wrong-password' }).expect(401);
  await request(app).post('/api/auth/login').send({ email: 'ALICE@example.com', password: 'secure-password-123' }).expect(200);
  await request(app).post('/api/auth/register').send({ email: 'alice@example.com', name: 'Alice', password: 'secure-password-123' }).expect(409);
});
test('room access, encrypted uploads and downloads', async () => {
  const a = await register('owner@example.com', 'Owner'), b = await register('guest@example.com', 'Guest');
  const room = (await request(app).post('/api/rooms').set('Authorization', bearer(a.token)).expect(201)).body.code;
  await request(app).get('/api/rooms/' + room + '/files').set('Authorization', bearer(b.token)).expect(403);
  await request(app).post('/api/rooms/join').set('Authorization', bearer(b.token)).send({ code: room }).expect(200);
  const upload = await request(app).post('/api/rooms/' + room + '/files').set('Authorization', bearer(a.token))
    .attach('file', Buffer.from('hello meeting'), 'notes.txt').expect(201);
  const file = upload.body.file;
  const stored = await fs.readFile(path.join(directory, (await fs.readdir(directory))[0]));
  assert.notEqual(stored.toString(), 'hello meeting');
  const download = await request(app).get('/api/files/' + file.id).set('Authorization', bearer(b.token)).expect(200);
  assert.equal(download.body.toString(), 'hello meeting');
  await request(app).post('/api/rooms/' + room + '/files').set('Authorization', bearer(a.token))
    .attach('file', Buffer.from('bad'), 'script.exe').expect(400);
});
test('socket authentication and whiteboard synchronization', async () => {
  const a = await register('socket-a@example.com', 'Alice'), b = await register('socket-b@example.com', 'Bob');
  const room = (await request(app).post('/api/rooms').set('Authorization', bearer(a.token)).expect(201)).body.code;
  await request(app).post('/api/rooms/join').set('Authorization', bearer(b.token)).send({ code: room }).expect(200);
  const url = 'http://127.0.0.1:' + server.address().port;
  const open = token => new Promise((resolve, reject) => {
    const s = connect(url, { auth: { token }, forceNew: true, transports: ['websocket'] });
    s.once('connect', () => resolve(s)); s.once('connect_error', e => { s.close(); reject(e); });
  });
  await assert.rejects(open('invalid'));
  const x = await open(a.token), y = await open(b.token);
  try {
    const join = s => new Promise(resolve => s.emit('room:join', room, resolve));
    assert.equal((await join(x)).peers.length, 0);
    const joined = await join(y);
    assert.equal(joined.peers.length, 1);
    assert.equal(joined.peers[0].id, x.id);
    const signaling = new Promise(resolve => x.once('signal', resolve));
    y.emit('signal', { to: x.id, signal: { description: { type: 'offer', sdp: 'test-offer' } } });
    assert.deepEqual(await signaling, { from: y.id, signal: { description: { type: 'offer', sdp: 'test-offer' } } });
    const stroke = { from: { x: .1, y: .2 }, to: { x: .3, y: .4 }, color: '#123abc', width: 4, erase: false };
    const received = new Promise(resolve => y.once('board:stroke', resolve));
    x.emit('board:stroke', stroke);
    assert.deepEqual(await received, stroke);
    const chat = new Promise(resolve => x.once('chat:message', resolve));
    const sent = new Promise(resolve => y.emit('chat:send', 'Hello from guest', resolve));
    assert.equal((await sent).ok, true);
    const message = await chat;
    assert.equal(message.text, 'Hello from guest');
    assert.equal(message.name, 'Bob');
    const reply = new Promise(resolve => y.once('chat:message', resolve));
    x.emit('chat:send', 'Hello from host');
    assert.equal((await reply).text, 'Hello from host');
    const invalid = await new Promise(resolve => x.emit('chat:send', '   ', resolve));
    assert.ok(invalid.error);
  } finally { x.close(); y.close(); }
});
test('file encryption authenticates the ciphertext', () => {
  const key = randomBytes(32), data = Buffer.from('private');
  const encrypted = encryptFile(data, key);
  assert.deepEqual(decryptFile(encrypted, key), data);
  encrypted[encrypted.length - 1] ^= 1;
  assert.throws(() => decryptFile(encrypted, key));
});
