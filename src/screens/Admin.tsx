// Flow 16 · Beta admin (only Parry). Accounts and activity, never anyone's promises.
import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAccount } from '../lib/account';
import { adminFeedback, adminTesters, FeedbackRow, markFeedbackRead, Tester } from '../lib/profile';
import { Avatar, Back, Head, Li, List, Notice, Tile } from '../components/ui';

function ago(iso: string): string {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 2) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d}d ago`;
}

function useAdminData() {
  const [testers, setTesters] = useState<Tester[] | null>(null);
  const [feedback, setFeedback] = useState<FeedbackRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    adminTesters().then(setTesters, (e: Error) => setErr(e.message));
    adminFeedback().then(setFeedback, (e: Error) => setErr(e.message));
  }, []);
  return { testers, feedback, err, setFeedback };
}

export function AdminHome() {
  const acct = useAccount();
  const nav = useNavigate();
  const { testers, feedback, err } = useAdminData();
  if (!acct.admin) return <Navigate to="/settings" replace />;
  const cals = testers?.filter((x) => x.calendar_connected).length ?? 0;
  const fresh = feedback?.filter((f) => !f.read).length ?? 0;
  const bugs = feedback?.filter((f) => !f.read && f.kind === 'bug').length ?? 0;
  const invited = testers?.filter((x) => x.invited_by).length ?? 0;
  return (
    <div className="page no-tab gap-16">
      <Back label="Settings" to="/settings" />
      <Head over="Only you see this" title="Beta admin" />
      {err && <Notice icon="alert" tone="warn">{err}</Notice>}
      <div className="row gap-8">
        <div className="stat" style={{ background: 'var(--lime)' }}>
          <span className="n" style={{ color: 'var(--ink)' }}>{cals}</span>
          <span className="l">calendars connected</span>
        </div>
        <div className="stat">
          <span className="n">{testers?.length ?? '–'}</span>
          <span className="l">testers</span>
        </div>
        <div className="stat">
          <span className="n">{fresh}</span>
          <span className="l">new notes</span>
        </div>
      </div>
      <List>
        <Li lead={<Tile icon="users" tone="mark" />} title="Testers" sub={testers ? `${testers.length} people · ${invited} from invites, ${testers.length - invited} signed up` : 'Loading…'} chev onClick={() => nav('/admin/testers')} />
        <Li lead={<Tile icon="msg" tone="mark" />} title="Feedback" sub={feedback ? `${fresh} new${bugs ? ` · ${bugs} bug${bugs === 1 ? '' : 's'}` : ''}` : 'Loading…'} chev onClick={() => nav('/admin/feedback')} />
      </List>
      <Notice icon="info">Until Google verifies the app, up to 100 people can connect a calendar. {cals} used so far.</Notice>
    </div>
  );
}

export function AdminTesters() {
  const acct = useAccount();
  const { testers, err } = useAdminData();
  if (!acct.admin) return <Navigate to="/settings" replace />;
  return (
    <div className="page no-tab gap-16">
      <Back label="Beta admin" to="/admin" />
      <Head title={testers ? `${testers.length} tester${testers.length === 1 ? '' : 's'}` : 'Testers'} />
      {err && <Notice icon="alert" tone="warn">{err}</Notice>}
      {testers && (
        <List>
          {testers.map((p) => (
            <Li
              key={p.id}
              lead={<Avatar seed={p.id} name={p.name} size={40} tone="mark" />}
              title={p.name || p.email || 'No name'}
              sub={
                <>
                  Active {ago(p.last_seen_at)} · {p.calendar_connected ? 'calendar on' : 'no calendar yet'}
                  <br />
                  {p.invited_by ? `Invited by ${p.invited_by}` : 'Signed up on their own'}
                  {p.email && p.name ? ` · ${p.email}` : ''}
                </>
              }
            />
          ))}
        </List>
      )}
      <Notice icon="shield" tone="mark">
        Admins see accounts and activity, never promise content.
      </Notice>
    </div>
  );
}

const FILTERS: [string, string][] = [
  ['all', 'All'],
  ['bug', 'Bugs'],
  ['idea', 'Ideas'],
  ['love', 'Love']
];
const KIND_TILE: Record<string, [string, 'risk' | 'mark' | 'ok']> = { bug: ['bug', 'risk'], idea: ['idea', 'mark'], love: ['heart', 'ok'] };

export function AdminFeedback() {
  const acct = useAccount();
  const { testers, feedback, err } = useAdminData();
  const [filter, setFilter] = useState('all');
  const [seen] = useState(() => new Set<string>());
  useEffect(() => {
    if (!feedback) return;
    const unread = feedback.filter((f) => !f.read).map((f) => f.id);
    unread.forEach((id) => seen.add(id));
    void markFeedbackRead(unread);
  }, [feedback, seen]);
  if (!acct.admin) return <Navigate to="/settings" replace />;
  const who = (id: string) => testers?.find((x) => x.id === id);
  const shown = (feedback || []).filter((f) => filter === 'all' || f.kind === filter);
  return (
    <div className="page no-tab gap-16">
      <Back label="Beta admin" to="/admin" />
      <Head title="Feedback" />
      <div className="row gap-8">
        {FILTERS.map(([k, l]) => (
          <button key={k} className={`pill ${filter === k ? 'on' : 'white'}`} onClick={() => setFilter(k)}>
            {l}
          </button>
        ))}
      </div>
      {err && <Notice icon="alert" tone="warn">{err}</Notice>}
      {feedback && !shown.length && <div className="empty small">Nothing here yet.</div>}
      {shown.map((f) => {
        const [icon, tone] = KIND_TILE[f.kind];
        const p = who(f.user_id);
        return (
          <div key={f.id} className="card gap-8">
            <div className="row gap-8">
              <Tile icon={icon} tone={tone} size={32} />
              <span className="strong fill">{p?.name || p?.email || 'A tester'}</span>
              {seen.has(f.id) && <span className="dot" style={{ background: 'var(--mark)' }} />}
              <span className="label faint">{ago(f.created_at)}</span>
            </div>
            <span className="small">{f.message}</span>
            {f.device && (
              <span className="label faint">
                {f.device} · v{f.app_version}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
