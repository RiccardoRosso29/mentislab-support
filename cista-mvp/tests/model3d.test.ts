import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PRODUCT_MODELS } from '../src/data/productModels';
import { buildPieces, piecesBounds } from '../src/model3d/build';
import { buildObject } from '../src/model3d/three';
import { productById } from '../src/model/catalog';
import type { ModelSpec } from '../src/model3d/spec';

describe('modelli 3D dei prodotti reali', () => {
  for (const pm of PRODUCT_MODELS) {
    const p = productById(pm.productId)!;
    it(`${pm.productId}: il prodotto esiste e ha le misure`, () => {
      expect(p).toBeTruthy();
      expect(p.w && p.d && p.h).toBeTruthy();
    });
    it(`${p?.title}: l'ingombro del modello è quello del sito, al millimetro`, () => {
      const dims = { w: p.w!, d: p.d!, h: p.h! };
      const b = piecesBounds(buildPieces(pm.spec, dims));
      expect(b.w).toBeCloseTo(dims.w, 1);
      expect(b.d).toBeCloseTo(dims.d, 1);
      expect(b.h).toBeCloseTo(dims.h, 1);
      expect(b.z0).toBeCloseTo(0, 1);
      // centrato: x e y simmetrici
      expect(b.x0 + b.x1).toBeCloseTo(0, 1);
      expect(b.y0 + b.y1).toBeCloseTo(0, 1);
    });
    it(`${p?.title}: anche la geometria three.js rispetta l'ingombro`, () => {
      const dims = { w: p.w!, d: p.d!, h: p.h! };
      const box = new THREE.Box3().setFromObject(buildObject(pm.spec, dims));
      const s = box.getSize(new THREE.Vector3());
      expect(s.x * 100).toBeCloseTo(dims.w, 0);
      expect(s.y * 100).toBeCloseTo(dims.h, 0);
      expect(s.z * 100).toBeCloseTo(dims.d, 0);
    });
  }

  it('le famiglie si adattano a misure diverse senza uscire dall’ingombro', () => {
    for (const pm of PRODUCT_MODELS) {
      for (const k of [0.8, 1.25]) {
        const p = productById(pm.productId)!;
        const dims = { w: p.w! * k, d: p.d!, h: p.h! };
        const b = piecesBounds(buildPieces(pm.spec as ModelSpec, dims));
        expect(b.w).toBeLessThanOrEqual(dims.w + 0.05);
        expect(b.d).toBeLessThanOrEqual(dims.d + 0.05);
        expect(b.h).toBeLessThanOrEqual(dims.h + 0.05);
      }
    }
  });
});
