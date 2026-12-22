import { defOf, FURNITURE, newItem, type FurnitureDef } from './furniture';
import { MIN_BED } from './resize';
import type { FurnitureConfig, Item } from './types';

/**
 * Il catalogo che vede chi arreda: un mobile per tipologia, e tutto il resto si sceglie nel configuratore
 * (un solo divano con o senza chaise, un solo mobile contenitore che diventa armadio, madia o libreria…).
 * I tipi nascosti continuano a esistere: le case già salvate restano uguali e la ricerca li trova per nome.
 */
export type Kind = { id: string; /** tipo di partenza nel configuratore */ type: string; label: string; hint?: string; group: FurnitureDef['group']; sub?: string };

/** varianti dello stesso mobile, scelte nel configuratore («Punto di partenza») */
export const STARTS: { title: string; types: { type: string; label: string }[] }[] = [
  {
    title: 'Punto di partenza',
    types: [
      { type: 'wardrobe', label: 'Armadio' },
      { type: 'bookcase', label: 'Libreria' },
      { type: 'sideboard', label: 'Credenza' },
      { type: 'tv-unit', label: 'Mobile TV' },
      { type: 'dresser', label: 'Cassettiera' },
      { type: 'nightstand', label: 'Comodino' },
      { type: 'shoe-cabinet', label: 'Scarpiera' },
    ],
  },
  {
    title: 'Tipo di tavolo',
    types: [
      { type: 'dining-table', label: 'Da pranzo' },
      { type: 'coffee-table', label: 'Da salotto' },
      { type: 'side-table', label: 'D’appoggio' },
      { type: 'console', label: 'Consolle' },
      { type: 'desk', label: 'Scrivania' },
    ],
  },
  { title: 'Tipo di panca', types: [{ type: 'bench', label: 'Panca' }, { type: 'dining-bench', label: 'Da tavolo' }] },
  { title: 'Tipo di mobile', types: [{ type: 'kitchen-base', label: 'Base' }, { type: 'kitchen-island', label: 'Isola' }, { type: 'kitchen-wall', label: 'Pensile' }] },
];
export const startsOf = (type: string) => STARTS.find((s) => s.types.some((t) => t.type === type));

const HIDDEN = new Set(['sofa-chaise', 'sofa-bed', 'bed-single', 'dining-round', 'side-table', 'console', 'dining-bench', 'wardrobe', 'bookcase', 'sideboard', 'tv-unit', 'dresser', 'nightstand', 'shoe-cabinet', 'drawer-unit', 'filing-cabinet', 'kitchen-island', 'kitchen-wall']);
const NAMES: Record<string, { label: string; hint: string }> = {
  sofa: { label: 'Divano', hint: 'Con o senza chaise longue, anche letto' },
  bed: { label: 'Letto', hint: 'Singolo o matrimoniale, testiera a scelta' },
  'dining-table': { label: 'Tavolo', hint: 'Dritto o tondo, quattro tipi di gambe' },
  'coffee-table': { label: 'Tavolino', hint: 'Da salotto o d’appoggio' },
  desk: { label: 'Scrivania', hint: 'Con o senza cassettiera' },
  chair: { label: 'Sedia', hint: 'Schienale, braccioli e gambe a scelta' },
  armchair: { label: 'Poltrona', hint: 'Braccioli, piedini e tessuto a scelta' },
  stool: { label: 'Sgabello', hint: 'Basso o da bancone' },
  'kitchen-base': { label: 'Mobile da cucina', hint: 'Base, isola o pensile, vani a scelta' },
};
const CABINET = 'Mobile contenitore';
const CABINETS: Kind[] = [
  { id: 'cabinet-living', type: 'sideboard', label: CABINET, hint: 'Credenza, mobile TV, libreria, vetrina', group: 'Soggiorno' },
  { id: 'cabinet-bed', type: 'wardrobe', label: CABINET, hint: 'Armadio, cassettiera, comodino', group: 'Camera' },
  { id: 'cabinet-study', type: 'bookcase', label: CABINET, hint: 'Libreria, scaffale, armadietto', group: 'Studio' },
  { id: 'cabinet-hall', type: 'shoe-cabinet', label: CABINET, hint: 'Scarpiera, armadio, panca con vani', group: 'Ingresso e servizio' },
];

const asKind = (f: FurnitureDef): Kind => ({ id: f.type, type: f.type, label: NAMES[f.type]?.label ?? f.label, hint: NAMES[f.type]?.hint, group: f.group, sub: f.sub });
const shown = FURNITURE.filter((f) => !HIDDEN.has(f.type)).map(asKind);
/** i mobili del catalogo, con il contenitore subito dopo il primo mobile di ogni stanza */
export const KINDS: Kind[] = [...new Set(FURNITURE.map((f) => f.group))].flatMap((g) => {
  const own = shown.filter((k) => k.group === g);
  const cab = CABINETS.filter((k) => k.group === g);
  return [...own.slice(0, 1), ...cab, ...own.slice(1)];
});
export const kindsOf = (group: string, sub?: string) => KINDS.filter((k) => k.group === group && (!sub || k.sub === sub));

/** altre parole con cui la gente cerca un mobile */
const WORDS: Record<string, string> = {
  sideboard: 'madia credenza vetrina buffet',
  dresser: 'cassettiera settimino como',
  bookcase: 'scaffale libreria a giorno',
  wardrobe: 'guardaroba',
  'tv-unit': 'porta tv televisione',
  'sofa-chaise': 'angolare penisola isola',
  'dining-table': 'tavolo pranzo',
  'side-table': 'tavolino',
  stool: 'bancone bar',
  bed: 'matrimoniale piazze',
  'kitchen-base': 'cucina lavello piano cottura forno lavastoviglie cappa isola',
};
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** ricerca per nome: trova anche le varianti nascoste («comodino», «armadio»), che aprono il configuratore già impostato */
export function searchKinds(q: string, outdoor: boolean): Kind[] {
  const words = plain(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return FURNITURE.filter((f) => outdoor === (f.group === 'Esterno'))
    .filter((f) => {
      const text = plain(`${f.label} ${NAMES[f.type]?.label ?? ''} ${f.group} ${f.sub ?? ''} ${WORDS[f.type] ?? ''} ${startsOf(f.type)?.title === 'Punto di partenza' ? CABINET : ''}`);
      return words.every((w) => text.includes(w));
    })
    .map((f) => (HIDDEN.has(f.type) ? { id: f.type, type: f.type, label: f.label, group: f.group, sub: f.sub } : asKind(f)));
}

/** cosa si tiene passando da una variante all'altra: colori, materiali e finiture; misure e vani ripartono dal tipo */
const KEEP: (keyof FurnitureConfig)[] = ['body', 'front', 'detail', 'doorStyle', 'handle', 'arm', 'armW', 'armH', 'seatH', 'legs', 'legH', 'piping', 'pillows', 'pillowTint', 'edge'];
export function switchType(it: Item, type: string): Item {
  if (it.type === type) return it;
  const fresh = newItem(type, it.x, it.y, it.rot);
  const config: FurnitureConfig = {};
  const sofas = it.type.startsWith('sofa') && type.startsWith('sofa');
  const beds = it.type.startsWith('bed') && type.startsWith('bed');
  if (it.config) {
    if (beds) Object.assign(config, it.config);
    else for (const k of KEEP) if (it.config[k] !== undefined && (sofas || !['legs', 'legH'].includes(k))) Object.assign(config, { [k]: it.config[k] });
  }
  const size = sofas ? { w: type === 'sofa-chaise' ? Math.max(it.w, 200) : it.w, d: it.d, h: it.h } : beds ? { w: type === 'bed' ? Math.max(it.w, MIN_BED) : it.w, d: it.d, h: it.h } : {};
  return { ...it, ...size, ...(sofas || beds ? {} : { w: fresh.w, d: fresh.d, h: fresh.h }), type, z: defOf(type).z, params: fresh.params, label: undefined, style: it.style, color: it.color, config: fresh.config || Object.keys(config).length ? { ...fresh.config, ...config } : undefined, passage: undefined };
}
