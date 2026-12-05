import { describe, expect, it } from 'vitest';
import { extrasTotals, guessIcon } from '../src/model/extras';

describe('oggetti della Lista fuori dalla casa', () => {
  it("sceglie l'icona dal nome", () => {
    expect(guessIcon('Calici da vino')).toBe('wine');
    expect(guessIcon('Bicchieri')).toBe('glass');
    expect(guessIcon('Piatti piani')).toBe('plate');
    expect(guessIcon('Posate 24 pezzi')).toBe('cutlery');
    expect(guessIcon('Lenzuola matrimoniali')).toBe('bed');
    expect(guessIcon('Padella antiaderente')).toBe('pot');
    expect(guessIcon('Lampadine LED')).toBe('bulb');
    expect(guessIcon('Qualcosa di strano')).toBe('box');
    expect(guessIcon('Cucina e tavola')).toBe('plate');
    expect(guessIcon('Decorazioni')).toBe('frame');
  });
  it('conta speso, da spendere e voci senza prezzo', () => {
    const t = extrasTotals([
      {
        id: 's',
        name: 'Cucina',
        items: [
          { id: 'a', name: 'Bicchieri', qty: 6, price: 2.5 },
          { id: 'b', name: 'Piatti', price: 40, buy: 'bought' },
          { id: 'c', name: 'Posate' },
          { id: 'd', name: 'Pentole', price: 90, buy: 'have' },
        ],
      },
    ]);
    expect(t).toMatchObject({ todo: 15, spent: 40, missing: 1, n: 4, have: 1, bought: 1, toBuy: 2 });
  });
});
