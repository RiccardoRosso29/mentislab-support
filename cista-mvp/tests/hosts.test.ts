import { expect, it } from 'vitest';
import { buildFromRects } from '../src/data/templates';
import { newItem } from '../src/model/furniture';
import { autoHost } from '../src/model/hosts';
import { collisions, deleteSel, dragTo, rotateSel } from '../src/model/edit';
import type { Item } from '../src/model/types';

const room = (items: Item[]) => ({ ...buildFromRects('Casa', [{ name: 'Soggiorno', floor: 'parquet', x0: 0, y0: 0, x1: 600, y1: 500 }], []), items });
const get = (p: { items: Item[] }, id: string) => p.items.find((i) => i.id === id)!;

it('la TV trascinata sul mobile TV si appoggia centrata, verso il fondo e all’altezza del piano', () => {
  const unit = { ...newItem('tv-unit', 300, 30), id: 'u' };
  const tv = { ...newItem('tv', 100, 300), id: 't' };
  const r = dragTo(room([unit, tv]), 't', 305, 35);
  const t = get(r.p, 't');
  expect(t.on).toBe('u');
  expect(t.x).toBeCloseTo(300);
  expect(t.z).toBe(unit.h);
  expect(t.y).toBeLessThan(unit.y);
  expect(r.to).toEqual(['u']);
});

it('spostando il mobile TV la TV lo segue; trascinata via si sgancia e torna alla sua quota', () => {
  const unit = { ...newItem('tv-unit', 300, 30), id: 'u' };
  let p = dragTo(room([unit, { ...newItem('tv', 100, 300), id: 't' }]), 't', 300, 30).p;
  const before = get(p, 't');
  p = dragTo(p, 'u', 350, 30).p;
  expect(get(p, 't').x - before.x).toBeCloseTo(get(p, 'u').x - 300);
  p = dragTo(p, 't', 300, 300).p;
  expect(get(p, 't').on).toBeUndefined();
  expect(get(p, 't').z).toBe(50);
});

it('la sedia va sotto la scrivania, centrata, rivolta verso il piano e senza segnalare urti', () => {
  const desk = { ...newItem('desk', 300, 30), id: 'd' };
  const p = dragTo(room([desk, { ...newItem('office-chair', 100, 300), id: 'c' }]), 'c', 300, 100).p;
  const c = get(p, 'c');
  expect(c.on).toBe('d');
  expect(c.x).toBeCloseTo(300);
  expect(c.rot).toBe(180);
  expect(c.y - c.d / 2).toBeLessThan(desk.y + desk.d / 2);
  expect(collisions(p).has('c')).toBe(false);
});

it('al tavolo le sedie prendono posti diversi e ruotano col tavolo', () => {
  const table = { ...newItem('dining-table', 300, 250), id: 'tb' };
  let p = room([table]);
  for (const id of ['a', 'b', 'c', 'd']) {
    const ch = autoHost(p, { ...newItem('chair', 0, 0), id })!;
    expect(ch.on).toBe('tb');
    p = { ...p, items: [...p.items, ch] };
  }
  const pos = p.items.filter((i) => i.on).map((i) => `${i.x},${i.y}`);
  expect(new Set(pos).size).toBe(4);
  const r = rotateSel(p, { kind: 'item', id: 'tb' }, 90);
  expect(get(r, 'a').rot).toBe((get(p, 'a').rot + 90) % 360);
  const del = deleteSel(r, { kind: 'item', id: 'tb' });
  expect(del.items.every((i) => !i.on)).toBe(true);
});

it('il comodino si accosta al letto allineato alla testata', () => {
  const bed = { ...newItem('bed', 300, 100), id: 'b' };
  const n = autoHost(room([bed]), { ...newItem('nightstand', 0, 0), id: 'n' })!;
  expect(n.on).toBe('b');
  expect(n.y - n.d / 2).toBeCloseTo(bed.y - bed.d / 2);
  expect(Math.abs(n.x - bed.x)).toBeGreaterThan(bed.w / 2);
});
