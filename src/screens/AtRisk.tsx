import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { saveCommitment, useTaim } from '../lib/hooks';
import { nextWeekDue, remaining } from '../lib/capacity';
import { renegotiateMsg, shareText } from '../lib/drafts';
import { addDays, fmtDue, fmtDur, toLocalInput } from '../lib/time';
import { Back, Head, HatMeta, Icon, Li, List, Meta, Tile, useToast } from '../components/ui';

const TONES = ['Warm', 'Short', 'Formal'] as const;
type ToneName = (typeof TONES)[number];

function draftFor(tone: ToneName, base: string, who: string, title: string, when: string): string {
  if (tone === 'Short') return `Hi ${who}, ${title.toLowerCase()} will be with you ${when}. Hope that works.`;
  if (tone === 'Formal') return `Hello ${who}, I'd like to move the delivery of ${title.toLowerCase()} to ${when} so I can give it the attention it needs. Please let me know if that's acceptable.`;
  return base;
}

export default function AtRisk() {
  const { id = '' } = useParams();
  const t = useTaim();
  const nav = useNavigate();
  const toast = useToast();
  const c = t.commitments.find((x) => x.id === id);
  const r = t.rk.get(id);
  const hat = t.hatById(c?.hatId);
  const shortfall = r ? Math.max(0, r.needed - r.free) : 0;
  const [mode, setMode] = useState<'options' | 'ask'>('options');
  const [newDue, setNewDue] = useState<Date>(() => (c?.due ? addDays(new Date(c.due), Math.max(1, Math.ceil(shortfall / 240)) + 2) : nextWeekDue(t.ctx.now)));
  const [tone, setTone] = useState<ToneName>('Warm');
  const [msg, setMsg] = useState('');
  const who = c?.forWhom?.split(' ')[0] || 'there';
  useEffect(() => {
    if (!c) return;
    setMsg(draftFor(tone, renegotiateMsg(c, newDue), who, c.title, fmtDue(newDue.toISOString(), t.ctx.now)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.id, tone, newDue]);

  if (!c) return null;
  const now = t.ctx.now;
  const prev = { due: c.due ?? null, slot: c.slot ?? null };

  async function send(copyOnly?: boolean) {
    let res: string;
    if (copyOnly) {
      try {
        await navigator.clipboard.writeText(msg);
        res = 'copied';
      } catch {
        res = 'failed';
      }
    } else res = await shareText(msg, c!.source);
    await saveCommitment(c!, { due: newDue.toISOString(), slot: null });
    toast(`${res === 'copied' ? 'Copied · ' : ''}Moved to ${fmtDue(newDue.toISOString(), now)} · risk cleared`, { action: { label: 'Undo', run: () => void saveCommitment(c!, prev) } });
    nav('/', { replace: true });
  }

  async function shorter() {
    const fits = Math.max(15, Math.floor((r?.free || 30) / 5) * 5);
    const was = c!.estimateMin;
    await saveCommitment(c!, { estimateMin: Math.round(fits / Math.max(1, t.ctx.factor)) });
    toast(`Planned as a ${fmtDur(fits)} version`, { action: { label: 'Undo', run: () => void saveCommitment(c!, { estimateMin: was }) } });
    nav('/', { replace: true });
  }

  if (mode === 'ask')
    return (
      <div className="page no-tab gap-16">
        <Back label="Running late" onClick={() => setMode('options')} />
        <Head over={`Message to ${c.forWhom || 'them'}`} title="Ask for more time" />
        <textarea className="input" style={{ borderColor: 'var(--mark)', minHeight: 150 }} value={msg} onChange={(e) => setMsg(e.target.value)} />
        <div className="row gap-8">
          {TONES.map((x) => (
            <button key={x} className={`pill ${tone === x ? 'on' : 'white'}`} onClick={() => setTone(x)}>
              {x}
            </button>
          ))}
        </div>
        <List>
          <label className="li" style={{ position: 'relative' }}>
            <Tile icon="cal" tone="sunken" />
            <span className="li-body">
              <span className="li-title">New date</span>
              <span className="li-sub">{fmtDue(newDue.toISOString(), now)}</span>
            </span>
            <Icon name="chev" size={18} color="var(--text3)" />
            <input
              type="datetime-local"
              aria-label="New date"
              value={toLocalInput(newDue.toISOString())}
              onChange={(e) => e.target.value && setNewDue(new Date(e.target.value))}
              style={{ position: 'absolute', inset: 0, opacity: 0 }}
            />
          </label>
        </List>
        <div className="grow" />
        <button className="btn primary block" onClick={() => send()}>
          {c.source === 'whatsapp' ? 'Open WhatsApp' : 'Send message'}
        </button>
        <button className="quiet" onClick={() => send(true)}>
          Copy message instead
        </button>
      </div>
    );

  return (
    <div className="page no-tab gap-16">
      <Back label="Today" to="/" />
      <div className="hero bg-warn-soft col gap-8">
        <span className="row gap-8 overline c-warn">
          <Icon name="alert" size={16} stroke={2} /> {r?.late ? 'Late' : r?.atRisk ? 'Running late' : 'On track'}
        </span>
        <h1 className="display">{c.title}</h1>
        <span>
          {c.due ? `Due ${fmtDue(c.due, now)}. ` : ''}Needs {fmtDur(r?.needed ?? remaining(c, t.ctx.factor))}, you have {fmtDur(r?.free ?? 0)} free before then.
        </span>
        <span className="metas">
          <HatMeta hat={hat} />
          {c.forWhom && <Meta icon="user">{c.forWhom}</Meta>}
        </span>
      </div>
      <span className="overline">What you can do</span>
      <List>
        {c.forWhom || c.due ? <Li lead={<Tile icon="send" tone="mark" />} title={`Ask ${c.forWhom ? who : 'for'} a later date`} sub="Message drafted for you" chev onClick={() => setMode('ask')} /> : null}
        {(r?.free || 0) >= 15 && <Li lead={<Tile icon="scissors" />} title="Do a shorter version" sub={`You have ${fmtDur(r?.free || 0)}`} chev onClick={shorter} />}
        <Li lead={<Tile icon="move" tone="sunken" />} title="Make room this week" sub="Choose what to move or drop" chev onClick={() => nav('/week/resolve')} />
        <Li lead={<Tile icon="target" tone="sunken" />} title="Start it now" sub="Focus on it straight away" chev onClick={() => nav(`/focus/${c.id}`)} />
      </List>
      <div className="grow" />
      <button className="quiet muted" onClick={() => nav('/')}>
        It's fine, I'll find the time
      </button>
    </div>
  );
}
