import type { Item, Product } from '../model/types';
import { FURNITURE, newItem } from '../model/furniture';
import { genericModel } from './generic';
import type { Dims } from './build';
import type { MaterialKey, ModelSpec, Sofa } from './spec';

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
      // con la chaise: un posto è la chaise, larga quanto un posto più il bracciolo che le sta sopra
      ...(m.w > 200 ? { chaiseSeat: seatsW / seats + armW } : {}),
    } as Partial<Sofa>;
  },
};

export const SHAPE_SHEETS: ShapeSheet[] = [KIVIK];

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
  let g = genericModel(shape ? { ...item, style: undefined } : item);
  if (!g) return null;
  let spec = g.spec;
  if (shape?.sofa && spec.family === 'sofa') {
    const patch = shape.sofa({ w: item.w, d: item.d, h: item.h }) as Partial<Sofa> & { chaiseSeat?: number };
    const { chaiseSeat, ...rest } = patch;
    const s = { ...spec, ...rest } as Extract<ModelSpec, { family: 'sofa' }>;
    if (s.chaise) {
      // la chaise sotto il bracciolo: entrambi i braccioli restano, la chaise prende un posto
      s.arms = 'both';
      s.chaise = { ...s.chaise, w: chaiseSeat ?? s.chaise.w, underArm: true };
      s.seatCushions = Math.max(1, (s.seatCushions ?? 1) - 1);
    }
    spec = s as ModelSpec;
    g = { ...g, spec };
  }
  const look = lookFromColor(p.color, p.category);
  const mats = { ...spec.mats };
  if (look.mats.body) mats.body = look.mats.body;
  if (look.mats.front && spec.mats.front) mats.front = look.mats.front;
  if (look.mats.detail && spec.mats.detail) mats.detail = look.mats.detail;
  // piedini bassi e scuri delle linee che li hanno così
  if (shape && spec.family === 'sofa' && spec.legStyle === 'block' && spec.legH <= 4) mats.detail = 'plastica-nera';
  spec = { ...spec, mats } as ModelSpec;
  return { spec, dims: g.dims, dy: g.dy, tint: look.tint ?? it?.color, shape, look };
}
