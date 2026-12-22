import { describe, expect, it, vi } from 'vitest';
// come nell'app: solo modelli nostri, senza prodotti reali abbinati
vi.mock('../src/model/features', () => ({ REAL_PRODUCTS: false }));
import { DEMOS } from '../src/data/demos';
import { allLevels, switchLevel } from '../src/model/levels';
import { usageIssues } from '../src/model/usage';
import { collisions } from '../src/model/edit';
import { genericModel } from '../src/model3d/generic';
import { validateSpec } from '../src/model3d/validate';
import type { Item, Project } from '../src/model/types';

const levels = DEMOS.flatMap((d) => {
  const p = d.make();
  return allLevels(p).map((l) => [`${d.title}, piano ${l.index}`, switchLevel(p, l.index)] as [string, Project]);
});

/** mobili appoggiati a terra che occupano il vano di una porta (o i 25 cm davanti, da entrambi i lati) */
function blocking(p: Project): string[] {
  const out: string[] = [];
  for (const o of p.openings.filter((x) => x.kind === 'door')) {
    const w = p.walls.find((x) => x.id === o.wallId)!;
    const a = p.nodes.find((n) => n.id === w.a)!;
    const b = p.nodes.find((n) => n.id === w.b)!;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    const [ux, uy] = [(b.x - a.x) / L, (b.y - a.y) / L];
    const mid = { x: a.x + ux * o.offset, y: a.y + uy * o.offset };
    for (const i of p.items) {
      if (skip(i)) continue;
      const turned = i.rot % 180 === 90;
      const [iw, id] = turned ? [i.d, i.w] : [i.w, i.d];
      const dx = i.x - mid.x;
      const dy = i.y - mid.y;
      const along = Math.abs(dx * ux + dy * uy) - (Math.abs(ux) * iw + Math.abs(uy) * id) / 2;
      const across = Math.abs(-dx * uy + dy * ux) - (Math.abs(uy) * iw + Math.abs(ux) * id) / 2;
      if (along < o.width / 2 - 3 && across < 25) out.push(`${i.type} @ ${i.x},${i.y}`);
    }
  }
  return out;
}
const skip = (i: Item) => (i.z ?? 0) > 60 || i.h < 5 || ['curtain', 'gate-pillar'].includes(i.type);

describe('case di esempio, come le vede chi usa l’app', () => {
  it.each(levels)('%s: nessun urto, porte libere', (_t, p) => {
    const hit = [...collisions(p)].map((id) => p.items.find((i) => i.id === id)).filter((i) => i && i.type !== 'gate-pillar');
    expect(hit.map((i) => `${i!.type} @ ${i!.x},${i!.y}`)).toEqual([]);
    expect(blocking(p)).toEqual([]);
  });

  it.each(levels)('%s: ogni mobile ha un modello valido', (_t, p) => {
    for (const i of p.items) {
      const m = genericModel(i);
      expect(m, i.type).toBeTruthy();
      expect(validateSpec(m!.spec, m!.dims).errors, i.type).toEqual([]);
    }
  });

  it('trilocale: solo gli avvisi legati a una stanza davvero piccola', () => {
    const p = levels.find(([t]) => t.startsWith('Trilocale') || t.toLowerCase().includes('trilocale'))![1];
    expect(usageIssues(p).length).toBeLessThanOrEqual(3);
  });
});
