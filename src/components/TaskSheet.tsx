// 9.1 · Promise detail: everything about one promise, with the main action first.
import { useNavigate } from 'react-router-dom';
import { saveCommitment, useTaim } from '../lib/hooks';
import { nextWeekDue, remaining } from '../lib/capacity';
import type { Commitment } from '../lib/types';
import { fmtDue, fmtDur, fmtRange } from '../lib/time';
import { HatMeta, Icon, Li, List, Meta, Sheet, SheetHead, SOURCE_LABEL, SourceTile, Tile, useToast } from './ui';

export default function TaskSheet({ c, onClose }: { c: Commitment | null; onClose: () => void }) {
  const t = useTaim();
  const nav = useNavigate();
  const toast = useToast();
  if (!c) return null;
  const hat = t.hatById(c.hatId);
  const r = t.rk.get(c.id);
  const now = t.ctx.now;

  async function done() {
    await saveCommitment(c!, { status: 'done', doneAt: new Date().toISOString() });
    onClose();
    nav(`/done/${c!.id}`);
  }
  async function move() {
    const prev = { due: c!.due ?? null, slot: c!.slot ?? null };
    await saveCommitment(c!, { due: nextWeekDue(now).toISOString(), slot: null });
    onClose();
    toast('Moved to next week', { icon: 'move', action: { label: 'Undo', run: () => void saveCommitment(c!, prev) } });
  }
  async function drop() {
    await saveCommitment(c!, { status: 'dropped', slot: null });
    onClose();
    toast(`Dropped “${c!.title}”`, { icon: 'trash', action: { label: 'Undo', run: () => void saveCommitment(c!, { status: 'open' }) } });
  }

  const actions: [string, string, () => void, boolean?][] = [
    ['check', 'Done', done],
    ['move', 'Move', move],
    ['edit', 'Edit', () => (onClose(), nav(`/capture?id=${c.id}`))],
    ['trash', 'Drop', drop, true]
  ];

  return (
    <Sheet open={!!c} onClose={onClose}>
      <SheetHead title={c.title} onClose={onClose} />
      <div className="metas">
        <HatMeta hat={hat} />
        <Meta icon="cal">{fmtDue(c.due, now)}</Meta>
        <Meta icon="clock">{fmtDur(remaining(c, t.ctx.factor))} left</Meta>
        {c.forWhom && <Meta icon="user">{c.forWhom}</Meta>}
        {r?.atRisk && <Meta icon="alert" tone="risk">{r.late ? 'Late' : 'Running late'}</Meta>}
      </div>
      {(c.sourceText || c.slot) && (
        <List flat>
          {c.sourceText && <Li lead={<SourceTile source={c.source} size={40} />} title={`From ${SOURCE_LABEL[c.source]}`} sub={`“${c.sourceText.length > 120 ? c.sourceText.slice(0, 117) + '…' : c.sourceText}”`} />}
          {c.slot && <Li lead={<Tile icon="clock" tone="surface" />} title={`Planned ${fmtRange(new Date(c.slot.start), new Date(c.slot.end))}`} sub={fmtDue(c.slot.start, now)} />}
        </List>
      )}
      {r?.atRisk ? (
        <button
          className="btn primary block"
          onClick={() => {
            onClose();
            nav(`/risk/${c.id}`);
          }}
        >
          See what you can do
        </button>
      ) : (
        <button
          className="btn primary block"
          onClick={() => {
            onClose();
            nav(`/focus/${c.id}`);
          }}
        >
          Start focus
        </button>
      )}
      <div className="row gap-8">
        {actions.map(([icon, label, run, danger]) => (
          <button key={label} className="col center gap-4 fill" style={{ padding: '10px 0', borderRadius: 16, background: 'var(--canvas)', color: danger ? 'var(--risk)' : undefined }} onClick={run}>
            <Icon name={icon} size={20} />
            <span className="label">{label}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
