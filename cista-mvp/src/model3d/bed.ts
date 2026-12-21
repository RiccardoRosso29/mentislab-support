import type { BedFrame, MaterialKey } from './spec';
import type { Dims, Piece } from './build';

/** Letto: testiera (a canali, a cuscini, in legno, a stecche o senza), giroletto o contenitore, piedini e biancheria. */
const P = (shape: Piece['shape'], x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey, extra: Partial<Piece> = {}): Piece => ({ x, y, z, w, d, h, mat, shape, ...extra });

export const softHead = (k: BedFrame['headStyle']) => k === 'upholstered' || k === 'soft';

/** dove stanno materasso e biancheria: li usa anche il kit in tessuto simulato (bedKit.ts) */
export function bedLayout(s: BedFrame, m: Dims) {
  const { w, d } = m;
  const headD = s.headStyle === 'none' ? 0 : softHead(s.headStyle) ? 9 : 5;
  const rail = 4;
  const y0 = -d / 2 + headD + (headD ? 0.5 : rail);
  const y1 = d / 2 - rail;
  const mw = w - 2 * rail - 1;
  const ml = y1 - y0 - 0.5;
  const legH = s.legs === 'hidden' ? 0 : 12;
  const railTop = Math.min(32, s.deckZ + 5);
  const deck = railTop - 6;
  const top = deck + s.mattressH + 3;
  return { headD, rail, y0, y1, mw, ml, my: y0 + ml / 2, legH, railTop, deck, top };
}

export function bed(s: BedFrame, m: Dims, body: MaterialKey, front: MaterialKey, detail: MaterialKey, linen = true): Piece[] {
  const { w, d } = m;
  const out: Piece[] = [];
  const L = bedLayout(s, m);
  const soft = softHead(s.headStyle);
  const mat = soft ? front : body;
  const H = Math.min(m.h, Math.max(s.headH, L.top + 6));
  const yb = -d / 2;
  // ---- testiera ----
  if (s.headStyle === 'upholstered') {
    // canali verticali cuciti su un pannello
    const n = Math.max(4, Math.round(w / 15));
    const cw = w / n;
    out.push(P('rbox', 0, yb + 2, L.legH * 0.4, w - 1, 4, H - L.legH * 0.4 - 1, mat, { r: 1.5 }));
    for (let k = 0; k < n; k++) out.push(P('cushion', -w / 2 + cw * (k + 0.5), yb + 5.75, L.legH, cw + 0.3, 6.5, H - L.legH, mat, { r: 3, puff: 0.3 }));
  } else if (s.headStyle === 'soft') {
    // cuscini grandi con il bordino, su un pannello rivestito
    const n = w > 125 ? 2 : 1;
    const cw = (w - 1) / n;
    const zc = L.railTop - 2;
    out.push(P('rbox', 0, yb + 2.2, L.legH * 0.4, w, 4.4, H - L.legH * 0.4 - 1.2, mat, { r: 1.6 }));
    for (let k = 0; k < n; k++) {
      const x = -w / 2 + 0.5 + cw * (k + 0.5);
      out.push(P('cushion', x, yb + 5.9, zc, cw - 0.4, 6.2, H - zc, mat, { r: 2.8, puff: 0.28 }));
      out.push(P('tube', x, yb + 7.6, zc + 0.6, cw - 1.6, 0.9, H - zc - 1.2, mat, { r: 0.45, rc: 4, closed: true, pts: [[-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]] }));
    }
  } else if (s.headStyle === 'panel') {
    out.push(P('rbox', 0, yb + 1.6, 0, w, 3.2, H, mat, { r: 0.6, grain: 'x' }));
    for (const k of [-1, 1]) out.push(P('rbox', k * (w / 2 - 3), yb + 2.5, 0, 6, 5, H - 0.1, mat, { r: 0.7, grain: 'z' }));
    out.push(P('rbox', 0, yb + 2.5, H - 7, w - 12, 4.9, 7, mat, { r: 0.7, grain: 'x' }));
  } else if (s.headStyle === 'slats') {
    for (const k of [-1, 1]) out.push(P('rbox', k * (w / 2 - 2.5), yb + 2.5, 0, 5, 5, H, mat, { r: 1.4, grain: 'z' }));
    out.push(P('rbox', 0, yb + 2.5, H - 7.5, w - 9, 3.4, 6, mat, { r: 1.2, grain: 'x' }));
    const n = Math.max(5, Math.round((w - 10) / 9));
    for (let k = 0; k < n; k++) out.push(P('cyl', -(w - 10) / 2 + ((w - 10) * (k + 0.5)) / n, yb + 2.5, L.railTop - 3, 2, 2, H - 7 - L.railTop + 3, mat, { grain: 'z' }));
  }
  // ---- giroletto ----
  const zr = L.legH;
  const rh = L.railTop - zr;
  const r0 = yb + (L.headD ? L.headD - 2 : 0);
  const len = d / 2 - r0;
  const rr = soft ? 1.8 : 0.6;
  for (const k of [-1, 1]) out.push(P('rbox', k * (w / 2 - L.rail / 2), r0 + len / 2, zr, L.rail, len, rh, mat, { r: rr, grain: 'x' }));
  out.push(P('rbox', 0, d / 2 - L.rail / 2, zr, w - 1, L.rail, rh - 0.05, mat, { r: rr, grain: 'x' }));
  if (!L.headD) out.push(P('rbox', 0, yb + L.rail / 2, zr, w - 1, L.rail, rh - 0.05, mat, { r: rr, grain: 'x' }));
  out.push(P('box', 0, (L.y0 + L.y1) / 2, L.deck - 3, w - 2 * L.rail, L.y1 - L.y0, 2.6, 'rovere-chiaro', { grain: 'x' }));
  // ---- piedini ----
  if (L.legH) {
    const ys = [d / 2 - 14, ...(L.headD && !soft ? [] : [yb + 16])];
    for (const y of ys)
      for (const k of [-1, 1]) {
        const x = k * (w / 2 - 12);
        if (s.legs === 'block') out.push(P('rbox', x, y, 0, 8, 8, zr + 1, detail, { r: 0.6, grain: 'z' }));
        else if (s.legs === 'metal') out.push(P('rbox', x, y, 0, 3, 3, zr + 1, detail, { r: 0.4 }));
        else out.push(P('strut', x, y, 0, 6.6, 6.6, zr + 1, detail, { r: 1.7, taper: 1.6, lean: [-k * 1.6, 0] }));
      }
    if (s.legs === 'metal') for (const k of [-1, 1]) out.push(P('rbox', k * (w / 2 - 12), (ys[0] + (ys[1] ?? yb + 6)) / 2, zr - 2.5, 3, ys[0] - (ys[1] ?? yb + 6), 2.5, detail, { r: 0.4 }));
  }
  if (!linen) return out;

  // ---- materasso e biancheria (finché il kit in tessuto non è caricato, e per i controlli delle misure) ----
  out.push(P('cushion', 0, L.my, L.deck, L.mw, L.ml, s.mattressH, 'materasso', { r: 5, puff: 0.06 }));
  const two = L.mw > 120;
  const pw = Math.min(two ? L.mw / 2 - 5 : L.mw - 8, 74);
  const t = L.deck + s.mattressH;
  for (const x of two ? [-L.mw / 4, L.mw / 4] : [0]) out.push(P('cushion', x, L.y0 + 24, t - 2, pw, 42, Math.min(13, m.h - t + 2), 'biancheria', { r: 5, puff: 0.5 }));
  const dy = L.y0 + 48;
  const dl = L.y1 - dy;
  if (dl > 60) {
    out.push(P('cushion', 0, dy + dl / 2, t - 9, L.mw + 1, dl, 13, 'biancheria', { r: 4.5, puff: 0.12, tint: s.duvetTint }));
    if (s.throwOn !== false) out.push(P('cushion', 0, L.y1 - 36, t - 8.5, L.mw + 2, 42, 13.6, 'lana', { r: 4.5, puff: 0.12 }));
  }
  return out;
}
