// usetaimwell.app homepage (signed-out visitors in a browser).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/ui';
import { MockCapture, MockRisk, MockToday, MockWeek, Phone } from '../components/Mock';

const CONTACT = 'parrybernard007@gmail.com';

function Logo({ inverse }: { inverse?: boolean }) {
  return (
    <Link to="/" className="lp-logo" style={{ color: inverse ? '#fff' : undefined }}>
      <img className="logo-mark" src="/logo.svg" alt="" />
      taimwell
    </Link>
  );
}

function Cta({ label = 'Get Taimwell free', tone = 'ink' }: { label?: string; tone?: 'ink' | 'lime' }) {
  return (
    <Link to="/signup" className={`lp-btn ${tone}`}>
      {label} <Icon name="arrow" size={16} stroke={2} />
    </Link>
  );
}

const ICON_ARROW = 'arrow';

function DashedRows({ rows }: { rows: [string, string, string][] }) {
  return (
    <div className="lp-dashed">
      {rows.map(([icon, bold, rest]) => (
        <div key={bold} className="lp-dashed-row">
          <Icon name={icon} size={28} stroke={1.4} />
          <p>
            <strong>{bold}</strong> {rest}
          </p>
        </div>
      ))}
    </div>
  );
}

const HATS: [string, string][] = [
  ['Two day jobs', '#0C79BA'],
  ['A side business', '#F97316'],
  ['Freelance clients', '#14A39A'],
  ['Studies', '#BFFB57'],
  ['Family', '#D946A8'],
  ['Church', '#BFFB57'],
  ['Volunteering', '#0C79BA'],
  ['The gigs', '#F97316']
];

const FAQ: [string, string][] = [
  ['Is Taimwell free?', "Yes. It's free while it's in beta."],
  ['Who can see my tasks?', 'Only you. Not other people using Taimwell, and not the people who run it.'],
  ['Does it work on iPhone?', 'Yes. Open usetaimwell.app in Safari, tap Share, then Add to Home Screen. It works like an app, even offline.'],
  ['Do I need Google Calendar?', "No. It helps Taimwell see your real free time, but you can set your working hours by hand instead."],
  ['Can I export or delete my data?', 'Yes, any time, from Settings → Privacy & account. Deleting your account removes everything.']
];

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="lp-faq">
      {FAQ.map(([q, a], i) => (
        <div key={q} className={`lp-faq-item ${open === i ? 'open' : ''}`}>
          <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
            <span>{q}</span>
            <span className="lp-chev">
              <Icon name="chev" size={20} stroke={1.6} />
            </span>
          </button>
          {open === i && <p>{a}</p>}
        </div>
      ))}
    </div>
  );
}

export default function Landing() {
  return (
    <div className="lp">
      <a className="lp-banner" href="#how">
        <span className="lp-tag">Beta</span>
        Taimwell is free while in beta. Bring a friend who's juggling too much
        <Icon name={ICON_ARROW} size={14} stroke={2} />
      </a>

      <nav className="lp-nav lp-wrap">
        <Logo />
        <div className="lp-links">
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
        </div>
        <div className="lp-nav-right">
          <Link to="/signin" className="lp-signin">
            Sign in
          </Link>
          <Link to="/signup" className="lp-btn ink sm">
            Get Taimwell
          </Link>
        </div>
      </nav>

      <header className="lp-hero lp-wrap">
        <span className="lp-chip">
          <span className="lp-tag">New</span> Paste a WhatsApp message, get a task
        </span>
        <h1>
          Give what matters
          <br /> your time.
        </h1>
        <div className="lp-hero-foot">
          <div className="lp-hero-left">
            <p className="lp-lead">
              A simple planner that tells you if you have time
              <br />
              before you say yes to something new.
            </p>
            <div className="lp-cta-row">
              <Cta />
              <span className="lp-note">
                <Icon name="square" size={16} stroke={1.6} /> iPhone, Android and the web
              </span>
            </div>
          </div>
        </div>
      </header>

      <section className="lp-stage lp-wrap" aria-label="Taimwell on a phone">
        <div className="lp-poster lime">
          <span className="lp-poster-tag">TAIMWELL · YOUR WEEK</span>
          <span className="lp-poster-rule" />
          <span className="lp-poster-title">
            Say yes
            <br />
            to less.
          </span>
        </div>
        <div className="lp-poster violet">
          <span className="lp-rings" />
          <span className="lp-poster-foot">Never forget a task.</span>
        </div>
        <div className="lp-stage-phone">
          <Phone scale={0.82}>
            <MockToday />
          </Phone>
        </div>
        <div className="lp-stage-capture">
          <MockCapture />
        </div>
        <span className="lp-float">
          <Icon name="check" size={18} stroke={2.4} color="var(--lime)" /> You have time · Thu 7:00–9:25pm
        </span>
      </section>

      <section className="lp-intro lp-wrap-narrow">
        <h2 className="tc">
          Save every task people ask of you.
          <br />
          Take on only what you have time for.
        </h2>
        <DashedRows
          rows={[
            ['msg', 'Paste from WhatsApp, Slack or email,', 'and Taimwell reads who, what and when'],
            ['lock', 'Private by default,', 'only you see your tasks'],
            ['wifioff', 'Works on your Home Screen,', 'even with no signal']
          ]}
        />
      </section>

      <section className="lp-band">
        <p className="lp-band-title">For people juggling a lot</p>
        <div className="lp-hats lp-wrap">
          {HATS.map(([h, c]) => (
            <span key={h}>
              <i style={{ background: c }} />
              {h}
            </span>
          ))}
        </div>
      </section>

      <section className="lp-story lp-wrap" id="how">
        <h2>
          Taimwell helps before you say yes,
          <br /> during your week, and when you fall behind.
        </h2>
        <div className="lp-story-row">
          <div className="lp-story-text">
            <span className="lp-eyebrow">Before you say yes</span>
            <h3>Check your free time before you agree.</h3>
            <p>Paste a request from WhatsApp, email or Slack. Taimwell finds who it's for and the deadline, then shows when you're free to do it.</p>
          </div>
          <div className="lp-story-vis lime bottom">
            <MockCapture />
          </div>
        </div>
        <div className="lp-story-row flip">
          <div className="lp-story-text">
            <span className="lp-eyebrow">During your week</span>
            <h3>Everything due today, in one list.</h3>
            <p>See today's tasks first, with what's coming next underneath. Focus mode shows one task at a time so you can get it done.</p>
          </div>
          <div className="lp-story-vis mark">
            <Phone scale={0.7}>
              <MockWeek />
            </Phone>
          </div>
        </div>
        <div className="lp-story-row">
          <div className="lp-story-text">
            <span className="lp-eyebrow">If you fall behind</span>
            <h3>Get a warning early if you're running late.</h3>
            <p>If a task won't be ready in time, Taimwell tells you days before the deadline and writes a polite message asking for more time. You just press send.</p>
          </div>
          <div className="lp-story-vis warn">
            <Phone scale={0.7}>
              <MockRisk />
            </Phone>
          </div>
        </div>
      </section>

      <section className="lp-gap">
        <span className="lp-eyebrow">Why it happens</span>
        <h2 className="tc">
          You're not bad with time.
          <br />
          People ask you for things in five places,
          <br />
          and you track them in none.
        </h2>
        <p className="tc">Requests come by WhatsApp, Slack, email, calls and in person. Taimwell keeps them all in one place, so nothing gets forgotten and you don't double-book yourself.</p>
        <strong className="tc">Stop forgetting things. Stop overbooking yourself.</strong>
      </section>

      <section className="lp-split lp-wrap" id="calendar">
        <div className="lp-split-left">
          <span className="lp-eyebrow">Google Calendar</span>
          <h2>
            Your calendar,
            <br /> read-only.
          </h2>
          <p>Connecting Google Calendar is optional. If you do, Taimwell reads when you're busy so it can find your real free time. That's all it does with it.</p>
          <a className="lp-arrow-link" href="/privacy.html">
            Read the privacy policy <Icon name="arrow" size={16} stroke={2} />
          </a>
        </div>
        <DashedRows
          rows={[
            ['eye', 'Reads busy times only,', 'to find free time in your day'],
            ['x', 'Never creates, edits or deletes', 'anything in your calendar'],
            ['lock', 'Never shared or sold,', 'not with advertisers, not with anyone'],
            ['trash', 'Disconnect any time,', 'in Settings or your Google Account']
          ]}
        />
      </section>
      <p className="lp-wrap lp-limited">
        Taimwell's use and transfer of information received from Google APIs adheres to the{' '}
        <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements.
      </p>

      <section className="lp-split lp-wrap" id="faq">
        <div className="lp-split-left">
          <h2>
            Questions,
            <br /> answered.
          </h2>
        </div>
        <Faq />
      </section>

      <section className="lp-closing">
        <h2 className="tc">See your real week.</h2>
        <p>Two minutes to set up. Free during the beta.</p>
        <div className="lp-cta-row center">
          <Cta tone="lime" />
          <Link to="/signin" className="lp-btn ghost">
            Sign in
          </Link>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-cols">
          <div className="lp-footer-brand">
            <Logo inverse />
            <p>Give what matters your time.</p>
          </div>
          <div>
            <h4>Product</h4>
            <a href="#how">How it works</a>
            <a href="#faq">FAQ</a>
            <Link to="/signin">Sign in</Link>
          </div>
          <div>
            <h4>Legal</h4>
            <a href="/privacy.html">Privacy</a>
            <a href="/terms.html">Terms</a>
          </div>
          <div>
            <h4>Contact</h4>
            <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
          </div>
        </div>
        <p className="lp-wrap lp-copy">© 2026 Taimwell</p>
      </footer>
    </div>
  );
}
