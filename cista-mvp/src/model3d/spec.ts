import type { CabColumn, DoorStyle } from '../model/types';

// Schede costruttive dei modelli 3D dei prodotti reali.
//
// Principio: l'ingombro (L × P × A) viene SEMPRE dal prodotto e il modello lo rispetta per costruzione;
// la scheda descrive solo come è fatto dentro quell'ingombro (vani, ripiani, cassetti, cuscini, gambe, materiali).
// Così le misure restano affidabili anche quando l'estetica è un'approssimazione.

export const MATERIAL_KEYS = [
  'laminato-bianco',
  'mordente-bianco',
  'rovere-chiaro',
  'rovere-sonoma',
  'noce',
  'marrone-nero',
  'tessuto-grigio-scuro',
  'tessuto-grigio-chiaro',
  'tessuto-beige',
  'tessuto-verde',
  'similpelle-bianca',
  'metallo-bianco',
  'metallo-nero',
  'metallo-cromo',
  'plastica-nera',
  'materasso',
  'biancheria',
  'fessura',
  'ceramica',
  'vetro',
  'schermo',
  'foglie',
  'terracotta',
  'lana',
  'cuoio',
  'ottone',
  'velluto-blu',
  'teak',
  'rattan',
  'tessuto-esterno',
  'metallo-antracite',
  'cemento',
  'acqua',
  'pietra',
  'ghiaia',
  'fiori',
  'fiori-lavanda',
  'frutti',
  'plastica-colorata',
  'legno-grigio',
  'brace',
  'specchio',
  'boucle',
  'velluto-coste',
  'jacquard',
  'pelle-cognac',
  'pelle-marrone',
  'spugna',
  'frassino',
  'ciliegio',
  'rovere-nero',
  'bambu',
  'opale',
  'led',
  'smalto',
  'marmo',
  'inox',
  'velo',
  'rete',
  'paglia',
  'intreccio',
  'intreccio-scuro',
] as const;
export type MaterialKey = (typeof MATERIAL_KEYS)[number];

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
  armStyle: 'square' | 'round' | 'slim' | 'block';
  /** spessore dei cuscini di seduta (predefinito 14) */
  cushT?: number;
  /** altezza del telaio dello schienale, quando i cuscini lo superano (predefinito: tutta l'altezza) */
  backFrameH?: number;
  /** divano letto: il frontale sotto la seduta è un cassettone che si sfila */
  pullOut?: boolean;
  /** cuscini decorativi ai lati (predefinito sì; no per i prodotti veri che non li hanno nelle foto) */
  pillows?: boolean | number;
  pillowMat?: MaterialKey;
  pillowTint?: string;
  /** bordino cucito lungo i cuscini e i braccioli (predefinito sì) */
  piping?: boolean;
  seatCushions: number;
  backCushions: number;
  /** profondità dello schienale */
  backD: number;
  legH: number;
  legStyle: 'block' | 'taper' | 'metal' | 'hidden';
  /** chaise longue integrata: lato e larghezza (la profondità totale è quella del prodotto) */
  /** underArm: c'è il bracciolo anche dal lato della chaise; la chaise prosegue la seduta accanto al bracciolo (w lo comprende) */
  chaise?: { side: 'left' | 'right'; w: number; d?: number; underArm?: boolean };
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
  /** fascia sotto il piano tra le gambe (altezza in cm), come nei tavoli da pranzo */
  apron?: number;
  /** ripiano basso (altezza da terra in cm), come nei tavolini */
  shelf?: number;
  /** bordo del piano arrotondato (raggio in cm) */
  topR?: number;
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
  headStyle: 'panel' | 'slats' | 'upholstered' | 'soft' | 'none';
  /** letto curato (generico): giroletto, piedini, biancheria */
  legs?: 'taper' | 'metal' | 'block' | 'hidden';
  duvetTint?: string;
  throwOn?: boolean;
  studio?: boolean;
  showMattress?: boolean;
};

/**
 * Mobile «a pezzi liberi», per i prodotti che non rientrano in una famiglia (sedie, lampade, tavolini, carrelli…).
 * I pezzi sono in cm nelle coordinate del prodotto: x lungo la larghezza (centro 0), y verso il fronte (centro 0),
 * z da terra (base del pezzo). Al montaggio l'insieme viene riportato ESATTAMENTE all'ingombro del prodotto.
 */
export type CustomPart = {
  /** cosa rappresenta (es. «gamba anteriore sinistra»): serve a chi controlla */
  name: string;
  shape: 'box' | 'rbox' | 'cyl' | 'taper' | 'cushion' | 'lathe' | 'leaves';
  /** lathe: raggi del profilo (frazioni del mezzo lato) dal basso all'alto */
  prof?: number[];
  /** lathe cavo in cima (vasi, paralumi) */
  open?: boolean;
  /** leaves: tipo di fogliame */
  leaf?: import('./organic').LeafKind;
  /** leaves: variante (piante uguali affiancate non sono identiche) */
  seed?: number;
  /** inclinazione all'indietro in gradi, attorno alla base del pezzo (schienali, gambe divaricate) */
  tilt?: number;
  /** direzione dell'inclinazione in gradi: 0 retro, 90 destra, 180 fronte, 270 sinistra */
  tiltDir?: number;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** raggio di smusso (rbox) o rapporto raggio alto/basso (taper) */
  r?: number;
  role: 'body' | 'front' | 'detail';
  /** materiale proprio del pezzo, oltre ai tre del mobile (es. il vetro di un oblò, la ceramica di un lavabo) */
  mat?: MaterialKey;
  /** cilindro rivolto in avanti (y: oblò, manopole) o coricato lungo la larghezza (x: rulli, traverse) invece che in piedi */
  axis?: 'x' | 'y';
  /** rotazione attorno alla verticale in gradi, misurata come tiltDir: il lato lungo (d) punta in quella direzione */
  yaw?: number;
};
/** modelli con le proprie opzioni (luci, bagno, elettrodomestici, piante, esterni…): vedi craft/ */
export type Craft = { family: 'craft'; kind: string; opt: Record<string, string | number | boolean> };
export type Custom = { family: 'custom'; parts: CustomPart[] };

/** mobile componibile (armadio, madia, libreria, mobile TV, cassettiera, comodino, cucina): vedi cabinet.ts */
export type Cabinet = {
  family: 'cabinet';
  cols: CabColumn[];
  side: number;
  base: 'taper' | 'metal' | 'block' | 'hidden' | 'plinth';
  baseH: number;
  doorStyle: DoorStyle;
  handle: 'groove' | 'knob' | 'bar' | 'none';
  back: boolean;
  /** piano superiore: spessore e sporgenza davanti e ai lati */
  top?: { t: number; over: number; mat?: MaterialKey };
  /** isola: di quanto il piano sporge sul retro, dove si mettono gli sgabelli */
  snack?: number;
  /** ante scorrevoli su due binari: quante */
  sliding?: number;
  /** oggetti sui ripiani: libri e vasi, o stoviglie in cucina */
  decor?: boolean | 'dishes';
  /** lati uniti a un altro modulo: piano e zoccolo continuano senza sporgenze */
  join?: { l?: boolean; r?: boolean };
  /** modulo ad angolo: profondità dei due bracci (l'angolo sta dietro a sinistra) */
  corner?: number;
};

/** tavoli, tavolini, scrivanie: vedi table.ts */
export type Table = {
  family: 'table';
  shape: 'rect' | 'soft' | 'round' | 'oval';
  topT: number;
  edge: 'square' | 'round' | 'thin';
  legs: 'taper' | 'metal' | 'block' | 'pedestal' | 'trestle' | 'panel';
  lowShelf?: boolean;
  /** cassetto sotto il piano (scrivania) */
  drawer?: boolean;
  pedestal?: 'none' | 'left' | 'right' | 'both';
  pedDrawers?: number;
  handle?: 'groove' | 'knob' | 'bar' | 'none';
};

/** sedie, sgabelli e panche: vedi seating.ts */
export type Seat = {
  family: 'seat';
  seatH: number;
  back: 'none' | 'low' | 'soft' | 'curved' | 'slats' | 'cane';
  /** seduta imbottita, in legno o in paglia intrecciata */
  pad?: 'soft' | 'wood' | 'cane';
  arms: boolean;
  /** hidden = pouf: imbottito fino a terra */
  legs: 'taper' | 'metal' | 'block' | 'pedestal' | 'hidden';
  shape: 'soft' | 'round';
  footrest?: boolean;
  piping?: boolean;
};

export type ModelSpec = (CubeShelf | Bookcase | DrawerChest | Sofa | Desk | BedFrame | Cabinet | Table | Seat | Craft | Custom) & {
  /** materiali: corpo, frontali/cuscini, gambe/dettagli */
  mats: { body: MaterialKey; front?: MaterialKey; detail?: MaterialKey };
  /** quante ante mostra il modello realistico (senza, si contano dalla larghezza) */
  modules?: number;
  /** ante lisce al posto dei listelli */
  plainDoors?: boolean;
  /** cosa è certo e cosa è stimato, detto all'utente */
  source: string;
};

export type ProductModel = {
  productId: string;
  spec: ModelSpec;
  /** dettagli da controllare guardando la foto del prodotto */
  notes?: string;
  /** modello generato in serie dalle foto: finché una persona non lo approva è «da verificare» */
  pipeline?: { from: string; confidence?: number; at?: string; [k: string]: unknown };
  /** approvato da una persona dopo il confronto con le foto */
  reviewed?: { by: string; at: string };
};

/** quanto fidarsi del modello: fatto a mano o approvato = fedele; generato e non ancora rivisto = da verificare */
export const modelTrust = (m: ProductModel): 'fedele' | 'da-verificare' => (!m.pipeline || m.reviewed ? 'fedele' : 'da-verificare');
