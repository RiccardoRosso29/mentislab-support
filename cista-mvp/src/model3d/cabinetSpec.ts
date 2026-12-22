import type { CabColumn, Item } from '../model/types';
import type { Cabinet, MaterialKey, ModelSpec } from './spec';
import { defaultColumns } from './cabinet';
import { isCorner, legDepth } from '../model/runs';

/** i mobili che sono tutti lo stesso mobile componibile, con la base e i materiali di partenza di ognuno */
type Start = { base: Cabinet['base']; baseH: number; handle: Cabinet['handle']; body: MaterialKey; front: MaterialKey; detail: MaterialKey; doorStyle?: Cabinet['doorStyle']; top?: Cabinet['top']; back?: boolean };
const START: Record<string, Start> = {
  wardrobe: { base: 'plinth', baseH: 6, handle: 'bar', body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-nero' },
  sideboard: { base: 'taper', baseH: 16, handle: 'groove', body: 'rovere-chiaro', front: 'rovere-chiaro', detail: 'metallo-nero', doorStyle: 'slats' },
  'tv-unit': { base: 'taper', baseH: 12, handle: 'groove', body: 'rovere-chiaro', front: 'rovere-chiaro', detail: 'metallo-nero', doorStyle: 'slats' },
  bookcase: { base: 'plinth', baseH: 5, handle: 'none', body: 'rovere-chiaro', front: 'rovere-chiaro', detail: 'metallo-nero' },
  dresser: { base: 'taper', baseH: 14, handle: 'knob', body: 'rovere-chiaro', front: 'laminato-bianco', detail: 'rovere-chiaro' },
  nightstand: { base: 'taper', baseH: 13, handle: 'knob', body: 'rovere-chiaro', front: 'laminato-bianco', detail: 'rovere-chiaro' },
  'shoe-cabinet': { base: 'plinth', baseH: 5, handle: 'groove', body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-nero' },
  'drawer-unit': { base: 'plinth', baseH: 4, handle: 'groove', body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-nero' },
  'filing-cabinet': { base: 'plinth', baseH: 5, handle: 'bar', body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-nero' },
  'kitchen-base': { base: 'plinth', baseH: 10, handle: 'groove', body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-nero', top: { t: 3, over: 1.5, mat: 'rovere-chiaro' } },
  'kitchen-island': { base: 'plinth', baseH: 10, handle: 'groove', body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-nero', top: { t: 4, over: 3, mat: 'rovere-chiaro' } },
  'kitchen-corner': { base: 'plinth', baseH: 10, handle: 'groove', body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-nero', top: { t: 3, over: 1.5, mat: 'rovere-chiaro' } },
  'kitchen-wall-corner': { base: 'hidden', baseH: 0, handle: 'groove', body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-nero' },
  'kitchen-tall': { base: 'plinth', baseH: 10, handle: 'groove', body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-nero' },
  'bath-column': { base: 'plinth', baseH: 5, handle: 'groove', body: 'rovere-chiaro', front: 'laminato-bianco', detail: 'metallo-nero' },
  'kitchen-wall': { base: 'hidden', baseH: 0, handle: 'groove', body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-nero' },
};
export const isCabinet = (type: string) => type in START;
/** questi si chiamano per nome nel configuratore: sono i punti di partenza del «Mobile contenitore» */
export const CABINET_STARTS = ['wardrobe', 'bookcase', 'sideboard', 'tv-unit', 'dresser', 'nightstand', 'shoe-cabinet'] as const;

/** stringendo il mobile le colonne che scenderebbero sotto i 20 cm escono, partendo da destra */
const fitting = (cols: CabColumn[], w: number) => cols.slice(0, Math.max(1, Math.min(cols.length, Math.floor(w / 20))));

export function cabinetSpec(it: Item): Extract<ModelSpec, { family: 'cabinet' }> {
  const s = START[it.type];
  const c = it.config ?? {};
  const baseH = Math.min(s.baseH, it.h * 0.35);
  const thin = it.w < 45 || it.h < 45;
  return {
    family: 'cabinet',
    cols: c.modules?.length ? fitting(c.modules, it.w) : defaultColumns(it.type, it.w, it.h, c),
    side: thin ? 1.6 : 1.9,
    base: s.base,
    baseH,
    doorStyle: s.doorStyle ?? 'plain',
    handle: s.handle,
    back: true,
    top: s.top,
    join: it.link,
    corner: isCorner(it.type) ? Math.min(legDepth(it), it.w - 8, it.d - 8) : undefined,
    snack: it.type === 'kitchen-island' && it.d >= 85 ? 28 : undefined,
    sliding: it.type === 'wardrobe' && it.params?.sliding === 1 ? Math.max(2, Math.min(5, c.doors && it.w / c.doors > 60 ? c.doors : Math.round(it.w / 90))) : undefined,
    decor: it.type.startsWith('kitchen') ? 'dishes' : true,
    mats: { body: s.body, front: s.front, detail: s.detail },
    source: 'Mobile componibile: vani, ante e misure li scegli tu.',
  };
}
