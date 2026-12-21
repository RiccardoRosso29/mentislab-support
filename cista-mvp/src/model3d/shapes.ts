import * as THREE from 'three';
import type { Piece } from './build';

/**
 * Forme curate dei mobili parametrici (in centimetri, centrate nel riquadro del pezzo, y verso l'alto):
 * - imbottiti: superficie fitta, spigoli tondi e facce che si gonfiano davvero, anche curvata (schienali);
 * - piani: lastra con angoli raccordati in pianta (fino al tondo e all'ovale) e bordo smussato;
 * - gambe divaricate: sezione che si assottiglia, appoggiata piana a terra;
 * - tubi: telai a slitta, braccioli e bordini lungo un percorso.
 * Ogni forma occupa esattamente il riquadro dichiarato: le misure restano quelle del mobile.
 */

/** trama in centimetri veri, dalla direzione dominante della normale; `grain` z = venatura in verticale, x = lungo la larghezza */
export function projectUV(g: THREE.BufferGeometry, rep: number, grain?: 'x' | 'z') {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y];
    if (grain === 'z' && !(ay >= ax && ay >= az)) [u, v] = [v, u];
    uv[i * 2] = u / rep;
    uv[i * 2 + 1] = v / rep;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** riporta la forma al riquadro esatto */
function fit(g: THREE.BufferGeometry, w: number, h: number, d: number) {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2);
  g.scale(w / Math.max(b.max.x - b.min.x, 1e-6), h / Math.max(b.max.y - b.min.y, 1e-6), d / Math.max(b.max.z - b.min.z, 1e-6));
  g.computeVertexNormals();
  return g;
}

/**
 * Imbottito: scatola suddivisa, spigoli di raggio r, facce bombate lungo lo spessore (puff = parte dello spessore).
 * bend: freccia in cm della curvatura attorno alla verticale (schienale avvolgente: i lati vengono avanti).
 */
export function softGeometry(w: number, h: number, d: number, r: number, puff = 0.18, bend = 0, lean = 0): THREE.BufferGeometry {
  const D = Math.max(0.5, d - bend - Math.abs(lean));
  const size = [w, h, D];
  const thin = size.indexOf(Math.min(...size));
  const rad = Math.min(r, size[thin] / 2 - 0.02);
  const seg = size.map((s, i) => (i === thin ? 8 : Math.round(Math.min(26, Math.max(12, s / 3.5)))));
  const N = 1;
  const pos: number[] = [];
  const idx: number[] = [];
  const ids = new Map<string, number>();
  const half = size.map((s) => s / 2);
  // passo più fitto vicino ai bordi, dove la superficie curva
  const at = (k: number, n: number, H: number) => {
    const t = (k / n) * 2 - 1;
    return H * (0.55 * t + 0.45 * Math.sin((t * Math.PI) / 2));
  };
  const vert = (i: number, j: number, k: number) => {
    const key = `${i},${j},${k}`;
    const hit = ids.get(key);
    if (hit !== undefined) return hit;
    const q = [at(i, seg[0], half[0]), at(j, seg[1], half[1]), at(k, seg[2], half[2])];
    // spigoli tondi: distanza dal nocciolo interno
    const c = q.map((v, a) => Math.min(half[a] - rad, Math.max(-(half[a] - rad), v)));
    const e = q.map((v, a) => v - c[a]);
    const l = Math.hypot(e[0], e[1], e[2]);
    let p = l > 1e-6 ? c.map((v, a) => v + (e[a] / l) * Math.min(rad, Math.max(...e.map(Math.abs)) === 0 ? 0 : rad)) : q;
    // le facce crescono al centro e calano verso le cuciture
    const o1 = p[(thin + 1) % 3] / half[(thin + 1) % 3];
    const o2 = p[(thin + 2) % 3] / half[(thin + 2) % 3];
    const crown = Math.pow(Math.max(0, 1 - o1 * o1 * o1 * o1), 0.8) * Math.pow(Math.max(0, 1 - o2 * o2 * o2 * o2), 0.8);
    p = p.slice();
    p[thin] *= 1 - puff + puff * crown;
    if (bend) p[2] += bend * (p[0] / half[0]) ** 2;
    if (lean) p[2] += (lean * p[1]) / h;
    const id = pos.length / 3;
    pos.push(p[0], p[1], p[2]);
    ids.set(key, id);
    return id;
  };
  const quad = (a: number, b: number, c: number, e: number) => idx.push(a, b, c, a, c, e);
  const [X, Y, Z] = seg;
  for (let i = 0; i < X; i += N)
    for (let j = 0; j < Y; j += N) {
      quad(vert(i, j, Z), vert(i + 1, j, Z), vert(i + 1, j + 1, Z), vert(i, j + 1, Z));
      quad(vert(i + 1, j, 0), vert(i, j, 0), vert(i, j + 1, 0), vert(i + 1, j + 1, 0));
    }
  for (let k = 0; k < Z; k += N)
    for (let j = 0; j < Y; j += N) {
      quad(vert(X, j, k + 1), vert(X, j, k), vert(X, j + 1, k), vert(X, j + 1, k + 1));
      quad(vert(0, j, k), vert(0, j, k + 1), vert(0, j + 1, k + 1), vert(0, j + 1, k));
    }
  for (let i = 0; i < X; i += N)
    for (let k = 0; k < Z; k += N) {
      quad(vert(i, Y, k + 1), vert(i + 1, Y, k + 1), vert(i + 1, Y, k), vert(i, Y, k));
      quad(vert(i, 0, k), vert(i + 1, 0, k), vert(i + 1, 0, k + 1), vert(i, 0, k + 1));
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return fit(g, w, h, d);
}

/** lastra: angoli in pianta di raggio rc (oltre metà lato diventa un'ellisse), bordo smussato di `edge` cm */
export function slabGeometry(w: number, h: number, d: number, rc: number, edge: number): THREE.BufferGeometry {
  const b = Math.max(0.05, Math.min(edge, h / 2 - 0.02, w / 2 - 0.1, d / 2 - 0.1));
  const W = w / 2 - b;
  const D = d / 2 - b;
  const s = new THREE.Shape();
  if (rc >= Math.min(w, d) / 2 - 0.01) s.absellipse(0, 0, W, D, 0, Math.PI * 2, false, 0);
  else {
    const r = Math.max(0.02, rc - b);
    s.moveTo(-W + r, -D);
    s.lineTo(W - r, -D);
    s.absarc(W - r, -D + r, r, -Math.PI / 2, 0, false);
    s.lineTo(W, D - r);
    s.absarc(W - r, D - r, r, 0, Math.PI / 2, false);
    s.lineTo(-W + r, D);
    s.absarc(-W + r, D - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-W, -D + r);
    s.absarc(-W + r, -D + r, r, Math.PI, Math.PI * 1.5, false);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: b > 0.8 ? 5 : 2, curveSegments: rc > 12 ? 40 : 10 });
  g.rotateX(-Math.PI / 2);
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -(bb.min.z + bb.max.z) / 2);
  return g;
}

/** gamba inclinata: anelli orizzontali da (piede) a (cima), quindi piana a terra; il riquadro è quello del pezzo */
export function strutGeometry(w: number, h: number, d: number, r: number, taper: number, lean: [number, number], square = false): THREE.BufferGeometry {
  const n = square ? 4 : 18;
  const rows = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  const [lx, lz] = lean;
  const R = r;
  const T = r * taper;
  const ring = (y: number, cx: number, cz: number, rr: number, first: boolean) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + (square ? Math.PI / 4 : 0);
      const q = square ? Math.SQRT2 : 1;
      pos.push(cx + Math.cos(a) * rr * q, y, cz + Math.sin(a) * rr * q);
    }
    if (!first) {
      const b = pos.length / 3 - n;
      for (let k = 0; k < n; k++) {
        const k2 = (k + 1) % n;
        idx.push(b - n + k, b + k, b - n + k2, b - n + k2, b + k, b + k2);
      }
    }
  };
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    ring(-h / 2 + h * t, lx * (t - 0.5), lz * (t - 0.5), R + (T - R) * t, i === 0);
  }
  for (const [row, y] of [[0, -h / 2], [rows, h / 2]] as const) {
    const c = pos.length / 3;
    const t = row / rows;
    pos.push(lx * (t - 0.5), y, lz * (t - 0.5));
    for (let k = 0; k < n; k++) {
      const a = row * n + k;
      const b = row * n + ((k + 1) % n);
      if (row) idx.push(a, c, b);
      else idx.push(a, b, c);
    }
  }
  const g0 = new THREE.BufferGeometry();
  g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g0.setIndex(idx);
  const g = square ? g0.toNonIndexed() : g0;
  return fit(g, w, h, d);
}

/** tubo lungo un percorso (punti in frazioni del riquadro, −0,5…0,5: x, y in alto, z avanti), gomiti raccordati */
export function tubeGeometry(w: number, h: number, d: number, r: number, pts: [number, number, number][], closed: boolean, corner = 4): THREE.BufferGeometry {
  const P = pts.map(([x, y, z]) => new THREE.Vector3(x * (w - 2 * r), y * (h - 2 * r), z * (d - 2 * r)));
  const path = new THREE.CurvePath<THREE.Vector3>();
  const n = P.length;
  const cut = (a: THREE.Vector3, b: THREE.Vector3) => {
    const l = a.distanceTo(b);
    return a.clone().lerp(b, Math.min(0.5, corner / Math.max(l, 1e-6)));
  };
  let from = closed ? cut(P[0], P[1]) : P[0];
  const start = from;
  for (let i = 1; i < (closed ? n + 1 : n); i++) {
    const p = P[i % n];
    const last = !closed && i === n - 1;
    if (last) {
      path.add(new THREE.LineCurve3(from, p));
      break;
    }
    const a = cut(p, P[i - 1]);
    const b = cut(p, P[(i + 1) % n]);
    if (from.distanceTo(a) > 1e-3) path.add(new THREE.LineCurve3(from, a));
    path.add(new THREE.QuadraticBezierCurve3(a, p, i === n && closed ? start : b));
    from = b;
  }
  const len = path.getLength();
  const g = new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, Math.min(160, Math.max(12, Math.round(len / 2.5))), r, 10, closed);
  if (closed) return g;
  // tappi alle estremità
  return g;
}

export const isShape = (p: Piece) => p.shape === 'slab' || p.shape === 'strut' || p.shape === 'tube' || p.shape === 'cushion';

export function shapeGeometry(p: Piece, w: number, h: number, d: number): THREE.BufferGeometry {
  if (p.shape === 'slab') return slabGeometry(w, h, d, p.rc ?? 0.4, p.r ?? 0.3);
  if (p.shape === 'strut') return strutGeometry(w, h, d, p.r ?? 2, p.taper ?? 0.7, p.lean ?? [0, 0], p.square);
  if (p.shape === 'tube') return tubeGeometry(w, h, d, p.r ?? 1, p.pts!, !!p.closed, p.rc);
  return softGeometry(w, h, d, p.r ?? 4, p.puff ?? 0.18, p.bend ?? 0, p.lean?.[1] ?? 0);
}
