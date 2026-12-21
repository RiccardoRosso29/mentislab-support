import type { FurnitureConfig, Item } from '../model/types';
import type { MaterialKey, ModelSpec } from './spec';
import { isSoft, meshRuleFor } from './meshModels';

/**
 * Personalizzazione del mobile: le scelte fatte nel configuratore, applicate sopra la scheda del tipo e dello stile.
 * Ogni voce qui sotto è un comando della pagina «Configura»: aggiungerne una basta a farla comparire.
 */

export type Choice<T> = { v: T; label: string };
export type Control =
  | { kind: 'choice'; key: keyof FurnitureConfig; label: string; options: Choice<string>[]; value: string }
  | { kind: 'range'; key: keyof FurnitureConfig; label: string; min: number; max: number; step: number; unit: string; value: number }
  | { kind: 'count'; key: keyof FurnitureConfig; label: string; min: number; max: number; value: number }
  | { kind: 'toggle'; key: keyof FurnitureConfig; label: string; value: boolean };

const METALS = new Set<MaterialKey>(['metallo-nero', 'metallo-cromo', 'ottone', 'metallo-bianco', 'metallo-antracite']);
const MODULES = new Set(['wardrobe', 'sideboard', 'tv-unit']);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** quante ante mostra il modello se non le si sceglie (una ogni 50–80 cm, vedi meshModels) */
const DOOR: Record<string, number> = { wardrobe: 50, sideboard: 80, 'tv-unit': 70 };
const doorsFor = (type: string, w: number) => Math.max(1, Math.round((w - 6) / DOOR[type]));

export function applyConfig(spec: ModelSpec, c: FurnitureConfig | undefined, it: Pick<Item, 'type' | 'w' | 'd' | 'h'>): ModelSpec {
  if (!c) return spec;
  const mats = { ...spec.mats };
  if (c.body) mats.body = c.body;
  if (c.front ?? c.body) mats.front = spec.mats.front || c.front ? (c.front ?? (spec.mats.front === spec.mats.body ? c.body : spec.mats.front)) : undefined;
  if (c.detail) mats.detail = c.detail;
  const s = { ...spec, mats } as ModelSpec;
  if (s.family === 'sofa') {
    const r = sofaLimits(it);
    if (c.arm) s.armStyle = c.arm;
    // il bracciolo sottile nasce stretto: se la larghezza non è scelta a mano si adegua alla forma
    s.armW = clamp(c.armW ?? (c.arm === 'slim' ? 11 : s.armW), r.armW[0], r.armW[1]);
    if (c.seatH) s.seatH = clamp(c.seatH, r.seatH[0], r.seatH[1]);
    if (c.armH) s.armH = c.armH;
    s.armH = clamp(s.armH, s.seatH + 4, it.h - 2);
    if (c.legs) {
      s.legStyle = c.legs;
      // slitta di metallo, piedini di legno: a meno che il materiale non sia scelto a mano
      const metal = !!mats.detail && METALS.has(mats.detail);
      if (!c.detail && (c.legs === 'metal') !== metal) mats.detail = c.legs === 'metal' ? 'metallo-nero' : 'noce';
    }
    if (c.legH) s.legH = clamp(c.legH, 4, r.legH[1]);
    if (c.piping != null) s.piping = c.piping;
    if (c.pillows != null) s.pillows = c.pillows;
    if (c.pillowTint) s.pillowTint = c.pillowTint;
    if (c.chaiseArm != null && s.chaise) {
      s.arms = c.chaiseArm ? 'both' : s.chaise.side === 'right' ? 'left' : 'right';
      s.chaise = { ...s.chaise, underArm: c.chaiseArm };
    }
    if (c.seats) {
      const n = clamp(c.seats, ...seatRange(it, s));
      s.seatCushions = n;
      s.backCushions = s.chaise ? n + 1 : n;
    }
  } else if (s.family === 'drawer-chest') {
    if (c.doorStyle) s.plainDoors = c.doorStyle === 'plain';
    if (c.rows) {
      s.rows = c.rows;
      s.rowRatios = undefined;
    }
    if (c.cols) s.cols = c.cols;
    if (c.handle) s.handle = c.handle;
    if (c.doors && MODULES.has(it.type)) s.cols = s.modules = c.doors;
  } else if (s.family === 'bookcase') {
    if (c.doorStyle) s.plainDoors = c.doorStyle === 'plain';
    if (c.shelves != null) s.shelves = c.shelves;
    if (c.doors && s.doors) {
      s.doors = { ...s.doors, n: c.doors };
      s.modules = c.doors;
    }
  } else if (s.family === 'bed-frame') {
    if (c.head) s.headStyle = c.head;
    if (c.headH) s.headH = clamp(c.headH, s.deckZ + 10, it.h);
  }
  return s;
}

/** quanti cuscini di seduta entrano (oltre alla chaise): tra 45 e 130 cm l'uno */
export function seatRange(it: Pick<Item, 'w'>, s: Extract<ModelSpec, { family: 'sofa' }>): [number, number] {
  const inner = it.w - s.armW * (s.arms === 'both' ? 2 : 1) - (s.chaise ? s.chaise.w - (s.chaise.underArm ? s.armW : 0) : 0);
  const min = Math.max(1, Math.ceil(inner / 130));
  return [min, Math.max(min, clamp(Math.floor(inner / 45), 1, 5))];
}

/** limiti che dipendono dalle misure del divano */
export function sofaLimits(it: Pick<Item, 'w' | 'd' | 'h'>) {
  return {
    armW: [8, Math.min(32, Math.floor(it.w * 0.18))] as [number, number],
    seatH: [36, Math.min(54, Math.floor(it.h - 26))] as [number, number],
    legH: [4, 20] as [number, number],
  };
}

const opt = (o: Record<string, string>): Choice<string>[] => Object.entries(o).map(([v, label]) => ({ v, label }));

/** i comandi di forma per questo mobile, con il valore di adesso */
export function shapeControls(it: Item, spec: ModelSpec): Control[] {
  const out: Control[] = [];
  if (spec.family === 'sofa' && it.type !== 'armchair') {
    const r = sofaLimits(it);
    const [n0, n1] = seatRange(it, spec);
    out.push(
      { kind: 'choice', key: 'arm', label: 'Braccioli', value: spec.armStyle === 'block' ? 'square' : spec.armStyle, options: opt({ square: 'Squadrati', slim: 'Sottili', round: 'Arrotondati' }) },
      { kind: 'range', key: 'armW', label: 'Larghezza braccioli', min: r.armW[0], max: r.armW[1], step: 1, unit: 'cm', value: spec.armW },
      { kind: 'range', key: 'armH', label: 'Altezza braccioli', min: Math.round(spec.seatH + 4), max: Math.round(it.h - 2), step: 1, unit: 'cm', value: spec.armH },
      { kind: 'count', key: 'seats', label: spec.chaise ? 'Cuscini (oltre alla chaise)' : 'Cuscini di seduta', min: n0, max: n1, value: spec.seatCushions },
      { kind: 'range', key: 'seatH', label: 'Altezza della seduta', min: r.seatH[0], max: r.seatH[1], step: 1, unit: 'cm', value: spec.seatH },
      { kind: 'choice', key: 'legs', label: 'Piedini', value: spec.legStyle, options: opt({ taper: 'Conici', metal: 'A slitta', block: 'A blocco', hidden: 'A terra' }) },
    );
    if (spec.legStyle !== 'hidden') out.push({ kind: 'range', key: 'legH', label: 'Altezza dei piedini', min: r.legH[0], max: Math.min(r.legH[1], Math.floor(spec.seatH - 21)), step: 1, unit: 'cm', value: spec.legH });
    if (spec.chaise) out.push({ kind: 'toggle', key: 'chaiseArm', label: 'Bracciolo dal lato della chaise', value: spec.arms === 'both' });
    out.push(
      { kind: 'toggle', key: 'piping', label: 'Bordino cucito sui cuscini', value: spec.piping !== false },
      { kind: 'count', key: 'pillows', label: 'Cuscini decorativi', min: 0, max: 4, value: spec.pillows === false ? 0 : typeof spec.pillows === 'number' ? spec.pillows : spec.seatCushions >= 2 ? 2 : 0 },
    );
  } else if (MODULES.has(it.type)) {
    const w = it.w;
    const now = spec.modules ?? doorsFor(it.type, w);
    out.push({ kind: 'count', key: 'doors', label: 'Ante', min: Math.min(now, Math.max(1, Math.ceil(w / 110))), max: Math.max(now, clamp(Math.floor(w / 32), 1, 10)), value: now });
    out.push({ kind: 'choice', key: 'doorStyle', label: 'Tipo di anta', value: spec.plainDoors ? 'plain' : 'slats', options: opt({ slats: 'A listelli', plain: 'Lisce' }) });
  } else if (it.type === 'dresser' || it.type === 'shoe-cabinet') {
    if (spec.family === 'drawer-chest')
      out.push(
        { kind: 'count', key: 'rows', label: it.type === 'dresser' ? 'File di cassetti' : 'File di ribalte', min: 1, max: clamp(Math.floor((it.h - spec.plinth) / 12), 1, 8), value: spec.rows },
        { kind: 'count', key: 'cols', label: 'Colonne', min: 1, max: clamp(Math.floor(it.w / 35), 1, 5), value: spec.cols },
        { kind: 'choice', key: 'handle', label: 'Maniglie', value: spec.handle, options: opt({ groove: 'Gola', knob: 'Pomolo', bar: 'Barra', none: 'Senza' }) },
      );
  } else if (it.type === 'bookcase' && spec.family === 'bookcase') {
    out.push({ kind: 'count', key: 'shelves', label: 'Ripiani interni', min: 0, max: clamp(Math.floor(it.h / 20), 1, 12), value: spec.shelves });
  } else if (spec.family === 'bed-frame') {
    out.push(
      { kind: 'choice', key: 'head', label: 'Testiera', value: spec.headStyle, options: opt({ upholstered: 'Imbottita', panel: 'Piena', slats: 'A doghe' }) },
      { kind: 'range', key: 'headH', label: 'Altezza della testiera', min: Math.round(spec.deckZ + 10), max: Math.round(it.h), step: 1, unit: 'cm', value: spec.headH },
    );
  }
  return out;
}

export const FABRIC_MATS: MaterialKey[] = ['tessuto-grigio-chiaro', 'tessuto-grigio-scuro', 'boucle', 'velluto-coste', 'velluto-blu', 'jacquard', 'pelle-cognac', 'pelle-marrone', 'similpelle-bianca'];
export const WOOD_MATS: MaterialKey[] = ['rovere-chiaro', 'rovere-sonoma', 'frassino', 'noce', 'ciliegio', 'teak', 'rovere-nero', 'legno-grigio', 'laminato-bianco', 'cemento'];
export const DETAIL_MATS: MaterialKey[] = ['noce', 'rovere-chiaro', 'frassino', 'rovere-nero', 'metallo-nero', 'metallo-cromo', 'ottone', 'metallo-bianco'];

export type MatControl = { key: 'body' | 'front' | 'detail'; label: string; value: MaterialKey; options: MaterialKey[] };

/** famiglia di materiali tra cui si può scegliere, partendo da quello di adesso; null = parte che non si cambia */
const family = (k: MaterialKey): MaterialKey[] | null =>
  isSoft(k) ? FABRIC_MATS : METALS.has(k) ? DETAIL_MATS : WOOD_MATS.includes(k) || ['marrone-nero', 'mordente-bianco', 'bambu'].includes(k) ? WOOD_MATS : null;

const FRONT_LABEL: Record<string, string> = { chair: 'Seduta', wardrobe: 'Ante', sideboard: 'Ante', 'tv-unit': 'Ante', nightstand: 'Cassetti', dresser: 'Cassetti', 'shoe-cabinet': 'Ante', armchair: 'Rivestimento' };
/** imbottiti: struttura e cuscini cambiano insieme */
const ONE_COVER = new Set(['sofa', 'sofa-chaise', 'sofa-bed', 'bed', 'bed-single']);
/** modelli in cui il rivestimento o il corpo hanno materiali propri (piante, tappeti, elettrodomestici…) */
const NO_MATS = new Set(['rug', 'plant', 'tv', 'washing-machine', 'fridge', 'toilet', 'bidet', 'shower', 'bathtub', 'drying-rack', 'stairs']);

/** quali materiali si possono scegliere per questo mobile: solo quelli che nel modello si vedono davvero */
export function matControls(it: Pick<Item, 'type'>, spec: ModelSpec): MatControl[] {
  if (NO_MATS.has(it.type)) return [];
  const rule = meshRuleFor(it.type);
  const seen = (r: 'body' | 'front' | 'detail') => !rule || (['body', 'front', 'detail'] as const).some((p) => rule.roles[p] === r && !rule.fixed?.[p]);
  const { body, detail } = spec.mats;
  const front = spec.mats.front;
  const out: MatControl[] = [];
  const add = (key: MatControl['key'], label: string, value: MaterialKey | undefined) => {
    const options = value && family(value) && (key === 'detail' ? DETAIL_MATS : family(value));
    if (value && options && seen(key)) out.push({ key, label, value, options: options.includes(value) ? options : [value, ...options] });
  };
  if (ONE_COVER.has(it.type)) add('body', isSoft(body) || !['bed', 'bed-single'].includes(it.type) ? 'Rivestimento' : 'Struttura', body);
  else {
    add('body', isSoft(body) ? 'Rivestimento' : 'Struttura', body);
    if (front) add('front', FRONT_LABEL[it.type] ?? 'Frontali', front);
  }
  if (detail) add('detail', ['sofa', 'sofa-chaise', 'sofa-bed', 'armchair', 'bed', 'bed-single'].includes(it.type) ? 'Piedini' : 'Gambe e dettagli', detail);
  return out;
}

/** scelta del materiale: negli imbottiti vale per struttura e cuscini insieme */
export const setMat = (it: Pick<Item, 'type'>, c: FurnitureConfig | undefined, key: MatControl['key'], v: MaterialKey): FurnitureConfig =>
  key === 'body' && ONE_COVER.has(it.type) ? { ...c, body: v, front: v } : { ...c, [key]: v };

/** le voci che lo stile decide: scegliendo uno stile si azzerano, le altre (misure interne, ripiani…) restano */
const STYLE_KEYS: (keyof FurnitureConfig)[] = ['body', 'front', 'detail', 'arm', 'armW', 'legs', 'handle', 'head', 'pillowTint', 'doorStyle'];
export function configForStyle(c: FurnitureConfig | undefined): FurnitureConfig | undefined {
  if (!c) return undefined;
  const r = { ...c };
  for (const k of STYLE_KEYS) delete r[k];
  return Object.keys(r).length ? r : undefined;
}

/** la scheda di un prodotto vero come scelte modificabili: «Scollega e personalizza» parte da qui */
export function configFromSpec(spec: ModelSpec): FurnitureConfig {
  const { body, front, detail } = spec.mats;
  const c: FurnitureConfig = { body, front, detail };
  if (spec.family === 'sofa')
    Object.assign(c, {
      arm: spec.armStyle === 'block' ? 'square' : spec.armStyle,
      armW: Math.round(spec.armW),
      armH: Math.round(spec.armH),
      seatH: Math.round(spec.seatH),
      seats: spec.seatCushions,
      legs: spec.legStyle,
      legH: Math.round(spec.legH),
      piping: spec.piping !== false,
      chaiseArm: spec.chaise ? spec.arms === 'both' : undefined,
    });
  if (spec.family === 'drawer-chest') Object.assign(c, { rows: spec.rows, cols: spec.cols, handle: spec.handle });
  if (spec.family === 'bookcase') c.shelves = spec.shelves;
  if (spec.family === 'bed-frame') Object.assign(c, { head: spec.headStyle, headH: Math.round(spec.headH) });
  return Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)) as FurnitureConfig;
}
