import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { newCommitment, saveCommitment, useTaim } from '../lib/hooks';
import { remaining } from '../lib/capacity';
import { addMin, fmtTime } from '../lib/time';
import { playVibe, stopVibe, Vibe } from '../lib/sound';
import { Icon, Notice, Sheet, SheetHead, useToast } from '../components/ui';

interface TimerState {
  plannedMin: number;
  startedAt: number | null;
  accMs: number;
  pausedAt?: number | null;
}

const key = (id: string) => `tw_focus_${id}`;
function load(id: string): TimerState | null {
  try {
    return JSON.parse(localStorage.getItem(key(id)) || 'null');
  } catch {
    return null;
  }
}

const VIBES: [Vibe, string][] = [
  ['rain', 'Rain'],
  ['cafe', 'Café'],
  ['brown', 'Brown noise'],
  ['quiet', 'Off']
];
const KINDS = ['Call', 'Boss / colleague', 'Message', 'Family', 'My own mind'];

export default function Focus() {
  const { id = '' } = useParams();
  const t = useTaim();
  const nav = useNavigate();
  const toast = useToast();
  const c = t.commitments.find((x) => x.id === id);
  const [st, setSt] = useState<TimerState | null>(() => load(id));
  const [, tick] = useState(0);
  const [vibe, setVibe] = useState<Vibe>('quiet');
  const [sheet, setSheet] = useState(false);
  const [kind, setKind] = useState(KINDS[0]);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!c || st) return;
    const planned = Math.min(120, Math.max(15, remaining(c, t.ctx.factor)));
    const s = { plannedMin: planned, startedAt: Date.now(), accMs: 0 };
    setSt(s);
    localStorage.setItem(key(id), JSON.stringify(s));
  }, [c, st, id, t.ctx.factor]);

  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 1000);
    return () => {
      clearInterval(i);
      stopVibe();
    };
  }, []);

  if (!c || !st) return null;
  const save = (s: TimerState) => {
    setSt(s);
    localStorage.setItem(key(id), JSON.stringify(s));
  };
  const elapsedMs = st.accMs + (st.startedAt ? Date.now() - st.startedAt : 0);
  const leftMs = st.plannedMin * 60_000 - elapsedMs;
  const over = leftMs < 0;
  const abs = Math.abs(leftMs);
  const mm = Math.floor(abs / 60_000);
  const ss = Math.floor((abs % 60_000) / 1000);
  const endsAt = addMin(new Date(), Math.max(0, leftMs / 60_000));
  const pct = Math.min(1, elapsedMs / (st.plannedMin * 60_000));
  const running = !!st.startedAt;
  const hat = t.hatById(c.hatId);
  const interruptions = c.interruptions || [];
  const last = interruptions[interruptions.length - 1];
  const pausedMin = st.pausedAt ? Math.round((Date.now() - st.pausedAt) / 60_000) : 0;
  const plannedLabel = st.plannedMin >= 60 ? `${Math.floor(st.plannedMin / 60)}h${st.plannedMin % 60 ? ` ${st.plannedMin % 60}m` : ''}` : `${st.plannedMin}m`;

  const pause = () => save({ ...st, accMs: elapsedMs, startedAt: null, pausedAt: Date.now() });
  const resume = () => save({ ...st, startedAt: Date.now(), pausedAt: null });

  async function finish(done: boolean) {
    const mins = Math.round(elapsedMs / 60_000);
    localStorage.removeItem(key(id));
    stopVibe();
    if (done) {
      await saveCommitment(c!, { actualMin: (c!.actualMin || 0) + mins, status: 'done', doneAt: new Date().toISOString() });
      nav(`/done/${id}`, { replace: true });
    } else {
      await saveCommitment(c!, { actualMin: (c!.actualMin || 0) + mins });
      if (mins > 0) toast(`${mins}m saved on “${c!.title}”`, { icon: 'clock' });
      nav('/', { replace: true });
    }
  }

  async function logInterruption(thenPause: boolean) {
    const label = note.trim() ? `${kind} · ${note.trim()}` : kind;
    await saveCommitment(c!, { interruptions: [...interruptions, { at: new Date().toISOString(), label }] });
    if (!thenPause && note.trim()) {
      await saveCommitment(newCommitment({ title: note.trim(), source: kind === 'Call' ? 'call' : kind === 'Message' ? 'whatsapp' : 'manual', status: 'inbox' }));
      toast('Saved to Inbox · keep going', { icon: 'inbox' });
    }
    if (thenPause && running) pause();
    setNote('');
    setSheet(false);
  }

  return (
    <div className="page violet focus no-tab gap-16">
      <div className="row between">
        <span className="pill outline-light">
          <span className="dot" style={{ background: hat?.color || '#fff' }} />
          {hat?.name || 'No role'}
        </span>
        <button className="icon-btn xs glass" aria-label="Save and leave" onClick={() => finish(false)}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="grow" />
      <h1 className="display tc">{c.title}</h1>
      <div className="col center gap-8">
        <span className="timer" style={{ color: over ? 'var(--lime)' : '#fff' }}>
          {over ? '+' : ''}
          {String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
        </span>
        <span className="focus-sub">{running ? (over ? 'Overtime · wrap up when ready' : `of ${plannedLabel} · ends ${fmtTime(endsAt)}`) : `Paused${pausedMin ? ` · ${pausedMin} min` : ''}`}</span>
        {!running && last && (
          <span className="pill glass">
            <Icon name="bolt" size={13} color="var(--lime)" /> {last.label}
          </span>
        )}
      </div>
      {running && (
        <div className="bar" style={{ height: 8, background: 'rgba(255,255,255,.18)' }}>
          <span style={{ width: `${pct * 100}%`, background: 'var(--lime)' }} />
        </div>
      )}
      <div className="grow" />
      {running && (
        <div className="row center wrap gap-8">
          {VIBES.map(([v, l]) => (
            <button
              key={v}
              className={`pill ${vibe === v ? 'lime' : 'glass'}`}
              onClick={() => {
                setVibe(v);
                playVibe(v);
              }}
            >
              {vibe === v && v !== 'quiet' && <Icon name="music" size={13} stroke={2} />}
              {l}
            </button>
          ))}
        </div>
      )}
      <div className="row center" style={{ gap: 22, alignItems: 'flex-start' }}>
        <button className="ctl" onClick={() => (running ? setSheet(true) : finish(false))}>
          <span className="round" style={{ width: 56, height: 56, background: 'rgba(255,255,255,.15)' }}>
            <Icon name={running ? 'bolt' : 'stop'} size={24} />
          </span>
          {running ? 'Interrupted' : 'Stop'}
        </button>
        <button className="ctl" onClick={running ? pause : resume}>
          <span className="round" style={{ width: 76, height: 76, background: 'var(--lime)', color: 'var(--ink)' }}>
            <Icon name={running ? 'pause' : 'play'} size={32} stroke={2.4} />
          </span>
          {running ? 'Pause' : 'Resume'}
        </button>
        <button className="ctl" onClick={() => finish(true)}>
          <span className="round" style={{ width: 56, height: 56, background: 'rgba(255,255,255,.15)' }}>
            <Icon name="check" size={24} stroke={2.4} />
          </span>
          Done
        </button>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)}>
        <SheetHead title="What interrupted you?" onClose={() => setSheet(false)} />
        <div className="chips">
          {KINDS.map((k) => (
            <button key={k} className={`pill ${kind === k ? 'on' : ''}`} style={{ padding: '8px 12px' }} onClick={() => setKind(k)}>
              {k}
            </button>
          ))}
        </div>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was it? (optional)" />
        <Notice icon="info">
          {interruptions.length ? `${interruptions.length + 1}${['st', 'nd', 'rd'][interruptions.length] || 'th'} interruption on this. ` : ''}Review will show patterns, not blame.
        </Notice>
        <div className="row gap-8">
          <button className="btn secondary fill" onClick={() => logInterruption(false)}>
            {note.trim() ? 'Save & continue' : 'Log & continue'}
          </button>
          <button className="btn primary fill" onClick={() => logInterruption(true)}>
            Pause timer
          </button>
        </div>
      </Sheet>
    </div>
  );
}
