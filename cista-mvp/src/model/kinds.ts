import { defOf, FURNITURE, newItem, type FurnitureDef } from './furniture';
import { MODULES, modulePatch, type Module } from './modules';
import { MIN_BED } from './resize';
import type { FurnitureConfig, Item } from './types';

/**
 * Il catalogo che vede chi arreda: un mobile per tipologia, e tutto il resto si sceglie nel configuratore
 * (un solo divano con o senza chaise, un solo mobile contenitore che diventa armadio, madia o libreria…).
 * I tipi nascosti continuano a esistere: le case già salvate restano uguali e la ricerca li trova per nome.
 */
export type Kind = { id: string; /** tipo di partenza nel configuratore */ type: string; label: string; hint?: string; /** misure e vani di partenza, per i moduli pronti */ patch?: Partial<Item> };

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
      { type: 'bath-column', label: 'Colonna bagno' },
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

/** non hanno una voce loro: sono una scelta dentro il configuratore, o un modello vecchio sostituito dai moduli */
const HIDDEN = new Set(['sofa-chaise', 'sofa-bed', 'bed-single', 'dining-round', 'side-table', 'console', 'dining-bench', 'drawer-unit', 'filing-cabinet', 'kitchen-wall', 'kitchen-wall-corner', 'kitchen-corner', 'kitchen-tall', 'oven-column']);
const NAMES: Record<string, { label: string; hint: string }> = {
  sofa: { label: 'Divano', hint: 'Con o senza chaise longue, anche letto' },
  bed: { label: 'Letto', hint: 'Singolo o matrimoniale, testiera a scelta' },
  'dining-table': { label: 'Tavolo', hint: 'Dritto o tondo, quattro tipi di gambe' },
  'coffee-table': { label: 'Tavolino', hint: 'Da salotto o d’appoggio' },
  desk: { label: 'Scrivania', hint: 'Con o senza cassettiera' },
  chair: { label: 'Sedia', hint: 'Schienale, braccioli e gambe a scelta' },
  armchair: { label: 'Poltrona', hint: 'Braccioli, piedini e tessuto a scelta' },
  stool: { label: 'Sgabello', hint: 'Basso o da bancone' },
  'kitchen-base': { label: 'Cucina in linea già pronta', hint: 'Lavello, fuochi, forno e lavastoviglie' },
  'kitchen-island': { label: 'Isola', hint: 'Con o senza piano per gli sgabelli' },
  'tv-unit': { label: 'Mobile TV', hint: 'Vani, ante e cassetti a scelta' },
  sideboard: { label: 'Credenza', hint: 'Anche madia, vetrina o buffet' },
  bookcase: { label: 'Libreria', hint: 'Mensole, ante e vani a scelta' },
  wardrobe: { label: 'Armadio', hint: 'A battente o scorrevole' },
  dresser: { label: 'Cassettiera', hint: 'Comò, settimino o larga' },
  nightstand: { label: 'Comodino', hint: 'Cassetti o vano a giorno' },
  'washing-machine': { label: 'Lavatrice', hint: 'Trascinala su una base: entra sotto il piano' },
  dryer: { label: 'Asciugatrice', hint: 'Entra anche sotto il piano della cucina' },
  'wall-clock': { label: 'Orologio', hint: 'Da parete' },
};
const asKind = (f: FurnitureDef): Kind => ({ id: f.type, type: f.type, label: NAMES[f.type]?.label ?? f.label, hint: NAMES[f.type]?.hint });
const asModule = (m: Module): Kind => ({ id: m.id, type: m.type, label: m.label, hint: m.hint, patch: modulePatch(m) });
/** tutte le voci del catalogo */
export const KINDS: Kind[] = [...MODULES.map(asModule), ...FURNITURE.filter((f) => !HIDDEN.has(f.type)).map(asKind)];
const byId = new Map(KINDS.map((k) => [k.id, k]));

/**
 * Il catalogo si sfoglia per tipo di mobile: ogni voce sta in una sola categoria e dentro la categoria in un gruppo
 * con il suo titolo, così l'elenco resta leggibile anche quando cresce. La vista per stanza (sotto) è una scorciatoia:
 * lì lo stesso mobile può comparire in più stanze.
 */
export type Section = { title: string; ids: string[] };
export type Category = { id: string; label: string; pic: string; sections: Section[] };
const mod = (sub: string) => MODULES.filter((m) => m.sub === sub).map((m) => m.id);
export const CATEGORIES: Category[] = [
  { id: 'sedute', label: 'Divani e sedute', pic: 'sofa', sections: [{ title: 'Divani e poltrone', ids: ['sofa', 'armchair', 'pouf'] }, { title: 'Sedie, sgabelli e panche', ids: ['chair', 'stool', 'office-chair', 'bench'] }] },
  { id: 'tavoli', label: 'Tavoli e scrivanie', pic: 'dining-table', sections: [{ title: '', ids: ['dining-table', 'coffee-table', 'desk', 'vanity-table'] }] },
  { id: 'contenitori', label: 'Armadi e contenitori', pic: 'wardrobe', sections: [{ title: 'Armadi e cassettiere', ids: ['wardrobe', 'dresser', 'nightstand', 'shoe-cabinet'] }, { title: 'Librerie e mobili bassi', ids: ['bookcase', 'sideboard', 'tv-unit', 'shelf'] }] },
  { id: 'letti', label: 'Letti e camerette', pic: 'bed', sections: [{ title: 'Letti', ids: ['bed', 'bunk-bed', 'crib'] }, { title: 'Per i bambini', ids: ['changing-table', 'kids-table', 'teepee'] }] },
  { id: 'cucina', label: 'Cucina', pic: 'kitchen-base', sections: [{ title: 'Pronte', ids: ['kitchen-base', 'kitchen-island'] }, { title: 'Basi e angoli', ids: mod('Basi e angoli') }, { title: 'Colonne', ids: mod('Colonne') }, { title: 'Pensili e cappe', ids: [...mod('Pensili e cappe'), 'hood'] }, { title: 'Accessori', ids: ['trolley', 'bin'] }] },
  { id: 'elettro', label: 'Elettrodomestici e tecnologia', pic: 'washing-machine', sections: [{ title: 'Grandi elettrodomestici', ids: ['fridge', 'cooker', 'washing-machine', 'dryer'] }, { title: 'Da appoggio', ids: ['microwave', 'coffee-machine'] }, { title: 'TV, musica e computer', ids: ['tv', 'speaker', 'record-player', 'computer', 'laptop', 'printer'] }] },
  { id: 'bagno', label: 'Bagno', pic: 'vanity', sections: [{ title: 'Sanitari', ids: ['toilet', 'bidet', 'shower', 'bathtub', 'pedestal-sink'] }, { title: 'Mobili e accessori', ids: ['vanity', 'bath-column', 'bath-mirror', 'towel-warmer'] }] },
  { id: 'luci', label: 'Illuminazione', pic: 'pendant', sections: [{ title: 'Dal soffitto', ids: ['pendant', 'ceiling-lamp', 'spot-track', 'ceiling-fan'] }, { title: 'Da terra, da tavolo e da parete', ids: ['floor-lamp', 'table-lamp', 'wall-lamp'] }] },
  { id: 'decoro', label: 'Tappeti e decorazioni', pic: 'plant', sections: [{ title: 'Tessili', ids: ['rug', 'curtain'] }, { title: 'Alle pareti', ids: ['wall-art', 'wall-mirror', 'mirror', 'wall-clock', 'whiteboard'] }, { title: 'Piante e oggetti', ids: ['plant', 'vase', 'basket', 'room-divider'] }] },
  { id: 'servizio', label: 'Ingresso e lavanderia', pic: 'coat-rack', sections: [{ title: 'Ingresso', ids: ['coat-rack', 'umbrella-stand', 'stairs'] }, { title: 'Lavanderia e ripostiglio', ids: ['laundry-sink', 'drying-rack', 'drying-rack-floor', 'ironing-board', 'metal-shelf'] }] },
  { id: 'clima', label: 'Clima e riscaldamento', pic: 'radiator', sections: [{ title: '', ids: ['fireplace', 'pellet-stove', 'air-conditioner', 'boiler'] }] },
  { id: 'hobby', label: 'Musica, sport e animali', pic: 'piano', sections: [{ title: '', ids: ['piano', 'treadmill', 'exercise-bike', 'pet-bed', 'cat-tree'] }] },
];
/** per stanza: solo quello che lì si usa davvero, dal più importante */
export const ROOMS: { id: string; label: string; ids: string[] }[] = [
  { id: 'r-soggiorno', label: 'Soggiorno', ids: ['sofa', 'armchair', 'coffee-table', 'tv-unit', 'tv', 'bookcase', 'sideboard', 'dining-table', 'chair', 'rug', 'pouf', 'floor-lamp', 'pendant', 'curtain', 'wall-art', 'plant', 'fireplace', 'pellet-stove', 'air-conditioner', 'speaker', 'record-player', 'piano', 'room-divider', 'vase', 'pet-bed', 'cat-tree'] },
  { id: 'r-cucina', label: 'Cucina', ids: ['kitchen-base', ...MODULES.map((m) => m.id), 'kitchen-island', 'fridge', 'cooker', 'hood', 'dining-table', 'chair', 'stool', 'microwave', 'coffee-machine', 'trolley', 'bin', 'pendant'] },
  { id: 'r-camera', label: 'Camera', ids: ['bed', 'nightstand', 'wardrobe', 'dresser', 'mirror', 'vanity-table', 'bench', 'table-lamp', 'ceiling-lamp', 'ceiling-fan', 'curtain', 'rug', 'armchair', 'tv', 'wall-art', 'air-conditioner'] },
  { id: 'r-cameretta', label: 'Cameretta', ids: ['bed', 'bunk-bed', 'crib', 'changing-table', 'wardrobe', 'desk', 'office-chair', 'bookcase', 'kids-table', 'teepee', 'rug', 'nightstand', 'table-lamp', 'ceiling-lamp', 'curtain'] },
  { id: 'r-studio', label: 'Studio', ids: ['desk', 'office-chair', 'bookcase', 'computer', 'laptop', 'printer', 'table-lamp', 'whiteboard', 'shelf', 'sideboard', 'armchair', 'rug', 'plant'] },
  { id: 'r-bagno', label: 'Bagno', ids: ['vanity', 'pedestal-sink', 'toilet', 'bidet', 'shower', 'bathtub', 'bath-mirror', 'bath-column', 'towel-warmer', 'washing-machine', 'dryer', 'basket', 'wall-lamp', 'ceiling-lamp'] },
  { id: 'r-ingresso', label: 'Ingresso', ids: ['shoe-cabinet', 'coat-rack', 'wardrobe', 'bench', 'mirror', 'wall-mirror', 'umbrella-stand', 'wall-lamp', 'rug', 'stairs'] },
  { id: 'r-lavanderia', label: 'Lavanderia', ids: ['washing-machine', 'dryer', 'k-washer', 'laundry-sink', 'drying-rack', 'drying-rack-floor', 'ironing-board', 'metal-shelf', 'boiler', 'basket'] },
];
const pick = (ids: string[]) => ids.map((id) => byId.get(id)!).filter(Boolean);
/** le voci di una categoria (o di una stanza), già divise in gruppi */
export function sectionsOf(id: string): { title: string; kinds: Kind[] }[] {
  const c = CATEGORIES.find((x) => x.id === id);
  if (c) return c.sections.map((s) => ({ title: s.title, kinds: pick(s.ids) }));
  const r = ROOMS.find((x) => x.id === id);
  if (r) return [{ title: '', kinds: pick(r.ids) }];
  return [{ title: '', kinds: outdoorKinds(id) }];
}
const SUB = new Map(FURNITURE.map((f) => [f.type, f.sub]));
export const outdoorKinds = (sub: string) => KINDS.filter((k) => SUB.get(k.type) === sub);
/** il nome da mostrare sopra il mobile: la sua categoria */
export function categoryLabel(type: string): string {
  const f = defOf(type);
  if (f.group === 'Esterno') return f.sub ?? 'Esterno';
  const own = (t: string) => CATEGORIES.find((c) => c.sections.some((s) => s.ids.includes(t)));
  return (own(type) ?? own(startsOf(type)?.types.find((t) => own(t.type))?.type ?? ({ 'sofa-chaise': 'sofa', 'sofa-bed': 'sofa', 'bed-single': 'bed', 'dining-round': 'dining-table', 'side-table': 'coffee-table', console: 'sideboard', 'dining-bench': 'bench', 'drawer-unit': 'dresser', 'filing-cabinet': 'dresser' } as Record<string, string>)[type] ?? '') ?? (type.startsWith('kitchen') || type === 'oven-column' ? CATEGORIES.find((c) => c.id === 'cucina') : undefined))?.label ?? f.group;
}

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
  hood: 'aspiratore',
  cooker: 'fornelli fuochi stufa',
  'air-conditioner': 'split climatizzatore',
  boiler: 'boiler scaldacqua',
  'towel-warmer': 'termoarredo',
  bin: 'spazzatura cestino rifiuti',
  'pet-bed': 'cane gatto',
  'cat-tree': 'gatto',
  computer: 'monitor pc',
  teepee: 'tipi bambini',
  'bunk-bed': 'cameretta bambini',
  fireplace: 'caminetto',
  'metal-shelf': 'ripostiglio garage cantina',
  speaker: 'stereo impianto hi-fi',
  'exercise-bike': 'bici palestra',
  treadmill: 'corsa palestra',
  'kitchen-base': 'cucina lavello piano cottura forno lavastoviglie cappa isola',
};
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** ricerca per nome: trova anche le varianti nascoste («comodino», «armadio»), che aprono il configuratore già impostato */
export function searchKinds(q: string, outdoor: boolean): Kind[] {
  const words = plain(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hit = (text: string) => words.every((w) => plain(text).includes(w));
  const mods = outdoor ? [] : MODULES.filter((m) => hit(`${m.label} ${m.hint} ${m.sub} cucina ${m.words ?? ''}`)).map(asModule);
  const seen = new Set(mods.map((m) => m.label));
  const found = FURNITURE.filter((f) => outdoor === (f.group === 'Esterno'))
    .filter((f) => hit(`${f.label} ${NAMES[f.type]?.label ?? ''} ${categoryLabel(f.type)} ${f.group} ${WORDS[f.type] ?? ''}`))
    .map((f) => (HIDDEN.has(f.type) ? { id: f.type, type: f.type, label: f.label } : asKind(f)))
    .filter((k) => !seen.has(k.label));
  // prima chi si chiama proprio così, poi chi c'entra
  const score = (k: Kind) => (plain(k.label).startsWith(words[0]) ? 0 : plain(k.label).includes(words[0]) ? 1 : 2);
  return [...found, ...mods].sort((a, b) => score(a) - score(b));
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
