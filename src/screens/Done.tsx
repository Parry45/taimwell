import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { saveSettings, useTaim } from '../lib/hooks';
import { adjusted, streak, todayView } from '../lib/capacity';
import { addMin, fmtDur } from '../lib/time';
import { Confetti, Icon, Round } from '../components/ui';

export function Done() {
  const { id = '' } = useParams();
  const t = useTaim();
  const nav = useNavigate();
  const c = t.commitments.find((x) => x.id === id);
  if (!c) return null;
  const now = t.ctx.now;
  const st = streak(t.commitments, now);
  const ahead = adjusted(c, t.ctx.factor) - (c.actualMin || 0);
  const left = todayView(t.ctx, t.rk).list.filter((x) => x.status === 'open').length;
  const took = c.actualMin ? ` · ${fmtDur(c.actualMin)}` : '';

  async function takeBreak() {
    await saveSettings(t.settings, { breakUntil: addMin(new Date(), 10).toISOString() });
    nav('/break', { replace: true });
  }

  return (
    <div className="page violet no-tab gap-16 center" style={{ position: 'relative', overflow: 'hidden' }}>
      <Confetti />
      <div className="grow" />
      <span className="pop">
        <Round icon="check" size={112} stroke={2.6} shadow />
      </span>
      <h1 className="display-xl" style={{ fontSize: 40 }}>
        Promise kept.
      </h1>
      <span>
        {c.title}
        {took}
      </span>
      <div className="row gap-8 w100">
        <div className="stat">
          <span className="n">{st}</span>
          <span className="l">day streak</span>
        </div>
        <div className="stat">
          <span className="n">{fmtDur(Math.abs(ahead))}</span>
          <span className="l">{ahead >= 0 ? 'under estimate' : 'over estimate'}</span>
        </div>
        <div className="stat">
          <span className="n">{left}</span>
          <span className="l">left today</span>
        </div>
      </div>
      <div className="grow" />
      <button className="btn accent block" onClick={takeBreak}>
        Take a 10-min break
      </button>
      <button className="quiet c-white" onClick={() => nav('/', { replace: true })}>
        Back to Today
      </button>
    </div>
  );
}

export function Break() {
  const t = useTaim();
  const nav = useNavigate();
  const [, tick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(i);
  }, []);
  const until = t.settings.breakUntil ? new Date(t.settings.breakUntil).getTime() : 0;
  const left = Math.max(0, until - Date.now());
  const mm = Math.floor(left / 60_000);
  const ss = Math.floor((left % 60_000) / 1000);
  const over = left <= 0;
  return (
    <div className="page no-tab gap-16 center">
      <div className="grow" />
      <Round icon="sun" size={96} stroke={1.6} />
      <h1 className="display">{over ? 'Break over' : 'Break time'}</h1>
      <span className="timer">
        {String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
      </span>
      <span className="muted">{over ? 'Ready for the next thing?' : 'Stretch, water, look outside.'}</span>
      <div className="grow" />
      <button
        className={`btn ${over ? 'primary' : 'secondary'} block`}
        onClick={async () => {
          if (!over) await saveSettings(t.settings, { breakUntil: null });
          nav('/', { replace: true });
        }}
      >
        {over ? (
          <>
            Back to Today <Icon name="chev" size={18} />
          </>
        ) : (
          'End break early'
        )}
      </button>
    </div>
  );
}
