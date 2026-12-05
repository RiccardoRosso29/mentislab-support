import { describe, expect, it } from 'vitest';
import { candidatesFor, diffText, similarity } from '../src/model/similar';
import type { Product } from '../src/model/types';

const P = (o: Partial<Product>) => ({ id: 'x', title: 'Divano 3 posti', retailer: 'Negozio', category: 'sofa', w: 200, d: 90, h: 80, ...o }) as Product;

describe('prodotti simili al mobile generico', () => {
  const base = { type: 'sofa', w: 200, d: 90, h: 80 };
  it('le stesse misure sono le più simili', () => {
    expect(similarity(base, P({}))).toBe(0);
    expect(similarity(base, P({ w: 210 }))).toBeLessThan(similarity(base, P({ w: 240 })));
  });
  it('un divano con chaise è meno simile a un divano dritto', () => {
    expect(similarity(base, P({ title: 'Divano con chaise longue' }))).toBeGreaterThan(similarity(base, P({ w: 230 })));
  });
  it('dice la differenza in centimetri', () => {
    expect(diffText(base, P({ w: 202, d: 85 }))).toBe('2 cm più largo · 5 cm meno profondo');
    expect(diffText(base, P({}))).toBe('stesse misure del mobile nella casa');
  });
  it('ordina i divani veri del catalogo dal più simile', () => {
    const sofas = candidatesFor('sofa').filter((p) => p.w && p.d && p.h);
    const sorted = [...sofas].sort((a, b) => similarity(base, a) - similarity(base, b));
    expect(sofas.length).toBeGreaterThan(3);
    expect(Math.abs(sorted[0].w! - 200)).toBeLessThanOrEqual(Math.abs(sorted[sorted.length - 1].w! - 200));
  });
});
