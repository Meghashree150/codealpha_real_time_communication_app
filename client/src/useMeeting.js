import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from './api';
export function useMeeting(code, token) {
  const [local, setLocal] = useState(null);
  const [peers, setPeers] = useState({});
  const [mic, setMic] = useState(true);
  const [camera, setCamera] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState('Connecting');
  const [error, setError] = useState('');
  const [strokes, setStrokes] = useState([]);
  const [files, setFiles] = useState([]);
  const socket = useRef(null), media = useRef(null), screen = useRef(null);
  const connections = useRef(new Map()), pending = useRef(new Map()), ice = useRef([]);
  const fail = useCallback(e => setError(e.message || String(e)), []);
  const refreshFiles = useCallback(async () => {
    try { setFiles((await api('/rooms/' + code + '/files', { token })).files); } catch (e) { fail(e); }
  }, [code, token, fail]);
  useEffect(() => {
    let disposed = false;
    const closePeer = id => {
      connections.current.get(id)?.close();
      connections.current.delete(id); pending.current.delete(id);
      setPeers(old => { const copy = { ...old }; delete copy[id]; return copy; });
    };
    const ensurePeer = (id, name) => {
      if (connections.current.has(id)) {
        if (name) setPeers(old => ({ ...old, [id]: { ...old[id], name } }));
        return connections.current.get(id);
      }
      const pc = new RTCPeerConnection({ iceServers: ice.current });
      connections.current.set(id, pc);
      if (name) setPeers(old => ({ ...old, [id]: { ...old[id], name } }));
      const stream = media.current;
      if (stream) for (const track of stream.getTracks()) {
        const outgoing = track.kind === 'video' && screen.current ? screen.current.getVideoTracks()[0] : track;
        pc.addTrack(outgoing, stream);
      }
      for (const kind of ['audio', 'video']) {
        if (!stream?.getTracks().some(t => t.kind === kind)) pc.addTransceiver(kind, { direction: 'sendrecv' });
      }
      pc.onicecandidate = e => { if (e.candidate) socket.current?.emit('signal', { to: id, signal: { candidate: e.candidate.toJSON() } }); };
      const remote = new MediaStream();
      pc.ontrack = e => {
        if (!remote.getTracks().some(t => t.id === e.track.id)) remote.addTrack(e.track);
        setPeers(old => ({ ...old, [id]: { ...old[id], stream: remote } }));
      };
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') fail(new Error('A peer connection failed. Check your network or TURN configuration.')); };
      return pc;
    };
    const sendOffer = async (id, name) => {
      const pc = ensurePeer(id, name);
      await pc.setLocalDescription(await pc.createOffer());
      socket.current?.emit('signal', { to: id, signal: { description: pc.localDescription.toJSON() } });
    };
    async function start() {
      try {
        let stream;
        try {
          if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera and microphone require HTTPS or localhost.');
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        } catch {
          stream = new MediaStream();
          if (!disposed) {
            setMic(false); setCamera(false);
            fail(new Error('Camera or microphone unavailable. You can still use the shared board and files.'));
          }
        }
        if (disposed) { stream.getTracks().forEach(t => t.stop()); return; }
        media.current = stream; setLocal(stream);
        const config = await api('/ice', { token });
        if (disposed) return;
        ice.current = config.iceServers;
        const s = io({ auth: { token }, autoConnect: false });
        socket.current = s;
        s.on('connect', () => {
          s.emit('room:join', code, async result => {
            if (disposed) return;
            if (result.error) { fail(new Error(result.error)); setStatus('Disconnected'); s.disconnect(); return; }
            setStatus('Connected'); setStrokes(result.strokes || []);
            refreshFiles();
            for (const p of result.peers) { try { await sendOffer(p.id, p.name); } catch (e) { fail(e); } }
          });
        });
        s.on('connect_error', e => { setStatus('Disconnected'); fail(e); });
        s.on('disconnect', () => {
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
                await pc.setLocalDescription(await pc.createAnswer());
                s.emit('signal', { to: from, signal: { description: pc.localDescription.toJSON() } });
              }
            } else if (signal.candidate) {
              if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate);
              else pending.current.set(from, [...(pending.current.get(from) || []), signal.candidate]);
            }
          } catch (e) { fail(e); }
        });
        s.on('board:stroke', stroke => setStrokes(old => [...old, stroke].slice(-2000)));
        s.on('board:cleared', () => setStrokes([]));
        s.on('files:changed', refreshFiles);
        s.connect();
      } catch (e) { if (!disposed) { fail(e); setStatus('Unable to connect'); } }
    }
    start();
    return () => {
      disposed = true;
      socket.current?.disconnect(); socket.current = null;
      for (const pc of connections.current.values()) pc.close();
      connections.current.clear(); pending.current.clear();
      media.current?.getTracks().forEach(t => t.stop());
      screen.current?.getTracks().forEach(t => t.stop());
      media.current = null; screen.current = null;
    };
  }, [code, token, fail, refreshFiles]);
  const toggleMic = () => {
    const track = media.current?.getAudioTracks()[0];
    if (track) { track.enabled = !track.enabled; setMic(track.enabled); }
  };
  const toggleCamera = () => {
    const track = media.current?.getVideoTracks()[0];
    if (track) { track.enabled = !track.enabled; setCamera(track.enabled); }
  };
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
    if (!socket.current?.connected) return;
    socket.current.emit('board:stroke', stroke);
  };
  const clear = () => socket.current?.emit('board:clear');
  return { local, peers, mic, camera, sharing, status, error, setError, strokes, files, refreshFiles, toggleMic, toggleCamera, toggleShare, draw, clear };
}
