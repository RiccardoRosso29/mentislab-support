import { useMemo, useState } from 'react';
import { KindShot } from '../brand/KindShot';
import { newItem } from '../model/furniture';
import { MODULES, modulePatch, type Module } from '../model/modules';
import { extendRun, fillGap, fillToWall, freeSides, runClass, wallRunAbove, type Side } from '../model/runs';
import { useStore } from '../model/store';
import { track } from '../model/analytics';
import type { Item } from '../model/types';

const SIDE: Record<Side, string> = { l: 'A sinistra', r: 'A destra' };

/**
 * «Affianca»: compone la cucina un modulo dopo l'altro. Il nuovo modulo si attacca di lato, prende l'aspetto degli
 * altri e diventa lui il selezionato; arrivati all'angolo della stanza la fila gira da sola.
 */
export default function RunPanel({ item }: { item: Item }) {
  const project = useStore((s) => s.project);
  const { apply, select } = useStore.getState();
  const free = freeSides(project.items, item);
  const [want, setWant] = useState<Side>('r');
  const side = free.includes(want) ? want : free[0];
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const cls = runClass(item.type)!;
  const groups = useMemo(() => {
    const out = new Map<string, Module[]>();
    for (const m of MODULES) if (runClass(m.type) === cls) out.set(m.sub, [...(out.get(m.sub) ?? []), m]);
    return [...out];
  }, [cls]);
  const gap = side ? fillGap(project, item, side) : 0;
  const above = useMemo(() => (cls === 'floor' ? wallRunAbove(project, item.id).added : 0), [project, item.id, cls]);
  const put = (m: Module) => {
    if (!side) return;
    const r = extendRun(project, item.id, side, { ...newItem(m.type, 0, 0), ...modulePatch(m) });
    if (!r.ok) return setNote({ text: r.why, ok: false });
    apply(() => r.p);
    select({ kind: 'item', id: r.id });
    setWant(r.side);
    setNote({ text: r.turned ? 'La cucina ha girato l’angolo.' : `${m.label}: aggiunto.`, ok: true });
    track('module_added', { id: m.id, turned: !!r.turned });
  };
  return (
    <div className="run" data-testid="run-panel">
      <div className="run-head">
      {free.length === 0 ? (
        <p className="note">Questo modulo ha già un vicino da tutti e due i lati: seleziona quello in fondo alla fila per continuare.</p>
      ) : (
        <div className="seg m-seg" role="group" aria-label="Da che lato">
          {(['l', 'r'] as Side[]).map((s) => (
            <button key={s} aria-pressed={side === s} disabled={!free.includes(s)} onClick={() => setWant(s)} data-testid={`run-side-${s}`}>
              {SIDE[s]}
            </button>
          ))}
        </div>
      )}
      <p className={`run-note${note ? (note.ok ? ' ok' : ' no') : ''}`} role="status">
        {note?.text ?? 'Tocca un modulo: si attacca alla fila con lo stesso aspetto. All’angolo gira da solo.'}
      </p>
      </div>
      {(gap > 0 || above > 0) && (
        <div className="row">
          {gap > 0 && side && (
            <button className="btn small" onClick={() => apply((p) => fillToWall(p, item.id, side))} data-testid="run-fill">
              Allarga di {Math.round(gap)} cm fino al muro
            </button>
          )}
          {above > 0 && (
            <button
              className="btn small"
              onClick={() => {
                const r = wallRunAbove(project, item.id);
                apply(() => r.p);
                setNote({ text: r.added === 1 ? 'Aggiunto un pensile.' : `Aggiunti ${r.added} pensili.`, ok: true });
              }}
              data-testid="run-above"
            >
              Metti i pensili sopra
            </button>
          )}
        </div>
      )}
      {side &&
        groups.map(([sub, ms]) => (
          <div key={sub} className="shelf">
            <h4 className="shelf-h">{sub}</h4>
            <div className="m-grid m-types">
              {ms.map((m) => (
                <button key={m.id} className="m-type" onClick={() => put(m)} data-testid={`run-${m.id}`}>
                  <KindShot type={m.type} id={m.id} patch={modulePatch(m)} size={72} />
                  <b>{m.label}</b>
                  <span>{m.hint}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
    </div>
  );
}
