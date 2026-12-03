// Decides which reminders are due for one person right now. Pure: no network, no clock.
// The server runs in UTC, so callers shift every time into the person's own wall-clock first
// (see shiftToLocal) and the app's own maths (capacity.ts) then works unchanged.
import type { CalendarRec, Commitment, EventRec, Hat, Settings } from '../../../src/lib/types';
import { DEFAULT_SETTINGS } from '../../../src/lib/types';
import { findSlot, makeCtx, remaining, risks, sortOpen, subtract, todayView, windows } from '../../../src/lib/capacity';
import { MIN, addDays, fmtDue, fmtDur, fmtRange, isSameDay, startOfDay } from '../../../src/lib/time';

export interface ReminderPrefs {
  morning: boolean;
  morningAt: string; // "07:30"
  beforeDue: boolean;
  runningLate: boolean;
  freeNow: boolean;
  focusStart: boolean;
  sundayReview: boolean;
  quiet: boolean;
  quietStart: number; // hour, 22
  quietEnd: number; // hour, 7
}

export const DEFAULT_PREFS: ReminderPrefs = {
  morning: true,
  morningAt: '07:30',
  beforeDue: true,
  runningLate: true,
  freeNow: true,
  focusStart: true,
  sundayReview: true,
  quiet: true,
  quietStart: 22,
  quietEnd: 7
};

export interface Note {
  key: string;
  title: string;
  body: string;
  url: string;
}

export interface Input {
  now: Date; // already shifted to local wall-clock
  prefs: ReminderPrefs;
  settings: Partial<Settings> | null;
  hats: Hat[];
  commitments: Commitment[];
  events: EventRec[];
  calendars: CalendarRec[];
  /** how far back to look, in minutes (the job runs every 5) */
  stepMin?: number;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** true when `at` fell inside (now - step, now] */
function justPassed(at: Date, now: Date, stepMin: number): boolean {
  const t = at.getTime();
  return t <= now.getTime() && t > now.getTime() - stepMin * MIN;
}

function atClock(day: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map((x) => parseInt(x, 10));
  const d = new Date(day);
  d.setHours(h || 0, m || 0, 0, 0);
  return d;
}

export function inQuietHours(now: Date, p: ReminderPrefs): boolean {
  if (!p.quiet) return false;
  const h = now.getHours() + now.getMinutes() / 60;
  return p.quietStart > p.quietEnd ? h >= p.quietStart || h < p.quietEnd : h >= p.quietStart && h < p.quietEnd;
}

export function plan(input: Input): Note[] {
  const { now, prefs } = input;
  const step = input.stepMin ?? 5;
  const settings = { ...DEFAULT_SETTINGS, id: 'x', ...(input.settings || {}) } as Settings;
  const ctx = makeCtx({
    now,
    settings,
    hats: input.hats,
    commitments: input.commitments,
    events: input.events,
    calendars: input.calendars
  });
  const rk = risks(ctx);
  const open = ctx.commitments.filter((c) => c.status === 'open');
  const out: Note[] = [];
  const today = ymd(now);

  // Morning plan
  if (prefs.morning && justPassed(atClock(now, prefs.morningAt), now, step)) {
    const tv = todayView(ctx, rk);
    const todo = tv.list.filter((c) => c.status === 'open');
    let body: string;
    if (!todo.length) {
      body = tv.upcoming.length ? `Nothing due today. ${plural(tv.upcoming.length, 'task')} coming up.` : 'Nothing due today. Enjoy the space.';
    } else {
      const big = [...todo].sort((a, b) => remaining(b, ctx.factor) - remaining(a, ctx.factor))[0];
      const slot = findSlot(ctx, remaining(big, ctx.factor), big.due ? new Date(big.due) : null, big.id);
      body = `${plural(todo.length, 'task')} today.`;
      if (todo.length > 1) body += ` ${big.title} is the big one`;
      else body += ` ${big.title}`;
      if (slot && isSameDay(slot.start, now)) body += `; you're free ${fmtRange(slot.start, slot.end)} to do it.`;
      else body += '.';
    }
    out.push({ key: `morning:${today}`, title: 'Your plan for today', body, url: '/' });
  }

  // Before it's due: 1 hour before, and the evening before (8pm)
  if (prefs.beforeDue) {
    for (const c of open) {
      if (!c.due) continue;
      const due = new Date(c.due);
      if (justPassed(new Date(due.getTime() - 60 * MIN), now, step)) {
        const hat = ctx.hats.find((h) => h.id === c.hatId);
        out.push({ key: `due1h:${c.id}:${c.due}`, title: 'Due in 1 hour', body: hat ? `${c.title} · ${hat.name}` : c.title, url: '/' });
      }
    }
    const eight = atClock(now, '20:00');
    if (justPassed(eight, now, step)) {
      const tomorrow = addDays(startOfDay(now), 1);
      const dueTomorrow = open.filter((c) => c.due && isSameDay(new Date(c.due), tomorrow));
      if (dueTomorrow.length) {
        const names = dueTomorrow.slice(0, 3).map((c) => c.title).join(', ');
        const more = dueTomorrow.length > 3 ? ` and ${dueTomorrow.length - 3} more` : '';
        out.push({ key: `eve:${today}`, title: `Due tomorrow: ${plural(dueTomorrow.length, 'task')}`, body: `${names}${more}.`, url: '/' });
      }
    }
  }

  // Running late (once per task and deadline)
  if (prefs.runningLate) {
    for (const c of open) {
      const r = rk.get(c.id);
      if (!r || !r.atRisk || r.late) continue;
      out.push({
        key: `late:${c.id}:${c.due}`,
        title: 'Running late',
        body: `${c.title} needs ${fmtDur(r.needed)}, but you only have ${fmtDur(r.free)} free before it's due ${fmtDue(c.due, now)}. Tap to sort it.`,
        url: `/risk/${c.id}`
      });
    }
  }

  // Focus block starting (5 min before a planned slot)
  if (prefs.focusStart) {
    for (const c of open) {
      if (!c.slot) continue;
      const start = new Date(c.slot.start);
      if (justPassed(new Date(start.getTime() - 5 * MIN), now, step)) {
        out.push({ key: `focus:${c.id}:${c.slot.start}`, title: 'Focus block in 5 minutes', body: c.title, url: `/focus/${c.id}` });
      }
    }
  }

  // You're free now: at most once a day, between 9am and 7pm, when 30+ free minutes start now
  if (prefs.freeNow && now.getHours() >= 9 && now.getHours() < 19 && open.length) {
    const taken = open
      .filter((c) => c.slot)
      .map((c) => ({ s: new Date(c.slot!.start).getTime(), e: new Date(c.slot!.end).getTime() }));
    const free = subtract(windows(settings, now, new Date(now.getTime() + 4 * 60 * MIN)), [...ctx.busy, ...taken]);
    const first = free[0];
    if (first && first.s <= now.getTime() + MIN) {
      const mins = Math.round((first.e - now.getTime()) / MIN);
      const nextEvent = ctx.busy.find((b) => b.s >= first.e - MIN && b.s - first.e < MIN);
      const pick = sortOpen(ctx, rk).find((c) => !c.slot);
      if (mins >= 30 && pick) {
        const lead = nextEvent ? `${fmtDur(mins)} before your next meeting.` : `You have ${fmtDur(mins)} free.`;
        out.push({ key: `free:${today}`, title: "You're free now", body: `${lead} A good time for ${pick.title}.`, url: `/focus/${pick.id}` });
      }
    }
  }

  // Sunday review, 6pm
  if (prefs.sundayReview && now.getDay() === 0 && justPassed(atClock(now, '18:00'), now, step)) {
    out.push({ key: `review:${today}`, title: 'Your Sunday review', body: '15 minutes to look back on your week and plan the next one.', url: '/review' });
  }

  return out;
}

// ------------------------------------------------------------ time zones

/** minutes to add to a UTC instant to get the person's wall-clock time */
export function tzOffsetMin(tz: string | null | undefined, at: Date): number {
  if (!tz) return 0;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).formatToParts(at);
    const g = (t: string) => parseInt(parts.find((p) => p.type === t)?.value || '0', 10);
    const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second'));
    return Math.round((asUtc - at.getTime()) / MIN);
  } catch {
    return 0;
  }
}

const sh = (iso: string | null | undefined, off: number) => (iso ? new Date(Date.parse(iso) + off * MIN).toISOString() : iso);

/** Moves every time into wall-clock-as-UTC so Date's (UTC) getters read the person's local time. */
export function shiftToLocal(off: number, commitments: Commitment[], events: EventRec[]): { commitments: Commitment[]; events: EventRec[] } {
  return {
    commitments: commitments.map((c) => ({
      ...c,
      due: sh(c.due, off) as string | null | undefined,
      doneAt: sh(c.doneAt, off) as string | undefined,
      slot: c.slot ? { start: sh(c.slot.start, off)!, end: sh(c.slot.end, off)! } : c.slot
    })),
    events: events.map((e) => ({ ...e, start: sh(e.start, off)!, end: sh(e.end, off)! }))
  };
}
