import { describe, expect, it } from 'vitest';
import { DEMOS } from '../src/data/demos';
import { allLevels, switchLevel } from '../src/model/levels';
import { usageIssues } from '../src/model/usage';
import { defOf } from '../src/model/furniture';
import type { Vec } from '../src/model/types';

const inside = (x: number, y: number, poly: Vec[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};

describe('case di esempio', () => {
  for (const d of DEMOS.filter((x) => x.id !== 'demo-trilocale')) {
    it(`${d.title}: ogni mobile sta in una stanza, nessun avviso «Ci sta davvero?», con il tetto`, () => {
      const p0 = d.make();
      expect(p0.id).toBe(d.id);
      expect(p0.roofs?.length).toBeGreaterThan(0);
      for (const l of allLevels(p0)) {
        const p = switchLevel(p0, l.index);
        expect(p.rooms.length).toBeGreaterThan(3);
        for (const it of p.items) {
          expect(defOf(it.type).type, it.type).toBe(it.type);
          // i pilastri del cancello stanno sulla linea della recinzione
          if (it.type === 'gate-pillar') continue;
          expect(p.rooms.some((r) => r.poly && inside(it.x, it.y, r.poly)), `${it.type} @ ${it.x},${it.y}`).toBe(true);
        }
        expect(usageIssues(p).map((i) => i.text)).toEqual([]);
      }
    });
  }

  it('la villa ha due piani, giardino recintato con cancelli, piscina e posto auto', () => {
    const v = DEMOS.find((d) => d.route === 'demo-villa')!.make();
    expect(v.levels).toHaveLength(2);
    const ground = allLevels(v)[0].data;
    expect(ground.walls.filter((w) => w.rail === 'hedge').length).toBe(3);
    expect(ground.openings.filter((o) => ground.walls.find((w) => w.id === o.wallId)?.rail).map((o) => o.kind).sort()).toEqual(['door', 'sliding']);
    for (const t of ['pool', 'carport', 'greenhouse', 'outdoor-kitchen', 'awning']) expect(ground.items.some((i) => i.type === t), t).toBe(true);
    expect(v.roofs![0].kind).toBe('hip');
  });

  it("l'attico ha la terrazza ad L con parapetto in vetro e il tetto verde", () => {
    const a = DEMOS.find((d) => d.route === 'demo-attico')!.make();
    const t = a.rooms.find((r) => r.outdoor === 'terrace')!;
    expect(t.poly).toHaveLength(6);
    expect(a.walls.filter((w) => w.rail === 'glass')).toHaveLength(4);
    expect(a.roofs![0]).toMatchObject({ kind: 'flat', cover: 'verde' });
  });
});
