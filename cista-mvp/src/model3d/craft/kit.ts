import type { Dims, Piece } from '../build';
import type { FurnitureStyle, Item } from '../../model/types';
import type { MaterialKey } from '../spec';

/** Modelli «craft»: ogni mobile dichiara materiali, opzioni e come si costruisce dentro il suo ingombro. */
export type Opts = Record<string, string | number | boolean>;
export type Mats = { body: MaterialKey; front: MaterialKey; detail: MaterialKey };
export type Ctx = Dims & Mats & { o: Opts };
type When = { when?: (o: Opts, m: Dims) => boolean };
export type OptDef = When &
  (
    | { k: string; label: string; of: Record<string, string>; def: string }
    | { k: string; label: string; count: [number, number] | ((m: Dims) => [number, number]); def: number | ((m: Dims) => number) }
    | { k: string; label: string; range: (m: Dims) => [number, number]; def: (m: Dims) => number }
    | { k: string; label: string; on: boolean }
  );
type MatDef = [label: string, options: MaterialKey[]];
export type Craft = {
  mats: { body: MaterialKey; front?: MaterialKey; detail?: MaterialKey };
  /** materiali che si possono scegliere (quelli che nel modello si vedono) */
  pick?: Partial<Record<'body' | 'front' | 'detail', MatDef | ((o: Opts) => MatDef | null)>>;
  opts: OptDef[];
  /** scelte che ogni stile porta con sé */
  styles?: Partial<Record<FurnitureStyle, Opts>>;
  make: (c: Ctx) => Piece[];
};
export type Crafts = Partial<Record<Item['type'], Craft>>;

export const P = (shape: Piece['shape'], x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey, extra: Partial<Piece> = {}): Piece => ({ x, y, z, w, d, h, mat, shape, ...extra });
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const range = (n: number) => Array.from({ length: Math.max(0, n) }, (_, k) => k);
/** n posizioni da a a b, estremi compresi */
export const spread = (n: number, a: number, b: number) => range(n).map((k) => (n === 1 ? (a + b) / 2 : a + ((b - a) * k) / (n - 1)));
export const CORNERS: [number, number][] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];
/** profilo di una sfera (tagliata di `cut` in cima e in fondo) per i pezzi torniti */
export const ball = (cut = 0.02, n = 14) => range(n + 1).map((k) => Math.max(0.04, Math.sqrt(Math.max(0, 1 - (1 - cut) ** 2 * (2 * (k / n) - 1) ** 2))));
/** cerchio per i tubi, in frazioni del riquadro */
export const circle = (n = 24): [number, number, number][] => range(n).map((k) => [Math.cos((k / n) * Math.PI * 2) / 2, 0, Math.sin((k / n) * Math.PI * 2) / 2]);
/** anello di tondino orizzontale */
export const hoop = (x: number, y: number, z: number, w: number, d: number, t: number, mat: MaterialKey, extra: Partial<Piece> = {}) => P('tube', x, y, z, w, d, t, mat, { r: t / 2, rc: 2, closed: true, pts: circle(), ...extra });
/** tondino tra due punti qualsiasi (cm) */
export function rod(a: [number, number, number], b: [number, number, number], t: number, mat: MaterialKey, extra: Partial<Piece> = {}): Piece {
  const lo = a.map((v, i) => Math.min(v, b[i]));
  const hi = a.map((v, i) => Math.max(v, b[i]));
  const s = hi.map((v, i) => v - lo[i]);
  const f = (p: number[], i: number) => (s[i] < 1e-6 ? 0 : (p[i] - lo[i]) / s[i] - 0.5);
  return P('tube', (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] - t / 2, s[0] + t, s[1] + t, s[2] + t, mat, { r: t / 2, pts: [[f(a, 0), f(a, 2), f(a, 1)], [f(b, 0), f(b, 2), f(b, 1)]], ...extra });
}
/** tondino lungo un percorso in cm (x, y, z), con i gomiti raccordati */
export function pipe(pts: [number, number, number][], t: number, mat: MaterialKey, rc = 4, extra: Partial<Piece> = {}): Piece {
  const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])));
  const hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])));
  const s = hi.map((v, i) => v - lo[i]);
  const f = (p: number[], i: number) => (s[i] < 1e-6 ? 0 : (p[i] - lo[i]) / s[i] - 0.5);
  return P('tube', (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] - t / 2, s[0] + t, s[1] + t, s[2] + t, mat, { r: t / 2, rc, pts: pts.map((p) => [f(p, 0), f(p, 2), f(p, 1)]), ...extra });
}
/** quattro gambe agli angoli: coniche divaricate, quadre o tondino */
export function legs4(w: number, d: number, h: number, kind: string, mat: MaterialKey, inset = 2, r = 1.2): Piece[] {
  const block = kind === 'block';
  const k = block ? 1 : 1.5;
  const sp = kind === 'taper' ? Math.min(4, h * 0.08) : 0;
  const R = block ? r * 1.5 : r;
  const s = R * (1 + (kind === 'taper' ? k : 1));
  return CORNERS.map(([ax, ay]) => P('strut', ax * (w / 2 - inset - s / 2 - sp / 2), ay * (d / 2 - inset - s / 2 - sp / 2), 0, sp + s, sp + s, h, mat, { r: R, taper: kind === 'taper' ? k : 1, lean: [-ax * sp, -ay * sp], square: block }));
}
/** pannello in piedi rivolto verso il fronte: angoli tondi (rc) o cima ad arco */
export const plate = (x: number, y: number, z: number, w: number, t: number, h: number, mat: MaterialKey, rc = 0.4, extra: Partial<Piece> = {}) => P('slab', x, y, z, w, t, h, mat, { axis: 'y', rc, r: Math.min(0.3, t * 0.3), ...extra });
/** disco rivolto verso il fronte */
export const dial = (x: number, y: number, z: number, dia: number, t: number, mat: MaterialKey, extra: Partial<Piece> = {}) => P('cyl', x, y, z, dia, t, dia, mat, { axis: 'y', ...extra });
/** cuscino in tessuto simulato, coricato */
export const pad = (kit: NonNullable<Piece['kit']>, x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey, extra: Partial<Piece> = {}) => P(kit === 'disc' ? 'lathe' : 'cushion', x, y, z, w, d, h, mat, { kit, r: h * 0.45, puff: 0.2, ...(kit === 'disc' ? { prof: [0.93, 1, 1, 0.97, 0.7] } : {}), ...extra });
/** cuscino in piedi appoggiato all'indietro di `tilt` gradi */
export const backPad = (kit: NonNullable<Piece['kit']>, x: number, y: number, z: number, w: number, t: number, h: number, tilt: number, mat: MaterialKey, extra: Partial<Piece> = {}) => P('cushion', x, y, z, w, t, h, mat, { kit, up: true, tilt, r: t * 0.42, puff: 0.2, ...extra });
/** listello che corre lungo la larghezza, bordi appena tondi */
export const board = (x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey, r = 0.5) => P('rbox', x, y, z, w, d, h, mat, { r, grain: 'x' });

export const WOODS: MaterialKey[] = ['rovere-chiaro', 'rovere-sonoma', 'frassino', 'noce', 'ciliegio', 'teak', 'rovere-nero', 'legno-grigio', 'laminato-bianco'];
export const METALS: MaterialKey[] = ['metallo-nero', 'metallo-cromo', 'inox', 'ottone', 'metallo-bianco', 'metallo-antracite'];
export const FABRICS: MaterialKey[] = ['tessuto-beige', 'tessuto-grigio-chiaro', 'tessuto-grigio-scuro', 'tessuto-verde', 'boucle', 'velluto-coste', 'velluto-blu', 'jacquard', 'pelle-cognac', 'similpelle-bianca'];
export const POTS: MaterialKey[] = ['terracotta', 'ceramica', 'cemento', 'metallo-nero', 'rattan', 'ottone'];
export const OUTDOOR: MaterialKey[] = ['teak', 'legno-grigio', 'metallo-antracite', 'metallo-bianco', 'rattan'];
export const OUT_FABRICS: MaterialKey[] = ['tessuto-esterno', 'tessuto-beige', 'tessuto-verde', 'tessuto-grigio-chiaro', 'tessuto-grigio-scuro', 'velluto-blu'];
export const STONES: MaterialKey[] = ['pietra', 'cemento', 'marmo', 'terracotta', 'ceramica'];
