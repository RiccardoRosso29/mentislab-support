import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Roof } from '../model/types';
import { ROOF_T, roofFaces, roofGables } from '../model/roof';
import { ROOF_REPEAT_M } from './roofTex';

/**
 * Geometria del tetto in metri (x = x della pianta, y = quota, z = y della pianta):
 * manto sopra le falde (con le coordinate di texture lungo la falda), intradosso e testate dello spessore,
 * timpani sul filo dei muri, grondaie e pluviali, parapetto dei tetti piani.
 */
const M = 0.01;
type P3 = [number, number, number];
const v3 = (p: P3) => new THREE.Vector3(p[0] * M, p[2] * M, p[1] * M);

function polyGeom(pts: THREE.Vector3[], uv?: (p: THREE.Vector3) => [number, number]): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  for (let i = 1; i < pts.length - 1; i++)
    for (const p of [pts[0], pts[i], pts[i + 1]]) {
      pos.push(p.x, p.y, p.z);
      const u = uv ? uv(p) : [0, 0];
      uvs.push(u[0], u[1]);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

/** normale del poligono (regola della mano destra sull'ordine dei punti) */
function normalOf(pts: THREE.Vector3[]) {
  const n = new THREE.Vector3();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    n.x += (a.y - b.y) * (a.z + b.z);
    n.y += (a.z - b.z) * (a.x + b.x);
    n.z += (a.x - b.x) * (a.y + b.y);
  }
  return n.normalize();
}

export function roofGeometry(r: Roof) {
  const { faces } = roofFaces(r);
  const T = ROOF_T * M;
  const rep = ROOF_REPEAT_M[r.cover];
  const top: THREE.BufferGeometry[] = [];
  const under: THREE.BufferGeometry[] = [];
  const gutter: THREE.BufferGeometry[] = [];
  const flatLift = r.kind === 'flat' ? ROOF_T : 0;
  for (const f of faces) {
    let pts = f.pts.map((p) => v3([p[0], p[1], p[2] + flatLift]));
    let n = normalOf(pts);
    if (n.y < 0) {
      // il manto deve guardare in su
      pts = [...pts].reverse();
      n = normalOf(pts);
    }
    // assi della texture: U orizzontale nel piano della falda, V su per la falda
    const U = new THREE.Vector3(0, 1, 0).cross(n);
    if (U.lengthSq() < 1e-6) U.set(1, 0, 0);
    U.normalize();
    const V = new THREE.Vector3().crossVectors(n, U).normalize();
    if (V.y < 0) V.negate();
    top.push(polyGeom(pts, (p) => [p.dot(U) / rep, p.dot(V) / rep]));
    const low = pts.map((p) => p.clone().add(new THREE.Vector3(0, -T, 0)));
    under.push(polyGeom([...low].reverse()));
    // testate dello spessore sui lati liberi (gronda e bordi), cioè quelli che non toccano un'altra falda
    const free = f.edge;
    for (let i = 0; i < f.pts.length; i++) {
      if (!free[i]) continue;
      const a = v3([f.pts[i][0], f.pts[i][1], f.pts[i][2] + flatLift]);
      const b = v3([f.pts[(i + 1) % f.pts.length][0], f.pts[(i + 1) % f.pts.length][1], f.pts[(i + 1) % f.pts.length][2] + flatLift]);
      const a2 = a.clone().setY(a.y - T);
      const b2 = b.clone().setY(b.y - T);
      const g = polyGeom([a, b, b2, a2]);
      under.push(g);
      under.push(polyGeom([a2, b2, b, a]));
      // grondaia sui lati orizzontali più bassi delle falde inclinate
      if (r.kind !== 'flat' && Math.abs(a.y - b.y) < 1e-4 && a.y <= Math.min(...pts.map((p) => p.y)) + 1e-4) {
        const len = a.distanceTo(b);
        const c = new THREE.CylinderGeometry(0.06, 0.06, len, 10, 1, true, 0, Math.PI);
        // asse lungo il lato, aperta verso l'alto, appena fuori dal bordo
        const dir = b.clone().sub(a).normalize();
        const out = new THREE.Vector3(dir.z, 0, -dir.x);
        const mid = a.clone().add(b).multiplyScalar(0.5);
        if (out.dot(mid.clone().sub(new THREE.Vector3(((r.x0 + r.x1) / 2) * M, mid.y, ((r.y0 + r.y1) / 2) * M))) < 0) out.negate();
        c.rotateZ(Math.PI / 2);
        c.rotateX(Math.PI / 2);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
        c.applyQuaternion(q);
        c.translate(mid.x + out.x * 0.05, mid.y - T * 0.6, mid.z + out.z * 0.05);
        gutter.push(c);
      }
    }
  }
  // pluviali agli angoli della casa
  if (r.kind !== 'flat') {
    const z0 = 0;
    const E = Math.min(...faces.flatMap((f) => f.pts.map((p) => p[2])));
    const corners: [number, number][] = [
      [r.x0 - 7, r.y0 - 7],
      [r.x1 + 7, r.y1 + 7],
    ];
    for (const [x, y] of corners) {
      const h = (E - z0) * M;
      const c = new THREE.CylinderGeometry(0.045, 0.045, h, 10);
      c.translate(x * M, z0 * M + h / 2, y * M);
      gutter.push(c);
    }
  }
  // timpani: pareti verticali sotto le falde, sul filo esterno dei muri, spesse come il muro
  const gables: THREE.BufferGeometry[] = [];
  const cx = (r.x0 + r.x1) / 2;
  const cy = (r.y0 + r.y1) / 2;
  for (const poly of roofGables(r)) {
    const pts = poly.map(v3);
    const n = normalOf(pts);
    const center = new THREE.Vector3(cx * M, pts[0].y, cy * M);
    // verso l'esterno: lontano dal centro del tetto
    const outward = pts[0].clone().sub(center).dot(n) > 0;
    const front = outward ? pts : [...pts].reverse();
    gables.push(polyGeom(front));
    const inN = normalOf(front).negate().multiplyScalar(0.24);
    const back = front.map((p) => p.clone().add(inN));
    gables.push(polyGeom([...back].reverse()));
  }
  // tetto piano: parapetto perimetrale con copertina
  const parapet: THREE.BufferGeometry[] = [];
  if (r.kind === 'flat' && (r.parapet ?? 0) > 0) {
    const h = (r.parapet ?? 0) * M;
    const t = 0.2;
    const zTop = (r.z + ROOF_T) * M;
    const X0 = (r.x0 - r.overhang) * M;
    const X1 = (r.x1 + r.overhang) * M;
    const Y0 = (r.y0 - r.overhang) * M;
    const Y1 = (r.y1 + r.overhang) * M;
    const box = (x0: number, z0: number, x1: number, z1: number) => {
      const b = new THREE.BoxGeometry(x1 - x0, h, z1 - z0);
      b.translate((x0 + x1) / 2, zTop + h / 2, (z0 + z1) / 2);
      parapet.push(b);
    };
    box(X0, Y0, X1, Y0 + t);
    box(X0, Y1 - t, X1, Y1);
    box(X0, Y0 + t, X0 + t, Y1 - t);
    box(X1 - t, Y0 + t, X1, Y1 - t);
  }
  const merge = (l: THREE.BufferGeometry[]) => {
    if (!l.length) return null;
    const ok = l.map((g) => (g.index ? g.toNonIndexed() : g));
    for (const g of ok) {
      if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((g.getAttribute('position').count) * 2).fill(0), 2));
      if (!g.getAttribute('normal')) g.computeVertexNormals();
    }
    return mergeGeometries(ok);
  };
  return { top: merge(top), under: merge(under), gables: merge(gables), gutter: merge(gutter), parapet: merge(parapet) };
}
