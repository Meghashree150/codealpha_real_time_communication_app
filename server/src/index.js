import http from 'node:http';
import mongoose from 'mongoose';
import os from 'node:os';
import path from 'node:path';
import { getConfig } from './config.js';
import { mongoStore } from './store.js';
import { openLocalStore } from './local-store.js';
import { openPostgresStore } from './postgres-store.js';
import { createApp } from './app.js';
import { attachRealtime } from './realtime.js';
const config = getConfig();
if (config.storageMode === 'mongo') await mongoose.connect(config.mongo);
const store = config.storageMode === 'local' ? await openLocalStore()
  : config.storageMode === 'demo' ? await openLocalStore(path.join(os.tmpdir(), 'rtc-demo-data'))
  : config.storageMode === 'postgres' ? await openPostgresStore(config.databaseUrl) : mongoStore;
const app = createApp(store, config);
const server = http.createServer(app);
const io = attachRealtime(server, store, config);
app.set('io', io);
server.listen(config.port, () => console.log(`Real Time Communication App listening on http://localhost:${config.port}`));
for (const event of ['SIGINT', 'SIGTERM']) process.on(event, () => {
  io.close(async () => { await store.close?.(); await mongoose.disconnect(); process.exit(0); });
});
