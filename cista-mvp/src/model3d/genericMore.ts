import type { Item } from '../model/types';
import type { CustomPart, MaterialKey, ModelSpec } from './spec';
import { gardenSpec } from './genericGarden';

/**
 * Modelli 3D dei mobili generici aggiunti in furnitureMore.ts (interni e arredo da esterno).
 * Pezzi in cm: x lungo la larghezza (centro 0), y verso il fronte (centro 0), z da terra.
 */
type P = CustomPart;
const part = (name: string, shape: P['shape'], x: number, y: number, z: number, w: number, d: number, h: number, role: P['role'] = 'body', extra: Partial<P> = {}): P => ({ name, shape, x, y, z, w, d, h, role, ...extra });
const src = 'Mobile generico: proporzioni tipiche, misure dalla pianta.';
const custom = (parts: P[], body: MaterialKey, front?: MaterialKey, detail?: MaterialKey): ModelSpec => ({ family: 'custom', parts, mats: { body, front, detail }, source: src });

const legs = (w: number, d: number, h: number, s: number, inset = 1, shape: P['shape'] = 'rbox', r = 0.5): P[] =>
  [-1, 1].flatMap((sx) => [-1, 1].map((sy) => part('gamba', shape, sx * (w / 2 - s / 2 - inset), sy * (d / 2 - s / 2 - inset), 0, s, s, h, 'detail', { r })));

const doors = (w: number, n: number) => Array.from({ length: n }, (_, k) => ({ x: -w / 2 + (w / n) * (k + 0.5), w: w / n - 0.6 }));

function slatTop(w: number, d: number, z: number, t: number, gap = 1): P[] {
  const n = Math.max(3, Math.round(d / 9));
  const sd = (d - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, k) => part('doga', 'rbox', 0, -d / 2 + sd / 2 + k * (sd + gap), z, w, sd, t, 'body', { r: 0.4 }));
}

/** seduta da esterno: telaio, cuscino di seduta e di schienale, braccioli pieni (divanetto, poltrona) */
function lounge({ w, d, h }: Item, arms = true): P[] {
  const arm = arms ? Math.min(12, w * 0.12) : 0;
  const seatZ = 22;
  const back = 14;
  const inner = w - 2 * arm;
  const n = Math.max(1, Math.round(inner / 62));
  const cw = inner / n;
  return [
    part('base', 'rbox', 0, 0, 6, w, d, seatZ - 6, 'body', { r: 2 }),
    ...legs(w, d, 6, 5, 2),
    part('schienale', 'rbox', 0, -d / 2 + back / 2, seatZ, w, back, h - seatZ, 'body', { r: 2 }),
    ...(arms ? [-1, 1].map((s) => part('bracciolo', 'rbox', s * (w / 2 - arm / 2), 0, seatZ, arm, d, Math.min(h - seatZ - 10, 34), 'body', { r: 2 })) : []),
    ...Array.from({ length: n }, (_, k) => part('cuscino seduta', 'cushion', -inner / 2 + cw * (k + 0.5), back / 2, seatZ, cw - 1, d - back - 2, 12, 'front')),
    ...Array.from({ length: n }, (_, k) => part('cuscino schienale', 'cushion', -inner / 2 + cw * (k + 0.5), -d / 2 + back + 6, seatZ + 12, cw - 3, 12, h - seatZ - 16, 'front')),
  ];
}

function crown(w: number, d: number, z: number, h: number, name = 'chioma'): P[] {
  // centinaia di foglie su un guscio, con un nucleo scuro: si legge come una vera chioma
  return [part(name, 'leaves', 0, 0, z, w, d, h, 'body', { leaf: 'crown', seed: Math.round(w * 3 + d * 7 + h) })];
}

export function moreSpec(it: Item): ModelSpec | null {
  const { w, d, h } = it;
  switch (it.type) {
    case 'crib': {
      const bars = Math.max(6, Math.round(d / 9));
      return custom(
        [
          ...legs(w, d, h, 4, 0),
          part('fondo', 'box', 0, 0, 26, w - 6, d - 6, 2, 'detail'),
          part('materasso', 'cushion', 0, 0, 28, w - 7, d - 7, 10, 'front', { mat: 'materasso' }),
          ...[-1, 1].map((s) => part('corrimano', 'rbox', s * (w / 2 - 2), 0, h - 4, 3, d - 4, 3, 'body', { r: 1 })),
          ...[-1, 1].map((s) => part('testata', 'rbox', 0, s * (d / 2 - 2), 22, w - 4, 3, h - 22, 'body', { r: 1 })),
          ...[-1, 1].flatMap((s) => Array.from({ length: bars }, (_, k) => part('sbarra', 'cyl', s * (w / 2 - 2), -d / 2 + 6 + ((d - 12) * k) / (bars - 1), 22, 1.6, 1.6, h - 26, 'detail'))),
        ],
        'laminato-bianco',
        'biancheria',
        'laminato-bianco',
      );
    }
    case 'vanity-table': {
      const th = Math.min(76, h * 0.58);
      return custom(
        [
          ...legs(w, d, th - 12, 3.5, 1, 'taper', 0.7),
          part('cassetto', 'rbox', 0, 0, th - 12, w, d, 9, 'body', { r: 0.5 }),
          part('frontale', 'box', 0, d / 2 - 0.5, th - 11, w * 0.5, 1, 7, 'front'),
          part('piano', 'rbox', 0, 0, th - 3, w, d, 3, 'body', { r: 0.6 }),
          part('specchio', 'rbox', 0, -d / 2 + 2, th, w * 0.55, 2, h - th, 'detail', { r: 20, mat: 'vetro' }),
        ],
        'laminato-bianco',
        'rovere-chiaro',
        'ottone',
      );
    }
    case 'mirror':
      // cornice sottile arrotondata, fondo e lastra a specchio vera (riflette la stanza nel render)
      return custom(
        [
          part('fondo', 'box', 0, -0.8, 1, w - 2, d - 1.6, h - 2, 'detail', { mat: 'marrone-nero' }),
          part('cornice sx', 'rbox', -w / 2 + 1.5, 0, 0, 3, d, h, 'body', { r: 1.2 }),
          part('cornice dx', 'rbox', w / 2 - 1.5, 0, 0, 3, d, h, 'body', { r: 1.2 }),
          part('cornice su', 'rbox', 0, 0, h - 3, w, d, 3, 'body', { r: 1.2 }),
          part('cornice giù', 'rbox', 0, 0, 0, w, d, 3, 'body', { r: 1.2 }),
          part('specchio', 'box', 0, d / 2 - 1.2, 3, w - 6, 0.4, h - 6, 'detail', { mat: 'specchio' }),
        ],
        'ottone',
        undefined,
        'specchio',
      );
    case 'pouf':
      return custom([part('pouf', 'cushion', 0, 0, 0, w, d, h, 'body')], 'velluto-blu');
    case 'basket':
      // cesto intrecciato tornito, con il bordo arrotolato
      return custom([part('cesta', 'lathe', 0, 0, 0, w * 0.96, d * 0.96, h - 2, 'body', { prof: [0.78, 0.86, 0.93, 0.98, 1], open: true }), part('bordo', 'lathe', 0, 0, h - 3.5, w, d, 3.5, 'detail', { prof: [0.96, 1, 0.96], open: true })], 'rattan', undefined, 'rattan');
    case 'side-table':
      return custom([part('base', 'cyl', 0, 0, 0, w * 0.55, d * 0.55, 1.5, 'detail'), part('stelo', 'cyl', 0, 0, 1.5, 3, 3, h - 4, 'detail'), part('piano', 'cyl', 0, 0, h - 2.5, w, d, 2.5, 'body')], 'rovere-chiaro', undefined, 'metallo-nero');
    case 'dining-round':
      return custom(
        [part('base', 'cyl', 0, 0, 0, w * 0.48, d * 0.48, 3, 'detail'), part('colonna', 'taper', 0, 0, 3, 14, 14, h - 7, 'detail', { r: 0.7 }), part('piano', 'cyl', 0, 0, h - 3.5, w, d, 3.5, 'body')],
        'rovere-chiaro',
        undefined,
        'rovere-chiaro',
      );
    case 'piano': {
      const keyZ = 72;
      return custom(
        [
          part('cassa', 'rbox', 0, -d / 2 + 16, 0, w, 32, h, 'body', { r: 0.8 }),
          part('coperchio', 'rbox', 0, -d / 2 + 18, h - 2, w + 2, 36, 2, 'body', { r: 0.6 }),
          ...[-1, 1].map((s) => part('fianco tastiera', 'rbox', s * (w / 2 - 3), 0, 0, 6, d, keyZ + 4, 'body', { r: 0.6 })),
          part('piano tasti', 'box', 0, 2, keyZ - 4, w - 12, d - 26, 4, 'body'),
          part('tasti bianchi', 'box', 0, 6, keyZ, w - 14, 15, 2, 'detail', { mat: 'similpelle-bianca' }),
          part('tasti neri', 'box', 0, 2, keyZ + 2, w - 18, 8, 1.2, 'detail', { mat: 'plastica-nera' }),
          part('leggio', 'box', 0, -d / 2 + 32.5, keyZ + 8, w * 0.6, 1.5, 22, 'body'),
          ...[-1, 1].map((s) => part('pedale', 'rbox', s * 4, -d / 2 + 34, 6, 4, 8, 1.5, 'detail', { r: 0.4, mat: 'ottone' })),
        ],
        'marrone-nero',
      );
    }
    case 'console':
      return custom([...legs(w, d, h - 3, 3, 0.5, 'rbox', 0.4), part('ripiano basso', 'box', 0, 0, 14, w - 4, d - 4, 1.8, 'body'), part('piano', 'rbox', 0, 0, h - 3, w, d, 3, 'body', { r: 0.5 })], 'noce', undefined, 'metallo-nero');
    case 'bench':
    case 'dining-bench':
      return custom(
        [
          ...[-1, 1].map((s) => part('fianco', 'rbox', s * (w / 2 - 6), 0, 0, 4, d - 2, h - 4, 'detail', { r: 0.6 })),
          ...(it.type === 'bench' ? [part('ripiano', 'box', 0, 0, 10, w - 14, d - 6, 2, 'body')] : [part('traverso', 'box', 0, 0, 12, w - 14, 4, 3, 'detail')]),
          part('seduta', 'rbox', 0, 0, h - 4, w, d, 4, 'body', { r: 0.6 }),
          ...(it.type === 'bench' ? [part('cuscino', 'cushion', 0, 0, h, w - 2, d - 2, 4, 'front')] : []),
        ],
        'rovere-chiaro',
        'tessuto-beige',
        'rovere-chiaro',
      );
    case 'coat-rack':
      return custom(
        [
          part('base', 'cyl', 0, 0, 0, w, d, 2.5, 'detail'),
          part('asta', 'cyl', 0, 0, 2.5, 3.5, 3.5, h - 7.5, 'body'),
          ...[0, 1, 2, 3, 4, 5].map((k) => {
            const a = (k / 6) * Math.PI * 2;
            return part('gancio', 'rbox', Math.cos(a) * 4, Math.sin(a) * 4, h - 18 - (k % 2) * 10, 5, 5, 3, 'detail', { mat: 'metallo-nero' });
          }),
          part('pomo', 'rbox', 0, 0, h - 5, 5, 5, 5, 'detail', { r: 50 }),
        ],
        'rovere-chiaro',
        undefined,
        'metallo-nero',
      );
    case 'dryer': {
      const ring = w * 0.62;
      const glass = w * 0.48;
      const dz = h * 0.18;
      return custom(
        [
          part('mobile', 'rbox', 0, -1.5, 0, w, d - 3, h, 'body', { r: 1.2 }),
          part('anello oblò', 'cyl', 0, d / 2 - 1.8, dz, ring, 2.4, ring, 'detail', { axis: 'y', mat: 'metallo-cromo' }),
          part('vetro oblò', 'cyl', 0, d / 2 - 0.4, dz + (ring - glass) / 2, glass, 0.8, glass, 'detail', { axis: 'y', mat: 'schermo' }),
          part('pannello comandi', 'box', 0, d / 2 - 2.6, h - 13, w - 6, 0.8, 9, 'detail', { mat: 'plastica-nera' }),
          part('manopola', 'cyl', w * 0.3, d / 2 - 2, h - 12, 6, 1.6, 6, 'detail', { axis: 'y', mat: 'metallo-cromo' }),
        ],
        'metallo-bianco',
        undefined,
        'plastica-nera',
      );
    }
    case 'kitchen-island': {
      const over = Math.min(25, d * 0.28);
      const cd = d - over;
      return custom(
        [
          part('zoccolo', 'box', 0, -over / 2, 0, w - 2, cd - 6, 10, 'detail', { mat: 'plastica-nera' }),
          part('scocca', 'box', 0, -over / 2, 10, w, cd, h - 14, 'body'),
          ...doors(w, Math.max(2, Math.round(w / 60))).flatMap((x) => [
            part('anta', 'box', x.x, -d / 2 - 0.4, 10.5, x.w, 1.2, h - 15, 'front'),
            part('maniglia', 'rbox', x.x, -d / 2 - 1.6, h - 12, Math.min(x.w * 0.5, 28), 1.2, 1.3, 'detail', { r: 0.5, mat: 'metallo-cromo' }),
          ]),
          part('piano', 'rbox', 0, 0, h - 4, w, d, 4, 'detail', { r: 0.4, mat: 'ceramica' }),
          part('lavello', 'box', -w * 0.2, -over / 2, h - 0.4, 50, 38, 0.4, 'detail', { mat: 'metallo-cromo' }),
        ],
        'laminato-bianco',
        'laminato-bianco',
        'ceramica',
      );
    }
    case 'oven-column':
      return custom(
        [
          part('zoccolo', 'box', 0, -3, 0, w - 1, d - 10, 10, 'detail', { mat: 'plastica-nera' }),
          part('scocca', 'box', 0, -1.5, 10, w, d - 3, h - 10, 'body'),
          part('anta bassa', 'box', 0, d / 2 - 2.4, 10.5, w - 0.6, 1.2, 68, 'front'),
          part('forno', 'box', 0, d / 2 - 2.4, 80, w - 2, 1.2, 58, 'detail', { mat: 'plastica-nera' }),
          part('vetro forno', 'box', 0, d / 2 - 1.6, 86, w - 12, 0.4, 30, 'detail', { mat: 'schermo' }),
          part('maniglia forno', 'rbox', 0, d / 2 - 1, 130, w - 14, 2, 2, 'detail', { r: 0.8, mat: 'metallo-cromo' }),
          part('anta alta', 'box', 0, d / 2 - 2.4, 139, w - 0.6, 1.2, h - 140, 'front'),
        ],
        'laminato-bianco',
        'laminato-bianco',
        'metallo-cromo',
      );
    case 'drawer-unit':
    case 'filing-cabinet': {
      const rows = it.type === 'drawer-unit' ? 3 : 1;
      const cols = it.type === 'drawer-unit' ? 1 : 2;
      return { family: 'drawer-chest', cols, rows, side: 1.6, plinth: it.type === 'drawer-unit' ? 4 : 6, handle: 'bar', mats: { body: 'laminato-bianco', detail: 'metallo-nero' }, source: src };
    }
    case 'wall-art':
      // stampa astratta: fondo carta, un cerchio e due campiture, dietro un passe-partout bianco
      return custom(
        [
          part('fondo', 'box', 0, -d / 2 + 0.4, 0.5, w - 1, 0.8, h - 1, 'body'),
          part('cornice sx', 'rbox', -w / 2 + 1.25, 0, 0, 2.5, d, h, 'body', { r: 0.5 }),
          part('cornice dx', 'rbox', w / 2 - 1.25, 0, 0, 2.5, d, h, 'body', { r: 0.5 }),
          part('cornice su', 'rbox', 0, 0, h - 2.5, w, d, 2.5, 'body', { r: 0.5 }),
          part('cornice giù', 'rbox', 0, 0, 0, w, d, 2.5, 'body', { r: 0.5 }),
          part('passepartout', 'box', 0, d / 2 - 1.2, 3, w - 6, 0.6, h - 6, 'detail', { mat: 'similpelle-bianca' }),
          part('carta', 'box', 0, d / 2 - 0.75, 9, w - 18, 0.3, h - 18, 'detail', { mat: 'materasso' }),
          part('campitura', 'box', -(w - 18) * 0.12, d / 2 - 0.45, 9 + (h - 18) * 0.08, (w - 18) * 0.55, 0.2, (h - 18) * 0.45, 'front'),
          part('sole', 'cyl', (w - 18) * 0.16, d / 2 - 0.25, 9 + (h - 18) * 0.45, (w - 18) * 0.42, 0.2, (w - 18) * 0.42, 'detail', { axis: 'y', mat: 'terracotta' }),
          part('linea', 'box', 0, d / 2 - 0.1, 9 + (h - 18) * 0.2, (w - 18) * 0.8, 0.2, 0.8, 'detail', { mat: 'marrone-nero' }),
        ],
        'marrone-nero',
        'tessuto-verde',
        'similpelle-bianca',
      );
    case 'curtain': {
      const n = Math.max(4, Math.round(w / 12));
      return custom(
        [
          part('bastone', 'rbox', 0, 0, h - 3, w, 3, 3, 'detail', { r: 1.4 }),
          ...Array.from({ length: n }, (_, k) => part('piega', 'cyl', -w / 2 + (w / n) * (k + 0.5), k % 2 ? d * 0.2 : -d * 0.2, 1, w / n, d * 0.6, h - 4, 'body')),
        ],
        'biancheria',
        undefined,
        'metallo-nero',
      );
    }
    // ---- esterno
    case 'out-table':
      return custom(
        [...legs(w, d, h - 3, 6, 4), ...[-1, 1].map((s) => part('telaio', 'box', s * (w / 2 - 7), 0, h - 9.5, 4, d - 8, 6.5, 'detail')), part('traverso', 'box', 0, 0, h - 10, w - 14, 4, 6, 'detail'), ...slatTop(w, d, h - 3, 3)],
        'teak',
        undefined,
        'teak',
      );
    case 'bistro-table':
      return custom([part('base', 'cyl', 0, 0, 0, w * 0.55, d * 0.55, 2, 'detail'), part('colonna', 'cyl', 0, 0, 2, 3.5, 3.5, h - 4, 'detail'), part('piano', 'cyl', 0, 0, h - 2, w, d, 2, 'body')], 'metallo-antracite', undefined, 'metallo-antracite');
    case 'out-chair': {
      const seatZ = 44;
      return custom(
        [
          ...legs(w, d, seatZ, 3.5, 1),
          ...[-1, 1].map((s) => part('telaio', 'rbox', s * (w / 2 - 2.75), 0, seatZ - 5, 3.5, d - 2, 3, 'detail', { r: 0.4 })),
          ...slatTop(w - 2, d - 6, seatZ - 3, 2.5, 1.2).map((q) => ({ ...q, y: q.y + 2 })),
          ...[-1, 1].map((s) => part('montante', 'rbox', s * (w / 2 - 2.5), -d / 2 + 2.5, seatZ, 3.5, 3.5, h - seatZ, 'detail', { r: 0.5 })),
          ...[0, 1, 2].map((k) => part('doga schienale', 'rbox', 0, -d / 2 + 2.5, h - 8 - k * 9, w - 4, 2, 6, 'body', { r: 0.4 })),
          ...[-1, 1].map((s) => part('bracciolo', 'rbox', s * (w / 2 - 2.5), 0, seatZ + 20, 5, d - 4, 2.5, 'detail', { r: 0.6 })),
        ],
        'teak',
        undefined,
        'teak',
      );
    }
    case 'out-sofa':
    case 'out-armchair':
      return custom(lounge(it), 'rattan', 'tessuto-esterno', 'metallo-antracite');
    case 'sunbed': {
      const bz = 22;
      const backL = Math.min(65, d * 0.33);
      return custom(
        [
          ...legs(w, d, bz, 5, 3),
          part('telaio', 'rbox', 0, 0, bz, w, d, 5, 'body', { r: 1 }),
          part('materassino', 'cushion', 0, backL / 2, bz + 5, w - 4, d - backL - 4, 7, 'front'),
          part('schienale', 'cushion', 0, -d / 2 + backL / 2 + 6, bz + 5, w - 4, backL * 0.55, h - bz - 8, 'front'),
          ...[-1, 1].map((s) => part('ruota', 'cyl', s * (w / 2 - 3), -d / 2 + 6, 0, 3, 10, 10, 'detail', { axis: 'y', mat: 'plastica-nera' })),
        ],
        'teak',
        'tessuto-esterno',
        'teak',
      );
    }
    case 'hanging-chair':
      return custom(
        [
          part('base', 'cyl', 0, 0, 0, w, d, 4, 'detail'),
          part('asta', 'rbox', 0, -d * 0.32, 4, 5, 5, h - 4, 'detail', { r: 1 }),
          part('braccio', 'rbox', 0, -d * 0.1, h - 5, 5, d * 0.5, 5, 'detail', { r: 1 }),
          part('catena', 'cyl', 0, 0.05 * d, h * 0.68, 1.2, 1.2, h * 0.3, 'detail'),
          part('cesta', 'rbox', 0, 0.05 * d, h * 0.22, w * 0.72, d * 0.68, h * 0.48, 'body', { r: 50 }),
          part('cuscino', 'cushion', 0, 0.08 * d, h * 0.3, w * 0.5, d * 0.45, 12, 'front'),
        ],
        'rattan',
        'tessuto-esterno',
        'metallo-antracite',
      );
    case 'umbrella': {
      const cz = h - 45;
      return custom(
        [
          part('base', 'rbox', 0, 0, 0, 45, 45, 8, 'detail', { r: 2, mat: 'cemento' }),
          part('palo', 'cyl', 0, 0, 8, 5, 5, h - 8, 'detail'),
          part('telo', 'taper', 0, 0, cz, w, d, 32, 'body', { r: 0.08 }),
          part('balza', 'cyl', 0, 0, cz - 6, w * 0.98, d * 0.98, 6, 'body'),
          part('puntale', 'cyl', 0, 0, cz + 30, 6, 6, 10, 'detail'),
        ],
        'tessuto-esterno',
        undefined,
        'teak',
      );
    }
    case 'pergola': {
      const post = 10;
      const beams = Math.max(5, Math.round(d / 25));
      return custom(
        [
          ...legs(w, d, h - 14, post, 0),
          ...[-1, 1].map((s) => part('trave', 'box', 0, s * (d / 2 - post / 2), h - 14, w, post, 14, 'detail')),
          ...[-1, 1].map((s) => part('trave', 'box', s * (w / 2 - post / 2), 0, h - 14, post, d, 14, 'detail')),
          ...Array.from({ length: beams }, (_, k) => part('lamella', 'box', 0, -d / 2 + post + ((d - 2 * post) * (k + 0.5)) / beams, h - 6, w - 2 * post, 4, 6, 'body')),
        ],
        'metallo-antracite',
        undefined,
        'metallo-antracite',
      );
    }
    case 'lantern':
      return custom(
        [
          part('base', 'rbox', 0, 0, 0, w, d, 3, 'detail', { r: 0.4 }),
          part('vetro', 'box', 0, 0, 3, w - 4, d - 4, h * 0.62, 'body'),
          part('candela', 'cyl', 0, 0, 3, w * 0.35, d * 0.35, h * 0.3, 'front', { mat: 'similpelle-bianca' }),
          ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => part('montante', 'box', sx * (w / 2 - 1), sy * (d / 2 - 1), 3, 1.6, 1.6, h * 0.62, 'detail'))),
          part('tetto', 'taper', 0, 0, 3 + h * 0.62, w, d, h * 0.18, 'detail', { r: 0.3 }),
          part('anello', 'cyl', 0, 0, h - h * 0.16, 7, 1.2, 7, 'detail', { axis: 'y' }),
        ],
        'vetro',
        undefined,
        'metallo-antracite',
      );
    case 'string-lights': {
      const n = Math.max(4, Math.round(w / 30));
      return custom(
        [
          part('filo', 'box', 0, 0, h - 0.6, w, 0.6, 0.6, 'detail'),
          ...Array.from({ length: n }, (_, k) => part('lampadina', 'rbox', -w / 2 + (w / n) * (k + 0.5), 0, 0, 3.5, d, h, 'body', { r: 50 })),
        ],
        'similpelle-bianca',
        undefined,
        'plastica-nera',
      );
    }
    case 'planter':
    {
      const ph = h * 0.6;
      return custom([part('vasca', 'rbox', 0, 0, 0, w, d, ph, 'detail', { r: 1 }), part('terra', 'box', 0, 0, ph - 2, w - 4, d - 4, 2, 'detail', { mat: 'marrone-nero' }), ...crown(w * 0.95, d * 0.9, ph - 2, h - ph + 2)], 'foglie', undefined, 'cemento');
    }
    case 'pot-plant': {
      const potH = Math.min(40, h * 0.4);
      return custom([part('vaso', 'taper', 0, 0, 0, w * 0.6, d * 0.6, potH, 'detail', { r: 1.3 }), part('terra', 'cyl', 0, 0, potH - 2, w * 0.7, d * 0.7, 2, 'detail', { mat: 'marrone-nero' }), ...crown(w, d, potH, h - potH)], 'foglie', undefined, 'terracotta');
    }
    case 'olive-tree': {
      const potH = Math.min(50, h * 0.25);
      const trunkTop = h * 0.52;
      return custom(
        [
          part('vaso', 'taper', 0, 0, 0, w * 0.55, d * 0.55, potH, 'detail', { r: 1.25 }),
          part('terra', 'cyl', 0, 0, potH - 2, w * 0.62, d * 0.62, 2, 'detail', { mat: 'marrone-nero' }),
          part('tronco', 'taper', 0, 0, potH, 9, 9, trunkTop - potH + 10, 'detail', { r: 0.7, mat: 'noce' }),
          part('ramo', 'taper', w * 0.08, 0, trunkTop - 6, 5, 5, 26, 'detail', { r: 0.6, mat: 'noce' }),
          ...crown(w, d, trunkTop, h - trunkTop),
        ],
        'foglie',
        undefined,
        'terracotta',
      );
    }
    case 'vertical-garden': {
      const rows = Math.max(3, Math.round(h / 32));
      return custom(
        [
          part('pannello', 'box', 0, -d / 2 + 1.5, 0, w, 3, h, 'detail'),
          ...Array.from({ length: rows }, (_, k) => part('tasca', 'rbox', 0, 1, (h * k) / rows + 2, w - 4, d - 4, 10, 'detail', { r: 1, mat: 'tessuto-grigio-scuro' })),
          ...Array.from({ length: rows }, (_, k) => part('foglie', 'leaves', 0, 2, (h * k) / rows + 8, w - 2, d - 2, h / rows - 4, 'body', { leaf: 'crown' })),
        ],
        'foglie',
        undefined,
        'teak',
      );
    }
    case 'bbq': {
      const bz = h - 35;
      const cw = w * 0.55;
      return custom(
        [
          ...legs(cw, d - 4, bz - 6, 4, 0),
          part('ripiano basso', 'box', 0, 0, 16, cw, d - 8, 2, 'detail'),
          part('braciere', 'rbox', 0, 0, bz - 8, cw, d, 14, 'body', { r: 2 }),
          part('coperchio', 'rbox', 0, 0, bz + 6, cw, d, h - bz - 8, 'body', { r: 50 }),
          part('maniglia', 'rbox', 0, d / 2 - 1, bz + 10, cw * 0.4, 2, 2, 'detail', { r: 0.8, mat: 'metallo-cromo' }),
          ...[-1, 1].map((s) => part('piano laterale', 'box', s * (cw / 2 + (w - cw) / 4), 0, bz - 4, (w - cw) / 2, d - 6, 2, 'front')),
          ...[-1, 1].map((s) => part('ruota', 'cyl', s * (cw / 2 - 2), d / 2 - 6, 0, 3, 12, 12, 'detail', { axis: 'y', mat: 'plastica-nera' })),
        ],
        'metallo-nero',
        'teak',
        'metallo-antracite',
      );
    }
    case 'out-rug': {
      const stripes = 5;
      return custom([part('tappeto', 'box', 0, 0, 0, w, d, h, 'body'), ...Array.from({ length: stripes }, (_, k) => part('riga', 'box', 0, -d / 2 + ((d - 20) * (k + 0.5)) / stripes + 10, h - 0.2, w - 16, 8, 0.2, 'front'))], 'tessuto-verde', 'tessuto-esterno');
    }
    case 'storage-box':
      return custom(
        [
          part('cassa', 'rbox', 0, 0, 0, w, d, h - 5, 'body', { r: 1.2 }),
          ...Array.from({ length: Math.max(2, Math.round((h - 5) / 14)) }, (_, k) => part('riga', 'box', 0, d / 2, 6 + k * 14, w - 2, 0.4, 1, 'detail')),
          part('coperchio', 'rbox', 0, 0, h - 5, w + 1, d + 1, 5, 'front', { r: 1.5 }),
        ],
        'rattan',
        'metallo-antracite',
        'metallo-antracite',
      );
    case 'out-shower':
      return custom(
        [
          ...slatTop(w, d, 0, 4, 1.5),
          part('colonna', 'rbox', 0, -d / 2 + 5, 4, 9, 9, h - 4, 'body', { r: 0.6 }),
          part('braccio', 'cyl', 0, -d / 2 + 12, h - 8, 3, 22, 3, 'detail', { axis: 'y' }),
          part('soffione', 'cyl', 0, 4, h - 10, 20, 20, 2, 'detail'),
          part('miscelatore', 'cyl', 0, -d / 2 + 10, 100, 5, 4, 5, 'detail', { axis: 'y' }),
        ],
        'teak',
        undefined,
        'metallo-cromo',
      );
    default:
      return gardenSpec(it);
  }
}
