import type { CabCell, CabColumn, Item } from './types';

/**
 * Moduli pronti: lo stesso mobile componibile con misure e vani di partenza da catalogo. In cucina le larghezze sono
 * quelle vere delle basi (30, 45, 60, 80, 90), così i pezzi si sommano come in negozio.
 */
export type Module = { id: string; type: string; label: string; hint: string; sub: string; patch: Partial<Item>; /** altre parole per trovarlo */ words?: string };
const col = (cells: CabCell[], on?: CabColumn['on']): CabColumn[] => [{ w: 1, cells, ...(on ? { on } : {}) }];
const door: CabCell = { k: 'door', h: 1, n: 1 };
const drawers = (n: number, h = 1): CabCell => ({ k: 'drawers', h, n });
const base = (id: string, label: string, hint: string, w: number, cells: CabCell[], on?: CabColumn['on'], words?: string): Module => ({ id, type: 'kitchen-base', label, hint, sub: 'Basi e angoli', patch: { w, config: { modules: col(cells, on) } }, words });

export const MODULES: Module[] = [
  base('k-doors', 'Base con ante', '60 cm, si allarga', 60, [door]),
  base('k-drawers', 'Base con cassetti', '60 cm, tre cassetti', 60, [drawers(3)], undefined, 'cassettiera'),
  base('k-sink', 'Base con lavello', '80 cm', 80, [door], 'sink', 'acquaio lavandino'),
  base('k-hob', 'Forno e piano cottura', '60 cm', 60, [{ k: 'oven', h: 4 }, drawers(1)], 'hob', 'fuochi induzione fornelli'),
  base('k-hob-only', 'Piano cottura con cassetti', '80 cm', 80, [drawers(3)], 'hob', 'fuochi induzione fornelli'),
  base('k-dishwasher', 'Base con lavastoviglie', '60 cm', 60, [{ k: 'dishwasher', h: 1 }]),
  base('k-washer', 'Base con lavatrice', '64 cm, sotto il piano', 64, [{ k: 'washer', h: 1 }], undefined, 'lavanderia'),
  base('k-fridge', 'Base con frigo basso', '60 cm', 60, [{ k: 'fridge', h: 1 }], undefined, 'frigorifero'),
  base('k-open', 'Base a giorno', '30 cm, due mensole', 30, [{ k: 'open', h: 1, n: 2 }], undefined, 'portabottiglie'),
  base('k-gap', 'Solo piano, vuoto sotto', '64 cm, per un tuo elettrodomestico', 64, [{ k: 'gap', h: 1 }], undefined, 'penisola tavolo snack'),
  { id: 'k-corner', type: 'kitchen-corner', label: 'Base ad angolo', hint: 'Gira la cucina sull’altro muro', sub: 'Basi e angoli', patch: {} },
  { id: 'k-oven-tall', type: 'kitchen-tall', label: 'Colonna forno', hint: 'Forno e microonde ad altezza occhi', sub: 'Colonne', patch: { config: { modules: col([{ ...door, h: 60 }, { k: 'micro', h: 38 }, { k: 'oven', h: 59 }, drawers(2, 44)]) } } },
  { id: 'k-fridge-tall', type: 'kitchen-tall', label: 'Colonna frigo', hint: 'Frigo e congelatore a filo', sub: 'Colonne', patch: { config: { modules: col([{ ...door, h: 22 }, { k: 'fridge', h: 178 }]) } }, words: 'frigorifero incasso' },
  { id: 'k-pantry', type: 'kitchen-tall', label: 'Colonna dispensa', hint: 'Ante su tutta l’altezza', sub: 'Colonne', patch: {}, words: 'scope ripostiglio' },
  { id: 'k-wall', type: 'kitchen-wall', label: 'Pensile con ante', hint: '60 cm', sub: 'Pensili e cappe', patch: { w: 60, config: { modules: col([door]) } } },
  { id: 'k-wall-glass', type: 'kitchen-wall', label: 'Pensile a vetrina', hint: '60 cm', sub: 'Pensili e cappe', patch: { w: 60, config: { modules: col([{ k: 'glass', h: 1, n: 1 }]) } } },
  { id: 'k-wall-open', type: 'kitchen-wall', label: 'Pensile a giorno', hint: '30 cm, due mensole', sub: 'Pensili e cappe', patch: { w: 30, config: { modules: col([{ k: 'open', h: 1, n: 2 }]) } }, words: 'mensole' },
  { id: 'k-wall-hood', type: 'kitchen-wall', label: 'Pensile con cappa', hint: '60 cm, sopra i fuochi', sub: 'Pensili e cappe', patch: { w: 60, config: { modules: col([{ ...door, h: 5 }, { k: 'hood', h: 1 }]) } } },
  { id: 'k-wall-corner', type: 'kitchen-wall-corner', label: 'Pensile ad angolo', hint: 'Unisce due file di pensili', sub: 'Pensili e cappe', patch: {} },
];
export const moduleById = (id: string) => MODULES.find((m) => m.id === id);
export const modulePatch = (m: Module): Partial<Item> => ({ label: m.label, ...structuredClone(m.patch) });
