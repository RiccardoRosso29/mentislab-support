import { defOf } from '../model/furniture';
import type { Item } from '../model/types';
import { buildPieces } from './build';
import { genericModel } from './generic';

export type Bulbs = { /** lampadine a vista: centro e diametro, cm dal pavimento */ glow: { x: number; y: number; z: number; dia: number }[]; /** punto da cui parte la luce */ light: [number, number, number] };

/** Dove sono le lampadine di una lampada, prese dal suo modello: seguono paralume, braccio, misure e rotazione. */
export function bulbsOf(it: Item): Bulbs {
  const d = defOf(it.type);
  const z0 = it.z ?? d.z ?? 0;
  const g = genericModel(it);
  const ps = g ? buildPieces(g.spec, g.dims).filter((p) => p.mat === 'led' || (p.mat === 'opale' && p.shape === 'lathe')) : [];
  const a = (it.rot * Math.PI) / 180;
  const at = (x: number, y: number) => ({ x: it.x + x * Math.cos(a) - y * Math.sin(a), y: it.y + x * Math.sin(a) + y * Math.cos(a) });
  if (!ps.length) return { glow: [], light: [it.x, it.y, z0 + it.h * 0.75] };
  const mean = (f: (p: (typeof ps)[number]) => number) => ps.reduce((s, p) => s + f(p), 0) / ps.length;
  const c = at(mean((p) => p.x), mean((p) => p.y));
  // da soffitto la luce esce da sotto; per le altre resta all'altezza della lampadina
  const z = d.ceiling ? Math.min(...ps.map((p) => p.z)) - 6 : mean((p) => p.z + p.h / 2);
  const glow = ps.filter((p) => p.mat === 'led' && p.shape === 'lathe').map((p) => ({ ...at(p.x, p.y), z: z0 + p.z + p.h / 2, dia: Math.min(p.w, p.d) }));
  return { glow, light: [c.x, c.y, z0 + z] };
}
