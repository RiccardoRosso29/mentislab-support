import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { axisMap, baseFromBuffer, fitMaps, meshRuleFor, type MeshModelId } from '../src/model3d/meshModels';

const base = (id: MeshModelId) => {
  const b = readFileSync(new URL(`../src/assets/models/${id}/mesh.bin`, import.meta.url));
  return baseFromBuffer(id, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};

describe('modelli realistici adattati alle misure', () => {
  // zone del tavolo: gambe fisse ai lati (15 cm), piano allungabile in mezzo
  const zones: [number, number, 0 | 1][] = [
    [-56.72, -41.71, 0],
    [-41.71, 41.71, 1],
    [41.71, 56.72, 0],
  ];

  it('i tratti fissi restano uguali, la differenza va nel tratto allungabile', () => {
    for (const target of [80, 113.44, 180, 260]) {
      const m = axisMap(zones, 113.44, target, -56.72);
      expect(m.f(56.72) - m.f(-56.72)).toBeCloseTo(target, 3);
      expect(m.f(-41.71) - m.f(-56.72)).toBeCloseTo(15.01, 3);
      expect(m.f(56.72) - m.f(41.71)).toBeCloseTo(15.01, 3);
    }
  });

  it('se è troppo piccolo si accorcia anche il resto, senza capovolgersi', () => {
    const m = axisMap(zones, 113.44, 30, -56.72);
    expect(m.f(56.72) - m.f(-56.72)).toBeCloseTo(30, 3);
    let prev = -Infinity;
    for (let x = -56.72; x <= 56.72; x += 1) {
      expect(m.f(x)).toBeGreaterThan(prev);
      prev = m.f(x);
    }
  });

  it('ogni modello caricato occupa esattamente le misure del mobile', () => {
    const cases: [Parameters<typeof meshRuleFor>[0], number, number, number][] = [
      ['dining-table', 180, 90, 75],
      ['sideboard', 160, 45, 75],
      ['wardrobe', 120, 60, 220],
    ];
    for (const [type, w, d, h] of cases) {
      const rule = meshRuleFor(type)!;
      const b = base(rule.id);
      const [fx, fy, fz] = fitMaps(b.meta, rule, { w, d, h });
      let mn = [Infinity, Infinity, Infinity];
      let mx = [-Infinity, -Infinity, -Infinity];
      for (const p of b.parts.filter((q) => q.g.node === 'body')) {
        for (let i = 0; i < p.g.v; i++) {
          const v = [fx.f(p.pos[i * 3]), fy.f(p.pos[i * 3 + 1]), fz.f(p.pos[i * 3 + 2])];
          mn = mn.map((a, k) => Math.min(a, v[k]));
          mx = mx.map((a, k) => Math.max(a, v[k]));
        }
      }
      expect(mx[0] - mn[0]).toBeCloseTo(w, 0);
      expect(mx[1] - mn[1]).toBeCloseTo(h, 0);
      expect(mx[2] - mn[2]).toBeCloseTo(d, 0);
      expect(mn[1]).toBeCloseTo(0, 1);
    }
  });

  it('le gambe del tavolo non si allungano in larghezza e le gambe della credenza non si allungano in altezza', () => {
    const t = base('table');
    const [fx] = fitMaps(t.meta, meshRuleFor('dining-table')!, { w: 240, d: 100, h: 75 });
    expect(fx.f(-41.71) - fx.f(-56.72)).toBeCloseTo(15.01, 2);
    const c = base('cabinet');
    const [, fy] = fitMaps(c.meta, meshRuleFor('wardrobe')!, { w: 120, d: 60, h: 230 });
    // i primi 18 cm (gambe e zoccolo) restano alti uguali anche in un armadio di 230 cm
    expect(fy.f(18) - fy.f(0)).toBeCloseTo(18, 1);
  });

  it('la sedia cresce in proporzione: nessun asse si allontana più del 12% dagli altri', () => {
    const b = base('chair');
    const maps = fitMaps(b.meta, meshRuleFor('chair')!, { w: 60, d: 50, h: 90 });
    const k = maps.map((m) => m.slope(0));
    expect(Math.max(...k) / Math.min(...k)).toBeLessThanOrEqual(1.12 / 0.88 + 1e-9);
  });

  it('solo i mobili della prova hanno un modello realistico', () => {
    expect(meshRuleFor('chair')?.id).toBe('chair');
    expect(meshRuleFor('wardrobe')?.id).toBe('cabinet');
    expect(meshRuleFor('sofa')).toBeNull();
    expect(meshRuleFor('rug')).toBeNull();
  });
});
