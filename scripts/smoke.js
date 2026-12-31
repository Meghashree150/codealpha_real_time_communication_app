import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer as createVite } from 'vite';
import { createApp } from '../server/src/app.js';
import { attachRealtime } from '../server/src/realtime.js';
import { openLocalStore } from '../server/src/local-store.js';

const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'realtime-smoke-'));
let vite, server, io;
try {
  const store = await openLocalStore(directory);
  const config = { secret: randomBytes(48).toString('hex'), fileKey: randomBytes(32), origin: 'http://localhost:5173', uploads: path.join(directory, 'uploads') };
  const app = createApp(store, config);
  server = http.createServer(app); io = attachRealtime(server, store, config); app.set('io', io);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const target = 'http://127.0.0.1:' + server.address().port;
  vite = await createVite({
    configFile: fileURLToPath(new URL('../client/vite.config.js', import.meta.url)),
    root: fileURLToPath(new URL('../client', import.meta.url)),
    server: { host: '127.0.0.1', port: 0, proxy: { '/api': target, '/socket.io': { target, ws: true } } }
  });
  await vite.listen();
  const base = 'http://127.0.0.1:' + vite.httpServer.address().port;
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Real Time Communication App/);
  const post = async (url, body, token) => {
    const res = await fetch(base + '/api' + url, { method: 'POST', headers: {
      'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {})
    }, body: JSON.stringify(body || {}) });
    assert.ok(res.ok, 'Request failed: ' + url + ' (' + res.status + ')');
    return res.json();
  };
  const account = await post('/auth/register', { name: 'Smoke Test', email: 'smoke@example.com', password: 'test-password-123' });
  const room = await post('/rooms', {}, account.token);
  assert.match(room.code, /^[a-f0-9]{16}$/);
  const reopened = await openLocalStore(directory);
  assert.equal((await reopened.findRoom(room.code)).owner, account.user.id);
  console.log('Smoke test passed: Vite, API proxy, registration, room creation and local persistence.');
} finally {
  await vite?.close();
  if (io) await new Promise(resolve => io.close(resolve));
  else if (server?.listening) await new Promise(resolve => server.close(resolve));
  await fs.rm(directory, { recursive: true, force: true });
}
