// Flow 17: turning reminders on, and choosing which ones you get.
import { useEffect, useState } from 'react';
import { DEFAULT_PREFS, disablePush, enablePush, fmtClock, fmtHour, loadPrefs, pushState, savePrefs, sendTest, type PushState, type ReminderPrefs } from '../lib/push';
import { Back, Head, Icon, Li, List, Notice, Sheet, Toggle, useToast } from '../components/ui';
import { InstallSteps } from '../components/ShortcutGuide';

const NUDGE_KEY = 'tw_push_nudge_at';

/** Today's "Turn on reminders" card: until reminders are on; "Not now" hides it for a week. */
export function useReminderNudge(): { show: boolean; dismiss: () => void } {
  const [st, setSt] = useState<PushState | null>(null);
  const [hiddenAt, setHiddenAt] = useState(() => Number(localStorage.getItem(NUDGE_KEY) || 0));
  useEffect(() => {
    void pushState().then(setSt);
  }, []);
  const show = (st === 'off' || st === 'needs-install') && Date.now() - hiddenAt > 7 * 86_400_000;
  return {
    show,
    dismiss: () => {
      const n = Date.now();
      localStorage.setItem(NUDGE_KEY, String(n));
      setHiddenAt(n);
    }
  };
}

/** Button logic shared by the Today card and Settings. */
export function useTurnOn() {
  const toast = useToast();
  const [installOpen, setInstallOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function turnOn(): Promise<PushState> {
    setBusy(true);
    try {
      const st = await enablePush();
      if (st === 'needs-install') setInstallOpen(true);
      else if (st === 'denied') toast("Notifications are blocked for Taimwell. Allow them in your phone's settings.");
      else if (st === 'unsupported') toast("This browser can't show reminders.");
      else if (st === 'on') toast('Reminders are on');
      return st;
    } finally {
      setBusy(false);
    }
  }
  const installSheet = (
    <Sheet open={installOpen} onClose={() => setInstallOpen(false)}>
      <div className="col gap-16">
        <Head title="First, add Taimwell to your Home Screen" sub="iPhone only sends reminders from apps on the Home Screen. Then open Taimwell from there and turn reminders on." />
        <InstallSteps />
        <button className="btn" onClick={() => setInstallOpen(false)}>
          Got it
        </button>
      </div>
    </Sheet>
  );
  return { turnOn, busy, installSheet };
}

export function TurnOnRemindersCard({ onDismiss, onOn }: { onDismiss: () => void; onOn: () => void }) {
  const { turnOn, busy, installSheet } = useTurnOn();
  return (
    <div className="hero bg-mark col gap-12" style={{ padding: 16, borderRadius: 22 }}>
      <div className="row gap-8">
        <span className="round" style={{ width: 36, height: 36, background: 'var(--lime)', color: 'var(--ink)' }}>
          <Icon name="bell" size={18} />
        </span>
        <span className="strong fill">Turn on reminders</span>
        <button aria-label="Not now" onClick={onDismiss}>
          <Icon name="x" size={18} />
        </button>
      </div>
      <span className="small">Get a heads-up before things are due, and your plan each morning.</span>
      <button className="btn accent small" disabled={busy} onClick={() => void turnOn().then((st) => st === 'on' && onOn())}>
        Turn on reminders
      </button>
      {installSheet}
    </div>
  );
}

const ROWS: { key: keyof ReminderPrefs; title: string; sub: (p: ReminderPrefs) => string }[] = [
  { key: 'morning', title: 'Morning plan', sub: (p) => `${fmtClock(p.morningAt)} · your tasks and free time` },
  { key: 'beforeDue', title: 'Before it’s due', sub: () => '1 hour before, and the evening before' },
  { key: 'runningLate', title: 'Running late', sub: () => 'As soon as a task won’t be ready in time' },
  { key: 'freeNow', title: 'You’re free now', sub: () => 'When there’s time for a waiting task' },
  { key: 'focusStart', title: 'Focus block starting', sub: () => '5 min before' },
  { key: 'sundayReview', title: 'Sunday review', sub: () => 'Sun 6pm' },
  { key: 'quiet', title: 'Quiet hours', sub: (p) => `${fmtHour(p.quietStart)} – ${fmtHour(p.quietEnd)} · reminders wait till morning` }
];

const MORNING_TIMES = ['06:00', '06:30', '07:00', '07:30', '08:00', '08:30', '09:00'];

export function RemindersScreen() {
  const toast = useToast();
  const [st, setSt] = useState<PushState | null>(null);
  const [prefs, setPrefs] = useState<ReminderPrefs>(DEFAULT_PREFS);
  const [timeOpen, setTimeOpen] = useState(false);
  const { turnOn, busy, installSheet } = useTurnOn();
  useEffect(() => {
    void pushState().then(setSt);
    void loadPrefs().then(setPrefs);
  }, []);

  function change(p: ReminderPrefs) {
    setPrefs(p);
    void savePrefs(p).catch(() => toast("Couldn't save. Check your connection."));
  }

  const on = st === 'on';
  return (
    <div className="page no-tab gap-16">
      <Back label="Settings" to="/settings" />
      <Head title="Reminders" sub="Taimwell only reminds you when it matters." />

      {st && !on && (
        <div className="card col gap-12">
          <span className="small">
            {st === 'denied'
              ? "Notifications are blocked for Taimwell. Allow them in your phone's settings, then come back."
              : st === 'needs-install'
                ? 'On iPhone, add Taimwell to your Home Screen first, then turn reminders on from there.'
                : st === 'unsupported'
                  ? "This browser can't show reminders. Try Chrome on Android, or Safari from the Home Screen on iPhone."
                  : 'Reminders are off on this phone.'}
          </span>
          {(st === 'off' || st === 'needs-install') && (
            <button className="btn accent small" disabled={busy} onClick={() => void turnOn().then(setSt)}>
              Turn on reminders
            </button>
          )}
        </div>
      )}

      <List>
        {ROWS.map((r) => (
          <Li
            key={r.key}
            title={r.title}
            sub={r.sub(prefs)}
            onClick={r.key === 'morning' && prefs.morning ? () => setTimeOpen(true) : undefined}
            right={<Toggle on={Boolean(prefs[r.key])} label={r.title} onChange={(v) => change({ ...prefs, [r.key]: v })} />}
          />
        ))}
      </List>

      {on && (
        <div className="row gap-16" style={{ justifyContent: 'center' }}>
          <button
            className="small strong"
            style={{ color: 'var(--mark)' }}
            onClick={() =>
              void sendTest().then((n) => toast(n ? 'Test reminder sent' : "Couldn't reach this phone. Try turning reminders off and on."))
            }
          >
            Send a test reminder
          </button>
          <button
            className="small faint"
            onClick={() =>
              void disablePush().then(() => {
                setSt('off');
                toast('Reminders are off on this phone');
              })
            }
          >
            Turn off on this phone
          </button>
        </div>
      )}
      <Notice icon="info">Each reminder can be switched off. Nothing is sent during quiet hours; it waits until morning.</Notice>

      <Sheet open={timeOpen} onClose={() => setTimeOpen(false)}>
        <div className="col gap-12">
          <Head title="Morning plan time" />
          <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
            {MORNING_TIMES.map((t) => (
              <button
                key={t}
                className={`chip ${prefs.morningAt === t ? 'on' : ''}`}
                onClick={() => {
                  change({ ...prefs, morningAt: t });
                  setTimeOpen(false);
                }}
              >
                {fmtClock(t)}
              </button>
            ))}
          </div>
        </div>
      </Sheet>
      {installSheet}
    </div>
  );
}
