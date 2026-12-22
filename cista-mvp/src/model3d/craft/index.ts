import type { Dims, Piece } from '../build';
import type { Craft as CraftSpec, MaterialKey, ModelSpec } from '../spec';
import type { FurnitureStyle, Item } from '../../model/types';
import type { Craft, Mats, OptDef, Opts } from './kit';
import { LIGHTS } from './lights';
import { BATH } from './bath';
import { APPLIANCES } from './appliances';
import { DECOR } from './decor';
import { OUTDOOR_CRAFTS } from './outdoor';
import { GARDEN } from './garden';
import { HOME } from './home';

const ALL = { ...LIGHTS, ...BATH, ...APPLIANCES, ...DECOR, ...OUTDOOR_CRAFTS, ...GARDEN, ...HOME };
export const craftOf = (type: string): Craft | undefined => ALL[type as Item['type']];
export const CRAFT_TYPES = Object.keys(ALL);

/** valore di partenza di un'opzione */
const start = (d: OptDef, m: Dims) => ('on' in d ? d.on : typeof d.def === 'function' ? d.def(m) : d.def);
/** limiti di un'opzione numerica, null per le altre */
export const limitsOf = (d: OptDef, m: Dims): [number, number] | null => {
  if ('range' in d) return d.range(m);
  if (!('count' in d)) return null;
  return typeof d.count === 'function' ? d.count(m) : d.count;
};
/** opzioni complete e sempre valide: scelte dell'utente, poi dello stile, poi di partenza */
export function craftOpts(kind: string, m: Dims, chosen: Opts = {}): Opts {
  const out: Opts = {};
  for (const d of craftOf(kind)!.opts) {
    let v = chosen[d.k] ?? start(d, m);
    if ('of' in d && !(String(v) in d.of)) v = d.def;
    const lim = limitsOf(d, m);
    if (lim) v = Math.min(Math.max(lim[0], lim[1]), Math.max(lim[0], Number(v) || lim[0]));
    out[d.k] = v;
  }
  return out;
}
export const craftSpec = (it: Pick<Item, 'type'>): ModelSpec | null => {
  const c = craftOf(it.type);
  return c ? { family: 'craft', kind: it.type, opt: {}, mats: { ...c.mats }, source: 'Modello nostro: proporzioni tipiche, misure dalla pianta.' } : null;
};
export const craftStyle = (kind: string, style: FurnitureStyle): Opts => craftOf(kind)?.styles?.[style] ?? {};
/** i materiali tra cui scegliere, secondo le opzioni di adesso */
export function craftMats(kind: string, o: Opts): { key: keyof Mats; label: string; options: MaterialKey[] }[] {
  const pick = craftOf(kind)?.pick ?? {};
  return (['body', 'front', 'detail'] as const).flatMap((key) => {
    const p = pick[key];
    const d = typeof p === 'function' ? p(o) : p;
    return d ? [{ key, label: d[0], options: d[1] }] : [];
  });
}
export function craftPieces(s: CraftSpec, m: Dims, mats: Mats): Piece[] {
  return craftOf(s.kind)!
    .make({ ...m, ...mats, o: craftOpts(s.kind, m, s.opt) })
    .filter((p) => p.w > 0 && p.d > 0 && p.h > 0);
}
