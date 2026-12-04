import { describe, expect, it } from 'vitest';
import { demoProject } from '../src/data/demo-project';
import { orientOpening } from '../src/model/edit';
import { roomAt, wallGeom } from '../src/model/project';
import { add, mul } from '../src/model/geometry';

describe('orientOpening', () => {
  const p = demoProject();
  const doors = p.openings.filter((o) => o.kind === 'door');
  it('ogni porta della demo si apre dentro una stanza, mai verso l’esterno', () => {
    expect(doors.length).toBeGreaterThan(0);
    for (const d of doors) {
      const o = orientOpening(p, d);
      const w = p.walls.find((x) => x.id === o.wallId)!;
      const g = wallGeom(p, w);
      const pt = add(add(g.a, mul(g.dir, o.offset)), mul(g.n, (g.half + 30) * o.side));
      expect(roomAt(p, pt)).toBeTruthy();
    }
  });
  it('la cerniera va dal lato più vicino all’angolo', () => {
    for (const d of doors) {
      const o = orientOpening(p, { ...d, hinge: undefined as never });
      const w = p.walls.find((x) => x.id === o.wallId)!;
      const L = wallGeom(p, w).length;
      const nearStart = o.offset - o.width / 2 <= L - (o.offset + o.width / 2);
      expect(o.hinge).toBe(nearStart ? 'start' : 'end');
    }
  });
});
