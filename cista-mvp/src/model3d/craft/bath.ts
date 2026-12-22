import type { Piece } from '../build';
import type { Ring } from '../shapes';
import type { MaterialKey } from '../spec';
import { board, clamp, CORNERS, dial, legs4, P, pipe, plate, range, rod, spread, WOODS, type Crafts } from './kit';

/** Bagno: sanitari a sezioni (ceramica vera, senza scatole), lavabi, vasche e docce con rubinetteria a scelta. */
const TAPS: MaterialKey[] = ['metallo-cromo', 'metallo-nero', 'ottone', 'inox'];
const CERAMIC: MaterialKey[] = ['ceramica', 'smalto', 'plastica-nera'];
const BIDET_TAP = { detail: ['Rubinetteria', TAPS] as [string, MaterialKey[]] };

/** miscelatore da appoggio: corpo, canna ad arco e leva */
export function tap(x: number, y: number, z: number, h: number, reach: number, mat: MaterialKey, tall = false): Piece[] {
  const t = 1.9;
  return [
    P('cyl', x, y, z, 4.6, 4.6, 0.8, mat),
    tall
      ? pipe([[x, y, z], [x, y, z + h - 1], [x, y + reach, z + h - 1], [x, y + reach, z + h * 0.72]], t, mat, 5)
      : pipe([[x, y, z], [x, y, z + h - 1], [x, y + reach, z + h - 2.4]], t + 0.5, mat, 1.6),
    rod([x, y, z + h * (tall ? 0.35 : 0.98)], tall ? [x + 5, y, z + h * 0.42] : [x, y - 2.4, z + h + 1.6], 0.9, mat, { extra: true }),
  ];
}

/** vaso visto di lato: fondo dritto contro il muro, davanti tondo o squadrato; hollow = catino (bidet) */
function bowl(c: { w: number; y0: number; y1: number; top: number; hung: boolean; sq: boolean; hollow: boolean; mat: MaterialKey }): Piece {
  const d = c.y1 - c.y0;
  const f = c.sq ? 4 : 2.2;
  const z0 = c.hung ? c.top * 0.28 : 0;
  const H = c.top - z0;
  // semiprofondità e centro: il retro resta fermo contro il muro
  const r = (z: number, rx: number, ry: number, fr = f): Ring => [z, rx, ry, -(1 - ry), fr, 7];
  const outer: Ring[] = c.hung
    ? [r(0, 0.42, 0.5), r(0.03, 0.56, 0.62), r(0.18, 0.72, 0.76), r(0.42, 0.88, 0.9), r(0.7, 0.98, 0.985), r(0.92, 1, 1), r(0.985, 0.995, 0.995)]
    : [r(0, 0.66, 0.74, 3), r(0.03, 0.68, 0.755, 3), r(0.3, 0.68, 0.76, 3), r(0.52, 0.76, 0.82), r(0.7, 0.9, 0.92), r(0.84, 0.985, 0.985), r(0.94, 1, 1), r(0.985, 0.995, 0.995)];
  const rim: Ring[] = c.hollow
    ? [[1, 0.97, 0.975, -0.02, f, 7], [1, 0.8, 0.7, 0.14, f, 3], [0.94, 0.76, 0.66, 0.14, f, 3], [0.7, 0.62, 0.54, 0.14, 2.2, 2.6], [0.52, 0.34, 0.3, 0.1, 2, 2], [0.5, 0.08, 0.06, 0.08, 2, 2]]
    : [[1, 0.97, 0.975, -0.02, f, 7]];
  return P('loft', 0, (c.y0 + c.y1) / 2, z0, c.w, d, H, c.mat, { rings: [...outer, ...rim] });
}

const wc = ({ w, d, h, o, body, front, detail }: Parameters<NonNullable<Crafts['toilet']>['make']>[0]): Piece[] => {
  const mono = o.model === 'tank';
  const top = Math.min(41, h * 0.55);
  const td = mono ? clamp(d * 0.27, 13, 19) : 9;
  const y0 = -d / 2 + (mono ? td * 0.55 : td);
  const sq = o.form === 'square';
  const seatD = d / 2 - (-d / 2 + td) - 0.5;
  const sy = d / 2 - seatD / 2 - 0.4;
  const f = sq ? 4 : 2.2;
  const lid = (z: number, t: number, s: number): Piece => P('loft', 0, sy, z, w * s, seatD * s, t, front, { rings: [[0, 0.975, 0.98, 0, f, 5], [0.2, 1, 1, 0, f, 5], [0.75, 1, 1, 0, f, 5], [1, 0.965, 0.975, 0, f, 5]] });
  const out: Piece[] = [bowl({ w: w * 0.97, y0, y1: d / 2 - 0.6, top, hung: !mono && o.model === 'hung', sq, hollow: false, mat: body }), lid(top + 0.1, 1.9, 1), lid(top + 2.2, 1.6, 0.985)];
  for (const s of [-1, 1]) out.push(P('cyl', s * w * 0.2, -d / 2 + td + 1.6, top + 0.6, 3, 3, 3, 'metallo-cromo', { extra: false }));
  if (mono) {
    out.push(P('loft', 0, -d / 2 + td / 2, top - 1, w * 0.94, td, h - top - 2.2, body, { rings: [[0, 0.88, 0.94, 0, 6, 8], [0.06, 0.93, 0.98, 0, 6, 8], [0.9, 1, 1, 0, 6, 8], [1, 1, 1, 0, 6, 8]] }));
    out.push(P('slab', 0, -d / 2 + td / 2, h - 3.4, w * 0.97, td, 3, body, { rc: 3, r: 0.9 }), P('cyl', 0, -d / 2 + td / 2, h - 0.6, 6, 6, 0.6, detail));
  } else {
    // modulo a parete con la cassetta dentro: pannello sottile da terra e placca di comando
    out.push(plate(0, -d / 2 + td / 2, 0, Math.max(w, 1), td, h, 'laminato-bianco', 0.8), plate(0, -d / 2 + td + 0.35, h - 20, 22, 0.8, 13, detail, 1.2), dial(-4.2, -d / 2 + td + 0.8, h - 17.4, 7.6, 0.6, detail), dial(5, -d / 2 + td + 0.8, h - 16, 5, 0.6, detail));
  }
  return out;
};

export const BATH: Crafts = {
  toilet: {
    mats: { body: 'ceramica', front: 'ceramica', detail: 'metallo-cromo' },
    pick: { body: ['Ceramica', CERAMIC], front: ['Copriwater', [...CERAMIC, 'rovere-chiaro', 'noce']], detail: ['Placca e cerniere', TAPS] },
    opts: [
      { k: 'model', label: 'Tipo', of: { hung: 'Sospeso', floor: 'A terra', tank: 'Con cassetta' }, def: 'hung' },
      { k: 'form', label: 'Forma', of: { round: 'Tonda', square: 'Squadrata' }, def: 'round' },
    ],
    make: wc,
  },
  bidet: {
    mats: { body: 'ceramica', detail: 'metallo-cromo' },
    pick: { body: ['Ceramica', CERAMIC], ...BIDET_TAP },
    opts: [
      { k: 'model', label: 'Tipo', of: { hung: 'Sospeso', floor: 'A terra' }, def: 'hung' },
      { k: 'form', label: 'Forma', of: { round: 'Tonda', square: 'Squadrata' }, def: 'round' },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const hung = o.model === 'hung';
      return [
        bowl({ w, y0: -d / 2, y1: d / 2, top: h, hung, sq: o.form === 'square', hollow: true, mat: body }),
        ...(hung ? [P('cyl', 0, -d / 2 + 5, 0, 5, 5, h * 0.4, 'metallo-cromo')] : []),
        ...tap(0, -d / 2 + 7, h, 10, 10, detail).map((p) => ({ ...p, extra: true })),
        P('cyl', 0, d * 0.05, h * (hung ? 0.665 : 0.505), 4.5, 4.5, 0.6, detail),
      ];
    },
  },
  vanity: {
    mats: { body: 'noce', front: 'ceramica', detail: 'metallo-nero' },
    pick: { body: ['Mobile', [...WOODS, 'smalto']], front: ['Piano', ['ceramica', 'marmo', 'pietra', 'rovere-chiaro', 'noce', 'cemento']], detail: ['Rubinetti e maniglie', ['metallo-nero', ...TAPS.filter((k) => k !== 'metallo-nero')]] },
    opts: [
      { k: 'basin', label: 'Lavabo', of: { inset: 'Integrato', bowl: 'D’appoggio', square: 'D’appoggio squadrato' }, def: 'inset' },
      { k: 'n', label: 'Quanti lavabi', count: (m) => [1, m.w >= 110 ? 2 : 1], def: (m) => (m.w >= 140 ? 2 : 1) },
      { k: 'rows', label: 'File di cassetti', count: [1, 3], def: 2 },
      { k: 'open', label: 'Ripiano aperto in basso', on: false },
      { k: 'handle', label: 'Maniglie', of: { groove: 'Gola', bar: 'Barra', knob: 'Pomolo' }, def: 'bar' },
      { k: 'legs', label: 'Base', of: { taper: 'Conici', metal: 'Telaio', plinth: 'Zoccolo' }, def: 'taper' },
    ],
    styles: { classico: { basin: 'inset', handle: 'knob' }, scandinavo: { basin: 'bowl', handle: 'groove' }, industriale: { basin: 'square', legs: 'metal', open: true }, naturale: { basin: 'bowl', open: true, handle: 'groove' }, scuro: { basin: 'square', handle: 'groove' } },
    make: ({ w, d, h, o, body, front, detail }) => {
      const n = Number(o.n);
      const over = o.basin !== 'inset';
      const tapH = over ? 0 : 15;
      const bh = over ? Math.min(13, h * 0.15) : 0;
      const topZ = h - (over ? bh : tapH) - 3;
      const legH = o.legs === 'plinth' ? 8 : Math.min(26, topZ * 0.34);
      const D = d - 2.4;
      const out: Piece[] = [];
      if (o.legs === 'plinth') out.push(P('box', 0, -2, 0, w - 4, D - 8, legH, 'plastica-nera'));
      else if (o.legs === 'metal') {
        const y1 = d / 2 - 4;
        for (const s of [-1, 1]) out.push(P('tube', s * (w / 2 - 2.4), -0.6, 0, 2, d - 5, topZ, detail, { r: 1, rc: 1.5, closed: true, pts: [[0, -0.5, -0.5], [0, -0.5, 0.5], [0, 0.5, 0.5], [0, 0.5, -0.5]] }));
        out.push(rod([-w / 2 + 2, y1 - 2, legH * 0.4], [w / 2 - 2, y1 - 2, legH * 0.4], 1.6, detail));
      } else out.push(...legs4(w, d - 3, legH, 'taper', detail, 1.5, 1));
      const cw = w - (o.legs === 'metal' ? 6 : 1.6);
      const shelf = o.open && Number(o.rows) < 3 ? Math.min(22, (topZ - legH) * 0.36) : 0;
      const z0 = legH + shelf;
      const H = topZ - z0;
      if (shelf) {
        out.push(board(0, -1, legH, cw, D - 2, 2, body), ...[-1, 1].map((s) => P('box', s * (cw / 2 - 1), -1, legH + 2, 2, D - 2, shelf - 2, body, { grain: 'z' })));
        // asciugamani arrotolati
        for (const [k, x] of spread(Math.min(4, Math.floor(cw / 20)), -cw * 0.3, cw * 0.18).entries()) out.push(P('cyl', x, 2, legH + 2, 12, 26, 12, 'spugna', { axis: 'y', tint: k % 2 ? '#c9b79f' : undefined }));
      }
      out.push(P('box', 0, -1, z0, cw, D - 2, H, body, { grain: 'x' }));
      const cols = Math.max(1, Math.round(cw / 75));
      const rows = Number(o.rows);
      const fw = cw / cols;
      const gap = o.handle === 'groove' ? 2 : 0.35;
      const fh = H / rows;
      for (const c of range(cols)) for (const r of range(rows)) {
        const x = -cw / 2 + fw * (c + 0.5);
        const z = z0 + fh * r;
        out.push(P('box', x, d / 2 - 2.4, z + 0.2, fw - 0.4, 2, fh - gap - 0.2, body, { grain: 'x' }));
        if (o.handle === 'groove') out.push(P('box', x, d / 2 - 3, z + fh - gap, fw - 0.4, 1, gap - 0.1, 'plastica-nera'));
        else if (o.handle === 'knob') out.push(P('lathe', x, d / 2 - 0.7, z + fh * 0.62, 2.6, 2, 2.6, detail, { prof: [0.4, 0.9, 1, 0.9, 0.4] }));
        else out.push(P('rbox', x, d / 2 - 0.2, z + fh - 6, Math.min(24, fw * 0.4), 0.9, 1, detail, { r: 0.3 }), ...[-1, 1].map((s) => P('box', x + s * Math.min(10, fw * 0.16), d / 2 - 0.9, z + fh - 5.8, 0.8, 1.6, 0.6, detail)));
      }
      const xs = spread(n, -w / 2 + w / (2 * n), w / 2 - w / (2 * n));
      if (!over) {
        // piano con le conche: la lastra gira attorno ai catini
        const bw = Math.min(56, (w / n) * 0.72);
        const bd = d * 0.6;
        const cy = d * 0.06;
        out.push(P('slab', 0, 0, topZ, w, d, 3, front, { rc: 1, r: 0.6 }));
        for (const x of xs) out.push(P('loft', x, cy, topZ + 2.4, bw, bd, 1.8, front, { rings: [[0, 1, 1, 0, 5], [0.9, 0.985, 0.98, 0, 5], [1, 0.96, 0.95, 0, 5], [0.95, 0.93, 0.91, 0, 5], [0.5, 0.86, 0.82, 0, 4.5], [0.2, 0.6, 0.55, 0, 3], [0.16, 0.1, 0.1, 0, 2]] }), P('cyl', x, cy, topZ + 3.4, 4, 4, 0.5, detail), ...tap(x, -d / 2 + 6.5, topZ + 3, tapH, 12, detail).map((p, i) => ({ ...p, extra: i === 2 })));
      } else {
        out.push(P('slab', 0, 0, topZ, w, d, 3, front, { rc: 1, r: 0.5 }));
        const bw = Math.min(44, (w / n) * 0.7);
        const bd = Math.min(d - 13, 38);
        const e = o.basin === 'square' ? 7 : 2;
        const rx = o.basin === 'square' ? bw : Math.min(bw, bd * 1.15);
        for (const x of xs) out.push(P('loft', x, d / 2 - bd / 2 - 2.5, topZ + 3, rx, bd, bh, 'ceramica', { rings: [[0, 0.62, 0.62, 0, e], [0.04, 0.7, 0.7, 0, e], [0.4, 0.9, 0.9, 0, e], [0.96, 1, 1, 0, e], [1, 0.985, 0.985, 0, e], [0.98, 0.955, 0.95, 0, e], [0.45, 0.84, 0.82, 0, e], [0.2, 0.55, 0.52, 0, e], [0.17, 0.1, 0.1, 0, 2]] }), P('cyl', x, d / 2 - bd / 2 - 2.5, topZ + 3 + bh * 0.18, 4, 4, 0.5, detail), ...tap(x, -d / 2 + 5, topZ + 3, 27, 13, detail, true).map((p) => ({ ...p, extra: true })));
      }
      return out;
    },
  },
  bathtub: {
    mats: { body: 'ceramica', front: 'laminato-bianco', detail: 'metallo-cromo' },
    pick: { body: ['Vasca', CERAMIC], front: (o) => (o.model === 'panel' ? ['Pannello', ['laminato-bianco', 'ceramica', 'marmo', 'pietra', 'rovere-chiaro', 'noce', 'teak']] : null), detail: ['Rubinetteria', TAPS] },
    opts: [
      { k: 'model', label: 'Tipo', of: { panel: 'Con pannelli', oval: 'Centro stanza', claw: 'Con i piedini' }, def: 'panel' },
      { k: 'tap', label: 'Rubinetto', of: { deck: 'Sul bordo', floor: 'A colonna', none: 'Senza' }, def: 'deck' },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const out: Piece[] = [];
      const inner = (e: number): Ring[] => [[1, 0.955, 0.91, 0, e], [0.97, 0.935, 0.875, 0, e], [0.6, 0.88, 0.8, 0, e], [0.32, 0.8, 0.68, 0, e], [0.24, 0.62, 0.48, 0, 3], [0.23, 0.08, 0.1, 0, 2]];
      if (o.model === 'panel') {
        out.push(P('box', 0, 0, 0, w - 1.4, d - 1.4, h - 4, front, { grain: 'x' }), P('box', 0, 0, 0, w - 0.9, d - 0.9, 5, 'plastica-nera'));
        out[0].z = 5;
        out[0].h = h - 9;
        out.push(P('loft', 0, 0, h - 4, w, d, 4, body, { rings: [[0, 1, 1, 0, 26], [0.85, 1, 1, 0, 26], [1, 0.99, 0.985, 0, 26], [1, 0.9, 0.8, 0, 5], [0.9, 0.885, 0.77, 0, 5], [0.02, 0.86, 0.73, 0, 5], [0.0, 0.06, 0.08, 0, 2]] }));
        // il catino scende dentro il pannello: scuro e curvo, si vede dall'alto
        out[2].h = 4;
        out.push(P('cyl', w * 0.36, 0, h - 3.9, 5, 5, 0.4, detail));
      } else {
        const claw = o.model === 'claw';
        const z0 = claw ? h * 0.2 : 0;
        const e = 2.5;
        out.push(P('loft', 0, 0, z0, w, d, h - z0, body, { rings: [[0, claw ? 0.5 : 0.74, claw ? 0.42 : 0.72, 0, e], [0.03, claw ? 0.62 : 0.76, claw ? 0.56 : 0.745, 0, e], [0.25, claw ? 0.84 : 0.8, 0.82, 0, e], [0.6, 0.92, 0.91, 0, e], [0.93, 0.975, 0.96, 0, e], [0.955, 1, 1, 0, e], [0.985, 1, 1, 0, e], ...inner(e)] }));
        out.push(P('cyl', w * 0.3, 0, z0 + (h - z0) * 0.235, 5, 5, 0.6, detail));
        if (claw) for (const [x, y] of CORNERS) out.push(P('strut', x * w * 0.33, y * d * 0.27, 0, 7, 7, z0 + 7, detail, { r: 2.2, taper: 1.6, lean: [-x * 0.01, -y * 0.01] }), P('lathe', x * w * 0.33, y * d * 0.27, 0, 7, 7, 4, detail, { prof: [0.7, 1, 0.95, 0.6] }));
      }
      if (o.tap === 'deck') out.push(...tap(-w / 2 + (o.model === 'panel' ? 5 : 6), 0, h, 16, 0.01, detail).slice(0, 1), pipe([[-w / 2 + 5, 0, h], [-w / 2 + 5, 0, h + 15], [-w / 2 + 20, 0, h + 13]], 2.4, detail, 3), ...[-1, 1].map((s) => P('lathe', -w / 2 + 5, s * 11, h - 0.4, 4.6, 4.6, 6, detail, { prof: [1, 0.6, 0.5, 0.9, 0.9, 0.6] })));
      if (o.tap === 'floor') out.push(pipe([[w * 0.12, -d / 2 - 5, 0], [w * 0.12, -d / 2 - 5, h + 34], [w * 0.12, -d / 2 + 14, h + 34], [w * 0.12, -d / 2 + 14, h + 28]], 2.6, detail, 6), P('cyl', w * 0.12, -d / 2 - 5, 0, 12, 12, 1.2, detail), rod([w * 0.12 + 1, -d / 2 - 5, h + 16], [w * 0.12 + 8, -d / 2 - 5, h + 16], 2, detail));
      return out.map((p, i) => (i > (o.model === 'panel' ? 3 : o.model === 'claw' ? 9 : 1) ? { ...p, extra: true } : p));
    },
  },
  shower: {
    mats: { body: 'ceramica', detail: 'metallo-cromo' },
    pick: { body: ['Piatto', ['ceramica', 'pietra', 'cemento', 'marmo', 'plastica-nera']], detail: ['Profili e rubinetti', TAPS] },
    opts: [
      { k: 'model', label: 'Chiusura', of: { corner: 'Ad angolo', niche: 'In nicchia', walkin: 'Walk-in' }, def: 'corner' },
      { k: 'side', label: 'Vetro laterale', of: { left: 'A sinistra', right: 'A destra' }, def: 'left', when: (o) => o.model !== 'niche' },
      { k: 'head', label: 'Soffione', of: { round: 'Tondo', square: 'Quadrato' }, def: 'round' },
      { k: 'frame', label: 'Vetri a riquadri', on: false },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const t = 3.5;
      const s = o.side === 'right' ? 1 : -1;
      const gh = h - t;
      const out: Piece[] = [P('slab', 0, 0, 0, w, d, t, body, { rc: 1, r: 0.6 }), P('slab', -s * w * 0.18, -d * 0.36, t - 0.2, Math.min(60, w * 0.5), 6, 0.45, detail, { rc: 0.6, r: 0.1 })];
      const grid = (x0: number, x1: number, y0: number, y1: number) => {
        // telaio della lastra: due montanti, due traversi, e i riquadri in stile officina
        const e = 1.6;
        const L = Math.hypot(x1 - x0, y1 - y0);
        const along = (q: number): [number, number] => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q];
        const horiz = Math.abs(x1 - x0) > Math.abs(y1 - y0);
        const bar = (z: number) => P('box', (x0 + x1) / 2, (y0 + y1) / 2, z, horiz ? L : e, horiz ? e : L, e, detail);
        out.push(P('box', (x0 + x1) / 2, (y0 + y1) / 2, t + 0.5, horiz ? L - 0.5 : 0.8, horiz ? 0.8 : L - 0.5, gh - 1, 'vetro'), bar(t - 0.1), bar(h - e));
        for (const q of o.frame ? [0, 0.5, 1] : [0, 1]) {
          const [x, y] = along(q);
          const k = q === 0.5 ? 0.9 : e;
          out.push(P('box', x - (horiz ? Math.sign(q - 0.5) * (k / 2) : 0), y - (horiz ? 0 : Math.sign(q - 0.5) * (k / 2)), t, k, k, gh, detail));
        }
        if (o.frame) for (const z of spread(4, t, h).slice(1, 3)) out.push(P('box', (x0 + x1) / 2, (y0 + y1) / 2, z, horiz ? L - 2 : 0.9, horiz ? 0.9 : L - 2, 0.9, detail));
      };
      const F = d / 2 - 0.9;
      const S = s * (w / 2 - 0.9);
      if (o.model !== 'walkin') {
        const split = -s * w * 0.06;
        grid(-w / 2 + (o.model === 'corner' && s < 0 ? 1.8 : 0.1), split - 0.4, F, F);
        grid(split + 0.4, w / 2 - (o.model === 'corner' && s > 0 ? 1.8 : 0.1), F, F);
        const hx = split - s * 6;
        for (const y of [F + 1.8, F - 1.8]) out.push(P('rbox', hx, y, t + gh * 0.44, 1.6, 1.2, 26, detail, { r: 0.4, extra: y > F }));
      }
      if (o.model !== 'niche') grid(S, S, -d / 2 + 0.1, d / 2 - 0.1);
      if (o.model === 'walkin') out.push(rod([S, d / 2 - 6, h - 1], [-S, -d / 2 + 1, h - 1], 1.2, detail));
      // colonna: miscelatore, saliscendi con doccetta e soffione
      const cx = -s * w * 0.05;
      const yb = -d / 2 + 2.2;
      const dia = Math.min(26, w * 0.32);
      const zh = h - 12;
      out.push(pipe([[cx, yb + 2, t + 92], [cx, yb + 2, zh + 5], [cx, yb + d * 0.36, zh + 5], [cx, yb + d * 0.36, zh]], 2, detail, 5));
      out.push(o.head === 'square' ? P('slab', cx, yb + d * 0.36, zh - 1, dia, dia, 1.2, detail, { rc: 1, r: 0.3 }) : P('lathe', cx, yb + d * 0.36, zh - 1, dia, dia, 2, detail, { prof: [0.96, 1, 0.8, 0.15] }));
      out.push(P('cyl', cx, yb + 2, t + 90, 28, 4.6, 4.6, detail, { axis: 'x' }), ...[-1, 1].map((k) => P('cyl', cx + k * 14, yb + 2, t + 89.6, 3, 5.4, 5.4, detail, { axis: 'x' })));
      out.push(rod([cx + 4, yb + 4, t + 132], [cx + 4, yb + 9, t + 146], 2, detail), dial(cx + 4, yb + 9, t + 142, 9, 2, detail), pipe([[cx + 4, yb + 4, t + 132], [cx + 9, yb + 5, t + 84], [cx + 2, yb + 4, t + 78], [cx, yb + 3, t + 90]], 0.9, detail, 12));
      return out;
    },
  },
  'drying-rack': {
    mats: { body: 'metallo-bianco', detail: 'plastica-nera' },
    pick: { body: ['Struttura', ['metallo-bianco', 'inox', 'metallo-nero', 'rovere-chiaro', 'frassino']] },
    opts: [
      { k: 'model', label: 'Tipo', of: { tower: 'A torre', wings: 'Con le ali', wood: 'A cavalletto' }, def: 'tower' },
      { k: 'full', label: 'Con il bucato steso', on: true },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const out: Piece[] = [];
      const wire = (x0: number, x1: number, y0: number, y1: number, z: number, z1 = z) => {
        // griglia di stesura: telaio e fili lungo la profondità
        const n = Math.max(5, Math.round(Math.abs(x1 - x0) / 7));
        const Z = (x: number) => z + ((z1 - z) * (x - x0)) / (x1 - x0);
        out.push(pipe([[x0, y0, z], [x1, y0, z1]], 1.4, body), pipe([[x0, y1, z], [x1, y1, z1]], 1.4, body));
        for (const x of spread(n, x0, x1)) out.push(rod([x, y0, Z(x)], [x, y1, Z(x)], x === x0 || x === x1 ? 1.4 : 0.5, body));
      };
      const cloth = (x: number, z: number, len: number, ww: number, tint: string) => out.push(P('sheet', x, 0, z - len, ww, 2.4, len, 'spugna', { yaw: 90, folds: 1.2, tint, seed: x + z, extra: true }));
      if (o.model === 'tower') {
        for (const [x, y] of CORNERS) out.push(rod([x * (w / 2 - 0.9), y * (d / 2 - 0.9), 4], [x * (w / 2 - 0.9), y * (d / 2 - 0.9), h - 0.9], 1.8, body), P('cyl', x * (w / 2 - 2), y * (d / 2 - 2.4), 0, 2.4, 4.6, 4.6, detail, { axis: 'x' }));
        const zs = [h * 0.32, h * 0.63, h - 0.9];
        for (const z of zs) wire(-w / 2 + 0.9, w / 2 - 0.9, -d / 2 + 0.9, d / 2 - 0.9, z);
        if (o.full) for (const [k, x] of [-0.3, -0.06, 0.22].entries()) cloth(x * w, zs[(k + 1) % 3] , h * 0.2, d * 0.7, ['#e9e4d8', '#9fb0b8', '#d9b9a0'][k]);
      } else if (o.model === 'wings') {
        const top = h * 0.72;
        const cw = w * 0.44;
        for (const y of [-1, 1]) for (const s of [-1, 1]) out.push(rod([s * w * 0.3, y * (d / 2 - 0.9), 0.8], [-s * cw * 0.5, y * (d / 2 - 0.9), top], 1.6, body));
        wire(-cw / 2, cw / 2, -d / 2 + 0.9, d / 2 - 0.9, top);
        wire(-w / 2 + 0.8, -cw / 2, -d / 2 + 0.9, d / 2 - 0.9, h - 0.8, top);
        wire(cw / 2, w / 2 - 0.8, -d / 2 + 0.9, d / 2 - 0.9, top, h - 0.8);
        for (const s of [-1, 1]) out.push(rod([s * w * 0.3, -d / 2 + 0.9, 0.8], [s * w * 0.3, d / 2 - 0.9, 0.8], 1.6, body));
        if (o.full) for (const [k, x] of [-0.12, 0.03, 0.16].entries()) cloth(x * w, top, Math.min(38, top * 0.55), d * (0.75 - k * 0.12), ['#e9e4d8', '#9fb0b8', '#d9b9a0'][k]);
      } else {
        // cavalletto in legno: due telai incrociati e tondini
        for (const x of [-1, 1]) for (const s of [-1, 1]) out.push(P('strut', x * (w / 2 - 1.5 - (s > 0 ? 2 : 0)), 0, 0, 2.4, d, h, body, { r: 1.1, taper: 1, lean: [0, s * (d - 2.4)] }));
        for (const z of [0.12, 0.32, 0.7, 0.84, 0.985]) for (const s of [-1, 1]) out.push(P('cyl', 0, s * (z - 0.5) * (d - 3), z * h - 1.2, w - 3, 1.6, 1.6, body, { axis: 'x' }));
        if (o.full) for (const [k, s] of [-1, 1].entries()) out.push(P('sheet', s * w * 0.12, s * (0.84 - 0.5) * (d - 3), h * 0.84 - 40, w * 0.5, 3, 40, 'spugna', { folds: 2.5, seed: k + 1, tint: k ? '#e9e4d8' : '#a9b7a4', extra: true }));
      }
      return out;
    },
  },
};
