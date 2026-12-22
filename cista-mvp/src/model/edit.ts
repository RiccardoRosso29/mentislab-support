import { carryGuests, detach, hostSnap, releaseGuests } from './hosts';
import type { Fixture, Item, Opening, Project, Vec } from './types';
import type { Sel } from './store';
import { add, localExtent, mul, obbCorners, obbOverlap, toWorld, uid, v, type Frame } from './geometry';
import { collectObstacles } from './obstacles';
import { defOf, footprintOf } from './furniture';
import { canInsert, slotUnder, snapRun, unturn } from './runs';
import { nearestWall, roomArea, roomAt, snapToWall, wallGeom, removeWall } from './project';

export const FIXTURE_DEFAULTS: Record<string, Omit<Fixture, 'id' | 'x' | 'y' | 'rot'>> = {
  pillar: { kind: 'pillar', label: 'Pilastro', w: 30, d: 30, z0: 0, z1: 260 },
  radiator: { kind: 'radiator', label: 'Termosifone', w: 80, d: 10, z0: 15, z1: 75 },
  outlet: { kind: 'outlet', label: 'Presa', w: 8, d: 2, z0: 28, z1: 36 },
  obstacle: { kind: 'obstacle', label: 'Ostacolo in alto', w: 80, d: 45, z0: 150, z1: 205 },
  closet: {
    kind: 'closet',
    label: 'Armadio a muro',
    w: 150,
    d: 60,
    z0: 0,
    z1: 240,
    frontClearance: 50,
    sections: [{ label: 'Interno', w: 140, d: 55 }],
  },
};

export const OPENING_DEFAULTS: Record<string, Pick<Opening, 'kind' | 'width' | 'height' | 'sill'>> = {
  door: { kind: 'door', width: 80, height: 210, sill: 0 },
  sliding: { kind: 'sliding', width: 80, height: 210, sill: 0 },
  gap: { kind: 'gap', width: 90, height: 210, sill: 0 },
  window: { kind: 'window', width: 120, height: 130, sill: 90 },
  'window-fixed': { kind: 'window-fixed', width: 100, height: 130, sill: 90 },
};

export function addOpeningAt(p: Project, kind: string, pt: Vec): { p: Project; id: string } | null {
  const nw = nearestWall(p, pt, 40);
  if (!nw) return null;
  const d = OPENING_DEFAULTS[kind];
  const width = Math.min(d.width, nw.g.length - 10);
  const offset = Math.min(Math.max(nw.s, width / 2 + 5), nw.g.length - width / 2 - 5);
  const o: Opening = orientOpening(p, { id: uid('o'), wallId: nw.g.wall.id, ...d, width, offset, hinge: 'end', side: nw.side });
  return { p: { ...p, openings: [...p.openings, o] }, id: o.id };
}

const PASSAGE = /disimpegno|corridoio|ingresso|passaggio|atrio/i;

/**
 * Verso e cerniera «da manuale» per una porta nuova:
 * - si apre dentro la stanza, non verso il corridoio, l'esterno o il ripostiglio (lì l'anta ingombrerebbe);
 *   fra due stanze normali si apre dentro la più piccola (bagno, camera, cucina dal soggiorno);
 * - la cerniera sta dal lato più vicino all'angolo, così aperta l'anta si appoggia al muro;
 * - la scorrevole corre verso la parte di muro più lunga, dove c'è posto.
 * Si cambia sempre con «Cerniere dall'altra parte» e «Si apre dall'altro lato».
 */
export function orientOpening(p: Project, o: Opening): Opening {
  if (o.kind !== 'door' && o.kind !== 'sliding') return o;
  const w = p.walls.find((x) => x.id === o.wallId);
  if (!w) return o;
  const g = wallGeom(p, w);
  const at = (side: 1 | -1) => {
    for (const d of [30, 60]) {
      const r = roomAt(p, add(add(g.a, mul(g.dir, o.offset)), mul(g.n, (g.half + d) * side)));
      if (r) return r;
    }
    return undefined;
  };
  const rl = at(1);
  const rr = at(-1);
  const score = (r: ReturnType<typeof at>) => {
    if (!r) return -1; // fuori casa: mai verso l'esterno
    const a = roomArea(p, r);
    if (a < 2.5 || PASSAGE.test(r.name)) return 0; // ripostigli e corridoi
    return 1000 - a; // fra due stanze: la più piccola
  };
  const side: 1 | -1 = score(rl) >= score(rr) ? 1 : -1;
  const s0 = o.offset - o.width / 2;
  const s1 = o.offset + o.width / 2;
  const nearStart = s0 <= g.length - s1;
  if (o.kind === 'sliding') return { ...o, side, hinge: nearStart ? 'end' : 'start' };
  return { ...o, side, hinge: nearStart ? 'start' : 'end' };
}

export function addFixtureAt(p: Project, kind: string, pt: Vec): { p: Project; id: string } {
  const d = FIXTURE_DEFAULTS[kind];
  let f: Fixture = { id: uid('f'), x: pt.x, y: pt.y, rot: 0, ...d, sections: d.sections?.map((s) => ({ ...s })) };
  if (kind !== 'pillar') {
    const s = snapToWall(p, f, 60);
    if (s) f = s;
  }
  return { p: { ...p, fixtures: [...p.fixtures, f] }, id: f.id };
}

/** mobili che stanno al centro della stanza: tutti gli altri, posati vicino a un muro, ci si appoggiano */
const FREESTANDING = new Set(['coffee-table', 'dining-table', 'chair', 'stool', 'office-chair', 'armchair', 'rug', 'plant', 'floor-lamp', 'pendant', 'ceiling-lamp', 'spot-track']);

export function addItem(p: Project, it: Item, reach = 30): Project {
  // lampadari e plafoniere: appesi al soffitto vero della casa
  if (defOf(it.type).ceiling && p.ceiling) it = { ...it, z: Math.max(150, p.ceiling - it.h) };
  if (FREESTANDING.has(it.type) && defOf(it.type).ceiling) return { ...p, items: [...p.items, it] };
  // il tappeto si posa dove cade, senza girarsi verso un muro
  if (it.type === 'rug') return { ...p, items: [...p.items, it] };
  const s = snapToWall(p, it, FREESTANDING.has(it.type) ? 30 : reach);
  return { ...p, items: [...p.items, s ?? it] };
}

export function deleteSel(p: Project, s: Sel): Project {
  if (!s) return p;
  switch (s.kind) {
    case 'item':
      return releaseGuests({ ...p, items: p.items.filter((i) => i.id !== s.id) }, s.id);
    case 'fixture':
      return { ...p, fixtures: p.fixtures.filter((i) => i.id !== s.id) };
    case 'opening':
      return { ...p, openings: p.openings.filter((i) => i.id !== s.id) };
    case 'wall':
      return removeWall(p, s.id);
    case 'room':
      return { ...p, rooms: p.rooms.filter((i) => i.id !== s.id) };
    case 'dim':
      return { ...p, dims: p.dims.filter((i) => i.id !== s.id) };
    default:
      return p;
  }
}

export function rotateSel(p: Project, s: Sel, by: number): Project {
  if (!s) return p;
  const r = (x: number) => (((x + by) % 360) + 360) % 360;
  if (s.kind === 'item') {
    const it = p.items.find((i) => i.id === s.id);
    if (!it) return p;
    // ruotato a mano: si sgancia da chi lo ospita; chi ospita ruota insieme ai suoi ospiti
    const next = detach({ ...it, rot: r(it.rot) });
    return carryGuests({ ...p, items: p.items.map((i) => (i.id === s.id ? next : i)) }, it, next);
  }
  if (s.kind === 'fixture') return { ...p, fixtures: p.fixtures.map((i) => (i.id === s.id ? { ...i, rot: r(i.rot) } : i)) };
  return p;
}

export function duplicateSel(p: Project, s: Sel): { p: Project; sel: Sel } {
  if (s?.kind === 'item') {
    const it = p.items.find((i) => i.id === s.id);
    if (!it) return { p, sel: s };
    const copy = { ...detach(it), id: uid('i'), x: it.x + 30, y: it.y + 30, chosen: false, buy: undefined };
    return { p: { ...p, items: [...p.items, copy] }, sel: { kind: 'item', id: copy.id } };
  }
  return { p, sel: s };
}

export type Clearance = { from: Vec; to: Vec; value: number };

/** distanze dai lati e dal fronte di un mobile fino agli ostacoli più vicini (mostrate mentre lo si trascina) */
export function clearances(p: Project, it: Item): Clearance[] {
  const F: Frame = { o: v(it.x, it.y), rot: it.rot };
  const obs = collectObstacles(p, { exclude: [it.id] }).filter((o) => o.hard && o.z0 < 100 && o.kind !== 'outlet' && o.kind !== 'door-swing');
  const out: Clearance[] = [];
  const hw = it.w / 2;
  const hd = it.d / 2;
  const dirs: { axis: 'x' | 'y'; sign: 1 | -1 }[] = [
    { axis: 'x', sign: -1 },
    { axis: 'x', sign: 1 },
    { axis: 'y', sign: 1 },
  ];
  for (const dd of dirs) {
    let best = Infinity;
    for (const o of obs) {
      const e = localExtent(F, obbCorners(o.obb));
      if (dd.axis === 'x') {
        if (Math.min(e.y1, hd) - Math.max(e.y0, -hd) <= 0.5) continue;
        const g = dd.sign > 0 ? e.x0 - hw : -hw - e.x1;
        if (g >= -0.5 && g < best) best = g;
      } else {
        if (Math.min(e.x1, hw) - Math.max(e.x0, -hw) <= 0.5) continue;
        const g = e.y0 - hd;
        if (g >= -0.5 && g < best) best = g;
      }
    }
    if (!Number.isFinite(best) || best > 400) continue;
    const g = Math.max(0, best);
    if (dd.axis === 'x') {
      const x0 = dd.sign * hw;
      out.push({ from: toWorld(F, v(x0, 0)), to: toWorld(F, v(x0 + dd.sign * g, 0)), value: g });
    } else {
      out.push({ from: toWorld(F, v(0, hd)), to: toWorld(F, v(0, hd + g)), value: g });
    }
  }
  return out;
}

const SEATS = new Set(['chair', 'office-chair', 'stool']);
const TABLES = new Set(['desk', 'dining-table']);
/** coppie che si sovrappongono per natura: sedia sotto il tavolo, TV sul mobile, tappeto sotto tutto */
export function companions(a: Item, b: Item | undefined) {
  if (!b) return false;
  if (a.on === b.id || b.on === a.id) return true;
  if (a.type === 'rug' || b.type === 'rug') return true;
  if ((SEATS.has(a.type) && TABLES.has(b.type)) || (SEATS.has(b.type) && TABLES.has(a.type))) return true;
  return (a.type === 'tv' && b.type === 'tv-unit') || (a.type === 'tv-unit' && b.type === 'tv');
}

/** mobili che urtano qualcosa di fisso o un altro mobile (bordo rosso nella pianta) */
export function collisions(p: Project): Set<string> {
  const bad = new Set<string>();
  const obs = collectObstacles(p).filter((o) => o.hard && o.kind !== 'outlet');
  for (const it of p.items) {
    const rad = (it.rot * Math.PI) / 180;
    const bodies = footprintOf(it).map((r) => ({
      cx: it.x + r.x * Math.cos(rad) - r.y * Math.sin(rad),
      cy: it.y + r.x * Math.sin(rad) + r.y * Math.cos(rad),
      w: r.w,
      d: r.d,
      rot: it.rot,
    }));
    const z0 = it.z ?? 0;
    for (const o of obs) {
      if (o.sourceId === it.id) continue;
      if (Math.min(o.z1, z0 + it.h) - Math.max(o.z0, z0) <= 1) continue;
      if (o.kind === 'door-swing' && it.fixed) continue;
      if (o.kind === 'item' || o.kind === 'overhead') {
        const other = p.items.find((x) => x.id === o.sourceId);
        if (companions(it, other)) continue;
      }
      if (bodies.some((b) => obbOverlap(b, o.obb) > 2)) {
        bad.add(it.id);
        break;
      }
    }
  }
  return bad;
}

/** posizione di un'apertura dopo il trascinamento lungo il suo muro */
export function slideOpening(p: Project, id: string, pt: Vec): Project {
  const o = p.openings.find((x) => x.id === id);
  if (!o) return p;
  const w = p.walls.find((x) => x.id === o.wallId);
  if (!w) return p;
  const g = wallGeom(p, w);
  const rel = (pt.x - g.a.x) * g.dir.x + (pt.y - g.a.y) * g.dir.y;
  const offset = Math.min(Math.max(rel, o.width / 2 + 2), g.length - o.width / 2 - 2);
  return { ...p, openings: p.openings.map((x) => (x.id === id ? { ...x, offset: Math.round(offset) } : x)) };
}

export const wallPoint = (p: Project, wallId: string, s: number) => {
  const g = wallGeom(p, p.walls.find((w) => w.id === wallId)!);
  return add(g.a, mul(g.dir, s));
};

/**
 * Aggiunge un mobile cercando un posto libero nella stanza: prima al centro (agganciato al muro più vicino),
 * poi lungo ogni parete. Serve sul telefono, dove il mobile si aggiunge dal catalogo senza toccare la pianta.
 */
/** `cost`: quanto è scomodo il punto trovato (0 = comodo); tra i posti liberi si tiene il meno scomodo */
export function addItemFree(p: Project, it: Item, poly: Vec[], cost: (q: Project) => number = () => 0): Project {
  const first = addItem(p, it, 150);
  const placed = first.items[first.items.length - 1];
  // libero e (per i mobili da parete) appoggiato a un muro: va bene così
  const onWall = FREESTANDING.has(it.type) || placed.rot !== it.rot || placed.x !== it.x || placed.y !== it.y;
  const free0 = !collisions(first).has(it.id) && onWall;
  let best = first;
  let least = free0 ? cost(first) : Infinity;
  if (!least || poly.length < 3) return first;
  const cx = poly.reduce((s, q) => s + q.x, 0) / poly.length;
  const cy = poly.reduce((s, q) => s + q.y, 0) / poly.length;
  for (const t of [0.5, 0.25, 0.75, 0.12, 0.88]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const L = Math.hypot(b.x - a.x, b.y - a.y);
      if (L < it.w) continue;
      let nx = -(b.y - a.y) / L;
      let ny = (b.x - a.x) / L;
      const mx = a.x + (b.x - a.x) * t;
      const my = a.y + (b.y - a.y) * t;
      if ((cx - mx) * nx + (cy - my) * ny < 0) [nx, ny] = [-nx, -ny];
      const off = it.d / 2 + 5;
      const cand = { ...it, x: mx + nx * off, y: my + ny * off };
      const q = addItem(p, cand, 40);
      if (collisions(q).has(it.id)) continue;
      // un lato aperto della stanza (soggiorno e cucina uniti) non è un muro: lì un mobile da parete resterebbe nel passaggio
      const leans = FREESTANDING.has(it.type) || q.items[q.items.length - 1] !== cand;
      const c = cost(q) + (leans ? 0 : 100);
      if (!c) return q;
      if (c < least) [best, least] = [q, c];
    }
  }
  return best;
}

/** esito di un aggancio: il mobile spostato e a cosa si è agganciato (per evidenziarlo mentre lo trascini) */
export type Snap = { item: Item; wall: boolean; to: string[] };

/** quanto deve avvicinarsi un mobile (cm) per agganciarsi a un vicino o a un muro: poco, così si può posare libero */
const SNAP_TOL = 10;
const WALL_TOL = 14;

const SNAP_KINDS = new Set(['item', 'fixture', 'pillar', 'radiator']);

/** mobili senza un «davanti» da lasciare libero: ci si può accostare da ogni lato */
const NO_FRONT = new Set(['coffee-table', 'dining-table', 'stool', 'plant', 'floor-lamp', 'rug', 'drying-rack']);

/**
 * Si può accostare un mobile a questo lato del vicino? `dir` è la direzione (nel mondo) dal vicino verso il mobile.
 * No se è il fronte del vicino (seduta, ante, cassetti: lì si lascia lo spazio per usarlo), e no se è un lato
 * interno di un mobile fatto di più pezzi, come il lato interno della chaise longue o il fronte del divano accanto ad essa.
 */
export function faceOpen(src: Item, part: number, dir: { x: number; y: number }): boolean {
  const rs = footprintOf(src);
  // la chaise longue non fa da appoggio: ci si accosta solo al corpo del divano (schienale e fianchi)
  if (src.type === 'sofa-chaise' && part > 0) return false;
  const r = rs[part] ?? rs[0];
  const th = (src.rot * Math.PI) / 180;
  const lx = dir.x * Math.cos(th) + dir.y * Math.sin(th);
  const ly = -dir.x * Math.sin(th) + dir.y * Math.cos(th);
  const minX = Math.min(...rs.map((q) => q.x - q.w / 2));
  const maxX = Math.max(...rs.map((q) => q.x + q.w / 2));
  const minY = Math.min(...rs.map((q) => q.y - q.d / 2));
  const maxY = Math.max(...rs.map((q) => q.y + q.d / 2));
  const near = (a: number, b: number) => Math.abs(a - b) < 1;
  if (Math.abs(ly) >= Math.abs(lx)) {
    if (ly > 0) return !NO_FRONT.has(src.type) ? false : near(r.y + r.d / 2, maxY);
    return near(r.y - r.d / 2, minY);
  }
  return lx > 0 ? near(r.x + r.w / 2, maxX) : near(r.x - r.w / 2, minX);
}

/**
 * Aggancio ai mobili e agli elementi fissi vicini (armadi a muro, cucina, pilastri…), nel riferimento del mobile:
 * - fianco a fianco: se un fianco arriva entro `tol` cm da quello di un vicino (o ci entra un po' dentro) lo accosta;
 * - poi allinea schienale o fronte a quelli del vicino a cui si è accostato;
 * - davanti/dietro: accosta il fronte allo schienale di un altro (solo se il mobile non è già contro un muro).
 * Funziona con qualsiasi rotazione, purché i due mobili siano paralleli o a 90°.
 */
export function snapToNeighbours(p: Project, it: Item, opts: { tol?: number; onWall?: boolean } = {}): Snap {
  const tol = opts.tol ?? SNAP_TOL;
  const th = (it.rot * Math.PI) / 180;
  const u = { x: Math.cos(th), y: Math.sin(th) };
  const vv = { x: -Math.sin(th), y: Math.cos(th) };
  const hw = it.w / 2;
  const hd = it.d / 2;
  const z0 = it.z ?? 0;
  // open(dir): si può accostare al lato del vicino che guarda in quella direzione (vedi faceOpen)
  // fixed: armadi a muro, cucina, pilastri (non si possono attraversare: chi ci entra un po' viene spinto fuori)
  type N = { id: string; cu: number; cv: number; ow: number; od: number; fixed: boolean; open: (dir: { x: number; y: number }) => boolean };
  const meFront = !NO_FRONT.has(it.type);
  const ns: N[] = [];
  if (it.type !== 'rug') {
    for (const o of collectObstacles(p, { exclude: [it.id] })) {
      if (!o.hard || !SNAP_KINDS.has(o.kind)) continue;
      if (Math.min(o.z1, z0 + it.h) - Math.max(o.z0, z0) <= 1) continue;
      const src = p.items.find((x) => x.id === o.sourceId);
      if (src && (src.type === 'rug' || companions(it, src))) continue;
      const rel = (((o.obb.rot - it.rot) % 180) + 180) % 180;
      const par = rel < 2 || rel > 178;
      const perp = Math.abs(rel - 90) < 2;
      if (!par && !perp) continue;
      const dx = o.obb.cx - it.x;
      const dy = o.obb.cy - it.y;
      ns.push({
        id: o.sourceId,
        cu: dx * u.x + dy * u.y,
        cv: dx * vv.x + dy * vv.y,
        ow: (par ? o.obb.w : o.obb.d) / 2,
        od: (par ? o.obb.d : o.obb.w) / 2,
        fixed: !src,
        open: (dir) => {
          if (src) return faceOpen(src, Number(o.id.split(':').pop()) || 0, dir);
          if (o.kind === 'pillar') return true;
          // cucina, armadi a muro, termosifoni: il loro fronte resta libero
          const r = (o.obb.rot * Math.PI) / 180;
          return -Math.sin(r) * dir.x + Math.cos(r) * dir.y < 0.7;
        },
      });
    }
  }
  const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);
  // 1) fianco a fianco (lungo u)
  let su: { d: number; n: N } | null = null;
  for (const n of ns) {
    if (overlap(-hd, hd, n.cv - n.od, n.cv + n.od) <= 2) continue;
    for (const side of [-1, 1]) {
      // il lato del vicino toccato guarda verso il mobile (side lungo u); i fianchi del mobile sono sempre accostabili
      if (!n.open({ x: u.x * side, y: u.y * side })) continue;
      const d = n.cu + side * (n.ow + hw);
      // solo se il fianco arriva a pochi cm da quello del vicino (fuori o appena dentro): niente salti.
      // Da un elemento fisso invece si viene spinti fuori anche se ci si entra di più (fino a un terzo).
      const inside = n.fixed && overlap(-hw, hw, n.cu - n.ow, n.cu + n.ow) > 0;
      const lim = inside ? Math.max(tol, Math.min(hw, n.ow) * 0.66) : tol;
      if (Math.abs(d) <= lim && (!su || Math.abs(d) < Math.abs(su.d))) su = { d, n };
    }
  }
  // 2) davanti/dietro (lungo v), solo lontano dai muri
  let sv: { d: number; n: N } | null = null;
  if (!opts.onWall) {
    const du = su?.d ?? 0;
    for (const n of ns) {
      if (overlap(-hw + du, hw + du, n.cu - n.ow, n.cu + n.ow) <= 2) continue;
      for (const side of [-1, 1]) {
        // side −1: il mobile sta dalla parte −v del vicino e lo tocca con il suo fronte (+v), che resta libero;
        // side +1: lo tocca con lo schienale
        if (side === -1 && meFront) continue;
        if (!n.open({ x: vv.x * side, y: vv.y * side })) continue;
        const d = n.cv + side * (n.od + hd);
        const inside = n.fixed && overlap(-hd, hd, n.cv - n.od, n.cv + n.od) > 0;
        const lim = inside ? Math.max(tol, Math.min(hd, n.od) * 0.66) : tol;
        if (Math.abs(d) <= lim && (!sv || Math.abs(d) < Math.abs(sv.d))) sv = { d, n };
      }
    }
  }
  // 3) allineamento: accostato di fianco → stesso schienale o stesso fronte (o centrato)
  let dv = sv?.d ?? 0;
  if (su && !sv && !opts.onWall) {
    const n = su.n;
    const cands = [n.cv - n.od + hd, n.cv + n.od - hd, n.cv];
    const best = cands.reduce((b, c) => (Math.abs(c) < Math.abs(b) ? c : b));
    if (Math.abs(best) <= tol) dv = best;
  }
  let du = su?.d ?? 0;
  if (sv && !su) {
    const n = sv.n;
    const cands = [n.cu - n.ow + hw, n.cu + n.ow - hw, n.cu];
    const best = cands.reduce((b, c) => (Math.abs(c) < Math.abs(b) ? c : b));
    if (Math.abs(best) <= tol) du = best;
  }
  const to = [...new Set([su?.n.id, sv?.n.id].filter((x): x is string => !!x))];
  if (!du && !dv) return { item: it, wall: !!opts.onWall, to };
  const r = (n: number) => Math.round(n * 10) / 10;
  return { item: { ...it, x: r(it.x + u.x * du + vv.x * dv), y: r(it.y + u.y * du + vv.y * dv) }, wall: !!opts.onWall, to };
}

/** compatibilità: solo il mobile agganciato */
export function snapToItems(p: Project, it: Item, tol = SNAP_TOL): Item {
  return snapToNeighbours(p, it, { tol }).item;
}

/**
 * Posizione durante il trascinamento: aggancio al muro (si gira verso la stanza), poi ai vicini.
 * Il tappeto non si aggancia a niente e non ruota: si posa dove lo lasci.
 */
export function snapDrag(p: Project, it: Item, x: number, y: number, free = false): Snap {
  const moved = { ...it, x, y };
  if (free || it.type === 'rug') return { item: moved, wall: false, to: [] };
  const walled = snapToWall(p, moved, WALL_TOL);
  return snapToNeighbours(p, walled ?? moved, { onWall: !!walled });
}

/**
 * Trascinamento completo di un mobile: prima prova ad agganciarlo a un mobile che lo ospita (TV sul mobile TV,
 * sedia al tavolo…), altrimenti muri e vicini come sempre. Chi è agganciato al mobile trascinato lo segue.
 */
export function dragTo(p: Project, id: string, x: number, y: number, free = false): { p: Project; to: string[]; wall: boolean } {
  const it = p.items.find((i) => i.id === id);
  if (!it) return { p, to: [], wall: false };
  let next: Item;
  let to: string[] = [];
  let wall = false;
  const hs = free ? null : hostSnap(p, it, x, y);
  if (hs) {
    next = hs.item;
    to = [hs.host.id];
  } else {
    // moduli della cucina: ai capi degli altri moduli e negli angoli; elettrodomestici: dentro il bancone
    const slot = !free && canInsert(it.type) ? slotUnder(p, it, x, y) : null;
    const run = free || slot ? null : snapRun(p, it, x, y);
    if (slot) {
      next = { ...it, ...slot.at, rot: slot.host.rot };
      to = [slot.host.id];
    } else if (run) {
      next = run.item;
      to = run.to;
      wall = true;
    } else {
      const sn = snapDrag(p, detach(unturn(it)), x, y, free);
      next = sn.item;
      to = sn.to;
      wall = sn.wall;
    }
  }
  const q = { ...p, items: p.items.map((i) => (i.id === id ? next : i)) };
  return { p: carryGuests(q, it, next), to, wall };
}

export function dragItemTo(p: Project, it: Item, x: number, y: number, free = false): Item {
  return snapDrag(p, it, x, y, free).item;
}
