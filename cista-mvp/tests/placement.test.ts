import { describe, expect, it } from 'vitest';
import { buildFromRects } from '../src/data/templates';
import { addItem, addItemFree, collisions, dragItemTo, snapDrag } from '../src/model/edit';
import type { Fixture, Item } from '../src/model/types';
import { newItem } from '../src/model/furniture';
import { roomPolygon } from '../src/model/project';
import { labelPoint } from '../src/model/geometry';

const room = () =>
  buildFromRects('Prova', [{ name: 'Camera', floor: 'parquet', x0: 0, y0: 0, x1: 424, y1: 374 }], [
    { kind: 'door', x: 60, y: 374, width: 80 },
    { kind: 'window', x: 212, y: 0, width: 120 },
  ]);

describe('posare e spostare i mobili', () => {
  it('aggiunti dal catalogo, i mobili trovano un posto libero lungo i muri', () => {
    let p = room();
    const poly = roomPolygon(p, p.rooms[0]);
    const c = labelPoint(poly);
    for (const [type, w, d, h] of [
      ['sofa-bed', 225, 105, 83],
      ['bookcase', 77, 39, 147],
      ['desk', 120, 60, 73],
    ] as const) {
      const it = { ...newItem(type, c.x, c.y), w, d, h };
      p = addItemFree(p, it, poly);
    }
    const bad = collisions(p);
    expect([...bad]).toEqual([]);
    // i mobili da parete stanno contro un muro, non in mezzo alla stanza
    for (const it of p.items) {
      const near = Math.min(it.x - 12, 412 - it.x, it.y - 12, 362 - it.y);
      expect(near).toBeLessThan(Math.max(it.w, it.d) / 2 + 2);
    }
  });

  it('trascinato vicino a un altro mobile lungo lo stesso muro, si accosta al suo fianco', () => {
    let p = room();
    const a = { ...newItem('sofa-bed', 200, 70), w: 180, d: 90, h: 85, rot: 0 };
    p = { ...p, items: [a] };
    const b = { ...newItem('bookcase', 0, 0), w: 28, d: 50, h: 170 };
    p = { ...p, items: [...p.items, b] };
    // portato a 5 cm dal fianco destro del divano, vicino al muro in alto
    const moved = dragItemTo(p, b, 200 + 90 + 14 + 5, 40);
    expect(moved.x - moved.w / 2).toBeCloseTo(200 + 90, 0);
  });

  const closet: Fixture = { id: 'arm', kind: 'closet', label: 'Armadio', x: 100, y: 30, w: 160, d: 60, rot: 0, z0: 0, z1: 240, frontClearance: 60 };

  it('la scrivania trascinata vicino a un armadio a muro si accosta al suo fianco', () => {
    let p = room();
    p = { ...p, fixtures: [closet] };
    const desk = { ...newItem('desk', 0, 0), w: 120, d: 60, h: 73 };
    p = { ...p, items: [desk] };
    // lasciata a 8 cm dal fianco destro dell'armadio (180), contro il muro in alto
    const s = snapDrag(p, desk, 180 + 60 + 8, 45);
    expect(s.wall).toBe(true);
    expect(s.to).toContain('arm');
    expect(s.item.x - 60).toBeCloseTo(180, 0);
  });

  it('se la scrivania entra un po\' dentro l\'armadio, viene spinta fuori e accostata', () => {
    let p = room();
    p = { ...p, fixtures: [closet] };
    const desk = { ...newItem('desk', 0, 0), w: 120, d: 60, h: 73 };
    p = { ...p, items: [desk] };
    const s = snapDrag(p, desk, 180 + 60 - 25, 45);
    expect(s.item.x - 60).toBeCloseTo(180, 0);
    expect(collisions({ ...p, items: [s.item] }).size).toBe(0);
  });

  it('in mezzo alla stanza: si accosta di fianco e allinea lo schienale', () => {
    let p = room();
    const a: Item = { ...newItem('sideboard', 200, 200), w: 100, d: 45, h: 80, rot: 0 };
    const b: Item = { ...newItem('sideboard', 0, 0), w: 60, d: 30, h: 80, rot: 0 };
    p = { ...p, items: [a, b] };
    // a 6 cm dal fianco destro e 2 cm più in giù
    const s = snapDrag(p, b, 250 + 30 + 6, 200 - 22.5 + 15 + 2);
    expect(s.wall).toBe(false);
    expect(s.item.x - 30).toBeCloseTo(250, 0);
    expect(s.item.y - 15).toBeCloseTo(200 - 22.5, 0); // stesso schienale
  });

  it('funziona anche con i mobili ruotati in diagonale', () => {
    let p = room();
    const a: Item = { ...newItem('sideboard', 200, 200), w: 100, d: 45, h: 80, rot: 30 };
    const b: Item = { ...newItem('sideboard', 0, 0), w: 60, d: 45, h: 80, rot: 30 };
    p = { ...p, items: [a, b] };
    const c = Math.cos(Math.PI / 6);
    const sn = Math.sin(Math.PI / 6);
    const gap = 5;
    const along = 50 + 30 + gap;
    const s = snapDrag(p, b, 200 + c * along, 200 + sn * along);
    const back = Math.hypot(s.item.x - 200, s.item.y - 200);
    expect(back).toBeCloseTo(80, 0);
  });
});

describe('aggancio: il fronte dei mobili resta libero', () => {
  // divano al centro della stanza, con il fronte verso +y
  const sofa: Item = { ...newItem('sofa', 250, 140), w: 140, d: 90, h: 85, rot: 0 };
  const table = (): Item => ({ ...newItem('coffee-table', 0, 0), w: 100, d: 50, h: 40, rot: 0 });

  it('il tavolino davanti al divano resta dove lo lascio, anche vicino', () => {
    const p = { ...room(), items: [sofa] };
    for (const gap of [3, 12, 30]) {
      const y = 140 + 45 + 25 + gap;
      const s = snapDrag(p, table(), 254, y);
      expect(s.item.y).toBeCloseTo(y, 0);
      expect(s.item.x).toBeCloseTo(254, 0);
    }
  });

  it('dietro lo schienale e di fianco invece si accosta', () => {
    const p = { ...room(), items: [sofa] };
    expect(snapDrag(p, table(), 250, 140 - 45 - 25 - 6).item.y + 25).toBeCloseTo(140 - 45, 0);
    const side = { ...newItem('nightstand', 0, 0), w: 40, d: 40, h: 50, rot: 0 };
    expect(snapDrag(p, side, 250 + 70 + 20 + 8, 140).item.x - 20).toBeCloseTo(320, 0);
  });

  it('un armadio non si attacca davanti a un altro armadio', () => {
    const w1: Item = { ...newItem('wardrobe', 250, 140), w: 100, d: 60, h: 200, rot: 0 };
    const w2: Item = { ...newItem('wardrobe', 0, 0), w: 100, d: 60, h: 200, rot: 180 };
    const p = { ...room(), items: [w1] };
    const y = 140 + 30 + 30 + 8;
    expect(snapDrag(p, w2, 250, y).item.y).toBeCloseTo(y, 0);
  });

  it('chaise longue: niente aggancio al lato interno, sì a quello esterno', () => {
    // divano 228 × 90 con chaise a destra, profonda 160 e larga 90: il lato interno della chaise è a x = 250 + 114 − 90
    const sc: Item = { ...newItem('sofa-chaise', 250, 100), w: 228, d: 90, h: 86, rot: 0, params: { chaiseDepth: 160, chaiseWidth: 90, chaiseSide: 1 } };
    const p = { ...room(), items: [sc] };
    const box = (): Item => ({ ...newItem('sideboard', 0, 0), w: 40, d: 40, h: 50, rot: 0 });
    const inner = 250 + 114 - 90;
    const yIn = 100 + 45 + 40; // davanti al divano, accanto alla chaise
    const x = inner - 20 - 6;
    expect(snapDrag(p, box(), x, yIn).item.x).toBeCloseTo(x, 0);
  });
});

describe('aggancio leggero', () => {
  it('il tappeto si posa dove lo lascio: niente muri, niente vicini, niente rotazione', () => {
    const sofa: Item = { ...newItem('sofa', 250, 140), w: 140, d: 90, h: 85, rot: 0 };
    const p = { ...room(), items: [sofa] };
    const rug: Item = { ...newItem('rug', 0, 0), w: 160, d: 230, h: 1, rot: 0 };
    // vicino al muro in alto (y = 0) e vicino al divano
    for (const [x, y] of [[200, 118], [100, 120], [250, 300]]) {
      const s = snapDrag(p, rug, x, y);
      expect(s.item.x).toBe(x);
      expect(s.item.y).toBe(y);
      expect(s.item.rot).toBe(0);
      expect(s.to).toEqual([]);
      expect(s.wall).toBe(false);
    }
  });

  it('il tappeto aggiunto vicino al muro non si gira', () => {
    const rug: Item = { ...newItem('rug', 30, 120), w: 160, d: 230, h: 1, rot: 0 };
    const p = addItem(room(), rug);
    expect(p.items.at(-1)!.rot).toBe(0);
  });

  it('a più di 10 cm dal vicino non si aggancia', () => {
    const a: Item = { ...newItem('sideboard', 200, 200), w: 100, d: 45, h: 80, rot: 0 };
    const b: Item = { ...newItem('sideboard', 0, 0), w: 60, d: 30, h: 80, rot: 0 };
    const p = { ...room(), items: [a] };
    const s = snapDrag(p, b, 250 + 30 + 13, 200);
    expect(s.item.x).toBe(250 + 30 + 13);
    expect(s.to).toEqual([]);
  });

  it('chaise longue: un mobile posato sopra o accanto alla chaise non salta al suo fianco', () => {
    const sofa: Item = { ...newItem('sofa-chaise', 220, 100), w: 228, d: 90, h: 85, rot: 0, params: { chaiseDepth: 160, chaiseWidth: 90, chaiseSide: 1 } };
    const p = { ...room(), items: [sofa] };
    const outer = 220 + 114; // fianco esterno di divano e chaise
    const plant: Item = { ...newItem('plant', 0, 0), w: 40, d: 40, h: 120, rot: 0 };
    // accanto al fianco esterno della chaise, più avanti del corpo del divano
    for (const [x, y] of [[outer + 25, 190], [outer - 10, 200], [outer - 30, 170]]) {
      const s = snapDrag(p, plant, x, y);
      expect(s.to).not.toContain(sofa.id);
      expect(s.item.x).toBe(x);
    }
  });
});
