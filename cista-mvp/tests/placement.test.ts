import { describe, expect, it } from 'vitest';
import { buildFromRects } from '../src/data/templates';
import { addItemFree, collisions, dragItemTo } from '../src/model/edit';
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
});
