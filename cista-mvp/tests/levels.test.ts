import { expect, it } from 'vitest';
import { buildFromRects } from '../src/data/templates';
import { addLevel, allItems, levelsOf, removeLevel, switchLevel, activeLevel } from '../src/model/levels';
import { newItem } from '../src/model/furniture';
import { roomPolygon } from '../src/model/project';

const house = () => {
  const p = buildFromRects('Casa', [{ name: 'Soggiorno', floor: 'parquet', x0: 0, y0: 0, x1: 524, y1: 424 }], [{ kind: 'window', x: 262, y: 0, width: 120 }]);
  return { ...p, items: [newItem('sofa', 200, 200)] };
};

it('aggiunge un piano sopra con i muri esterni, le finestre e una stanza col pavimento', () => {
  const p = addLevel(house(), 'above', true);
  expect(levelsOf(p).map((l) => l.name)).toEqual(['Piano terra', 'Piano 1']);
  expect(activeLevel(p)).toBe(1);
  expect(p.walls.length).toBe(4);
  expect(p.openings.filter((o) => o.kind === 'window').length).toBe(1);
  expect(p.items.length).toBe(0);
  expect(p.rooms.length).toBe(1);
  expect(roomPolygon(p, p.rooms[0]).length).toBe(4);
  expect(levelsOf(p)[1].elev).toBe(p.ceiling + 30);
});

it('cambiare piano scambia i dati senza perderli, e la lista vede i mobili di tutti i piani', () => {
  let p = addLevel(house(), 'above', true);
  p = { ...p, items: [newItem('bed', 100, 100)] };
  expect(allItems(p).length).toBe(2);
  const g = switchLevel(p, 0);
  expect(g.items.map((i) => i.type)).toEqual(['sofa']);
  const back = switchLevel(g, 1);
  expect(back.items.map((i) => i.type)).toEqual(['bed']);
  const one = removeLevel(back, 1);
  expect(levelsOf(one).length).toBe(1);
  expect(one.items.map((i) => i.type)).toEqual(['sofa']);
});

it('un piano sotto diventa seminterrato e resta in ordine di quota', () => {
  const p = addLevel(house(), 'below', false);
  expect(levelsOf(p).map((l) => l.name)).toEqual(['Seminterrato', 'Piano terra']);
  expect(activeLevel(p)).toBe(0);
  expect(p.walls.length).toBe(0);
});
