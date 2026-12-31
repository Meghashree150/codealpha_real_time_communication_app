import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { root } from './config.js';

// Single-process development storage. Production uses MongoDB.
export async function openLocalStore(directory = path.join(root, 'server', 'data')) {
  const location = path.join(directory, 'store.json');
  await fs.mkdir(directory, { recursive: true });
  let state = { users: [], rooms: [], files: [] };
  try { state = JSON.parse(await fs.readFile(location, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  let queue = Promise.resolve();
  const mutate = fn => {
    const operation = queue.then(async () => {
      const next = structuredClone(state);
      const result = fn(next);
      const temporary = location + '.tmp';
      await fs.writeFile(temporary, JSON.stringify(next), { mode: 0o600 });
      await fs.rename(temporary, location);
      state = next;
      return structuredClone(result);
    });
    queue = operation.catch(() => {});
    return operation;
  };
  const id = () => randomBytes(12).toString('hex');
  return {
    createUser: data => mutate(s => {
      if (s.users.some(u => u.email === data.email)) throw Object.assign(new Error('Duplicate email'), { code: 11000 });
      const u = { ...data, id: id() }; s.users.push(u); return u;
    }),
    findUser: async email => state.users.find(u => u.email === email) || null,
    userById: async id => state.users.find(u => u.id === id) || null,
    createRoom: data => mutate(s => { s.rooms.push(data); return data; }),
    findRoom: async code => state.rooms.find(r => r.code === code) || null,
    addMember: (code, id) => mutate(s => {
      const r = s.rooms.find(r => r.code === code);
      if (!r) return null;
      if (!r.members.includes(id)) r.members.push(id);
      return r;
    }),
    stroke: (code, stroke) => mutate(s => {
      const r = s.rooms.find(r => r.code === code);
      r.strokes.push(stroke); r.strokes = r.strokes.slice(-2000);
    }),
    clearBoard: code => mutate(s => { s.rooms.find(r => r.code === code).strokes = []; }),
    message: (code, message) => mutate(s => {
      const room = s.rooms.find(r => r.code === code);
      room.messages = [...(room.messages || []), message].slice(-200);
    }),
    createFile: data => mutate(s => {
      const f = { ...data, id: id(), createdAt: new Date().toISOString() }; s.files.push(f); return f;
    }),
    listFiles: async code => state.files.filter(f => f.room === code).reverse(),
    findFile: async id => state.files.find(f => f.id === id) || null
  };
}
