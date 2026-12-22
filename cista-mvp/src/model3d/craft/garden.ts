import type { Piece } from '../build';
import type { MaterialKey } from '../spec';
import { slats } from './outdoor';
import { ball, board, circle, clamp, CORNERS, dial, hoop, METALS, OUT_FABRICS, P, pad, pipe, plate, range, rod, spread, STONES, WOODS, type Crafts } from './kit';

/** Giardino: acqua, gioco, strutture coperte, percorsi, confini, alberi, luci e fuoco. */
const TIMBER: MaterialKey[] = ['teak', 'legno-grigio', 'noce', 'rovere-nero', 'metallo-antracite', 'metallo-bianco'];
const PAVING: MaterialKey[] = ['pietra', 'cemento', 'marmo', 'terracotta', 'teak', 'legno-grigio'];
const pick = (label: string, options: MaterialKey[]): [string, MaterialKey[]] => [label, options];
/** variazione ripetibile tra 0 e 1 */
const rnd = (k: number) => {
  const v = Math.sin(k * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** cornice di quattro bordi, giunti a filo */
function frame(w: number, d: number, b: number, z: number, h: number, mat: MaterialKey, r = 0.8): Piece[] {
  return [...[-1, 1].map((s) => P('rbox', 0, s * (d / 2 - b / 2), z, w, b, h, mat, { r, grain: 'x' as const })), ...[-1, 1].map((s) => P('rbox', s * (w / 2 - b / 2), 0, z, b, d - 2 * b, h, mat, { r }))];
}
/** muratura a conci sfalsati, con le fughe in ombra */
function stones(x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey, style: string, seed = 1): Piece[] {
  if (style === 'plain') return [P('rbox', x, y, z, w, d, h, mat, { r: 1 })];
  const ch = style === 'brick' ? 7 : 15;
  const len = style === 'brick' ? 24 : 34;
  const n = Math.max(1, Math.round(h / ch));
  const H = h / n;
  const out: Piece[] = [P('box', x, y, z, w - 2.4, d - 2.4, h - 0.3, 'cemento')];
  for (const k of range(n)) {
    const m = Math.max(1, Math.round(w / len));
    let x0 = -w / 2;
    const cuts = range(m + 1).map((i) => clamp(-w / 2 + (w / m) * (i + (k % 2 ? 0.5 : 0) + (style === 'brick' ? 0 : (rnd(i + k * 9 + seed) - 0.5) * 0.4)), -w / 2, w / 2));
    for (const q of [...cuts.slice(k % 2 ? 0 : 1), w / 2]) {
      // niente schegge in fondo alla fila: l'ultimo concio arriva a filo
      const c = w / 2 - q < 9 ? w / 2 : q;
      if (c - x0 < 5) continue;
      const e = style === 'brick' ? 0 : rnd(c + k * 3.1) * 1.1;
      out.push(P('rbox', x + (x0 + c) / 2, y, z + H * k, c - x0 - 0.7, d - e, H - 0.7, mat, { r: style === 'brick' ? 0.4 : 1.3 }));
      x0 = c;
    }
  }
  return out;
}
const MASONRY = { k: 'laid', label: 'Muratura', of: { stone: 'Pietra a conci', brick: 'Mattoni', plain: 'Liscia' }, def: 'stone' };

/** albero: tronco che si divide in rami, chiome a masse sovrapposte */
function tree(w: number, d: number, h: number, trunkH: number, t: number, bark: MaterialKey, tint: string | undefined, masses: number, seed = 1): Piece[] {
  const out: Piece[] = [P('lathe', 0, 0, 0, t * 1.7, t * 1.7, t * 1.1, bark, { prof: [1, 0.72, 0.6, 0.55] }), P('strut', 0, 0, 0, t, t, trunkH + (h - trunkH) * 0.4, bark, { r: t / 2, taper: 0.5 })];
  const ch = h - trunkH;
  if (masses === 1) {
    out.push(P('leaves', 0, 0, trunkH, w, d, ch, 'foglie', { leaf: 'crown', seed, tint }));
    return out;
  }
  // masse laterali più basse, una centrale in cima: insieme riempiono l'ingombro
  for (const k of range(masses)) {
    const a = (k / masses) * Math.PI * 2 + seed;
    const [cw, cd, H] = [w * 0.56, d * 0.56, ch * (0.6 + 0.08 * rnd(k + seed))];
    const x = Math.cos(a) * (w / 2 - cw / 2);
    const y = Math.sin(a) * (d / 2 - cd / 2);
    const z = trunkH + ch * 0.12 * rnd(k * 3 + seed);
    out.push(P('leaves', x, y, z, cw, cd, H, 'foglie', { leaf: 'crown', seed: seed + k * 5, tint }), rod([0, 0, trunkH * 0.86], [x * 0.75, y * 0.75, z + H * 0.35], t * 0.36, bark));
  }
  out.push(P('leaves', 0, 0, trunkH + ch * 0.26, w * 0.68, d * 0.68, ch * 0.74, 'foglie', { leaf: 'crown', seed: seed + 40, tint }));
  return out;
}
/** tetto a due falde con colmo da davanti a dietro: due lastre inclinate */
function gable(w: number, d: number, z: number, h: number, mat: MaterialKey, t = 5): Piece[] {
  const L = Math.hypot(w / 2, h - t);
  const a = (Math.atan2(h - t, w / 2) * 180) / Math.PI;
  return [
    ...[-1, 1].map((s) => P('box', s * (w / 2), 0, z, t, d, L, mat, { tilt: 90 - a, tiltDir: s > 0 ? 270 : 90, extra: true, grain: 'z' as const })),
    P('cyl', 0, 0, z + h - t * 1.1, t * 1.6, d + 0.4, t * 1.1, mat, { axis: 'y' }),
    P('box', 0, 0, z, w, d - 1, 0.2, mat),
  ];
}
const fire = (x: number, y: number, z: number, s: number): Piece[] => [
  ...range(7).map((k) => {
    const a = k * 0.9;
    const h = s * (0.7 + 0.6 * rnd(k));
    return P('lathe', x + Math.cos(a) * s * 0.28 * (k ? 1 : 0), y + Math.sin(a) * s * 0.28 * (k ? 1 : 0), z, s * 0.42, s * 0.42, h, 'brace', { prof: [0.5, 1, 0.9, 0.6, 0.3, 0.05], tint: k % 3 ? '#ff9a34' : '#ffd070' });
  }),
];
const GLASS = 'vetro' as const;
const FLOWERS = { mix: 'Miste', pink: 'Rosa', white: 'Bianchi', yellow: 'Gialli', blue: 'Viola' };
const PETALS: Record<string, string[]> = { mix: ['#d9738c', '#f2ede2', '#e3b23c', '#8f7bbd'], pink: ['#d9738c', '#eaa3b2', '#c64d6e'], white: ['#f4f0e6', '#ece5d4'], yellow: ['#e3b23c', '#f0cf6a'], blue: ['#8f7bbd', '#6f79c0', '#b3a3d8'] };

export const GARDEN: Crafts = {
  pool: {
    mats: { body: 'pietra', front: 'acqua', detail: 'metallo-cromo' },
    pick: { body: pick('Bordo', PAVING), detail: (o) => (o.entry === 'ladder' ? pick('Scaletta', ['metallo-cromo', 'inox', 'metallo-bianco', 'metallo-nero']) : null) },
    opts: [
      { k: 'shape', label: 'Forma', of: { rect: 'Rettangolare', soft: 'Angoli tondi', oval: 'Ovale' }, def: 'rect' },
      { k: 'edge', label: 'Larghezza del bordo', range: (m) => [20, Math.min(60, Math.round(m.d * 0.18))], def: () => 30 },
      { k: 'entry', label: 'Entrata', of: { ladder: 'Scaletta', steps: 'Gradini', none: 'Nessuna' }, def: 'ladder' },
      { k: 'light', label: 'Faretti nell’acqua', on: true },
      { k: 'colour', label: 'Rivestimento', of: { blue: 'Azzurro', sand: 'Sabbia', deep: 'Blu scuro', green: 'Verde' }, def: 'blue' },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const e = Number(o.edge);
      const [iw, id] = [w - 2 * e, d - 2 * e];
      const S = Math.min(w, d);
      const E = o.shape === 'oval' ? 2.3 : o.shape === 'soft' ? 6 : 60;
      const top = 10;
      const tint = { blue: '#4fb0cc', sand: '#8fc4bd', deep: '#1f6a94', green: '#4d9a8c' }[String(o.colour)];
      const lo: Piece[] = [P('loft', 0, 0, 0, w, d, top, body, { rings: [[0, 1, 1, 0, E], [0.9, 1, 1, 0, E], [1, 1 - 0.8 / w, 1 - 0.8 / d, 0, E], [1, iw / w, id / d, 0, E], [0.9, (iw - 2) / w, (id - 2) / d, 0, E], [0.2, (iw - 2) / w, (id - 2) / d, 0, E]] })];
      lo.push(P('loft', 0, 0, 0.4, iw + 3, id + 3, 6, 'acqua', { tint, rings: [[0, 1, 1, 0, E], [1, 1, 1, 0, E]] }));
      if (o.shape === 'rect') {
        // giunti tra le lastre del bordo
        for (const x of spread(Math.max(2, Math.round(w / 60) + 1), -w / 2, w / 2).slice(1, -1)) for (const s of [-1, 1]) lo.push(P('box', x, s * (d / 2 - e / 2), top - 0.15, 0.7, e - 1, 0.3, 'fessura'));
        for (const y of spread(Math.max(2, Math.round(id / 60) + 1), -id / 2, id / 2)) for (const s of [-1, 1]) lo.push(P('box', s * (w / 2 - e / 2), y, top - 0.15, e - 1, 0.7, 0.3, 'fessura'));
      }
      if (o.light) for (const x of spread(Math.max(2, Math.round(iw / 260)), -iw * 0.34, iw * 0.34)) lo.push(dial(x, -id / 2 + (o.shape === 'rect' ? 1 : id * 0.06), 0.8, 9, 1, 'led', { extra: true }));
      if (o.entry === 'ladder') for (const s of [-1, 1]) {
        const x = iw / 2 - S * 0.22 + s * 22;
        const y = -id / 2;
        lo.push(pipe([[x, y - e * 0.6, top - 1], [x, y - e * 0.6, h - 6], [x, y - 4, h - 2.2], [x, y + 12, h - 22], [x, y + 12, 5]], 4.2, detail, 12));
      }
      if (o.entry === 'steps') for (const k of range(3)) lo.push(P('rbox', -iw / 2 + 16 + k * 26, 0, 1, 27, Math.min(id * 0.7, 220), 7.4 - k * 1.2, body, { r: 0.8, extra: true }));
      return lo;
    },
  },
  'hot-tub': {
    mats: { body: 'legno-grigio', front: 'acqua', detail: 'smalto' },
    pick: { body: pick('Rivestimento', ['legno-grigio', 'teak', 'noce', 'rovere-nero', 'rattan', 'metallo-antracite']), detail: pick('Vasca', ['smalto', 'cemento', 'metallo-antracite', 'pietra']) },
    opts: [
      { k: 'shape', label: 'Forma', of: { square: 'Quadrata', round: 'Tonda' }, def: 'square' },
      { k: 'step', label: 'Gradino', on: true },
      { k: 'light', label: 'Luci', on: true },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const round = o.shape === 'round';
      const E = round ? 2 : 9;
      const out: Piece[] = [P('loft', 0, 0, 3, w * 0.965, d * 0.965, h - 26, 'marrone-nero', { rings: [[0, 1, 1, 0, E], [1, 1, 1, 0, E]] })];
      // doghe verticali tutto attorno, ognuna girata verso l'esterno
      if (round) {
        const n = Math.round((Math.PI * w) / 11);
        for (const k of range(n)) {
          const a = (k / n) * Math.PI * 2;
          out.push(P('rbox', Math.cos(a) * (w / 2 - 3.4), Math.sin(a) * (d / 2 - 3.4), 2, 10.2, 2.6, h - 8, body, { r: 0.6, grain: 'z', yaw: 90 + (a * 180) / Math.PI }));
        }
        for (const z of [h * 0.18, h * 0.72]) out.push(hoop(0, 0, z, w - 3.2, d - 3.2, 1.6, 'metallo-nero'));
      } else {
        for (const s of [-1, 1]) {
          for (const x of spread(Math.round(w / 11), -w / 2 + 8, w / 2 - 8)) out.push(P('rbox', x, s * (d / 2 - 3), 2, (w - 16) / Math.round(w / 11) - 0.7, 2.6, h - 8, body, { r: 0.5, grain: 'z' }));
          for (const y of spread(Math.round(d / 11), -d / 2 + 8, d / 2 - 8)) out.push(P('rbox', s * (w / 2 - 3), y, 2, 2.6, (d - 16) / Math.round(d / 11) - 0.7, h - 8, body, { r: 0.5, grain: 'z' }));
        }
        for (const [a, b] of CORNERS) out.push(P('cyl', a * (w / 2 - 5.4), b * (d / 2 - 5.4), 2, 7.4, 7.4, h - 8, 'metallo-antracite'));
      }
      out.push(P('loft', 0, 0, h - 24, w, d, 24, detail, { rings: [[0.7, 0.98, 0.98, 0, E], [0.78, 1, 1, 0, E], [0.92, 1, 1, 0, E], [1, 0.965, 0.965, 0, E], [0.99, 0.84, 0.84, 0, E], [0.92, 0.79, 0.79, 0, E], [0, 0.72, 0.72, 0, E]] }), P('loft', 0, 0, h - 14, w * 0.79, d * 0.79, 4, 'acqua', { tint: '#57b4c8', rings: [[0, 1, 1, 0, E], [1, 1, 1, 0, E]] }));
      for (const [a, b] of CORNERS) {
        const q = round ? 0.285 : 0.31;
        out.push(P('cushion', a * w * q, b * d * q, h - 9, 30, 9, 8, 'plastica-nera', { r: 3.4, puff: 0.2, yaw: a * b > 0 ? 45 : -45 }));
        if (o.light) out.push(P('cyl', a * w * 0.18, b * d * (round ? 0.33 : 0.37), h - 10.2, 5, 5, 0.6, 'led'));
      }
      for (const k of range(14)) out.push(P('cyl', (rnd(k) - 0.5) * w * 0.5, (rnd(k + 20) - 0.5) * d * 0.5, h - 10.3, 5 + rnd(k + 5) * 9, 5 + rnd(k + 5) * 9, 0.4, 'opale'));
      if (o.step) out.push(...range(2).flatMap((k) => [P('rbox', 0, d / 2 + 12 + 24 * (1 - k), 0, 74, 26, 20 * (k + 1), body, { r: 1, extra: true, grain: 'x' })]));
      return out;
    },
  },
  hammock: {
    mats: { body: 'tessuto-esterno', front: 'tessuto-verde', detail: 'teak' },
    pick: { body: pick('Telo', [...OUT_FABRICS, 'lana']), detail: pick('Supporto', ['teak', 'legno-grigio', 'noce', 'metallo-antracite', 'metallo-nero']) },
    opts: [
      { k: 'stand', label: 'Supporto', of: { arc: 'Ad arco', frame: 'Dritto' }, def: 'arc' },
      { k: 'stripes', label: 'Telo a righe', on: true },
      { k: 'pillow', label: 'Cuscino', on: true },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const out: Piece[] = [];
      const wood = WOODS.includes(detail);
      if (o.stand === 'arc') {
        const n = 18;
        const arc = range(n + 1).map((k): [number, number, number] => {
          const t = (k / n) * 2 - 1;
          return [t * (w / 2 - 3) * (0.94 + 0.06 * Math.abs(t)), 0, 9 + (h - 13) * Math.abs(t) ** 2.4];
        });
        out.push(pipe(arc, wood ? 8 : 5.4, detail, 14));
        for (const s of [-1, 1]) out.push(P('rbox', s * w * 0.2, 0, 0, 9, d, 7, detail, { r: 1.6 }));
      } else {
        out.push(P('rbox', 0, 0, 0, w * 0.8, 7, 6, detail, { r: 1, grain: 'x' }));
        for (const s of [-1, 1]) out.push(P('rbox', s * w * 0.38, 0, 0, 8, d, 6, detail, { r: 1 }), P('strut', s * (w / 2 - w * 0.06), 0, 3, w * 0.12, 7, h - 3, detail, { r: 3.4, taper: 1, square: wood, lean: [s * (w * 0.12 - 7), 0] }), rod([s * w * 0.27, 0, 4], [s * w * 0.42, 0, h * 0.44], 4.4, detail));
      }
      // telo: catenaria con i bordi rialzati, a strisce lungo la lunghezza
      const L = w * 0.33;
      const cw = Math.min(d * 0.86, 110);
      const zc = h * 0.34;
      const z = (x: number) => zc + (h - 18 - zc) * 0.62 * (x / L) ** 2;
      const m = 7;
      const seg = 9;
      for (const i of range(m)) {
        const v = (i + 0.5) / m - 0.5;
        const pts = range(seg + 1).map((k): [number, number, number] => {
          const x = -L + (2 * L * k) / seg;
          const pinch = 1 - 0.32 * (x / L) ** 2;
          return [x, v * cw * pinch, z(x) + 30 * v * v];
        });
        void pts;
        for (const k of range(seg)) {
          const [a, b] = [pts[k], pts[k + 1]];
          const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
          const ang = (Math.atan2(b[2] - a[2], b[0] - a[0]) * 180) / Math.PI;
          // un listello di telo per tratto, inclinato lungo la catenaria
          out.push(P('box', a[0], (a[1] + b[1]) / 2, a[2], 1.2, (cw / m) * (1 - 0.32 * ((a[0] + b[0]) / 2 / L) ** 2) + 0.6, len + 0.6, o.stripes && i % 2 ? front : body, { tilt: 90 - ang, tiltDir: 90, extra: true }));
        }
      }
      for (const s of [-1, 1]) {
        const zt = z(L);
        out.push(P('cyl', s * L, 0, zt - 1.6 + 4, 3.2, cw * 0.74, 3.2, 'noce', { axis: 'y' }));
        for (const v of spread(8, -cw * 0.34, cw * 0.34)) out.push(rod([s * L, v, zt + 4], [s * (w / 2 - (o.stand === 'arc' ? 6 : 9)), 0, h - (o.stand === 'arc' ? 9 : 5)], 0.7, 'materasso'));
      }
      if (o.pillow) out.push(pad('pillow', -L * 0.66, 0, z(-L * 0.66) + 1, 36, cw * 0.55, 12, front, { extra: true }));
      return out;
    },
  },
  swing: {
    mats: { body: 'teak', front: 'plastica-colorata', detail: 'metallo-cromo' },
    pick: { body: pick('Struttura', ['teak', 'legno-grigio', 'noce', 'metallo-antracite', 'smalto']), front: pick('Sedili', ['plastica-colorata', 'teak', 'tessuto-verde', 'velluto-blu', 'plastica-nera']) },
    opts: [
      { k: 'seat', label: 'Sedile', of: { plank: 'Asse', baby: 'Per i piccoli', nest: 'A nido' }, def: 'plank' },
      { k: 'n', label: 'Quanti', count: (m) => [1, clamp(Math.floor((m.w - 40) / 70), 1, 4)], def: (m) => clamp(Math.floor((m.w - 40) / 100), 1, 4), when: (o) => o.seat !== 'nest' },
    ],
    make: ({ w, d, h, o, body, front }) => {
      const t = 9;
      const out: Piece[] = [P('cyl', 0, 0, h - t, w, t, t, body, { axis: 'x' })];
      for (const s of [-1, 1]) {
        for (const q of [-1, 1]) out.push(P('strut', s * (w / 2 - 12), (q * (d / 2)) / 2 + (q * 2.5) / 2, 0, 11, d / 2 + 2, h - 3, body, { r: 4, taper: 0.9, lean: [-s * 2.5, -q * (d / 2 - 5.5)] }));
        out.push(rod([s * (w / 2 - 11), -d * 0.27, h * 0.42], [s * (w / 2 - 11), d * 0.27, h * 0.42], 6, body));
      }
      const nest = o.seat === 'nest';
      const n = nest ? 1 : Number(o.n);
      for (const x of spread(n, -(w - 70) / 2 + (w - 70) / (2 * n), (w - 70) / 2 - (w - 70) / (2 * n))) {
        const sz = 42;
        if (nest) {
          const R = Math.min(100, w - 100, d - 30);
          out.push(P('tube', x, 0, sz, R, R, 7, front, { r: 3.5, rc: 4, closed: true, pts: circle(28) }));
          for (const v of spread(11, -R * 0.44, R * 0.44)) {
            const q = Math.sqrt(Math.max(0, (R / 2) ** 2 - v * v)) - 1;
            out.push(rod([x - q, v, sz + 2], [x + q, v, sz + 2], 0.9, 'plastica-nera'), rod([x + v, -q, sz + 2.6], [x + v, q, sz + 2.6], 0.9, 'plastica-nera'));
          }
          for (const [a, b] of CORNERS) out.push(rod([x + a * R * 0.36, b * R * 0.33, sz + 4], [x + a * R * 0.34, 0, h - 5], 1.5, 'lana'));
          continue;
        }
        const sw = 44;
        if (o.seat === 'baby') out.push(P('loft', x, 0, sz, 36, 32, 26, front, { rings: [[0, 0.5, 0.55, 0, 3], [0.08, 0.72, 0.76, 0, 3], [0.4, 0.96, 0.96, 0, 3], [0.9, 1, 1, 0, 3], [1, 0.97, 0.96, 0, 3], [1, 0.86, 0.84, 0, 3], [0.4, 0.8, 0.78, 0, 3], [0.2, 0.3, 0.3, 0, 2]] }));
        else out.push(P('slab', x, 0, sz, sw, 17, 3.2, front, { rc: 3, r: 1.2 }));
        for (const s of [-1, 1]) {
          const X = x + s * (o.seat === 'baby' ? 16 : sw / 2 - 3);
          for (const q of [-1, 1]) out.push(rod([X, q * 6, sz + (o.seat === 'baby' ? 22 : 2)], [X, 0, sz + 44], 1, 'lana'));
          out.push(rod([X, 0, sz + 44], [X, 0, h - 5], 1.5, 'lana'), hoop(X, 0, h - t - 1.4, 1.6, 5, 1.4, 'metallo-cromo'));
        }
      }
      return out;
    },
  },
  'play-house': {
    mats: { body: 'teak', front: 'plastica-colorata', detail: 'tessuto-verde' },
    pick: { body: pick('Legno', ['teak', 'legno-grigio', 'noce', 'laminato-bianco', 'smalto']), front: pick('Scivolo', ['plastica-colorata', 'smalto', 'terracotta', 'plastica-nera']), detail: pick('Tetto', ['tessuto-verde', 'velluto-blu', 'terracotta', 'legno-grigio', 'teak']) },
    opts: [
      { k: 'side', label: 'Scivolo', of: { right: 'A destra', left: 'A sinistra' }, def: 'right' },
      { k: 'climb', label: 'Salita', of: { ladder: 'Scala a pioli', wall: 'Parete da arrampicata' }, def: 'ladder' },
      { k: 'sand', label: 'Sabbiera sotto', on: true },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const s = o.side === 'left' ? -1 : 1;
      const tw = Math.min(140, w * 0.45);
      const cx = -s * (w / 2 - tw / 2);
      const plat = clamp(h * 0.42, 80, 130);
      const eave = h * 0.76;
      const out: Piece[] = [];
      const t = 8;
      const D = d - 22;
      const cy = -d / 2 + D / 2 + 1;
      for (const [a, b] of CORNERS) out.push(P('rbox', cx + a * (tw / 2 - t / 2 - 2), cy + b * (D / 2 - t / 2 - 1), 0, t, t, eave + 2, body, { r: 0.8, grain: 'z' }));
      out.push(...slats(cx, cy, plat - 3, tw - 5, D - 3, 3, body, 11), ...[-1, 1].map((q) => board(cx, cy + q * (D / 2 - 4), plat - 11, tw - 5, 4, 8, body)));
      // parapetti a doghe con una finestrella tonda, fianchi aperti dove servono
      const rail = 52;
      for (const x of spread(Math.round(tw / 12), cx - tw / 2 + 14, cx + tw / 2 - 14)) out.push(P('rbox', x, cy - D / 2 + 3, plat, 9.4, 2.2, rail, body, { r: 0.5, grain: 'z' }));
      for (const y of spread(Math.round(D / 12), cy - D / 2 + 14, cy + D / 2 - 14)) out.push(P('rbox', cx - s * (tw / 2 - 4), y, plat, 2.2, 9.4, rail, body, { r: 0.5, grain: 'z' }));
      out.push(...[0, rail - 2].map((z) => board(cx, cy - D / 2 + 5, plat + z, tw - 12, 2.4, 5, body)));
      out.push(...gable(tw, D + 2, eave, h - eave, detail, 3.4).map((p) => ({ ...p, x: p.x + cx, y: cy })));
      for (const b of [-1, 1]) out.push(P('gable', cx, cy + b * (D / 2 - 3), eave - 1, tw - 14, 2.4, (h - eave) * 0.86, body));
      if (o.climb === 'ladder') {
        const lx = cx;
        for (const q of [-1, 1]) out.push(P('strut', lx + q * 23, d / 2 - 11, 0, 6, 22, plat + 30, body, { r: 2.6, taper: 1, square: true, lean: [0, -15] }));
        for (const z of spread(4, 16, plat - 14)) out.push(P('cyl', lx, d / 2 - 3.5 - (z / (plat + 30)) * 15, z, 46, 4, 4, body, { axis: 'x' }));
      } else {
        for (const k of range(6)) out.push(P('strut', cx - 30 + k * 12, d / 2 - 11, 0, 11.4, 22, plat, body, { r: 1.4, taper: 1, square: true, lean: [0, -18] }));
        for (const k of range(9)) out.push(P('lathe', cx - 26 + ((k * 23) % 56), d / 2 - 1.6 - ((10 + k * 9) / plat) * 18, 10 + k * (plat - 26) / 9, 9, 7, 6, front, { prof: [0.6, 1, 0.9, 0.4], extra: true, tint: ['#d9543f', '#e3b23c', '#3f7fbf'][k % 3] }));
      }
      // scivolo a onda: fondo e sponde seguono la stessa curva
      const x0 = cx + s * (tw / 2 - 6);
      const x1 = s * (w / 2 - 2);
      const n = 16;
      const curve = range(n + 1).map((k): [number, number] => {
        const u = k / n;
        const e = u < 0.86 ? (Math.cos((u / 0.86) * Math.PI) + 1) / 2 : 0;
        return [x0 + (x1 - x0) * u, 7 + (plat - 6) * (0.55 * e + 0.45 * Math.max(0, 1 - u / 0.86))];
      });
      for (const k of range(n)) {
        const [a, b] = [curve[k], curve[k + 1]];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const ang = (Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0])) * 180) / Math.PI;
        out.push(P('box', a[0], cy, a[1], 2, 46, L + 0.8, front, { tilt: 90 - ang, tiltDir: s > 0 ? 90 : 270, extra: true }));
      }
      for (const q of [-1, 1]) out.push(pipe(curve.map(([x, z]): [number, number, number] => [x, cy + q * 24, z + 5]), 5, front, 6));
      out.push(rod([x1 - s * 26, cy - 20, 0], [x1 - s * 26, cy - 20, 9], 3, 'metallo-antracite'), rod([x1 - s * 26, cy + 20, 0], [x1 - s * 26, cy + 20, 9], 3, 'metallo-antracite'));
      if (o.sand) out.push(...frame(tw - 18, D - 16, 5, 0, 14, body).map((p) => ({ ...p, x: p.x + cx, y: p.y + cy })), P('box', cx, cy, 0, tw - 26, D - 24, 9, 'ghiaia', { tint: '#e2cd9f' }));
      return out;
    },
  },
  trampoline: {
    mats: { body: 'plastica-nera', front: 'tessuto-verde', detail: 'inox' },
    pick: { front: pick('Bordo imbottito', ['tessuto-verde', 'velluto-blu', 'plastica-nera', 'tessuto-grigio-scuro', 'plastica-colorata']) },
    opts: [
      { k: 'net', label: 'Rete di protezione', on: true },
      { k: 'ladder', label: 'Scaletta', on: true },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const out: Piece[] = [P('tube', 0, 0, h - 9, w, d, 9, front, { r: 4.5, rc: 3, closed: true, pts: circle(40) }), P('tube', 0, 0, h - 8, w - 14, d - 14, 7.6, front, { r: 3.8, rc: 3, closed: true, pts: circle(40) }), P('tube', 0, 0, h - 8, w - 28, d - 28, 7, front, { r: 3.5, rc: 3, closed: true, pts: circle(40) }), P('cyl', 0, 0, h - 4, w - 34, d - 34, 1.2, body)];
      const n = 6;
      for (const k of range(n)) {
        const a = (k / n) * Math.PI * 2 + 0.26;
        const X = (t: number, r = w / 2 - 8): [number, number] => [Math.cos(a + t) * r, Math.sin(a + t) * (r * d) / w];
        const [a0, a1] = [X(-0.16), X(0.16)];
        out.push(pipe([[...a0, h - 6], [...a0, 2.4], [...a1, 2.4], [...a1, h - 6]], 4, detail, 6));
        if (o.net) out.push(rod([...X(0, w / 2 - 3), h - 6], [...X(0, w / 2 - 3), h + 175], 4, detail, { extra: true }), P('lathe', ...X(0, w / 2 - 3), h + 174, 6, 6, 6, front, { prof: [0.8, 1, 0.8, 0.3], extra: true }));
      }
      if (o.net) out.push(P('lathe', 0, 0, h - 3, w - 26, d - 26, 172, 'rete', { prof: [1, 1, 1], hollow: true, extra: true }), hoop(0, 0, h + 168, w - 24, d - 24, 1.6, body, { extra: true }));
      if (o.ladder) {
        for (const s of [-1, 1]) out.push(rod([s * 20, d / 2 + 24, 1.6], [s * 20, d / 2 - 1, h - 3], 3, detail, { extra: true }));
        for (const q of [0.28, 0.56, 0.84]) out.push(P('rbox', 0, d / 2 + 24 - 25 * q, h * q - 4, 42, 7, 3, detail, { r: 0.8, extra: true }));
      }
      return out;
    },
  },
  sandbox: {
    mats: { body: 'teak', front: 'ghiaia' },
    pick: { body: pick('Legno', TIMBER.slice(0, 4)) },
    opts: [
      { k: 'seats', label: 'Sedute agli angoli', on: true },
      { k: 'toys', label: 'Secchiello e castello', on: true },
      { k: 'roof', label: 'Tettuccio parasole', on: false },
    ],
    make: ({ w, d, h, o, body }) => {
      const out: Piece[] = [];
      const n = Math.max(1, Math.round((h - 3) / 11));
      for (const k of range(n)) out.push(...frame(w - 4, d - 4, 4, ((h - 3) / n) * k, (h - 3) / n - 0.5, body, 0.8));
      if (o.seats) out.push(...frame(w, d, 16, h - 3, 3, body, 1));
      else out.push(...frame(w, d, 8, h - 3, 3, body, 1));
      const sand = '#e2cd9f';
      out.push(P('cushion', 0, 0, 0, w - 9, d - 9, h - 6, 'ghiaia', { r: 3, puff: 0.12, tint: sand }));
      if (o.toys) {
        const [x, y] = [w * 0.1, -d * 0.08];
        const z = h - 7;
        out.push(...[[0, 0, 22, 16], [-16, 4, 13, 12], [14, -8, 12, 13], [3, 15, 11, 9]].map(([a, b, q, q2]) => P('lathe', x + a, y + b, z, q, q, q2, 'ghiaia', { tint: '#d8bf8c', prof: [1, 0.92, 0.84, 0.76, 0.74], extra: true })), P('lathe', -w * 0.24, d * 0.2, z, 17, 17, 16, 'plastica-colorata', { prof: [0.74, 0.84, 0.94, 1], open: true, extra: true }), pipe([[-w * 0.24 - 8, d * 0.2, z + 15], [-w * 0.24, d * 0.2 + 6, z + 24], [-w * 0.24 + 8, d * 0.2, z + 15]], 1, 'laminato-bianco', 4, { extra: true }), P('rbox', -w * 0.05, d * 0.27, z + 0.5, 22, 3, 2, 'velluto-blu', { r: 0.9, yaw: 24, extra: true, tint: '#3f7fbf' }), P('slab', -w * 0.05 + 13, d * 0.27 + 5.4, z + 0.6, 9, 8, 1.4, 'velluto-blu', { rc: 3, r: 0.5, yaw: 24, extra: true, tint: '#3f7fbf' }));
      }
      if (o.roof) for (const p of [...CORNERS.map(([a, b]) => P('cyl', a * (w / 2 - 3), b * (d / 2 - 3), 0, 4, 4, 138, body)), P('strut', 0, 0, 136, w, d, 30, 'tessuto-esterno', { r: w / 2, taper: 0.05, square: true })]) out.push({ ...p, extra: true });
      return out;
    },
  },
  pergola: {
    mats: { body: 'metallo-antracite', detail: 'metallo-antracite' },
    pick: { detail: pick('Struttura', TIMBER), body: (o) => pick(o.top === 'cloth' ? 'Telo' : 'Copertura', o.top === 'cloth' ? OUT_FABRICS : TIMBER) },
    opts: [
      { k: 'top', label: 'Copertura', of: { blades: 'Lamelle', beams: 'Travetti', cloth: 'Telo teso' }, def: 'blades' },
      { k: 'tilt', label: 'Apertura delle lamelle', range: () => [0, 80], def: () => 35, when: (o) => o.top === 'blades' },
      { k: 'curtains', label: 'Tende laterali', on: false },
      { k: 'green', label: 'Rampicante', on: false },
      { k: 'light', label: 'Luci', on: false },
    ],
    styles: { classico: { top: 'beams', green: true }, naturale: { top: 'beams', green: true }, scandinavo: { top: 'cloth' } },
    make: ({ w, d, h, o, body, detail }) => {
      const wood = WOODS.includes(detail);
      const t = wood ? 12 : 11;
      const B = 16;
      const over = o.top === 'beams' ? 14 : 0;
      const out: Piece[] = [];
      const [W, D] = [w - 2 * over, d - 2 * over];
      const zb = h - (o.top === 'beams' ? 12 : 0);
      for (const [a, b] of CORNERS) out.push(P('rbox', a * (W / 2 - t / 2), b * (D / 2 - t / 2), 0, t, t, zb - B + 0.5, detail, { r: wood ? 1 : 0.5, grain: 'z' }), P('rbox', a * (W / 2 - t / 2), b * (D / 2 - t / 2), 0, t + 4, t + 4, 2, 'metallo-antracite', { r: 0.4 }));
      for (const s of [-1, 1]) out.push(board(0, s * (D / 2 - t / 2), zb - B, o.top === 'beams' ? w : W, t - 1, B, detail, 0.8), P('rbox', s * (W / 2 - t / 2), 0, zb - B, t - 1, D - 2 * t + 1.4, B - 0.3, detail, { r: 0.8 }));
      if (o.top === 'beams') for (const x of spread(Math.max(4, Math.round(W / 45)), -W / 2 + t / 2, W / 2 - t / 2)) out.push(P('rbox', x, 0, zb - 0.4, 5.4, d, 12.4, body, { r: 0.8 }));
      else if (o.top === 'cloth') {
        const n = Math.max(3, Math.round((D - 2 * t) / 75));
        const s = (D - 2 * t) / n;
        // telo a onde tra i cavi
        for (const k of range(n)) out.push(P('cushion', 0, -D / 2 + t + s * (k + 0.5), zb - 14, W - 2 * t - 1, s + 0.6, 5, body, { r: 2, puff: 0.38 }));
        for (const k of range(n + 1)) out.push(P('cyl', 0, -D / 2 + t + s * k, zb - 9, W - 2 * t, 2, 2, 'inox', { axis: 'x' }));
      } else {
        const n = Math.max(6, Math.round((D - 2 * t) / 17));
        const s = (D - 2 * t) / n;
        const a = Number(o.tilt);
        for (const k of range(n)) {
          const y = -D / 2 + t + s * (k + 0.5);
          const L = s * 0.98;
          const r = (a * Math.PI) / 180;
          out.push(P('rbox', 0, y - (Math.cos(r) * L) / 2 + L * 0, zb - 9 - (Math.sin(r) * L) / 2, W - 2 * t - 0.6, 1.6, L, body, { r: 0.6, tilt: 90 - a, tiltDir: 180, extra: true }));
        }
      }
      if (o.light) for (const s of [-1, 1]) out.push(P('box', 0, s * (D / 2 - t - 0.4), zb - B + 1, W - 2 * t - 4, 0.8, 1.4, 'led'));
      if (o.curtains) for (const [a, b] of CORNERS) out.push(P('sheet', a * (W / 2 - t - 20), b * (D / 2 - t / 2), 3, 38, 8, zb - B - 4, 'tessuto-esterno', { folds: 6, seed: a + b * 3 + 6 }));
      if (o.green) {
        out.push(P('leaves', -W / 2 + t / 2, -D / 2 + t / 2 + 2, 2, 34, 30, zb - B, 'foglie', { leaf: 'trail', seed: 4, extra: true }), P('leaves', W * -0.1, -D / 2 + t / 2, zb - 22, W * 0.8, 40, 40, 'foglie', { leaf: 'crown', seed: 9, extra: true }), ...range(9).map((k) => P('leaves', -W * 0.45 + k * W * 0.09, -D / 2 + 14 + (k % 3) * 8, zb - 40, 15, 13, 26, 'fiori-lavanda', { leaf: 'crown', seed: k, extra: true })));
      }
      return out;
    },
  },
  gazebo: {
    mats: { body: 'tessuto-esterno', front: 'tessuto-beige', detail: 'metallo-antracite' },
    pick: { body: pick('Telo del tetto', [...OUT_FABRICS, 'terracotta']), front: (o) => (o.sides === 'none' ? null : pick('Tende', [...OUT_FABRICS])), detail: pick('Struttura', TIMBER) },
    opts: [
      { k: 'sides', label: 'Lati', of: { curtains: 'Tende raccolte', closed: 'Tende chiuse dietro', none: 'Aperti' }, def: 'curtains' },
      { k: 'vent', label: 'Doppio tetto', on: true },
      { k: 'light', label: 'Lampadario', on: false },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const t = 9;
      const eave = h * 0.77;
      const e = 9;
      const [W, D] = [w - 2 * e, d - 2 * e];
      const out: Piece[] = [];
      for (const [a, b] of CORNERS) out.push(P('rbox', a * (W / 2 - t / 2), b * (D / 2 - t / 2), 0, t, t, eave, detail, { r: 0.8, grain: 'z' }), P('rbox', a * (W / 2 - t / 2), b * (D / 2 - t / 2), 0, t + 6, t + 6, 1.6, detail, { r: 0.4 }));
      for (const s of [-1, 1]) {
        out.push(board(0, s * (D / 2 - t / 2), eave - 9, W, t - 3, 8, detail, 0.7), P('rbox', s * (W / 2 - t / 2), 0, eave - 9, t - 3, D - t, 7.8, detail, { r: 0.7 }));
        // mantovana a balze tutto attorno
        out.push(P('box', 0, s * (d / 2 - 0.5), eave - 15, w, 0.9, 17, body), P('box', s * (w / 2 - 0.5), 0, eave - 15, 0.9, d - 1.8, 17, body));
      }
      const top = o.vent ? (h - eave) * 0.66 : h - eave - 4;
      out.push(P('strut', 0, 0, eave + 1.6, w, d, top, body, { r: w / 2, taper: o.vent ? 0.3 : 0.03, square: true }));
      if (o.vent) out.push(P('strut', 0, 0, eave + top * 0.86, w * 0.4, d * 0.4, (h - eave) * 0.42 - 3, body, { r: w * 0.2, taper: 0.05, square: true }));
      out.push(P('lathe', 0, 0, h - 9, 8, 8, 9, detail, { prof: [0.9, 1, 0.6, 0.7, 0.4, 0.1] }));
      if (o.sides !== 'none') for (const [a, b] of CORNERS) {
        if (o.sides === 'closed' && b < 0) continue;
        const x = a * (W / 2 - t - 16);
        const y = b * (D / 2 - t / 2);
        out.push(P('sheet', x, y, 3, 30, 9, eave - 13, front, { folds: 5, seed: a + b * 2 + 5 }), hoop(x, y, eave * 0.45, 31, 10, 1.6, body));
      }
      if (o.sides === 'closed') out.push(P('sheet', 0, -D / 2 + t / 2, 3, W - 2 * t, 9, eave - 13, front, { folds: Math.round(W / 13), seed: 3 }));
      if (o.light) out.push(rod([0, 0, eave - 36], [0, 0, eave + top * 0.8], 0.7, 'plastica-nera'), P('lathe', 0, 0, eave - 60, 44, 44, 26, 'rattan', { prof: [1, 0.95, 0.8, 0.5, 0.2], hollow: true }), P('lathe', 0, 0, eave - 54, 10, 10, 12, 'led', { prof: [0.4, 1, 0.9, 0.3] }));
      return out;
    },
  },
  'garden-shed': {
    mats: { body: 'teak', front: 'legno-grigio', detail: 'metallo-antracite' },
    pick: { body: pick('Pareti', ['teak', 'legno-grigio', 'noce', 'laminato-bianco', 'smalto', 'metallo-antracite', 'tessuto-verde'].filter((k) => k !== 'tessuto-verde') as MaterialKey[]), front: pick('Porta e infissi', ['legno-grigio', 'laminato-bianco', 'teak', 'rovere-nero', 'smalto']), detail: pick('Tetto', ['metallo-antracite', 'terracotta', 'legno-grigio', 'metallo-nero']) },
    opts: [
      { k: 'door', label: 'Porta', of: { single: 'Singola', double: 'Doppia' }, def: 'single' },
      { k: 'window', label: 'Finestra', on: true },
      { k: 'boards', label: 'Pareti', of: { flat: 'Perline orizzontali', upright: 'Doghe verticali' }, def: 'flat' },
      { k: 'box', label: 'Fioriera sotto la finestra', on: true, when: (o) => !!o.window },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const e = 9;
      const [W, D] = [w - 2 * e, d - 2 * e];
      const eave = h * 0.8;
      const out: Piece[] = [P('box', 0, 0, 0, W - 2, D - 2, 6, 'cemento'), P('box', 0, 0, 5, W - 3, D - 3, eave - 5, body, { grain: 'x' })];
      const f = D / 2;
      if (o.boards === 'flat') {
        const n = Math.round((eave - 6) / 13);
        for (const k of range(n)) {
          const z = 6 + ((eave - 6) / n) * k;
          const H = (eave - 6) / n - 0.5;
          for (const s of [-1, 1]) out.push(P('rbox', 0, s * (f - 1), z, W - 3, 2, H, body, { r: 0.7, grain: 'x' }), P('rbox', s * (W / 2 - 1), 0, z, 2, D - 3, H, body, { r: 0.7, grain: 'x' }));
        }
      } else for (const s of [-1, 1]) {
        for (const x of spread(Math.round(W / 14), -W / 2 + 8, W / 2 - 8)) out.push(P('rbox', x, s * (f - 1), 6, W / Math.round(W / 14) - 0.8, 2, eave - 6, body, { r: 0.6, grain: 'z' }));
        for (const y of spread(Math.round(D / 14), -D / 2 + 8, D / 2 - 8)) out.push(P('rbox', s * (W / 2 - 1), y, 6, 2, D / Math.round(D / 14) - 0.8, eave - 6, body, { r: 0.6, grain: 'z' }));
      }
      for (const [a, b] of CORNERS) out.push(P('box', a * (W / 2 - 3), b * (f - 3), 5, 7, 7, eave - 5, front, { grain: 'z' }));
      for (const s of [-1, 1]) out.push(P('gable', 0, s * (f - 2), eave - 0.5, W - 1, 3, (h - eave) * 0.9, body));
      out.push(...gable(w, d, eave - 4, h - eave + 4, detail, 4));
      // porta con cornice, traversi e cerniere a bandella
      const dbl = o.door === 'double';
      const dw = Math.min(dbl ? 140 : 82, W * 0.62);
      const dx = o.window ? -W * 0.5 + dw / 2 + 16 : 0;
      const dh = Math.min(178, eave - 14);
      out.push(...[-1, 1].map((s) => P('box', dx + s * (dw / 2 + 3), f + 0.8, 5, 6, 2.6, dh + 6, front, { grain: 'z' as const })), P('box', dx, f + 0.8, 5 + dh, dw, 2.6, 6, front, { grain: 'x' }));
      const m = dbl ? 2 : 1;
      for (const k of range(m)) {
        const lw = dw / m - 0.8;
        const lx = dx - dw / 2 + (dw / m) * (k + 0.5);
        const nb = Math.max(4, Math.round(lw / 11));
        for (const q of range(nb)) out.push(P('rbox', lx - lw / 2 + (lw / nb) * (q + 0.5), f + 0.6, 6, lw / nb - 0.4, 2, dh - 2, front, { r: 0.4, grain: 'z' }));
        for (const z of [24, dh * 0.5, dh - 22]) out.push(P('box', lx, f + 2.1, z, lw - 3, 1.4, 9, front, { grain: 'x' }));
        for (const z of [27, dh - 19]) out.push(P('box', lx + (k ? 1 : -1) * (lw / 2 - 12), f + 3, z, 24, 0.5, 3, 'metallo-nero'));
        out.push(P('rbox', lx + (k ? -1 : 1) * (lw / 2 - 6), f + 3.6, dh * 0.52, 2.4, 2.4, 16, 'metallo-nero', { r: 0.9 }));
      }
      if (o.window) {
        const ww = Math.min(76, W - dw - 52);
        if (ww > 24) {
          const wx = W / 2 - 16 - ww / 2;
          const [z0, wh] = [eave * 0.48, eave * 0.33];
          out.push(P('box', wx, f + 0.4, z0, ww, 0.8, wh, 'schermo'), P('box', wx, f + 0.9, z0, ww, 0.4, wh, GLASS));
          for (const s of [-1, 1]) out.push(P('box', wx + s * (ww / 2), f + 1.4, z0 - 4, 5, 2.6, wh + 8, front), P('box', wx, f + 1.4, s < 0 ? z0 - 4 : z0 + wh, ww, 2.6, 5, front));
          out.push(P('box', wx, f + 1.4, z0, 2.4, 1.8, wh, front), P('box', wx, f + 1.4, z0 + wh / 2 - 1, ww, 1.8, 2.4, front));
          if (o.box) out.push(P('rbox', wx, f + 10, z0 - 20, ww + 4, 16, 15, front, { r: 0.8, extra: true, grain: 'x' }), ...range(3).map((k) => P('leaves', wx + (k - 1) * ww * 0.32, f + 10, z0 - 7, ww * 0.4, 19, 21, k === 1 ? 'foglie' : 'fiori', { leaf: 'crown', seed: k, extra: true })));
        }
      }
      return out;
    },
  },
  carport: {
    mats: { body: 'metallo-antracite', detail: 'metallo-antracite' },
    pick: { detail: pick('Struttura', TIMBER), body: (o) => (o.roof === 'glass' ? null : pick('Copertura', ['metallo-antracite', 'metallo-bianco', 'teak', 'legno-grigio', 'terracotta'])) },
    opts: [
      { k: 'roof', label: 'Copertura', of: { flat: 'Piana', glass: 'Trasparente', solar: 'Pannelli solari' }, def: 'flat' },
      { k: 'screen', label: 'Parete frangivista', of: { none: 'Nessuna', left: 'A sinistra', right: 'A destra' }, def: 'none' },
      { k: 'light', label: 'Luci', on: true },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const t = 12;
      const out: Piece[] = [];
      const m = Math.max(2, Math.round(d / 260) + 1);
      const ys = spread(m, -d / 2 + 30, d / 2 - 30);
      for (const y of ys) for (const s of [-1, 1]) out.push(P('rbox', s * (w / 2 - t / 2 - 4), y, 0, t, t, h - 30, detail, { r: 1, grain: 'z' }), P('rbox', s * (w / 2 - t / 2 - 4), y, 0, 22, 22, 2, 'metallo-antracite', { r: 0.4 }), rod([s * (w / 2 - t - 3), y, h - 72], [s * (w / 2 - t - 46), y, h - 24], 6, detail));
      for (const s of [-1, 1]) out.push(P('rbox', s * (w / 2 - t / 2 - 4), 0, h - 30, t - 1, d - 4, 15, detail, { r: 0.8 }));
      for (const y of spread(Math.max(4, Math.round(d / 65)), -d / 2 + 12, d / 2 - 12)) out.push(board(0, y, h - 16, w - 10, 6, 10, detail, 0.7));
      if (o.roof === 'flat') out.push(P('rbox', 0, 0, h - 6, w - 5, d - 5, 5, body, { r: 0.6 }));
      else if (o.roof === 'glass') out.push(P('box', 0, 0, h - 5, w - 6, d - 6, 1.6, GLASS), ...spread(Math.round(d / 95) + 1, -d / 2 + 5, d / 2 - 5).map((y) => P('box', 0, y, h - 5.4, w - 6, 4, 4.4, detail)));
      else {
        const [nx, ny] = [Math.max(1, Math.round(w / 108)), Math.max(1, Math.round(d / 175))];
        out.push(P('box', 0, 0, h - 6, w - 6, d - 6, 2, 'metallo-antracite'));
        for (const x of range(nx)) for (const y of range(ny)) {
          const [cw, cd] = [(w - 12) / nx, (d - 12) / ny];
          const [cx, cy] = [-(w - 12) / 2 + cw * (x + 0.5), -(d - 12) / 2 + cd * (y + 0.5)];
          out.push(P('box', cx, cy, h - 4, cw - 2, cd - 2, 3, 'inox'), P('box', cx, cy, h - 1.6, cw - 5, cd - 5, 0.8, 'schermo', { tint: '#16233f' }), ...spread(6, cy - cd / 2, cy + cd / 2).slice(1, -1).map((v) => P('box', cx, v, h - 0.85, cw - 5, 0.5, 0.12, 'inox')));
        }
      }
      out.push(...frame(w, d, 3, h - 12, 12, detail, 0.6));
      if (o.screen !== 'none') {
        const s = o.screen === 'left' ? -1 : 1;
        const len = ys[m - 1] - ys[0] - t;
        for (const z of spread(Math.round((h - 60) / 13), 10, h - 52)) out.push(P('rbox', s * (w / 2 - t / 2 - 4), (ys[0] + ys[m - 1]) / 2, z, 3, len, 8.4, body === 'metallo-antracite' ? detail : body, { r: 0.6 }));
      }
      if (o.light) for (const y of ys) out.push(P('cyl', 0, y, h - 17.4, 10, 10, 1.6, 'led'));
      return out;
    },
  },
  awning: {
    mats: { body: 'tessuto-esterno', front: 'tessuto-verde', detail: 'metallo-bianco' },
    pick: { body: pick('Telo', OUT_FABRICS), front: (o) => (o.stripes || o.valance ? pick('Righe e mantovana', OUT_FABRICS) : null), detail: pick('Cassonetto', ['metallo-bianco', 'metallo-antracite', 'metallo-nero', 'inox']) },
    opts: [
      { k: 'stripes', label: 'Telo a righe', on: true },
      { k: 'valance', label: 'Mantovana', of: { wave: 'A onde', flat: 'Dritta', none: 'Senza' }, def: 'wave' },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const vh = o.valance === 'none' ? 0 : Math.min(15, h * 0.42);
      const y0 = -d / 2 + 12;
      const y1 = d / 2 - 4;
      const z0 = h - 11;
      const z1 = vh + 2;
      const L = Math.hypot(y1 - y0, z0 - z1);
      const a = (Math.atan2(z0 - z1, y1 - y0) * 180) / Math.PI;
      const out: Piece[] = [P('rbox', 0, -d / 2 + 8, h - 17, w, 16, 17, detail, { r: 5 }), P('rbox', 0, d / 2 - 3.4, vh - 0.5, w - 6, 6.6, 6, detail, { r: 2 })];
      const n = o.stripes ? Math.max(5, Math.round(w / 24)) | 1 : 1;
      const s = (w - 14) / n;
      // telo inclinato dal cassonetto al frontale
      for (const k of range(n)) out.push(P('box', -(w - 14) / 2 + s * (k + 0.5), y1, z1 + 1.4, s + 0.05, 0.6, L, k % 2 ? front : body, { tilt: 90 - a, extra: true }));
      if (vh) {
        const m = Math.max(6, Math.round((w - 14) / 20));
        const q = (w - 14) / m;
        if (o.valance === 'wave') for (const k of range(m)) out.push(P('slab', -(w - 14) / 2 + q * (k + 0.5), d / 2 - 1.4, 0, q - 0.1, 0.5, vh + 1, o.stripes && k % 2 ? body : front, { axis: 'y', rc: q * 0.45, r: 0.05 }));
        else out.push(P('box', 0, d / 2 - 1.4, 0, w - 14, 0.5, vh + 1, front));
      }
      for (const x of spread(w > 480 ? 3 : 2, -w / 2 + 34, w / 2 - 34)) {
        const dir = x > 0 ? -1 : 1;
        const el: [number, number, number] = [x + dir * Math.min(62, d * 0.24), (y0 + y1) / 2, (z0 + z1) / 2 - 6];
        out.push(rod([x, y0, z0 - 5], el, 4, detail, { extra: true }), rod(el, [x, y1, z1 + 0.6], 3.4, detail, { extra: true }), P('cyl', el[0], el[1], el[2] - 3, 6.4, 6.4, 6, detail, { extra: true }));
      }
      return out;
    },
  },
  greenhouse: {
    mats: { body: 'vetro', front: 'teak', detail: 'metallo-bianco' },
    pick: { detail: pick('Telaio', ['metallo-bianco', 'metallo-antracite', 'metallo-nero', 'inox', 'teak', 'smalto']), front: pick('Bancali', ['teak', 'legno-grigio', 'metallo-antracite']) },
    opts: [
      { k: 'base', label: 'Muretto', on: true },
      { k: 'plants', label: 'Piante sui bancali', on: true },
      { k: 'open', label: 'Porta aperta', on: false },
    ],
    make: ({ w, d, h, o, front, detail }) => {
      const eave = h * 0.7;
      const z0 = o.base ? 36 : 5;
      const out: Piece[] = o.base ? stones(0, 0, 0, w, d, 30, 'terracotta', 'plain') : [];
      if (o.base) {
        out.length = 0;
        const dw = 80;
        for (const s of [-1, 1]) out.push(...stones(0, s * (d / 2 - 6), 0, w, 12, z0, 'terracotta', 'brick', s).map((p) => (s > 0 ? p : p)), ...range(Math.round(z0 / 7.2)).map((k) => P('rbox', s * (w / 2 - 6), 0, (z0 / Math.round(z0 / 7.2)) * k, 12, d - 24, z0 / Math.round(z0 / 7.2) - 0.6, 'terracotta', { r: 0.4 })));
        // apertura per la porta
        for (let i = out.length - 1; i >= 0; i--) if (out[i].y > d / 2 - 12 && Math.abs(out[i].x) < dw / 2 + 4 && out[i].w < w * 0.8) out.splice(i, 1);
        for (const p of out) if (p.y > d / 2 - 12 && p.w > w * 0.8) { p.w = 0.01; }
      } else out.push(...frame(w, d, 6, 0, 5, 'cemento'));
      out.push(P('box', 0, 0, 0, w - 24, d - 24, 1, 'ghiaia'));
      const t = 3;
      const bays = Math.max(2, Math.round(d / 62));
      const [X, Y] = [w / 2 - 4, d / 2 - 4];
      const rise = h - eave - 3;
      for (const y of spread(bays + 1, -Y, Y)) {
        for (const s of [-1, 1]) out.push(P('box', s * X, y, z0, t, t, eave - z0, detail), rod([s * X, y, eave], [0, y, eave + rise], t, detail));
      }
      for (const s of [-1, 1]) {
        out.push(P('box', s * X, 0, z0, t, 2 * Y, t, detail), P('box', s * X, 0, eave - 2, t + 1.4, 2 * Y + 2, 4, detail), P('box', s * X, 0, (z0 + eave) / 2, t * 0.7, 2 * Y, t * 0.7, detail), P('box', s * X, 0, z0 + 1, 0.6, 2 * Y, eave - z0 - 2, GLASS));
        const L = Math.hypot(X, rise);
        const a = (Math.atan2(rise, X) * 180) / Math.PI;
        out.push(P('box', s * X, 0, eave + 1, 0.6, 2 * Y, L, GLASS, { tilt: 90 - a, tiltDir: s > 0 ? 270 : 90, extra: true }));
        // testate: davanti la porta, dietro vetro intero
        for (const x of spread(4, -X, X).slice(1, 3)) out.push(P('box', x * (s > 0 ? 40 / (X / 3) : 1), s * Y, s > 0 ? 0 : z0, t, t, eave + rise * (1 - Math.abs(x) / X) * (s > 0 ? 0.95 : 1) - (s > 0 ? 0 : z0) - 1, detail));
        out.push(P('box', 0, s * Y, eave - 2, 2 * X, t, t, detail), P('gable', 0, s * Y, eave, 2 * X, 0.6, rise, GLASS));
      }
      out.push(P('box', 0, -Y, z0, 2 * X, 0.6, eave - z0, GLASS), ...[-1, 1].map((s) => P('box', s * (X / 2 + 20), Y, z0, X - 40, 0.6, eave - z0, GLASS)));
      out.push(P('cyl', 0, 0, h - 4, 4, d, 4, detail, { axis: 'y' }));
      const px = o.open ? 60 : 0;
      out.push(P('box', px, Y + 2.4, 3, 76, 0.6, eave - 8, GLASS), ...[-1, 1].map((s) => P('box', px + s * 37, Y + 2.4, 3, 3, 2, eave - 8, detail)), ...[3, (eave - 8) * 0.5, eave - 8].map((z) => P('box', px, Y + 2.4, z, 74, 2, 3, detail)), P('rbox', px + 31, Y + 3.2, eave * 0.46, 1.6, 1.6, 18, 'metallo-nero', { r: 0.6 }));
      for (const s of [-1, 1]) {
        const bx = s * (w / 2 - 12 - 24);
        out.push(...slats(0, 0, 72, d - 50, 44, 2.6, front, 7, 1.4).map((p) => ({ ...p, x: bx + p.y, y: p.x, w: p.d, d: p.w })), ...CORNERS.map(([a, b]) => P('box', bx + a * 19, b * (d / 2 - 30), 0, 4, 4, 72, front)));
        if (o.plants) for (const [k, y] of spread(Math.max(3, Math.round((d - 60) / 34)), -d / 2 + 44, d / 2 - 44).entries()) {
          const kind = (['crown', 'grass', 'broad', 'crown'] as const)[(k + (s > 0 ? 1 : 0)) % 4];
          out.push(P('lathe', bx, y, 74.6, 20, 20, 16, 'terracotta', { prof: [0.7, 0.85, 1, 1], open: true }), P('leaves', bx, y, 87, 32, 32, 24 + 12 * rnd(k), k % 3 === 2 ? 'fiori' : 'foglie', { leaf: kind, seed: k + 1 }));
        }
      }
      return out;
    },
  },
  'garden-steps': {
    mats: { body: 'pietra', detail: 'cemento' },
    pick: { body: pick('Gradini', PAVING), detail: (o) => (o.sides ? pick('Spallette', STONES) : null) },
    opts: [
      { k: 'n', label: 'Gradini', count: (m) => [Math.max(1, Math.ceil(m.h / 21)), Math.max(2, Math.floor(m.h / 12))], def: (m) => Math.max(1, Math.round(m.h / 17)) },
      { k: 'sides', label: 'Spallette ai lati', on: false },
      { k: 'light', label: 'Luci sotto i gradini', on: false },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const n = Number(o.n);
      const b = o.sides ? 14 : 0;
      const W = w - 2 * b;
      const run = d / n;
      const rise = h / n;
      const out: Piece[] = [];
      for (const k of range(n)) {
        const y1 = d / 2 - run * k;
        const D = y1 + d / 2;
        const t = Math.min(5, rise * 0.4);
        out.push(P('box', 0, -d / 2 + (D - 3) / 2, rise * k, W - 1, D - 3, rise - t + 0.2, detail), P('rbox', 0, -d / 2 + D / 2, rise * (k + 1) - t, W, D, t, body, { r: 1, grain: 'x' }));
        if (o.light) out.push(P('box', 0, y1 - 2.6, rise * (k + 1) - t - 1, W * 0.9, 0.8, 0.9, 'led'));
      }
      if (o.sides) for (const s of [-1, 1]) for (const k of range(n)) out.push(P('rbox', s * (w / 2 - b / 2), d / 2 - run * (k + 0.5), 0, b, run - 0.2, Math.min(h, rise * (k + 1.0)), detail, { r: 0.6 }));
      return out;
    },
  },
  deck: {
    mats: { body: 'teak', detail: 'marrone-nero' },
    pick: { body: pick('Doghe', ['teak', 'legno-grigio', 'noce', 'rovere-nero', 'ciliegio']) },
    opts: [
      { k: 'lay', label: 'Posa', of: { straight: 'Dritta', across: 'Per il lungo', herring: 'A spina' }, def: 'straight' },
      { k: 'board', label: 'Larghezza delle doghe', range: () => [8, 24], def: () => 14 },
      { k: 'light', label: 'Faretti sul bordo', on: false },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const t = Math.min(3, h * 0.4);
      const out: Piece[] = [P('box', 0, 0, 0, w - 5, d - 5, h - t - 0.4, detail)];
      const s = Number(o.board);
      if (o.lay === 'across') out.push(...slats(0, 0, h - t, d, w, t, body, s, 0.7).map((p) => ({ ...p, x: p.y, y: 0, w: p.d, d: p.w, grain: 'z' as const })));
      else if (o.lay === 'herring') {
        // quadrotti alternati: doghe in un verso e nell'altro
        const [nx, ny] = [Math.max(1, Math.round(w / 50)), Math.max(1, Math.round(d / 50))];
        const [cw, cd] = [w / nx, d / ny];
        for (const i of range(nx)) for (const j of range(ny)) {
          const [x, y] = [-w / 2 + cw * (i + 0.5), -d / 2 + cd * (j + 0.5)];
          const m = Math.max(3, Math.round(50 / s));
          for (const k of range(m)) out.push((i + j) % 2 ? P('rbox', x - cw / 2 + (cw / m) * (k + 0.5), y, h - t, cw / m - 0.6, cd - 0.6, t, body, { r: 0.3 }) : P('rbox', x, y - cd / 2 + (cd / m) * (k + 0.5), h - t, cw - 0.6, cd / m - 0.6, t, body, { r: 0.3, grain: 'x' }));
        }
      } else out.push(...slats(0, 0, h - t, w, d, t, body, s, 0.7));
      if (h - t > 5) out.push(...frame(w - 1, d - 1, 2, 0.5, h - t - 1, body, 0.4));
      if (o.light) for (const x of spread(Math.max(2, Math.round(w / 90)), -w / 2 + 20, w / 2 - 20)) out.push(P('cyl', x, d / 2 - 12, h - 0.15, 5, 5, 0.3, 'led', { extra: true }));
      return out;
    },
  },
  'garden-path': {
    mats: { body: 'pietra', detail: 'ghiaia' },
    pick: { body: pick('Lastre', PAVING) },
    opts: [
      { k: 'lay', label: 'Posa', of: { slabs: 'Lastre grandi', staggered: 'Sfalsata', cobble: 'Pietre irregolari', planks: 'Traversine' }, def: 'slabs' },
      { k: 'border', label: 'Cordolo', on: true },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const b = o.border ? 4 : 0;
      const W = w - 2 * b - (b ? 2 : 0);
      const out: Piece[] = [P('box', 0, 0, 0, w - 1, d - 1, h * 0.55, detail)];
      if (b) for (const s of [-1, 1]) out.push(P('rbox', s * (w / 2 - b / 2), 0, 0, b, d, h, 'cemento', { r: 0.4 }));
      if (o.lay === 'cobble') {
        const [nx, ny] = [Math.max(2, Math.round(W / 26)), Math.max(2, Math.round(d / 24))];
        const [cw, cd] = [W / nx, d / ny];
        for (const j of range(ny)) for (const i of range(nx)) {
          const k = i + j * nx;
          const q = 0.8 + 0.16 * rnd(k);
          out.push(P('loft', -W / 2 + cw * (i + 0.5) + (rnd(k + 3) - 0.5) * cw * 0.12, -d / 2 + cd * (j + 0.5) + (rnd(k + 7) - 0.5) * cd * 0.12, 0.2, cw * q, cd * (0.8 + 0.16 * rnd(k + 9)), h - 0.2, body, { yaw: (rnd(k + 1) - 0.5) * 24, extra: true, rings: [[0, 1, 1, 0, 3.4, 2.8], [0.7, 1, 1, 0, 3.4, 2.8], [1, 0.93, 0.93, 0, 3.4, 2.8]] }));
        }
        out.push(P('box', 0, -d / 2 + 0.1, 0, w, 0.2, h, 'cemento'), P('box', 0, d / 2 - 0.1, 0, w, 0.2, h * 0.5, 'cemento'));
      } else {
        const run = o.lay === 'planks' ? 26 : o.lay === 'staggered' ? 34 : 52;
        const n = Math.max(2, Math.round(d / run));
        const s = d / n;
        const gap = o.lay === 'planks' ? 7 : o.lay === 'slabs' ? 4 : 1.4;
        for (const k of range(n)) {
          const y = -d / 2 + s * (k + 0.5);
          const e = k === 0 || k === n - 1 ? gap / 2 : gap;
          const yy = k === 0 ? y - gap / 4 : k === n - 1 ? y + gap / 4 : y;
          if (o.lay === 'staggered') {
            const c = k % 2 ? 0.36 : 0.64;
            out.push(P('rbox', -W / 2 + (W * c) / 2, yy, h * 0.4, W * c - 1.4, s - e, h * 0.6, body, { r: 0.5 }), P('rbox', W / 2 - (W * (1 - c)) / 2, yy, h * 0.4, W * (1 - c) - 1.4, s - e, h * 0.6, body, { r: 0.5 }));
          } else out.push(P('rbox', 0, yy, h * 0.4, W, s - e, h * 0.6, o.lay === 'planks' && !WOODS.includes(body) ? 'teak' : body, { r: 0.6, grain: 'x' }));
        }
      }
      return out;
    },
  },
  'stepping-stones': {
    mats: { body: 'pietra' },
    pick: { body: pick('Pietra', PAVING) },
    opts: [
      { k: 'shape', label: 'Forma', of: { stone: 'Irregolari', round: 'Tonde', square: 'Quadrate', log: 'Rondelle di legno' }, def: 'stone' },
      { k: 'n', label: 'Quante', count: (m) => [2, clamp(Math.floor(m.d / 35), 2, 24)], def: (m) => clamp(Math.round(m.d / 58), 2, 24) },
    ],
    make: ({ w, d, h, o, body }) => {
      const n = Number(o.n);
      const s = Math.min(w * 0.78, (d / n) * 0.84);
      const log = o.shape === 'log';
      return spread(n, -d / 2 + s / 2, d / 2 - s / 2).flatMap((y, k) => {
        const x = (k % 2 ? 1 : -1) * (w / 2 - s / 2);
        if (o.shape === 'square') return [P('slab', x, y, 0, s, s, h, body, { rc: 1.5, r: 0.8 })];
        if (o.shape === 'stone') return [P('loft', x, y, 0, s, s * (k && k < n - 1 ? 0.86 + 0.12 * rnd(k) : 1), h, body, { rings: [[0, 1, 1, 0, 2.6 + rnd(k), 3.4 - rnd(k)], [0.6, 1, 1, 0, 2.6 + rnd(k), 3.4 - rnd(k)], [1, 0.95, 0.95, 0.01, 2.6 + rnd(k), 3.4 - rnd(k)]] })];
        const out = [P('lathe', x, y, 0, s, s, h, log ? 'noce' : body, { prof: [1, 1, 0.97] })];
        if (log) out.push(P('cyl', x, y, h - 0.05, s * 0.88, s * 0.88, 0.15, 'rovere-chiaro'), hoop(x, y, h - 0.1, s * 0.6, s * 0.6, 0.3, 'noce'), hoop(x, y, h - 0.1, s * 0.3, s * 0.3, 0.3, 'noce'));
        return out;
      });
    },
  },
  gravel: {
    mats: { body: 'ghiaia', detail: 'metallo-antracite' },
    pick: { detail: pick('Bordura', ['metallo-antracite', 'teak', 'pietra', 'cemento', 'terracotta']) },
    opts: [
      { k: 'colour', label: 'Colore', of: { warm: 'Naturale', white: 'Bianca', grey: 'Grigia', red: 'Rossa' }, def: 'warm' },
      { k: 'rocks', label: 'Sassi grandi', on: true },
      { k: 'zen', label: 'Righe rastrellate', on: false },
    ],
    make: ({ w, d, h, o, detail }) => {
      const tint = { warm: '#c4b8a2', white: '#e8e4da', grey: '#8d8f90', red: '#a8705a' }[String(o.colour)];
      const b = detail === 'metallo-antracite' ? 1 : 5;
      const S = Math.min(w, d);
      const out: Piece[] = [...frame(w, d, b, 0, h, detail, 0.3), P('box', 0, 0, 0, w - 2 * b, d - 2 * b, h * 0.72, 'ghiaia', { tint })];
      if (o.zen) for (const y of spread(Math.round((d - 2 * b) / 9), -d / 2 + b + 5, d / 2 - b - 5)) out.push(P('cyl', 0, y, h * 0.72 - 1.4, w - 2 * b - 4, 3.4, 2, 'ghiaia', { axis: 'x', tint }));
      // sassolini sparsi in superficie: tolgono l'aria di lastra liscia
      for (const k of range(Math.min(220, Math.round((w * d) / 260)))) {
        const s = 1.6 + rnd(k) * 2.4;
        out.push(P('box', (rnd(k + 0.3) - 0.5) * (w - 2 * b - 6), (rnd(k + 0.7) - 0.5) * (d - 2 * b - 6), h * 0.72 - 0.4, s, s * 0.8, s * 0.5, 'ghiaia', { yaw: rnd(k + 2) * 180, tint: k % 3 ? tint : '#9c9384', extra: true }));
      }
      if (o.rocks) for (const [x, y, s] of [[-0.24, -0.2, 0.24], [-0.1, -0.27, 0.15], [0.27, 0.2, 0.2]]) out.push(P('loft', x * w, y * d, 0.5, S * s, S * s * 0.78, S * s * 0.5, 'pietra', { extra: true, rings: [[0, 0.9, 0.9, 0, 3, 2.4], [0.35, 1, 1, 0, 2.6, 3], [0.75, 0.78, 0.74, 0.08, 2.4, 3], [1, 0.36, 0.34, 0.1, 2, 2.6]] }));
      return out;
    },
  },
  'flower-bed': {
    mats: { body: 'fiori', detail: 'pietra' },
    pick: { detail: pick('Cordolo', ['pietra', 'terracotta', 'cemento', 'teak', 'legno-grigio', 'metallo-antracite']) },
    opts: [
      { k: 'colour', label: 'Fiori', of: FLOWERS, def: 'mix' },
      { k: 'edge', label: 'Cordolo', of: { stone: 'Pietre', board: 'Continuo' }, def: 'stone' },
      { k: 'dense', label: 'Con cespugli e erbe', on: true },
    ],
    make: ({ w, d, h, o, detail }) => {
      const b = 9;
      const eh = Math.min(15, h * 0.32);
      const out: Piece[] = [P('cushion', 0, 0, 0, w - 2 * b + 4, d - 2 * b + 4, eh - 1, 'marrone-nero', { r: 2, puff: 0.2 })];
      if (o.edge === 'board') out.push(...frame(w, d, b * 0.7, 0, eh, detail));
      else {
        const side = (L: number, f: (t: number, s: number, k: number) => void) => {
          const n = Math.max(2, Math.round(L / 20));
          for (const k of range(n)) f(-L / 2 + (L / n) * (k + 0.5), L / n, k);
        };
        for (const s of [-1, 1]) {
          side(w, (t, l, k) => out.push(P('rbox', t, s * (d / 2 - b / 2), 0, l - 0.8, b, eh * (k ? 0.78 + 0.2 * rnd(k + s) : 1), detail, { r: 2 })));
          side(d - 2 * b, (t, l, k) => out.push(P('rbox', s * (w / 2 - b / 2), t, 0, b, l - 0.8, eh * (0.78 + 0.2 * rnd(k + s + 4)), detail, { r: 2 })));
        }
      }
      const cols = PETALS[String(o.colour)];
      const nx = Math.max(2, Math.round((w - 2 * b) / 30));
      const ny = Math.max(1, Math.round((d - 2 * b) / 28));
      const [pw, pd] = [(w - 2 * b) / nx, (d - 2 * b) / ny];
      const z0 = eh * 0.7;
      for (const ix of range(nx)) for (const iy of range(ny)) {
        const k = ix + iy * nx;
        const [x, y] = [-w / 2 + b + pw * (ix + 0.5), -d / 2 + b + pd * (iy + 0.5)];
        // più alte dietro, basse davanti
        const H = k === 0 ? h - z0 : (h - z0) * (1 - 0.45 * (iy / Math.max(1, ny))) * (0.78 + 0.2 * rnd(k));
        const kind = o.dense ? k % 4 : 0;
        if (kind === 1) out.push(P('leaves', x, y, z0, pw, pd, H * 0.86, 'foglie', { leaf: 'grass', seed: k, tint: '#8fa05c' }));
        else if (kind === 3) out.push(P('leaves', x, y, z0, pw * 0.9, pd * 0.9, H, 'fiori-lavanda', { leaf: 'spike', seed: k }), P('leaves', x, y, z0, pw * 0.8, pd * 0.8, H * 0.5, 'foglie', { leaf: 'grass', seed: k + 2 }));
        else {
          out.push(P('leaves', x, y, z0, pw * 0.98, pd * 0.98, H * 0.9, 'foglie', { leaf: 'crown', seed: k }));
          for (const q of range(6)) {
            const a = q * 2.4 + k;
            const r = Math.sqrt((q + 0.4) / 6);
            const s = 6 + (q % 3);
            out.push(P('leaves', x + Math.cos(a) * pw * 0.36 * r, y + Math.sin(a) * pd * 0.36 * r, z0 + H * (1 - 0.3 * r * r) - s, s, s, s, 'fiori', { leaf: 'bloom', seed: q, tint: cols[(k + (q % 5 ? 0 : 1)) % cols.length] }));
          }
        }
      }
      return out;
    },
  },
  'garden-wall': {
    mats: { body: 'pietra', front: 'cemento' },
    pick: { body: pick('Muro', STONES), front: pick('Copertina', [...STONES, 'teak']) },
    opts: [
      MASONRY,
      { k: 'top', label: 'Sopra', of: { cap: 'Copertina', seat: 'Seduta in legno', plants: 'Fioriera' }, def: 'cap' },
    ],
    make: ({ w, d, h, o, body, front }) => {
      const t = o.top === 'seat' ? 4 : 5;
      const seat = o.top === 'seat';
      const out = stones(0, 0, 0, w - 3, d - 4, h - t, body, String(o.laid));
      if (seat) return [...out, ...slats(0, 0, h - t, w, d, t, 'teak', 9, 1)];
      out.push(P('rbox', 0, 0, h - t, w, d, t, front, { r: 1 }));
      if (o.top === 'plants') out.push(P('box', 0, 0, h - 0.4, w - 14, d - 10, 0.7, 'marrone-nero', { extra: true }), ...spread(Math.max(2, Math.round(w / 34)), -w / 2 + 20, w / 2 - 20).map((x, k) => P('leaves', x, 0, h - 1, 38, d * 1.05, 24 + 10 * rnd(k), k % 3 === 1 ? 'fiori' : 'foglie', { leaf: k % 3 === 2 ? 'grass' : 'crown', seed: k, extra: true })));
      return out;
    },
  },
  'gate-pillar': {
    mats: { body: 'pietra', front: 'cemento', detail: 'metallo-nero' },
    pick: { body: pick('Pilastro', STONES), front: pick('Cappello', STONES), detail: (o) => (o.top === 'lantern' ? pick('Lanterna', METALS) : null) },
    opts: [
      MASONRY,
      { k: 'top', label: 'In cima', of: { lantern: 'Lanterna', ball: 'Sfera', plant: 'Vaso fiorito' }, def: 'lantern' },
      { k: 'number', label: 'Targhetta e citofono', on: true },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const S = Math.min(w, d);
      const th = o.top === 'lantern' ? S * 0.9 : S * 0.72;
      const H = h - th - 7;
      const out = stones(0, 0, 0, w - 5, d - 5, H, body, String(o.laid));
      out.push(P('rbox', 0, 0, H, w - 2, d - 2, 2.6, front, { r: 0.6 }), P('strut', 0, 0, H + 2.4, w, d, 4.8, front, { r: S / 2, taper: 0.72, square: true }));
      const z = H + 7;
      if (o.top === 'ball') out.push(P('lathe', 0, 0, z - 0.5, S * 0.4, S * 0.4, 4, front, { prof: [1, 0.7, 0.6] }), P('lathe', 0, 0, z + 2, th - 2, th - 2, th - 2, front, { prof: ball() }));
      else if (o.top === 'plant') out.push(P('lathe', 0, 0, z - 0.5, S * 0.5, S * 0.5, th * 0.5, 'terracotta', { prof: [0.5, 0.55, 0.8, 1, 1], open: true }), P('leaves', 0, 0, z + th * 0.36, S * 0.72, S * 0.72, th * 0.64, 'fiori', { leaf: 'crown', seed: 4 }));
      else {
        const q = S * 0.42;
        const lh = th * 0.62;
        out.push(P('box', 0, 0, z - 0.4, q * 1.1, q * 1.1, 2, detail), P('lathe', 0, 0, z + 2, q * 0.5, q * 0.5, lh * 0.7, 'led', { prof: [0.5, 0.9, 1, 0.8, 0.3] }));
        for (const [a, b] of CORNERS) out.push(P('box', a * q * 0.48, b * q * 0.48, z + 1, 1.4, 1.4, lh, detail));
        for (const s of [-1, 1]) out.push(P('box', s * q * 0.47, 0, z + 1.4, 0.4, q * 0.9, lh - 0.6, GLASS), P('box', 0, s * q * 0.47, z + 1.4, q * 0.9, 0.4, lh - 0.6, GLASS));
        out.push(P('strut', 0, 0, z + lh, q * 1.4, q * 1.4, th - lh - 3.4, detail, { r: q * 0.7, taper: 0.14, square: true }), P('lathe', 0, 0, h - 4, 3, 3, 4, detail, { prof: [0.6, 1, 0.7, 0.2] }));
      }
      if (o.number) out.push(plate(0, d / 2 - 1.8, H * 0.7, 13, 1, 9, 'ceramica', 1, { extra: true }), P('box', -1.4, d / 2 - 1.1, H * 0.7 + 2.4, 1, 0.3, 4.4, 'velluto-blu', { extra: true }), P('box', 2, d / 2 - 1.1, H * 0.7 + 2.4, 2.6, 0.3, 4.4, 'velluto-blu', { extra: true }), plate(0, d / 2 - 1.8, H * 0.52, 9, 1.4, 16, 'inox', 1, { extra: true }), dial(0, d / 2 - 0.9, H * 0.52 + 3, 3, 0.8, 'plastica-nera', { extra: true }));
      return out;
    },
  },
  'low-hedge': {
    mats: { body: 'foglie' },
    opts: [
      { k: 'cut', label: 'Taglio', of: { square: 'Squadrato', round: 'A cespugli', balls: 'A sfere' }, def: 'square' },
      { k: 'colour', label: 'Foglie', of: { box: 'Bosso', laurel: 'Alloro', photinia: 'Photinia rossa', grey: 'Grigio-verde' }, def: 'box' },
    ],
    make: ({ w, d, h, o }) => {
      const tint = { box: '#4c7036', laurel: '#3a5f33', photinia: '#8c4a38', grey: '#7f9079' }[String(o.colour)];
      if (o.cut === 'square') {
        const n = Math.max(1, Math.round(w / 110));
        return range(n).map((k) => P('leaves', -w / 2 + (w / n) * (k + 0.5) + (n > 1 ? (k ? (k < n - 1 ? 0 : -5) : 5) : 0), 0, 0, w / n + (n > 1 ? 10 : 0), d, h, 'foglie', { leaf: 'hedge', seed: 2 + k, tint }));
      }
      const s = o.cut === 'balls' ? Math.min(d, h) : d * 1.25;
      const n = Math.max(1, Math.round(w / s));
      return spread(n, -w / 2 + w / (2 * n), w / 2 - w / (2 * n)).map((x, k) => P('leaves', x, 0, 0, (w / n) * (o.cut === 'balls' ? 1.04 : 1.3), d, o.cut === 'balls' || !k ? h : h * (0.82 + 0.17 * rnd(k)), 'foglie', { leaf: o.cut === 'balls' ? 'ball' : 'crown', seed: 2 + k, tint }));
    },
  },
  trellis: {
    mats: { body: 'foglie', front: 'teak', detail: 'terracotta' },
    pick: { front: pick('Graticcio', ['teak', 'legno-grigio', 'laminato-bianco', 'metallo-nero', 'metallo-antracite']), detail: pick('Vaso', ['terracotta', 'cemento', 'teak', 'metallo-antracite', 'ceramica']) },
    opts: [
      { k: 'grid', label: 'Graticcio', of: { square: 'Quadri', diamond: 'Rombi', wires: 'Doghe orizzontali' }, def: 'diamond' },
      { k: 'arch', label: 'Cima', of: { flat: 'Dritta', post: 'Con pomoli' }, def: 'flat' },
      { k: 'plant', label: 'Rampicante', of: { flowers: 'Fiorito', green: 'Edera', none: 'Senza' }, def: 'flowers' },
    ],
    make: ({ w, d, h, o, front, detail }) => {
      const ph = Math.min(42, h * 0.24);
      const y = -d / 2 + 3;
      const t = 4;
      const top = o.arch === 'post' ? h - 6 : h;
      const out: Piece[] = [P('loft', 0, 0, 0, w, d, ph, detail, { rings: [[0, 0.95, 0.9, 0, 14], [0.9, 1, 1, 0, 14], [1, 0.995, 0.99, 0, 14], [1, 0.94, 0.84, 0, 14], [0.8, 0.93, 0.82, 0, 14]] }), P('box', 0, 0, ph * 0.7, w * 0.92, d * 0.8, ph * 0.18, 'marrone-nero')];
      const z0 = ph - 1;
      const [W, H] = [w - 6, top - z0];
      for (const s of [-1, 1]) out.push(P('rbox', s * (W / 2 - t / 2), y, z0 - 8, t, t, H + 8, front, { r: 0.6, grain: 'z' }));
      if (o.arch === 'post') for (const s of [-1, 1]) out.push(P('lathe', s * (W / 2 - t / 2), y, h - 6.4, 5.4, 5.4, 6.4, front, { prof: [0.8, 0.5, 0.9, 1, 0.7, 0.2] }));
      for (const z of [z0 + 6, top - t]) out.push(board(0, y, z, W - 2 * t + 0.4, t - 0.6, t, front));
      const [iw, ih, zb] = [W - 2 * t, H - 10 - t, z0 + 9];
      if (o.grid === 'wires') for (const z of spread(Math.round(ih / 11), zb + 1, zb + ih - 9)) out.push(board(0, y, z, iw, 1.8, 6.6, front));
      else if (o.grid === 'square') {
        for (const x of spread(Math.round(iw / 15) + 1, -iw / 2, iw / 2).slice(1, -1)) out.push(P('box', x, y + 0.6, zb, 1.8, 1.2, ih, front, { grain: 'z' }));
        for (const z of spread(Math.round(ih / 15) + 1, zb, zb + ih).slice(1, -1)) out.push(P('box', 0, y - 0.6, z, iw, 1.2, 1.8, front, { grain: 'x' }));
      } else {
        // listelli a 45° tagliati sul telaio
        const s = 16;
        for (const dir of [-1, 1]) for (let c = -ih; c < iw; c += s) {
          const u0 = Math.max(0, -c);
          const u1 = Math.min(ih, iw - c);
          if (u1 - u0 < 3) continue;
          const X = (u: number) => dir * (-iw / 2 + c + u);
          out.push(rod([X(u0), y + dir * 0.6, zb + u0], [X(u1), y + dir * 0.6, zb + u1], 1.7, front));
        }
      }
      if (o.plant !== 'none') {
        out.push(P('leaves', 0, y + 4, ph * 0.8, w * 0.88, 11, (h - ph * 0.8) * 0.94, 'foglie', { leaf: 'trail', seed: 5, tint: o.plant === 'green' ? '#3f6236' : undefined }), P('leaves', -w * 0.2, 0, ph * 0.78, w * 0.44, d * 0.8, 26, 'foglie', { leaf: 'crown', seed: 1 }), P('leaves', w * 0.2, 0, ph * 0.78, w * 0.44, d * 0.8, 21, 'foglie', { leaf: 'crown', seed: 2 }));
        if (o.plant === 'flowers') for (const k of range(20)) out.push(P('leaves', (rnd(k) - 0.5) * w * 0.8, y + 8 + rnd(k + 2) * 3, ph + 10 + rnd(k + 4) * (h - ph - 26), 8, 7, 8, 'fiori', { leaf: 'bloom', seed: k, tint: k % 4 ? '#d9738c' : '#f2dfe2' }));
      }
      return out;
    },
  },
  letterbox: {
    mats: { body: 'metallo-antracite', detail: 'metallo-antracite' },
    pick: { body: pick('Cassetta', ['metallo-antracite', 'metallo-bianco', 'smalto', 'terracotta', 'inox', 'teak']), detail: pick('Palo', ['metallo-antracite', 'metallo-nero', 'inox', 'teak', 'legno-grigio']) },
    opts: [
      { k: 'model', label: 'Modello', of: { modern: 'Moderna', barrel: 'A botte', house: 'A casetta' }, def: 'modern' },
      { k: 'paper', label: 'Porta giornali', on: true },
    ],
    styles: { classico: { model: 'house' }, naturale: { model: 'house' }, industriale: { model: 'barrel' } },
    make: ({ w, d, h, o, body, detail }) => {
      const bh = Math.min(34, h * 0.32);
      const z = h - bh;
      const f = d / 2;
      const out: Piece[] = [P('slab', 0, 0, 0, 24, 24, 1.4, detail, { rc: 2, r: 0.4 }), P('rbox', 0, 0, 1, 7, 7, z, detail, { r: 0.8, grain: 'z' })];
      if (o.model === 'barrel') out.push(plate(0, 0, z, w, d - 1.4, bh, body, 1, { arch: true, r: 0.8 }), plate(0, f - 0.8, z + 1.6, w - 3, 1.4, bh - 3.2, body, 0.8, { arch: true }), P('rbox', w / 2 - 0.6, 2, z + bh * 0.5, 1, 3, 13, 'smalto', { r: 0.4, tint: '#c23b3b', extra: true }), P('rbox', w / 2 - 0.6, -2, z + bh * 0.5 + 9, 1, 8, 5, 'smalto', { r: 0.4, tint: '#c23b3b', extra: true }), P('rbox', 0, f, z + bh * 0.68, 8, 1.6, 2, 'inox', { r: 0.6, extra: true }));
      else if (o.model === 'house') {
        const e = bh * 0.62;
        out.push(P('rbox', 0, 0, z, w - 6, d - 6, e, body, { r: 0.6 }), ...[-1, 1].map((s) => P('gable', 0, s * (d / 2 - 4), z + e - 0.4, w - 7, 1.6, bh - e - 1.6, body)), ...gable(w, d, z + e - 2, bh - e + 2, 'legno-grigio', 1.8), P('box', 0, f - 2.8, z + e - 7, w * 0.56, 0.5, 1.6, 'fessura'), dial(0, f - 2.6, z + e * 0.3, 3, 1, 'ottone'));
      } else out.push(P('rbox', 0, 0, z, w, d - 1.4, bh, body, { r: 1.2 }), plate(0, f - 0.8, z + 1.4, w - 2.4, 1.2, bh - 10, body, 0.6), plate(0, f - 0.6, z + bh - 7.8, w - 2.4, 1.2, 6, body, 0.6), P('box', 0, f - 0.7, z + bh - 8.4, w - 5, 1, 0.6, 'fessura'), dial(w * 0.32, f - 0.2, z + bh * 0.34, 2.4, 0.5, 'inox'), P('box', -w * 0.2, f - 0.15, z + 5, w * 0.36, 0.3, 4, 'inox'));
      if (o.paper) out.push(P('lathe', 0, 0, z - 13, 0.1, 0.1, 0.1, detail), P('tube', 0, 0, z - 13, 12, d * 0.86, 12, detail, { r: 0.7, rc: 2, closed: true, pts: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]] }), P('cyl', 0, 1, z - 11.4, 8.6, d * 0.9, 8.6, 'materasso', { axis: 'y' }));
      return out;
    },
  },
  'bike-rack': {
    mats: { body: 'inox' },
    pick: { body: pick('Struttura', ['inox', 'metallo-antracite', 'metallo-nero', 'metallo-cromo', 'smalto']) },
    opts: [
      { k: 'model', label: 'Tipo', of: { hoops: 'Ad archetti', wave: 'A onda' }, def: 'hoops' },
      { k: 'n', label: 'Posti', count: (m) => [1, clamp(Math.floor(m.w / 30), 1, 12)], def: (m) => clamp(Math.round(m.w / 40), 1, 12) },
    ],
    make: ({ w, d, h, o, body }) => {
      const n = Number(o.n);
      if (o.model === 'wave') {
        const pts: [number, number, number][] = [[-w / 2 + 2, 0, 1]];
        for (const k of range(n)) {
          const [x0, x1] = [-w / 2 + 2 + ((w - 4) / n) * k, -w / 2 + 2 + ((w - 4) / n) * (k + 1)];
          const q = (x1 - x0) * 0.24;
          pts.push([x0 + (k ? q : 0), 0, h - 2], [x1 - (k < n - 1 ? q : 0), 0, h - 2]);
          if (k < n - 1) pts.push([x1 - q * 0.6, 0, h * 0.24], [x1 + q * 0.6, 0, h * 0.24]);
        }
        pts.push([w / 2 - 2, 0, 1]);
        return [pipe(pts, 4, body, 7), ...[-1, 1].map((s) => P('slab', s * (w / 2 - 7), 0, 0, 14, d, 1, body, { rc: 2, r: 0.3 }))];
      }
      const out: Piece[] = [-1, 1].map((s) => P('rbox', 0, s * (d / 2 - 2.5), 0, w, 5, 3, body, { r: 0.8 }));
      const p = (w - 8) / n;
      for (const k of range(n)) for (const s of [-1, 1]) {
        const x = -w / 2 + 4 + p * (k + 0.5) + s * Math.min(4, p * 0.15);
        out.push(pipe([[x, -d / 2 + 3, 2], [x, -d / 2 + 3, h - 1], [x, d / 2 - 3, h - 1], [x, d / 2 - 3, 2]], 2, body, Math.min(11, d * 0.3)));
      }
      return out;
    },
  },
  tree: {
    mats: { body: 'foglie', detail: 'noce' },
    pick: { detail: pick('Tronco', ['noce', 'legno-grigio', 'marrone-nero', 'laminato-bianco']) },
    opts: [
      { k: 'kind', label: 'Forma', of: { broad: 'Chioma larga', tall: 'Slanciata', multi: 'A più fusti' }, def: 'broad' },
      { k: 'season', label: 'Foglie', of: { green: 'Verdi', light: 'Verde chiaro', autumn: 'Autunno', red: 'Acero rosso', blossom: 'In fiore' }, def: 'green' },
    ],
    make: ({ w, d, h, o, detail }) => {
      const tint = { green: '#54783a', light: '#87a24c', autumn: '#c98a34', red: '#93402f', blossom: '#e3b1bd' }[String(o.season)];
      const S = Math.min(w, d);
      const t = clamp(S * 0.07, 10, 44);
      if (o.kind === 'multi') {
        const out: Piece[] = [];
        for (const k of range(4)) {
          const a = k * 1.571 + 0.6;
          const [x, y] = [Math.cos(a) * S * 0.2, Math.sin(a) * S * 0.2];
          out.push(rod([Math.cos(a) * t * 0.7, Math.sin(a) * t * 0.7, 0], [x, y, h * 0.52], t * 0.62, detail), P('leaves', Math.cos(a) * (w * 0.21), Math.sin(a) * (d * 0.21), h * (0.3 + 0.04 * k), w * 0.6, d * 0.6, h * 0.58, 'foglie', { leaf: 'crown', seed: 3 + k * 4, tint }));
        }
        return out;
      }
      return tree(w, d, h, h * (o.kind === 'tall' ? 0.24 : 0.32), t, detail, tint, o.kind === 'tall' ? 3 : 5, 1);
    },
  },
  'fruit-tree': {
    mats: { body: 'foglie', front: 'frutti', detail: 'noce' },
    pick: { detail: pick('Tronco', ['noce', 'legno-grigio', 'marrone-nero']) },
    opts: [
      { k: 'fruit', label: 'Frutti', of: { apple: 'Mele', orange: 'Arance', lemon: 'Limoni', cherry: 'Ciliegie', blossom: 'In fiore' }, def: 'apple' },
      { k: 'lots', label: 'Quanti frutti', count: [6, 60], def: 32 },
    ],
    make: ({ w, d, h, o, detail }) => {
      const S = Math.min(w, d);
      const trunk = h * 0.3;
      const out = tree(w, d, h, trunk, clamp(S * 0.06, 8, 24), detail, '#5c8040', 3, 2);
      const crowns = out.filter((p) => p.shape === 'leaves');
      const col = { apple: '#c0392f', orange: '#e58a2b', lemon: '#e8cf45', cherry: '#8f1f2d', blossom: '#f3d6dc' }[String(o.fruit)];
      const s = o.fruit === 'cherry' ? 5 : o.fruit === 'blossom' ? 13 : 9;
      for (const k of range(Number(o.lots) * (o.fruit === 'blossom' ? 2 : 1))) {
        const c = crowns[k % crowns.length];
        const a = rnd(k) * Math.PI * 2;
        const v = 0.18 + 0.66 * rnd(k + 0.4);
        const r = Math.sqrt(1 - (2 * v - 1) ** 2) * 0.48;
        const [x, y, z] = [c.x + Math.cos(a) * c.w * r, c.y + Math.sin(a) * c.d * r, c.z + c.h * v];
        out.push(o.fruit === 'blossom' ? P('leaves', x, y, z, s, s, s * 0.8, 'fiori', { leaf: 'bloom', seed: k, tint: col }) : P('lathe', x, y, z - s, s, s, o.fruit === 'lemon' ? s * 1.3 : s, 'frutti', { prof: [0.25, 0.75, 1, 0.98, 0.7, 0.2], tint: col }));
      }
      return out;
    },
  },
  cypress: {
    mats: { body: 'foglie', detail: 'noce' },
    opts: [
      { k: 'kind', label: 'Forma', of: { column: 'A colonna', cone: 'Conica', spiral: 'A piani' }, def: 'column' },
      { k: 'colour', label: 'Colore', of: { dark: 'Verde scuro', blue: 'Azzurrato', gold: 'Dorato' }, def: 'dark' },
    ],
    make: ({ w, d, h, o, detail }) => {
      const tint = { dark: '#3c5a35', blue: '#5d7f7c', gold: '#8f9a45' }[String(o.colour)];
      const S = Math.min(w, d);
      const out: Piece[] = [P('cyl', 0, 0, 0, S * 0.15, S * 0.15, h * 0.2, detail)];
      const tier = o.kind === 'spiral';
      if (tier) out.push(P('cyl', 0, 0, 0, S * 0.12, S * 0.12, h * 0.94, detail));
      const leaf = (z: number, q: number, H: number, k: number) => out.push(P('leaves', 0, 0, z, w * q, d * q, H, 'foglie', { leaf: tier ? 'ball' : 'needle', seed: 5 + k, tint }));
      if (o.kind === 'column') {
        leaf(h * 0.03, 1, h * 0.62, 0);
        leaf(h * 0.3, 0.84, h * 0.55, 1);
        leaf(h * 0.56, 0.56, h * 0.44, 2);
      } else {
        const n = 5;
        for (const k of range(n)) leaf(h * (0.05 + 0.18 * k), 1 - 0.19 * k, o.kind === 'cone' ? h * (k === n - 1 ? 0.23 : 0.32) : h * (k === n - 1 ? 0.23 : 0.17), k);
      }
      return out;
    },
  },
  palm: {
    mats: { body: 'foglie', detail: 'legno-grigio' },
    pick: { detail: pick('Stipite', ['legno-grigio', 'noce', 'marrone-nero']) },
    opts: [
      { k: 'n', label: 'Fusti', count: [1, 3], def: 1 },
      { k: 'curve', label: 'Fusto curvo', on: false },
    ],
    make: ({ w, d, h, o, detail }) => {
      const out: Piece[] = [];
      const n = Number(o.n);
      const S = Math.min(w, d);
      for (const k of range(n)) {
        const H = h * (1 - 0.2 * k);
        const q = n > 1 ? 0.72 : 1;
        const a = k * 2.1 + 0.4;
        const R = n > 1 ? S * 0.14 : 0;
        const cw = w * q;
        const cd = d * q;
        const [x, y] = [Math.cos(a) * R, Math.sin(a) * R];
        const bend = o.curve ? S * 0.13 : 0;
        const ch = Math.min(H * 0.46, cw * 0.72);
        const tz = H - ch * 0.8;
        const t = clamp(S * 0.1, 12, 34);
        const m = Math.max(8, Math.round(tz / 13));
        // stipite ad anelli, un po' più largo alla base
        for (const j of range(m)) {
          const u = j / (m - 1);
          const r = t * (1.35 - 0.5 * Math.min(1, u * 3) + (u > 0.9 ? 0.16 : 0));
          out.push(P('lathe', x - bend * (1 - u) ** 2, y, (tz / m) * j, r, r, tz / m + 0.6, detail, { prof: [0.84, 0.9, 1, 0.94] }));
        }
        out.push(P('leaves', x, y, H - ch, cw, cd, ch, 'foglie', { leaf: 'palm', seed: 3 + k, tint: '#5b7f3d' }), P('leaves', x, y, tz - ch * 0.12, cw * 0.6, cd * 0.6, ch * 0.34, 'foglie', { leaf: 'broad', seed: 8, tint: '#7d8a4c' }));
        out.pop();
        for (const j of range(6)) out.push(P('lathe', x + Math.cos(j) * t * 0.55, y + Math.sin(j) * t * 0.55, tz - 6, t * 0.4, t * 0.4, t * 0.44, 'noce', { prof: [0.4, 0.9, 1, 0.7] }));
      }
      return out;
    },
  },
  shrub: {
    mats: { body: 'foglie' },
    opts: [
      { k: 'kind', label: 'Tipo', of: { green: 'Sempreverde', hydrangea: 'Ortensia', rose: 'Rose', grass: 'Graminacea', ball: 'Potato a sfera' }, def: 'green' },
      { k: 'colour', label: 'Fiori', of: { pink: 'Rosa', white: 'Bianchi', blue: 'Viola', yellow: 'Gialli' }, def: 'pink', when: (o) => o.kind === 'hydrangea' || o.kind === 'rose' },
    ],
    make: ({ w, d, h, o }) => {
      if (o.kind === 'grass') return [P('leaves', 0, 0, 0, w, d, h * 0.86, 'foglie', { leaf: 'grass', seed: 3, tint: '#96a060' }), P('leaves', 0, 0, 0, w * 0.86, d * 0.86, h, 'lana', { leaf: 'spike', seed: 5, tint: '#d8c79a' })];
      if (o.kind === 'ball') return [P('leaves', 0, 0, 0, w, d, h, 'foglie', { leaf: 'ball', seed: 3, tint: '#4c7036' })];
      const out: Piece[] = [P('leaves', -w * 0.17, d * 0.08, 0, w * 0.66, d * 0.84, h * 0.84, 'foglie', { leaf: 'crown', seed: 4 }), P('leaves', w * 0.17, -d * 0.08, 0, w * 0.66, d * 0.84, h * 0.94, 'foglie', { leaf: 'crown', seed: 7 }), P('leaves', 0, 0, h * 0.2, w * 0.6, d * 0.6, h * 0.8, 'foglie', { leaf: 'crown', seed: 9 })];
      if (o.kind === 'green') return out;
      const cols = PETALS[String(o.colour)];
      const big = o.kind === 'hydrangea';
      const n = big ? 20 : 26;
      for (const k of range(n)) {
        const a = k * 2.39996;
        const v = 1 - ((k + 0.5) / n) * 0.72;
        const r = Math.sqrt(1 - (v - 0.28) ** 2) * 0.43 * Math.min(1, 1.9 - 1.4 * v);
        const s = big ? Math.min(w, d) * 0.17 : 10;
        const [x, y, z] = [Math.cos(a) * w * r, Math.sin(a) * d * r, h * v - s];
        out.push(P('leaves', x, y, Math.max(2, z), s, s, s * 0.85, 'fiori', { leaf: big ? 'crown' : 'bloom', seed: k, tint: cols[k % cols.length] }));
      }
      return out;
    },
  },
  lavender: {
    mats: { body: 'foglie', front: 'fiori-lavanda' },
    opts: [
      { k: 'colour', label: 'Fiori', of: { lavender: 'Lavanda', white: 'Bianchi', pink: 'Rosa' }, def: 'lavender' },
      { k: 'pots', label: 'In vasi', on: false },
    ],
    make: ({ w, d, h, o }) => {
      const n = Math.max(1, Math.round(w / Math.min(36, d * 0.9)));
      const cw = w / n;
      const tint = { lavender: undefined, white: '#ece8e0', pink: '#c98ba6' }[String(o.colour)];
      const z0 = o.pots ? Math.min(24, h * 0.36) : 0;
      return spread(n, -w / 2 + cw / 2, w / 2 - cw / 2).flatMap((x, k) => [
        ...(o.pots ? [P('lathe', x, 0, 0, Math.min(cw, d) * 0.62, Math.min(cw, d) * 0.62, z0 + 3, 'terracotta', { prof: [0.7, 0.8, 0.95, 1], open: true })] : []),
        P('leaves', x, 0, z0, cw * 0.96, d * 0.9, (h - z0) * 0.58, 'foglie', { leaf: 'grass', seed: 3 + k, tint: '#7f9272' }),
        P('leaves', x, 0, z0, cw, d, (h - z0) * (k % 2 ? 0.93 : 1), 'fiori-lavanda', { leaf: 'spike', seed: 6 + k, tint }),
        P('leaves', x, 0, z0 + 2, cw * 0.72, d * 0.72, (h - z0) * 0.9, 'fiori-lavanda', { leaf: 'spike', seed: 16 + k, tint }),
      ]);
    },
  },
  'lamp-post': {
    mats: { body: 'metallo-nero', front: 'opale' },
    pick: { body: pick('Struttura', METALS) },
    opts: [
      { k: 'model', label: 'Modello', of: { classic: 'Lanterna', globe: 'Sfera', modern: 'Moderno' }, def: 'classic' },
      { k: 'n', label: 'Luci', count: (m) => [1, m.w >= 70 ? 2 : 1], def: 1, when: (o) => o.model !== 'modern' },
    ],
    styles: { industriale: { model: 'modern' }, scuro: { model: 'globe' }, scandinavo: { model: 'modern' } },
    make: ({ w, d, h, o, body }) => {
      const out: Piece[] = [];
      const n = Number(o.n);
      const S = Math.min(w / n, d);
      if (o.model === 'modern') {
        const y = -d / 2 + 5;
        return [P('slab', 0, y + 4, 0, Math.min(24, w), 17, 1.6, body, { rc: 2, r: 0.4 }), P('rbox', 0, y, 1, 7, 9, h - 1, body, { r: 1 }), P('rbox', 0, 0, h - 5, Math.min(w, 16), d, 5, body, { r: 1.6 }), P('slab', 0, 4, h - 5.4, Math.min(w, 16) - 4, d - 14, 0.8, 'led', { rc: 2, r: 0.2 })];
      }
      const lh = o.model === 'globe' ? S + 6 : S * 1.4;
      const pz = h - lh;
      out.push(P('lathe', 0, 0, 0, Math.min(w, d) * 0.94, Math.min(w, d) * 0.94, h * 0.22, body, { prof: [1, 1, 0.74, 0.66, 0.6, 0.42, 0.34, 0.4, 0.26] }), P('lathe', 0, 0, h * 0.2, 9, 9, pz - h * 0.2 - (n > 1 ? 12 : 0), body, { prof: [1, 0.9, 0.84, 0.8, 0.76] }), P('lathe', 0, 0, h * 0.5, 13, 13, 6, body, { prof: [0.6, 1, 1, 0.6] }));
      for (const x of n > 1 ? [-w / 2 + S / 2, w / 2 - S / 2] : [0]) {
        if (n > 1) out.push(pipe([[0, 0, pz - 34], [x * 0.5, 0, pz - 38], [x, 0, pz - 22], [x, 0, pz + 1]], 3.4, body, 12));
        out.push(P('lathe', x, 0, pz - 4, S * 0.5, S * 0.5, 6, body, { prof: [0.3, 0.6, 1, 1] }));
        if (o.model === 'globe') out.push(P('lathe', x, 0, pz + 1, S, S, lh - 6, 'opale', { prof: ball(0.05) }), P('lathe', x, 0, h - 6, S * 0.34, S * 0.34, 6, body, { prof: [1, 0.9, 0.5, 0.2] }));
        else {
          const gh = lh * 0.6;
          out.push(P('strut', x, 0, pz + 1.5, S * 0.84, S * 0.84, gh, GLASS, { r: S * 0.3, taper: 1.4, square: true }), P('lathe', x, 0, pz + 3, S * 0.26, S * 0.26, gh * 0.74, 'led', { prof: [0.4, 0.8, 1, 0.9, 0.4] }));
          for (const [a, b] of CORNERS) out.push(P('strut', x + a * S * 0.35, b * S * 0.35, pz + 1.5, S * 0.12 + 1.6, S * 0.12 + 1.6, gh, body, { r: 0.8, taper: 1, square: true, lean: [a * S * 0.12, b * S * 0.12] }));
          out.push(P('rbox', x, 0, pz + gh + 1, S, S, 2, body, { r: 0.4 }), P('strut', x, 0, pz + gh + 2.8, S * 0.96, S * 0.96, lh - gh - 9, body, { r: S / 2, taper: 0.24, square: true }), P('lathe', x, 0, h - 7, 5, 5, 7, body, { prof: [0.9, 0.5, 1, 0.8, 0.2] }));
        }
      }
      return out;
    },
  },
  bollard: {
    mats: { body: 'metallo-antracite', front: 'opale' },
    pick: { body: pick('Struttura', [...METALS, 'teak', 'cemento']) },
    opts: [{ k: 'model', label: 'Modello', of: { round: 'Tondo', square: 'Quadrato', mushroom: 'A fungo', louvre: 'A lamelle' }, def: 'louvre' }],
    make: ({ w, d, h, o, body }) => {
      const S = Math.min(w, d);
      if (o.model === 'mushroom') return [P('lathe', 0, 0, 0, S * 0.7, S * 0.7, 2, body, { prof: [1, 1, 0.8] }), P('cyl', 0, 0, 1, S * 0.24, S * 0.24, h - 5, body), P('lathe', 0, 0, h - S * 0.34 - 2.4, S * 0.5, S * 0.5, S * 0.3, 'led', { prof: [0.6, 1, 1, 0.8] }), P('lathe', 0, 0, h - S * 0.36, w, d, S * 0.36, body, { prof: [1, 0.99, 0.9, 0.7, 0.35], hollow: false })];
      const sq = o.model === 'square';
      const lh = Math.min(20, h * 0.26);
      const v = (z: number, H: number, q: number, mat: MaterialKey) => (sq ? P('rbox', 0, 0, z, w * q, d * q, H, mat, { r: 0.8 }) : P('cyl', 0, 0, z, w * q, d * q, H, mat));
      const out = [v(0, 1.6, 1, body), v(1, h - lh - 5, 0.8, body), v(h - lh - 4.4, lh, 0.62, 'led'), v(h - 5, 5, sq ? 0.8 : 1, body)];
      if (sq) for (const [a, b] of CORNERS) out.push(P('box', a * w * 0.36, b * d * 0.36, h - lh - 5, w * 0.08, d * 0.08, lh + 1, body));
      else for (const k of range(o.model === 'louvre' ? 4 : 1)) out.push(P('lathe', 0, 0, h - lh - 4 + (k * (lh - 1)) / 4 + (o.model === 'round' ? lh / 2 : 1), w * 0.92, d * 0.92, 1.8, body, { prof: [1, 0.96, 0.74] }));
      return out;
    },
  },
  'ground-spot': {
    mats: { body: 'inox' },
    pick: { body: pick('Ghiera', ['inox', 'metallo-antracite', 'metallo-nero', 'ottone']) },
    opts: [{ k: 'model', label: 'Tipo', of: { flush: 'Da incasso', spike: 'Orientabile', square: 'Quadrato' }, def: 'flush' }],
    make: ({ w, d, h, o, body }) => {
      const S = Math.min(w, d);
      if (o.model === 'spike') return [P('lathe', 0, -d * 0.1, 0, S * 0.7, S * 0.7, 1, body, { prof: [1, 0.9] }), rod([0, -d * 0.16, 0.8], [0, -d * 0.16, h * 0.5], 1.2, body), P('cyl', 0, 0, h * 0.24, w * 0.66, d, h * 0.72, body, { axis: 'y' }), dial(0, d * 0.5 - 0.2, h * 0.3, h * 0.6, 0.8, 'led')];
      if (o.model === 'square') return [P('rbox', 0, 0, 0, w, d, h - 0.6, body, { r: 1 }), P('slab', 0, 0, h - 1, w * 0.72, d * 0.72, 1, 'led', { rc: 1, r: 0.3 })];
      return [P('lathe', 0, 0, 0, w, d, h - 0.4, body, { prof: [0.8, 0.82, 0.84, 1, 0.97] }), P('lathe', 0, 0, h - 1.2, S * 0.7, S * 0.7, 1.2, 'led', { prof: [1, 0.96, 0.6] }), ...range(4).map((k) => P('cyl', Math.cos(k * 1.571 + 0.785) * S * 0.42, Math.sin(k * 1.571 + 0.785) * S * 0.42, h - 0.7, 0.9, 0.9, 0.5, 'metallo-nero'))];
    },
  },
  'outdoor-kitchen': {
    mats: { body: 'pietra', front: 'teak', detail: 'cemento' },
    pick: { body: pick('Muratura', [...STONES, 'metallo-antracite']), front: pick('Ante', ['teak', 'legno-grigio', 'noce', 'inox', 'metallo-antracite', 'laminato-bianco']), detail: pick('Piano', ['cemento', 'marmo', 'pietra', 'inox', 'teak']) },
    opts: [
      MASONRY,
      { k: 'grill', label: 'Griglia', of: { left: 'A sinistra', right: 'A destra', none: 'Senza' }, def: 'left' },
      { k: 'sink', label: 'Lavello', on: true },
      { k: 'fridge', label: 'Frigo vetrina', on: true },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const top = Math.min(90, h - 20);
      const f = d / 2;
      const s = o.grill === 'right' ? 1 : -1;
      const out: Piece[] = [P('box', 0, -2.4, 0, w - 4, d - 9, top - 4, 'cemento')];
      const end = 13;
      for (const q of [-1, 1]) out.push(...stones(q * (w / 2 - end / 2 - 1), -1.2, 0, end, d - 3, top - 4, body, String(o.laid), q));
      const iw = w - 2 * end - 4;
      const n = Math.max(2, Math.round(iw / 55));
      const cw = iw / n;
      for (const k of range(n)) {
        const x = -iw / 2 + cw * (k + 0.5);
        const cold = o.fridge && k === (s > 0 ? 0 : n - 1);
        out.push(P('box', x, f - 6, 9, cw - 1, 1.6, top - 15, 'fessura'));
        if (cold) out.push(P('box', x, f - 5, 10, cw - 2, 1.4, top - 17, 'schermo'), ...[-1, 1].map((q) => P('box', x + q * (cw / 2 - 3), f - 4.4, 10, 4, 2, top - 17, 'inox')), P('box', x, f - 4.4, 10, cw - 9, 2, 4, 'inox'), P('box', x, f - 4.4, top - 11, cw - 9, 2, 4, 'inox'), P('rbox', x - s * -1 * (cw / 2 - 3), f - 2.4, top * 0.42, 1.6, 2, 26, 'metallo-nero', { r: 0.6 }));
        else {
          const m = Math.max(3, Math.round((top - 17) / 11));
          for (const j of range(m)) out.push(board(x, f - 4.4, 10 + ((top - 17) / m) * j, cw - 2, 2, (top - 17) / m - 0.5, front, 0.4));
          out.push(P('rbox', x, f - 2.6, top - 13, cw * 0.4, 1.4, 1.6, 'metallo-nero', { r: 0.5 }));
        }
      }
      out.push(P('box', 0, f - 8, 0, iw, 6, 8.6, 'marrone-nero'), P('slab', 0, 0, top - 4, w, d, 4, detail, { rc: 1, r: 0.8 }));
      if (o.grill !== 'none') {
        const gw = Math.min(80, w * 0.36);
        const gx = s * (w / 2 - end - gw / 2 - 4);
        out.push(P('rbox', gx, 1, top - 1, gw, d - 14, 5, 'inox', { r: 0.8 }), P('loft', gx, -2, top + 4, gw, d - 20, h - top - 4, 'inox', { rings: [[0, 1, 1, 0, 9], [0.4, 1, 1, 0, 9], [0.75, 0.99, 0.84, -0.08, 9], [0.94, 0.97, 0.56, -0.16, 9], [1, 0.94, 0.34, -0.18, 9]] }), P('cyl', gx, f - 9, top + 9, gw * 0.7, 2, 2, 'metallo-nero', { axis: 'x' }), ...[-1, 1].map((q) => P('box', gx + q * gw * 0.3, f - 11, top + 9.4, 1.4, 4, 1.2, 'metallo-nero')), ...spread(4, gx - gw * 0.34, gx + gw * 0.34).map((x) => dial(x, f - 5, top - 0.6, 4, 2.4, 'plastica-nera')));
      } else out.push(P('leaves', -s * -1 * w * 0.3, -d * 0.2, top, 26, 26, h - top, 'foglie', { leaf: 'crown', seed: 3 }));
      if (o.sink) {
        const x = -s * w * 0.14;
        out.push(P('loft', x, 3, top - 0.4, 44, d * 0.54, 1, 'inox', { rings: [[0, 1, 1, 0, 10], [1, 1, 1, 0, 10], [1, 0.93, 0.9, 0, 10], [0.5, 0.92, 0.88, 0, 10], [0.4, 0.1, 0.1, 0, 2]] }), pipe([[x, -d / 2 + 9, top], [x, -d / 2 + 9, h - 3], [x, 2, h - 3], [x, 2, h - 9]], 2.2, 'inox', 5), P('cyl', x, -d / 2 + 9, top, 5, 5, 1, 'inox'));
      }
      return out;
    },
  },
  'pizza-oven': {
    mats: { body: 'pietra', front: 'terracotta', detail: 'cemento' },
    pick: { body: pick('Basamento', STONES), front: pick('Cupola', ['terracotta', 'ceramica', 'cemento', 'smalto', 'metallo-nero']), detail: pick('Piano', ['cemento', 'pietra', 'marmo', 'terracotta']) },
    opts: [
      MASONRY,
      { k: 'wood', label: 'Legnaia', on: true },
      { k: 'fire', label: 'Fuoco acceso', on: true },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const top = Math.min(94, h * 0.5);
      const f = d / 2;
      const nw = w * 0.52;
      const side = (w - nw) / 2;
      const out: Piece[] = [];
      for (const s of [-1, 1]) out.push(...stones(s * (w / 2 - side / 2), 0, 0, side, d - 6, top - 6, body, String(o.laid), s + 2));
      out.push(P('box', 0, -d * 0.2, 0, nw + 2, d * 0.5, top - 6, 'cemento'), ...stones(0, f - 9, top - 22, nw + 1, 12, 16, body, String(o.laid), 5), P('box', 0, f - 24, 0, nw, 26, 3, 'cemento'));
      if (o.wood) for (const k of range(5)) for (const j of range(4)) {
        const q = nw / 5;
        const s = q * (0.84 + 0.14 * rnd(k * 5 + j));
        const y = f - 24;
        out.push(P('cyl', -nw / 2 + q * (k + 0.5), y, 3 + j * q * 0.92, s, 30, s, 'noce', { axis: 'y' }), dial(-nw / 2 + q * (k + 0.5), f - 8.8, 3 + j * q * 0.92 + s * 0.08, s * 0.84, 0.6, 'rovere-chiaro'));
      }
      out.push(P('rbox', 0, 0, top - 6, w, d, 6, detail, { r: 1 }));
      const D = Math.min(w - 10, d - 22);
      const dh = Math.min(62, D * 0.6);
      const cy = -d / 2 + D / 2 + 3;
      out.push(P('lathe', 0, cy, top, D, D, dh, front, { prof: [1, 0.995, 0.96, 0.88, 0.75, 0.55, 0.22] }), hoop(0, cy, top - 0.4, D + 1, D + 1, 4, body === 'pietra' ? 'cemento' : body));
      // bocca ad arco: conci attorno a un vano scuro, con la brace dietro
      const mw = Math.min(46, D * 0.5);
      const mh = Math.min(34, dh * 0.58);
      const my = cy + D / 2 - 3;
      out.push(plate(0, my, top, mw + 14, 16, mh + 7, front, 1, { arch: true, r: 1 }), plate(0, my + 8.2, top + 0.2, mw, 0.6, mh, 'fessura', 0.5, { arch: true }));
      const R = mw / 2 + 3.4;
      for (const k of range(11)) {
        const a = Math.PI * ((k + 0.5) / 11);
        out.push(P('rbox', Math.cos(a) * R, my + 8.4, top + mh - mw / 2 + Math.sin(a) * R - 3.4, 6.8, 3, 6.8, 'terracotta', { r: 1.6, tint: '#a8583c' }));
      }
      if (o.fire) out.push(...fire(0, my + 10.6, top + 0.4, 13));
      const cz = top + dh * 0.86;
      const y = cy + D * 0.16;
      out.push(P('cyl', 0, y, cz - 14, 17, 17, h - cz + 6, 'metallo-nero'), hoop(0, y, cz + 2, 21, 21, 3, 'metallo-nero'), P('lathe', 0, y, h - 9, 27, 27, 9, 'metallo-nero', { prof: [1, 0.96, 0.6, 0.15] }));
      return out;
    },
  },
  'fire-pit': {
    mats: { body: 'pietra', front: 'noce', detail: 'metallo-nero' },
    pick: { body: (o) => (o.model === 'bowl' ? null : pick('Pietre', STONES)), detail: pick('Braciere', ['metallo-nero', 'metallo-antracite', 'inox', 'terracotta']) },
    opts: [
      { k: 'model', label: 'Tipo', of: { ring: 'Anello di pietre', bowl: 'Braciere su piedi', square: 'Quadrato' }, def: 'ring' },
      { k: 'fire', label: 'Acceso', on: true },
      { k: 'grate', label: 'Griglia', on: false },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const S = Math.min(w, d);
      const fl = h * 0.3;
      const rim = h - fl;
      const out: Piece[] = [];
      let bz = rim - 6;
      if (o.model === 'bowl') {
        out.push(P('lathe', 0, 0, h * 0.24, w, d, rim - h * 0.24, detail, { prof: [0.24, 0.62, 0.84, 0.96, 1], open: true }), P('tube', 0, 0, rim - 2, w, d, 2.4, detail, { r: 1.2, rc: 3, closed: true, pts: circle(30) }), ...range(3).map((k) => rod([Math.cos(k * 2.094) * S * 0.4, Math.sin(k * 2.094) * S * 0.4, 1], [Math.cos(k * 2.094) * S * 0.28, Math.sin(k * 2.094) * S * 0.28, h * 0.36], 3, detail)));
        bz = rim - 7;
      } else if (o.model === 'square') {
        const n = Math.max(1, Math.round(rim / 13));
        for (const k of range(n)) for (const s of [-1, 1]) for (const q of range(3)) {
          const [L, D] = [(w - 1) / 3, (d - 30) / 3];
          out.push(P('rbox', -w / 2 + 0.5 + L * (q + 0.5), s * (d / 2 - 7.5), (rim / n) * k, L - 0.7, 15 - rnd(q + k) * 0.8, rim / n - 0.6, body, { r: 1.2 }), P('rbox', s * (w / 2 - 7.5), -d / 2 + 15 + D * (q + 0.5), (rim / n) * k, 15 - rnd(q + k + 5) * 0.8, D - 0.7, rim / n - 0.6, body, { r: 1.2 }));
        }
        out.push(P('box', 0, 0, 0, w - 29, d - 29, rim - 9, 'fessura'), ...frame(w - 26, d - 26, 2, rim - 8, 8.6, detail, 0.4));
      } else {
        const n = Math.max(1, Math.round(rim / 13));
        const m = Math.max(7, Math.round((Math.PI * S) / 25));
        for (const k of range(n)) for (const j of range(m)) {
          const a = ((j + (k % 2) / 2) / m) * Math.PI * 2;
          const L = (Math.PI * (S - 15)) / m;
          out.push(P('rbox', Math.cos(a) * (w / 2 - 7.5), Math.sin(a) * (d / 2 - 7.5), (rim / n) * k, L - 0.4, 14.4 - rnd(j + k) * 0.8, rim / n - 0.6, body, { r: 2, yaw: 90 + (a * 180) / Math.PI, extra: j % 1 !== 0 }));
        }
        out.push(P('cyl', 0, 0, 0, S - 27, S - 27, rim - 9, 'fessura'), P('lathe', 0, 0, rim - 9, S - 26, S - 26, 9.6, detail, { prof: [1, 1, 1], hollow: true }));
      }
      // ceppi incrociati a capanna e fiamma
      const R = S * 0.22;
      for (const k of range(5)) {
        const a = k * 1.257;
        out.push(rod([Math.cos(a) * R, Math.sin(a) * R, bz], [Math.cos(a + 3.0) * R * 0.3, Math.sin(a + 3.0) * R * 0.3, bz + fl * 0.8], Math.min(7, S * 0.075), k % 2 ? 'noce' : 'marrone-nero'));
      }
      out.push(P('lathe', 0, 0, bz - 2, S * 0.5, S * 0.5, 4, o.fire ? 'brace' : 'cemento', { prof: [1, 0.9, 0.5], tint: o.fire ? '#c8451c' : undefined }));
      if (o.fire) out.push(...fire(0, 0, bz + 1, Math.min(S * 0.26, (h - bz) * 0.74)));
      out.push(P('cyl', 0, 0, h - 0.4, 0.3, 0.3, 0.4, 'brace'));
      if (o.grate) for (const x of spread(11, -S * 0.36, S * 0.36)) {
        const q = Math.sqrt(Math.max(0, (S * 0.4) ** 2 - x * x));
        out.push(rod([x, -q, rim + 1.4], [x, q, rim + 1.4], 0.8, 'inox'));
      }
      return out;
    },
  },
};


