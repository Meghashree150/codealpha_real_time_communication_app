import { Server } from 'socket.io';
import { z } from 'zod';
import { verifyToken, memberRoom } from './security.js';
const point = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });
const stroke = z.object({
  from: point, to: point, color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  width: z.number().min(1).max(30), erase: z.boolean()
});
const signal = z.union([
  z.object({ description: z.object({ type: z.enum(['offer', 'answer']), sdp: z.string().max(100000) }) }),
  z.object({ candidate: z.object({ candidate: z.string().max(4096), sdpMid: z.string().nullable().optional(), sdpMLineIndex: z.number().nullable().optional(), usernameFragment: z.string().nullable().optional() }) })
]);
export function attachRealtime(server, store, config) {
  const io = new Server(server, { cors: { origin: config.origin }, maxHttpBufferSize: 120000 });
  const boardQueues = new Map();
  const queueBoard = (code, action) => {
    const operation = (boardQueues.get(code) || Promise.resolve()).then(action);
    const settled = operation.catch(err => console.error('Whiteboard save failed', err));
    boardQueues.set(code, settled);
    settled.then(() => { if (boardQueues.get(code) === settled) boardQueues.delete(code); });
  };
  io.use(async (socket, next) => {
    try {
      const user = await store.userById(verifyToken(socket.handshake.auth?.token, config.secret));
      if (!user) throw new Error();
      socket.data.user = { id: user.id, name: user.name };
      next();
    } catch { next(new Error('Sign in required.')); }
  });
  io.on('connection', socket => {
    let count = 0, windowStart = Date.now();
    const allowed = () => {
      if (Date.now() - windowStart > 10000) { count = 0; windowStart = Date.now(); }
      return ++count <= 400;
    };
    socket.on('room:join', async (code, reply = () => {}) => {
      try {
        if (socket.data.room || !allowed()) throw new Error();
        const room = await memberRoom(store, code, socket.data.user.id);
        if (!room) throw new Error();
        socket.data.room = code;
        await socket.join(code);
        const peers = [...(io.sockets.adapter.rooms.get(code) || [])]
          .filter(id => id !== socket.id)
          .map(id => ({ name: io.sockets.sockets.get(id).data.user.name, id }));
        reply({ peers, strokes: room.strokes });
        socket.to(code).emit('peer:joined', { id: socket.id, name: socket.data.user.name });
      } catch { reply({ error: 'Meeting access denied.' }); }
    });
    socket.on('signal', data => {
      if (!allowed() || !socket.data.room || typeof data?.to !== 'string') return;
      const target = io.sockets.sockets.get(data.to);
      const parsed = signal.safeParse(data.signal);
      if (target?.data.room === socket.data.room && parsed.success) {
        target.emit('signal', { from: socket.id, signal: parsed.data });
      }
    });
    socket.on('board:stroke', data => {
      if (!allowed() || !socket.data.room) return;
      const parsed = stroke.safeParse(data);
      if (!parsed.success) return;
      const code = socket.data.room;
      queueBoard(code, async () => {
        await store.stroke(code, parsed.data);
        io.to(code).emit('board:stroke', parsed.data);
      });
    });
    socket.on('board:clear', () => {
      if (!allowed() || !socket.data.room) return;
      const code = socket.data.room;
      queueBoard(code, async () => {
        await store.clearBoard(code);
        io.to(code).emit('board:cleared');
      });
    });
    socket.on('disconnect', () => {
      if (socket.data.room) socket.to(socket.data.room).emit('peer:left', { id: socket.id });
    });
  });
  return io;
}
