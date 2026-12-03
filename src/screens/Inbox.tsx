import { ReactNode, useRef, useState } from 'react';
import TaskSheet from '../components/TaskSheet';
import { useNavigate } from 'react-router-dom';
import { saveCommitment, useTaim } from '../lib/hooks';
import { adjusted, findSlot, remaining } from '../lib/capacity';
import type { Commitment } from '../lib/types';
import { fmtDue, fmtDur, fmtShortDate, fmtTime, isSameDay } from '../lib/time';
import { HatMeta, Icon, Meta, Round, SOURCE_LABEL, SourceTile, TabBar, TaskRow, useToast } from '../components/ui';

type Filter = 'sort' | 'upcoming' | 'risk' | 'done';

function ago(iso: string): string {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 60) return `${Math.max(1, m)}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

function SwipeCard({ children, onRight, onLeft }: { children: ReactNode; onRight: () => void; onLeft: () => void }) {
  const [dx, setDx] = useState(0);
  const [drag, setDrag] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <div className="swipe">
      <div className="under" style={{ background: dx >= 0 ? 'var(--ok)' : 'var(--risk)' }}>
        <span className="row gap-4">
          <Icon name="check" size={18} stroke={2.4} /> Add
        </span>
        <span className="row gap-4">
          Decline <Icon name="x" size={18} stroke={2.4} />
        </span>
      </div>
      <div
        className={`front ${drag ? 'dragging' : ''}`}
        style={{ transform: `translateX(${dx}px) rotate(${dx / 60}deg)` }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          start.current = { x: e.clientX, y: e.clientY };
          setDrag(true);
        }}
        onPointerMove={(e) => {
          if (!start.current) return;
          setDx(e.clientX - start.current.x);
        }}
        onPointerUp={() => {
          setDrag(false);
          if (!start.current) return;
          start.current = null;
          if (dx > 90) onRight();
          else if (dx < -90) onLeft();
          setDx(0);
        }}
        onPointerCancel={() => {
          setDrag(false);
          start.current = null;
          setDx(0);
        }}
      >
        {children}
      </div>
    </div>
  );
}

export default function Inbox() {
  const t = useTaim();
  const nav = useNavigate();
  const toast = useToast();
  const items = t.commitments.filter((c) => c.status === 'inbox').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const [filter, setFilter] = useState<Filter>(() => (items.length ? 'sort' : 'upcoming'));
  const [open, setOpen] = useState<Commitment | null>(null);
  const openTasks = t.commitments.filter((c) => c.status === 'open');
  const byDue = (a: Commitment, b: Commitment) => (a.due || a.slot?.start || '9999').localeCompare(b.due || b.slot?.start || '9999');
  const atRisk = openTasks.filter((c) => t.rk.get(c.id)?.atRisk).sort(byDue);
  const upcoming = openTasks.filter((c) => !t.rk.get(c.id)?.atRisk).sort(byDue);
  const done = t.commitments.filter((c) => c.status === 'done').sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  const minutes = Math.max(1, Math.ceil(items.length / 4));
  const FILTERS: [Filter, string, number][] = [
    ['sort', 'To sort', items.length],
    ['upcoming', 'Upcoming', upcoming.length],
    ['risk', 'At risk', atRisk.length],
    ['done', 'Completed', done.length]
  ];

  async function check(c: Commitment) {
    if (c.status === 'done') {
      await saveCommitment(c, { status: 'open', doneAt: undefined });
      return;
    }
    await saveCommitment(c, { status: 'done', doneAt: new Date().toISOString() });
    toast(`Done: ${c.title}`, { action: { label: 'Undo', run: () => void saveCommitment(c, { status: 'open', doneAt: undefined }) } });
  }

  const row = (c: Commitment) => {
    const r = t.rk.get(c.id);
    const doneAt = c.doneAt ? new Date(c.doneAt) : null;
    return (
      <TaskRow
        key={c.id}
        c={c}
        hat={t.hatById(c.hatId)}
        onCheck={() => void check(c)}
        onClick={() => (c.status === 'open' ? (r?.atRisk ? nav(`/risk/${c.id}`) : setOpen(c)) : undefined)}
        metas={
          c.status === 'done' ? (
            <Meta icon="check">Done {doneAt ? (isSameDay(doneAt, t.ctx.now) ? fmtTime(doneAt) : fmtShortDate(doneAt)) : ''}</Meta>
          ) : (
            <>
              {c.due && <Meta icon="cal">{fmtDue(c.due, t.ctx.now)}</Meta>}
              <Meta icon="clock">{fmtDur(remaining(c, t.ctx.factor))}</Meta>
              {r?.atRisk && <Meta icon="alert" tone="risk">Running late</Meta>}
            </>
          )
        }
      />
    );
  };

  async function commit(c: Commitment) {
    if (!c.hatId) {
      nav(`/capture?id=${c.id}`);
      return;
    }
    const slot = findSlot(t.ctx, adjusted(c, t.ctx.factor), c.due ? new Date(c.due) : null, c.id);
    await saveCommitment(c, {
      status: 'open',
      committedAt: new Date().toISOString(),
      slot: slot && !slot.partial ? { start: slot.start.toISOString(), end: slot.end.toISOString() } : null
    });
    toast(`Added “${c.title}”`, { action: { label: 'Undo', run: () => void saveCommitment(c, { status: 'inbox', slot: null }) } });
  }
  async function decline(c: Commitment) {
    await saveCommitment(c, { status: 'dropped' });
    toast(`Declined “${c.title}”`, { icon: 'x', action: { label: 'Undo', run: () => void saveCommitment(c, { status: 'inbox' }) } });
  }

  return (
    <div className="page">
      <div className="row between">
        <div className="row gap-8">
          <h1 className="display">Inbox</h1>
          {items.length > 0 && <span className="pill on">{items.length}</span>}
        </div>
        {filter === 'sort' && items.length > 0 && (
          <span className="pill lime-soft">
            <Icon name="clock" size={13} /> ~{minutes} min to zero
          </span>
        )}
      </div>
      <div className="scroll-x">
        {FILTERS.map(([k, label, n]) => (
          <button key={k} className={`pill ${filter === k ? 'on' : 'white'}`} onClick={() => setFilter(k)}>
            {label}
            {n > 0 && <span style={{ opacity: 0.7 }}> {n}</span>}
          </button>
        ))}
      </div>
      {filter === 'upcoming' && (upcoming.length ? upcoming.map(row) : <p className="muted small" style={{ marginTop: 24, textAlign: 'center' }}>Nothing coming up. Tap + to add a task.</p>)}
      {filter === 'risk' && (atRisk.length ? atRisk.map(row) : <p className="muted small" style={{ marginTop: 24, textAlign: 'center' }}>Nothing running late. You're on track.</p>)}
      {filter === 'done' && (done.length ? done.map(row) : <p className="muted small" style={{ marginTop: 24, textAlign: 'center' }}>Finished tasks will show here.</p>)}
      {filter === 'sort' && items.length === 0 && (
        <div className="empty" style={{ marginTop: 80 }}>
          <Round icon="inbox" size={96} />
          <span className="display c-ink">Inbox zero.</span>
          <span style={{ maxWidth: 280 }}>Nothing waiting. New tasks land here until you decide.</span>
        </div>
      )}
      {filter === 'sort' && items.map((c) => {
        const hat = t.hatById(c.hatId);
        return (
          <SwipeCard key={c.id} onRight={() => commit(c)} onLeft={() => decline(c)}>
            <div className="card row gap-12" style={{ flexDirection: 'row', padding: '12px 14px' }}>
              <SourceTile source={c.source} />
              <button className="col gap-4 fill" onClick={() => nav(`/capture?id=${c.id}`)}>
                <span className="strong">{c.title}</span>
                <span className="small muted ellipsis">
                  {[c.forWhom, SOURCE_LABEL[c.source], ago(c.createdAt)].filter(Boolean).join(' · ')}
                </span>
                <span className="metas">
                  {hat ? <HatMeta hat={hat} /> : <Meta icon="tag">Pick a role</Meta>}
                  <Meta icon="clock">{fmtDur(adjusted(c, t.ctx.factor))}</Meta>
                </span>
              </button>
              <div className="col gap-8">
                <button className="round" style={{ width: 34, height: 34, background: 'var(--mark)', color: '#fff' }} aria-label="Add to my week" onClick={() => commit(c)}>
                  <Icon name="check" size={16} stroke={2.4} />
                </button>
                <button className="round" style={{ width: 34, height: 34, boxShadow: 'inset 0 0 0 1px var(--border)', color: 'var(--text2)' }} aria-label="Decline" onClick={() => decline(c)}>
                  <Icon name="x" size={16} />
                </button>
              </div>
            </div>
          </SwipeCard>
        );
      })}
      {filter === 'sort' && items.length > 0 && <div className="small faint tc">Swipe right to add · left to decline · tap to edit</div>}
      <TaskSheet c={open} onClose={() => setOpen(null)} />
      <TabBar />
    </div>
  );
}
