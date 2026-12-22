import type { CabCell, CabColumn, DoorStyle } from '../model/types';
import type { Cabinet, MaterialKey } from './spec';
import type { Dims, Piece } from './build';
import { dial, pipe, plate } from './craft/kit';
import { craftPieces } from './craft';

/**
 * Mobile componibile: una scocca, colonne di larghezza libera e in ogni colonna i vani che si vogliono
 * (a giorno, anta, vetrina, cassetti, ribalte). È lo stesso mobile per armadio, madia, libreria, mobile TV,
 * cassettiera, comodino, scarpiera e cucina: cambiano solo i vani e la base.
 *
 * Costruito come un mobile vero: fianchi e cielo a tutta profondità, ante e cassetti incassati a filo con 3 mm
 * di aria, divisori arretrati dietro le ante, gola o maniglie dentro l'ingombro dichiarato.
 */

const GAP = 0.3;
const T = 1.9;
/** ombra dentro le gole */
const DARK = '#3b3631';
/** frontale arretrato rispetto al filo della scocca */
const REC = 0.15;

const P = (shape: Piece['shape'], x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey, extra: Partial<Piece> = {}): Piece => ({ x, y, z, w, d, h, mat, shape, ...extra });

export type CellBox = { col: number; cell: number; x0: number; x1: number; z0: number; z1: number };

/** quote dei vani, in cm (x dal centro, z da terra): le usa il disegno e il pannello dei vani del configuratore */
export function cellBoxes(s: Cabinet, m: Dims): CellBox[] {
  const { x0, x1, z0, z1 } = inside(s, m);
  const n = s.cols.length;
  const tw = s.cols.reduce((a, c) => a + c.w, 0) || 1;
  const W = x1 - x0 - (n - 1) * s.side;
  const out: CellBox[] = [];
  let x = x0;
  s.cols.forEach((c, i) => {
    const w = (W * c.w) / tw;
    const k = c.cells.length;
    const th = c.cells.reduce((a, q) => a + q.h, 0) || 1;
    const H = z1 - z0 - (k - 1) * s.side;
    let z = z1;
    c.cells.forEach((q, j) => {
      const h = (H * q.h) / th;
      out.push({ col: i, cell: j, x0: x, x1: x + w, z0: z - h, z1: z });
      z -= h + s.side;
    });
    x += w + s.side;
  });
  return out;
}

function inside(s: Cabinet, m: Dims) {
  const over = s.top?.over ?? 0;
  const topT = s.top?.t ?? s.side;
  return { x0: -m.w / 2 + (s.join?.l ? 0 : over) + s.side, x1: m.w / 2 - (s.join?.r ? 0 : over) - s.side, z0: s.baseH + s.side, z1: m.h - topT };
}

/** dorsi smorzati: carta, lino, terre e qualche blu grigio, con pochi scuri */
const BOOKS: string[] = ['#efe9dd', '#e2d8c6', '#d3c5ae', '#c4ae93', '#a8927a', '#8a7462', '#9aa092', '#7b857c', '#8a97a0', '#5d6b76', '#3d4650', '#a86f55', '#e9e4da', '#d9d2c4'];

export function cabinet(s: Cabinet, m: Dims, body: MaterialKey, front: MaterialKey, detail: MaterialKey): Piece[] {
  if (s.corner) return cornerCabinet(s, m, s.corner, body, front, detail);
  const { w, d, h } = m;
  const out: Piece[] = [];
  const t = s.side;
  const over = s.top?.over ?? 0;
  const topT = s.top?.t ?? t;
  // le maniglie sporgono, ma dentro la profondità dichiarata: la scocca è più corta di altrettanto
  const hasFronts = !!s.sliding || s.cols.some((c) => c.cells.some((q) => q.k !== 'open'));
  const hd = hasFronts && !s.sliding ? Math.max(0, (s.handle === 'bar' ? 3 : s.handle === 'knob' ? 2.6 : 0) - over) : 0;
  const back = -d / 2 + (s.snack ? Math.min(s.snack, d * 0.4) : 0);
  const face = d / 2 - over - hd; // filo anteriore della scocca
  const cd = face - back;
  const cy = back + cd / 2;
  const L = -w / 2 + (s.join?.l ? 0 : over);
  const R = w / 2 - (s.join?.r ? 0 : over);
  /** colonne vuote fino a terra: sotto il piano ci sta un elettrodomestico intero */
  const hollow = (i: number) => !!s.cols[i]?.cells.some((q) => FULL.has(q.k));
  const bz = s.baseH;
  const topZ = h - topT;
  const { x0, x1, z0, z1 } = inside(s, m);

  // ---- scocca ----
  for (const x of [L + t / 2, R - t / 2]) out.push(P('box', x, cy, bz, t, cd, (s.top ? topZ : h) - bz, body, { grain: 'z' }));
  const boxes = cellBoxes(s, m);
  const sinks = s.cols.flatMap((c, i) => (c.on === 'sink' ? [sinkHole(boxes.find((b) => b.col === i)!, cy, cd)] : []));
  if (s.top) worktop(out, sinks, w, d - hd, hd ? -hd / 2 : 0, topZ, topT, s.top.mat ?? body, !!(s.join?.l || s.join?.r));
  else out.push(P('box', 0, cy, topZ, w - 2 * t, cd, topT, body, { grain: 'x' }));
  // fondo e schiena si interrompono dove c'è un elettrodomestico
  for (const [a, b] of spans(s.cols.map((_, i) => hollow(i)), boxes, x0, x1, t)) {
    out.push(P('box', (a + b) / 2, cy, bz, b - a, cd, t, body, { grain: 'x' }));
    if (s.back) out.push(P('box', (a + b) / 2, back + 0.6, z0, b - a, 0.8, z1 - z0, body, { grain: 'z' }));
  }

  const kind = (i: number, j: number): CabCell | undefined => s.cols[i]?.cells[j];
  const inner = face - REC - T - 0.15; // filo dei divisori dietro ai frontali
  const depthIn = inner - (back + (s.back ? 1 : 0));
  const yIn = inner - depthIn / 2;

  if (s.sliding) sliding(out, s, { x0, x1, z0, z1, face, front, detail, body });
  // ---- divisori verticali e orizzontali ----
  for (let i = 1; i < s.cols.length; i++) {
    const b = boxes.find((q) => q.col === i)!;
    const down = hollow(i) || hollow(i - 1);
    out.push(P('box', b.x0 - t / 2, yIn, down ? 0 : z0, t, depthIn, z1 - (down ? 0 : z0), body, { grain: 'z' }));
  }
  for (const b of boxes) {
    if (b.cell === 0) continue;
    out.push(P('box', (b.x0 + b.x1) / 2, yIn, b.z1, b.x1 - b.x0, depthIn, t, body, { grain: 'x' }));
  }

  // ---- piano attrezzato e retro dell'isola ----
  for (const k of sinks) sink(out, k, h);
  s.cols.forEach((c, i) => {
    if (c.on !== 'hob') return;
    const b = boxes.find((q) => q.col === i)!;
    hob(out, (b.x0 + b.x1) / 2, cy + 1, h, Math.min(b.x1 - b.x0 + 2, 78), Math.min(cd - 8, 52));
  });
  if (s.snack) {
    const n = s.cols.length;
    const pw = (R - L) / n;
    for (let k = 0; k < n; k++) out.push(P('rbox', L + pw * (k + 0.5), back - 0.8, bz, pw - GAP, 1.6, topZ - bz - 0.2, front, { r: 0.25, grain: 'z' }));
  }

  // ---- vani ----
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const b of boxes) {
    const q = kind(b.col, b.cell)!;
    const col = s.cols[b.col];
    const bw = b.x1 - b.x0;
    const bh = b.z1 - b.z0;
    const cx = (b.x0 + b.x1) / 2;
    // ripiani interni: dove si vedono (a giorno, vetrina)
    if ((q.k === 'open' || q.k === 'glass') && !s.sliding) {
      const n = Math.max(0, Math.min(q.n ?? 0, Math.floor(bh / 12)));
      const st = Math.min(t, 1.9);
      const sd = q.k === 'open' ? depthIn - 0.4 : depthIn - 2;
      const free = (bh - n * st) / (n + 1);
      for (let k = 1; k <= n; k++) out.push(P('box', cx, inner - (q.k === 'open' ? 0.4 : 2) - sd / 2, b.z0 + k * free + (k - 1) * st, bw, sd, st, body, { grain: 'x' }));
      if (s.decor && sd > 16) for (let k = 0; k <= n; k++) (s.decor === 'dishes' ? dishes : props)(out, b.x0 + 1.5, b.x1 - 1.5, b.z0 + k * (free + st), free, inner - sd / 2 - 1, sd, rnd, b.col * 3 + b.cell * 5 + k);
    }
    if (q.k === 'gap') continue;
    if (q.k === 'washer' || q.k === 'dryer') {
      const mw = Math.min(bw - 0.6, 62);
      const md = Math.min(cd - 1, 64);
      const mh = b.z1 - 0.8;
      for (const p of craftPieces({ family: 'craft', kind: q.k === 'washer' ? 'washing-machine' : 'dryer', opt: {} }, { w: mw, d: md, h: Math.min(mh, 88) }, { body: 'metallo-bianco', front: 'metallo-bianco', detail: 'metallo-cromo' }))
        out.push({ ...p, x: p.x + cx, y: p.y + face - md / 2 });
      continue;
    }
    if (q.k === 'open' || s.sliding) continue;
    // il frontale copre metà dei divisori vicini; contro la scocca resta incassato con l'aria attorno
    const fx0 = b.col === 0 ? b.x0 + GAP / 2 : b.x0 - t / 2 + GAP / 2;
    const fx1 = b.col === s.cols.length - 1 ? b.x1 - GAP / 2 : b.x1 + t / 2 - GAP / 2;
    const fz0 = b.cell === col.cells.length - 1 ? b.z0 + GAP / 2 : b.z0 - t / 2 + GAP / 2;
    const fz1 = b.cell === 0 ? b.z1 - GAP / 2 : b.z1 + t / 2 - GAP / 2;
    const ctx = { front, detail, face: face - REC, handle: s.handle, hd: Math.max(hd, s.handle === 'bar' ? 3 : 2.6) };
    if (q.k === 'oven' || q.k === 'dishwasher' || q.k === 'hood' || q.k === 'fridge' || q.k === 'micro') appliance(out, q.k, fx0, fx1, fz0, fz1, face - REC);
    else if (q.k === 'drawers' || q.k === 'flap') {
      const n = Math.max(1, Math.min(q.n ?? (q.k === 'flap' ? 1 : 2), Math.floor(bh / 9) || 1));
      const rh = (fz1 - fz0 + GAP) / n;
      for (let k = 0; k < n; k++) leaf(out, fx0, fx1, fz0 + k * rh, fz0 + (k + 1) * rh - GAP, drawerStyle(s.doorStyle, rh), 'h', 0, ctx);
    } else {
      const two = fx1 - fx0 > 66;
      const mid = (fx0 + fx1) / 2;
      const spans: [number, number, number][] = two ? [[fx0, mid - GAP / 2, 1], [mid + GAP / 2, fx1, -1]] : [[fx0, fx1, b.col % 2 === 0 && s.cols.length > 1 ? 1 : s.cols.length === 1 ? 1 : -1]];
      for (const [a, c, side] of spans) leaf(out, a, c, fz0, fz1, q.k === 'glass' ? 'glass' : s.doorStyle, 'v', side, ctx);
    }
  }

  feet(out, s, { L, R, back, face, body, detail, solid: spans(s.cols.map((_, i) => hollow(i)), boxes, L, R, t) });
  // i fianchi arrivano a terra accanto a un elettrodomestico
  if (hollow(0)) out.push(P('box', L + t / 2, cy, 0, t, cd, bz, body, { grain: 'z' }));
  if (hollow(s.cols.length - 1)) out.push(P('box', R - t / 2, cy, 0, t, cd, bz, body, { grain: 'z' }));
  return out;
}

const FULL = new Set<CabCell['k']>(['washer', 'dryer', 'gap']);
/** tratti pieni da a a b, saltando le colonne vuote */
function spans(hollow: boolean[], boxes: CellBox[], a: number, b: number, t: number): [number, number][] {
  if (!hollow.some(Boolean)) return [[a, b]];
  const out: [number, number][] = [];
  const n = hollow.length;
  const x = (i: number) => (i <= 0 ? a : i >= n ? b : boxes.find((q) => q.col === i)!.x0 - t / 2);
  for (let i = 0; i < n; i++) {
    if (hollow[i]) continue;
    const from = i;
    while (i + 1 < n && !hollow[i + 1]) i++;
    out.push([x(from), x(i + 1)]);
  }
  return out;
}

/**
 * Modulo ad angolo a L: due bracci profondi `leg` lungo i due muri (l'angolo è dietro a sinistra), un piano solo e
 * due ante che si aprono insieme nell'angolo interno. I capi combaciano con i moduli dritti vicini.
 */
function cornerCabinet(s: Cabinet, m: Dims, leg: number, body: MaterialKey, front: MaterialKey, detail: MaterialKey): Piece[] {
  const { w, d, h } = m;
  const t = s.side;
  const over = s.top?.over ?? 0;
  const topT = s.top?.t ?? t;
  const hd = Math.max(0, (s.handle === 'bar' ? 3 : s.handle === 'knob' ? 2.6 : 0) - over);
  const face = leg - over - hd;
  const bz = s.baseH;
  const topZ = h - topT;
  const H = topZ - bz;
  // tutto si disegna dall'angolo: u lungo il primo muro, k lungo l'altro
  const o: Piece[] = [];
  const at = (u0: number, u1: number, k0: number, k1: number, z: number, hh: number, mat: MaterialKey, grain?: Piece['grain']) =>
    u1 - u0 > 0.05 && k1 - k0 > 0.05 && o.push(P('box', (u0 + u1) / 2 - w / 2, (k0 + k1) / 2 - d / 2, z, u1 - u0, k1 - k0, hh, mat, grain ? { grain } : {}));
  const ell = (f: number, z: number, hh: number, mat: MaterialKey, inU = 0, inK = 0) => {
    at(0, w - inU, 0, f, z, hh, mat, 'x');
    at(0, f, f, d - inK, z, hh, mat, 'x');
  };
  ell(leg - hd, topZ, topT, s.top ? (s.top.mat ?? body) : body);
  ell(face, bz, t, body);
  at(0, w, 0, 0.8, bz + t, H - t, body, 'z');
  at(0, 0.8, 0.8, d, bz + t, H - t, body, 'z');
  at(w - t, w, 0.8, face, bz + t, H - t, body, 'z');
  at(0.8, face, d - t, d, bz + t, H - t, body, 'z');
  if (bz > 0 && s.base !== 'hidden') ell(face - 3.5, 0, bz, body);
  // ante: una sul primo braccio, l'altra è la stessa specchiata sulla diagonale
  const z0 = bz + t + GAP / 2;
  const z1 = topZ - GAP / 2;
  const st: DoorStyle = s.doorStyle;
  const leafs = (len: number, handle: Cabinet['handle']) => {
    const q: Piece[] = [];
    leaf(q, face + 0.3, len - t - GAP / 2, z0, z1, st, 'v', 1, { front, detail, face: face, handle, hd: 2.6 });
    return q;
  };
  for (const p of leafs(w, s.handle)) o.push({ ...p, x: p.x - w / 2, y: p.y - d / 2 });
  for (const p of leafs(d, s.handle === 'groove' ? 'groove' : 'none')) o.push({ ...p, x: p.y - w / 2, y: p.x - d / 2, w: p.d, d: p.w, ...(p.axis ? { axis: p.axis === 'y' ? 'x' : p.axis === 'x' ? 'y' : p.axis } : {}) } as Piece);
  return o;
}

const drawerStyle = (st: DoorStyle, h: number): DoorStyle => (st === 'mirror' || st === 'rattan' ? 'plain' : st === 'shaker' && h < 17 ? 'plain' : st);

type Ctx = { front: MaterialKey; detail: MaterialKey; face: number; handle: Cabinet['handle']; hd: number };

/** un frontale: pannello liscio, a listelli, a telaio, rattan, specchio o vetro, con la sua maniglia */
function leaf(out: Piece[], x0: number, x1: number, z0: number, z1: number, st: DoorStyle | 'glass', dir: 'v' | 'h', side: number, c: Ctx) {
  const { front, detail, face } = c;
  const w = x1 - x0;
  // gola: il frontale si ferma prima e dietro si vede l'ombra dove infilare le dita
  const groove = c.handle === 'groove' && st !== 'glass' && dir === 'h' ? 2.2 : 0;
  const zt = z1 - groove;
  const h = zt - z0;
  if (w < 2 || h < 2) return;
  const cx = (x0 + x1) / 2;
  const y = face - T / 2;
  if (groove) out.push(P('box', cx, face - T - 0.3, zt - 1, w, 0.6, groove + 1, 'fessura', { tint: DARK }));
  // ante a gola: scanalatura verticale lungo il bordo di apertura
  const vg = c.handle === 'groove' && st !== 'glass' && dir === 'v' ? 1.8 : 0;
  let a = x0;
  let b = x1;
  if (vg) {
    if (side > 0) b -= vg;
    else a += vg;
    out.push(P('box', side > 0 ? x1 - vg / 2 - 0.5 : x0 + vg / 2 + 0.5, face - T - 0.3, z0, vg + 1, 0.6, h, 'fessura', { tint: DARK }));
  }
  const W = b - a;
  const X = (a + b) / 2;
  const grain = 'z' as const;
  if (st === 'slats') {
    const n = Math.max(3, Math.round(W / 3.2));
    const p = W / n;
    out.push(P('box', X, face - 1.5, z0, W, 0.8, h, front, { grain }));
    for (let k = 0; k < n; k++) out.push(P('rbox', a + p * (k + 0.5), face - 0.6, z0, p * 0.62, 1.2, h, front, { r: 0.3, grain }));
  } else if (st === 'shaker' || st === 'rattan' || st === 'glass') {
    const f = Math.min(st === 'glass' ? 4 : 6, W * 0.2, h * 0.28);
    for (const x of [a + f / 2, b - f / 2]) out.push(P('box', x, y, z0, f, T, h, front, { grain }));
    for (const z of [z0, zt - f]) out.push(P('box', X, y, z, W - 2 * f, T - 0.02, f, front, { grain: 'x' }));
    const mat: MaterialKey = st === 'rattan' ? 'paglia' : st === 'glass' ? 'vetro' : front;
    out.push(P('box', X, face - (st === 'glass' ? 1 : 1.35), z0 + f, W - 2 * f, st === 'glass' ? 0.4 : 0.9, h - 2 * f, mat, { grain }));
  } else if (st === 'mirror') {
    out.push(P('box', X, face - 1.1, z0, W, 1.6, h, front, { grain }));
    out.push(P('box', X, face - 0.15, z0 + 0.4, W - 0.8, 0.3, h - 0.8, 'specchio'));
  } else out.push(P('rbox', X, y, z0, W, T, h, front, { r: 0.25, grain }));

  if (c.handle === 'none' || c.handle === 'groove') return;
  // maniglia: in orizzontale sui cassetti; sulle ante vicino al bordo che si apre, ad altezza di mano
  const zc = dir === 'h' ? z0 + h / 2 : z0 > 110 ? z0 + Math.min(14, h / 2) : zt < 95 ? zt - Math.min(14, h / 2) : Math.min(zt - 12, Math.max(z0 + 12, 102));
  const xc = dir === 'h' ? cx : side > 0 ? x1 - Math.min(4, w * 0.12) : x0 + Math.min(4, w * 0.12);
  if (c.handle === 'knob') {
    const xs = dir === 'h' && w > 75 ? [cx - w * 0.28, cx + w * 0.28] : [xc];
    for (const x of xs) {
      out.push(P('cyl', x, face + 0.7, zc - 0.6, 1.2, 1.4, 1.2, detail, { axis: 'y' }));
      out.push(P('taper', x, face + 1.95, zc - 1.5, 3, 1.3, 3, detail, { axis: 'y', taper: 0.88 }));
    }
  } else {
    const L = dir === 'h' ? Math.min(28, w * 0.45) : Math.min(24, h * 0.5);
    const box = (dx: number, dz: number, ww: number, hh: number, dd: number, yy: number) => out.push(P('rbox', xc + dx, yy, zc + dz - hh / 2, ww, dd, hh, detail, { r: 0.35 }));
    if (dir === 'h') {
      box(0, 0, L, 1, 1, face + 2.5);
      for (const k of [-1, 1]) box(k * (L / 2 - 2), 0, 0.9, 0.9, 2.2, face + 1.1);
    } else {
      box(0, 0, 1, L, 1, face + 2.5);
      for (const k of [-1, 1]) box(0, k * (L / 2 - 2), 0.9, 0.9, 2.2, face + 1.1);
    }
  }
}

type Hole = { x: number; y: number; w: number; d: number };

/** il foro del lavello nel piano: vasca singola, o larga sulle colonne grandi */
function sinkHole(b: CellBox, cy: number, cd: number): Hole {
  return { x: (b.x0 + b.x1) / 2, y: cy + 2, w: Math.max(20, Math.min(b.x1 - b.x0 - 7, 72)), d: Math.min(40, cd - 16) };
}

/** piano di lavoro: intero, o tagliato attorno alle vasche del lavello */
function worktop(out: Piece[], holes: Hole[], w: number, d: number, y: number, z: number, t: number, mat: MaterialKey, joined = false) {
  if (!holes.length) {
    // unito a un altro modulo: spigoli vivi, così il piano sembra uno solo
    if (joined) out.push(P('box', 0, y, z, w, d, t, mat, { grain: 'x' }));
    else out.push(P('slab', 0, y, z, w, d, t, mat, { rc: 0.4, r: Math.min(0.5, t * 0.2), grain: 'x' }));
    return;
  }
  let x = -w / 2;
  const full = (a: number, b: number) => b - a > 0.1 && out.push(P('box', (a + b) / 2, y, z, b - a, d, t, mat, { grain: 'x' }));
  for (const k of [...holes].sort((a, b) => a.x - b.x)) {
    full(x, k.x - k.w / 2);
    const [f, b] = [y + d / 2, y - d / 2];
    out.push(P('box', k.x, (f + k.y + k.d / 2) / 2, z, k.w, f - k.y - k.d / 2, t, mat, { grain: 'x' }), P('box', k.x, (b + k.y - k.d / 2) / 2, z, k.w, k.y - k.d / 2 - b, t, mat, { grain: 'x' }));
    x = k.x + k.w / 2;
  }
  full(x, w / 2);
}

function sink(out: Piece[], k: Hole, top: number) {
  const H = 18;
  out.push(
    P('loft', k.x, k.y, top - H + 0.2, k.w + 1.6, k.d + 1.6, H, 'inox', { extra: true, rings: [[0, 0.88, 0.86, 0, 5], [0.985, 0.95, 0.94, 0, 5], [0.985, 1, 1, 0, 5], [1, 1, 1, 0, 5], [1, 0.95, 0.93, 0, 4.5], [0.1, 0.87, 0.84, 0, 5], [0.05, 0.8, 0.76, 0, 5], [0.05, 0.05, 0.05, 0, 1]] }),
    P('cyl', k.x, k.y, top - H + 1.1, 8, 8, 0.4, 'metallo-antracite'),
  );
  // miscelatore a collo alto, dietro la vasca
  const y = k.y - k.d / 2 - 4;
  const e = { extra: true };
  out.push(P('cyl', k.x, y, top, 5, 5, 0.8, 'inox', e), P('cyl', k.x, y, top + 0.8, 3.6, 3.6, 7, 'inox', e), pipe([[k.x, y, top + 7], [k.x, y, top + 34], [k.x, y + 19, top + 34], [k.x, y + 19, top + 22]], 2.2, 'inox', 8, e), pipe([[k.x + 1, y, top + 5.5], [k.x + 8, y, top + 7.5]], 1.2, 'inox', 1, e));
}

/** piano a induzione: vetro nero appoggiato, quattro zone appena segnate e i comandi davanti */
function hob(out: Piece[], x: number, y: number, top: number, w: number, d: number) {
  const e = { extra: true };
  out.push(P('slab', x, y, top, w, d, 0.6, 'schermo', { rc: 0.8, r: 0.2, ...e }));
  const ring = (dx: number, dy: number, size: number) => {
    const dia = Math.min(size, d * 0.34);
    out.push(P('cyl', x + dx, y + dy, top + 0.6, dia, dia, 0.04, 'metallo-antracite', { tint: '#5a5d61', ...e }), P('cyl', x + dx, y + dy, top + 0.64, dia - 0.7, dia - 0.7, 0.04, 'schermo', e));
  };
  if (w > 44) {
    ring(-w * 0.24, -d * 0.2, Math.min(21, w * 0.36));
    ring(w * 0.24, -d * 0.2, Math.min(16, w * 0.3));
    ring(-w * 0.24, d * 0.19, Math.min(16, w * 0.3));
    ring(w * 0.24, d * 0.19, Math.min(19, w * 0.34));
  } else for (const s of [-1, 1]) ring(0, s * d * 0.21, w * 0.5);
  for (let i = -2; i <= 2; i++) out.push(P('box', x + i * 3.4, y + d / 2 - 2.6, top + 0.6, 1.5, 0.25, 0.05, 'biancheria', e));
}

/** elettrodomestici da incasso, a filo delle ante */
function appliance(out: Piece[], k: 'oven' | 'dishwasher' | 'hood' | 'fridge' | 'micro', x0: number, x1: number, z0: number, z1: number, face: number) {
  const w = x1 - x0;
  const h = z1 - z0;
  const x = (x0 + x1) / 2;
  if (w < 8 || h < 6) return;
  const y = face - T / 2;
  const grip = (z: number, len: number) => out.push(P('cyl', x, face + 2.3, z, len, 1.3, 1.3, 'inox', { axis: 'x', extra: true }), ...[-1, 1].map((q) => P('box', x + q * (len / 2 - 3), face + 1, z + 0.2, 1.1, 2.4, 0.9, 'inox', { extra: true })));
  if (k === 'hood') {
    // cappa a scomparsa: frontalino d'acciaio, griglia e luci sotto
    out.push(plate(x, y, z0, w, T, h, 'inox', 0.3), P('box', x, face + 0.06, z0 + 1.1, w - 5, 0.12, 0.35, 'schermo'), P('box', x, face - 16, z0 - 0.3, w - 6, 26, 0.5, 'metallo-antracite'));
    for (const q of [-1, 1]) out.push(P('cyl', x + q * w * 0.32, face - 7, z0 - 0.55, 5, 5, 0.3, 'led'));
    return;
  }
  if (k === 'fridge') {
    // frigorifero e congelatore a filo, maniglie incassate tra le due ante
    const z = z0 + h * (h > 120 ? 0.36 : 1);
    out.push(plate(x, y, z0, w, T, Math.min(h, z - z0) - 0.2, 'inox', 0.4));
    if (z < z1 - 5) out.push(plate(x, y, z + 1.8, w, T, z1 - z - 1.8, 'inox', 0.4), P('box', x, face - T - 0.2, z - 0.4, w - 0.6, 0.6, 2.4, 'fessura'), plate(x, face + 0.06, z1 - 34, w * 0.16, 0.14, 4, 'schermo', 0.4), P('box', x, face + 0.14, z1 - 32.6, w * 0.08, 0.06, 1, 'led'));
    else grip(z1 - 6, w * 0.7);
    return;
  }
  if (k === 'micro') {
    out.push(plate(x, y, z0, w, T, h, 'inox', 0.4), plate(x - w * 0.1, face + 0.1, z0 + 2, w * 0.74, 0.5, h - 4, 'schermo', 0.8), plate(x + w * 0.39, face + 0.06, z1 - 9, w * 0.14, 0.14, 4, 'schermo', 0.4), P('box', x + w * 0.39, face + 0.14, z1 - 7.4, w * 0.08, 0.06, 1, 'led'), dial(x + w * 0.39, face + 0.9, z0 + h * 0.22, 4.6, 1.8, 'inox', { extra: true }));
    return;
  }
  if (k === 'dishwasher') {
    out.push(plate(x, y, z0, w, T, h, 'inox', 0.4), P('box', x, face + 0.05, z1 - 8, w - 2, 0.12, 0.25, 'fessura'), plate(x + w * 0.26, face + 0.06, z1 - 5.6, w * 0.26, 0.14, 3, 'schermo', 0.4), P('box', x + w * 0.26, face + 0.14, z1 - 4.6, w * 0.12, 0.06, 0.8, 'led'));
    grip(z1 - 13, w * 0.74);
    return;
  }
  const bar = Math.min(9.5, h * 0.2);
  out.push(plate(x, y, z0, w, T, h, 'inox', 0.4), plate(x, face + 0.1, z0 + 2, w - 3, 0.5, h - bar - 3.4, 'schermo', 0.8), P('box', x, face + 0.05, z1 - bar - 0.7, w, 0.12, 0.3, 'fessura'));
  out.push(plate(x, face + 0.06, z1 - bar + 2, w * 0.24, 0.14, bar - 4, 'schermo', 0.4), P('box', x, face + 0.15, z1 - bar / 2 - 0.7, w * 0.12, 0.06, 1.3, 'led'));
  for (const q of [-1, 1]) out.push(dial(x + q * w * 0.32, face + 0.9, z1 - bar / 2 - 2, 4, 1.8, 'inox', { extra: true }));
  grip(z1 - bar - 6.5, w * 0.8);
}

/** ante scorrevoli: alternate su due binari, si coprono di 4 cm */
function sliding(out: Piece[], s: Cabinet, c: { x0: number; x1: number; z0: number; z1: number; face: number; front: MaterialKey; detail: MaterialKey; body: MaterialKey }) {
  const n = Math.max(2, s.sliding!);
  const lap = 4;
  const w = (c.x1 - c.x0 + lap * (n - 1)) / n;
  for (let k = 0; k < n; k++) {
    const a = c.x0 + k * (w - lap);
    const f = c.face - 0.2 - (k % 2 ? 2.4 : 0);
    leaf(out, a, a + w, c.z0 + 0.3, c.z1 - 0.3, s.doorStyle, 'v', 1, { front: c.front, detail: c.detail, face: f, handle: 'none', hd: 0 });
    // presa verticale incassata nel bordo
    out.push(P('rbox', k % 2 ? a + w - lap - 2.5 : k ? a + 2.5 : a + w - 2.5, f + 0.05, (c.z0 + c.z1) / 2 - 20, 1.4, 0.2, 40, c.detail, { r: 0.09 }));
  }
  for (const z of [c.z0, c.z1 - 0.8]) out.push(P('box', (c.x0 + c.x1) / 2, c.face - 2.4, z, c.x1 - c.x0, 4.4, 0.8, c.detail));
}

function feet(out: Piece[], s: Cabinet, c: { L: number; R: number; back: number; face: number; body: MaterialKey; detail: MaterialKey; solid?: [number, number][] }) {
  const h = s.baseH;
  if (h <= 0 || s.base === 'hidden') return;
  const w = c.R - c.L;
  const d = c.face - c.back;
  const cx = (c.L + c.R) / 2;
  const cy = (c.back + c.face) / 2;
  if (s.base === 'plinth') {
    for (const [a0, b0] of c.solid ?? [[c.L, c.R]]) {
      // contro il modulo vicino lo zoccolo continua, ai capi rientra appena
      const a = a0 === c.L && !s.join?.l ? a0 + 0.5 : a0;
      const b = b0 === c.R && !s.join?.r ? b0 - 0.5 : b0;
      out.push(P('box', (a + b) / 2, cy - 1.5, 0, b - a, d - 4, h, c.body, { grain: 'x' }));
    }
    return;
  }
  const mid = w > 150;
  if (s.base === 'metal') {
    // telaio a slitta in tubolare quadro
    const xs = [c.L + 6, c.R - 6, ...(mid ? [cx] : [])];
    const q = 2;
    for (const x of xs) {
      out.push(P('rbox', x, cy, 0, q, d - 8, q, c.detail, { r: 0.2 }));
      for (const y of [c.back + 5, c.face - 5]) out.push(P('rbox', x, y, q, q, q, h - q, c.detail, { r: 0.2 }));
    }
    for (const y of [c.back + 5, c.face - 5]) out.push(P('rbox', cx, y, h - q, w - 14, q - 0.1, q, c.detail, { r: 0.2 }));
    return;
  }
  const inset = Math.min(7, d * 0.18);
  const spots: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  if (s.base === 'block') {
    for (const [sx, sy] of spots) out.push(P('rbox', sx < 0 ? c.L + inset : c.R - inset, sy < 0 ? c.back + inset : c.face - inset, 0, 6, 6, h, c.detail, { r: 0.5, grain: 'z' }));
    if (mid) for (const y of [c.back + inset, c.face - inset]) out.push(P('rbox', cx, y, 0, 6, 6, h, c.detail, { r: 0.5, grain: 'z' }));
    return;
  }
  // piedini conici divaricati, con la traversa che li tiene
  const lean = Math.min(4, h * 0.16);
  const r = 1.4;
  for (const [sx, sy] of spots) {
    const fx = sx < 0 ? c.L + inset - lean + 1 : c.R - inset + lean - 1;
    const fy = sy < 0 ? c.back + inset - lean + 1 : c.face - inset + lean - 1;
    out.push(P('strut', fx - (sx * lean) / 2, fy - (sy * lean) / 2, 0, lean + 2 * r * 1.35, lean + 2 * r * 1.35, h, c.detail, { r, taper: 1.7, lean: [-sx * lean, -sy * lean] }));
  }
  if (mid) for (const y of [c.back + inset, c.face - inset]) out.push(P('strut', cx, y, 0, 4.6, 4.6, h, c.detail, { r, taper: 1.6, lean: [0, 0] }));
}

/** un ripiano come in una casa vera: libri accostati con l'ultimo che si appoggia, pile coricate, ceste, vasi. Sempre gli stessi */
function props(out: Piece[], x0: number, x1: number, z: number, free: number, y: number, depth: number, rnd: () => number, k: number) {
  const W = x1 - x0;
  if (free < 16 || W < 16) return;
  const pick = (k * 5 + 1) % 7;
  const bd = Math.min(18, depth - 3);
  const front = y + depth / 2 - bd / 2 - 1.5;
  const flip = k % 2 === 1;
  const at = (x: number) => (flip ? x0 + x1 - x : x);
  const tone = () => BOOKS[Math.floor(rnd() * BOOKS.length)];
  // cesta intrecciata: occupa il ripiano basso o quello alto
  if (pick === 3 && free > 20 && depth > 20 && W < 110) {
    const n = W > 62 ? 2 : 1;
    const bw = Math.min(40, W / n - 3);
    for (let i = 0; i < n; i++) {
      const cx = x0 + (W * (i + 0.5)) / n;
      const bh = Math.min(22, free - 5);
      out.push(P('rbox', cx, y, z, bw, depth - 4, bh, 'intreccio', { r: 1.6 }), P('box', cx, y, z + bh - 0.6, bw - 3, depth - 7, 0.7, 'fessura', { tint: '#4a3d30' }));
    }
    return;
  }
  // pila coricata, con un oggetto sopra
  if (pick === 5) {
    const bw = Math.min(26, W * 0.55);
    const n = Math.min(4, Math.floor((free - 8) / 3.4));
    let hz = z;
    for (let i = 0; i < n; i++) {
      const t = 2 + rnd() * 1.5;
      out.push(P('rbox', at(x0 + 2 + bw / 2 + rnd() * 1.5), front, hz, bw - rnd() * 4, bd - 1, t, 'similpelle-bianca', { r: 0.25, tint: tone() }));
      hz += t;
    }
    object(out, at(x0 + 2 + bw / 2), front, hz, Math.min(free - (hz - z) - 3, 12), Math.min(12, bd - 3), k + 2);
    if (W - bw > 22) object(out, at(x1 - (W - bw) / 2 + 3), y, z, Math.min(free - 3, 26), Math.min(W - bw - 8, depth - 4, 17), k);
    return;
  }
  if (pick === 6) return object(out, x0 + W * (0.4 + rnd() * 0.2), y, z, Math.min(free - 3, 24), Math.min(W * 0.55, depth - 3, 18), k);
  // fila di libri: gruppi della stessa collana, poi uno che si appoggia
  const fill = W * (pick === 0 ? 0.82 : 0.42 + rnd() * 0.22);
  const top = Math.min(27, free - 3);
  let x = x0 + 0.4;
  let left = 0;
  let c = '';
  let bh = 0;
  let bw = 0;
  while (x - x0 < fill - 4) {
    if (!left) {
      left = 1 + Math.floor(rnd() * 3.4);
      c = tone();
      bh = top * (0.7 + rnd() * 0.3);
      bw = 1.7 + rnd() * 2;
    }
    left--;
    out.push(P('rbox', at(x + bw / 2), front, z, bw - 0.08, bd * 0.94, bh, 'similpelle-bianca', { r: 0.22, tint: c }));
    x += bw;
  }
  const lh = top * 0.78;
  if (x1 - x > lh * 0.32 + 5) {
    out.push(P('rbox', at(x + lh * 0.24 + 1.3), front, z + 0.1, 2.1, bd * 0.9, lh, 'similpelle-bianca', { r: 0.22, tint: tone(), tilt: 13, tiltDir: flip ? 90 : 270 }));
    x += lh * 0.24 + 5;
  }
  if (x1 - x > 14) object(out, at((x + x1) / 2 + 1), y, z, Math.min(free - 3, 24), Math.min(x1 - x - 3, depth - 3, 16), k);
}

/** stoviglie: una pila di piatti con le ciotole e una fila di bicchieri */
function dishes(out: Piece[], x0: number, x1: number, z: number, free: number, y: number, depth: number, rnd: () => number, k: number) {
  const W = x1 - x0;
  if (free < 12 || W < 20) return;
  const dia = Math.min(24, depth - 2, W * 0.5);
  const flip = k % 2 === 1;
  const at = (x: number) => (flip ? x0 + x1 - x : x);
  const px = at(x0 + dia / 2 + 1);
  const n = 3 + Math.floor(rnd() * 3);
  const tone = ['#f1ede5', '#dcd3c4', '#a9b3a6'][k % 3];
  for (let i = 0; i < n; i++) out.push(P('lathe', px, y, z + i * 1.3, dia, dia, 1.8, 'ceramica', { prof: [0.55, 0.62, 0.96, 1], open: true, tint: tone }));
  if (free > 18) for (let i = 0; i < 2; i++) out.push(P('lathe', px, y, z + n * 1.3 + 1 + i * 2, dia * 0.62, dia * 0.62, 5.5, 'ceramica', { prof: [0.5, 0.82, 0.97, 1], open: true, tint: '#efe9dd' }));
  const m = Math.floor((W - dia - 3) / 8.5);
  for (let i = 0; i < m; i++) out.push(P('lathe', at(x0 + dia + 6 + i * 8.5), y + (i % 2 ? 2 : -2), z, 7, 7, Math.min(11, free - 2), 'vetro', { prof: [0.8, 0.86, 0.94, 1], open: true }));
}

function object(out: Piece[], x: number, y: number, z: number, h: number, w: number, k: number) {
  if (h < 8 || w < 6) return;
  const v = Math.floor(k / 2) % 3;
  if (v === 0) out.push(P('lathe', x, y, z, w * 0.8, w * 0.8, h, 'ceramica', { prof: [0.55, 0.9, 1, 0.85, 0.5, 0.36, 0.42], open: true, tint: '#e8ded0' }));
  else if (v === 1) out.push(P('lathe', x, y, z, w, w, Math.min(h, 8), 'terracotta', { prof: [0.45, 0.8, 1], open: true, tint: '#a98468' }));
  else {
    const p = Math.min(h * 0.45, 10);
    out.push(P('lathe', x, y, z, w * 0.62, w * 0.62, p, 'ceramica', { prof: [0.8, 0.92, 1], open: true, tint: '#8f9a77' }));
    out.push(P('leaves', x, y, z + p * 0.8, w, w, h - p * 0.8, 'foglie', { leaf: 'broad', seed: k + 3 }));
  }
}

// ---------- punti di partenza ----------

const rep = <X,>(n: number, f: (k: number) => X): X[] => Array.from({ length: Math.max(1, n) }, (_, k) => f(k));

/** i vani di partenza di ogni tipo, secondo le misure (e le scelte fatte con le versioni precedenti dell'app) */
export function defaultColumns(type: string, w: number, h: number, c: { doors?: number; rows?: number; cols?: number; shelves?: number } = {}): CabColumn[] {
  const door = (n = 1): CabCell => ({ k: 'door', h: 1, n });
  switch (type) {
    case 'wardrobe':
      return rep(c.doors ?? Math.max(2, Math.round(w / 50)), () => ({ w: 1, cells: [door()] }));
    case 'bookcase': {
      const n = c.shelves ?? Math.max(0, Math.round(h / 36) - 1);
      return rep(c.cols ?? Math.round(w / 85), () => ({ w: 1, cells: [{ k: 'open', h: 1, n }] }));
    }
    case 'tv-unit': {
      const n = c.doors ?? c.cols ?? Math.max(2, Math.round(w / 60));
      return rep(n, (k) => ({ w: 1, cells: [n % 2 && k === (n - 1) / 2 ? { k: 'open', h: 1, n: 1 } : { k: 'flap', h: 1, n: 1 }] }));
    }
    case 'dresser':
      return rep(c.cols ?? (w > 110 ? 2 : 1), () => ({ w: 1, cells: [{ k: 'drawers', h: 1, n: c.rows ?? Math.max(2, Math.min(6, Math.round((h - 8) / 20))) }] }));
    case 'drawer-unit':
    case 'nightstand':
      return [{ w: 1, cells: [{ k: 'drawers', h: 1, n: c.rows ?? (type === 'nightstand' ? 2 : 3) }] }];
    case 'shoe-cabinet':
      return rep(c.cols ?? Math.round(w / 60), () => ({ w: 1, cells: [{ k: 'flap', h: 1, n: c.rows ?? Math.max(2, Math.round(h / 45)) }] }));
    case 'kitchen-base':
    case 'kitchen-island': {
      const n = c.cols ?? Math.max(1, Math.round(w / 60));
      return rep(n, (k) => ({ w: 1, cells: k % 2 && n > 1 ? [{ k: 'drawers', h: 1, n: 3 }] : [{ k: 'drawers', h: 1, n: 1 }, { k: 'door', h: 3.6, n: 1 }] }));
    }
    case 'kitchen-wall':
      return rep(c.cols ?? Math.round(w / 60), () => ({ w: 1, cells: [door()] }));
    default: {
      // madia, archivio: ante con una colonna di cassetti in mezzo
      const n = c.doors ?? c.cols ?? Math.max(2, Math.round(w / 55));
      return rep(n, (k) => ({ w: 1, cells: [n >= 3 && k === Math.floor(n / 2) ? { k: 'drawers', h: 1, n: 3 } : door()] }));
    }
  }
}
