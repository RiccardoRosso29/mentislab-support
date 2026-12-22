import type { Piece } from '../build';
import type { MaterialKey } from '../spec';
import { ball, board, clamp, CORNERS, dial, FABRICS, hoop, legs4, METALS, P, pipe, plate, POTS, range, rod, spread, STONES, WOODS, type Crafts } from './kit';
import { tap } from './bath';

/** Casa di tutti i giorni: piccoli elettrodomestici, bagno, camerette, clima, lavanderia, tecnologia, sport e animali. */
type V3 = [number, number, number];
const TIN: MaterialKey[] = ['metallo-bianco', 'inox', 'metallo-nero', 'metallo-antracite', 'smalto'];
const black: MaterialKey = 'plastica-nera';

/** griglia di ghisa di un fuoco a gas con lo spartifiamma */
const burner = (x: number, y: number, z: number, s: number): Piece[] => [
  P('cyl', x, y, z, s * 0.5, s * 0.5, 0.9, 'metallo-antracite'),
  P('cyl', x, y, z + 0.9, s * 0.36, s * 0.36, 0.7, black),
  ...[0, 90].map((a) => P('rbox', x, y, z + 1.7, s, 1, 1.1, black, { r: 0.3, yaw: a })),
];
/** monitor o schermo in piedi, spento */
const screen = (y: number, z: number, w: number, h: number, body: MaterialKey): Piece[] => [plate(0, y, z, w, 1.8, h, body, 0.8), plate(0, y + 0.93, z + 1, w - 1.4, 0.12, h - 1.8, 'schermo', 0.4)];

export const HOME: Crafts = {
  // ---- cucina ----
  cooker: {
    mats: { body: 'inox', detail: 'metallo-cromo' },
    pick: { body: ['Colore', TIN], detail: ['Maniglia e manopole', ['metallo-cromo', 'metallo-nero', 'ottone', 'inox']] },
    opts: [
      { k: 'fires', label: 'Fuochi', count: (m) => [4, m.w >= 78 ? 6 : m.w >= 68 ? 5 : 4], def: (m) => (m.w >= 85 ? 5 : 4) },
      { k: 'feet', label: 'Base', of: { plinth: 'Cassetto', legs: 'Piedini' }, def: 'plinth' },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const f = d / 2;
      const y = f - 4.4;
      const zt = h - 2.9;
      const z0 = o.feet === 'legs' ? 14 : 4;
      const out: Piece[] = [P('rbox', 0, -2.2, z0, w, d - 4.4, zt - z0, body, { r: 0.6 }), P('slab', 0, 0, zt - 1.2, w, d, 1.2, body, { rc: 0.8, r: 0.4 })];
      if (o.feet === 'legs') out.push(...CORNERS.map(([a, b]) => P('cyl', a * (w / 2 - 5), b * (d / 2 - 8), 0, 3.6, 3.6, z0, detail)));
      else out.push(P('box', 0, -4, 0, w - 4, d - 14, z0, black));
      const n = Number(o.fires);
      const cols = n > 4 ? 3 : 2;
      const s = Math.min(21, (w - 6) / cols - 1.5, d * 0.36);
      const xs = spread(cols, -w / 2 + 3 + (w - 6) / (2 * cols), w / 2 - 3 - (w - 6) / (2 * cols));
      for (const [i, x] of xs.entries()) out.push(...(n === 5 && i === 1 ? burner(x, 0, zt, Math.min(s * 1.3, (w - 6) / 3)) : [-1, 1].flatMap((k) => burner(x, k * d * 0.21, zt, s))));
      // plancia con le manopole, porta del forno con vetro e maniglia
      out.push(plate(0, y + 0.3, zt - 11, w - 0.6, 1, 9.6, body, 0.4));
      for (const x of spread(n + 1, -w * 0.4, w * 0.4)) out.push(dial(x, y + 1.6, zt - 8, 3.8, 2, detail), P('box', x, y + 2.7, zt - 6.4, 0.4, 0.3, 2.2, black));
      const dz = z0 + (h - z0) * 0.2;
      const dh = zt - 11.6 - dz;
      out.push(plate(0, y + 0.5, dz, w - 1, 1.4, dh, body, 0.5), plate(0, y + 1.3, dz + dh * 0.14, w * 0.8, 0.3, dh * 0.6, 'schermo', 1));
      out.push(P('cyl', 0, f - 0.9, dz + dh - 5, w * 0.84, 1.6, 1.6, detail, { axis: 'x' }), ...[-1, 1].map((k) => P('box', k * w * 0.37, f - 2.4, dz + dh - 4.8, 1.2, 3.2, 1.1, detail)));
      out.push(plate(0, y + 0.4, z0 + 0.4, w - 1, 1.2, dz - z0 - 0.8, body, 0.4));
      return out;
    },
  },
  hood: {
    mats: { body: 'inox', detail: 'inox' },
    pick: { body: ['Finitura', ['inox', 'metallo-nero', 'metallo-bianco', 'metallo-antracite', 'smalto', 'ottone']] },
    opts: [{ k: 'model', label: 'Forma', of: { t: 'A T', pyramid: 'A piramide', glass: 'Con vetro', angled: 'Inclinata' }, def: 't' }],
    styles: { classico: { model: 'pyramid' }, scuro: { model: 'angled' }, scandinavo: { model: 'glass' } },
    make: ({ w, d, h, o, body }) => {
      const cy = -d / 2 + 14;
      const cw = Math.min(30, w * 0.5);
      const under = (z: number) => [P('box', 0, 0.5, z - 0.2, w * 0.8, d * 0.62, 0.5, 'metallo-antracite'), ...[-1, 1].map((s) => P('cyl', s * w * 0.32, d * 0.36, z - 0.25, 4, 4, 0.5, 'led'))];
      const chimney = (z: number) => P('rbox', 0, cy, z, cw, 28 - 0.6, h - z, body, { r: 0.4 });
      if (o.model === 'angled') {
        const H = Math.min(h * 0.72, 56);
        return [P('tube', 0, 0, 0, w, d, H, body, { r: 1.6, rc: 1, pts: [[0, 0, 0.5], [0, 0, 0.5]] }), P('loft', 0, 0, 0, w, d, H, body, { rings: [[0, 1, 0.34, -0.33, 9], [0.04, 1, 0.4, -0.3, 9], [0.94, 1, 1, 0, 9], [1, 0.99, 0.98, 0, 9]] }), chimney(H - 1), P('box', 0, -d * 0.3, 0.1, w * 0.7, d * 0.2, 0.3, 'led')].slice(1);
      }
      if (o.model === 'pyramid') return [P('rbox', 0, 0, 0, w, d, 5, body, { r: 0.4 }), P('loft', 0, 0, 4.8, w - 1, d - 1, Math.min(26, h * 0.4), body, { rings: [[0, 1, 1, 0, 9], [1, cw / (w - 1), 27 / (d - 1), (cy / (d - 1)), 9]] }), chimney(Math.min(26, h * 0.4) + 3), ...under(0.2), plate(0, d / 2 + 0.05, 1.4, 14, 0.2, 2.2, 'schermo', 0.4, { extra: true })];
      if (o.model === 'glass') return [plate(0, 0, 3, 0.1, 0.1, 0.1, body), P('slab', 0, 0, 3.4, w, d, 1, 'schermo', { rc: 5, r: 0.3 }), P('rbox', 0, -d * 0.12, 0, w * 0.66, d * 0.7, 6.4, body, { r: 0.6 }), chimney(6), ...[-1, 1].map((s) => P('cyl', s * w * 0.2, d * 0.1, -0.05, 4, 4, 0.4, 'led'))].slice(1);
      return [P('rbox', 0, 0, 0, w, d, 6, body, { r: 0.5 }), chimney(5.8), ...under(0.2), plate(0, d / 2 + 0.05, 1.8, 16, 0.2, 2.4, 'schermo', 0.4, { extra: true }), P('box', 0, d / 2 + 0.2, 2.7, 6, 0.1, 0.6, 'led', { extra: true })];
    },
  },
  microwave: {
    mats: { body: 'metallo-nero', detail: 'inox' },
    pick: { body: ['Colore', TIN], detail: ['Maniglia', METALS.slice(0, 4)] },
    opts: [],
    make: ({ w, d, h, body, detail }) => {
      const f = d / 2;
      return [P('rbox', 0, -1.2, 1, w, d - 2.4, h - 1, body, { r: 0.8 }), ...CORNERS.map(([a, b]) => P('cyl', a * (w / 2 - 4), b * (d / 2 - 5), 0, 2.4, 2.4, 1.2, black)), plate(-w * 0.12, f - 2.2, 1.8, w * 0.74, 1.2, h - 2.6, body, 0.6), plate(-w * 0.13, f - 1.6, 4.4, w * 0.6, 0.3, h - 8, 'schermo', 1), P('rbox', w * 0.215, f - 0.7, h * 0.2, 1.3, 1.4, h * 0.62, detail, { r: 0.5 }), plate(w * 0.375, f - 2.2, 1.8, w * 0.23, 1.2, h - 2.6, black, 0.6), plate(w * 0.375, f - 1.55, h * 0.68, w * 0.17, 0.2, h * 0.16, 'schermo', 0.3), P('box', w * 0.375, f - 1.4, h * 0.72, w * 0.1, 0.1, h * 0.07, 'led'), dial(w * 0.375, f - 0.9, h * 0.3, Math.min(5.4, w * 0.12), 1.6, detail), ...range(3).map((k) => P('box', w * 0.375, f - 1.5, h * 0.12 + k * 1.6, w * 0.12, 0.2, 0.6, detail))];
    },
  },
  'coffee-machine': {
    mats: { body: 'inox', detail: 'metallo-nero' },
    pick: { body: ['Colore', [...TIN, 'ottone']], detail: ['Manici', ['metallo-nero', 'noce', 'rovere-chiaro', 'metallo-bianco']] },
    opts: [{ k: 'cups', label: 'Con le tazzine', on: true }],
    make: ({ w, d, h, o, body, detail }) => {
      const cup = o.cups ? Math.min(5, h * 0.15) : 0;
      const H = h - cup;
      const yb = -d / 2 + d * 0.22;
      const yf = d / 2 - d * 0.3;
      const out: Piece[] = [P('rbox', 0, yb, 0.8, w, d * 0.44, H - 0.8, body, { r: 1.4 }), P('rbox', 0, -d * 0.06, H * 0.66, w, d * 0.74, H * 0.34, body, { r: 1.4 }), P('rbox', 0, yf - 2, 0.4, w * 0.92, d * 0.52, H * 0.13, body, { r: 0.8 }), P('box', 0, yf - 2, H * 0.13 + 0.3, w * 0.8, d * 0.44, 0.35, 'metallo-antracite')];
      for (const y of spread(7, yf - 2 - d * 0.18, yf - 2 + d * 0.18)) out.push(P('box', 0, y, H * 0.13 + 0.6, w * 0.78, 0.4, 0.2, 'inox'));
      out.push(P('cyl', 0, d * 0.12, H * 0.55, 6.6, 6.6, H * 0.12, 'inox'), P('cyl', 0, d * 0.12, H * 0.49, 7.4, 7.4, H * 0.07, 'metallo-cromo'), rod([0, d * 0.12 + 3, H * 0.52], [0, d / 2 - 1.6, H * 0.49], 2, detail), P('cyl', 0, d * 0.12, H * 0.44, 1.6, 1.6, H * 0.06, 'metallo-cromo'));
      out.push(pipe([[w * 0.4, d * 0.2, H * 0.68], [w * 0.42, d * 0.24, H * 0.5], [w * 0.4, d * 0.28, H * 0.28]], 0.9, 'metallo-cromo', 1.5), dial(w * 0.32, d * 0.31 + 0.8, H * 0.75, 4.4, 1.6, detail), dial(-w * 0.2, d * 0.31 + 0.4, H * 0.74, 5.4, 0.9, 'metallo-cromo'), dial(-w * 0.2, d * 0.31 + 0.75, H * 0.75 + 0.2, 4.2, 0.5, 'biancheria'));
      if (cup) for (const [x, y] of [[-w * 0.26, -d * 0.24], [w * 0.05, -d * 0.26], [w * 0.28, -d * 0.1], [-w * 0.1, -d * 0.02]] as const) out.push(P('lathe', x, y, H, 6, 6, cup, 'ceramica', { prof: [0.5, 0.75, 0.95, 1], open: true }));
      return out;
    },
  },
  bin: {
    mats: { body: 'metallo-antracite', detail: 'inox' },
    pick: { body: ['Colore', [...TIN, 'plastica-nera']], detail: ['Coperchi', ['inox', 'metallo-bianco', 'metallo-nero', 'metallo-antracite']] },
    opts: [{ k: 'n', label: 'Scomparti', count: (m) => [1, clamp(Math.floor(m.w / 18), 1, 4)], def: (m) => clamp(Math.round(m.w / 30), 1, 3) }],
    make: ({ w, d, h, o, body, detail }) => {
      const n = Number(o.n);
      const cw = w / n;
      return range(n).flatMap((k) => {
        const x = -w / 2 + cw * (k + 0.5);
        const tint = ['#4f7ea8', '#c9a63c', '#5d8a5a', '#8a6a4f'][k];
        return [P('box', x, -1, 0, cw - 1.6, d - 3, 2, black), P('rbox', x, -0.8, 1.6, cw - 0.6, d - 1.6, h - 8, body, { r: 1.6 }), P('cushion', x, -0.8, h - 6.4, cw - 0.6, d - 1.6, 6.4, detail, { r: 1.8, puff: 0.08 }), P('rbox', x, d / 2 - 1.5, 1.4, Math.min(10, cw * 0.5), 3, 1.6, 'inox', { r: 0.6 }), ...(n > 1 ? [plate(x, d / 2 - 1.5, h * 0.6, Math.min(5, cw * 0.3), 0.3, 5, 'biancheria', 1, { tint })] : [])];
      });
    },
  },
  trolley: {
    mats: { body: 'rovere-chiaro', detail: 'metallo-nero' },
    pick: { body: ['Ripiani', [...WOODS, 'marmo', 'inox']], detail: ['Struttura', [...METALS, ...WOODS.slice(0, 4)]] },
    opts: [{ k: 'n', label: 'Ripiani', count: [2, 4], def: 3 }, { k: 'full', label: 'Con frutta e bottiglie', on: true }],
    make: ({ w, d, h, o, body, detail }) => {
      const top = h - (o.full ? 0 : 3);
      const zt = o.full ? Math.min(h - 12, h * 0.86) : top;
      const X = w / 2 - 2.4;
      const Y = d / 2 - 1.4;
      const out: Piece[] = [];
      for (const [a, b] of CORNERS) out.push(P('cyl', a * X, b * Y, 0, 2, 5.4, 5.4, black, { axis: 'x' }), rod([a * X, b * Y, 5.6], [a * X, b * Y, zt - 1], 1.8, detail));
      const n = Number(o.n);
      const zs = spread(n, 12, zt - 2.4);
      for (const z of zs) out.push(board(0, 0, z, w - 5.4, d - 3.4, 2.2, body), ...[-1, 1].map((s) => rod([-X, s * Y, z + (z === zs[n - 1] ? 0.6 : 6)], [X, s * Y, z + (z === zs[n - 1] ? 0.6 : 6)], 0.9, detail)));
      for (const s of [-1, 1]) out.push(pipe([[s * X, -Y, zt - 1], [s * (w / 2 - 0.8), -Y + 3, zt - 1], [s * (w / 2 - 0.8), Y - 3, zt - 1], [s * X, Y, zt - 1]], 1.6, detail, 2));
      if (o.full) {
        const bz = zs[n - 2] + 2.2;
        const free = zs[n - 1] - bz;
        for (const [k, x] of spread(3, -w * 0.3, -w * 0.05).entries()) out.push(P('lathe', x, -d * 0.12, bz, 6.4, 6.4, Math.min(free - 1, 24 + k * 1.5), k === 1 ? 'vetro' : 'foglie', { prof: [0.95, 1, 1, 1, 0.55, 0.3, 0.3], ...(k === 1 ? {} : { tint: ['#3d4a2c', '', '#6a3a2a'][k] }) }));
        const s = Math.min(24, d * 0.6);
        const r = h - zt;
        out.push(P('lathe', w * 0.12, 0, zt - 0.2, s, s, r * 0.6, 'ceramica', { prof: [0.4, 0.62, 0.85, 1], open: true }));
        for (const k of range(5)) out.push(P('lathe', w * 0.12 + Math.cos(k * 1.257) * s * 0.2, Math.sin(k * 1.257) * s * 0.2, zt + r * 0.34, r * 0.6, r * 0.6, r * 0.6 - 0.2, 'frutti', { prof: ball(0.05, 10), tint: ['#c8492f', '#d98a2b', '#7f9a3a', '#d98a2b', '#c8492f'][k] }));
      } else out.push(P('box', 0, 0, h - 0.2, 0.2, 0.2, 0.2, body));
      return out;
    },
  },
  // ---- bagno ----
  'pedestal-sink': {
    mats: { body: 'ceramica', detail: 'metallo-cromo' },
    pick: { body: ['Lavabo', ['ceramica', 'marmo', 'pietra', 'cemento']], detail: ['Rubinetto', ['metallo-cromo', 'metallo-nero', 'inox', 'ottone']] },
    opts: [{ k: 'base', label: 'Base', of: { column: 'Colonna', half: 'Semicolonna', wall: 'Sospeso' }, def: 'column' }, { k: 'towel', label: 'Portasciugamano', on: false }],
    styles: { classico: { base: 'column' }, moderno: { base: 'wall' }, scuro: { base: 'half' } },
    make: ({ w, d, h, o, body, detail }) => {
      const th = 14;
      const zt = h - th;
      const H = Math.min(17, zt * 0.25);
      const out: Piece[] = [
        P('loft', 0, 0, zt - H, w, d, H, body, { rings: [[0, 0.52, 0.6, -0.16, 3], [0.35, 0.82, 0.86, -0.06, 3.4], [0.72, 0.98, 0.98, 0, 4], [0.95, 1, 1, 0, 4.4], [1, 0.985, 0.98, 0, 4.4], [1, 0.8, 0.62, 0.09, 3], [0.86, 0.76, 0.58, 0.09, 3], [0.5, 0.62, 0.46, 0.09, 2.6], [0.4, 0.1, 0.1, 0.09, 2]] }),
        P('cyl', 0, d * 0.09, zt - H * 0.58, 4, 4, 0.5, detail),
        ...tap(0, -d / 2 + 7, zt - 0.4, th - 1.4, d * 0.3, detail).map((p, i) => ({ ...p, extra: i === 2 })),
        P('cyl', 0, -d / 2 + 7, h - 0.6, 2, 2, 0.6, detail),
      ];
      const y = -d * 0.12;
      if (o.base === 'column') out.push(P('loft', 0, y, 0, w * 0.36, d * 0.56, zt - H + 3, body, { rings: [[0, 1, 1, 0, 3], [0.04, 0.98, 0.98, 0, 3], [0.12, 0.74, 0.78, 0, 2.6], [0.8, 0.7, 0.74, 0, 2.6], [1, 0.92, 0.95, 0, 2.6]] }));
      else {
        if (o.base === 'half') out.push(P('loft', 0, -d / 2 + d * 0.24, zt - H - 28, w * 0.34, d * 0.48, 31, body, { rings: [[0, 0.5, 0.5, -0.22, 2.4], [0.3, 0.86, 0.88, -0.04, 2.6], [1, 1, 1, 0, 2.6]] }));
        else out.push(P('cyl', 0, d * 0.06, zt - H - 9, 4, 4, 10, detail), pipe([[0, d * 0.06, zt - H - 8], [0, d * 0.06, zt - H - 15], [0, -d * 0.12, zt - H - 15], [0, -d * 0.12, zt - H - 8], [0, -d / 2 + 0.8, zt - H - 8]], 3, detail, 3));
        // a filo del pavimento resta l'ombra della misura: il mobile è appeso
        out.push(P('box', 0, -d / 2 + 0.1, 0, 0.2, 0.2, 0.2, body));
      }
      if (o.towel) out.push(pipe([[-w * 0.36, d * 0.3, zt - H * 0.7], [-w * 0.36, d / 2 - 0.7, zt - H * 0.9], [w * 0.36, d / 2 - 0.7, zt - H * 0.9], [w * 0.36, d * 0.3, zt - H * 0.7]], 1.2, detail, 2, { extra: true }), P('rbox', 0, d / 2 + 0.6, zt - H * 0.9 - 34, w * 0.34, 1.6, 35, 'spugna', { r: 0.7, extra: true }));
      return out;
    },
  },
  'bath-mirror': {
    mats: { body: 'metallo-nero' },
    pick: { body: ['Cornice', ['metallo-nero', 'ottone', 'metallo-cromo', 'inox', ...WOODS.slice(0, 5)]] },
    opts: [
      { k: 'shape', label: 'Forma', of: { rect: 'Rettangolare', soft: 'Angoli tondi', round: 'Tondo o ovale' }, def: 'soft' },
      { k: 'light', label: 'Luce', of: { none: 'Senza', halo: 'Tutto intorno', bar: 'Sopra' }, def: 'halo' },
    ],
    styles: { classico: { shape: 'rect', light: 'bar' }, naturale: { shape: 'round' }, scandinavo: { shape: 'round', light: 'none' } },
    make: ({ w, d, h, o, body }) => {
      const bar = o.light === 'bar';
      const H = h - (bar ? 5 : 0);
      const rc = (s: number) => (o.shape === 'round' ? 999 : o.shape === 'soft' ? Math.max(0.5, Math.min(w, H) * 0.12 - s) : 0.5);
      const t = Math.min(2.4, d * 0.6);
      const y = d / 2 - t / 2;
      const out = [plate(0, -d / 2 + (d - t) / 2, H * 0.12, w * 0.76, d - t, H * 0.76, 'metallo-antracite', 0.4), plate(0, y, 0, w, t, H, body, rc(0)), plate(0, y + t / 2 - 0.05, 0.7, w - 1.4, 0.25, H - 1.4, 'specchio', rc(0.7), { r: 0.05, extra: true })];
      if (o.light === 'halo') {
        const e = Math.min(w, H) * 0.07;
        const q = rc(e);
        out.push(plate(0, y + t / 2 + 0.02, e, w - 2 * e, 0.25, H - 2 * e, 'led', q, { r: 0.05, extra: true }), plate(0, y + t / 2 + 0.09, e + 1.1, w - 2 * e - 2.2, 0.25, H - 2 * e - 2.2, 'specchio', rc(e + 1.1), { r: 0.05, extra: true }));
      } else if (bar) out.push(P('rbox', 0, -d / 2 + 1, H, 5, 2, 4, body, { r: 0.4 }), P('cyl', 0, d / 2 - 1.1, h - 2.6, w * 0.6, 2.2, 2.2, 'led', { axis: 'x' }), P('box', 0, 0, h - 0.6, w * 0.6, 1.4, 0.6, body));
      return out;
    },
  },
  'towel-warmer': {
    mats: { body: 'metallo-bianco' },
    pick: { body: ['Colore', ['metallo-bianco', 'metallo-nero', 'metallo-antracite', 'metallo-cromo', 'inox']] },
    opts: [{ k: 'bars', label: 'Tubi', of: { round: 'Tondi', flat: 'Piatti' }, def: 'round' }, { k: 'towel', label: 'Con asciugamani', on: true }],
    styles: { scuro: { bars: 'flat' }, moderno: { bars: 'flat' } },
    make: ({ w, d, h, o, body }) => {
      const flat = o.bars === 'flat';
      const y = d / 2 - (o.towel ? 4.2 : 2.4);
      const out: Piece[] = [-1, 1].flatMap((s) => [flat ? P('rbox', s * (w / 2 - 1.5), y - 1.2, 0, 3, 2.6, h, body, { r: 0.4 }) : P('cyl', s * (w / 2 - 1.6), y - 1.2, 0, 3.2, 3.2, h, body), ...[0.1, 0.9].map((q) => P('cyl', s * (w / 2 - 1.6), (-d / 2 + y - 1.2) / 2, h * q, 1.8, y - 1.2 + d / 2, 1.8, body, { axis: 'y' }))]);
      const step = flat ? 6 : 4.4;
      const n = Math.floor((h - 8) / step);
      for (const k of range(n)) {
        if ([0.33, 0.62, 0.86].some((q) => Math.abs(k / n - q) < 0.9 / n)) continue;
        out.push(flat ? P('rbox', 0, y + 0.4, 4 + k * step, w - 1, 1, 4.6, body, { r: 0.4 }) : P('cyl', 0, y, 4 + k * step, w - 2, 2.2, 2.2, body, { axis: 'x' }));
      }
      if (o.towel) for (const [q, x, tw, len, tint] of [[0.86, -w * 0.12, 0.52, 0.34, '#d8cbb6'], [0.4, w * 0.16, 0.4, 0.26, '#8fa39a']] as const) out.push(P('rbox', x, y + 2.4, h * (q - len), w * tw, 1.8, h * len, 'spugna', { r: 0.8, tint }), P('rbox', x, y + 0.4, h * q - 2, w * tw, 5.6, 3, 'spugna', { r: 1.2, tint }));
      out.push(P('cyl', w / 2 - 1.6, y - 1.2, 0, 2.4, 2.4, 0.6, 'metallo-cromo'));
      return out;
    },
  },
  // ---- camere e camerette ----
  'bunk-bed': {
    mats: { body: 'rovere-chiaro', front: 'biancheria', detail: 'metallo-nero' },
    pick: { body: ['Struttura', [...WOODS, 'metallo-bianco', 'metallo-nero']], front: ['Coperte', ['biancheria', 'lana', 'tessuto-verde', 'tessuto-beige', 'velluto-blu', 'tessuto-grigio-chiaro']] },
    opts: [
      { k: 'model', label: 'Tipo', of: { bunk: 'Due letti', loft: 'Soppalco con scrivania' }, def: 'bunk' },
      { k: 'ladder', label: 'Scaletta', of: { right: 'Verso i piedi', left: 'Verso la testa' }, def: 'right' },
      { k: 'drawers', label: 'Cassetti sotto', on: false, when: (o) => o.model === 'bunk' },
    ],
    make: ({ w, d, h, o, body, front }) => {
      const out: Piece[] = [];
      const q = 6;
      const X = w / 2 - q / 2;
      const Y = d / 2 - q / 2;
      for (const [a, b] of CORNERS) out.push(P('rbox', a * X, b * Y, 0, q, q, h, body, { r: 0.8, grain: 'z' }));
      const rail = (z: number, H: number) => {
        for (const s of [-1, 1]) out.push(P('rbox', s * (w / 2 - 1.5), 0, z, 3, d - 2 * q + 1, H, body, { r: 0.6 }), P('rbox', 0, s * (d / 2 - 1.5), z, w - 2 * q + 1, 3, H, body, { r: 0.6, grain: 'x' }));
      };
      const bed = (z: number) => {
        rail(z, 13);
        out.push(P('box', 0, 0, z + 5, w - 6, d - 6, 1.6, body), P('cushion', 0, 0, z + 6.6, w - 7, d - 7, 13, 'materasso', { r: 3, puff: 0.06 }), P('cushion', 0, d * 0.12, z + 9.6, w - 5.6, d * 0.7, 12.4, front, { r: 3.4, puff: 0.12 }), P('cushion', 0, -d / 2 + 24, z + 18, w * 0.62, 34, 9, 'biancheria', { r: 4, puff: 0.35 }));
      };
      const up = h - 46;
      bed(up);
      // sponde: due listelli per lato, aperti dove sale la scala (fianco a destra)
      const ly = (o.ladder === 'left' ? -1 : 1) * (d / 2 - 38);
      for (const z of [up + 24, h - 9]) {
        out.push(P('rbox', -(w / 2 - 1.5), 0, z, 2.6, d - 2 * q + 1, 7, body, { r: 0.6 }));
        for (const s of [-1, 1]) out.push(P('rbox', 0, s * (d / 2 - 1.5), z, w - 2 * q + 1, 2.6, 7, body, { r: 0.6, grain: 'x' }));
        const [a, b] = o.ladder === 'left' ? [ly + 24, d / 2 - q] : [-d / 2 + q, ly - 24];
        out.push(P('rbox', w / 2 - 1.5, (a + b) / 2, z, 2.6, b - a, 7, body, { r: 0.6 }));
      }
      out.push(P('rbox', w / 2 - 1.5, ly - Math.sign(ly) * 22, up + 12, 3, 5, h - up - 12, body, { r: 0.6, grain: 'z' }));
      for (const s of [-1, 1]) out.push(P('rbox', w / 2 - 1.6, ly + s * 17, 0, 3.2, 4.6, h - 2, body, { r: 0.7, grain: 'z' }));
      for (const z of range(Math.max(2, Math.floor((up - 6) / 25)))) out.push(P('rbox', w / 2 - 1.6, ly, 22 + z * 25, 2.4, 32, 3.6, body, { r: 0.8 }));
      if (o.model === 'bunk') {
        bed(o.drawers ? 26 : 20);
        if (o.drawers) for (const k of [-1, 1]) out.push(P('rbox', w / 2 - 2.2, (k * (d - 14)) / 4, 3, 2, (d - 18) / 2, 21, body, { r: 0.5 }), P('box', w / 2 - 1, (k * (d - 14)) / 4, 17, 0.4, 14, 3, 'fessura'));
        for (const s of [-1, 1]) for (const z of [46, 58]) if (z + 9 < up) out.push(P('rbox', 0, s * (d / 2 - 1.5), z, w - 2 * q + 1, 2.2, 7, body, { r: 0.6, grain: 'x' }));
      } else {
        out.push(P('rbox', -w / 2 + 28 + 1, -d * 0.06, 71, 54, d * 0.78, 3, body, { r: 0.6 }), ...[-1, 1].map((s) => P('box', -w / 2 + 28, -d * 0.06 + s * d * 0.375, 0, 50, 2.4, 71, body, { grain: 'z' })), P('rbox', 0, -d / 2 + 6, 40, w - 14, 2, 3, body, { r: 0.5 }));
        if (up > 112) out.push(P('box', -w / 2 + 12, -d * 0.06, 98, 20, d * 0.7, 2.2, body), ...range(7).map((k) => P('box', -w / 2 + 11, -d * 0.36 + k * 3.8, 100.2, 14, 3, Math.min(up - 102, 13 + ((k * 7) % 5)), 'biancheria', { tint: ['#b4563d', '#d9b45a', '#5d7f86', '#e6dccb', '#3f5560', '#8aa07a', '#c98f6a'][k] })));
      }
      return out;
    },
  },
  'changing-table': {
    mats: { body: 'laminato-bianco', front: 'laminato-bianco', detail: 'rovere-chiaro' },
    pick: { body: ['Struttura', WOODS], front: ['Cassetti', WOODS], detail: ['Pomoli e piedi', WOODS] },
    opts: [{ k: 'model', label: 'Tipo', of: { drawers: 'Con cassetti', open: 'A ripiani' }, def: 'drawers' }],
    styles: { naturale: { model: 'open' } },
    make: ({ w, d, h, o, body, front, detail }) => {
      const rim = 9;
      const zt = h - rim;
      const lz = 12;
      const out: Piece[] = [...legs4(w, d, lz, 'taper', detail, 1.4, 1.5), board(0, 0, zt - 2.4, w, d, 2.4, body)];
      for (const s of [-1, 1]) out.push(P('box', s * (w / 2 - 1), 0, lz, 2, d - 1.4, zt - lz - 2.4, body, { grain: 'z' }), P('rbox', s * (w / 2 - 0.9), 0, zt, 1.8, d, rim, body, { r: 0.6 }));
      out.push(P('rbox', 0, -d / 2 + 0.9, zt, w - 3, 1.8, rim, body, { r: 0.6, grain: 'x' }), P('box', 0, -d / 2 + 0.6, lz, w - 4, 0.8, zt - lz - 2.4, body), board(0, 0, lz, w - 3.6, d - 1.6, 2, body));
      out.push(P('loft', 0, 0.6, zt, w - 5, d - 3.4, rim - 1.5, 'tessuto-beige', { rings: [[0, 0.97, 0.97, 0, 5], [0.5, 1, 1, 0, 5], [0.95, 0.96, 0.95, 0, 5], [1, 0.9, 0.86, 0, 5], [0.75, 0.74, 0.62, 0, 4], [0.5, 0.5, 0.36, 0, 3], [0.46, 0.05, 0.05, 0, 2]] }));
      const H = zt - 2.4 - lz - 2;
      if (o.model === 'drawers') {
        const n = Math.max(2, Math.round(H / 23));
        for (const k of range(n)) {
          const z = lz + 2 + (H * k) / n;
          out.push(P('rbox', 0, d / 2 - 1.8, z + 0.25, w - 4.6, 2, H / n - 0.5, front, { r: 0.3, grain: 'x' }), ...[-1, 1].map((s) => P('lathe', s * w * 0.22, d / 2 - 0.5, z + H / n / 2 - 1.5, 3, 1, 3, detail, { prof: [0.4, 0.9, 1, 0.9, 0.4] })));
        }
      } else for (const k of [0, 1]) {
        const z = lz + 2 + (H * k) / 2;
        if (k) out.push(board(0, 0, z - 1, w - 4, d - 2, 2, body));
        for (const s of [-1, 1]) out.push(P('rbox', s * w * 0.23, 0, z + 1.2, w * 0.4, d - 8, H * 0.28, 'intreccio', { r: 1.6 }));
        out.push(...range(3).map((j) => P('rbox', -w * 0.23, 0, z + 1.2 + H * 0.28 + j * 2.6 - 1, w * 0.3, d * 0.55, 2.6, 'spugna', { r: 1, tint: ['#e9e1d2', '#c9d3c6', '#e3cfc0'][j] })));
      }
      return out;
    },
  },
  'kids-table': {
    mats: { body: 'laminato-bianco', front: 'rovere-chiaro', detail: 'rovere-chiaro' },
    pick: { body: ['Piano', [...WOODS, 'plastica-colorata']], front: ['Sedie', [...WOODS, 'plastica-colorata']], detail: ['Gambe', WOODS] },
    opts: [{ k: 'shape', label: 'Tavolino', of: { round: 'Tondo', rect: 'Rettangolare' }, def: 'round' }, { k: 'play', label: 'Con i colori', on: true }],
    make: ({ w, d, h, o, body, front, detail }) => {
      const zt = h * 0.88;
      const td = d * 0.52;
      const tw = o.shape === 'round' ? Math.min(w, td) : w;
      const out: Piece[] = [P('slab', 0, 0, zt - 2.4, tw, o.shape === 'round' ? tw : td, 2.4, body, { rc: o.shape === 'round' ? 999 : 5, r: 0.8 }), ...legs4(tw * 0.8, (o.shape === 'round' ? tw : td) * 0.8, zt - 2.4, 'taper', detail, 1, 1.5)];
      for (const s of [-1, 1]) {
        const cw = Math.min(28, w - 4);
        const cd = Math.min(28, d * 0.25);
        const y = s * (d / 2 - cd / 2);
        const sz = h * 0.56;
        for (const p of legs4(cw, cd, sz - 2, 'taper', detail, 0.6, 1.2)) out.push({ ...p, y: p.y + y });
        out.push(P('slab', 0, y, sz - 2, cw, cd, 2, front, { rc: 6, r: 0.8 }));
        for (const a of [-1, 1]) out.push(rod([a * cw * 0.32, y + s * (cd / 2 - 1.6), sz - 1], [a * cw * 0.32, y + s * (cd / 2 - 1.4), h * 0.9], 1.6, detail));
        // schienale a orecchie d'orso
        out.push(plate(0, y + s * (cd / 2 - 0.9), h * 0.78, cw, 1.8, h * 0.18, front, 4), ...[-1, 1].map((a) => dial(a * cw * 0.34, y + s * (cd / 2 - 0.9), h - 8, 8, 1.6, front)));
      }
      if (o.play) {
        out.push(P('box', -tw * 0.08, 2, zt, 21, 15, 0.15, 'biancheria', { yaw: 12 }), P('lathe', tw * 0.26, -4, zt, 6, 6, Math.min(5, h - zt - 1), 'plastica-colorata', { prof: [0.9, 1, 1], open: true, tint: '#5d8fa8' }));
        for (const [k, c] of ['#d1523f', '#e0b13c', '#4f8f63'].entries()) out.push(rod([tw * 0.1 + k * 2, 5 + k, zt + 0.5], [tw * 0.1 + k * 2 + 6, 8 + k * 2, zt + 0.5], 0.8, 'plastica-colorata', { tint: c }));
      }
      return out;
    },
  },
  teepee: {
    mats: { body: 'biancheria', front: 'tessuto-beige', detail: 'rovere-chiaro' },
    pick: { body: ['Tela', ['biancheria', 'tessuto-beige', 'tessuto-verde', 'velluto-blu', 'tessuto-grigio-chiaro']], front: ['Materassino', FABRICS], detail: ['Pali', WOODS] },
    opts: [{ k: 'flags', label: 'Festone di bandierine', on: true }],
    make: ({ w, d, h, o, body, front, detail }) => {
      const X = w / 2 - 2;
      const Y = d / 2 - 2;
      const zc = h * 0.84;
      const out: Piece[] = CORNERS.map(([a, b]) => rod([a * X, b * Y, 1.2], [-a * X * 0.19, -b * Y * 0.19, h - 1.2], 2.2, detail));
      // tre teli tesi tra i pali e due lembi scostati davanti, che lasciano l'ingresso
      const deg = (r: number) => (r * 180) / Math.PI;
      const tri = (x: number, y: number, z: number, tw: number, td: number, lean: number, dir: number) => {
        const flat = tw > td;
        out.push(P('loft', x, y, z, tw, td, Math.hypot(zc - z, lean) - 1, body, { tilt: deg(Math.atan2(lean, zc - z)), tiltDir: dir, rings: [[0, 1, 1, 0, 9], [1, flat ? 0.02 : 1, flat ? 1 : 0.02, 0, 9]] }));
      };
      tri(0, -Y, 0.6, 2 * X, 0.7, Y, 180);
      for (const q of [-1, 1]) {
        tri(q * X, 0, 0.6, 0.7, 2 * Y, X, q > 0 ? 270 : 90);
        const cx = X * 0.84;
        tri(q * cx, Y, 3.4, X * 0.32, 0.7, Math.hypot(cx, Y), deg(Math.atan2(-q * cx, Y)));
      }
      out.push(P('cushion', 0, 0, 0, w * 0.84, d * 0.84, 7, front, { r: 3, puff: 0.1 }), P('cushion', -w * 0.2, -d * 0.16, 6.4, 34, 26, 13, 'tessuto-verde', { r: 5, puff: 0.35 }), P('cushion', w * 0.16, -d * 0.2, 6.4, 30, 26, 13, 'velluto-coste', { r: 5, puff: 0.35 }));
      if (o.flags) for (const [k, x] of spread(5, -0.7, 0.7).entries()) {
        const z = zc * 0.7;
        const s = 1 - 0.7 * 0.98;
        out.push(P('gable', x * X * s, Y * s + 1 + (k % 2) * 0.6, z - 5 - (1 - Math.abs(x)) * 3, 6, 0.4, 5, 'biancheria', { tint: ['#c9714e', '#d9b45a', '#6f8a83', '#d9b45a', '#c9714e'][k] }));
      }
      return out;
    },
  },
  // ---- clima ----
  fireplace: {
    mats: { body: 'pietra', detail: 'metallo-nero' },
    pick: { body: ['Rivestimento', [...STONES.slice(0, 3), 'laminato-bianco', 'rovere-chiaro', 'noce']], detail: ['Focolare', ['metallo-nero', 'metallo-antracite', 'inox', 'ottone']] },
    opts: [
      { k: 'model', label: 'Tipo', of: { classic: 'Con cornice', modern: 'Lineare', bio: 'A bioetanolo' }, def: 'classic' },
      { k: 'on', label: 'Acceso', on: true },
    ],
    styles: { moderno: { model: 'modern' }, scuro: { model: 'modern' }, scandinavo: { model: 'classic' }, industriale: { model: 'bio' } },
    make: ({ w, d, h, o, body, detail }) => {
      const out: Piece[] = [];
      const f = d / 2;
      const log = (x: number, y: number, z: number, len: number, yaw: number) => P('cyl', x, y, z, len, 6, 6, 'marrone-nero', { axis: 'x', yaw });
      const flame = (x: number, y: number, z: number, s: number) => P('lathe', x, y, z, s * 0.5, s * 0.3, s, 'brace', { prof: [0.35, 0.9, 1, 0.72, 0.42, 0.2, 0.04] });
      const fire = (z: number, y: number, W: number, H: number) => {
        if (o.model !== 'bio') out.push(log(0, y + 2, z, W * 0.6, 8), log(-W * 0.04, y - 5, z, W * 0.56, -12), log(W * 0.03, y - 1, z + 5, W * 0.46, 24));
        if (o.on) for (const [k, x] of spread(o.model === 'classic' ? 5 : Math.max(5, Math.round(W / 9)), -W * 0.26, W * 0.26).entries()) out.push(flame(x, y + (k % 2 ? 2 : -3), z + (o.model === 'bio' ? 1 : 6), Math.min(H * 0.6, 22) * [0.7, 0.95, 0.8, 1, 0.65][k % 5]));
      };
      if (o.model === 'classic') {
        const fw = Math.min(w * 0.6, w - 44);
        const fh = h * 0.6;
        const D = d - 6;
        const side = (w - 12 - fw) / 2;
        const y = -d / 2 + D / 2;
        for (const s of [-1, 1]) out.push(P('box', s * (fw / 2 + side / 2), y, 5, side, D, fh, body), P('rbox', s * (fw / 2 + side / 2), y + D / 2 - 0.5, 8, side * 0.62, 3, fh - 8, body, { r: 0.8 }), P('rbox', s * (fw / 2 + side / 2), y + 0.8, 5, side + 1.6, D, 7, body, { r: 0.8 }));
        out.push(P('box', 0, y, 5 + fh, w - 12, D, h - fh - 10, body), P('rbox', 0, y + D / 2, 8 + fh, (w - 12) * 0.5, 1.6, (h - fh) * 0.4, body, { r: 0.6 }), P('slab', 0, 0, h - 5, w, d, 5, body, { rc: 0.8, r: 1 }), P('rbox', 0, -0.6, h - 8, w - 6, d - 3, 3.2, body, { r: 1 }), P('slab', 0, 0, 0, w, d, 5, body, { rc: 0.8, r: 0.6 }));
        out.push(P('box', 0, -d / 2 + 1.5, 5, fw, 2, fh, 'marrone-nero'), ...[-1, 1].map((s) => P('box', s * (fw / 2 - 0.4), y, 5, 0.8, D - 3, fh, 'marrone-nero')), P('box', 0, y, 4 + fh, fw, D - 3, 1.2, 'marrone-nero'), P('box', 0, y + 1, 9, fw * 0.66, 1.4, 1.4, detail), ...spread(6, -fw * 0.28, fw * 0.28).map((x) => rod([x, y - 9, 10], [x, y + 8, 10], 1.2, detail)));
        fire(11, y, fw, fh);
      } else {
        const bio = o.model === 'bio';
        const fw = w * (bio ? 0.8 : 0.78);
        const fh = clamp(h * (bio ? 0.42 : 0.36), 24, 60);
        const fz = bio ? h * 0.3 : h * 0.36;
        const s = (w - fw) / 2;
        out.push(P('box', 0, 0, 0, w, d, fz, body), P('box', 0, 0, fz + fh, w, d, h - fz - fh, body), ...[-1, 1].map((k) => P('box', k * (fw / 2 + s / 2), 0, fz, s, d, fh, body)), P('box', 0, -d / 2 + 1.5, fz, fw, 2.6, fh, 'marrone-nero'));
        const t = 1.4;
        out.push(...[fz, fz + fh - t].map((z) => P('box', 0, f - 2, z, fw, 3.4, t, detail)), ...[-1, 1].map((k) => P('box', k * (fw / 2 - t / 2), f - 2, fz, t, 3.4, fh, detail)));
        if (bio) out.push(P('rbox', 0, 0, fz + 0.2, fw * 0.7, 12, 5, detail, { r: 0.6 }));
        else out.push(P('box', 0, 0, fz + 0.2, fw - 2, d - 8, 1, 'marrone-nero'), P('box', 0, f - 1.4, fz + t, fw - 2 * t, 0.5, fh - 2 * t, 'vetro'));
        fire(fz + (bio ? 5 : 1.2), 0, fw, fh);
      }
      return out;
    },
  },
  'pellet-stove': {
    mats: { body: 'metallo-antracite', detail: 'metallo-nero' },
    pick: { body: ['Colore', ['metallo-antracite', 'metallo-nero', 'metallo-bianco', 'smalto', 'terracotta', 'pietra']] },
    opts: [{ k: 'shape', label: 'Forma', of: { square: 'Squadrata', round: 'Tonda' }, def: 'square' }, { k: 'pipe', label: 'Canna fumaria', on: false }],
    make: ({ w, d, h, o, body, detail }) => {
      const round = o.shape === 'round';
      const D = d - 3;
      const y = -1.5;
      const f = d / 2;
      const rc = round ? Math.min(w, D) * 0.5 : 2.4;
      const gw = w * (round ? 0.5 : 0.7);
      const out: Piece[] = [P('slab', 0, y, 1.6, w - 3, D - 3, 3, black, { rc, r: 0.4 }), P('slab', 0, y, 4, w, D, h - 8, body, { rc, r: 0.8 }), P('slab', 0, y, h - 4.4, w, D, 4.4, body, { rc, r: 1.6 }), ...CORNERS.map(([a, b]) => P('cyl', a * w * 0.32, y + b * D * 0.3, 0, 4, 4, 2, black))];
      for (const x of spread(7, -w * 0.24, w * 0.24)) out.push(P('box', x, y, h - 0.1, 1.6, D * 0.3, 0.12, 'fessura'));
      const z = h * 0.4;
      const H = h * 0.36;
      out.push(plate(0, f - 2, z - 4, gw + 7, 2.6, H + 8, detail, 1.2), plate(0, f - 0.6, z, gw, 0.4, H, 'schermo', 1), P('lathe', 0, f - 0.3, z + 2, gw * 0.5, 0.5, H * 0.52, 'brace', { prof: [0.4, 0.95, 1, 0.7, 0.4, 0.18, 0.04] }), P('lathe', gw * 0.2, f - 0.3, z + 2, gw * 0.26, 0.5, H * 0.34, 'brace', { prof: [0.4, 0.95, 1, 0.6, 0.3, 0.05] }), P('rbox', gw / 2 + 1.8, f - 0.5, z + H * 0.24, 1.4, 1, H * 0.5, 'inox', { r: 0.4 }));
      for (const k of range(4)) out.push(P('box', 0, f - 2.4, h * 0.12 + k * 3.4, gw * 0.9, 1.4, 1, 'fessura'));
      if (o.pipe) out.push(P('cyl', 0, -d / 2 + 6, h - 1, 10, 10, 130, detail, { extra: true }));
      return out;
    },
  },
  'air-conditioner': {
    mats: { body: 'metallo-bianco' },
    pick: { body: ['Colore', ['metallo-bianco', 'metallo-antracite', 'metallo-nero', 'inox']] },
    opts: [{ k: 'open', label: 'Aletta aperta', on: true }],
    make: ({ w, d, h, o, body }) => [
      P('rbox', 0, -d * 0.04, h * 0.1, w, d * 0.92, h * 0.9, body, { r: Math.min(3.4, d * 0.2) }),
      P('rbox', 0, d / 2 - 1.2, h * 0.34, w - 2, 2.4, h * 0.6, body, { r: 1.1 }),
      P('box', 0, d * 0.41, h * 0.3, w - 5, 0.5, 0.7, 'fessura'),
      P('rbox', 0, d * 0.14, 0, w - 7, d * 0.56, h * 0.16, 'metallo-antracite', { r: 1.4 }),
      o.open ? P('rbox', 0, d * 0.36, 0.2, w - 7, 1, d * 0.3, body, { r: 0.4, tilt: 0 }) : P('rbox', 0, d * 0.2, 0, w - 7, d * 0.5, 1.2, body, { r: 0.4 }),
      P('box', w * 0.38, d / 2 + 0.02, h * 0.42, 5, 0.1, 1.4, 'led', { extra: true }),
      ...spread(9, -w * 0.4, w * 0.4).map((x) => P('box', x, -d * 0.06, h - 0.1, w * 0.07, d * 0.5, 0.12, 'fessura')),
    ],
  },
  'ceiling-fan': {
    mats: { body: 'noce', detail: 'metallo-bianco' },
    pick: { body: ['Pale', [...WOODS, 'metallo-nero', 'metallo-bianco']], detail: ['Motore', METALS] },
    opts: [{ k: 'n', label: 'Pale', count: [3, 5], def: 4 }, { k: 'light', label: 'Con luce', on: true }],
    make: ({ w, d, h, o, body, detail }) => {
      const S = Math.min(w, d);
      const zb = Math.min(h * 0.42, 16);
      const out: Piece[] = [P('lathe', 0, 0, h - 5, 14, 14, 5, detail, { prof: [0.4, 0.8, 1, 1] }), P('cyl', 0, 0, zb + 5, 2.4, 2.4, h - zb - 8, detail), P('lathe', 0, 0, zb - 5, 24, 24, 11, detail, { prof: [0.7, 0.98, 1, 0.94, 0.6, 0.2] })];
      if (o.light) out.push(P('lathe', 0, 0, 0, 18, 18, zb - 4.6, 'opale', { prof: [0.1, 0.6, 0.86, 1, 1] }));
      else out.push(P('lathe', 0, 0, 0, 14, 14, zb - 4.6, detail, { prof: [0.3, 0.8, 1, 1] }));
      const n = Number(o.n);
      const L = S / 2 - 15;
      for (const k of range(n)) {
        const a = (k / n) * 360 + 45;
        const t = (a * Math.PI) / 180;
        // yaw: 0 = retro (−y), 90 = destra (+x)
        const [X, Y] = [Math.sin(t), -Math.cos(t)];
        const r = 14 + L / 2;
        out.push(P('slab', X * r, Y * r, zb, Math.min(14, S * 0.12), L, 0.9, body, { rc: 5, r: 0.3, yaw: a, grain: 'x' }), P('box', X * 13, Y * 13, zb + 0.6, 4, 10, 0.8, detail, { yaw: a }));
      }
      return out;
    },
  },
  // ---- musica e tecnologia ----
  speaker: {
    mats: { body: 'metallo-nero', detail: 'metallo-antracite' },
    pick: { body: ['Mobile', [...WOODS, 'metallo-nero', 'laminato-bianco']], detail: ['Coni', ['metallo-antracite', 'inox', 'ottone', 'terracotta']] },
    opts: [{ k: 'grille', label: 'Griglia in tessuto', on: false }, { k: 'stand', label: 'Su stativo', on: false }],
    styles: { naturale: { grille: true }, scandinavo: { grille: true, stand: true } },
    make: ({ w, d, h, o, body, detail }) => {
      const z0 = o.stand ? h * 0.58 : 2;
      const f = d / 2 - 1.4;
      const H = h - z0;
      const out: Piece[] = [P('rbox', 0, -0.8, z0, w, d - 1.6, H, body, { r: 0.6, grain: 'z' })];
      if (o.stand) out.push(P('slab', 0, 0, 0, w, d, 1.6, black, { rc: 2, r: 0.4 }), P('cyl', 0, 0, 1.4, 4, 4, z0 - 1.4, black));
      else out.push(...CORNERS.map(([a, b]) => P('taper', a * (w / 2 - 3), b * (d / 2 - 4), 0, 3, 3, 2.2, 'inox', { taper: 1.4 })));
      if (o.grille) out.push(plate(0, f + 0.6, z0 + 1, w - 2, 1, H - 2, 'tessuto-grigio-scuro', 0.8));
      else {
        const s = Math.min(w * 0.72, H * 0.3);
        const cone = (z: number, q: number) => out.push(dial(0, f + 0.3, z - q / 2, q, 0.8, 'inox'), dial(0, f + 0.55, z - q * 0.45, q * 0.9, 0.8, black), dial(0, f + 0.8, z - q * 0.34, q * 0.68, 0.6, detail), dial(0, f + 1.05, z - q * 0.13, q * 0.26, 0.6, black));
        cone(h - H * 0.12, s * 0.42);
        const n = H > w * 2.6 ? 3 : 1;
        for (const k of range(n)) cone(h - H * 0.22 - s * (0.6 + k * 1.05), s);
      }
      return out;
    },
  },
  'record-player': {
    mats: { body: 'noce', detail: 'metallo-cromo' },
    pick: { body: ['Base', [...WOODS, 'metallo-nero', 'smalto']], detail: ['Braccio', METALS] },
    opts: [{ k: 'lid', label: 'Coperchio', on: true }],
    make: ({ w, d, h, o, body, detail }) => {
      const b = Math.min(h * 0.5, 8);
      const s = Math.min(w * 0.7, d * 0.86);
      const x = -w / 2 + s / 2 + w * 0.05;
      const zt = 1.4 + b;
      const out: Piece[] = [P('rbox', 0, 0, 1.4, w, d, b, body, { r: 0.8, grain: 'x' }), ...CORNERS.map(([a, c]) => P('cyl', a * (w / 2 - 4), c * (d / 2 - 4), 0, 3.4, 3.4, 1.6, black)), P('cyl', x, 0, zt, s, s, 1.2, 'inox'), P('cyl', x, 0, zt + 1.2, s * 0.98, s * 0.98, 0.35, black), P('cyl', x, 0, zt + 1.5, s * 0.33, s * 0.33, 0.12, 'terracotta'), P('cyl', x, 0, zt + 1.5, 0.7, 0.7, 1, 'inox')];
      for (const q of [0.92, 0.78, 0.64, 0.5]) out.push(hoop(x, 0, zt + 1.5, s * q, s * q, 0.12, 'metallo-antracite'));
      const ax = w / 2 - 5;
      out.push(P('cyl', ax, -d * 0.3, zt, 5, 5, 2, detail), pipe([[ax, -d * 0.3 - 3, zt + 2.6], [ax, d * 0.12, zt + 2.6], [ax - w * 0.13, d * 0.27, zt + 2.2]], 0.8, detail, 4), P('rbox', ax - w * 0.13, d * 0.27, zt + 1.7, 2, 3.4, 1, black, { r: 0.2 }), P('cyl', ax, d * 0.36, zt, 3, 3, 1, detail));
      if (o.lid) out.push(P('box', 0, 0, h - 0.4, w - 1, d - 1, 0.4, 'vetro'), ...[-1, 1].map((k) => P('box', 0, k * (d / 2 - 0.7), zt, w - 1, 0.4, h - zt - 0.4, 'vetro')), ...[-1, 1].map((k) => P('box', k * (w / 2 - 0.7), 0, zt, 0.4, d - 1.8, h - zt - 0.4, 'vetro')));
      else out.push(plate(0, -d / 2 + 0.5, zt - 1, w - 1, 0.5, h - zt + 1, 'vetro', 0.4));
      return out;
    },
  },
  'room-divider': {
    mats: { body: 'rovere-chiaro', front: 'paglia' },
    pick: { body: ['Telaio', [...WOODS, 'metallo-nero', 'metallo-bianco']], front: ['Pannelli', ['paglia', 'rattan', 'tessuto-beige', 'biancheria', 'opale', 'tessuto-verde', 'noce']] },
    opts: [{ k: 'n', label: 'Ante', count: (m) => [2, clamp(Math.round(m.w / 30), 2, 8)], def: (m) => clamp(Math.round(m.w / 45), 2, 6) }, { k: 'model', label: 'Pannelli', of: { full: 'Pieni', slats: 'A listelli' }, def: 'full' }],
    make: ({ w, d, h, o, body, front }) => {
      const n = Number(o.n);
      const t = 2.2;
      const cx = (w - 3) / n;
      const cy = d - 4;
      const L = Math.hypot(cx, cy);
      const ang = (Math.atan2(cy, cx) * 180) / Math.PI;
      return range(n).flatMap((k) => {
        const up = k % 2 ? 1 : -1;
        const x = -w / 2 + 1.5 + cx * (k + 0.5);
        const yaw = up * ang;
        const [ux, uy] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180)];
        const at = (s: number, z: number, W: number, D: number, H: number, mat: MaterialKey, grain: 'x' | 'z' = 'z') => P('box', x + ux * s, uy * s, z, W, D, H, mat, { yaw, grain });
        const W = L - 1.2;
        const out: Piece[] = [-1, 1].map((s) => at(s * (W / 2 - 1.6), 0, 3, t, h, body));
        out.push(...[10, h * 0.62, h - 5].map((z) => at(0, z, W - 5.6, t, 4, body, 'x')));
        if (o.model === 'slats') out.push(...spread(Math.max(3, Math.round(W / 6)), -W / 2 + 6, W / 2 - 6).map((s) => at(s, 12, 1.4, 1.2, h - 16, body)));
        else out.push(at(0, 13.6, W - 5.8, 0.7, h * 0.62 - 13.2, front), at(0, h * 0.62 + 3.8, W - 5.8, 0.7, h * 0.38 - 8.6, front));
        return out;
      });
    },
  },
  computer: {
    mats: { body: 'metallo-antracite', detail: 'inox' },
    pick: { body: ['Schermo', ['metallo-antracite', 'metallo-nero', 'inox', 'metallo-bianco']], detail: ['Base', METALS] },
    opts: [{ k: 'n', label: 'Schermi', count: (m) => [1, m.w >= 95 ? 2 : 1], def: 1 }, { k: 'keys', label: 'Tastiera e mouse', on: true }],
    make: ({ w, d, h, o, body, detail }) => {
      const n = Number(o.n);
      const y = -d / 2 + 9;
      const sw = w / n - (n > 1 ? 0.6 : 0);
      const sh = Math.min(h * 0.74, sw * 0.62);
      const out: Piece[] = [];
      for (const x of spread(n, n > 1 ? -w / 4 : 0, n > 1 ? w / 4 : 0)) out.push(...screen(y + 1, h - sh, sw, sh, body).map((p) => ({ ...p, x })), P('rbox', x, y - 1.4, 1, 5, 1.6, h - sh * 0.5, detail, { r: 0.6 }), P('slab', x, y, 0, Math.min(26, sw * 0.5), Math.min(17, d * 0.42), 1, detail, { rc: 2, r: 0.4 }));
      if (o.keys) {
        const kw = Math.min(43, w * 0.66);
        const ky = d / 2 - 7;
        out.push(P('slab', -w * 0.07, ky, 0, kw, 13, 1.1, 'metallo-bianco', { rc: 1, r: 0.3 }), ...range(4).map((r) => P('box', -w * 0.07, ky - 4.4 + r * 2.9, 1.1, kw - 2, 2.3, 0.35, r % 2 ? 'biancheria' : 'laminato-bianco')), P('cushion', kw / 2 + 3 - w * 0.07 + 3, ky, 0, 6, 10.5, 3, 'metallo-bianco', { r: 1.4, puff: 0.4 }));
      }
      return out;
    },
  },
  laptop: {
    mats: { body: 'inox' },
    pick: { body: ['Colore', ['inox', 'metallo-antracite', 'metallo-bianco', 'metallo-nero']] },
    opts: [],
    make: ({ w, d, h, body }) => {
      const bd = Math.min(d * 0.72, 24);
      const y = d / 2 - bd / 2;
      const yb = d / 2 - bd;
      const lean = clamp(d - bd - 1, 0.5, 9);
      const a = Math.atan2(lean, h - 1.6);
      const tilt = (a * 180) / Math.PI;
      const L = (h - 1.4 - 0.35 * Math.sin(a)) / Math.cos(a);
      return [P('slab', 0, y, 0, w, bd, 1.6, body, { rc: 1.4, r: 0.4 }), P('box', 0, y - bd * 0.16, 1.6, w * 0.84, bd * 0.44, 0.1, black), P('box', 0, y + bd * 0.28, 1.6, w * 0.34, bd * 0.26, 0.06, 'metallo-antracite'), plate(0, yb + 0.9, 1.4, w, 0.7, L, body, 1.2, { tilt }), plate(0, yb + 1.3, 2, w - 1.4, 0.2, L - 1.4, 'schermo', 0.5, { tilt })];
    },
  },
  printer: {
    mats: { body: 'metallo-bianco' },
    pick: { body: ['Colore', ['metallo-bianco', 'metallo-antracite', 'metallo-nero']] },
    opts: [],
    make: ({ w, d, h, body }) => [P('rbox', 0, -d * 0.06, 0.8, w, d * 0.88, h * 0.72, body, { r: 1.6 }), P('rbox', 0, -d * 0.08, h * 0.76, w - 0.8, d * 0.84, h * 0.24, body, { r: 1.6 }), P('box', 0, -d * 0.06, h * 0.74, w - 1.2, d * 0.84, h * 0.04, 'fessura'), ...CORNERS.map(([a, b]) => P('cyl', a * w * 0.4, b * d * 0.34, 0, 3, 3, 1, black)), P('box', 0, d * 0.375, h * 0.3, w * 0.66, 0.8, h * 0.24, 'fessura'), P('rbox', 0, d * 0.42, h * 0.26, w * 0.62, d * 0.16, 0.9, body, { r: 0.3 }), P('box', 0, d * 0.36, h * 0.31, 21, d * 0.24, 0.5, 'biancheria'), plate(-w * 0.34, d * 0.385, h * 0.44, w * 0.2, 0.5, h * 0.2, 'schermo', 0.4), P('box', -w * 0.34, d * 0.385 + 0.3, h * 0.5, w * 0.1, 0.1, 1, 'led')],
  },
  whiteboard: {
    mats: { body: 'smalto', detail: 'inox' },
    pick: { body: ['Superficie', ['smalto', 'plastica-nera', 'tessuto-grigio-chiaro', 'tessuto-verde']], detail: ['Cornice', [...METALS, ...WOODS.slice(0, 4)]] },
    opts: [{ k: 'notes', label: 'Con appunti', on: true }],
    make: ({ w, d, h, o, body, detail }) => {
      const t = Math.min(2, d * 0.5);
      const y = -d / 2 + t / 2;
      const f = -d / 2 + t;
      const out: Piece[] = [plate(0, y, 0, w, t, h, detail, 0.8), plate(0, f + 0.05, 1.6, w - 3.2, 0.2, h - 3.2, body, 0.3), P('rbox', 0, (f + d / 2) / 2, 0, w * 0.4, d / 2 - f, 1, detail, { r: 0.3 })];
      for (const [k, c] of ['#c8492f', '#3f6b8a', '#2f2f2f'].entries()) out.push(P('cyl', -8 + k * 8, d / 2 - 1.2, 1, 6.5, 1.3, 1.3, 'plastica-colorata', { axis: 'x', tint: c }));
      if (o.notes) for (const [k, [a, b]] of ([[-0.32, 0.6], [-0.2, 0.62], [-0.3, 0.38], [0.24, 0.55], [0.33, 0.3]] as const).entries()) out.push(plate(a * w, f + 0.2, b * h, Math.min(8, w * 0.09), 0.1, Math.min(8, h * 0.13), 'biancheria', 0.1, { tint: ['#f0d264', '#e8a07a', '#a9c9a4', '#9cc3d6', '#f0d264'][k] }));
      return out;
    },
  },
  // ---- lavanderia e servizio ----
  'laundry-sink': {
    mats: { body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-cromo' },
    pick: { body: ['Mobile', WOODS], front: ['Ante', WOODS], detail: ['Rubinetto', METALS.slice(0, 4)] },
    opts: [{ k: 'board', label: 'Asse per lavare', on: true }],
    make: ({ w, d, h, o, body, front, detail }) => {
      const th = 18;
      const zt = h - th;
      const bh = Math.min(24, zt * 0.34);
      const out: Piece[] = [P('box', 0, -2, 0, w - 4, d - 8, 8, black), P('box', 0, -1.4, 8, w - 1.4, d - 4.6, zt - bh - 8, body, { grain: 'z' }), P('loft', 0, 0, zt - bh, w, d, bh, 'ceramica', { rings: [[0, 0.97, 0.94, -0.01, 9], [0.1, 1, 1, 0, 9], [0.97, 1, 1, 0, 9], [1, 0.985, 0.98, 0, 9], [1, 0.86, 0.72, 0.07, 7], [0.9, 0.84, 0.7, 0.07, 7], [0.2, 0.74, 0.58, 0.07, 6], [0.14, 0.1, 0.1, 0.07, 2]] })];
      const n = w > 50 ? 2 : 1;
      for (const x of spread(n, n > 1 ? -w / 4 : 0, n > 1 ? w / 4 : 0)) out.push(P('rbox', x, d / 2 - 2.8, 8.4, (w - 1.4) / n - 0.5, 1.8, zt - bh - 9.6, front, { r: 0.3, grain: 'z' }), P('rbox', x + (n > 1 ? -Math.sign(x) * (w / 4 - 4) : w / 2 - 6), d / 2 - 1.6, zt - bh - 16, 1, 1, 12, detail, { r: 0.4 }));
      out.push(...tap(0, -d / 2 + 6, zt - 0.4, th - 0.4, d * 0.34, detail, true).map((p, i) => ({ ...p, extra: i === 2 })));
      if (o.board) out.push(P('rbox', w * 0.24, d * 0.3, zt - bh * 0.62, w * 0.34, 1.6, bh * 0.62 + 9, 'rovere-chiaro', { r: 0.5, tilt: 10 }), ...range(5).map((k) => P('box', w * 0.24, d * 0.3 + 0.95, zt + k * 1.6 - 1, w * 0.28, 0.4, 0.7, 'rovere-chiaro', { tilt: 10 })));
      return out;
    },
  },
  boiler: {
    mats: { body: 'metallo-bianco' },
    pick: { body: ['Colore', ['metallo-bianco', 'inox', 'metallo-antracite']] },
    opts: [{ k: 'model', label: 'Tipo', of: { gas: 'Caldaia', tank: 'Scaldabagno' }, def: 'gas' }, { k: 'pipes', label: 'Tubi a vista', on: true }],
    make: ({ w, d, h, o, body }) => {
      const z0 = o.pipes ? 9 : 0;
      const f = d / 2;
      const out: Piece[] = [];
      if (o.model === 'tank') {
        const s = Math.min(w, d);
        out.push(P('lathe', 0, 0, z0, w, d, h - z0, body, { prof: [0.4, 0.86, 0.97, 1, 1, 1, 1, 1, 1, 0.97, 0.86, 0.4] }), P('cyl', 0, 0, z0 - (z0 ? 1 : 0), s * 0.4, s * 0.4, 4, black), dial(0, f - 0.2, z0 + (h - z0) * 0.3, 7, 0.6, 'inox', { extra: true }));
      } else {
        out.push(P('rbox', 0, -0.4, z0, w, d - 0.8, h - z0, body, { r: 1.8 }), P('box', 0, f - 0.7, z0 + (h - z0) * 0.2, w - 2, 0.4, 0.4, 'fessura'), plate(0, f - 0.5, z0 + (h - z0) * 0.07, w * 0.4, 0.5, (h - z0) * 0.09, 'schermo', 0.6), P('box', 0, f - 0.12, z0 + (h - z0) * 0.1, w * 0.16, 0.15, 1.4, 'led'), ...[-1, 1].map((s) => dial(s * w * 0.32, f - 0.7, z0 + (h - z0) * 0.075, 4.4, 1.2, 'metallo-antracite')));
      }
      if (o.pipes) for (const [k, x] of spread(o.model === 'gas' ? 5 : 2, -w * 0.28, w * 0.28).entries()) out.push(P('cyl', x, -d * 0.12, 0, 2, 2, z0 + 1.4, k === 2 ? 'ottone' : 'metallo-cromo'), P('cyl', x, -d * 0.12, 3, 3.2, 3.2, 2, 'ottone'));
      return out;
    },
  },
  'ironing-board': {
    mats: { body: 'tessuto-grigio-chiaro', detail: 'metallo-bianco' },
    pick: { body: ['Telo', FABRICS.slice(0, 4)], detail: ['Gambe', METALS] },
    opts: [{ k: 'iron', label: 'Con ferro da stiro', on: true }],
    make: ({ w, d, h, o, body, detail }) => {
      const zt = o.iron ? h - 13 : h;
      const out: Piece[] = [P('slab', w * 0.05, 0, zt - 3.4, w * 0.9, d, 3.4, body, { rc: d * 0.49, r: 1.2 }), P('rbox', -w * 0.42, 0, zt - 3.2, w * 0.16, d * 0.62, 1.4, detail, { r: 0.4 })];
      for (const s of [-1, 1]) {
        const y = s * d * 0.24;
        out.push(rod([-w * 0.34, y, 1.2], [w * 0.26, y, zt - 4], 2, detail), rod([w * 0.34, y * 0.86, 1.2], [-w * 0.26, y * 0.86, zt - 4], 2, detail));
      }
      for (const [x, k] of [[-0.34, 1], [0.34, 0.86]] as const) out.push(rod([x * w, -d * 0.4, 1.2], [x * w, d * 0.4, 1.2], 2.2, detail), ...[-1, 1].map((s) => P('cyl', x * w, s * d * 0.4 * k, 0, 3, 3, 2.6, black)));
      if (o.iron) {
        const x = -w * 0.22;
        out.push(P('slab', x, 0, zt, 25, 11, 1.2, 'inox', { rc: 5, r: 0.2 }), P('loft', x, 0, zt + 1.1, 24, 10.4, 6, 'metallo-bianco', { rings: [[0, 1, 1, 0, 3], [0.6, 0.9, 0.84, 0, 3], [1, 0.6, 0.5, 0, 3]] }), pipe([[x - 8, 0, zt + 6], [x - 7, 0, h - 1], [x + 5, 0, h - 1], [x + 7, 0, zt + 6]], 2, 'plastica-colorata', 2, { tint: '#4f7ea8' }));
      }
      return out;
    },
  },
  'drying-rack-floor': {
    mats: { body: 'metallo-bianco' },
    pick: { body: ['Struttura', ['metallo-bianco', 'inox', 'metallo-nero', 'rovere-chiaro']] },
    opts: [{ k: 'laundry', label: 'Con i panni stesi', on: true }],
    make: ({ w, d, h, o, body }) => {
      const z = h * 0.86;
      const cx = w * 0.3;
      const out: Piece[] = [];
      for (const s of [-1, 1]) out.push(rod([-cx, s * (d / 2 - 1), z], [cx, s * (d / 2 - 1), z], 1.8, body), rod([s * cx, -d / 2 + 1, z], [s * cx, d / 2 - 1, z], 1.8, body), pipe([[s * cx, -d / 2 + 1, z], [s * (w / 2 - 1), -d / 2 + 1, h - 1], [s * (w / 2 - 1), d / 2 - 1, h - 1], [s * cx, d / 2 - 1, z]], 1.6, body, 3), pipe([[s * w * 0.28, -d / 2 + 1, z - 1], [-s * w * 0.27, -d / 2 + 1, 1], [-s * w * 0.27, d / 2 - 1, 1], [s * w * 0.28, d / 2 - 1, z - 1]], 1.8, body, 3));
      for (const y of spread(Math.max(5, Math.round(d / 7)), -d / 2 + 4, d / 2 - 4)) out.push(rod([-cx, y, z], [cx, y, z], 0.5, body), ...[-1, 1].map((s) => rod([s * cx, y, z], [s * (w / 2 - 1), y, h - 1], 0.5, body)));
      if (o.laundry) for (const [x, y, lw, len, tint] of [[-0.18, -0.26, 0.2, 0.42, '#e9e4da'], [0.08, -0.05, 0.22, 0.5, '#6f8a9a'], [-0.12, 0.18, 0.24, 0.36, '#d8b9a4'], [0.16, 0.3, 0.16, 0.46, '#cfd6cc']] as const) out.push(P('sheet', x * w, y * d, z - h * len, w * lw, 2.6, h * len + 0.6, 'spugna', { folds: 2, seed: Math.round(lw * 100), tint }));
      return out;
    },
  },
  'metal-shelf': {
    mats: { body: 'metallo-antracite', front: 'metallo-antracite' },
    pick: { body: ['Montanti', METALS], front: ['Ripiani', ['metallo-antracite', 'metallo-bianco', 'inox', 'metallo-nero', 'rovere-chiaro', 'rovere-sonoma']] },
    opts: [{ k: 'n', label: 'Ripiani', count: [3, 7], def: (m) => clamp(Math.round(m.h / 40) + 1, 3, 7) }, { k: 'full', label: 'Con scatole e barattoli', on: true }],
    make: ({ w, d, h, o, body, front }) => {
      const out: Piece[] = CORNERS.flatMap(([a, b]) => [P('box', a * (w / 2 - 0.3), b * (d / 2 - 1.8), 0, 0.4, 3.6, h, body), P('box', a * (w / 2 - 1.8), b * (d / 2 - 0.3), 0, 3.6, 0.4, h, body)]);
      const zs = spread(Number(o.n), 10, h - 4);
      for (const z of zs) out.push(P('rbox', 0, 0, z, w - 1, d - 1, 3, front, { r: 0.3, grain: 'x' }));
      if (o.full) for (const [k, z] of zs.slice(0, -1).entries()) {
        const free = zs[k + 1] - z - 5;
        const bw = Math.min(34, w * 0.36);
        out.push(P('rbox', -w * 0.27 + (k % 2) * w * 0.08, 0, z + 3, bw, d - 8, Math.min(free, 14 + ((k * 7) % 11)), k % 2 ? 'plastica-colorata' : 'terracotta', { r: 1, tint: ['#c7a57e', '#8fa3ad', '#b98f66', '#dfe3e4'][k % 4] }));
        for (const j of range(3)) if (w * 0.12 + j * 11 < w / 2 - 8) out.push(P('cyl', w * 0.12 + j * 11, ((j % 2) - 0.5) * 6, z + 3, 9, 9, Math.min(free, 12 + ((j * 5 + k * 3) % 8)), j % 2 ? 'vetro' : 'metallo-bianco', j % 2 ? {} : { tint: ['#4f6f7a', '#a5563d', '#d6c58f'][k % 3] }));
      }
      return out;
    },
  },
  'umbrella-stand': {
    mats: { body: 'metallo-nero' },
    pick: { body: ['Colore', [...METALS, 'ceramica', 'rattan', 'rovere-chiaro']] },
    opts: [{ k: 'model', label: 'Tipo', of: { open: 'A giorno', vase: 'Chiuso' }, def: 'open' }, { k: 'full', label: 'Con ombrelli', on: true }],
    make: ({ w, d, h, o, body }) => {
      const zt = o.full ? Math.min(h * 0.74, h - 14) : h;
      const out: Piece[] = [];
      if (o.model === 'vase') out.push(P('lathe', 0, 0, 0, w, d, zt, body, { prof: [0.94, 0.98, 1, 1], open: true }));
      else out.push(P('lathe', 0, 0, 0, w, d, 1.6, body, { prof: [1, 1] }), hoop(0, 0, zt - 1.4, w, d, 1.4, body), hoop(0, 0, zt * 0.5, w, d, 1, body), ...range(8).map((k) => rod([Math.cos(k * 0.785) * (w / 2 - 0.7), Math.sin(k * 0.785) * (d / 2 - 0.7), 1], [Math.cos(k * 0.785) * (w / 2 - 0.7), Math.sin(k * 0.785) * (d / 2 - 0.7), zt - 1], 1, body)));
      if (o.full) for (const [k, [x, y, tint, top]] of ([[-0.2, 0.05, '#39424c', 1], [0.2, -0.14, '#a5563d', 0.95], [0.06, 0.22, '#5d7f6a', 0.9]] as const).entries()) {
        const H = h * top;
        out.push(P('strut', x * w * 0.8, y * d * 0.8, 2, 6, 6, H - 14, 'tessuto-grigio-scuro', { r: 1.2, taper: 2, lean: [0, 0], tint }), rod([x * w * 0.8, y * d * 0.8, H - 13], [x * w * 0.8, y * d * 0.8, H - 5], 1, 'noce'), pipe(range(7).map((j): V3 => [x * w * 0.8 + (k ? -1 : 1) * (2 - 2 * Math.cos((j / 6) * Math.PI)), y * d * 0.8, H - 5 + 3.8 * Math.sin((j / 6) * Math.PI)]), 1.4, 'noce', 1));
      }
      return out;
    },
  },
  // ---- decorazione ----
  'wall-mirror': {
    mats: { body: 'ottone' },
    pick: { body: ['Cornice', ['ottone', 'metallo-nero', 'metallo-cromo', 'rattan', ...WOODS.slice(0, 5)]] },
    opts: [{ k: 'shape', label: 'Forma', of: { round: 'Tondo o ovale', sun: 'A raggiera', soft: 'Angoli tondi', arch: 'Ad arco' }, def: 'round' }, { k: 'frame', label: 'Cornice', range: () => [1, 6], def: () => 1.6 }],
    styles: { naturale: { shape: 'sun' }, classico: { shape: 'arch', frame: 4 } },
    make: ({ w, d, h, o, body }) => {
      const sun = o.shape === 'sun';
      const k = sun ? 0.62 : 1;
      const f = Number(o.frame);
      const rc = (s: number) => (o.shape === 'soft' ? Math.min(w, h) * 0.14 - s : o.shape === 'arch' ? 0.4 : 999);
      const e = o.shape === 'arch' ? { arch: true } : {};
      const [W, H] = [w * k, h * k];
      const z = (h - H) / 2;
      const out = [plate(0, 0, z, W, d, H, body, rc(0), { ...e, r: Math.min(1, d * 0.3) }), plate(0, d / 2 - 0.1, z + f, W - 2 * f, 0.4, H - 2 * f, 'specchio', Math.max(0.3, rc(f)), { ...e, r: 0.1, extra: true })];
      if (sun) for (const j of range(36)) {
        const a = (j / 36) * Math.PI * 2;
        const r = j % 2 ? 0.86 : 1;
        const tip = (q: number): V3 => [Math.cos(a) * (w / 2 - 0.5) * q, 0, h / 2 + Math.sin(a) * (h / 2 - 0.5) * q];
        out.push(rod(tip(0.56), tip(r), 1, body));
      }
      return out;
    },
  },
  'wall-clock': {
    mats: { body: 'metallo-nero', front: 'smalto' },
    pick: { body: ['Cornice e lancette', [...METALS, ...WOODS.slice(0, 5)]], front: ['Quadrante', ['smalto', 'rovere-chiaro', 'noce', 'metallo-nero', 'marmo', 'ceramica']] },
    opts: [{ k: 'marks', label: 'Ore', of: { ticks: 'Tacche', dots: 'Punti', open: 'Senza quadrante' }, def: 'ticks' }],
    styles: { industriale: { marks: 'open' }, scandinavo: { marks: 'dots' } },
    make: ({ w, d, h, o, body, front }) => {
      const s = Math.min(w, h);
      const c = h / 2;
      const f = d / 2;
      const open = o.marks === 'open';
      const hand: MaterialKey = front === 'metallo-nero' && !open ? 'inox' : body;
      const ring = P('tube', 0, 0, 0, w, Math.min(d - 1, 3), h, body, { r: s * 0.022, rc: 2, closed: true, pts: range(32).map((k): V3 => [Math.cos((k / 32) * Math.PI * 2) / 2, Math.sin((k / 32) * Math.PI * 2) / 2, 0]) });
      const out: Piece[] = open ? [ring] : [dial(0, -d * 0.12, s * 0.02, 0, d * 0.5, front), plate(0, -d * 0.1, h * 0.02, w * 0.96, d * 0.5, h * 0.96, front, 999), ring];
      if (!open) out.shift();
      const yy = open ? 0 : d * 0.15 + 0.1;
      const mark = (k: number, len: number, t: number) => {
        const a = (k / 12) * Math.PI * 2;
        const q = (r: number): V3 => [Math.sin(a) * w * r, yy, c + Math.cos(a) * h * r];
        out.push(o.marks === 'dots' ? dial(q(0.4)[0], yy, q(0.4)[2] - t, t * 2, 0.4, hand) : rod(q(0.44 - len), q(0.44), t, hand));
      };
      for (const k of range(12)) mark(k, open ? 0.12 : k % 3 ? 0.035 : 0.07, s * (k % 3 ? 0.012 : 0.018));
      // le dieci e dieci
      const point = (deg: number, r: number, t: number, y: number) => out.push(rod([0, y, c], [Math.sin((deg * Math.PI) / 180) * w * r, y, c + Math.cos((deg * Math.PI) / 180) * h * r], t, hand));
      point(-55, 0.24, s * 0.026, f - 1);
      point(60, 0.36, s * 0.018, f - 0.7);
      out.push(dial(0, f - 0.8, c - s * 0.03, s * 0.06, 1.2, hand));
      return out;
    },
  },
  vase: {
    mats: { body: 'fiori', detail: 'ceramica' },
    pick: { detail: ['Vaso', [...POTS, 'vetro', 'smalto', 'marmo']] },
    opts: [{ k: 'shape', label: 'Vaso', of: { round: 'Panciuto', tall: 'Slanciato', cylinder: 'Cilindro' }, def: 'round' }, { k: 'stem', label: 'Dentro', of: { flowers: 'Fiori', green: 'Rami verdi', none: 'Niente' }, def: 'flowers' }],
    styles: { naturale: { stem: 'green' }, scandinavo: { shape: 'cylinder', stem: 'green' }, classico: { shape: 'tall' } },
    make: ({ w, d, h, o, detail }) => {
      const s = Math.min(w, d);
      const none = o.stem === 'none';
      const vh = none ? h : h * (o.shape === 'tall' ? 0.52 : 0.42);
      const vw = Math.min(s, vh * (o.shape === 'round' ? 0.86 : o.shape === 'tall' ? 0.5 : 0.56));
      const prof = { round: [0.5, 0.8, 0.97, 1, 0.88, 0.6, 0.42, 0.46], tall: [0.6, 0.8, 0.96, 1, 0.9, 0.66, 0.48, 0.5, 0.6], cylinder: [0.96, 1, 1, 1] }[String(o.shape)]!;
      const out: Piece[] = [P('lathe', 0, 0, 0, vw, vw, vh, detail, { prof, open: true })];
      if (none) return out;
      const r = o.shape === 'cylinder' ? vw * 0.3 : vw * 0.14;
      if (o.stem === 'green') out.push(P('leaves', 0, 0, vh * 0.86, w, d, h - vh * 0.86, 'foglie', { leaf: 'olive', seed: 3, tint: '#7d8b62' }));
      else {
        out.push(P('leaves', 0, 0, vh * 0.84, w * 0.8, d * 0.8, (h - vh) * 0.72, 'foglie', { leaf: 'broad', seed: 5, tint: '#5d7f4a' }));
        for (const k of range(9)) {
          const a = k * 2.4;
          const q = Math.sqrt((k + 0.4) / 9) * 0.38;
          const b = Math.min(7, s * 0.26) * (0.8 + (k % 3) * 0.1);
          const z = h - b * 0.8 - (k * 3) % 9;
          const [x, y] = [Math.cos(a) * w * q * 0.95, Math.sin(a) * d * q * 0.95];
          out.push(rod([Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, vh * 0.8], [x, y, z + 1], 0.4, 'foglie', { tint: '#5d7f4a' }), P('lathe', x, y, z, b, b, b * 0.8, 'fiori', { prof: [0.25, 0.8, 1, 0.9, 0.7, 0.3], tint: ['#e6b7a9', '#f1e6d8', '#cf7f6d'][k % 3] }), P('lathe', x, y, z + b * 0.3, b * 0.6, b * 0.6, b * 0.62, 'fiori', { prof: [0.4, 1, 0.8, 0.3], tint: ['#d99584', '#e6cfae', '#b8604f'][k % 3] }));
        }
      }
      return out;
    },
  },
  // ---- sport e animali ----
  treadmill: {
    mats: { body: 'metallo-antracite', detail: 'inox' },
    pick: { body: ['Colore', ['metallo-antracite', 'metallo-nero', 'metallo-bianco']] },
    opts: [],
    make: ({ w, d, h, body, detail }) => {
      const yb = -d / 2 + d * 0.16;
      const out: Piece[] = [P('rbox', 0, d * 0.05, 3, w * 0.9, d * 0.88, 9, body, { r: 1.6 }), P('box', 0, d * 0.09, 11.6, w * 0.62, d * 0.8, 1, 'plastica-nera'), P('rbox', 0, -d / 2 + d * 0.12, 2, w * 0.94, d * 0.22, 19, body, { r: 4 }), ...[-1, 1].map((s) => P('rbox', s * w * 0.39, d * 0.09, 11.8, w * 0.12, d * 0.8, 1.8, detail, { r: 0.5 })), ...CORNERS.map(([a, b]) => P('cyl', a * w * 0.36, b * d * 0.4, 0, 6, 6, 3.4, black))];
      for (const s of [-1, 1]) out.push(P('tube', s * (w / 2 - 2.4), yb + 4, 12, 4.8, 12, h * 0.8 - 12, body, { r: 2.4, rc: 1, pts: [[0, -0.5, -0.5], [0, 0.5, 0.5]] }), pipe([[s * (w / 2 - 2.4), yb + 9, h * 0.8 - 2], [s * (w / 2 - 2.4), yb + d * 0.26, h * 0.72]], 3.6, black, 2));
      const zc = h * 0.76;
      out.push(P('rbox', 0, yb + 7, zc, w - 1, 13, 5, body, { r: 1.8 }), plate(0, yb + 3, zc + 3, w * 0.66, 2.6, h - zc - 3, body, 2), plate(0, yb + 4.5, zc + 6, w * 0.56, 0.4, h - zc - 9, 'schermo', 1), P('box', 0, yb + 4.8, zc + 9, w * 0.2, 0.1, 2.4, 'led'), P('rbox', 0, yb + 14, zc + 1, 5, 1.4, 3, 'plastica-colorata', { r: 0.5, tint: '#c8492f' }));
      return out;
    },
  },
  'exercise-bike': {
    mats: { body: 'metallo-nero', detail: 'inox' },
    pick: { body: ['Colore', ['metallo-nero', 'metallo-antracite', 'metallo-bianco']], detail: ['Volano', METALS] },
    opts: [],
    make: ({ w, d, h, body, detail }) => {
      // davanti alla ruota sta −y: chi pedala guarda il muro
      const wh = Math.min(d * 0.46, h * 0.4);
      const yw = -d / 2 + wh / 2 + d * 0.06;
      const zc = 8 + wh / 2;
      const crank = zc * 0.96;
      const yc = d * 0.1;
      const E = Math.min(w / 2, 24);
      const out: Piece[] = [-1, 1].flatMap((s) => [P('rbox', 0, s * (d / 2 - 4), 1.4, w, 6, 5, body, { r: 1.6 }), ...[-1, 1].map((q) => P('cyl', q * (w / 2 - 3), s * (d / 2 - 4), 0, 5, 5, 2, black))]);
      out.push(P('cyl', 0, yw, 8, 3.4, wh, wh, detail, { axis: 'x' }), P('cyl', 0, yw, 8 + wh * 0.18, 3.8, wh * 0.64, wh * 0.64, body, { axis: 'x' }), P('cyl', 0, yw, zc - 3, 9, 6, 6, detail, { axis: 'x' }));
      out.push(rod([0, -d / 2 + 5, 5], [0, d / 2 - 5, 5], 5, body), rod([0, d / 2 - 9, 6], [0, yw + 5, h * 0.72], 5.4, body), rod([0, yc, 7], [0, d * 0.26, h * 0.62], 5, body), rod([0, yw + 5, h * 0.66], [0, yw + 1, h * 0.88], 3.6, detail), rod([0, d * 0.255, h * 0.6], [0, d * 0.3, h * 0.72], 3.2, detail));
      out.push(P('loft', 0, d * 0.3, h * 0.72, Math.min(20, w), Math.min(27, d * 0.28), 7, black, { rings: [[0, 0.4, 0.7, 0, 2.4], [0.4, 0.9, 0.95, 0, 2.4], [0.85, 1, 1, 0, 2.4], [1, 0.8, 0.9, 0, 2.4]] }));
      out.push(P('cyl', 0, yc, crank - 8, 5, 16, 16, 'metallo-antracite', { axis: 'x' }), ...[-1, 1].flatMap((s) => [rod([s * 4, yc, crank], [s * 5, yc + s * 6, crank - s * 13], 2, detail), P('rbox', s * 10, yc + s * 6, crank - s * 13 - 1.2, 10, 8, 2.4, black, { r: 0.6 })]));
      out.push(pipe([[-E * 0.9, yw + 18, h * 0.9], [-E * 0.9, yw - 2, h * 0.9], [E * 0.9, yw - 2, h * 0.9], [E * 0.9, yw + 18, h * 0.9]], 2.8, black, 4), plate(0, yw + 1, h * 0.88, Math.min(22, w * 0.5), 2.2, h * 0.12, body, 1.4), plate(0, yw + 2.2, h * 0.9, Math.min(19, w * 0.42), 0.3, h * 0.085, 'schermo', 0.6));
      return out;
    },
  },
  'pet-bed': {
    mats: { body: 'tessuto-beige', front: 'boucle' },
    pick: { body: ['Bordo', FABRICS], front: ['Cuscino', ['boucle', 'lana', ...FABRICS.slice(0, 4)]] },
    opts: [{ k: 'shape', label: 'Forma', of: { round: 'Ovale', rect: 'Rettangolare' }, def: 'round' }, { k: 'bone', label: 'Con ciotola e osso', on: false }],
    make: ({ w, d, h, o, body, front }) => {
      const n = o.shape === 'round' ? 2 : 5;
      const out: Piece[] = [
        P('loft', 0, 0, 0, w, d, h, body, { rings: [[0, 0.88, 0.88, 0, n], [0.12, 0.97, 0.97, 0, n], [0.45, 1, 1, 0, n], [0.8, 0.97, 0.97, 0, n], [1, 0.88, 0.86, 0, n], [0.92, 0.76, 0.72, 0, n], [0.6, 0.68, 0.62, 0, n], [0.34, 0.66, 0.6, 0, n], [0.32, 0.05, 0.05, 0, 2]] }),
        P('loft', 0, 0, h * 0.28, w * 0.69, d * 0.65, h * 0.36, front, { rings: [[0, 0.94, 0.94, 0, n], [0.45, 1, 1, 0, n], [0.8, 0.9, 0.88, 0, n], [1, 0.5, 0.46, 0, n]] }),
      ];
      if (o.bone) out.push(P('cyl', 0, 0, h * 0.62, 11, 2.4, 2.4, 'biancheria', { axis: 'x', yaw: 25 }), P('lathe', w * 0.5 + 12, d * 0.2, 0, 18, 18, 6, 'inox', { prof: [1, 0.94, 0.88, 0.84], open: true, extra: true }));
      return out;
    },
  },
  'cat-tree': {
    mats: { body: 'lana', detail: 'rattan' },
    pick: { body: ['Rivestimento', ['lana', 'boucle', ...FABRICS.slice(0, 4)]], detail: ['Pali', ['rattan', 'lana', 'rovere-chiaro', 'noce']] },
    opts: [{ k: 'house', label: 'Casetta', on: true }],
    make: ({ w, d, h, o, body, detail }) => {
      const out: Piece[] = [P('slab', 0, 0, 0, w, d, 4, body, { rc: 3, r: 1 })];
      const post = (x: number, y: number, z0: number, z1: number) => out.push(P('cyl', x, y, z0, 8, 8, z1 - z0, detail), ...range(Math.max(1, Math.floor((z1 - z0) / 7))).map((k) => hoop(x, y, z0 + 3 + k * 7, 8.5, 8.5, 0.5, detail)));
      const px = w / 2 - 9;
      const py = d / 2 - 9;
      const z1 = h * 0.34;
      const z2 = h * 0.62;
      const zt = h - 9;
      post(px, -py, 4, zt);
      post(-px, py, 4, z1);
      if (o.house) {
        const s = Math.min(w * 0.56, d * 0.62);
        const y = -d / 2 + s / 2 + 1;
        const x = -w / 2 + s / 2 + 1;
        out.push(P('rbox', x, y, 4, s, s, z1 - 4, body, { r: 1.6 }), dial(x, y + s / 2 + 0.1, 4 + (z1 - 4) * 0.18, Math.min(s, z1 - 4) * 0.6, 0.6, 'marrone-nero'));
      } else post(-px, -py, 4, z1);
      out.push(P('slab', -w * 0.05, 0, z1, w * 0.9, d, 3.4, body, { rc: 5, r: 1 }), P('slab', w * 0.14, -d * 0.08, z2, w * 0.7, d * 0.8, 3.4, body, { rc: 5, r: 1 }));
      const s = Math.min(38, w * 0.72, d * 0.8);
      out.push(P('loft', w / 2 - s / 2, -d / 2 + s / 2, zt - 1, s, s, 10, body, { rings: [[0, 0.8, 0.8, 0, 2.4], [0.3, 0.98, 0.98, 0, 2.4], [0.8, 1, 1, 0, 2.4], [1, 0.92, 0.92, 0, 2.4], [0.8, 0.76, 0.76, 0, 2.4], [0.3, 0.66, 0.66, 0, 2.4], [0.26, 0.05, 0.05, 0, 2]] }));
      out.push(rod([-w * 0.12, d * 0.26, z2 + 0.4], [-w * 0.12, d * 0.26, z2 - 14], 0.4, 'materasso'), P('lathe', -w * 0.12, d * 0.26, z2 - 19, 5, 5, 5, 'plastica-colorata', { prof: ball(), tint: '#c8492f' }));
      return out;
    },
  },
};
