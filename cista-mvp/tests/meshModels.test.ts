import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { axisMap, baseFromBuffer, buildMeshObject, fitMaps, meshRuleFor, partMaterial, type MeshModelId } from '../src/model3d/meshModels';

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
      ['sofa', 160, 85, 78],
      ['sofa', 300, 105, 92],
    ];
    for (const [type, w, d, h] of cases) {
      const rule = meshRuleFor(type)!;
      const b = base(rule.id);
      const [fx, fy, fz] = fitMaps(b.meta, rule, { w, d, h });
      let mn = [Infinity, Infinity, Infinity];
      let mx = [-Infinity, -Infinity, -Infinity];
      for (const p of b.parts) {
        for (let i = 0; i < p.g.v; i++) {
          // i moduli ripetuti (ante, cuscini) in larghezza si dispongono a parte
          const v = [p.g.node === 'body' ? fx.f(p.pos[i * 3]) : 0, fy.f(p.pos[i * 3 + 1]), fz.f(p.pos[i * 3 + 2])];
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

  it('il divano si allunga aggiungendo cuscini: braccioli uguali, un cuscino ogni ~75 cm', () => {
    const b = base('sofa');
    const rule = meshRuleFor('sofa')!;
    const count = (w: number) => buildMeshObject(b, rule, { w, d: 95, h: 85 }, { body: 'tessuto-grigio-chiaro', front: 'tessuto-grigio-chiaro', detail: 'noce' }).children.length - 2;
    expect([150, 200, 240, 300].map(count)).toEqual([2, 2, 3, 4]);
    const [a] = fitMaps(b.meta, rule, { w: 160, d: 95, h: 85 });
    const [c] = fitMaps(b.meta, rule, { w: 300, d: 95, h: 85 });
    expect(a.f(-116) - a.f(-133)).toBeCloseTo(c.f(-116) - c.f(-133), 1);
  });

  it('la sedia cresce in proporzione: nessun asse si allontana più del 12% dagli altri', () => {
    const b = base('chair');
    const maps = fitMaps(b.meta, meshRuleFor('chair')!, { w: 60, d: 50, h: 90 });
    const k = maps.map((m) => m.slope(0));
    expect(Math.max(...k) / Math.min(...k)).toBeLessThanOrEqual(1.12 / 0.88 + 1e-9);
  });

  it('quali mobili hanno un modello realistico', () => {
    expect(meshRuleFor('chair')?.id).toBe('chair');
    expect(meshRuleFor('wardrobe')?.id).toBe('cabinet');
    expect(meshRuleFor('desk')?.id).toBe('table');
    expect(meshRuleFor('armchair')?.id).toBe('armchair');
    expect(meshRuleFor('coffee-table')?.id).toBe('coffee');
    expect(meshRuleFor('sofa')?.id).toBe('sofa');
    expect(meshRuleFor('sofa-chaise')).toBeNull();
    expect(meshRuleFor('rug')).toBeNull();
  });

  it('le imbottiture restano tessuto anche per un prodotto tutto in legno; il globo del lampadario è sempre opalino', () => {
    const chair = meshRuleFor('chair')!;
    expect(partMaterial(chair, 'front', { body: 'noce', front: 'noce' })).toBe('tessuto-grigio-chiaro');
    expect(partMaterial(chair, 'front', { body: 'noce', front: 'velluto-blu' })).toBe('velluto-blu');
    expect(partMaterial(chair, 'detail', { body: 'noce', front: 'velluto-blu' })).toBe('noce');
    expect(partMaterial(meshRuleFor('pendant')!, 'front', { body: 'metallo-nero', front: 'similpelle-bianca' })).toBe('ceramica');
  });

  it('ogni modello si carica e ha tutte le sue texture', () => {
    for (const id of ['table', 'chair', 'cabinet', 'coffee', 'armchair', 'nightstand', 'stool', 'pendant', 'sofa'] as MeshModelId[]) {
      const b = base(id);
      expect(b.parts.length).toBeGreaterThan(0);
      for (const p of b.parts) expect(p.g.tex).toBeLessThan(b.nor.length);
    }
  });
});
