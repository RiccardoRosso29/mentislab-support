import { useEffect, useState } from 'react';
import { useStore } from '../model/store';
import { Scene } from '../brand/Illustrations';
import { DEFAULT_WALL, PAINTS, WALL_FINISHES } from '../model/finishes';
import { finishPreview } from '../model3d/walls';
import type { Room, WallFace, WallFinish } from '../model/types';
import { faceLook, paintWall, wallRooms, type PaintScope } from '../model/wallfaces';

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

const SCOPES: { id: PaintScope; label: string }[] = [
  { id: 'wall', label: 'Solo questa parete' },
  { id: 'room', label: 'Tutta la stanza' },
  { id: 'house', label: 'Tutta la casa' },
];

/**
 * Pittura di una parete vista da una stanza: il colore si ferma dove finisce la stanza, anche se il muro continua.
 * Si sceglie poi se vale solo per questa parete, per tutta la stanza o per tutta la casa.
 */
export default function WallPaint({ wallId }: { wallId: string }) {
  const project = useStore((s) => s.project);
  const wallSide = useStore((s) => s.wallSide);
  const wallRoom = useStore((s) => s.wallRoom);
  const [scope, setScope] = useState<PaintScope>('wall');
  const { apply, set } = useStore.getState();
  const w = project.walls.find((x) => x.id === wallId);
  if (!w) return null;
  const views = wallRooms(project, w);
  // da dove la si guarda: la stanza toccata, altrimenti la prima stanza che dà sul muro
  const cur = views.find((x) => x.side === wallSide && (x.room?.id ?? null) === wallRoom) ?? views.find((x) => x.room) ?? views[0];
  if (!cur) return null;
  const room = cur.room;
  const look = faceLook(w, cur.side, room) ?? {};
  const color = look.color ?? DEFAULT_WALL;
  const finish = look.finish ?? 'paint';
  const own = !!(room ? room.wallFaces?.[w.id] : w.faces?.[cur.side === 1 ? 'l' : 'r']);
  const sc: PaintScope = !room && scope === 'room' ? 'wall' : scope;
  const paint = (patch: WallFace | null) => apply((p) => paintWall(p, w.id, cur.side, room?.id, patch, sc));
  const label = (r?: Room) => (r ? r.name : 'Esterno');
  const where = sc === 'wall' ? (room ? `solo la parete di ${room.name}` : 'solo questo lato esterno') : sc === 'room' ? `tutte le pareti di ${room?.name}` : 'tutte le stanze della casa';
  const name = PAINTS.find((c) => c.hex.toLowerCase() === color.toLowerCase())?.name ?? (color.toLowerCase() === DEFAULT_WALL ? 'Bianco di base' : 'Colore personalizzato');
  return (
    <div className="wpaint" data-testid="wall-paint">
      <div className="m-paint-hero" style={{ ['--wall' as string]: color }}>
        <Scene name="paint" />
        <div>
          <b>{name}</b>
          <span>{room ? `Parete di ${room.name}: il colore si ferma dove finisce la stanza.` : 'Lato esterno della parete.'}</span>
        </div>
      </div>
      {views.length > 1 && (
        <>
          <b className="m-finish-t">Vista da</b>
          <div className="wpaint-rooms" role="radiogroup" aria-label="Da quale stanza">
            {views.map((x) => (
              <button
                key={`${x.side}${x.room?.id ?? ''}`}
                className="chip"
                role="radio"
                aria-checked={x === cur}
                aria-pressed={x === cur}
                onClick={() => set({ wallSide: x.side, wallRoom: x.room?.id ?? null })}
                data-testid={`wall-room-${x.room?.id ?? (x.side === 1 ? 'out-l' : 'out-r')}`}
              >
                {label(x.room)}
              </button>
            ))}
          </div>
        </>
      )}
      <b className="m-finish-t">Applica a</b>
      <div className="seg wpaint-scope" role="radiogroup" aria-label="Dove applicare il colore">
        {SCOPES.map((x) => (
          <button key={x.id} role="radio" aria-pressed={sc === x.id} aria-checked={sc === x.id} disabled={x.id === 'room' && !room} onClick={() => setScope(x.id)} data-testid={`wall-scope-${x.id}`}>
            {x.label}
          </button>
        ))}
      </div>
      <p className="note">Il colore va su {where}.</p>
      <div className="m-paints" role="radiogroup" aria-label="Colore della parete">
        {PAINTS.map((c) => (
          <button key={c.hex} role="radio" aria-checked={color.toLowerCase() === c.hex.toLowerCase()} aria-label={c.name} title={c.name} style={{ background: c.hex }} onClick={() => paint({ color: c.hex })} data-testid={`wall-paint-${c.hex.slice(1)}`} />
        ))}
        <label className="m-paint-custom" title="Scegli un altro colore">
          <input type="color" value={color} onChange={(e) => paint({ color: e.target.value })} aria-label="Altro colore" />+
        </label>
      </div>
      <div className="m-swatches m-finishes">
        {WALL_FINISHES.map((f) => (
          <button key={f.id} className="m-swatch" aria-pressed={finish === f.id} onClick={() => paint({ finish: f.id, color })} data-testid={`wall-finish-${f.id}`}>
            <FinishSwatch id={f.id} color={color} />
            <b>{f.label}</b>
          </button>
        ))}
      </div>
      {own && room && (
        <button className="btn small" onClick={() => apply((p) => paintWall(p, w.id, cur.side, room.id, null, 'wall'))} data-testid="wall-paint-reset">
          Torna come il resto di {room.name}
        </button>
      )}
    </div>
  );
}
