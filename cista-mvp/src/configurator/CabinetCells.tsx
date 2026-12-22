import { useState, type ReactNode } from 'react';
import type { CabCell, CabColumn } from '../model/types';
import type { Dims } from '../model3d/build';
import type { Cabinet } from '../model3d/spec';
import { cellBoxes } from '../model3d/cabinet';
import { addColumn, canAddColumn, canSplit, CELL_KINDS, cellHeight, columnWidth, maxCount, mergeCell, removeColumn, setCount, setKind, setOn, splitCell, type CellKind, type CellRef } from '../model3d/cabinetEdit';

/** disegno del vano visto di fronte: mensole, ante, vetro, cassetti */
function Face({ q, w, h, handle }: { q: CabCell; w: number; h: number; handle: boolean }) {
  const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.2, vectorEffect: 'non-scaling-stroke' as const };
  const n = q.n ?? 0;
  const rows = Array.from({ length: n }, (_, i) => i);
  if (q.k === 'open' || q.k === 'glass')
    return (
      <>
        {q.k === 'glass' && <path d={`M${w * 0.12} ${h * 0.55}L${w * 0.45} ${h * 0.1}M${w * 0.24} ${h * 0.7}L${w * 0.68} ${h * 0.1}`} {...line} opacity={0.35} />}
        {rows.map((i) => (
          <path key={i} d={`M0 ${(h * (i + 1)) / (n + 1)}H${w}`} {...line} />
        ))}
        {q.k === 'glass' && w > 66 && <path d={`M${w / 2} 0V${h}`} {...line} />}
      </>
    );
  if (q.k === 'door')
    return (
      <>
        {w > 66 && <path d={`M${w / 2} 0V${h}`} {...line} />}
        {handle && (w > 66 ? <path d={`M${w / 2 - 4} ${h * 0.42}v${Math.min(16, h * 0.2)}M${w / 2 + 4} ${h * 0.42}v${Math.min(16, h * 0.2)}`} {...line} strokeWidth={2} /> : <path d={`M${w - 5} ${h * 0.42}v${Math.min(16, h * 0.2)}`} {...line} strokeWidth={2} />)}
      </>
    );
  if (q.k === 'oven' || q.k === 'dishwasher')
    return (
      <>
        <path d={`M0 ${h * 0.18}H${w}M${w * 0.15} ${h * 0.27}H${w * 0.85}`} {...line} strokeWidth={1.6} />
        {q.k === 'oven' && <rect x={w * 0.12} y={h * 0.36} width={w * 0.76} height={h * 0.5} rx={1} {...line} fill="currentColor" fillOpacity={0.18} />}
        {q.k === 'dishwasher' && <path d={`M${w / 2 - 6} ${h * 0.6}q6 -14 12 0a6 6 0 0 1 -12 0`} {...line} opacity={0.5} />}
      </>
    );
  if (q.k === 'washer' || q.k === 'dryer')
    return (
      <>
        <path d={`M0 ${h * 0.18}H${w}`} {...line} />
        <circle cx={w / 2} cy={h * 0.58} r={Math.min(w, h) * 0.28} {...line} strokeWidth={1.6} fill="currentColor" fillOpacity={0.16} />
        {q.k === 'dryer' && <path d={`M${w * 0.38} ${h * 0.6}q${w * 0.06} -${h * 0.08} ${w * 0.12} 0t${w * 0.12} 0`} {...line} />}
      </>
    );
  if (q.k === 'fridge') return <path d={`M0 ${h * 0.64}H${w}M${w * 0.85} ${h * 0.35}V${h * 0.58}M${w * 0.85} ${h * 0.7}V${h * 0.86}`} {...line} strokeWidth={1.6} />;
  if (q.k === 'micro') return <path d={`M${w * 0.1} ${h * 0.2}H${w * 0.72}V${h * 0.8}H${w * 0.1}ZM${w * 0.84} ${h * 0.3}v${h * 0.1}M${w * 0.84} ${h * 0.6}v${h * 0.1}`} {...line} />;
  if (q.k === 'gap') return <path d={`M0 0L${w} ${h}M${w} 0L0 ${h}`} {...line} opacity={0.3} strokeDasharray="4 4" />;
  if (q.k === 'hood') return <path d={`M0 ${h * 0.45}H${w}M${w * 0.3} ${h * 0.75}H${w * 0.7}`} {...line} />;
  const m = Math.max(1, n);
  return (
    <>
      {Array.from({ length: m }, (_, i) => (
        <g key={i}>
          {i > 0 && <path d={`M0 ${(h * i) / m}H${w}`} {...line} />}
          {q.k === 'drawers' ? <path d={`M${w * 0.38} ${(h * (i + 0.5)) / m}H${w * 0.62}`} {...line} strokeWidth={2} /> : <path d={`M0 ${(h * (i + 1)) / m}L${w / 2} ${(h * i) / m}L${w} ${(h * (i + 1)) / m}`} {...line} opacity={0.4} />}
        </g>
      ))}
    </>
  );
}

const KindIcon = ({ k }: { k: CellKind }) => (
  <svg viewBox="-1 -1 36 36" width="30" height="30" aria-hidden="true">
    <rect width="34" height="34" rx="2" fill={k === 'open' || k === 'gap' ? 'none' : 'currentColor'} fillOpacity=".08" stroke="currentColor" strokeWidth="1.3" />
    <Face q={{ k, h: 1, n: k === 'drawers' ? 3 : k === 'flap' ? 1 : 2 }} w={34} h={34} handle />
  </svg>
);

/**
 * I vani del mobile: il prospetto si tocca, e per il vano scelto si decide se è a giorno, con anta, vetrina, cassetti
 * o ribalta. Da qui si aggiungono e si tolgono colonne e vani.
 */
export default function CabinetCells({ type, spec, dims, onChange, slider, stepper }: {
  type: string;
  spec: Cabinet;
  dims: Dims;
  onChange: (m: CabColumn[]) => void;
  slider: (p: { id: string; label: string; value: number; min: number; max: number; onChange: (n: number) => void }) => ReactNode;
  stepper: (p: { id: string; label: string; value: number; min: number; max: number; onChange: (n: number) => void }) => ReactNode;
}) {
  const [at, setAt] = useState<CellRef>({ col: 0, cell: 0 });
  const cols = spec.cols;
  const boxes = cellBoxes(spec, dims);
  const col = Math.min(at.col, cols.length - 1);
  const sel = { col, cell: Math.min(at.cell, cols[col].cells.length - 1) };
  const cur = cols[sel.col].cells[sel.cell];
  const box = boxes.find((b) => b.col === sel.col && b.cell === sel.cell)!;
  const cw = box.x1 - box.x0;
  const ch = box.z1 - box.z0;
  const inW = boxes.filter((b) => b.cell === 0).reduce((a, b) => a + b.x1 - b.x0, 0);
  const inH = boxes.filter((b) => b.col === sel.col).reduce((a, b) => a + b.z1 - b.z0, 0);
  const kind = CELL_KINDS.find((x) => x.k === cur.k)!;
  const pad = 2;
  const kinds = CELL_KINDS.filter((x) => !x.only || x.only.includes(type));
  const kitchen = type === 'kitchen-base' || type === 'kitchen-island';
  return (
    <div className="cfg-block cab" data-testid="cfg-cells">
      <p className="cfg-label">
        Tocca un vano per cambiarlo
      </p>
      <svg className="cab-map" style={{ aspectRatio: `${dims.w + 2 * pad} / ${dims.h + 2 * pad}` }} viewBox={`${-dims.w / 2 - pad} ${-pad} ${dims.w + 2 * pad} ${dims.h + 2 * pad}`} role="group" aria-label="Prospetto del mobile">
        <rect x={-dims.w / 2} y={0} width={dims.w} height={dims.h - spec.baseH} rx={1} className="cab-body" vectorEffect="non-scaling-stroke" />
        {spec.baseH > 0 && <path d={spec.base === 'plinth' ? `M${-dims.w / 2 + 4} ${dims.h - spec.baseH}V${dims.h}H${dims.w / 2 - 4}V${dims.h - spec.baseH}` : `M${-dims.w / 2 + 6} ${dims.h - spec.baseH}V${dims.h}M${dims.w / 2 - 6} ${dims.h - spec.baseH}V${dims.h}`} className="cab-foot" vectorEffect="non-scaling-stroke" />}
        {cols.map((c, i) => {
          const b = boxes.find((x) => x.col === i)!;
          const m = (b.x0 + b.x1) / 2;
          return c.on === 'sink' ? <path key={`on${i}`} d={`M${m - 16} 1v6q0 3 3 3h26q3 0 3 -3v-6`} className="cab-foot" vectorEffect="non-scaling-stroke" /> : c.on ? <path key={`on${i}`} d={`M${m - 22} 0.8h18M${m + 4} 0.8h18`} className="cab-foot" vectorEffect="non-scaling-stroke" /> : null;
        })}
        {boxes.map((b) => {
          const q = cols[b.col].cells[b.cell];
          const on = b.col === sel.col && b.cell === sel.cell;
          const w = b.x1 - b.x0;
          const h = b.z1 - b.z0;
          const name = `Colonna ${b.col + 1}, vano ${b.cell + 1}: ${CELL_KINDS.find((x) => x.k === q.k)!.label.toLowerCase()}`;
          return (
            <g
              key={`${b.col}-${b.cell}`}
              transform={`translate(${b.x0} ${dims.h - b.z1})`}
              className={`cab-cell is-${q.k}${on ? ' on' : ''}`}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={name}
              onClick={() => setAt({ col: b.col, cell: b.cell })}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setAt({ col: b.col, cell: b.cell }))}
              data-testid={`cfg-cell-${b.col}-${b.cell}`}
            >
              <rect width={w} height={h} vectorEffect="non-scaling-stroke" />
              <Face q={q} w={w} h={h} handle={spec.handle !== 'none'} />
            </g>
          );
        })}
      </svg>
      <div className="cfg-cards cab-kinds" role="radiogroup" aria-label="Tipo di vano">
        {kinds.map((x) => (
          <button key={x.k} role="radio" aria-checked={cur.k === x.k} onClick={() => cur.k !== x.k && onChange(setKind(cols, sel, x.k, ch))} data-testid={`cfg-kind-${x.k}`}>
            <KindIcon k={x.k} />
            {x.label}
          </button>
        ))}
      </div>
      {kind.count && stepper({ id: 'cell-n', label: kind.count.label, value: cur.n ?? kind.count.min, min: kind.count.min, max: Math.max(cur.n ?? 0, maxCount(cur.k, ch)), onChange: (n) => onChange(setCount(cols, sel, n)) })}
      {kitchen && (
        <>
          <p className="cfg-label">Sul piano, sopra questa colonna</p>
          <div className="cfg-starts" role="radiogroup" aria-label="Sul piano">
            {([[undefined, 'Niente'], ['sink', 'Lavello'], ['hob', 'Piano cottura']] as const).map(([k, l]) => (
              <button key={l} role="radio" aria-checked={cols[sel.col].on === k} onClick={() => onChange(setOn(cols, sel.col, k))} data-testid={`cfg-on-${k ?? 'none'}`}>
                {l}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="cab-acts">
        <button className="btn small" disabled={!canSplit(ch)} onClick={() => onChange(splitCell(cols, sel))} data-testid="cfg-split">
          Dividi il vano
        </button>
        <button className="btn small" disabled={cols[sel.col].cells.length < 2} onClick={() => onChange(mergeCell(cols, sel))} data-testid="cfg-merge">
          Unisci {sel.cell < cols[sel.col].cells.length - 1 ? 'a quello sotto' : 'a quello sopra'}
        </button>
        <button
          className="btn small"
          disabled={!canAddColumn(cols, inW)}
          onClick={() => {
            onChange(addColumn(cols, sel.col));
            setAt({ col: sel.col + 1, cell: sel.cell });
          }}
          data-testid="cfg-addcol"
        >
          Aggiungi colonna
        </button>
        <button className="btn small" disabled={cols.length < 2} onClick={() => onChange(removeColumn(cols, sel.col))} data-testid="cfg-delcol">
          Togli colonna
        </button>
      </div>
      {cols.length > 1 && slider({ id: 'cell-w', label: 'Larghezza della colonna', value: Math.round(cw), min: 24, max: Math.max(25, Math.floor(inW - 24 * (cols.length - 1))), onChange: (n) => onChange(columnWidth(cols, sel.col, n, inW)) })}
      {cols[sel.col].cells.length > 1 && slider({ id: 'cell-h', label: 'Altezza del vano', value: Math.round(ch), min: 12, max: Math.max(13, Math.floor(inH - 12 * (cols[sel.col].cells.length - 1))), onChange: (n) => onChange(cellHeight(cols, sel, n, inH)) })}
    </div>
  );
}
