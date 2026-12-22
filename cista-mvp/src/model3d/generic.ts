import type { Item } from '../model/types';
import type { MaterialKey, ModelSpec } from './spec';
import type { Dims } from './build';
import { applyStyle } from './styles';
import { applyConfig } from './config';
import { cabinetSpec, isCabinet } from './cabinetSpec';
import { craftSpec } from './craft';
import { chaiseArmW } from '../model/furniture';

/**
 * Mobili generici (quelli senza un prodotto vero) costruiti con le stesse famiglie dei prodotti reali:
 * stessi spessori, cuscini imbottiti, gambe, maniglie e smussi. L'ingombro resta quello del mobile in pianta.
 * Restituisce null per i tipi che non hanno ancora una famiglia (restano i pezzi semplici).
 */
const src = 'Mobile generico: proporzioni tipiche, misure dalla pianta.';

export function genericSpec(it: Item): ModelSpec | null {
  const { w, d, h } = it;
  const fabric: MaterialKey = 'tessuto-grigio-chiaro';
  if (isCabinet(it.type)) return cabinetSpec(it);
  const craft = craftSpec(it);
  if (craft) return craft;
  switch (it.type) {
    case 'sofa':
    case 'sofa-bed':
    case 'armchair': {
      const arm = it.type === 'armchair' ? 14 : 18;
      const seats = it.type === 'armchair' ? 1 : Math.max(1, Math.min(5, Math.round((w - 36) / 75)));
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
        // divano letto: basso su piedini a blocco, il letto sta nel cassettone sotto la seduta
        ...(it.type === 'sofa-bed' ? { legH: 4, legStyle: 'block' as const, pullOut: true, cushT: 12 } : { legH: it.type === 'armchair' ? 9 : 11, legStyle: 'taper' as const }),
        mats: { body: fabric, front: fabric, detail: it.type === 'sofa-bed' ? 'plastica-nera' : 'noce' },
        source: src,
      };
    }
    case 'coffee-table':
    case 'side-table':
      return { family: 'table', shape: it.type === 'side-table' ? 'round' : 'soft', topT: 2.6, edge: 'round', legs: it.type === 'side-table' ? 'pedestal' : 'taper', mats: { body: 'rovere-chiaro', detail: it.type === 'side-table' ? 'metallo-nero' : 'rovere-chiaro' }, source: src };
    case 'dining-table':
    case 'dining-round':
      return { family: 'table', shape: it.type === 'dining-round' ? 'round' : 'soft', topT: 3.2, edge: 'thin', legs: it.type === 'dining-round' ? 'pedestal' : 'taper', mats: { body: 'rovere-chiaro', detail: 'rovere-chiaro' }, source: src };
    case 'desk':
      return { family: 'table', shape: 'rect', topT: 2.6, edge: 'square', legs: 'taper', drawer: true, pedestal: 'none', mats: { body: 'rovere-chiaro', front: 'laminato-bianco', detail: 'rovere-chiaro' }, source: src };
    case 'console':
      return { family: 'table', shape: 'rect', topT: 2.6, edge: 'square', legs: 'metal', lowShelf: true, mats: { body: 'noce', detail: 'metallo-nero' }, source: src };
    case 'bed':
    case 'bed-single':
      return {
        family: 'bed-frame',
        studio: true,
        mattressW: Math.max(70, w - 12),
        mattressL: Math.max(150, d - 16),
        mattressH: 21,
        headH: Math.max(40, Math.min(h, 140)),
        footH: 32,
        post: 6,
        railH: 18,
        deckZ: 27,
        headStyle: 'soft',
        legs: 'taper',
        showMattress: true,
        mats: { body: 'rovere-chiaro', front: 'tessuto-beige', detail: 'noce' },
        source: src,
      };
    case 'chair':
      return { family: 'seat', seatH: Math.min(47, h * 0.56), back: 'curved', arms: false, legs: 'taper', shape: 'soft', mats: { body: 'rovere-chiaro', front: 'tessuto-grigio-chiaro', detail: 'rovere-chiaro' }, source: src };
    case 'pouf':
      return { family: 'seat', seatH: h, back: 'none', arms: false, legs: 'hidden', shape: 'round', mats: { body: 'velluto-blu', front: 'velluto-blu', detail: 'noce' }, source: src };
    case 'bench':
    case 'dining-bench':
      return { family: 'seat', seatH: h, back: 'none', arms: false, legs: 'taper', shape: 'soft', mats: { body: 'rovere-chiaro', front: 'tessuto-beige', detail: 'rovere-chiaro' }, source: src };
    case 'stool':
      return { family: 'seat', seatH: h > 80 ? h - 22 : h, back: h > 80 ? 'low' : 'none', arms: false, legs: 'taper', shape: 'round', footrest: h > 55, mats: { body: 'rovere-chiaro', front: 'tessuto-grigio-chiaro', detail: 'rovere-chiaro' }, source: src };
    default:
      return null;
  }
}

/**
 * Modello del mobile generico con il suo ingombro 3D. Di solito è il rettangolo in pianta;
 * il divano con chaise longue invece occupa anche la chaise, che sporge in avanti (dy = spostamento del centro).
 */
export function genericModel(it: Item): { spec: ModelSpec; dims: Dims; dy: number } | null {
  if (it.type === 'sofa-chaise') {
    const cd = Math.max(it.d + 20, it.params?.chaiseDepth ?? 160);
    const arm = chaiseArmW(it);
    const cw = Math.max(40 + arm, it.params?.chaiseWidth ?? 90);
    const side = (it.params?.chaiseSide ?? 1) > 0 ? 'right' : 'left';
    const seatW = it.w - cw - 18;
    const n = Math.max(1, Math.round(seatW / 75));
    return {
      spec: applyConfig(applyStyle({
        family: 'sofa',
        seatH: Math.min(45, it.h * 0.52),
        armW: 18,
        armH: Math.min(it.h - 18, 62),
        arms: arm ? 'both' : side === 'right' ? 'left' : 'right',
        armStyle: 'square',
        seatCushions: n,
        backCushions: n + 1,
        backD: Math.min(22, it.d * 0.24),
        legH: 11,
        legStyle: 'taper',
        chaise: { side, w: cw, d: cd - it.d, underArm: arm > 0 },
        mats: { body: 'tessuto-grigio-chiaro', front: 'tessuto-grigio-chiaro', detail: 'noce' },
        source: src,
      }, it.style), it.config, it),
      dims: { w: it.w, d: cd, h: it.h },
      dy: (cd - it.d) / 2,
    };
  }
  const raw = genericSpec(it);
  const spec = raw && applyConfig(applyStyle(raw, it.style, it), it.config, it);
  return spec ? { spec, dims: { w: it.w, d: it.d, h: it.h }, dy: 0 } : null;
}
