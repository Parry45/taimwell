import { TurnOnRemindersCard, useReminderNudge } from './Reminders';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveCommitment, saveSettings, useTaim } from '../lib/hooks';
import { useAccount } from '../lib/account';
import { remaining, streak, todayView, weekDots } from '../lib/capacity';
import { onSync } from '../lib/db';
import { isGoogleConfigured } from '../lib/config';
import { startGoogleConnect } from '../lib/google';
import type { Commitment } from '../lib/types';
import { DAY_SHORT, fmtDate, fmtDue, fmtDur, fmtTime, greeting, isSameDay } from '../lib/time';
import { Avatar, Icon, Li, List, Meta, Notice, Ring, TabBar, TaskRow, Tile, useToast } from '../components/ui';
import TaskSheet from '../components/TaskSheet';

const DOT: Record<string, string> = { ok: 'var(--ok)', warn: 'var(--warn)', risk: 'var(--risk)', none: 'transparent', rest: 'var(--text3)' };

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    const off = onSync((i) => i.state === 'offline' && setOnline(false));
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
      off();
    };
  }, []);
  return online;
}

export default function Today() {
  const t = useTaim();
  const acct = useAccount();
  const nav = useNavigate();
  const toast = useToast();
  const online = useOnline();
  const [open, setOpen] = useState<Commitment | null>(null);
  const { ctx, rk } = t;
  const v = todayView(ctx, rk);
  const dots = weekDots(ctx, rk);
  const st = streak(t.commitments, ctx.now);
  const firstRisk = [...rk.entries()].find(([, r]) => r.atRisk)?.[0];
  const openCount = t.commitments.filter((c) => c.status === 'open').length;
  const breakUntil = t.settings.breakUntil ? new Date(t.settings.breakUntil) : null;
  const onBreak = !!breakUntil && breakUntil > ctx.now;
  const allDone = v.doneCount > 0 && v.list.every((c) => c.status === 'done');
  const empty = openCount === 0 && v.doneCount === 0;
  const name = (t.settings.name || acct.metaName || '').split(' ')[0];
  const nudgeAt = t.settings.calendarNudgeAt ? new Date(t.settings.calendarNudgeAt).getTime() : 0;
  const remind = useReminderNudge();
  const showNudge = isGoogleConfigured && !t.calendars.length && !empty && ctx.now.getTime() - nudgeAt > 7 * 86_400_000;
  const n = v.list.length;
  const UPCOMING_SHOWN = 5;

  const row = (c: Commitment) => {
            const hat = t.hatById(c.hatId);
            const r = rk.get(c.id);
            return (
              <TaskRow
                key={c.id}
                c={c}
                hat={hat}
                onCheck={() => check(c)}
                onClick={() => c.status === 'open' && setOpen(c)}
                metas={
                  c.status === 'done' ? (
                    <Meta icon="check">Done {c.doneAt ? fmtTime(new Date(c.doneAt)) : ''}</Meta>
                  ) : (
                    <>
                      {c.due && <Meta icon="cal">{fmtDue(c.due, ctx.now)}</Meta>}
                      <Meta icon="clock">{fmtDur(remaining(c, ctx.factor))}</Meta>
                      {r?.atRisk && <Meta icon="alert" tone="risk">Running late</Meta>}
                    </>
                  )
                }
              />
            );
          };

  async function check(c: Commitment) {
    if (c.status === 'done') {
      await saveCommitment(c, { status: 'open', doneAt: undefined });
      return;
    }
    await saveCommitment(c, { status: 'done', doneAt: new Date().toISOString() });
    toast(`Done: ${c.title}`, { action: { label: 'Undo', run: () => void saveCommitment(c, { status: 'open', doneAt: undefined }) } });
  }

  return (
    <div className="page">
      {!online && (
        <Notice icon="wifioff" tone="ink">
          You're offline. Changes are saved on this phone and will sync later.
        </Notice>
      )}
      <div className="row gap-12">
        <Avatar seed={acct.userId} name={t.settings.name || acct.metaName} size={44} />
        <div className="col gap-2 fill" style={{ gap: 0 }}>
          <span className="small muted">
            {greeting(ctx.now)}
            {name ? `, ${name}` : ''}
          </span>
          <span className="heading">{fmtDate(ctx.now)}</span>
        </div>
        <button className="icon-btn" aria-label="Settings" onClick={() => nav('/settings')}>
          <Icon name="settings" size={20} />
        </button>
      </div>

      {showNudge && (
        <div className="hero bg-mark col gap-12" style={{ padding: 16, borderRadius: 22 }}>
          <div className="row gap-8">
            <span className="round" style={{ width: 36, height: 36, background: 'var(--lime)', color: 'var(--ink)' }}>
              <Icon name="cal" size={18} />
            </span>
            <span className="strong fill">Connect your calendar</span>
            <button aria-label="Not now" onClick={() => saveSettings(t.settings, { calendarNudgeAt: new Date().toISOString() })}>
              <Icon name="x" size={18} />
            </button>
          </div>
          <span className="small">So Taimwell knows your real free time. Read-only, two taps.</span>
          <button className="btn accent small" onClick={() => startGoogleConnect({ returnTo: '/settings/calendars' })}>
            Connect Google Calendar
          </button>
        </div>
      )}

      {!showNudge && remind.show && !empty && <TurnOnRemindersCard onDismiss={remind.dismiss} onOn={remind.dismiss} />}

      <div className="strip">
        {dots.map(({ date, dot }) => {
          const on = isSameDay(date, ctx.now);
          return (
            <div key={date.toISOString()} className={`day ${on ? 'on' : ''}`}>
              <span className="d">{date.getDate()}</span>
              <span className="w">{DAY_SHORT[date.getDay()].slice(0, 1)}</span>
              <span className="dot" style={{ background: on && dot === 'none' ? 'var(--lime)' : DOT[dot] }} />
            </div>
          );
        })}
      </div>

      {empty ? (
        <div className="hero bg-lime col gap-8">
          <span className="bubble" style={{ width: 170, height: 170, right: -40, top: -60 }} />
          <span className="display">Nothing on yet.</span>
          <span>Your first task is one tap away.</span>
          <button className="pill ink" style={{ alignSelf: 'flex-start', padding: '10px 14px' }} onClick={() => nav('/capture')}>
            <Icon name="plus" size={14} stroke={2.4} color="var(--lime)" /> Add a task
          </button>
        </div>
      ) : allDone ? (
        <div className="hero bg-mark col gap-8">
          <span className="bubble" style={{ width: 170, height: 170, right: -40, top: -60, background: 'rgba(255,255,255,.08)' }} />
          <span className="display">All {v.doneCount} done.</span>
          <span>You're free. Go be a person.</span>
          {onBreak && (
            <span className="pill lime" style={{ alignSelf: 'flex-start' }}>
              <Icon name="sun" size={14} stroke={2} /> Break until {fmtTime(breakUntil!)}
            </span>
          )}
        </div>
      ) : (
        <div className="hero bg-lime row gap-12">
          <span className="bubble" style={{ width: 160, height: 160, right: -30, top: -50 }} />
          <div className="col fill gap-8">
            <span className="display" style={{ fontSize: 27 }}>
              {n ? (
                <>
                  {n} thing{n === 1 ? '' : 's'}
                  <br />
                  today.
                </>
              ) : (
                <>
                  Nothing due
                  <br />
                  today.
                </>
              )}
            </span>
            <span>{n ? (v.doneCount ? `${n - v.doneCount} to go, then you're free` : "Then you're free") : `${v.upcoming.length} coming up. Get ahead, or rest.`}</span>
            {onBreak ? (
              <span className="pill ink" style={{ alignSelf: 'flex-start' }}>
                <Icon name="sun" size={14} stroke={2} color="var(--lime)" /> Break until {fmtTime(breakUntil!)}
              </span>
            ) : (
              st > 0 && (
                <span className="pill ink" style={{ alignSelf: 'flex-start' }}>
                  <Icon name="spark" size={14} stroke={2} color="var(--lime)" /> {st}-day on-time streak
                </span>
              )
            )}
          </div>
          {n > 0 && (
            <div className="col center gap-4">
              <Ring pct={v.doneCount / n} />
              <span className="label">
                {v.doneCount} of {n}
              </span>
            </div>
          )}
        </div>
      )}

      {!empty && !allDone && (
        <div className="row gap-8">
          <div className={`notice ${v.slackMin >= 0 ? 'ok' : 'risk'} fill`}>
            <Icon name="clock" size={18} color={v.slackMin >= 0 ? 'var(--ok)' : 'var(--risk)'} />
            <span className="strong">{v.slackMin >= 0 ? `${fmtDur(v.slackMin)} free` : `${fmtDur(-v.slackMin)} over`}</span>
          </div>
          {v.riskCount > 0 ? (
            <button className="notice warn fill" onClick={() => firstRisk && nav(`/risk/${firstRisk}`)}>
              <Icon name="alert" size={18} color="var(--warn)" />
              <span className="strong fill">{v.riskCount} at risk</span>
              <Icon name="chev" size={16} color="var(--warn)" />
            </button>
          ) : (
            <div className="notice ok fill">
              <Icon name="check" size={18} color="var(--ok)" />
              <span className="strong">On track</span>
            </div>
          )}
        </div>
      )}

      {t.settings.experiment && !empty && (
        <Notice icon="idea" tone="mark">
          This week: {t.settings.experiment}
        </Notice>
      )}

      {empty ? (
        <>
          <span className="overline">Ways to start</span>
          <List>
            <Li lead={<Tile icon="msg" />} title="Paste a message" sub="Copy a WhatsApp ask, then tap +" chev onClick={() => nav('/capture')} />
            <Li lead={<Tile icon="inbox" tone="mark" />} title="Brain-dump into Inbox" sub="Sort it later, nothing added yet" chev onClick={() => nav('/capture')} />
            {!t.calendars.length && isGoogleConfigured && <Li lead={<Tile icon="cal" tone="sunken" />} title="Connect your calendar" sub="Two taps · read-only" chev onClick={() => nav('/settings/calendars')} />}
          </List>
        </>
      ) : (
        <>
          {v.list.map(row)}
          {v.upcoming.length > 0 && (
            <>
              <span className="overline" style={{ marginTop: 6 }}>
                Coming up
              </span>
              {v.upcoming.slice(0, UPCOMING_SHOWN).map(row)}
              {v.upcoming.length > UPCOMING_SHOWN && (
                <button className="small muted" style={{ alignSelf: 'flex-start' }} onClick={() => nav('/week')}>
                  + {v.upcoming.length - UPCOMING_SHOWN} more this week · see Week
                </button>
              )}
            </>
          )}
          <button className="row between" onClick={() => nav('/timeline')}>
            <span className="strong c-mark">See today's timeline</span>
            <Icon name="chev" size={18} color="var(--mark)" />
          </button>
        </>
      )}
      <TaskSheet c={open} onClose={() => setOpen(null)} />
      <TabBar />
    </div>
  );
}
