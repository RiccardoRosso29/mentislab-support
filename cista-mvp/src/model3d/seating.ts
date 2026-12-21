import type { MaterialKey, Seat } from './spec';
import type { Dims, Piece } from './build';

/**
 * Sedie, sgabelli, panche: seduta imbottita con bordino, schienale avvolgente (imbottito, in legno curvato o a
 * stecche), braccioli, quattro basi. Tutto dentro l'ingombro dichiarato.
 */
const P = (shape: Piece['shape'], x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey, extra: Partial<Piece> = {}): Piece => ({ x, y, z, w, d, h, mat, shape, ...extra });
const FOUR: [number, number][] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];
const ring = (n = 20): [number, number, number][] => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * Math.PI * 2) / 2, 0, Math.sin((k / n) * Math.PI * 2) / 2]);

export function seating(s: Seat, m: Dims, body: MaterialKey, front: MaterialKey, detail: MaterialKey): Piece[] {
  const { w, d, h } = m;
  const out: Piece[] = [];
  const hasBack = s.back !== 'none' && h - s.seatH > 8;
  const seatH = hasBack ? s.seatH : h;
  const round = s.shape === 'round';
  const pad = Math.min(6, seatH * 0.14);
  const lean = hasBack ? Math.min(8, (h - seatH) * 0.18) : 0;
  const bend = hasBack && !round ? Math.min(5, w * 0.1) : hasBack ? Math.min(7, w * 0.15) : 0;
  const y0 = -d / 2;
  if (s.legs === 'hidden') {
    // pouf: corpo imbottito con un bordino in alto e uno in basso
    if (round) out.push(P('lathe', 0, 0, 0, w, d, h, front, { prof: [0.9, 0.975, 0.995, 1, 1, 1, 0.995, 0.97, 0.88, 0.6] }));
    else out.push(P('cushion', 0, 0, 0, w, d, h, front, { r: Math.min(7, h * 0.2), puff: 0.1 }));
    if (s.piping !== false) for (const z of [h * 0.12, h * 0.8]) out.push(P('tube', 0, 0, z, w * (round ? 0.985 : 0.998), d * (round ? 0.985 : 0.998), 1.1, front, { r: 0.55, rc: round ? 2 : 9, closed: true, pts: round ? ring(24) : [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]] }));
    return out;
  }
  const seatBack = hasBack ? y0 + lean + 1 : y0;
  const sw = s.arms ? w - 5 : w;
  const sd = d / 2 - seatBack;
  const sy = (d / 2 + seatBack) / 2;

  // ---- seduta: scocca in legno e cuscino ----
  if (round) {
    out.push(P('lathe', 0, sy, seatH - pad, sw, sd, pad, front, { prof: [0.93, 0.985, 1, 1, 0.985, 0.93, 0.7] }));
    out.push(P('lathe', 0, sy, seatH - pad - 2, sw * 0.95, sd * 0.95, 2.1, body, { prof: [0.95, 1, 1] }));
  } else {
    out.push(P('cushion', 0, sy, seatH - pad, sw, sd, pad, front, { r: pad * 0.48, puff: 0.22 }));
    if (s.piping !== false) out.push(P('tube', 0, sy, seatH - pad * 0.62, sw - 0.1, sd - 0.1, 0.9, front, { r: 0.45, rc: 5, closed: true, pts: [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]] }));
    out.push(P('slab', 0, sy, seatH - pad - 1.8, sw - 2.4, sd - 2.4, 2, body, { rc: 4, r: 0.4, grain: 'x' }));
  }
  const H = seatH - pad - 1.8;

  // ---- base ----
  const posts = hasBack && (s.back === 'curved' || s.back === 'slats') && s.legs !== 'pedestal' && s.legs !== 'metal';
  const lx = sw / 2;
  if (s.legs === 'pedestal') {
    const R = Math.min(w, d) * 0.86;
    out.push(P('lathe', 0, 0, 0, R, R, 2.4, detail, { prof: [1, 0.98, 0.8, 0.35] }));
    out.push(P('cyl', 0, 0, 2, 5, 5, H - 2, detail));
    if (s.footrest) out.push(P('tube', 0, 0, H * 0.36, R * 0.8, R * 0.8, 2.2, detail, { r: 1.1, rc: 2, closed: true, pts: ring() }), P('rbox', 0, 0, H * 0.36 + 0.5, R * 0.76, 1.4, 1.2, detail, { r: 0.4 }));
  } else if (s.legs === 'metal') {
    // due telai chiusi in tondino, uniti sotto la seduta
    for (const sx of [-1, 1]) out.push(P('tube', sx * (lx - 3), sy, 0, 2, sd - 4, H, detail, { r: 1, rc: 4, closed: true, pts: [[0, -0.5, -0.5], [0, -0.5, 0.5], [0, 0.5, 0.42], [0, 0.5, -0.42]] }));
    for (const k of [-1, 1]) out.push(P('cyl', 0, sy + k * sd * 0.28, H - 2, 2 * lx - 8, 1.8, 1.8, detail, { axis: 'x' }));
    if (s.footrest) out.push(P('cyl', 0, sy + sd / 2 - 4, H * 0.32, 2 * lx - 8, 1.8, 1.8, detail, { axis: 'x' }));
  } else {
    const block = s.legs === 'block';
    const r = block ? 1.9 : 1.15;
    const k = block ? 1 : 1.55;
    const sp = block ? 0 : Math.min(5, H * 0.09);
    const spy = block ? 0 : round ? sp : sp * 0.8;
    const q = round ? 0.7 : 1;
    const topX = lx * q - (round ? 1 : 2.5) - r * k;
    const topY = (sd / 2) * q - (round ? 1 : 2) - r * k;
    for (const [ax, ay] of FOUR) {
      const fx = topX;
      const cx = ax * (fx + sp / 2 - (round ? 0 : sp / 2));
      const cy = sy + ay * (topY + spy / 2 - (round || ay < 0 ? 0 : spy / 2));
      const rear = ay < 0 && posts;
      // il piede resta dentro l'ingombro
      const yy = Math.max(y0 + (spy + r + r * k) / 2, Math.min(d / 2 - (spy + r + r * k) / 2, cy));
      const xx = Math.sign(cx) * Math.min(w / 2 - (sp + r + r * k) / 2, Math.abs(cx));
      out.push(P('strut', xx, yy, 0, sp + r + r * k, spy + r + r * k, H + (rear ? 0.5 : 0.3), detail, { r, taper: k, lean: [-ax * sp, -ay * spy], square: block }));
    }
    if (s.footrest) {
      const z = H * 0.3;
      if (round) out.push(P('tube', 0, sy, z, 2 * topX * 1.16 + 3, 2 * topY * 1.16 + 3, 1.8, detail, { r: 0.9, rc: 2, closed: true, pts: ring() }));
      else for (const a of [-1, 1]) {
        out.push(P('cyl', 0, sy + a * topY, z, 2 * topX, 1.9, 1.9, detail, { axis: 'x' }));
        out.push(P('cyl', a * topX, sy, z + 5, 1.7, 2 * topY, 1.7, detail, { axis: 'y' }));
      }
    } else if (!round) for (const a of [-1, 1]) out.push(P('box', a * (topX - 0.35), sy, H - 4, 1.8, 2 * topY, 4, detail, { grain: 'x' }));
  }
  if (!hasBack) return out;

  // ---- schienale ----
  const bh = h - seatH;
  if (s.back === 'soft' || s.back === 'low') {
    const t = s.back === 'soft' ? 6 : 5;
    const z0 = s.back === 'soft' ? seatH - 1 : seatH + bh * 0.3;
    const D = t + bend + lean * ((h - z0) / bh);
    const D2 = Math.min(D, d * 0.45);
    out.push(P('cushion', 0, y0 + D2 / 2, z0, w, D2, h - z0, front, { r: t * 0.46, puff: 0.2, bend, lean: [0, -lean * ((h - z0) / bh)] }));
    if (s.back === 'low' || s.legs !== 'pedestal') for (const a of [-1, 1]) out.push(P('strut', a * sw * 0.32, y0 + lean * 0.5 + bend * 0.25 + t * 0.7, seatH - pad - 1.5, 2.4, 2.4 + lean * 0.35, Math.max(4, z0 - seatH + pad + 5), detail, { r: 1.2, taper: 0.9, lean: [0, -lean * 0.35] }));
  } else {
    const t = 2.4;
    const top = Math.min(12, bh * (s.back === 'curved' ? 0.36 : 0.16));
    // fascia in legno curvato
    out.push(P('cushion', 0, y0 + (t + bend) / 2, h - top, w, t + bend, top, body, { r: 0.9, puff: 0.05, bend, grain: 'x' }));
    const zb = seatH - pad - 1.5;
    for (const a of [-1, 1]) {
      const px = a * (w / 2 - 3.2);
      // montante: parte dal retro della seduta e sale inclinato fino alla fascia
      out.push(P('strut', px, y0 + bend * 0.75 + (lean + 2.6) / 2, zb, 2.6, lean + 2.6, h - top * 0.55 - zb, detail, { r: 1.3, taper: 0.85, lean: [0, -lean] }));
    }
    if (s.back === 'slats') {
      const n = Math.max(3, Math.round(w / 9));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n - 0.5;
        const bb = bend * (2 * u) ** 2;
        out.push(P('strut', u * (w - 11), y0 + bb + (lean + 1.6) / 2 + 0.4, seatH - 1.5, 1.6, lean + 1.6, h - top * 0.6 - seatH + 1.5, detail, { r: 0.8, taper: 0.85, lean: [0, -lean] }));
      }
    } else if (bh > 34) out.push(P('cushion', 0, y0 + lean * 0.5 + (t + bend) / 2, h - top * 2.1, w - 6, t + bend, top * 0.62, body, { r: 0.8, puff: 0.05, bend, grain: 'x' }));
  }

  // ---- braccioli ----
  if (s.arms) {
    const az = Math.min(h - 6, seatH + 21);
    for (const a of [-1, 1]) {
      const len = d * 0.72;
      out.push(P('rbox', a * (w / 2 - 1.6), y0 + lean * 0.5 + len / 2, az - 2, 3.2, len, 2.2, body, { r: 0.9, grain: 'x' }));
      out.push(P('strut', a * (w / 2 - 2.2), y0 + lean * 0.5 + len - 5, H - 1, 2.2, 5, az - H, detail, { r: 1.1, taper: 0.9, lean: [0, 2.6] }));
    }
  }
  return out;
}
