import { useEffect, useState } from 'react';
import type { Hat, HatKind } from '../lib/types';
import { HAT_COLORS } from '../lib/types';
import { put, remove } from '../lib/db';
import { HatTile, Sheet, SheetHead, Stepper } from './ui';

const KINDS: [HatKind, string][] = [
  ['job', 'Job'],
  ['business', 'Business'],
  ['gig', 'Gig'],
  ['other', 'Other']
];

export { Stepper };

export default function HatEditor({ hat, onClose, canDelete = true, isNew }: { hat: Hat | null; onClose: () => void; canDelete?: boolean; isNew?: boolean }) {
  const [h, setH] = useState<Hat | null>(hat);
  useEffect(() => setH(hat), [hat]);
  if (!h) return null;
  const set = (p: Partial<Hat>) => setH({ ...h, ...p });
  return (
    <Sheet open={!!hat} onClose={onClose}>
      <SheetHead title={isNew ? 'New area' : 'Edit area'} right={<HatTile hat={{ ...h, name: h.name || '?' }} size={36} />} />
      <label className="field">
        <span className="field-label">Name</span>
        <input className="input big" value={h.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Day job, Studies, Family" autoFocus={isNew} />
      </label>
      <div className="chips">
        {KINDS.map(([k, l]) => (
          <button key={k} className={`pill ${h.kind === k ? 'on' : ''}`} onClick={() => set({ kind: k })}>
            {l}
          </button>
        ))}
      </div>
      <div className="row between">
        <span className="strong">Hours a week</span>
        <Stepper value={h.budgetH} onChange={(n) => set({ budgetH: n })} />
      </div>
      <div className="chips" style={{ gap: 10 }}>
        {HAT_COLORS.map((c) => (
          <button
            key={c}
            aria-label={`Colour ${c}`}
            onClick={() => set({ color: c })}
            style={{ width: 30, height: 30, borderRadius: 999, background: c, boxShadow: h.color === c ? `0 0 0 3px #fff, 0 0 0 5px ${c}` : 'none' }}
          />
        ))}
      </div>
      <div className="row gap-8">
        {canDelete && !isNew && (
          <button
            className="btn danger-soft fill"
            onClick={async () => {
              await remove(h.id);
              onClose();
            }}
          >
            Delete
          </button>
        )}
        <button
          className="btn primary fill"
          disabled={!h.name.trim()}
          onClick={async () => {
            await put('hat', { ...h, name: h.name.trim() });
            onClose();
          }}
        >
          Save
        </button>
      </div>
    </Sheet>
  );
}
