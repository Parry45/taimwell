// Signed-out screens: welcome, create account, sign in, forgot / reset password, invite page.
import { FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { inviteInfo, pendingInvite, rememberInvite } from '../lib/profile';
import Landing from './Landing';
import { Avatar, Back, Check, Field, Head, Icon, Li, List, Logo, Notice, Round, Tile } from '../components/ui';

const AFTER_KEY = 'tw_after_auth';

function friendly(m: string): string {
  if (/invalid login/i.test(m)) return "That email and password don't match.";
  if (/already registered|already been registered|exists/i.test(m)) return 'This email already has an account. Sign in instead?';
  if (/not confirmed/i.test(m)) return 'Confirm your email first: tap the link we sent, then sign in here.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries just now. Wait a few minutes and try again.';
  if (/password/i.test(m) && /(6|8|short|weak)/i.test(m)) return 'Use at least 8 characters.';
  if (/network|fetch/i.test(m)) return "Can't reach Taimwell. Check your connection and try again.";
  return m;
}

function Welcome() {
  const nav = useNavigate();
  return (
    <div className="page no-tab gap-16">
      <Logo />
      <div className="hero bg-lime col gap-8" style={{ padding: 22 }}>
        <span className="bubble" style={{ width: 170, height: 170, right: -40, top: -60 }} />
        <h1 className="display-xl">Give what matters your time.</h1>
        <p>Everything you've said yes to, in one honest view of your week.</p>
      </div>
      <Notice icon="gift" tone="mark">
        Free while we're in beta. Got an invite link? Just open it, it brings you straight in.
      </Notice>
      <div className="grow" />
      <button className="btn primary block" onClick={() => nav('/signup')}>
        Create an account
      </button>
      <button className="btn secondary block" onClick={() => nav('/signin')}>
        Sign in
      </button>
      <div className="row center gap-12 small faint">
        <a href="/privacy.html">Privacy</a>
        <span>·</span>
        <a href="/terms.html">Terms</a>
      </div>
    </div>
  );
}

function Invite() {
  const { code = '' } = useParams();
  const nav = useNavigate();
  const [who, setWho] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    rememberInvite(code);
    void inviteInfo(code).then(setWho);
  }, [code]);
  if (who === undefined) return <Loading />;
  return (
    <div className="page no-tab gap-16">
      <Logo />
      {who && (
        <div className="row gap-8">
          <Avatar seed={code} name={who} size={32} tone="mark" />
          <span className="muted">{who} invited you</span>
        </div>
      )}
      <h1 className="display-xl">Give what matters your time.</h1>
      <List>
        <Li lead={<Tile icon="inbox" />} title="Save every task" sub="WhatsApp, Slack, email, calls" />
        <Li lead={<Tile icon="cal" />} title="See your real week" sub="Only take on what you have time for" />
        <Li lead={<Tile icon="alert" />} title="Get warned early" sub="With the message drafted" />
      </List>
      <div className="grow" />
      <button className="btn primary block" onClick={() => nav('/signup')}>
        {who ? 'Accept invite' : 'Create an account'}
      </button>
      <div className="row center gap-4 small faint">
        <Icon name="lock" size={14} /> {who ? `${who} can't see anything you add` : 'Nobody else can see what you add'}
      </div>
      <Link to="/signin" className="quiet muted">
        Already have an account? Sign in
      </Link>
    </div>
  );
}

function SignUp() {
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [agree, setAgree] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ email?: string; pw?: string; other?: string }>({});
  const [sent, setSent] = useState(false);
  const invited = !!pendingInvite();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    if (pw.length < 8) return setErr({ pw: 'Use at least 8 characters.' });
    setBusy(true);
    setErr({});
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: pw,
      options: { emailRedirectTo: location.origin, data: { name: name.trim() } }
    });
    setBusy(false);
    if (error) {
      const m = friendly(error.message);
      return setErr(/account/.test(m) ? { email: m } : /8 characters/.test(m) ? { pw: m } : { other: m });
    }
    // Supabase returns a user with no identities when the email is already taken (and confirmations are on).
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return setErr({ email: 'This email already has an account. Sign in instead?' });
    }
    if (!data.session) setSent(true);
  }

  if (sent)
    return (
      <div className="page no-tab gap-16" style={{ paddingTop: 60 }}>
        <Round icon="mail" size={72} />
        <Head title="Check your email" sub={`We sent a link to ${email.trim()}. Tap it, then come back and sign in.`} />
        <div className="grow" />
        <button className="btn secondary block" onClick={() => nav('/signin')}>
          Go to sign in
        </button>
      </div>
    );

  return (
    <form className="page no-tab gap-16" onSubmit={submit}>
      <Back label="Back" to="/" />
      <Head over={invited ? 'Joining with an invite' : 'Free during the beta'} title="Create your account" />
      <Field label="First name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" required placeholder="Ama" />
      <Field label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" error={err.email} />
      <Field label="Password" password autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} error={err.pw} hint="At least 8 characters" />
      <button type="button" className="row top gap-12" onClick={() => setAgree(!agree)}>
        <span className={`check-box ${agree ? 'on' : ''}`}>{agree && <Icon name="check" size={14} stroke={2.6} />}</span>
        <span className="small muted">
          I'm trying the beta and happy to share feedback. I agree to the <a href="/terms.html">Terms</a> and <a href="/privacy.html">Privacy</a> page.
        </span>
      </button>
      {err.other && <Notice icon="alert" tone="warn">{err.other}</Notice>}
      {err.email && /Sign in/.test(err.email) && (
        <Link to="/signin" className="quiet">
          Sign in instead
        </Link>
      )}
      <div className="grow" />
      <button className="btn primary block" disabled={busy || !agree}>
        {busy ? 'One moment…' : 'Create account'}
      </button>
      <Link to="/signin" className="quiet">
        I already have an account
      </Link>
    </form>
  );
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false);
    if (error) {
      setErr(friendly(error.message));
      setTries((n) => n + 1);
    }
  }

  return (
    <form className="page no-tab gap-16" onSubmit={submit}>
      <Back label="Back" to="/" />
      <Head title="Welcome back" sub="Sign in to pick up where you left off. Everything syncs." />
      <Field label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
      <Field
        label="Password"
        password
        autoComplete="current-password"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
        required
        error={err}
        link={
          <Link to="/forgot" className="label">
            Forgot?
          </Link>
        }
      />
      {tries >= 3 && <Notice icon="info">Still stuck? Reset your password, it takes a minute.</Notice>}
      <div className="grow" />
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Signing in…' : err ? 'Try again' : 'Sign in'}
      </button>
      {err && (
        <Link to="/forgot" className="btn secondary block">
          Reset my password
        </Link>
      )}
      <Link to="/signup" className="quiet muted">
        New here? Create an account
      </Link>
    </form>
  );
}

function Forgot() {
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    if (!supabase) return;
    setBusy(true);
    // Always say "sent", so nobody can test which emails have accounts.
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin });
    setBusy(false);
    setSent(true);
    setWait(60);
  }

  if (sent)
    return (
      <div className="page no-tab gap-16" style={{ paddingTop: 60 }}>
        <Round icon="mail" size={72} />
        <Head title="Check your email" sub={`If ${email.trim()} has an account, a reset link is on its way. It works for 1 hour.`} />
        <Notice icon="info" tone="mark">
          On iPhone the link opens in Safari. Set your new password there, then come back to the Home Screen app and sign in.
        </Notice>
        <div className="grow" />
        <button className="btn secondary block" onClick={() => nav('/signin')}>
          Back to sign in
        </button>
        <button className="quiet muted" disabled={wait > 0} onClick={() => send()}>
          {wait > 0 ? `Didn't get it? Resend in 0:${String(wait).padStart(2, '0')}` : 'Resend the link'}
        </button>
      </div>
    );

  return (
    <form className="page no-tab gap-16" onSubmit={send}>
      <Back label="Sign in" to="/signin" />
      <Head title="Reset your password" sub="We'll email you a link to set a new one." />
      <Field label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
      <div className="grow" />
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Sending…' : 'Send reset link'}
      </button>
    </form>
  );
}

/** Shown after the reset link signs you in (Supabase "PASSWORD_RECOVERY"). */
export function SetPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const strong = pw.length >= 12 || (pw.length >= 8 && /\d/.test(pw) && /[A-Za-z]/.test(pw));
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    if (pw.length < 8) return setErr('Use at least 8 characters.');
    if (pw !== pw2) return setErr("The two passwords don't match.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr(friendly(error.message));
    onDone();
  }
  return (
    <form className="page no-tab gap-16" onSubmit={save}>
      <Head over="Reset password" title="Choose a new password" />
      <Field label="New password" password autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} hint="At least 8 characters" error={err} autoFocus />
      <Field label="Confirm password" password autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      {pw.length >= 8 && (
        <Notice icon={strong ? 'check' : 'info'} tone={strong ? 'ok' : 'info'}>
          {strong ? 'Strong password' : 'Okay. A longer one, or one with numbers, is stronger.'}
        </Notice>
      )}
      <div className="grow" />
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Saving…' : 'Save and continue'}
      </button>
    </form>
  );
}

export function Loading({ label = 'Putting your day in order…' }: { label?: string }) {
  return (
    <div className="page no-tab center" style={{ justifyContent: 'center' }}>
      <div className="spin" />
      <div className="muted small">{label}</div>
    </div>
  );
}

export function takeAfterAuth(): string | null {
  try {
    const v = sessionStorage.getItem(AFTER_KEY);
    sessionStorage.removeItem(AFTER_KEY);
    return v;
  } catch {
    return null;
  }
}

function Remember() {
  const loc = useLocation();
  try {
    sessionStorage.setItem(AFTER_KEY, loc.pathname + loc.search);
  } catch {
    /* ignore */
  }
  return <Navigate to="/signin" replace />;
}

function standalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

/** Browsers get the homepage; the installed Home Screen app gets the short welcome. */
function Home() {
  return standalone() ? <Welcome /> : <Landing />;
}

export default function SignedOut() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/forgot" element={<Forgot />} />
      <Route path="/i/:code" element={<Invite />} />
      <Route path="/capture" element={<Remember />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
