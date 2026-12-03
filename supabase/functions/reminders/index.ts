// Supabase Edge Function "reminders".
// - Called every 5 minutes by pg_cron with header x-cron-key: works out and sends everyone's reminders.
// - Called by a signed-in person with ?test=1: sends them one test reminder.
// - GET ?vapid=1 returns the public push key the app subscribes with.
// No secrets to paste anywhere: the push key pair is created on first use and the cron key is
// created in SQL; both live in public.reminder_config, which only the server can read.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { DEFAULT_PREFS, inQuietHours, plan, shiftToLocal, tzOffsetMin, type Note, type ReminderPrefs } from './plan';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Response | Promise<Response>): void };

const env = (k: string) => Deno.env.get(k) || '';
const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

const b64u = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));

async function config(key: string): Promise<string | null> {
  const { data } = await admin.from('reminder_config').select('value').eq('key', key).maybeSingle();
  return (data?.value as string) || null;
}

let vapid: { publicKey: string; privateKey: string } | null = null;
async function getVapid() {
  if (vapid) return vapid;
  let raw = await config('vapid');
  if (!raw) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
    const pub = new Uint8Array([4, ...fromB64u(jwk.x!), ...fromB64u(jwk.y!)]);
    await admin.from('reminder_config').upsert({ key: 'vapid', value: JSON.stringify({ publicKey: b64u(pub), privateKey: jwk.d }) }, { onConflict: 'key', ignoreDuplicates: true });
    raw = await config('vapid');
  }
  vapid = JSON.parse(raw!);
  webpush.setVapidDetails('mailto:parrybernard007@gmail.com', vapid!.publicKey, vapid!.privateKey);
  return vapid!;
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

interface Sub {
  endpoint: string;
  user_id: string;
  p256dh: string;
  auth: string;
}

async function send(subs: Sub[], note: Note): Promise<number> {
  await getVapid();
  let ok = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: note.title, body: note.body, url: note.url, tag: note.key }),
        { TTL: 60 * 60 }
      );
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
    }
  }
  return ok;
}

async function runFor(userId: string, subs: Sub[], now: Date) {
  const { data: prof } = await admin.from('profiles').select('reminders, tz').eq('id', userId).maybeSingle();
  const prefs: ReminderPrefs = { ...DEFAULT_PREFS, ...((prof?.reminders as Partial<ReminderPrefs>) || {}) };
  const off = tzOffsetMin(prof?.tz as string | null, now);
  const local = new Date(now.getTime() + off * 60_000);
  if (inQuietHours(local, prefs)) return 0;

  const { data: rows } = await admin.from('records').select('kind, data').eq('user_id', userId).eq('deleted', false);
  const by = (k: string) => (rows || []).filter((r) => r.kind === k).map((r) => r.data);
  const shifted = shiftToLocal(off, by('commitment'), by('event'));
  const notes = plan({
    now: local,
    prefs,
    settings: by('settings')[0] || null,
    hats: by('hat'),
    commitments: shifted.commitments,
    events: shifted.events,
    calendars: by('calendar')
  });
  if (!notes.length) return 0;

  const { data: done } = await admin.from('reminder_log').select('key').eq('user_id', userId).in('key', notes.map((n) => n.key));
  const seen = new Set((done || []).map((d) => d.key));
  let sent = 0;
  // At most 3 at once, so a backlog never floods the phone.
  for (const n of notes.filter((n) => !seen.has(n.key)).slice(0, 3)) {
    const { error } = await admin.from('reminder_log').insert({ user_id: userId, key: n.key });
    if (error) continue; // another run already took it
    sent += await send(subs, n);
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = new URL(req.url);

  if (url.searchParams.get('vapid')) return json({ publicKey: (await getVapid()).publicKey });

  if (url.searchParams.get('test')) {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await admin.auth.getUser(token);
    if (!u?.user) return json({ error: 'sign in' }, 401);
    const { data: subs } = await admin.from('push_subscriptions').select('*').eq('user_id', u.user.id);
    if (!subs?.length) return json({ sent: 0, reason: 'no-subscription' });
    const sent = await send(subs as Sub[], {
      key: 'test',
      title: 'Reminders are on',
      body: "This is how Taimwell will tap you when something matters.",
      url: '/settings/reminders'
    });
    return json({ sent });
  }

  const cronKey = await config('cron_key');
  if (!cronKey || req.headers.get('x-cron-key') !== cronKey) return json({ error: 'forbidden' }, 403);
  const now = new Date();
  const { data: subs } = await admin.from('push_subscriptions').select('*');
  const byUser = new Map<string, Sub[]>();
  for (const s of (subs || []) as Sub[]) byUser.set(s.user_id, [...(byUser.get(s.user_id) || []), s]);
  let sent = 0;
  for (const [uid, list] of byUser) {
    try {
      sent += await runFor(uid, list, now);
    } catch (e) {
      console.error('reminders failed for a user', String(e));
    }
  }
  // Keep the log small: forget anything older than 3 weeks.
  await admin.from('reminder_log').delete().lt('sent_at', new Date(now.getTime() - 21 * 86400_000).toISOString());
  return json({ users: byUser.size, sent });
});
