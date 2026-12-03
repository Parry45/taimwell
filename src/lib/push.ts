// Reminders: phone notifications sent by the server (Supabase function "reminders"),
// even when Taimwell is closed. This file turns them on and off on this phone.
import { supabase } from './supabase';
import { SUPABASE_URL } from './config';

const FN = `${SUPABASE_URL}/functions/v1/reminders`;

/** Public half of the server's push key (the private half never leaves Supabase). */
async function vapidPublicKey(): Promise<string> {
  const r = await fetch(`${FN}?vapid=1`);
  const j = (await r.json()) as { publicKey: string };
  return j.publicKey;
}

export interface ReminderPrefs {
  morning: boolean;
  morningAt: string;
  beforeDue: boolean;
  runningLate: boolean;
  freeNow: boolean;
  focusStart: boolean;
  sundayReview: boolean;
  quiet: boolean;
  quietStart: number;
  quietEnd: number;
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

/** on | off | denied | needs-install (iPhone in Safari) | unsupported */
export type PushState = 'on' | 'off' | 'denied' | 'needs-install' | 'unsupported';

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

function b64ToBytes(s: string): Uint8Array {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.ready.catch(() => null)) || null;
}

export async function pushState(): Promise<PushState> {
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!supported) return isIOS() && !standalone() ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

export const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
};

/** Asks the phone for permission, subscribes, and tells the server where to send reminders. */
export async function enablePush(): Promise<PushState> {
  if (!supabase) return 'unsupported';
  const st = await pushState();
  if (st === 'needs-install' || st === 'unsupported' || st === 'denied') return st;
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  const reg = await registration();
  if (!reg) return 'unsupported';
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(await vapidPublicKey()).buffer as ArrayBuffer }));
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return 'off';
  await supabase
    .from('push_subscriptions')
    .upsert({ endpoint: j.endpoint, user_id: u.user.id, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) });
  await supabase.from('profiles').update({ tz: timeZone() }).eq('id', u.user.id);
  return 'on';
}

export async function disablePush(): Promise<void> {
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    if (supabase) await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe().catch(() => {});
  }
}

export async function loadPrefs(): Promise<ReminderPrefs> {
  if (!supabase) return DEFAULT_PREFS;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return DEFAULT_PREFS;
  const { data } = await supabase.from('profiles').select('reminders').eq('id', u.user.id).maybeSingle();
  return { ...DEFAULT_PREFS, ...((data?.reminders as Partial<ReminderPrefs>) || {}) };
}

export async function savePrefs(p: ReminderPrefs): Promise<void> {
  if (!supabase) return;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  await supabase.from('profiles').update({ reminders: p, tz: timeZone() }).eq('id', u.user.id);
}

/** Keeps the time zone current (people travel). Cheap; called once per app start. */
export async function syncTimeZone(): Promise<void> {
  if (!supabase) return;
  const { data: u } = await supabase.auth.getUser();
  if (u.user) await supabase.from('profiles').update({ tz: timeZone() }).eq('id', u.user.id);
}

export async function sendTest(): Promise<number> {
  if (!supabase) return 0;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return 0;
  const r = await fetch(`${FN}?test=1`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  const j = (await r.json().catch(() => ({}))) as { sent?: number };
  return j.sent || 0;
}

export function fmtClock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map((x) => parseInt(x, 10));
  const ap = h >= 12 ? 'pm' : 'am';
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${ap}`;
}
export const fmtHour = (h: number) => `${h % 12 || 12}${h >= 12 ? 'pm' : 'am'}`;
