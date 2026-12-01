// Setting up: pick hats → your hats → hours → calendar → Home Screen → you're in.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { putMany, removeMany, uid } from '../lib/db';
import { saveSettings, useTaim } from '../lib/hooks';
import { useAccount } from '../lib/account';
import { sumMin, windows } from '../lib/capacity';
import type { CalendarRec, Hat, HatKind, Settings } from '../lib/types';
import { HAT_COLORS } from '../lib/types';
import { isGoogleConfigured } from '../lib/config';
import { setCalendar, startGoogleConnect } from '../lib/google';
import { endOfWeek, startOfWeek } from '../lib/time';
import { Avatar, Back, Head, HatTile, Icon, Li, List, Notice, Round, Sheet, SheetHead, Stepper, Steps, Tile, Toggle } from '../components/ui';
import HatEditor from '../components/HatEditor';
import { InstallSteps } from '../components/ShortcutGuide';

// ------------------------------------------------------------ 2.1 pick your hats
const SUGGESTIONS: [string, HatKind, number][] = [
  ['Day job', 'job', 40],
  ['Second job', 'job', 10],
  ['Side business', 'business', 8],
  ['Freelance clients', 'business', 8],
  ['Gigs', 'gig', 4],
  ['Studies', 'other', 10],
  ['Family', 'other', 6],
  ['Health', 'other', 3],
  ['Church', 'other', 3],
  ['Volunteering', 'other', 2],
  ['Side project', 'other', 4],
  ['Caring for someone', 'other', 6]
];

export function PickHats() {
  const t = useTaim();
  const acct = useAccount();
  const nav = useNavigate();
  const existing = t.hats.map((h) => h.name);
  const [picked, setPicked] = useState<string[]>(existing);
  const [custom, setCustom] = useState('');
  const [extra, setExtra] = useState<string[]>(existing.filter((n) => !SUGGESTIONS.some(([s]) => s === n)));

  // carry the first name from sign-up into Taimwell's settings
  useEffect(() => {
    if (t.ready && !t.settings.name && acct.metaName) void saveSettings(t.settings, { name: acct.metaName });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.ready]);

  const toggle = (n: string) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));
  function addCustom() {
    const n = custom.trim();
    if (!n) return;
    if (!extra.includes(n) && !SUGGESTIONS.some(([s]) => s.toLowerCase() === n.toLowerCase())) setExtra([...extra, n]);
    if (!picked.includes(n)) setPicked([...picked, n]);
    setCustom('');
  }

  async function next() {
    const keep = t.hats.filter((h) => picked.includes(h.name));
    const drop = t.hats.filter((h) => !picked.includes(h.name));
    const have = new Set(keep.map((h) => h.name));
    const add: Hat[] = picked
      .filter((n) => !have.has(n))
      .map((n, i) => {
        const s = SUGGESTIONS.find(([x]) => x === n);
        const order = keep.length + i;
        return { id: uid(), name: n, kind: s ? s[1] : 'other', budgetH: s ? s[2] : 4, order, color: HAT_COLORS[order % HAT_COLORS.length], people: [] };
      });
    await removeMany(drop.map((h) => h.id));
    await putMany('hat', add);
    nav('/welcome/your-hats');
  }

  const all = [...SUGGESTIONS.map(([n]) => n), ...extra];
  return (
    <div className="page no-tab gap-16">
      <Steps n={1} />
      <Head over="Step 1 of 4" title="What do you give your time to?" sub="Each one becomes an area of your life. Pick any, or type your own." />
      <div className="chips">
        {all.map((n) => {
          const on = picked.includes(n);
          return (
            <button key={n} className={`chip ${on ? 'on' : ''}`} onClick={() => toggle(n)}>
              <Icon name={on ? 'check' : 'plus'} size={14} stroke={2.4} />
              {n}
            </button>
          );
        })}
      </div>
      <form
        className="row gap-8"
        onSubmit={(e) => {
          e.preventDefault();
          addCustom();
        }}
      >
        <input className="input fill" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Type your own, e.g. Choir, MSc thesis" aria-label="Add your own area" />
        <button className="btn accent small" disabled={!custom.trim()}>
          Add
        </button>
      </form>
      <span className="small muted">{picked.length ? `${picked.length} picked · you can change these later` : 'Pick at least one to continue'}</span>
      <div className="grow" />
      <button className="btn primary block" disabled={!picked.length} onClick={next}>
        Continue
      </button>
    </div>
  );
}

// ------------------------------------------------------------ 2.2 your hats
export function newHat(order: number): Hat {
  return { id: uid(), name: '', kind: 'other', budgetH: 4, order, color: HAT_COLORS[order % HAT_COLORS.length], people: [] };
}

export function HatList({ hats, onEdit }: { hats: Hat[]; onEdit: (h: Hat) => void }) {
  const KIND: Record<HatKind, string> = { job: 'Job', business: 'Business', gig: 'Gig', other: 'Part of life' };
  return (
    <List>
      {hats.map((h) => (
        <Li key={h.id} lead={<HatTile hat={h} />} title={h.name} sub={KIND[h.kind]} right={<span className="pill mono">{h.budgetH}h</span>} chev onClick={() => onEdit(h)} />
      ))}
    </List>
  );
}

export function YourHats() {
  const t = useTaim();
  const nav = useNavigate();
  const [editing, setEditing] = useState<Hat | null>(null);
  const [isNew, setIsNew] = useState(false);
  const total = t.hats.reduce((a, h) => a + h.budgetH, 0);
  return (
    <div className="page no-tab gap-16">
      <Steps n={2} />
      <Head over="Step 2 of 4" title="Your areas" sub="The ones you picked. Rename them, set the hours, add more any time." />
      <HatList
        hats={t.hats}
        onEdit={(h) => {
          setIsNew(false);
          setEditing(h);
        }}
      />
      <button
        className="dashed"
        onClick={() => {
          setIsNew(true);
          setEditing(newHat(t.hats.length));
        }}
      >
        <Icon name="plus" size={18} stroke={2} /> Add an area
      </button>
      <div className="notice ok row between">
        <span className="strong">Total</span>
        <span className="mono">{total}h a week</span>
      </div>
      <div className="grow" />
      <button className="btn primary block" disabled={!t.hats.length} onClick={() => nav('/welcome/hours')}>
        Continue
      </button>
      <button className="quiet muted" onClick={() => nav('/welcome/hats')}>
        Back
      </button>
      <HatEditor hat={editing} isNew={isNew} onClose={() => setEditing(null)} canDelete={t.hats.length > 1} />
    </div>
  );
}

// ------------------------------------------------------------ 2.4 hours
const DAYS: [number, string][] = [
  [1, 'M'],
  [2, 'T'],
  [3, 'W'],
  [4, 'T'],
  [5, 'F'],
  [6, 'S'],
  [0, 'S']
];
const fmtH = (h: number) => (h === 0 ? '12am' : h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h - 12}pm`);

export function weeklyHours(s: Settings): number {
  const now = new Date();
  return Math.round(sumMin(windows(s, startOfWeek(now), endOfWeek(now))) / 60);
}

export function HoursEditor({ s, onChange }: { s: Settings; onChange: (p: Partial<Settings>) => void }) {
  const [days, setDays] = useState(false);
  const dayNames = s.workdays.length === 5 && [1, 2, 3, 4, 5].every((d) => s.workdays.includes(d)) ? 'Mon–Fri' : `${s.workdays.length} days`;
  return (
    <>
      <List>
        <Li lead={<Tile icon="brief" tone="sunken" />} title="Workdays" sub={`${dayNames} · ${fmtH(s.workStart)}–${fmtH(s.workEnd)}`} chev onClick={() => setDays(true)} />
        <Li lead={<Tile icon="moon" tone="sunken" />} title="Evenings" sub={`On workdays, from ${fmtH(s.eveningStart)}`} right={<Stepper value={s.eveningHours} max={6} onChange={(n) => onChange({ eveningHours: n })} />} />
        <Li lead={<Tile icon="sun" tone="sunken" />} title="Saturday" sub={`From ${fmtH(s.saturdayStart)}`} right={<Stepper value={s.saturdayHours} max={12} onChange={(n) => onChange({ saturdayHours: n })} />} />
        <Li lead={<Tile icon="cup" tone="sunken" />} title="Sunday" sub="Mornings" right={<Stepper value={s.sundayHours} max={Math.max(0, s.restSundayAfter - s.sundayStart)} onChange={(n) => onChange({ sundayHours: n })} />} />
      </List>
      <Notice icon="lock" tone="ok">
        Sunday from {fmtH(s.restSundayAfter)} is protected. Taimwell never plans into it.
      </Notice>
      <Sheet open={days} onClose={() => setDays(false)}>
        <SheetHead title="Workdays" onClose={() => setDays(false)} />
        <div className="row between">
          {DAYS.map(([d, l]) => {
            const on = s.workdays.includes(d);
            return (
              <button
                key={d}
                className="round strong"
                style={{ width: 40, height: 40, background: on ? 'var(--mark)' : 'var(--sunken)', color: on ? '#fff' : 'var(--text2)' }}
                onClick={() => onChange({ workdays: on ? s.workdays.filter((x) => x !== d) : [...s.workdays, d].sort() })}
              >
                {l}
              </button>
            );
          })}
        </div>
        <div className="row between">
          <span className="strong">Starts</span>
          <Stepper value={s.workStart} suffix=":00" min={4} max={s.workEnd - 1} onChange={(n) => onChange({ workStart: n })} />
        </div>
        <div className="row between">
          <span className="strong">Ends</span>
          <Stepper value={s.workEnd} suffix=":00" min={s.workStart + 1} max={23} onChange={(n) => onChange({ workEnd: n })} />
        </div>
        <span className="small muted">Your areas share these hours. If two jobs run at the same time, Taimwell splits the hours between them.</span>
        <button className="btn primary block" onClick={() => setDays(false)}>
          Done
        </button>
      </Sheet>
    </>
  );
}

export function Hours() {
  const t = useTaim();
  const nav = useNavigate();
  const [s, setS] = useState<Settings>(t.settings);
  useEffect(() => setS(t.settings), [t.settings]);
  const change = (p: Partial<Settings>) => setS({ ...s, ...p });
  return (
    <div className="page no-tab gap-16">
      <Steps n={3} />
      <Head over="Step 3 of 4" title="When can you actually work?" />
      <HoursEditor s={s} onChange={change} />
      <div className="row between small">
        <span className="muted">Available each week</span>
        <span className="mono">{weeklyHours(s)}h</span>
      </div>
      <div className="grow" />
      <button
        className="btn primary block"
        onClick={async () => {
          await saveSettings(t.settings, s);
          nav('/welcome/calendar');
        }}
      >
        Continue
      </button>
      <button className="quiet muted" onClick={() => nav('/welcome/your-hats')}>
        Back
      </button>
    </div>
  );
}

// ------------------------------------------------------------ 3 · calendar
export function CalendarPicker({ calendars, hats }: { calendars: CalendarRec[]; hats: Hat[] }) {
  const accounts = [...new Set(calendars.map((c) => c.account))];
  return (
    <>
      {accounts.map((acc) => (
        <div key={acc} className="col gap-8">
          <span className="overline">{acc}</span>
          <List>
            {calendars
              .filter((c) => c.account === acc)
              .map((c) => (
                <Li
                  key={c.id}
                  lead={<span className="round" style={{ width: 24, height: 24 }}><span className="dot" style={{ width: 12, height: 12, background: c.color || '#94A3B7' }} /></span>}
                  title={c.summary}
                  sub={
                    <select
                      className="li-sub"
                      style={{ border: 0, background: 'none', padding: 0, color: 'var(--text2)' }}
                      value={c.hatId || ''}
                      onChange={(e) => setCalendar({ ...c, hatId: e.target.value || null })}
                      aria-label={`Area for ${c.summary}`}
                    >
                      <option value="">Counts for: no area</option>
                      {hats.map((h) => (
                        <option key={h.id} value={h.id}>
                          Counts for: {h.name}
                        </option>
                      ))}
                    </select>
                  }
                  right={<Toggle on={c.enabled} label={`Use ${c.summary}`} onChange={(v) => setCalendar({ ...c, enabled: v })} />}
                />
              ))}
          </List>
        </div>
      ))}
    </>
  );
}

export function UnverifiedNote() {
  return (
    <Notice icon="info" tone="mark">
      While we're in beta, Google shows a “hasn't verified this app” screen. Tap Advanced, then Go to Taimwell. It's safe: access is read-only.
    </Notice>
  );
}

export function CalendarStep() {
  const t = useTaim();
  const nav = useNavigate();
  const connected = t.calendars.length > 0;
  const meetings = useMemo(() => {
    const s = startOfWeek(t.ctx.now).getTime();
    const e = endOfWeek(t.ctx.now).getTime();
    return Math.round(t.ctx.busy.reduce((a, b) => a + Math.max(0, Math.min(b.e, e) - Math.max(b.s, s)), 0) / 3_600_000);
  }, [t.ctx]);

  if (connected)
    return (
      <div className="page no-tab gap-16">
        <Steps n={4} />
        <Head over="Connected" title="Which calendars count?" sub="Meetings on these come out of your free time." />
        <CalendarPicker calendars={t.calendars} hats={t.hats} />
        <Notice icon="check" tone="ok">
          {meetings}h of meetings found this week.
        </Notice>
        <div className="grow" />
        <button className="btn primary block" onClick={() => nav('/welcome/install')}>
          Done
        </button>
        <button className="quiet" onClick={() => startGoogleConnect({ returnTo: '/welcome/calendar' })}>
          + Add another Google account
        </button>
      </div>
    );

  return (
    <div className="page no-tab gap-16">
      <Steps n={4} />
      <Head over="Step 4 of 4" title="Bring in your calendar" sub="Taimwell reads busy times so it knows your real free hours. It never creates, edits or shares events." />
      <div className="card gap-12">
        <div className="row gap-12">
          <Tile icon="cal" tone="limeSolid" />
          <div className="col gap-2 fill">
            <span className="strong">Google Calendar</span>
            <span className="small muted">Read-only · any Google account</span>
          </div>
        </div>
        <button className="btn primary block" disabled={!isGoogleConfigured} onClick={() => startGoogleConnect({ returnTo: '/welcome/calendar' })}>
          Connect Google
        </button>
      </div>
      <UnverifiedNote />
      <div className="grow" />
      <button className="quiet muted" onClick={() => nav('/welcome/install')}>
        Skip for now
      </button>
    </div>
  );
}

// ------------------------------------------------------------ 4 · install + ready
export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

export function Install() {
  const nav = useNavigate();
  useEffect(() => {
    if (isStandalone()) nav('/welcome/ready', { replace: true });
  }, [nav]);
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  return (
    <div className="page no-tab gap-16">
      <Head over="Almost there" title="Put Taimwell on your Home Screen" sub="It opens full-screen, works offline, and stays signed in." />
      {ios ? (
        <InstallSteps />
      ) : (
        <List>
          <Li lead={<Tile icon="settings" tone="mark" round />} title="Open your browser menu" sub="The ⋮ button in Chrome" />
          <Li lead={<Tile icon="square" tone="mark" round />} title="Tap “Install app” or “Add to Home screen”" />
          <Li lead={<Tile icon="check" tone="mark" round />} title="Open Taimwell from your Home Screen" />
        </List>
      )}
      <div className="col center gap-8 bg-ink" style={{ borderRadius: 22, padding: 18 }}>
        <span className="tile" style={{ width: 60, height: 60, borderRadius: 16, background: 'var(--lime)', color: 'var(--ink)', fontFamily: 'var(--display)', fontWeight: 600, fontSize: 26 }}>
          T
        </span>
        <span className="label">Taimwell</span>
      </div>
      <div className="grow" />
      <button className="btn primary block" onClick={() => nav('/welcome/ready')}>
        I've added it
      </button>
      <button className="quiet muted" onClick={() => nav('/welcome/ready')}>
        Maybe later
      </button>
    </div>
  );
}

export function Ready() {
  const t = useTaim();
  const acct = useAccount();
  const nav = useNavigate();
  const name = (t.settings.name || acct.metaName || '').split(' ')[0];
  return (
    <div className="page no-tab gap-20" style={{ paddingTop: 40 }}>
      <div className="grow" />
      <span className="pop">
        <Round icon="check" size={72} stroke={2.4} />
      </span>
      <h1 className="display-xl">You're in{name ? `, ${name}` : ''}.</h1>
      <List>
        <Li lead={<Avatar name="1" size={36} />} title="Save every task" sub="Tap + the moment you say yes." />
        <Li lead={<Avatar name="2" size={36} tone="mark" />} title="Take on only what you have time for" sub="If there's no time, choose what to move or drop." />
        <Li lead={<Avatar name="3" size={36} tone="sunken" />} title="Review on Sunday" sub="Fifteen minutes, then plan the week." />
      </List>
      <div className="grow" />
      <button
        className="btn primary block"
        onClick={async () => {
          await saveSettings(t.settings, { onboarded: true, installSeen: true });
          nav('/', { replace: true });
        }}
      >
        Open Today
      </button>
    </div>
  );
}

// Settings re-uses the hours editor with its own save button.
export function HoursPage() {
  const t = useTaim();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [s, setS] = useState<Settings>(t.settings);
  return (
    <div className="page no-tab gap-16">
      <Back label="Settings" to="/settings" />
      <Head title="Working hours" sub="When your areas can have your time. They can overlap; Taimwell splits the hours between them." />
      <HoursEditor s={s} onChange={(p) => setS({ ...s, ...p })} />
      <div className="row between small">
        <span className="muted">Available each week</span>
        <span className="mono">{weeklyHours(s)}h</span>
      </div>
      <div className="grow" />
      <button
        className="btn primary block"
        onClick={async () => {
          await saveSettings(t.settings, s);
          nav(params.get('back') || '/settings');
        }}
      >
        Save
      </button>
    </div>
  );
}
