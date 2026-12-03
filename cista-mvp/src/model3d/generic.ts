import type { Item } from '../model/types';
import type { CustomPart, MaterialKey, ModelSpec } from './spec';

/**
 * Mobili generici (quelli senza un prodotto vero) costruiti con le stesse famiglie dei prodotti reali:
 * stessi spessori, cuscini imbottiti, gambe, maniglie e smussi. L'ingombro resta quello del mobile in pianta.
 * Restituisce null per i tipi che non hanno ancora una famiglia (restano i pezzi semplici).
 */
const src = 'Mobile generico: proporzioni tipiche, misure dalla pianta.';

function chair(it: Item): CustomPart[] {
  const { w, d, h } = it;
  const leg = Math.max(2.4, Math.min(4, w * 0.07));
  const seatZ = Math.min(46, h * 0.53);
  const lx = w / 2 - leg / 2 - 1;
  const ly = d / 2 - leg / 2 - 1;
  return [
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map<CustomPart>((sy) => ({ name: `gamba ${sy > 0 ? 'ant.' : 'post.'} ${sx < 0 ? 'sx' : 'dx'}`, shape: 'taper', r: 0.75, x: sx * lx, y: sy * ly, z: 0, w: leg, d: leg, h: seatZ - 3, role: 'detail' })),
    ),
    { name: 'telaio seduta', shape: 'rbox', r: 0.6, x: 0, y: 0, z: seatZ - 5, w: w - 2, d: d - 2, h: 3, role: 'detail' },
    { name: 'seduta', shape: 'cushion', x: 0, y: 0.5, z: seatZ - 2, w: w - 1, d: d - 2, h: 4.5, role: 'front' },
    ...[-1, 1].map<CustomPart>((sx) => ({ name: `montante ${sx < 0 ? 'sx' : 'dx'}`, shape: 'rbox', r: 0.6, x: sx * lx, y: -ly, z: seatZ - 3, w: leg, d: leg, h: h - seatZ + 3, role: 'detail' })),
    { name: 'schienale', shape: 'rbox', r: 1, x: 0, y: -ly, z: h - Math.min(22, (h - seatZ) * 0.6), w: w - 1, d: 2.2, h: Math.min(22, (h - seatZ) * 0.6), role: 'body' },
  ];
}

function stool(it: Item): CustomPart[] {
  const { w, d, h } = it;
  const leg = 2.6;
  const lx = w / 2 - leg / 2;
  const ly = d / 2 - leg / 2;
  return [
    ...[-1, 1].flatMap((sx) => [-1, 1].map<CustomPart>((sy) => ({ name: 'gamba', shape: 'taper', r: 0.7, x: sx * lx * 0.92, y: sy * ly * 0.92, z: 0, w: leg, d: leg, h: h - 3, role: 'detail' }))),
    { name: 'poggiapiedi', shape: 'rbox', r: 0.5, x: 0, y: ly * 0.9, z: h * 0.3, w: w * 0.8, d: 2, h: 2, role: 'detail' },
    { name: 'seduta', shape: 'cyl', x: 0, y: 0, z: h - 3.5, w: Math.min(w, d), d: Math.min(w, d), h: 3.5, role: 'body' },
  ];
}

function officeChair(it: Item): CustomPart[] {
  const { w, d, h } = it;
  const seatZ = Math.min(48, h * 0.42);
  const backZ = seatZ + 10;
  const ex = w / 2 - 2.5;
  const ey = d / 2 - 2.5;
  return [
    // base a croce con le ruote, colonna a gas, seduta imbottita, schienale e braccioli
    ...[-1, 1].flatMap((s) => [
      { name: 'ruota', shape: 'cyl', x: s * ex, y: 0, z: 0, w: 5, d: 5, h: 4, role: 'detail' } as CustomPart,
      { name: 'ruota', shape: 'cyl', x: 0, y: s * ey, z: 0, w: 5, d: 5, h: 4, role: 'detail' } as CustomPart,
    ]),
    { name: 'razza x', shape: 'rbox', r: 1, x: 0, y: 0, z: 4, w: w, d: 4, h: 3, role: 'detail' },
    { name: 'razza y', shape: 'rbox', r: 1, x: 0, y: 0, z: 4, w: 4, d: d, h: 3, role: 'detail' },
    { name: 'mozzo', shape: 'cyl', x: 0, y: 0, z: 3, w: 10, d: 10, h: 6, role: 'detail' },
    { name: 'colonna', shape: 'cyl', x: 0, y: 0, z: 9, w: 5, d: 5, h: seatZ - 12, role: 'body' },
    { name: 'scocca seduta', shape: 'rbox', r: 1, x: 0, y: 2, z: seatZ - 3, w: w * 0.72, d: d * 0.7, h: 3, role: 'detail' },
    { name: 'seduta', shape: 'cushion', x: 0, y: 2, z: seatZ, w: w * 0.76, d: d * 0.74, h: 7, role: 'front' },
    { name: 'supporto schienale', shape: 'rbox', r: 1, x: 0, y: -d * 0.33, z: seatZ - 2, w: 6, d: 3, h: backZ - seatZ + 6, role: 'detail' },
    { name: 'schienale', shape: 'cushion', x: 0, y: -d * 0.33, z: backZ, w: w * 0.7, d: 7, h: h - backZ, role: 'front' },
    ...[-1, 1].flatMap((s) => [
      { name: 'braccio', shape: 'rbox', r: 1, x: s * w * 0.36, y: 2, z: seatZ - 1, w: 3, d: 4, h: 21, role: 'detail' } as CustomPart,
      { name: 'appoggio braccio', shape: 'rbox', r: 1.2, x: s * w * 0.36, y: 3, z: seatZ + 20, w: 5.5, d: d * 0.38, h: 3, role: 'detail' } as CustomPart,
    ]),
  ];
}

export function genericSpec(it: Item): ModelSpec | null {
  const { w, d, h } = it;
  const fabric: MaterialKey = 'tessuto-grigio-chiaro';
  switch (it.type) {
    case 'sofa':
    case 'sofa-bed':
    case 'armchair': {
      const arm = it.type === 'armchair' ? 14 : 18;
      const seats = it.type === 'armchair' ? 1 : w > 190 ? 3 : 2;
      return {
        family: 'sofa',
        seatH: Math.min(45, h * 0.52),
        armW: arm,
        armH: Math.min(h - 18, 62),
        arms: 'both',
        armStyle: it.type === 'armchair' ? 'round' : 'square',
        seatCushions: seats,
        backCushions: seats,
        backD: Math.min(22, d * 0.24),
        legH: 9,
        legStyle: 'taper',
        mats: { body: fabric, front: fabric, detail: 'noce' },
        source: src,
      };
    }
    case 'coffee-table':
      return { family: 'desk', top: 3, legStyle: 'square', legW: 4, inset: 3, mats: { body: 'rovere-chiaro', detail: 'rovere-chiaro' }, source: src };
    case 'dining-table':
      return { family: 'desk', top: 3.5, legStyle: 'square', legW: 6, inset: 5, mats: { body: 'rovere-chiaro', detail: 'rovere-chiaro' }, source: src };
    case 'desk':
      return { family: 'desk', top: 2.5, legStyle: 'round', legW: 4, inset: 4, modesty: true, mats: { body: 'laminato-bianco', detail: 'metallo-nero' }, source: src };
    case 'tv-unit':
    case 'sideboard':
      return {
        family: 'drawer-chest',
        cols: Math.max(2, Math.round(w / 60)),
        rows: 1,
        side: 1.8,
        plinth: 0,
        legH: it.type === 'sideboard' ? 14 : 10,
        handle: 'groove',
        topOverhang: 0,
        mats: { body: 'laminato-bianco', front: 'rovere-chiaro', detail: 'metallo-nero' },
        source: src,
      };
    case 'nightstand':
      return { family: 'drawer-chest', cols: 1, rows: 2, side: 1.8, plinth: 0, legH: 12, handle: 'knob', mats: { body: 'laminato-bianco', detail: 'rovere-chiaro' }, source: src };
    case 'dresser':
      return { family: 'drawer-chest', cols: w > 110 ? 2 : 1, rows: Math.max(2, Math.min(6, Math.round((h - 8) / 20))), side: 1.8, plinth: 6, handle: 'bar', mats: { body: 'laminato-bianco', detail: 'metallo-nero' }, source: src };
    case 'shoe-cabinet':
      return { family: 'drawer-chest', cols: Math.max(1, Math.round(w / 55)), rows: 2, side: 1.6, plinth: 4, handle: 'groove', mats: { body: 'laminato-bianco' }, source: src };
    case 'bookcase': {
      const shelves = Math.max(0, Math.round((h - 8) / 36) - 1);
      return { family: 'bookcase', shelves, side: 1.8, shelf: 1.8, plinth: 6, mats: { body: 'laminato-bianco' }, source: src };
    }
    case 'wardrobe': {
      const plinth = 6;
      return {
        family: 'bookcase',
        shelves: 1,
        side: 1.8,
        shelf: 1.8,
        plinth,
        doors: { n: Math.max(2, Math.round(w / 50)), h: Math.max(20, h - plinth - 12 - 4) },
        mats: { body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-cromo' },
        source: src,
      };
    }
    case 'bed': {
      const mw = Math.max(70, w - 12);
      const ml = Math.max(150, d - 16);
      return {
        family: 'bed-frame',
        mattressW: mw,
        mattressL: ml,
        mattressH: 20,
        headH: Math.max(60, Math.min(h, 110)),
        footH: 36,
        post: 6,
        railH: 16,
        deckZ: 28,
        headStyle: 'upholstered',
        showMattress: true,
        mats: { body: 'tessuto-beige', front: 'tessuto-beige', detail: 'noce' },
        source: src,
      };
    }
    case 'chair':
      return { family: 'custom', parts: chair(it), mats: { body: 'rovere-chiaro', front: 'tessuto-grigio-chiaro', detail: 'rovere-chiaro' }, source: src };
    case 'office-chair':
      return { family: 'custom', parts: officeChair(it), mats: { body: 'metallo-cromo', front: 'tessuto-grigio-scuro', detail: 'metallo-nero' }, source: src };
    case 'stool':
      return { family: 'custom', parts: stool(it), mats: { body: 'rovere-chiaro', detail: 'metallo-nero' }, source: src };
    default:
      return null;
  }
}
