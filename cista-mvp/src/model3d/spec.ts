// Schede costruttive dei modelli 3D dei prodotti reali.
//
// Principio: l'ingombro (L × P × A) viene SEMPRE dal prodotto e il modello lo rispetta per costruzione;
// la scheda descrive solo come è fatto dentro quell'ingombro (vani, ripiani, cassetti, cuscini, gambe, materiali).
// Così le misure restano affidabili anche quando l'estetica è un'approssimazione.

export type MaterialKey =
  | 'laminato-bianco'
  | 'mordente-bianco'
  | 'rovere-chiaro'
  | 'rovere-sonoma'
  | 'noce'
  | 'marrone-nero'
  | 'tessuto-grigio-scuro'
  | 'tessuto-grigio-chiaro'
  | 'tessuto-beige'
  | 'tessuto-verde'
  | 'similpelle-bianca'
  | 'metallo-bianco'
  | 'metallo-nero'
  | 'metallo-cromo'
  | 'plastica-nera'
  | 'materasso'
  | 'biancheria'
  | 'fessura';

export type CubeShelf = {
  family: 'cube-shelf';
  cols: number;
  rows: number;
  /** spessore dei pannelli esterni e dei divisori, cm */
  outer: number;
  inner: number;
  back?: boolean;
  /** gambe sotto (0 = appoggiato a terra) */
  legH?: number;
};

export type Bookcase = {
  family: 'bookcase';
  /** ripiani interni (oltre a fondo e cielo) */
  shelves: number;
  side: number;
  shelf: number;
  /** zoccolo frontale */
  plinth: number;
  /** cielo appoggiato sopra i fianchi e sporgente */
  topOverhang?: number;
  /** cassetti in basso (n) e altezza della fascia */
  drawers?: { n: number; h: number };
  /** ante in basso: n ante, altezza */
  doors?: { n: number; h: number };
};

export type DrawerChest = {
  family: 'drawer-chest';
  cols: number;
  rows: number;
  side: number;
  plinth: number;
  /** maniglia: scanalatura sul bordo alto del frontale, pomolo o barra */
  handle: 'groove' | 'knob' | 'bar' | 'none';
  /** il piano sporge (cm) su fronte e lati */
  topOverhang?: number;
  /** righe con altezze diverse, frazioni che sommano 1 (dall'alto) */
  rowRatios?: number[];
  legH?: number;
};

export type Sofa = {
  family: 'sofa';
  seatH: number;
  armW: number;
  /** altezza dei braccioli da terra */
  armH: number;
  arms: 'both' | 'left' | 'right' | 'none';
  armStyle: 'square' | 'round' | 'slim';
  seatCushions: number;
  backCushions: number;
  /** profondità dello schienale */
  backD: number;
  legH: number;
  legStyle: 'block' | 'taper' | 'metal' | 'hidden';
  /** chaise longue integrata: lato e larghezza (la profondità totale è quella del prodotto) */
  chaise?: { side: 'left' | 'right'; w: number; d?: number };
};

export type Desk = {
  family: 'desk';
  top: number;
  legStyle: 'round' | 'square' | 'trestle' | 'panel';
  legW: number;
  inset: number;
  castors?: boolean;
  /** cassettiera sotto il piano */
  pedestal?: { side: 'left' | 'right'; w: number; drawers: number };
  /** traversa posteriore */
  modesty?: boolean;
};

export type BedFrame = {
  family: 'bed-frame';
  /** materasso (larghezza × lunghezza) */
  mattressW: number;
  mattressL: number;
  mattressH: number;
  headH: number;
  footH: number;
  post: number;
  railH: number;
  /** quota della rete (piano doghe) */
  deckZ: number;
  headStyle: 'panel' | 'slats' | 'upholstered';
  showMattress?: boolean;
};

export type ModelSpec = (CubeShelf | Bookcase | DrawerChest | Sofa | Desk | BedFrame) & {
  /** materiali: corpo, frontali/cuscini, gambe/dettagli */
  mats: { body: MaterialKey; front?: MaterialKey; detail?: MaterialKey };
  /** cosa è certo e cosa è stimato, detto all'utente */
  source: string;
};

export type ProductModel = {
  productId: string;
  spec: ModelSpec;
  /** dettagli da controllare guardando la foto del prodotto */
  notes?: string;
};
