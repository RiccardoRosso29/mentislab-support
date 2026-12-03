import type { Item, Level, LevelData, Project } from './types';
import { uid } from './geometry';

/**
 * Piani della casa. Il piano attivo resta nei campi «piatti» del progetto (nodes, walls, items…),
 * così tutto l'editor continua a lavorare su un piano solo; cambiare piano scambia i dati.
 */
const KEYS = ['nodes', 'walls', 'openings', 'fixtures', 'items', 'rooms', 'dims'] as const;
/** spessore del solaio fra due piani */
export const SLAB = 30;

export function levelsOf(p: Project): Level[] {
  return p.levels?.length ? p.levels : [{ id: 'l0', name: 'Piano terra', elev: 0 }];
}
export function activeLevel(p: Project): number {
  return Math.min(p.level ?? 0, levelsOf(p).length - 1);
}
export function dataOf(p: Project): LevelData {
  return Object.fromEntries(KEYS.map((k) => [k, p[k]])) as LevelData;
}
const emptyData = (): LevelData => ({ nodes: [], walls: [], openings: [], fixtures: [], items: [], rooms: [], dims: [] });

/** dati di ogni piano, compreso quello attivo, con la quota */
export function allLevels(p: Project): { level: Level; data: LevelData; index: number; active: boolean }[] {
  const cur = activeLevel(p);
  return levelsOf(p).map((level, index) => ({ level, index, active: index === cur, data: index === cur ? dataOf(p) : (level.data ?? emptyData()) }));
}

/** tutti i mobili della casa, di tutti i piani (per la lista acquisti) */
export function allItems(p: Project) {
  return allLevels(p).flatMap((l) => l.data.items.map((it) => ({ it, level: l.level.name })));
}

/** cambia i mobili con questi id, su qualunque piano si trovino */
export function mapItems(p: Project, ids: Set<string>, fn: (it: Item) => Item): Project {
  const m = (items: Item[]) => items.map((it) => (ids.has(it.id) ? fn(it) : it));
  const cur = activeLevel(p);
  return {
    ...p,
    items: m(p.items),
    levels: p.levels?.map((l, i) => (i === cur || !l.data ? l : { ...l, data: { ...l.data, items: m(l.data.items) } })),
  };
}

export function switchLevel(p: Project, to: number): Project {
  const ls = levelsOf(p);
  const cur = activeLevel(p);
  if (to === cur || to < 0 || to >= ls.length) return p;
  const levels = ls.map((l, i) => (i === cur ? { ...l, data: dataOf(p) } : i === to ? { ...l, data: undefined } : l));
  return { ...p, ...(ls[to].data ?? emptyData()), levels, level: to };
}

const nameFor = (elev: number, i: number) => (elev < 0 ? 'Seminterrato' : i === 0 ? 'Piano terra' : `Piano ${i}`);

/**
 * Aggiunge un piano sopra il più alto (o sotto il più basso). Con `copyWalls` ricopia i muri perimetrali
 * e le finestre del piano attivo: in una casa vera i muri esterni salgono dritti, si parte da lì.
 */
export function addLevel(p: Project, where: 'above' | 'below', copyWalls: boolean): Project {
  const ls = levelsOf(p);
  const cur = activeLevel(p);
  const step = p.ceiling + SLAB;
  const elev = where === 'above' ? Math.max(...ls.map((l) => l.elev)) + step : Math.min(...ls.map((l) => l.elev)) - step;
  let data = emptyData();
  if (copyWalls) {
    const src = dataOf(p);
    const ext = src.walls.filter((w) => w.kind === 'ext');
    const walls = (ext.length ? ext : src.walls).map((w) => ({ ...w, id: uid('w') }));
    const wallMap = new Map((ext.length ? ext : src.walls).map((w, i) => [w.id, walls[i].id]));
    const used = new Set(walls.flatMap((w) => [w.a, w.b]));
    // il perimetro diventa subito una stanza, così il piano nuovo ha il suo pavimento
    const loop = outerLoop(walls);
    data = {
      ...data,
      nodes: src.nodes.filter((n) => used.has(n.id)),
      rooms: loop ? [{ id: uid('r'), name: 'Nuovo piano', floor: 'parquet', nodeIds: loop }] : [],
      walls,
      openings: src.openings.filter((o) => wallMap.has(o.wallId) && o.kind.startsWith('window')).map((o) => ({ ...o, id: uid('o'), wallId: wallMap.get(o.wallId)! })),
    };
  }
  const lv: Level = { id: uid('l'), name: '', elev, data };
  const sorted = [...ls.map((l, i) => (i === cur ? { ...l, data: dataOf(p) } : l)), lv].sort((a, b) => a.elev - b.elev);
  const ground = sorted.findIndex((l) => l.elev === 0);
  const named = sorted.map((l, i) => (l.name ? l : { ...l, name: nameFor(l.elev, i - ground) }));
  const to = named.indexOf(named.find((l) => l.id === lv.id)!);
  const curIdx = named.findIndex((l) => l.id === (ls[cur]?.id ?? 'l0'));
  // il piano attivo è ancora nei campi piatti: lo togliamo da data e poi passiamo al nuovo
  const withActive = named.map((l, i) => (i === curIdx ? { ...l, data: undefined } : l));
  return switchLevel({ ...p, levels: withActive, level: curIdx }, to);
}

/** percorre i muri dal primo nodo finché torna al punto di partenza: il giro del perimetro */
function outerLoop(walls: { a: string; b: string }[]): string[] | null {
  if (walls.length < 3) return null;
  const adj = new Map<string, string[]>();
  for (const w of walls) {
    adj.set(w.a, [...(adj.get(w.a) ?? []), w.b]);
    adj.set(w.b, [...(adj.get(w.b) ?? []), w.a]);
  }
  const start = walls[0].a;
  const loop = [start];
  let prev = '';
  let cur = start;
  for (let k = 0; k < walls.length + 1; k++) {
    const next = (adj.get(cur) ?? []).find((n) => n !== prev);
    if (!next) return null;
    if (next === start) return loop.length >= 3 ? loop : null;
    if (loop.includes(next)) return null;
    loop.push(next);
    prev = cur;
    cur = next;
  }
  return null;
}

export function renameLevel(p: Project, i: number, name: string): Project {
  return { ...p, levels: levelsOf(p).map((l, k) => (k === i ? { ...l, name } : l)) };
}

/** elimina un piano (mai l'ultimo rimasto); se è quello attivo si passa al piano sotto */
export function removeLevel(p: Project, i: number): Project {
  const ls = levelsOf(p);
  if (ls.length < 2) return p;
  const cur = activeLevel(p);
  let q = p;
  if (i === cur) q = switchLevel(p, i > 0 ? i - 1 : 1);
  const now = activeLevel(q);
  const levels = levelsOf(q).filter((_, k) => k !== i);
  return { ...q, levels, level: now > i ? now - 1 : now };
}
