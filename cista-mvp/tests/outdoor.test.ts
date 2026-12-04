import { describe, expect, it } from 'vitest';
import { recognize, guessToProject, type Raster } from '../src/model/recognize';
import { addTerrace, RAIL_HEIGHT } from '../src/model/outdoor';
import { addWall, emptyProject, nodeById } from '../src/model/project';
import type { Project } from '../src/model/types';

/** casa 400 × 300 con muri esterni da 24 cm (asse sui bordi) */
function house(): Project {
  let p = emptyProject('t');
  const c = [
    { x: 0, y: 0 },
    { x: 400, y: 0 },
    { x: 400, y: 300 },
    { x: 0, y: 300 },
  ];
  for (let i = 0; i < 4; i++) p = addWall(p, c[i], c[(i + 1) % 4], { thickness: 24, kind: 'ext' }).p;
  return p;
}

describe('terrazzi e balconi', () => {
  it('il lato vicino alla facciata si attacca al muro e resta senza ringhiera', () => {
    const p0 = house();
    const { p, roomId } = addTerrace(p0, { x: 50, y: 320 }, { x: 350, y: 500 }, 'metal');
    const room = p.rooms.find((r) => r.id === roomId)!;
    expect(room.poly![0].y).toBe(312); // faccia esterna del muro di casa
    expect(room.outdoor).toBe('balcony'); // profondo 188 cm
    const rails = p.walls.filter((w) => w.rail);
    expect(rails).toHaveLength(3);
    expect(rails.every((w) => w.height === RAIL_HEIGHT && w.rail === 'metal')).toBe(true);
    // le ringhiere laterali arrivano fino alla facciata
    const ys = rails.flatMap((w) => [nodeById(p, w.a).y, nodeById(p, w.b).y]);
    expect(Math.min(...ys)).toBe(312);
  });
  it('terrazzo staccato dalla casa: ringhiera su quattro lati, profondo oltre 2 m = terrazzo', () => {
    const { p, roomId } = addTerrace(house(), { x: 600, y: 0 }, { x: 900, y: 300 }, 'glass');
    expect(p.walls.filter((w) => w.rail === 'glass')).toHaveLength(4);
    const room = p.rooms.find((r) => r.id === roomId)!;
    expect(room.outdoor).toBe('terrace');
    expect(room.floor).toBe('decking');
  });
});

describe('terrazzi e balconi dalla planimetria', () => {
  /** casa 600 × 400 px con muri di 15 px (2 cm/px) e un balcone sotto, chiuso da una ringhiera a tratto sottile */
  function planWithBalcony(withBalcony = true): Raster {
    const W = 700;
    const H = 640;
    const data = new Uint8ClampedArray(W * H * 4).fill(255);
    const rect = (x0: number, y0: number, x1: number, y1: number, v = 20) => {
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const i = (y * W + x) * 4;
          data[i] = data[i + 1] = data[i + 2] = v;
        }
    };
    rect(50, 50, 650, 65);
    rect(50, 435, 650, 450);
    rect(50, 50, 65, 450);
    rect(635, 50, 650, 450);
    rect(348, 65, 353, 435);
    if (withBalcony) {
      // portafinestra sul balcone
      rect(200, 435, 250, 450, 255);
      rect(200, 441, 250, 442);
      // ringhiera: tre lati a 2 px, profondità 80 px (160 cm)
      rect(150, 450, 152, 530);
      rect(450, 450, 452, 530);
      rect(150, 528, 452, 530);
    }
    // quota sotto la casa: linea sottile aperta, non deve diventare un terrazzo
    rect(50, 600, 650, 601);
    rect(50, 592, 51, 608);
    rect(649, 592, 650, 608);
    return { data, width: W, height: H };
  }

  it('trova il balcone, lo attacca alla facciata e mette la ringhiera sugli altri tre lati', () => {
    const g = recognize(planWithBalcony())!;
    expect(g.outdoor?.length).toBe(1);
    const p = guessToProject(g, 2);
    const out = p.rooms.filter((r) => r.outdoor);
    expect(out.length).toBe(1);
    expect(out[0].outdoor).toBe('balcony');
    const rails = p.walls.filter((w) => w.rail);
    expect(rails.length).toBe(3);
    const ys = out[0].poly!.map((q) => q.y);
    const xs = out[0].poly!.map((q) => q.x);
    // largo circa 600 cm, profondo circa 160 cm
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(560);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(640);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(130);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(190);
    // le stanze interne restano due e non all'aperto
    expect(p.rooms.filter((r) => !r.outdoor).length).toBe(2);
  });

  it('senza balcone non inventa zone esterne (le quote non chiudono spazi)', () => {
    const g = recognize(planWithBalcony(false))!;
    expect(g.outdoor ?? []).toEqual([]);
  });
});
