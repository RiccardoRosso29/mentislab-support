import type { Cabinet } from '../src/model3d/spec';
import { describe, expect, it } from 'vitest';
import { allProducts, productById } from '../src/model/catalog';
import { countIn, lookFromColor, productModel, shapeFor } from '../src/model3d/productLook';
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

describe('struttura dal nome del prodotto', () => {
  it('conta cassetti, ante e ripiani scritti in cifre o in lettere', () => {
    expect(countIn('MALM cassettiera con 6 cassetti', /cassett[io]/)).toBe(6);
    expect(countIn('BRIMNES guardaroba a 3 ante', /ante/)).toBe(3);
    expect(countIn('Libreria a cinque ripiani', /ripian[io]/)).toBe(5);
    expect(countIn('Tavolo 160 x 90 cm', /ripian[io]/)).toBeUndefined();
  });
  it('MALM con 6 cassetti larga 160: due colonne da tre, presa incassata, senza zoccolo', () => {
    const p = allProducts().find((q) => q.title === 'MALM cassettiera con 6 cassetti' && q.w === 160)!;
    const s = productModel(p)!.spec as Cabinet;
    expect([s.cols.length, s.cols[0].cells[0].n, s.handle, s.baseH]).toEqual([2, 3, 'groove', 0]);
  });
  it('armadio con 2 ante e 2 cassetti: ante sopra, cassetti sotto', () => {
    const p = allProducts().find((q) => /2 ante battenti e 2 cassetti/.test(q.title))!;
    const s = productModel(p)!.spec as Cabinet;
    expect(s.cols.map((c) => c.cells.map((q) => q.k))).toEqual([['door', 'drawers'], ['door', 'drawers']]);
  });
  it('KALLAX diventa una griglia di cubi', () => {
    const p = allProducts().find((q) => q.title.startsWith('KALLAX') && q.category === 'bookcase')!;
    expect(productModel(p)!.spec.family).toBe('cube-shelf');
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
