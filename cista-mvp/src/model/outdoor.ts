import type { Project, RailKind, Room, Vec, Wall } from './types';
import { addWall, nodeById } from './project';
import { uid } from './geometry';

/**
 * Terrazzi e balconi: stanze all'aperto. Il lato appoggiato alla casa usa la facciata che c'è già;
 * gli altri lati diventano parapetti o ringhiere alti circa 1 m (in Italia almeno 100 cm, spesso 105–110).
 */
export const RAIL_HEIGHT = 105;
export const RAIL: Record<RailKind, { label: string; hint: string; thickness: number; height: number; fence?: boolean }> = {
  parapet: { label: 'Parapetto in muratura', hint: 'Muretto pieno con copertina', thickness: 14, height: RAIL_HEIGHT },
  metal: { label: 'Ringhiera in metallo', hint: 'Montanti e corrimano', thickness: 6, height: RAIL_HEIGHT },
  glass: { label: 'Parapetto in vetro', hint: 'Lastre di vetro e corrimano', thickness: 6, height: RAIL_HEIGHT },
  wood: { label: 'Frangivista in legno', hint: 'Doghe orizzontali, 180 cm', thickness: 8, height: 180, fence: true },
  hedge: { label: 'Siepe', hint: 'Lauro o fotinia, 160 cm', thickness: 60, height: 160, fence: true },
  net: { label: 'Rete metallica', hint: 'Plastificata verde su paletti, 150 cm', thickness: 5, height: 150, fence: true },
};
/** tipi per i bordi dei terrazzi e per le recinzioni del giardino */
export const RAIL_KINDS = (Object.keys(RAIL) as RailKind[]).filter((k) => !RAIL[k].fence);
export const FENCE_KINDS = (Object.keys(RAIL) as RailKind[]).filter((k) => RAIL[k].fence || k === 'parapet' || k === 'metal');

export const isOutdoor = (r?: Pick<Room, 'outdoor'>) => !!r?.outdoor;
export const OUTDOOR_LABEL: Record<NonNullable<Room['outdoor']>, string> = { terrace: 'Terrazzo', balcony: 'Balcone', garden: 'Giardino' };

/** sotto i 2 m di profondità è un balcone, oltre un terrazzo */
export const outdoorKind = (w: number, d: number): 'terrace' | 'balcony' => (Math.min(w, d) < 200 ? 'balcony' : 'terrace');

type Side = { axis: 'x' | 'y'; at: number; from: number; to: number; out: 1 | -1 };

/** muri «pieni» della casa (non ringhiere) paralleli al lato e vicini: la loro faccia esterna */
function faceNear(p: Project, side: Side, reach: number): { at: number; cover: number } | null {
  // la facciata può essere fatta di più muri allineati (spezzati dove si innesta un tramezzo): le coperture si sommano
  const found: { at: number; cover: number }[] = [];
  for (const w of p.walls) {
    if (w.rail) continue;
    const a = nodeById(p, w.a);
    const b = nodeById(p, w.b);
    const along = side.axis === 'x' ? Math.abs(a.x - b.x) < 1 : Math.abs(a.y - b.y) < 1;
    if (!along) continue;
    const c = side.axis === 'x' ? (a.x + b.x) / 2 : (a.y + b.y) / 2;
    const s0 = side.axis === 'x' ? Math.min(a.y, b.y) : Math.min(a.x, b.x);
    const s1 = side.axis === 'x' ? Math.max(a.y, b.y) : Math.max(a.x, b.x);
    const cover = Math.min(s1, side.to) - Math.max(s0, side.from);
    if (cover < 10) continue;
    // la faccia del muro rivolta verso il terrazzo (cioè verso l'esterno del lato, dove sta la casa)
    const face = c - side.out * (w.thickness / 2);
    if (Math.abs(face - side.at) > reach) continue;
    const same = found.find((f) => Math.abs(f.at - face) < 3);
    if (same) same.cover += cover;
    else found.push({ at: face, cover });
  }
  const ok = found.filter((f) => f.cover >= 30);
  if (!ok.length) return null;
  return ok.reduce((m, f) => (Math.abs(f.at - side.at) < Math.abs(m.at - side.at) ? f : m));
}

/**
 * Aggiunge un terrazzo (o un balcone) disegnato come rettangolo da `a` a `b`.
 * I lati vicini a una facciata (entro 40 cm) si attaccano alla facciata e restano senza ringhiera.
 */
export function addTerrace(pr: Project, a: Vec, b: Vec, rail: RailKind = 'metal', name?: string): { p: Project; roomId: string } {
  let x0 = Math.min(a.x, b.x);
  let x1 = Math.max(a.x, b.x);
  let y0 = Math.min(a.y, b.y);
  let y1 = Math.max(a.y, b.y);
  // lati: sinistro, destro, alto, basso; `out` = verso fuori dal terrazzo
  const sides = (): Side[] => [
    { axis: 'x', at: x0, from: y0, to: y1, out: -1 },
    { axis: 'x', at: x1, from: y0, to: y1, out: 1 },
    { axis: 'y', at: y0, from: x0, to: x1, out: -1 },
    { axis: 'y', at: y1, from: x0, to: x1, out: 1 },
  ];
  const house = [false, false, false, false];
  sides().forEach((s, i) => {
    const f = faceNear(pr, s, 40);
    if (!f) return;
    if (i === 0) x0 = f.at;
    if (i === 1) x1 = f.at;
    if (i === 2) y0 = f.at;
    if (i === 3) y1 = f.at;
    house[i] = f.cover >= 0.7 * (s.to - s.from);
  });
  const t = RAIL[rail].thickness;
  const h = t / 2;
  // ringhiere sul bordo, rientrate di metà spessore; alle estremità che toccano la casa arrivano alla facciata
  const L = house[0] ? x0 : x0 + h;
  const R = house[1] ? x1 : x1 - h;
  const T = house[2] ? y0 : y0 + h;
  const B = house[3] ? y1 : y1 - h;
  const segs: [Vec, Vec][] = [];
  if (!house[0]) segs.push([{ x: x0 + h, y: T }, { x: x0 + h, y: B }]);
  if (!house[1]) segs.push([{ x: x1 - h, y: T }, { x: x1 - h, y: B }]);
  if (!house[2]) segs.push([{ x: L, y: y0 + h }, { x: R, y: y0 + h }]);
  if (!house[3]) segs.push([{ x: L, y: y1 - h }, { x: R, y: y1 - h }]);
  let p = pr;
  const opts: Partial<Wall> = { thickness: t, kind: 'ext', height: RAIL_HEIGHT };
  for (const [s, e] of segs) {
    const r = addWall(p, s, e, opts);
    p = { ...r.p, walls: r.p.walls.map((w) => (w.id === r.wall.id ? { ...w, rail } : w)) };
  }
  const kind = outdoorKind(x1 - x0, y1 - y0);
  const room: Room = {
    id: uid('r'),
    name: name ?? OUTDOOR_LABEL[kind],
    floor: kind === 'balcony' ? 'outdoor-tiles' : 'decking',
    outdoor: kind,
    poly: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
  };
  return { p: { ...p, rooms: [...p.rooms, room] }, roomId: room.id };
}

/** giardino: un ambiente esterno a prato, senza ringhiere (la recinzione si disegna a parte) */
export function addGarden(pr: Project, a: Vec, b: Vec, name = 'Giardino'): { p: Project; roomId: string } {
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const y1 = Math.max(a.y, b.y);
  const room: Room = {
    id: uid('r'),
    name,
    floor: 'grass',
    outdoor: 'garden',
    poly: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
  };
  return { p: { ...pr, rooms: [...pr.rooms, room] }, roomId: room.id };
}

/** tutti i tratti di recinzione collegati a questo (stessa catena di pali) */
export function fenceChain(p: Project, w: Wall): Wall[] {
  const seen = new Set([w.id]);
  const todo = [w];
  while (todo.length) {
    const c = todo.pop()!;
    for (const o of p.walls)
      if (o.rail && !seen.has(o.id) && (o.a === c.a || o.a === c.b || o.b === c.a || o.b === c.b)) {
        seen.add(o.id);
        todo.push(o);
      }
  }
  return p.walls.filter((x) => seen.has(x.id));
}

/** cambia il tipo di ringhiera a tutti i bordi di un terrazzo (quelli che toccano il suo poligono) */
export function setRail(p: Project, wallIds: string[], rail: RailKind): Project {
  const t = RAIL[rail].thickness;
  return {
    ...p,
    walls: p.walls.map((w) => {
      if (!wallIds.includes(w.id) || !w.rail) return w;
      // cambiando tra ringhiera e recinzione cambia anche l'altezza tipica
      const h = !!RAIL[w.rail].fence === !!RAIL[rail].fence ? w.height : RAIL[rail].height;
      return { ...w, rail, thickness: t, height: h };
    }),
  };
}

const distSeg = (p: Vec, a: Vec, b: Vec) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** le ringhiere che chiudono una stanza all'aperto (quelle con il punto medio sul suo bordo) */
export function railsOf(p: Project, room: Room): Wall[] {
  const poly = room.poly;
  if (!poly?.length) return [];
  return p.walls.filter((w) => {
    if (!w.rail) return false;
    const a = nodeById(p, w.a);
    const b = nodeById(p, w.b);
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    return poly.some((q, i) => distSeg(m, q, poly[(i + 1) % poly.length]) <= w.thickness);
  });
}

/** il terrazzo a cui appartiene una ringhiera */
export function roomOfRail(p: Project, w: Wall): Room | undefined {
  return p.rooms.find((r) => r.outdoor && railsOf(p, r).some((x) => x.id === w.id));
}
