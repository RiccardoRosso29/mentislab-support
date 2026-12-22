import type { FurnitureConfig, Item } from '../model/types';
import type { MaterialKey, ModelSpec } from './spec';
import { softHead } from './bed';
import { isSoft } from './meshModels';
import { craftMats, craftOf, craftOpts, limitsOf } from './craft';

/**
 * Personalizzazione del mobile: le scelte fatte nel configuratore, applicate sopra la scheda del tipo e dello stile.
 * Ogni voce qui sotto è un comando della pagina «Configura»: aggiungerne una basta a farla comparire.
 */

export type Choice<T> = { v: T; label: string };
/** una voce della configurazione, oppure un'opzione propria del modello (dentro `x`) */
export type ControlKey = keyof FurnitureConfig | `x.${string}`;
export type Control =
  | { kind: 'choice'; key: ControlKey; label: string; options: Choice<string>[]; value: string }
  | { kind: 'range'; key: ControlKey; label: string; min: number; max: number; step: number; unit: string; value: number }
  | { kind: 'count'; key: ControlKey; label: string; min: number; max: number; value: number }
  | { kind: 'toggle'; key: ControlKey; label: string; value: boolean };

const METALS = new Set<MaterialKey>(['metallo-nero', 'metallo-cromo', 'ottone', 'metallo-bianco', 'metallo-antracite']);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const BASE_H: Record<string, number> = { taper: 14, metal: 12, block: 8, plinth: 6, hidden: 0 };
/** gambe di metallo o di legno secondo la forma, a meno che il materiale non sia scelto a mano */
function legMat(legs: string, m: ModelSpec['mats']): MaterialKey | undefined {
  const metal = !!m.detail && METALS.has(m.detail);
  if (legs === 'metal') return metal ? m.detail : 'metallo-nero';
  if (legs === 'pedestal' || legs === 'plinth' || legs === 'hidden') return m.detail;
  return metal ? (isSoft(m.body) || !WOOD_MATS.includes(m.body) ? 'noce' : m.body) : m.detail;
}

export function applyConfig(spec: ModelSpec, c: FurnitureConfig | undefined, it: Pick<Item, 'type' | 'w' | 'd' | 'h'>): ModelSpec {
  if (!c) return spec;
  const mats = { ...spec.mats };
  if (c.body) mats.body = c.body;
  if (c.front ?? c.body) mats.front = spec.mats.front || c.front ? (c.front ?? (spec.mats.front === spec.mats.body ? c.body : spec.mats.front)) : undefined;
  if (c.detail) mats.detail = c.detail;
  // gambe dello stesso legno della struttura: la seguono finché non si sceglie altro
  else if (c.body && spec.mats.detail === spec.mats.body && (spec.family === 'table' || spec.family === 'seat' || spec.family === 'cabinet')) mats.detail = c.body;
  const s = { ...spec, mats } as ModelSpec;
  if (s.family === 'sofa') {
    const r = sofaLimits(it);
    if (c.arm) s.armStyle = c.arm;
    // il bracciolo sottile nasce stretto: se la larghezza non è scelta a mano si adegua alla forma
    s.armW = clamp(c.armW ?? (c.arm === 'slim' ? 11 : s.armW), r.armW[0], r.armW[1]);
    if (c.seatH) s.seatH = clamp(c.seatH, r.seatH[0], r.seatH[1]);
    if (c.armH) s.armH = c.armH;
    s.armH = clamp(s.armH, s.seatH + 4, it.h - 2);
    if (c.legs === 'taper' || c.legs === 'metal' || c.legs === 'block' || c.legs === 'hidden') {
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
  } else if (s.family === 'cabinet') {
    if (c.doorStyle) s.doorStyle = c.doorStyle;
    if (c.handle) s.handle = c.handle;
    if (c.legs && c.legs !== 'pedestal' && c.legs !== 'trestle' && c.legs !== 'panel') {
      if (s.base === 'hidden' || s.base === 'plinth') s.baseH = Math.max(s.baseH, BASE_H[c.legs]);
      s.base = c.legs;
      if (!c.detail) s.mats.detail = legMat(c.legs, s.mats);
    }
    if (c.legH != null && s.base !== 'hidden') s.baseH = clamp(c.legH, 3, Math.max(3, it.h * 0.4));
    if (s.base === 'hidden') s.baseH = 0;
    if (c.topOver != null) s.top = c.topOver ? (s.top ?? { t: 3, over: 1.5 }) : undefined;
    if (c.top && s.top) s.top = { ...s.top, mat: c.top };
    if (c.snack != null) s.snack = c.snack ? Math.min(30, it.d * 0.35) : undefined;
    if (c.openBack != null) s.back = !c.openBack;
    if (c.decor != null) s.decor = c.decor && (s.decor || true);
  } else if (s.family === 'table') {
    if (c.shape) s.shape = c.shape;
    if (c.topT) s.topT = clamp(c.topT, 1.5, 8);
    if (c.edge) s.edge = c.edge;
    if (c.legs && c.legs !== 'hidden' && c.legs !== 'plinth') {
      s.legs = c.legs;
      if (!c.detail) s.mats.detail = legMat(c.legs, s.mats);
    }
    if (c.lowShelf != null) s.lowShelf = c.lowShelf;
    if (c.pedestal) s.pedestal = c.pedestal;
    if (c.rows) s.pedDrawers = c.rows;
    if (c.handle) s.handle = c.handle;
  } else if (s.family === 'craft') {
    s.opt = { ...s.opt, ...c.x };
  } else if (s.family === 'seat') {
    if (c.back) s.back = c.back;
    if (c.pad) s.pad = c.pad;
    if (c.armrests != null) s.arms = c.armrests;
    if (c.shape) s.shape = c.shape === 'round' ? 'round' : 'soft';
    if (c.legs && s.legs !== 'hidden' && ['taper', 'metal', 'block', 'pedestal'].includes(c.legs)) {
      s.legs = c.legs as 'taper';
      if (!c.detail) s.mats.detail = legMat(c.legs, s.mats);
    }
    if (c.seatH) s.seatH = clamp(c.seatH, 30, it.h);
    if (c.piping != null) s.piping = c.piping;
  } else if (s.family === 'bed-frame') {
    if (c.head) s.headStyle = c.head;
    if (c.headH) s.headH = clamp(c.headH, s.deckZ + 10, it.h);
    if (c.legs && ['taper', 'metal', 'block', 'hidden'].includes(c.legs)) {
      s.legs = c.legs as 'taper';
      if (!c.detail) s.mats.detail = legMat(c.legs, s.mats);
    }
    if (c.duvetTint) s.duvetTint = c.duvetTint;
    if (c.throwOn != null) s.throwOn = c.throwOn;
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
  if (spec.family === 'sofa') {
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
  } else if (spec.family === 'cabinet') {
    const fronts = spec.cols.some((c) => c.cells.some((q) => q.k !== 'open')) || !!spec.sliding;
    if (fronts) {
      out.push({ kind: 'choice', key: 'doorStyle', label: 'Tipo di anta', value: spec.doorStyle, options: opt({ plain: 'Lisce', slats: 'A listelli', shaker: 'A telaio', rattan: 'Rattan', mirror: 'Specchio' }) });
      if (!spec.sliding) out.push({ kind: 'choice', key: 'handle', label: 'Maniglie', value: spec.handle, options: opt({ groove: 'Gola', knob: 'Pomolo', bar: 'Barra', none: 'A pressione' }) });
    }
    if (spec.corner) {
      if (spec.base !== 'hidden') out.push({ kind: 'range', key: 'legH', label: 'Altezza dello zoccolo', min: 3, max: 20, step: 1, unit: 'cm', value: spec.baseH });
      return out;
    }
    if (it.type !== 'kitchen-wall') {
      out.push({ kind: 'choice', key: 'legs', label: 'Base', value: spec.base, options: opt({ taper: 'Conici', metal: 'A slitta', block: 'A blocco', plinth: 'Zoccolo', hidden: 'Nessuna' }) });
      if (spec.base !== 'hidden') out.push({ kind: 'range', key: 'legH', label: 'Altezza della base', min: 3, max: Math.max(4, Math.min(30, Math.floor(it.h * 0.4))), step: 1, unit: 'cm', value: spec.baseH });
      out.push({ kind: 'toggle', key: 'topOver', label: 'Piano superiore sporgente', value: !!spec.top });
      if (it.type === 'kitchen-island') out.push({ kind: 'toggle', key: 'snack', label: 'Piano che sporge per gli sgabelli', value: !!spec.snack });
    }
    if (spec.cols.some((c) => c.cells.some((q) => q.k === 'open'))) out.push({ kind: 'toggle', key: 'openBack', label: 'Senza schiena (si vede il muro)', value: !spec.back });
    if (spec.cols.some((c) => c.cells.some((q) => q.k === 'open' || q.k === 'glass'))) out.push({ kind: 'toggle', key: 'decor', label: 'Libri e oggetti sui ripiani', value: spec.decor !== false });
  } else if (spec.family === 'table') {
    const desk = it.type === 'desk';
    if (!desk && it.type !== 'console') out.push({ kind: 'choice', key: 'shape', label: 'Forma del piano', value: spec.shape, options: opt({ rect: 'Dritto', soft: 'Angoli tondi', round: 'Tondo' }) });
    else out.push({ kind: 'choice', key: 'shape', label: 'Forma del piano', value: spec.shape, options: opt({ rect: 'Dritto', soft: 'Angoli tondi' }) });
    out.push({ kind: 'choice', key: 'legs', label: 'Gambe', value: spec.legs, options: opt({ taper: 'Coniche', block: 'Quadre', metal: 'Telaio', ...(desk ? {} : { pedestal: 'Colonna' }), ...(it.h > 58 ? { trestle: 'Cavalletto' } : {}), panel: 'Lastre' }) });
    if (desk) {
      out.push({ kind: 'choice', key: 'pedestal', label: 'Cassettiera', value: spec.pedestal ?? 'none', options: opt({ none: 'Senza', left: 'A sinistra', right: 'A destra', both: 'Due' }) });
      if (spec.pedestal && spec.pedestal !== 'none') {
        out.push({ kind: 'count', key: 'rows', label: 'Cassetti', min: 1, max: 5, value: spec.pedDrawers ?? 3 });
        out.push({ kind: 'choice', key: 'handle', label: 'Maniglie', value: spec.handle ?? 'groove', options: opt({ groove: 'Gola', knob: 'Pomolo', bar: 'Barra', none: 'A pressione' }) });
      }
    }
    out.push(
      { kind: 'range', key: 'topT', label: 'Spessore del piano', min: 2, max: 8, step: 1, unit: 'cm', value: spec.topT },
      { kind: 'choice', key: 'edge', label: 'Bordo', value: spec.edge, options: opt({ square: 'Dritto', round: 'Tondo', thin: 'Sottile' }) },
    );
    if (spec.legs !== 'pedestal' && spec.legs !== 'trestle' && !desk) out.push({ kind: 'toggle', key: 'lowShelf', label: 'Ripiano sotto', value: !!spec.lowShelf });
  } else if (spec.family === 'seat') {
    if (spec.legs === 'hidden') out.push({ kind: 'choice', key: 'shape', label: 'Forma', value: spec.shape, options: opt({ round: 'Tondo', soft: 'Quadrato' }) });
    else {
      const stool = it.type === 'stool';
      if (it.type === 'chair' || stool) out.push({ kind: 'choice', key: 'back', label: 'Schienale', value: spec.back, options: stool ? (it.h > 60 ? opt({ none: 'Senza', low: 'Basso' }) : []) : opt({ curved: 'Legno curvo', slats: 'A stecche', cane: 'Paglia di Vienna', soft: 'Imbottito', low: 'Basso' }) });
      out.push({ kind: 'choice', key: 'pad', label: 'Piano della seduta', value: spec.pad ?? 'soft', options: opt({ soft: 'Imbottito', wood: 'Legno', cane: 'Paglia' }) });
      if (stool) out.push({ kind: 'choice', key: 'shape', label: 'Seduta', value: spec.shape, options: opt({ round: 'Tonda', soft: 'Quadrata' }) });
      out.push({ kind: 'choice', key: 'legs', label: 'Gambe', value: spec.legs, options: opt({ taper: 'Coniche', block: 'Quadre', metal: 'A slitta', ...(it.w < 70 ? { pedestal: 'Colonna' } : {}) }) });
      if (it.type === 'chair') out.push({ kind: 'toggle', key: 'armrests', label: 'Braccioli', value: spec.arms });
      if (spec.back !== 'none') out.push({ kind: 'range', key: 'seatH', label: 'Altezza della seduta', min: Math.min(40, Math.round(spec.seatH)), max: Math.max(Math.round(spec.seatH), Math.round(it.h - 15)), step: 1, unit: 'cm', value: spec.seatH });
    }
    if (softSeat(spec)) out.push({ kind: 'toggle', key: 'piping', label: 'Bordino cucito', value: spec.piping !== false });
  } else if (spec.family === 'craft') {
    const o = craftOpts(spec.kind, it, spec.opt);
    for (const d of craftOf(spec.kind)!.opts) {
      if (d.when && !d.when(o, it)) continue;
      const base = { key: `x.${d.k}` as const, label: d.label };
      const lim = limitsOf(d, it);
      if ('of' in d) out.push({ kind: 'choice', ...base, value: String(o[d.k]), options: opt(d.of) });
      else if ('on' in d) out.push({ kind: 'toggle', ...base, value: !!o[d.k] });
      else if (lim && lim[1] > lim[0]) {
        if ('count' in d) out.push({ kind: 'count', ...base, min: lim[0], max: lim[1], value: Number(o[d.k]) });
        else out.push({ kind: 'range', ...base, min: Math.round(lim[0]), max: Math.round(lim[1]), step: 1, unit: d.k === 'tilt' ? '°' : 'cm', value: Number(o[d.k]) });
      }
    }
  } else if (spec.family === 'bed-frame') {
    out.push({ kind: 'choice', key: 'head', label: 'Testiera', value: spec.headStyle, options: opt({ soft: 'A cuscini', upholstered: 'A canali', panel: 'In legno', slats: 'A stecche', none: 'Senza' }) });
    if (spec.headStyle !== 'none') out.push({ kind: 'range', key: 'headH', label: 'Altezza della testiera', min: Math.min(Math.round(spec.headH), 60), max: Math.round(it.h), step: 1, unit: 'cm', value: spec.headH });
    out.push(
      { kind: 'choice', key: 'legs', label: 'Base', value: spec.legs ?? 'taper', options: opt({ taper: 'Conici', block: 'A blocco', metal: 'A slitta', hidden: 'Contenitore' }) },
      { kind: 'toggle', key: 'throwOn', label: 'Plaid ai piedi del letto', value: spec.throwOn !== false },
    );
  }
  return out.filter((c) => c.kind !== 'choice' || c.options.length > 1);
}

export const FABRIC_MATS: MaterialKey[] = ['tessuto-grigio-chiaro', 'tessuto-grigio-scuro', 'boucle', 'velluto-coste', 'velluto-blu', 'jacquard', 'pelle-cognac', 'pelle-marrone', 'similpelle-bianca'];
export const WOOD_MATS: MaterialKey[] = ['rovere-chiaro', 'rovere-sonoma', 'frassino', 'noce', 'ciliegio', 'teak', 'rovere-nero', 'legno-grigio', 'laminato-bianco', 'cemento'];
export const DETAIL_MATS: MaterialKey[] = ['noce', 'rovere-chiaro', 'frassino', 'rovere-nero', 'metallo-nero', 'metallo-cromo', 'ottone', 'metallo-bianco'];

export const TOP_MATS: MaterialKey[] = ['rovere-chiaro', 'noce', 'teak', 'marmo', 'pietra', 'cemento', 'inox', 'laminato-bianco', 'rovere-nero'];

export type MatControl = { key: 'body' | 'front' | 'detail' | 'top'; label: string; value: MaterialKey; options: MaterialKey[] };

/** famiglia di materiali tra cui si può scegliere, partendo da quello di adesso; null = parte che non si cambia */
const family = (k: MaterialKey): MaterialKey[] | null =>
  isSoft(k) ? FABRIC_MATS : METALS.has(k) ? DETAIL_MATS : WOOD_MATS.includes(k) || ['marrone-nero', 'mordente-bianco', 'bambu'].includes(k) ? WOOD_MATS : null;

const FRONT_LABEL: Record<string, string> = { chair: 'Seduta', stool: 'Seduta', bench: 'Seduta', 'dining-bench': 'Seduta', desk: 'Cassetti', wardrobe: 'Ante', sideboard: 'Ante', 'tv-unit': 'Ante', nightstand: 'Cassetti', dresser: 'Cassetti', 'shoe-cabinet': 'Ante', armchair: 'Rivestimento' };
/** imbottiti: struttura e cuscini cambiano insieme */
const ONE_COVER = new Set(['sofa', 'sofa-chaise', 'sofa-bed', 'armchair', 'pouf']);
/** la seduta ha una parte in tessuto (cuscino, schienale o pouf)? */
const softSeat = (s: Extract<ModelSpec, { family: 'seat' }>) => s.legs === 'hidden' || (s.pad ?? 'soft') === 'soft' || s.back === 'soft' || s.back === 'low';

/** quali materiali si possono scegliere per questo mobile: solo quelli che nel modello si vedono davvero */
export function matControls(it: Pick<Item, 'type' | 'w' | 'd' | 'h'>, spec: ModelSpec): MatControl[] {
  if (spec.family === 'craft')
    return craftMats(spec.kind, craftOpts(spec.kind, it, spec.opt)).flatMap((p) => {
      const value = spec.mats[p.key];
      return value ? [{ ...p, value, options: p.options.includes(value) ? p.options : [value, ...p.options] }] : [];
    });
  const { body, detail } = spec.mats;
  const front = spec.mats.front;
  const out: MatControl[] = [];
  const add = (key: MatControl['key'], label: string, value: MaterialKey | undefined) => {
    const options = value && family(value) && (key === 'detail' ? DETAIL_MATS : family(value));
    if (value && options) out.push({ key, label, value, options: options.includes(value) ? options : [value, ...options] });
  };
  if (spec.family === 'bed-frame' && spec.studio) {
    // testiera imbottita: si sceglie il rivestimento; in legno o senza: il legno
    if (softHead(spec.headStyle)) add('front', 'Rivestimento', front);
    else add('body', 'Legno', body);
  } else if (ONE_COVER.has(it.type)) add('body', 'Rivestimento', body);
  else {
    add('body', isSoft(body) ? 'Rivestimento' : 'Struttura', body);
    if (front && !(spec.family === 'seat' && !softSeat(spec))) add('front', FRONT_LABEL[it.type] ?? 'Frontali', front);
  }
  if (spec.family === 'cabinet' && spec.top) {
    const v = spec.top.mat ?? body;
    out.push({ key: 'top', label: 'Piano', value: v, options: TOP_MATS.includes(v) ? TOP_MATS : [v, ...TOP_MATS] });
  }
  const legless = (spec.family === 'seat' && spec.legs === 'hidden') || (spec.family === 'bed-frame' && spec.legs === 'hidden');
  if (detail && !legless) add('detail', ['sofa', 'sofa-chaise', 'sofa-bed', 'armchair', 'bed', 'bed-single'].includes(it.type) ? 'Piedini' : 'Gambe e dettagli', detail);
  return out;
}

/** scelta del materiale: negli imbottiti vale per struttura e cuscini insieme */
export const setMat = (it: Pick<Item, 'type'>, c: FurnitureConfig | undefined, key: MatControl['key'], v: MaterialKey): FurnitureConfig =>
  key === 'body' && ONE_COVER.has(it.type) ? { ...c, body: v, front: v } : { ...c, [key]: v };

/** le voci che lo stile decide: scegliendo uno stile si azzerano, le altre (misure interne, ripiani…) restano */
const STYLE_KEYS: (keyof FurnitureConfig)[] = ['body', 'front', 'detail', 'top', 'arm', 'armW', 'legs', 'handle', 'head', 'pillowTint', 'doorStyle', 'back', 'edge'];
export function configForStyle(c: FurnitureConfig | undefined, type = ''): FurnitureConfig | undefined {
  if (!c) return undefined;
  const r = { ...c };
  for (const k of STYLE_KEYS) delete r[k];
  if (r.x) {
    // delle opzioni del modello si azzerano solo quelle che gli stili decidono
    const own = new Set(Object.values(craftOf(type)?.styles ?? {}).flatMap((s) => Object.keys(s ?? {})));
    r.x = Object.fromEntries(Object.entries(r.x).filter(([k]) => !own.has(k)));
    if (!Object.keys(r.x).length) delete r.x;
  }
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
