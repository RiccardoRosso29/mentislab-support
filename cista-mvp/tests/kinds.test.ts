import { describe, expect, it } from 'vitest';
import { defOf, FURNITURE, newItem } from '../src/model/furniture';
import type { Item } from '../src/model/types';
import { KINDS, searchKinds, startsOf, switchType } from '../src/model/kinds';
import { dropRoom, placeItem } from '../src/model/placing';
import { collisions } from '../src/model/edit';
import { roomAt, wallGeom } from '../src/model/project';
import { usageIssues } from '../src/model/usage';
import { buildShapeRoom } from '../src/data/templates';
import { dimRange, presetsFor } from '../src/model/resize';
import { DEMOS } from '../src/data/demos';
import { genericModel } from '../src/model3d/generic';
import { cabinetSpec, CABINET_STARTS } from '../src/model3d/cabinetSpec';
import { cellBoxes } from '../src/model3d/cabinet';
import { addColumn, canSplit, cellHeight, columnWidth, mergeCell, removeColumn, setCount, setKind, splitCell } from '../src/model3d/cabinetEdit';

describe('catalogo: un mobile per tipologia', () => {
  it('ogni tipo si raggiunge: dal catalogo, da una variante o dalla ricerca', () => {
    for (const f of FURNITURE) {
      const direct = KINDS.some((k) => k.type === f.type);
      const found = searchKinds(f.label, f.group === 'Esterno').some((k) => k.type === f.type || k.label === f.label);
      expect(direct || found, f.type).toBe(true);
      expect(found, `ricerca ${f.label}`).toBe(true);
    }
  });
  it('nessun doppione nella stessa stanza e un solo divano, letto e tavolo', () => {
    expect(new Set(KINDS.map((k) => k.id)).size).toBe(KINDS.length);
    expect(KINDS.filter((k) => k.type.startsWith('sofa'))).toHaveLength(1);
    expect(KINDS.filter((k) => k.type.startsWith('bed'))).toHaveLength(1);
  });
  it('le misure di serie stanno nei limiti', () => {
    for (const f of FURNITURE)
      for (const k of ['w', 'd', 'h'] as const) {
        const r = dimRange(newItem(f.type, 0, 0), k);
        expect(f[k], `${f.type} ${k}`).toBeGreaterThanOrEqual(r.min);
        expect(f[k], `${f.type} ${k}`).toBeLessThanOrEqual(r.max);
      }
    for (const p of presetsFor('bed')) {
      const r = dimRange(newItem(p.type ?? 'bed', 0, 0), 'w');
      expect(p.w).toBeGreaterThanOrEqual(r.min);
      expect(p.w).toBeLessThanOrEqual(r.max);
    }
  });
});

describe('cambiare variante', () => {
  it('il contenitore tiene i materiali e prende misure e vani del nuovo tipo', () => {
    const a = { ...newItem('sideboard', 10, 20), config: { body: 'noce', modules: [{ w: 1, cells: [{ k: 'open' as const, h: 1 }] }] } } satisfies Item as Item;
    const b = switchType(a, 'wardrobe');
    expect(b).toMatchObject({ id: a.id, x: 10, y: 20, type: 'wardrobe', w: defOf('wardrobe').w, h: defOf('wardrobe').h });
    expect(b.config).toEqual({ body: 'noce' });
  });
  it('il divano con chaise tiene larghezza e rivestimento', () => {
    const a = { ...newItem('sofa', 0, 0), w: 240, config: { body: 'tessuto-beige' } } satisfies Item as Item;
    const b = switchType(a, 'sofa-chaise');
    expect(b.w).toBe(240);
    expect(b.config?.body).toBe('tessuto-beige');
    expect(switchType(b, 'sofa')).toMatchObject({ type: 'sofa', w: 240 });
  });
  it('ogni variante ha un modello 3D', () => {
    for (const f of KINDS) for (const t of startsOf(f.type)?.types ?? []) expect(genericModel(newItem(t.type, 0, 0)), t.type).toBeTruthy();
  });
});

describe('posare un mobile configurato', () => {
  const p = DEMOS[0].make();
  it('sceglie una stanza adatta e resta lì', () => {
    const r = dropRoom(p, null, 'bed')!;
    expect(r.name).toMatch(/camera|letto/i);
    const q = placeItem(p, newItem('stool', 0, 0), r, null);
    expect(q.items).toHaveLength(p.items.length + 1);
    expect(roomAt(q, q.items.at(-1)!)?.id).toBe(r.id);
  });
  it('un mobile da parete finisce contro un muro, non in un varco aperto', () => {
    const r = p.rooms.find((x) => /soggiorno/i.test(x.name))!;
    const q = placeItem(p, newItem('sideboard', 0, 0), r, null);
    const it0 = q.items.at(-1)!;
    const a = (it0.rot * Math.PI) / 180;
    // mezzo palmo dietro lo schienale, ai due lati, c'è un muro
    for (const s of [-0.4, 0.4]) {
      const lx = it0.w * s;
      const ly = -it0.d / 2 - 6;
      const pt = { x: it0.x + lx * Math.cos(a) - ly * Math.sin(a), y: it0.y + lx * Math.sin(a) + ly * Math.cos(a) };
      expect(q.walls.some((w) => {
        const g = wallGeom(q, w);
        const t = (pt.x - g.a.x) * g.dir.x + (pt.y - g.a.y) * g.dir.y;
        return t >= 0 && t <= g.length && Math.abs((pt.x - g.a.x) * g.n.x + (pt.y - g.a.y) * g.n.y) <= g.half + 1;
      })).toBe(true);
    }
  });
  it('in una stanza vuota trova sempre un posto libero', () => {
    const empty = { ...p, items: [] };
    for (const t of ['sofa', 'sofa-chaise', 'bed', 'wardrobe', 'dining-table']) {
      const q = placeItem(empty, newItem(t, 0, 0), dropRoom(empty, null, t), null);
      expect(collisions(q).size, t).toBe(0);
    }
  });
});

describe('posa comoda', () => {
  it('letto, comodino e scrivania: mai sovrapposti; se c’è spazio, anche comodi', () => {
    for (const [w, d] of [[360, 300], [450, 420]]) {
    let p = buildShapeRoom('Camera', 'parquet', 'rect', w, d);
    for (const t of ['bed', 'nightstand', 'desk']) p = placeItem(p, newItem(t, 0, 0), p.rooms[0], null);
    expect(collisions(p).size).toBe(0);
    if (w > 400) expect(usageIssues(p).map((i) => i.text)).toEqual([]);
    }
  });
});

describe('vani del mobile componibile', () => {
  const it0 = newItem('sideboard', 0, 0);
  const cols = cabinetSpec(it0)!.cols;
  const dims = { w: it0.w, d: it0.d, h: it0.h };
  const boxes = (modules: typeof cols) => cellBoxes(cabinetSpec({ ...it0, config: { modules } })!, dims);
  it('cambia tipo e numero di mensole solo del vano scelto', () => {
    const m = setCount(setKind(cols, { col: 0, cell: 0 }, 'open', 60), { col: 0, cell: 0 }, 3);
    expect(m[0].cells[0]).toMatchObject({ k: 'open', n: 3 });
    expect(m.slice(1)).toEqual(cols.slice(1));
  });
  it('divide e riunisce tenendo l’altezza', () => {
    const h = cols[0].cells.reduce((a, c) => a + c.h, 0);
    const s = splitCell(cols, { col: 0, cell: 0 });
    expect(s[0].cells).toHaveLength(cols[0].cells.length + 1);
    const u = mergeCell(s, { col: 0, cell: 0 });
    expect(u[0].cells).toHaveLength(cols[0].cells.length);
    expect(u[0].cells.reduce((a, c) => a + c.h, 0)).toBeCloseTo(h);
    expect(canSplit(20)).toBe(false);
  });
  it('aggiunge e toglie colonne; larghezze e altezze arrivano ai centimetri chiesti', () => {
    const a = addColumn(cols, 0);
    expect(boxes(a).filter((b) => b.cell === 0)).toHaveLength(cols.length + 1);
    expect(removeColumn(a, 1)).toHaveLength(cols.length);
    expect(removeColumn([cols[0]], 0)).toHaveLength(1);
    const total = boxes(cols).filter((b) => b.cell === 0).reduce((s, b) => s + b.x1 - b.x0, 0);
    const w = boxes(columnWidth(cols, 0, 70, total)).find((b) => b.col === 0)!;
    expect(w.x1 - w.x0).toBeCloseTo(70, 0);
    const two = splitCell(cols, { col: 0, cell: 0 });
    const inH = boxes(two).filter((b) => b.col === 0).reduce((s, b) => s + b.z1 - b.z0, 0);
    const c = boxes(cellHeight(two, { col: 0, cell: 0 }, 20, inH)).find((b) => b.col === 0 && b.cell === 0)!;
    expect(c.z1 - c.z0).toBeCloseTo(20, 0);
  });
  it('tutti i tipi di partenza hanno vani modificabili', () => {
    for (const t of CABINET_STARTS) expect(cabinetSpec(newItem(typeof t === 'string' ? t : (t as { type: string }).type, 0, 0)), String(t)).toBeTruthy();
  });
});
