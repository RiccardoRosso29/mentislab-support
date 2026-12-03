import { describe, it, expect } from 'vitest';
import { buildShapeRoom } from '../src/data/templates';
import { roomArea } from '../src/model/project';

describe('stanze già pronte', () => {
  it('rettangolare: interno W × D', () => {
    const p = buildShapeRoom('Camera', 'parquet', 'rect', 340, 280);
    expect(roomArea(p, p.rooms[0])).toBeCloseTo(3.4 * 2.8, 2);
    expect(p.openings.map((o) => o.kind).sort()).toEqual(['door', 'window']);
  });
  it('a L: manca l’angolo', () => {
    const p = buildShapeRoom('Soggiorno', 'parquet', 'L', 500, 400, 200, 150);
    expect(p.walls.length).toBe(6);
    expect(roomArea(p, p.rooms[0])).toBeCloseTo(5 * 4 - 2 * 1.5, 2);
  });
  it('con nicchia: area in più', () => {
    const p = buildShapeRoom('Camera', 'parquet', 'niche', 400, 300, 120, 60);
    expect(p.walls.length).toBe(8);
    expect(roomArea(p, p.rooms[0])).toBeCloseTo(4 * 3 + 1.2 * 0.6, 2);
    expect(p.openings.length).toBe(2);
  });
});
