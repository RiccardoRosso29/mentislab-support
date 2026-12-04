import type { FurnitureStyle } from '../model/types';
import type { MaterialKey, ModelSpec } from './spec';

/**
 * Stili dei mobili generici: lo stesso mobile (stesso ingombro, stessa famiglia costruttiva)
 * con altri materiali, gambe, braccioli e maniglie. Gli elettrodomestici e i sanitari non cambiano.
 */
export const FURNITURE_STYLES: { id: FurnitureStyle; label: string; hint: string; swatch: [string, string] }[] = [
  { id: 'moderno', label: 'Moderno', hint: 'Bianco, rovere e grigio', swatch: ['#f1f0eb', '#a8a9a6'] },
  { id: 'scandinavo', label: 'Scandinavo', hint: 'Rovere chiaro, gambe affusolate', swatch: ['#caa77b', '#d9d6cf'] },
  { id: 'classico', label: 'Classico', hint: 'Noce, beige e ottone', swatch: ['#6d4a33', '#cbbda5'] },
  { id: 'industriale', label: 'Industriale', hint: 'Legno scuro, ferro e cuoio', swatch: ['#3a2f2a', '#8a5133'] },
  { id: 'naturale', label: 'Naturale', hint: 'Legno caldo, verde salvia', swatch: ['#c49f69', '#5f6f4d'] },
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
  'metallo-nero': 'metal',
  'metallo-cromo': 'metal',
  ottone: 'metal',
};

const PALETTE: Record<Exclude<FurnitureStyle, 'moderno'>, Record<Role, MaterialKey>> = {
  scandinavo: { wood: 'rovere-chiaro', white: 'laminato-bianco', fabric: 'tessuto-grigio-chiaro', metal: 'rovere-chiaro' },
  classico: { wood: 'noce', white: 'noce', fabric: 'tessuto-beige', metal: 'ottone' },
  industriale: { wood: 'rovere-sonoma', white: 'marrone-nero', fabric: 'cuoio', metal: 'metallo-nero' },
  naturale: { wood: 'rovere-sonoma', white: 'mordente-bianco', fabric: 'tessuto-verde', metal: 'rovere-sonoma' },
  scuro: { wood: 'noce', white: 'marrone-nero', fabric: 'velluto-blu', metal: 'metallo-nero' },
};

/** tipi che restano come sono (elettrodomestici, sanitari, piante, tv) */
const KEEP = new Set(['tv', 'washing-machine', 'fridge', 'toilet', 'bidet', 'shower', 'bathtub', 'drying-rack', 'plant', 'rug', 'stairs', 'kitchen-base', 'kitchen-wall']);

export function styleApplies(type: string) {
  return !KEEP.has(type);
}

export function applyStyle(spec: ModelSpec, style: FurnitureStyle | undefined, type: string): ModelSpec {
  if (!style || style === 'moderno' || KEEP.has(type)) return spec;
  const pal = PALETTE[style];
  const swap = (k?: MaterialKey) => (k && ROLE[k] ? pal[ROLE[k]!] : k);
  const mats = { body: swap(spec.mats.body)!, front: swap(spec.mats.front), detail: swap(spec.mats.detail) };
  const s = { ...spec, mats } as ModelSpec;
  if (s.family === 'custom') s.parts = s.parts.map((p) => (p.mat ? { ...p, mat: swap(p.mat) } : p));
  if (s.family === 'sofa') {
    s.legStyle = style === 'industriale' || style === 'scuro' ? 'metal' : style === 'classico' ? 'block' : 'taper';
    s.armStyle = style === 'classico' ? 'round' : style === 'industriale' ? 'slim' : style === 'scandinavo' ? 'slim' : s.armStyle;
  }
  if (s.family === 'drawer-chest') s.handle = style === 'classico' ? 'knob' : style === 'industriale' ? 'bar' : style === 'scandinavo' ? 'knob' : s.handle;
  if (s.family === 'bed-frame') s.headStyle = style === 'classico' ? 'panel' : style === 'scandinavo' || style === 'naturale' ? 'slats' : 'upholstered';
  if (s.family === 'desk') s.legStyle = style === 'industriale' ? 'trestle' : style === 'scandinavo' ? 'round' : s.legStyle;
  return s;
}
