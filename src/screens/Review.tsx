import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveCommitment, saveSettings, useTaim } from '../lib/hooks';
import { putMany } from '../lib/db';
import { experimentFor, freeBetween, nextWeekDue, review, streak } from '../lib/capacity';
import type { Commitment, Hat } from '../lib/types';
import { DAY_LONG, MONTH_SHORT, addDays, endOfWeek, fmtHours, startOfWeek } from '../lib/time';
import { Head, Li, List, Notice, Stepper, Steps, TabBar, Tile, useToast } from '../components/ui';

type Choice = 'carry' | 'ask' | 'drop';

export default function Review() {
  const t = useTaim();
  const nav = useNavigate();
  const toast = useToast();
  const ctx = t.ctx;
  const r = review(ctx);
  const [step, setStep] = useState(1);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [budgets, setBudgets] = useState<Record<string, number>>(() => Object.fromEntries(t.hats.map((h) => [h.id, h.budgetH])) as Record<string, number>);

  const inR = (iso?: string | null) => !!iso && new Date(iso) >= r.start && new Date(iso) < r.end;
  const dueInWeek = t.commitments.filter((c) => inR(c.due) && (c.status === 'open' || c.status === 'done'));
  const focusMin = r.kept.reduce((a, c) => a + (c.actualMin || 0), 0);
  const st = streak(t.commitments, ctx.now);
  const looseEnds = t.commitments.filter((c) => c.status === 'open' && c.due && new Date(c.due) < ctx.now);

  const patterns = useMemo(() => {
    const out: [string, string, string, 'warn' | 'mark' | 'lime'][] = [];
    if (ctx.samples >= 3 && Math.abs(ctx.factor - 1) >= 0.15)
      out.push(['clock', ctx.factor > 1 ? `Things take ${ctx.factor}× your guess` : `You finish faster than you guess`, 'New tasks already use your real pace', 'warn']);
    const ints = t.commitments.flatMap((c) => (c.interruptions || []).filter((i) => inR(i.at)).map((i) => ({ ...i, hat: c.hatId })));
    if (ints.length) {
      const byKind = new Map<string, number>();
      const byHour = new Map<number, number>();
      ints.forEach((i) => {
        const k = i.label.split(' · ')[0];
        byKind.set(k, (byKind.get(k) || 0) + 1);
        const h = new Date(i.at).getHours();
        byHour.set(h, (byHour.get(h) || 0) + 1);
      });
      const kind = [...byKind.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const hour = [...byHour.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const fmt = (h: number) => (h % 12 || 12) + (h < 12 ? 'am' : 'pm');
      out.push(['bolt', `Most interruptions: ${kind.toLowerCase()}, around ${fmt(hour)}`, `Try a focus block before ${fmt(hour)}`, 'mark']);
    }
    const byDay = new Map<number, number>();
    r.kept.forEach((c) => {
      const d = new Date(c.doneAt!).getDay();
      byDay.set(d, (byDay.get(d) || 0) + 1);
    });
    const best = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] >= 2) out.push(['trend', `${DAY_LONG[best[0]]}s are your best day`, 'Put hard things there', 'lime']);
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.commitments, ctx]);
  const idea = experimentFor(r.topReason, ctx);

  const nextStart = startOfWeek(addDays(ctx.now, ctx.now.getDay() === 0 ? 1 : 7));
  const nextFree = Math.round(freeBetween(ctx, nextStart, endOfWeek(nextStart)) / 60);
  const planned = Object.values(budgets as Record<string, number>).reduce((a: number, b: number) => a + b, 0);

  async function finish() {
    for (const c of looseEnds) {
      const ch = choices[c.id] || 'carry';
      if (ch === 'carry') await saveCommitment(c, { due: nextWeekDue(ctx.now).toISOString(), slot: null });
      if (ch === 'drop') await saveCommitment(c, { status: 'dropped', slot: null });
    }
    const changed: Hat[] = t.hats.filter((h) => budgets[h.id] !== undefined && budgets[h.id] !== h.budgetH).map((h) => ({ ...h, budgetH: budgets[h.id] }));
    await putMany('hat', changed);
    const ask = looseEnds.find((c) => choices[c.id] === 'ask');
    toast('Review done. Have a good week.', { icon: 'spark' });
    nav(ask ? `/risk/${ask.id}` : '/week');
  }

  const nav2 = (
    <div className="row gap-8">
      <button className="btn secondary fill" onClick={() => setStep(step - 1)}>
        Back
      </button>
      <button className="btn primary fill" onClick={() => setStep(step + 1)}>
        Next
      </button>
    </div>
  );
  const range = `${r.start.getDate()} ${MONTH_SHORT[r.start.getMonth()]}`;

  return (
    <div className="page gap-16">
      <Steps n={step} />
      {step === 1 && (
        <>
          <Head
            over={`Step 1 of 4 · week of ${range}`}
            title={!r.kept.length && !dueInWeek.length ? 'A quiet week' : dueInWeek.length ? `You finished ${r.kept.length} of ${Math.max(r.kept.length, dueInWeek.length)} tasks` : `You finished ${r.kept.length} task${r.kept.length === 1 ? '' : 's'}`}
            sub={!r.kept.length && !dueInWeek.length ? 'Nothing was due. Next week starts fresh.' : undefined}
          />
          <div className="hero bg-lime col gap-4">
            <span className="bubble" style={{ width: 150, height: 150, right: -40, top: -50 }} />
            <span className="display-xl" style={{ fontSize: 52 }}>
              {r.kept.length ? `${r.onTimePct}%` : '–'}
            </span>
            <span>{r.kept.length ? 'on time' : 'nothing to score yet'}{r.kept.length >= 3 && r.onTimePct >= 80 ? ' · a strong week' : ''}</span>
          </div>
          <div className="row gap-8">
            <div className="stat">
              <span className="n">{st}</span>
              <span className="l">day streak</span>
            </div>
            <div className="stat">
              <span className="n">{fmtHours(focusMin)}</span>
              <span className="l">focused</span>
            </div>
            <div className="stat">
              <span className="n">{r.interruptions}</span>
              <span className="l">interruptions</span>
            </div>
          </div>
          <div className="grow" />
          <button className="btn primary block" onClick={() => setStep(2)}>
            Next
          </button>
        </>
      )}
      {step === 2 && (
        <>
          <Head over="Step 2 of 4" title="What we noticed" />
          {patterns.length ? (
            <List>
              {patterns.map(([icon, title, sub, tone]) => (
                <Li key={title} lead={<Tile icon={icon} tone={tone === 'lime' ? 'lime' : tone} />} title={title} sub={sub} />
              ))}
            </List>
          ) : (
            <Notice icon="info">Not much to go on yet. Patterns show up after a week or two of capturing and finishing things.</Notice>
          )}
          {idea && (
            <div className="card row gap-12" style={{ flexDirection: 'row' }}>
              <div className="col gap-2 fill">
                <span className="overline">Try this week</span>
                <span className="strong">{idea}</span>
              </div>
              <button
                className={`pill ${t.settings.experiment === idea ? 'lime' : 'on'}`}
                onClick={async () => {
                  await saveSettings(t.settings, { experiment: t.settings.experiment === idea ? null : idea });
                }}
              >
                {t.settings.experiment === idea ? 'Added' : 'Add'}
              </button>
            </div>
          )}
          <div className="grow" />
          {nav2}
        </>
      )}
      {step === 3 && (
        <>
          <Head over="Step 3 of 4" title={looseEnds.length ? `${looseEnds.length} loose end${looseEnds.length === 1 ? '' : 's'}` : 'No loose ends'} sub={looseEnds.length ? 'Decide each one, so nothing hangs over next week.' : 'Everything due is done or moved. Nice.'} />
          {looseEnds.map((c: Commitment) => {
            const hat = t.hatById(c.hatId);
            const sel = choices[c.id] || 'carry';
            return (
              <div key={c.id} className="card gap-12">
                <div className="row gap-8">
                  <span className="strong fill">{c.title}</span>
                  {hat && (
                    <span className="meta">
                      <span className="dot" style={{ background: hat.color }} />
                      {hat.name}
                    </span>
                  )}
                </div>
                <span className="small muted">{c.forWhom ? `For ${c.forWhom}` : 'Not for anyone else'}</span>
                <div className="row gap-8">
                  {(
                    [
                      ['carry', 'Carry over'],
                      ['ask', 'Ask for time'],
                      ['drop', 'Let go']
                    ] as [Choice, string][]
                  ).map(([k, l]) => (
                    <button key={k} className={`btn small fill ${sel === k ? 'primary' : ''}`} style={sel === k ? undefined : { background: 'var(--sunken)' }} onClick={() => setChoices({ ...choices, [c.id]: k })}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="grow" />
          {nav2}
        </>
      )}
      {step === 4 && (
        <>
          <Head over="Step 4 of 4" title="Shape next week" sub="Hours for each area. Taimwell checks you have the time." />
          <List>
            {t.hats.map((h) => (
              <Li
                key={h.id}
                lead={<span className="dot" style={{ width: 10, height: 10, background: h.color }} />}
                title={h.name}
                right={<Stepper value={budgets[h.id] ?? h.budgetH} onChange={(n) => setBudgets({ ...budgets, [h.id]: n })} />}
              />
            ))}
          </List>
          <Notice icon={planned <= nextFree ? 'check' : 'alert'} tone={planned <= nextFree ? 'ok' : 'warn'}>
            {planned}h planned · {nextFree}h free · {planned <= nextFree ? `${nextFree - planned}h spare` : `${planned - nextFree}h too many`}
          </Notice>
          <div className="grow" />
          <button className="btn accent block" onClick={finish}>
            Finish review
          </button>
          <button className="quiet muted" onClick={() => setStep(3)}>
            Back
          </button>
        </>
      )}
      <TabBar />
    </div>
  );
}
