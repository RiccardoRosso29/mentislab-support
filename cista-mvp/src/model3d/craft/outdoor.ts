import type { Piece } from '../build';
import type { MaterialKey } from '../spec';
import { pot, potted, rug, RUG_OPTS } from './decor';
import { backPad, board, circle, clamp, CORNERS, dial, hoop, legs4, METALS, OUT_FABRICS, OUTDOOR, P, pad, pipe, POTS, range, rod, spread, WOODS, type Crafts, type Ctx, type OptDef } from './kit';

/** Arredo da esterno: legno, alluminio, corda e cuscini in tessuto. */
const FRAME: [string, MaterialKey[]] = ['Struttura', OUTDOOR];
const CUSHIONS: [string, MaterialKey[]] = ['Cuscini', OUT_FABRICS];
const wood = (m: MaterialKey) => WOODS.includes(m);

/** doghe lungo la larghezza che riempiono una profondità */
export function slats(x: number, y: number, z: number, w: number, d: number, t: number, mat: MaterialKey, step = 8, gap = 0.8): Piece[] {
  const n = Math.max(2, Math.round(d / step));
  const s = (d + gap) / n;
  return range(n).map((k) => board(x, y - d / 2 + s * (k + 0.5) - gap / 2, z, w, s - gap, t, mat, 0.5));
}

/** divano e poltrona da esterno: tre strutture, cuscini spessi in tessuto simulato */
function lounge({ w, d, h, o, body: chosen, front }: Ctx, single: boolean): Piece[] {
  // l'intreccio è sempre in fibra: naturale per le strutture chiare, antracite per quelle scure
  const body: MaterialKey = o.frame !== 'woven' ? chosen : wood(chosen) || chosen === 'rattan' || chosen === 'metallo-bianco' ? 'intreccio' : 'intreccio-scuro';
  const out: Piece[] = [];
  const m = String(o.frame);
  const arm = m === 'slim' ? 4 : m === 'rope' ? 6 : 9;
  const sz = clamp(h * 0.38, 22, 32);
  const inner = w - 2 * arm - 1;
  const n = single ? 1 : Math.max(1, Math.min(5, Math.round(inner / 68)));
  const cw = inner / n;
  const az = Math.min(h - 6, sz + 28);
  const bt = m === 'woven' ? 6 : 4;
  const bz = h - 6;
  if (m === 'woven') {
    // intreccio: base e fianchi pieni con gli spigoli tondi, piedini nascosti
    out.push(...CORNERS.map(([a, b]) => P('cyl', a * (w / 2 - 6), b * (d / 2 - 6), 0, 4, 4, 4, 'metallo-antracite')), P('slab', 0, 0, 3, w, d, sz - 3, body, { rc: 7, r: 1.6 }), P('slab', 0, -d / 2 + bt / 2 + 0.2, sz - 1, w - 2, bt, bz - sz + 1, body, { rc: 2.8, r: 1.6 }));
    for (const s of [-1, 1]) out.push(P('slab', s * (w / 2 - arm / 2 - 0.1), 0.2, sz - 1, arm, d - 2, az - sz + 1, body, { rc: 4, r: 1.8 }));
  } else {
    const t = m === 'slim' ? 3 : 4.6;
    const isWood = wood(body);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - t / 2);
      if (m === 'slim') out.push(P('tube', x, 0, 0, t, d, az, body, { r: t / 2, rc: 4, closed: true, pts: [[0, -0.5, -0.5], [0, -0.5, 0.5], [0, 0.5, 0.5], [0, 0.5, -0.5]] }));
      else {
        for (const b of [-1, 1]) out.push(P('rbox', x, b * (d / 2 - t / 2 - 1), 0, t, t, az - 2, body, { r: 0.9, grain: 'z' }));
        out.push(P('rbox', s * (w / 2 - arm / 2), 0, az - 2.4, arm, d, 2.4, body, { r: 1, grain: 'x' }));
      }
      // corda tesa tra bracciolo e seduta
      if (m === 'rope') for (const y of spread(Math.max(5, Math.round(d / 7)), -d / 2 + 9, d / 2 - 9)) out.push(rod([x, y, sz - 5], [x, y, az - 1.8], 1, 'lana'));
      else if (isWood) out.push(P('rbox', x, 0, sz * 0.55 + (az - sz) * 0.4, 2, d - 2 * t - 2, 6, body, { r: 0.6 }));
    }
    for (const b of [-1, 1]) out.push(P('rbox', 0, b * (d / 2 - t / 2 - 1.2), sz - 7, w - 2 * t, 3, 6, body, { r: 0.7, grain: 'x' }));
    out.push(...slats(0, 0, sz - 2, w - 2 * t - 1, d - 10, 1.8, isWood ? body : 'metallo-antracite', 9, 2));
    const by = -d / 2 + t / 2 + 1.2;
    out.push(P('rbox', 0, by, bz - 6, w - 2 * t, 3, 6, body, { r: 0.8, grain: 'x' }));
    if (m === 'rope') for (const x of spread(Math.round((w - 2 * t) / 7), -w / 2 + t + 4, w / 2 - t - 4)) out.push(rod([x, by, sz - 3], [x, by, bz - 3], 1, 'lana'));
    else for (const z of spread(3, sz + 4, bz - 14)) out.push(P('rbox', 0, by, z, w - 2 * t, 2, 5, body, { r: 0.6, grain: 'x' }));
    for (const s of [-1, 1]) out.push(P('rbox', s * (w / 2 - t / 2), by, az - 3, t - 0.4, 3, bz - az + 2.8, body, { r: 0.8 }));
  }
  const ct = 13;
  const y0 = -d / 2 + bt + 1;
  const st = sz + ct;
  for (const k of range(n)) {
    const x = -inner / 2 + cw * (k + 0.5);
    out.push(pad('floor', x, (y0 + d / 2) / 2 + 2, sz - 0.5, cw - 0.5, d / 2 - y0 - 3, ct, front));
    out.push(backPad('floor', x, y0 + 10 + (h - st) * 0.2, st - 2, cw - 1, 13, (h - st + 2.4) / 1.0, 13, front));
  }
  if (Number(o.pillows)) for (const k of range(Number(o.pillows))) out.push(backPad('pillow', (k % 2 ? 1 : -1) * (inner / 2 - 20) + (k > 1 ? (k % 2 ? -34 : 34) : 0), y0 + 26, st - 1, 40, 12, Math.min(38, h - st + 6), 24, 'tessuto-verde', { tint: ['#8a9a7b', '#c98d62', '#d9c9a8', '#6f8790'][k], extra: true }));
  return out;
}
const LOUNGE = {
  mats: { body: 'teak', front: 'tessuto-esterno' } as { body: MaterialKey; front: MaterialKey },
  pick: { body: FRAME, front: CUSHIONS },
  frame: { k: 'frame', label: 'Struttura', of: { wood: 'A doghe', woven: 'Intrecciata', slim: 'Tubolare', rope: 'Con le corde' }, def: 'wood' },
  styles: { industriale: { frame: 'slim' }, scuro: { frame: 'rope' }, naturale: { frame: 'woven' }, scandinavo: { frame: 'rope' } },
};

/** ombrellone e gazebo: spicchi di telo tesi tra le stecche */
function canopy(w: number, d: number, z: number, h: number, mat: MaterialKey, sides: number): Piece[] {
  if (sides === 4) return [P('strut', 0, 0, z, w, d, h, mat, { r: w / 2, taper: 0.04, square: true }), ...[0, 1].flatMap((k) => [-1, 1].map((s) => P('box', k ? s * (w / 2 - 0.4) : 0, k ? 0 : s * (d / 2 - 0.4), z - 11, k ? 0.7 : w - 0.8, k ? d - 0.8 : 0.7, 12, mat)))];
  const rings = range(7).map((k): [number, number, number, number, number, number] => {
    const t = k / 6;
    const r = 1 - t * 0.97;
    return [t ** 0.82, r, r, 0, 2, 2];
  });
  return [P('loft', 0, 0, z, w, d, h, mat, { rings }), P('lathe', 0, 0, z - 10, w, d, 10.5, mat, { prof: [0.985, 1, 1], hollow: true })];
}

export const OUTDOOR_CRAFTS: Crafts = {
  'out-table': {
    mats: { body: 'teak', detail: 'teak' },
    pick: { body: ['Piano', ['teak', 'legno-grigio', 'cemento', 'marmo', 'metallo-antracite', 'metallo-bianco']], detail: ['Gambe', OUTDOOR.slice(0, 4)] },
    opts: [
      { k: 'top', label: 'Piano', of: { slats: 'A doghe', full: 'Pieno' }, def: 'slats' },
      { k: 'legs', label: 'Gambe', of: { block: 'Quadre', x: 'A cavalletto', u: 'Telaio' }, def: 'block' },
      { k: 'hole', label: 'Con foro per ombrellone', on: false },
    ],
    styles: { industriale: { legs: 'u' }, naturale: { legs: 'x' } },
    make: ({ w, d, h, o, body, detail }) => {
      const t = 3.2;
      const out: Piece[] = [];
      if (o.top === 'slats') {
        const e = 8;
        out.push(...[-1, 1].map((s) => P('rbox', s * (w / 2 - e / 2), 0, h - t, e, d, t, body, { r: 0.7 })), ...slats(0, 0, h - t, w - 2 * e - 0.8, d, t, body, 9));
      } else out.push(P('slab', 0, 0, h - t, w, d, t, body, { rc: 2, r: 0.8, grain: 'x' }));
      const H = h - t;
      if (o.legs === 'x') {
        for (const s of [-1, 1]) {
          for (const q of [-1, 1]) out.push(P('strut', s * (w / 2 - w * 0.13 - q * 2.2), 0, 0, 6, d * 0.86, H - 5, detail, { r: 2.6, taper: 1, square: true, lean: [0, q * (d * 0.86 - 7.4)] }));
          out.push(board(s * (w / 2 - w * 0.13), 0, H - 6, 10, d * 0.8, 6, detail, 0.8));
        }
        out.push(board(0, 0, H * 0.44, w * 0.74, 7, 5, detail, 0.8));
      } else if (o.legs === 'u') for (const s of [-1, 1]) out.push(...[-1, 1].map((q) => P('rbox', s * (w / 2 - 9), q * (d / 2 - 4), 0, 7, 3, H, detail, { r: 0.5 })), P('rbox', s * (w / 2 - 9), 0, 0, 7, d - 8, 3, detail, { r: 0.5 }), P('rbox', s * (w / 2 - 9), 0, H - 3, 7, d - 8, 3, detail, { r: 0.5 }));
      else out.push(...CORNERS.map(([a, b]) => P('rbox', a * (w / 2 - 6), b * (d / 2 - 6), 0, 7, 7, H, detail, { r: 0.9, grain: 'z' })), ...[-1, 1].map((s) => board(0, s * (d / 2 - 6), H - 8, w - 19, 3, 8, detail, 0.6)), ...[-1, 1].map((s) => P('rbox', s * (w / 2 - 6), 0, H - 8, 3, d - 19, 8, detail, { r: 0.6 })));
      if (o.hole) out.push(P('cyl', 0, 0, h - 0.3, 6, 6, 0.5, 'plastica-nera', { extra: true }));
      return out;
    },
  },
  'bistro-table': {
    mats: { body: 'metallo-antracite', detail: 'metallo-antracite' },
    pick: { body: ['Piano', ['metallo-antracite', 'metallo-bianco', 'marmo', 'teak', 'cemento', 'smalto']], detail: ['Base', METALS] },
    opts: [
      { k: 'shape', label: 'Forma', of: { round: 'Tondo', square: 'Quadrato' }, def: 'round' },
      { k: 'base', label: 'Base', of: { column: 'Colonna', cross: 'Pieghevole', cone: 'Tulipano' }, def: 'column' },
    ],
    styles: { classico: { base: 'cone' }, scuro: { base: 'cone' }, naturale: { base: 'cross' } },
    make: ({ w, d, h, o, body, detail }) => {
      const out: Piece[] = [P('slab', 0, 0, h - 2.2, w, d, 2.2, body, { rc: o.shape === 'square' ? 2.5 : 999, r: 0.6 })];
      const S = Math.min(w, d);
      if (o.base === 'cone') out.push(P('lathe', 0, 0, 0, S * 0.72, S * 0.72, h - 2.2, detail, { prof: [1, 0.97, 0.66, 0.3, 0.16, 0.13, 0.13, 0.17, 0.34, 0.62] }));
      else if (o.base === 'cross') {
        for (const s of [-1, 1]) for (const q of [-1, 1]) out.push(rod([s * S * 0.3, q * d * 0.36, 1], [s * S * 0.3, -q * d * 0.3, h - 2.6], 1.7, detail));
        for (const z of [0.06, 0.96]) for (const q of [-1, 1]) out.push(rod([-S * 0.3, q * d * (0.36 - (z > 0.5 ? 0.075 : 0.038)), h * z - 1], [S * 0.3, q * d * (0.36 - (z > 0.5 ? 0.075 : 0.038)), h * z - 1], 1.4, detail));
      } else out.push(P('lathe', 0, 0, 0, S * 0.62, S * 0.62, 3, detail, { prof: [1, 1, 0.9, 0.2] }), P('cyl', 0, 0, 2, 4.4, 4.4, h - 5, detail), P('lathe', 0, 0, h - 6, S * 0.4, S * 0.4, 4, detail, { prof: [0.2, 0.4, 0.8, 1] }));
      return out;
    },
  },
  'out-chair': {
    mats: { body: 'teak', front: 'tessuto-esterno', detail: 'teak' },
    pick: { body: ['Seduta e schienale', ['teak', 'legno-grigio', 'rattan', 'metallo-antracite', 'metallo-bianco']], detail: ['Struttura', OUTDOOR.slice(0, 4)], front: (o) => (o.cushion ? CUSHIONS : null) },
    opts: [
      { k: 'model', label: 'Modello', of: { slats: 'A doghe', rope: 'Con le corde', folding: 'Pieghevole' }, def: 'slats' },
      { k: 'arms', label: 'Braccioli', on: true, when: (o) => o.model !== 'folding' },
      { k: 'cushion', label: 'Cuscino', on: false },
    ],
    styles: { industriale: { model: 'folding' }, scuro: { model: 'rope' }, scandinavo: { model: 'rope' } },
    make: ({ w, d, h, o, body, front, detail }) => {
      const sz = clamp(h * 0.53, 38, 47);
      const out: Piece[] = [];
      const isWood = wood(detail);
      const t = isWood ? 1.9 : 1.2;
      const lean = 9;
      const y0 = -d / 2;
      const X = w / 2 - t - 0.2;
      const back = (x: number, z: number): [number, number, number] => [x, y0 + t + lean * (1 - (z - sz) / (h - sz)), z];
      if (o.model === 'folding') {
        for (const s of [-1, 1]) out.push(P('strut', s * X, 0, 0, 2 * t, d - 1, h, detail, { r: t, taper: 1, square: isWood, lean: [0, -(d - 1 - 2 * t)] }), P('strut', s * (X - 2 * t - 0.3), 1, 0, 2 * t, d - 2, sz, detail, { r: t, taper: 1, square: isWood, lean: [0, d - 2 - 2 * t] }));
        out.push(...slats(0, d * 0.06, sz - 1.6, w - 4 * t - 1.5, d * 0.68, 1.6, body, 6, 1.2));
        for (const z of [h - 7, h - 15]) out.push(board(0, y0 + t + (h - z - 3) * (d / h) + 1.6, z, w - 2 * t - 0.4, 1.6, 5.6, body));
      } else {
        for (const s of [-1, 1]) {
          out.push(P('strut', s * X, d / 2 - t - 1, 0, 2 * t, 2 * t, (o.arms ? sz + 20 : sz) - 1, detail, { r: t, taper: 1, square: isWood }));
          out.push(P('strut', s * X, y0 + t + lean / 2, sz * 0.2, 2 * t, lean + 2 * t, h - sz * 0.2, detail, { r: t, taper: 1, square: isWood, lean: [0, -lean] }), P('strut', s * X, y0 + t + lean * 1.05, 0, 2 * t, 2 * t + 1, sz, detail, { r: t, taper: 1, square: isWood }));
          out.push(P('rbox', s * X, 1, sz - 6.4, 2 * t - 0.6, d - 14, 4.6, detail, { r: 0.6 }));
          if (o.arms) out.push(P('slab', s * (w / 2 - 2.8), 1.2, sz + 18.4, 5.6, d - 7, 2.2, isWood ? detail : body, { rc: 2.4, r: 0.8 }));
        }
        out.push(board(0, d / 2 - t - 1, sz - 6.4, 2 * X - 2, 2 * t - 0.6, 4.6, detail, 0.6));
        const iw = 2 * X - 0.6;
        if (o.model === 'rope') {
          out.push(P('rbox', 0, y0 + t + 0.4, h - 4, 2 * X, 2 * t, 4, detail, { r: 1 }), ...range(Math.round((d - 14) / 2.6)).map((k) => P('cyl', 0, y0 + 14 + k * 2.6, sz - 2.6, iw, 2.3, 2.3, body === 'teak' ? 'lana' : body, { axis: 'x' })));
          for (const x of spread(Math.round(iw / 3.2), -iw / 2 + 2, iw / 2 - 2)) out.push(rod([x, y0 + t + lean * 0.86, sz + 5], [x, y0 + t + 0.5, h - 2.6], 1.5, body === 'teak' ? 'lana' : body));
          out.push(P('rbox', 0, y0 + t + lean * 0.9, sz + 2.6, 2 * X, 2.2, 3, detail, { r: 0.8 }));
        } else {
          out.push(...slats(0, 1.4, sz - 1.9, iw, d - 12, 1.9, body, 6.4, 0.9));
          out.push(...range(3).map((k) => {
            const z = h - 8 - k * 10.5;
            return board(0, back(0, z + 4)[1] + 0.4, z, iw, 1.8, 8, body, 0.6);
          }));
          out[out.length - 3].z = h - 8;
        }
      }
      if (o.cushion) out.push(pad('pad', 0, d * 0.05, sz - 0.2, w - 4 * t - 2, d * 0.78, 5.4, front));
      return out;
    },
  },
  'out-sofa': { mats: LOUNGE.mats, pick: LOUNGE.pick, opts: [LOUNGE.frame, { k: 'pillows', label: 'Cuscini decorativi', count: [0, 4], def: 2 }], styles: LOUNGE.styles, make: (c) => lounge(c, false) },
  'out-armchair': { mats: LOUNGE.mats, pick: LOUNGE.pick, opts: [LOUNGE.frame, { k: 'pillows', label: 'Cuscino decorativo', count: [0, 1], def: 0 }], styles: LOUNGE.styles, make: (c) => lounge(c, true) },
  sunbed: {
    mats: { body: 'teak', front: 'tessuto-esterno' },
    pick: { body: FRAME, front: CUSHIONS },
    opts: [
      { k: 'back', label: 'Inclinazione dello schienale', range: () => [10, 60], def: () => 38 },
      { k: 'n', label: 'Lettini affiancati', count: (m) => [1, m.w >= 120 ? 2 : 1], def: 1 },
      { k: 'pillow', label: 'Cuscino e telo', on: true },
      { k: 'wheels', label: 'Ruote', on: true },
    ],
    make: ({ w, d, h, o, body, front }) => {
      const out: Piece[] = [];
      const n = Number(o.n);
      const W = (w - (n - 1) * 3) / n;
      const L = Math.min(76, d * 0.38);
      const a = (Number(o.back) * Math.PI) / 180;
      const bz = Math.min(30, h * 0.36);
      const pt = 7.5;
      for (const cx of spread(n, -w / 2 + W / 2, w / 2 - W / 2)) {
        for (const s of [-1, 1]) out.push(P('rbox', cx + s * (W / 2 - 2), 0, bz - 7, 4, d, 7, body, { r: 1, grain: 'x' }));
        for (const s of [-1, 1]) out.push(board(cx, s * (d / 2 - 2), bz - 6.6, W - 8, 4, 6.2, body, 0.8));
        for (const [x, y] of CORNERS) if (!(o.wheels && y < 0)) out.push(P('rbox', cx + x * (W / 2 - 2.4), y * (d / 2 - 14), 0, 4.6, 6, bz - 3, body, { r: 0.9 }));
        if (o.wheels) for (const s of [-1, 1]) out.push(P('cyl', cx + s * (W / 2 - 1.6), -d / 2 + 15, 0, 3, 19, 19, 'plastica-nera', { axis: 'x' }), P('cyl', cx + s * (W / 2 - 1.6), -d / 2 + 15, 5.5, 3.2, 8, 8, 'inox', { axis: 'x' }));
        const y1 = d / 2 - 3;
        const yh = -d / 2 + L * 0.98 + 2;
        out.push(...slats(cx, (y1 + yh) / 2, bz - 2, W - 8.4, y1 - yh, 2, body, 8, 1.4));
        // schienale: doghe e materassino girano insieme attorno al fulcro
        const up = 90 - Number(o.back);
        const m = 7;
        for (const k of range(m)) {
          const q = ((k + 0.5) / m) * L;
          out.push(P('rbox', cx, yh - q * Math.cos(a) + 0.7, bz - 1 + q * Math.sin(a) - 3, W - 9, 1.8, 7.6, body, { r: 0.6, tilt: up }));
        }
        out.push(rod([cx - W * 0.3, yh - L * 0.7 * Math.cos(a), bz - 3 + L * 0.7 * Math.sin(a)], [cx - W * 0.3, yh - L * 0.45, bz - 5], 1.4, 'inox'), rod([cx + W * 0.3, yh - L * 0.7 * Math.cos(a), bz - 3 + L * 0.7 * Math.sin(a)], [cx + W * 0.3, yh - L * 0.45, bz - 5], 1.4, 'inox'));
        out.push(pad('floor', cx, (y1 + yh) / 2 + 1, bz, W - 7, y1 - yh - 1, pt, front), P('cushion', cx, yh + pt * Math.sin(a) * 0.62, bz + 0.4, W - 7, pt, L, front, { kit: 'floor', up: true, tilt: up, r: 3, puff: 0.15 }));
        if (o.pillow) out.push(backPad('pillow', cx, yh - L * 0.66 * Math.cos(a) + 9 * Math.sin(a) + 3, bz + L * 0.62 * Math.sin(a) + 7 * Math.cos(a), Math.min(46, W - 16), 10, 26, up, front, { extra: true }), pad('floor', cx, y1 - 20, bz + pt - 0.4, W - 5.6, 34, 1.8, 'spugna', { pipe: false, tint: '#9fb6b4' }));
      }
      // l'altezza dichiarata è quella dello schienale tutto alzato: i pezzi inclinati non la fissano
      return [...out.map((p) => (p.tilt ? { ...p, extra: true } : p)), P('box', 0, -d / 2 + 0.2, 0, 0.1, 0.1, h, body)];
    },
  },
  'hanging-chair': {
    mats: { body: 'rattan', front: 'tessuto-esterno', detail: 'metallo-antracite' },
    pick: { body: ['Intreccio', ['rattan', 'lana', 'metallo-nero', 'metallo-bianco', 'legno-grigio']], front: CUSHIONS, detail: ['Supporto', METALS] },
    opts: [
      { k: 'shape', label: 'Forma', of: { egg: 'A uovo', ball: 'A sfera' }, def: 'egg' },
      { k: 'stand', label: 'Con supporto da terra', on: true },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const out: Piece[] = [];
      const S = Math.min(w, d);
      const eh = Math.min(h * (o.shape === 'egg' ? 0.62 : 0.5), S * (o.shape === 'egg' ? 1.25 : 0.96));
      const ez = h * 0.17;
      const [rx, ry] = [w * 0.46, d * 0.4];
      const cy = d * 0.08;
      // guscio: meridiani e paralleli in tondino, con l'apertura davanti
      const at = (u: number, v: number): [number, number, number] => {
        const r = Math.sin(Math.PI * v) ** 0.72;
        return [Math.cos(u) * rx * r, cy + Math.sin(u) * ry * r, ez + eh * v];
      };
      const open = 1.05; // mezza apertura, in radianti, attorno al fronte (u = π/2)
      const a0 = Math.PI / 2 + open;
      const a1 = Math.PI * 2.5 - open;
      for (const u of spread(19, a0, a1)) out.push(pipe(range(13).map((k) => at(u, 0.03 + (0.94 * k) / 12)), u === a0 || Math.abs(u - a1) < 1e-6 ? 2.6 : 1, body, 6));
      for (const v of spread(17, 0.05, 0.95)) {
        const full = v < 0.24 || v > 0.86;
        out.push(full ? P('tube', 0, cy, ez + eh * v - 0.5, 2 * rx * Math.sin(Math.PI * v) ** 0.72, 2 * ry * Math.sin(Math.PI * v) ** 0.72, 1, body, { r: 0.5, rc: 3, closed: true, pts: circle(20) }) : pipe(range(17).map((k) => at(a0 + ((a1 - a0) * k) / 16, v)), 0.8, body, 6));
      }
      out.push(P('lathe', 0, cy, ez + eh * 0.05, rx * 1.36, ry * 1.36, eh * 0.13, body, { prof: [0.3, 0.72, 0.92, 1], open: true }));
      out.push(pad('disc', 0, cy + 1, ez + eh * 0.13, rx * 1.52, ry * 1.6, 15, front), backPad('pillow', 0, cy - ry * 0.1, ez + eh * 0.27, rx * 1.36, 17, eh * 0.42, 18, front));
      if (o.stand) {
        const py = -d / 2 + 3;
        out.push(P('tube', 0, 0, 0, w, d, 4.4, detail, { r: 2.2, rc: 3, closed: true, pts: circle(28) }), pipe([[0, d / 2 - 3, 2.2], [0, py, 2.2]], 4, detail, 3), pipe([[0, py, 2.2], [0, py, h * 0.62], [0, py + d * 0.1, h - 2.4], [0, cy, h - 2.4], [0, cy + 5, h - 6]], 4.4, detail, 22));
        out.push(rod([0, cy, h - 3], [0, cy, ez + eh - 1], 0.9, detail), hoop(0, cy, ez + eh - 2, 5, 5, 1.2, detail));
      } else {
        out.push(rod([0, cy, h - 1], [0, cy, ez + eh - 1], 1, detail), P('cyl', 0, cy, h - 1.4, 9, 9, 1.4, detail));
        out.push(P('box', 0, -d / 2 + 0.05, 0, 0.1, 0.1, 0.1, detail), P('box', -w / 2 + 0.05, d / 2 - 0.05, 0, 0.1, 0.1, 0.1, detail), P('box', w / 2 - 0.05, 0, 0, 0.1, 0.1, 0.1, detail));
      }
      return out;
    },
  },
  umbrella: {
    mats: { body: 'tessuto-esterno', detail: 'teak' },
    pick: { body: ['Telo', OUT_FABRICS], detail: ['Palo', ['teak', 'metallo-antracite', 'metallo-bianco', 'inox']] },
    opts: [
      { k: 'model', label: 'Tipo', of: { centre: 'Palo centrale', side: 'A braccio' }, def: 'centre' },
      { k: 'shape', label: 'Telo', of: { round: 'Tondo', square: 'Quadrato' }, def: 'round' },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const side = o.model === 'side';
      const ch = Math.min(46, w * 0.18);
      const cz = h - ch - (side ? 12 : 5);
      const out: Piece[] = canopy(w, d, cz, ch, body, o.shape === 'square' ? 4 : 8);
      // stecche sotto il telo
      for (const k of range(8)) {
        const a = k * 0.785 + (o.shape === 'square' ? 0.785 : 0);
        const q = o.shape === 'square' && k % 2 === 0 ? 1.32 : 0.95;
        const [x, y] = [Math.cos(a) * (w / 2) * q, Math.sin(a) * (d / 2) * q];
        out.push(rod([x, y, cz - 0.6], [0, 0, cz + ch - 5], 1.3, detail), rod([x * 0.5, y * 0.5, cz + ch * 0.42], [0, 0, cz - 14], 1.1, detail));
      }
      if (side) {
        const y = -d / 2 + 8;
        out.push(P('rbox', 0, y, 6, 8, 8, h - 8, detail, { r: 1.6 }), pipe([[0, y, h * 0.52], [0, y + d * 0.12, h * 0.72], [0, 0, h - 3]], 5, detail, 10), rod([0, 0, h - 3], [0, 0, cz + ch - 4], 3, detail), ...CORNERS.map(([a, b]) => P('slab', a * 23, y + b * 23 + (b < 0 ? 0 : 0), 0, 44, 44, 6.4, 'cemento', { rc: 2, r: 0.8, extra: b < 0 })));
      } else out.push(P('cyl', 0, 0, 6, 4.8, 4.8, h - 8, detail), P('lathe', 0, 0, h - 4, 5.6, 5.6, 4, detail, { prof: [1, 0.9, 0.6, 0.2] }), P('lathe', 0, 0, cz - 17, 7.4, 7.4, 6, detail, { prof: [0.8, 1, 1, 0.8] }), P('slab', 0, 0, 0, 52, 52, 7, 'cemento', { rc: 8, r: 1.4 }), P('cyl', 0, 0, 6.6, 8, 8, 26, 'inox'));
      return out;
    },
  },
  lantern: {
    mats: { body: 'metallo-antracite' },
    pick: { body: ['Struttura', [...METALS, 'teak', 'rattan']] },
    opts: [
      { k: 'model', label: 'Modello', of: { classic: 'A tetto', cage: 'A gabbia', cylinder: 'Cilindrica' }, def: 'cage' },
      { k: 'candles', label: 'Candele', count: [1, 3], def: 1 },
    ],
    styles: { classico: { model: 'classic' }, naturale: { model: 'cylinder' } },
    make: ({ w, d, h, o, body }) => {
      const out: Piece[] = [];
      const S = Math.min(w, d);
      const bh = h * (o.model === 'classic' ? 0.62 : 0.78);
      const hz = bh + (o.model === 'classic' ? h * 0.2 : 0);
      const n = Number(o.candles);
      for (const k of range(n)) {
        const [x, y] = n === 1 ? [0, 0] : [Math.cos(k * (6.283 / n)) * S * 0.17, Math.sin(k * (6.283 / n)) * S * 0.17];
        const c = Math.min(9, S * (n > 1 ? 0.24 : 0.34));
        const ch = bh * (0.52 - k * 0.12);
        out.push(P('lathe', x, y, 2, c, c, ch, 'opale', { prof: [1, 1, 1, 0.97] }), P('lathe', x, y, 2 + ch + 0.6, 1.5, 1.5, 3.2, 'brace', { prof: [0.4, 1, 0.8, 0.4, 0.05] }), P('cyl', x, y, 1.8 + ch, 0.3, 0.3, 1.2, 'plastica-nera'));
      }
      if (o.model === 'cylinder') {
        for (const z of spread(Math.max(6, Math.round(bh / 3)), 0, bh - 1.6)) out.push(hoop(0, 0, z, w, d, 1.6, body));
        for (const k of range(10)) out.push(rod([Math.cos(k * 0.628) * (w / 2 - 0.8), Math.sin(k * 0.628) * (d / 2 - 0.8), 0.8], [Math.cos(k * 0.628) * (w / 2 - 0.8), Math.sin(k * 0.628) * (d / 2 - 0.8), bh - 0.8], 1, body));
        out.push(P('cyl', 0, 0, 0.3, S * 0.92, S * 0.92, 1.6, body));
      } else {
        const t = Math.min(1.6, S * 0.07);
        out.push(P('rbox', 0, 0, 0, w, d, 2, body, { r: 0.4 }), P('rbox', 0, 0, bh - t, w, d, t, body, { r: 0.3 }));
        if (o.model === 'cage') out[out.length - 1] = P('tube', 0, 0, bh - t, w, d, t, body, { r: t / 2, rc: 0.4, closed: true, pts: [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]] });
        for (const [a, b] of CORNERS) out.push(P('box', a * (w / 2 - t / 2), b * (d / 2 - t / 2), 1.8, t, t, bh - 2, body));
        for (const s of [-1, 1]) out.push(P('box', s * (w / 2 - t * 0.6), 0, 2, 0.4, d - 2 * t, bh - 2 - t, 'vetro'), P('box', 0, s * (d / 2 - t * 0.6), 2, w - 2 * t, 0.4, bh - 2 - t, 'vetro'));
        if (o.model === 'classic') out.push(P('strut', 0, 0, bh - 0.2, w * 0.99, d * 0.99, h * 0.2, body, { r: S / 2, taper: 0.28, square: true }), P('rbox', 0, 0, hz - 0.4, w * 0.3, d * 0.3, 1.4, body, { r: 0.3 }));
      }
      out.push(pipe([[-w * (o.model === 'classic' ? 0.12 : 0.48), 0, hz], [-w * (o.model === 'classic' ? 0.14 : 0.4), 0, h - 0.6], [w * (o.model === 'classic' ? 0.14 : 0.4), 0, h - 0.6], [w * (o.model === 'classic' ? 0.12 : 0.48), 0, hz]], 1.1, body, Math.min(6, S * 0.2)));
      return out;
    },
  },
  'string-lights': {
    mats: { body: 'opale', detail: 'plastica-nera' },
    opts: [
      { k: 'step', label: 'Una lampadina ogni', range: () => [15, 80], def: () => 35 },
      { k: 'bulb', label: 'Lampadine', of: { drop: 'A goccia', globe: 'Tonde', lantern: 'Lanternine' }, def: 'drop' },
      { k: 'sag', label: 'Cavo morbido', on: true },
    ],
    make: ({ w, d, h, o, detail }) => {
      const n = Math.max(2, Math.round(w / Number(o.step)));
      const spans = Math.max(1, Math.round(w / 200));
      const sag = o.sag ? Math.min(34, (w / spans) * 0.1) : 0;
      const z = (x: number) => {
        const u = (((x + w / 2) / w) * spans) % 1;
        return h - 0.4 - sag * 4 * u * (1 - u);
      };
      const E = { extra: true };
      const out: Piece[] = [P('box', 0, 0, h - 0.4, 0.4, d, 0.4, detail)];
      out[0] = P('box', -w / 2 + 0.3, 0, 0, 0.6, d, h, detail);
      out[1] = P('box', w / 2 - 0.3, 0, 0, 0.6, d, h, detail);
      const pts = range(spans * 10 + 1).map((k): [number, number, number] => {
        const x = -w / 2 + (w * k) / (spans * 10);
        return [x, 0, k === spans * 10 ? h - 0.4 : z(x)];
      });
      out.push(pipe(pts, 0.6, detail, 6, E));
      for (const k of range(n)) {
        const x = -w / 2 + (w / n) * (k + 0.5);
        const q = z(x);
        out.push(P('cyl', x, 0, q - 3.4, 2, 2, 3.4, detail, E));
        if (o.bulb === 'lantern') out.push(P('lathe', x, 0, q - 19, 16, 16, 16, 'opale', { prof: range(15).map((i) => Math.max(0.3, Math.sin(Math.PI * (0.08 + (0.84 * i) / 14)) * (i % 2 ? 1 : 0.94))), ...E }));
        else out.push(P('lathe', x, 0, q - (o.bulb === 'globe' ? 9.6 : 10), o.bulb === 'globe' ? 6.6 : 4.4, o.bulb === 'globe' ? 6.6 : 4.4, o.bulb === 'globe' ? 6.6 : 7, 'led', { prof: o.bulb === 'globe' ? range(9).map((i) => Math.max(0.14, Math.sin((i / 8) * Math.PI))) : [0.12, 0.7, 1, 0.92, 0.62, 0.44], ...E }));
      }
      return out;
    },
  },
  planter: {
    mats: { body: 'fiori', detail: 'cemento' },
    pick: { detail: ['Vasca', ['cemento', 'terracotta', 'teak', 'legno-grigio', 'metallo-antracite', 'metallo-bianco', 'rattan']] },
    opts: [
      { k: 'kind', label: 'Piante', of: { flowers: 'Fiori', green: 'Verdi', lavender: 'Lavanda', grass: 'Graminacee', olive: 'Aromatiche' }, def: 'flowers' },
      { k: 'feet', label: 'Rialzata', on: false },
      { k: 'colour', label: 'Colore dei fiori', of: { pink: 'Rosa', red: 'Rossi', white: 'Bianchi', yellow: 'Gialli' }, def: 'pink', when: (o) => o.kind === 'flowers' },
    ],
    make: ({ w, d, h, o, detail }) => {
      const ph = h * (o.kind === 'grass' ? 0.42 : 0.52);
      const fz = o.feet ? Math.min(14, ph * 0.36) : 0;
      const t = 2.4;
      const out: Piece[] = [];
      if (wood(detail)) {
        const n = Math.max(2, Math.round((ph - fz) / 10));
        for (const k of range(n)) for (const s of [-1, 1]) out.push(board(0, s * (d / 2 - t / 2), fz + ((ph - fz) / n) * k, w, t, (ph - fz) / n - 0.5, detail, 0.4), P('rbox', s * (w / 2 - t / 2), 0, fz + ((ph - fz) / n) * k, t, d - 2 * t, (ph - fz) / n - 0.5, detail, { r: 0.4 }));
      } else out.push(P('loft', 0, 0, fz, w, d, ph - fz, detail, { rings: [[0, 0.95, 0.92, 0, 14], [0.9, 1, 1, 0, 14], [1, 0.995, 0.99, 0, 14], [1, 0.95, 0.9, 0, 14], [0.8, 0.94, 0.88, 0, 14]] }));
      if (o.feet) out.push(...legs4(w * 0.96, d * 0.96, fz + 0.5, 'block', 'metallo-nero', 1, 1.2));
      out.push(P('box', 0, 0, fz + (ph - fz) * 0.6, w - 2 * t - 1, d - 2 * t - 1, (ph - fz) * 0.24, 'marrone-nero'));
      const top = ph - (ph - fz) * 0.16;
      const n = Math.max(1, Math.round(w / Math.max(26, d * 0.8)));
      const bw = w / n;
      const COL: Record<string, string> = { pink: '#d9738c', red: '#c23b3b', white: '#f2ede2', yellow: '#e3b23c' };
      for (const [k, x] of spread(n, -w / 2 + bw / 2, w / 2 - bw / 2).entries()) {
        const H = (h - top) * (k ? 0.82 + 0.16 * ((k * 7) % 3) / 2 : 1);
        const g = (leaf: Piece['leaf'], ww: number, dd: number, hh: number, z = top, mat: MaterialKey = 'foglie', tint?: string) => out.push(P('leaves', x, 0, z, ww, dd, hh, mat, { leaf, seed: k * 3 + 2, tint }));
        if (o.kind === 'grass') g('grass', bw * 1.0, d, H, top, 'foglie', '#8d9a5b');
        else if (o.kind === 'lavender') {
          g('grass', bw * 0.9, d * 0.86, H * 0.55, top, 'foglie', '#7c8f6a');
          g('spike', bw * 0.92, d * 0.9, H, top, 'fiori-lavanda');
        } else if (o.kind === 'olive') g(k % 2 ? 'olive' : 'needle', bw, d, H, top, 'foglie', k % 2 ? '#8b9872' : '#5d7a55');
        else {
          g('crown', bw * 1.04, d, H * 0.94);
          if (o.kind === 'flowers') for (const q of range(9)) {
            const a = q * 2.4 + k;
            const r = Math.sqrt((q + 0.4) / 9);
            const s = 5.4 + (q % 3);
            out.push(P('leaves', x + Math.cos(a) * bw * 0.38 * r, Math.sin(a) * d * 0.36 * r, top + H * (0.99 - 0.36 * r * r) - s, s, s, s, 'fiori', { leaf: 'bloom', seed: q + k, tint: COL[String(o.colour)] }));
          }
        }
      }
      return out;
    },
  },
  'pot-plant': {
    mats: { body: 'foglie', detail: 'terracotta' },
    pick: { detail: ['Vaso', POTS] },
    opts: [
      { k: 'kind', label: 'Pianta', of: { crown: 'Cespuglio', kentia: 'Palma', olive: 'Olivo', snake: 'Sansevieria', flowers: 'Fiorita', topiary: 'A sfera' }, def: 'crown' },
      { k: 'pot', label: 'Vaso', of: { classic: 'Classico', cylinder: 'Cilindro', round: 'Tondo', stand: 'Su piedini' }, def: 'classic' },
    ],
    make: ({ w, d, h, o, detail }) => {
      const k = String(o.kind);
      if (['kentia', 'olive', 'snake'].includes(k)) return potted(k, String(o.pot), w, d, h, detail);
      const ph = Math.min(44, h * 0.42);
      const pw = Math.min(w, d) * 0.74;
      const out = pot(String(o.pot), 0, 0, 0, pw, pw, ph, detail);
      if (k === 'topiary') {
        const s = Math.min(w, d, (h - ph) * 0.8);
        out.push(P('strut', 0, 0, ph * 0.84, 3, 3, h - s - ph * 0.84 + s * 0.3, 'noce', { r: 1.4, taper: 0.8 }), P('leaves', 0, 0, h - s, w, d, s, 'foglie', { leaf: 'ball', seed: 3, tint: '#4f7038' }));
        return out;
      }
      out.push(P('leaves', 0, 0, ph * 0.84, w, d, h - ph * 0.84, 'foglie', { leaf: 'crown', seed: 6 }));
      if (k === 'flowers') for (const q of range(16)) {
        const a = q * 2.4;
        const r = Math.sqrt((q + 0.4) / 16);
        const s = 7 + (q % 3);
        const H = h - ph * 0.84;
        out.push(P('leaves', Math.cos(a) * w * 0.42 * r, Math.sin(a) * d * 0.42 * r, ph * 0.84 + H * (0.98 - 0.5 * r * r) - s, s, s, s, 'fiori', { leaf: 'bloom', seed: q }));
      }
      return out;
    },
  },
  'olive-tree': {
    mats: { body: 'foglie', detail: 'terracotta' },
    pick: { detail: ['Vaso', POTS] },
    opts: [{ k: 'kind', label: 'Albero', of: { olive: 'Olivo', citrus: 'Agrume', bay: 'Alloro a sfera' }, def: 'olive' }, { k: 'pot', label: 'Vaso', of: { classic: 'Classico', cylinder: 'Cilindro', round: 'Tondo' }, def: 'classic' }],
    make: ({ w, d, h, o, detail }) => {
      if (o.kind === 'olive') return potted('olive', String(o.pot), w, d, h, detail);
      const ph = Math.min(48, h * 0.24);
      const pw = Math.min(Math.min(w, d) * 0.6, ph * 1.3);
      const ch = o.kind === 'bay' ? Math.min(w, d, h * 0.46) : h * 0.52;
      const out = [...pot(String(o.pot), 0, 0, 0, pw, pw, ph, detail), P('strut', 0, 0, ph * 0.84, 5, 5, h - ch - ph * 0.84 + ch * 0.35, 'noce', { r: 2.4, taper: 0.7 }), P('leaves', 0, 0, h - ch, w, d, ch, 'foglie', { leaf: o.kind === 'bay' ? 'hedge' : 'crown', seed: 8, tint: '#466b33' })];
      if (o.kind === 'citrus') for (const q of range(14)) {
        const a = q * 2.4;
        const v = 0.16 + 0.68 * (q / 13);
        const r = Math.sin(Math.PI * v) ** 0.6 * 0.42;
        out.push(P('lathe', Math.cos(a) * w * r, Math.sin(a) * d * r, h - ch + ch * v - 3, 7, 7, 7.4, 'frutti', { prof: range(9).map((i) => Math.max(0.1, Math.sin((i / 8) * Math.PI))) }));
      }
      return out;
    },
  },
  'vertical-garden': {
    mats: { body: 'teak', detail: 'metallo-antracite' },
    pick: { body: ['Pannello', ['teak', 'legno-grigio', 'noce', 'metallo-antracite', 'metallo-bianco']], detail: ['Vaschette', ['metallo-antracite', 'metallo-bianco', 'terracotta', 'teak', 'cemento']] },
    opts: [
      { k: 'rows', label: 'File', count: (m) => [1, clamp(Math.floor(m.h / 24), 1, 8)], def: (m) => clamp(Math.round(m.h / 34), 1, 8) },
      { k: 'mix', label: 'Con fiori', on: true },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const n = Number(o.rows);
      const H = h / n;
      const out: Piece[] = [...[-1, 1].map((s) => P('rbox', s * (w / 2 - 2.5), -d / 2 + 1.6, 0, 5, 3.2, h, body, { r: 0.5, grain: 'z' }))];
      const m = Math.max(3, Math.round(h / 12));
      for (const k of range(m)) out.push(board(0, -d / 2 + 3.6, (h / m) * k + 0.6, w - 1, 1.6, h / m - 1.6, body, 0.4));
      const ph = Math.min(13, H * 0.42);
      const pd = d - 5;
      for (const k of range(n)) {
        const z = H * k + 2;
        out.push(P('loft', 0, 2.3, z, w - 7, pd, ph, detail, { rings: [[0, 0.97, 0.72, -0.2, 14], [0.95, 1, 1, 0, 14], [1, 0.995, 0.98, 0, 14], [1, 0.975, 0.88, 0, 14], [0.8, 0.97, 0.84, 0, 14]] }), P('box', 0, 2, z + ph * 0.6, w - 9, pd * 0.7, ph * 0.22, 'marrone-nero'));
        const q = Math.max(2, Math.round((w - 8) / 24));
        for (const [i, x] of spread(q, -(w - 8) / 2 + (w - 8) / (2 * q), (w - 8) / 2 - (w - 8) / (2 * q)).entries()) {
          const s = (i * 5 + k * 3) % 4;
          const lh = (H - ph) * [0.86, 0.72, 0.95, 0.8][s];
          out.push(P('leaves', x, 2.2, z + ph * 0.72, (w - 8) / q, d - 5, lh, s === 3 && o.mix ? 'fiori-lavanda' : 'foglie', { leaf: (['crown', 'grass', 'broad', o.mix ? 'spike' : 'olive'] as const)[s], seed: i + k * 7, tint: s === 1 ? '#87a05a' : undefined }));
        }
      }
      return out;
    },
  },
  bbq: {
    mats: { body: 'metallo-nero', front: 'teak', detail: 'metallo-antracite' },
    pick: { body: ['Coperchio', ['metallo-nero', 'inox', 'smalto', 'terracotta', 'metallo-antracite']], front: ['Ripiani', ['teak', 'legno-grigio', 'inox', 'metallo-antracite']] },
    opts: [
      { k: 'model', label: 'Tipo', of: { gas: 'A gas', kettle: 'A carbone tondo', kamado: 'Kamado' }, def: 'gas' },
      { k: 'sides', label: 'Ripiani laterali', on: true },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const out: Piece[] = [];
      const f = d / 2;
      if (o.model === 'gas') {
        const cw = o.sides ? w * 0.54 : w;
        const cz = h * 0.6;
        out.push(P('box', 0, 0, 6, cw, d - 8, cz - 14, detail), ...CORNERS.map(([a, b]) => P('cyl', a * (cw / 2 - 5), b * (d / 2 - 9), 0, 3, 7, 7, 'plastica-nera', { axis: 'x' })));
        for (const s of [-1, 1]) out.push(P('box', s * cw * 0.25, f - 3.6, 9, cw / 2 - 1.2, 1.2, cz - 20, detail), P('rbox', s * 4, f - 2.4, cz * 0.4, 1.2, 1.4, 16, 'inox', { r: 0.4 }));
        out.push(P('rbox', 0, 0.5, cz - 10, cw + 1, d - 5, 12, 'inox', { r: 1 }), ...spread(Math.max(3, Math.round(cw / 16)), -cw * 0.36, cw * 0.36).map((x) => dial(x, f - 1.4, cz - 7.4, 5, 2.6, 'plastica-nera')));
        const lh = h - cz - 2;
        out.push(P('loft', 0, -1, cz + 2, cw, d - 7, lh, body, { rings: [[0, 1, 1, 0, 9], [0.36, 1, 1, 0, 9], [0.62, 0.995, 0.93, -0.05, 9], [0.84, 0.985, 0.76, -0.12, 9], [0.96, 0.97, 0.5, -0.18, 9], [1, 0.94, 0.3, -0.2, 9]] }), P('cyl', 0, f - 1.2, cz + 2 + lh * 0.3, cw * 0.7, 2.2, 2.2, 'inox', { axis: 'x' }), ...[-1, 1].map((s) => P('box', s * cw * 0.3, f - 3, cz + 2.4 + lh * 0.3, 1.4, 4, 1.4, 'inox')), dial(0, f - 4, cz + 2 + lh * 0.42, 6, 1.4, 'opale'));
        if (o.sides) for (const s of [-1, 1]) out.push(P('slab', s * (cw / 2 + (w - cw) / 4 + 0.4), 0, cz - 3, (w - cw) / 2 - 0.8, d - 8, 2.6, front, { rc: 1.4, r: 0.6, grain: 'x' }), rod([s * (cw / 2), 0, cz - 13], [s * (cw / 2 + (w - cw) / 3), 0, cz - 3.4], 1.4, detail));
      } else {
        const kam = o.model === 'kamado';
        const S = Math.min(d, o.sides ? w * 0.6 : w);
        const R = S / 2;
        const bz = h * (kam ? 0.3 : 0.42);
        const top = h - (kam ? 9 : 5);
        const mid = bz + (top - bz) * 0.52;
        out.push(P('lathe', 0, 0, bz, S, S, mid - bz, body, { prof: kam ? [0.55, 0.8, 0.95, 1, 1] : [0.2, 0.62, 0.84, 0.96, 1] }), P('lathe', 0, 0, mid + 1, S, S, top - mid - 1, body, { prof: kam ? [1, 0.99, 0.93, 0.8, 0.55, 0.32] : [1, 0.98, 0.9, 0.74, 0.5, 0.15] }), hoop(0, 0, mid - 0.6, S, S, 2.4, 'inox'));
        out.push(P('lathe', 0, 0, top - 1, kam ? 13 : 8, kam ? 13 : 8, h - top + 1, kam ? 'plastica-nera' : 'inox', { prof: [1, 1, 0.9, 0.6] }), P('cyl', 0, R - 0.5, mid + 5, S * 0.34, 2.6, 2.6, 'teak', { axis: 'x' }), dial(-R * 0.4, R * 0.78, mid + (top - mid) * 0.45, 6, 1.4, 'opale'));
        for (const k of range(kam ? 4 : 3)) {
          const a = k * (6.283 / (kam ? 4 : 3)) + (kam ? 0.785 : -1.571);
          out.push(rod([Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95, kam ? 7 : 1], [Math.cos(a) * R * (kam ? 0.95 : 0.5), Math.sin(a) * R * (kam ? 0.95 : 0.5), kam ? mid - 4 : bz + 5], 2.4, detail), P('cyl', Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95, 0, 3, 7, 7, 'plastica-nera', { axis: 'x' }));
        }
        out.push(hoop(0, 0, h * 0.18, S * 0.96, S * 0.96, 1.6, detail));
        if (o.sides) for (const s of [-1, 1]) out.push(P('slab', s * (R + (w / 2 - R) / 2), 0, mid - 5, w / 2 - R, d * 0.52, 2.4, front, { rc: 2, r: 0.6 }), rod([s * R * 0.9, 0, mid - 6], [s * (w / 2 - 6), 0, mid - 6], 1.4, detail));
        if (S < d) out.push(P('box', 0, -d / 2 + 0.1, 0, 0.1, 0.1, 0.1, detail), P('box', 0, d / 2 - 0.1, 0, 0.1, 0.1, 0.1, detail));
      }
      return out;
    },
  },
  'out-rug': { mats: { body: 'tessuto-verde', front: 'tessuto-esterno' }, pick: { body: ['Tappeto', ['tessuto-verde', 'tessuto-grigio-scuro', 'tessuto-beige', 'velluto-blu', 'terracotta', 'rattan']], front: (o) => (o.pattern === 'plain' ? null : ['Disegno', OUT_FABRICS]) }, opts: [RUG_OPTS[0], { ...RUG_OPTS[1], def: 'stripes' } as OptDef], make: (c) => rug({ ...c, o: { ...c.o, fringe: false } }) },
  'storage-box': {
    mats: { body: 'rattan', front: 'metallo-antracite' },
    pick: { body: ['Cassa', [...OUTDOOR, 'cemento']], front: ['Coperchio', ['metallo-antracite', 'teak', 'legno-grigio', 'metallo-bianco', 'plastica-nera']] },
    opts: [
      { k: 'model', label: 'Fronte', of: { woven: 'Intrecciato', slats: 'Doghe orizzontali', boards: 'Doghe verticali' }, def: 'woven' },
      { k: 'cushion', label: 'Coperchio imbottito', on: false },
    ],
    make: ({ w, d, h, o, body, front }) => {
      const lid = o.cushion ? 9 : 4;
      const H = h - lid;
      const out: Piece[] = [P('box', 0, 0, 3, w - 5, d - 5, H - 3, 'marrone-nero'), ...CORNERS.map(([a, b]) => P('rbox', a * (w / 2 - 2.6), b * (d / 2 - 2.6), 0, 5, 5, H, body === 'rattan' ? 'metallo-antracite' : body, { r: 0.8, grain: 'z' }))];
      const faces: [number, number, number, boolean][] = [[0, d / 2 - 1.4, w - 10, true], [0, -d / 2 + 1.4, w - 10, true], [w / 2 - 1.4, 0, d - 10, false], [-w / 2 + 1.4, 0, d - 10, false]];
      for (const [x, y, L, hor] of faces) {
        if (o.model === 'boards') for (const s of spread(Math.max(2, Math.round(L / 9)), -L / 2 + 4.5, L / 2 - 4.5)) out.push(P('rbox', hor ? s : x, hor ? y : s, 2, hor ? 8 : 1.8, hor ? 1.8 : 8, H - 2.4, body, { r: 0.4, grain: 'z' }));
        else {
          const step = o.model === 'woven' ? 2.4 : 9;
          const n = Math.max(2, Math.round((H - 3) / step));
          for (const k of range(n)) out.push(P('rbox', x, y, 2 + ((H - 3) / n) * k, hor ? L : 1.8, hor ? 1.8 : L, (H - 3) / n - (o.model === 'woven' ? 0.15 : 0.8), body, { r: o.model === 'woven' ? 0.85 : 0.5, grain: 'x' }));
        }
      }
      if (o.cushion) out.push(P('slab', 0, 0, H, w, d, 2.4, front, { rc: 1.4, r: 0.6 }), pad('floor', 0, 0, H + 2.2, w - 1, d - 1, lid - 2.2, 'tessuto-esterno'));
      else out.push(P('slab', 0, 0, H, w, d, lid, front, { rc: 2.2, r: 1.2, grain: 'x' }));
      return out;
    },
  },
  'out-shower': {
    mats: { body: 'teak', detail: 'metallo-cromo' },
    pick: { body: ['Colonna', ['teak', 'legno-grigio', 'metallo-antracite', 'inox', 'cemento', 'pietra']], detail: ['Rubinetti', ['metallo-cromo', 'metallo-nero', 'ottone', 'inox']] },
    opts: [
      { k: 'head', label: 'Soffione', of: { round: 'Tondo', square: 'Quadrato' }, def: 'round' },
      { k: 'tray', label: 'Pedana', on: true },
      { k: 'hand', label: 'Doccetta', on: true },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const yb = -d / 2 + 6;
      const out: Piece[] = [];
      if (o.tray) out.push(...slats(0, 0, 1.8, w, d, 2.4, wood(body) ? body : 'teak', 7, 1), ...[-0.4, 0.4].map((s) => P('box', s * w, 0, 0, 5, d - 2, 1.9, 'plastica-nera')));
      else out.push(P('slab', 0, 0, 0, w, d, 1.2, 'pietra', { rc: 2, r: 0.4 }));
      out.push(P('rbox', 0, yb, 1, Math.min(18, w * 0.4), 9, h - 1, body, { r: 1, grain: 'z' }));
      const f = yb + 4.5;
      const dia = Math.min(24, w * 0.5);
      out.push(pipe([[0, f - 1, h - 9], [0, f + dia * 0.62, h - 9], [0, f + dia * 0.62, h - 12]], 2.2, detail, 3), o.head === 'square' ? P('slab', 0, f + dia * 0.62, h - 13.2, dia, dia, 1.4, detail, { rc: 1, r: 0.3 }) : P('lathe', 0, f + dia * 0.62, h - 14, dia, dia, 2.4, detail, { prof: [0.96, 1, 0.7, 0.15] }));
      out.push(P('lathe', 0, f + 0.6, 0, 0.1, 0.1, 0.1, detail), dial(0, f + 0.6, 102, 7.4, 2, detail), rod([0, f + 1, 105.7], [0, f + 6, 109], 1.3, detail));
      if (o.hand) out.push(dial(0, f + 0.8, 66, 5, 2, detail), rod([4, f + 1.4, 122], [4, f + 6, 136], 1.9, detail), dial(4, f + 6.4, 133, 7.4, 1.8, detail), pipe([[4, f + 1.4, 122], [9, f + 3, 88], [5, f + 3.4, 60], [0, f + 1.6, 68]], 0.9, detail, 12), P('rbox', 4, f + 0.6, 120, 2.6, 3, 4, detail, { r: 0.6 }));
      return out;
    },
  },
  'garden-bench': {
    mats: { body: 'teak', front: 'tessuto-esterno', detail: 'metallo-nero' },
    pick: { body: ['Doghe', ['teak', 'legno-grigio', 'noce', 'metallo-antracite', 'smalto']], front: (o) => (o.cushion ? CUSHIONS : null), detail: ['Fianchi', ['metallo-nero', 'metallo-antracite', 'metallo-bianco', 'teak', 'legno-grigio', 'cemento']] },
    opts: [
      { k: 'model', label: 'Fianchi', of: { cast: 'In ghisa', square: 'Dritti', block: 'Blocchi' }, def: 'cast' },
      { k: 'back', label: 'Schienale', on: true },
      { k: 'cushion', label: 'Cuscino', on: false },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const out: Piece[] = [];
      const sz = o.back ? clamp(h * 0.54, 36, 46) : h - (o.cushion ? 6 : 0);
      const back = !!o.back;
      const lean = back ? 9 : 0;
      const y0 = -d / 2;
      for (const s of [-1, 1]) {
        const x = s * (w / 2 - (o.model === 'block' ? 9 : 3));
        if (o.model === 'block') out.push(P('rbox', x, back ? 2 : 0, 0, 18, back ? d - 4 : d, sz - 3, detail, { r: 1 }), ...(back ? [P('strut', s * (w / 2 - 14), y0 + 2 + lean / 2, sz - 12, 4, lean + 4, h - sz + 12, detail === 'cemento' ? 'metallo-nero' : detail, { r: 2, taper: 1, square: true, lean: [0, -lean] })] : []));
        else if (o.model === 'square' || !back) {
          out.push(P('rbox', x, d / 2 - 2.4, 0, 5, 4.4, back ? sz + 18 : sz - 2.4, detail, { r: 0.6 }), back ? P('strut', x, y0 + 2.4 + lean / 2, 0, 4.6, lean + 4.6, h, detail, { r: 2.3, taper: 1, square: true, lean: [0, -lean] }) : P('rbox', x, y0 + 2.4, 0, 5, 4.4, sz - 2.4, detail, { r: 0.6 }), P('rbox', x, 0, sz - 7, 4.4, d - 8, 4.4, detail, { r: 0.6 }));
          if (back) out.push(P('rbox', x, 0.6, sz + 17, 6, d - 5, 3, wood(detail) ? detail : body, { r: 0.9 }));
        } else {
          // fianco curvo: gambe a S, bracciolo a ricciolo
          const f = d / 2;
          out.push(pipe([[x, f - 2.4, 1.8], [x, f - 7, sz * 0.5], [x, f - 4.5, sz - 3], [x, f - 6, sz + 12], [x, f - 1.8, sz + 18], [x, f - 6, sz + 22], [x, y0 + 14, sz + 19], [x, y0 + 7, sz + 16]], 3.6, detail, 7), pipe([[x, y0 + 1.8, 1.8], [x, y0 + 12, sz * 0.5], [x, y0 + 11.4, sz - 2], [x, y0 + 7, sz + (h - sz) * 0.5], [x, y0 + 1.8, h - 1.8]], 3.6, detail, 9), pipe([[x, f - 5, sz - 4.2], [x, 0, sz - 5], [x, y0 + 11, sz - 4.2]], 3.2, detail, 8), pipe([[x, f - 7, sz * 0.45], [x, 0, sz * 0.62], [x, y0 + 11, sz * 0.45]], 2.2, detail, 8));
        }
      }
      const iw = w - (o.model === 'block' ? 0 : 1.4);
      const ys = back ? y0 + 12 : y0;
      out.push(...slats(0, (ys + d / 2) / 2, sz - 2.6, iw, d / 2 - ys, 2.6, body, 8.5, 1.4));
      if (back) for (const k of range(4)) {
        const z = h - 8.4 - k * ((h - sz - 6) / 4);
        if (z < sz + 5) continue;
        out.push(board(0, y0 + 5 + lean * ((h - z - 4) / (h - sz)), z, iw, 2.2, Math.min(7.6, (h - sz - 6) / 4 - 1.2), body, 0.7));
      }
      if (o.cushion) out.push(pad('floor', 0, (ys + d / 2) / 2 + 0.4, sz - 0.3, iw - 12, d / 2 - ys - 2, 6.3, front));
      return out;
    },
  },
  daybed: {
    mats: { body: 'teak', front: 'tessuto-esterno' },
    pick: { body: FRAME, front: CUSHIONS },
    opts: [
      { k: 'top', label: 'Copertura', of: { cloth: 'Telo teso', slats: 'Doghe', none: 'Senza' }, def: 'cloth' },
      { k: 'curtains', label: 'Tende agli angoli', on: true, when: (o) => o.top !== 'none' },
      { k: 'pillows', label: 'Cuscini', count: [2, 6], def: 4 },
    ],
    make: ({ w, d, h, o, body, front }) => {
      const out: Piece[] = [];
      const t = 7;
      const bz = 28;
      for (const [a, b] of CORNERS) out.push(P('rbox', a * (w / 2 - t / 2), b * (d / 2 - t / 2), 0, t, t, h - 5, body, { r: 1, grain: 'z' }));
      for (const s of [-1, 1]) out.push(board(0, s * (d / 2 - t / 2), h - t, w, t - 1, t, body, 1), P('rbox', s * (w / 2 - t / 2), 0, h - t + 0.1, t - 1, d - t, t - 0.2, body, { r: 1 }), board(0, s * (d / 2 - t / 2), 10, w - 2 * t + 0.5, 4, bz - 10, body, 1), P('rbox', s * (w / 2 - t / 2), 0, 10, 4, d - 2 * t + 0.5, bz - 10, body, { r: 1 }));
      out.push(...slats(0, 0, bz - 3, w - 2 * t, d - 2 * t, 2.4, body, 11, 3), pad('floor', 0, 0, bz - 0.6, w - 10, d - 10, 18, front));
      const st = bz + 17;
      const n = Number(o.pillows);
      for (const [k, x] of spread(n, -w / 2 + 34, w / 2 - 34).entries()) out.push(backPad('pillow', x, -d / 2 + (k % 2 ? 40 : 30), st - 1, 54, 16, 44, 22, front, { tint: ['#e3dccb', '#8a9a7b', '#c98d62', '#d9c9a8', '#6f8790', '#b7aa92'][k] }));
      out.push(pad('floor', w * 0.12, d * 0.24, st - 1.2, w * 0.52, 44, 2.2, 'lana', { pipe: false, yaw: 8, tint: '#c9bda6' }));
      if (o.top === 'cloth') out.push(P('cushion', 0, 0, h - 3.4, w - 9, d - 9, 1.6, front, { r: 0.6, puff: 0.4 }));
      if (o.top === 'slats') out.push(...slats(0, 0, h - 4, w - t, d - t, 2.4, body, 14, 7));
      if (o.top !== 'none' && o.curtains) for (const [a, b] of CORNERS) out.push(P('sheet', a * (w / 2 - t - 12), b * (d / 2 - t / 2), 12, 24, 7, h - t - 13, 'velo', { folds: 4, seed: a + 2 * b + 4 }), hoop(a * (w / 2 - t - 12), b * (d / 2 - t / 2), h * 0.44, 24.6, 8, 1, front));
      return out;
    },
  },
};
