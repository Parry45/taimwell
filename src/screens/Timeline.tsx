import { useNavigate } from 'react-router-dom';
import { useTaim } from '../lib/hooks';
import { subtract, windows } from '../lib/capacity';
import { endOfDay, fmtDur, fmtRange, isSameDay, startOfDay } from '../lib/time';
import { Back, Head } from '../components/ui';

interface Item {
  s: number;
  e: number;
  label: string;
  color: string;
  kind: 'meeting' | 'plan' | 'free';
  id?: string;
}
const KIND_LABEL = { meeting: 'Meeting', plan: 'Planned', free: '' };

export default function Timeline() {
  const t = useTaim();
  const nav = useNavigate();
  const now = t.ctx.now;
  const day0 = startOfDay(now).getTime();
  const day1 = endOfDay(now).getTime();
  const enabled = new Set(t.calendars.filter((c) => c.enabled).map((c) => c.id));
  const items: Item[] = [];
  for (const e of t.events) {
    const s = new Date(e.start).getTime();
    const en = new Date(e.end).getTime();
    if (!enabled.has(e.calendarId) || en <= day0 || s >= day1) continue;
    const cal = t.calendars.find((c) => c.id === e.calendarId);
    const hat = t.hatById(cal?.hatId);
    items.push({ s, e: en, label: e.title || 'Busy', color: hat?.color || cal?.color || '#94A3B7', kind: 'meeting' });
  }
  for (const c of t.commitments) {
    if (c.status !== 'open' || !c.slot || !isSameDay(new Date(c.slot.start), now)) continue;
    items.push({ s: new Date(c.slot.start).getTime(), e: new Date(c.slot.end).getTime(), label: c.title, color: '#4338CA', kind: 'plan', id: c.id });
  }
  const busy = items.map((i) => ({ s: i.s, e: i.e }));
  const free = subtract(windows(t.settings, startOfDay(now), endOfDay(now)), busy).filter((f) => f.e - f.s >= 15 * 60_000);
  for (const f of free) items.push({ s: f.s, e: f.e, label: 'Free', color: 'var(--lime)', kind: 'free' });
  items.sort((a, b) => a.s - b.s);

  return (
    <div className="page no-tab gap-16">
      <Back label="Today" to="/" />
      <Head title="Today's timeline" />
      <div className="list">
        {items.length === 0 && <div className="li muted">Nothing planned and no working hours today. A rest day.</div>}
        {items.map((i, k) => (
          <button key={k} className="timeline-row" style={{ opacity: i.e < now.getTime() ? 0.45 : 1 }} onClick={() => i.id && nav(`/focus/${i.id}`)}>
            <span className="mono muted" style={{ width: 96, flex: 'none' }}>
              {fmtRange(new Date(i.s), new Date(i.e))}
            </span>
            <span style={{ width: 4, height: 22, borderRadius: 2, background: i.color, flex: 'none' }} />
            <span className={`fill strong ${i.kind === 'free' ? 'c-ok' : ''}`}>{i.label}</span>
            <span className="label faint">{i.kind === 'free' ? fmtDur((i.e - i.s) / 60_000) : KIND_LABEL[i.kind]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
