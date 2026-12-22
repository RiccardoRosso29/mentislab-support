import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { newItem } from '../src/model/furniture';
import { genericModel } from '../src/model3d/generic';
import { axisMap, baseFromBuffer, buildRealistic, meshRuleFor, type MeshModelId } from '../src/model3d/meshModels';

const base = (id: MeshModelId) => {
  const b = readFileSync(new URL(`../src/assets/models/${id}/mesh.bin`, import.meta.url));
  return baseFromBuffer(id, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};

describe('modelli a pezzi componibili', () => {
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

  it('quali mobili sono montati con i pezzi in tessuto simulato', () => {
    for (const t of ['sofa', 'sofa-chaise', 'sofa-bed', 'armchair'] as const) expect(meshRuleFor(t)?.id).toBe('sofa');
    for (const t of ['bed', 'bed-single'] as const) expect(meshRuleFor(t)?.id).toBe('bed');
    for (const t of ['chair', 'stool', 'bench', 'pouf', 'out-sofa', 'office-chair'] as const) expect(meshRuleFor(t)?.id).toBe('seat');
    for (const t of ['wardrobe', 'rug', 'fridge'] as const) expect(meshRuleFor(t)).toBeNull();
  });

  it('letti e poltrone montati occupano le misure del mobile, a qualunque misura', () => {
    for (const [type, w, d, h] of [
      ['bed', 170, 210, 105],
      ['bed', 200, 215, 120],
      ['bed-single', 95, 205, 95],
      ['armchair', 85, 88, 82],
    ] as const) {
      const it0 = { ...newItem(type, 0, 0), w, d, h };
      const m = genericModel(it0)!;
      const rule = meshRuleFor(type)!;
      const box = new THREE.Box3().setFromObject(buildRealistic(base(rule.id), rule, m.dims, m.spec));
      const s = box.getSize(new THREE.Vector3());
      const label = `${type} ${w}×${d}×${h}`;
      expect(Math.abs(s.x * 100 - w), `${label} larghezza ${s.x * 100}`).toBeLessThan(6);
      expect(Math.abs(s.z * 100 - d), `${label} profondità ${s.z * 100}`).toBeLessThan(6);
      expect(Math.abs(s.y * 100 - h), `${label} altezza ${s.y * 100}`).toBeLessThan(8);
      expect(Math.abs(box.min.y * 100)).toBeLessThan(1);
    }
  });

  it('ogni modello si carica e ha tutte le sue texture', () => {
    for (const id of ['sofa', 'bed'] as MeshModelId[]) {
      const b = base(id);
      expect(b.parts.length).toBeGreaterThan(0);
      for (const p of b.parts) expect(p.g.tex).toBeLessThan(b.nor.length);
    }
  });
});
