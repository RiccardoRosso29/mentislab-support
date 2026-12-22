import type { CabColumn, Item } from './types';
import type { Part } from './furniture';

/** Cucine già attrezzate: le colonne di partenza e i loro segni in pianta (lavello e piano cottura). */

/** i pensili sopra quella cucina: ante, una vetrina e la cappa sopra il piano cottura */
export function kitchenWallRun(w: number): CabColumn[] {
  const door = (): CabColumn => ({ w: 1, cells: [{ k: 'door', h: 1, n: 1 }] });
  const hood: CabColumn = { w: 1, cells: [{ k: 'door', h: 5, n: 1 }, { k: 'hood', h: 1 }] };
  const n = Math.max(1, Math.round(w / 60));
  return n < 4 ? [[hood], [door(), hood], [door(), door(), hood]][n - 1] : [door(), door(), { w: 1, cells: [{ k: 'glass', h: 1, n: 1 }] } as CabColumn, hood, door(), door(), door()].slice(0, n);
}

/** una cucina già attrezzata, da sinistra: lavastoviglie, lavello, cassetti, forno col piano cottura (le basi in più: cassetti e ante) */
export function kitchenRun(w: number): CabColumn[] {
  const n = Math.max(1, Math.round(w / 60));
  const drawers = (): CabColumn => ({ w: 1, cells: [{ k: 'drawers', h: 1, n: 3 }] });
  const hobCol: CabColumn = { w: 1, on: 'hob', cells: [{ k: 'oven', h: 4 }, { k: 'drawers', h: 1, n: 1 }] };
  const sinkCol: CabColumn = { w: 1, on: 'sink', cells: [{ k: 'door', h: 1, n: 1 }] };
  const run = [{ w: 1, cells: [{ k: 'dishwasher', h: 1 }] } as CabColumn, sinkCol, drawers(), hobCol, drawers(), { w: 1, cells: [{ k: 'door', h: 1, n: 1 }] } as CabColumn, drawers()];
  return n < 4 ? [[hobCol], [sinkCol, hobCol], [sinkCol, drawers(), hobCol]][n - 1] : run.slice(0, n);
}

/** lavello e piano cottura visti dall'alto: gli stessi simboli delle piante d'architetto */
export function worktopParts(i: Item): Part[] {
  const cols = i.config?.modules ?? [];
  const tot = cols.reduce((a, c) => a + c.w, 0) || 1;
  const part = (x: number, y: number, w: number, d: number, mat: Part['mat'], shape?: Part['shape']): Part => ({ x, y, z: i.h, w, d, h: 0.5, mat, shape });
  let x = -i.w / 2;
  return cols.flatMap((c) => {
    const w = (i.w * c.w) / tot;
    const cx = x + w / 2;
    x += w;
    if (c.on === 'sink') return [part(cx, 2, Math.min(w - 8, 72), Math.min(40, i.d - 16), 'metal'), part(cx, 2, 6, 6, 'white', 'cyl')];
    if (c.on !== 'hob') return [];
    const s = Math.min(w, 60);
    return [part(cx, 1, s - 2, Math.min(52, i.d - 8), 'white'), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => part(cx + a * s * 0.23, 1 + b * 11, s * 0.28, s * 0.28, 'metal', 'cyl')))];
  });
}
