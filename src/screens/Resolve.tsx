import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveCommitment, useTaim } from '../lib/hooks';
import { GiveAction, GiveOption, giveOptions, nextWeekDue, weekSummary } from '../lib/capacity';
import { declineMsg, delegateMsg, renegotiateMsg, shareText } from '../lib/drafts';
import { addDays, fmtDue, fmtDur } from '../lib/time';
import type { Source } from '../lib/types';
import { Back, Check, Head, Icon, Li, List, Notice, Sheet, SheetHead, Tile, Tone, useToast } from '../components/ui';

const META: Record<GiveAction, [string, Tone]> = {
  move: ['move', 'mark'],
  delegate: ['user', 'lime'],
  renegotiate: ['msg', 'warn'],
  drop: ['x', 'sunken']
};

interface Outbox {
  to: string;
  text: string;
  source?: Source;
}

export default function Resolve() {
  const t = useTaim();
  const nav = useNavigate();
  const toast = useToast();
  const w = weekSummary(t.ctx);
  const opts = useMemo(() => giveOptions(t.ctx).slice(0, 8), [t.ctx]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [outbox, setOutbox] = useState<Outbox[] | null>(null);
  const [delegateTo, setDelegateTo] = useState('');

  const freed = opts.filter((o) => sel.has(o.c.id)).reduce((a, o) => a + o.gain, 0);
  const still = Math.max(0, w.over - freed);
  const needsName = opts.some((o) => sel.has(o.c.id) && o.action === 'delegate');

  function title(o: GiveOption): string {
    const c = o.c;
    if (o.action === 'move') return `Move “${c.title}” to next week`;
    if (o.action === 'delegate') return `Hand “${c.title}” to someone`;
    if (o.action === 'renegotiate') return `Ask ${c.forWhom?.split(' ')[0] || 'them'} for more time on “${c.title}”`;
    return `Drop “${c.title}”`;
  }
  function sub(o: GiveOption): string {
    const c = o.c;
    const gain = `frees ${fmtDur(o.gain)}`;
    if (o.action === 'move') return `${c.due ? `Due ${fmtDue(c.due)}` : 'No deadline'} · ${gain}`;
    if (o.action === 'delegate') return `Handover note drafted · ${gain}`;
    if (o.action === 'renegotiate') return `Message drafted · ${gain}`;
    return `${c.forWhom ? 'Polite no drafted' : 'Not for anyone else'} · ${gain}`;
  }

  async function apply() {
    const msgs: Outbox[] = [];
    for (const o of opts.filter((x) => sel.has(x.c.id))) {
      const it = o.c;
      if (o.action === 'move') await saveCommitment(it, { due: nextWeekDue(t.ctx.now).toISOString(), slot: null });
      if (o.action === 'renegotiate') {
        const nd = addDays(new Date(it.due!), 7);
        msgs.push({ to: it.forWhom || 'them', text: renegotiateMsg(it, nd), source: it.source });
        await saveCommitment(it, { due: nd.toISOString(), slot: null });
      }
      if (o.action === 'delegate') {
        msgs.push({ to: delegateTo || 'your teammate', text: delegateMsg(it, delegateTo) });
        await saveCommitment(it, { status: 'delegated', delegatedTo: delegateTo || undefined, slot: null });
      }
      if (o.action === 'drop') {
        if (it.forWhom) msgs.push({ to: it.forWhom, text: declineMsg(it), source: it.source });
        await saveCommitment(it, { status: 'dropped', slot: null });
      }
    }
    if (msgs.length) setOutbox(msgs);
    else {
      toast('Week rebalanced');
      nav('/week');
    }
  }

  return (
    <div className="page no-tab gap-16">
      <Back label="Week" to="/week" />
      {w.over <= 0 && !sel.size ? (
        <>
          <Head title="Your week fits" sub="You have time for everything." />
          <Notice icon="check" tone="ok">
            You have room this week. Keep some slack for surprises.
          </Notice>
        </>
      ) : (
        <>
          <Head title={`Free up ${fmtDur(w.over)}`} sub="Pick what to move or drop. The bar fills as you choose." />
          <div className="card gap-8">
            <div className="row between">
              <span className="strong">{still > 0 ? 'Freed' : 'Back in the green'}</span>
              <span className="mono c-mark">
                {fmtDur(freed)} of {fmtDur(w.over)}
              </span>
            </div>
            <div className="bar">
              <span style={{ width: `${w.over ? Math.min(100, (freed / w.over) * 100) : 100}%`, background: still > 0 ? 'var(--mark)' : 'var(--ok)' }} />
            </div>
          </div>
        </>
      )}
      {opts.length > 0 && (
        <List>
          {opts.map((o) => {
            const [icon, tone] = META[o.action];
            const on = sel.has(o.c.id);
            return (
              <Li
                key={o.c.id}
                lead={<Tile icon={icon} tone={on ? 'mark' : tone} />}
                title={title(o)}
                sub={sub(o)}
                right={<Check on={on} />}
                onClick={() => {
                  const n = new Set(sel);
                  if (on) n.delete(o.c.id);
                  else n.add(o.c.id);
                  setSel(n);
                }}
              />
            );
          })}
        </List>
      )}
      {!opts.length && <div className="empty small">Nothing this week can move. Time to say no to the next new ask.</div>}
      {needsName && <input className="input" placeholder="Hand it to (name)" value={delegateTo} onChange={(e) => setDelegateTo(e.target.value)} />}
      <div className="grow" />
      <button className="btn primary block" disabled={!sel.size} onClick={apply}>
        {sel.size ? (still > 0 ? `Apply · ${fmtDur(still)} left to find` : 'Apply') : 'Pick at least one'}
      </button>

      <Sheet
        open={!!outbox}
        onClose={() => {
          setOutbox(null);
          nav('/week');
        }}
      >
        <SheetHead title={`Tell ${outbox?.length || 0} ${outbox?.length === 1 ? 'person' : 'people'}`} />
        <span className="small muted">Early warnings keep trust. Each one opens your messaging app with the text ready; you press send.</span>
        {(outbox || []).map((m, i) => (
          <div key={i} className="card flat gap-8" style={{ background: 'var(--canvas)' }}>
            <div className="row gap-8">
              <Tile icon="user" tone="mark" size={32} round />
              <span className="strong fill">{m.to}</span>
              <span className="meta">
                <Icon name="msg" size={13} /> {m.source === 'whatsapp' ? 'WhatsApp' : 'Message'}
              </span>
            </div>
            <span className="small">{m.text}</span>
            <button
              className="label c-mark"
              style={{ alignSelf: 'flex-start' }}
              onClick={async () => {
                const r = await shareText(m.text, m.source);
                if (r === 'copied') toast('Copied · paste it in your chat', { icon: 'copy' });
              }}
            >
              {m.source === 'whatsapp' ? 'Open WhatsApp' : 'Share message'}
            </button>
          </div>
        ))}
        <button
          className="btn primary block"
          onClick={() => {
            setOutbox(null);
            nav('/week');
          }}
        >
          Done, I've told them
        </button>
      </Sheet>
    </div>
  );
}
