import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from './api';
export function useMeeting(code, token) {
  const [local, setLocal] = useState(null);
  const [peers, setPeers] = useState({});
  const [mic, setMic] = useState(false);
  const [camera, setCamera] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState('Connecting');
  const [error, setError] = useState('');
  const [strokes, setStrokes] = useState([]);
  const [files, setFiles] = useState([]);
  const [messages, setMessages] = useState([]);
  const [fileError, setFileError] = useState('');
  const [filesLoading, setFilesLoading] = useState(false);
  const socket = useRef(null), media = useRef(null), screen = useRef(null);
  const joined = useRef(false), boardPending = useRef(new Map()), retryBoard = useRef(null);
  const connections = useRef(new Map()), pending = useRef(new Map()), ice = useRef([]);
  const fail = useCallback(e => setError(e.message || String(e)), []);
  const flushBoard = useCallback(() => {
    const s = socket.current;
    if (!s?.connected || !joined.current) return;
    for (const [id, item] of boardPending.current) {
      if (item.sending) continue;
      item.sending = true;
      s.timeout(20000).emit('board:stroke', item.stroke, (err, result) => {
        if (!boardPending.current.has(id)) return;
        item.sending = false;
        if (err) {
          if (!retryBoard.current) retryBoard.current = setTimeout(() => {
            retryBoard.current = null; flushBoard();
          }, 1500);
        } else {
          boardPending.current.delete(id);
          if (result?.error) {
            setStrokes(old => old.filter(stroke => stroke.id !== id));
            fail(new Error(result.error));
          }
        }
      });
    }
  }, [fail]);
  const refreshFiles = useCallback(async () => {
    setFilesLoading(true);
    try { setFiles((await api('/rooms/' + code + '/files', { token })).files); setFileError(''); return true; }
    catch (e) { setFileError(e.message); return false; }
    finally { setFilesLoading(false); }
  }, [code, token]);
  useEffect(() => {
    let disposed = false;
    const closePeer = id => {
      connections.current.get(id)?.close();
      connections.current.delete(id); pending.current.delete(id);
      setPeers(old => { const copy = { ...old }; delete copy[id]; return copy; });
    };
    const outgoing = kind => kind === 'video' && screen.current
      ? screen.current.getVideoTracks()[0] : media.current?.getTracks().find(t => t.kind === kind) || null;
    const ensurePeer = (id, name, initiate = false) => {
      if (connections.current.has(id)) {
        if (name) setPeers(old => ({ ...old, [id]: { ...old[id], name } }));
        return connections.current.get(id);
      }
      const pc = new RTCPeerConnection({ iceServers: ice.current });
      connections.current.set(id, pc);
      if (name) setPeers(old => ({ ...old, [id]: { ...old[id], name } }));
      if (initiate) for (const kind of ['audio', 'video']) {
        const track = outgoing(kind);
        pc.addTransceiver(track || kind, { direction: 'sendrecv', streams: media.current ? [media.current] : [] });
      }
      pc.onicecandidate = e => { if (e.candidate) socket.current?.emit('signal', { to: id, signal: { candidate: e.candidate.toJSON() } }); };
      const remote = new MediaStream();
      pc.ontrack = e => {
        if (!remote.getTracks().some(t => t.id === e.track.id)) remote.addTrack(e.track);
        setPeers(old => ({ ...old, [id]: { ...old[id], stream: new MediaStream(remote.getTracks()) } }));
      };
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') fail(new Error('A peer connection failed. Check your network or TURN configuration.')); };
      return pc;
    };
    const sendOffer = async (id, name) => {
      const pc = ensurePeer(id, name, true);
      await pc.setLocalDescription(await pc.createOffer());
      socket.current?.emit('signal', { to: id, signal: { description: pc.localDescription.toJSON() } });
    };
    async function start() {
      try {
        media.current = new MediaStream(); setLocal(media.current);
        const config = await api('/ice', { token });
        if (disposed) return;
        ice.current = config.iceServers;
        const s = io({ auth: { token }, autoConnect: false, transports: ['websocket', 'polling'], tryAllTransports: true });
        socket.current = s;
        s.on('connect', () => {
          s.emit('room:join', code, async result => {
            if (disposed) return;
            if (result.error) { fail(new Error(result.error)); setStatus('Disconnected'); s.disconnect(); return; }
            joined.current = true;
            setStatus('Connected');
            setStrokes(() => {
              const saved = result.strokes || [];
              const ids = new Set(saved.map(stroke => stroke.id));
              return [...saved, ...[...boardPending.current.values()].map(item => item.stroke).filter(stroke => !ids.has(stroke.id))].slice(-2000);
            });
            setMessages(result.messages || []);
            flushBoard();
            refreshFiles();
            for (const p of result.peers) { try { await sendOffer(p.id, p.name); } catch (e) { fail(e); } }
          });
        });
        s.on('connect_error', e => { setStatus('Disconnected'); fail(e); });
        s.on('disconnect', () => {
          joined.current = false;
          for (const item of boardPending.current.values()) item.sending = false;
          setStatus('Reconnecting');
          for (const id of [...connections.current.keys()]) closePeer(id);
        });
        s.on('peer:joined', p => { if (p.id !== s.id) ensurePeer(p.id, p.name); });
        s.on('peer:left', p => closePeer(p.id));
        s.on('signal', async ({ from, signal }) => {
          try {
            const pc = ensurePeer(from);
            if (signal.description) {
              await pc.setRemoteDescription(signal.description);
              for (const candidate of pending.current.get(from) || []) await pc.addIceCandidate(candidate);
              pending.current.delete(from);
              if (signal.description.type === 'offer') {
                for (const transceiver of pc.getTransceivers()) {
                  const kind = transceiver.receiver.track.kind;
                  if (!['audio', 'video'].includes(kind)) continue;
                  transceiver.direction = 'sendrecv';
                  await transceiver.sender.replaceTrack(outgoing(kind));
                }
                await pc.setLocalDescription(await pc.createAnswer());
                s.emit('signal', { to: from, signal: { description: pc.localDescription.toJSON() } });
              }
            } else if (signal.candidate) {
              if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate);
              else pending.current.set(from, [...(pending.current.get(from) || []), signal.candidate]);
            }
          } catch (e) { fail(e); }
        });
        s.on('board:stroke', stroke => setStrokes(old => stroke.id && old.some(s => s.id === stroke.id)
          ? old : [...old, stroke].slice(-2000)));
        s.on('board:cleared', () => setStrokes([]));
        s.on('files:changed', refreshFiles);
        s.on('chat:message', message => setMessages(old => old.some(m => m.id === message.id)
          ? old : [...old, message].slice(-200)));
        s.connect();
        // Collaboration can start while the browser is asking for media permission.
        const acquire = async () => {
          if (!navigator.mediaDevices?.getUserMedia) {
            fail(new Error('Camera and microphone require HTTPS or localhost.')); return;
          }
          let tracks = [];
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            tracks = stream.getTracks();
          } catch {
            const results = await Promise.allSettled([
              navigator.mediaDevices.getUserMedia({ audio: true }),
              navigator.mediaDevices.getUserMedia({ video: true })
            ]);
            tracks = results.flatMap(r => r.status === 'fulfilled' ? r.value.getTracks() : []);
          }
          if (disposed) { tracks.forEach(t => t.stop()); return; }
          media.current = new MediaStream(tracks);
          if (!screen.current) setLocal(media.current);
          setMic(tracks.some(t => t.kind === 'audio'));
          setCamera(tracks.some(t => t.kind === 'video'));
          for (const pc of connections.current.values()) for (const t of pc.getTransceivers()) {
            const kind = t.receiver.track.kind;
            if (kind === 'audio' || (kind === 'video' && !screen.current)) {
              await t.sender.replaceTrack(outgoing(kind));
            }
          }
          if (!tracks.length) fail(new Error('Camera and microphone unavailable. You can still use the board and files.'));
        };
        acquire().catch(e => { if (!disposed) fail(e); });
      } catch (e) { if (!disposed) { fail(e); setStatus('Unable to connect'); } }
    }
    start();
    return () => {
      disposed = true;
      joined.current = false;
      clearTimeout(retryBoard.current); retryBoard.current = null; boardPending.current.clear();
      socket.current?.disconnect(); socket.current = null;
      for (const pc of connections.current.values()) pc.close();
      connections.current.clear(); pending.current.clear();
      media.current?.getTracks().forEach(t => t.stop());
      screen.current?.getTracks().forEach(t => t.stop());
      media.current = null; screen.current = null;
    };
  }, [code, token, fail, refreshFiles, flushBoard]);
  const toggleDevice = async kind => {
    const update = kind === 'audio' ? setMic : setCamera;
    let track = media.current?.getTracks().find(t => t.kind === kind && t.readyState === 'live');
    if (track) { track.enabled = !track.enabled; update(track.enabled); return; }
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Media devices require HTTPS or localhost.');
      const acquired = await navigator.mediaDevices.getUserMedia(kind === 'audio' ? { audio: true } : { video: true });
      track = acquired.getTracks().find(t => t.kind === kind);
      if (!track || !media.current) { acquired.getTracks().forEach(t => t.stop()); return; }
      const tracks = media.current.getTracks().filter(t => t.kind !== kind);
      media.current = new MediaStream([...tracks, track]);
      if (!screen.current) setLocal(media.current);
      for (const pc of connections.current.values()) {
        const sender = pc.getTransceivers().find(t => t.receiver.track.kind === kind)?.sender;
        if (sender && !(kind === 'video' && screen.current)) await sender.replaceTrack(track);
      }
      update(true);
    } catch { fail(new Error((kind === 'audio' ? 'Microphone' : 'Camera') + ' access was denied or unavailable. Check browser permissions and try again.')); }
  };
  const toggleMic = () => toggleDevice('audio');
  const toggleCamera = () => toggleDevice('video');
  const replaceVideo = async track => {
    for (const pc of connections.current.values()) {
      const sender = pc.getTransceivers().find(t => t.receiver.track.kind === 'video')?.sender;
      if (sender) await sender.replaceTrack(track);
    }
  };
  const stopShare = async () => {
    const stream = screen.current;
    if (!stream) return;
    screen.current = null;
    stream.getTracks().forEach(t => t.stop());
    setSharing(false); setLocal(media.current);
    try { await replaceVideo(media.current?.getVideoTracks()[0] || null); } catch (e) { fail(e); }
  };
  const toggleShare = async () => {
    if (screen.current) return stopShare();
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screen.current = stream;
      stream.getVideoTracks()[0].onended = stopShare;
      await replaceVideo(stream.getVideoTracks()[0]);
      setLocal(stream); setSharing(true);
    } catch (e) { fail(e); }
  };
  const draw = stroke => {
    const segment = { ...stroke, id: crypto.randomUUID() };
    boardPending.current.set(segment.id, { stroke: segment, sending: false });
    setStrokes(old => [...old, segment].slice(-2000));
    flushBoard();
  };
  const clear = () => socket.current?.emit('board:clear');
  const sendMessage = text => new Promise((resolve, reject) => {
    if (!socket.current?.connected) return reject(new Error('Reconnect to the meeting to send messages.'));
    socket.current.timeout(15000).emit('chat:send', text, (err, result) => {
      if (err || result?.error) reject(new Error(result?.error || 'Message could not be sent. Please try again.'));
      else resolve();
    });
  });
  return { local, peers, mic, camera, sharing, status, error, setError, strokes, files, fileError, filesLoading, messages, sendMessage, refreshFiles, toggleMic, toggleCamera, toggleShare, draw, clear };
}
