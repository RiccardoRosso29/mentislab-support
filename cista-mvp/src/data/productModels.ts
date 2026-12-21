import type { ProductModel } from '../model3d/spec';
import { REAL_PRODUCTS } from '../model/features';

// Primi modelli di prova. L'ingombro viene dal prodotto (sito del negozio); le proporzioni interne
// (spessori, numero di vani, altezze di braccioli e testiere) sono stimate dalle foto e dalle schede,
// e lo diciamo nel campo `source`.

const BY_HAND: ProductModel[] = !REAL_PRODUCTS ? [] : [
  {
    productId: 'ikea-it-80275887',
    spec: {
      family: 'cube-shelf',
      cols: 2,
      rows: 4,
      outer: 3.9,
      inner: 1.6,
      mats: { body: 'laminato-bianco' },
      source: 'Ingombro 77 × 39 × 147 dal sito IKEA. Vani 2 × 4 da circa 33 × 33 cm e pannelli esterni spessi: dalla scheda prodotto.',
    },
  },
  {
    productId: 'ikea-it-20522046',
    spec: {
      family: 'bookcase',
      shelves: 5,
      side: 1.5,
      shelf: 1.6,
      plinth: 6,
      mats: { body: 'laminato-bianco' },
      source: 'Ingombro 80 × 28 × 202 dal sito IKEA. 6 ripiani (5 regolabili), zoccolo e schienale sottile: stimati dalle foto.',
    },
  },
  {
    productId: 'ikea-it-60403584',
    spec: {
      family: 'drawer-chest',
      cols: 2,
      rows: 3,
      side: 1.8,
      plinth: 3,
      handle: 'groove',
      mats: { body: 'laminato-bianco' },
      source: 'Ingombro 160 × 48 × 78 dal sito IKEA. 6 cassetti su 2 colonne, senza maniglie (presa sul bordo alto): dalle foto.',
    },
  },
  {
    productId: 'ikea-it-50341148',
    spec: {
      family: 'sofa',
      seatH: 45,
      armW: 16,
      armH: 62,
      arms: 'both',
      armStyle: 'square',
      seatCushions: 1,
      backCushions: 3,
      backD: 22,
      legH: 4,
      legStyle: 'hidden',
      mats: { body: 'tessuto-grigio-scuro', front: 'tessuto-grigio-scuro' },
      source: 'Ingombro 225 × 105 × 83 dal sito IKEA. Seduta unica (diventa letto) e 3 cuscini di schienale; altezza seduta e braccioli stimate.',
    },
    notes: 'Da aperto (letto) l’ingombro in profondità cambia: lo controlla il motore «ci sta», non il modello.',
  },
  {
    productId: 'ikea-it-s49416776',
    spec: {
      family: 'desk',
      top: 3,
      legStyle: 'round',
      legW: 5,
      inset: 4,
      castors: true,
      mats: { body: 'laminato-bianco', detail: 'metallo-bianco' },
      source: 'Ingombro 120 × 60 × 73 dal sito IKEA. Piano e 4 gambe tonde con rotelle: dalle foto.',
    },
  },
  {
    productId: 'ikea-it-80242095',
    spec: {
      family: 'bed-frame',
      mattressW: 160,
      mattressL: 200,
      mattressH: 18,
      headH: 120,
      footH: 66,
      post: 7,
      railH: 18,
      deckZ: 34,
      headStyle: 'panel',
      showMattress: true,
      mats: { body: 'mordente-bianco' },
      source: 'Ingombro 174 × 211 × 120 dal sito IKEA, per materasso 160 × 200. Altezza della pediera e della rete stimate dalle foto.',
    },
    notes: 'Materasso e biancheria sono decorativi: non sono nel prezzo.',
  },
];

export const PRODUCT_MODELS: ProductModel[] = BY_HAND;

/**
 * Modelli prodotti dalla catena «foto → modello» (scripts/photo2model.ts): un file JSON per prodotto in src/data/models.
 * Passano lo stesso controllo automatico dei modelli scritti a mano e, se c'è già un modello per quel prodotto, lo sostituiscono.
 */
const generated = Object.values(import.meta.glob<{ default: ProductModel }>('./models/*.json', { eager: true })).map((m) => m.default);
for (const g of generated) {
  const i = PRODUCT_MODELS.findIndex((m) => m.productId === g.productId);
  if (i >= 0) PRODUCT_MODELS[i] = g;
  else PRODUCT_MODELS.push(g);
}

export const modelFor = (productId?: string) => (productId ? PRODUCT_MODELS.find((m) => m.productId === productId) : undefined);
