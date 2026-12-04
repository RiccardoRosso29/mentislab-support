import { FLOOR_TEX, pbrMaps } from './texlib';
import * as THREE from 'three';

/**
 * Pavimenti procedurali ad alta risoluzione, disegnati in centimetri veri:
 * parquet a doghe di rovere sfalsate, gres 60×60 effetto pietra, cotto 30×30, ceramica 20×20, microcemento.
 * Ogni pavimento ha anche la sua mappa di ruvidità (le fughe sono opache, la piastrella lucida),
 * così nel render fotorealistico i riflessi si comportano come su un pavimento vero.
 */
import type { FloorMaterial } from '../model/types';
export type FloorKind = FloorMaterial;

/** lato reale delle texture fotografiche, in metri (vince sulla tabella qui sotto) */
const PHOTO_REPEAT = Object.fromEntries(Object.entries(FLOOR_TEX).map(([k, t]) => [k, t.cm / 100]));

/** quanti metri copre una ripetizione della texture */
export const FLOOR_REPEAT_M: Record<FloorKind, number> = {
  parquet: 1.6,
  'parquet-dark': 1.6,
  'oak-light': 1.6,
  'wood-tiles': 1.6,
  herringbone: 1.2,
  slate: 1.2,
  terrazzo: 1,
  cementine: 0.8,
  hexagon: 1,
  gres: 1.2,
  marble: 2.4,
  'tiles-warm': 1.2,
  'tiles-light': 0.8,
  concrete: 2,
  carpet: 1,
  'oak-grey': 1.6,
  'tiles-black': 1.2,
  travertine: 1.2,
  'tiles-green': 0.4,
  decking: 1.4,
  'outdoor-tiles': 1.2,
  porphyry: 0.8,
  grass: 1.5,
  gravel: 1,
  ...PHOTO_REPEAT,
};
/** ruvidità media: moltiplicata per la mappa */
export const FLOOR_ROUGH: Record<FloorKind, number> = {
  parquet: 0.55,
  'parquet-dark': 0.5,
  'oak-light': 0.6,
  'wood-tiles': 0.5,
  herringbone: 0.55,
  slate: 0.6,
  terrazzo: 0.25,
  cementine: 0.45,
  hexagon: 0.55,
  gres: 0.45,
  marble: 0.16,
  'tiles-warm': 0.8,
  'tiles-light': 0.3,
  concrete: 0.7,
  carpet: 0.62,
  'oak-grey': 0.6,
  'tiles-black': 0.55,
  travertine: 0.5,
  'tiles-green': 0.18,
  decking: 0.75,
  'outdoor-tiles': 0.8,
  porphyry: 0.85,
  grass: 0.95,
  gravel: 0.95,
};

export const PX = 1024;

export function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** rumore a macchie morbide (somma di cerchi sfumati): pietra, cemento, variazioni di tono */
export function mottle(g: CanvasRenderingContext2D, rnd: () => number, n: number, r0: number, r1: number, rgb: string, a: number, x0 = 0, y0 = 0, w = PX, h = PX) {
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * w;
    const y = y0 + rnd() * h;
    const r = r0 + rnd() * (r1 - r0);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${a * rnd()})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

export function canvases() {
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = PX;
    return c;
  };
  const col = mk();
  const rough = mk();
  return { col, rough, g: col.getContext('2d')!, r: rough.getContext('2d')! };
}

function parquet(tone = { h: 30, s: 38, l: 52 }, seed = 11) {
  const { col, rough, g, r } = canvases();
  const rnd = rng(seed);
  const cm = PX / 160; // 1024 px = 160 cm
  const plankW = 16 * cm;
  r.fillStyle = '#8c8c8c';
  r.fillRect(0, 0, PX, PX);
  for (let row = 0; row < PX / plankW; row++) {
    const y = row * plankW;
    let x = -rnd() * 120 * cm;
    while (x < PX) {
      const len = (70 + rnd() * 90) * cm;
      // tono della doga: rovere naturale, un po' diverso per ognuna
      const l = tone.l + rnd() * 12;
      const h = tone.h + rnd() * 6;
      const s = tone.s + rnd() * 14;
      const draw = (ox: number) => {
        g.fillStyle = `hsl(${h} ${s}% ${l}%)`;
        g.fillRect(x + ox, y, len, plankW);
        // venature: linee lunghe e ondulate nel senso della doga
        g.save();
        g.beginPath();
        g.rect(x + ox, y, len, plankW);
        g.clip();
        for (let k = 0; k < 22; k++) {
          const yy = y + rnd() * plankW;
          const amp = 0.6 + rnd() * 2.2;
          const fr = 0.004 + rnd() * 0.01;
          const ph = rnd() * 6;
          g.strokeStyle = `hsla(${h - 4} ${s + 8}% ${l - 14 - rnd() * 10}% / ${0.18 + rnd() * 0.25})`;
          g.lineWidth = 0.6 + rnd() * 1.4;
          g.beginPath();
          for (let t = 0; t <= len; t += 6) {
            const py = yy + Math.sin(ph + t * fr) * amp + Math.sin(t * fr * 3.1) * amp * 0.3;
            if (t === 0) g.moveTo(x + ox + t, py);
            else g.lineTo(x + ox + t, py);
          }
          g.stroke();
        }
        // nodi, ogni tanto
        if (rnd() < 0.25) {
          const kx = x + ox + rnd() * len;
          const ky = y + plankW * (0.3 + rnd() * 0.4);
          const gr = g.createRadialGradient(kx, ky, 0, kx, ky, 6 + rnd() * 6);
          gr.addColorStop(0, `hsla(${h - 8} 45% ${l - 30}% / .7)`);
          gr.addColorStop(1, `hsla(${h} 40% ${l}% / 0)`);
          g.fillStyle = gr;
          g.fillRect(kx - 14, ky - 14, 28, 28);
        }
        mottle(g, rnd, 6, 20, 60, '255,240,220', 0.12, x + ox, y, len, plankW);
        g.restore();
        // fuga smussata tra le doghe
        g.fillStyle = 'rgba(45,25,10,.55)';
        g.fillRect(x + ox, y, 1.6, plankW);
        g.fillRect(x + ox, y, len, 1.4);
        r.fillStyle = '#d8d8d8';
        r.fillRect(x + ox, y, 2, plankW);
        r.fillRect(x + ox, y, len, 2);
        const v = 120 + Math.round(rnd() * 40);
        r.fillStyle = `rgb(${v},${v},${v})`;
        r.fillRect(x + ox + 2, y + 2, len - 2, plankW - 2);
      };
      draw(0);
      if (x < 0) draw(PX); // la texture si ripete: la doga tagliata a sinistra continua a destra
      x += len;
    }
  }
  return { col, rough };
}

function tiles(opts: { tileCm: number; spanCm: number; hue: number; sat: number; light: number; vary: number; grout: string; stone: boolean; seed: number }) {
  const { col, rough, g, r } = canvases();
  const rnd = rng(opts.seed);
  const cm = PX / opts.spanCm;
  const t = opts.tileCm * cm;
  const gw = Math.max(2, 0.3 * cm);
  g.fillStyle = opts.grout;
  g.fillRect(0, 0, PX, PX);
  r.fillStyle = '#e6e6e6';
  r.fillRect(0, 0, PX, PX);
  for (let iy = 0; iy < PX / t; iy++)
    for (let ix = 0; ix < PX / t; ix++) {
      const x = ix * t + gw / 2;
      const y = iy * t + gw / 2;
      const w = t - gw;
      const l = opts.light + (rnd() - 0.5) * opts.vary;
      g.fillStyle = `hsl(${opts.hue + (rnd() - 0.5) * 4} ${opts.sat}% ${l}%)`;
      g.fillRect(x, y, w, w);
      g.save();
      g.beginPath();
      g.rect(x, y, w, w);
      g.clip();
      if (opts.stone) {
        mottle(g, rnd, 40, 10, 60, '0,0,0', 0.08, x, y, w, w);
        mottle(g, rnd, 30, 8, 40, '255,255,255', 0.12, x, y, w, w);
        for (let k = 0; k < 400; k++) {
          g.fillStyle = `rgba(${rnd() < 0.5 ? '30,30,30' : '255,255,255'},${rnd() * 0.18})`;
          g.fillRect(x + rnd() * w, y + rnd() * w, 1.5, 1.5);
        }
      } else mottle(g, rnd, 10, 20, 80, '0,0,0', 0.06, x, y, w, w);
      // spigolo appena più chiaro: la piastrella ha un bordo arrotondato
      g.strokeStyle = 'rgba(255,255,255,.25)';
      g.lineWidth = 1.5;
      g.strokeRect(x + 1, y + 1, w - 2, w - 2);
      g.restore();
      const v = 110 + Math.round(rnd() * 30);
      r.fillStyle = `rgb(${v},${v},${v})`;
      r.fillRect(x, y, w, w);
    }
  return { col, rough };
}

function concrete() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(5);
  g.fillStyle = '#b9b5ae';
  g.fillRect(0, 0, PX, PX);
  mottle(g, rnd, 260, 20, 140, '90,85,80', 0.16);
  mottle(g, rnd, 200, 20, 120, '240,236,230', 0.16);
  // le macchie vicino ai bordi si ripetono dall'altra parte: niente cuciture visibili
  g.drawImage(col, PX / 2, 0, PX / 2, PX, 0, 0, PX / 2, PX);
  r.fillStyle = '#a0a0a0';
  r.fillRect(0, 0, PX, PX);
  mottle(r, rnd, 160, 30, 160, '255,255,255', 0.2);
  return { col, rough };
}

/**
 * spina di pesce (taglio a 45°, «spina ungherese»): colonne di listelli che si incontrano a V.
 * Tutto è multiplo della texture, così si ripete senza cuciture; il tono di ogni listello dipende
 * solo dalla sua posizione nella ripetizione.
 */
function herringbone() {
  const { col, rough, g, r } = canvases();
  const cols = 6; // colonne nella texture (120 cm → 20 cm l'una)
  const rows = 12; // listelli per colonna (10 cm di altezza verticale)
  const cw = PX / cols;
  const hh = PX / rows;
  g.fillStyle = '#4a2f1c';
  g.fillRect(0, 0, PX, PX);
  r.fillStyle = '#d0d0d0';
  r.fillRect(0, 0, PX, PX);
  const tone = (c: number, k: number) => {
    const rnd = rng(1 + c * 97 + (((k % rows) + rows) % rows) * 13);
    rnd();
    return { l: 50 + rnd() * 14, h: 29 + rnd() * 7, s: 38 + rnd() * 14, rnd };
  };
  for (let c = 0; c < cols; c++) {
    const x0 = c * cw;
    const up = c % 2 === 0;
    for (let k = -3; k < rows + 3; k++) {
      const y = k * hh;
      const t = tone(c, k);
      // parallelogramma: lati verticali sui bordi della colonna, lati lunghi a 45°
      const pts = up
        ? [[x0, y + cw], [x0 + cw, y], [x0 + cw, y + hh], [x0, y + cw + hh]]
        : [[x0, y], [x0 + cw, y + cw], [x0 + cw, y + cw + hh], [x0, y + hh]];
      const path = new Path2D();
      path.moveTo(pts[0][0], pts[0][1] + 0.8);
      path.lineTo(pts[1][0], pts[1][1] + 0.8);
      path.lineTo(pts[2][0], pts[2][1] - 0.8);
      path.lineTo(pts[3][0], pts[3][1] - 0.8);
      path.closePath();
      g.fillStyle = `hsl(${t.h} ${t.s}% ${t.l}%)`;
      g.fill(path);
      g.save();
      g.clip(path);
      for (let n = 0; n < 9; n++) {
        const off = t.rnd() * hh;
        g.strokeStyle = `hsla(${t.h - 4} ${t.s + 8}% ${t.l - 16 - t.rnd() * 8}% / ${0.18 + t.rnd() * 0.22})`;
        g.lineWidth = 0.6 + t.rnd();
        g.beginPath();
        g.moveTo(x0, (up ? y + cw : y) + off);
        g.lineTo(x0 + cw, (up ? y : y + cw) + off + (t.rnd() - 0.5) * 3);
        g.stroke();
      }
      mottle(g, t.rnd, 3, 15, 40, '255,240,220', 0.12, x0, y, cw, cw + hh);
      g.restore();
      const v = 120 + Math.round(t.rnd() * 40);
      r.fillStyle = `rgb(${v},${v},${v})`;
      r.fill(path);
    }
  }
  return { col, rough };
}

/** marmo bianco in lastre 120 × 120 con venature grigie morbide */
function marble() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(31);
  const cm = PX / 240;
  g.fillStyle = '#ecebe7';
  g.fillRect(0, 0, PX, PX);
  mottle(g, rnd, 80, 40, 200, '210,205,198', 0.25);
  const vein = (w: number, a: number) => {
    let x = rnd() * PX;
    let y = -20;
    const ang = 0.6 + rnd() * 0.5;
    g.strokeStyle = `rgba(120,118,115,${a})`;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    while (y < PX + 20) {
      x += Math.cos(ang) * 12 + (rnd() - 0.5) * 14;
      y += Math.sin(ang) * 12 + rnd() * 6;
      g.lineTo(x, y);
    }
    g.stroke();
  };
  for (let i = 0; i < 6; i++) vein(1 + rnd() * 2.5, 0.25 + rnd() * 0.25);
  for (let i = 0; i < 14; i++) vein(0.5 + rnd(), 0.12 + rnd() * 0.15);
  g.filter = 'blur(0.6px)';
  g.drawImage(col, 0, 0);
  g.filter = 'none';
  // fughe sottili fra le lastre
  g.fillStyle = 'rgba(160,155,148,.8)';
  r.fillStyle = '#404040';
  r.fillRect(0, 0, PX, PX);
  for (const k of [0, 120 * cm]) {
    g.fillRect(k, 0, 1.5, PX);
    g.fillRect(0, k, PX, 1.5);
    r.fillStyle = '#c0c0c0';
    r.fillRect(k, 0, 2, PX);
    r.fillRect(0, k, PX, 2);
  }
  return { col, rough };
}

/** moquette: fibra fitta a puntini, quasi senza riflessi */
function carpet() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(41);
  g.fillStyle = '#8f8a84';
  g.fillRect(0, 0, PX, PX);
  for (let i = 0; i < 90000; i++) {
    const v = 110 + Math.round(rnd() * 60);
    g.fillStyle = `rgba(${v},${v - 4},${v - 8},.5)`;
    g.fillRect(rnd() * PX, rnd() * PX, 1.4, 1.4);
  }
  mottle(g, rnd, 60, 30, 120, '60,58,55', 0.08);
  r.fillStyle = '#f0f0f0';
  r.fillRect(0, 0, PX, PX);
  return { col, rough };
}

/** pavimento alla veneziana: base chiara con scaglie di marmo di colori diversi, levigato e lucido */
function terrazzo() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(53);
  g.fillStyle = '#e8e3d9';
  g.fillRect(0, 0, PX, PX);
  mottle(g, rnd, 60, 30, 120, '200,192,180', 0.2);
  const cm = PX / 100;
  const pal = ['#b9b2a6', '#8c867c', '#d6b49a', '#6f6a63', '#c9c4ba', '#a3765a', '#f4f1ea', '#7d8a86'];
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * PX;
    const y = rnd() * PX;
    const s = (0.25 + rnd() * rnd() * 1.6) * cm;
    g.fillStyle = pal[Math.floor(rnd() * pal.length)];
    const n = 4 + Math.floor(rnd() * 3);
    const a0 = rnd() * 6;
    for (const ox of [0, x < s * 2 ? PX : x > PX - s * 2 ? -PX : 0])
      for (const oy of [0, y < s * 2 ? PX : y > PX - s * 2 ? -PX : 0]) {
        g.beginPath();
        for (let k = 0; k < n; k++) {
          const a = a0 + (k / n) * Math.PI * 2;
          const rr = s * (0.6 + rnd() * 0.5);
          g.lineTo(x + ox + Math.cos(a) * rr, y + oy + Math.sin(a) * rr);
        }
        g.fill();
      }
  }
  r.fillStyle = '#5a5a5a';
  r.fillRect(0, 0, PX, PX);
  mottle(r, rnd, 80, 30, 120, '255,255,255', 0.1);
  return { col, rough };
}

/** cementine decorate 20 × 20: cerchi agli angoli che si uniscono in rosoni, rombo al centro */
function cementine() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(61);
  const n = 4; // 4 × 4 piastrelle in 80 cm
  const t = PX / n;
  r.fillStyle = '#808080';
  r.fillRect(0, 0, PX, PX);
  for (let iy = 0; iy < n; iy++)
    for (let ix = 0; ix < n; ix++) {
      const x = ix * t;
      const y = iy * t;
      g.save();
      g.beginPath();
      g.rect(x, y, t, t);
      g.clip();
      g.fillStyle = '#ece6da';
      g.fillRect(x, y, t, t);
      // quarti di cerchio agli angoli
      g.fillStyle = '#3f5872';
      for (const [cx, cy] of [[x, y], [x + t, y], [x, y + t], [x + t, y + t]]) {
        g.beginPath();
        g.arc(cx, cy, t * 0.34, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#ece6da';
      for (const [cx, cy] of [[x, y], [x + t, y], [x, y + t], [x + t, y + t]]) {
        g.beginPath();
        g.arc(cx, cy, t * 0.2, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#c0704f';
      for (const [cx, cy] of [[x, y], [x + t, y], [x, y + t], [x + t, y + t]]) {
        g.beginPath();
        g.arc(cx, cy, t * 0.09, 0, Math.PI * 2);
        g.fill();
      }
      // rombo centrale con un fiore a quattro petali
      const c = { x: x + t / 2, y: y + t / 2 };
      g.fillStyle = '#7f9a8c';
      g.beginPath();
      g.moveTo(c.x, c.y - t * 0.22);
      g.lineTo(c.x + t * 0.22, c.y);
      g.lineTo(c.x, c.y + t * 0.22);
      g.lineTo(c.x - t * 0.22, c.y);
      g.closePath();
      g.fill();
      g.fillStyle = '#ece6da';
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        g.beginPath();
        g.ellipse(c.x + Math.cos(a) * t * 0.07, c.y + Math.sin(a) * t * 0.07, t * 0.06, t * 0.03, a, 0, Math.PI * 2);
        g.fill();
      }
      mottle(g, rnd, 8, 20, 70, '120,100,80', 0.08, x, y, t, t);
      g.restore();
      // fuga sottile
      g.fillStyle = 'rgba(150,140,125,.9)';
      g.fillRect(x, y, t, 1.5);
      g.fillRect(x, y, 1.5, t);
      r.fillStyle = '#b0b0b0';
      r.fillRect(x, y, t, 2);
      r.fillRect(x, y, 2, t);
    }
  return { col, rough };
}

/** esagonette in cotto (lato ~10 cm), posate a nido d'ape */
function hexagon() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(71);
  const cols = 7;
  const rows = 8;
  const w = PX / cols; // larghezza di un esagono (punte in alto)
  const vs = PX / rows; // passo verticale
  const R = vs / 1.5;
  g.fillStyle = '#d9cbb8';
  g.fillRect(0, 0, PX, PX);
  r.fillStyle = '#d8d8d8';
  r.fillRect(0, 0, PX, PX);
  for (let iy = -1; iy <= rows; iy++)
    for (let ix = -1; ix <= cols; ix++) {
      const cx = ix * w + (((iy % 2) + 2) % 2 ? w / 2 : 0);
      const cy = iy * vs;
      const tr = rng(1 + (((ix % cols) + cols) % cols) * 31 + (((iy % rows) + rows) % rows) * 7);
      const l = 46 + tr() * 12;
      const path = new Path2D();
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 6 + (k * Math.PI) / 3;
        path.lineTo(cx + Math.cos(a) * (R - 2) * 0.98, cy + Math.sin(a) * (R - 2) * 0.98);
      }
      path.closePath();
      g.fillStyle = `hsl(${16 + tr() * 6} ${44 + tr() * 10}% ${l}%)`;
      g.fill(path);
      g.save();
      g.clip(path);
      mottle(g, tr, 5, 10, 40, '80,40,20', 0.12, cx - R, cy - R, R * 2, R * 2);
      g.restore();
      const v = 140 + Math.round(rnd() * 40);
      r.fillStyle = `rgb(${v},${v},${v})`;
      r.fill(path);
    }
  return { col, rough };
}

/** doghe da esterno: tutte uguali, con la fuga scura tra una e l'altra e le teste sfalsate */
function decking() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(31);
  const cm = PX / 140;
  const bw = 14 * cm;
  const gap = 0.8 * cm;
  g.fillStyle = '#3b2c22';
  g.fillRect(0, 0, PX, PX);
  r.fillStyle = '#f0f0f0';
  r.fillRect(0, 0, PX, PX);
  for (let row = 0; row < PX / bw; row++) {
    const y = row * bw;
    const off = (row % 2) * 70 * cm;
    for (const x0 of [-off, 140 * cm - off]) {
      const l = 38 + rnd() * 8;
      g.fillStyle = `hsl(${26 + rnd() * 5} ${36 + rnd() * 8}% ${l}%)`;
      g.fillRect(x0 + gap / 2, y + gap / 2, 140 * cm - gap, bw - gap);
      g.save();
      g.beginPath();
      g.rect(x0, y, 140 * cm, bw);
      g.clip();
      // righe di fresatura antiscivolo lungo la doga
      for (let k = 1; k < 6; k++) {
        g.strokeStyle = 'rgba(0,0,0,.12)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x0, y + (bw * k) / 6);
        g.lineTo(x0 + 140 * cm, y + (bw * k) / 6);
        g.stroke();
      }
      mottle(g, rnd, 12, 20, 80, '0,0,0', 0.05, x0, y, 140 * cm, bw);
      g.restore();
      const v = 120 + Math.round(rnd() * 20);
      r.fillStyle = `rgb(${v},${v},${v})`;
      r.fillRect(x0 + gap / 2, y + gap / 2, 140 * cm - gap, bw - gap);
    }
  }
  return { col, rough };
}

/** cubetti di porfido 10 × 10 in file sfalsate, toni dal rosso al grigio */
function porphyry() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(41);
  const cm = PX / 80;
  const t = 10 * cm;
  g.fillStyle = '#5e5a55';
  g.fillRect(0, 0, PX, PX);
  r.fillStyle = '#f2f2f2';
  r.fillRect(0, 0, PX, PX);
  for (let iy = 0; iy < PX / t; iy++)
    for (let ix = -1; ix < PX / t; ix++) {
      const x = ix * t + (iy % 2) * t * 0.5 + rnd() * 3;
      const y = iy * t + rnd() * 3;
      const w = t - 4 - rnd() * 6;
      const h = t - 4 - rnd() * 6;
      const hue = rnd() < 0.6 ? 8 + rnd() * 12 : 30 + rnd() * 20;
      g.fillStyle = `hsl(${hue} ${12 + rnd() * 16}% ${30 + rnd() * 16}%)`;
      g.beginPath();
      g.roundRect(x + 2, y + 2, w, h, 3 * cm * 0.3);
      g.fill();
      for (const ox of [-PX, PX]) {
        g.beginPath();
        g.roundRect(x + 2 + ox, y + 2, w, h, 1);
        g.fill();
      }
      r.fillStyle = `rgb(${190 + Math.round(rnd() * 30)},${190},${190})`;
      r.fillRect(x + 2, y + 2, w, h);
    }
  mottle(g, rnd, 80, 4, 20, '0,0,0', 0.12);
  return { col, rough };
}

/** prato: base verde a chiazze e tanti fili d'erba corti */
function grass() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(51);
  g.fillStyle = '#5f8a3f';
  g.fillRect(0, 0, PX, PX);
  mottle(g, rnd, 160, 30, 120, '40,70,20', 0.18);
  mottle(g, rnd, 120, 30, 100, '160,190,90', 0.12);
  for (let k = 0; k < 26000; k++) {
    const x = rnd() * PX;
    const y = rnd() * PX;
    const l = 30 + rnd() * 26;
    g.strokeStyle = `hsl(${85 + rnd() * 25} ${40 + rnd() * 20}% ${l}%)`;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * 5, y - 4 - rnd() * 7);
    g.stroke();
  }
  r.fillStyle = '#fafafa';
  r.fillRect(0, 0, PX, PX);
  return { col, rough };
}

/** ghiaietto chiaro: tanti sassolini ovali con un'ombra sotto */
function gravel() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(61);
  g.fillStyle = '#9f978a';
  g.fillRect(0, 0, PX, PX);
  r.fillStyle = '#f4f4f4';
  r.fillRect(0, 0, PX, PX);
  for (let k = 0; k < 9000; k++) {
    const x = rnd() * PX;
    const y = rnd() * PX;
    const rx = 3 + rnd() * 6;
    const ry = rx * (0.6 + rnd() * 0.4);
    const a = rnd() * Math.PI;
    g.fillStyle = 'rgba(60,55,50,.35)';
    g.beginPath();
    g.ellipse(x + 1.5, y + 1.5, rx, ry, a, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `hsl(${30 + rnd() * 15} ${6 + rnd() * 12}% ${62 + rnd() * 26}%)`;
    g.beginPath();
    g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
    g.fill();
  }
  return { col, rough };
}

const cache = new Map<FloorKind, { map: THREE.Texture; roughnessMap: THREE.Texture; normalMap: THREE.Texture | null; photo: boolean }>();

export function floorMaps(kind: FloorKind) {
  const hit = cache.get(kind);
  if (hit) return hit;
  const c =
    kind === 'oak-grey'
      ? parquet({ h: 32, s: 8, l: 58 }, 37)
      : kind === 'tiles-black'
      ? tiles({ tileCm: 60, spanCm: 120, hue: 220, sat: 4, light: 20, vary: 3, grout: '#2b2c2e', stone: true, seed: 13 })
      : kind === 'travertine'
      ? tiles({ tileCm: 60, spanCm: 120, hue: 36, sat: 30, light: 78, vary: 6, grout: '#cdbfa8', stone: true, seed: 14 })
      : kind === 'tiles-green'
      ? tiles({ tileCm: 10, spanCm: 40, hue: 155, sat: 22, light: 44, vary: 10, grout: '#dcd8cf', stone: false, seed: 15 })
      : kind === 'outdoor-tiles'
      ? tiles({ tileCm: 60, spanCm: 120, hue: 34, sat: 10, light: 70, vary: 6, grout: '#9c968c', stone: true, seed: 16 })
      : kind === 'decking'
      ? decking()
      : kind === 'porphyry'
      ? porphyry()
      : kind === 'grass'
      ? grass()
      : kind === 'gravel'
      ? gravel()
      : kind === 'oak-light'
      ? parquet({ h: 36, s: 22, l: 70 }, 23)
      : kind === 'wood-tiles'
      ? parquet({ h: 30, s: 12, l: 52 }, 29)
      : kind === 'slate'
      ? tiles({ tileCm: 40, spanCm: 120, hue: 210, sat: 6, light: 30, vary: 8, grout: '#2a2c2e', stone: true, seed: 12 })
      : kind === 'terrazzo'
      ? terrazzo()
      : kind === 'cementine'
      ? cementine()
      : kind === 'hexagon'
      ? hexagon()
      : kind === 'parquet'
      ? parquet()
      : kind === 'parquet-dark'
        ? parquet({ h: 24, s: 34, l: 30 }, 17)
        : kind === 'herringbone'
          ? herringbone()
          : kind === 'marble'
            ? marble()
            : kind === 'carpet'
              ? carpet()
              : kind === 'gres'
        ? tiles({ tileCm: 60, spanCm: 120, hue: 35, sat: 6, light: 72, vary: 5, grout: '#a9a59e', stone: true, seed: 3 })
        : kind === 'tiles-warm'
          ? tiles({ tileCm: 30, spanCm: 120, hue: 18, sat: 48, light: 52, vary: 12, grout: '#cfc5b6', stone: false, seed: 9 })
          : kind === 'tiles-light'
            ? tiles({ tileCm: 20, spanCm: 80, hue: 40, sat: 8, light: 92, vary: 3, grout: '#c9c6bf', stone: false, seed: 4 })
            : concrete();
  const mk = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // pavimenti fotografici (Poly Haven, CC0): finché la foto non arriva si vede quello disegnato
  const ph = FLOOR_TEX[kind] ? pbrMaps(FLOOR_TEX[kind], mk(c.col, true)) : null;
  const res = ph
    ? { map: ph.map, roughnessMap: ph.roughnessMap, normalMap: ph.normalMap, photo: true }
    : { map: mk(c.col, true), roughnessMap: mk(c.rough, false), normalMap: null, photo: false };
  cache.set(kind, res);
  return res;
}
