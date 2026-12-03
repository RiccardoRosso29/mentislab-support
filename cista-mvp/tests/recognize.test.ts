import { describe, it, expect } from 'vitest';
import { recognize, guessToProject, type Raster } from '../src/model/recognize';
import { roomArea } from '../src/model/project';

/** pianta disegnata a mano nei pixel: rettangoli neri su fondo bianco, con linee sottili di disturbo */
function plan(): Raster {
  const W = 700;
  const H = 500;
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  const rect = (x0: number, y0: number, x1: number, y1: number, v = 20) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * W + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
    }
  };
  // muri esterni 15 px (= 30 cm se 2 cm/px), casa 600 × 400 px
  rect(50, 50, 650, 65); // su
  rect(50, 435, 650, 450); // giù
  rect(50, 50, 65, 450); // sinistra
  rect(635, 50, 650, 450); // destra
  // finestra sul muro in alto: buco da 50 px (100 cm) chiuso da linee sottili
  rect(200, 50, 250, 65, 255);
  rect(200, 56, 250, 57);
  rect(200, 60, 250, 61);
  // tramezzo verticale 5 px a x=350, con porta da 40 px (80 cm)
  rect(348, 65, 353, 300);
  rect(348, 340, 353, 435);
  // arco della porta: linea sottile
  rect(353, 300, 393, 301);
  // arredi e quote: linee sottili
  rect(100, 150, 300, 151);
  rect(100, 150, 101, 300);
  rect(400, 200, 600, 202);
  // scritta grossa
  rect(150, 380, 190, 383);
  return { data, width: W, height: H };
}

describe('riconoscimento della planimetria', () => {
  it('trova muri, stanze, porta e finestra', () => {
    const g = recognize(plan())!;
    expect(g).toBeTruthy();
    expect(g.cmPerPx).toBeCloseTo(2, 0);
    expect(g.rooms.length).toBe(2);
    const p = guessToProject(g, 2);
    const ext = p.walls.filter((w) => w.kind === 'ext');
    const int = p.walls.filter((w) => w.kind === 'int');
    expect(ext.length).toBeGreaterThanOrEqual(4);
    expect(int.length).toBeGreaterThanOrEqual(1);
    expect(ext.every((w) => w.thickness >= 26 && w.thickness <= 34)).toBe(true);
    expect(int.every((w) => w.thickness >= 6 && w.thickness <= 14)).toBe(true);
    const door = p.openings.find((o) => o.kind === 'door');
    const win = p.openings.find((o) => o.kind === 'window');
    expect(door?.width).toBeGreaterThan(65);
    expect(door?.width).toBeLessThan(95);
    expect(win?.width).toBeGreaterThan(85);
    // casa: 1200 × 800 cm in asse dei muri; stanze interne ≈ 5,6 × 7,4 m
    const areas = p.rooms.map((r) => roomArea(p, r)).sort((a, b) => b - a);
    expect(areas[0]).toBeGreaterThan(38);
    expect(areas[0]).toBeLessThan(48);
    const xs = p.nodes.map((n) => n.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1150);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1230);
  });
  it('un’immagine senza muri non inventa niente', () => {
    const W = 300;
    const H = 200;
    const data = new Uint8ClampedArray(W * H * 4).fill(255);
    for (let x = 20; x < 280; x++) {
      const i = (100 * W + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 0;
    }
    expect(recognize({ data, width: W, height: H })).toBeNull();
  });
});
