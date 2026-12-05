import { describe, expect, it } from 'vitest';
import { buildFromRects } from '../src/data/templates';
import { addItemFree, collisions, dragItemTo, snapDrag } from '../src/model/edit';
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
    // lasciata a 12 cm dal fianco destro dell'armadio (180), contro il muro in alto
    const s = snapDrag(p, desk, 180 + 60 + 12, 45);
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

  it('il tavolino davanti al divano non si attacca: va a 40 cm dal fronte, centrato', () => {
    const p = { ...room(), items: [sofa] };
    // appena davanti al divano (a 5 cm) e un po' spostato di lato
    const s = snapDrag(p, table(), 254, 140 + 45 + 25 + 5);
    expect(s.item.y - 25 - (140 + 45)).toBeCloseTo(40, 0);
    expect(s.item.x).toBeCloseTo(250, 0);
  });

  it('se lo metto quasi a 40 cm lo porta a 40; lontano resta dove lo lascio', () => {
    const p = { ...room(), items: [sofa] };
    expect(snapDrag(p, table(), 250, 140 + 45 + 25 + 34).item.y - 25 - 185).toBeCloseTo(40, 0);
    expect(snapDrag(p, table(), 250, 140 + 45 + 25 + 58).item.y).toBeCloseTo(140 + 45 + 25 + 58, 0);
  });

  it('dietro lo schienale invece si accosta', () => {
    const p = { ...room(), items: [sofa] };
    const s = snapDrag(p, table(), 250, 140 - 45 - 25 - 6);
    expect(s.item.y + 25).toBeCloseTo(140 - 45, 0);
  });

  it('un armadio non si attacca davanti a un altro armadio', () => {
    const w1: Item = { ...newItem('wardrobe', 250, 140), w: 100, d: 60, h: 140, rot: 0 };
    const w2: Item = { ...newItem('wardrobe', 0, 0), w: 100, d: 60, h: 140, rot: 180 };
    const p = { ...room(), items: [w1] };
    // w2 girato verso w1, fronte contro fronte a 8 cm
    const y = 140 + 30 + 30 + 8;
    expect(snapDrag(p, w2, 250, y).item.y).toBeCloseTo(y, 0);
  });
});
