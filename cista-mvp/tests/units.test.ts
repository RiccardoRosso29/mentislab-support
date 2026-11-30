import { describe, expect, it } from 'vitest';
import { parseLength } from '../src/model/units';

describe('lunghezze digitate', () => {
  it.each([
    ['240', 240],
    ['80,5', 80.5],
    ['80.5', 80.5],
    ['1234 mm', 123.4],
    ['3,5 m', 350],
    ['2m 40', 240],
    ['2 m 40 cm', 240],
    ['120cm', 120],
  ])('%s → %d cm', (s, v) => expect(parseLength(s)).toBeCloseTo(v));
  it('testo non numerico', () => {
    expect(parseLength('abc')).toBeNaN();
    expect(parseLength('')).toBeNaN();
  });
});
