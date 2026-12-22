import type { Piece } from '../build';
import type { MaterialKey } from '../spec';
import type { LeafKind } from '../organic';
import { backPad, circle, clamp, CORNERS, FABRICS, hoop, legs4, METALS, P, pad, pipe, plate, POTS, range, rod, spread, WOODS, type Crafts, type Ctx, type OptDef } from './kit';

/** Decorazione, piante, tessili e i mobili «singolari» (pianoforte, culla, toeletta, sedia da ufficio…). */

/** vaso: quattro forme, con bordo e terra */
export function pot(kind: string, x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey): Piece[] {
  const soil = (s: number) => P('lathe', x, y, z + h * 0.84, w * s, d * s, 1.6, 'marrone-nero', { prof: [1, 1, 0.9] });
  switch (kind) {
    case 'cylinder':
      return [P('lathe', x, y, z, w, d, h, mat, { prof: [0.96, 0.99, 1, 1], open: true }), soil(0.9)];
    case 'round':
      return [P('lathe', x, y, z, w, d, h, mat, { prof: [0.5, 0.82, 0.97, 1, 0.94, 0.82], open: true }), soil(0.8)];
    case 'stand': {
      const lh = h * 0.42;
      return [P('lathe', x, y, z + lh * 0.75, w * 0.9, d * 0.9, h - lh * 0.75, mat, { prof: [0.86, 0.97, 1, 1], open: true }), P('lathe', x, y, z + h * 0.88, w * 0.8, d * 0.8, 1.6, 'marrone-nero', { prof: [1, 1, 0.9] }), hoop(x, y, z + lh, w, d, 1.4, 'metallo-nero'), ...range(4).map((k) => rod([x + Math.cos(k * 1.571 + 0.785) * (w / 2 - 0.7), y + Math.sin(k * 1.571 + 0.785) * (d / 2 - 0.7), z + 0.7], [x + Math.cos(k * 1.571 + 0.785) * (w / 2 - 0.7), y + Math.sin(k * 1.571 + 0.785) * (d / 2 - 0.7), z + lh + 2], 1.4, 'metallo-nero'))];
    }
    default:
      return [P('lathe', x, y, z, w * 0.94, d * 0.94, h * 0.9, mat, { prof: [0.7, 0.78, 0.86, 0.94, 1], open: true }), P('lathe', x, y, z + h * 0.8, w, d, h * 0.2, mat, { prof: [0.96, 1, 1, 0.98], hollow: true }), soil(0.84)];
  }
}
const POT_OPT: OptDef = { k: 'pot', label: 'Vaso', of: { classic: 'Classico', cylinder: 'Cilindro', round: 'Tondo', stand: 'Su piedini' }, def: 'classic' };
const PLANTS: Record<string, { leaf: LeafKind; potH: number; potW: number; spread: number; tint?: string }> = {
  ficus: { leaf: 'ficus', potH: 0.24, potW: 0.62, spread: 1, tint: '#48652f' },
  monstera: { leaf: 'monstera', potH: 0.27, potW: 0.6, spread: 1, tint: '#3f6b3a' },
  kentia: { leaf: 'palm', potH: 0.24, potW: 0.6, spread: 1, tint: '#527a3c' },
  snake: { leaf: 'snake', potH: 0.32, potW: 0.78, spread: 0.72, tint: '#5f7d4a' },
  broad: { leaf: 'broad', potH: 0.27, potW: 0.58, spread: 1 },
  olive: { leaf: 'olive', potH: 0.22, potW: 0.55, spread: 1, tint: '#7d8b62' },
};
/** pianta intera nel suo vaso; l'olivo ha il fusto */
export function potted(kind: string, potKind: string, w: number, d: number, h: number, mat: MaterialKey): Piece[] {
  const q = PLANTS[kind];
  const S = Math.min(w, d);
  const ph = Math.min(kind === 'snake' ? 34 : 38, h * q.potH) * (potKind === 'stand' ? 1.25 : 1);
  const pw = Math.min(S * q.potW, ph * 1.25);
  const soilZ = ph * 0.86;
  const out = pot(potKind, 0, 0, 0, pw, pw, ph, mat);
  if (kind === 'olive') {
    const tz = h * 0.5;
    out.push(P('strut', 0.8, 0, soilZ, 6, 4.5, tz - soilZ + 12, 'legno-grigio', { r: 1.9, taper: 0.7, lean: [2.6, 0] }), P('strut', S * 0.06, 0, tz - 14, S * 0.16 + 3, 3, 30, 'legno-grigio', { r: 1.3, taper: 0.5, lean: [S * 0.16, 0] }), P('strut', -S * 0.05, 2, tz - 8, S * 0.14 + 3, 6, 26, 'legno-grigio', { r: 1.2, taper: 0.5, lean: [-S * 0.14, 4] }), P('leaves', 0, 0, tz - 4, w, d, h - tz + 4, 'foglie', { leaf: 'olive', seed: Math.round(w + h), tint: q.tint }));
  } else out.push(P('leaves', 0, 0, soilZ, w * q.spread, d * q.spread, h - soilZ, 'foglie', { leaf: q.leaf, seed: Math.round(w + d), tint: q.tint }));
  if (q.spread < 1) for (const p of out) if (p.shape !== 'leaves') p.w = p.d = p.w * 1;
  return out;
}

const RUG_MATS: MaterialKey[] = ['lana', 'boucle', 'tessuto-beige', 'tessuto-grigio-chiaro', 'tessuto-grigio-scuro', 'tessuto-verde', 'velluto-blu', 'terracotta', 'rattan'];
/** tappeto: forma, disegno e frange; i disegni restano dentro il bordo a qualunque misura */
export function rug({ w, d, h, o, body, front }: Ctx): Piece[] {
  const shape = String(o.shape);
  const fringe = o.fringe && shape === 'rect';
  const D = fringe ? d - 8 : d;
  const t = h - 0.12;
  const round = shape !== 'rect';
  const out: Piece[] = [P('slab', 0, 0, 0, w, D, round ? h - 0.12 : t, body, { rc: round ? Math.min(w, D) / 2 : 1.5, r: Math.min(0.5, h * 0.4) })];
  const line = (x: number, y: number, lw: number, ld: number, yaw = 0) => out.push(P('box', x, y, t - 0.02, lw, ld, 0.14, front, yaw ? { yaw } : {}));
  // quanto è largo il tappeto a quella profondità (per i tondi)
  const half = (y: number) => (round ? (w / 2) * Math.sqrt(Math.max(0, 1 - (y / (D / 2)) ** 2)) : w / 2);
  const m = Math.min(w, D);
  if (o.pattern === 'border') {
    const e = m * 0.05;
    if (round) out.push(P('slab', 0, 0, t - 0.04, w - 2 * e, D - 2 * e, 0.12, front, { rc: m / 2, r: 0.02 }), P('slab', 0, 0, t, w - 2 * e - 5, D - 2 * e - 5, 0.12, body, { rc: m / 2, r: 0.02 }));
    else for (const s of [-1, 1]) {
      line(0, s * (D / 2 - e), w - 2 * e + 2.4, 2.4);
      line(s * (w / 2 - e), 0, 2.4, D - 2 * e - 2.4);
      line(0, s * (D / 2 - e - 4.5), w - 2 * e - 6.6, 0.7);
      line(s * (w / 2 - e - 4.5), 0, 0.7, D - 2 * e - 9.7);
    }
  } else if (o.pattern === 'stripes') {
    const n = Math.max(3, Math.round(D / 28));
    for (const y of spread(n, -D / 2 + D / (2 * n), D / 2 - D / (2 * n))) {
      const x = half(Math.abs(y) + D / n / 5) * 2 - 6;
      if (x > 10) line(0, y, x, D / n / 2.6);
    }
  } else if (o.pattern === 'diamond') {
    // rombi berberi: due famiglie di linee oblique, tagliate sul bordo
    const e = 6;
    const [W, H] = [w - 2 * e, D - 2 * e];
    const nx = Math.max(2, Math.round(W / 42));
    const ny = Math.max(2, Math.round(H / 56));
    const [cw, ch] = [W / nx, H / ny];
    const len = Math.hypot(cw, ch) / 2;
    const ang = (Math.atan2(cw, ch) * 180) / Math.PI;
    const inside = (x: number, y: number) => !round || (x / (w / 2 - 3)) ** 2 + (y / (D / 2 - 3)) ** 2 < 1;
    for (const i of range(nx)) for (const j of range(ny)) for (const [sx, sy] of CORNERS) {
      const x = -W / 2 + cw * (i + 0.5) + (sx * cw) / 4;
      const y = -H / 2 + ch * (j + 0.5) + (sy * ch) / 4;
      if (inside(x + (sx * cw) / 4, y - (sy * ch) / 4) && inside(x - (sx * cw) / 4, y + (sy * ch) / 4)) line(x, y, 1.3, len + 0.6, sx * sy > 0 ? ang : -ang);
    }
  } else if (o.pattern === 'blocks') {
    const S = round ? 0.62 : 1;
    const [W, H] = [w * S, D * S];
    out.push(P('slab', -W * 0.2, -H * 0.18, t - 0.04, W * 0.42, H * 0.46, 0.12, front, { rc: m * 0.1, r: 0.02 }), P('slab', W * 0.16, H * 0.2, t - 0.02, W * 0.5, H * 0.36, 0.13, 'terracotta', { rc: m * 0.18, r: 0.02 }), P('slab', W * 0.22, -H * 0.26, t, W * 0.26, W * 0.26, 0.11, 'tessuto-beige', { rc: m, r: 0.02 }));
  }
  if (out.length > 1) out[0].h = t;
  else out[0].h = h;
  if (fringe) for (const s of [-1, 1]) for (const x of spread(clamp(Math.round(w / 3.4), 8, 60), -w / 2 + 1.2, w / 2 - 1.2)) out.push(P('box', x, s * (d / 2 - 2), 0, 0.9, 4, 0.35, 'materasso'));
  return out;
}
export const RUG_OPTS: OptDef[] = [
  { k: 'shape', label: 'Forma', of: { rect: 'Rettangolare', round: 'Tondo o ovale' }, def: 'rect' },
  { k: 'pattern', label: 'Disegno', of: { plain: 'Tinta unita', border: 'Bordo', stripes: 'Righe', diamond: 'Rombi', blocks: 'Forme' }, def: 'border' },
  { k: 'fringe', label: 'Frange', on: true, when: (o) => o.shape === 'rect' },
];

const FRAMES: MaterialKey[] = ['ottone', 'metallo-nero', 'metallo-cromo', ...WOODS.slice(0, 7), 'laminato-bianco'];

export const DECOR: Crafts = {
  rug: { mats: { body: 'lana', front: 'tessuto-grigio-scuro' }, pick: { body: ['Tappeto', RUG_MATS], front: (o) => (o.pattern === 'plain' ? null : ['Disegno', RUG_MATS]) }, opts: RUG_OPTS, make: rug },
  plant: {
    mats: { body: 'foglie', detail: 'terracotta' },
    pick: { detail: ['Vaso', POTS] },
    opts: [{ k: 'kind', label: 'Pianta', of: { ficus: 'Ficus', monstera: 'Monstera', kentia: 'Kentia', snake: 'Sansevieria', olive: 'Olivo', broad: 'Pothos' }, def: 'ficus' }, POT_OPT],
    styles: { scandinavo: { pot: 'stand' }, industriale: { kind: 'snake', pot: 'cylinder' }, scuro: { kind: 'monstera', pot: 'cylinder' }, naturale: { kind: 'kentia', pot: 'round' }, classico: { kind: 'kentia' } },
    make: ({ w, d, h, o, detail }) => potted(String(o.kind), String(o.pot), w, d, h, detail),
  },
  mirror: {
    mats: { body: 'ottone' },
    pick: { body: ['Cornice', FRAMES] },
    opts: [
      { k: 'shape', label: 'Forma', of: { rect: 'Rettangolare', soft: 'Angoli tondi', arch: 'Ad arco', round: 'Tondo o ovale' }, def: 'arch' },
      { k: 'frame', label: 'Cornice', range: () => [1, 8], def: () => 2 },
    ],
    styles: { classico: { shape: 'rect', frame: 6 }, industriale: { shape: 'rect' }, scandinavo: { shape: 'round' }, moderno: {} },
    make: ({ w, d, h, o, body }) => {
      const f = Math.min(Number(o.frame), w * 0.2);
      const x = (s: number): Partial<Piece> => ({ rc: o.shape === 'round' ? 999 : o.shape === 'soft' ? Math.max(0.5, Math.min(w, h) * 0.12 - s) : 0.4, arch: o.shape === 'arch' });
      return [plate(0, 0, 0, w, d, h, body, 0.4, { ...x(0), r: Math.min(1, d * 0.3) }), plate(0, d / 2 - 0.1, f, w - 2 * f, 0.5, h - 2 * f, 'specchio', 0.4, { ...x(f), r: 0.1, extra: true })];
    },
  },
  'wall-art': {
    mats: { body: 'marrone-nero', front: 'tessuto-verde' },
    pick: { body: ['Cornice', FRAMES], front: ['Colore principale', ['tessuto-verde', 'terracotta', 'velluto-blu', 'tessuto-grigio-scuro', 'tessuto-beige']] },
    opts: [
      { k: 'art', label: 'Soggetto', of: { shapes: 'Forme', sun: 'Paesaggio', leaf: 'Botanico', lines: 'Linee', arches: 'Archi' }, def: 'shapes' },
      { k: 'n', label: 'Quadri affiancati', count: (m) => [1, clamp(Math.floor(m.w / 28), 1, 4)], def: 1 },
      { k: 'mat', label: 'Passe-partout', on: true },
    ],
    make: ({ w, d, h, o, body, front }) => {
      const n = Number(o.n);
      const gap = n > 1 ? 4 : 0;
      const W = (w - gap * (n - 1)) / n;
      const f = Math.min(2.4, W * 0.06);
      const out: Piece[] = [];
      for (const [i, cx] of spread(n, -w / 2 + W / 2, w / 2 - W / 2).entries()) {
        const y = d / 2;
        for (const s of [-1, 1]) out.push(P('rbox', cx + s * (W / 2 - f / 2), 0, 0, f, d, h, body, { r: 0.3, grain: 'z' }), P('rbox', cx, 0, s < 0 ? 0 : h - f, W - 2 * f + 0.1, d - 0.05, f, body, { r: 0.3, grain: 'x' }));
        const m = o.mat ? Math.min(W, h) * 0.13 : 0;
        const [a, b] = [W - 2 * f - 2 * m, h - 2 * f - 2 * m];
        const z = f + m;
        out.push(plate(cx, y - 1.4, f - 0.2, W - 2 * f + 0.4, 0.5, h - 2 * f + 0.4, 'laminato-bianco', 0.1));
        out.push(plate(cx, y - 1.08, z, a, 0.2, b, 'materasso', 0.1, { tint: '#f0e8d9' }));
        const L = (k: number) => y - 0.96 + k * 0.07;
        const el = (x: number, zz: number, ww: number, hh: number, mat: MaterialKey, k: number, e: Partial<Piece> = {}) => out.push(plate(cx + x * a, L(k), z + zz * b, ww, 0.12, hh, mat, 0.1, { r: 0.02, ...e }));
        const S = Math.min(a, b);
        const v = i % 2 ? -1 : 1;
        if (o.art === 'sun') {
          el(0, 0, a, b * 0.42, front, 0);
          el(0, 0, a, b * 0.24, 'tessuto-grigio-scuro', 1);
          el(-v * 0.18, 0.5, S * 0.34, S * 0.34, 'terracotta', 2, { rc: 99 });
        } else if (o.art === 'leaf') {
          out.push(P('strut', cx, L(1), z + b * 0.08, 0.9, 0.12, b * 0.78, front, { r: 0.4, taper: 0.5 }));
          for (const k of range(7)) for (const s of [-1, 1]) {
            const len = S * (0.34 - k * 0.03);
            const zz = z + b * (0.2 + k * 0.1);
            out.push(P('loft', cx + s * len * 0.44, L(2 + (k % 2)), zz, len, 0.12, len * 0.42, front, { rings: [[0, 0.05, 1, 0, 2], [0.3, 0.72, 1, 0, 2], [0.55, 1, 1, 0, 2], [0.8, 0.7, 1, 0, 2], [1, 0.05, 1, 0, 2]] }));
          }
        } else if (o.art === 'lines') {
          for (const k of range(5)) out.push(pipe(range(9).map((q): [number, number, number] => [cx + (q / 8 - 0.5) * a * 0.86, L(1), z + b * (0.2 + k * 0.13) + Math.sin(q * 0.9 + k * 0.7 + i) * b * 0.05]), 0.45, k === 2 ? 'terracotta' : 'plastica-nera', 3));
          el(v * 0.2, 0.56, S * 0.24, S * 0.24, front, 0, { rc: 99 });
        } else if (o.art === 'arches') for (const k of range(4)) el(0, 0.1, a * (0.8 - k * 0.19), b * (0.78 - k * 0.17), (['terracotta', 'materasso', front, 'ottone'] as MaterialKey[])[k], k, { arch: true });
        else {
          el(-v * 0.14, 0.1, a * 0.5, b * 0.44, front, 0, { rc: S * 0.03 });
          el(v * 0.14, 0.42, S * 0.46, S * 0.46, 'terracotta', 1, { rc: 99 });
          el(v * 0.2, 0.12, a * 0.24, b * 0.24, 'ottone', 2, { arch: true });
          el(0, 0.3, a * 0.8, 0.6, 'plastica-nera', 3);
        }
      }
      return out;
    },
  },
  curtain: {
    mats: { body: 'biancheria', detail: 'metallo-nero' },
    pick: { body: ['Tessuto', ['biancheria', 'tessuto-beige', 'tessuto-grigio-chiaro', 'tessuto-grigio-scuro', 'tessuto-verde', 'velluto-blu', 'velluto-coste', 'jacquard']], detail: (o) => (o.model === 'roller' ? null : ['Bastone', [...METALS, ...WOODS.slice(0, 4)]]) },
    opts: [
      { k: 'model', label: 'Tipo', of: { open: 'Due teli aperti', closed: 'Chiusa', side: 'Un telo', roman: 'A pacchetto', roller: 'A rullo' }, def: 'open' },
      { k: 'open', label: 'Apertura', range: () => [20, 90], def: () => 55, when: (o) => ['open', 'side', 'roman', 'roller'].includes(String(o.model)) },
      { k: 'sheer', label: 'Tenda leggera dietro', on: true, when: (o) => ['open', 'side'].includes(String(o.model)) },
    ],
    styles: { industriale: { model: 'roller' }, naturale: { model: 'roman' } },
    make: ({ w, d, h, o, body, detail }) => {
      const out: Piece[] = [];
      const q = Number(o.open) / 100;
      const fold = (len: number) => Math.max(2, Math.round(len / 9));
      if (o.model === 'roman' || o.model === 'roller') {
        const drop = h * (1 - q * 0.75);
        out.push(P('rbox', 0, -d * 0.1, h - 6, w, Math.min(7, d * 0.8), 6, 'laminato-bianco', { r: 0.6 }));
        if (o.model === 'roller') out.push(P('box', 0, 0, h - drop, w - 3, 0.4, drop - 5, body), P('cyl', 0, 0, h - drop - 1.4, w - 3, 1.8, 1.8, 'inox', { axis: 'x' }));
        else {
          const n = 5;
          const pack = Math.min(4, n);
          const H = (drop - 6) / n;
          for (const k of range(n)) out.push(P('cushion', 0, 0, h - 6 - H * (k + 1), w - 2, 2.4, H + 0.6, body, { r: 1, puff: 0.3 }));
          for (const k of range(pack)) out.push(P('cushion', 0, d * 0.12 + k * 0.5, h - drop + k * 1.8, w - 2, Math.min(4, d * 0.4), 9, body, { r: 1.5, puff: 0.3 }));
        }
        out.push(P('box', w / 2 - 1, d / 2 - 0.2, 0, 0.3, 0.3, h - 4, 'materasso'), P('cyl', w / 2 - 1, 0, 0, 0.5, d, 0.5, 'materasso', { axis: 'y' }));
        return out;
      }
      const ry = o.sheer && o.model !== 'closed' ? d * 0.12 : 0;
      const D = o.sheer && o.model !== 'closed' ? d * 0.74 : d * 0.92;
      out.push(P('cyl', 0, ry, h - 4.6, w, 2.2, 2.2, detail, { axis: 'x' }), ...[-1, 1].map((s) => P('lathe', s * (w / 2 - 1.8), ry, h - 5.6, 3.6, 3.6, 4.2, detail, { prof: [0.3, 0.8, 1, 0.8, 0.3] })), ...[-1, 1].map((s) => rod([s * w * 0.42, -d / 2 + 0.4, h - 3.4], [s * w * 0.42, ry, h - 3.4], 1.2, detail)));
      const panel = (x0: number, x1: number, seed: number) => {
        const n = fold((x1 - x0) * (o.model === 'closed' ? 0.75 : 1.15));
        out.push(P('sheet', (x0 + x1) / 2, ry + (d / 2 - D / 2 - ry) * 0.6, 0, x1 - x0, D, h - 5.2, body, { folds: n, seed }));
        for (const x of spread(n, x0 + 2, x1 - 2)) out.push(P('tube', x, ry, h - 5.8, 0.4, 3.4, 4.6, detail, { r: 0.2, rc: 1, closed: true, pts: range(10).map((k) => [0, Math.sin(k * 0.628) / 2, Math.cos(k * 0.628) / 2]) }));
      };
      const E = w / 2 - 3;
      if (o.model === 'closed') {
        panel(-E, -0.4, 1);
        panel(0.4, E, 4);
      } else {
        const pw = Math.max(14, w * (1 - q) * 0.5);
        if (o.model === 'open') {
          panel(-E, -E + pw, 1);
          panel(E - pw, E, 4);
        } else panel(-E, -E + Math.max(18, w * (1 - q)), 2);
        if (o.sheer) out.push(P('sheet', 0, -d / 2 + d * 0.09, 0.6, w - 8, d * 0.14, h - 6, 'velo', { folds: Math.round(w / 7), seed: 7 }));
      }
      return out;
    },
  },
  basket: {
    mats: { body: 'rattan', detail: 'cuoio' },
    pick: { body: ['Cesto', ['rattan', 'tessuto-beige', 'tessuto-grigio-scuro', 'lana', 'metallo-nero']] },
    opts: [
      { k: 'shape', label: 'Forma', of: { belly: 'Panciuta', straight: 'Dritta', cone: 'Svasata' }, def: 'belly' },
      { k: 'lid', label: 'Coperchio', on: false },
      { k: 'handles', label: 'Manici', on: true },
      { k: 'throw', label: 'Con un plaid', on: false, when: (o) => !o.lid },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const top = o.lid ? h - 5 : o.handles || o.throw ? h - 6 : h;
      const n = Math.max(6, Math.round(top / 2.6));
      const prof = (t: number) => (o.shape === 'belly' ? 0.76 + 0.24 * Math.sin(Math.PI * (0.18 + 0.66 * t)) : o.shape === 'cone' ? 0.72 + 0.28 * t : 0.97);
      const max = Math.max(...range(n).map((k) => prof(k / (n - 1))));
      // corda arrotolata: un giro sull'altro, con l'interno in ombra
      const out: Piece[] = range(n).map((k) => {
        const r = prof(k / (n - 1)) / max;
        return P('tube', 0, 0, (top / n) * k, w * r, d * r, top / n + 0.35, body, { r: (top / n + 0.35) / 2, rc: 2, closed: true, pts: circle(28) });
      });
      out.push(P('lathe', 0, 0, 0.6, w * prof(0.5) * 0.93 / max, d * prof(0.5) * 0.93 / max, top * 0.96, body, { prof: range(6).map((k) => prof(k / 5)), open: true }));
      if (o.lid) out.push(P('lathe', 0, 0, top, w * 0.98 * (prof(1) / max), d * 0.98 * (prof(1) / max), 2.4, body, { prof: [1, 1, 0.92, 0.5] }), P('lathe', 0, 0, top + 2, 4.4, 4.4, 3, detail, { prof: [0.5, 0.7, 1, 0.8] }));
      else {
        if (o.handles) for (const s of [-1, 1]) out.push(pipe([[s * w * 0.42 * prof(1), -6, top - 4], [s * w * 0.42 * prof(1), -5, h - 0.6], [s * w * 0.42 * prof(1), 5, h - 0.6], [s * w * 0.42 * prof(1), 6, top - 4]], 1.2, detail, 3));
        if (o.throw) out.push(P('sheet', 0, d * 0.44, top * 0.45, w * 0.5, 4, h - top * 0.45, 'lana', { folds: 3, extra: true }), pad('pillow', 0, 0, top - 9, w * 0.74, d * 0.74, 12, 'lana'));
      }
      return out;
    },
  },
  'coat-rack': {
    mats: { body: 'rovere-chiaro', detail: 'metallo-nero' },
    pick: { body: ['Struttura', [...WOODS.slice(0, 7), 'metallo-nero', 'metallo-bianco', 'ottone']] },
    opts: [
      { k: 'model', label: 'Tipo', of: { tree: 'Ad albero', tripod: 'Treppiede', rail: 'Con asta' }, def: 'tree' },
      { k: 'full', label: 'Con cappotto e sciarpa', on: true },
    ],
    styles: { industriale: { model: 'rail' }, scandinavo: { model: 'tripod' } },
    make: ({ w, d, h, o, body, detail }) => {
      const out: Piece[] = [];
      const coat = (x: number, y: number, z: number, cw: number, len: number, tint: string) => {
        out.push(P('loft', x, y, z - len, cw, 11, len, 'tessuto-grigio-scuro', { tint, extra: true, rings: [[0, 1, 1, 0, 3], [0.3, 0.93, 0.92, 0, 3], [0.7, 0.9, 0.8, 0, 3], [0.9, 0.95, 0.7, 0, 3], [0.97, 0.62, 0.5, 0, 2.4], [1, 0.16, 0.24, 0, 2]] }));
        for (const s of [-1, 1]) out.push(P('strut', x + s * cw * 0.5, y, z - len * 0.72, 11, 7, len * 0.68, 'tessuto-grigio-scuro', { tint, r: 3.3, taper: 1.25, lean: [-s * 3, 0], extra: true }));
      };
      if (o.model === 'rail') {
        const t = 2;
        for (const s of [-1, 1]) out.push(rod([s * (w / 2 - 1), 0, 0.6], [s * (w / 2 - 1), 0, h - 1], t, body), rod([s * (w / 2 - 1), -d / 2 + 1, 1], [s * (w / 2 - 1), d / 2 - 1, 1], t, body));
        out.push(rod([-w / 2 + 1, 0, h - 1], [w / 2 - 1, 0, h - 1], t, body), rod([-w / 2 + 1, 0, 14], [w / 2 - 1, 0, 14], t * 0.8, body));
        if (o.full) for (const [k, x] of spread(3, -w * 0.24, w * 0.24).entries()) {
          out.push(pipe([[x, 0, h - 8], [x, 0, h + 0.8]], 0.5, detail, 1, { extra: true }));
          coat(x, 0, h - 8, 8, h * 0.5, ['#7a6a55', '#39424c', '#b8a78c'][k]);
        }
        return out;
      }
      if (o.model === 'tripod') {
        for (const k of range(3)) {
          const a = k * 2.094 + 1.571;
          const [X, Y] = [Math.cos(a), Math.sin(a)];
          // tre aste che si incrociano a due terzi e si aprono in cima come rami
          out.push(P('strut', X * w * 0.14, Y * d * 0.14, 0, Math.abs(X) * w * 0.7 + 2.8, Math.abs(Y) * d * 0.7 + 2.8, h, body, { r: 1.3, taper: 0.8, lean: [-X * w * 0.7, -Y * d * 0.7] }));
        }
        out.push(P('lathe', 0, 0, h * 0.68, 7, 7, 4, detail, { prof: [0.8, 1, 1, 0.8] }));
      } else {
        out.push(P('lathe', 0, 0, 0, w, d, 3, detail, { prof: [1, 1, 0.94, 0.3] }), P('strut', 0, 0, 2, 4, 4, h - 4, body, { r: 1.9, taper: 0.8 }), P('lathe', 0, 0, h - 4, 4.6, 4.6, 4, body, { prof: [0.6, 1, 1, 0.6] }));
        for (const k of range(8)) {
          const a = k * 0.785 + (k % 2 ? 0.2 : 0);
          const z = h - (k % 2 ? 32 : 13);
          const R = w * (k % 2 ? 0.26 : 0.32);
          out.push(pipe([[0, 0, z - 6], [Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7, z - 3], [Math.cos(a) * R, Math.sin(a) * R, z + 6]], 1.5, body, 4), P('lathe', Math.cos(a) * R, Math.sin(a) * R, z + 5, 2.8, 2.8, 2.6, body, { prof: [0.5, 1, 0.9, 0.3] }));
        }
      }
      if (o.full) coat(w * 0.24, d * 0.14, h - 17, 30, h * 0.52, '#7a6a55');
      return out;
    },
  },
  shelf: {
    mats: { body: 'rovere-chiaro', detail: 'metallo-nero' },
    pick: { body: ['Mensola', [...WOODS, 'marmo', 'vetro', 'metallo-nero']], detail: (o) => (o.hold === 'hidden' ? null : ['Reggimensola', METALS]) },
    opts: [
      { k: 'hold', label: 'Sostegni', of: { hidden: 'Nascosti', bracket: 'Staffe', straps: 'Cinghie in cuoio' }, def: 'hidden' },
      { k: 'edge', label: 'Bordo', of: { square: 'Dritto', round: 'Tondo' }, def: 'square' },
      { k: 'decor', label: 'Libri e oggetti', on: false },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const E = { extra: true };
      const out: Piece[] = [P('slab', 0, 0, 0, w, d, h, body, { rc: o.edge === 'round' ? Math.min(d * 0.3, 8) : 0.4, r: o.edge === 'round' ? h * 0.42 : 0.3, grain: 'x' })];
      const xs = [-1, 1].map((s) => s * Math.max(w * 0.32, w / 2 - 18));
      if (o.hold === 'bracket') for (const x of xs) out.push(P('box', x, -d / 2 + 0.25, -d * 0.62, 2.6, 0.5, d * 0.62, detail, E), P('box', x, -d * 0.06, -0.5, 2.6, d * 0.86, 0.5, detail, E), rod([x, -d / 2 + 0.8, -d * 0.54], [x, d * 0.28, -0.8], 1, detail, E));
      if (o.hold === 'straps') for (const x of xs) out.push(P('box', x, d / 2 + 0.2, -0.3, 3, 0.4, h + 0.6, 'cuoio', E), P('box', x, 0, -0.55, 3, d + 0.4, 0.4, 'cuoio', E), P('strut', x, 0, h - 0.2, 3, d + 0.4, d * 0.9, 'cuoio', { r: 1.2, taper: 1, lean: [0, -d], ...E }));
      if (o.decor) {
        let x = -w / 2 + 6;
        for (const [k, t] of ['#8a5a44', '#d8cfbd', '#4d5f58', '#b98d4f', '#2f3b46'].entries()) {
          const t2 = 2.4 + (k % 3) * 0.7;
          if (x > w * 0.1) break;
          out.push(P('box', x, -1, h, t2, d * 0.68, 19 + ((k * 5) % 7), 'smalto', { tint: t, ...E }));
          x += t2 + 0.15;
        }
        out.push(P('lathe', w * 0.24, 0, h, Math.min(11, d * 0.5), Math.min(11, d * 0.5), 15, 'ceramica', { prof: [0.6, 0.95, 1, 0.8, 0.45, 0.5], ...E }), P('lathe', w * 0.38, 0, h, 7, 7, 6, 'terracotta', { prof: [0.75, 0.9, 1], open: true, ...E }), P('leaves', w * 0.38, 0, h + 4.5, 14, Math.min(14, d * 0.8), 12, 'foglie', { leaf: 'crown', seed: 4, ...E }));
      }
      return out;
    },
  },
  crib: {
    mats: { body: 'laminato-bianco', front: 'biancheria', detail: 'rovere-chiaro' },
    pick: { body: ['Struttura', [...WOODS, 'smalto']], detail: ['Piedi', WOODS] },
    opts: [
      { k: 'ends', label: 'Testate', of: { slats: 'A sbarre', panel: 'Piene', round: 'Piene e tonde' }, def: 'slats' },
      { k: 'legs', label: 'Piedi', of: { taper: 'Conici', wheels: 'Con le ruote', rock: 'A dondolo' }, def: 'taper' },
      { k: 'canopy', label: 'Baldacchino', on: false },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const out: Piece[] = [];
      const lz = o.legs === 'rock' ? 10 : 17;
      const [X, Y] = [w / 2 - 1.8, d / 2 - 1.8];
      if (o.legs === 'taper') out.push(...legs4(w, d, lz, 'taper', detail, 0.6, 1.2));
      else if (o.legs === 'wheels') for (const [a, b] of CORNERS) out.push(P('cyl', a * (X - 1), b * (Y - 1.5), 0, 2.4, 6, 6, 'plastica-nera', { axis: 'x' }), P('cyl', a * X, b * Y, 5, 2.6, 2.6, lz - 5, 'inox'));
      else for (const b of [-1, 1]) out.push(pipe(range(11).map((k): [number, number, number] => [(k / 10 - 0.5) * (w - 3), b * (Y - 4), 1.4 + ((k / 5 - 1) ** 2) * (lz - 2.4)]), 2.6, detail, 6));
      for (const [a, b] of CORNERS) out.push(P('rbox', a * X, b * Y, lz - 0.5, 3.6, 3.6, h - lz + 0.5, body, { r: 1.2, grain: 'z' }));
      for (const z of [lz, h - 4.4]) for (const s of [-1, 1]) out.push(P('rbox', s * X, 0, z, 3, d - 6, 3.6, body, { r: 1.1 }));
      const bars = (n: number, f: (t: number) => [number, number]) => range(n).forEach((k) => {
        const [x, y] = f((k + 0.5) / n);
        out.push(P('cyl', x, y, lz + 3, 1.6, 1.6, h - lz - 6, body));
      });
      for (const s of [-1, 1]) {
        bars(Math.round((d - 7) / 7.5), (t) => [s * X, (t - 0.5) * (d - 7)]);
        if (o.ends === 'slats') {
          for (const z of [lz, h - 4.4]) out.push(P('rbox', 0, s * Y, z, w - 6, 3, 3.6, body, { r: 1.1 }));
          bars(Math.round((w - 7) / 7.5), (t) => [(t - 0.5) * (w - 7), s * Y]);
        } else out.push(plate(0, s * Y, lz, w - 6.4, 2.2, h - lz - (o.ends === 'round' ? 0.4 : 1.6), body, 1, o.ends === 'round' ? { arch: true } : {}));
      }
      out.push(P('box', 0, 0, lz + 8, w - 6, d - 6, 1.6, detail), pad('floor', 0, 0, lz + 9.4, w - 5.5, d - 5.5, 11, 'materasso', { pipe: false }), pad('pillow', 0, -d / 2 + 18, lz + 18.5, Math.min(38, w - 14), 24, 7, 'biancheria'), pad('floor', 0, d * 0.17, lz + 18, w - 7, d * 0.56, 5, 'lana', { pipe: false, tint: '#c9d3c6' }));
      if (o.canopy) out.push(rod([0, -Y, h - 4], [0, -Y, h + 62], 1.6, detail, { extra: true }), P('lathe', 0, -d / 2 + w * 0.32, h - 40, w * 0.9, w * 0.62, 104, 'velo', { prof: [1, 0.92, 0.72, 0.4, 0.06], hollow: true, extra: true }));
      return out;
    },
  },
  'vanity-table': {
    mats: { body: 'laminato-bianco', front: 'boucle', detail: 'ottone' },
    pick: { body: ['Mobile', [...WOODS, 'smalto']], front: (o) => (o.stool ? ['Sgabello', FABRICS] : null), detail: ['Gambe e cornice', [...METALS, ...WOODS.slice(0, 4)]] },
    opts: [
      { k: 'mirror', label: 'Specchio', of: { round: 'Tondo', arch: 'Ad arco', rect: 'Rettangolare', trio: 'A tre ante' }, def: 'arch' },
      { k: 'drawers', label: 'Cassetti', count: [1, 3], def: 2 },
      { k: 'legs', label: 'Gambe', of: { taper: 'Coniche', block: 'Quadre', metal: 'Tondino' }, def: 'taper' },
      { k: 'lights', label: 'Luci attorno allo specchio', on: false },
      { k: 'stool', label: 'Sgabello abbinato', on: true },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const th = clamp(h * 0.56, 55, 78);
      const f = d / 2;
      const out: Piece[] = [...legs4(w, d, th - 14, String(o.legs), detail, 1.5, 1.1), P('rbox', 0, -0.6, th - 14, w - 2, d - 2, 12, body, { r: 0.5, grain: 'x' }), P('slab', 0, 0, th - 2.2, w, d, 2.2, body, { rc: 1.6, r: 0.7, grain: 'x' })];
      const n = Number(o.drawers);
      for (const x of spread(n, -w / 2 + w / (2 * n), w / 2 - w / (2 * n))) out.push(P('box', x, f - 1.4, th - 13.6, (w - 3) / n - 0.5, 1.6, 10.8, body, { grain: 'x' }), P('lathe', x, f - 0.5, th - 9.6, 2.4, 1.6, 2.4, detail, { prof: [0.4, 0.9, 1, 0.9, 0.4] }));
      const mh = h - th;
      const y = -d / 2 + 2;
      const glass = (x: number, mw: number, e: Partial<Piece>, H = mh, yaw = 0) => out.push(plate(x, y + Math.abs(x) * 0.18, th, mw, 1.8, H, detail, 0.6, { ...e, yaw }), plate(x + (yaw ? 0 : 0), y + 0.75 + Math.abs(x) * 0.18, th + 1.2, mw - 2.4, 0.6, H - 2.4, 'specchio', 0.4, { ...e, yaw, r: 0.1 }));
      if (o.mirror === 'trio') {
        glass(0, w * 0.4, { rc: 1.4 });
        glass(-w * 0.31, w * 0.24, { rc: 1.4 }, mh * 0.94, -20);
        glass(w * 0.31, w * 0.24, { rc: 1.4 }, mh * 0.94, 20);
      } else {
        const mw = Math.min(w * 0.62, o.mirror === 'rect' ? w * 0.6 : mh);
        glass(0, o.mirror === 'round' ? Math.min(mw, mh) : mw, o.mirror === 'round' ? { rc: 999 } : o.mirror === 'arch' ? { arch: true } : { rc: 1 });
        if (o.lights) for (const s of [-1, 1]) for (const z of spread(4, th + mh * 0.16, th + mh * 0.72)) out.push(P('lathe', s * (mw / 2 + 2), y + 1, z - 2, 4, 4, 4, 'led', { prof: [0.3, 0.9, 1, 0.8, 0.3] }));
      }
      if (o.stool) {
        const s = Math.min(38, w * 0.4);
        out.push(...[pad('disc', 0, f + 4, 39, s, s, 8, front), P('lathe', 0, f + 4, 37, s * 0.96, s * 0.96, 2.4, detail, { prof: [0.95, 1, 1] }), ...legs4(s * 0.94, s * 0.94, 37.4, 'taper', detail, 2, 1).map((p) => ({ ...p, y: p.y + f + 4 }))].map((p) => ({ ...p, extra: true })));
      }
      return out;
    },
  },
  piano: {
    mats: { body: 'marrone-nero', front: 'pelle-marrone', detail: 'ottone' },
    pick: { body: ['Mobile', ['marrone-nero', 'plastica-nera', 'noce', 'ciliegio', 'laminato-bianco', 'rovere-chiaro']] },
    opts: [
      { k: 'model', label: 'Tipo', of: { upright: 'Verticale', digital: 'Digitale' }, def: 'upright' },
      { k: 'stool', label: 'Panchetta', on: true },
      { k: 'score', label: 'Spartito sul leggio', on: true },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const kz = Math.min(72, h * 0.66);
      const f = d / 2;
      const up = o.model === 'upright';
      const cd = up ? d * 0.56 : d * 0.5;
      const out: Piece[] = [];
      const y = -f + cd / 2;
      const kw = w - 13;
      if (up) {
        out.push(P('rbox', 0, y, 0, w - 1, cd, h - 2.4, body, { r: 0.6 }), P('slab', 0, y + 0.8, h - 2.6, w, cd + 1.6, 2.6, body, { rc: 0.8, r: 0.8, grain: 'x' }), plate(0, -f + cd + 0.2, kz + 14, w - 14, 0.8, h - kz - 22, body, 0.6), plate(0, -f + cd + 0.2, 14, w - 14, 0.8, kz - 30, body, 0.6));
        for (const s of [-1, 1]) out.push(P('strut', s * (w / 2 - 4), f - 5, 0, 7, 7, kz - 3, body, { r: 2.6, taper: 1.2, square: true }), P('rbox', s * (w / 2 - 3.6), f - 14, 0, 7, 28, 6, body, { r: 1.4 }));
        out.push(P('rbox', 0, -f + cd + 1, 0, w - 8, 3, 13, body, { r: 0.6 }), ...[-1, 0, 1].map((s) => P('rbox', s * 7, -f + cd + 6, 4, 3.4, 9, 1.2, detail, { r: 0.5 })));
      } else {
        for (const s of [-1, 1]) out.push(P('rbox', s * (w / 2 - 1.6), -f + d * 0.3, 0, 3, d * 0.5, kz, body, { r: 0.6, grain: 'z' }), P('rbox', s * (w / 2 - 1.6), 0, 0, 3, d, 4, body, { r: 0.8 }));
        out.push(P('box', 0, -f + 5, kz * 0.28, w - 5, 1.8, kz * 0.5, body), P('rbox', 0, y, kz + 3, w - 5, cd, h - kz - 3, body, { r: 1.4 }), P('box', 0, -f + 12, 2, w - 5, 10, 2, body), ...[-1, 0, 1].map((s) => P('rbox', s * 7, -f + 20, 4, 3.4, 9, 1.2, detail, { r: 0.5 })));
      }
      // letto della tastiera, guance e 52 tasti bianchi con i neri a gruppi di due e tre
      out.push(P('rbox', 0, f - (d - cd) / 2 - 1, kz - 5, w - 1, d - cd + 2, 5, body, { r: 0.6 }), ...[-1, 1].map((s) => P('rbox', s * (w / 2 - 3.2), f - (d - cd) / 2, kz - 0.5, 6, d - cd, 8, body, { r: 1.4 })));
      const kl = Math.min(15, d - cd - 4);
      const ky = f - 2.4 - kl / 2;
      const n = Math.max(21, Math.round(kw / 2.36));
      const s = kw / n;
      out.push(P('box', 0, ky - 0.5, kz, kw, kl + 1, 0.8, 'fessura'));
      for (const k of range(n)) {
        const x = -kw / 2 + s * (k + 0.5);
        out.push(P('box', x, ky, kz + 0.3, s - 0.13, kl, 1.8, 'laminato-bianco'));
        if (k < n - 1 && [0, 2, 3, 5, 6].includes(k % 7)) out.push(P('box', x + s / 2, ky - kl * 0.18, kz + 2, s * 0.55, kl * 0.62, 1.2, 'plastica-nera'));
      }
      out.push(P('box', 0, ky - kl / 2 - 0.6, kz + 1.6, kw, 0.6, 0.8, 'velluto-blu', { tint: '#7d2430' }));
      const lz = up ? kz + 12 : h - 0.4;
      const ly = up ? -f + cd + 2.4 : -f + cd * 0.6;
      if (!up) out.push(plate(0, ly, lz, w * 0.42, 1, 21, body, 0.8, { extra: true }));
      else out.push(P('box', 0, ly + 1, lz, w * 0.44, 4, 1, body));
      if (o.score) out.push(...[-1, 1].map((q) => plate(q * 11, ly + (up ? 0.4 : 1), lz + 1, 21, 0.4, 28, 'materasso', 0.2, { extra: true })), ...[-1, 1].flatMap((q) => range(5).map((k) => P('box', q * 11, ly + (up ? 0.66 : 1.26), lz + 5 + k * 4.6, 16, 0.1, 0.5, 'plastica-nera', { extra: true }))));
      if (o.stool) out.push(...[pad('floor', 0, f + 26, 42, 62, 32, 7, front), P('rbox', 0, f + 26, 36, 60, 30, 6.4, body, { r: 0.8 }), ...legs4(60, 30, 36.4, 'block', body, 1, 1.4).map((p) => ({ ...p, y: p.y + f + 26 }))].map((p) => ({ ...p, extra: true })));
      return out;
    },
  },
  'office-chair': {
    mats: { body: 'tessuto-grigio-scuro', detail: 'metallo-nero' },
    pick: { body: ['Rivestimento', FABRICS], detail: ['Base', ['metallo-nero', 'metallo-cromo', 'inox', 'metallo-bianco']] },
    opts: [
      { k: 'back', label: 'Schienale', of: { mesh: 'In rete', soft: 'Imbottito', exec: 'Direzionale' }, def: 'mesh' },
      { k: 'arms', label: 'Braccioli', on: true },
      { k: 'head', label: 'Poggiatesta', on: false, when: (o) => o.back !== 'exec' },
    ],
    styles: { classico: { back: 'exec' }, scandinavo: { back: 'soft', arms: false }, industriale: { back: 'exec' }, naturale: { back: 'soft' }, scuro: { back: 'soft' } },
    make: ({ w, d, h, o, body, detail }) => {
      const seat = clamp(h * 0.41, 40, 50);
      const out: Piece[] = [];
      const R = Math.min(w, d) / 2 - 2.6;
      // stella a cinque razze che scendono, con ruote doppie
      for (const k of range(5)) {
        const a = ((k * 72 + 90) * Math.PI) / 180;
        const [x, y] = [Math.cos(a) * R, Math.sin(a) * R];
        out.push(pipe([[Math.cos(a) * 3, Math.sin(a) * 3, 9.4], [x * 0.6, y * 0.6, 8.2], [x, y, 6]], 3, detail, 6));
        for (const s of [-1, 1]) out.push(P('cyl', x + Math.cos(a + 1.571) * s * 1.5, y + Math.sin(a + 1.571) * s * 1.5, 0, 2, 5.4, 5.4, 'plastica-nera', { axis: 'x', yaw: (a * 180) / Math.PI + 90 }));
      }
      out.push(P('lathe', 0, 0, 6.6, 9, 9, 7, detail, { prof: [0.8, 1, 0.9, 0.7] }), P('cyl', 0, 0, 12, 5, 5, 11, 'plastica-nera'), P('cyl', 0, 0, 22, 2.8, 2.8, seat - 32, 'metallo-cromo'), P('rbox', 0, -1, seat - 11.4, 20, 26, 4, 'plastica-nera', { r: 1.4 }), rod([8, 4, seat - 9.6], [w * 0.36, 6, seat - 10], 1.2, 'plastica-nera'));
      const sw = w * 0.77;
      const sd = d * 0.74;
      const sy = d * 0.05;
      const exec = o.back === 'exec';
      out.push(P('loft', 0, sy, seat - 8.4, sw * 0.96, sd * 0.96, 3.6, 'plastica-nera', { rings: [[0, 0.6, 0.6, 0, 4], [0.3, 0.86, 0.86, 0, 4], [1, 1, 1, 0, 4]] }), pad('pad', 0, sy, seat - 5.6, sw, sd, exec ? 10 : 8, body));
      const bw = sw * (exec ? 1 : 0.92);
      const z0 = seat + (exec ? 0 : 9);
      const top = o.head && !exec ? h - 19 : h;
      const bh = top - z0;
      const by = -d / 2 + 4 + bh * 0.13;
      const tilt = 8;
      const spine = (zt: number) => out.push(pipe([[0, sy - sd * 0.2, seat - 9.4], [0, by - 3.5, seat - 8.6], [0, by - 3.5 - (zt - seat) * 0.12, zt]], 3.4, detail, 7));
      if (exec) {
        spine(z0 + bh * 0.3);
        const n = 4;
        for (const k of range(n)) {
          const z = z0 + (bh / n) * k;
          const yy = by - (z - z0) * 0.14;
          out.push(backPad('chairback', 0, yy + 1, z, bw, 9 + 3, bh / n + 0.8, tilt, body, { bend: 3 }));
        }
        out.push(P('cushion', 0, by - bh * 0.07 - 2.6, z0 + 2, bw * 0.94, 3 + bh * 0.14, bh - 4, 'plastica-nera', { r: 1.4, puff: 0.04, bend: 0.1, lean: [0, -bh * 0.14] }));
      } else {
        spine(z0 + bh * 0.5);
        const L = bh * 0.14;
        if (o.back === 'soft') out.push(P('cushion', 0, by - L / 2 + 2, z0, bw, 6 + 5 + L, bh, body, { kit: 'chairback', up: true, r: 2.6, puff: 0.2, bend: 5, lean: [0, -L] }), P('cushion', 0, by - L / 2 - 1.4, z0 + 3, bw * 0.86, 2 + 4 + L, bh - 6, 'plastica-nera', { r: 0.9, puff: 0.03, bend: 4, lean: [0, -L] }));
        else {
          // rete tesa in una cornice, con il sostegno lombare
          const y = by - L / 2 + 1;
          const pt = (x: number, t: number): [number, number, number] => [x * bw, by - L * t + 5 * (2 * x) ** 2, z0 + bh * t];
          out.push(pipe([pt(0, 0.0), pt(-0.42, 0), pt(-0.485, 0.07), pt(-0.5, 0.5), pt(-0.49, 0.94), pt(-0.42, 1), pt(0, 1), pt(0.42, 1), pt(0.49, 0.94), pt(0.5, 0.5), pt(0.485, 0.07), pt(0.42, 0), pt(0, 0.0)], 2, detail, 5));
          out.push(P('cushion', 0, y + 0.5, z0 + 1.2, bw * 0.92, 0.7 + 4.4 + L * 0.96, bh - 2.4, 'rete', { r: 0.3, puff: 0.01, bend: 4.4, lean: [0, -L * 0.96] }));
          out.push(P('cushion', 0, by - L * 0.26 + 0.8, z0 + bh * 0.16, bw * 0.8, 1.4 + 3.4, 9, 'plastica-nera', { r: 0.6, puff: 0.05, bend: 3.4 }));
        }
        if (o.head) out.push(pipe([[0, by - L - 0.8, top - 6], [0, by - L - 2.6, h - 12]], 2, detail, 3), P('cushion', 0, by - L + 0.6, h - 16, bw * 0.62, 4 + 3 + 2, 16, body, { kit: 'chairback', up: true, r: 1.8, puff: 0.2, bend: 3, lean: [0, -2] }));
      }
      if (o.arms) for (const s of [-1, 1]) {
        const x = s * (w / 2 - 3.2);
        out.push(pipe([[s * 9, sy, seat - 8.6], [x, sy, seat - 8.2], [x, sy, seat + 17]], 2.6, detail, 5), P('cushion', x, sy + 1, seat + 17, 6.4, Math.min(27, d * 0.42), 3, 'plastica-nera', { r: 1.3, puff: 0.1 }));
      }
      return out;
    },
  },
};
