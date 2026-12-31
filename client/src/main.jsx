import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Video, LayoutDashboard, CalendarDays, Settings2, LogOut, Plus, ArrowUpRight, Link2, ShieldCheck, ArrowRight, X, Radio, Menu } from 'lucide-react';
import { api } from './api';
import { Meeting } from './meeting';
import './style.css';
import './responsive.css';

function Brand() {
  return <div className="brand"><span className="brand-mark"><Video size={23} strokeWidth={2.4}/></span><span className="brand-name">Real Time<span className="brand-dot">.</span><small>Communication App</small></span></div>;
}
function Avatar({ name, size = '' }) {
  return <span className={'avatar ' + size}>{(name || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase()}</span>;
}
function Illustration() {
  return <div className="hero-art" aria-hidden="true">
    <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/>
    <div className="art-window">
      <div className="art-bar"><i/><i/><i/><span>Meeting room</span></div>
      <div className="art-grid">
        <div className="art-tile tile-one"><svg viewBox="0 0 100 85"><path d="M12 85c4-23 19-32 38-32s35 9 39 32" fill="#875fe8"/><ellipse cx="50" cy="35" rx="19" ry="23" fill="#f4ae91"/><path d="M30 36c-6-27 13-33 24-31 15 2 21 13 15 31-3-14-11-18-17-19-4 9-14 14-22 19" fill="#362455"/></svg><small>Alex</small></div>
        <div className="art-tile tile-two"><svg viewBox="0 0 100 85"><path d="M11 85c5-23 20-33 39-33s35 10 40 33" fill="#28a89f"/><ellipse cx="50" cy="34" rx="18" ry="23" fill="#b87356"/><path d="M31 30c-4-22 15-30 28-24 12 4 16 14 11 27-5-10-11-15-19-16-5 8-14 10-20 13" fill="#302039"/></svg><small>Sam</small></div>
        <div className="art-tile tile-three"><svg viewBox="0 0 100 85"><path d="M10 85c5-23 20-32 40-32s35 9 40 32" fill="#ef9b6c"/><path d="M28 40c-4-28 13-37 24-36 19 1 25 15 21 39l6 15H23z" fill="#553143"/><ellipse cx="50" cy="33" rx="17" ry="21" fill="#e8a181"/><path d="M32 30c4-20 13-23 22-23 13 0 18 12 18 24-8-5-16-12-19-17-4 9-13 13-21 16" fill="#553143"/></svg><small>Jordan</small></div>
        <div className="art-tile tile-four"><div className="art-plus">+</div></div>
      </div>
      <div className="art-controls"><i/><i/><i/></div>
    </div>
    <div className="art-badge"><Radio size={15}/> Live session</div>
  </div>;
}
const readHistory = id => {
  try { return JSON.parse(localStorage.getItem('relay-history-' + id) || '[]'); } catch { return []; }
};
function App() {
  const [session, setSession] = useState(() => { try { return JSON.parse(sessionStorage.getItem('relay-session') || 'null'); } catch { return null; } });
  const [checking, setChecking] = useState(!!session);
  const [page, setPage] = useState('Overview');
  const [modal, setModal] = useState('');
  const [room, setRoom] = useState('');
  const [history, setHistory] = useState([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!session) { setChecking(false); return; }
    let active = true;
    api('/auth/me', { token: session.token }).then(({ user }) => {
      if (active) {
        setHistory(readHistory(user.id)); setChecking(false);
        if (new URLSearchParams(location.search).get('room')) setModal('join');
      }
    }).catch(() => { if (active) { sessionStorage.removeItem('relay-session'); setSession(null); setChecking(false); } });
    return () => { active = false; };
  }, [session]);
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 4500); return () => clearTimeout(t); }, [notice]);
  const signedIn = data => {
    sessionStorage.setItem('relay-session', JSON.stringify(data)); setSession(data); setPage('Overview');
    const invite = new URLSearchParams(location.search).get('room');
    if (invite) setModal('join');
  };
  const signOut = () => { sessionStorage.removeItem('relay-session'); setSession(null); setRoom(''); setModal(''); setHistory([]); setPage('Overview'); };
  const enter = code => {
    const next = [{ code, date: new Date().toISOString() }, ...history.filter(h => h.code !== code)].slice(0, 30);
    setHistory(next); localStorage.setItem('relay-history-' + session.user.id, JSON.stringify(next));
    setRoom(code); setModal(''); setMenu(false);
    if (location.search) window.history.replaceState({}, '', location.pathname);
  };
  const create = async () => {
    setBusy(true);
    try { enter((await api('/rooms', { token: session.token, method: 'POST' })).code); }
    catch (e) { setNotice(e.message); } finally { setBusy(false); }
  };
  const join = async code => {
    setBusy(true);
    try { enter((await api('/rooms/join', { token: session.token, method: 'POST', body: { code: code.trim().toLowerCase() } })).code); }
    catch (e) { setNotice(e.message); } finally { setBusy(false); }
  };
  if (checking) return <div className="loading">Opening your workspace…</div>;
  if (!session) return <Auth onSuccess={signedIn}/>;
  if (room) return <Meeting code={room} session={session} onLeave={() => { setRoom(''); setPage('Overview'); }} notify={setNotice}/>;
  const nav = (name, Icon) => <button className={'nav-item ' + (page === name ? 'active' : '')} onClick={() => { setPage(name); setMenu(false); }}><Icon size={19}/>{name}</button>;
  return <div className="app-shell">
    <aside className={'sidebar ' + (menu ? 'sidebar-open' : '')}>
      <Brand/><div className="side-label">WORKSPACE</div>
      <nav>{nav('Overview', LayoutDashboard)}{nav('Meetings', CalendarDays)}{nav('Settings', Settings2)}</nav>
      <div className="side-bottom"><div className="side-profile"><Avatar name={session.user.name}/><div><strong>{session.user.name}</strong><small>Personal workspace</small></div></div>
        <button className="signout" onClick={signOut}><LogOut size={17}/> Sign out</button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={() => setMenu(!menu)} aria-label="Toggle navigation"><Menu size={20}/></button><span>Workspace <span className="crumb">/</span> <b>{page}</b></span><div className="top-profile"><span className="online-dot"/> Online <Avatar name={session.user.name} size="small"/></div></header>
      <div className="content">
        {page === 'Overview' && <>
          <div className="page-heading"><div className="eyebrow"><span className="eyebrow-line"/> YOUR WORKSPACE</div><h1>Welcome, {session.user.name.split(' ')[0]}.</h1><p>Your space for meetings and collaboration.</p></div>
          <section className="hero"><div className="hero-copy"><div className="hero-tag"><span/> MEETING SPACE</div><h2>Connect in real time.</h2><p>Bring your team together with video, screen sharing, and a shared whiteboard.</p>
            <button className="primary light" onClick={create} disabled={busy}><Plus size={19}/> Start a meeting <ArrowRight size={17}/></button></div><Illustration/></section>
          <div className="section-head"><div><div className="eyebrow">QUICK ACTIONS</div><h2>Meet your way</h2></div></div>
          <div className="action-grid">
            <button className="action-card" onClick={create} disabled={busy}><span className="action-icon purple"><Video size={23}/></span><span><strong>Create meeting</strong><small>Start a new room instantly</small></span><ArrowUpRight className="card-arrow" size={19}/></button>
            <button className="action-card" onClick={() => setModal('join')}><span className="action-icon teal"><Link2 size={23}/></span><span><strong>Join meeting</strong><small>Enter a meeting code</small></span><ArrowUpRight className="card-arrow" size={19}/></button>
          </div>
          <div className="section-head recent-head"><div><div className="eyebrow">ACTIVITY</div><h2>Recent meetings</h2></div><button className="text-button" onClick={() => setPage('Meetings')}>View all <ArrowRight size={16}/></button></div>
          <History items={history.slice(0, 3)} join={join} busy={busy}/>
        </>}
        {page === 'Meetings' && <><div className="page-heading"><div className="eyebrow">WORKSPACE</div><h1>Meetings</h1><p>Rejoin rooms you have opened in this browser.</p></div><div className="inline-actions"><button className="primary" onClick={create} disabled={busy}><Plus size={18}/> Create meeting</button><button className="secondary" onClick={() => setModal('join')}><Link2 size={18}/> Join meeting</button></div><History items={history} join={join} busy={busy}/></>}
        {page === 'Settings' && <><div className="page-heading"><div className="eyebrow">WORKSPACE</div><h1>Account settings</h1><p>Your current workspace account.</p></div><div className="settings-panel"><Avatar name={session.user.name}/><div><strong>{session.user.name}</strong><p>{session.user.email}</p></div></div><button className="secondary" onClick={signOut}><LogOut size={17}/> Sign out</button></>}
      </div>
    </main>
    {modal === 'join' && <JoinModal onClose={() => setModal('')} onJoin={join} busy={busy}/>}
    {notice && <div className="toast" role="alert">{notice}</div>}
  </div>;
}
function History({ items, join, busy }) {
  if (!items.length) return <div className="empty"><span className="empty-icon"><CalendarDays size={22}/></span><div><strong>No meetings yet</strong><p>Your recent rooms will appear here after you join or create one.</p></div></div>;
  return <div className="history-list">{items.map(h => <div className="history-row" key={h.code}><span className="action-icon purple"><Video size={19}/></span><div><strong>Meeting room</strong><small>{h.code} · {new Date(h.date).toLocaleDateString()}</small></div><button className="text-button" onClick={() => join(h.code)} disabled={busy}>Rejoin <ArrowRight size={15}/></button></div>)}</div>;
}
function JoinModal({ onClose, onJoin, busy }) {
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('room') || '');
  return <div className="overlay" onMouseDown={onClose}><div className="modal" role="dialog" aria-modal="true" aria-label="Join meeting" onMouseDown={e => e.stopPropagation()}>
    <button className="close" onClick={onClose} aria-label="Close"><X size={20}/></button><span className="action-icon teal"><Link2 size={23}/></span><h2>Join a meeting</h2><p>Enter the 16-character meeting code shared with you.</p>
    <form onSubmit={e => { e.preventDefault(); onJoin(code); }}><label>Meeting code<input value={code} onChange={e => setCode(e.target.value)} placeholder="e.g. a1b2c3d4e5f60789" pattern="[a-fA-F0-9]{16}" required autoFocus/></label><button className="primary" disabled={busy}>Join meeting <ArrowRight size={17}/></button></form>
  </div></div>;
}
function Auth({ onSuccess }) {
  const [mode, setMode] = useState('login'), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('');
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try { onSuccess(await api('/auth/' + mode, { method: 'POST', body })); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return <div className="auth-shell"><div className="auth-visual"><Brand/><div className="auth-hero"><div className="hero-tag"><span/> REAL TIME WORKSPACE</div><h1>Meet, share, and create together.</h1><p>A focused space for video meetings and collaborative work.</p><Illustration/></div><div className="auth-foot"><ShieldCheck size={17}/> Secure meeting workspace</div></div>
    <div className="auth-form"><div className="auth-inner"><div className="eyebrow">YOUR WORKSPACE</div><h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1><p>{mode === 'login' ? 'Sign in to continue to your meetings.' : 'Set up your personal meeting workspace.'}</p>
      <form onSubmit={submit} key={mode}>{mode === 'register' && <label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={60} placeholder="Your name"/></label>}
        <label>Email address<input type="email" name="email" autoComplete="email" required placeholder="you@example.com"/></label>
        <label>Password<input type="password" name="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={10} maxLength={72} required placeholder="At least 10 characters"/></label>
        {error && <div className="form-error" role="alert">{error}</div>}<button className="primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={17}/></button>
      </form><div className="switch">{mode === 'login' ? 'New to Real Time?' : 'Already have an account?'} <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? 'Create account' : 'Sign in'}</button></div></div></div></div>;
}
function DemoNotice() {
  const [notice, setNotice] = useState('');
  useEffect(() => { api('/public-config').then(data => setNotice(data.demoNotice)).catch(() => {}); }, []);
  return notice ? <div className="demo-notice" role="status">{notice}</div> : null;
}
createRoot(document.getElementById('root')).render(<><DemoNotice/><App/></>);
