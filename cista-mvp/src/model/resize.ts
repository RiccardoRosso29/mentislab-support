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
  bed: { w: { min: 90, max: 220 }, d: { min: 180, max: 240 }, h: { min: 40, max: 160 } },
  'bed-single': { w: { min: 75, max: 140 }, d: { min: 170, max: 240 }, h: { min: 40, max: 160 } },
};

/** corsa dei cursori: misure sensate per il tipo di mobile (scrivendo il numero si può andare oltre) */
export function dimRange(it: Item, k: 'w' | 'd' | 'h'): Range {
  const def = defOf(it.type);
  const base = LIMITS[it.type]?.[k] ?? { min: Math.max(1, Math.round(def[k] * 0.45)), max: Math.max(def[k] + 10, Math.round(def[k] * 2)) };
  return { min: Math.min(base.min, Math.floor(it[k])), max: Math.max(base.max, Math.ceil(it[k])) };
}

export type Preset = { label: string; w: number; d?: number };
const bedPreset = (w: number, l = 200): Preset => ({ label: `Materasso ${w} × ${l}`, w: w + 12, d: l + 16 });
const PRESETS: Record<string, Preset[]> = {
  sofa: [{ label: '2 posti', w: 165 }, { label: '3 posti', w: 215 }, { label: '4 posti', w: 270 }],
  'sofa-bed': [{ label: '2 posti', w: 165 }, { label: '3 posti', w: 215 }],
  'sofa-chaise': [{ label: '2 posti + chaise', w: 235 }, { label: '3 posti + chaise', w: 285 }],
  bed: [bedPreset(140), bedPreset(160), bedPreset(180)],
  'bed-single': [bedPreset(80), bedPreset(90), bedPreset(120)],
  wardrobe: [{ label: '100 cm', w: 100 }, { label: '150 cm', w: 150 }, { label: '200 cm', w: 200 }, { label: '250 cm', w: 250 }],
  bookcase: [{ label: '40 cm', w: 40 }, { label: '80 cm', w: 80 }, { label: '120 cm', w: 120 }],
  'dining-table': [{ label: '4 persone', w: 120, d: 80 }, { label: '6 persone', w: 160, d: 90 }, { label: '8 persone', w: 200, d: 100 }],
  desk: [{ label: '100 × 60', w: 100, d: 60 }, { label: '120 × 60', w: 120, d: 60 }, { label: '140 × 70', w: 140, d: 70 }],
};
export const presetsFor = (type: string) => PRESETS[type] ?? [];
