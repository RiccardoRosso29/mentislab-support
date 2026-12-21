import type { CabCell, CabColumn, DoorStyle } from '../model/types';
import type { Cabinet, MaterialKey } from './spec';
import type { Dims, Piece } from './build';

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
  return { x0: -m.w / 2 + over + s.side, x1: m.w / 2 - over - s.side, z0: s.baseH + s.side, z1: m.h - topT };
}

const BOOKS: string[] = ['#8f9a77', '#b5714d', '#d9cdb8', '#3f5873', '#f0ece4', '#8a3f35', '#56695a', '#c9a98a', '#2f3a4a', '#d9a441'];

export function cabinet(s: Cabinet, m: Dims, body: MaterialKey, front: MaterialKey, detail: MaterialKey): Piece[] {
  const { w, d, h } = m;
  const out: Piece[] = [];
  const t = s.side;
  const over = s.top?.over ?? 0;
  const topT = s.top?.t ?? t;
  // le maniglie sporgono, ma dentro la profondità dichiarata: la scocca è più corta di altrettanto
  const hasFronts = !!s.sliding || s.cols.some((c) => c.cells.some((q) => q.k !== 'open'));
  const hd = hasFronts && !s.sliding ? Math.max(0, (s.handle === 'bar' ? 3 : s.handle === 'knob' ? 2.6 : 0) - over) : 0;
  const back = -d / 2;
  const face = d / 2 - over - hd; // filo anteriore della scocca
  const cd = face - back;
  const cy = back + cd / 2;
  const L = -w / 2 + over;
  const R = w / 2 - over;
  const bz = s.baseH;
  const topZ = h - topT;
  const { x0, x1, z0, z1 } = inside(s, m);

  // ---- scocca ----
  for (const x of [L + t / 2, R - t / 2]) out.push(P('box', x, cy, bz, t, cd, (s.top ? topZ : h) - bz, body, { grain: 'z' }));
  if (s.top) out.push(P('slab', 0, hd ? -hd / 2 : 0, topZ, w, d - hd, topT, s.top.mat ?? body, { rc: 0.4, r: Math.min(0.5, topT * 0.2), grain: 'x' }));
  else out.push(P('box', 0, cy, topZ, w - 2 * t, cd, topT, body, { grain: 'x' }));
  out.push(P('box', 0, cy, bz, x1 - x0, cd, t, body, { grain: 'x' }));
  if (s.back) out.push(P('box', 0, back + 0.6, z0, x1 - x0, 0.8, z1 - z0, body, { grain: 'z' }));

  const boxes = cellBoxes(s, m);
  const kind = (i: number, j: number): CabCell | undefined => s.cols[i]?.cells[j];
  const inner = face - REC - T - 0.15; // filo dei divisori dietro ai frontali
  const depthIn = inner - (back + (s.back ? 1 : 0));
  const yIn = inner - depthIn / 2;

  if (s.sliding) sliding(out, s, { x0, x1, z0, z1, face, front, detail, body });
  // ---- divisori verticali e orizzontali ----
  for (let i = 1; i < s.cols.length; i++) {
    const b = boxes.find((q) => q.col === i)!;
    out.push(P('box', b.x0 - t / 2, yIn, z0, t, depthIn, z1 - z0, body, { grain: 'z' }));
  }
  for (const b of boxes) {
    if (b.cell === 0) continue;
    out.push(P('box', (b.x0 + b.x1) / 2, yIn, b.z1, b.x1 - b.x0, depthIn, t, body, { grain: 'x' }));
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
      if (s.decor && sd > 16) for (let k = 0; k <= n; k++) props(out, b.x0 + 1.5, b.x1 - 1.5, b.z0 + k * (free + st), free, inner - sd / 2 - 1, sd, rnd, b.col * 3 + b.cell * 5 + k);
    }
    if (q.k === 'open' || s.sliding) continue;
    // il frontale copre metà dei divisori vicini; contro la scocca resta incassato con l'aria attorno
    const fx0 = b.col === 0 ? b.x0 + GAP / 2 : b.x0 - t / 2 + GAP / 2;
    const fx1 = b.col === s.cols.length - 1 ? b.x1 - GAP / 2 : b.x1 + t / 2 - GAP / 2;
    const fz0 = b.cell === col.cells.length - 1 ? b.z0 + GAP / 2 : b.z0 - t / 2 + GAP / 2;
    const fz1 = b.cell === 0 ? b.z1 - GAP / 2 : b.z1 + t / 2 - GAP / 2;
    const ctx = { front, detail, face: face - REC, handle: s.handle, hd: Math.max(hd, s.handle === 'bar' ? 3 : 2.6) };
    if (q.k === 'drawers' || q.k === 'flap') {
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

  feet(out, s, { L, R, back, face, body, detail });
  return out;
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
    const mat: MaterialKey = st === 'rattan' ? 'rattan' : st === 'glass' ? 'vetro' : front;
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

function feet(out: Piece[], s: Cabinet, c: { L: number; R: number; back: number; face: number; body: MaterialKey; detail: MaterialKey }) {
  const h = s.baseH;
  if (h <= 0 || s.base === 'hidden') return;
  const w = c.R - c.L;
  const d = c.face - c.back;
  const cx = (c.L + c.R) / 2;
  const cy = (c.back + c.face) / 2;
  if (s.base === 'plinth') {
    out.push(P('box', cx, cy - 1.5, 0, w - 1, d - 4, h, c.body, { grain: 'x' }));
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

/** qualche libro e un oggetto per ripiano: bastano a dare la scala, restano sempre gli stessi */
function props(out: Piece[], x0: number, x1: number, z: number, free: number, y: number, depth: number, rnd: () => number, k: number) {
  const W = x1 - x0;
  if (free < 16 || W < 16) return;
  const pick = k % 4;
  const bookH = Math.min(26, free - 4);
  const bd = Math.min(17, depth - 4);
  let x = x0 + 0.5;
  if (pick !== 2) {
    // fila di libri accostati, da un lato o dall'altro
    const n = Math.min(9, Math.floor((W * (0.3 + rnd() * 0.25)) / 3));
    const flip = k % 2 === 1;
    for (let i = 0; i < n; i++) {
      const bw = 1.8 + rnd() * 2.2;
      const bh = bookH * (0.72 + rnd() * 0.28);
      const c = BOOKS[Math.floor(rnd() * BOOKS.length)];
      out.push(P('rbox', flip ? x1 - (x - x0) - bw / 2 : x + bw / 2, y, z, bw - 0.1, bd * (0.8 + rnd() * 0.2), bh, 'similpelle-bianca', { r: 0.25, tint: c }));
      x += bw;
    }
    x += 3;
    if (x > x1 - 14) return;
    const cx = flip ? x1 - (x - x0) - (x1 - x) / 2 : (x + x1) / 2;
    object(out, cx, y, z, Math.min(free - 3, 24), Math.min(x1 - x, depth - 3, 16), k);
  } else object(out, x0 + W * (0.35 + rnd() * 0.3), y, z, Math.min(free - 3, 22), Math.min(W * 0.6, depth - 3, 18), k);
}

function object(out: Piece[], x: number, y: number, z: number, h: number, w: number, k: number) {
  if (h < 8 || w < 6) return;
  const v = Math.floor(k / 2) % 3;
  if (v === 0) out.push(P('lathe', x, y, z, w * 0.8, w * 0.8, h, 'ceramica', { prof: [0.55, 0.9, 1, 0.85, 0.5, 0.36, 0.42], open: true, tint: '#e8ded0' }));
  else if (v === 1) out.push(P('lathe', x, y, z, w, w, Math.min(h, 8), 'terracotta', { prof: [0.45, 0.8, 1], open: true }));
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
