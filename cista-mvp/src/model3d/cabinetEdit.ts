import type { CabCell, CabColumn } from '../model/types';

/**
 * Modifiche ai vani del mobile componibile, una per comando del configuratore. Le larghezze e le altezze sono pesi:
 * cambiando le misure del mobile le proporzioni restano. Ogni funzione restituisce colonne nuove.
 */
export type CellRef = { col: number; cell: number };
export type CellKind = CabCell['k'];
export const CELL_KINDS: { k: CellKind; label: string; count?: { label: string; min: number; max: number; start: number }; only?: string[] }[] = [
  { k: 'open', label: 'A giorno', count: { label: 'Mensole', min: 0, max: 8, start: 1 } },
  { k: 'door', label: 'Anta' },
  { k: 'glass', label: 'Vetrina', count: { label: 'Mensole', min: 0, max: 8, start: 2 } },
  { k: 'drawers', label: 'Cassetti', count: { label: 'Cassetti', min: 1, max: 8, start: 3 } },
  { k: 'flap', label: 'Ribalta', count: { label: 'Ribalte', min: 1, max: 6, start: 1 } },
  { k: 'oven', label: 'Forno', only: ['kitchen-base', 'kitchen-island', 'kitchen-tall'] },
  { k: 'dishwasher', label: 'Lavastoviglie', only: ['kitchen-base', 'kitchen-island'] },
  { k: 'washer', label: 'Lavatrice', only: ['kitchen-base', 'kitchen-island'] },
  { k: 'dryer', label: 'Asciugatrice', only: ['kitchen-base', 'kitchen-island'] },
  { k: 'gap', label: 'Vuoto', only: ['kitchen-base', 'kitchen-island'] },
  { k: 'fridge', label: 'Frigorifero', only: ['kitchen-tall', 'kitchen-base'] },
  { k: 'micro', label: 'Microonde', only: ['kitchen-tall', 'kitchen-wall'] },
  { k: 'hood', label: 'Cappa', only: ['kitchen-wall'] },
];
const FULL: CellKind[] = ['washer', 'dryer', 'gap'];
const MIN_CELL = 12;
const MIN_COL = 24;

const edit = (cols: CabColumn[], at: CellRef, f: (c: CabCell) => CabCell): CabColumn[] =>
  cols.map((c, i) => (i !== at.col ? c : { ...c, cells: c.cells.map((q, j) => (j === at.cell ? f(q) : q)) }));

/** quante mensole o cassetti entrano in un vano alto `h` cm */
export const maxCount = (k: CellKind, h: number) => {
  const c = CELL_KINDS.find((x) => x.k === k)?.count;
  return c ? Math.max(c.min, Math.min(c.max, Math.floor(h / (k === 'flap' ? 25 : k === 'drawers' ? 10 : 16)))) : 0;
};
export function setKind(cols: CabColumn[], at: CellRef, k: CellKind, h: number): CabColumn[] {
  // da terra al piano: occupa tutta la colonna
  if (FULL.includes(k)) return cols.map((c, i) => (i === at.col ? { w: c.w, cells: [{ k, h: 1 }] } : c));
  const start = CELL_KINDS.find((x) => x.k === k)?.count?.start;
  return edit(cols, at, (q) => ({ k, h: q.h, ...(start === undefined ? {} : { n: Math.min(maxCount(k, h), Math.max(k === 'drawers' ? Math.round(h / 20) : k === 'open' || k === 'glass' ? Math.round(h / 36) - 1 : 0, start === 0 ? 0 : 1)) }) }));
}
export const setCount = (cols: CabColumn[], at: CellRef, n: number) => edit(cols, at, (q) => ({ ...q, n }));

/** che cosa si incassa nel piano sopra una colonna: uno per tipo, come in una cucina vera */
export const setOn = (cols: CabColumn[], col: number, on?: CabColumn['on']) => cols.map((c, i) => (i === col ? { w: c.w, cells: c.cells, ...(on ? { on } : {}) } : c.on === on ? { w: c.w, cells: c.cells } : c));
export const canSplit = (h: number) => h >= MIN_CELL * 2 + 2;
/** divide il vano in due, uno sopra l'altro; quello sotto è selezionabile subito dopo */
export function splitCell(cols: CabColumn[], at: CellRef): CabColumn[] {
  return cols.map((c, i) => {
    if (i !== at.col) return c;
    const q = c.cells[at.cell];
    const half: CabCell = { ...q, h: q.h / 2, ...(q.n ? { n: Math.max(q.k === 'drawers' || q.k === 'flap' ? 1 : 0, Math.floor(q.n / 2)) } : {}) };
    return { ...c, cells: [...c.cells.slice(0, at.cell), half, { ...half }, ...c.cells.slice(at.cell + 1)] };
  });
}
/** toglie il vano: il suo posto lo prende il vicino (sotto, altrimenti sopra) */
export function mergeCell(cols: CabColumn[], at: CellRef): CabColumn[] {
  return cols.map((c, i) => {
    if (i !== at.col || c.cells.length < 2) return c;
    const other = at.cell < c.cells.length - 1 ? at.cell + 1 : at.cell - 1;
    const h = c.cells[at.cell].h + c.cells[other].h;
    const cells = c.cells.map((q, j) => (j === at.cell ? { ...q, h } : q)).filter((_, j) => j !== other);
    return { ...c, cells };
  });
}
export const canAddColumn = (cols: CabColumn[], width: number) => cols.length < 8 && width / (cols.length + 1) >= MIN_COL;
/** nuova colonna a destra di quella scelta, uguale a lei e larga come la media */
export function addColumn(cols: CabColumn[], col: number): CabColumn[] {
  const mean = cols.reduce((a, c) => a + c.w, 0) / cols.length;
  return [...cols.slice(0, col + 1), { w: mean, cells: cols[col].cells.map((q) => ({ ...q })) }, ...cols.slice(col + 1)];
}
export const removeColumn = (cols: CabColumn[], col: number) => (cols.length < 2 ? cols : cols.filter((_, i) => i !== col));

/** porta una colonna (o un vano) alla misura voluta in cm; le altre si dividono il resto nelle stesse proporzioni */
export function columnWidth(cols: CabColumn[], col: number, cm: number, total: number): CabColumn[] {
  if (cols.length < 2) return cols;
  const v = Math.min(total - MIN_COL * (cols.length - 1), Math.max(MIN_COL, cm));
  const rest = cols.reduce((a, c, i) => a + (i === col ? 0 : c.w), 0) || 1;
  return cols.map((c, i) => ({ ...c, w: i === col ? v : ((total - v) * c.w) / rest }));
}
export function cellHeight(cols: CabColumn[], at: CellRef, cm: number, total: number): CabColumn[] {
  return cols.map((c, i) => {
    if (i !== at.col || c.cells.length < 2) return c;
    const v = Math.min(total - MIN_CELL * (c.cells.length - 1), Math.max(MIN_CELL, cm));
    const rest = c.cells.reduce((a, q, j) => a + (j === at.cell ? 0 : q.h), 0) || 1;
    return { ...c, cells: c.cells.map((q, j) => ({ ...q, h: j === at.cell ? v : ((total - v) * q.h) / rest })) };
  });
}
