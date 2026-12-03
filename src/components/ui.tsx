import { createContext, InputHTMLAttributes, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useNavigate } from 'react-router-dom';
import type { Commitment, Hat, Source } from '../lib/types';

// ------------------------------------------------------------ icons (line icons, 24px grid)
const ICONS: Record<string, string> = {
  home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v6H3v-6z"/>',
  review: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M6 12h12"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  chev: '<path d="m9.5 6 6 6-6 6"/>',
  back: '<path d="m14.5 6-6 6 6 6"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  alert: '<path d="M12 4 3 19.5h18z"/><path d="M12 10v4M12 16.8v.2"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  spark: '<path d="M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M6 6l2.8 2.8M15.2 15.2 18 18M6 18l2.8-2.8M15.2 8.8 18 6"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  share: '<path d="M12 3.5v11M8 7.5l4-4 4 4M5.5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-6.5"/>',
  edit: '<path d="M4.5 19.5h4l10-10-4-4-10 10z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.5 4-5.5 7-5.5s5.8 2 7 5.5"/>',
  users: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.9-3 3-4.5 5.5-4.5s4.6 1.5 5.5 4.5"/><circle cx="16.5" cy="9" r="2.5"/><path d="M16 14.5c2.2 0 3.8 1.3 4.5 4"/>',
  msg: '<path d="M4.5 5.5h15v10.5H10l-5.5 4z"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  phone: '<path d="M6 4h3l1.5 4.5-2 1.3a10 10 0 0 0 5.7 5.7l1.3-2L20 15v3a2 2 0 0 1-2 2A15 15 0 0 1 4 6a2 2 0 0 1 2-2z"/>',
  hash: '<path d="M5 9h15M4 15h15M10 4 8 20M16 4l-2 16"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  shield: '<path d="M12 3.5 4.5 6.5v5c0 4.5 3.2 8 7.5 9 4.3-1 7.5-4.5 7.5-9v-5z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6a9.6 9.6 0 0 1 1.4-.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.6M6.6 7.6C4 9.4 2.5 12 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  logout: '<path d="M14 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H14"/><path d="M10 12h10M16.5 8l4 4-4 4"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M3.5 9h17M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6 0 6-1.5S14 5 12 9"/>',
  heart: '<path d="M12 20s-7.5-4.5-7.5-10A4.3 4.3 0 0 1 12 7.5 4.3 4.3 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10z"/>',
  bug: '<rect x="7" y="7.5" width="10" height="12.5" rx="5"/><path d="M9 7.5a3 3 0 0 1 6 0M3.5 13H7M17 13h3.5M4.5 8.5 7 10M19.5 8.5 17 10M4.5 18.5 7 16.5M19.5 18.5 17 16.5"/>',
  idea: '<path d="M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.5 10.9V17h7v-2.6A6 6 0 0 0 12 3.5z"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  moon: '<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z"/>',
  cup: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5v2M12 3.5v2"/>',
  brief: '<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2M3.5 12.5h17"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  send: '<path d="M20.5 3.5 10 14M20.5 3.5 14 20.5l-4-6.5-6.5-4z"/>',
  move: '<path d="M5 12h14M15 8l4 4-4 4M9 8l-4 4 4 4"/>',
  scissors: '<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8 8.5 19 17M8 15.5 19 7"/>',
  trend: '<path d="M3.5 17 9.5 11l4 4 7-8"/><path d="M15 7h5.5v5.5"/>',
  tag: '<path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.3"/>',
  wifioff: '<path d="M3 4l18 16M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4.5-2.6M12 19.5v.1M14.5 10.6A10 10 0 0 1 19 13M2 9.5a15 15 0 0 1 4-2.4M10.5 5.6A15 15 0 0 1 22 9.5"/>',
  square: '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M12 9v6M9 12h6"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.2"/>',
  wave: '<path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-2.5 0-4-1-5.5-2.8L4 15a1.5 1.5 0 0 1 2.3-2L7 14"/>',
  ext: '<path d="M13.5 4.5h6v6M19.5 4.5 11 13M17.5 14v4.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 6 6.5h4.5"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5v.1M4.5 12v.1M4.5 17.5v.1"/>',
  timeline: '<path d="M4 6h3M4 12h3M4 18h3M10 6h10M10 12h7M10 18h9"/>'
};

export function Icon({ name, size = 22, stroke = 1.8, color = 'currentColor' }: { name: string; size?: number; stroke?: number; color?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ flex: 'none' }}
      dangerouslySetInnerHTML={{ __html: ICONS[name] || '' }}
    />
  );
}

// ------------------------------------------------------------ colour helpers
export function tint(hex: string, alpha: number): string {
  const v = hex.replace('#', '');
  const r = parseInt(v.slice(0, 2), 16);
  const g = parseInt(v.slice(2, 4), 16);
  const b = parseInt(v.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

const TONES: Record<string, [string, string]> = {
  lime: ['var(--lime-soft)', 'var(--ink)'],
  limeSolid: ['var(--lime)', 'var(--ink)'],
  mark: ['var(--mark-soft)', 'var(--mark)'],
  markSolid: ['var(--mark)', '#fff'],
  sunken: ['var(--sunken)', 'var(--text)'],
  warn: ['var(--warn-soft)', 'var(--warn)'],
  risk: ['var(--risk-soft)', 'var(--risk)'],
  riskSolid: ['var(--risk)', '#fff'],
  ok: ['var(--lime-soft)', 'var(--ok)'],
  surface: ['var(--surface)', 'var(--text)'],
  glass: ['rgba(255,255,255,.15)', '#fff']
};
export type Tone = keyof typeof TONES;

/** Rounded square with a line icon (lists, rows). */
export function Tile({ icon, tone = 'lime', size = 40, round }: { icon: string; tone?: Tone; size?: number; round?: boolean }) {
  const [bg, fg] = TONES[tone];
  return (
    <span className={round ? 'round' : 'tile'} style={{ width: size, height: size, background: bg, color: fg, borderRadius: round ? 999 : Math.round(size * 0.3) }}>
      <Icon name={icon} size={Math.round(size * 0.5)} stroke={1.8} />
    </span>
  );
}

/** Circle with a line icon (big status moments, controls). */
export function Round({ icon, tone = 'limeSolid', size = 72, stroke = 1.8, shadow }: { icon: string; tone?: Tone; size?: number; stroke?: number; shadow?: boolean }) {
  const [bg, fg] = TONES[tone];
  return (
    <span className="round" style={{ width: size, height: size, background: bg, color: fg, boxShadow: shadow ? 'var(--shadow-float)' : undefined }}>
      <Icon name={icon} size={Math.round(size * 0.46)} stroke={stroke} />
    </span>
  );
}

// ------------------------------------------------------------ hats, people
export function hatLetters(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) {
    const w = words[0];
    return (w[0].toUpperCase() + (w[1] || '').toLowerCase()).slice(0, 2);
  }
  const second = /^\d+$/.test(words[1]) ? words[1][0] : words[1][0].toLowerCase();
  return words[0][0].toUpperCase() + second;
}

export function HatTile({ hat, size = 40 }: { hat?: Hat | null; size?: number }) {
  const color = hat?.color || '#94A3B7';
  return (
    <span className="letter" style={{ width: size, height: size, background: color, fontSize: Math.round(size * 0.36), borderRadius: Math.round(size * 0.3) }}>
      {hat ? hatLetters(hat.name) : '?'}
    </span>
  );
}

export function initials(name?: string | null): string {
  const w = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '·';
  return (w[0][0] + (w[1]?.[0] || '')).toUpperCase();
}

/** Profile picture from Navii (deterministic per seed), falling back to initials. */
export function Avatar({ seed, name, size = 44, tone = 'limeSolid' }: { seed?: string | null; name?: string | null; size?: number; tone?: Tone }) {
  const [failed, setFailed] = useState(false);
  const [bg, fg] = TONES[tone];
  const src = seed ? `https://api.navii.dev/avatar/${encodeURIComponent(seed)}?size=${size * 2}&tileBg=auto` : null;
  return (
    <span className="avatar" style={{ width: size, height: size, background: bg, color: fg, fontSize: Math.round(size * 0.36) }}>
      {src && !failed ? <img src={src} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} /> : initials(name)}
    </span>
  );
}

// ------------------------------------------------------------ small pieces
export function Meta({ icon, hat, tone, children }: { icon?: string; hat?: Hat | null; tone?: 'ok' | 'risk' | 'mark'; children: ReactNode }) {
  return (
    <span className={`meta ${tone || ''}`}>
      {hat !== undefined ? <span className="dot" style={{ background: hat?.color || '#94A3B7' }} /> : icon ? <Icon name={icon} size={13} stroke={1.9} /> : null}
      {children}
    </span>
  );
}

export function HatMeta({ hat }: { hat?: Hat | null }) {
  return <Meta hat={hat || null}>{hat?.name || 'No role'}</Meta>;
}

export function Notice({ icon = 'info', tone = 'info', children, right, onClick }: { icon?: string; tone?: 'warn' | 'risk' | 'ok' | 'mark' | 'info' | 'ink'; children: ReactNode; right?: ReactNode; onClick?: () => void }) {
  const col = { warn: 'var(--warn)', risk: 'var(--risk)', ok: 'var(--ok)', mark: 'var(--mark)', info: 'var(--text2)', ink: 'var(--lime)' }[tone];
  const body = (
    <>
      <Icon name={icon} size={18} color={col} />
      <span className="fill">{children}</span>
      {right}
    </>
  );
  return onClick ? (
    <button className={`notice ${tone} w100`} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={`notice ${tone}`}>{body}</div>
  );
}

export function Bar({ segs, height = 10, bg }: { segs: [number, string][]; height?: number; bg?: string }) {
  return (
    <div className="bar" style={{ height, background: bg }}>
      {segs
        .filter(([f]) => f > 0)
        .map(([f, c], i) => (
          <span key={i} style={{ width: `${Math.min(100, f * 100)}%`, background: c }} />
        ))}
    </div>
  );
}

export function Ring({ pct, size = 72, color = '#4338CA', track = '#fff' }: { pct: number; size?: number; color?: string; track?: string }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={8} fill="none" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={8}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${c * Math.max(0.001, Math.min(1, pct))} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

export function Steps({ n, of = 4 }: { n: number; of?: number }) {
  return (
    <div className="steps">
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={`${i < n ? 'on' : ''} ${i === n - 1 ? 'cur' : ''}`} />
      ))}
    </div>
  );
}

export function Back({ label, to, onClick }: { label: string; to?: string; onClick?: () => void }) {
  const nav = useNavigate();
  return (
    <button className="row" onClick={() => (onClick ? onClick() : to ? nav(to) : nav(-1))} style={{ alignSelf: 'flex-start' }}>
      <span className="icon-btn sm">
        <Icon name="back" size={18} />
      </span>
      <span className="strong">{label}</span>
    </button>
  );
}

export function Head({ over, title, sub, xl }: { over?: ReactNode; title: ReactNode; sub?: ReactNode; xl?: boolean }) {
  return (
    <div className="col gap-8">
      {over && <span className="overline">{over}</span>}
      <h1 className={xl ? 'display-xl' : 'display'}>{title}</h1>
      {sub && <p className="muted">{sub}</p>}
    </div>
  );
}

export function Logo() {
  return (
    <div className="row gap-8">
      <img className="logo-mark" src="/logo.svg" alt="" />
      <span className="heading">Taimwell</span>
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return <button className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Check({ on, size = 24 }: { on: boolean; size?: number }) {
  return (
    <span className={`check ${on ? 'on' : ''}`} style={{ width: size, height: size }}>
      {on && <Icon name="check" size={Math.round(size * 0.6)} stroke={2.6} />}
    </span>
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 80, suffix = 'h' }: { value: number; onChange: (n: number) => void; step?: number; min?: number; max?: number; suffix?: string }) {
  return (
    <div className="stepper">
      <button aria-label="Less" onClick={() => onChange(Math.max(min, value - step))}>
        <Icon name="minus" size={14} stroke={2.2} />
      </button>
      <span className="v">
        {value}
        {suffix}
      </span>
      <button className="plus" aria-label="More" onClick={() => onChange(Math.min(max, value + step))}>
        <Icon name="plus" size={14} stroke={2.2} />
      </button>
    </div>
  );
}

export function Field({
  label,
  link,
  error,
  hint,
  password,
  ...rest
}: { label: string; link?: ReactNode; error?: string | null; hint?: string; password?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <label className="field">
      <span className="field-label">
        <span>{label}</span>
        {link}
      </span>
      <span className="input-wrap">
        <input className={`input ${error ? 'err' : ''}`} {...rest} type={password ? (show ? 'text' : 'password') : rest.type} />
        {password && (
          <button type="button" className="eye" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
            <Icon name={show ? 'eyeoff' : 'eye'} size={18} />
          </button>
        )}
      </span>
      {error ? <span className="field-err">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

// ------------------------------------------------------------ lists
export function List({ children, flat }: { children: ReactNode; flat?: boolean }) {
  return <div className={`list ${flat ? 'flat' : ''}`}>{children}</div>;
}

export function Li({
  lead,
  title,
  sub,
  value,
  right,
  chev,
  onClick,
  titleColor
}: {
  lead?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  value?: ReactNode;
  right?: ReactNode;
  chev?: boolean;
  onClick?: () => void;
  titleColor?: string;
}) {
  const inner = (
    <>
      {lead}
      <span className="li-body">
        <span className="li-title" style={{ color: titleColor }}>
          {title}
        </span>
        {sub && <span className="li-sub">{sub}</span>}
      </span>
      {value !== undefined && <span className="li-val">{value}</span>}
      {right}
      {chev && <Icon name="chev" size={18} color="var(--text3)" />}
    </>
  );
  return onClick ? (
    <button className="li" onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className="li">{inner}</div>
  );
}

// ------------------------------------------------------------ task row
export function TaskRow({ c, hat, metas, onClick, onCheck, ring }: { c: Commitment; hat?: Hat; metas: ReactNode; onClick?: () => void; onCheck?: () => void; ring?: boolean }) {
  const done = c.status === 'done';
  return (
    <div className={`task ${done ? 'done' : ''} ${ring ? 'ring' : ''}`}>
      <button
        aria-label={done ? 'Done' : 'Mark done'}
        onClick={(e) => {
          e.stopPropagation();
          onCheck?.();
        }}
        disabled={!onCheck}
      >
        <Check on={done} />
      </button>
      <button className="body" onClick={onClick}>
        <span className="strong title">{c.title}</span>
        <span className="metas">
          <HatMeta hat={hat} />
          {metas}
        </span>
      </button>
    </div>
  );
}

// ------------------------------------------------------------ sheet
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        {children}
      </div>
    </div>
  );
}

export function SheetHead({ title, right, onClose }: { title: ReactNode; right?: ReactNode; onClose?: () => void }) {
  return (
    <div className="row between">
      <span className="heading fill">{title}</span>
      <div className="row gap-8">
        {right}
        {onClose && (
          <button className="icon-btn xs" aria-label="Close" onClick={onClose}>
            <Icon name="x" size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------ tab bar
export function TabBar() {
  const nav = useNavigate();
  const link = (to: string, icon: string, label: string) => (
    <NavLink to={to} end={to === '/'} aria-label={label} className={({ isActive }: { isActive: boolean }) => (isActive ? 'active' : '')}>
      <Icon name={icon} size={22} />
      <span className="tab-label">{label}</span>
    </NavLink>
  );
  return createPortal(
    <nav className="tabbar">
      <div className="navpill">
        {link('/', 'home', 'Today')}
        {link('/inbox', 'inbox', 'Inbox')}
        {link('/week', 'cal', 'Week')}
        {link('/review', 'review', 'Review')}
      </div>
      <button className="fab" aria-label="Add a task" onClick={() => nav('/capture')}>
        <Icon name="plus" size={26} stroke={2.2} />
      </button>
    </nav>,
    document.body
  );
}

// ------------------------------------------------------------ confetti
export function Confetti({ count = 60 }: { count?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.8,
        dur: 2.4 + Math.random() * 2,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        c: ['#BFFB57', '#FFFFFF', '#F97316', '#D946A8', '#14A39A', '#FEF3C7'][i % 6],
        round: Math.random() > 0.6
      })),
    [count]
  );
  return (
    <div className="confetti">
      {bits.map((b, i) => (
        <i
          key={i}
          style={{
            left: `${b.left}%`,
            width: b.round ? b.w : b.w * 1.8,
            height: b.round ? b.w : b.h,
            borderRadius: b.round ? '50%' : 2,
            background: b.c,
            animationDuration: `${b.dur}s`,
            animationDelay: `${b.delay}s`
          }}
        />
      ))}
    </div>
  );
}

// ------------------------------------------------------------ toast (with optional action, e.g. Undo)
interface ToastMsg {
  text: string;
  icon?: string;
  action?: { label: string; run: () => void };
}
type ToastFn = (text: string, opts?: { icon?: string; action?: { label: string; run: () => void } }) => void;
const ToastCtx = createContext<ToastFn>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.action ? 5000 : 2800);
    return () => clearTimeout(t);
  }, [msg]);
  const show = useCallback<ToastFn>((text, opts) => setMsg({ text, ...opts }), []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <div className="toast" role="status">
          <Icon name={msg.icon || 'check'} size={16} color="var(--lime)" stroke={2.4} />
          <span>{msg.text}</span>
          {msg.action && (
            <button
              onClick={() => {
                msg.action!.run();
                setMsg(null);
              }}
            >
              {msg.action.label}
            </button>
          )}
        </div>
      )}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ------------------------------------------------------------ sources
export const SOURCE_ICON: Record<Source, [string, string]> = {
  whatsapp: ['msg', '#25D366'],
  slack: ['hash', '#4338CA'],
  email: ['mail', '#0C79BA'],
  monday: ['grid', '#F97316'],
  call: ['phone', '#D946A8'],
  manual: ['edit', '#64748A']
};
export const SOURCE_LABEL: Record<string, string> = {
  whatsapp: 'WhatsApp',
  slack: 'Slack',
  email: 'Email',
  monday: 'Monday',
  call: 'Call',
  manual: 'Typed'
};

export function SourceTile({ source, size = 42 }: { source: Source; size?: number }) {
  const [icon, col] = SOURCE_ICON[source] || SOURCE_ICON.manual;
  return (
    <span className="round" style={{ width: size, height: size, background: tint(col, 0.14) }}>
      <Icon name={icon} size={Math.round(size * 0.48)} />
    </span>
  );
}
