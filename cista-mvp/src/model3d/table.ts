import type { Cabinet, MaterialKey, Table } from './spec';
import type { Dims, Piece } from './build';
import { cabinet } from './cabinet';

/**
 * Tavoli, tavolini e scrivanie: un piano (dritto, ad angoli tondi, rotondo, ovale) e una base a scelta.
 * Le gambe tengono sempre la stessa sezione: cambiando le misure si spostano, non si stirano.
 */
const P = (shape: Piece['shape'], x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey, extra: Partial<Piece> = {}): Piece => ({ x, y, z, w, d, h, mat, shape, ...extra });
const FOUR: [number, number][] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

export function table(s: Table, m: Dims, body: MaterialKey, front: MaterialKey, detail: MaterialKey): Piece[] {
  const { w, d, h } = m;
  const out: Piece[] = [];
  const min = Math.min(w, d);
  const round = s.shape === 'round' || s.shape === 'oval';
  const rc = round ? min : s.shape === 'soft' ? Math.min(12, min * 0.16) : 0.5;
  const t = s.topT;
  // ---- piano ----
  if (s.edge === 'thin') {
    // bordo alleggerito: sopra una lastra sottile, sotto lo spessore rientra
    const a = Math.min(1.4, t * 0.45);
    const k = Math.min(4, min * 0.06);
    out.push(P('slab', 0, 0, h - a, w, d, a, body, { rc, r: 0.3, grain: 'x' }));
    out.push(P('slab', 0, 0, h - t, w - 2 * k, d - 2 * k, t - a, body, { rc: round ? min : Math.max(0.4, rc - k), r: (t - a) * 0.45, grain: 'x' }));
  } else out.push(P('slab', 0, 0, h - t, w, d, t, body, { rc, r: s.edge === 'round' ? t * 0.42 : 0.25, grain: 'x' }));
  const H = h - t;
  // gambe dentro il contorno: sul tondo stanno sul cerchio, non negli angoli
  const q = round ? 0.62 : 1;
  const inset = (g: number) => ({ x: round ? (w / 2) * q : w / 2 - g, y: round ? (d / 2) * q : d / 2 - g });

  const small = H < 58;
  const peds = s.pedestal && s.pedestal !== 'none' ? s.pedestal : null;
  const pw = Math.min(42, w * 0.34);
  const side = (k: 'left' | 'right') => peds === 'both' || peds === k;
  if (peds) {
    const n = Math.max(1, s.pedDrawers ?? 3);
    for (const k of ['left', 'right'] as const) {
      if (!side(k)) continue;
      const pd = d - 5;
      const spec: Cabinet = { family: 'cabinet', cols: [{ w: 1, cells: [{ k: 'drawers', h: 1, n }] }], side: 1.8, base: 'plinth', baseH: 5, doorStyle: 'plain', handle: s.handle ?? 'groove', back: true };
      const dx = (k === 'left' ? -1 : 1) * (w / 2 - pw / 2 - 2);
      for (const p of cabinet(spec, { w: pw, d: pd, h: H }, body, front, detail)) out.push({ ...p, x: p.x + dx });
    }
  }
  const spots = FOUR.filter(([sx]) => !side(sx < 0 ? 'left' : 'right'));

  if (s.legs === 'pedestal') {
    const long = !round && w > d * 1.55;
    const R = Math.min(min * (small ? 0.6 : 0.56), small ? 40 : 70);
    for (const x of long ? [-w * 0.27, w * 0.27] : [0]) {
      out.push(P('lathe', x, 0, 0, R, R, 3, detail, { prof: [1, 0.98, 0.86, 0.5] }));
      out.push(P('lathe', x, 0, 2.4, Math.min(16, R * 0.4), Math.min(16, R * 0.4), H - 2.4, detail, { prof: [0.95, 0.62, 0.46, 0.42, 0.42, 0.5, 0.9] }));
    }
  } else if (s.legs === 'panel') {
    const g = inset(4);
    if (round) {
      // due lastre incrociate
      out.push(P('slab', 0, 0, 0, w * 0.62, 3, H, detail, { rc: 1.4, r: 0.3, grain: 'z' }), P('slab', 0, 0, 0, 3, d * 0.62, H - 0.05, detail, { rc: 1.4, r: 0.3, grain: 'z' }));
    } else for (const [sx] of spots.filter(([, sy]) => sy > 0)) out.push(P('slab', sx * (g.x - 2), 0, 0, 4, d - 8, H, detail, { rc: 1.8, r: 0.3, grain: 'z' }));
  } else if (s.legs === 'metal') {
    // cavalletti rettangolari in tubolare
    const g = inset(small ? 5 : 9);
    const b = small ? 2 : 4;
    const y = round ? d * 0.3 : g.y;
    for (const sx of [...new Set(spots.map((q2) => q2[0]))]) {
      const x = sx * (round ? w * 0.3 : g.x);
      for (const sy of [-1, 1]) out.push(P('rbox', x, sy * (y - b / 2), b, b, b, H - 2 * b, detail, { r: 0.3 }));
      out.push(P('rbox', x, 0, 0, b, 2 * y, b, detail, { r: 0.3 }), P('rbox', x, 0, H - b, b, 2 * y, b, detail, { r: 0.3 }));
    }
    if (!small && !peds) out.push(P('rbox', 0, 0, H - b, 2 * (round ? w * 0.3 : g.x) - b, b, b - 0.4, detail, { r: 0.3 }));
  } else if (s.legs === 'trestle') {
    // cavalletto ad A con la traversa che li unisce
    const x0 = round ? w * 0.26 : w / 2 - Math.min(26, w * 0.17);
    const sp = (round ? d * 0.62 : d - 14) / 2;
    const xs = [...new Set(spots.map((q2) => q2[0]))];
    for (const sx of xs) {
      for (const sy of [-1, 1]) {
        const lean = sp - 7;
        out.push(P('strut', sx * x0, sy * (sp - lean / 2 - 2.5), 0, 5, lean + 5, H - 3, detail, { r: 2.5, taper: 1, lean: [0, -sy * lean], square: true }));
      }
      out.push(P('rbox', sx * x0, 0, H - 4, 6, sp * 2, 4, detail, { r: 0.5, grain: 'z' }));
    }
    if (xs.length > 1) out.push(P('rbox', 0, 0, H * 0.3, 2 * x0, 3, 7, detail, { r: 0.5, grain: 'x' }));
  } else if (s.legs === 'block') {
    const b = small ? 5 : 7;
    const g = inset(b / 2 + 1);
    for (const [sx, sy] of spots) out.push(P('rbox', sx * g.x, sy * g.y, 0, b, b, H, detail, { r: 0.6, grain: 'z' }));
    apron(out, g, b, H, small ? 5 : 8, spots.length === 4 && !round, detail);
  } else {
    // coniche divaricate: larghe in alto, sottili a terra
    const r = small ? 1.3 : 1.7;
    const lean = Math.min(small ? 5 : 8, H * 0.13);
    const top = r * 1.75;
    const g = inset(lean * 0.35 + top);
    for (const [sx, sy] of spots) {
      const x = sx * (g.x - lean * 0.15);
      const y = sy * (g.y - lean * 0.15);
      const ly = round ? lean : lean * 0.75;
      out.push(P('strut', x, y, 0, lean + r + top, ly + r + top, H - 0.2, detail, { r, taper: 1.75, lean: [-sx * lean, -sy * ly] }));
    }
    apron(out, { x: g.x - lean * 0.55, y: g.y - lean * 0.45 }, 3, H, small ? 4 : 7, spots.length === 4 && !round, detail);
  }
  if (s.drawer && !round && w > 60) {
    // cassetto basso sotto il piano, tra le gambe
    const free = w - (peds ? (peds === 'both' ? 2 : 1) * (pw + 2) : 0) - 24;
    const cx = peds === 'left' ? (pw + 2) / 2 : peds === 'right' ? -(pw + 2) / 2 : 0;
    const dw = Math.min(free, 80);
    if (dw > 25) {
      out.push(P('box', cx, -1, H - 9, dw, d - 12, 9, body));
      out.push(P('rbox', cx, d / 2 - 6, H - 8.6, dw - 0.6, 1.8, 7, front, { r: 0.25, grain: 'x' }), P('box', cx, d / 2 - 6.7, H - 1.6, dw - 0.8, 0.4, 1.5, 'fessura', { tint: '#3b3631' }));
    }
  }
  if (s.lowShelf && s.legs !== 'pedestal' && s.legs !== 'trestle') {
    const g = inset(small ? 7 : 10);
    out.push(P('slab', 0, 0, H * 0.3, 2 * g.x, 2 * g.y, 1.8, body, { rc: round ? min : 1, r: 0.3, grain: 'x' }));
  }
  return out;
}

/** fascia tra le gambe, appena arretrata sotto il piano */
function apron(out: Piece[], g: { x: number; y: number }, b: number, H: number, ah: number, on: boolean, mat: MaterialKey) {
  if (!on || g.x < 10 || g.y < 8) return;
  for (const s of [-1, 1]) {
    out.push(P('box', 0, s * g.y, H - ah, 2 * g.x - b * 0.6, 2, ah - 0.1, mat, { grain: 'x' }));
    out.push(P('box', s * g.x, 0, H - ah, 2, 2 * g.y - b * 0.6, ah - 0.15, mat, { grain: 'x' }));
  }
}
