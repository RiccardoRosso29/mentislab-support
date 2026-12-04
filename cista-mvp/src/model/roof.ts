import type { Project, Roof, RoofCover, RoofKind, Vec } from './types';
import { uid } from './geometry';
import { nodeById } from './project';
import { allLevels, levelsOf } from './levels';

/**
 * Tetti. Un tetto copre un rettangolo (il filo esterno dei muri) e parte dalla linea di gronda alla quota `z`.
 * Le falde salgono con la pendenza data e sporgono oltre i muri di `overhang`. Sotto le falde, sui lati senza
 * falda, si chiudono i timpani (due falde) o le pareti alte (una falda).
 */
export const ROOF_KINDS: Record<RoofKind, { label: string; hint: string }> = {
  gable: { label: 'A due falde', hint: 'A capanna, con il colmo al centro' },
  hip: { label: 'A padiglione', hint: 'Quattro falde, senza timpani' },
  shed: { label: 'A una falda', hint: 'Una sola pendenza, moderno' },
  flat: { label: 'Piano', hint: 'Terrazza o copertura piana' },
};
export const ROOF_COVERS: Record<RoofCover, { label: string; hint: string; flat?: boolean; pitched?: boolean }> = {
  coppi: { label: 'Coppi', hint: 'In cotto, alla mediterranea', pitched: true },
  tegole: { label: 'Tegole portoghesi', hint: 'Laterizio rosso bruno', pitched: true },
  ardesia: { label: 'Ardesia', hint: 'Lastre grigio scuro', pitched: true },
  lamiera: { label: 'Lamiera aggraffata', hint: 'Metallo antracite', pitched: true },
  ghiaia: { label: 'Ghiaia', hint: 'Su guaina, per tetti piani', flat: true },
  verde: { label: 'Tetto verde', hint: 'Prato estensivo', flat: true },
};

/** pendenza tipica italiana: circa 30–35 % (17–19°) */
export const DEFAULT_PITCH = 18;
export const ROOF_T = 22;

type P3 = [number, number, number];
export type RoofFace = { pts: P3[]; edge: boolean[] };

/** quota della gronda sul bordo dello sporto (la falda continua oltre il muro scendendo) */
const tanOf = (r: Roof) => (r.kind === 'flat' ? 0 : Math.tan((Math.max(3, Math.min(60, r.pitch)) * Math.PI) / 180));

/**
 * Superficie superiore del tetto: falde come poligoni 3D (x, y in pianta, z quota) con il flag dei lati di gronda.
 * Per tutti i tipi la quota è E + tan · distanza dal bordo basso più vicino.
 */
export function roofFaces(r: Roof): { faces: RoofFace[]; ridgeZ: number; box: { X0: number; Y0: number; X1: number; Y1: number } } {
  const o = r.overhang;
  const X0 = r.x0 - o;
  const X1 = r.x1 + o;
  const Y0 = r.y0 - o;
  const Y1 = r.y1 + o;
  const t = tanOf(r);
  const E = r.z - o * t;
  const W = X1 - X0;
  const D = Y1 - Y0;
  const box = { X0, Y0, X1, Y1 };
  const quad = (pts: P3[], edge: boolean[]): RoofFace => ({ pts, edge });
  if (r.kind === 'flat') return { faces: [quad([[X0, Y0, r.z], [X1, Y0, r.z], [X1, Y1, r.z], [X0, Y1, r.z]], [true, true, true, true])], ridgeZ: r.z, box };
  if (r.kind === 'shed') {
    // sale dal lato basso a quello alto
    const along = r.ridge;
    const L = along === 'x' ? D : W;
    const top = E + L * t;
    const low = r.low ?? 1;
    let pts: P3[];
    if (along === 'x') pts = low > 0 ? [[X0, Y0, top], [X1, Y0, top], [X1, Y1, E], [X0, Y1, E]] : [[X0, Y0, E], [X1, Y0, E], [X1, Y1, top], [X0, Y1, top]];
    else pts = low > 0 ? [[X0, Y0, top], [X1, Y0, E], [X1, Y1, E], [X0, Y1, top]] : [[X0, Y0, E], [X1, Y0, top], [X1, Y1, top], [X0, Y1, E]];
    return { faces: [quad(pts, [true, true, true, true])], ridgeZ: top, box };
  }
  if (r.kind === 'gable') {
    if (r.ridge === 'x') {
      const Ym = (Y0 + Y1) / 2;
      const R = E + (D / 2) * t;
      return {
        faces: [quad([[X0, Y0, E], [X1, Y0, E], [X1, Ym, R], [X0, Ym, R]], [true, true, false, true]), quad([[X0, Ym, R], [X1, Ym, R], [X1, Y1, E], [X0, Y1, E]], [false, true, true, true])],
        ridgeZ: R,
        box,
      };
    }
    const Xm = (X0 + X1) / 2;
    const R = E + (W / 2) * t;
    return {
      faces: [quad([[X0, Y0, E], [Xm, Y0, R], [Xm, Y1, R], [X0, Y1, E]], [true, false, true, true]), quad([[Xm, Y0, R], [X1, Y0, E], [X1, Y1, E], [Xm, Y1, R]], [true, true, true, false])],
      ridgeZ: R,
      box,
    };
  }
  // padiglione: colmo lungo il lato lungo, falde a trapezio sui lati lunghi e a triangolo sui corti
  const h = Math.min(W, D) / 2;
  const R = E + h * t;
  if (W >= D) {
    const Ym = (Y0 + Y1) / 2;
    return {
      faces: [
        quad([[X0, Y0, E], [X1, Y0, E], [X1 - h, Ym, R], [X0 + h, Ym, R]], [true, false, false, false]),
        quad([[X1, Y1, E], [X0, Y1, E], [X0 + h, Ym, R], [X1 - h, Ym, R]], [true, false, false, false]),
        quad([[X0, Y1, E], [X0, Y0, E], [X0 + h, Ym, R]], [true, false, false]),
        quad([[X1, Y0, E], [X1, Y1, E], [X1 - h, Ym, R]], [true, false, false]),
      ],
      ridgeZ: R,
      box,
    };
  }
  const Xm = (X0 + X1) / 2;
  return {
    faces: [
      quad([[X0, Y1, E], [X0, Y0, E], [Xm, Y0 + h, R], [Xm, Y1 - h, R]], [true, false, false, false]),
      quad([[X1, Y0, E], [X1, Y1, E], [Xm, Y1 - h, R], [Xm, Y0 + h, R]], [true, false, false, false]),
      quad([[X0, Y0, E], [X1, Y0, E], [Xm, Y0 + h, R]], [true, false, false]),
      quad([[X1, Y1, E], [X0, Y1, E], [Xm, Y1 - h, R]], [true, false, false]),
    ],
    ridgeZ: R,
    box,
  };
}

/** pareti sotto le falde (timpani, pareti alte delle falde singole), sul filo esterno dei muri: poligoni verticali */
export function roofGables(r: Roof): P3[][] {
  const t = tanOf(r);
  const { x0, y0, x1, y1, z } = r;
  if (r.kind === 'gable') {
    if (r.ridge === 'x') {
      const ym = (y0 + y1) / 2;
      const R = z + ((y1 - y0) / 2) * t;
      return [x0, x1].map((x) => [[x, y0, z], [x, y1, z], [x, ym, R]] as P3[]);
    }
    const xm = (x0 + x1) / 2;
    const R = z + ((x1 - x0) / 2) * t;
    return [y0, y1].map((y) => [[x0, y, z], [x1, y, z], [xm, y, R]] as P3[]);
  }
  if (r.kind === 'shed') {
    const low = r.low ?? 1;
    if (r.ridge === 'x') {
      const top = z + (y1 - y0) * t;
      const hiY = low > 0 ? y0 : y1;
      const sides = [x0, x1].map((x) => (low > 0 ? [[x, y0, z], [x, y1, z], [x, y0, top]] : [[x, y0, z], [x, y1, z], [x, y1, top]]) as P3[]);
      return [...sides, [[x0, hiY, z], [x1, hiY, z], [x1, hiY, top], [x0, hiY, top]]];
    }
    const top = z + (x1 - x0) * t;
    const hiX = low > 0 ? x0 : x1;
    const sides = [y0, y1].map((y) => (low > 0 ? [[x0, y, z], [x1, y, z], [x0, y, top]] : [[x0, y, z], [x1, y, z], [x1, y, top]]) as P3[]);
    return [...sides, [[hiX, y0, z], [hiX, y1, z], [hiX, y1, top], [hiX, y0, top]]];
  }
  return [];
}

/** muri esterni veri (non ringhiere) di un piano, con il loro ingombro esterno */
function extBox(data: { walls: Project['walls']; nodes: Project['nodes'] }): { x0: number; y0: number; x1: number; y1: number; h: number } | null {
  const ws = data.walls.filter((w) => w.kind === 'ext' && !w.rail);
  if (!ws.length) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  let h = 0;
  for (const w of ws) {
    const a = data.nodes.find((n) => n.id === w.a);
    const b = data.nodes.find((n) => n.id === w.b);
    if (!a || !b) continue;
    const t = w.thickness / 2;
    x0 = Math.min(x0, a.x - t, b.x - t);
    x1 = Math.max(x1, a.x + t, b.x + t);
    y0 = Math.min(y0, a.y - t, b.y - t);
    y1 = Math.max(y1, a.y + t, b.y + t);
    h = Math.max(h, w.height);
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1, h } : null;
}

/** tetto sopra il piano più alto, sul suo ingombro esterno: il colmo segue il lato lungo */
export function autoRoof(p: Project, kind: RoofKind = 'gable', cover: RoofCover = 'coppi'): Project {
  const ls = allLevels(p).slice().sort((a, b) => b.level.elev - a.level.elev);
  for (const l of ls) {
    const b = extBox(l.data);
    if (!b) continue;
    const roof: Roof = {
      id: uid('roof'),
      x0: b.x0,
      y0: b.y0,
      x1: b.x1,
      y1: b.y1,
      kind,
      pitch: kind === 'flat' ? 0 : DEFAULT_PITCH,
      overhang: kind === 'flat' ? 0 : 50,
      ridge: b.x1 - b.x0 >= b.y1 - b.y0 ? 'x' : 'y',
      low: 1,
      z: l.level.elev + b.h,
      cover: kind === 'flat' && !ROOF_COVERS[cover].flat ? 'ghiaia' : cover,
      parapet: kind === 'flat' ? 40 : undefined,
    };
    return { ...p, roofs: [...(p.roofs ?? []), roof] };
  }
  return p;
}

/**
 * Tetto disegnato come rettangolo (garage, portico, corpo basso): i lati entro 40 cm dal filo esterno di un muro
 * vi si agganciano; la gronda va alla quota del muro esterno più alto sotto il tetto, sul piano attivo.
 */
export function addRoof(p: Project, a: Vec, b: Vec, kind: RoofKind = 'gable', cover: RoofCover = 'coppi'): { p: Project; id: string } {
  let x0 = Math.min(a.x, b.x);
  let x1 = Math.max(a.x, b.x);
  let y0 = Math.min(a.y, b.y);
  let y1 = Math.max(a.y, b.y);
  let h = 0;
  const snap = (v: number, faces: number[]) => {
    let best = v;
    let d = 40.0001;
    for (const f of faces)
      if (Math.abs(f - v) < d) {
        d = Math.abs(f - v);
        best = f;
      }
    return best;
  };
  // bordo sinistro/alto: faccia esterna = asse − metà spessore; destro/basso: asse + metà spessore
  const fx0: number[] = [];
  const fx1: number[] = [];
  const fy0: number[] = [];
  const fy1: number[] = [];
  for (const w of p.walls) {
    if (w.kind !== 'ext' || w.rail) continue;
    const na = nodeById(p, w.a);
    const nb = nodeById(p, w.b);
    const t = w.thickness / 2;
    if (Math.abs(na.x - nb.x) < 1) {
      fx0.push(na.x - t);
      fx1.push(na.x + t);
    }
    if (Math.abs(na.y - nb.y) < 1) {
      fy0.push(na.y - t);
      fy1.push(na.y + t);
    }
    const mx = (na.x + nb.x) / 2;
    const my = (na.y + nb.y) / 2;
    if (mx >= x0 - 40 && mx <= x1 + 40 && my >= y0 - 40 && my <= y1 + 40) h = Math.max(h, w.height);
  }
  x0 = snap(x0, fx0);
  x1 = snap(x1, fx1);
  y0 = snap(y0, fy0);
  y1 = snap(y1, fy1);
  const lv = levelsOf(p)[p.level ?? 0] ?? { elev: 0 };
  const roof: Roof = {
    id: uid('roof'),
    x0,
    y0,
    x1,
    y1,
    kind,
    pitch: kind === 'flat' ? 0 : DEFAULT_PITCH,
    overhang: kind === 'flat' ? 0 : 40,
    ridge: x1 - x0 >= y1 - y0 ? 'x' : 'y',
    low: 1,
    z: lv.elev + (h || p.ceiling),
    cover: kind === 'flat' ? 'ghiaia' : cover,
    parapet: kind === 'flat' ? 30 : undefined,
  };
  return { p: { ...p, roofs: [...(p.roofs ?? []), roof] }, id: roof.id };
}

export function updateRoof(p: Project, id: string, patch: Partial<Roof>): Project {
  return { ...p, roofs: (p.roofs ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r)) };
}
export function removeRoof(p: Project, id: string): Project {
  return { ...p, roofs: (p.roofs ?? []).filter((r) => r.id !== id) };
}
