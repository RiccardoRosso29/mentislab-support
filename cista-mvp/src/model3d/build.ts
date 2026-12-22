import type { LeafKind } from './organic';
import type { Ring } from './shapes';
import { cabinet } from './cabinet';
import { bed } from './bed';
import { table } from './table';
import { seating } from './seating';
import { craftPieces } from './craft';
import type { BedFrame, Bookcase, CubeShelf, Custom, Desk, DrawerChest, MaterialKey, ModelSpec, Sofa } from './spec';

/**
 * Pezzo del modello, in cm, coordinate locali del mobile:
 * x lungo la larghezza (centro 0), y verso il fronte (centro 0, fronte a +d/2), z da terra (z = base del pezzo).
 */
export type Piece = {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  mat: MaterialKey;
  /** cushion: imbottito, spigoli morbidi e facce bombate (ingombro identico alla scatola) */
  shape: 'box' | 'rbox' | 'cyl' | 'taper' | 'cushion' | 'lathe' | 'leaves' | 'slab' | 'strut' | 'tube' | 'loft' | 'sheet' | 'gable';
  /** imbottito in tessuto simulato (scripts/models/seat): il pezzo «cushion» resta la forma di riserva */
  kit?: 'pad' | 'disc' | 'chairback' | 'cube' | 'drum' | 'floor' | 'pillow';
  /** kit in piedi (schienali): h = altezza, d = spessore; altrimenti è coricato */
  up?: boolean;
  /** kit: bordino cucito */
  pipe?: boolean;
  /** loft: sezioni una sopra l'altra (vedi loftGeometry) */
  rings?: Ring[];
  /** sheet: numero di pieghe */
  folds?: number;
  /** slab in piedi (axis y) con la cima ad arco */
  arch?: boolean;
  /** lathe aperto anche sotto (paralumi) */
  hollow?: boolean;
  /** può sporgere dall'ingombro dichiarato (ringhiera, rubinetto a muro) */
  extra?: boolean;
  /** slab: raggio degli angoli in pianta; tube: raggio dei gomiti */
  rc?: number;
  /** strut: spostamento orizzontale [x, y] dal piede alla cima */
  lean?: [number, number];
  /** strut a sezione quadrata */
  square?: boolean;
  /** tube: percorso in frazioni del riquadro (x, altezza, y), chiuso ad anello */
  pts?: [number, number, number][];
  closed?: boolean;
  /** cushion: rigonfiamento (0–0,4) e freccia della curvatura in cm */
  puff?: number;
  bend?: number;
  /** colore proprio del pezzo (libri e oggetti sui ripiani) */
  tint?: string;
  /** lathe: raggi del profilo (frazioni del mezzo lato) dal basso all'alto */
  prof?: number[];
  /** lathe cavo in cima (vasi, paralumi) */
  open?: boolean;
  /** leaves: tipo di fogliame */
  leaf?: LeafKind;
  /** leaves: variante (piante uguali affiancate non sono identiche) */
  seed?: number;
  /** inclinazione all'indietro in gradi, attorno alla base del pezzo (schienali, gambe divaricate) */
  tilt?: number;
  /** direzione dell'inclinazione in gradi: 0 retro, 90 destra, 180 fronte, 270 sinistra */
  tiltDir?: number;
  /** raggio dello smusso (rbox) */
  r?: number;
  /** cilindri: rapporto raggio in alto / in basso */
  taper?: number;
  /** venatura orizzontale (legno su pannelli orizzontali) */
  grain?: 'x' | 'z';
  /** cilindro rivolto in avanti (y) o coricato lungo la larghezza (x) */
  axis?: 'x' | 'y';
  /** rotazione attorno alla verticale, in gradi, come tiltDir (razze di una base a stella) */
  yaw?: number;
};

export type Dims = { w: number; d: number; h: number };

const box = (x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey, extra: Partial<Piece> = {}): Piece => ({
  x,
  y,
  z,
  w,
  d,
  h,
  mat,
  shape: 'box',
  ...extra,
});
const rbox = (x: number, y: number, z: number, w: number, d: number, h: number, mat: MaterialKey, r: number): Piece => ({
  x,
  y,
  z,
  w,
  d,
  h,
  mat,
  shape: 'rbox',
  r: Math.min(r, w / 2 - 0.01, d / 2 - 0.01, h / 2 - 0.01),
});

function cubeShelf(s: CubeShelf, m: Dims, body: MaterialKey): Piece[] {
  const { w, d, h } = m;
  const legH = s.legH ?? 0;
  const H = h - legH;
  const out: Piece[] = [];
  const z0 = legH;
  // fianchi, cielo e fondo
  out.push(box(-w / 2 + s.outer / 2, 0, z0, s.outer, d, H, body, { grain: 'z' }));
  out.push(box(w / 2 - s.outer / 2, 0, z0, s.outer, d, H, body, { grain: 'z' }));
  out.push(box(0, 0, z0 + H - s.outer, w - 2 * s.outer, d, s.outer, body, { grain: 'x' }));
  out.push(box(0, 0, z0, w - 2 * s.outer, d, s.outer, body, { grain: 'x' }));
  const cw = (w - 2 * s.outer - (s.cols - 1) * s.inner) / s.cols;
  const ch = (H - 2 * s.outer - (s.rows - 1) * s.inner) / s.rows;
  for (let c = 1; c < s.cols; c++) {
    const x = -w / 2 + s.outer + c * cw + (c - 0.5) * s.inner;
    out.push(box(x, 0, z0 + s.outer, s.inner, d - 0.2, H - 2 * s.outer, body, { grain: 'z' }));
  }
  for (let r = 1; r < s.rows; r++) {
    const z = z0 + s.outer + r * ch + (r - 1) * s.inner;
    out.push(box(0, 0, z, w - 2 * s.outer, d - 0.2, s.inner, body, { grain: 'x' }));
  }
  if (s.back) out.push(box(0, -d / 2 + 0.25, z0 + s.outer, w - 2 * s.outer, 0.4, H - 2 * s.outer, body));
  if (legH > 0) for (const [x, y] of corners(w - 8, d - 8)) out.push({ ...box(x, y, 0, 3, 3, legH, 'metallo-nero'), shape: 'cyl' });
  return out;
}

const corners = (w: number, d: number): [number, number][] => [
  [-w / 2, -d / 2],
  [w / 2, -d / 2],
  [-w / 2, d / 2],
  [w / 2, d / 2],
];

function bookcase(s: Bookcase, m: Dims, body: MaterialKey, front: MaterialKey, detail: MaterialKey): Piece[] {
  const { w, d, h } = m;
  const out: Piece[] = [];
  const ov = s.topOverhang ?? 0;
  const topT = s.shelf;
  const sideH = h - (ov > 0 ? topT : 0);
  const sw = w - 2 * ov;
  const sd = d - ov;
  const yc = -ov / 2; // il corpo sotto il cielo è arretrato della sporgenza frontale
  out.push(box(-sw / 2 + s.side / 2, yc, 0, s.side, sd, sideH, body, { grain: 'z' }));
  out.push(box(sw / 2 - s.side / 2, yc, 0, s.side, sd, sideH, body, { grain: 'z' }));
  if (ov > 0) out.push(box(0, 0, h - topT, w, d, topT, body, { grain: 'x' }));
  else out.push(box(0, yc, h - topT, sw - 2 * s.side, sd, topT, body, { grain: 'x' }));
  // schienale sottile
  out.push(box(0, yc - sd / 2 + 0.3, s.plinth, sw - 2 * s.side, 0.4, sideH - s.plinth - topT, body));
  // zoccolo
  if (s.plinth > 0) out.push(box(0, yc + sd / 2 - 2, 0, sw - 2 * s.side, 1.6, s.plinth, body));
  const innerW = sw - 2 * s.side;
  let z = s.plinth;
  out.push(box(0, yc + 0.2, z, innerW, sd - 0.8, s.shelf, body, { grain: 'x' }));
  // fasce chiuse in basso: prima i cassetti, sopra le ante (un armadio «2 ante e 2 cassetti»)
  const top = h - topT;
  const bands = [s.drawers ? { ...s.drawers, drawer: true } : null, s.doors ? { ...s.doors, drawer: false } : null].filter((b): b is { n: number; h: number; drawer: boolean } => !!b);
  if (bands.length) {
    // se sopra l'ultima fascia resterebbe solo una fessura, l'anta arriva fin sotto il cielo
    const used = z + bands.reduce((a, b) => a + s.shelf + b.h, 0) + s.shelf;
    const last = bands[bands.length - 1];
    const fillTop = top - used < 12;
    if (fillTop) last.h = top - (used - s.shelf - last.h) - s.shelf;
    for (const [bi, band] of bands.entries()) {
      const n = band.n;
      const fw = innerW / n;
      for (let k = 0; k < n; k++) {
        const x = -innerW / 2 + fw * (k + 0.5);
        // frontali rientrati della sporgenza della maniglia: l'ingombro resta quello dichiarato
        const hd = band.drawer ? 1.6 : 1.2;
        const face = yc + sd / 2 - hd;
        out.push(box(x, face - 0.8, z + s.shelf + 0.2, fw - 0.4, 1.6, band.h - 0.4, front));
        if (band.drawer) out.push({ ...box(x, face + hd / 2, z + s.shelf + band.h * 0.6, 2.6, hd, 2.6, detail), shape: 'cyl' });
        else out.push(box(x + (k % 2 ? -1 : 1) * (fw / 2 - 4), face + hd / 2, z + s.shelf + band.h * 0.55, 1.2, hd, Math.min(12, band.h * 0.3), detail));
      }
      z += s.shelf + band.h;
      if (!(fillTop && bi === bands.length - 1)) out.push(box(0, yc + 0.2, z, innerW, sd - 0.8, s.shelf, body, { grain: 'x' }));
    }
    if (fillTop) return out;
  }
  const free = top - (z + s.shelf);
  for (let k = 1; k <= s.shelves; k++) {
    const zz = z + s.shelf + (free * k) / (s.shelves + 1) - s.shelf / 2;
    out.push(box(0, yc + 0.2, zz, innerW - 0.2, sd - 1.2, s.shelf, body, { grain: 'x' }));
  }
  return out;
}

function drawerChest(s: DrawerChest, m: Dims, body: MaterialKey, front: MaterialKey, detail: MaterialKey): Piece[] {
  const { w, d, h } = m;
  const out: Piece[] = [];
  const ov = s.topOverhang ?? 0;
  const topT = 2;
  const legH = s.legH ?? 0;
  const cw = w - 2 * ov;
  const cd = d - ov;
  const yc = -ov / 2;
  const z0 = legH;
  const cH = h - legH - topT;
  out.push(box(0, 0, h - topT, w, d, topT, body, { grain: 'x' }));
  out.push(box(-cw / 2 + s.side / 2, yc, z0, s.side, cd, cH, body, { grain: 'z' }));
  out.push(box(cw / 2 - s.side / 2, yc, z0, s.side, cd, cH, body, { grain: 'z' }));
  out.push(box(0, yc - cd / 2 + 0.3, z0, cw - 2 * s.side, 0.6, cH, body));
  if (s.plinth > 0) out.push(box(0, yc + cd / 2 - 3, z0, cw - 2 * s.side, 1.6, s.plinth, body));
  if (legH > 0) for (const [x, y] of corners(cw - 6, cd - 6)) out.push({ ...box(x, y + yc, 0, 3.4, 3.4, legH, detail), shape: 'taper', taper: 0.7 });
  // frontali
  const fz0 = z0 + s.plinth;
  const fH = cH - s.plinth;
  const ratios = s.rowRatios ?? Array.from({ length: s.rows }, () => 1 / s.rows);
  const gap = 0.3;
  const fw = cw / s.cols;
  let zTop = fz0 + fH;
  const hd = s.handle === 'knob' ? 2.4 : s.handle === 'bar' ? 2 : 0;
  for (let r = 0; r < s.rows; r++) {
    const rh = fH * ratios[r];
    const zb = zTop - rh;
    for (let c = 0; c < s.cols; c++) {
      const x = -cw / 2 + fw * (c + 0.5);
      const face = yc + cd / 2 - hd;
      const fy = face - 0.9;
      out.push(box(x, fy, zb + gap / 2, fw - gap, 1.8, rh - gap, front));
      if (s.handle === 'groove') out.push(box(x, face - 0.05, zb + rh - gap / 2 - 1.2, fw - gap - 0.2, 0.15, 1.2, 'fessura'));
      else if (s.handle === 'knob') out.push({ ...box(x, face + hd / 2, zb + rh / 2 - 1.5, 3, hd, 3, detail), shape: 'cyl' });
      else if (s.handle === 'bar') out.push(box(x, face + hd / 2, zb + rh / 2 - 0.6, Math.min(16, fw * 0.35), hd, 1.2, detail));
    }
    zTop = zb;
  }
  return out;
}

function sofa(s: Sofa, m: Dims, body: MaterialKey, front: MaterialKey, detail: MaterialKey): Piece[] {
  const { w, d, h } = m;
  const out: Piece[] = [];
  const legH = s.legStyle === 'hidden' ? 0 : s.legH;
  const baseZ = legH;
  const armL = s.arms === 'both' || s.arms === 'left' ? s.armW : 0;
  const armR = s.arms === 'both' || s.arms === 'right' ? s.armW : 0;
  const ch = s.chaise;
  const mainD = ch ? (ch.d ? d - ch.d : Math.min(d, 100)) : d;
  const yMain = -d / 2 + mainD / 2;
  const cushT = s.cushT ?? 14;
  const baseTop = s.seatH - cushT;
  const rr = s.armStyle === 'round' ? 7 : s.armStyle === 'square' ? 2.5 : 1.5;
  // basamento
  out.push(rbox(0, yMain, baseZ, w, mainD, baseTop - baseZ, body, 2));
  // schienale (tutta la larghezza)
  const backTop = Math.min(h, s.backFrameH ?? h);
  out.push(rbox(0, -d / 2 + s.backD / 2, baseTop - 1, w, s.backD, backTop - baseTop + 1, body, 4));
  // braccioli
  const armTopZ = s.armH;
  for (const [aw, ax] of [
    [armL, -w / 2 + armL / 2],
    [armR, w / 2 - armR / 2],
  ] as const) {
    if (!aw) continue;
    if (s.armStyle === 'round') {
      // bracciolo a rullo: fianco imbottito e un rullo che lo corona per tutta la profondità
      const roll = Math.min(aw, armTopZ - baseZ);
      out.push(rbox(ax, yMain, baseZ, aw - 1.5, mainD, armTopZ - baseZ - roll / 2, body, 3));
      out.push({ ...box(ax, yMain + 0.4, armTopZ - roll, roll, mainD - 0.8, roll, body), shape: 'cyl', axis: 'y' });
    } else if (s.armStyle === 'square') {
      // fianco con un cuscinetto morbido in cima
      const pad = Math.min(7, (armTopZ - baseZ) * 0.25);
      out.push(rbox(ax, yMain, baseZ, aw, mainD, armTopZ - baseZ - pad + 1, body, rr));
      out.push({ ...rbox(ax, yMain + 0.3, armTopZ - pad, aw - 0.6, mainD - 0.6, pad, body, 3), shape: 'cushion' });
    } else if (s.armStyle === 'block') {
      // bracciolo largo e pieno, con il cordoncino lungo il bordo superiore esterno
      out.push(rbox(ax, yMain, baseZ, aw, mainD, armTopZ - baseZ, body, 4));
      out.push({ ...box(ax, yMain + mainD / 2 - 1.6, armTopZ - 2.4, aw - 6, 1.3, 1.3, body), shape: 'cyl', axis: 'x' });
    } else out.push(rbox(ax, yMain, baseZ, aw, mainD, armTopZ - baseZ, body, rr));
  }
  // chaise longue
  if (ch) {
    // la chaise prosegue la seduta: se c'è il bracciolo dal suo lato, parte subito dopo
    const aw = ch.underArm ? (ch.side === 'left' ? armL : armR) : 0;
    const cw = ch.w - aw;
    const cx = (ch.side === 'left' ? -1 : 1) * (w / 2 - aw - cw / 2);
    out.push(rbox(cx, -d / 2 + (d - 0.01) / 2, baseZ, cw, d - 0.01, baseTop - baseZ, body, 2));
    out.push({ ...rbox(cx, -d / 2 + s.backD + (d - s.backD) / 2 + 0.5, baseTop, cw - (aw ? 0.8 : 3), d - s.backD - 1.5, cushT, front, 5), shape: 'cushion' });
  }
  // cuscini di seduta
  const seatX0 = -w / 2 + armL;
  // con la chaise sotto il bracciolo, la sua larghezza comprende già il bracciolo
  const chSeat = ch ? ch.w - (ch.underArm ? (ch.side === 'left' ? armL : armR) : 0) : 0;
  const seatW = w - armL - armR - chSeat;
  const sx0 = ch && ch.side === 'left' ? seatX0 + chSeat : seatX0;
  const cwid = seatW / Math.max(1, s.seatCushions);
  const seatD = mainD - s.backD;
  for (let k = 0; k < s.seatCushions; k++) {
    const cx = sx0 + cwid * (k + 0.5);
    out.push({ ...rbox(cx, -d / 2 + s.backD + seatD / 2, baseTop, cwid - 0.8, seatD - 1, cushT, front, 5), shape: 'cushion' });
    // profilo cucito (cordoncino) lungo il bordo anteriore del cuscino
    out.push({ ...box(cx, -d / 2 + s.backD + seatD - 1.9, baseTop + cushT - 3.2, cwid - 6, 1.3, 1.3, front), shape: 'cyl', axis: 'x' });
  }
  // cuscini dello schienale: appoggiati davanti allo schienale, sopra la seduta
  const bw = (w - armL - armR) / Math.max(1, s.backCushions);
  const bD = 16;
  for (let k = 0; k < s.backCushions; k++) {
    // cuscini dello schienale appoggiati, leggermente inclinati all'indietro come quelli veri
    out.push({ ...rbox(-w / 2 + armL + bw * (k + 0.5), -d / 2 + s.backD + bD / 2 + 1, s.seatH, bw - 1, bD, Math.max(10, h - s.seatH - (backTop < h ? 0 : 4)), front, 7), shape: 'cushion', tilt: 9 });
  }
  // cuscini decorativi ai due lati, appoggiati allo schienale (solo divani, non poltrone)
  const pil = Math.min(44, bw * 0.62, h - s.seatH - 6);
  if (s.seatCushions >= 2 && pil > 25 && s.pillows !== false && s.pillows !== 0) {
    const py = -d / 2 + s.backD + bD + 8;
    const ends = [-w / 2 + armL + pil / 2 + 4, w / 2 - armR - pil / 2 - 4];
    ends.forEach((x, i) => out.push({ ...rbox(x, py, s.seatH - 2, pil, 13, pil, 'lana', 5), shape: 'cushion', tilt: 16, tiltDir: i ? 350 : 10 }));
  }
  // gambe
  if (legH > 0) {
    const shape: Piece['shape'] = s.legStyle === 'taper' ? 'taper' : s.legStyle === 'metal' ? 'cyl' : 'box';
    const lw = s.legStyle === 'metal' ? 2 : 4;
    // gambe affusolate leggermente divaricate, come quelle vere
    const splay = s.legStyle === 'taper' ? 7 : 0;
    for (const [x, y] of corners(w - 10, mainD - 10))
      out.push({ ...box(x, y + yMain, 0, lw, lw, legH, detail), shape, taper: 0.6, ...(splay ? { tilt: splay, tiltDir: (Math.atan2(-Math.sign(x), Math.sign(y)) * 180) / Math.PI } : {}) });
    if (ch) {
      const aw = ch.underArm ? s.armW : 0;
      const cx = (ch.side === 'left' ? -1 : 1) * (w / 2 - aw - 5);
      out.push({ ...box(cx, d / 2 - 5, 0, lw, lw, legH, detail), shape, taper: 0.6 });
    }
  }
  return out;
}

function desk(s: Desk, m: Dims, body: MaterialKey, front: MaterialKey, detail: MaterialKey): Piece[] {
  const { w, d, h } = m;
  const out: Piece[] = [s.topR ? { ...rbox(0, 0, h - s.top, w, d, s.top, body, Math.min(s.topR, s.top / 2 - 0.1)), grain: 'x' } : box(0, 0, h - s.top, w, d, s.top, body, { grain: 'x' })];
  const legTop = h - s.top;
  const castor = s.castors ? 5 : 0;
  const ped = s.pedestal;
  if (ped) {
    const px = ped.side === 'left' ? -w / 2 + ped.w / 2 : w / 2 - ped.w / 2;
    out.push(box(px, -2.5, 0, ped.w, d - 5, legTop, body, { grain: 'z' }));
    const dh = legTop / ped.drawers;
    for (let k = 0; k < ped.drawers; k++) {
      out.push(box(px, d / 2 - 3.2, k * dh + 0.3, ped.w - 0.6, 1.6, dh - 0.6, front));
      out.push(box(px, d / 2 - 1.8, k * dh + dh * 0.7, Math.min(12, ped.w * 0.4), 1.2, 1.2, detail));
    }
  }
  const legSpots = corners(w - 2 * s.inset - s.legW, d - 2 * s.inset - s.legW).filter(([x]) =>
    !ped ? true : ped.side === 'left' ? x > 0 : x < 0,
  );
  if (s.legStyle === 'panel') {
    for (const sx of ped ? [ped.side === 'left' ? 1 : -1] : [-1, 1])
      out.push(box(sx * (w / 2 - s.inset - s.legW / 2), 0, 0, s.legW, d - 2 * s.inset, legTop, body, { grain: 'z' }));
  } else if (s.legStyle === 'trestle') {
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - s.inset - s.legW / 2);
      out.push(box(x, -d / 2 + s.inset + 2, 0, s.legW, 4, legTop, detail));
      out.push(box(x, d / 2 - s.inset - 2, 0, s.legW, 4, legTop, detail));
      out.push(box(x, 0, legTop * 0.15, s.legW, d - 2 * s.inset, 3, detail));
    }
  } else {
    for (const [x, y] of legSpots) {
      out.push({ ...box(x, y, castor, s.legW, s.legW, legTop - castor, detail), shape: s.legStyle === 'round' ? 'cyl' : 'box' });
      if (castor) out.push({ ...box(x, y, 0, s.legW * 0.9, s.legW * 0.9, castor, 'plastica-nera'), shape: 'cyl' });
    }
  }
  if (s.modesty) out.push(box(0, -d / 2 + s.inset + 1, legTop - 12, w - 2 * s.inset - 2 * s.legW, 1.6, 10, detail));
  if ((s.apron || s.shelf) && !ped && (s.legStyle === 'square' || s.legStyle === 'round')) {
    // fascia e ripiano corrono tra le gambe, sulla loro linea di mezzo (rientrati rispetto alle facce)
    const lx = w / 2 - s.inset - s.legW / 2;
    const ly = d / 2 - s.inset - s.legW / 2;
    const t = Math.min(2.2, s.legW * 0.45);
    if (s.apron) {
      const ah = Math.min(s.apron, legTop * 0.3);
      for (const sy of [-1, 1]) out.push(box(0, sy * ly, legTop - ah, 2 * lx - s.legW, t, ah - 0.4, detail, { grain: 'x' }));
      for (const sx of [-1, 1]) out.push(box(sx * lx, 0, legTop - ah, t, 2 * ly - s.legW, ah - 0.4, detail, { grain: 'x' }));
    }
    if (s.shelf) out.push(box(0, 0, Math.min(s.shelf, legTop * 0.4), 2 * lx - s.legW * 0.2, 2 * ly - s.legW * 0.2, 1.8, body, { grain: 'x' }));
  }
  return out;
}

function bedFrame(s: BedFrame, m: Dims, body: MaterialKey, front: MaterialKey): Piece[] {
  const { w, d } = m;
  const out: Piece[] = [];
  const P = s.post;
  // testiera (dietro, -y) e pediera (davanti, +y)
  const headY = -d / 2 + P / 2;
  const footY = d / 2 - P / 2;
  const soft = s.headStyle === 'upholstered';
  for (const sx of [-1, 1]) {
    if (soft) {
      // letto imbottito: montanti rivestiti nello stesso tessuto, spigoli morbidi
      out.push(rbox(sx * (w / 2 - P / 2), headY, 0, P, P, s.headH, front, 2));
      out.push(rbox(sx * (w / 2 - P / 2), footY, 0, P, P, s.footH, front, 2));
    } else {
      out.push(box(sx * (w / 2 - P / 2), headY, 0, P, P, s.headH, body, { grain: 'z' }));
      out.push(box(sx * (w / 2 - P / 2), footY, 0, P, P, s.footH, body, { grain: 'z' }));
    }
  }
  const panel = (y: number, top: number) => {
    const iw = w - 2 * P;
    const zb = s.deckZ - 4;
    if (!soft) out.push(box(0, y, top - 8, iw, P * 0.8, 8, body, { grain: 'x' }));
    if (soft) {
      // testiera capitonné a canali verticali, bombati
      const n = Math.max(3, Math.round(iw / 15));
      const cw = iw / n;
      const face = y < 0 ? 1 : -1;
      out.push(rbox(0, y - face * P * 0.15, zb, iw, P * 0.6, top - 1 - zb, front, 1.5));
      for (let k = 0; k < n; k++)
        out.push({ ...rbox(-iw / 2 + cw * (k + 0.5), y + face * P * 0.2, zb + 0.5, cw - 0.5, P * 0.6, top - 1.6 - zb, front, Math.min(4, cw / 3)), shape: 'cushion' });
    } else if (s.headStyle === 'slats') {
      const n = Math.max(3, Math.round(iw / 16));
      for (let k = 0; k < n; k++) out.push(box(-iw / 2 + (iw / n) * (k + 0.5), y, zb, iw / n - 4, 2, top - 8 - zb, body, { grain: 'z' }));
    } else if (s.headStyle === 'upholstered') {
      out.push(rbox(0, y + (y < 0 ? 1 : -1) * Math.min(1, P * 0.05), zb, iw, P * 0.9, top - 8 - zb, front, 3));
    } else {
      out.push(box(0, y, zb, iw, 2, top - 8 - zb, body, { grain: 'z' }));
      // cornice del pannello
      out.push(box(0, y + 1.2, zb + 4, iw - 10, 0.6, top - 8 - zb - 8, body, { grain: 'z' }));
    }
    if (soft) out.push(rbox(0, y, zb - s.railH * 0.5, iw, P * 0.8, s.railH * 0.5, front, 1.5));
    else out.push(box(0, y, zb - s.railH * 0.5, iw, P * 0.8, s.railH * 0.5, body, { grain: 'x' }));
  };
  panel(headY, s.headH);
  panel(footY, s.footH);
  // longheroni laterali
  const railZ = s.deckZ - s.railH + 3;
  for (const sx of [-1, 1])
    out.push(soft ? rbox(sx * (w / 2 - P / 2), 0, railZ, 3, d - 2 * P, s.railH, front, 1.2) : box(sx * (w / 2 - P / 2), 0, railZ, 2.4, d - 2 * P, s.railH, body, { grain: 'x' }));
  // doghe
  const iw = w - 2 * P;
  const L = d - 2 * P;
  const n = Math.round(L / 9);
  for (let k = 0; k < n; k++) out.push(box(0, -L / 2 + (L / n) * (k + 0.5), s.deckZ - 2, iw, 6, 1.2, 'rovere-chiaro', { grain: 'x' }));
  if (s.showMattress !== false) {
    // il materasso sta tra le sponde: se il letto viene ridimensionato si adegua
    const mw = Math.min(s.mattressW, iw);
    const ml = Math.min(s.mattressL, L);
    const top = s.deckZ + s.mattressH;
    out.push({ ...rbox(0, -(L - ml) / 2, s.deckZ, mw, ml, s.mattressH, 'materasso', 4), shape: 'cushion' });
    const two = mw > 120;
    const y0 = -L / 2; // testa del materasso
    // guanciali appoggiati alla testiera, e davanti i cuscini decorativi più piccoli
    const pw = two ? mw / 2 - 7 : mw - 14;
    // sopra il materasso resta lo spazio fino alla testiera: con una testiera bassa i guanciali stanno più distesi
    const room = m.h - top;
    const ph = Math.min(34, (room - 5.5) / 0.94);
    for (const x of two ? [-mw / 4, mw / 4] : [0]) {
      if (ph >= 14) out.push({ ...rbox(x, y0 + 9, top - 1.5, pw, 12, ph, 'biancheria', 6), shape: 'cushion', tilt: 20 });
      else out.push({ ...rbox(x, y0 + 20, top - 1.5, pw, 34, Math.max(4, Math.min(12, room - 0.5)), 'biancheria', 5), shape: 'cushion' });
      const dh = Math.min(30, (room - 4.5) / 0.97);
      if (pw > 45 && dh >= 14) out.push({ ...rbox(x, y0 + 24, top - 1, Math.min(42, pw * 0.65), 11, dh, 'lana', 5), shape: 'cushion', tilt: 14 });
    }
    // piumone: copre il letto dai cuscini in giù, ricade sui fianchi e ha il risvolto in testa
    const dy0 = y0 + 46;
    const dl = ml - 46;
    if (dl > 60) {
      out.push({ ...rbox(0, dy0 + dl / 2, top - 2, mw + 2, dl, 7, 'biancheria', 3), shape: 'cushion' });
      out.push({ ...box(0, dy0 + 2, top + 1, mw + 1, 8, 8, 'biancheria'), shape: 'cyl', axis: 'x' });
      const drop = Math.min(s.mattressH + 6, top - 4);
      for (const sx of [-1, 1]) out.push(rbox(sx * (mw / 2 + 1), dy0 + dl / 2, top - drop, 2, dl - 1, drop - 1, 'biancheria', 0.9));
      out.push(rbox(0, dy0 + dl + 1, top - drop, mw + 2, 2, drop - 1, 'biancheria', 0.9));
      // plaid in lana piegato ai piedi del letto
      out.push({ ...rbox(0, dy0 + dl - 26, top + 4, mw + 3, 40, 2.4, 'lana', 1), shape: 'cushion' });
    }
  }
  return out;
}

/** pezzi liberi: l'insieme viene scalato e centrato per avere ESATTAMENTE l'ingombro del prodotto */
function custom(s: Custom, m: Dims, mats: Record<'body' | 'front' | 'detail', MaterialKey>): Piece[] {
  const raw: Piece[] = s.parts
    .filter((q) => q.w > 0 && q.d > 0 && q.h > 0)
    .map((q) => ({
      x: q.x,
      y: q.y,
      z: q.z,
      w: q.w,
      d: q.d,
      h: q.h,
      mat: q.mat ?? mats[q.role] ?? mats.body,
      shape: q.shape,
      ...(q.axis ? { axis: q.axis } : {}),
      ...(q.prof ? { prof: q.prof, open: q.open } : {}),
      ...(q.leaf ? { leaf: q.leaf, seed: q.seed } : {}),
      ...(q.tilt ? { tilt: q.tilt, tiltDir: q.tiltDir } : {}),
      ...(q.yaw ? { yaw: q.yaw } : {}),
      ...(q.shape === 'rbox' ? { r: q.r ?? 1 } : q.shape === 'taper' ? { taper: q.r ?? 0.6 } : {}),
    }));
  if (!raw.length) return [box(0, 0, 0, m.w, m.d, m.h, mats.body)];
  const b = piecesBounds(raw);
  const sx = m.w / b.w;
  const sy = m.d / b.d;
  const sz = m.h / b.h;
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  return raw.map((q) => {
    const out: Piece = { ...q, x: (q.x - cx) * sx, y: (q.y - cy) * sy, z: (q.z - b.z0) * sz, w: q.w * sx, d: q.d * sy, h: q.h * sz };
    if (out.shape === 'rbox') out.r = Math.max(0.1, Math.min(out.r ?? 1, out.w / 2 - 0.01, out.d / 2 - 0.01, out.h / 2 - 0.01));
    return out;
  });
}

/** porta l'insieme dei pezzi esattamente all'ingombro (ritocchi di pochi millimetri); i pezzi «extra» seguono la stessa scala */
function fitPieces(raw: Piece[], m: Dims): Piece[] {
  const b = piecesBounds(raw);
  // un pezzo più stretto dell'ingombro (una lampada tonda in un riquadro largo) resta com'è: non si allarga per riempirlo
  const k = [m.w / b.w, m.d / b.d];
  const kh = m.h / b.h;
  const s = [k[0] > 1.06 ? 1 : k[0], k[1] > 1.06 ? 1 : k[1], kh > 1.06 ? 1 : kh];
  const cx = k[0] > 1.06 ? 0 : (b.x0 + b.x1) / 2;
  const cy = k[1] > 1.06 ? 0 : (b.y0 + b.y1) / 2;
  return raw.map((q) => {
    const out: Piece = { ...q, x: (q.x - cx) * s[0], y: (q.y - cy) * s[1], z: (q.z - b.z0) * s[2], w: q.w * s[0], d: q.d * s[1], h: q.h * s[2] };
    if (out.shape === 'rbox') out.r = Math.max(0.05, Math.min(out.r ?? 1, out.w / 2 - 0.01, out.d / 2 - 0.01, out.h / 2 - 0.01));
    return out;
  });
}

export function buildPieces(spec: ModelSpec, m: Dims): Piece[] {
  const body = spec.mats.body;
  const front = spec.mats.front ?? body;
  const detail = spec.mats.detail ?? 'metallo-nero';
  switch (spec.family) {
    case 'cube-shelf':
      return cubeShelf(spec, m, body);
    case 'bookcase':
      return bookcase(spec, m, body, front, detail);
    case 'drawer-chest':
      return drawerChest(spec, m, body, front, detail);
    case 'sofa':
      return sofa(spec, m, body, front, detail);
    case 'desk':
      return desk(spec, m, body, front, detail);
    case 'bed-frame':
      return spec.studio ? bed(spec, m, body, front, detail) : bedFrame(spec, m, body, front);
    case 'cabinet':
      return cabinet(spec, m, body, front, detail);
    case 'table':
      return table(spec, m, body, front, detail);
    case 'seat':
      return seating(spec, m, body, front, detail);
    case 'craft':
      return fitPieces(craftPieces(spec, m, { body, front, detail }), m);
    case 'custom':
      return custom(spec, m, { body, front, detail });
  }
}

/** ingombro dei pezzi (min/max su x, y, z), per verificare che il modello rispetti le misure */
/** mezza larghezza e mezza profondità dell'ingombro in pianta (ruotato, se il pezzo ha yaw) */
export function footprint(p: Pick<Piece, 'w' | 'd' | 'yaw'>): [number, number] {
  if (!p.yaw) return [p.w / 2, p.d / 2];
  const a = (p.yaw * Math.PI) / 180;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  return [(p.w / 2) * c + (p.d / 2) * s, (p.w / 2) * s + (p.d / 2) * c];
}

export function piecesBounds(ps: Piece[]) {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const p of ps) {
    if (p.extra) continue;
    const [hw, hd] = footprint(p);
    b.x0 = Math.min(b.x0, p.x - hw);
    b.x1 = Math.max(b.x1, p.x + hw);
    b.y0 = Math.min(b.y0, p.y - hd);
    b.y1 = Math.max(b.y1, p.y + hd);
    b.z0 = Math.min(b.z0, p.z);
    b.z1 = Math.max(b.z1, p.z + p.h);
  }
  return { ...b, w: b.x1 - b.x0, d: b.y1 - b.y0, h: b.z1 - b.z0 };
}

type InsetPiece = Pick<Piece, 'x' | 'y' | 'z' | 'w' | 'd' | 'h'> & { shape?: Piece['shape']; tilt?: number; yaw?: number };

/** distanza minima (cm) fra due facce parallele sovrapposte perché la profondità le distingua anche da lontano */
export const FACE_GAP = 0.015;
const CANDIDATES = [0.01, 0.035, 0.06, 0.085, 0.11, 0.0225, 0.0475, 0.0725, 0.0975, 0.135, 0.16, 0.003, 0.016, 0.029, 0.041, 0.054];
const free = (p: InsetPiece) => p.shape !== 'loft' && p.shape !== 'sheet' && p.shape !== 'gable' && p.shape !== 'leaves' && p.shape !== 'lathe' && p.shape !== 'strut' && p.shape !== 'tube' && !p.tilt && !p.yaw;

/** scatola disegnata di un pezzo con rientro e (cm per lato) */
export function insetBox(p: InsetPiece, e: number) {
  return { lo: [p.x - p.w / 2 + e, p.y - p.d / 2 + e, p.z + e], hi: [p.x + p.w / 2 - e, p.y + p.d / 2 - e, p.z + p.h - e] };
}
type Box = ReturnType<typeof insetBox>;

/** distanza più piccola fra facce parallele, rivolte dallo stesso lato e sovrapposte, di due scatole (Infinity se nessuna) */
export function faceGap(a: Box, b: Box): number {
  let min = Infinity;
  for (let ax = 0; ax < 3; ax++) {
    let overlap = true;
    for (let k = 0; k < 3; k++)
      if (k !== ax && Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k]) <= 0.05) overlap = false;
    if (!overlap) continue;
    min = Math.min(min, Math.abs(a.lo[ax] - b.lo[ax]), Math.abs(a.hi[ax] - b.hi[ax]));
  }
  return min;
}

/**
 * Rientri di disegno (cm per lato) dei pezzi di un mobile. Due facce coincidenti (un'anta a filo
 * della scocca, un piano a filo del fianco) si contendono gli stessi pixel e «sfarfallano» a righe
 * chiare e scure muovendo la vista. Ogni pezzo rientra di 0,1-1,6 mm, scelti uno alla volta
 * in modo che nessuna sua faccia finisca a meno di FACE_GAP da una faccia parallela di un pezzo
 * già sistemato: invisibile, ma due facce non coincidono mai, qualunque sia il mobile.
 * Solo per il disegno: misure e controlli usano i pezzi veri.
 */
export function renderInsets(ps: InsetPiece[]): number[] {
  const out: number[] = [];
  const boxes: (Box | null)[] = [];
  for (const p of ps) {
    if (!free(p)) {
      out.push(0);
      boxes.push(null);
      continue;
    }
    const cap = Math.max(0.002, Math.min(p.w, p.d, p.h) * 0.4);
    let best = { e: Math.min(CANDIDATES[0], cap), gap: -1 };
    for (const c of CANDIDATES) {
      const e = Math.min(c, cap);
      const b = insetBox(p, e);
      let gap = Infinity;
      for (const o of boxes) if (o) gap = Math.min(gap, faceGap(b, o));
      if (gap > best.gap) best = { e, gap };
      if (gap >= FACE_GAP) break;
    }
    out.push(best.e);
    boxes.push(insetBox(p, best.e));
  }
  return out;
}
