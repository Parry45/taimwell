import { useCallback, useEffect, useMemo, useState } from 'react';
import { RemindersScreen } from './screens/Reminders';
import { syncTimeZone } from './lib/push';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { isSupabaseConfigured } from './lib/config';
import { clearLocal, startSyncLoop, syncNow } from './lib/db';
import { useTaim } from './lib/hooks';
import { AccountProvider, Account } from './lib/account';
import { ensureProfile, isAdmin, Profile } from './lib/profile';
import { ToastProvider } from './components/ui';
import SignedOut, { Loading, SetPassword, takeAfterAuth } from './screens/Auth';
import { PickHats, YourHats, Hours, CalendarStep, Install, Ready } from './screens/Onboarding';
import Today from './screens/Today';
import Capture from './screens/Capture';
import Inbox from './screens/Inbox';
import Focus from './screens/Focus';
import { Done, Break } from './screens/Done';
import Week from './screens/Week';
import Resolve from './screens/Resolve';
import AtRisk from './screens/AtRisk';
import Review from './screens/Review';
import Timeline from './screens/Timeline';
import { SettingsHome, ProfileScreen, HatsScreen, HoursScreen, CalendarsScreen, WhatsAppScreen, InviteScreen, FeedbackScreen, PrivacyScreen, Goodbye, GOODBYE_KEY } from './screens/Settings';
import { AdminHome, AdminTesters, AdminFeedback } from './screens/Admin';
import OAuthGoogle from './screens/OAuthGoogle';

function Shell() {
  const t = useTaim();
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => {
    const after = takeAfterAuth();
    if (after) nav(after, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!t.ready) return <Loading />;
  const inWelcome = loc.pathname.startsWith('/welcome') || loc.pathname.startsWith('/oauth');
  if (!t.settings.onboarded && !inWelcome) return <Navigate to="/welcome/hats" replace />;
  return (
    <Routes>
      <Route path="/" element={<Today />} />
      <Route path="/welcome/hats" element={<PickHats />} />
      <Route path="/welcome/your-hats" element={<YourHats />} />
      <Route path="/welcome/hours" element={<Hours />} />
      <Route path="/welcome/calendar" element={<CalendarStep />} />
      <Route path="/welcome/install" element={<Install />} />
      <Route path="/welcome/ready" element={<Ready />} />
      <Route path="/capture" element={<Capture />} />
      <Route path="/inbox" element={<Inbox />} />
      <Route path="/focus/:id" element={<Focus />} />
      <Route path="/done/:id" element={<Done />} />
      <Route path="/break" element={<Break />} />
      <Route path="/week" element={<Week />} />
      <Route path="/week/resolve" element={<Resolve />} />
      <Route path="/risk/:id" element={<AtRisk />} />
      <Route path="/review" element={<Review />} />
      <Route path="/timeline" element={<Timeline />} />
      <Route path="/settings" element={<SettingsHome />} />
      <Route path="/settings/profile" element={<ProfileScreen />} />
      <Route path="/settings/hats" element={<HatsScreen />} />
      <Route path="/settings/hours" element={<HoursScreen />} />
      <Route path="/settings/calendars" element={<CalendarsScreen />} />
      <Route path="/settings/reminders" element={<RemindersScreen />} />
      <Route path="/settings/whatsapp" element={<WhatsAppScreen />} />
      <Route path="/settings/invite" element={<InviteScreen />} />
      <Route path="/settings/feedback" element={<FeedbackScreen />} />
      <Route path="/settings/privacy" element={<PrivacyScreen />} />
      <Route path="/admin" element={<AdminHome />} />
      <Route path="/admin/testers" element={<AdminTesters />} />
      <Route path="/admin/feedback" element={<AdminFeedback />} />
      <Route path="/oauth/google" element={<OAuthGoogle />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

interface SessionLite {
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> };
}

export default function App() {
  const [session, setSession] = useState<SessionLite | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(false);
  const [synced, setSynced] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [goodbye, setGoodbye] = useState(() => {
    try {
      const v = sessionStorage.getItem(GOODBYE_KEY) === '1';
      sessionStorage.removeItem(GOODBYE_KEY); // show the goodbye once only
      return v;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }: { data: { session: SessionLite | null } }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event: string, s: SessionLite | null) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  const refreshProfile = useCallback(() => {
    void ensureProfile().then(setProfile);
    void syncTimeZone().catch(() => {});
  }, []);

  useEffect(() => {
    if (!userId) return;
    setSynced(false);
    refreshProfile();
    startSyncLoop();
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        setSynced(true);
      }
    };
    const t = setTimeout(finish, 6000); // never block the app on a slow network
    // A different person signed in on this phone: never mix their data with the last person's.
    const guard = async () => {
      let prev: string | null = null;
      try {
        prev = localStorage.getItem('tw_uid');
        localStorage.setItem('tw_uid', userId);
      } catch {
        /* ignore */
      }
      if (prev && prev !== userId) await clearLocal();
    };
    void guard().then(syncNow).finally(() => {
      clearTimeout(t);
      finish();
    });
  }, [userId, refreshProfile]);

  const account: Account = useMemo(
    () => ({
      userId: userId || '',
      email: session?.user.email || '',
      metaName: (session?.user.user_metadata?.name as string) || null,
      admin: isAdmin(session?.user.email),
      profile,
      refreshProfile
    }),
    [userId, session, profile, refreshProfile]
  );

  if (!isSupabaseConfigured) {
    return (
      <div className="page no-tab">
        <h1 className="display">Taimwell needs its Supabase keys</h1>
        <p className="muted">Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see README).</p>
      </div>
    );
  }

  let body;
  if (session === undefined) body = <Loading />;
  else if (recovering && session) body = <SetPassword onDone={() => setRecovering(false)} />;
  else if (!session)
    body = goodbye ? (
      <Goodbye
        onClose={() => {
          try {
            sessionStorage.removeItem(GOODBYE_KEY);
          } catch {
            /* ignore */
          }
          setGoodbye(false);
        }}
      />
    ) : (
      <SignedOut />
    );
  else if (!synced) body = <Loading label="Syncing your tasks…" />;
  else
    body = (
      <AccountProvider value={account}>
        <Shell />
      </AccountProvider>
    );

  return (
    <ToastProvider>
      <div className="app">{body}</div>
    </ToastProvider>
  );
}
