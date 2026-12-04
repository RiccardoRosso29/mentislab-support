import { useEffect, useState } from 'react';
import { useStore } from '../model/store';
import { roomAt, wallGeom } from '../model/project';
import { DEFAULT_WALL, PAINTS, WALL_FINISHES } from '../model/finishes';
import { finishPreview } from '../model3d/walls';
import type { Project, Wall, WallFace, WallFinish } from '../model/types';

/** anteprima del rivestimento col colore scelto */
export function FinishSwatch({ id, color }: { id: WallFinish; color: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (id === 'paint') return;
    const t = setTimeout(() => setSrc(finishPreview(id, color, color.toLowerCase() === DEFAULT_WALL)), 30);
    return () => clearTimeout(t);
  }, [id, color]);
  return <span className="m-swatch-img" style={{ background: id === 'paint' ? color : src ? `url(${src}) center / cover` : color }} />;
}

/** la stanza che sta da un lato del muro (1 = verso la normale sinistra a→b) */
export function roomOnSide(p: Project, w: Wall, side: 1 | -1) {
  const g = wallGeom(p, w);
  for (const t of [0.5, 0.25, 0.75]) {
    const pt = { x: g.a.x + g.dir.x * g.length * t + g.n.x * (g.half + 4) * side, y: g.a.y + g.dir.y * g.length * t + g.n.y * (g.half + 4) * side };
    const r = roomAt(p, pt);
    if (r) return r;
  }
  return undefined;
}

/**
 * Pittura di una sola parete: si sceglie il lato (la stanza da cui la si guarda), poi colore e rivestimento.
 * Senza scelta la parete segue la stanza.
 */
export default function WallPaint({ wallId }: { wallId: string }) {
  const project = useStore((s) => s.project);
  const wallSide = useStore((s) => s.wallSide);
  const { apply, set } = useStore.getState();
  const w = project.walls.find((x) => x.id === wallId);
  if (!w) return null;
  const rl = roomOnSide(project, w, 1);
  const rr = roomOnSide(project, w, -1);
  // lato di partenza: quello toccato nel 3D, altrimenti quello che dà su una stanza
  const side: 1 | -1 = wallSide ?? (rl || !rr ? 1 : -1);
  const key = side === 1 ? 'l' : 'r';
  const room = side === 1 ? rl : rr;
  const face: WallFace = w.faces?.[key] ?? {};
  const color = face.color ?? room?.wallColor ?? DEFAULT_WALL;
  const finish = face.finish ?? room?.wallFinish ?? 'paint';
  const own = !!(face.color || face.finish);
  const setFace = (patch: WallFace | null) =>
    apply((p) => ({
      ...p,
      walls: p.walls.map((x) => {
        if (x.id !== w.id) return x;
        const faces = { ...x.faces, [key]: patch ? { ...x.faces?.[key], ...patch } : undefined };
        return { ...x, faces: faces.l || faces.r ? faces : undefined };
      }),
    }));
  const label = (r: typeof rl, s: 1 | -1) => (r ? `Lato ${r.name}` : s === 1 ? 'Lato esterno A' : 'Lato esterno B');
  return (
    <div className="wpaint" data-testid="wall-paint">
      <div className="seg wpaint-side" role="radiogroup" aria-label="Quale lato">
        {([1, -1] as const).map((s) => (
          <button key={s} role="radio" aria-pressed={side === s} aria-checked={side === s} onClick={() => set({ wallSide: s })} data-testid={`wall-side-${s === 1 ? 'l' : 'r'}`}>
            {label(s === 1 ? rl : rr, s)}
          </button>
        ))}
      </div>
      <p className="note">
        {own ? 'Questa parete ha il suo colore: il resto della stanza non cambia.' : `Ora segue ${room ? `le pareti di ${room.name}` : 'il bianco di base'}. Scegli un colore per dipingere solo questa parete.`}
      </p>
      <div className="m-paints" role="radiogroup" aria-label="Colore della parete">
        {PAINTS.map((c) => (
          <button key={c.hex} role="radio" aria-checked={own && color.toLowerCase() === c.hex.toLowerCase()} aria-label={c.name} title={c.name} style={{ background: c.hex }} onClick={() => setFace({ color: c.hex })} data-testid={`wall-paint-${c.hex.slice(1)}`} />
        ))}
        <label className="m-paint-custom" title="Scegli un altro colore">
          <input type="color" value={color} onChange={(e) => setFace({ color: e.target.value })} aria-label="Altro colore" />+
        </label>
      </div>
      <div className="m-swatches m-finishes">
        {WALL_FINISHES.map((f) => (
          <button key={f.id} className="m-swatch" aria-pressed={own && finish === f.id} onClick={() => setFace({ finish: f.id, color })} data-testid={`wall-finish-${f.id}`}>
            <FinishSwatch id={f.id} color={color} />
            <b>{f.label}</b>
          </button>
        ))}
      </div>
      {own && (
        <button className="btn small" onClick={() => setFace(null)} data-testid="wall-paint-reset">
          Torna come il resto della stanza
        </button>
      )}
    </div>
  );
}
