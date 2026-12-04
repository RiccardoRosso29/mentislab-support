import type { Item } from '../model/types';
import type { CustomPart, MaterialKey, ModelSpec } from './spec';

/**
 * Modelli 3D del giardino (model/furnitureGarden.ts): piscina, idromassaggio, giochi, gazebo, casetta,
 * posto auto, tenda da sole, serra, vialetti, muretti, alberi, luci, cucina e fuoco.
 * Pezzi in cm: x lungo la larghezza (centro 0), y verso il fronte (centro 0), z da terra.
 */
type P = CustomPart;
const part = (name: string, shape: P['shape'], x: number, y: number, z: number, w: number, d: number, h: number, role: P['role'] = 'body', extra: Partial<P> = {}): P => ({ name, shape, x, y, z, w, d, h, role, ...extra });
const src = 'Elemento da esterno generico: proporzioni tipiche, misure dalla pianta.';
const custom = (parts: P[], body: MaterialKey, front?: MaterialKey, detail?: MaterialKey): ModelSpec => ({ family: 'custom', parts, mats: { body, front, detail }, source: src });
const range = (n: number) => Array.from({ length: n }, (_, k) => k);
/** n posizioni distribuite da a a b (estremi compresi) */
const spread = (n: number, a: number, b: number) => range(n).map((k) => (n === 1 ? (a + b) / 2 : a + ((b - a) * k) / (n - 1)));

/** chioma di foglie: grandi masse arrotondate sovrapposte, alta esattamente h a partire da z */
function crown(w: number, d: number, z: number, h: number, mat: MaterialKey = 'foglie'): P[] {
  return [
    part('chioma', 'rbox', 0, 0, z, w, d, h * 0.62, 'body', { r: 50, mat }),
    part('chioma', 'rbox', -w * 0.18, d * 0.12, z + h * 0.3, w * 0.62, d * 0.62, h * 0.55, 'body', { r: 50, mat }),
    part('chioma', 'rbox', w * 0.16, -d * 0.12, z + h * 0.38, w * 0.58, d * 0.58, h * 0.5, 'body', { r: 50, mat }),
    part('chioma', 'rbox', 0, 0, z + h * 0.6, w * 0.45, d * 0.45, h * 0.4, 'body', { r: 50, mat }),
  ];
}
/** cornice di quattro bordi (bordo piscina, sabbiera, aiuola) */
function frame(w: number, d: number, b: number, z: number, h: number, name: string, role: P['role'] = 'body', extra: Partial<P> = {}): P[] {
  return [
    part(name, 'rbox', 0, -d / 2 + b / 2, z, w, b, h, role, { r: 0.8, ...extra }),
    part(name, 'rbox', 0, d / 2 - b / 2, z, w, b, h, role, { r: 0.8, ...extra }),
    part(name, 'rbox', -w / 2 + b / 2, 0, z, b, d - 2 * b, h, role, { r: 0.8, ...extra }),
    part(name, 'rbox', w / 2 - b / 2, 0, z, b, d - 2 * b, h, role, { r: 0.8, ...extra }),
  ];
}

export function gardenSpec(it: Item): ModelSpec | null {
  const { w, d, h } = it;
  switch (it.type) {
    case 'pool': {
      const lx = w / 2 - 80;
      return custom(
        [
          ...frame(w, d, 25, 0, 10, 'bordo'),
          part('acqua', 'box', 0, 0, 0, w - 50, d - 50, 7.5, 'front'),
          part('linea di piastrelle', 'box', 0, 0, 0, w - 50, d - 50, 6, 'detail', { mat: 'ceramica' }),
          ...[-1, 1].map((s) => part('corrimano scaletta', 'cyl', lx + s * 22, -d / 2 + 12, 0, 4, 4, h - 4, 'detail')),
          part('traverso scaletta', 'rbox', lx, -d / 2 + 12, h - 4, 48, 4, 4, 'detail', { r: 1.5 }),
        ],
        'pietra',
        'acqua',
        'metallo-cromo',
      );
    }
    case 'hot-tub': {
      const rim = 16;
      return custom(
        [
          part('scocca', 'rbox', 0, 0, 0, w, d, h - 6, 'body', { r: 3 }),
          ...range(Math.max(4, Math.round(w / 14))).map((k) => part('doga', 'box', -w / 2 + 7 + k * 14, d / 2, 6, 0.6, 0.6, h - 18, 'detail', { mat: 'fessura' })),
          ...frame(w, d, rim, h - 6, 6, 'bordo', 'detail', { mat: 'ceramica' }),
          part('acqua', 'box', 0, 0, h - 14, w - 2 * rim, d - 2 * rim, 12, 'front'),
          ...[-1, 1].map((s) => part('poggiatesta', 'cushion', s * (w / 2 - 40), -d / 2 + rim + 4, h - 12, 30, 8, 10, 'detail', { mat: 'plastica-nera' })),
        ],
        'legno-grigio',
        'acqua',
        'ceramica',
      );
    }
    case 'hammock': {
      const fw = w * 0.62;
      return custom(
        [
          part('trave a terra', 'box', 0, 0, 0, w, 8, 6, 'detail'),
          ...[-1, 1].map((s) => part('piede', 'rbox', s * (w / 2 - 4), 0, 0, 8, d, 6, 'detail', { r: 1 })),
          ...[-1, 1].map((s) => part('montante', 'taper', s * (w / 2 - 4), 0, 0, 8, 8, h, 'detail', { r: 0.7 })),
          part('telo', 'cushion', 0, 0, 50, fw, d * 0.75, 16, 'body'),
          ...[-1, 1].map((s) => part('corda', 'box', s * (fw / 2 + (w / 2 - 8 - fw / 2) / 2), 0, 64, w / 2 - 8 - fw / 2 + 4, 1.5, 1.5, 'front')),
          ...[-1, 1].map((s) => part('corda', 'box', s * (w / 2 - 8.5), 0, 64, 1.5, 1.5, h - 70, 'front')),
          part('cuscino', 'cushion', -fw / 2 + 25, 0, 64, 34, 24, 10, 'front', { mat: 'tessuto-verde' }),
        ],
        'tessuto-esterno',
        'tessuto-beige',
        'metallo-antracite',
      );
    }
    case 'swing': {
      const xs = [-w * 0.2, w * 0.2];
      return custom(
        [
          ...[-1, 1].map((s) => part('piede', 'rbox', s * (w / 2 - 5), 0, 0, 10, d, 8, 'body', { r: 1 })),
          ...[-1, 1].map((s) => part('cavalletto', 'taper', s * (w / 2 - 5), 0, 0, 10, d - 10, h - 12, 'body', { r: 0.12 })),
          part('trave', 'rbox', 0, 0, h - 12, w, 12, 12, 'body', { r: 1 }),
          ...xs.flatMap((x) => [-1, 1].map((s) => part('catena', 'cyl', x + s * 20, 0, 45, 1.2, 1.2, h - 12 - 45, 'detail'))),
          ...xs.map((x) => part('seggiolino', 'rbox', x, 0, 42, 45, 18, 3.5, 'front', { r: 1.2 })),
        ],
        'teak',
        'plastica-colorata',
        'metallo-cromo',
      );
    }
    case 'play-house': {
      const tw = 140;
      const x0 = -w / 2 + tw / 2;
      const plat = 100;
      const n = 9;
      const sx = -w / 2 + tw;
      const sl = (w - tw) / n;
      return custom(
        [
          ...[-1, 1].flatMap((ax) => [-1, 1].map((ay) => part('palo', 'box', x0 + ax * (tw / 2 - 4.5), ay * (d / 2 - 4.5), 0, 9, 9, 175, 'body'))),
          part('pedana', 'box', x0, 0, plat - 5, tw, d, 5, 'body'),
          part('parapetto', 'box', x0, -d / 2 + 2, plat, tw - 18, 3, 50, 'body'),
          part('parapetto', 'box', x0 - tw / 2 + 2, 0, plat, 3, d - 18, 50, 'body'),
          part('tetto', 'taper', x0, 0, 175, tw, d, h - 175, 'front', { r: 0.06 }),
          ...[-1, 1].map((s) => part('montante scala', 'cyl', x0 + s * 25, d / 2 - 2, 0, 4, 4, plat, 'detail')),
          ...[22, 47, 72].map((z) => part('piolo', 'cyl', x0, d / 2 - 2, z, 50, 3, 3, 'detail')),
          ...range(n).map((k) => part('scivolo', 'rbox', sx + sl * (k + 0.5), 0, k === n - 1 ? 0 : Math.max(0, plat - (k + 1) * 11), sl + 0.4, 50, 14, 'front', { r: 2 })),
        ],
        'teak',
        'plastica-colorata',
        'metallo-cromo',
      );
    }
    case 'trampoline': {
      const R = w / 2 - 15;
      return custom(
        [
          ...[-1, 1].flatMap((ax) => [-1, 1].map((ay) => part('gamba', 'cyl', ax * R * 0.707, ay * R * 0.707, 0, 5, 5, h - 8, 'detail'))),
          part('bordo imbottito', 'cyl', 0, 0, h - 8, w, d, 6, 'front'),
          part('telo elastico', 'cyl', 0, 0, h - 2, w - 40, d - 40, 2, 'body'),
        ],
        'plastica-nera',
        'tessuto-verde',
        'metallo-cromo',
      );
    }
    case 'sandbox':
      return custom(
        [
          ...frame(w, d, 12, 0, h, 'bordo'),
          part('sabbia', 'box', 0, 0, 0, w - 24, d - 24, h - 6, 'front'),
          ...[-1, 1].map((s) => part('sedile', 'rbox', s * (w / 2 - 18), s * (d / 2 - 18), h - 3, 30, 30, 3, 'body', { r: 0.6 })),
        ],
        'teak',
        'pietra',
      );
    case 'gazebo': {
      const post = 10;
      return custom(
        [
          ...[-1, 1].flatMap((ax) => [-1, 1].map((ay) => part('palo', 'box', ax * (w / 2 - post / 2), ay * (d / 2 - post / 2), 0, post, post, 220, 'detail'))),
          ...[-1, 1].map((s) => part('trave', 'box', 0, s * (d / 2 - post / 2), 205, w, post, 15, 'detail')),
          ...[-1, 1].map((s) => part('trave', 'box', s * (w / 2 - post / 2), 0, 205, post, d, 15, 'detail')),
          part('tetto', 'taper', 0, 0, 220, w, d, h - 230, 'body', { r: 0.06 }),
          part('pinnacolo', 'cyl', 0, 0, h - 10, 8, 8, 10, 'detail'),
          ...[-1, 1].flatMap((ax) => [-1, 1].map((ay) => part('tenda', 'rbox', ax * (w / 2 - post - 14), ay * (d / 2 - 3), 10, 28, 4, 195, 'front', { r: 1.5 }))),
        ],
        'tessuto-esterno',
        'tessuto-beige',
        'metallo-antracite',
      );
    }
    case 'garden-shed': {
      const bw = w - 20;
      const bd = d - 20;
      return custom(
        [
          part('pavimento', 'box', 0, 0, 0, bw, bd, 8, 'detail'),
          part('pareti', 'box', 0, 0, 8, bw, bd, 182, 'body'),
          ...range(13).map((k) => part('perlina', 'box', 0, bd / 2, 14 + k * 13.5, bw, 0.5, 0.8, 'detail', { mat: 'fessura' })),
          part('porta', 'box', -bw * 0.15, bd / 2 + 0.5, 8, 80, 1, 172, 'front'),
          part('maniglia', 'rbox', -bw * 0.15 + 30, bd / 2 + 1.5, 95, 3, 2, 12, 'detail', { mat: 'metallo-nero', r: 0.8 }),
          part('finestra', 'box', bw * 0.28, bd / 2 + 0.5, 105, 50, 1, 45, 'detail', { mat: 'vetro' }),
          part('tetto', 'taper', 0, 0, 190, w, d, h - 190, 'detail', { r: 0.25, mat: 'metallo-antracite' }),
        ],
        'teak',
        'legno-grigio',
        'legno-grigio',
      );
    }
    case 'carport': {
      const ys = [-1, 0, 1].map((s) => s * (d / 2 - 6));
      return custom(
        [
          ...ys.flatMap((y) => [-1, 1].map((s) => part('pilastro', 'box', s * (w / 2 - 6), y, 0, 12, 12, h - 34, 'detail'))),
          ...[-1, 1].map((s) => part('trave', 'box', s * (w / 2 - 6), 0, h - 34, 12, d, 18, 'detail')),
          ...range(Math.max(4, Math.round(d / 60))).map((k, _i, a) => part('arcareccio', 'box', 0, -d / 2 + 20 + ((d - 40) * k) / (a.length - 1), h - 16, w - 24, 6, 6, 'detail')),
          part('copertura', 'box', 0, 0, h - 10, w, d, 10, 'body'),
          part('gronda', 'box', 0, d / 2 - 4, h - 16, w, 8, 6, 'detail'),
        ],
        'metallo-antracite',
        undefined,
        'metallo-antracite',
      );
    }
    case 'awning': {
      const n = 5;
      const sd = (d - 20) / n;
      return custom(
        [
          part('cassonetto', 'rbox', 0, -d / 2 + 10, h - 20, w, 20, 20, 'detail', { r: 4 }),
          ...range(n).map((k) => part('telo', 'box', 0, -d / 2 + 20 + sd * (k + 0.5), Math.max(0, 16 - 4 * k), w - 10, sd + 0.6, 6, 'body')),
          part('mantovana', 'box', 0, d / 2 - 1, 0, w - 10, 2, 14, 'front'),
          ...[-1, 1].map((s) => part('braccio', 'box', s * (w / 2 - 12), 0, 8, 4, d - 24, 3, 'detail')),
        ],
        'tessuto-esterno',
        'tessuto-verde',
        'metallo-bianco',
      );
    }
    case 'greenhouse':
      return custom(
        [
          part('basamento', 'box', 0, 0, 0, w, d, 10, 'detail'),
          part('lastre', 'box', 0, 0, 10, w - 2, d - 2, 160, 'body'),
          ...[-1, 1].flatMap((ax) => [-1, 1].map((ay) => part('montante', 'box', ax * (w / 2 - 2), ay * (d / 2 - 2), 0, 4, 4, 170, 'detail'))),
          ...[-1, 0, 1].map((s) => part('traverso', 'box', 0, s * (d / 2 - 2), 168, w, 4, 4, 'detail')),
          part('tetto', 'taper', 0, 0, 170, w, d, h - 170, 'body', { r: 0.1 }),
          part('bancone', 'box', -w / 2 + 25, 0, 10, 40, d - 30, 65, 'front'),
          ...range(Math.max(3, Math.round((d - 40) / 40))).map((k, _i, a) => part('piantina', 'rbox', -w / 2 + 25, -(d - 40) / 2 + 20 + ((d - 80) * k) / Math.max(1, a.length - 1), 75, 30, 30, 26, 'detail', { r: 50, mat: 'foglie' })),
        ],
        'vetro',
        'teak',
        'metallo-bianco',
      );
    case 'garden-steps':
      return custom(
        range(3).map((k) => part('gradino', 'rbox', 0, -(k * d) / 6, 0, w, d - (k * d) / 3, (h * (k + 1)) / 3, 'body', { r: 0.8 })),
        'pietra',
      );
    case 'deck': {
      const n = Math.max(4, Math.round(d / 14.5));
      const sd = d / n;
      return custom(
        [
          part('struttura', 'box', 0, 0, 0, w - 10, d - 10, 5, 'detail'),
          ...range(n).map((k) => part('doga', 'rbox', 0, -d / 2 + sd * (k + 0.5), 5, w, sd - 0.8, h - 5, 'body', { r: 0.6 })),
        ],
        'teak',
        undefined,
        'marrone-nero',
      );
    }
    case 'garden-path': {
      const n = Math.max(2, Math.round(d / 50));
      const sd = d / n;
      return custom(
        [part('letto di ghiaia', 'box', 0, 0, 0, w, d, 1, 'detail'), ...range(n).map((k) => part('lastra', 'rbox', 0, -d / 2 + sd * (k + 0.5), 1, w - 6, sd - 4, h - 1, 'body', { r: 0.5 }))],
        'pietra',
        undefined,
        'ghiaia',
      );
    }
    case 'stepping-stones': {
      const n = Math.max(2, Math.round(d / 60));
      const sd = (d / n) * 0.75;
      return custom(
        spread(n, -d / 2 + sd / 2, d / 2 - sd / 2).map((y, k) => part('pietra', 'rbox', (k % 2 ? 1 : -1) * w * 0.125, y, 0, w * 0.75, sd, h, 'body', { r: 1.2 })),
        'pietra',
      );
    }
    case 'gravel':
      return custom([part('ghiaia', 'box', 0, 0, 0, w - 2, d - 2, h - 0.5, 'body'), ...frame(w, d, 1, 0, h, 'bordura', 'detail')], 'ghiaia', undefined, 'metallo-antracite');
    case 'flower-bed': {
      const b = 10;
      const nx = Math.max(2, Math.round((w - 2 * b) / 30));
      const ny = Math.max(1, Math.round((d - 2 * b) / 30));
      const pw = (w - 2 * b) / nx;
      const pd = (d - 2 * b) / ny;
      return custom(
        [
          ...frame(w, d, b, 0, 15, 'cordolo', 'detail'),
          part('terra', 'box', 0, 0, 0, w - 2 * b, d - 2 * b, 13, 'detail', { mat: 'marrone-nero' }),
          ...range(nx).flatMap((ix) =>
            range(ny).map((iy) => {
              const k = ix + iy * nx;
              const ph = k === 0 ? h - 13 : (h - 13) * (0.65 + 0.35 * (((k * 37) % 10) / 10));
              return part('pianta', 'rbox', -w / 2 + b + pw * (ix + 0.5), -d / 2 + b + pd * (iy + 0.5), 13, pw * 0.92, pd * 0.92, ph, 'body', { r: 50, mat: k % 3 === 1 ? 'foglie' : 'fiori' });
            }),
          ),
        ],
        'fiori',
        undefined,
        'pietra',
      );
    }
    case 'garden-wall':
      return custom(
        [
          part('muro', 'rbox', 0, 0, 0, w - 4, d - 4, h - 5, 'body', { r: 1 }),
          ...range(Math.max(1, Math.floor((h - 5) / 14))).map((k) => part('corso', 'box', 0, (d - 4) / 2, 14 * (k + 1), w - 4, 0.5, 0.8, 'detail', { mat: 'fessura' })),
          part('copertina', 'rbox', 0, 0, h - 5, w, d, 5, 'front', { r: 0.8 }),
        ],
        'pietra',
        'cemento',
      );
    case 'gate-pillar':
      return custom(
        [
          part('pilastro', 'rbox', 0, 0, 0, w - 4, d - 4, h - 30, 'body', { r: 0.8 }),
          part('cappello', 'rbox', 0, 0, h - 30, w, d, 5, 'front', { r: 0.8 }),
          part('lanterna', 'box', 0, 0, h - 25, 16, 16, 20, 'detail', { mat: 'vetro' }),
          part('lampadina', 'cyl', 0, 0, h - 23, 6, 6, 10, 'detail', { mat: 'similpelle-bianca' }),
          part('tetto lanterna', 'taper', 0, 0, h - 5, 20, 20, 5, 'detail', { r: 0.4, mat: 'metallo-nero' }),
        ],
        'pietra',
        'cemento',
      );
    case 'low-hedge':
      return custom(
        [
          part('siepe', 'rbox', 0, 0, 0, w, d, h - 15, 'body', { r: 12 }),
          ...spread(3, -w / 3, w / 3).map((x) => part('ciuffo', 'rbox', x, 0, h - 30, w / 3, d * 0.9, 30, 'body', { r: 50 })),
        ],
        'foglie',
      );
    case 'trellis': {
      const top = h - 40;
      return custom(
        [
          part('vaso', 'rbox', 0, 0, 0, w, d, 40, 'detail', { r: 1 }),
          part('terra', 'box', 0, 0, 38, w - 4, d - 4, 2, 'detail', { mat: 'marrone-nero' }),
          ...[-1, 1].map((s) => part('montante', 'box', s * (w / 2 - 3), -d / 2 + 3, 40, 5, 5, top, 'front')),
          ...spread(4, -w / 2 + 18, w / 2 - 18).map((x) => part('listello', 'box', x, -d / 2 + 3, 40, 2, 2, top, 'front')),
          ...spread(5, 60, h - 4).map((z) => part('listello', 'box', 0, -d / 2 + 3, z, w - 6, 2, 2, 'front')),
          ...[
            [-0.25, 0.15],
            [0.2, 0.3],
            [-0.15, 0.5],
            [0.25, 0.62],
            [-0.2, 0.78],
            [0.1, 0.86],
          ].map(([fx, fz], k) => part('foglie', 'rbox', fx * w, -d / 2 + 8, 40 + fz * (top - 36), 34, 10, 34, 'body', { r: 50, mat: k % 3 === 2 ? 'fiori' : 'foglie' })),
        ],
        'foglie',
        'teak',
        'terracotta',
      );
    }
    case 'letterbox':
      return custom(
        [
          part('piastra', 'box', 0, 0, 0, 20, 20, 2, 'detail'),
          part('palo', 'box', 0, 0, 0, 7, 7, h - 30, 'detail'),
          part('cassetta', 'rbox', 0, 0, h - 32, w, d, 28, 'body', { r: 1 }),
          part('fessura', 'box', 0, d / 2 - 0.3, h - 15, w * 0.6, 0.6, 1.5, 'detail', { mat: 'fessura' }),
          part('tetto', 'rbox', 0, 0, h - 4, w, d, 4, 'body', { r: 1.5 }),
        ],
        'metallo-antracite',
        undefined,
        'metallo-antracite',
      );
    case 'bike-rack': {
      const n = Math.max(3, Math.round(w / 36));
      const xs = spread(n, -w / 2 + 2, w / 2 - 2);
      return custom(
        [
          ...[-1, 1].map((s) => part('binario', 'box', 0, s * (d / 2 - 2), 0, w, 4, 4, 'body')),
          ...xs.flatMap((x) => [-1, 1].map((s) => part('arco', 'cyl', x, s * (d / 2 - 2), 0, 2.5, 2.5, h, 'body'))),
          ...xs.map((x) => part('arco', 'box', x, 0, h - 2.5, 2.5, d, 2.5, 'body')),
        ],
        'metallo-cromo',
      );
    }
    case 'tree':
      return custom(
        [
          part('tronco', 'taper', 0, 0, 0, 40, 40, h * 0.5, 'detail', { r: 0.6 }),
          ...[-1, 1].map((s) => part('ramo', 'taper', s * 30, 0, h * 0.32, 14, 14, h * 0.18, 'detail', { r: 0.5 })),
          ...crown(w, d, h * 0.35, h * 0.65),
        ],
        'foglie',
        undefined,
        'noce',
      );
    case 'fruit-tree':
      return custom(
        [
          part('tronco', 'taper', 0, 0, 0, 22, 22, h * 0.42, 'detail', { r: 0.65 }),
          ...crown(w, d, h * 0.3, h * 0.7),
          ...[
            [-0.32, 0.1, 0.38],
            [0.3, -0.08, 0.42],
            [0.05, 0.36, 0.33],
            [-0.12, -0.33, 0.47],
            [0.22, 0.24, 0.55],
            [-0.26, 0.2, 0.6],
          ].map(([fx, fy, fz]) => part('frutto', 'rbox', fx * w, fy * d, h * fz, 11, 11, 11, 'front', { r: 50 })),
        ],
        'foglie',
        'frutti',
        'noce',
      );
    case 'cypress':
      return custom(
        [
          part('tronco', 'cyl', 0, 0, 0, 12, 12, 40, 'detail'),
          part('chioma', 'rbox', 0, 0, 25, w * 0.85, d * 0.85, (h - 25) * 0.4, 'body', { r: 30 }),
          part('chioma', 'taper', 0, 0, 25 + (h - 25) * 0.25, w, d, (h - 25) * 0.75, 'body', { r: 0.12 }),
        ],
        'foglie',
        undefined,
        'noce',
      );
    case 'palm': {
      const tz = h - 80;
      return custom(
        [
          part('stipite', 'taper', 0, 0, 0, 40, 40, tz + 10, 'detail', { r: 0.7 }),
          ...range(Math.max(3, Math.floor(tz / 70))).map((k) => part('anello', 'cyl', 0, 0, 30 + k * 70, 38 - k * 1.5, 38 - k * 1.5, 6, 'detail', { mat: 'noce' })),
          part('cuore', 'rbox', 0, 0, tz, 50, 50, 40, 'body', { r: 20 }),
          part('germoglio', 'rbox', 0, 0, h - 45, 26, 26, 45, 'body', { r: 10 }),
          ...[
            [1, 0],
            [-1, 0],
          ].flatMap(([sx]) => [part('fronda', 'rbox', (sx * w) / 4, 0, tz + 20, w / 2, 40, 8, 'body', { r: 4 }), part('punta', 'rbox', sx * (w / 2 - 20), 0, tz, 40, 34, 22, 'body', { r: 8 })]),
          ...[1, -1].flatMap((sy) => [part('fronda', 'rbox', 0, (sy * d) / 4, tz + 20, 40, d / 2, 8, 'body', { r: 4 }), part('punta', 'rbox', 0, sy * (d / 2 - 20), tz, 34, 40, 22, 'body', { r: 8 })]),
          ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => part('fronda', 'rbox', sx * w * 0.16, sy * d * 0.16, tz + 26, w * 0.3, d * 0.3, 6, 'body', { r: 3 }))),
        ],
        'foglie',
        undefined,
        'legno-grigio',
      );
    }
    case 'shrub':
      return custom(crown(w, d, 0, h), 'foglie');
    case 'lavender': {
      const n = Math.max(3, Math.round(w / 22));
      return custom(
        [part('cespi', 'rbox', 0, 0, 0, w, d, h * 0.55, 'body', { r: 15 }), ...spread(n, -w / 2 + 10, w / 2 - 10).map((x) => part('spighe', 'rbox', x, 0, h * 0.45, 20, d * 0.9, h * 0.55, 'front', { r: 50 }))],
        'foglie',
        'fiori-lavanda',
      );
    }
    case 'lamp-post':
      return custom(
        [
          part('base', 'cyl', 0, 0, 0, w, d, 12, 'body'),
          part('palo', 'cyl', 0, 0, 12, 8, 8, h - 62, 'body'),
          part('portalampada', 'box', 0, 0, h - 52, 26, 26, 3, 'body'),
          part('vetro', 'box', 0, 0, h - 49, 24, 24, 34, 'detail'),
          part('lampadina', 'cyl', 0, 0, h - 45, 8, 8, 14, 'front'),
          part('cappello', 'taper', 0, 0, h - 16, w, d, 12, 'body', { r: 0.25 }),
          part('pinnacolo', 'cyl', 0, 0, h - 4, 4, 4, 4, 'body'),
        ],
        'metallo-nero',
        'similpelle-bianca',
        'vetro',
      );
    case 'bollard':
      return custom(
        [part('corpo', 'cyl', 0, 0, 0, w, d, h - 15, 'body'), part('diffusore', 'cyl', 0, 0, h - 15, w * 0.85, d * 0.85, 10, 'front'), part('cappello', 'cyl', 0, 0, h - 5, w, d, 5, 'body')],
        'metallo-antracite',
        'similpelle-bianca',
      );
    case 'ground-spot':
      return custom([part('corpo', 'cyl', 0, 0, 0, w, d, h - 1, 'body'), part('lente', 'cyl', 0, 0, h - 1, w * 0.7, d * 0.7, 1, 'front')], 'metallo-antracite', 'similpelle-bianca');
    case 'garden-bench': {
      const n = 4;
      const sd = (d - 14) / n;
      return custom(
        [
          ...[-1, 1].flatMap((s) => [
            part('gamba anteriore', 'box', s * (w / 2 - 3), d / 2 - 3, 0, 6, 6, 62, 'detail'),
            part('gamba posteriore', 'box', s * (w / 2 - 3), -d / 2 + 3, 0, 6, 6, h, 'detail'),
            part('bracciolo', 'rbox', s * (w / 2 - 3), 0, 58, 6, d, 4, 'detail', { r: 1 }),
            part('telaio seduta', 'box', s * (w / 2 - 3), 0, 38, 6, d - 10, 4, 'detail'),
          ]),
          ...range(n).map((k) => part('doga seduta', 'rbox', 0, -d / 2 + 10 + sd * (k + 0.5), 42, w - 12, sd - 1.2, 3, 'body', { r: 0.6 })),
          ...[50, 61, 72].map((z) => part('doga schienale', 'rbox', 0, -d / 2 + 3, z, w - 12, 3, 8, 'body', { r: 0.6 })),
        ],
        'teak',
        undefined,
        'metallo-nero',
      );
    }
    case 'daybed':
      return custom(
        [
          ...[-1, 1].flatMap((ax) => [-1, 1].map((ay) => part('palo', 'box', ax * (w / 2 - 4), ay * (d / 2 - 4), 0, 8, 8, h, 'detail'))),
          part('base', 'rbox', 0, 0, 10, w - 16, d - 16, 25, 'detail', { r: 1 }),
          part('materasso', 'cushion', 0, 0, 35, w - 22, d - 22, 18, 'body'),
          part('cuscini', 'cushion', 0, -d / 2 + 24, 53, w - 40, 16, 38, 'front'),
          part('cielo', 'box', 0, 0, h - 8, w, d, 8, 'body'),
          ...[-1, 1].flatMap((ax) => [-1, 1].map((ay) => part('tenda', 'rbox', ax * (w / 2 - 22), ay * (d / 2 - 2), 30, 26, 4, h - 38, 'body', { r: 1.5 }))),
        ],
        'tessuto-esterno',
        'tessuto-verde',
        'teak',
      );
    case 'outdoor-kitchen': {
      const top = 86;
      return custom(
        [
          part('mobile', 'rbox', 0, -2, 0, w, d - 4, top, 'body', { r: 1 }),
          ...range(4).map((k) => part('anta', 'box', -w / 2 + (w / 4) * (k + 0.5), d / 2 - 4.5, 10, w / 4 - 1.2, 1, top - 16, 'front')),
          part('piano', 'rbox', 0, 0, top, w, d, 4, 'detail', { r: 0.6, mat: 'cemento' }),
          part('griglia', 'box', -w / 4, 0, top + 4, w * 0.35, d - 16, 2, 'detail', { mat: 'metallo-nero' }),
          ...spread(6, -w / 4 - w * 0.15, -w / 4 + w * 0.15).map((x) => part('barra', 'box', x, 0, top + 6, 1, d - 20, 1, 'detail', { mat: 'metallo-cromo' })),
          part('lavello', 'box', w / 4, 4, top + 3.6, 45, 35, 0.8, 'detail', { mat: 'metallo-cromo' }),
          part('rubinetto', 'cyl', w / 4, -d / 2 + 8, top + 4, 3.5, 3.5, h - top - 4, 'detail', { mat: 'metallo-cromo' }),
          part('bocca', 'cyl', w / 4, -d / 2 + 15, h - 4, 2.5, 16, 2.5, 'detail', { mat: 'metallo-cromo', axis: 'y' }),
        ],
        'pietra',
        'teak',
        'cemento',
      );
    }
    case 'pizza-oven':
      return custom(
        [
          part('basamento', 'rbox', 0, 0, 0, w, d, 90, 'body', { r: 1 }),
          part('legnaia', 'box', 0, d / 2 - 0.5, 12, w * 0.5, 1, 50, 'detail', { mat: 'marrone-nero' }),
          part('piano', 'rbox', 0, 0, 90, w, d, 8, 'detail', { r: 0.8 }),
          part('cupola', 'rbox', 0, -5, 98, w - 14, d - 24, 55, 'front', { r: 50 }),
          part('bocca', 'rbox', 0, d / 2 - 14, 98, 40, 6, 32, 'body', { r: 2 }),
          part('imboccatura', 'box', 0, d / 2 - 10.5, 100, 28, 1, 22, 'detail', { mat: 'marrone-nero' }),
          part('brace', 'box', 0, d / 2 - 10, 100, 16, 1, 4, 'detail', { mat: 'brace' }),
          part('canna fumaria', 'cyl', 0, -12, 150, 18, 18, h - 154, 'detail', { mat: 'metallo-nero' }),
          part('comignolo', 'cyl', 0, -12, h - 4, 24, 24, 4, 'detail', { mat: 'metallo-nero' }),
        ],
        'pietra',
        'terracotta',
        'cemento',
      );
    case 'fire-pit':
      return custom(
        [
          part('anello in pietra', 'cyl', 0, 0, 0, w, d, h - 12, 'body'),
          part('braciere', 'cyl', 0, 0, h - 14, w * 0.8, d * 0.8, 6, 'detail'),
          part('ceppo', 'rbox', 0, 0, h - 10, w * 0.45, 8, 6, 'front', { r: 2 }),
          part('ceppo', 'rbox', 0, 0, h - 10, 8, w * 0.45, 6, 'front', { r: 2 }),
          part('fiamma', 'taper', 0, 0, h - 10, 22, 22, 10, 'detail', { r: 0.2, mat: 'brace' }),
        ],
        'pietra',
        'noce',
        'metallo-nero',
      );
    default:
      return null;
  }
}
