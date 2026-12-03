import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PRODUCT_MODELS } from '../src/data/productModels';
import { productById } from '../src/model/catalog';
import { buildPieces, piecesBounds } from '../src/model3d/build';
import { buildObject } from '../src/model3d/three';
import { validateSpec } from '../src/model3d/validate';
import { MODEL_SPEC_SCHEMA } from '../src/model3d/specSchema';
import type { ModelSpec } from '../src/model3d/spec';

// sedia: 4 gambe, seduta, schienale (pezzi stimati da una foto, in cm)
const chair: ModelSpec = {
  family: 'custom',
  parts: [
    { name: 'gamba ant. sx', shape: 'cyl', x: -19, y: 19, z: 0, w: 3, d: 3, h: 44, role: 'detail' },
    { name: 'gamba ant. dx', shape: 'cyl', x: 19, y: 19, z: 0, w: 3, d: 3, h: 44, role: 'detail' },
    { name: 'gamba post. sx', shape: 'cyl', x: -19, y: -19, z: 0, w: 3, d: 3, h: 44, role: 'detail' },
    { name: 'gamba post. dx', shape: 'cyl', x: 19, y: -19, z: 0, w: 3, d: 3, h: 44, role: 'detail' },
    { name: 'seduta', shape: 'rbox', x: 0, y: 0, z: 44, w: 42, d: 42, h: 3, r: 1, role: 'body' },
    { name: 'schienale', shape: 'rbox', x: 0, y: -19.5, z: 47, w: 42, d: 3, h: 38, r: 1, role: 'body' },
  ],
  mats: { body: 'rovere-chiaro', detail: 'metallo-nero' },
  source: 'prova: sedia 42 × 42 × 85',
};

describe('controllo automatico delle schede (catena foto → modello)', () => {
  for (const pm of PRODUCT_MODELS) {
    it(`${pm.productId}: la scheda esistente passa il controllo`, () => {
      const p = productById(pm.productId)!;
      const r = validateSpec(pm.spec, { w: p.w!, d: p.d!, h: p.h! });
      expect(r.errors).toEqual([]);
    });
  }

  it('pezzi liberi: il modello ha ESATTAMENTE l’ingombro del prodotto', () => {
    const dims = { w: 43, d: 44, h: 86 }; // il prodotto vero misura appena diverso dai pezzi stimati
    expect(validateSpec(chair, dims).errors).toEqual([]);
    const b = piecesBounds(buildPieces(chair, dims));
    expect(b.w).toBeCloseTo(43, 3);
    expect(b.d).toBeCloseTo(44, 3);
    expect(b.h).toBeCloseTo(86, 3);
    expect(b.z0).toBeCloseTo(0, 3);
    const s = new THREE.Box3().setFromObject(buildObject(chair, dims)).getSize(new THREE.Vector3());
    expect(s.x * 100).toBeCloseTo(43, 0);
  });

  it('pezzi liberi: un pezzo sospeso nel vuoto è un errore', () => {
    const bad = { ...chair, parts: [...(chair as Extract<ModelSpec, { family: "custom" }>).parts, { name: 'mensola volante', shape: 'box', x: 0, y: 0, z: 70, w: 10, d: 10, h: 2, role: 'body' }] } as ModelSpec;
    expect(validateSpec(bad, { w: 43, d: 44, h: 86 }).errors.join()).toMatch(/sospesi.*mensola volante/);
  });

  it('pezzi liberi: misure dei pezzi lontane dal prodotto (> 10 %) vengono rimandate indietro', () => {
    expect(validateSpec(chair, { w: 60, d: 44, h: 86 }).errors.join()).toMatch(/invece di 60/);
  });

  it('valori impossibili vengono segnalati', () => {
    const sofa = PRODUCT_MODELS.find((m) => m.spec.family === 'sofa')!.spec;
    expect(validateSpec({ ...sofa, seatH: 90 } as ModelSpec, { w: 225, d: 105, h: 83 }).errors.length).toBeGreaterThan(0);
    expect(validateSpec({ ...sofa, mats: { body: 'velluto-rosa' } } as unknown as ModelSpec, { w: 225, d: 105, h: 83 }).errors.join()).toMatch(/velluto-rosa/);
    const chest = PRODUCT_MODELS.find((m) => m.spec.family === 'drawer-chest')!.spec;
    expect(validateSpec({ ...chest, rowRatios: [0.5, 0.2, 0.2] } as ModelSpec, { w: 160, d: 48, h: 78 }).errors.join()).toMatch(/somma/);
  });

  it('lo schema per la lettura delle foto copre tutte le famiglie', () => {
    const fams = (MODEL_SPEC_SCHEMA.properties.spec.anyOf as unknown as { properties: { family: { const: string } } }[]).map((s) => s.properties.family.const);
    expect(fams.sort()).toEqual(['bed-frame', 'bookcase', 'cube-shelf', 'custom', 'desk', 'drawer-chest', 'sofa']);
  });
});
