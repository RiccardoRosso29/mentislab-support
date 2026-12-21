import { MATERIAL_KEYS } from './spec';

/**
 * Schema JSON delle schede costruttive, per la lettura automatica delle foto (uscita strutturata del modello).
 * Rispecchia i tipi di spec.ts: se si aggiunge una famiglia lì, va aggiunta anche qui (un test lo controlla).
 * Tutte le misure sono in centimetri.
 */
const num = (description: string) => ({ type: 'number', description });
const int = (description: string) => ({ type: 'integer', description });
const en = (values: string[], description: string) => ({ type: 'string', enum: values, description });

const mats = {
  type: 'object',
  properties: {
    body: en([...MATERIAL_KEYS], 'materiale del corpo/struttura'),
    front: en([...MATERIAL_KEYS], 'frontali, ante, cuscini'),
    detail: en([...MATERIAL_KEYS], 'gambe, maniglie, dettagli'),
  },
  required: ['body'],
  additionalProperties: false,
};

const family = (name: string, description: string, props: Record<string, unknown>, required: string[]) => ({
  type: 'object',
  description,
  properties: {
    family: { type: 'string', const: name },
    ...props,
    mats,
    source: { type: 'string', description: 'cosa viene dalla scheda prodotto e cosa è stimato dalle foto, in italiano, una frase' },
  },
  required: ['family', ...required, 'mats', 'source'],
  additionalProperties: false,
});

export const MODEL_SPEC_SCHEMA = {
  type: 'object',
  properties: {
    observations: {
      type: 'array',
      items: { type: 'string' },
      description: 'cosa si vede nelle foto e serve al modello (vani, cassetti, gambe, proporzioni misurate rispetto all’ingombro noto)',
    },
    spec: {
      anyOf: [
        family('cube-shelf', 'scaffale a vani quadrati (tipo libreria a cubi)', {
          cols: int('colonne di vani'),
          rows: int('righe di vani'),
          outer: num('spessore pannelli esterni'),
          inner: num('spessore divisori'),
          back: { type: 'boolean', description: 'schienale chiuso' },
          legH: num('altezza gambe, 0 se appoggiato'),
        }, ['cols', 'rows', 'outer', 'inner']),
        family('bookcase', 'libreria a ripiani, eventualmente con ante o cassetti in basso', {
          shelves: int('ripiani interni oltre a fondo e cielo'),
          side: num('spessore fianchi'),
          shelf: num('spessore ripiani'),
          plinth: num('altezza zoccolo frontale'),
          topOverhang: num('sporgenza del cielo'),
          drawers: { type: 'object', properties: { n: int('cassetti'), h: num('altezza fascia cassetti') }, required: ['n', 'h'], additionalProperties: false },
          doors: { type: 'object', properties: { n: int('ante'), h: num('altezza ante') }, required: ['n', 'h'], additionalProperties: false },
        }, ['shelves', 'side', 'plinth', 'shelf']),
        family('drawer-chest', 'cassettiera / comò', {
          cols: int('colonne di cassetti'),
          rows: int('righe di cassetti'),
          side: num('spessore fianchi'),
          plinth: num('zoccolo'),
          handle: en(['groove', 'knob', 'bar', 'none'], 'tipo di maniglia'),
          topOverhang: num('sporgenza del piano'),
          rowRatios: { type: 'array', items: { type: 'number' }, description: 'altezze relative delle righe dall’alto, sommano 1 (solo se diverse)' },
          legH: num('altezza gambe'),
        }, ['cols', 'rows', 'side', 'plinth', 'handle']),
        family('sofa', 'divano, anche con chaise longue', {
          seatH: num('altezza del piano di seduta da terra'),
          armW: num('larghezza di un bracciolo'),
          armH: num('altezza dei braccioli da terra'),
          arms: en(['both', 'left', 'right', 'none'], 'braccioli presenti'),
          armStyle: en(['square', 'round', 'slim', 'block'], 'forma dei braccioli (block: largo e pieno, spigoli morbidi)'),
          cushT: num('spessore dei cuscini di seduta (predefinito 14)'),
          backFrameH: num('altezza da terra del telaio dello schienale, se i cuscini lo superano'),
          pillows: { type: 'boolean', description: 'cuscini decorativi ai lati (solo se si vedono nelle foto)' },
          seatCushions: int('cuscini di seduta'),
          backCushions: int('cuscini di schienale'),
          backD: num('profondità dello schienale'),
          legH: num('altezza gambe'),
          legStyle: en(['block', 'taper', 'metal', 'hidden'], 'gambe'),
          chaise: {
            type: 'object',
            properties: {
              side: en(['left', 'right'], 'lato della chaise guardando il divano di fronte'),
              w: num('larghezza chaise'),
              d: num('profondità chaise'),
              underArm: { type: 'boolean', description: 'c’è il bracciolo anche dal lato della chaise: la chaise prosegue la seduta accanto al bracciolo, che si ferma prima; w comprende il bracciolo' },
            },
            required: ['side', 'w'],
            additionalProperties: false,
          },
        }, ['seatH', 'armW', 'armH', 'arms', 'armStyle', 'seatCushions', 'backCushions', 'backD', 'legH', 'legStyle']),
        family('desk', 'scrivania o tavolo', {
          top: num('spessore piano'),
          legStyle: en(['round', 'square', 'trestle', 'panel'], 'gambe'),
          legW: num('diametro/lato gambe'),
          inset: num('rientro gambe dal bordo'),
          castors: { type: 'boolean', description: 'rotelle' },
          pedestal: {
            type: 'object',
            properties: { side: en(['left', 'right'], 'lato'), w: num('larghezza cassettiera'), drawers: int('cassetti') },
            required: ['side', 'w', 'drawers'],
            additionalProperties: false,
          },
          modesty: { type: 'boolean', description: 'pannello/traversa posteriore' },
        }, ['top', 'legStyle', 'legW', 'inset']),
        family('bed-frame', 'struttura letto', {
          mattressW: num('larghezza materasso'),
          mattressL: num('lunghezza materasso'),
          mattressH: num('spessore materasso'),
          headH: num('altezza testiera da terra'),
          footH: num('altezza pediera da terra'),
          post: num('lato montanti'),
          railH: num('altezza sponde'),
          deckZ: num('quota della rete'),
          headStyle: en(['panel', 'slats', 'upholstered'], 'testiera'),
          showMattress: { type: 'boolean', description: 'mostrare un materasso decorativo' },
        }, ['mattressW', 'mattressL', 'mattressH', 'headH', 'footH', 'post', 'railH', 'deckZ', 'headStyle']),
        family('custom', 'pezzi liberi, per ciò che non rientra nelle altre famiglie (sedie, tavolini, lampade, carrelli…)', {
          parts: {
            type: 'array',
            description: 'pezzi in cm: x lungo la larghezza (centro 0, positivo a destra guardando il fronte), y verso il fronte (centro 0), z da terra (base del pezzo); l’insieme deve misurare l’ingombro del prodotto',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                shape: en(['box', 'rbox', 'cyl', 'taper', 'cushion'], 'box scatola, rbox spigoli smussati, cyl cilindro, taper cilindro rastremato, cushion imbottito'),
                x: num('centro x'),
                y: num('centro y'),
                z: num('base z'),
                w: num('larghezza'),
                d: num('profondità'),
                h: num('altezza'),
                r: num('raggio smusso (rbox) o rapporto raggio alto/basso (taper)'),
                role: en(['body', 'front', 'detail'], 'quale materiale usa'),
              },
              required: ['name', 'shape', 'x', 'y', 'z', 'w', 'd', 'h', 'role'],
              additionalProperties: false,
            },
          },
        }, ['parts']),
      ],
    },
    uncertain: { type: 'array', items: { type: 'string' }, description: 'cosa non si capisce dalle foto e andrebbe misurato o controllato' },
    confidence: { type: 'number', description: '0–1: quanto il modello corrisponde alle foto' },
  },
  required: ['observations', 'spec', 'uncertain', 'confidence'],
  additionalProperties: false,
} as const;
