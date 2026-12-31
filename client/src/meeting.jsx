import React, { useEffect, useRef, useState } from 'react';
import { Video, VideoOff, Mic, MicOff, MonitorUp, PenTool, Files, PhoneOff, Copy, UsersRound, Download, Upload, X, Eraser, Trash2, Radio, Check } from 'lucide-react';
import { useMeeting } from './useMeeting';
import { api, downloadFile } from './api';

function VideoTile({ stream, name, muted = false, hidden = false, label }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream || null; }, [stream]);
  return <div className="video-tile">
    <video ref={ref} autoPlay playsInline muted={muted} className={hidden ? 'video-hidden' : ''}/>
    {(!stream || hidden) && <div className="video-placeholder">{name?.slice(0, 1).toUpperCase() || '?'}</div>}
    <div className="tile-name">{name}{label && <span> · {label}</span>}</div>
  </div>;
}
function Whiteboard({ strokes, draw, clear }) {
  const canvas = useRef(null), previous = useRef(null), lastMove = useRef(0);
  const [color, setColor] = useState('#7455ed'), [width, setWidth] = useState(4), [erase, setErase] = useState(false);
  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    ctx.clearRect(0, 0, 1200, 700);
    for (const s of strokes) {
      ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
      ctx.strokeStyle = s.color; ctx.lineWidth = s.width; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s.from.x * 1200, s.from.y * 700);
      ctx.lineTo(s.to.x * 1200, s.to.y * 700); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }, [strokes]);
  const position = e => {
    const r = canvas.current.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) };
  };
  return <div className="whiteboard"><div className="board-tools">
    <button className={!erase ? 'tool-active' : ''} onClick={() => setErase(false)} title="Pen"><PenTool size={17}/></button>
    <button className={erase ? 'tool-active' : ''} onClick={() => setErase(true)} title="Eraser"><Eraser size={17}/></button>
    <input aria-label="Pen color" type="color" value={color} onChange={e => setColor(e.target.value)}/>
    <input aria-label="Brush size" type="range" min="1" max="30" value={width} onChange={e => setWidth(Number(e.target.value))}/>
    <button onClick={clear} title="Clear board"><Trash2 size={17}/></button>
  </div><canvas ref={canvas} width="1200" height="700"
    onPointerDown={e => { previous.current = position(e); e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerMove={e => {
      if (!previous.current || performance.now() - lastMove.current < 35) return;
      lastMove.current = performance.now();
      const to = position(e); draw({ from: previous.current, to, color, width, erase }); previous.current = to;
    }}
    onPointerUp={() => { previous.current = null; }} onPointerCancel={() => { previous.current = null; }}/></div>;
}
export function Meeting({ code, session, onLeave }) {
  const m = useMeeting(code, session.token);
  const [panel, setPanel] = useState(''), [message, setMessage] = useState(''), [copied, setCopied] = useState(false), [uploading, setUploading] = useState(false);
  const fileInput = useRef(null);
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(''), 4000); return () => clearTimeout(t); }, [message]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.origin + '/?room=' + code);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    } catch { setMessage('Copy this meeting code: ' + code); }
  };
  const upload = async e => {
    const file = e.target.files?.[0]; if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setMessage('File must be 10 MB or smaller.'); e.target.value = ''; return; }
    const body = new FormData(); body.append('file', file); setUploading(true);
    try { await api('/rooms/' + code + '/files', { token: session.token, method: 'POST', body }); await m.refreshFiles(); }
    catch (err) { setMessage(err.message); } finally { setUploading(false); if (fileInput.current) fileInput.current.value = ''; }
  };
  const download = async f => { try { await downloadFile(f.id, f.name, session.token); } catch (e) { setMessage(e.message); } };
  const togglePanel = p => setPanel(old => old === p ? '' : p);
  return <div className="meeting-shell">
    <header className="meeting-header"><div className="brand"><span className="brand-mark"><Video size={22}/></span><span>Real Time<span className="brand-dot">.</span></span></div>
      <div className="meeting-title"><strong>Meeting room</strong><span><i className={m.status === 'Connected' ? 'live' : ''}/> {m.status}</span></div>
      <button className="secondary" onClick={copy}>{copied ? <Check size={17}/> : <Copy size={17}/>} {copied ? 'Copied' : 'Copy invite'}</button>
    </header>
    <div className={'meeting-body ' + (panel ? 'with-panel' : '')}>
      <main className="stage"><div className="stage-heading"><div><div className="eyebrow">LIVE WORKSPACE</div><h1>Meeting room</h1></div><span className="count"><UsersRound size={16}/> {Object.keys(m.peers).length + 1}</span></div>
        {m.error && <div className="form-error" role="alert">{m.error} <button onClick={() => m.setError('')}>Dismiss</button></div>}
        <div className="video-grid"><VideoTile stream={m.local} name={session.user.name} muted hidden={!m.camera && !m.sharing} label={m.sharing ? 'Screen' : 'You'}/>
          {Object.entries(m.peers).map(([id, p]) => <VideoTile key={id} stream={p.stream} name={p.name || 'Participant'}/>)}</div>
        <p className="room-code">Meeting code <strong>{code}</strong></p>
      </main>
      {panel && <aside className="meeting-panel"><div className="panel-heading"><h2>{panel === 'board' ? 'Whiteboard' : 'Shared files'}</h2><button className="icon-button" onClick={() => setPanel('')} aria-label="Close panel"><X size={19}/></button></div>
        {panel === 'board' ? <Whiteboard strokes={m.strokes} draw={m.draw} clear={m.clear}/> : <>
          <input ref={fileInput} type="file" hidden onChange={upload} accept=".pdf,.txt,.png,.jpg,.jpeg,.webp,.csv,.docx,.pptx,.xlsx,.zip"/>
          <button className="primary" onClick={() => fileInput.current.click()} disabled={uploading}><Upload size={17}/> {uploading ? 'Uploading…' : 'Upload file'}</button>
          <p className="muted-text">Maximum file size 10 MB.</p>
          {!m.files.length && <p className="muted-text">No files shared yet.</p>}
          {m.files.map(f => <div className="file-row" key={f.id}><Files size={18}/><span>{f.name}<small>{Math.ceil(f.size / 1024)} KB</small></span><button className="icon-button" onClick={() => download(f)} aria-label={'Download ' + f.name}><Download size={17}/></button></div>)}
        </>}
      </aside>}
    </div>
    <footer className="meeting-toolbar">
      <button className={'control ' + (!m.mic ? 'off' : '')} onClick={m.toggleMic}>{m.mic ? <Mic size={20}/> : <MicOff size={20}/>}<span>{m.mic ? 'Mute' : 'Unmute'}</span></button>
      <button className={'control ' + (!m.camera ? 'off' : '')} onClick={m.toggleCamera}>{m.camera ? <Video size={20}/> : <VideoOff size={20}/>}<span>Camera</span></button>
      <button className={'control ' + (m.sharing ? 'selected' : '')} onClick={m.toggleShare}><MonitorUp size={20}/><span>{m.sharing ? 'Stop share' : 'Share'}</span></button>
      <button className={'control ' + (panel === 'board' ? 'selected' : '')} onClick={() => togglePanel('board')}><PenTool size={20}/><span>Board</span></button>
      <button className={'control ' + (panel === 'files' ? 'selected' : '')} onClick={() => togglePanel('files')}><Files size={20}/><span>Files</span></button>
      <span className="toolbar-divider"/><button className="control leave" onClick={onLeave}><PhoneOff size={20}/><span>Leave</span></button>
    </footer>
    {message && <div className="toast" role="alert">{message}</div>}
  </div>;
}
