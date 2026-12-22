import type { Item } from './types';
import type { FurnitureDef, Mat, Part } from './furniture';
import { worktopParts } from './kitchen';

/**
 * Moduli della cucina e mobili che mancavano: piccoli elettrodomestici, bagno, camerette, clima, lavanderia, studio,
 * casse e giradischi, sport e animali. Qui la sagoma in pianta; i modelli 3D sono in model3d/craft/home.ts.
 */
const p = (x: number, y: number, z: number, w: number, d: number, h: number, mat: Mat, shape?: Part['shape']): Part => ({ x, y, z, w, d, h, mat, shape });
const box = (mat: Mat = 'main') => (i: Item): Part[] => [p(0, 0, 0, i.w, i.d, i.h, mat)];
const round = (mat: Mat = 'main') => (i: Item): Part[] => [p(0, 0, 0, i.w, i.d, i.h, mat, 'cyl')];
const free = { min: 0, comfort: 0 };
const front = { min: 60, comfort: 80 };
const legD = (i: Item, def: number) => Math.min(i.params?.leg ?? def, i.w, i.d);
/** ingombro a L: braccio lungo il primo muro e braccio lungo l'altro, con l'angolo dietro a sinistra */
const ell = (def: number) => (i: Item) => {
  const g = legD(i, def);
  return [{ x: 0, y: -i.d / 2 + g / 2, w: i.w, d: g }, ...(i.d - g > 1 ? [{ x: -i.w / 2 + g / 2, y: g / 2, w: g, d: i.d - g }] : [])];
};
const ellParts = (def: number, mat: Mat) => (i: Item): Part[] => ell(def)(i).map((r) => p(r.x, r.y, 0, r.w, r.d, i.h, mat));

export const EXTRA_INDOOR: FurnitureDef[] = [
  // ---- cucina a moduli ----
  { type: 'kitchen-corner', label: 'Base ad angolo', group: 'Cucina', w: 90, d: 90, h: 90, color: '#e9e6df', passage: free, params: { leg: 60 }, config: { modules: [{ w: 1, cells: [{ k: 'door', h: 1, n: 1 }] }] }, footprint: ell(60), parts: ellParts(60, 'white') },
  { type: 'kitchen-wall-corner', label: 'Pensile ad angolo', group: 'Cucina', w: 62, d: 62, h: 70, z: 150, color: '#e9e6df', passage: free, params: { leg: 35 }, config: { modules: [{ w: 1, cells: [{ k: 'door', h: 1, n: 1 }] }] }, footprint: ell(35), parts: ellParts(35, 'main') },
  { type: 'kitchen-tall', label: 'Colonna da cucina', group: 'Cucina', w: 60, d: 60, h: 215, color: '#e9e6df', passage: free, config: { modules: [{ w: 1, cells: [{ k: 'door', h: 1, n: 1 }, { k: 'door', h: 2, n: 1 }] }] }, parts: (i) => [...box()(i), ...worktopParts(i)] },
  // ---- cucina: elettrodomestici e accessori ----
  { type: 'cooker', label: 'Cucina a gas con forno', group: 'Cucina', w: 60, d: 60, h: 90, color: '#d6d7d8', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h - 1, 'metal'), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => p(a * i.w * 0.24, b * i.d * 0.2, i.h - 1, 15, 15, 1, 'dark', 'cyl')))], zones: (i) => [{ x: 0, y: i.d / 2 + 25, w: i.w, d: 50, kind: 'door', label: 'sportello del forno' }] },
  { type: 'hood', label: 'Cappa a parete', group: 'Cucina', w: 90, d: 48, h: 75, z: 160, color: '#d6d7d8', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, 6, 'metal'), p(0, -i.d / 2 + 14, 6, 28, 28, i.h - 6, 'metal')] },
  { type: 'microwave', label: 'Forno a microonde', group: 'Cucina', w: 48, d: 36, h: 28, z: 90, color: '#2b2d30', passage: free, parts: box('dark') },
  { type: 'coffee-machine', label: 'Macchina del caffè', group: 'Cucina', w: 26, d: 38, h: 34, z: 90, color: '#d6d7d8', passage: free, parts: box('metal') },
  { type: 'bin', label: 'Pattumiera per differenziata', group: 'Cucina', w: 60, d: 34, h: 62, color: '#3c4044', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'dark'), p(0, 0, i.h, 0.6, i.d, 0.2, 'white')] },
  { type: 'trolley', label: 'Carrello da cucina', group: 'Cucina', w: 60, d: 40, h: 86, color: '#b98f5d', passage: free, parts: box('wood') },
  // ---- bagno ----
  { type: 'pedestal-sink', label: 'Lavabo a colonna', group: 'Bagno', w: 60, d: 48, h: 86, color: '#fbfbf9', passage: { min: 55, comfort: 70 }, parts: (i) => [p(0, 0, i.h - 18, i.w, i.d, 18, 'ceramic', 'round'), p(0, 3, i.h - 4, i.w * 0.68, i.d * 0.55, 4.2, 'white', 'cyl')] },
  { type: 'bath-mirror', label: 'Specchio da bagno', group: 'Bagno', w: 80, d: 4, h: 70, z: 110, color: '#c7d2d6', passage: free, parts: box('glass') },
  { type: 'towel-warmer', label: 'Scaldasalviette', group: 'Bagno', w: 50, d: 10, h: 120, z: 50, color: '#f4f4f2', passage: free, parts: box('white') },
  { type: 'bath-column', label: 'Colonna da bagno', group: 'Bagno', w: 35, d: 32, h: 170, color: '#f1ede6', passage: { min: 50, comfort: 65 }, config: { modules: [{ w: 1, cells: [{ k: 'door', h: 3, n: 1 }, { k: 'open', h: 1.4, n: 0 }, { k: 'drawers', h: 1.4, n: 1 }] }] }, parts: box() },
  // ---- camere e camerette ----
  { type: 'bunk-bed', label: 'Letto a castello', group: 'Camera', w: 98, d: 208, h: 165, color: '#d9c7a8', passage: { min: 60, comfort: 80 }, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'wood'), p(0, 0, i.h - 20, i.w - 10, i.d - 10, 20.2, 'linen', 'round')] },
  { type: 'changing-table', label: 'Fasciatoio', group: 'Camera', w: 80, d: 50, h: 95, color: '#f1ede6', passage: front, parts: (i) => [...box()(i), p(0, 0, i.h, i.w - 12, i.d - 8, 0.4, 'linen', 'round')] },
  { type: 'kids-table', label: 'Tavolino con sedie da bimbi', group: 'Camera', w: 60, d: 110, h: 54, color: '#d9c7a8', freestanding: true, passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d * 0.5, i.h * 0.9, 'main', 'round'), ...[-1, 1].map((s) => p(0, s * (i.d / 2 - 14), 0, 28, 28, i.h * 0.55, 'wood', 'round'))] },
  { type: 'teepee', label: 'Tenda da gioco', group: 'Camera', w: 110, d: 110, h: 150, color: '#ece6da', passage: free, parts: box('linen') },
  // ---- clima ----
  { type: 'fireplace', label: 'Camino', group: 'Soggiorno', w: 130, d: 45, h: 110, color: '#ded8cc', passage: { min: 80, comfort: 100 }, parts: (i) => [...box()(i), p(0, i.d / 2 - 8, i.h, i.w * 0.5, 15, 0.2, 'dark')] },
  { type: 'pellet-stove', label: 'Stufa a pellet', group: 'Soggiorno', w: 52, d: 55, h: 105, color: '#3c4044', passage: { min: 80, comfort: 100 }, parts: box('dark') },
  { type: 'air-conditioner', label: 'Condizionatore a parete', group: 'Soggiorno', w: 85, d: 21, h: 29, z: 215, color: '#f7f7f5', passage: free, parts: box('white') },
  { type: 'ceiling-fan', label: 'Ventilatore a soffitto', group: 'Illuminazione', ceiling: true, light: true, w: 130, d: 130, h: 38, z: 232, color: '#b98f5d', passage: free, parts: (i) => [{ ...p(0, 0, 0, i.w, 14, 4, 'wood'), ghost: true }, { ...p(0, 0, 0, 14, i.d, 4, 'wood'), ghost: true }, p(0, 0, 0, 24, 24, 8, 'white', 'cyl')] },
  // ---- soggiorno e studio ----
  { type: 'speaker', label: 'Cassa acustica', group: 'Soggiorno', w: 24, d: 30, h: 95, color: '#2b2d30', passage: free, parts: box('dark') },
  { type: 'record-player', label: 'Giradischi', group: 'Soggiorno', w: 44, d: 36, h: 14, z: 60, color: '#6b4a32', passage: free, parts: (i) => [...box('wood')(i), p(-4, 0, i.h, 30, 30, 0.3, 'dark', 'cyl')] },
  { type: 'room-divider', label: 'Paravento', group: 'Soggiorno', w: 150, d: 36, h: 175, color: '#b98f5d', freestanding: true, passage: free, parts: box('wood') },
  { type: 'computer', label: 'Computer con schermo', group: 'Studio', w: 62, d: 42, h: 50, z: 75, color: '#2b2d30', passage: free, parts: (i) => [p(0, -i.d / 2 + 8, 10, i.w, 4, i.h - 10, 'screen'), p(-4, i.d / 2 - 8, 0, 42, 14, 2, 'white')] },
  { type: 'laptop', label: 'Portatile', group: 'Studio', w: 34, d: 32, h: 23, z: 75, color: '#c9cbcd', passage: free, parts: (i) => [p(0, 3, 0, i.w, i.d - 8, 2, 'metal')] },
  { type: 'printer', label: 'Stampante', group: 'Studio', w: 44, d: 38, h: 20, z: 75, color: '#f4f4f2', passage: free, parts: box('white') },
  { type: 'whiteboard', label: 'Lavagna da parete', group: 'Studio', w: 120, d: 5, h: 80, z: 100, color: '#fafafa', passage: free, parts: box('white') },
  // ---- ingresso, lavanderia e servizio ----
  { type: 'laundry-sink', label: 'Lavatoio', group: 'Ingresso e servizio', w: 60, d: 50, h: 88, color: '#fbfbf9', passage: { min: 55, comfort: 70 }, parts: (i) => [...box('ceramic')(i), p(0, 3, i.h, i.w - 12, i.d - 16, 0.3, 'white', 'round')] },
  { type: 'boiler', label: 'Caldaia o scaldabagno', group: 'Ingresso e servizio', w: 44, d: 34, h: 74, z: 140, color: '#f7f7f5', passage: free, parts: box('white') },
  { type: 'ironing-board', label: 'Asse da stiro', group: 'Ingresso e servizio', w: 130, d: 40, h: 92, color: '#8fa3ad', freestanding: true, passage: free, parts: (i) => [p(0, 0, i.h - 6, i.w, i.d, 6, 'cushion', 'round')] },
  { type: 'drying-rack-floor', label: 'Stendino a cavalletto', group: 'Ingresso e servizio', w: 175, d: 55, h: 100, color: '#e4e6e7', freestanding: true, passage: free, parts: (i) => [...[-1, 1].map((s) => p(0, s * (i.d / 2 - 1), i.h - 4, i.w, 2, 2, 'metal')), ...[-3, -2, -1, 0, 1, 2, 3].map((k) => p((k * i.w) / 7, 0, i.h - 4, 1, i.d, 2, 'metal'))] },
  { type: 'metal-shelf', label: 'Scaffale in metallo', group: 'Ingresso e servizio', w: 90, d: 40, h: 180, color: '#aeb2b5', passage: { min: 50, comfort: 65 }, parts: box('metal') },
  { type: 'umbrella-stand', label: 'Portaombrelli', group: 'Ingresso e servizio', w: 24, d: 24, h: 70, color: '#3a3f44', passage: free, parts: round('dark') },
  // ---- decorazione ----
  { type: 'wall-mirror', label: 'Specchio da parete', group: 'Decorazione', w: 70, d: 4, h: 70, z: 120, color: '#c8b28a', passage: free, parts: box('glass') },
  { type: 'wall-clock', label: 'Orologio da parete', group: 'Decorazione', w: 40, d: 5, h: 40, z: 175, color: '#f7f5f0', passage: free, parts: box('white') },
  { type: 'vase', label: 'Vaso con fiori', group: 'Decorazione', w: 26, d: 26, h: 48, z: 75, color: '#e9e2d4', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'green', 'cyl')] },
  // ---- sport e animali ----
  { type: 'treadmill', label: 'Tapis roulant', group: 'Soggiorno', w: 80, d: 175, h: 135, color: '#2b2d30', passage: { min: 40, comfort: 60 }, parts: (i) => [p(0, 0, 0, i.w, i.d, 18, 'dark'), p(0, 0, 18, i.w * 0.6, i.d - 20, 0.3, 'metal')] },
  { type: 'exercise-bike', label: 'Cyclette', group: 'Soggiorno', w: 52, d: 105, h: 130, color: '#2b2d30', passage: { min: 30, comfort: 50 }, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'dark', 'round')] },
  { type: 'pet-bed', label: 'Cuccia', group: 'Soggiorno', w: 75, d: 60, h: 20, color: '#cdbfa8', passage: free, parts: (i) => [p(0, 0, 0, i.w, i.d, i.h, 'cushion', 'round'), p(0, 0, i.h, i.w * 0.62, i.d * 0.58, 0.3, 'linen', 'round')] },
  { type: 'cat-tree', label: 'Tiragraffi', group: 'Soggiorno', w: 55, d: 50, h: 130, color: '#cdbfa8', passage: free, parts: (i) => [...box('cushion')(i), p(0, 0, i.h, 30, 30, 0.3, 'linen', 'cyl')] },
];
