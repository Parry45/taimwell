// Flow 13–15: settings, invite friends, feedback, privacy & leaving.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { clearLocal, db, onSync, syncNow } from '../lib/db';
import { saveSettings, useTaim } from '../lib/hooks';
import { useAccount } from '../lib/account';
import { isGoogleConfigured } from '../lib/config';
import { disconnectGoogle, refreshCalendars, startGoogleConnect } from '../lib/google';
import { APP_VERSION, deleteMyAccount, ensureProfile, FeedbackKind, forgetProfile, inviteLink, myInvitees, sendFeedback, setCalendarConnected } from '../lib/profile';
import type { Hat } from '../lib/types';
import { Avatar, Back, Field, Head, Icon, Li, List, Notice, Round, Sheet, Tile, useToast } from '../components/ui';
import HatEditor from '../components/HatEditor';
import ShortcutGuide from '../components/ShortcutGuide';
import { CalendarPicker, HatList, HoursPage, newHat, UnverifiedNote, weeklyHours } from './Onboarding';

export const GOODBYE_KEY = 'tw_goodbye';

// ------------------------------------------------------------ 13.1 home
export function SettingsHome() {
  const t = useTaim();
  const acct = useAccount();
  const nav = useNavigate();
  const [sync, setSync] = useState('');
  useEffect(
    () =>
      onSync((i) =>
        setSync(i.state === 'syncing' ? 'Syncing…' : i.state === 'offline' ? 'Offline · changes are saved on this phone' : i.state === 'error' ? `Sync problem: ${i.error}` : i.at ? `Synced ${i.at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Up to date')
      ),
    []
  );
  const name = t.settings.name || acct.profile?.name || acct.metaName || 'Add your name';
  const calsOn = t.calendars.filter((c) => c.enabled).length;
  return (
    <div className="page no-tab gap-12">
      <Back label="Today" to="/" />
      <List>
        <Li lead={<Avatar seed={acct.userId} name={name} size={52} />} title={name} sub={`${acct.email} · Beta`} chev onClick={() => nav('/settings/profile')} />
      </List>
      <span className="overline" style={{ marginTop: 6 }}>
        Your week
      </span>
      <List>
        <Li lead={<Tile icon="tag" />} title="Roles" value={t.hats.length} chev onClick={() => nav('/settings/hats')} />
        <Li lead={<Tile icon="clock" />} title="Working hours" value={`${weeklyHours(t.settings)}h / wk`} chev onClick={() => nav('/settings/hours')} />
        <Li lead={<Tile icon="cal" />} title="Calendars" value={t.calendars.length ? `${calsOn} on` : 'Connect'} chev onClick={() => nav('/settings/calendars')} />
        <Li lead={<Tile icon="bell" />} title="Reminders" chev onClick={() => nav('/settings/reminders')} />
        <Li lead={<Tile icon="share" />} title="Share from WhatsApp" value="Set up" chev onClick={() => nav('/settings/whatsapp')} />
      </List>
      <span className="overline" style={{ marginTop: 6 }}>
        Taimwell beta
      </span>
      <List>
        <Li lead={<Tile icon="gift" tone="mark" />} title="Invite friends" chev onClick={() => nav('/settings/invite')} />
        <Li lead={<Tile icon="msg" tone="mark" />} title="Send feedback" chev onClick={() => nav('/settings/feedback')} />
        <Li lead={<Tile icon="lock" tone="mark" />} title="Privacy & account" chev onClick={() => nav('/settings/privacy')} />
        {acct.admin && <Li lead={<Tile icon="users" tone="markSolid" />} title="Beta admin" sub="Only you see this" chev onClick={() => nav('/admin')} />}
      </List>
      <button className="small faint tc" style={{ marginTop: 8 }} onClick={() => void syncNow()}>
        {sync} · Taimwell {APP_VERSION}
      </button>
    </div>
  );
}

// ------------------------------------------------------------ profile
export function ProfileScreen() {
  const t = useTaim();
  const acct = useAccount();
  const nav = useNavigate();
  const toast = useToast();
  const [name, setName] = useState(t.settings.name || acct.profile?.name || acct.metaName || '');
  async function save() {
    const n = name.trim();
    await saveSettings(t.settings, { name: n || undefined });
    await ensureProfile({ name: n || null });
    if (supabase) await supabase.auth.updateUser({ data: { name: n } });
    acct.refreshProfile();
    toast('Saved');
    nav('/settings');
  }
  return (
    <div className="page no-tab gap-16">
      <Back label="Settings" to="/settings" />
      <div className="col center gap-8" style={{ marginTop: 8 }}>
        <Avatar seed={acct.userId} name={name} size={96} />
        <span className="small muted tc" style={{ maxWidth: 280 }}>
          Your picture is drawn just for you by Navii. It stays the same everywhere you use Taimwell.
        </span>
      </div>
      <Field label="First name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
      <Field label="Email" value={acct.email} readOnly disabled />
      <div className="grow" />
      <button className="btn primary block" onClick={save}>
        Save
      </button>
    </div>
  );
}

// ------------------------------------------------------------ 13.2 hats
export function HatsScreen() {
  const t = useTaim();
  const [editing, setEditing] = useState<Hat | null>(null);
  const [isNew, setIsNew] = useState(false);
  return (
    <div className="page no-tab gap-16">
      <Back label="Settings" to="/settings" />
      <Head title="Your roles" sub="Work, side jobs, family, church. Each one gets its own hours." />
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
        <Icon name="plus" size={18} stroke={2} /> Add a role
      </button>
      <HatEditor hat={editing} isNew={isNew} onClose={() => setEditing(null)} canDelete={t.hats.length > 1} />
    </div>
  );
}

export const HoursScreen = HoursPage;

// ------------------------------------------------------------ calendars
export function CalendarsScreen() {
  const t = useTaim();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function refresh() {
    setBusy(true);
    try {
      const expired = await refreshCalendars();
      if (expired.length) startGoogleConnect({ hint: expired[0], returnTo: '/settings/calendars' });
      else toast('Calendars refreshed');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not refresh', { icon: 'alert' });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page no-tab gap-16">
      <Back label="Settings" to="/settings" />
      <Head title="Calendars" sub="Meetings on these come out of your free time. Read-only: Taimwell never changes your calendar." />
      {t.calendars.length > 0 ? (
        <>
          <CalendarPicker calendars={t.calendars} hats={t.hats} />
          <button className="btn secondary block" disabled={busy} onClick={refresh}>
            <Icon name="refresh" size={18} /> {busy ? 'Refreshing…' : 'Refresh busy times'}
          </button>
          <button className="quiet" onClick={() => startGoogleConnect({ returnTo: '/settings/calendars' })}>
            + Add another Google account
          </button>
        </>
      ) : (
        <>
          <div className="card gap-12">
            <div className="row gap-12">
              <Tile icon="cal" tone="limeSolid" />
              <div className="col gap-2 fill">
                <span className="strong">Google Calendar</span>
                <span className="small muted">Read-only · any Google account</span>
              </div>
            </div>
            <button className="btn primary block" disabled={!isGoogleConfigured} onClick={() => startGoogleConnect({ returnTo: '/settings/calendars' })}>
              Connect Google
            </button>
          </div>
          <UnverifiedNote />
        </>
      )}
    </div>
  );
}

export function WhatsAppScreen() {
  return (
    <div className="page no-tab gap-16">
      <Back label="Settings" to="/settings" />
      <ShortcutGuide />
    </div>
  );
}

// ------------------------------------------------------------ 14.1 invite friends
export function InviteScreen() {
  const acct = useAccount();
  const toast = useToast();
  const [people, setPeople] = useState<{ name: string; joined_at: string }[] | null>(null);
  useEffect(() => {
    void myInvitees().then(setPeople);
  }, []);
  const code = acct.profile?.invite_code;
  const link = code ? inviteLink(code) : '';
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast('Link copied', { icon: 'copy' });
    } catch {
      toast('Long-press the link to copy it', { icon: 'info' });
    }
  }
  async function share() {
    const text = `I'm using Taimwell to keep track of everything I've said yes to. Join me: ${link}`;
    try {
      if (navigator.share) return await navigator.share({ text });
    } catch {
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }
  return (
    <div className="page no-tab gap-16">
      <Back label="Settings" to="/settings" />
      <div className="hero bg-mark col gap-12">
        <span className="bubble" style={{ width: 160, height: 160, right: -40, top: -50, background: 'rgba(255,255,255,.08)' }} />
        <Round icon="gift" size={48} />
        <h1 className="display">Bring a friend who's juggling too much</h1>
        <span>Share your link. Friends can also sign up on their own.</span>
      </div>
      {code ? (
        <button className="card row gap-8" style={{ flexDirection: 'row', padding: '14px 16px' }} onClick={copy}>
          <Icon name="link" size={18} color="var(--text2)" />
          <span className="mono fill ellipsis">{link.replace(/^https?:\/\//, '')}</span>
          <Icon name="copy" size={18} color="var(--mark)" />
        </button>
      ) : (
        <Notice icon="info">Getting your link ready…</Notice>
      )}
      <div className="row gap-8">
        <button className="btn secondary fill" disabled={!code} onClick={copy}>
          Copy link
        </button>
        <button className="btn primary fill" disabled={!code} onClick={share}>
          Share
        </button>
      </div>
      {people && people.length > 0 && (
        <>
          <span className="overline">Joined with your link</span>
          <List>
            {people.map((p, i) => (
              <Li key={i} lead={<Avatar name={p.name} size={36} tone="mark" />} title={p.name} sub={`Joined ${new Date(p.joined_at).toLocaleDateString([], { day: 'numeric', month: 'short' })}`} right={<span className="pill lime-soft c-ok">Joined</span>} />
            ))}
          </List>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------ 14.3 feedback
const KINDS: [FeedbackKind, string, string][] = [
  ['love', 'heart', 'Love it'],
  ['bug', 'bug', 'Something broke'],
  ['idea', 'idea', 'Idea']
];

export function FeedbackScreen() {
  const nav = useNavigate();
  const t = useTaim();
  const acct = useAccount();
  const [kind, setKind] = useState<FeedbackKind>('idea');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const name = (t.settings.name || acct.metaName || '').split(' ')[0];

  if (sent)
    return (
      <div className="page no-tab gap-16 center">
        <div className="grow" />
        <Round icon="heart" size={96} stroke={1.6} />
        <h1 className="display">Thank you{name ? `, ${name}` : ''}.</h1>
        <p className="muted" style={{ maxWidth: 300 }}>
          Parry reads every note. It really does shape what Taimwell becomes.
        </p>
        <div className="grow" />
        <button className="btn secondary block" onClick={() => nav('/settings')}>
          Back to Settings
        </button>
      </div>
    );

  return (
    <div className="page no-tab gap-16">
      <Back label="Settings" to="/settings" />
      <Head title="Tell Parry what you think" />
      <div className="row gap-8">
        {KINDS.map(([k, icon, label]) => (
          <button key={k} className="col center gap-4 fill" style={{ padding: '12px 6px', borderRadius: 16, background: kind === k ? 'var(--mark)' : 'var(--surface)', color: kind === k ? '#fff' : undefined, boxShadow: kind === k ? 'none' : 'var(--shadow-soft)' }} onClick={() => setKind(k)}>
            <Icon name={icon} size={20} />
            <span className="label">{label}</span>
          </button>
        ))}
      </div>
      <textarea
        className="input"
        value={msg}
        onChange={(e) => setMsg(e.target.value)}
        placeholder={kind === 'bug' ? 'What happened? What did you expect?' : kind === 'love' ? 'What do you like?' : 'What would make Taimwell better for you?'}
        autoFocus
      />
      <span className="small faint">Sends your app version and phone type. Never your tasks.</span>
      {err && (
        <Notice icon="alert" tone="warn">
          {err}
        </Notice>
      )}
      <div className="grow" />
      <button
        className="btn primary block"
        disabled={busy || !msg.trim()}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            await sendFeedback(kind, msg.trim());
            setSent(true);
          } catch (e) {
            setErr(e instanceof Error ? e.message : 'Could not send. Try again.');
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? 'Sending…' : 'Send feedback'}
      </button>
    </div>
  );
}

// ------------------------------------------------------------ 15 privacy & leaving
async function signOutEverywhere() {
  await syncNow();
  await supabase?.auth.signOut();
  await clearLocal();
  forgetProfile();
  try {
    localStorage.removeItem('tw_uid');
  } catch {
    /* ignore */
  }
  location.href = '/';
}

export function PrivacyScreen() {
  const t = useTaim();
  const acct = useAccount();
  const toast = useToast();
  const [signOut, setSignOut] = useState(false);
  const [unsynced, setUnsynced] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const promises = t.commitments.length;

  async function exportData() {
    const rows = (await db.rows.toArray()).filter((r: { deleted: number }) => !r.deleted);
    const data = { exportedAt: new Date().toISOString(), account: acct.email, records: rows.map((r: { kind: string; data: unknown }) => ({ kind: r.kind, ...(r.data as object) })) };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `taimwell-${(t.settings.name || 'export').toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Export saved to your downloads', { icon: 'download' });
  }

  async function openSignOut() {
    setUnsynced(await db.rows.where('dirty').equals(1).count());
    setSignOut(true);
  }

  async function disconnect() {
    await disconnectGoogle();
    await setCalendarConnected(false);
    toast('Google Calendar disconnected', { icon: 'cal' });
  }

  async function deleteAll() {
    setBusy(true);
    setErr(null);
    try {
      await deleteMyAccount();
      try {
        sessionStorage.setItem(GOODBYE_KEY, '1');
        localStorage.removeItem('tw_uid');
      } catch {
        /* ignore */
      }
      await clearLocal();
      await supabase?.auth.signOut().catch(() => {});
      location.href = '/';
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not delete. Try again.');
      setBusy(false);
    }
  }

  if (deleting)
    return (
      <div className="page no-tab gap-16">
        <Back label="Privacy" onClick={() => setDeleting(false)} />
        <div className="hero bg-risk-soft col gap-12">
          <Round icon="trash" tone="riskSolid" size={48} />
          <h1 className="display">Delete your account?</h1>
          <span>
            This permanently removes {promises} task{promises === 1 ? '' : 's'}, {t.hats.length} role{t.hats.length === 1 ? '' : 's'}, all reviews, and your calendar connection. It can't be undone.
          </span>
        </div>
        <button className="quiet" onClick={exportData}>
          Export my data first
        </button>
        <Field label="Type DELETE to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoCapitalize="characters" error={err} />
        <div className="grow" />
        <button className="btn danger block" disabled={busy || confirm.trim().toUpperCase() !== 'DELETE'} onClick={deleteAll}>
          {busy ? 'Deleting…' : 'Delete forever'}
        </button>
        <button className="quiet muted" onClick={() => setDeleting(false)}>
          Keep my account
        </button>
      </div>
    );

  return (
    <div className="page no-tab gap-16">
      <Back label="Settings" to="/settings" />
      <Head title="Your data" />
      <List>
        <Li lead={<Tile icon="shield" />} title="Only you can see your tasks" sub="Not Parry, not other testers" />
        <Li lead={<Tile icon="cal" />} title="Calendar is read-only" sub="Busy times only, never shared" />
        <Li lead={<Tile icon="lock" />} title="Stored securely in the cloud" sub="Synced across your devices, kept on your phone for offline use" />
      </List>
      <span className="overline">Account</span>
      <List>
        <Li lead={<Tile icon="download" tone="sunken" />} title="Export my data" sub="Everything, as a JSON file" chev onClick={exportData} />
        {t.calendars.length > 0 && <Li lead={<Tile icon="cal" tone="sunken" />} title="Disconnect Google Calendar" chev onClick={disconnect} />}
        <Li lead={<Tile icon="logout" tone="sunken" />} title="Sign out" chev onClick={openSignOut} />
        <Li lead={<Tile icon="trash" tone="risk" />} title="Delete account" titleColor="var(--risk)" chev onClick={() => setDeleting(true)} />
      </List>
      <div className="row center gap-12 small">
        <a href="/privacy.html">Privacy policy</a>
        <span className="faint">·</span>
        <a href="/terms.html">Terms</a>
      </div>
      <Sheet open={signOut} onClose={() => setSignOut(false)}>
        <Round icon="logout" tone="mark" size={56} />
        <h2 className="display">Sign out of Taimwell?</h2>
        <p className="muted">Your tasks stay safe in your account. Sign in again any time.</p>
        {unsynced > 0 && (
          <Notice icon="alert" tone="warn">
            {unsynced} change{unsynced === 1 ? " hasn't" : "s haven't"} synced yet. We'll try to sync first; if you're offline, connect before signing out or they'll be lost.
          </Notice>
        )}
        <div className="row gap-8">
          <button className="btn secondary fill" onClick={() => setSignOut(false)}>
            Cancel
          </button>
          <button className="btn primary fill" onClick={signOutEverywhere}>
            Sign out
          </button>
        </div>
      </Sheet>
    </div>
  );
}

export function Goodbye({ onClose }: { onClose: () => void }) {
  return (
    <div className="page no-tab gap-16 center">
      <div className="grow" />
      <Round icon="wave" size={96} stroke={1.6} />
      <h1 className="display">All gone. Take care.</h1>
      <p className="muted" style={{ maxWidth: 300 }}>
        Your account and data have been deleted. If you ever want to come back, you can sign up again any time.
      </p>
      <div className="grow" />
      <button className="btn secondary block" onClick={onClose}>
        Close
      </button>
    </div>
  );
}
