import type { Item } from './types';
import type { FurnitureDef, Mat, Part } from './furniture';
import { worktopParts } from './kitchen';
import { GARDEN } from './furnitureGarden';

/**
 * Altri mobili generici: completano le stanze (camera, ingresso, cucina, studio) e
 * l'arredo da esterno per terrazzi, balconi e giardini (gruppo «Esterno», con i suoi sottogruppi).
 * I pezzi qui sono la sagoma semplice; il modello 3D curato è in model3d/craft/.
 */
const p = (x: number, y: number, z: number, w: number, d: number, h: number, mat: Mat, shape?: Part['shape']): Part => ({ x, y, z, w, d, h, mat, shape });
const legs4 = (w: number, d: number, h: number, s = 4, mat: Mat = 'wood'): Part[] =>
  [-1, 1].flatMap((sx) => [-1, 1].map((sy) => p(sx * (w / 2 - s / 2 - 1), sy * (d / 2 - s / 2 - 1), 0, s, s, h, mat)));
const box = (i: Item, mat: Mat = 'main'): Part[] => [p(0, 0, 0, i.w, i.d, i.h, mat)];
const table = (i: Item, top = 3, mat: Mat = 'wood'): Part[] => [p(0, 0, i.h - top, i.w, i.d, top, 'main'), ...legs4(i.w, i.d, i.h - top, 5, mat)];
const seat = (i: Item, seatH = 42): Part[] => [
  p(0, 2, seatH - 12, i.w, i.d - 4, 12, 'main', 'round'),
  p(0, -i.d / 2 + 6, seatH - 12, i.w, 12, i.h - seatH + 12, 'main', 'round'),
  ...legs4(i.w, i.d, seatH - 12, 4, 'dark'),
];
const free = { min: 0, comfort: 0 };
const seatZone = (i: Item) => [{ x: 0, y: i.d / 2 + 20, w: i.w, d: 40, kind: 'seat' as const, label: 'spazio per sedersi e alzarsi' }];

/** sottogruppi della sezione Esterno, nell'ordine in cui si mostrano */
export const OUTDOOR_SUBS = ['Tavoli e sedie', 'Relax', 'Ombra e luce', 'Piante e alberi', 'Barbecue e cucina', 'Acqua e gioco', 'Strutture', 'Vialetti e confini'] as const;

export const MORE_INDOOR: FurnitureDef[] = [
  { type: 'bed-single', label: 'Letto singolo', group: 'Camera', w: 96, d: 208, h: 90, color: '#d9d4cb', catalog: 'bed', passage: { min: 50, comfort: 70 }, parts: (i) => [p(0, -i.d / 2 + 4, 0, i.w, 8, i.h, 'main'), p(0, 4, 10, i.w, i.d - 8, 40, 'linen', 'round')] },
  {
    type: 'crib',
    label: 'Lettino',
    group: 'Camera',
    w: 66,
    d: 126,
    h: 90,
    color: '#f1ede6',
    passage: { min: 50, comfort: 70 },
    parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'white'), p(0, 0, 30, i.w - 6, i.d - 6, 12, 'linen')],
  },
  { type: 'vanity-table', label: 'Toeletta con specchio', group: 'Camera', w: 100, d: 45, h: 135, color: '#f1ede6', passage: { min: 60, comfort: 80 }, parts: (i) => [...table({ ...i, h: 76 }, 4, 'main'), p(0, -i.d / 2 + 2, 76, i.w * 0.6, 2, i.h - 76, 'glass')], zones: seatZone },
  { type: 'mirror', label: 'Specchio da terra', group: 'Camera', w: 50, d: 6, h: 170, color: '#c8b28a', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'wood'), p(0, 1, 3, i.w - 6, i.d - 2, i.h - 6, 'glass')] },
  { type: 'pouf', label: 'Pouf', group: 'Soggiorno', w: 50, d: 50, h: 42, color: '#c48a5c', freestanding: true, passage: { min: 15, comfort: 22 }, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'main', 'cyl')] },
  { type: 'side-table', label: 'Tavolino di servizio', group: 'Soggiorno', w: 45, d: 45, h: 55, color: '#b98f5d', passage: free, parts: (i) => [p(0, 0, i.h - 3, i.w, i.d, 3, 'main', 'cyl'), p(0, 0, 0, 4, 4, i.h - 3, 'metal', 'cyl'), p(0, 0, 0, i.w * 0.6, i.d * 0.6, 2, 'metal', 'cyl')] },
  { type: 'dining-round', label: 'Tavolo rotondo', group: 'Soggiorno', w: 110, d: 110, h: 75, color: '#b98f5d', catalog: 'dining-table', freestanding: true, passage: free, parts: (i) => [p(0, 0, i.h - 3, i.w, i.d, 3, 'main', 'cyl'), p(0, 0, 0, 12, 12, i.h - 3, 'wood', 'cyl'), p(0, 0, 0, i.w * 0.5, i.d * 0.5, 3, 'wood', 'cyl')] },
  { type: 'piano', label: 'Pianoforte verticale', group: 'Soggiorno', w: 150, d: 60, h: 125, color: '#1d1e20', passage: { min: 70, comfort: 90 }, parts: (i) => [p(0, -i.d / 4, 0, i.w, i.d / 2, i.h, 'main'), p(0, i.d / 4, 70, i.w, i.d / 2, 6, 'white'), p(-i.w / 2 + 3, i.d / 4, 0, 6, i.d / 2, 76, 'main'), p(i.w / 2 - 3, i.d / 4, 0, 6, i.d / 2, 76, 'main')], zones: seatZone },
  { type: 'console', label: 'Consolle', group: 'Ingresso e servizio', w: 110, d: 35, h: 80, color: '#b98f5d', catalog: 'sideboard', passage: { min: 60, comfort: 80 }, parts: (i) => table(i, 3) },
  { type: 'bench', label: 'Panca', group: 'Ingresso e servizio', w: 120, d: 38, h: 45, color: '#b98f5d', passage: { min: 50, comfort: 70 }, parts: (i) => [p(0, 0, i.h - 4, i.w, i.d, 4, 'main'), p(0, 0, 8, i.w - 8, i.d - 4, 2, 'wood'), ...legs4(i.w, i.d, i.h - 4, 4)], zones: seatZone },
  { type: 'coat-rack', label: 'Appendiabiti', group: 'Ingresso e servizio', w: 45, d: 45, h: 180, color: '#3a3f44', passage: free, parts: (i) => [p(0, 0, 0, i.w * 0.8, i.d * 0.8, 3, 'dark', 'cyl'), p(0, 0, 3, 3, 3, i.h - 3, 'wood', 'cyl'), p(0, 0, i.h - 25, i.w, i.d, 4, 'wood', 'cyl')] },
  { type: 'dryer', label: 'Asciugatrice', group: 'Ingresso e servizio', w: 60, d: 62, h: 85, color: '#f4f4f2', passage: { min: 70, comfort: 90 }, parts: (i) => box(i, 'white'), zones: (i) => [{ x: 0, y: i.d / 2 + 30, w: i.w, d: 60, kind: 'door', label: 'oblò aperto' }] },
  { type: 'kitchen-island', label: 'Isola cucina', group: 'Cucina', w: 180, d: 90, h: 90, color: '#f1ede6', freestanding: true, passage: { min: 90, comfort: 110 }, parts: (i) => [p(0, 0, 0, i.w, i.d - 20, i.h - 4, 'main'), p(0, 0, i.h - 4, i.w, i.d, 4, 'wood'), ...worktopParts(i)] },
  { type: 'oven-column', label: 'Colonna forno', group: 'Cucina', w: 60, d: 60, h: 215, color: '#f1ede6', passage: { min: 90, comfort: 110 }, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'main'), p(0, i.d / 2, 80, i.w - 4, 1, 60, 'dark')], zones: (i) => [{ x: 0, y: i.d / 2 + 25, w: i.w, d: 50, kind: 'door', label: 'sportello del forno' }] },
  { type: 'dining-bench', label: 'Panca da tavolo', group: 'Cucina', w: 140, d: 35, h: 45, color: '#b98f5d', passage: free, parts: (i) => [p(0, 0, i.h - 4, i.w, i.d, 4, 'main'), ...legs4(i.w, i.d, i.h - 4, 4)] },
  { type: 'drawer-unit', label: 'Cassettiera da ufficio', group: 'Studio', w: 40, d: 55, h: 60, color: '#f1ede6', passage: { min: 50, comfort: 70 }, parts: (i) => box(i), zones: (i) => [{ x: 0, y: i.d / 2 + 22, w: i.w, d: 45, kind: 'drawer', label: 'cassetti aperti' }] },
  { type: 'filing-cabinet', label: 'Archivio a ante', group: 'Studio', w: 80, d: 42, h: 120, color: '#f1ede6', catalog: 'sideboard', passage: { min: 60, comfort: 80 }, parts: (i) => box(i) },
  { type: 'wall-art', label: 'Quadro', group: 'Decorazione', w: 80, d: 3, h: 60, z: 140, color: '#c48a5c', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'wood'), p(0, 1, 3, i.w - 6, i.d - 1, i.h - 6, 'main')] },
  { type: 'curtain', label: 'Tenda', group: 'Decorazione', w: 160, d: 10, h: 260, color: '#ece6da', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'linen')] },
  { type: 'basket', label: 'Cesta', group: 'Decorazione', w: 40, d: 40, h: 40, color: '#b99467', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'main', 'cyl')] },
];

type Out = FurnitureDef & { sub: (typeof OUTDOOR_SUBS)[number] };

export const MORE_OUTDOOR: Out[] = [
  { type: 'out-table', label: 'Tavolo da esterno', group: 'Esterno', sub: 'Tavoli e sedie', catalog: 'garden-table', w: 160, d: 90, h: 74, color: '#a4754a', freestanding: true, passage: free, parts: (i) => table(i, 3) },
  { type: 'bistro-table', label: 'Tavolino bistrot', group: 'Esterno', sub: 'Tavoli e sedie', w: 60, d: 60, h: 72, color: '#3c4044', freestanding: true, passage: free, parts: (i) => [p(0, 0, i.h - 2, i.w, i.d, 2, 'metal', 'cyl'), p(0, 0, 0, 4, 4, i.h - 2, 'metal', 'cyl')] },
  { type: 'out-chair', label: 'Sedia da esterno', group: 'Esterno', sub: 'Tavoli e sedie', catalog: 'garden-chair', w: 55, d: 58, h: 82, color: '#a4754a', passage: free, parts: (i) => seat(i, 44), zones: (i) => [{ x: 0, y: -i.d / 2 - 15, w: i.w, d: 30, kind: 'seat', label: 'spazio per arretrare la sedia' }] },
  { type: 'out-sofa', label: 'Divanetto da esterno', group: 'Esterno', sub: 'Relax', catalog: 'garden-sofa', w: 150, d: 75, h: 72, color: '#b99467', passage: { min: 15, comfort: 22 }, parts: (i) => seat(i, 40), zones: seatZone },
  { type: 'out-armchair', label: 'Poltrona da esterno', group: 'Esterno', sub: 'Relax', w: 75, d: 75, h: 72, color: '#b99467', passage: { min: 15, comfort: 22 }, parts: (i) => seat(i, 40), zones: seatZone },
  { type: 'sunbed', label: 'Lettino prendisole', group: 'Esterno', sub: 'Relax', catalog: 'sunbed', w: 70, d: 195, h: 80, color: '#e3ddd0', passage: free, parts: (i) => [p(0, 0, 18, i.w, i.d, 12, 'main'), p(0, -i.d / 2 + 30, 30, i.w, 10, i.h - 30, 'cushion'), ...legs4(i.w, i.d, 18, 5)] },
  { type: 'hanging-chair', label: 'Poltrona sospesa', group: 'Esterno', sub: 'Relax', w: 100, d: 100, h: 195, color: '#b99467', passage: free, parts: (i) => [p(0, 0, 0, i.w * 0.8, i.d * 0.8, 3, 'dark', 'cyl'), p(0, -i.d / 2 + 4, 0, 5, 5, i.h, 'dark'), p(0, 0, 40, i.w * 0.75, i.d * 0.7, 90, 'main', 'round')] },
  { type: 'umbrella', label: 'Ombrellone', group: 'Esterno', sub: 'Ombra e luce', catalog: 'parasol', w: 250, d: 250, h: 240, color: '#e3ddd0', freestanding: true, passage: free, parts: (i) => [p(0, 0, 0, 45, 45, 8, 'dark'), p(0, 0, 8, 5, 5, i.h - 8, 'wood', 'cyl'), { ...p(0, 0, i.h - 45, i.w, i.d, 40, 'linen', 'cyl'), ghost: true }], footprint: () => [{ x: 0, y: 0, w: 50, d: 50 }] },
  { type: 'pergola', label: 'Pergola', group: 'Esterno', sub: 'Ombra e luce', w: 300, d: 300, h: 250, color: '#3c4044', freestanding: true, passage: free, parts: (i) => [...legs4(i.w, i.d, i.h - 12, 10, 'metal'), { ...p(0, 0, i.h - 12, i.w, i.d, 12, 'metal'), ghost: true }], footprint: (i) => [-1, 1].flatMap((sx) => [-1, 1].map((sy) => ({ x: sx * (i.w / 2 - 6), y: sy * (i.d / 2 - 6), w: 12, d: 12 }))) },
  { type: 'lantern', label: 'Lanterna', group: 'Esterno', sub: 'Ombra e luce', light: true, w: 25, d: 25, h: 45, color: '#3c4044', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h * 0.85, 'glass'), p(0, 0, i.h * 0.85, i.w * 0.6, i.d * 0.6, i.h * 0.15, 'dark', 'cyl')] },
  { type: 'string-lights', label: 'Catena di luci', group: 'Esterno', sub: 'Ombra e luce', light: true, w: 300, d: 4, h: 4, z: 230, color: '#f3e3b0', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'white')] },
  { type: 'planter', label: 'Fioriera', group: 'Esterno', sub: 'Piante e alberi', catalog: 'planter', w: 100, d: 40, h: 45, color: '#7a8a52', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h - 5, 'dark'), p(0, 0, i.h - 25, i.w - 4, i.d - 4, 25, 'green', 'round')] },
  { type: 'pot-plant', label: 'Vaso con pianta', group: 'Esterno', sub: 'Piante e alberi', w: 50, d: 50, h: 90, color: '#5c7a3a', passage: free, parts: (i) => [p(0, 0, 0, i.w * 0.7, i.d * 0.7, 35, 'ceramic', 'cyl'), p(0, 0, 35, i.w, i.d, i.h - 35, 'green', 'round')] },
  { type: 'olive-tree', label: 'Ulivo in vaso', group: 'Esterno', sub: 'Piante e alberi', w: 90, d: 90, h: 200, color: '#7c8c63', passage: free, parts: (i) => [p(0, 0, 0, i.w * 0.6, i.d * 0.6, 50, 'ceramic', 'cyl'), p(0, 0, 50, 8, 8, 70, 'wood', 'cyl'), p(0, 0, 110, i.w, i.d, i.h - 110, 'green', 'round')], footprint: (i) => [{ x: 0, y: 0, w: i.w * 0.6, d: i.d * 0.6 }] },
  { type: 'vertical-garden', label: 'Giardino verticale', group: 'Esterno', sub: 'Piante e alberi', w: 100, d: 20, h: 150, color: '#5c7a3a', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'green')] },
  { type: 'bbq', label: 'Barbecue', group: 'Esterno', sub: 'Barbecue e cucina', catalog: 'bbq', w: 120, d: 60, h: 115, color: '#2a2d31', passage: { min: 80, comfort: 100 }, parts: (i) => [p(0, 0, 0, i.w, i.d, 85, 'dark'), p(0, 0, 85, i.w * 0.55, i.d, 30, 'metal', 'round')] },
  { type: 'out-rug', label: 'Tappeto da esterno', group: 'Esterno', sub: 'Barbecue e cucina', w: 160, d: 230, h: 1, color: '#7f9a8c', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, 1, 'main')], footprint: () => [] },
  { type: 'storage-box', label: 'Baule contenitore', group: 'Esterno', sub: 'Barbecue e cucina', w: 130, d: 60, h: 60, color: '#6b6258', passage: { min: 50, comfort: 70 }, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h - 4, 'main'), p(0, 0, i.h - 4, i.w + 1, i.d + 1, 4, 'dark')] },
  { type: 'out-shower', label: 'Doccia da esterno', group: 'Esterno', sub: 'Barbecue e cucina', w: 45, d: 45, h: 215, color: '#a4754a', passage: { min: 60, comfort: 80 }, parts: (i) => [p(0, 0, 0, i.w, i.d, 4, 'wood'), p(0, -i.d / 2 + 4, 4, 8, 8, i.h - 4, 'wood'), p(0, 0, i.h - 4, 20, 20, 3, 'metal', 'cyl')] },
  ...GARDEN,
];

export const outdoorSub = (type: string) => MORE_OUTDOOR.find((f) => f.type === type)?.sub;
