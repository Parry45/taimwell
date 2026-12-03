// Account-level data that lives in Supabase tables (not the local-first records):
// profiles, invites, feedback, the beta admin view, and account deletion.
import { supabase } from './supabase';

export const ADMIN_EMAILS = ['parrybernard007@gmail.com'];
export const APP_VERSION = '0.6';
const INVITE_KEY = 'tw_invite_code';

export interface Profile {
  id: string;
  name: string | null;
  email: string | null;
  invite_code: string;
  invited_by_code: string | null;
  calendar_connected: boolean;
  created_at: string;
  last_seen_at: string;
}

export interface Tester {
  id: string;
  name: string | null;
  email: string | null;
  invited_by: string | null;
  calendar_connected: boolean;
  created_at: string;
  last_seen_at: string;
}

export type FeedbackKind = 'love' | 'bug' | 'idea';
export interface FeedbackRow {
  id: string;
  user_id: string;
  kind: FeedbackKind;
  message: string;
  app_version: string | null;
  device: string | null;
  read: boolean;
  created_at: string;
}

export function isAdmin(email?: string | null): boolean {
  return !!email && ADMIN_EMAILS.includes(email.toLowerCase());
}

// ---------------------------------------------------------------- invites (before sign-up)

export function rememberInvite(code: string) {
  try {
    localStorage.setItem(INVITE_KEY, code);
  } catch {
    /* private mode */
  }
}
export function pendingInvite(): string | null {
  try {
    return localStorage.getItem(INVITE_KEY);
  } catch {
    return null;
  }
}
export function clearInvite() {
  try {
    localStorage.removeItem(INVITE_KEY);
  } catch {
    /* ignore */
  }
}

/** First name of whoever owns this invite code, or null if the code is unknown. */
export async function inviteInfo(code: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('invite_info', { code });
  if (error || !data || !data.length) return null;
  return (data[0] as { name: string }).name;
}

export function inviteLink(code: string): string {
  return `${location.origin}/i/${code}`;
}

// ---------------------------------------------------------------- my profile

let cached: Profile | null = null;

/** Make sure a profile row exists for the signed-in user and mark them as seen. */
export async function ensureProfile(patch: { name?: string | null } = {}): Promise<Profile | null> {
  if (!supabase) return null;
  const { data: u } = await supabase.auth.getUser();
  const user = u.user;
  if (!user) return null;
  const { data: existing } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  const now = new Date().toISOString();
  if (existing) {
    const upd: Record<string, unknown> = { last_seen_at: now };
    if (patch.name !== undefined) upd.name = patch.name;
    if (!existing.email && user.email) upd.email = user.email;
    const { data } = await supabase.from('profiles').update(upd).eq('id', user.id).select('*').maybeSingle();
    cached = (data as Profile) || (existing as Profile);
    return cached;
  }
  const metaName = (user.user_metadata && (user.user_metadata.name as string)) || null;
  const invited = pendingInvite();
  const { data, error } = await supabase
    .from('profiles')
    .insert({ id: user.id, email: user.email, name: patch.name ?? metaName, invited_by_code: invited, last_seen_at: now })
    .select('*')
    .maybeSingle();
  if (!error) clearInvite();
  cached = (data as Profile) || null;
  return cached;
}

export async function getProfile(): Promise<Profile | null> {
  if (cached) return cached;
  return ensureProfile();
}

export async function setCalendarConnected(on: boolean) {
  if (!supabase) return;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  await supabase.from('profiles').update({ calendar_connected: on }).eq('id', u.user.id);
  if (cached) cached = { ...cached, calendar_connected: on };
}

export async function myInvitees(): Promise<{ name: string; joined_at: string }[]> {
  if (!supabase) return [];
  const { data } = await supabase.rpc('my_invitees');
  return (data as { name: string; joined_at: string }[]) || [];
}

// ---------------------------------------------------------------- feedback

function deviceLabel(): string {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Other';
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches ? 'app' : 'browser';
  return `${os} · ${standalone} · ${window.innerWidth}×${window.innerHeight}`;
}

export async function sendFeedback(kind: FeedbackKind, message: string): Promise<void> {
  if (!supabase) throw new Error('Not connected');
  const { error } = await supabase.from('feedback').insert({ kind, message, app_version: APP_VERSION, device: deviceLabel() });
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------- admin

export async function adminTesters(): Promise<Tester[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('admin_testers');
  if (error) throw new Error(error.message);
  return (data as Tester[]) || [];
}

export async function adminFeedback(): Promise<FeedbackRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('feedback').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  return (data as FeedbackRow[]) || [];
}

export async function markFeedbackRead(ids: string[]) {
  if (!supabase || !ids.length) return;
  await supabase.from('feedback').update({ read: true }).in('id', ids);
}

// ---------------------------------------------------------------- leaving

export async function deleteMyAccount(): Promise<void> {
  if (!supabase) throw new Error('Not connected');
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw new Error(error.message);
}

export function forgetProfile() {
  cached = null;
}
