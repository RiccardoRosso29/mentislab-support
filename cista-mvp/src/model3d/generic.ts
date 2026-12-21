import type { Item } from '../model/types';
import type { CustomPart, MaterialKey, ModelSpec } from './spec';
import type { Dims } from './build';
import { applyStyle } from './styles';
import { applyConfig } from './config';
import { moreSpec } from './genericMore';
import { chaiseArmW } from '../model/furniture';

/**
 * Mobili generici (quelli senza un prodotto vero) costruiti con le stesse famiglie dei prodotti reali:
 * stessi spessori, cuscini imbottiti, gambe, maniglie e smussi. L'ingombro resta quello del mobile in pianta.
 * Restituisce null per i tipi che non hanno ancora una famiglia (restano i pezzi semplici).
 */
const src = 'Mobile generico: proporzioni tipiche, misure dalla pianta.';

function chair(it: Item): CustomPart[] {
  const { w, d, h } = it;
  const leg = Math.max(2.4, Math.min(4, w * 0.07));
  const seatZ = Math.min(46, h * 0.53);
  const lx = w / 2 - leg / 2 - 1;
  const ly = d / 2 - leg / 2 - 1;
  return [
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map<CustomPart>((sy) => ({ name: `gamba ${sy > 0 ? 'ant.' : 'post.'} ${sx < 0 ? 'sx' : 'dx'}`, shape: 'taper', r: 0.75, x: sx * lx, y: sy * ly, z: 0, w: leg, d: leg, h: seatZ - 3, role: 'detail' })),
    ),
    { name: 'telaio seduta', shape: 'rbox', r: 0.6, x: 0, y: 0, z: seatZ - 5, w: w - 2, d: d - 2, h: 3, role: 'detail' },
    { name: 'seduta', shape: 'cushion', x: 0, y: 0.5, z: seatZ - 2, w: w - 1, d: d - 2, h: 4.5, role: 'front' },
    ...[-1, 1].map<CustomPart>((sx) => ({ name: `montante ${sx < 0 ? 'sx' : 'dx'}`, shape: 'rbox', r: 0.6, x: sx * lx, y: -ly, z: seatZ - 3, w: leg, d: leg, h: h - seatZ + 3, role: 'detail' })),
    { name: 'schienale', shape: 'rbox', r: 1, x: 0, y: -ly, z: h - Math.min(22, (h - seatZ) * 0.6), w: w - 1, d: 2.2, h: Math.min(22, (h - seatZ) * 0.6), role: 'body', tilt: 6 },
  ];
}

/** direzione (tiltDir) verso cui si inclina la cima di una gamba al vertice (sx, sy) perché punti al centro */
const inward = (sx: number, sy: number) => (Math.atan2(-sx, sy) * 180) / Math.PI;

function stool(it: Item): CustomPart[] {
  const { w, d, h } = it;
  const R = Math.min(w, d) / 2;
  const seatT = 4.5;
  const legH = h - seatT - 1.5;
  const splay = 6;
  const t = Math.tan((splay * Math.PI) / 180);
  // piedi larghi a terra, cima delle gambe sotto la seduta
  const foot = R * 0.92 - 1.6;
  const legAt = (z: number) => foot - (z * t) / Math.SQRT2;
  const ringZ = h * 0.3;
  const rail = legAt(ringZ);
  const parts: CustomPart[] = [
    // seduta tornita: bordo arrotondato sopra, sotto più stretta (come quelle in legno curvato)
    { name: 'seduta', shape: 'lathe', prof: [0.8, 0.93, 0.99, 1, 0.985, 0.94], x: 0, y: 0, z: h - seatT, w, d, h: seatT, role: 'body' },
    // anello sotto la seduta che tiene le gambe
    { name: 'anello', shape: 'cyl', x: 0, y: 0, z: h - seatT - 2.5, w: 2 * (legAt(legH) + 1.6), d: 2 * (legAt(legH) + 1.6), h: 2.5, role: 'detail' },
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map<CustomPart>((sy) => ({ name: 'gamba', shape: 'taper', r: 0.75, x: (sx * foot) / Math.SQRT2, y: (sy * foot) / Math.SQRT2, z: 0, w: 2.6, d: 2.6, h: legH, role: 'detail', tilt: splay, tiltDir: inward(sx, sy) })),
    ),
    // poggiapiedi: quattro traverse tonde all'altezza dei piedi
    ...[-1, 1].map<CustomPart>((s2) => ({ name: 'poggiapiedi', shape: 'cyl', axis: 'x', x: 0, y: (s2 * rail) / Math.SQRT2, z: ringZ, w: (2 * rail) / Math.SQRT2, d: 1.8, h: 1.8, role: 'detail' })),
    ...[-1, 1].map<CustomPart>((s2) => ({ name: 'traversa', shape: 'cyl', axis: 'y', x: (s2 * rail) / Math.SQRT2, y: 0, z: ringZ - 4, w: 1.6, d: (2 * rail) / Math.SQRT2, h: 1.6, role: 'detail' })),
  ];
  return parts;
}

function officeChair(it: Item): CustomPart[] {
  const { w, d, h } = it;
  const seatZ = Math.min(48, h * 0.42);
  const spoke = (k: number) => ((k * 72 + 36) * Math.PI) / 180; // 5 razze, una verso il fronte
  const backY = -d / 2 + 2.5;
  const backZ = seatZ + 12;
  const P: CustomPart[] = [];
  // base a stella: 5 razze dal mozzo alle ruote doppie; la base occupa tutta la pianta
  for (let k = 0; k < 5; k++) {
    const rx = Math.sin(spoke(k)) * (w / 2 - 2);
    const ry = -Math.cos(spoke(k)) * (d / 2 - 2.5);
    const L = Math.hypot(rx, ry);
    const yaw = (Math.atan2(rx, -ry) * 180) / Math.PI;
    P.push({ name: 'razza', shape: 'rbox', r: 1.2, x: rx / 2, y: ry / 2, z: 5, w: 4, d: L - 1, h: 3, role: 'detail', yaw });
    P.push({ name: 'ruota', shape: 'cyl', axis: 'x', x: rx, y: ry, z: 0, w: 4, d: 5, h: 5, role: 'detail', mat: 'plastica-nera' });
    P.push({ name: 'forcella', shape: 'cyl', x: rx, y: ry, z: 4.6, w: 2.4, d: 2.4, h: 1.6, role: 'detail' });
  }
  P.push(
    { name: 'mozzo', shape: 'taper', r: 0.7, x: 0, y: 0, z: 4, w: 9, d: 9, h: 6, role: 'detail' },
    { name: 'pistone a gas', shape: 'cyl', x: 0, y: 0, z: 10, w: 5, d: 5, h: 12, role: 'detail' },
    { name: 'colonna', shape: 'cyl', x: 0, y: 0, z: 22, w: 3.6, d: 3.6, h: seatZ - 27, role: 'body' },
    { name: 'meccanismo', shape: 'rbox', r: 1, x: 0, y: 1, z: seatZ - 6, w: Math.min(24, w * 0.4), d: Math.min(22, d * 0.4), h: 3.5, role: 'detail' },
    { name: 'scocca seduta', shape: 'rbox', r: 1.5, x: 0, y: 2, z: seatZ - 3, w: w * 0.74, d: d * 0.72, h: 3, role: 'detail' },
    { name: 'seduta', shape: 'cushion', x: 0, y: 2.5, z: seatZ - 0.5, w: w * 0.76, d: d * 0.74, h: 8, role: 'front' },
    // stelo a L che porta lo schienale, poi lo schienale sagomato: supporto lombare più spesso
    { name: 'stelo schienale', shape: 'rbox', r: 1, x: 0, y: backY + 1, z: seatZ - 4, w: 6, d: 3, h: backZ - seatZ + 10, role: 'detail' },
    { name: 'scocca schienale', shape: 'rbox', r: 3, x: 0, y: backY - 0.5, z: backZ, w: w * 0.66, d: 2.5, h: h - backZ - 0.5, role: 'detail', tilt: 8 },
    { name: 'schienale', shape: 'cushion', x: 0, y: backY + 2.5, z: backZ + 1, w: w * 0.62, d: 5, h: h - backZ - 3, role: 'front', tilt: 8 },
    { name: 'lombare', shape: 'cushion', x: 0, y: backY + 6, z: backZ + 4, w: w * 0.5, d: 3, h: Math.min(14, (h - backZ) * 0.3), role: 'front', tilt: 8 },
  );
  // braccioli a T con il poggiabraccio morbido
  for (const sx of [-1, 1]) {
    const x = sx * Math.min(w / 2 - 3, w * 0.38 + 3);
    P.push(
      { name: 'attacco bracciolo', shape: 'rbox', r: 0.8, x: sx * ((w * 0.3 + Math.abs(x)) / 2), y: 1, z: seatZ - 4, w: Math.abs(x) - w * 0.3 + 3, d: 4, h: 2.5, role: 'detail' },
      { name: 'braccio', shape: 'rbox', r: 1, x, y: 1, z: seatZ - 4, w: 3, d: 5, h: 23, role: 'detail' },
      { name: 'poggiabraccio', shape: 'cushion', x, y: 2, z: seatZ + 19, w: 6, d: Math.min(26, d * 0.42), h: 3, role: 'detail', mat: 'plastica-nera' },
    );
  }
  return P;
}

type P = CustomPart;
const part = (name: string, shape: P['shape'], x: number, y: number, z: number, w: number, d: number, h: number, role: P['role'] = 'body', extra: Partial<P> = {}): P => ({ name, shape, x, y, z, w, d, h, role, ...extra });

function tv({ w, d, h }: Item): P[] {
  const pd = Math.min(4, d * 0.5);
  const py = -d / 2 + 1.5 + pd / 2;
  return [
    part('base', 'rbox', 0, 0, 0, w * 0.3, d, 1.5, 'detail', { r: 0.6 }),
    part('collo', 'rbox', 0, py, 1.5, 7, 2.5, 6, 'detail', { r: 0.5 }),
    part('cornice', 'rbox', 0, py, 6, w, pd, h - 6, 'body', { r: 0.6 }),
    part('schermo', 'box', 0, py + pd / 2 + 0.1, 6.8, w - 1.6, 0.2, h - 8.8, 'body', { mat: 'schermo' }),
  ];
}

function washer({ w, d, h }: Item): P[] {
  const ring = w * 0.62;
  const glass = w * 0.46;
  const dz = h * 0.16;
  return [
    part('mobile', 'rbox', 0, -1.5, 0, w, d - 3, h, 'body', { r: 1.2 }),
    part('anello oblò', 'cyl', 0, d / 2 - 1.8, dz, ring, 2.4, ring, 'detail', { axis: 'y', mat: 'metallo-cromo' }),
    part('vetro oblò', 'cyl', 0, d / 2 - 0.4, dz + (ring - glass) / 2, glass, 0.8, glass, 'detail', { axis: 'y', mat: 'schermo' }),
    part('cassetto detersivo', 'rbox', -w * 0.28, d / 2 - 2.4, h - 13, w * 0.32, 1.2, 8, 'body', { r: 0.4 }),
    part('display', 'box', w * 0.08, d / 2 - 2.6, h - 11, w * 0.16, 0.8, 4, 'detail', { mat: 'schermo' }),
    part('manopola', 'cyl', w * 0.32, d / 2 - 2.2, h - 13, 6.5, 1.6, 6.5, 'detail', { axis: 'y', mat: 'metallo-cromo' }),
  ];
}

function fridge({ w, d, h }: Item): P[] {
  const split = h * 0.62;
  const by = d - 4.5;
  return [
    part('mobile', 'rbox', 0, -d / 2 + by / 2, 0, w, by, h, 'body', { r: 1 }),
    part('anta frigo', 'rbox', 0, d / 2 - 3.5, 0.5, w - 0.4, 2, split - 0.8, 'front', { r: 0.8 }),
    part('anta freezer', 'rbox', 0, d / 2 - 3.5, split + 0.3, w - 0.4, 2, h - split - 0.8, 'front', { r: 0.8 }),
    part('maniglia frigo', 'rbox', -w / 2 + 5, d / 2 - 1.25, split - 40, 2, 2.5, 32, 'detail', { r: 0.8, mat: 'metallo-cromo' }),
    part('maniglia freezer', 'rbox', -w / 2 + 5, d / 2 - 1.25, split + 5, 2, 2.5, Math.min(30, h - split - 12), 'detail', { r: 0.8, mat: 'metallo-cromo' }),
  ];
}

function kitchenBase({ w, d, h }: Item): P[] {
  const top = 4;
  const pl = 10;
  return [
    part('zoccolo', 'box', 0, -3, 0, w - 1, d - 10, pl, 'detail', { mat: 'plastica-nera' }),
    part('scocca', 'box', 0, -1.6, pl, w, d - 3.2, h - top - pl, 'body'),
    part('anta', 'box', 0, d / 2 - 2.1, pl + 0.3, w - 0.6, 1.8, h - top - pl - 0.6, 'front'),
    part('maniglia', 'rbox', 0, d / 2 - 0.6, h - top - 5, Math.min(w * 0.5, 30), 1.2, 1.3, 'detail', { r: 0.5, mat: 'metallo-cromo' }),
    part('piano', 'rbox', 0, 0, h - top, w, d, top, 'detail', { r: 0.4, mat: 'rovere-chiaro' }),
  ];
}

function kitchenWall({ w, d, h }: Item): P[] {
  return [
    part('scocca', 'box', 0, -d / 2 + (d - 2.6) / 2, 0, w, d - 2.6, h, 'body'),
    part('anta', 'box', 0, d / 2 - 1.7, 0.3, w - 0.6, 1.8, h - 0.6, 'front'),
    part('maniglia', 'rbox', 0, d / 2 - 0.4, 1.5, Math.min(w * 0.5, 30), 0.8, 1.3, 'detail', { r: 0.35, mat: 'metallo-cromo' }),
  ];
}

function toilet({ w, d, h }: Item): P[] {
  const tankD = Math.min(18, d * 0.3);
  const bowlD = d - tankD + 2;
  return [
    part('piede', 'rbox', 0, 4, 0, w * 0.55, d * 0.5, 30, 'body', { r: 5 }),
    part('vaso', 'rbox', 0, d / 2 - bowlD / 2, 26, w, bowlD, 13, 'body', { r: 6 }),
    part('sedile', 'rbox', 0, d / 2 - bowlD / 2 + 1, 39, w - 1, bowlD - 3, 2.5, 'front', { r: 1.2 }),
    part('cassetta', 'rbox', 0, -d / 2 + tankD / 2, 39, w * 0.92, tankD, h - 40, 'body', { r: 2 }),
    part('pulsante', 'cyl', 0, -d / 2 + tankD / 2, h - 1, 6, 6, 1, 'detail', { mat: 'metallo-cromo' }),
  ];
}

function bidet({ w, d, h }: Item): P[] {
  return [
    part('piede', 'rbox', 0, 3, 0, w * 0.6, d * 0.55, 28, 'body', { r: 5 }),
    part('vaso', 'rbox', 0, 3, 26, w, d - 6, h - 28, 'body', { r: 6 }),
    part('retro', 'rbox', 0, -d / 2 + 4, 26, w * 0.7, 8, h - 28, 'body', { r: 2 }),
    part('rubinetto', 'cyl', 0, -d / 2 + 4, h - 2, 3.5, 3.5, 2, 'detail', { mat: 'metallo-cromo' }),
  ];
}

function vanity({ w, d, h }: Item): P[] {
  const legH = 24;
  const topZ = h - 16;
  const body = topZ - legH;
  const dh = body / 2;
  const leg = 3;
  return [
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => part('gamba', 'taper', sx * (w / 2 - 3), sy * (d / 2 - 5), 0, leg, leg, legH, 'detail', { r: 0.8 }))),
    part('scocca', 'box', 0, -1.5, legH, w - 2, d - 5, body, 'body'),
    ...[0, 1].flatMap((k) => [
      part('cassetto', 'box', 0, d / 2 - 2.5, legH + dh * k + 0.3, w - 2.6, 1.8, dh - 0.6, 'front'),
      part('maniglia', 'rbox', 0, d / 2 - 0.8, legH + dh * (k + 1) - 5, w * 0.3, 1.2, 1.2, 'detail', { r: 0.5, mat: 'metallo-cromo' }),
    ]),
    part('top lavabo', 'rbox', 0, 0, topZ, w, d, 4, 'detail', { r: 1, mat: 'ceramica' }),
    part('miscelatore', 'cyl', 0, -d / 2 + 7, topZ + 4, 3.5, 3.5, 12, 'detail', { mat: 'metallo-cromo' }),
    part('bocca', 'rbox', 0, -d / 2 + 11, h - 3, 2.5, 10, 2.5, 'detail', { r: 1, mat: 'metallo-cromo' }),
  ];
}

function shower({ w, d, h }: Item): P[] {
  const tray = 5;
  const gh = h - tray;
  return [
    part('piatto', 'rbox', 0, 0, 0, w, d, tray, 'body', { r: 1, mat: 'ceramica' }),
    part('vetro frontale', 'box', 0, d / 2 - 0.6, tray, w - 2, 0.8, gh, 'body', { mat: 'vetro' }),
    part('vetro laterale', 'box', -w / 2 + 0.6, 0, tray, 0.8, d - 2, gh, 'body', { mat: 'vetro' }),
    part('profilo angolo', 'box', -w / 2 + 1, d / 2 - 1, tray, 2, 2, gh, 'detail', { mat: 'metallo-cromo' }),
    part('profilo alto', 'box', 0, d / 2 - 1, h - 1.5, w - 2, 1.5, 1.5, 'detail', { mat: 'metallo-cromo' }),
    part('maniglia', 'rbox', w * 0.2, d / 2 - 0.6, tray + gh * 0.45, 2, 3, 30, 'detail', { r: 0.8, mat: 'metallo-cromo' }),
    part('colonna doccia', 'cyl', w / 2 - 8, -d / 2 + 3, tray, 2.4, 2.4, gh - 14, 'detail', { mat: 'metallo-cromo' }),
    part('braccio', 'rbox', w / 2 - 8, -d / 2 + 10, h - 16, 2, 16, 2, 'detail', { r: 0.8, mat: 'metallo-cromo' }),
    part('soffione', 'cyl', w / 2 - 8 - Math.min(10, w * 0.12) + 1, -d / 2 + 17, h - 17.5, Math.min(22, w * 0.26), Math.min(22, w * 0.26), 1.5, 'detail', { mat: 'metallo-cromo' }),
    part('miscelatore', 'rbox', w / 2 - 8, -d / 2 + 4.5, tray + 100, 7, 4, 7, 'detail', { r: 1, mat: 'metallo-cromo' }),
  ];
}

function bathtub({ w, d, h }: Item): P[] {
  const t = 8;
  return [
    part('fianco fronte', 'rbox', 0, d / 2 - t / 2, 0, w, t, h, 'body', { r: 2 }),
    part('fianco retro', 'rbox', 0, -d / 2 + t / 2, 0, w, t, h, 'body', { r: 2 }),
    part('testata sx', 'rbox', -w / 2 + t / 2, 0, 0, t, d, h, 'body', { r: 2 }),
    part('testata dx', 'rbox', w / 2 - t / 2, 0, 0, t, d, h, 'body', { r: 2 }),
    part('fondo', 'rbox', 0, 0, 0, w - 2 * t + 2, d - 2 * t + 2, h - 38, 'body', { r: 6 }),
  ];
}

function rack({ w, d, h }: Item): P[] {
  const out: P[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push(part('montante', 'cyl', sx * (w / 2 - 1), sy * (d / 2 - 1), 0, 2, 2, h, 'body'));
  for (const z of [h * 0.3, h * 0.6, h - 2]) {
    out.push(part('traversa', 'box', 0, -d / 2 + 1, z, w, 1.2, 1.2, 'body'), part('traversa', 'box', 0, d / 2 - 1, z, w, 1.2, 1.2, 'body'));
    for (let k = 0; k < 9; k++) out.push(part('filo', 'box', -w / 2 + 2 + ((w - 4) * (k + 0.5)) / 9, 0, z + 0.2, 0.6, d - 2, 0.6, 'detail'));
  }
  return out;
}

function plant({ w, d, h }: Item): P[] {
  // vaso tornito con bordo, terra, e una pianta fatta di foglie vere su piccioli (come una pianta d'appartamento)
  const potH = Math.min(32, h * 0.27);
  const potW = Math.min(w, d) * 0.52;
  return [
    part('vaso', 'lathe', 0, 0, 0, potW, potW, potH, 'detail', { mat: 'terracotta', prof: [0.7, 0.76, 0.84, 0.92, 0.97, 1], open: true }),
    part('terra', 'cyl', 0, 0, potH * 0.86, potW * 0.88, potW * 0.88, 1.2, 'detail', { mat: 'marrone-nero' }),
    part('foglie', 'leaves', 0, 0, potH * 0.8, w, d, h - potH * 0.8, 'body', { leaf: 'broad', seed: Math.round(w + d) }),
  ];
}

function floorLamp({ w, d, h }: Item): P[] {
  const shade = Math.min(32, h * 0.22);
  return [
    part('base', 'cyl', 0, 0, 0, w * 0.75, d * 0.75, 2.5, 'detail'),
    part('stelo', 'cyl', 0, 0, 2.5, 2, 2, h - shade - 2.5 + 6, 'detail', { mat: 'metallo-cromo' }),
    part('paralume', 'lathe', 0, 0, h - shade, w, d, shade, 'body', { prof: [1, 0.92, 0.85, 0.79], open: true }),
  ];
}

function tableLamp({ w, d, h }: Item): P[] {
  const shade = h * 0.42;
  return [
    // base tornita in ceramica a forma di vaso, paralume tronco-conico aperto
    part('base', 'lathe', 0, 0, 0, w * 0.5, d * 0.5, (h - shade) * 0.82, 'detail', { mat: 'ceramica', prof: [0.55, 0.85, 1, 0.92, 0.6, 0.3, 0.22] }),
    part('stelo', 'cyl', 0, 0, (h - shade) * 0.8, 1.4, 1.4, (h - shade) * 0.2 + 4, 'detail', { mat: 'ottone' }),
    part('paralume', 'lathe', 0, 0, h - shade, w, d, shade, 'body', { prof: [1, 0.9, 0.8, 0.72], open: true }),
  ];
}

/** scala dritta: alzata di circa 18 cm, pedate in rovere su un fianco bianco */
function stairs({ w, d, h }: Item): P[] {
  const n = Math.max(3, Math.round(h / 18));
  const run = d / n;
  const rise = h / n;
  const out: P[] = [];
  for (let k = 0; k < n; k++) {
    const y = d / 2 - run * (k + 0.5);
    out.push(part('alzata', 'box', 0, y, 0, w, run, rise * (k + 1) - 3, 'detail'));
    out.push(part('pedata', 'rbox', 0, y, rise * (k + 1) - 3, w, run, 3, 'body', { r: 0.6 }));
  }
  return out;
}

function pendant({ w, d, h }: Item): P[] {
  const shade = Math.min(26, h * 0.35);
  return [
    part('rosone', 'cyl', 0, 0, h - 3, 12, 12, 3, 'detail'),
    part('cavo', 'cyl', 0, 0, shade - 2, 0.6, 0.6, h - shade, 'detail'),
    part('paralume', 'lathe', 0, 0, 0, w, d, shade, 'body', { prof: [1, 0.93, 0.7, 0.42, 0.24, 0.16, 0.14], open: true }),
    part('lampadina', 'cyl', 0, 0, 1, w * 0.3, d * 0.3, 3, 'front'),
  ];
}

function ceilingLamp({ w, d, h }: Item): P[] {
  return [part('base', 'cyl', 0, 0, h * 0.6, w, d, h * 0.4, 'detail'), part('diffusore', 'cyl', 0, 0, 0, w * 0.94, d * 0.94, h * 0.6, 'body')];
}

function spotTrack({ w, d, h }: Item): P[] {
  return [
    part('binario', 'rbox', 0, 0, h - 3, w, d, 3, 'detail', { r: 0.4 }),
    ...[-0.36, 0, 0.36].flatMap((k) => [
      part('attacco', 'cyl', k * w, 0, h - 6, 1.6, 1.6, 3, 'detail'),
      part('faretto', 'cyl', k * w, 0, 0, Math.min(7, d), Math.min(7, d), h - 6, 'body'),
    ]),
  ];
}

function wallLamp({ w, d, h }: Item): P[] {
  return [
    part('piastra', 'rbox', 0, -d / 2 + 0.8, h * 0.25, 9, 1.6, h * 0.5, 'detail', { r: 0.6 }),
    part('braccio', 'box', 0, -d / 2 + 4, h * 0.45, 1.4, 6, 1.4, 'detail'),
    part('paralume', 'taper', 0, 1.5, 0, w, d - 3, h, 'body', { r: 0.75 }),
  ];
}

export function genericSpec(it: Item): ModelSpec | null {
  const { w, d, h } = it;
  const fabric: MaterialKey = 'tessuto-grigio-chiaro';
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
        legH: it.type === 'armchair' ? 9 : 11,
        legStyle: 'taper',
        mats: { body: fabric, front: fabric, detail: 'noce' },
        source: src,
      };
    }
    case 'coffee-table':
      return { family: 'desk', top: 4, topR: 1.2, legStyle: 'square', legW: 5, inset: 3, apron: 5, shelf: h > 35 ? 10 : undefined, mats: { body: 'rovere-chiaro', detail: 'rovere-chiaro' }, source: src };
    case 'dining-table':
      return { family: 'desk', top: 3.5, topR: 1, legStyle: 'square', legW: 6, inset: 5, apron: 9, mats: { body: 'rovere-chiaro', detail: 'rovere-chiaro' }, source: src };
    case 'desk':
      return { family: 'desk', top: 2.5, legStyle: 'round', legW: 4, inset: 4, modesty: true, mats: { body: 'laminato-bianco', detail: 'metallo-nero' }, source: src };
    case 'tv-unit':
    case 'sideboard':
      return {
        family: 'drawer-chest',
        cols: Math.max(2, Math.round(w / 60)),
        rows: 1,
        side: 1.8,
        plinth: 0,
        legH: it.type === 'sideboard' ? 14 : 10,
        handle: 'groove',
        topOverhang: 0,
        mats: { body: 'laminato-bianco', front: 'rovere-chiaro', detail: 'metallo-nero' },
        source: src,
      };
    case 'nightstand':
      return { family: 'drawer-chest', cols: 1, rows: 2, side: 1.8, plinth: 0, legH: 12, handle: 'knob', mats: { body: 'laminato-bianco', detail: 'rovere-chiaro' }, source: src };
    case 'dresser':
      return { family: 'drawer-chest', cols: w > 110 ? 2 : 1, rows: Math.max(2, Math.min(6, Math.round((h - 8) / 20))), side: 1.8, plinth: 6, handle: 'bar', mats: { body: 'laminato-bianco', detail: 'metallo-nero' }, source: src };
    case 'shoe-cabinet':
      return { family: 'drawer-chest', cols: Math.max(1, Math.round(w / 55)), rows: 2, side: 1.6, plinth: 4, handle: 'groove', mats: { body: 'laminato-bianco' }, source: src };
    case 'bookcase': {
      const shelves = Math.max(0, Math.round((h - 8) / 36) - 1);
      return { family: 'bookcase', shelves, side: 1.8, shelf: 1.8, plinth: 6, mats: { body: 'laminato-bianco' }, source: src };
    }
    case 'wardrobe': {
      const plinth = 6;
      return {
        family: 'bookcase',
        shelves: 1,
        side: 1.8,
        shelf: 1.8,
        plinth,
        doors: { n: Math.max(2, Math.round(w / 50)), h: Math.max(20, h - plinth - 12 - 4) },
        mats: { body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-cromo' },
        source: src,
      };
    }
    case 'bed':
    case 'bed-single': {
      const mw = Math.max(70, w - 12);
      const ml = Math.max(150, d - 16);
      return {
        family: 'bed-frame',
        mattressW: mw,
        mattressL: ml,
        mattressH: 20,
        headH: Math.max(40, Math.min(h, 140)),
        footH: 36,
        post: 6,
        railH: 16,
        deckZ: 28,
        headStyle: 'upholstered',
        showMattress: true,
        mats: { body: 'tessuto-beige', front: 'tessuto-beige', detail: 'noce' },
        source: src,
      };
    }
    case 'chair':
      return { family: 'custom', parts: chair(it), mats: { body: 'rovere-chiaro', front: 'tessuto-grigio-chiaro', detail: 'rovere-chiaro' }, source: src };
    case 'office-chair':
      return { family: 'custom', parts: officeChair(it), mats: { body: 'metallo-cromo', front: 'tessuto-grigio-scuro', detail: 'metallo-nero' }, source: src };
    case 'tv':
      return { family: 'custom', parts: tv(it), mats: { body: 'plastica-nera', detail: 'metallo-nero' }, source: src };
    case 'washing-machine':
      return { family: 'custom', parts: washer(it), mats: { body: 'metallo-bianco', detail: 'plastica-nera' }, source: src };
    case 'fridge':
      return { family: 'custom', parts: fridge(it), mats: { body: 'metallo-bianco', front: 'metallo-bianco', detail: 'metallo-cromo' }, source: src };
    case 'kitchen-base':
      return { family: 'custom', parts: kitchenBase(it), mats: { body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-cromo' }, source: src };
    case 'kitchen-wall':
      return { family: 'custom', parts: kitchenWall(it), mats: { body: 'laminato-bianco', front: 'laminato-bianco', detail: 'metallo-cromo' }, source: src };
    case 'toilet':
      return { family: 'custom', parts: toilet(it), mats: { body: 'ceramica', front: 'similpelle-bianca', detail: 'metallo-cromo' }, source: src };
    case 'bidet':
      return { family: 'custom', parts: bidet(it), mats: { body: 'ceramica', detail: 'metallo-cromo' }, source: src };
    case 'vanity':
      return { family: 'custom', parts: vanity(it), mats: { body: 'noce', front: 'noce', detail: 'metallo-nero' }, source: src };
    case 'shower':
      return { family: 'custom', parts: shower(it), mats: { body: 'ceramica', detail: 'metallo-cromo' }, source: src };
    case 'bathtub':
      return { family: 'custom', parts: bathtub(it), mats: { body: 'ceramica', detail: 'metallo-cromo' }, source: src };
    case 'drying-rack':
      return { family: 'custom', parts: rack(it), mats: { body: 'metallo-bianco', detail: 'plastica-nera' }, source: src };
    case 'shelf':
      return { family: 'custom', parts: [part('ripiano', 'rbox', 0, 0, 0, it.w, it.d, it.h, 'body', { r: 0.5 })], mats: { body: 'rovere-chiaro' }, source: src };
    case 'rug':
      // tappeto in lana con un bordo a contrasto e le frange sui lati corti
      return {
        family: 'custom',
        parts: [
          part('tappeto', 'rbox', 0, 0, 0, it.w, it.d - 6, it.h - 0.15, 'body', { r: Math.min(0.6, it.h / 2 - 0.1) }),
          ...[-1, 1].flatMap((sx) => [part('bordo', 'box', sx * (it.w / 2 - 4), 0, it.h - 0.15, 3, it.d - 14, 0.15, 'front'), part('bordo', 'box', 0, sx * (it.d / 2 - 10), it.h - 0.15, it.w - 5, 3, 0.15, 'front')]),
          ...[-1, 1].flatMap((sy) => {
            const n = Math.min(36, Math.max(6, Math.round(it.w / 3)));
            return Array.from({ length: n }, (_, k) => part('frangia', 'box', -it.w / 2 + 1.5 + ((it.w - 3) * k) / (n - 1), sy * (it.d / 2 - 1.5), 0, Math.min(1.2, (it.w / n) * 0.35), 3, 0.4, 'detail'));
          }),
        ],
        mats: { body: 'lana', front: 'tessuto-grigio-scuro', detail: 'materasso' },
        source: src,
      };
    case 'plant':
      return { family: 'custom', parts: plant(it), mats: { body: 'foglie', detail: 'terracotta' }, source: src };
    case 'floor-lamp':
      return { family: 'custom', parts: floorLamp(it), mats: { body: 'tessuto-beige', detail: 'metallo-nero' }, source: src };
    case 'table-lamp':
      return { family: 'custom', parts: tableLamp(it), mats: { body: 'tessuto-beige', detail: 'metallo-nero' }, source: src };
    case 'stairs':
      return { family: 'custom', parts: stairs(it), mats: { body: 'rovere-chiaro', detail: 'laminato-bianco' }, source: src };
    case 'pendant':
      return { family: 'custom', parts: pendant(it), mats: { body: 'metallo-nero', front: 'similpelle-bianca', detail: 'metallo-nero' }, source: src };
    case 'ceiling-lamp':
      return { family: 'custom', parts: ceilingLamp(it), mats: { body: 'similpelle-bianca', detail: 'metallo-bianco' }, source: src };
    case 'spot-track':
      return { family: 'custom', parts: spotTrack(it), mats: { body: 'metallo-nero', detail: 'metallo-nero' }, source: src };
    case 'wall-lamp':
      return { family: 'custom', parts: wallLamp(it), mats: { body: 'tessuto-beige', detail: 'metallo-nero' }, source: src };
    case 'stool':
      return { family: 'custom', parts: stool(it), mats: { body: 'rovere-chiaro', detail: 'metallo-nero' }, source: src };
    default:
      return moreSpec(it);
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
      }, it.style, it.type), it.config, it),
      dims: { w: it.w, d: cd, h: it.h },
      dy: (cd - it.d) / 2,
    };
  }
  const raw = genericSpec(it);
  const spec = raw && applyConfig(applyStyle(raw, it.style, it.type), it.config, it);
  return spec ? { spec, dims: { w: it.w, d: it.d, h: it.h }, dy: 0 } : null;
}
