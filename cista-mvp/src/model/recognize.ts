import { orientOpening } from './edit';
import type { Opening, Project, Vec } from './types';
import { emptyProject } from './project';
import { uid } from './geometry';
import { addTerrace } from './outdoor';

/**
 * Riconoscimento dei muri da una planimetria, tutto nel browser: niente server, niente costi, l'immagine non
 * esce dal telefono. Funziona bene sulle piante «pulite» delle agenzie e dei costruttori (muri pieni scuri o grigi,
 * ad angolo retto); sulle foto storte o sui disegni a mano libera trova meno muri, e si corregge a mano.
 *
 * 1. i pixel scuri e «spessi» sono muro (le linee sottili di arredi, quote e scritte si scartano);
 * 2. i muri sono fasce orizzontali e verticali: si cercano riga per riga e colonna per colonna;
 * 3. le fasce allineate diventano un muro unico, e i buchi della giusta misura diventano porte e finestre;
 * 4. gli spazi chiusi tra i muri sono le stanze;
 * 5. la scala si stima dallo spessore dei muri esterni (circa 30 cm) e si corregge con una misura nota.
 */

export type Raster = { data: Uint8ClampedArray; width: number; height: number };

type Band = { o: 'h' | 'v'; c: number; a0: number; a1: number; t: number };
type Line = { o: 'h' | 'v'; c: number; t: number; segs: [number, number][] };

/** buco nel muro: inizio e fine lungo il muro (px); `empty` = nessun tratto dentro (porta), altrimenti finestra disegnata */
export type Gap = [number, number, boolean?];
export type PlanWall = { a: Vec; b: Vec; t: number; ext: boolean; gaps: Gap[] };
export type PlanGuess = {
  walls: PlanWall[];
  rooms: { poly: Vec[]; area: number }[];
  /** terrazzi e balconi: spazi fuori dai muri, chiusi da una ringhiera disegnata a tratto sottile e appoggiati alla facciata */
  outdoor?: { poly: Vec[]; area: number }[];
  /** cm per pixel stimati */
  cmPerPx: number;
  /** ingombro dei muri trovati, in pixel */
  box: { x0: number; y0: number; x1: number; y1: number };
  /** spessore minimo considerato muro, in pixel */
  T: number;
};

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

/** soglia di Otsu sulla luminosità: separa l'inchiostro dalla carta */
function otsu(L: Uint8Array) {
  const h = new Array(256).fill(0);
  for (const v of L) h[v]++;
  const n = L.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * h[i];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let thr = 128;
  for (let i = 0; i < 256; i++) {
    wB += h[i];
    if (!wB) continue;
    const wF = n - wB;
    if (!wF) break;
    sumB += i * h[i];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      thr = i;
    }
  }
  return thr;
}

/** maschera dei pixel di muro: scuri e con uno spessore di tratto di almeno T pixel */
export function wallMask(img: Raster, opt: { close?: number; light?: boolean } = {}): { mask: Uint8Array; T: number; dark: Uint8Array; ink: Uint8Array } {
  const { width: W, height: H, data } = img;
  const L = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const a = data[i * 4 + 3] / 255;
    // il trasparente conta come carta bianca
    L[i] = Math.round(255 - a * (255 - (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2])));
  }
  // seconda passata per i muri grigio chiaro: si alza la soglia
  const thr = opt.light ? Math.min(235, otsu(L) + 45) : Math.max(60, Math.min(200, otsu(L)));
  let dark = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) dark[i] = L[i] < thr ? 1 : 0;
  // muri a tratteggio: si «chiudono» i buchi tra le righe (dilata e poi erode)
  if (opt.close) dark = morph(morph(dark, W, H, opt.close, 1), W, H, opt.close, 0);

  // lunghezza del tratto scuro in orizzontale e in verticale attraverso ogni pixel
  const hr = new Uint16Array(W * H);
  const vr = new Uint16Array(W * H);
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      if (!dark[y * W + x]) {
        x++;
        continue;
      }
      let e = x;
      while (e < W && dark[y * W + e]) e++;
      for (let k = x; k < e; k++) hr[y * W + k] = Math.min(65535, e - x);
      x = e;
    }
  }
  for (let x = 0; x < W; x++) {
    let y = 0;
    while (y < H) {
      if (!dark[y * W + x]) {
        y++;
        continue;
      }
      let e = y;
      while (e < H && dark[e * W + x]) e++;
      for (let k = y; k < e; k++) vr[k * W + x] = Math.min(65535, e - y);
      y = e;
    }
  }
  // istogramma dello spessore (il lato corto del tratto): i muri sono i picchi «spessi»
  const hist = new Array(81).fill(0);
  for (let i = 0; i < W * H; i++) {
    if (!dark[i]) continue;
    const sw = Math.min(hr[i], vr[i], 80);
    hist[sw]++;
  }
  // spessore dei tratti più spessi che contano davvero: si scartano scritte e linee sottili (1-3 px)
  const MIN = 4;
  let peak = 0;
  for (let w = MIN; w <= 80; w++) peak = Math.max(peak, hist[w]);
  let pMin = 0;
  for (let w = MIN; w <= 80; w++) {
    const m = hist[w];
    const local = m >= hist[w - 1] && m >= (hist[w + 1] ?? 0);
    if (local && m >= peak * 0.04) {
      pMin = w;
      break;
    }
  }
  const T = Math.max(3, Math.round((pMin || MIN) * 0.7));
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) mask[i] = dark[i] && Math.min(hr[i], vr[i]) >= T ? 1 : 0;
  // qualsiasi tratto visibile, anche grigio chiaro (le righe sottili delle finestre)
  const ink = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) ink[i] = L[i] < 215 ? 1 : 0;
  return { mask, T, dark, ink };
}

/** dilatazione (v=1) o erosione (v=0) con un quadrato di lato 2r+1, separabile */
function morph(src: Uint8Array, W: number, H: number, r: number, v: 0 | 1): Uint8Array {
  const tmp = new Uint8Array(W * H);
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let f = v === 1 ? 0 : 1;
      for (let k = -r; k <= r; k++) {
        const xx = Math.min(W - 1, Math.max(0, x + k));
        if (src[y * W + xx] === v) {
          f = v;
          break;
        }
      }
      tmp[y * W + x] = f;
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let f = v === 1 ? 0 : 1;
      for (let k = -r; k <= r; k++) {
        const yy = Math.min(H - 1, Math.max(0, y + k));
        if (tmp[yy * W + x] === v) {
          f = v;
          break;
        }
      }
      out[y * W + x] = f;
    }
  return out;
}

/** fasce piene orizzontali (o verticali): righe consecutive con un tratto lungo nella stessa posizione */
function bands(mask: Uint8Array, W: number, H: number, o: 'h' | 'v', T: number): Band[] {
  const N = o === 'h' ? H : W; // righe da scorrere
  const M = o === 'h' ? W : H; // lunghezza di ogni riga
  const at = o === 'h' ? (r: number, k: number) => mask[r * W + k] : (r: number, k: number) => mask[k * W + r];
  const minLen = Math.max(4 * T, 12);
  type Open = { r0: number; rLast: number; x0s: number[]; x1s: number[]; x0: number; x1: number };
  let open: Open[] = [];
  const out: Band[] = [];
  const close = (b: Open) => {
    const t = b.rLast - b.r0 + 1;
    const a0 = median(b.x0s);
    const a1 = median(b.x1s);
    if (t >= Math.max(2, T * 0.7) && a1 - a0 >= Math.max(1.5 * t, minLen)) out.push({ o, c: (b.r0 + b.rLast + 1) / 2, a0, a1, t });
  };
  for (let r = 0; r < N; r++) {
    const runs: [number, number][] = [];
    let k = 0;
    while (k < M) {
      if (!at(r, k)) {
        k++;
        continue;
      }
      let e = k;
      while (e < M && at(r, e)) e++;
      if (e - k >= minLen) runs.push([k, e]);
      k = e;
    }
    const next: Open[] = [];
    const used = new Set<Open>();
    for (const [x0, x1] of runs) {
      const m = open.find((b) => !used.has(b) && Math.abs(b.x0 - x0) <= T * 1.5 && Math.abs(b.x1 - x1) <= T * 1.5);
      if (m) {
        used.add(m);
        m.rLast = r;
        m.x0s.push(x0);
        m.x1s.push(x1);
        m.x0 = x0;
        m.x1 = x1;
        next.push(m);
      } else next.push({ r0: r, rLast: r, x0s: [x0], x1s: [x1], x0, x1 });
    }
    for (const b of open) if (!used.has(b)) close(b);
    open = next;
  }
  for (const b of open) close(b);
  return out;
}

/** fasce allineate → un muro con più tratti; i buchi in mezzo sono porte o finestre */
function lines(bs: Band[], T: number): Line[] {
  const sorted = [...bs].sort((a, b) => a.c - b.c);
  const out: Line[] = [];
  for (const b of sorted) {
    const l = out.find((x) => x.o === b.o && Math.abs(x.c - b.c) <= Math.max(x.t, b.t) * 0.6 && Math.max(x.t, b.t) / Math.min(x.t, b.t) < 2.2);
    if (l) {
      const len = l.segs.reduce((s, [a, z]) => s + z - a, 0);
      const bl = b.a1 - b.a0;
      l.c = (l.c * len + b.c * bl) / (len + bl);
      l.t = (l.t * len + b.t * bl) / (len + bl);
      l.segs.push([b.a0, b.a1]);
    } else out.push({ o: b.o, c: b.c, t: b.t, segs: [[b.a0, b.a1]] });
  }
  for (const l of out) {
    l.segs.sort((a, b) => a[0] - b[0]);
    const m: [number, number][] = [];
    for (const s of l.segs) {
      const last = m[m.length - 1];
      if (last && s[0] <= last[1] + T) last[1] = Math.max(last[1], s[1]);
      else m.push([...s]);
    }
    l.segs = m;
  }
  return out;
}

/** coordinate quasi uguali diventano uguali: muri allineati restano allineati */
function alignCoords(ls: Line[], T: number) {
  for (const o of ['h', 'v'] as const) {
    const xs = ls.filter((l) => l.o === o).sort((a, b) => a.c - b.c);
    let group: Line[] = [];
    const flush = () => {
      if (!group.length) return;
      const tot = group.reduce((s, l) => s + l.segs.reduce((a, [x, y]) => a + y - x, 0), 0) || 1;
      const c = group.reduce((s, l) => s + l.c * l.segs.reduce((a, [x, y]) => a + y - x, 0), 0) / tot;
      for (const l of group) l.c = c;
      group = [];
    };
    for (const l of xs) {
      if (group.length && l.c - group[group.length - 1].c > T * 0.8) flush();
      group.push(l);
    }
    flush();
  }
}

/** nel buco non c'è inchiostro (a parte i bordi): è una porta, non una finestra disegnata con le sue righe */
function emptyGap(dark: Uint8Array, W: number, H: number, o: 'h' | 'v', c: number, t: number, a0: number, a1: number) {
  const m = (a1 - a0) * 0.15;
  let n = 0;
  let tot = 0;
  for (let s = Math.ceil(a0 + m); s < a1 - m; s++)
    for (let q = Math.ceil(c - t * 0.35); q <= c + t * 0.35; q++) {
      const x = o === 'h' ? s : q;
      const y = o === 'h' ? q : s;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      tot++;
      n += dark[y * W + x];
    }
  return tot > 0 && n / tot < 0.03;
}

/** porta tra muro e tratto separato: si apre un buco grande da 50 cm a 2 metri circa */
const OPEN_MIN = 50;
const OPEN_MAX = 210;

/**
 * Si prova in tre modi (muri pieni scuri, a tratteggio, grigio chiaro) e si tiene il risultato con più stanze chiuse.
 */
export function recognize(img: Raster): PlanGuess | null {
  let best: PlanGuess | null = null;
  const score = (g: PlanGuess | null) => (g ? g.rooms.length * 10 + Math.min(g.walls.length, 9) : -1);
  for (const opt of [{}, { close: 2 }, { light: true }, { light: true, close: 2 }]) {
    const g = recognizeWith(img, opt);
    if (score(g) > score(best)) best = g;
    // la prima passata basta quasi sempre
    if (best && best.rooms.length >= 2 && !opt.close && !opt.light) break;
  }
  return best;
}

function recognizeWith(img: Raster, opt: { close?: number; light?: boolean }): PlanGuess | null {
  const { width: W, height: H } = img;
  const { mask, T, ink } = wallMask(img, opt);
  const bs = [...bands(mask, W, H, 'h', T), ...bands(mask, W, H, 'v', T)];
  if (bs.length < 3) return null;
  // scala: i muri esterni (i più spessi, pesati per lunghezza) sono circa 30 cm
  const ts = bs.flatMap((b) => Array(Math.max(1, Math.round((b.a1 - b.a0) / 10))).fill(b.t) as number[]).sort((a, b) => a - b);
  const tExt = ts[Math.floor(ts.length * 0.85)] || T;
  const tInt = ts[Math.floor(ts.length * 0.15)] || T;
  const cmPerPx = tExt / tInt > 1.6 ? 30 / tExt : 25 / tExt;

  const ls = lines(bs, T);
  alignCoords(ls, T);

  // muri: ogni linea diventa un tratto dall'inizio alla fine; i buchi abbastanza piccoli restano aperture
  type Raw = { o: 'h' | 'v'; c: number; t: number; a0: number; a1: number; gaps: Gap[] };
  const raws: Raw[] = [];
  for (const l of ls) {
    let cur: Raw | null = null;
    for (const [a, z] of l.segs) {
      if (cur) {
        const gap = (a - cur.a1) * cmPerPx;
        if (gap >= OPEN_MIN * 0.7 && gap <= OPEN_MAX) {
          cur.gaps.push([cur.a1, a, emptyGap(ink, W, H, l.o, l.c, l.t, cur.a1, a)]);
          cur.a1 = z;
          continue;
        }
        if (gap < OPEN_MIN * 0.7) {
          cur.a1 = z;
          continue;
        }
        raws.push(cur);
      }
      cur = { o: l.o, c: l.c, t: l.t, a0: a, a1: z, gaps: [] };
    }
    if (cur) raws.push(cur);
  }
  // via i tratti corti isolati (scritte grosse, simboli)
  const keep = raws.filter((r) => r.a1 - r.a0 >= Math.max(3 * r.t, 40 / cmPerPx));

  // gli estremi si agganciano all'asse del muro perpendicolare più vicino (angoli e innesti a T)
  for (const r of keep) {
    for (const end of ['a0', 'a1'] as const) {
      const pos = r[end];
      let best: number | null = null;
      let bd = Infinity;
      for (const q of keep) {
        if (q.o === r.o) continue;
        // q è perpendicolare: la sua coordinata c è lungo l'asse di r
        const reach = q.t / 2 + r.t / 2 + T * 1.5 + (8 / cmPerPx);
        const d = Math.abs(q.c - pos);
        if (d > reach) continue;
        if (r.c < q.a0 - r.t - T || r.c > q.a1 + r.t + T) continue;
        if (d < bd) {
          bd = d;
          best = q.c;
        }
      }
      // dove guardare per una porta accanto all'angolo: oltre l'estremo, oppure oltre il muro dell'angolo se lì il
      // muro perpendicolare finisce (angolo a L) e poco più in là ce n'è un altro
      const dir = end === 'a1' ? 1 : -1;
      let from = pos;
      if (best != null) {
        const q = keep.find((x) => x.o !== r.o && x.c === best)!;
        const corner = Math.min(Math.abs(q.a0 - r.c), Math.abs(q.a1 - r.c)) <= r.t + T * 2;
        r[end] = best;
        if (!corner) continue;
        from = best + (dir * q.t) / 2;
      }
      // solo i tramezzi: un muro esterno che si ferma è un angolo rientrante della casa, non una porta
      if (r.t >= tExt * 0.7) continue;
      // porta proprio accanto all'angolo: il muro si ferma a una porta di distanza dal muro perpendicolare.
      // Si allunga fino a lì e il buco diventa una porta.
      let hit: Raw | null = null;
      let hd = Infinity;
      for (const q of keep) {
        if (q.o === r.o || q.c === best) continue;
        if (r.c < q.a0 - r.t || r.c > q.a1 + r.t) continue;
        const clear = (q.c - from) * dir - q.t / 2;
        if (clear * cmPerPx < OPEN_MIN * 0.8 || clear * cmPerPx > 130) continue;
        if (clear < hd) {
          hd = clear;
          hit = q;
        }
      }
      if (hit) {
        const face = hit.c - (dir * hit.t) / 2;
        const s0 = dir > 0 ? Math.max(from, pos) : face;
        const s1 = dir > 0 ? face : Math.min(from, pos);
        r.gaps.push([s0, s1, emptyGap(ink, W, H, r.o, r.c, r.t, s0, s1)]);
        r[end] = hit.c;
      }
    }
    if (r.a1 < r.a0) [r.a0, r.a1] = [r.a1, r.a0];
  }
  // e viceversa, i perpendicolari che finiscono contro un muro arrivano fino al suo asse (già fatto sopra per tutti)

  const toPt = (r: Raw, s: number): Vec => (r.o === 'h' ? { x: s, y: r.c } : { x: r.c, y: s });
  // spezza i muri dove un altro muro si innesta o li incrocia: serve per angoli puliti e stanze chiuse
  const walls: { a: Vec; b: Vec; t: number; gaps: Gap[]; o: 'h' | 'v' }[] = [];
  for (const r of keep) {
    const cuts = new Set<number>();
    for (const q of keep) {
      if (q.o === r.o) continue;
      if (q.c <= r.a0 + 1 || q.c >= r.a1 - 1) continue;
      if (r.c >= q.a0 - 1 && r.c <= q.a1 + 1) cuts.add(q.c);
    }
    const stops = [r.a0, ...[...cuts].sort((a, b) => a - b), r.a1];
    for (let i = 0; i < stops.length - 1; i++) {
      const s0 = stops[i];
      const s1 = stops[i + 1];
      if (s1 - s0 < 1) continue;
      const gaps = r.gaps.filter(([g0, g1]) => g0 >= s0 - 1 && g1 <= s1 + 1).map(([g0, g1, e]) => [g0 - s0, g1 - s0, e] as Gap);
      walls.push({ a: toPt(r, s0), b: toPt(r, s1), t: r.t, gaps, o: r.o });
    }
  }
  if (walls.length < 3) return null;

  // stanze: si rasterizzano i muri (aperture chiuse) e si cercano gli spazi chiusi che non toccano il bordo
  const g = Math.max(2, Math.round(T / 2));
  const GW = Math.ceil(W / g) + 2;
  const GH = Math.ceil(H / g) + 2;
  const grid = new Int32Array(GW * GH); // 0 libero, -1 muro, -2 fuori, >0 stanza
  for (const w of walls) {
    const x0 = Math.min(w.a.x, w.b.x) - (w.o === 'v' ? w.t / 2 : 0);
    const x1 = Math.max(w.a.x, w.b.x) + (w.o === 'v' ? w.t / 2 : 0);
    const y0 = Math.min(w.a.y, w.b.y) - (w.o === 'h' ? w.t / 2 : 0);
    const y1 = Math.max(w.a.y, w.b.y) + (w.o === 'h' ? w.t / 2 : 0);
    // gli estremi si allungano di mezzo spessore, così gli angoli si chiudono
    const ex = w.o === 'h' ? w.t / 2 + 1 : 0;
    const ey = w.o === 'v' ? w.t / 2 + 1 : 0;
    for (let gy = Math.floor((y0 - ey) / g) + 1; gy <= Math.ceil((y1 + ey) / g) + 1; gy++)
      for (let gx = Math.floor((x0 - ex) / g) + 1; gx <= Math.ceil((x1 + ex) / g) + 1; gx++) if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) grid[gy * GW + gx] = -1;
  }
  const fill = (sx: number, sy: number, v: number) => {
    const st = [sy * GW + sx];
    grid[st[0]] = v;
    let n = 0;
    while (st.length) {
      const i = st.pop()!;
      n++;
      const x = i % GW;
      const y = (i - x) / GW;
      for (const j of [x > 0 ? i - 1 : -1, x < GW - 1 ? i + 1 : -1, y > 0 ? i - GW : -1, y < GH - 1 ? i + GW : -1]) {
        if (j >= 0 && grid[j] === 0) {
          grid[j] = v;
          st.push(j);
        }
      }
    }
    return n;
  };
  fill(0, 0, -2);
  const rooms: { poly: Vec[]; area: number }[] = [];
  let id = 1;
  const cellCm2 = (g * cmPerPx) ** 2;
  for (let i = 0; i < GW * GH; i++) {
    if (grid[i] !== 0) continue;
    const n = fill(i % GW, Math.floor(i / GW), id);
    const area = (n * cellCm2) / 10000;
    if (area >= 1.2) {
      const poly = contour(grid, GW, GH, id).map((q) => ({ x: (q.x - 1) * g, y: (q.y - 1) * g }));
      if (poly.length >= 4) rooms.push({ poly, area });
    }
    id++;
  }

  const outdoor = outdoorPockets(grid, GW, GH, g, ink, W, H, cmPerPx);

  // muro esterno: da un lato c'è il fuori
  const isOut = (p: Vec) => {
    const gx = Math.floor(p.x / g) + 1;
    const gy = Math.floor(p.y / g) + 1;
    return gx < 0 || gy < 0 || gx >= GW || gy >= GH || grid[gy * GW + gx] === -2;
  };
  const out: PlanWall[] = walls.map((w) => {
    const m = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
    const off = w.t / 2 + g * 2;
    const n = w.o === 'h' ? { x: 0, y: 1 } : { x: 1, y: 0 };
    const ext = isOut({ x: m.x + n.x * off, y: m.y + n.y * off }) || isOut({ x: m.x - n.x * off, y: m.y - n.y * off });
    return { a: w.a, b: w.b, t: w.t, ext, gaps: w.gaps };
  });
  const xs = out.flatMap((w) => [w.a.x, w.b.x]);
  const ys = out.flatMap((w) => [w.a.y, w.b.y]);
  return { walls: out, rooms, outdoor, cmPerPx, T, box: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } };
}

/**
 * Terrazzi e balconi. Nelle piante il balcone sta fuori dai muri ed è chiuso da una linea sottile (la ringhiera o il
 * parapetto), che il riconoscimento dei muri scarta. Qui si rifà il «fuori» bloccando anche le linee sottili:
 * le zone che restano chiuse, appoggiate alla facciata per almeno 80 cm, abbastanza rettangolari e grandi
 * tra 1,2 e 80 m², sono terrazzi o balconi. Le scritte e le quote raramente chiudono zone così.
 */
function outdoorPockets(grid: Int32Array, GW: number, GH: number, g: number, ink: Uint8Array, W: number, H: number, cmPerPx: number): { poly: Vec[]; area: number }[] {
  const N = GW * GH;
  // celle con inchiostro (anche un solo pixel), poi dilatate di una cella: chiude i piccoli buchi delle ringhiere disegnate
  const inked = new Uint8Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (ink[y * W + x]) inked[(Math.floor(y / g) + 1) * GW + Math.floor(x / g) + 1] = 1;
  const blocked = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (grid[i] !== -2) {
      blocked[i] = 1;
      continue;
    }
    const x = i % GW;
    const y = (i - x) / GW;
    for (let dy = -1; dy <= 1 && !blocked[i]; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < GW && yy < GH && inked[yy * GW + xx]) {
          blocked[i] = 1;
          break;
        }
      }
  }
  // il vero fuori: dal bordo dell'immagine
  const seen = new Uint8Array(N);
  const flood = (start: number, keep?: number[]) => {
    const st = [start];
    seen[start] = 1;
    while (st.length) {
      const i = st.pop()!;
      keep?.push(i);
      const x = i % GW;
      for (const j of [x > 0 ? i - 1 : -1, x < GW - 1 ? i + 1 : -1, i - GW, i + GW]) {
        if (j >= 0 && j < N && !seen[j] && !blocked[j]) {
          seen[j] = 1;
          st.push(j);
        }
      }
    }
  };
  for (let x = 0; x < GW; x++)
    for (const y of [0, GH - 1]) if (!blocked[y * GW + x] && !seen[y * GW + x]) flood(y * GW + x);
  for (let y = 0; y < GH; y++)
    for (const x of [0, GW - 1]) if (!blocked[y * GW + x] && !seen[y * GW + x]) flood(y * GW + x);
  const cell = g * cmPerPx;
  const out: { poly: Vec[]; area: number }[] = [];
  for (let i = 0; i < N; i++) {
    if (seen[i] || blocked[i]) continue;
    const cells: number[] = [];
    flood(i, cells);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    let touch = 0;
    for (const c of cells) {
      const x = c % GW;
      const y = (c - x) / GW;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      // vicino a un muro (entro la cella di inchiostro e quella della dilatazione)
      let near = false;
      for (let dy = -3; dy <= 3 && !near; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < GW && yy < GH && grid[yy * GW + xx] === -1) {
            near = true;
            break;
          }
        }
      if (near) touch++;
    }
    // tolta la dilatazione, la zona si allarga di una cella per lato
    const bw = (x1 - x0 + 3) * cell;
    const bh = (y1 - y0 + 3) * cell;
    const area = (bw * bh) / 10000;
    const fillRatio = cells.length / ((x1 - x0 + 1) * (y1 - y0 + 1));
    // lungo la facciata: le celle vicine ai muri formano almeno una striscia di 80 cm
    if (area < 1.2 || area > 80 || Math.min(bw, bh) < 80 || fillRatio < 0.75 || touch * cell < 80) continue;
    const px = (gx: number) => (gx - 1) * g;
    const poly = [
      { x: px(x0 - 1), y: px(y0 - 1) },
      { x: px(x1 + 2), y: px(y0 - 1) },
      { x: px(x1 + 2), y: px(y1 + 2) },
      { x: px(x0 - 1), y: px(y1 + 2) },
    ];
    out.push({ poly, area });
  }
  return out;
}

/** contorno esterno di una zona della griglia, come poligono di vertici della griglia (solo angoli) */
function contour(grid: Int32Array, GW: number, GH: number, id: number): Vec[] {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < GW && y < GH && grid[y * GW + x] === id;
  // lati di cella orientati con la zona a sinistra… qui a destra, in coordinate schermo (y verso il basso)
  const next = new Map<string, [number, number][]>();
  const add = (ax: number, ay: number, bx: number, by: number) => {
    const k = `${ax},${ay}`;
    const l = next.get(k) ?? [];
    l.push([bx, by]);
    next.set(k, l);
  };
  let start: [number, number] | null = null;
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x, y - 1)) {
        add(x, y, x + 1, y);
        start ??= [x, y];
      }
      if (!inside(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!inside(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!inside(x - 1, y)) add(x, y + 1, x, y);
    }
  if (!start) return [];
  const pts: [number, number][] = [];
  let cur = start;
  let prev: [number, number] = [start[0] - 1, start[1]];
  for (let guard = 0; guard < GW * GH * 4; guard++) {
    pts.push(cur);
    const opts = next.get(`${cur[0]},${cur[1]}`);
    if (!opts?.length) break;
    // al bivio si gira a destra: si resta sul contorno esterno
    const dIn = [cur[0] - prev[0], cur[1] - prev[1]];
    opts.sort((a, b) => turn(dIn, [a[0] - cur[0], a[1] - cur[1]]) - turn(dIn, [b[0] - cur[0], b[1] - cur[1]]));
    const nx = opts.shift()!;
    prev = cur;
    cur = nx;
    if (cur[0] === start[0] && cur[1] === start[1]) break;
  }
  // solo gli angoli: via i punti allineati
  const out: Vec[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[i];
    const c = pts[(i + 1) % pts.length];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0) out.push({ x: b[0], y: b[1] });
  }
  return out;
}
/** 0 = a destra, 1 = dritto, 2 = a sinistra (y verso il basso) */
function turn(d: number[], e: number[]) {
  const cr = d[0] * e[1] - d[1] * e[0];
  if (cr > 0) return 0;
  if (cr === 0 && d[0] * e[0] + d[1] * e[1] > 0) return 1;
  return cr < 0 ? 2 : 3;
}

/**
 * Dal riconoscimento al progetto: pixel → centimetri con la scala data, muri con spessore, porte nei tramezzi,
 * finestre nei muri esterni, stanze col loro poligono. L'immagine resta sotto, alla stessa scala, per controllare.
 */
export function guessToProject(gs: PlanGuess, cmPerPx: number, opts: { name?: string; src?: string; natural?: { w: number; h: number }; factor?: number } = {}): Project {
  const k = cmPerPx;
  const ox = gs.box.x0;
  const oy = gs.box.y0;
  const P = (q: Vec): Vec => ({ x: Math.round((q.x - ox) * k), y: Math.round((q.y - oy) * k) });
  let p = emptyProject(opts.name ?? 'La mia casa');
  const nodes = new Map<string, string>();
  const node = (q: Vec) => {
    const key = `${q.x},${q.y}`;
    let id = nodes.get(key);
    if (!id) {
      // nodi a meno di 3 cm sono lo stesso nodo
      const near = [...nodes.entries()].find(([kk]) => {
        const [x, y] = kk.split(',').map(Number);
        return Math.abs(x - q.x) <= 3 && Math.abs(y - q.y) <= 3;
      });
      if (near) return near[1];
      id = uid('n');
      nodes.set(key, id);
      p.nodes.push({ id, x: q.x, y: q.y });
    }
    return id;
  };
  for (const w of gs.walls) {
    const a = P(w.a);
    const b = P(w.b);
    if (Math.hypot(a.x - b.x, a.y - b.y) < 5) continue;
    const t = Math.round(w.t * k);
    const thickness = w.ext ? Math.min(50, Math.max(15, t)) : Math.min(25, Math.max(6, t));
    const wall = { id: uid('w'), a: node(a), b: node(b), thickness, height: p.ceiling, kind: w.ext ? ('ext' as const) : ('int' as const) };
    if (wall.a === wall.b) continue;
    p.walls.push(wall);
    const len = Math.hypot(a.x - b.x, a.y - b.y);
    for (const [g0, g1, empty] of w.gaps) {
      const width = Math.round((g1 - g0) * k);
      if (width < 40) continue;
      const offset = Math.round(((g0 + g1) / 2) * k);
      if (offset - width / 2 < 0 || offset + width / 2 > len + 1) continue;
      // nei muri esterni: buco con le righe della finestra disegnate = finestra, buco vuoto = porta d'ingresso
      const window = w.ext && width >= 50 && !(empty && width <= 120);
      const o: Opening = {
        id: uid('o'),
        wallId: wall.id,
        kind: window ? 'window' : width > 110 ? 'gap' : 'door',
        offset,
        width: Math.min(width, Math.round(len)),
        height: window ? 140 : 210,
        sill: window ? 90 : 0,
        hinge: 'end',
        side: 1,
      };
      p.openings.push(o);
    }
  }
  // nomi indicativi dalla superficie, da correggere: la più grande è il soggiorno, le piccolissime ripostigli
  const rooms = [...gs.rooms].sort((a, b) => b.area - a.area);
  const count = new Map<string, number>();
  p.rooms = rooms.map((r, i) => {
    const area = r.area * (k / gs.cmPerPx) ** 2;
    const xs = r.poly.map((q) => q.x);
    const ys = r.poly.map((q) => q.y);
    const bw = Math.max(...xs) - Math.min(...xs);
    const bh = Math.max(...ys) - Math.min(...ys);
    const long = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh)) > 2.5;
    const base = rooms.length === 1 ? 'Stanza' : i === 0 ? 'Soggiorno' : area < 2 ? 'Ripostiglio' : area < 4 && long ? 'Disimpegno' : area < 3 ? 'Ripostiglio' : area < 7 ? 'Bagno' : 'Camera';
    const c = (count.get(base) ?? 0) + 1;
    count.set(base, c);
    return { id: uid('r'), name: c > 1 ? `${base} ${c}` : base, floor: base === 'Bagno' ? ('tiles-light' as const) : ('parquet' as const), poly: r.poly.map(P) };
  });
  // terrazzi e balconi: si attaccano alla facciata, con la ringhiera sugli altri lati (poi si cambia il tipo)
  for (const o of gs.outdoor ?? []) {
    const xs = o.poly.map((q) => q.x);
    const ys = o.poly.map((q) => q.y);
    p = addTerrace(p, P({ x: Math.min(...xs), y: Math.min(...ys) }), P({ x: Math.max(...xs), y: Math.max(...ys) }), 'metal').p;
  }
  if (opts.src && opts.natural) {
    const f = opts.factor ?? 1; // pixel dell'immagine analizzata per pixel dell'originale
    p = { ...p, background: { src: opts.src, x: Math.round(-ox * k), y: Math.round(-oy * k), scale: k * f, opacity: 0.35, visible: true, naturalW: opts.natural.w, naturalH: opts.natural.h } };
  }
  // porte che si aprono dentro le stanze, con la cerniera verso l'angolo
  const q = p;
  return { ...q, openings: q.openings.map((o) => orientOpening(q, o)) };
}

/** carica un'immagine in un Raster ridimensionato (lato lungo al massimo `max` pixel) */
export async function rasterFromImage(img: HTMLImageElement, max = 1600): Promise<{ raster: Raster; factor: number }> {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * s);
  const h = Math.round(img.naturalHeight * s);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  return { raster: { data: d.data, width: w, height: h }, factor: s };
}
