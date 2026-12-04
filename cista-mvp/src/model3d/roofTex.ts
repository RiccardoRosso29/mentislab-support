import * as THREE from 'three';
import type { RoofCover } from '../model/types';
import { canvases, mottle, PX, rng } from './floors';

/**
 * Manti di copertura procedurali, in misure vere: la texture copre `ROOF_REPEAT_M` metri.
 * Coppi a canale, tegole portoghesi, ardesia a scaglie, lamiera aggraffata, ghiaia e tetto verde.
 * L'asse v della texture sale lungo la falda (dalla gronda al colmo).
 */
export const ROOF_REPEAT_M: Record<RoofCover, number> = { coppi: 1.2, tegole: 1.2, ardesia: 1, lamiera: 2, ghiaia: 1, verde: 1.5 };

function tiledRows(opts: { cols: number; rows: number; hue: number; sat: number; light: number; vary: number; seed: number; round: boolean }) {
  const { col, rough, g, r } = canvases();
  const rnd = rng(opts.seed);
  const cw = PX / opts.cols;
  const rh = PX / opts.rows;
  g.fillStyle = `hsl(${opts.hue} ${opts.sat}% ${opts.light - 18}%)`;
  g.fillRect(0, 0, PX, PX);
  r.fillStyle = '#c8c8c8';
  r.fillRect(0, 0, PX, PX);
  // dall'alto (colmo) verso il basso (gronda): le file più basse coprono quelle sopra
  for (let row = 0; row < opts.rows; row++) {
    const y = row * rh;
    const off = opts.round ? 0 : (row % 2) * cw * 0.5;
    for (let c = -1; c <= opts.cols; c++) {
      const x = c * cw + off;
      const l = opts.light + (rnd() - 0.5) * opts.vary;
      const h = opts.hue + (rnd() - 0.5) * 6;
      if (opts.round) {
        // coppo: canale concavo e coppo convesso sopra, a file alterne
        const conv = c % 2 === 0;
        const gr = g.createLinearGradient(x, 0, x + cw, 0);
        const a = conv ? l + 8 : l - 10;
        gr.addColorStop(0, `hsl(${h} ${opts.sat}% ${a - 14}%)`);
        gr.addColorStop(0.5, `hsl(${h} ${opts.sat}% ${a + 4}%)`);
        gr.addColorStop(1, `hsl(${h} ${opts.sat}% ${a - 14}%)`);
        g.fillStyle = gr;
        g.fillRect(x + 1, y + 1, cw - 2, rh * 1.05);
        g.fillStyle = 'rgba(30,15,8,.35)';
        g.fillRect(x, y + rh - 5, cw, 5);
      } else {
        const gr = g.createLinearGradient(0, y, 0, y + rh);
        gr.addColorStop(0, `hsl(${h} ${opts.sat}% ${l - 6}%)`);
        gr.addColorStop(0.85, `hsl(${h} ${opts.sat}% ${l + 4}%)`);
        gr.addColorStop(1, `hsl(${h} ${opts.sat}% ${l - 22}%)`);
        g.fillStyle = gr;
        g.fillRect(x + 1.5, y + 1, cw - 3, rh - 1);
      }
      r.fillStyle = `rgb(${150 + rnd() * 60},${150 + rnd() * 60},${150 + rnd() * 60})`;
      r.fillRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }
  mottle(g, rnd, 60, 40, 140, '40,30,20', 0.12);
  return { col, rough };
}

function lamiera() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(81);
  g.fillStyle = '#41464b';
  g.fillRect(0, 0, PX, PX);
  r.fillStyle = '#7a7a7a';
  r.fillRect(0, 0, PX, PX);
  const n = 4; // aggraffature ogni 50 cm su 2 m
  for (let k = 0; k < n; k++) {
    const x = (k * PX) / n;
    const gr = g.createLinearGradient(x - 8, 0, x + 8, 0);
    gr.addColorStop(0, '#30353a');
    gr.addColorStop(0.5, '#7b8288');
    gr.addColorStop(1, '#30353a');
    g.fillStyle = gr;
    g.fillRect(x - 8, 0, 16, PX);
    r.fillStyle = '#4a4a4a';
    r.fillRect(x - 6, 0, 12, PX);
  }
  mottle(g, rnd, 40, 60, 200, '120,128,135', 0.08);
  return { col, rough };
}

function ghiaia() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(91);
  g.fillStyle = '#a8a196';
  g.fillRect(0, 0, PX, PX);
  r.fillStyle = '#f2f2f2';
  r.fillRect(0, 0, PX, PX);
  for (let k = 0; k < 14000; k++) {
    const x = rnd() * PX;
    const y = rnd() * PX;
    const rr = 2 + rnd() * 4;
    g.fillStyle = `hsl(${30 + rnd() * 20} ${5 + rnd() * 8}% ${55 + rnd() * 30}%)`;
    g.beginPath();
    g.ellipse(x, y, rr, rr * 0.75, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  return { col, rough };
}

function verde() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(101);
  g.fillStyle = '#6f8a45';
  g.fillRect(0, 0, PX, PX);
  mottle(g, rnd, 120, 30, 120, '150,120,60', 0.22);
  mottle(g, rnd, 120, 20, 80, '60,90,30', 0.3);
  for (let k = 0; k < 9000; k++) {
    const x = rnd() * PX;
    const y = rnd() * PX;
    g.fillStyle = `hsl(${70 + rnd() * 40} ${35 + rnd() * 25}% ${30 + rnd() * 25}%)`;
    g.beginPath();
    g.arc(x, y, 1.5 + rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // sedum fiorito qua e là
  for (let k = 0; k < 500; k++) {
    g.fillStyle = rnd() > 0.5 ? '#d9b44a' : '#c56b7b';
    g.beginPath();
    g.arc(rnd() * PX, rnd() * PX, 1.5 + rnd() * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  r.fillStyle = '#fafafa';
  r.fillRect(0, 0, PX, PX);
  return { col, rough };
}

const cache = new Map<RoofCover, { map: THREE.Texture; roughnessMap: THREE.Texture }>();

export function roofMaps(cover: RoofCover) {
  const hit = cache.get(cover);
  if (hit) return hit;
  const c =
    cover === 'coppi'
      ? tiledRows({ cols: 8, rows: 3, hue: 16, sat: 52, light: 50, vary: 14, seed: 71, round: true })
      : cover === 'tegole'
      ? tiledRows({ cols: 4, rows: 3, hue: 10, sat: 48, light: 40, vary: 10, seed: 72, round: false })
      : cover === 'ardesia'
      ? tiledRows({ cols: 4, rows: 5, hue: 215, sat: 8, light: 30, vary: 8, seed: 73, round: false })
      : cover === 'lamiera'
      ? lamiera()
      : cover === 'ghiaia'
      ? ghiaia()
      : verde();
  const mk = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const res = { map: mk(c.col, true), roughnessMap: mk(c.rough, false) };
  cache.set(cover, res);
  return res;
}
