import { expect, it, vi } from 'vitest';
import type * as THREE from 'three';
vi.mock('../src/model/features', () => ({ REAL_PRODUCTS: false }));
import { DEMOS } from '../src/data/demos';
import { allLevels, switchLevel } from '../src/model/levels';
import { genericModel } from '../src/model3d/generic';
import { buildObject } from '../src/model3d/three';

/** le case devono restare fluide su un telefono: un tetto ai triangoli dei mobili di ogni piano */
it('i mobili delle demo restano entro il tetto di triangoli', () => {
  for (const d of DEMOS) {
    const p0 = d.make();
    for (const l of allLevels(p0)) {
      let tot = 0;
      const by: Record<string, number> = {};
      for (const i of switchLevel(p0, l.index).items) {
        const m = genericModel(i);
        if (!m) continue;
        buildObject(m.spec, m.dims).traverse((o) => {
          const g = (o as THREE.Mesh).geometry;
          if (!g) return;
          const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
          tot += n;
          by[i.type] = (by[i.type] ?? 0) + n;
        });
      }
      if (process.env.TRI) console.log(d.id, l.index, Math.round(tot), Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${Math.round(v / 1000)}k`).join(', '));
      expect(tot, `${d.id}, piano ${l.index}`).toBeLessThan(d.id === 'demo-trilocale' ? 320_000 : 1_400_000);
    }
  }
});
