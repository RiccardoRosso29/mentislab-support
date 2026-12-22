import { describe, expect, it } from 'vitest';
import { buildShapeRoom } from '../src/data/templates';
import { newItem } from '../src/model/furniture';
import { moduleById, modulePatch, MODULES } from '../src/model/modules';
import { collisions, dragTo } from '../src/model/edit';
import { placeItem } from '../src/model/placing';
import { dropInto, extendRun, fillGap, fillToWall, finishAll, isCorner, isRun, linked, neighbourAt, nooks, runOf, wallRunAbove } from '../src/model/runs';
import { CATEGORIES, categoryLabel, KINDS, ROOMS, searchKinds, sectionsOf } from '../src/model/kinds';
import { FURNITURE } from '../src/model/furniture';
import { genericModel } from '../src/model3d/generic';
import { validateSpec } from '../src/model3d/validate';
import { buildPieces, piecesBounds } from '../src/model3d/build';
import type { Item, Project } from '../src/model/types';

const room = (w = 360, d = 300) => ({ ...buildShapeRoom('Cucina', 'gres', 'rect', w, d), openings: [] }) as Project;
const mod = (id: string): Item => ({ ...newItem(moduleById(id)!.type, 0, 0), ...modulePatch(moduleById(id)!) });
const start = (id = 'k-doors', p = room()) => {
  const q = placeItem(p, mod(id), p.rooms[0], null);
  return { p: q, it: q.items.at(-1)! };
};
/** una cucina che parte dall'angolo e segue i muri verso destra */
const build = (ids: string[], p = room()) => {
  let { p: q, it: last } = start('k-corner', p);
  let side: 'l' | 'r' = 'r';
  for (const id of ids) {
    const r = extendRun(q, last.id, side, mod(id));
    if (!r.ok) throw new Error(`${id}: ${r.why}`);
    q = r.p;
    side = r.side;
    last = q.items.find((i) => i.id === r.id)!;
  }
  return { p: q, last, side };
};

describe('cucina a moduli', () => {
  it('ogni stanza rettangolare ha quattro angoli con due muri', () => {
    expect(nooks(room())).toHaveLength(4);
  });
  it('i moduli si attaccano in fila, con la schiena sullo stesso muro, senza sovrapporsi', () => {
    const { p } = build(['k-sink', 'k-dishwasher']);
    expect(collisions(p).size).toBe(0);
    expect(runOf(p.items, p.items[0])).toHaveLength(3);
    for (const i of p.items) expect(isRun(i.type)).toBe(true);
  });
  it('arrivata in fondo al muro la fila gira l’angolo da sola', () => {
    const { p } = build(['k-sink', 'k-doors', 'k-drawers', 'k-hob', 'k-dishwasher']);
    expect(p.items.filter((i) => isCorner(i.type)).length).toBeGreaterThanOrEqual(2);
    expect(new Set(p.items.map((i) => i.rot)).size).toBeGreaterThanOrEqual(2);
    expect(collisions(p).size).toBe(0);
    expect(runOf(p.items, p.items[0])).toHaveLength(p.items.length);
  });
  it('anche andando verso sinistra', () => {
    let { p, it: last } = start('k-doors');
    let side: 'l' | 'r' = 'l';
    for (let k = 0; k < 7; k++) {
      const r = extendRun(p, last.id, side, mod('k-doors'));
      if (!r.ok) break;
      p = r.p;
      side = r.side;
      last = p.items.find((i) => i.id === r.id)!;
    }
    expect(p.items.some((i) => isCorner(i.type))).toBe(true);
    expect(collisions(p).size).toBe(0);
    expect(runOf(p.items, last)).toHaveLength(p.items.length);
  });
  it('i lati uniti si vedono: piano e zoccolo continuano; i capi liberi no', () => {
    const { p } = build(['k-sink', 'k-doors']);
    const l = linked(p.items);
    expect(l.filter((i) => i.link?.l && i.link?.r)).toHaveLength(1);
    expect(p.items.every((i) => !i.link)).toBe(true);
    expect(linked(p.items)).toBe(l);
    for (const i of l) {
      const m = genericModel(i)!;
      const b = piecesBounds(buildPieces(m.spec, m.dims));
      expect(b.w).toBeCloseTo(i.w, 0);
    }
  });
  it('il modulo aggiunto prende aspetto e altezza della cucina', () => {
    const { p, it: a } = start();
    const p2 = { ...p, items: p.items.map((i) => (i.id === a.id ? { ...i, h: 92, config: { ...i.config, front: 'noce' as const } } : i)) };
    const r = extendRun(p2, a.id, neighbourAt(p2.items, a, 'r') ? 'l' : 'r', mod('k-sink'));
    if (!r.ok) throw new Error(r.why);
    const n = r.p.items.find((i) => i.id === r.id)!;
    expect(n.h).toBe(92);
    expect(n.config?.front).toBe('noce');
    expect(n.config?.modules?.[0].on).toBe('sink');
    const all = finishAll(r.p, { ...n, config: { ...n.config, front: 'smalto' } });
    expect(all.items.every((i) => i.id === n.id || i.config?.front === 'smalto')).toBe(true);
  });
  it('ha un limite onesto: contro una porta o senza posto dice perché', () => {
    const { p, it: a } = start('k-doors', room(150, 130));
    let q = p;
    let id = a.id;
    let why = '';
    for (let k = 0; k < 8 && !why; k++) {
      const r = extendRun(q, id, 'r', mod('k-sink'));
      if (r.ok) [q, id] = [r.p, r.id];
      else why = r.why;
    }
    expect(why).toBeTruthy();
    expect(collisions(q).size).toBe(0);
  });
  it('l’ultimo modulo si allarga fino al muro', () => {
    const p0 = room(300, 300);
    const { p, last } = build(['k-doors'], p0);
    // sposto la fila finché resta un vuoto piccolo: qui 300−90−60 = 150 cm, aggiungo 80 e 55
    const r = extendRun(p, last.id, 'r', { ...mod('k-sink'), w: 140 });
    if (!r.ok) throw new Error(r.why);
    const it0 = r.p.items.find((i) => i.id === r.id)!;
    const gap = fillGap(r.p, it0, 'r');
    if (gap) {
      const q = fillToWall(r.p, it0.id, 'r');
      expect(fillGap(q, q.items.find((i) => i.id === it0.id)!, 'r')).toBe(0);
      expect(collisions(q).size).toBe(0);
    }
  });
  it('i pensili sopra tutta la fila, con la cappa sopra i fuochi', () => {
    const { p } = build(['k-sink', 'k-hob']);
    const r = wallRunAbove(p, p.items[0].id);
    expect(r.added).toBe(3);
    expect(collisions(r.p).size).toBe(0);
    expect(r.p.items.some((i) => i.type === 'kitchen-wall-corner')).toBe(true);
    expect(r.p.items.some((i) => i.config?.modules?.some((c) => c.cells.some((k) => k.k === 'hood')))).toBe(true);
  });
  it('trascinando, un modulo si gira da solo verso il capo di un altro; nell’angolo diventa angolo e poi torna com’era', () => {
    const p = room(400, 400);
    const k = nooks(p)[0];
    const along = (dx: number, dy: number) => ({ x: k.at.x + k.x.x * dx + k.y.x * dy, y: k.at.y + k.x.y * dx + k.y.y * dy });
    const a: Item = { ...mod('k-sink'), id: 'a', ...along(90 + 40, 30), rot: k.rot };
    const b: Item = { ...mod('k-hob'), id: 'b', ...along(30, 90 + 30), rot: (k.rot + 270) % 360 };
    const c: Item = { ...mod('k-doors'), id: 'c', x: 200, y: 200 };
    const q = { ...p, items: [a, b, c] };
    const at = along(45, 45);
    const r = dragTo(q, 'c', at.x, at.y);
    const t = r.p.items.find((i) => i.id === 'c')!;
    expect(t.type).toBe('kitchen-corner');
    expect(r.to.sort()).toEqual(['a', 'b']);
    expect(collisions(r.p).size).toBe(0);
    expect(runOf(r.p.items, t)).toHaveLength(3);
    const back = dragTo(r.p, 'c', 200, 200).p.items.find((i) => i.id === 'c')!;
    expect(back.type).toBe('kitchen-base');
    expect(back.w).toBe(60);
    expect(back.turned).toBeUndefined();
    const side = along(90 + 80 + 34, 36);
    const s = dragTo(q, 'c', side.x, side.y).p.items.find((i) => i.id === 'c')!;
    expect(s.rot).toBe(k.rot);
    expect(neighbourAt(dragTo(q, 'c', side.x, side.y).p.items, s, 'l')?.item.id).toBe('a');
  });
});

describe('elettrodomestici nel bancone', () => {
  it('la lavatrice lasciata su una base entra sotto il piano', () => {
    const { p, it: a } = start('k-doors');
    const w = { ...newItem('washing-machine', a.x, a.y), id: 'w' };
    const d = dragTo({ ...p, items: [...p.items, w] }, 'w', a.x + 3, a.y - 2);
    expect(d.to).toEqual([a.id]);
    const r = dropInto(d.p, 'w')!;
    expect(r.host).toBe(a.id);
    expect(r.p.items.some((i) => i.id === 'w')).toBe(false);
    expect(r.p.items.find((i) => i.id === a.id)!.config!.modules![0].cells[0].k).toBe('washer');
  });
  it('sul lavello, su una base stretta o su un prodotto vero non entra', () => {
    for (const id of ['k-sink', 'k-open']) {
      const { p, it: a } = start(id);
      expect(dropInto({ ...p, items: [...p.items, { ...newItem('washing-machine', a.x, a.y), id: 'w' }] }, 'w')).toBeNull();
    }
  });
  it('con la base selezionata, la lavatrice del catalogo ci entra da sola', () => {
    const { p, it: a } = start('k-doors');
    const q = placeItem(p, newItem('washing-machine', 0, 0), p.rooms[0], { kind: 'item', id: a.id });
    expect(q.items).toHaveLength(1);
    expect(q.items[0].config!.modules![0].cells[0].k).toBe('washer');
  });
  it('il microonde sta sul piano e la cappa sopra i fuochi', () => {
    const { p } = build(['k-hob', 'k-doors']);
    const m = placeItem(p, newItem('microwave', 0, 0), p.rooms[0], null).items.at(-1)!;
    expect(m.on).toBeTruthy();
    expect(m.z).toBe(90);
    const h = placeItem(p, newItem('hood', 0, 0), p.rooms[0], null);
    expect(h.items.at(-1)!.on).toBe(p.items.find((i) => i.config?.modules?.[0].on === 'hob')!.id);
    expect(collisions(h).size).toBe(0);
  });
});

it('ogni modulo ha il suo modello, dentro le misure', () => {
  for (const m of MODULES) {
    const it0 = mod(m.id);
    const { spec, dims } = genericModel(it0)!;
    expect(validateSpec(spec, dims).errors, m.id).toEqual([]);
    const b = piecesBounds(buildPieces(spec, dims));
    expect(b.w, m.id).toBeCloseTo(it0.w, 0);
    expect(b.d, m.id).toBeCloseTo(it0.d, 0);
    expect(b.h, m.id).toBeCloseTo(it0.h, 0);
  }
});

describe('catalogo per tipo e per stanza', () => {
  it('per tipo: ogni voce sta in una sola categoria, e ci stanno tutte', () => {
    const ids = CATEGORIES.flatMap((c) => c.sections.flatMap((s) => s.ids));
    expect(new Set(ids).size).toBe(ids.length);
    const indoor = KINDS.filter((k) => FURNITURE.find((f) => f.type === k.type)!.group !== 'Esterno').map((k) => k.id);
    expect([...ids].sort()).toEqual([...indoor].sort());
  });
  it('per stanza: solo voci che esistono', () => {
    for (const r of ROOMS) expect(sectionsOf(r.id)[0].kinds, r.id).toHaveLength(r.ids.length);
  });
  it('ogni mobile sa in che categoria sta', () => {
    for (const f of FURNITURE) if (f.group !== 'Esterno') expect(CATEGORIES.map((c) => c.label), f.type).toContain(categoryLabel(f.type));
  });
  it('la ricerca trova le parole di tutti i giorni, prima chi si chiama così', () => {
    expect(searchKinds('lavatrice', false)[0].type).toBe('washing-machine');
    expect(searchKinds('lavello', false)[0].label).toMatch(/lavello/i);
    for (const q of ['termoarredo', 'split', 'fuochi', 'angolo', 'cane', 'stendino', 'castello', 'pellet']) expect(searchKinds(q, false).length, q).toBeGreaterThan(0);
  });
});
