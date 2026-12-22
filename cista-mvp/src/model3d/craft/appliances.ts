import type { Piece } from '../build';
import type { MaterialKey } from '../spec';
import { clamp, CORNERS, dial, P, pipe, plate, range, rod, spread, WOODS, type Crafts, type Ctx, type OptDef } from './kit';

/** Elettrodomestici, TV e scale. */
const BODY: MaterialKey[] = ['metallo-bianco', 'inox', 'metallo-antracite', 'metallo-nero', 'smalto'];
const FINISH: MaterialKey[] = [...BODY, ...WOODS.slice(0, 4), 'laminato-bianco'];

/** lavatrice e asciugatrice: scocca, plancia, oblò vero (cornice, vetro bombato, cestello scuro dietro) */
function drumMachine({ w, d, h, o, body }: Ctx, dry: boolean): Piece[] {
  const D = d - 2.2;
  const y = D / 2 - 1.1;
  const f = d / 2;
  const dark = body === 'metallo-nero' || body === 'metallo-antracite';
  const ring: MaterialKey = o.door === 'dark' ? 'plastica-nera' : o.door === 'white' ? body : 'metallo-cromo';
  const dia = Math.min(w * 0.66, h * 0.48);
  const cz = h * 0.43;
  const out: Piece[] = [
    P('rbox', 0, -1.1, 1.8, w, D, h - 1.8, body, { r: 1.1 }),
    P('box', 0, y - 0.02, h - 14.6, w - 1.6, 0.3, 0.35, 'fessura'),
    P('box', 0, y - 0.02, h * 0.105, w - 1.6, 0.3, 0.35, 'fessura'),
    ...CORNERS.map(([a, b]) => P('cyl', a * (w / 2 - 6), b * (d / 2 - 7), 0, 5, 5, 2.2, 'plastica-nera')),
    // oblò
    P('loft', 0, y + 1.1, cz - dia / 2, dia, 2.2, dia, ring, { rings: [[0, 0.02, 1, 0, 2], [0.01, 0.12, 1, 0, 2]] }),
  ];
  out.pop();
  out.push(
    dial(0, y + 0.9, cz - dia / 2, dia, 1.8, ring),
    dial(0, y + 1.5, cz - dia * 0.455, dia * 0.91, 1.2, ring === 'plastica-nera' ? 'metallo-antracite' : ring),
    dial(0, y + 1.75, cz - dia * 0.375, dia * 0.75, 1.1, 'schermo'),
    P('lathe', 0, y + 1.6, cz - dia * 0.375, dia * 0.75, 1.4, dia * 0.75, 'schermo', { prof: range(13).map((k) => Math.max(0.05, Math.sin((k / 12) * Math.PI))) }),
    P('rbox', dia * 0.4, y + 2, cz - 6, 2.2, 1.4, 12, ring, { r: 0.6 }),
  );
  // plancia: cassetto, display e manopola
  if (o.panel === 'dark') out.push(plate(0, y + 0.25, h - 13.6, w - 1.4, 0.7, 12, 'plastica-nera', 0.6));
  if (!dry) out.push(plate(-w * 0.3, y + 0.55, h - 12.2, w * 0.3, 0.9, 9.4, o.panel === 'dark' ? 'plastica-nera' : body, 0.7), P('box', -w * 0.3, y + 0.95, h - 11.4, w * 0.16, 0.3, 1.2, 'fessura'));
  else out.push(plate(-w * 0.3, y + 0.4, h * 0.02 + 2, w * 0.24, 0.6, 5, body, 0.4));
  out.push(plate(w * 0.29, y + 0.6, h - 10.6, w * 0.26, 0.6, 5, 'schermo', 0.5), P('box', w * 0.26, y + 0.95, h - 8.6, w * 0.09, 0.12, 1.3, 'led'));
  for (const x of spread(3, w * 0.2, w * 0.38)) out.push(dial(x, y + 0.95, h - 12.4, 1.1, 0.3, o.panel === 'dark' ? 'inox' : 'fessura'));
  out.push(dial(w * 0.02, y + 1.2, h - 11.4, 7, 2.2, dark || o.panel === 'dark' ? 'inox' : 'metallo-cromo'), P('box', w * 0.02, y + 2.35, h - 7.2, 0.5, 0.2, 2.2, 'plastica-nera'));
  const reach = Math.max(...out.map((p) => p.y + p.d / 2));
  return out.map((p) => (p.y > y ? { ...p, y: p.y + (f - reach) * ((p.y - y) / Math.max(0.1, reach - y)) } : p));
}
const DRUM_OPTS: OptDef[] = [
  { k: 'panel', label: 'Plancia', of: { light: 'Chiara', dark: 'Scura' }, def: 'light' },
  { k: 'door', label: 'Oblò', of: { chrome: 'Cromato', dark: 'Nero', white: 'Come la scocca' }, def: 'chrome' },
];

/** ante a battente con maniglia: x0…x1, z0…z1 sul filo anteriore */
function door(x0: number, x1: number, z0: number, z1: number, f: number, mat: MaterialKey, handle: string, hinge: 'l' | 'r', hm: MaterialKey, at: 'top' | 'bottom'): Piece[] {
  const w = x1 - x0;
  const y = f - (handle === 'bar' ? 4 : 0.8);
  const out: Piece[] = [P('rbox', (x0 + x1) / 2, y - 1.4, z0 + 0.25, w - 0.4, 2.8, z1 - z0 - 0.5, mat, { r: 0.7 })];
  const hx = hinge === 'l' ? x1 - 4.2 : x0 + 4.2;
  const len = Math.min(48, (z1 - z0) * 0.62);
  const hz = at === 'top' ? z1 - len - 5 : z0 + 5;
  if (handle === 'bar') out.push(rod([hx, f - 0.8, hz], [hx, f - 0.8, hz + len], 1.6, hm), ...[0.1, 0.9].map((q) => rod([hx, y - 0.2, hz + len * q], [hx, f - 0.8, hz + len * q], 1.2, hm)));
  else if (handle === 'retro') out.push(P('rbox', hinge === 'l' ? x1 - 9 : x0 + 9, f - 0.4, at === 'top' ? z1 - 12 : z0 + 9, 13, 2.4, 2.6, hm, { r: 1 }));
  else out.push(P('box', hinge === 'l' ? x1 - 0.7 : x0 + 0.7, y - 0.6, hz, 1.5, 1.7, len, 'plastica-nera'));
  return out;
}

export const APPLIANCES: Crafts = {
  'washing-machine': { mats: { body: 'metallo-bianco' }, pick: { body: ['Colore', BODY] }, opts: DRUM_OPTS, make: (c) => drumMachine(c, false) },
  dryer: { mats: { body: 'metallo-bianco' }, pick: { body: ['Colore', BODY] }, opts: [{ ...DRUM_OPTS[0], def: 'dark' } as OptDef, DRUM_OPTS[1]], make: (c) => drumMachine(c, true) },
  fridge: {
    mats: { body: 'inox', detail: 'metallo-cromo' },
    pick: { body: ['Finitura', FINISH], detail: (o) => (o.handle === 'groove' ? null : ['Maniglie', ['metallo-cromo', 'metallo-nero', 'inox', 'ottone']]) },
    opts: [
      { k: 'model', label: 'Tipo', of: { combi: 'Combinato', single: 'Monoporta', side: 'Due ante', french: 'Francese', retro: 'Bombato' }, def: 'combi' },
      { k: 'handle', label: 'Maniglie', of: { groove: 'Integrate', bar: 'A barra' }, def: 'groove', when: (o) => o.model !== 'retro' },
      { k: 'hinge', label: 'Apertura', of: { l: 'Verso sinistra', r: 'Verso destra' }, def: 'r', when: (o) => ['combi', 'single', 'retro'].includes(String(o.model)) },
      { k: 'water', label: 'Dispenser acqua e ghiaccio', on: true, when: (o) => o.model === 'side' },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const hd = o.model === 'retro' ? 'retro' : String(o.handle);
      const f = d / 2;
      const fd = hd === 'bar' ? 4 : 0.8;
      const D = d - fd - 3;
      const hinge = o.hinge === 'l' ? 'l' : 'r';
      const out: Piece[] = [P('box', 0, -d / 2 + 0.6 + (D - 4) / 2, 0, w - 4, D - 6, 5, 'plastica-nera'), P(o.model === 'retro' ? 'cushion' : 'rbox', 0, -d / 2 + D / 2, 4, w, D, h - 4, body, o.model === 'retro' ? { r: 7, puff: 0.03 } : { r: 0.8 })];
      const X = w / 2;
      const B = 4.5;
      if (o.model === 'single') out.push(...door(-X, X, B, h, f, body, hd, hinge, detail, 'bottom').map((p, i) => (i ? { ...p, z: p.z + h * 0.32 } : p)));
      else if (o.model === 'side') {
        const s = -w * 0.08;
        out.push(...door(-X, s, B, h, f, body, hd, 'l', detail, 'bottom').map((p, i) => (i ? { ...p, z: p.z + h * 0.3 } : p)), ...door(s, X, B, h, f, body, hd, 'r', detail, 'bottom').map((p, i) => (i ? { ...p, z: p.z + h * 0.3 } : p)));
        if (o.water) {
          const cx = (-X + s) / 2;
          const y = f - fd;
          out.push(plate(cx, y + 0.1, h * 0.52, w * 0.22, 0.7, 34, 'plastica-nera', 1.2), plate(cx, y + 0.35, h * 0.52 + 2, w * 0.17, 0.5, 21, 'schermo', 1), P('box', cx, y + 0.55, h * 0.52 + 27, w * 0.1, 0.3, 2.4, 'led'));
        }
      } else if (o.model === 'french') {
        const z = h * 0.4;
        out.push(...door(-X, 0, z, h, f, body, hd, 'l', detail, 'bottom'), ...door(0, X, z, h, f, body, hd, 'r', detail, 'bottom'));
        for (const [a, b] of [[B, (z + B) / 2], [(z + B) / 2, z]] as const) {
          const y = f - fd;
          out.push(P('rbox', 0, y - 1.4, a + 0.25, w - 0.4, 2.8, b - a - 0.5, body, { r: 0.7 }));
          if (hd === 'bar') out.push(rod([-w * 0.32, f - 0.8, b - 6], [w * 0.32, f - 0.8, b - 6], 1.6, detail), ...[-1, 1].map((s) => rod([s * w * 0.28, y - 0.2, b - 6], [s * w * 0.28, f - 0.8, b - 6], 1.2, detail)));
          else out.push(P('box', 0, y - 0.6, b - 1.2, w - 3, 1.7, 1.3, 'plastica-nera'));
        }
      } else if (o.model === 'retro') {
        const z = h * 0.7;
        const soft = (a: number, b: number) => P('cushion', 0, f - fd - 2.6, a, w - 0.6, 5.2, b - a, body, { r: 2.5, puff: 0.12 });
        out.push(soft(6, z - 0.4), soft(z + 0.4, h - 2), ...door(-X, X, 6, z, f, body, 'retro', hinge, detail, 'top').slice(1), ...door(-X, X, z, h - 2, f, body, 'retro', hinge, detail, 'bottom').slice(1));
      } else {
        const z = h * 0.36;
        out.push(...door(-X, X, B, z, f, body, hd, hinge, detail, 'top'), ...door(-X, X, z, h, f, body, hd, hinge, detail, 'bottom'));
      }
      return out;
    },
  },
  'oven-column': {
    mats: { body: 'laminato-bianco', front: 'inox', detail: 'metallo-cromo' },
    pick: { body: ['Mobile', [...WOODS, 'smalto', 'metallo-antracite']], front: ['Forno', ['inox', 'plastica-nera', 'metallo-bianco']], detail: ['Maniglie', ['metallo-cromo', 'metallo-nero', 'inox', 'ottone']] },
    opts: [
      { k: 'second', label: 'Sopra il forno', of: { micro: 'Microonde', coffee: 'Macchina caffè', none: 'Solo anta' }, def: 'micro' },
      { k: 'drawers', label: 'Cassetti in basso', count: [0, 3], def: 2 },
      { k: 'handle', label: 'Maniglie', of: { groove: 'Gola', bar: 'Barra' }, def: 'groove' },
    ],
    make: ({ w, d, h, o, body, front, detail }) => {
      const f = d / 2;
      const y = f - 2;
      const out: Piece[] = [P('box', 0, -4, 0, w - 2, d - 10, 10, 'plastica-nera'), P('box', 0, -2, 10, w, d - 4, h - 10, body, { grain: 'z' })];
      const zo = clamp(h * 0.36, 40, 84);
      const oh = Math.min(59, (h - zo) * 0.45);
      const mh = o.second === 'none' ? 0 : Math.min(38, (h - zo - oh) * 0.6);
      const panel = (a: number, b: number, bar = true) => {
        out.push(P('box', 0, y - 1, a + 0.2, w - 0.4, 2, b - a - 0.4, body, { grain: 'z' }));
        if (o.handle === 'bar' && bar) out.push(P('rbox', 0, f - 0.7, b - 5, w * 0.5, 1, 1.1, detail, { r: 0.4 }), ...[-1, 1].map((s) => P('box', s * w * 0.21, f - 1.3, b - 4.8, 0.8, 1.6, 0.7, detail)));
        else if (bar) out.push(P('box', 0, y - 0.5, b - 1.6, w - 0.6, 1.2, 1.5, 'plastica-nera'));
      };
      const n = Number(o.drawers);
      if (n) for (const k of range(n)) panel(10 + ((zo - 10) * k) / n, 10 + ((zo - 10) * (k + 1)) / n);
      else panel(10, zo);
      const box = (a: number, H: number, kind: string) => {
        out.push(plate(0, y - 0.8, a + 0.3, w - 0.8, 2, H - 0.6, front, 0.4));
        if (kind === 'coffee') {
          out.push(plate(0, y + 0.3, a + 2, w * 0.86, 0.4, H - 4, 'schermo', 1), P('box', 0, y + 0.8, a + 3, w * 0.4, 1.8, 1.2, 'inox'), P('rbox', 0, y + 1, a + H * 0.55, 7, 1.8, 6, 'inox', { r: 0.8 }), P('box', 0, y + 0.6, a + H - 7, w * 0.2, 0.15, 1.6, 'led'));
          return;
        }
        const top = 9;
        out.push(plate(0, y + 0.3, a + 3.4, w * 0.84, 0.5, H - top - 7, 'schermo', 1.2), P('box', 0, y + 0.5, a + H - top + 2.2, w * 0.22, 0.2, 3, 'schermo'), P('box', 0, y + 0.62, a + H - top + 3, w * 0.1, 0.1, 1.3, 'led'));
        for (const s of [-1, 1]) out.push(dial(s * w * 0.3, y + 0.9, a + H - top + 1.6, 4, 1.5, 'inox'));
        out.push(P('cyl', 0, f - 0.7, a + H - top - 2.4, w * 0.82, 1.4, 1.4, 'inox', { axis: 'x' }), ...[-1, 1].map((s) => P('box', s * w * 0.36, f - 1.3, a + H - top - 2.2, 1.2, 1.8, 1, 'inox')));
      };
      box(zo, oh, 'oven');
      if (mh) box(zo + oh, mh, String(o.second));
      panel(zo + oh + mh, h, o.handle === 'bar');
      return out;
    },
  },
  tv: {
    mats: { body: 'plastica-nera', detail: 'metallo-nero' },
    pick: { detail: (o) => (o.stand === 'wall' ? null : ['Piedistallo', ['metallo-nero', 'inox', 'metallo-cromo', 'rovere-chiaro', 'noce']]) },
    opts: [
      { k: 'stand', label: 'Appoggio', of: { feet: 'Due piedini', centre: 'Centrale', wall: 'A parete', easel: 'Cavalletto' }, def: 'feet' },
      { k: 'art', label: 'Schermo', of: { off: 'Spento', art: 'Quadro' }, def: 'off' },
      { k: 'bar', label: 'Soundbar', on: false },
    ],
    styles: { scandinavo: { stand: 'easel' }, naturale: { stand: 'easel' } },
    make: ({ w, d, h, o, body, detail }) => {
      const wall = o.stand === 'wall';
      const z0 = wall ? 0 : o.stand === 'easel' ? h * 0.12 : 6.5;
      const y = wall ? d / 2 - 1.2 : 0;
      const H = h - z0;
      const out: Piece[] = [plate(0, y, z0, w, 2.4, H, body, 0.7), plate(0, y + 1.22, z0 + 1, w - 1.1, 0.16, H - 1.6, 'schermo', 0.4), P('rbox', 0, y - Math.min(1.9, d / 2 - 0.3), z0 + H * 0.12, w * 0.62, Math.min(3, d * 0.4), H * 0.46, body, { r: 1.2 }), P('box', 0, y + 1.25, z0 + 0.35, 3, 0.15, 0.35, 'inox')];
      if (o.art === 'art') {
        const [iw, ih] = [w - 7, H - 7];
        const yy = y + 1.36;
        out.push(plate(0, yy, z0 + 3.4, iw, 0.12, ih, 'biancheria', 0.2, { tint: '#d9cdb8' }), plate(0, yy + 0.07, z0 + 3.4, iw, 0.12, ih * 0.36, 'biancheria', 0.1, { tint: '#6f8a83' }), plate(iw * 0.1, yy + 0.12, z0 + 3.4, iw * 0.8, 0.12, ih * 0.22, 'biancheria', 0.1, { tint: '#3f5a5a' }), dial(-iw * 0.2, yy + 0.09, z0 + ih * 0.5, ih * 0.26, 0.12, 'terracotta', { tint: '#c9714e' }));
      }
      if (wall) out.push(plate(0, -d / 2 + 0.6, H * 0.3, 40, 1.2, H * 0.3, 'metallo-nero', 0.4));
      else if (o.stand === 'centre') out.push(P('slab', 0, 0, 0, w * 0.32, d, 1.1, detail, { rc: 1.4, r: 0.4 }), P('rbox', 0, -0.6, 0.9, w * 0.12, 1.6, 8, detail, { r: 0.6 }));
      else if (o.stand === 'easel') for (const s of [-1, 1]) out.push(P('strut', s * w * 0.3, d / 4, 0, 8, d / 2, h * 0.34, detail, { r: 1.1, taper: 1, lean: [-s * 5.4, -d / 2 + 2.6] }), P('strut', s * w * 0.3, -d / 4, 0, 8, d / 2, h * 0.34, detail, { r: 1.1, taper: 1, lean: [-s * 5.4, d / 2 - 2.6] }));
      else for (const s of [-1, 1]) out.push(pipe([[s * w * 0.38, -d / 2 + 0.6, 0.6], [s * w * 0.36, 0, 7.4], [s * w * 0.38, d / 2 - 0.6, 0.6]], 1.2, detail, 1.5));
      if (o.bar) out.push(P('rbox', 0, d / 2 + (wall ? -4 : 3), wall ? -12 : 0, w * 0.72, 8, 6, 'tessuto-grigio-scuro', { r: 1.6, extra: true }));
      return out;
    },
  },
  stairs: {
    mats: { body: 'rovere-chiaro', detail: 'laminato-bianco' },
    pick: { body: ['Gradini', [...WOODS, 'marmo', 'pietra', 'cemento']], detail: ['Struttura', ['laminato-bianco', 'metallo-nero', 'metallo-antracite', 'metallo-bianco', 'rovere-chiaro', 'cemento']] },
    opts: [
      { k: 'model', label: 'Struttura', of: { full: 'Piena', open: 'A giorno', beam: 'Trave centrale' }, def: 'full' },
      { k: 'rail', label: 'Ringhiera', of: { none: 'Senza', left: 'A sinistra', right: 'A destra', both: 'Due lati' }, def: 'none' },
      { k: 'infill', label: 'Riempimento', of: { bars: 'Montanti', glass: 'Vetro', cables: 'Cavi' }, def: 'bars', when: (o) => o.rail !== 'none' },
    ],
    make: ({ w, d, h, o, body, detail }) => {
      const n = Math.max(3, Math.round(h / 17.5));
      const run = d / n;
      const rise = h / n;
      const out: Piece[] = [];
      const t = 4;
      for (const k of range(n)) {
        const y = d / 2 - run * (k + 0.5);
        const z = rise * (k + 1);
        if (o.model === 'full') out.push(P('box', 0, y - 0.6, 0, w - 1.2, run - 0.2, z - t, detail), P('rbox', 0, y + (k ? 0.9 : 0), z - t, w, run + (k ? 1.8 : 0), t, body, { r: 0.6, grain: 'x' }));
        else out.push(P('rbox', 0, y + (k ? 1.5 : 0), z - t, w, run + (k ? 3 : 0), t, body, { r: 0.6, grain: 'x' }));
      }
      if (o.model !== 'full') {
        out.push(...(o.model === 'beam' ? [0] : [-1, 1]).map((s) => {
          const T = o.model === 'beam' ? 12 : 3.5;
          return P('tube', s * (w / 2 - 3), run * 0.2, -T * 0.2, T, d - run * 0.6, h - rise * 0.3 - t, detail, { r: T / 2, rc: 1, pts: [[0, -0.5, 0.5], [0, 0.5, -0.5]] });
        }));
      }
      // ringhiera: corre parallela ai gradini, 90 cm sopra
      const slope = h / d;
      const top = (y: number) => (d / 2 - y) * slope + rise * 0.5;
      for (const s of o.rail === 'both' ? [-1, 1] : o.rail === 'left' ? [-1] : o.rail === 'right' ? [1] : []) {
        const x = s * (w / 2 - 2.5);
        const [y0, y1] = [d / 2 - run * 0.5, -d / 2 + run * 0.5];
        const E = { extra: true };
        const post = (y: number, a: number, b: number, th: number) => rod([x, y, top(y) + a], [x, y, top(y) + b], th, detail, E);
        out.push(rod([x, y0, top(y0) + 90], [x, y1, top(y1) + 90], 4.2, body, E), post(y0, 0, 90, 3), post(y1, 0, 90, 3));
        if (o.infill === 'bars') for (const y of spread(Math.max(3, Math.round(d / 13)), y0, y1).slice(1, -1)) out.push(post(y, 0, 90, 1.2));
        else if (o.infill === 'cables') for (const q of [15, 30, 45, 60, 75]) out.push(rod([x, y0, top(y0) + q], [x, y1, top(y1) + q], 0.6, 'inox', E));
        else for (const k of range(n)) {
          const y = d / 2 - run * (k + 0.5);
          out.push(P('box', x, y, top(y) + 6, 1, run - 0.1, 78, 'vetro', E));
        }
      }
      return out;
    },
  },
};
