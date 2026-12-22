import type { MaterialKey } from '../model3d/spec';

// Modello dati del progetto. Tutte le misure sono in centimetri.
// Piano: x verso destra, y verso il basso (come in SVG). Rotazioni in gradi, in senso orario.

export type Vec = { x: number; y: number };

export type Node = { id: string; x: number; y: number };

export type Wall = {
  id: string;
  a: string; // id del nodo iniziale
  b: string; // id del nodo finale
  thickness: number;
  height: number;
  kind: 'ext' | 'int';
  /** bordo di un terrazzo o balcone: parapetto in muratura, ringhiera in metallo o in vetro (alto circa 1 m) */
  rail?: RailKind;
  /** pittura o rivestimento di una sola parete: l = lato verso la normale sinistra (a→b), r = l'altro; vince sulla stanza */
  faces?: { l?: WallFace; r?: WallFace };
};

export type RailKind = 'parapet' | 'metal' | 'glass' | 'wood' | 'hedge' | 'net';

/** tetto: piano, a una falda, a due falde (a capanna), a padiglione */
export type RoofKind = 'flat' | 'shed' | 'gable' | 'hip';
/** manto di copertura */
export type RoofCover = 'coppi' | 'tegole' | 'ardesia' | 'lamiera' | 'ghiaia' | 'verde';
export type Roof = {
  id: string;
  /** ingombro esterno dei muri sotto il tetto (filo esterno), in cm */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  kind: RoofKind;
  /** pendenza delle falde in gradi */
  pitch: number;
  /** sporto di gronda oltre il filo dei muri, cm */
  overhang: number;
  /** direzione del colmo (due falde) o della pendenza (una falda): lungo x o lungo y */
  ridge: 'x' | 'y';
  /** una falda: il lato basso (verso cui scende) è quello con la coordinata più grande (+1) o più piccola (-1) */
  low?: 1 | -1;
  /** quota della linea di gronda sul filo dei muri (sopra il pavimento del piano terra), cm */
  z: number;
  cover: RoofCover;
  /** tetto piano: altezza del parapetto perimetrale (0 = senza) */
  parapet?: number;
  /** colore delle pareti del timpano (sotto le falde); senza, intonaco bianco */
  gableColor?: string;
};

export type WallFace = { color?: string; finish?: WallFinish };

export type OpeningKind = 'door' | 'sliding' | 'gap' | 'window' | 'window-fixed';

export type Opening = {
  id: string;
  wallId: string;
  kind: OpeningKind;
  /** distanza del centro dell'apertura dal nodo `a` del muro, lungo il muro */
  offset: number;
  width: number;
  height: number;
  /** altezza del davanzale (finestre) */
  sill: number;
  /** lato della cerniera (porte a battente) */
  hinge: 'start' | 'end';
  /** verso di apertura: +1 verso la normale sinistra del muro (a→b), -1 verso la destra */
  side: 1 | -1;
  measured?: boolean;
  /** ante: porta a due battenti, finestra a due ante */
  leaves?: 1 | 2;
  /** porta scorrevole che rientra nel muro (a scomparsa) invece di correre davanti */
  pocket?: boolean;
  /** come si apre la finestra: ad anta, a vasistas o scorrevole */
  mech?: 'swing' | 'tilt' | 'slide';
  /** finitura: per le porte liscia, pantografata, legno, noce, vetro, nera; per le finestre il colore del telaio */
  style?: OpeningStyle;
};

export type OpeningStyle = 'liscia' | 'pantografata' | 'legno' | 'noce' | 'vetro' | 'nera' | 'grigia' | 'bianco' | 'antracite' | 'alluminio';

export type FixtureKind =
  | 'pillar'
  | 'radiator'
  | 'outlet'
  | 'obstacle'
  | 'closet'
  | 'kitchen'
  | 'appliance';

export type ClosetSection = {
  label: string;
  w: number;
  d: number;
  usableW?: number;
  usableD?: number;
  shelves?: string;
};

export type Fixture = {
  id: string;
  kind: FixtureKind;
  label: string;
  /** centro */
  x: number;
  y: number;
  /** larghezza lungo l'asse locale x, profondità lungo l'asse locale y */
  w: number;
  d: number;
  rot: number;
  /** quota inferiore e superiore da terra */
  z0: number;
  z1: number;
  measured?: boolean;
  /** profondità della zona davanti che deve restare libera (es. ante dell'armadio a muro, sportello del frigo) */
  frontClearance?: number;
  sections?: ClosetSection[];
  color?: string;
};

export type Item = {
  id: string;
  type: string;
  label?: string;
  /** centro dell'ingombro principale */
  x: number;
  y: number;
  /** il fronte del mobile guarda verso +y locale; rot=0 → fronte verso il basso del piano */
  rot: number;
  w: number;
  d: number;
  h: number;
  /** quota da terra della base (mobili appesi) */
  z?: number;
  color?: string;
  params?: Record<string, number>;
  /** prodotto reale scelto o provato */
  productId?: string;
  chosen?: boolean;
  /** stato nella lista: già acquistato, oppure già presente in casa (da non comprare). Assente = da comprare */
  buy?: 'bought' | 'have';
  /** prezzo indicativo a pezzo, scritto a mano (mobili senza un prodotto del catalogo) */
  price?: number;
  /** link al negozio scelto a mano */
  url?: string;
  /** nota libera nella lista: «aspetto i saldi», «consegna 12/01» */
  note?: string;
  /** mobile a cui è agganciato (la TV sul mobile TV, la sedia al tavolo): lo segue quando si sposta */
  on?: string;
  /** misure del modello originale, per tornare indietro dopo «prova nel 3D» */
  model?: { w: number; d: number; h: number; x: number; y: number; color?: string; params?: Record<string, number> };
  /** mobili fissi (sanitari, elettrodomestici incassati): non si spostano trascinando */
  fixed?: boolean;
  /** passaggio minimo e comodo davanti, se diverso da quello del tipo */
  passage?: { min: number; comfort: number };
  /** stile del mobile generico (materiali, gambe, maniglie); senza, moderno */
  style?: FurnitureStyle;
  /** personalizzazione fatta nel configuratore (forma e materiali), sopra lo stile */
  config?: FurnitureConfig;
  /** modulo che nell'angolo è diventato ad angolo da solo: com'era prima, per tornarci quando lo si sposta via */
  turned?: { type: string; w: number; d: number; config?: FurnitureConfig };
  /** lati uniti ai moduli vicini: si calcola per disegnare (runs.ts), non si salva */
  link?: { l?: boolean; r?: boolean };
};

/** scelte del configuratore: tutte facoltative, senza scelta vale quella del tipo e dello stile */
export type FurnitureConfig = {
  body?: MaterialKey;
  front?: MaterialKey;
  detail?: MaterialKey;
  /** divani */
  arm?: 'square' | 'slim' | 'round';
  armW?: number;
  armH?: number;
  seatH?: number;
  seats?: number;
  legs?: 'taper' | 'metal' | 'block' | 'hidden' | 'plinth' | 'pedestal' | 'trestle' | 'panel';
  legH?: number;
  piping?: boolean;
  pillows?: number;
  pillowTint?: string;
  chaiseArm?: boolean;
  /** contenitori, librerie, letti */
  doors?: number;
  doorStyle?: DoorStyle;
  /** mobile componibile: colonne da sinistra a destra, ognuna con i suoi vani dall'alto in basso */
  modules?: CabColumn[];
  /** piano spesso che sporge */
  topOver?: boolean;
  /** materiale del piano (cucine e mobili col piano sporgente) */
  top?: MaterialKey;
  /** isola: il piano sporge dietro, per gli sgabelli */
  snack?: boolean;
  /** schiena aperta (si vede il muro) */
  openBack?: boolean;
  /** libri e oggetti sui ripiani a giorno */
  decor?: boolean;
  rows?: number;
  cols?: number;
  handle?: 'groove' | 'knob' | 'bar' | 'none';
  shelves?: number;
  head?: 'panel' | 'slats' | 'upholstered' | 'soft' | 'none';
  headH?: number;
  /** letto: biancheria */
  duvetTint?: string;
  throwOn?: boolean;
  /** tavoli */
  shape?: 'rect' | 'soft' | 'round' | 'oval';
  topT?: number;
  edge?: 'square' | 'round' | 'thin';
  lowShelf?: boolean;
  /** cassettiera sotto la scrivania */
  pedestal?: 'none' | 'left' | 'right' | 'both';
  /** sedie e sgabelli */
  back?: 'none' | 'low' | 'soft' | 'curved' | 'slats' | 'cane';
  /** seduta imbottita, di legno o in paglia di Vienna */
  pad?: 'soft' | 'wood' | 'cane';
  armrests?: boolean;
  /** opzioni proprie del modello (craft/*): ogni tipo dichiara le sue */
  x?: Record<string, string | number | boolean>;
};

export type DoorStyle = 'plain' | 'slats' | 'shaker' | 'rattan' | 'mirror';
/** vano di una colonna: a giorno, anta, anta in vetro, cassetti, ribalte; h = peso in altezza, n = ripiani o cassetti */
export type CabCell = { k: 'open' | 'door' | 'glass' | 'drawers' | 'flap' | 'oven' | 'dishwasher' | 'hood' | 'washer' | 'dryer' | 'fridge' | 'micro' | 'gap'; h: number; n?: number };
/** `on`: che cosa c'è incassato nel piano sopra la colonna (cucine) */
export type CabColumn = { w: number; cells: CabCell[]; on?: 'sink' | 'hob' };

export type FurnitureStyle = 'moderno' | 'scandinavo' | 'classico' | 'industriale' | 'naturale' | 'scuro';

export type FloorMaterial =
  | 'parquet'
  | 'parquet-dark'
  | 'oak-light'
  | 'herringbone'
  | 'wood-tiles'
  | 'gres'
  | 'slate'
  | 'marble'
  | 'terrazzo'
  | 'cementine'
  | 'hexagon'
  | 'tiles-warm'
  | 'tiles-light'
  | 'concrete'
  | 'carpet'
  | 'oak-grey'
  | 'tiles-black'
  | 'travertine'
  | 'tiles-green'
  | 'decking'
  | 'outdoor-tiles'
  | 'porphyry'
  | 'grass'
  | 'gravel';

/** rivestimento delle pareti oltre alla pittura */
export type WallFinish = 'paint' | 'wallpaper-stripes' | 'wallpaper-leaves' | 'brick' | 'subway' | 'boiserie' | 'concrete' | 'stone' | 'wood-slats';

export type Room = {
  id: string;
  name: string;
  floor: FloorMaterial;
  /** spazio all'aperto: niente soffitto, pavimenti e mobili da esterno */
  outdoor?: 'terrace' | 'balcony' | 'garden';
  /** pittura delle pareti viste da dentro la stanza (colore esadecimale); senza, bianco caldo */
  wallColor?: string;
  /** rivestimento delle pareti (carta da parati, mattoni, piastrelle…): senza, solo pittura */
  wallFinish?: WallFinish;
  /** pittura di una sola parete vista da questa stanza (chiave: id del muro): vale solo per il tratto che dà sulla stanza */
  wallFaces?: Record<string, WallFace>;
  /** stanza disegnata: ciclo di nodi (il poligono interno si ricalcola quando i muri si spostano) */
  nodeIds?: string[];
  /** stanza importata o tracciata a mano: poligono interno fisso */
  poly?: Vec[];
};

export type Dimension = {
  id: string;
  a: Vec;
  b: Vec;
  /** scostamento perpendicolare della linea di quota, in cm */
  offset: number;
  measured: boolean;
  /** testo da mostrare al posto della misura disegnata (es. la misura presa in casa) */
  label?: string;
};

export type Background = {
  src: string;
  x: number;
  y: number;
  /** cm per pixel dell'immagine */
  scale: number;
  opacity: number;
  visible: boolean;
  naturalW: number;
  naturalH: number;
};

export type Project = {
  version: 1;
  id: string;
  name: string;
  ceiling: number;
  nodes: Node[];
  walls: Wall[];
  openings: Opening[];
  fixtures: Fixture[];
  items: Item[];
  rooms: Room[];
  dims: Dimension[];
  /** tetti della casa (uno o più: corpo principale, garage, portico…) */
  roofs?: Roof[];
  background?: Background;
  /** sezioni libere della Lista (es. «Cucina e tavola»): oggetti da comprare che non stanno nella pianta né nel 3D */
  extras?: ListSection[];
  /** budget della casa e delle singole stanze (id della stanza → euro) */
  budget?: { total?: number; rooms?: Record<string, number> };
  /**
   * piani della casa. Il piano attivo vive nei campi qui sopra (nodes, walls, items…);
   * gli altri piani tengono i loro dati in `data`. Senza `levels` la casa ha un solo piano.
   */
  levels?: Level[];
  /** indice del piano attivo in `levels` */
  level?: number;
  settings: {
    /** passaggio minimo e comodo di default davanti ai mobili */
    passageMin: number;
    passageComfort: number;
    /** tolleranza sulle misure dei prodotti */
    tolerance: number;
  };
};

export type LevelData = Pick<Project, 'nodes' | 'walls' | 'openings' | 'fixtures' | 'items' | 'rooms' | 'dims'>;

export type Level = {
  id: string;
  name: string;
  /** quota del pavimento rispetto al piano terra, in cm */
  elev: number;
  /** dati del piano quando non è quello attivo */
  data?: LevelData;
};

export type Product = {
  id: string;
  retailer: string;
  sku: string;
  title: string;
  color: string;
  category: string;
  w: number | null;
  d: number | null;
  h: number | null;
  /** ingombro da aperto misurato dalla parete (divani letto, letti estraibili) */
  openDepth?: number | null;
  /** confezione da più pezzi (es. 4 sedie) */
  pack?: number;
  price: number | null;
  currency: 'EUR';
  url: string;
  fetchedAt: string;
  dimsSource: 'manual' | 'feed' | 'parsed' | 'llm';
  dimsConfidence: number;
  dimsText?: string;
  rating?: number;
  ratingCount?: number;
  /** foto principale (compatibilità con i vecchi import) */
  image?: string;
  /** foto del prodotto fornite dal negozio (feed di affiliazione o API), la prima è la principale */
  images?: string[];
  /** da dove vengono le foto: feed di affiliazione, API del negozio, o caricate a mano con permesso */
  imageSource?: 'feed' | 'api' | 'manual';
  note?: string;
  /** link già tracciato fornito dal feed di affiliazione (es. aw_deep_link di Awin) */
  affiliateUrl?: string;
};

export type FitStatus = 'ok' | 'warn' | 'no';

/** un oggetto della Lista che non è un mobile: bicchieri, piatti, lenzuola… */
export type ListExtra = {
  id: string;
  name: string;
  /** icona scelta a mano; senza, si deduce dal nome */
  icon?: string;
  qty?: number;
  /** prezzo a pezzo in euro */
  price?: number;
  shop?: string;
  url?: string;
  note?: string;
  buy?: 'bought' | 'have';
};

/** una sezione libera della Lista, come una stanza in più che non è nella casa */
export type ListSection = { id: string; name: string; icon?: string; items: ListExtra[] };
