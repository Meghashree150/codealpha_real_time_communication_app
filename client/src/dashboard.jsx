import React from 'react';
import { ArrowRight, ArrowUpRight, CalendarDays, Files, Link2, MonitorUp, PenTool, Plus, Radio, ShieldCheck, Video } from 'lucide-react';

export function StudioArtwork() {
  return <svg className="studio-art" viewBox="0 0 430 290" aria-hidden="true">
    <defs>
      <linearGradient id="studioFrame" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#7184dc"/><stop offset=".5" stopColor="#343c79"/><stop offset="1" stopColor="#202a56"/>
      </linearGradient>
      <linearGradient id="studioTile" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#9e8df6"/><stop offset="1" stopColor="#6951c9"/>
      </linearGradient>
      <linearGradient id="studioMint" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#82e8d3"/><stop offset="1" stopColor="#2caeaa"/>
      </linearGradient>
      <linearGradient id="studioPeach" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#ffcba8"/><stop offset="1" stopColor="#f28e83"/>
      </linearGradient>
      <filter id="studioShadow" x="-30%" y="-40%" width="170%" height="200%">
        <feDropShadow dx="0" dy="12" stdDeviation="12" floodColor="#071026" floodOpacity=".5"/>
      </filter>
    </defs>
    <g fill="none" stroke="#a1b4ff" strokeOpacity=".25">
      <ellipse cx="224" cy="148" rx="195" ry="113" transform="rotate(-15 224 148)"/>
      <ellipse cx="224" cy="148" rx="166" ry="93" transform="rotate(-15 224 148)"/>
      <path d="M28 200 400 83M40 226 414 108" strokeDasharray="3 8"/>
    </g>
    <g transform="translate(52 27) rotate(-5 155 112)" filter="url(#studioShadow)">
      <rect width="310" height="225" rx="19" fill="url(#studioFrame)" stroke="#a9b7ff" strokeOpacity=".65"/>
      <rect x="7" y="7" width="296" height="211" rx="14" fill="#20264d"/>
      <circle cx="21" cy="20" r="3" fill="#f7a7ac"/><circle cx="31" cy="20" r="3" fill="#f5cb80"/><circle cx="41" cy="20" r="3" fill="#78ddbb"/>
      <rect x="197" y="14" width="91" height="13" rx="6.5" fill="#36416d"/>
      <path d="M211 21h16m5 0h8m5 0h15" stroke="#aab9ec" strokeWidth="2" strokeLinecap="round"/>
      <g transform="translate(15 36)">
        <rect width="168" height="143" rx="10" fill="url(#studioTile)"/>
        <path d="M0 111c38-19 93-24 168-8v40H0z" fill="#7960d1" opacity=".6"/>
        <path d="M21 143c4-32 24-47 61-47 37 0 60 18 65 47" fill="#39336e"/>
        <path d="M59 100c5 15 16 22 25 22 12 0 23-9 28-23l-15-9H70z" fill="#ab665c"/>
        <path d="M48 61c0-33 14-47 38-47 25 0 39 19 36 48l-3 29c-3 13-14 20-34 20-21 0-33-10-36-27z" fill="#32234e"/>
        <path d="M59 55c0-24 11-34 27-34 19 0 30 14 30 36v19c0 20-13 35-30 35-16 0-27-16-27-35z" fill="#e6a085"/>
        <path d="M55 61c-1-30 12-46 32-46 24 0 37 17 34 42-11-7-24-16-33-29-6 15-17 27-33 33z" fill="#362452"/>
        <path d="M70 65h7m19 0h7" stroke="#653f48" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M80 87q7 6 14 0" fill="none" stroke="#a85f59" strokeWidth="2.5" strokeLinecap="round"/>
        <rect x="8" y="120" width="48" height="15" rx="7.5" fill="#28204c" opacity=".75"/>
        <path d="M18 127h27" stroke="#e0d8ff" strokeWidth="2" strokeLinecap="round"/>
      </g>
      <g transform="translate(190 36)">
        <rect width="105" height="68" rx="9" fill="url(#studioMint)"/>
        <path d="M13 68c4-19 19-26 39-26s36 9 40 26" fill="#276981"/>
        <path d="M39 25c0-15 8-22 16-22 13 0 20 10 19 24l-2 10c-3 12-9 17-17 17-10 0-16-9-16-21z" fill="#b97557"/>
        <path d="M37 27C33 8 45 1 55 1c15 0 22 10 20 26-9-5-13-11-17-17-5 8-12 14-21 17z" fill="#342840"/>
      </g>
      <g transform="translate(190 111)">
        <rect width="105" height="68" rx="9" fill="url(#studioPeach)"/>
        <path d="M12 68c3-16 17-26 41-26s37 9 41 26" fill="#a45d84"/>
        <path d="M37 24c-1-16 8-24 20-24s21 9 20 26l4 24H33z" fill="#68414a"/>
        <path d="M42 24c0-13 6-20 16-20 11 0 17 9 17 22v8c0 13-8 21-17 21-10 0-16-10-16-22z" fill="#f0b08c"/>
        <path d="M39 24C38 8 45 1 58 1c12 0 20 8 20 23-10-5-17-11-20-18-4 8-10 14-19 18z" fill="#68414a"/>
      </g>
      <g transform="translate(113 190)">
        <rect width="84" height="20" rx="10" fill="#343d68"/>
        <circle cx="17" cy="10" r="6" fill="#687bc1"/><path d="M15 8v4m4-4v4" stroke="#fff" strokeWidth="1.3" strokeLinecap="round"/>
        <circle cx="42" cy="10" r="6" fill="#687bc1"/><path d="M39 8h6v4h-6z" stroke="#fff" strokeWidth="1.2" fill="none"/>
        <circle cx="67" cy="10" r="6" fill="#f17b88"/><path d="M64 11q3-4 6 0" stroke="#fff" strokeWidth="1.4" fill="none"/>
      </g>
    </g>
    <g transform="translate(7 168) rotate(4)" filter="url(#studioShadow)">
      <rect width="96" height="34" rx="12" fill="#f4f3ff"/>
      <circle cx="17" cy="17" r="8" fill="#d6f8ee"/>
      <path d="m13 17 3 3 5-6" stroke="#168775" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
      <text x="31" y="21" fontSize="11" fontWeight="700" fill="#333657">Connected</text>
    </g>
    <g transform="translate(323 224) rotate(5)" filter="url(#studioShadow)">
      <rect width="94" height="34" rx="12" fill="#303e72" stroke="#8196e2"/>
      <g stroke="#82eed9" strokeWidth="2.5" strokeLinecap="round">
        <path d="M12 15v4m5-8v12m5-15v18m5-13v8m5-11v14"/>
      </g>
      <text x="41" y="21" fontSize="11" fontWeight="700" fill="#e6e9ff">Audio</text>
    </g>
    <g fill="#a8f5e0"><circle cx="31" cy="70" r="3"/><circle cx="396" cy="52" r="3"/><circle cx="389" cy="169" r="2"/></g>
  </svg>;
}

const tools = [
  { icon: Video, name: 'Video calls', detail: 'Meet face to face', tone: 'violet' },
  { icon: MonitorUp, name: 'Screen sharing', detail: 'Present your screen', tone: 'blue' },
  { icon: PenTool, name: 'Whiteboard', detail: 'Draw together live', tone: 'mint' },
  { icon: Files, name: 'File sharing', detail: 'Exchange meeting files', tone: 'amber' }
];

export function Dashboard({ user, onCreate, onJoin, onViewAll, busy, historyContent }) {
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
  return <>
    <div className="dashboard-heading">
      <div><div className="eyebrow"><span className="eyebrow-line"/> WORKSPACE OVERVIEW</div>
        <h1>Welcome back, {user.name.split(' ')[0]}.</h1>
        <p>Your meeting workspace is ready.</p>
      </div>
      <div className="date-chip"><CalendarDays size={16}/>{date}</div>
    </div>
    <section className="studio-hero">
      <div className="studio-copy">
        <div className="studio-kicker"><Radio size={14}/> MEETING STUDIO</div>
        <h2>Bring your team together.</h2>
        <p>Start a video room, share ideas on the whiteboard, and keep your team connected.</p>
        <button className="studio-button" onClick={onCreate} disabled={busy}><Plus size={19}/> Start a meeting <ArrowRight size={17}/></button>
      </div>
      <StudioArtwork/>
    </section>
    <div className="dashboard-columns">
      <div className="dashboard-activity">
        <div className="dashboard-section-title"><div className="eyebrow">GET STARTED</div><h2>Quick actions</h2></div>
        <div className="dashboard-actions">
          <button className="dashboard-action" onClick={onCreate} disabled={busy}>
            <span className="tool-icon violet"><Video size={22}/></span>
            <span><strong>Create meeting</strong><small>Open a new room</small></span><ArrowUpRight size={17} className="action-arrow"/>
          </button>
          <button className="dashboard-action" onClick={onJoin}>
            <span className="tool-icon mint"><Link2 size={22}/></span>
            <span><strong>Join meeting</strong><small>Use a meeting code</small></span><ArrowUpRight size={17} className="action-arrow"/>
          </button>
        </div>
        <div className="dashboard-section-title activity-title">
          <div><div className="eyebrow">YOUR ACTIVITY</div><h2>Recent meetings</h2></div>
          <button className="dashboard-link" onClick={onViewAll}>View all <ArrowRight size={15}/></button>
        </div>
        {historyContent}
      </div>
      <aside className="toolkit-card">
        <div className="toolkit-heading"><div className="eyebrow">IN THE ROOM</div><h2>Meeting toolkit</h2><p>Available in every meeting.</p></div>
        <div className="toolkit-list">{tools.map(({ icon: Icon, name, detail, tone }) =>
          <div className="toolkit-item" key={name}><span className={'tool-icon ' + tone}><Icon size={20}/></span>
            <span><strong>{name}</strong><small>{detail}</small></span></div>
        )}</div>
        <div className="toolkit-security"><ShieldCheck size={17}/> Encrypted media transport</div>
      </aside>
    </div>
  </>;
}
