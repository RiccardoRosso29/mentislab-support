import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Forme «organiche» dei mobili generici, in metri, centrate nel riquadro del pezzo (y verso l'alto):
 * - lathe: solido di rotazione da un profilo (vasi, ciotole, paralumi, campane, piedi torniti);
 * - leaves: fogliame fatto di foglie vere (lamina a punta, nervatura centrale piegata, leggermente ricadente).
 * Ogni geometria viene riportata esattamente all'ingombro del pezzo, così le misure restano quelle dichiarate.
 */

export type LeafKind = 'broad' | 'crown' | 'hedge' | 'spike' | 'grass';

function fit(g: THREE.BufferGeometry, w: number, h: number, d: number) {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const s = new THREE.Vector3();
  b.getSize(s);
  const c = new THREE.Vector3();
  b.getCenter(c);
  g.translate(-c.x, -c.y, -c.z);
  g.scale(w / Math.max(s.x, 1e-6), h / Math.max(s.y, 1e-6), d / Math.max(s.z, 1e-6));
  return g;
}

/**
 * Profilo: raggi (frazione del mezzo lato) a quote uguali dal basso all'alto.
 * open = cavo in cima (vaso, paralume): parete di spessore `wall` (frazione del raggio massimo), fondo pieno se `bottom`.
 */
export function latheGeometry(w: number, h: number, d: number, prof: number[], open = false, wall = 0.06, bottom = true): THREE.BufferGeometry {
  const R = 1;
  const n = prof.length;
  const pts: THREE.Vector2[] = [];
  // raccordo morbido tra i punti: Catmull-Rom sul profilo
  const curve = new THREE.SplineCurve(prof.map((r, i) => new THREE.Vector2(Math.max(0.001, r) * R, n === 1 ? 0 : i / (n - 1))));
  const outer = curve.getPoints(Math.max(10, n * 3));
  if (!open) {
    pts.push(new THREE.Vector2(0, 0));
    pts.push(...outer);
    pts.push(new THREE.Vector2(0, 1));
  } else {
    const t = wall * R;
    if (bottom) pts.push(new THREE.Vector2(0, 0));
    pts.push(...outer);
    // bordo arrotondato in cima, poi la parete interna scende
    const top = outer[outer.length - 1];
    pts.push(new THREE.Vector2(top.x - t / 2, top.y + t * 0.15));
    const inner = outer
      .slice()
      .reverse()
      .map((p) => new THREE.Vector2(Math.max(0.001, p.x - t), p.y))
      .filter((p) => !bottom || p.y >= t);
    pts.push(...inner);
    if (bottom) pts.push(new THREE.Vector2(0, t));
  }
  const g = new THREE.LatheGeometry(pts, 32);
  return fit(g, w, h, d);
}

/** generatore pseudo-casuale ripetibile: la stessa pianta è sempre uguale */
function rng(seed: number) {
  let s = seed % 2147483647 || 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

type Leaf = { len: number; wid: number; fold: number; droop: number; tip?: number };

/** una foglia lungo +x, con la base nell'origine: lamina ovale a punta, piegata lungo la nervatura, che ricade */
function leafGeometry(L: Leaf, seg = 7): { pos: number[]; idx: number[]; t: number[] } {
  const pos: number[] = [];
  const t: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    // larghezza: nulla alla base e in punta, massima a un terzo
    const wu = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.9) * (L.tip ?? 1);
    const half = (L.wid / 2) * wu;
    const x = u * L.len;
    const y = -L.droop * u * u * L.len;
    for (const s of [-1, 0, 1]) {
      // piega a V lungo la nervatura
      pos.push(x, y + (s === 0 ? 0 : L.fold * half), s * half);
      t.push(u);
    }
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
  }
  return { pos, idx, t };
}

/**
 * Fogliame che riempie il riquadro w × h × d (metri).
 * broad: pianta d'appartamento, grandi foglie su piccioli che partono dal centro;
 * crown: chioma d'albero o cespuglio, tante foglie piccole su un nucleo più scuro;
 * spike: steli dritti con spighe (lavanda); grass: ciuffi d'erba alta.
 */
export function leavesGeometry(w: number, h: number, d: number, kind: LeafKind, seed = 1): THREE.BufferGeometry {
  const r = rng(seed * 7919 + Math.round((w + h + d) * 1000));
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const add = (leaf: Leaf, at: THREE.Vector3, yaw: number, pitch: number, roll: number, shade: number, seg = 7) => {
    const g = leafGeometry(leaf, seg);
    m.makeRotationFromEuler(new THREE.Euler(roll, yaw, pitch, 'YZX')).setPosition(at);
    const base = pos.length / 3;
    for (let i = 0; i < g.pos.length; i += 3) {
      v.set(g.pos[i], g.pos[i + 1], g.pos[i + 2]).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      // più scura verso la base e all'interno, più chiara in punta
      const k = shade * (0.78 + 0.32 * g.t[i / 3]);
      col.push(k * (0.96 + r() * 0.08), k, k * (0.92 + r() * 0.08));
    }
    for (const i of g.idx) idx.push(base + i);
  };

  if (kind === 'broad') {
    // misure vere (metri): piccioli che salgono ad arco dal centro, lamine grandi che ricadono verso l'esterno
    const R = Math.min(w, d) / 2;
    const n = 26;
    for (let k = 0; k < n; k++) {
      const yaw = k * 2.39996 + r() * 0.4; // angolo aureo: foglie distribuite senza buchi
      const lvl = k / n;
      const sy = h * (0.25 + 0.55 * (1 - lvl) * (0.7 + r() * 0.3));
      const reach = R * (0.15 + 0.45 * lvl + r() * 0.15);
      const sx = Math.cos(yaw) * reach;
      const sz = -Math.sin(yaw) * reach;
      add({ len: Math.hypot(reach, sy), wid: 0.008, fold: 0, droop: -0.08, tip: 0.6 }, new THREE.Vector3(0, 0, 0), yaw, Math.atan2(sy, reach), 0, 0.7, 4);
      const len = Math.min(h * 0.3, R * (0.95 + r() * 0.35));
      add(
        { len, wid: len * (0.55 + r() * 0.15), fold: 0.3, droop: 0.45 + r() * 0.35 },
        new THREE.Vector3(sx, sy, sz),
        yaw + (r() - 0.5) * 0.3,
        0.15 + r() * 0.45,
        (r() - 0.5) * 0.5,
        0.8 + r() * 0.35,
      );
    }
  } else if (kind === 'crown' || kind === 'hedge') {
    // siepe: stessa chioma ma su una forma quasi squadrata (superellissoide), come una siepe potata
    const sq = (t: number) => (kind === 'hedge' ? Math.sign(t) * Math.pow(Math.abs(t), 0.3) : t);
    // chioma in misure vere: foglie di 4–10 cm su un ellissoide, con un nucleo scuro che chiude i vuoti
    const a = w / 2;
    const b = h / 2;
    const c = d / 2;
    const p16 = 1.6;
    const area = 4 * Math.PI * Math.pow((Math.pow(a * b, p16) + Math.pow(a * c, p16) + Math.pow(b * c, p16)) / 3, 1 / p16);
    // al massimo ~1300 foglie per chioma (circa 11 000 triangoli): le chiome grandi hanno foglie più grandi
    // invece che più numerose, così una villa con il giardino resta leggera anche sul telefono
    const n = Math.round(Math.max(220, Math.min(1300, area * 260)));
    const leafS = Math.min(0.2, Math.max(0.035, Math.sqrt((area * 1.8) / (n * 0.45))));
    for (let k = 0; k < n; k++) {
      const u = r() * 2 - 1;
      const ang = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const depth = 0.76 + r() * 0.26;
      const nx = Math.cos(ang) * s;
      const nz = Math.sin(ang) * s;
      const p = new THREE.Vector3(sq(nx) * a * depth, sq(u) * b * depth, sq(nz) * c * depth);
      const out = Math.atan2(-nz, nx);
      add(
        { len: leafS * (0.8 + r() * 0.5), wid: leafS * (0.45 + r() * 0.2), fold: 0.3, droop: 0.35 },
        p,
        out + (r() - 0.5) * 1.4,
        u * 1.1 + (r() - 0.5) * 0.9,
        (r() - 0.5) * 1.4,
        0.55 + (depth - 0.76) * 1.5 + (u + 1) * 0.12,
        2,
      );
    }
    // nucleo: massa bitorzoluta (lobi a bassa frequenza), verde scuro variato: dove si intravede sembra fogliame in ombra
    // indicizzato: i vertici condivisi danno normali morbide (niente aspetto sfaccettato)
    const ico = new THREE.IcosahedronGeometry(1, 3);
    ico.deleteAttribute('normal');
    ico.deleteAttribute('uv');
    const core = mergeVertices(ico);
    const cp = core.attributes.position;
    const ci = core.index!;
    const base = pos.length / 3;
    const ph = seed * 1.7;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
      const lump = Math.sin(x * 5 + ph) * Math.sin(y * 4.3 + ph * 0.7) * Math.sin(z * 5.4 + ph * 1.3);
      const j = 0.74 + lump * 0.09 + Math.sin(x * 17 + y * 13 + z * 11) * 0.015;
      pos.push(sq(x) * a * j, sq(y) * b * j, sq(z) * c * j);
      const g = 0.3 + lump * 0.12 + (y + 1) * 0.05;
      col.push(g * 0.95, g, g * 0.85);
    }
    for (let i = 0; i < ci.count; i++) idx.push(base + ci.getX(i));
  } else {
    // spike/grass: ciuffo di steli che si aprono a ventaglio
    const n = kind === 'spike' ? 46 : 70;
    for (let k = 0; k < n; k++) {
      const yaw = r() * Math.PI * 2;
      const lean = 0.08 + r() * (kind === 'grass' ? 0.6 : 0.35);
      const base = new THREE.Vector3((r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25);
      const len = 0.65 + r() * 0.35;
      add({ len, wid: kind === 'grass' ? 0.035 : 0.014, fold: 0.2, droop: kind === 'grass' ? 0.25 : 0.03, tip: 0.8 }, base, yaw, Math.PI / 2 - lean, 0, 0.75 + r() * 0.3, 5);
      if (kind === 'spike') {
        // spiga in cima: foglioline fitte
        const top = new THREE.Vector3(Math.cos(yaw) * Math.sin(lean) * len, Math.cos(lean) * len, -Math.sin(yaw) * Math.sin(lean) * len).add(base);
        for (let q = 0; q < 6; q++)
          add({ len: 0.06, wid: 0.035, fold: 0.4, droop: 0 }, top.clone().add(new THREE.Vector3(0, -q * 0.035, 0)), r() * 6.28, 0.6 + r() * 0.6, 0, 1.15, 3);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // UV semplici (le foglie non hanno trama, ma il materiale le richiede per le mappe)
  const uv = new Float32Array((pos.length / 3) * 2);
  for (let i = 0; i < pos.length / 3; i++) {
    uv[i * 2] = pos[i * 3];
    uv[i * 2 + 1] = pos[i * 3 + 1];
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return fit(g, w, h, d);
}

