import { expect, it } from 'vitest';
import { FURNITURE, newItem } from '../src/model/furniture';
import { genericModel } from '../src/model3d/generic';
import { PRODUCT_MODELS } from '../src/data/productModels';
import { buildPieces, faceGap, FACE_GAP, insetBox, renderInsets, type Piece } from '../src/model3d/build';

/**
 * Nessun mobile deve avere due facce visibili coincidenti (stesso piano, stessa direzione, aree sovrapposte):
 * nel 3D si contenderebbero i pixel e «sfarfallerebbero» a righe chiare e scure.
 * Il controllo usa i pezzi come vengono disegnati, cioè con il loro rientro (renderInsets).
 */
function clashes(ps: Piece[]): string[] {
  const ins = renderInsets(ps);
  const bs = ps.map((p, i) => (p.shape === 'leaves' || p.shape === 'lathe' || p.shape === 'strut' || p.shape === 'tube' || p.shape === 'loft' || p.shape === 'sheet' || p.tilt || p.yaw ? null : insetBox(p, ins[i])));
  const out: string[] = [];
  for (let i = 0; i < bs.length; i++)
    for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i];
      const b = bs[j];
      if (a && b && faceGap(a, b) < FACE_GAP * 0.99) out.push(`pezzi ${i} e ${j}`);
    }
  return out;
}

it('nessun mobile generico ha facce coincidenti (niente sfarfallio nel 3D)', () => {
  const bad: string[] = [];
  for (const f of FURNITURE)
    for (const k of [1, 0.8, 1.3]) {
      const it0 = newItem(f.type, 0, 0);
      const m = genericModel({ ...it0, w: Math.round(it0.w * k), d: Math.round(it0.d * k), h: Math.round(it0.h * k) });
      if (!m) continue;
      const c = clashes(buildPieces(m.spec, m.dims));
      if (c.length) bad.push(`${f.type} ×${k}: ${c.slice(0, 2).join('; ')}`);
    }
  expect(bad).toEqual([]);
});

it('nessun modello di prodotto vero ha facce coincidenti', () => {
  const bad: string[] = [];
  for (const pm of PRODUCT_MODELS) {
    const c = clashes(buildPieces(pm.spec, { w: 100, d: 50, h: 80 }));
    if (c.length) bad.push(`${pm.productId}: ${c.slice(0, 2).join('; ')}`);
  }
  expect(bad).toEqual([]);
});
