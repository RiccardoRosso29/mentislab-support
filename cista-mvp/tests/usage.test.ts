import { describe, it, expect } from 'vitest';
import { usageIssues } from '../src/model/usage';
import { demoProject } from '../src/data/demo-project';
import { buildFromRects } from '../src/data/templates';
import { newItem } from '../src/model/furniture';
import type { Project } from '../src/model/types';

const room = (): Project =>
  buildFromRects('t', [{ name: 'Camera', floor: 'parquet', x0: 0, y0: 0, x1: 424, y1: 424 }], [{ kind: 'door', x: 100, y: 424, width: 80 }]);

describe('spazio d’uso', () => {
  it('la demo non ha avvisi assurdi', () => {
    const iss = usageIssues(demoProject());
    expect(iss.length).toBeLessThan(6);
  });
  it('ante dell’armadio contro il letto', () => {
    const p = room();
    const w = { ...newItem('wardrobe', 212, 12 + 30, 0), w: 150 };
    const b = newItem('bed', 212, 12 + 60 + 30 + 100, 0);
    p.items = [w, b];
    const iss = usageIssues(p);
    const a = iss.find((i) => i.itemId === w.id);
    expect(a?.text).toMatch(/ante.*urta il letto.*Mancano \d+ cm/);
    expect(a!.missing!).toBeGreaterThan(10);
  });
  it('matrimoniale contro il muro: un lato bloccato', () => {
    const p = room();
    const b = newItem('bed', 12 + 80 + 5, 212, 0);
    p.items = [b];
    const iss = usageIssues(p);
    expect(iss.some((i) => i.itemId === b.id && /lato sinistro/.test(i.text))).toBe(true);
  });
  it('porta che urta un mobile', () => {
    const p = room();
    const d = newItem('dresser', 100, 424 - 12 - 40, 180);
    p.items = [d];
    const iss = usageIssues(p);
    expect(iss.some((i) => i.openingId && /porta/.test(i.text))).toBe(true);
  });
  it('stanza libera: nessun avviso', () => {
    const p = room();
    p.items = [newItem('bed', 212, 12 + 100, 0)];
    expect(usageIssues(p)).toEqual([]);
  });
});
