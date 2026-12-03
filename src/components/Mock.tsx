// Static, non-interactive replicas of real Taimwell screens for the homepage.
// Built from the app's own CSS classes so they always match the product.
import type { ReactNode } from 'react';
import type { Commitment, Hat } from '../lib/types';
import { Check, HatMeta, Icon, Meta, Ring } from './ui';

const HATS: Record<string, Hat> = {
  j1: { id: 'j1', name: 'Job 1', kind: 'job', budgetH: 16, order: 0, color: '#0C79BA', people: [] },
  j2: { id: 'j2', name: 'Job 2', kind: 'job', budgetH: 16, order: 1, color: '#14A39A', people: [] },
  st: { id: 'st', name: 'Studio', kind: 'business', budgetH: 6, order: 2, color: '#F97316', people: [] },
  sr: { id: 'sr', name: 'Store', kind: 'business', budgetH: 4, order: 3, color: '#D946A8', people: [] }
};

function c(id: string, title: string, hatId: string, done = false): Commitment {
  return { id, title, hatId, status: done ? 'done' : 'open', source: 'manual', estimateMin: 60, createdAt: '2026-12-01T09:00:00Z' } as Commitment;
}

function MockTask({ item, metas }: { item: Commitment; metas: ReactNode }) {
  const done = item.status === 'done';
  return (
    <div className={`task ${done ? 'done' : ''}`}>
      <Check on={done} />
      <div className="body">
        <span className="strong title">{item.title}</span>
        <span className="metas">
          <HatMeta hat={HATS[item.hatId as string]} />
          {metas}
        </span>
      </div>
    </div>
  );
}

export function Phone({ scale = 0.8, children, className = '' }: { scale?: number; children: ReactNode; className?: string }) {
  return (
    <div className={`mock ${className}`} style={{ width: 390 * scale, height: 844 * scale }} aria-hidden>
      <div className="mock-screen" style={{ transform: `scale(${scale})` }}>
        <div className="mock-status">
          <span>9:41</span>
          <span className="row gap-4">
            <i />
            <i />
            <i style={{ width: 22 }} />
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}

const DAYS: [number, string, string][] = [
  [30, 'M', 'var(--ok)'],
  [1, 'T', 'var(--ok)'],
  [2, 'W', 'var(--ok)'],
  [3, 'T', 'var(--lime)'],
  [4, 'F', 'var(--risk)'],
  [5, 'S', 'transparent'],
  [6, 'S', 'transparent']
];

export function MockToday() {
  return (
    <div className="mock-body">
      <div className="row gap-12">
        <span className="avatar" style={{ width: 44, height: 44, fontSize: 16 }}>
          AO
        </span>
        <div className="col fill" style={{ gap: 0 }}>
          <span className="small muted">Good morning, Ama</span>
          <span className="heading">Thursday, 3 December</span>
        </div>
        <span className="icon-btn">
          <Icon name="settings" size={20} />
        </span>
      </div>
      <div className="strip">
        {DAYS.map(([d, w, dot], i) => (
          <div key={i} className={`day ${i === 3 ? 'on' : ''}`}>
            <span className="d">{d}</span>
            <span className="w">{w}</span>
            <span className="dot" style={{ background: dot }} />
          </div>
        ))}
      </div>
      <div className="hero bg-lime row gap-12">
        <span className="bubble" style={{ width: 160, height: 160, right: -30, top: -50 }} />
        <div className="col fill gap-8">
          <span className="display" style={{ fontSize: 27 }}>
            3 things
            <br />
            today.
          </span>
          <span>2 to go, then you're free</span>
          <span className="pill ink" style={{ alignSelf: 'flex-start' }}>
            <Icon name="spark" size={14} stroke={2} color="var(--lime)" /> 4-day on-time streak
          </span>
        </div>
        <div className="col center gap-4">
          <Ring pct={1 / 3} />
          <span className="label">1 of 3</span>
        </div>
      </div>
      <div className="row gap-8">
        <div className="notice ok fill">
          <Icon name="clock" size={18} color="var(--ok)" />
          <span className="strong">40m free</span>
        </div>
        <div className="notice warn fill">
          <Icon name="alert" size={18} color="var(--warn)" />
          <span className="strong fill">1 running late</span>
        </div>
      </div>
      <MockTask
        item={c('b', 'Q4 roadmap deck', 'j1')}
        metas={
          <>
            <Meta icon="cal">4pm</Meta>
            <Meta icon="clock">2h</Meta>
          </>
        }
      />
      <MockTask
        item={c('c', 'Proposal to Kofi', 'st')}
        metas={
          <>
            <Meta icon="cal">Fri</Meta>
            <Meta icon="clock">1h 30</Meta>
          </>
        }
      />
      <MockTask item={c('a', 'Approve vendor invoices', 'j2', true)} metas={<Meta icon="check">Done 11:40</Meta>} />
      <div className="mock-tabbar">
        <div className="navpill">
          <span className="active">
            <Icon name="home" size={22} />
            <span>Today</span>
          </span>
          <span>
            <Icon name="inbox" size={22} />
          </span>
          <span>
            <Icon name="cal" size={22} />
          </span>
          <span>
            <Icon name="review" size={22} />
          </span>
        </div>
        <span className="fab">
          <Icon name="plus" size={26} stroke={2.2} />
        </span>
      </div>
    </div>
  );
}

/** The capture sheet on its own (no phone frame). */
export function MockCapture() {
  return (
    <div className="sheet mock-sheet" aria-hidden>
      <div className="grabber" />
      <div className="row between">
        <span className="heading">New task</span>
        <span className="pill">
          <Icon name="msg" size={13} /> WhatsApp
        </span>
      </div>
      <div className="quote">Kofi: “Can you send the revised brand proposal by Friday?”</div>
      <div className="input big" style={{ borderColor: 'var(--mark)' }}>
        Send revised proposal to Kofi
      </div>
      <div className="metas">
        <HatMeta hat={HATS.st} />
        <Meta icon="cal">Fri 6pm</Meta>
        <Meta icon="user">Kofi</Meta>
        <span className="pill mark-soft">
          <span className="strike faint">1h 30</span>
          <Icon name="spark" size={13} stroke={2} /> 2h 25 at your pace
        </span>
      </div>
      <div className="notice ok">
        <Icon name="check" size={18} color="var(--ok)" stroke={2.4} />
        <span className="strong">You have time · Thu 7:00–9:25pm</span>
      </div>
      <div className="row gap-8">
        <span className="btn secondary fill">Later</span>
        <span className="btn primary fill">Add to my week</span>
      </div>
    </div>
  );
}

export function MockWeek() {
  const bars: [string, number, string][] = [
    ['Mon', 70, 'var(--lime)'],
    ['Tue', 80, 'var(--lime)'],
    ['Wed', 74, 'var(--lime)'],
    ['Thu', 52, 'var(--mark)'],
    ['Fri', 78, 'var(--lime)'],
    ['Sat', 38, 'var(--lime)'],
    ['Sun', 6, 'var(--border)']
  ];
  const hats: [Hat, number][] = [
    [HATS.j1, 14],
    [HATS.j2, 11],
    [HATS.st, 5],
    [HATS.sr, 3]
  ];
  return (
    <div className="mock-body">
      <div className="row between">
        <div className="col gap-2">
          <span className="small muted">30 Nov – 6 Dec</span>
          <span className="display">This week</span>
        </div>
        <span className="pill lime">4h free</span>
      </div>
      <div className="card">
        <div className="weekbars">
          {bars.map(([d, h, col]) => (
            <div key={d} className="wb">
              <span className="b" style={{ height: `${h}%`, background: col }} />
              <span className="label" style={{ color: d === 'Thu' ? 'var(--mark)' : 'var(--text2)' }}>
                {d}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="card gap-16">
        {hats.map(([h, used]) => (
          <div key={h.id} className="col gap-8">
            <div className="row between">
              <span className="row gap-8">
                <span className="dot" style={{ width: 10, height: 10, background: h.color }} />
                <span className="strong">{h.name}</span>
              </span>
              <span className="mono muted">
                {used}h / {h.budgetH}h
              </span>
            </div>
            <div className="bar">
              <span style={{ width: `${(used / h.budgetH) * 100}%`, background: h.color }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MockRisk() {
  return (
    <div className="mock-body">
      <span className="row gap-8">
        <span className="icon-btn sm">
          <Icon name="back" size={18} />
        </span>
        <span className="strong">Today</span>
      </span>
      <div className="hero bg-warn-soft col gap-8">
        <span className="row gap-8 overline c-warn">
          <Icon name="alert" size={16} stroke={2} /> At risk
        </span>
        <span className="display">Proposal to Kofi</span>
        <span>Due Fri 6pm. Needs 2h 25, you have 1h 10 free before then.</span>
      </div>
      <span className="overline">What you can do</span>
      <div className="list">
        {(
          [
            ['send', 'var(--mark-soft)', 'var(--mark)', 'Ask Kofi for Monday', 'Message drafted for you'],
            ['scissors', 'var(--lime-soft)', 'var(--ink)', 'Do a shorter version', 'You have 1h 10 for it'],
            ['move', 'var(--sunken)', 'var(--ink)', 'Make room this week', 'Choose what to move or drop']
          ] as [string, string, string, string, string][]
        ).map(([i, bg, fg, t, s]) => (
          <div key={t} className="li">
            <span className="tile" style={{ width: 40, height: 40, background: bg, color: fg }}>
              <Icon name={i} size={20} />
            </span>
            <span className="li-body">
              <span className="li-title">{t}</span>
              <span className="li-sub">{s}</span>
            </span>
            <Icon name="chev" size={18} color="var(--text3)" />
          </div>
        ))}
      </div>
    </div>
  );
}
