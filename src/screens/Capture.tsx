import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { newCommitment, saveCommitment, useTaim } from '../lib/hooks';
import { put } from '../lib/db';
import { adjusted, fitCheck, nextWeekDue } from '../lib/capacity';
import { parseCapture, sourceFrom, suggestHat } from '../lib/parse';
import { renegotiateMsg, shareText } from '../lib/drafts';
import type { Commitment } from '../lib/types';
import { DAY_SHORT, addDays, atHour, fmtDur, fmtRange, fmtDue, startOfDay, toLocalInput } from '../lib/time';
import { Icon, Li, List, SOURCE_ICON, SOURCE_LABEL, useToast } from '../components/ui';

const ESTIMATES = [15, 30, 60, 120, 240];

type SR = { start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; lang: string; interimResults: boolean; continuous: boolean };

export default function Capture() {
  const t = useTaim();
  const nav = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const editId = params.get('id');
  const existing = editId ? t.commitments.find((c) => c.id === editId) : undefined;

  const [draft, setDraft] = useState<Commitment | null>(null);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const recRef = useRef<SR | null>(null);

  useEffect(() => {
    if (draft || !t.ready) return;
    if (existing) {
      setDraft({ ...existing });
      return;
    }
    const text = [params.get('title'), params.get('text'), params.get('url')].filter(Boolean).join(' ').trim();
    setDraft(fromText(text, params.get('source')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.ready, existing]);

  function fromText(text: string, src: string | null): Commitment {
    const source = sourceFrom(src, text);
    if (!text) return newCommitment({ source, title: '' });
    const p = parseCapture(text);
    const hat = suggestHat(t.hats, p.forWhom, p.quote, source);
    return newCommitment({ source, title: p.title, forWhom: p.forWhom, due: p.due, sourceText: p.quote, hatId: hat?.id || null });
  }

  const fit = useMemo(() => (draft ? fitCheck(t.ctx, draft) : null), [draft, t.ctx]);
  if (!draft || !fit) return null;
  const set = (p: Partial<Commitment>) => setDraft({ ...draft, ...p });
  const hat = t.hatById(draft.hatId);
  const adj = adjusted(draft, t.ctx.factor);
  const now = t.ctx.now;
  const friday = addDays(startOfDay(now), (5 - now.getDay() + 7) % 7 || 7);
  const dueChips: [string, string | null][] = [
    ['Today', atHour(now, 18).toISOString()],
    ['Tomorrow', atHour(addDays(now, 1), 18).toISOString()],
    [DAY_SHORT[friday.getDay()], atHour(friday, 18).toISOString()],
    ['Next week', nextWeekDue(now).toISOString()],
    ['No date', null]
  ];
  const close = () => nav(-1);
  const blank = !existing && !draft.title && !draft.sourceText;

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return toast('Nothing copied yet', { icon: 'info' });
      const d = fromText(text, params.get('source') || 'whatsapp');
      setDraft({ ...d, id: draft!.id });
    } catch {
      toast('Allow paste, or long-press the box and Paste', { icon: 'info' });
    }
  }

  function startMic() {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Ctor) {
      toast('Tap the box, then the mic on your keyboard', { icon: 'mic' });
      return;
    }
    const rec = new Ctor();
    rec.lang = navigator.language || 'en-GB';
    rec.interimResults = true;
    rec.continuous = true;
    let said = '';
    rec.onresult = (e) => {
      said = Array.from(e.results as ArrayLike<ArrayLike<{ transcript: string }>>)
        .map((r) => r[0].transcript)
        .join(' ');
      setHeard(said);
    };
    rec.onend = () => {
      setListening(false);
      setHeard('');
      if (said.trim()) {
        const d = fromText(said, 'call');
        setDraft((cur) => ({ ...d, id: cur!.id, sourceText: said }));
      }
    };
    recRef.current = rec;
    setListening(true);
    rec.start();
  }
  const stopMic = () => recRef.current?.stop();

  async function rememberPerson() {
    if (!hat || !draft!.forWhom) return;
    const people = new Set([...(hat.people || []), draft!.forWhom]);
    await put('hat', { ...hat, people: [...people] });
  }
  async function commit() {
    const slot = fit!.slot && !fit!.slot.partial ? { start: fit!.slot.start.toISOString(), end: fit!.slot.end.toISOString() } : null;
    await saveCommitment(draft!, { title: draft!.title.trim() || 'New promise', status: 'open', committedAt: new Date().toISOString(), slot });
    await rememberPerson();
    toast(slot ? `Committed · planned ${DAY_SHORT[fit!.slot!.start.getDay()]} ${fmtRange(fit!.slot!.start, fit!.slot!.end)}` : 'Committed');
    nav('/', { replace: true });
  }
  async function later() {
    await saveCommitment(draft!, { title: draft!.title.trim() || 'New promise', status: 'inbox' });
    await rememberPerson();
    toast('Saved to Inbox · not promised yet', { icon: 'inbox' });
    nav(-1);
  }
  async function askLater() {
    const base = draft!.due ? new Date(draft!.due) : now;
    const nd = addDays(base, 7);
    const d = { ...draft!, title: draft!.title.trim() || 'New promise' };
    const r = await shareText(renegotiateMsg(d, nd), d.source);
    await saveCommitment(d, { due: nd.toISOString(), status: 'open', committedAt: new Date().toISOString(), slot: null });
    await rememberPerson();
    toast(r === 'copied' ? `Message copied · due ${fmtDue(nd.toISOString(), now)}` : `New date: ${fmtDue(nd.toISOString(), now)}`);
    nav('/', { replace: true });
  }

  const [srcIcon] = SOURCE_ICON[draft.source] || SOURCE_ICON.manual;
  const slotLabel = fit.slot ? `${DAY_SHORT[fit.slot.start.getDay()]} ${fmtRange(fit.slot.start, fit.slot.end)}${fit.slot.partial ? ' + more' : ''}` : '';

  return (
    <div className="overlay" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        <div className="row between">
          <span className="heading">{listening ? 'Listening…' : existing ? 'Sort this promise' : 'New promise'}</span>
          <div className="row gap-8">
            {!blank && !listening && (
              <span className="pill">
                <Icon name={srcIcon} size={13} /> {SOURCE_LABEL[draft.source]}
              </span>
            )}
            <button className="icon-btn xs" aria-label="Close" onClick={close}>
              <Icon name="x" size={16} />
            </button>
          </div>
        </div>

        {listening ? (
          <>
            <p className="display" style={{ minHeight: 64 }}>
              {heard ? `“${heard}”` : 'Say who it’s for, what, and when…'}
            </p>
            <div className="wave">
              {[10, 22, 34, 18, 40, 26, 14, 30, 20, 12, 24, 36, 16].map((h, i) => (
                <i key={i} style={{ height: h, animationDelay: `${i * 0.07}s` }} />
              ))}
            </div>
          </>
        ) : (
          <>
            {draft.sourceText ? (
              <div className="quote">
                {draft.forWhom ? `${draft.forWhom}: ` : ''}“{draft.sourceText.length > 140 ? draft.sourceText.slice(0, 137) + '…' : draft.sourceText}”
              </div>
            ) : (
              !existing && (
                <button className="notice ok w100" onClick={paste}>
                  <Icon name="copy" size={20} />
                  <span className="col gap-2 fill">
                    <span className="strong">Paste the message</span>
                    <span className="small muted">From WhatsApp, Slack, email…</span>
                  </span>
                  <Icon name="chev" size={18} color="var(--text2)" />
                </button>
              )
            )}

            <input className="input big" style={{ borderColor: 'var(--mark)' }} placeholder="What are you promising?" value={draft.title} onChange={(e) => set({ title: e.target.value })} />

            <div className="scroll-x">
              {t.hats.map((h) => (
                <button key={h.id} className={`pill ${draft.hatId === h.id ? 'on' : 'white'}`} style={{ boxShadow: draft.hatId === h.id ? 'none' : 'inset 0 0 0 1px var(--border)' }} onClick={() => set({ hatId: h.id })}>
                  <span className="dot" style={{ background: draft.hatId === h.id ? '#fff' : h.color }} />
                  {h.name}
                </button>
              ))}
            </div>

            <div className="col gap-8">
              <span className="field-label">Due {draft.due ? `· ${fmtDue(draft.due, now)}` : ''}</span>
              <div className="scroll-x">
                {dueChips.map(([l, iso]) => (
                  <button key={l} className={`pill ${(draft.due || null) === iso ? 'on' : 'white'}`} style={{ boxShadow: (draft.due || null) === iso ? 'none' : 'inset 0 0 0 1px var(--border)' }} onClick={() => set({ due: iso })}>
                    {l}
                  </button>
                ))}
                <label className="pill white" style={{ position: 'relative', boxShadow: 'inset 0 0 0 1px var(--border)' }}>
                  <Icon name="cal" size={13} /> Pick
                  <input
                    type="datetime-local"
                    value={toLocalInput(draft.due)}
                    onChange={(e) => set({ due: e.target.value ? new Date(e.target.value).toISOString() : null })}
                    style={{ position: 'absolute', inset: 0, opacity: 0 }}
                  />
                </label>
              </div>
            </div>

            <input className="input" placeholder="For whom? (optional)" value={draft.forWhom || ''} onChange={(e) => set({ forWhom: e.target.value })} />

            <div className="col gap-8">
              <span className="field-label">How long will it take?</span>
              <div className="row wrap gap-8">
                {ESTIMATES.map((m) => (
                  <button key={m} className={`pill ${draft.estimateMin === m ? 'on' : 'white'}`} style={{ boxShadow: draft.estimateMin === m ? 'none' : 'inset 0 0 0 1px var(--border)' }} onClick={() => set({ estimateMin: m })}>
                    {fmtDur(m)}
                  </button>
                ))}
                {t.ctx.factor !== 1 && (
                  <span className="pill mark-soft">
                    <span className="strike faint">{fmtDur(draft.estimateMin)}</span>
                    <Icon name="spark" size={13} stroke={2} /> {fmtDur(adj)} at your pace
                  </span>
                )}
              </div>
            </div>

            {draft.title.trim() &&
              (fit.fits ? (
                <div className="notice ok">
                  <Icon name="check" size={18} color="var(--ok)" stroke={2.4} />
                  <span className="strong">Fits · {slotLabel}</span>
                </div>
              ) : (
                <>
                  <div className="notice risk">
                    <Icon name="alert" size={18} color="var(--risk)" />
                    <span className="strong">
                      Doesn't fit · only {fmtDur(fit.freeMin)} free{draft.due ? ` before ${fmtDue(draft.due, now)}` : ' this week'}
                    </span>
                  </div>
                  <List flat>
                    <Li title="Make room" sub="See what could give this week" chev onClick={() => nav('/week/resolve')} />
                    <Li title="Ask for a later date" sub={draft.forWhom ? `Draft a message to ${draft.forWhom.split(' ')[0]}` : 'Draft a message'} chev onClick={askLater} />
                    <Li title="Save to Inbox" sub="Decide later, promise nothing" chev onClick={later} />
                  </List>
                </>
              ))}
            {hat && fit.hatBudgetMin > 0 && fit.hatLoadMin > fit.hatBudgetMin && (
              <span className="small c-warn">
                {hat.name} would be at {fmtDur(fit.hatLoadMin)} of {fmtDur(fit.hatBudgetMin)} this week
              </span>
            )}

            {fit.fits || !draft.title.trim() ? (
              <div className="row gap-8">
                <button className="btn secondary fill" onClick={later} disabled={!draft.title.trim()}>
                  Later
                </button>
                <button className="btn primary fill" onClick={commit} disabled={!draft.title.trim()}>
                  Commit
                </button>
              </div>
            ) : (
              <button className="btn secondary block" onClick={commit}>
                Commit anyway
              </button>
            )}
          </>
        )}

        <div className="col center gap-4">
          <button
            className="fab"
            style={{ width: listening ? 72 : 60, height: listening ? 72 : 60, transition: 'all .2s', touchAction: 'none' }}
            aria-label="Hold to speak"
            onPointerDown={startMic}
            onPointerUp={stopMic}
            onPointerLeave={() => listening && stopMic()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <Icon name="mic" size={26} stroke={2} />
          </button>
          <span className="label muted">{listening ? 'Let go when you’re done' : 'Hold to speak'}</span>
        </div>
      </div>
    </div>
  );
}
