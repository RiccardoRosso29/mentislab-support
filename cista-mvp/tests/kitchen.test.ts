import { describe, expect, it } from 'vitest';
import { kitchenRun, kitchenWallRun, worktopParts } from '../src/model/kitchen';
import { newItem, tintOf } from '../src/model/furniture';

describe('cucina componibile', () => {
  it('una cucina di 240 cm nasce con lavello, piano cottura, forno e lavastoviglie', () => {
    const cols = kitchenRun(240);
    expect(cols.map((c) => c.on).filter(Boolean).sort()).toEqual(['hob', 'sink']);
    const kinds = cols.flatMap((c) => c.cells.map((x) => x.k));
    expect(kinds).toContain('oven');
    expect(kinds).toContain('dishwasher');
  });
  it('i pensili hanno la cappa', () => {
    expect(kitchenWallRun(240).flatMap((c) => c.cells.map((x) => x.k))).toContain('hood');
  });
  it('lavello e fuochi si vedono anche in pianta, dentro il piano', () => {
    const i = newItem('kitchen-base', 0, 0);
    const parts = worktopParts(i);
    expect(parts.length).toBeGreaterThanOrEqual(2);
  });
  it('ogni cucina nuova ha i suoi moduli: cambiarne una non tocca le altre', () => {
    const [a, b] = [newItem('kitchen-base', 0, 0), newItem('kitchen-base', 0, 0)];
    expect(a.config!.modules).not.toBe(b.config!.modules);
  });
  it('un mobile appena messo tiene i suoi materiali: nessuna tinta finché non la si sceglie', () => {
    const i = newItem('sideboard', 0, 0);
    expect(tintOf(i)).toBeUndefined();
    expect(tintOf({ ...i, color: '#123456' })).toBe('#123456');
  });
});
