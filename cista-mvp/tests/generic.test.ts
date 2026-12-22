import { describe, expect, it } from 'vitest';
import { FURNITURE, newItem } from '../src/model/furniture';
import { genericModel } from '../src/model3d/generic';
import { validateSpec } from '../src/model3d/validate';
import { buildPieces, piecesBounds } from '../src/model3d/build';

it('ogni tipo di mobile ha il suo modello costruito', () => {
  const missing = FURNITURE.filter((f) => !genericModel(newItem(f.type, 0, 0))).map((f) => f.type);
  expect(missing).toEqual([]);
});

describe('mobili generici costruiti con le famiglie dei prodotti veri', () => {
  for (const f of FURNITURE) {
    for (const k of [1, 0.8, 1.3]) {
      const base = newItem(f.type, 0, 0);
      const item = { ...base, w: Math.round(base.w * k), d: Math.round(base.d * (k > 1 ? 1.1 : 0.9)), h: base.h };
      const model = genericModel(item);
      if (!model) continue;
      const { spec, dims } = model;
      it(`${f.label} ${item.w}×${item.d}×${item.h}: passa il controllo e ha l’ingombro della pianta`, () => {
        expect(validateSpec(spec, dims).errors).toEqual([]);
        const b = piecesBounds(buildPieces(spec, dims));
        // i modelli craft non si deformano per riempire il riquadro: al massimo restano più stretti
        for (const [v, max] of [[b.w, dims.w], [b.d, dims.d]]) {
          expect(v).toBeLessThan(max + 0.5);
          if (spec.family !== 'craft') expect(v).toBeGreaterThan(max - 0.5);
        }
        expect(b.h).toBeCloseTo(dims.h, 0);
      });
    }
  }
});
