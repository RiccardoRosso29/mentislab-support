import * as THREE from 'three';
import type { Dims } from './build';
import type { MaterialKey, ModelSpec, Sofa } from './spec';
import { LOOKS, materialFor } from './three';
import { MAT_TEX } from './texlib';
import { isSoft, modelMaterial, type Base, type MeshModelId } from './meshModels';

/**
 * Divano a pezzi componibili (modello nostro, scripts/models/sofa).
 *
 * Il kit contiene un esemplare di ogni pezzo: cuscino di seduta, cuscino di schienale, tre braccioli, tre piedini,
 * telaio, cuscino decorativo. Qui si montano secondo la scheda del divano (ModelSpec «sofa»): la stessa che usano
 * gli stili, le linee dei prodotti veri e il configuratore, quindi ogni regolazione cambia davvero la forma.
 *
 * Ogni pezzo si porta alle sue misure senza sformarsi: i bordi (cuciture, angoli tondi) restano uguali,
 * si allunga solo il tratto liscio in mezzo.
 */

export type PieceId = 'seat' | 'back' | 'armSquare' | 'armSlim' | 'armRound' | 'pillow' | 'rail' | 'backframe' | 'legTaper' | 'legBlock' | 'legMetal';
type Span = [number, number];
/** un pezzo montato: dove va (in cm) e quanto bordo resta fisso su ogni asse */
export type Placed = {
  piece: PieceId;
  x: Span;
  y: Span;
  z: Span;
  part: 'body' | 'front' | 'detail' | 'pillow';
  /** specchiato in larghezza / in profondità (i piedini guardano verso l'esterno) */
  flip?: [boolean, boolean];
  /** cuscino con un fianco in vista: niente ombra del vicino */
  open?: boolean;
  /** rotazione (gradi) attorno al centro della base: inclinazione all'indietro e giro */
  tilt?: number;
  yaw?: number;
};

const EDGE: Record<PieceId, [number, number, number]> = {
  seat: [14, 0, 14],
  back: [14, 10, 0],
  armSquare: [5, 12, 12],
  armSlim: [3.5, 10, 12],
  armRound: [0, 15, 12],
  pillow: [0, 0, 0],
  rail: [3, 3, 3],
  backframe: [6, 6, 0],
  legTaper: [0, 0, 0],
  legBlock: [0, 0, 0],
  legMetal: [0, 1.5, 4],
};

export const pillowCount = (s: Sofa) => (s.pillows === false ? 0 : typeof s.pillows === 'number' ? s.pillows : s.seatCushions >= 2 ? 2 : 0);

/** tutti i pezzi del divano, in cm: x larghezza (centro 0), y altezza da terra, z profondità (fronte positivo) */
export function layoutSofa(s: Sofa, m: Dims): Placed[] {
  const { w, d, h } = m;
  const out: Placed[] = [];
  const legH = s.legStyle === 'hidden' ? 0 : s.legH;
  const hasL = s.arms === 'both' || s.arms === 'left';
  const hasR = s.arms === 'both' || s.arms === 'right';
  const aL = hasL ? s.armW : 0;
  const aR = hasR ? s.armW : 0;
  const ch = s.chaise;
  const mainD = ch ? (ch.d ? d - ch.d : Math.min(d, 100)) : d;
  const back = -d / 2;
  const front = back + mainD;
  const thick = (s.cushT ?? 14) + 1.5;
  const baseTop = Math.max(legH + 5, s.seatH - thick);
  const frameD = Math.min(s.backD, 16);
  const seatBack = back + frameD;
  const backs = s.backCushions;
  const frameTop = backs ? Math.min(h - 4, s.backFrameH ?? h - 11) : h;
  const L = -w / 2 + aL;
  const R = w / 2 - aR;
  const sgn = ch?.side === 'left' ? -1 : 1;

  // telaio: base sotto i cuscini e schienale
  out.push({ piece: 'rail', part: 'body', x: [L - 0.5, R + 0.5], y: [legH, baseTop], z: [back + 1, front - 2.2] });
  out.push({ piece: 'backframe', part: 'body', x: [L - (aL ? 0.5 : 0), R + (aR ? 0.5 : 0)], y: [legH, frameTop], z: [back, seatBack] });
  const arm: PieceId = s.armStyle === 'round' ? 'armRound' : s.armStyle === 'slim' ? 'armSlim' : 'armSquare';
  if (hasL) out.push({ piece: arm, part: 'body', x: [-w / 2, L], y: [legH, s.armH], z: [back, front] });
  if (hasR) out.push({ piece: arm, part: 'body', x: [R, w / 2], y: [legH, s.armH], z: [back, front] });

  if (s.pullOut && baseTop - legH > 12) out.push({ piece: 'rail', part: 'body', x: [L + 0.8, R - 0.8], y: [legH + 0.8, baseTop - 2.6], z: [front - 26, front - 0.3] });

  const seatY: Span = [baseTop - 0.4, s.seatH + 1];
  const g = 0.3;
  let s0 = L;
  let s1 = R;
  if (ch) {
    const outer = sgn * (w / 2);
    const inner = outer - sgn * ch.w;
    const armW = sgn > 0 ? aR : aL;
    const span = (a: number, b: number): Span => (a < b ? [a, b] : [b, a]);
    const cz1 = d / 2;
    // la chaise è la continuazione della seduta: stessa larghezza davanti e dietro, il bracciolo resta di lato e si ferma prima
    const side = outer - sgn * armW;
    out.push({ piece: 'rail', part: 'body', x: span(inner + sgn * 0.6, side - sgn * 0.6), y: [legH, baseTop], z: [back + 1, cz1 - 2.2] });
    out.push({ piece: 'seat', part: 'front', x: span(inner + sgn * g, side - sgn * g), y: seatY, z: [seatBack, cz1], open: true });
    if (sgn > 0) s1 = inner;
    else s0 = inner;
  }
  const n = Math.max(1, s.seatCushions);
  const cw = (s1 - s0) / n;
  for (let k = 0; k < n; k++) {
    const edge = (k === 0 && s0 === -w / 2) || (k === n - 1 && s1 === w / 2);
    out.push({ piece: 'seat', part: 'front', x: [s0 + k * cw + g, s0 + (k + 1) * cw - g], y: seatY, z: [seatBack, front - 0.2], open: edge });
  }
  const bh = h - (s.seatH - 2.6);
  const bd = 25.6 * Math.min(1.1, Math.max(0.72, bh / 46));
  if (backs) {
    // con la chaise i cuscini dello schienale seguono quelli della seduta, chaise compresa
    const edges: Span[] = [];
    if (ch && backs === n + 1) {
      for (let k = 0; k < n; k++) edges.push([s0 + k * cw, s0 + (k + 1) * cw]);
      edges.push(sgn > 0 ? [s1, R] : [L, s0]);
    } else for (let k = 0; k < backs; k++) edges.push([L + ((R - L) * k) / backs, L + ((R - L) * (k + 1)) / backs]);
    for (const [a, b] of edges) out.push({ piece: 'back', part: 'front', x: [a + g, b - g], y: [s.seatH - 2.6, h], z: [seatBack - 2.5, seatBack - 2.5 + bd], open: (a === -w / 2 || b === w / 2) });
  }

  // cuscini decorativi: due agli estremi, poi altri due accanto più piccoli
  const np = pillowCount(s);
  const ps = Math.min(46, bh * 1.02, (R - L) / Math.max(2, np));
  if (ps > 22) {
    for (let i = 0; i < np; i++) {
      const right = i % 2 === 1;
      const second = i > 1;
      const k = ps * (second ? 0.84 : 1);
      const cx = (right ? R : L) + (right ? -1 : 1) * (k * 0.5 + 1 + (second ? ps * 0.62 : 0));
      const cz = seatBack - 2.5 + (backs ? bd : 2) + k * 0.1 + (second ? 6 : 0);
      out.push({ piece: 'pillow', part: 'pillow', x: [cx - k / 2, cx + k / 2], y: [s.seatH - 0.8, s.seatH - 0.8 + k], z: [cz - k * 0.15, cz + k * 0.15], tilt: 17, yaw: (right ? -1 : 1) * (second ? 5 : 12) });
    }
  }

  // piedini
  if (legH > 0) {
    if (s.legStyle === 'metal') {
      for (const side of [-1, 1]) {
        const x = side * (w / 2 - 8);
        const own = ch && side === sgn;
        const aw = own ? (sgn > 0 ? aR : aL) : 0;
        out.push({ piece: 'legMetal', part: 'detail', x: [x - 1.75, x + 1.75], y: [0, legH + 0.2], z: [back + 9, (own && !aw ? d / 2 : front) - 9] });
        // sotto la chaise una slitta per lato
        if (own) for (const cx of aw ? [w / 2 - aw - 8, w / 2 - ch.w + 8] : [w / 2 - ch.w + 8]) out.push({ piece: 'legMetal', part: 'detail', x: [side * cx - 1.75, side * cx + 1.75], y: [0, legH + 0.2], z: [back + 9, d / 2 - 9] });
      }
      if (w > 230) out.push({ piece: 'legMetal', part: 'detail', x: [-1.75, 1.75], y: [0, legH + 0.2], z: [back + 9, front - 9] });
    } else {
      const p: PieceId = s.legStyle === 'block' ? 'legBlock' : 'legTaper';
      const r = p === 'legBlock' ? 3.25 : 2.65;
      const spots: [number, number, boolean, boolean][] = [];
      for (const side of [-1, 1]) {
        spots.push([side * (w / 2 - 8), back + 9, side < 0, true]);
        if (ch && side === sgn) {
          const aw = side > 0 ? aR : aL;
          if (aw) spots.push([side * (w / 2 - 8), front - 9, side < 0, false]);
          spots.push([side * (w / 2 - aw - 8), d / 2 - 9, side < 0, false]);
          if (ch.w > 40) spots.push([side * (w / 2 - ch.w + 8), d / 2 - 9, side > 0, false]);
        } else spots.push([side * (w / 2 - 8), front - 9, side < 0, false]);
      }
      if (w > 230) spots.push([0, front - 11, false, false], [0, back + 11, false, true]);
      for (const [x, z, fx, fz] of spots) out.push({ piece: p, part: 'detail', x: [x - r, x + r], y: [0, legH + 0.2], z: [z - r, z + r], flip: [fx, fz] });
    }
  }
  return out;
}

/** porta un asse del pezzo [lo, hi] sul tratto [t0, t1]: i bordi (e) restano uguali, si allunga il centro */
export function spanMap(lo: number, hi: number, [t0, t1]: Span, e: number) {
  const S = hi - lo;
  const T = t1 - t0;
  const k = T / S;
  // tratto troppo corto per due bordi interi: si riduce tutto in proporzione
  if (!e || T < 2 * e + 0.15 * (S - 2 * e) || S <= 2 * e) return { f: (x: number) => t0 + (x - lo) * k, slope: () => k };
  const mid = (T - 2 * e) / (S - 2 * e);
  return {
    f: (x: number) => (x < lo + e ? t0 + (x - lo) : x > hi - e ? t1 - (hi - x) : t0 + e + (x - lo - e) * mid),
    slope: (x: number) => (x < lo + e || x > hi - e ? 1 : mid),
  };
}

const M = 0.01;

/** pezzo da montare con il suo materiale: vale per il divano e per gli altri kit (letto) */
export type Mount = { node: string; x: Span; y: Span; z: Span; e: [number, number, number]; key: MaterialKey; tint?: string; wood?: boolean; near?: boolean; flip?: [boolean, boolean]; tilt?: number; yaw?: number; /** curvatura (cm): i lati vengono avanti, come uno schienale avvolgente */ bend?: number; /** senza bordino cucito */ plain?: boolean; /** usa il riquadro di un altro pezzo: il plaid segue il piumone */ like?: string };

export function buildSofaKit(base: Base, s: Sofa & Pick<ModelSpec, 'mats'>, dims: Dims, tint?: string): THREE.Group {
  const soft = (k: MaterialKey | undefined): MaterialKey | undefined => (k && isSoft(k) ? k : undefined);
  const mats = s.mats;
  const cloth = soft(mats.front) ?? soft(mats.body) ?? 'tessuto-grigio-chiaro';
  const keys = { body: soft(mats.body) ?? cloth, front: cloth, detail: mats.detail ?? 'noce', pillow: s.pillowMat ?? 'lana' };
  return mountKit(
    base,
    'sofa',
    layoutSofa(s, dims).map((pl) => ({ ...pl, node: pl.piece, e: EDGE[pl.piece], key: keys[pl.part], tint: pl.part === 'body' || pl.part === 'front' ? tint : pl.part === 'pillow' ? s.pillowTint : undefined, wood: pl.part === 'detail', near: !pl.open })),
    s.piping !== false,
  );
}

export function mountKit(base: Base, id: MeshModelId, list: Mount[], piping = true): THREE.Group {
  const g = new THREE.Group();
  const size = base.meta.pieces!;
  for (const pl of list) {
    const box = size[pl.like ?? pl.node];
    const e = pl.e;
    const maps = [spanMap(box.lo[0], box.hi[0], pl.x, e[0]), spanMap(box.lo[1], box.hi[1], pl.y, e[1]), spanMap(box.lo[2], box.hi[2], pl.z, e[2])];
    const key = pl.key;
    const t = pl.tint;
    const rep = MAT_TEX[key]?.cm ?? (LOOKS[key].tex === 'fabric' ? 25 : LOOKS[key].tex ? 120 : 100);
    // pezzi girati (cuscini decorativi): si montano dritti attorno all'origine e poi si inclinano
    const pivot = pl.tilt || pl.yaw ? [(pl.x[0] + pl.x[1]) / 2, pl.y[0], (pl.z[0] + pl.z[1]) / 2] : [0, 0, 0];
    const [mx, mz] = pl.flip ?? [false, false];
    for (const p of base.parts) {
      if (p.g.node !== pl.node || (p.g.pipe && (!piping || pl.plain))) continue;
      const n = p.g.v;
      const pos = new Float32Array(n * 3);
      const nor = new Float32Array(n * 3);
      const uv = new Float32Array(n * 2);
      const c = [0, 0, 0];
      const v = [0, 0, 0];
      const sign = [mx ? -1 : 1, 1, mz ? -1 : 1];
      const cx = pl.x[0] + pl.x[1];
      const cz = pl.z[0] + pl.z[1];
      for (let i = 0; i < n; i++) {
        let l = 0;
        for (let a = 0; a < 3; a++) {
          const q = p.pos[i * 3 + a];
          c[a] = maps[a].f(q);
          v[a] = (p.nor[i * 3 + a] / maps[a].slope(q)) * sign[a];
          l += v[a] * v[a];
        }
        if (pl.bend) {
          const hw = (pl.x[1] - pl.x[0]) / 2;
          const u = (c[0] - cx / 2) / hw;
          c[1] += pl.bend * u * u;
          v[0] -= ((2 * pl.bend * u) / hw) * v[1];
          l = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
        }
        if (mx) c[0] = cx - c[0];
        if (mz) c[2] = cz - c[2];
        l = Math.sqrt(l) || 1;
        const ax = Math.abs(v[0]);
        const ay = Math.abs(v[1]);
        const az = Math.abs(v[2]);
        for (let a = 0; a < 3; a++) {
          pos[i * 3 + a] = (c[a] - pivot[a]) * M;
          nor[i * 3 + a] = v[a] / l;
        }
        // trama in centimetri veri; sul legno la venatura corre in verticale (piedini)
        const [u, w] = ay >= ax && ay >= az ? [c[0], c[2]] : ax >= az ? [c[2], c[1]] : [c[0], c[1]];
        uv[i * 2] = (pl.wood ? w : u) / rep;
        uv[i * 2 + 1] = (pl.wood ? u : w) / rep;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      let idx = p.idx;
      if (mx !== mz) {
        idx = p.idx.slice();
        for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
      }
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const baked = p.g.tex >= 0;
      if (baked) geo.setAttribute('uv1', new THREE.BufferAttribute(p.uv1, 2));
      const mesh = new THREE.Mesh(geo, baked ? modelMaterial(key, t, base, id, p.g.tex, pl.near) : materialFor(key, t));
      mesh.castShadow = mesh.receiveShadow = true;
      if (baked) mesh.userData.meshModel = true;
      if (pl.tilt || pl.yaw) {
        mesh.position.set(pivot[0] * M, pivot[1] * M, pivot[2] * M);
        mesh.rotation.set((-(pl.tilt ?? 0) * Math.PI) / 180, ((pl.yaw ?? 0) * Math.PI) / 180, 0, 'YXZ');
      }
      g.add(mesh);
    }
  }
  return g;
}
