import { describe, expect, it } from 'vitest';
import { room } from './helpers';
import { wallGeom } from '../src/model/project';
import { faceLook, faceSpans, paintWall, wallRooms } from '../src/model/wallfaces';
import type { Project } from '../src/model/types';

/** due stanze affiancate (0–300 e 300–600) sotto lo stesso muro lungo in alto */
function twoRooms(): Project {
  const p = room(600, 400);
  p.rooms = [
    { id: 'a', name: 'Studio', floor: 'parquet', poly: [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 400 }, { x: 0, y: 400 }] },
    { id: 'b', name: 'Camera', floor: 'parquet', poly: [{ x: 300, y: 0 }, { x: 600, y: 0 }, { x: 600, y: 400 }, { x: 0 + 300, y: 400 }] },
  ];
  return p;
}
const topWall = (p: Project) => p.walls.find((w) => Math.abs(wallGeom(p, w).a.y - wallGeom(p, w).b.y) < 1 && wallGeom(p, w).a.y < 0)!;
const inner = (p: Project) => {
  const g = wallGeom(p, topWall(p));
  return (g.n.y > 0 ? 1 : -1) as 1 | -1;
};

describe('pittura delle pareti per stanza', () => {
  it('un muro lungo ha un tratto per ogni stanza su cui dà', () => {
    const p = twoRooms();
    const spans = faceSpans(p, topWall(p), inner(p)).filter((t) => t.room);
    expect(spans.map((t) => t.room!.id)).toEqual(expect.arrayContaining(['a', 'b']));
    expect(spans.length).toBe(2);
    const cut = spans[0].s1;
    // il confine cade a 300 cm dall'interno, cioè ~312 dall'inizio del muro (che parte a -12)
    expect(Math.abs(cut - 312)).toBeLessThan(4);
    expect(wallRooms(p, topWall(p)).filter((x) => x.room).length).toBe(2);
  });

  it('«solo questa parete» colora solo il tratto della stanza scelta', () => {
    let p = twoRooms();
    const w = topWall(p);
    p = paintWall(p, w.id, inner(p), 'a', { color: '#aa3322' }, 'wall');
    const [a, b] = p.rooms;
    expect(faceLook(w, inner(p), a)?.color).toBe('#aa3322');
    expect(faceLook(w, inner(p), b)?.color).toBeUndefined();
    expect(a.wallColor).toBeUndefined();
  });

  it('«tutta la stanza» e «tutta la casa»', () => {
    let p = twoRooms();
    const w = topWall(p);
    p = paintWall(p, w.id, inner(p), 'a', { color: '#aa3322' }, 'wall');
    p = paintWall(p, w.id, inner(p), 'a', { color: '#335577' }, 'room');
    expect(p.rooms[0].wallColor).toBe('#335577');
    expect(p.rooms[0].wallFaces).toBeUndefined();
    expect(p.rooms[1].wallColor).toBeUndefined();
    p = paintWall(p, w.id, inner(p), 'a', { color: '#118844', finish: 'brick' }, 'house');
    expect(p.rooms.every((r) => r.wallColor === '#118844' && r.wallFinish === 'brick')).toBe(true);
  });

  it('si torna come il resto della stanza', () => {
    let p = twoRooms();
    const w = topWall(p);
    p = paintWall(p, w.id, inner(p), 'b', { color: '#aa3322' }, 'wall');
    p = paintWall(p, w.id, inner(p), 'b', null, 'wall');
    expect(p.rooms[1].wallFaces).toBeUndefined();
  });
});
