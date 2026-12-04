import { describe, expect, it } from 'vitest';
import { allProducts, productById } from '../src/model/catalog';
import { lookFromColor, productModel, shapeFor } from '../src/model3d/productLook';
import { validateSpec } from '../src/model3d/validate';

describe('colore e materiale dal nome della variante', () => {
  it('tessuto colorato su un divano', () => {
    const l = lookFromColor('Kelinge grigio-turchese', 'sofa-chaise');
    expect(l.mats.body).toBe('tessuto-grigio-chiaro');
    expect(l.tint).toBe('#4a7577');
  });
  it('legno dal nome, senza tinta', () => {
    const l = lookFromColor('mordente marrone chiaro', 'garden-table');
    expect(l.mats.body).toBe('teak');
    expect(l.tint).toBeUndefined();
  });
  it('pelle nera: pelle chiara tinta di nero, non marrone', () => {
    const l = lookFromColor('Murum nero', 'office-chair');
    expect(l.mats.body).toBe('similpelle-bianca');
    expect(l.tint).toBe('#2a2b2e');
    expect(l.read).toContain('pelle');
  });
  it('«…/vetro»: piano di vetro e struttura del colore del nome', () => {
    const l = lookFromColor('marrone-nero/vetro', 'coffee-table');
    expect(l.mats.body).toBe('vetro');
    expect(l.mats.detail).toBe('metallo-nero');
  });
});

describe('modello dei prodotti veri', () => {
  it('KIVIK con chaise: forma della linea, chaise sotto il bracciolo, misure della scheda', () => {
    const p = productById('ikea-it-s39443054')!;
    expect(shapeFor(p)?.line).toBe('KIVIK');
    const m = productModel(p)!;
    expect(m.spec.family).toBe('sofa');
    const s = m.spec as Extract<typeof m.spec, { family: 'sofa' }>;
    expect(s.arms).toBe('both');
    expect(s.armStyle).toBe('block');
    expect(s.chaise?.underArm).toBe(true);
    expect(m.dims).toMatchObject({ w: p.w, h: p.h, d: 163 });
  });
  it('un divano dritto nella categoria con chaise non riceve la chaise', () => {
    const p = productById('ikea-it-40573285')!;
    const s = productModel(p)!.spec as { chaise?: unknown };
    expect(s.chaise).toBeUndefined();
  });
  it('ogni prodotto del catalogo ha un modello valido alle sue misure', () => {
    const bad: string[] = [];
    for (const p of allProducts()) {
      const m = productModel(p);
      if (!m) {
        bad.push(`${p.id}: nessun modello`);
        continue;
      }
      const e = validateSpec(m.spec, m.dims).errors;
      if (e.length) bad.push(`${p.id}: ${e[0]}`);
    }
    expect(bad).toEqual([]);
  });
});
