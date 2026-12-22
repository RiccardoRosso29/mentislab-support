import type { CabColumn } from '../model/types';
import type { Item, Product } from '../model/types';
import { FURNITURE, newItem, tintOf } from '../model/furniture';
import { genericModel } from './generic';
import type { Dims } from './build';
import type { Cabinet, MaterialKey, ModelSpec, Sofa } from './spec';

/**
 * Prodotti veri senza un modello approvato: come renderli il più possibile fedeli, con un metodo ripetibile.
 *
 * 1. MISURE: sempre quelle della scheda del negozio (anche quelle scritte nel testo, es. «chaise 163 cm»).
 * 2. COLORE E MATERIALE: letti in automatico dal nome della variante («Kelinge grigio-turchese», «rovere/nero»).
 *    Vale per tutti i prodotti del catalogo, senza lavoro a mano.
 * 3. FORMA: una «scheda forma» per LINEA di prodotto (KIVIK, GLOSTAD…), compilata guardando le foto ufficiali:
 *    poche scelte (braccioli, cuscini, chaise, gambe) che valgono per tutte le varianti e le misure della linea.
 *    Le scelte vanno scritte solo da foto viste davvero; i numeri non dichiarati dal negozio sono stime marcate come tali.
 *
 * Se manca la scheda forma, si usa il mobile generico del suo tipo, con il colore e il materiale veri.
 */

// ---------------------------------------------------------------- colore e materiale dal nome della variante

/** colori (italiano e spagnolo) → tinta; l'ordine conta: le parole composte e specifiche prima */
const COLORS: [RegExp, string][] = [
  [/grigio[- ]turchese|gris turquesa/, '#4a7577'],
  [/grigio[- ]verde|gris verdoso/, '#6f7d6c'],
  [/verde salvia|verde inglés|verde ingl[eé]s/, '#3f5a45'],
  [/grigio chiaro[- ]beige|gris claro[- ]beige/, '#c4bcae'],
  [/beige gris[aá]ceo|grigio[- ]beige|beis\/gris|beige\/grigio/, '#b9b0a0'],
  [/beige chiaro|beige claro/, '#ddd2bf'],
  [/grigio scuro|gris oscuro/, '#4b4e53'],
  [/grigio chiaro|gris claro/, '#b5b6b2'],
  [/antracit/, '#3b3d41'],
  [/nero[- ]blu|negro[- ]azul/, '#262c38'],
  [/rosso scuro|rojo oscuro/, '#6e2a2a'],
  [/giallo senape|senape|mostaza/, '#c49a2c'],
  [/turchese|turquesa/, '#3f8a8c'],
  [/beige|beis/, '#cdbfa6'],
  [/grigio|gris/, '#8d8f8c'],
  [/bianco sporco|blanco roto|panna|crema/, '#ece6da'],
  [/bianc|blanc/, '#f1f0eb'],
  [/nero|negr/, '#2a2b2e'],
  [/\bblu\b|azul/, '#3f5470'],
  [/verde/, '#5f6f4d'],
  [/rosso|rojo/, '#8c2f2a'],
  [/marrone|marr[oó]n/, '#6b4a35'],
  [/natural/, '#d9c9a8'],
];

/** legni e finiture → materiale */
const WOODS: [RegExp, MaterialKey][] = [
  [/marrone[- ]nero|negro[- ]marr[oó]n/, 'marrone-nero'],
  // acacia o pino «mordente marrone chiaro» dei mobili da esterno
  [/mordente marrone|tinte marr[oó]n|marrone chiaro|marr[oó]n claro/, 'teak'],
  [/mordente bianc|tinte blanc|mord bianc/, 'mordente-bianco'],
  [/noce|nogal/, 'noce'],
  [/frassino|fresno/, 'frassino'],
  [/ciliegio|cerezo/, 'ciliegio'],
  [/bamb[uù]/, 'bambu'],
  [/teak|teca|acacia/, 'teak'],
  [/rovere (scuro|tartufo|marrone)|roble oscuro/, 'rovere-sonoma'],
  [/rovere|roble|quercia/, 'rovere-chiaro'],
  [/betulla|abedul|pino|pine|faggio|haya|legno|madera/, 'rovere-sonoma'],
  [/cemento/, 'cemento'],
];

/** nomi dei tessuti IKEA e parole che dicono «imbottito» → tipo di trama */
const FABRICS: [RegExp, MaterialKey][] = [
  [/velluto|terciopelo|djuparp|\bpana\b/, 'velluto-coste'],
  [/boucl/, 'boucle'],
  [/pelle|cuero|grann|bomstad|murum|similpelle/, 'pelle-marrone'],
  [/hillared|gunnared|tibbleby|knisa|hakebo|orrsta|skiftebo|saxemara|gräsnäs|grasnas|kilanda|fridtuna|vittangi|naggen/, 'tessuto-grigio-scuro'],
  [/kelinge|vissle|ransta|lino|linen|algod[oó]n|cotone|tessuto|tela|kuddarna|smidig/, 'tessuto-grigio-chiaro'],
];

const UPHOLSTERED = new Set(['sofa', 'sofa-chaise', 'sofa-bed', 'armchair']);

export type Look = {
  /** tinta del tessuto o della laccatura (moltiplica la trama) */
  tint?: string;
  /** materiali da sostituire nel modello */
  mats: Partial<Record<'body' | 'front' | 'detail', MaterialKey>>;
  /** cosa è stato riconosciuto, per la scheda */
  read: string[];
};

const first = <T>(list: [RegExp, T][], s: string) => list.find(([re]) => re.test(s))?.[1];

export function lookFromColor(color: string, category: string): Look {
  const c = (color || '').toLowerCase();
  const [main, second = ''] = c.split(/\s*\/\s*/);
  const look: Look = { mats: {}, read: [] };
  const fabric = first(FABRICS, main);
  const wood = first(WOODS, main);
  const tint = first(COLORS, main);
  if (UPHOLSTERED.has(category) || (fabric && !wood)) {
    let f = fabric ?? (/pelle|cuero/.test(c) ? 'pelle-marrone' : 'tessuto-grigio-chiaro');
    // pelle di un colore dichiarato diverso dal marrone: si parte dalla pelle chiara e la si tinge
    if (f.startsWith('pelle') && tint && !/marron|cognac|cuoio/.test(main)) f = 'similpelle-bianca';
    look.mats.body = look.mats.front = f;
    if (tint && f !== 'pelle-marrone') look.tint = tint;
    look.read.push(/pelle/.test(f) ? 'pelle' : 'tessuto', ...(tint ? ['colore'] : []));
  } else if (wood) {
    look.mats.body = look.mats.front = wood;
    look.read.push('legno');
  } else if (tint) {
    // laccato o melaminico: il colore dichiarato sul pannello bianco
    look.mats.body = look.mats.front = 'laminato-bianco';
    if (!/^#f1f0eb$/i.test(tint)) look.tint = tint;
    look.read.push('colore');
  }
  // seconda parte («…/gambe nere», «…/metallo», «bianco/rovere»)
  if (second && /vetro|vidrio|cristal/.test(second)) {
    // «marrone-nero/vetro»: struttura nel colore del nome, piano di vetro
    look.mats.detail = /ner|negr|marrone-nero/.test(main) ? 'metallo-nero' : /bianc|blanc/.test(main) ? 'metallo-bianco' : (look.mats.body ?? 'metallo-nero');
    look.mats.body = 'vetro';
    look.tint = undefined;
    look.read = look.read.filter((r) => r !== 'legno' && r !== 'colore');
    look.read.push('struttura', 'piano di vetro');
  } else if (second) {
    if (/ner|negr|metal|acciaio|acero|ferro/.test(second)) look.mats.detail = /bianc|blanc/.test(second) ? 'metallo-bianco' : 'metallo-nero';
    else if (/ottone|oro|gold/.test(second)) look.mats.detail = 'ottone';
    else {
      const w2 = first(WOODS, second);
      if (w2) look.mats.detail = w2;
    }
    if (look.mats.detail) look.read.push('finitura secondaria');
  } else if (/patas? (met[aá]licas? )?negr|gambe ner/.test(c)) look.mats.detail = 'metallo-nero';
  return look;
}

// ---------------------------------------------------------------- struttura dal nome del prodotto

const NUM: Record<string, number> = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8 };

/** quanti elementi di un tipo dice il nome («con 6 cassetti», «a 3 ante», «5 Ripiani», «4 Livelli») */
export function countIn(title: string, what: RegExp): number | undefined {
  const re = new RegExp(`(\\d+|${Object.keys(NUM).join('|')})\\s+(?:${what.source})`, 'i');
  const m = re.exec(title);
  if (!m) return undefined;
  const n = /\d/.test(m[1]) ? Number(m[1]) : NUM[m[1].toLowerCase()];
  return n > 0 && n <= 12 ? n : undefined;
}

/**
 * Livello «struttura»: il numero di cassetti, ante, ripiani e scomparti scritto nel nome del prodotto.
 * Vale per tutti i negozi, senza lavoro a mano; cambia solo la divisione del mobile, mai le misure.
 */
export function structureFromTitle(title: string, spec: ModelSpec, m: Dims): { spec: ModelSpec; read: string[] } {
  const read: string[] = [];
  const drawers = countIn(title, /cassett[io]|scatole/);
  const doors = countIn(title, /ante|anta/);
  const shelves = countIn(title, /ripian[io]|livell[io]/);
  const comparts = countIn(title, /scomparti/);
  if (spec.family === 'cabinet') {
    // mobile componibile: i vani dal numero di ante, cassetti e ripiani dichiarati
    const rep = (n: number, cells: CabColumn['cells']): CabColumn[] => Array.from({ length: n }, () => ({ w: 1, cells }));
    if (doors) {
      const cells: CabColumn['cells'] = [{ k: 'door', h: 1, n: 1 }];
      spec = { ...spec, cols: rep(doors, cells).map((c, i) => (drawers && i < drawers ? { ...c, cells: [{ k: 'door', h: m.h - 28 }, { k: 'drawers', h: 20, n: 1 }] } : c)) };
      read.push(`${doors} ante`, ...(drawers ? [`${drawers} cassetti`] : []));
    } else if (drawers ?? comparts) {
      const n = (drawers ?? comparts)!;
      const wide = m.w > m.h * 1.15;
      let cols = m.h < 70 && m.w > 100 ? n : wide && n % 2 === 0 && n >= 4 ? 2 : wide && n <= 4 ? n : 1;
      while ((m.h - spec.baseH) / Math.ceil(n / cols) < 8 && cols < n) cols++;
      spec = { ...spec, cols: rep(cols, [{ k: drawers ? 'drawers' : 'flap', h: 1, n: Math.ceil(n / cols) }]) };
      read.push(`${n} ${drawers ? 'cassetti' : 'scomparti'}`);
    } else if (shelves && spec.cols.every((c) => c.cells.every((q) => q.k === 'open'))) {
      spec = { ...spec, cols: spec.cols.map((c) => ({ ...c, cells: [{ k: 'open', h: 1, n: Math.max(0, shelves - 1) }] })) };
      read.push(`${shelves} ripiani`);
    }
  } else if (spec.family === 'drawer-chest') {
    const fronts = spec.rows * spec.cols;
    let n = drawers ?? comparts ?? (doors && !drawers ? doors : undefined);
    const mixed = /mobile tv|porta tv/i.test(title) && !!doors && !!drawers;
    if (/mobile tv|porta tv/i.test(title) && (doors || drawers)) n = (doors ?? 0) + (drawers ?? 0);
    if (n && n !== fronts) {
      const usable = m.h - spec.plinth - (spec.legH ?? 0);
      const wide = m.w > m.h * 1.15;
      let cols = wide && n % 2 === 0 && n >= 4 ? 2 : wide && n <= 4 ? n : 1;
      if (m.h < 70 && m.w > 100) cols = n; // mobile basso e largo: tutti in fila
      let rows = Math.ceil(n / cols);
      while (usable / rows < 8 && cols < n) rows = Math.ceil(n / ++cols);
      spec = { ...spec, cols, rows, rowRatios: undefined } as ModelSpec;
      read.push(mixed ? `${doors} ante e ${drawers} cassetti` : `${n} ${drawers ? 'cassetti' : comparts ? 'scomparti' : 'ante'}`);
    }
  } else if (spec.family === 'bookcase') {
    if (doors && /armadio|guardaroba/i.test(title)) {
      const dh = drawers ? 20 : 0;
      const d0 = spec.doors?.h ?? m.h - spec.plinth - 16;
      spec = { ...spec, doors: { n: doors, h: d0 - dh - (drawers ? spec.shelf : 0) }, ...(drawers ? { drawers: { n: Math.min(drawers, doors), h: dh } } : {}) } as ModelSpec;
      read.push(`${doors} ante`, ...(drawers ? [`${drawers} cassetti`] : []));
    } else if (shelves && !spec.doors) {
      spec = { ...spec, shelves: Math.max(0, shelves - 1) } as ModelSpec;
      read.push(`${shelves} ripiani`);
    }
  }
  return { spec, read };
}

// ---------------------------------------------------------------- schede forma per linea di prodotto

export type ShapeSheet = {
  /** linea (prima parola del nome del prodotto) */
  line: string;
  retailer: string;
  /** a quali categorie si applica */
  categories: string[];
  /** da dove vengono le scelte (foto viste, misure dichiarate) */
  source: string;
  /** modifiche al modello del tipo: ricevono le misure vere */
  sofa?: (m: Dims) => Partial<Sofa>;
  /** per gli altri mobili: il modello intero o le sue modifiche, dalle misure vere */
  patch?: (m: Dims, spec: ModelSpec) => Partial<ModelSpec> | ModelSpec;
};

/**
 * KIVIK (IKEA). Dalla foto ufficiale del divano a 3 posti con chaise-longue:
 * braccioli larghi e pieni su entrambi i lati, la chaise passa sotto il bracciolo del suo lato;
 * 3 posti in tutto (2 cuscini + la chaise) con 3 cuscini di schienale alti che superano il telaio;
 * cuscini di seduta spessi con cordoncino; piedini bassi e scuri, quasi nascosti.
 * Larghezza dei braccioli e spessori: stime dalla foto (non dichiarati).
 */
const KIVIK: ShapeSheet = {
  line: 'KIVIK',
  retailer: 'IKEA',
  categories: ['sofa', 'sofa-chaise', 'armchair'],
  source: 'foto ufficiale (divano 3 posti con chaise-longue); misure della scheda IKEA',
  sofa: (m) => {
    const armW = Math.round(Math.min(26, m.w * 0.095));
    const seatsW = m.w - 2 * armW;
    const seats = m.w > 200 ? 3 : m.w > 120 ? 2 : 1;
    return {
      seatH: 45,
      cushT: 17,
      armW,
      armH: Math.min(m.h - 18, 64),
      arms: 'both',
      armStyle: 'block',
      backD: 20,
      backFrameH: m.h - 12,
      backCushions: seats,
      legH: 3,
      legStyle: 'block',
      seatCushions: seats,
      pillows: false,
      // con la chaise: un posto è la chaise, che prosegue la seduta accanto al bracciolo (la larghezza lo comprende)
      ...(m.w > 200 ? { chaiseSeat: seatsW / seats + armW } : {}),
    } as Partial<Sofa>;
  },
};


/*
 * Le schede che seguono descrivono la forma NOTA e caratteristica di linee molto diffuse
 * (non foto viste in questa sessione): vanno confrontate con le foto ufficiali, come dice `source`.
 * I numeri non dichiarati dal negozio sono stime in proporzione alle misure vere.
 */
const TO_CHECK = 'forma nota della linea, da confrontare con le foto ufficiali; misure della scheda del negozio';

/** MALM: frontali lisci e pieni, presa incassata sotto il bordo alto, nessuno zoccolo né gambe, piano a filo */
const MALM: ShapeSheet = {
  line: 'MALM',
  retailer: 'IKEA',
  categories: ['dresser'],
  source: TO_CHECK,
  patch: () => ({ handle: 'groove', plinth: 0, legH: 0, topOverhang: 0, side: 1.6 }) as Partial<ModelSpec>,
};

/** BILLY: fianchi sottili, zoccolo arretrato, un ripiano ogni 35–38 cm circa, cielo a filo */
const BILLY: ShapeSheet = {
  line: 'BILLY',
  retailer: 'IKEA',
  categories: ['bookcase'],
  source: TO_CHECK,
  patch: (m) => ({ shelves: Math.max(1, Math.round((m.h - 8) / 38) - 1), plinth: 6, side: 1.5, shelf: 1.5, topOverhang: 0 }) as Partial<ModelSpec>,
};

/** KALLAX: griglia di cubi da circa 33 cm, telaio esterno spesso, divisori sottili, senza schienale né gambe */
const KALLAX: ShapeSheet = {
  line: 'KALLAX',
  retailer: 'IKEA',
  categories: ['bookcase', 'tv-unit'],
  source: TO_CHECK,
  patch: (m, spec) => ({
    family: 'cube-shelf',
    cols: Math.max(1, Math.round((m.w - 3) / 37)),
    rows: Math.max(1, Math.round((m.h - 3) / 37)),
    outer: 3.8,
    inner: 1.6,
    back: false,
    legH: 0,
    mats: spec.mats,
    source: spec.source,
  }) as ModelSpec,
};

/** LACK tavolino: piano spesso (5 cm), gambe quadrate spesse, ripiano basso, nessuna fascia */
const LACK: ShapeSheet = {
  line: 'LACK',
  retailer: 'IKEA',
  categories: ['coffee-table'],
  source: TO_CHECK,
  patch: (m) => ({ top: 5, topR: 0.4, legW: 5, inset: 0, apron: undefined, shelf: Math.min(12, m.h * 0.3) }) as Partial<ModelSpec>,
};

export const SHAPE_SHEETS: ShapeSheet[] = [KIVIK, MALM, BILLY, KALLAX, LACK];

export function shapeFor(p: Pick<Product, 'title' | 'retailer' | 'category'>): ShapeSheet | undefined {
  const line = (p.title || '').trim().split(/\s+/)[0]?.toUpperCase();
  return SHAPE_SHEETS.find((s) => s.line === line && s.retailer === p.retailer && s.categories.includes(p.category));
}

// ---------------------------------------------------------------- modello del prodotto

/** profondità della chaise scritta nel testo delle misure («chaise 163 cm») */
export function chaiseDepthOf(p: Pick<Product, 'dimsText'>): number | undefined {
  const m = /chaise[^0-9]{0,12}(\d{2,3})/i.exec(p.dimsText ?? '');
  return m ? Number(m[1]) : undefined;
}

/** il tipo di mobile di una categoria del catalogo (es. «garden-table» → tavolo da esterno) */
export function typeOfCategory(category: string): string {
  return FURNITURE.find((f) => f.catalog === category)?.type ?? category;
}

/** il nome o le misure parlano di chaise-longue, penisola o angolo */
export const hasChaise = (p: Pick<Product, 'title' | 'dimsText'>) => /chaise|penisola|angol|chaiselongue/i.test(`${p.title} ${p.dimsText ?? ''}`);

export type ProductModel = { spec: ModelSpec; dims: Dims; dy: number; tint?: string; shape?: ShapeSheet; look: Look };

/**
 * Il modello di un prodotto vero senza modello approvato: il tipo di mobile alle misure vere,
 * con la forma della sua linea (se c'è la scheda) e il colore e il materiale della variante.
 * `it` è l'oggetto in pianta, se c'è (posizione, lato della chaise); altrimenti si parte dal prodotto.
 */
export function productModel(p: Product, it?: Item): ProductModel | null {
  const base: Item = it ?? { ...newItem(typeOfCategory(p.category), 0, 0), w: p.w ?? 100, d: p.d ?? 50, h: p.h ?? 80 };
  const cd = chaiseDepthOf(p);
  let item: Item = cd && p.category === 'sofa-chaise' ? { ...base, params: { ...base.params, chaiseDepth: it?.params?.chaiseDepth ?? cd } } : base;
  // nella categoria dei divani con chaise ci sono anche divani dritti: la chaise solo se il nome la dice
  if (item.type === 'sofa-chaise' && !hasChaise(p)) item = { ...item, type: 'sofa' };
  const shape = shapeFor(p);
  let g = genericModel({ ...item, config: undefined, ...(shape ? { style: undefined } : {}) });
  if (!g) return null;
  let spec = g.spec;
  if (shape?.sofa && spec.family === 'sofa') {
    const patch = shape.sofa({ w: item.w, d: item.d, h: item.h }) as Partial<Sofa> & { chaiseSeat?: number };
    const { chaiseSeat, ...rest } = patch;
    const s = { ...spec, ...rest } as Extract<ModelSpec, { family: 'sofa' }>;
    if (s.chaise) {
      // entrambi i braccioli restano, la chaise prende un posto
      s.arms = 'both';
      s.chaise = { ...s.chaise, w: chaiseSeat ?? s.chaise.w, underArm: true };
      s.seatCushions = Math.max(1, (s.seatCushions ?? 1) - 1);
    }
    spec = s as ModelSpec;
    g = { ...g, spec };
  }
  const struct = structureFromTitle(p.title, spec, g.dims);
  spec = struct.spec;
  if (shape?.patch) {
    const add = shape.patch(g.dims, spec) as Partial<ModelSpec> & { plinth?: number; shelves?: number };
    // mobile componibile: zoccolo e ripiani della scheda diventano base e vani
    const cab: Partial<Cabinet> = spec.family === 'cabinet' ? { ...(add.plinth !== undefined ? { baseH: add.plinth, base: add.plinth ? 'plinth' : 'hidden' } : {}), ...(add.shelves !== undefined ? { cols: spec.cols.map((c) => ({ ...c, cells: [{ k: 'open' as const, h: 1, n: add.shelves }] })) } : {}) } : {};
    spec = { ...spec, ...cab, ...add } as ModelSpec;
  }
  const look = lookFromColor(p.color, p.category);
  const mats = { ...spec.mats };
  if (look.mats.body) mats.body = look.mats.body;
  if (look.mats.front && spec.mats.front) mats.front = look.mats.front;
  if (look.mats.detail && spec.mats.detail) mats.detail = look.mats.detail;
  // tavoli e scrivanie di un solo colore dichiarato (laccati, melaminici): le gambe sono dello stesso colore
  else if (spec.family === 'desk' && look.mats.body === 'laminato-bianco' && !/\//.test(p.color)) mats.detail = 'laminato-bianco';
  // piedini bassi e scuri delle linee che li hanno così
  if (shape && spec.family === 'sofa' && spec.legStyle === 'block' && spec.legH <= 4) mats.detail = 'plastica-nera';
  spec = { ...spec, mats } as ModelSpec;
  look.read.push(...struct.read);
  return { spec, dims: g.dims, dy: g.dy, tint: look.tint ?? (it && tintOf(it)), shape, look };
}
