import type { Item, Project } from './types';
import { toWorld, v } from './geometry';
import { collisions } from './edit';
import { defOf } from './furniture';

/**
 * Cambio di misure «da muro»: il retro del mobile resta dov'è (un divano più profondo cresce verso la stanza, non
 * dentro la parete). In larghezza cresce dai due lati; se così urta qualcosa, si prova a tenere fermo un fianco.
 */
export function resizeItem(p: Project, prev: Item, next: Item): Item {
  const dw = next.w - prev.w;
  const dd = next.d - prev.d;
  if (!dw && !dd) return { ...next, x: prev.x, y: prev.y };
  const free = !!defOf(next.type).freestanding || next.type === 'rug';
  const at = (sx: number): Item => {
    const c = toWorld({ o: v(prev.x, prev.y), rot: next.rot }, v((sx * dw) / 2, free ? 0 : dd / 2));
    return { ...next, x: Math.round(c.x * 10) / 10, y: Math.round(c.y * 10) / 10 };
  };
  const hits = (it: Item) => collisions({ ...p, items: p.items.map((o) => (o.id === it.id ? it : o)) }).has(it.id);
  const mid = at(0);
  if (dw <= 0 || free || !hits(mid)) return mid;
  // fianco sinistro fermo (cresce a destra), poi il contrario
  return [1, -1].map(at).find((it) => !hits(it)) ?? mid;
}

type Range = { min: number; max: number };
const LIMITS: Record<string, { w?: Range; d?: Range; h?: Range }> = {
  sofa: { w: { min: 120, max: 400 }, d: { min: 70, max: 130 }, h: { min: 60, max: 110 } },
  'sofa-bed': { w: { min: 120, max: 320 }, d: { min: 75, max: 130 }, h: { min: 60, max: 110 } },
  'sofa-chaise': { w: { min: 190, max: 420 }, d: { min: 75, max: 130 }, h: { min: 60, max: 110 } },
  wardrobe: { w: { min: 50, max: 400 }, d: { min: 35, max: 75 }, h: { min: 160, max: 280 } },
  bookcase: { w: { min: 30, max: 300 }, d: { min: 18, max: 60 }, h: { min: 40, max: 280 } },
  sideboard: { w: { min: 60, max: 320 }, d: { min: 28, max: 65 }, h: { min: 45, max: 160 } },
  'tv-unit': { w: { min: 60, max: 360 }, d: { min: 28, max: 60 }, h: { min: 25, max: 80 } },
  dresser: { w: { min: 40, max: 240 }, d: { min: 30, max: 65 }, h: { min: 50, max: 150 } },
  nightstand: { w: { min: 28, max: 90 }, d: { min: 25, max: 55 }, h: { min: 30, max: 80 } },
  'shoe-cabinet': { w: { min: 40, max: 200 }, d: { min: 15, max: 50 }, h: { min: 50, max: 220 } },
  'kitchen-base': { w: { min: 30, max: 420 }, d: { min: 50, max: 80 }, h: { min: 80, max: 98 } },
  'kitchen-wall': { w: { min: 30, max: 420 }, d: { min: 28, max: 45 }, h: { min: 30, max: 120 } },
  'kitchen-island': { w: { min: 90, max: 360 }, d: { min: 60, max: 130 }, h: { min: 80, max: 110 } },
  'kitchen-corner': { w: { min: 75, max: 125 }, d: { min: 75, max: 125 }, h: { min: 80, max: 98 } },
  'kitchen-wall-corner': { w: { min: 52, max: 125 }, d: { min: 52, max: 125 }, h: { min: 30, max: 120 } },
  'kitchen-tall': { w: { min: 30, max: 90 }, d: { min: 50, max: 70 }, h: { min: 190, max: 260 } },
  'cooker': { w: { min: 50, max: 120 }, d: { min: 50, max: 70 }, h: { min: 82, max: 95 } },
  'hood': { w: { min: 45, max: 120 }, d: { min: 30, max: 60 }, h: { min: 30, max: 120 } },
  'microwave': { w: { min: 42, max: 60 }, d: { min: 28, max: 50 }, h: { min: 22, max: 40 } },
  'coffee-machine': { w: { min: 12, max: 45 }, d: { min: 22, max: 50 }, h: { min: 20, max: 50 } },
  'bin': { w: { min: 20, max: 80 }, d: { min: 20, max: 50 }, h: { min: 25, max: 90 } },
  'trolley': { w: { min: 35, max: 100 }, d: { min: 28, max: 60 }, h: { min: 60, max: 100 } },
  'pedestal-sink': { w: { min: 40, max: 80 }, d: { min: 32, max: 55 }, h: { min: 78, max: 95 } },
  'bath-mirror': { w: { min: 40, max: 200 }, h: { min: 40, max: 140 } },
  'towel-warmer': { w: { min: 35, max: 80 }, h: { min: 60, max: 190 } },
  'bath-column': { w: { min: 25, max: 60 }, d: { min: 20, max: 45 }, h: { min: 100, max: 220 } },
  'bunk-bed': { w: { min: 90, max: 150 }, d: { min: 175, max: 220 }, h: { min: 140, max: 200 } },
  'changing-table': { w: { min: 60, max: 130 }, d: { min: 45, max: 80 }, h: { min: 82, max: 105 } },
  'kids-table': { w: { min: 80, max: 170 }, d: { min: 50, max: 110 }, h: { min: 42, max: 65 } },
  'teepee': { w: { min: 80, max: 160 }, d: { min: 80, max: 160 }, h: { min: 120, max: 200 } },
  'fireplace': { w: { min: 80, max: 220 }, d: { min: 20, max: 70 }, h: { min: 80, max: 160 } },
  'pellet-stove': { w: { min: 40, max: 110 }, d: { min: 25, max: 70 }, h: { min: 75, max: 130 } },
  'air-conditioner': { w: { min: 65, max: 130 }, d: { min: 16, max: 32 }, h: { min: 25, max: 40 } },
  'ceiling-fan': { w: { min: 75, max: 170 }, d: { min: 75, max: 170 }, h: { min: 25, max: 60 } },
  'computer': { w: { min: 45, max: 100 }, d: { min: 20, max: 65 }, h: { min: 35, max: 70 } },
  'laptop': { w: { min: 28, max: 42 }, d: { min: 20, max: 30 }, h: { min: 18, max: 28 } },
  'boiler': { w: { min: 30, max: 65 }, d: { min: 25, max: 55 }, h: { min: 45, max: 130 } },
  'laundry-sink': { w: { min: 40, max: 90 }, d: { min: 40, max: 65 }, h: { min: 80, max: 100 } },
  'metal-shelf': { w: { min: 60, max: 200 }, d: { min: 25, max: 60 }, h: { min: 120, max: 240 } },
  'wall-mirror': { w: { min: 30, max: 180 }, h: { min: 30, max: 200 } },
  'wall-clock': { w: { min: 18, max: 100 }, h: { min: 18, max: 100 } },
  'treadmill': { w: { min: 60, max: 95 }, d: { min: 120, max: 210 }, h: { min: 110, max: 165 } },
  'room-divider': { w: { min: 90, max: 280 }, d: { min: 20, max: 60 }, h: { min: 120, max: 220 } },
  'whiteboard': { w: { min: 45, max: 240 }, h: { min: 40, max: 130 } },
  armchair: { w: { min: 60, max: 120 }, d: { min: 65, max: 110 }, h: { min: 65, max: 110 } },
  chair: { w: { min: 38, max: 65 }, d: { min: 40, max: 65 }, h: { min: 70, max: 110 } },
  stool: { w: { min: 28, max: 55 }, d: { min: 28, max: 55 }, h: { min: 40, max: 115 } },
  'dining-table': { w: { min: 60, max: 320 }, d: { min: 60, max: 160 }, h: { min: 65, max: 110 } },
  'coffee-table': { w: { min: 40, max: 180 }, d: { min: 35, max: 120 }, h: { min: 25, max: 60 } },
  'side-table': { w: { min: 25, max: 80 }, d: { min: 25, max: 80 }, h: { min: 35, max: 75 } },
  console: { w: { min: 60, max: 220 }, d: { min: 20, max: 55 }, h: { min: 65, max: 100 } },
  desk: { w: { min: 70, max: 260 }, d: { min: 45, max: 100 }, h: { min: 65, max: 125 } },
  bed: { w: { min: 125, max: 220 }, d: { min: 180, max: 240 }, h: { min: 40, max: 160 } },
  'bed-single': { w: { min: 75, max: 135 }, d: { min: 170, max: 240 }, h: { min: 40, max: 160 } },
  toilet: { w: { min: 33, max: 45 }, d: { min: 46, max: 75 }, h: { min: 75, max: 120 } },
  bidet: { w: { min: 33, max: 45 }, d: { min: 46, max: 65 } },
  vanity: { w: { min: 45, max: 200 }, d: { min: 35, max: 60 }, h: { min: 78, max: 110 } },
  bathtub: { w: { min: 120, max: 200 }, d: { min: 65, max: 110 }, h: { min: 48, max: 70 } },
  shower: { w: { min: 70, max: 200 }, d: { min: 70, max: 120 }, h: { min: 185, max: 220 } },
  'washing-machine': { w: { min: 40, max: 70 }, d: { min: 40, max: 70 }, h: { min: 80, max: 95 } },
  dryer: { w: { min: 40, max: 70 }, d: { min: 40, max: 70 }, h: { min: 80, max: 95 } },
  fridge: { w: { min: 50, max: 125 }, d: { min: 55, max: 85 }, h: { min: 85, max: 210 } },
  'oven-column': { w: { min: 50, max: 90 }, d: { min: 50, max: 70 }, h: { min: 180, max: 260 } },
  'office-chair': { w: { min: 50, max: 80 }, d: { min: 50, max: 80 }, h: { min: 85, max: 135 } },
  crib: { w: { min: 50, max: 85 }, d: { min: 85, max: 150 }, h: { min: 75, max: 110 } },
  piano: { w: { min: 110, max: 165 }, h: { min: 80, max: 135 } },
};

/** corsa dei cursori: misure sensate per il tipo di mobile (scrivendo il numero si può andare oltre) */
export function dimRange(it: Item, k: 'w' | 'd' | 'h'): Range {
  const def = defOf(it.type);
  const base = LIMITS[it.type]?.[k] ?? { min: Math.max(1, Math.round(def[k] * 0.45)), max: Math.max(def[k] + 10, Math.round(def[k] * 2)) };
  return { min: Math.min(base.min, Math.floor(it[k])), max: Math.max(base.max, Math.ceil(it[k])) };
}

/** da questa larghezza in su un letto è matrimoniale (o a una piazza e mezza) */
export const MIN_BED = 125;
export type Preset = { label: string; w: number; d?: number; /** la misura appartiene a un'altra variante dello stesso mobile */ type?: string; shape?: 'round' | 'soft' };
const bedPreset = (w: number, l = 200): Preset => ({ label: `${w} × ${l}`, w: w + 12, d: l + 16, type: w + 12 >= MIN_BED ? 'bed' : 'bed-single' });
const BEDS = [80, 90, 120, 140, 160, 180].map((w) => bedPreset(w));
const PRESETS: Record<string, Preset[]> = {
  sofa: [{ label: '2 posti', w: 165 }, { label: '3 posti', w: 215 }, { label: '4 posti', w: 270 }],
  'sofa-bed': [{ label: '2 posti', w: 165 }, { label: '3 posti', w: 215 }],
  'sofa-chaise': [{ label: '2 posti + chaise', w: 235 }, { label: '3 posti + chaise', w: 285 }],
  bed: BEDS,
  'bed-single': BEDS,
  wardrobe: [{ label: '100 cm', w: 100 }, { label: '150 cm', w: 150 }, { label: '200 cm', w: 200 }, { label: '250 cm', w: 250 }],
  bookcase: [{ label: '40 cm', w: 40 }, { label: '80 cm', w: 80 }, { label: '120 cm', w: 120 }],
  'dining-table': [{ label: '4 persone', w: 120, d: 80 }, { label: '6 persone', w: 160, d: 90 }, { label: '8 persone', w: 200, d: 100 }, { label: 'Tondo Ø 110', w: 110, d: 110, shape: 'round' }],
  'coffee-table': [{ label: '90 × 50', w: 90, d: 50 }, { label: '120 × 60', w: 120, d: 60 }, { label: 'Tondo Ø 80', w: 80, d: 80, shape: 'round' }],
  sideboard: [{ label: '120 cm', w: 120 }, { label: '160 cm', w: 160 }, { label: '200 cm', w: 200 }],
  'tv-unit': [{ label: '120 cm', w: 120 }, { label: '160 cm', w: 160 }, { label: '200 cm', w: 200 }],
  'kitchen-base': [30, 45, 60, 80, 90].map((w) => ({ label: `${w} cm`, w })),
  'kitchen-wall': [30, 45, 60, 80, 90].map((w) => ({ label: `${w} cm`, w })),
  'kitchen-tall': [45, 60].map((w) => ({ label: `${w} cm`, w })),
  'wall-mirror': [{ label: 'Ø 60', w: 60 }, { label: 'Ø 80', w: 80 }, { label: 'Ø 100', w: 100 }],
  desk: [{ label: '100 × 60', w: 100, d: 60 }, { label: '120 × 60', w: 120, d: 60 }, { label: '140 × 70', w: 140, d: 70 }],
};
export const presetsFor = (type: string) => PRESETS[type] ?? [];
