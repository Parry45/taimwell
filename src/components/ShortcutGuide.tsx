import { Icon, Li, List, Notice } from './ui';

function Num({ n, on }: { n: number; on?: boolean }) {
  return (
    <span className="round strong" style={{ width: 32, height: 32, background: on ? 'var(--lime)' : 'var(--sunken)' }}>
      {n}
    </span>
  );
}

/** "Send to Taimwell" from WhatsApp on iPhone, via a one-time Shortcut. */
export default function ShortcutGuide() {
  const origin = typeof location !== 'undefined' ? location.origin : 'https://taimwellapp.vercel.app';
  return (
    <div className="col gap-12">
      <span className="heading">Send to Taimwell from WhatsApp</span>
      <Notice icon="copy" tone="mark">
        Quickest for one-offs: long-press the message, Copy, open Taimwell, tap + and Paste. Taimwell reads who, what and when.
      </Notice>
      <List>
        <Li lead={<Num n={1} on />} title="Make the Shortcut" sub="Shortcuts app → + → name it “Send to Taimwell”. In its settings turn on Show in Share Sheet." />
        <Li lead={<Num n={2} />} title="Add three actions" sub={<>URL Encode (Shortcut Input) → Text: <code style={{ wordBreak: 'break-all' }}>{origin}/capture?source=whatsapp&amp;text=</code> + the encoded text → Open URLs</>} />
        <Li lead={<Num n={3} />} title="Use it" sub="In WhatsApp: long-press a message → Share → Send to Taimwell" />
      </List>
      <span className="small muted">It opens in Safari, so sign in there once too. Everything syncs to your Home Screen app.</span>
    </div>
  );
}

export function InstallSteps() {
  return (
    <List>
      <Li lead={<span className="round" style={{ width: 40, height: 40, background: 'var(--mark-soft)', color: 'var(--mark)' }}><Icon name="share" size={20} /></span>} title="1 · Tap Share" sub="The square with an arrow, at the bottom of Safari" />
      <Li lead={<span className="round" style={{ width: 40, height: 40, background: 'var(--mark-soft)', color: 'var(--mark)' }}><Icon name="square" size={20} /></span>} title="2 · Add to Home Screen" sub="Scroll the share sheet to find it" />
      <Li lead={<span className="round" style={{ width: 40, height: 40, background: 'var(--mark-soft)', color: 'var(--mark)' }}><Icon name="check" size={20} /></span>} title="3 · Open Taimwell from your Home Screen" sub="Sign in once there" />
    </List>
  );
}
