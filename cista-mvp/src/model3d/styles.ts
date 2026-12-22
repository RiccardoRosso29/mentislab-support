import type { FurnitureStyle } from '../model/types';
import type { MaterialKey, ModelSpec } from './spec';
import type { Dims } from './build';
import { craftMats, craftOf, craftOpts, craftStyle } from './craft';

/**
 * Stili dei mobili generici: lo stesso mobile (stesso ingombro, stessa famiglia costruttiva)
 * con altri materiali, gambe, braccioli e maniglie. I modelli craft cambiano solo dove il modello lo prevede.
 */
export const FURNITURE_STYLES: { id: FurnitureStyle; label: string; hint: string; swatch: [string, string] }[] = [
  { id: 'moderno', label: 'Moderno', hint: 'Bianco, rovere e grigio', swatch: ['#f1f0eb', '#a8a9a6'] },
  { id: 'scandinavo', label: 'Scandinavo', hint: 'Frassino e bouclé, gambe affusolate', swatch: ['#d8c3a0', '#ece6da'] },
  { id: 'classico', label: 'Classico', hint: 'Ciliegio, jacquard e ottone', swatch: ['#b06f48', '#b9a98c'] },
  { id: 'industriale', label: 'Industriale', hint: 'Rovere nero, ferro e pelle cognac', swatch: ['#2c2926', '#a8673a'] },
  { id: 'naturale', label: 'Naturale', hint: 'Legno caldo, velluto a coste, bambù', swatch: ['#c49f69', '#7a6a4f'] },
  { id: 'scuro', label: 'Elegante scuro', hint: 'Velluto blu, noce e nero', swatch: ['#2f4462', '#26282b'] },
];

type Role = 'wood' | 'white' | 'fabric' | 'metal';
const ROLE: Partial<Record<MaterialKey, Role>> = {
  'rovere-chiaro': 'wood',
  'rovere-sonoma': 'wood',
  noce: 'wood',
  'marrone-nero': 'wood',
  'laminato-bianco': 'white',
  'mordente-bianco': 'white',
  'tessuto-grigio-chiaro': 'fabric',
  'tessuto-grigio-scuro': 'fabric',
  'tessuto-beige': 'fabric',
  'tessuto-verde': 'fabric',
  'velluto-blu': 'fabric',
  cuoio: 'fabric',
  boucle: 'fabric',
  'velluto-coste': 'fabric',
  jacquard: 'fabric',
  'pelle-cognac': 'fabric',
  'pelle-marrone': 'fabric',
  frassino: 'wood',
  ciliegio: 'wood',
  'rovere-nero': 'wood',
  bambu: 'wood',
  'metallo-nero': 'metal',
  'metallo-cromo': 'metal',
  ottone: 'metal',
};

const PALETTE: Record<Exclude<FurnitureStyle, 'moderno'>, Record<Role, MaterialKey>> = {
  scandinavo: { wood: 'frassino', white: 'laminato-bianco', fabric: 'boucle', metal: 'frassino' },
  classico: { wood: 'ciliegio', white: 'noce', fabric: 'jacquard', metal: 'ottone' },
  industriale: { wood: 'rovere-sonoma', white: 'rovere-nero', fabric: 'pelle-cognac', metal: 'metallo-nero' },
  naturale: { wood: 'rovere-sonoma', white: 'mordente-bianco', fabric: 'velluto-coste', metal: 'bambu' },
  scuro: { wood: 'noce', white: 'marrone-nero', fabric: 'velluto-blu', metal: 'metallo-nero' },
};

const swapIn = (style: Exclude<FurnitureStyle, 'moderno'>, k?: MaterialKey) => (k && ROLE[k] ? PALETTE[style][ROLE[k]!] : k);
const TYPICAL: Dims = { w: 100, d: 100, h: 100 };

/** modelli craft: lo stile sceglie tra le opzioni e i materiali che quel modello prevede davvero */
function craftLook(spec: Extract<ModelSpec, { family: 'craft' }>, style: Exclude<FurnitureStyle, 'moderno'>, m: Dims): ModelSpec {
  const opt = { ...spec.opt, ...craftStyle(spec.kind, style) };
  const mats = { ...spec.mats };
  for (const p of craftMats(spec.kind, craftOpts(spec.kind, m, opt))) {
    const k = swapIn(style, mats[p.key]);
    if (k && p.options.includes(k)) mats[p.key] = k;
  }
  return { ...spec, opt, mats };
}

/** lo stile cambia qualcosa? (un water o un cipresso restano come sono) */
export function styleApplies(type: string) {
  const c = craftOf(type);
  if (!c) return true;
  const base = { family: 'craft' as const, kind: type, opt: {}, mats: c.mats, source: '' };
  return FURNITURE_STYLES.some((s) => s.id !== 'moderno' && JSON.stringify(craftLook(base, s.id, TYPICAL)) !== JSON.stringify(base));
}

export function applyStyle(spec: ModelSpec, style: FurnitureStyle | undefined, m: Dims = TYPICAL): ModelSpec {
  if (!style || style === 'moderno') return spec;
  if (spec.family === 'craft') return craftLook(spec, style, m);
  const swap = (k?: MaterialKey) => swapIn(style, k);
  const mats = { body: swap(spec.mats.body)!, front: swap(spec.mats.front), detail: swap(spec.mats.detail) };
  const s = { ...spec, mats } as ModelSpec;
  if (s.family === 'custom') s.parts = s.parts.map((p) => (p.mat ? { ...p, mat: swap(p.mat) } : p));
  if (s.family === 'sofa') {
    s.legStyle = style === 'industriale' || style === 'scuro' ? 'metal' : style === 'classico' ? 'block' : 'taper';
    if (s.legStyle === 'metal') s.mats.detail = 'metallo-nero';
    s.armStyle = style === 'classico' ? 'round' : style === 'industriale' ? 'slim' : style === 'scandinavo' ? 'slim' : s.armStyle;
  }
  if (s.family === 'sofa' && s.armStyle === 'slim' && s.armW > 11) s.armW = 11;
  if (s.family === 'drawer-chest') s.handle = style === 'classico' ? 'knob' : style === 'industriale' ? 'bar' : style === 'scandinavo' ? 'knob' : s.handle;
  if (s.family === 'bed-frame') {
    s.headStyle = style === 'classico' ? 'panel' : style === 'scandinavo' || style === 'naturale' ? 'slats' : style === 'industriale' ? 'soft' : 'upholstered';
    s.legs = style === 'industriale' ? 'metal' : style === 'classico' ? 'block' : 'taper';
  }
  if (s.family === 'cabinet') {
    s.handle = style === 'classico' || style === 'scandinavo' ? 'knob' : style === 'naturale' ? 'groove' : 'bar';
    s.doorStyle = style === 'classico' ? 'shaker' : style === 'naturale' ? 'rattan' : style === 'scuro' ? 'slats' : 'plain';
    if (s.base === 'taper' || s.base === 'metal') s.base = style === 'industriale' || style === 'scuro' ? 'metal' : style === 'classico' ? 'block' : 'taper';
    if (s.top?.mat) s.top = { ...s.top, mat: swap(s.top.mat) };
    // piedini di legno come la scocca, quando non sono di metallo
    if (s.base === 'block') s.mats.detail = s.mats.body;
  }
  if (s.family === 'table') {
    if (s.legs === 'taper') s.legs = style === 'industriale' ? 'metal' : style === 'scuro' ? 'panel' : style === 'classico' ? 'block' : 'taper';
    if (style === 'industriale') s.mats.detail = 'metallo-nero';
    s.edge = style === 'classico' ? 'round' : style === 'industriale' ? 'square' : s.edge;
  }
  if (s.family === 'seat' && s.legs !== 'hidden') {
    if (s.legs === 'taper') s.legs = style === 'industriale' ? 'metal' : style === 'classico' ? 'block' : 'taper';
    if (style === 'industriale' || style === 'scuro') s.mats.detail = 'metallo-nero';
    if (s.back === 'curved') s.back = style === 'classico' || style === 'scandinavo' ? 'slats' : style === 'scuro' ? 'soft' : 'curved';
  }
  if (s.family === 'desk') s.legStyle = style === 'industriale' ? 'trestle' : style === 'scandinavo' ? 'round' : s.legStyle;
  return s;
}
