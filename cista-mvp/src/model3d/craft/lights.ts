import type { Piece } from '../build';
import type { MaterialKey } from '../spec';
import { ball, board, circle, clamp, dial, FABRICS, hoop, METALS, P, pipe, plate, range, rod, spread, WOODS, type Crafts } from './kit';

/** Lampade: base, stelo e paralume si combinano; la luce accesa la mette la scena. */
const SHADE_MATS: MaterialKey[] = [...FABRICS.slice(0, 5), 'opale', 'rattan', 'metallo-nero', 'ottone', 'metallo-bianco', 'smalto'];

/** paralume con il suo bordo e la lampadina dentro */
function shade(kind: string, x: number, y: number, z: number, w: number, h: number, mat: MaterialKey, trim: MaterialKey, d = w): Piece[] {
  const bulb = (q: number, dia: number) => P('lathe', x, y, z + h * q, dia, dia, dia * 1.15, 'led', { prof: [0.3, 0.75, 1, 0.95, 0.6, 0.35] });
  const b = clamp(w * 0.22, 3, 9);
  const edge = (q: number, s: number, t = 0.5) => hoop(x, y, z + h * q - (q ? t : 0), w * s, d * s, t, trim);
  switch (kind) {
    case 'globe':
      return [P('lathe', x, y, z, w, d, h, mat === 'rattan' || FABRICS.includes(mat) ? mat : 'opale', { prof: ball() }), P('cyl', x, y, z - 0.6, w * 0.2, w * 0.2, 1.8, trim)];
    case 'drum':
      return [P('lathe', x, y, z, w, d, h, mat, { prof: [1, 1, 1], hollow: true }), edge(0, 1), edge(1, 1), bulb(0.3, b)];
    case 'dome':
      return [P('lathe', x, y, z, w, d, h, mat, { prof: [1, 0.985, 0.94, 0.86, 0.73, 0.52, 0.2], hollow: true }), bulb(0.12, b)];
    case 'mushroom':
      return [P('lathe', x, y, z, w, d, h, mat, { prof: [0.9, 1, 0.99, 0.93, 0.8, 0.55, 0.05] }), P('cyl', x, y, z + 0.4, w * 0.84, d * 0.84, 0.5, 'led')];
    case 'bell':
      return [P('lathe', x, y, z, w, d, h, mat, { prof: [1, 0.95, 0.76, 0.48, 0.27, 0.17, 0.13], hollow: true }), bulb(0.08, b)];
    case 'paper':
      return [P('lathe', x, y, z, w, d, h, 'opale', { prof: ball(0.03, 24).map((r, k) => Math.max(0.2, r * (k % 2 ? 1 : 0.955))) })];
    default:
      return [P('lathe', x, y, z, w, d, h, mat, { prof: [1, 0.9, 0.8, 0.7], hollow: true }), edge(0, 1), edge(1, 0.7), bulb(0.25, b)];
  }
}
const SHADES = { cone: 'Conico', drum: 'Cilindro', dome: 'Cupola', globe: 'Sfera', mushroom: 'Fungo' };
const shadeH = (kind: string, w: number, max: number) => Math.min(max, w * ({ cone: 0.72, drum: 0.66, dome: 0.56, globe: 1, mushroom: 0.5, bell: 0.62, paper: 0.86 }[kind] ?? 0.7));
const PICK = { body: ['Paralume', SHADE_MATS], detail: ['Struttura', [...METALS, ...WOODS.slice(0, 5), 'marmo', 'ceramica', 'terracotta']] } as { body: [string, MaterialKey[]]; detail: [string, MaterialKey[]] };

export const LIGHTS: Crafts = {
  'floor-lamp': {
    mats: { body: 'tessuto-beige', detail: 'metallo-nero' },
    pick: PICK,
    opts: [
      { k: 'base', label: 'Struttura', of: { disc: 'Stelo dritto', tripod: 'Treppiede', arc: 'Ad arco', reading: 'Da lettura' }, def: 'disc' },
      { k: 'shade', label: 'Paralume', of: SHADES, def: 'cone' },
      { k: 'marble', label: 'Base in marmo', on: false, when: (o) => o.base !== 'tripod' },
    ],
    styles: { scandinavo: { base: 'tripod', shade: 'drum' }, industriale: { base: 'reading', shade: 'dome' }, scuro: { base: 'arc', shade: 'dome' }, naturale: { shade: 'drum' }, classico: { shade: 'cone' } },
    make: ({ w, d, h, o, body, detail }) => {
      const S = Math.min(w, d);
      const kind = String(o.shade);
      const foot = o.marble ? 'marmo' : detail;
      const out: Piece[] = [];
      const base = (y: number, dia: number) => out.push(P('lathe', 0, y, 0, dia, dia, o.marble ? 5 : 2.6, foot, { prof: o.marble ? [1, 1, 0.98] : [1, 0.99, 0.9, 0.3] }));
      if (o.base === 'tripod') {
        const sh = shadeH(kind, S * 0.94, h * 0.24);
        const top = h - sh * 0.86;
        for (const k of range(3)) {
          const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
          const X = Math.cos(a) * (w / 2 - 1.2);
          const Y = Math.sin(a) * (d / 2 - 1.2);
          out.push(P('strut', X * 0.56, Y * 0.56, 0, Math.abs(X) * 0.88 + 2.6, Math.abs(Y) * 0.88 + 2.6, top - 4, detail, { r: 1.05, taper: 1.4, lean: [-X * 0.88, -Y * 0.88] }));
        }
        out.push(P('cyl', 0, 0, top - 7, 7, 7, 4, detail), P('cyl', 0, 0, top - 4, 1.6, 1.6, sh * 0.5 + 4, 'ottone'), ...shade(kind, 0, 0, h - sh, S * 0.94, sh, body, detail), hoop(0, 0, h * 0.3, w * 0.63, d * 0.63, 0.8, detail));
      } else if (o.base === 'arc') {
        const dia = Math.min(w, d * 0.62);
        const sh = shadeH(kind, dia, h * 0.2);
        const yb = -d / 2 + Math.min(w, d * 0.5) / 2;
        const yf = d / 2 - dia / 2;
        const zs = h * 0.6;
        const N = 12;
        base(yb, Math.min(w, d * 0.5));
        const arc = range(N + 1).map((k): [number, number, number] => {
          const a = Math.PI * (k / N) * 0.94;
          return [0, (yb + yf) / 2 - (Math.cos(a) * (yf - yb)) / 2, h * 0.56 + Math.sin(a) * (h * 0.44 - 0.9)];
        });
        const end = arc[N];
        out.push(pipe([[0, yb, 2], ...arc], 1.7, detail, 7), rod([0, end[1], end[2]], [0, end[1], zs - 1], 0.6, detail), ...shade(kind, 0, yf, zs - sh, dia, sh, body, detail), P('cyl', 0, yf, zs - 1.4, 5, 5, 3, detail));
      } else if (o.base === 'reading') {
        const dia = Math.min(w, d) * 0.58;
        const sh = shadeH(kind, dia, h * 0.14);
        const yb = -d / 2 + Math.min(w, d * 0.75) / 2;
        const yf = d / 2 - dia / 2;
        base(yb, Math.min(w, d * 0.75));
        const z = h - 8;
        out.push(rod([0, yb, 2], [0, yb, h - 0.8], 1.6, detail), P('cyl', 0, yb, z - 6, 4, 4, 5, detail), rod([0, yb, z - 4], [0, yf, z], 1.4, detail), rod([0, yf, z], [0, yf, z - 5], 1.4, detail), ...shade(kind, 0, yf, z - 4 - sh, dia, sh, body, detail));
      } else {
        const sh = shadeH(kind, S, h * 0.24);
        base(0, S * 0.72);
        out.push(P('cyl', 0, 0, 2, 1.8, 1.8, h - sh * (kind === 'globe' ? 1 : 0.5) - 2, detail), P('cyl', 0, 0, h - sh - 5, 3, 3, 4, detail), ...shade(kind, 0, 0, h - sh, S, sh, body, detail));
      }
      return out;
    },
  },
  'table-lamp': {
    mats: { body: 'tessuto-beige', detail: 'ceramica' },
    pick: PICK,
    opts: [
      { k: 'base', label: 'Base', of: { vase: 'Vaso', bottle: 'Bottiglia', ball: 'Sfera', stem: 'Stelo', ribbed: 'A coste' }, def: 'vase' },
      { k: 'shade', label: 'Paralume', of: SHADES, def: 'cone' },
    ],
    styles: { scandinavo: { base: 'ball', shade: 'drum' }, industriale: { base: 'stem', shade: 'dome' }, scuro: { base: 'stem', shade: 'mushroom' }, naturale: { base: 'ribbed', shade: 'cone' }, classico: { base: 'vase' } },
    make: ({ w, d, h, o, body, detail }) => {
      const kind = String(o.shade);
      const S = Math.min(w, d);
      const sh = shadeH(kind, S, h * 0.52);
      const bh = h - sh;
      const neck = Math.min(4, bh * 0.14);
      const H = bh - neck;
      const b = String(o.base);
      const PROF: Record<string, number[]> = { vase: [0.55, 0.82, 1, 0.96, 0.72, 0.4, 0.24, 0.22], bottle: [0.94, 1, 1, 0.97, 0.7, 0.3, 0.24, 0.26], ribbed: [0.7, 0.9, 1, 1, 0.94, 0.74, 0.42, 0.3] };
      const out: Piece[] = [];
      if (b === 'stem') out.push(P('lathe', 0, 0, 0, S * 0.62, S * 0.62, 2.4, detail, { prof: [1, 1, 0.92, 0.3] }), P('cyl', 0, 0, 2, 1.6, 1.6, bh, detail));
      else if (b === 'ball') {
        const dia = Math.min(S * 0.62, H * 0.94);
        out.push(P('lathe', 0, 0, 0, dia * 0.62, dia * 0.62, 1.4, detail, { prof: [1, 0.98] }), P('lathe', 0, 0, 1, dia, dia, dia * 0.94, detail, { prof: ball(0.05) }), P('cyl', 0, 0, dia * 0.9, 1.6, 1.6, bh - dia * 0.9 + 3, 'ottone'));
      } else {
        const bw = Math.min(S * 0.56, H * 0.95);
        if (b === 'ribbed') for (const k of range(Math.max(4, Math.round(H / 3)))) {
          const n = Math.max(4, Math.round(H / 3));
          const q = PROF.ribbed;
          const t = (k / (n - 1)) * (q.length - 1);
          const r = q[Math.floor(t)] + (q[Math.min(q.length - 1, Math.floor(t) + 1)] - q[Math.floor(t)]) * (t % 1);
          out.push(P('lathe', 0, 0, (H / n) * k, bw * r, bw * r, H / n + 0.25, detail, { prof: [0.86, 0.98, 1, 0.98, 0.86] }));
        } else out.push(P('lathe', 0, 0, 0, bw, bw, H, detail, { prof: PROF[b] }));
      }
      out.push(P('cyl', 0, 0, Math.min(H, bh) - 0.5, 1.5, 1.5, neck + sh * 0.3, 'ottone'), ...shade(kind, 0, 0, h - sh, S, sh, body, b === 'stem' ? detail : body));
      return out;
    },
  },
  pendant: {
    mats: { body: 'metallo-nero', detail: 'metallo-nero' },
    pick: PICK,
    opts: [
      { k: 'shade', label: 'Paralume', of: { bell: 'Campana', dome: 'Cupola', cone: 'Conico', drum: 'Cilindro', globe: 'Sfera', paper: 'Carta' }, def: 'bell' },
      { k: 'n', label: 'Quante lampade in fila', count: (m) => [1, Math.max(1, Math.min(6, Math.floor(m.w / Math.min(22, m.d))))], def: 1 },
    ],
    styles: { scandinavo: { shade: 'paper' }, classico: { shade: 'drum' }, industriale: { shade: 'dome' }, naturale: { shade: 'dome' }, scuro: { shade: 'globe' } },
    make: ({ w, d, h, o, body, detail }) => {
      const n = Number(o.n);
      const kind = String(o.shade);
      const dia = n > 1 ? Math.min(d, (w / n) * 0.9) : Math.min(w, d);
      const sh = shadeH(kind, dia, h * 0.6);
      const xs = spread(n, -w / 2 + dia / 2, w / 2 - dia / 2);
      const out: Piece[] = n > 1 ? [board(0, 0, h - 3, Math.max(20, w - dia * 0.6), 5, 3, detail, 0.6)] : [P('lathe', 0, 0, h - 3.2, 12, 12, 3.2, detail, { prof: [0.35, 0.9, 1, 1] })];
      for (const x of xs) out.push(P('cyl', x, 0, sh * 0.9, 0.55, 0.55, h - sh * 0.9 - 2, 'plastica-nera'), P('lathe', x, 0, sh - 0.6, dia * 0.12 + 2, dia * 0.12 + 2, 4, detail, { prof: [1, 1, 0.8, 0.3] }), ...shade(kind, x, 0, 0, dia, sh, body, detail));
      if (d > dia + 1 && n === 1) out[0].w = out[0].d = 12;
      return out;
    },
  },
  'ceiling-lamp': {
    mats: { body: 'opale', detail: 'metallo-bianco' },
    pick: { body: ['Diffusore', SHADE_MATS], detail: ['Struttura', METALS] },
    opts: [{ k: 'shade', label: 'Forma', of: { disc: 'Disco', dome: 'Calotta', drum: 'Tamburo', ring: 'Anello', spots: 'Tre luci' }, def: 'disc' }],
    styles: { classico: { shade: 'dome' }, naturale: { shade: 'drum' }, industriale: { shade: 'spots' }, scuro: { shade: 'ring' }, scandinavo: { shade: 'drum' } },
    make: ({ w, d, h, o, body, detail }) => {
      const S = Math.min(w, d);
      switch (o.shade) {
        case 'dome':
          return [P('lathe', 0, 0, 0, w * 0.96, d * 0.96, h * 0.82, body, { prof: [0.08, 0.5, 0.74, 0.88, 0.96, 1] }), P('lathe', 0, 0, h * 0.72, w, d, h * 0.28, detail, { prof: [0.98, 1, 1, 0.96] })];
        case 'drum':
          return [P('lathe', 0, 0, 0.3, w, d, h - 1.3, body, { prof: [1, 1, 1], hollow: true }), P('cyl', 0, 0, 0.9, S * 0.985, S * 0.985, 0.6, 'opale'), hoop(0, 0, 0, w, d, 0.6, detail), P('cyl', 0, 0, h - 1, S * 0.6, S * 0.6, 1, detail)];
        case 'ring':
          return [P('tube', 0, 0, 0, w, d, h * 0.45, detail, { r: h * 0.225, rc: 2, closed: true, pts: circle(32) }), P('tube', 0, 0, -0.15, w - h * 0.2, d - h * 0.2, h * 0.24, 'led', { r: h * 0.12, rc: 2, closed: true, pts: circle(32), extra: true }), ...range(3).map((k) => rod([Math.cos(k * 2.094) * (w / 2 - h * 0.23), Math.sin(k * 2.094) * (d / 2 - h * 0.23), h * 0.3], [Math.cos(k * 2.094) * 5, Math.sin(k * 2.094) * 5, h - 1.5], 0.5, detail)), P('cyl', 0, 0, h - 2, 13, 13, 2, detail)];
        case 'spots':
          return [P('cyl', 0, 0, h - 2, S, S, 2, detail), ...range(3).flatMap((k) => {
            const a = k * 2.094 + 0.5;
            const [x, y] = [Math.cos(a) * S * 0.28, Math.sin(a) * S * 0.28];
            return [P('cyl', x, y, 0.3, S * 0.24, S * 0.24, h - 2.2, detail), P('cyl', x, y, 0, S * 0.2, S * 0.2, 0.5, 'led')];
          })];
        default:
          return [P('lathe', 0, 0, 0, w * 0.965, d * 0.965, h * 0.5, body, { prof: [0.9, 0.985, 1, 1] }), P('lathe', 0, 0, h * 0.34, w, d, h * 0.5, detail, { prof: [0.99, 1, 1, 0.97] }), P('cyl', 0, 0, h * 0.8, S * 0.7, S * 0.7, h * 0.2, detail)];
      }
    },
  },
  'spot-track': {
    mats: { body: 'metallo-nero', detail: 'metallo-nero' },
    pick: { body: ['Faretti', METALS], detail: ['Binario', METALS] },
    opts: [
      { k: 'n', label: 'Faretti', count: (m) => [1, clamp(Math.floor(m.w / 18), 1, 10)], def: (m) => clamp(Math.round(m.w / 40), 1, 10) },
      { k: 'head', label: 'Forma', of: { tube: 'Cilindro', cone: 'Cono', globe: 'Sfera' }, def: 'tube' },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const r = Math.min(d, 8);
      return [
        P('rbox', 0, 0, h - 2.6, w, d * 0.55, 2.6, detail, { r: 0.4 }),
        P('box', 0, 0, h - 2.75, w - 3, d * 0.18, 0.4, 'plastica-nera'),
        ...spread(Number(o.n), -w * 0.5 + Math.min(14, w * 0.2), w * 0.5 - Math.min(14, w * 0.2)).flatMap((x) => {
          const H = h - 6.5;
          const head: Piece[] = o.head === 'globe' ? [P('lathe', x, 0, 0, r, r, r, 'opale', { prof: range(11).map((i) => Math.max(0.1, Math.sin((i / 10) * Math.PI))) })] : [P('lathe', x, 0, 0, r, r, H, body, { prof: o.head === 'cone' ? [1, 0.9, 0.72, 0.5, 0.42] : [1, 1, 1, 0.94], hollow: true }), P('cyl', x, 0, 1, r * 0.8, r * 0.8, 0.6, 'led')];
          return [rod([x, 0, (o.head === 'globe' ? r : H) - 0.6], [x, 0, h - 2.4], 1.1, detail), P('rbox', x, 0, h - 4, 5, d * 0.4, 1.6, detail, { r: 0.4 }), ...head];
        }),
        P('box', 0, 0, h - 0.2, 4, d, 0.2, detail),
      ];
    },
  },
  'wall-lamp': {
    mats: { body: 'tessuto-beige', detail: 'metallo-nero' },
    pick: PICK,
    opts: [{ k: 'shade', label: 'Modello', of: { cone: 'Paralume', updown: 'Su e giù', globe: 'Sfera', swing: 'Orientabile', half: 'Mezzaluna' }, def: 'cone' }],
    styles: { scandinavo: { shade: 'globe' }, industriale: { shade: 'swing' }, scuro: { shade: 'updown' }, naturale: { shade: 'half' } },
    make: ({ w, d, h, o, body, detail }) => {
      const yb = -d / 2;
      const back = (z: number, dia: number) => dial(0, yb + 0.8, z - dia / 2, dia, 1.6, detail);
      switch (o.shade) {
        case 'updown': {
          const r = Math.min(w * 0.6, d - 2.5);
          return [plate(0, yb + 0.6, h * 0.25, w * 0.6, 1.2, h * 0.5, detail, 1), rod([0, yb + 1, h / 2], [0, d / 2 - r / 2, h / 2], 2, detail), P('lathe', 0, d / 2 - r / 2, 0, r, r, h, detail, { prof: [1, 1, 1], hollow: true }), P('cyl', 0, d / 2 - r / 2, h * 0.12, r * 0.86, r * 0.86, h * 0.76, detail), P('cyl', 0, d / 2 - r / 2, h * 0.1, r * 0.8, r * 0.8, h * 0.8, 'led')];
        }
        case 'globe': {
          const g = Math.min(w, d - 3, h * 0.72);
          return [back(h * 0.2, Math.min(10, h * 0.4)), rod([0, yb + 1, h * 0.2], [0, d / 2 - g / 2, h * 0.2], 1.3, detail), P('lathe', 0, d / 2 - g / 2, h * 0.2, g * 0.45, g * 0.45, h - g - h * 0.2 + 2, detail, { prof: [0.3, 0.9, 1, 1] }), ...shade('globe', 0, d / 2 - g / 2, h - g, g, g, body, detail).slice(0, 1)];
        }
        case 'swing': {
          const s = Math.min(w, d * 0.62);
          const sh = Math.min(h * 0.5, s * 0.6);
          return [plate(0, yb + 0.8, h * 0.3, 7, 1.6, h * 0.7, detail, 3.4), rod([0, yb + 1, h * 0.75], [0, d / 2 - s / 2, h * 0.9], 1.1, detail), rod([0, d / 2 - s / 2, h * 0.9], [0, d / 2 - s / 2, sh], 1.1, detail), ...shade('dome', 0, d / 2 - s / 2, 0, s, sh, body, detail)];
        }
        case 'half':
          return [P('loft', 0, 0, 0, w, d, h, body, { rings: [[0, 0.12, 0.2, -0.75, 2, 8], [0.05, 0.45, 0.62, -0.38, 2, 8], [0.3, 0.82, 0.86, -0.14, 2, 8], [0.62, 0.97, 0.98, -0.02, 2, 8], [1, 1, 1, 0, 2, 8], [1, 0.93, 0.92, -0.02, 2, 8], [0.8, 0.86, 0.85, -0.04, 2, 8]] }), P('box', 0, -d * 0.08, h * 0.78, w * 0.7, d * 0.5, h * 0.06, 'led')];
        default: {
          const s = Math.min(w, d - 2);
          const sh = Math.min(h * 0.72, s);
          return [plate(0, yb + 0.7, 0, 7, 1.4, h * 0.62, detail, 3.4), pipe([[0, yb + 1, h * 0.3], [0, d / 2 - s / 2, h * 0.16], [0, d / 2 - s / 2, h - sh * 0.6]], 1.2, detail, 3), ...shade('cone', 0, d / 2 - s / 2, h - sh, w, sh, body, body, s)];
        }
      }
    },
  },
};
