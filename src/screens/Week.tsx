import { useNavigate } from 'react-router-dom';
import { useTaim } from '../lib/hooks';
import { freeBetween, remaining, weekSummary } from '../lib/capacity';
import { DAY_SHORT, MONTH_SHORT, addDays, fmtHours, isSameDay } from '../lib/time';
import { Icon, Notice, TabBar } from '../components/ui';

export default function Week() {
  const t = useTaim();
  const nav = useNavigate();
  const ctx = t.ctx;
  const w = weekSummary(ctx);
  const last = addDays(w.end, -1);
  const range = `${w.start.getDate()} ${MONTH_SHORT[w.start.getMonth()]} – ${last.getDate()} ${MONTH_SHORT[last.getMonth()]}`;
  const spare = w.available - w.committed;

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(w.start, i);
    const next = addDays(d, 1);
    const inDay = (iso?: string | null) => !!iso && new Date(iso) >= d && new Date(iso) < next;
    const load = t.commitments.reduce((a, c) => {
      if (c.status === 'open' && (inDay(c.slot?.start) || (!c.slot && inDay(c.due)))) return a + remaining(c, ctx.factor);
      if (c.status === 'done' && inDay(c.doneAt)) return a + (c.actualMin || c.estimateMin);
      return a;
    }, 0);
    const free = freeBetween(ctx, d, next);
    return { d, load, free, over: load > free + 1 && load > 0 };
  });
  const maxLoad = Math.max(60, ...days.map((x) => Math.max(x.load, x.free)));
  const overDays = days.filter((x) => x.over).map((x) => DAY_SHORT[x.d.getDay()]);
  const atRisk = t.commitments.find((c) => t.rk.get(c.id)?.atRisk);

  return (
    <div className="page">
      <div className="row between">
        <div className="col gap-2">
          <span className="small muted">{range}</span>
          <h1 className="display">This week</h1>
        </div>
        {w.over > 0 ? <span className="pill risk">{fmtHours(w.over)} over</span> : <span className="pill lime">Fits · {fmtHours(Math.max(0, spare))} spare</span>}
      </div>

      <div className="card">
        <div className="weekbars">
          {days.map(({ d, load, free, over }) => {
            const today = isSameDay(d, ctx.now);
            return (
              <div key={d.toISOString()} className="wb">
                <span className="b" title={`${fmtHours(load)} of ${fmtHours(free)}`} style={{ height: `${Math.max(4, (load / maxLoad) * 100)}%`, background: over ? 'var(--risk)' : today ? 'var(--mark)' : load ? 'var(--lime)' : 'var(--border)' }} />
                <span className="label" style={{ color: today ? 'var(--mark)' : 'var(--text2)' }}>
                  {DAY_SHORT[d.getDay()]}
                </span>
              </div>
            );
          })}
        </div>
        <span className="small muted tc">
          {fmtHours(w.committed)} promised · {fmtHours(w.available)} free · {fmtHours(w.meetings)} meetings taken out
        </span>
      </div>

      {w.over > 0 && (
        <Notice icon="alert" tone="risk">
          {overDays.length ? `${overDays.join(' and ')} ${overDays.length === 1 ? 'is' : 'are'} over.` : 'The week is over.'}
          {atRisk ? ` ${atRisk.title} is at risk.` : ''}
        </Notice>
      )}

      <div className="card gap-16">
        {w.perHat.map(({ hat, committed, budget }) => {
          const over = committed > budget && budget > 0;
          return (
            <div key={hat.id} className="col gap-8">
              <div className="row between">
                <span className="row gap-8">
                  <span className="dot" style={{ width: 10, height: 10, background: hat.color }} />
                  <span className="strong">{hat.name}</span>
                </span>
                <span className={`mono ${over ? 'c-risk' : 'muted'}`}>
                  {Math.round(committed / 60)}h / {hat.budgetH}h
                </span>
              </div>
              <div className="bar">
                <span style={{ width: `${Math.min(100, budget ? (committed / budget) * 100 : 0)}%`, background: over ? 'var(--risk)' : hat.color }} />
              </div>
            </div>
          );
        })}
        {!w.perHat.length && <span className="muted small">Add your hats in Settings.</span>}
        <span className="small faint">{ctx.samples >= 3 ? `Using your real pace: ${ctx.factor}× your first guess` : 'Learning your pace as you finish things'}</span>
      </div>
      <div className="grow" />
      {w.over > 0 ? (
        <button className="btn primary block" onClick={() => nav('/week/resolve')}>
          Decide what gives
        </button>
      ) : (
        <button className="btn secondary block" onClick={() => nav('/capture')}>
          <Icon name="plus" size={18} /> Capture something new
        </button>
      )}
      <TabBar />
    </div>
  );
}
