import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Forme «organiche» dei mobili generici, in metri, centrate nel riquadro del pezzo (y verso l'alto):
 * - lathe: solido di rotazione da un profilo (vasi, ciotole, paralumi, campane, piedi torniti);
 * - leaves: fogliame fatto di foglie vere (lamina a punta, nervatura centrale piegata, leggermente ricadente).
 * Ogni geometria viene riportata esattamente all'ingombro del pezzo, così le misure restano quelle dichiarate.
 */

export type LeafKind = 'broad' | 'crown' | 'hedge' | 'spike' | 'grass' | 'ficus' | 'monstera' | 'palm' | 'snake' | 'olive' | 'trail' | 'needle' | 'bloom' | 'ball';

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
  // i pezzi minuscoli (sassolini, pomoli) hanno meno facce: non si vedono e in un giardino sono centinaia
  const s = Math.max(w, h, d);
  // bicchieri, ciotole e piatti: piccoli e tanti, bastano pochi anelli
  const small = open && s < 0.26 && n <= 7;
  const outer = curve.getPoints(s < 0.05 || small ? Math.max(4, Math.round(n * 1.5)) : Math.max(10, n * 3));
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
  const g = new THREE.LatheGeometry(pts, s < 0.05 ? 12 : s < 0.12 ? (small ? 16 : 20) : small ? 24 : 32);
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
    // alla base e in punta la lamina ha larghezza zero: lì bastano metà dei triangoli
    if (i < seg - 1) idx.push(a + 1, b, b + 1, a + 2, b + 1, b + 2);
    if (i > 0) idx.push(a, b, a + 1, a + 1, b + 1, a + 2);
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
  } else if (kind === 'ficus' || kind === 'monstera' || kind === 'palm' || kind === 'snake') {
    const R = Math.min(w, d) / 2;
    if (kind === 'ficus') {
      // ficus lyrata: fusti legnosi e grandi foglie rigide a spirale, tutte lungo il fusto
      const stems = 3;
      for (let s = 0; s < stems; s++) {
        const a0 = (s / stems) * Math.PI * 2 + r();
        const top = h * (1 - s * 0.16);
        const at = (t: number) => new THREE.Vector3(Math.cos(a0) * R * 0.34 * t ** 1.2, top * t, -Math.sin(a0) * R * 0.34 * t ** 1.2);
        for (let q = 0; q < 5; q++) {
          const p0 = at(q / 5);
          const dv = at((q + 1) / 5).sub(p0);
          for (const roll of [0, 1.57]) add({ len: dv.length() * 1.05, wid: 0.022, fold: 0, droop: 0, tip: 1 }, p0, Math.atan2(-dv.z, dv.x), Math.atan2(dv.y, Math.hypot(dv.x, dv.z)), roll, 0.42, 3);
        }
        const n = Math.round(13 + h * 6);
        for (let k = 0; k < n; k++) {
          const t = 0.24 + (0.74 * k) / (n - 1);
          const len = Math.min(0.34, R * 0.85) * (0.75 + 0.35 * Math.sin(t * 3) + r() * 0.12);
          add({ len, wid: len * 0.62, fold: 0.22, droop: 0.28 + r() * 0.25 }, at(t), k * 2.39996 + a0, 0.25 + t * 0.75 + r() * 0.25, (r() - 0.5) * 0.5, 0.72 + r() * 0.35 + t * 0.12, 8);
        }
      }
    } else if (kind === 'monstera') {
      // foglie larghissime e tagliate su lunghi piccioli ad arco: ogni foglia è un ventaglio di lobi
      const n = 13;
      for (let k = 0; k < n; k++) {
        const lvl = k / n;
        const yaw = k * 2.39996 + r() * 0.4;
        const reach = R * (0.2 + 0.42 * lvl);
        const sy = h * (0.86 - 0.52 * lvl + r() * 0.08);
        add({ len: Math.hypot(reach, sy), wid: 0.014, fold: 0, droop: -0.06, tip: 0.7 }, new THREE.Vector3(0, 0, 0), yaw, Math.atan2(sy, reach), 0, 0.72, 5);
        const at = new THREE.Vector3(Math.cos(yaw) * reach, sy, -Math.sin(yaw) * reach);
        const L = Math.min(R * 0.78, h * 0.34) * (0.8 + r() * 0.3);
        const sh = 0.75 + r() * 0.3;
        const pitch = -0.15 - r() * 0.35;
        for (let q = -4; q <= 4; q++) add({ len: L * (1 - Math.abs(q) * 0.085), wid: L * 0.3, fold: 0.1, droop: 0.24, tip: 1.05 }, at, yaw + q * 0.3, pitch - Math.abs(q) * 0.05, q * 0.05, sh, 6);
      }
    } else if (kind === 'palm') {
      // fronde ad arco con foglioline sottili ai due lati della costa (kentia, palma)
      const n = 15;
      for (let k = 0; k < n; k++) {
        const yaw = k * 2.39996;
        const lvl = k / n;
        const rise = h * (0.98 - 0.62 * lvl ** 0.7);
        const reach = R * (0.45 + 0.6 * lvl);
        const P = (t: number) => new THREE.Vector3(Math.cos(yaw) * reach * t ** 1.25, rise * Math.sin(Math.min(1, t * 1.12) * 1.75) * (1 - 0.12 * t * lvl), -Math.sin(yaw) * reach * t ** 1.25);
        const steps = 17;
        for (let q = 0; q < steps; q++) {
          const p0 = P(q / steps);
          const dv = P((q + 1) / steps).sub(p0);
          const dir = Math.atan2(-dv.z, dv.x);
          const el = Math.atan2(dv.y, Math.hypot(dv.x, dv.z));
          add({ len: dv.length() * 1.08, wid: 0.016 * (1.3 - q / steps), fold: 0, droop: 0 }, p0, dir, el, 0, 0.7, 2);
          if (q < 4) continue;
          const t = q / steps;
          const len = Math.min(h * 0.24, R * 0.62) * Math.sin(Math.PI * (0.12 + 0.82 * t)) + 0.03;
          for (const s of [-1, 1]) add({ len, wid: len * 0.13 + 0.006, fold: 0.35, droop: 0.3 + r() * 0.2 }, p0, dir + s * (1.05 - 0.45 * t), el * 0.4 + 0.12, 0, 0.72 + r() * 0.3, 4);
        }
      }
    } else {
      // sansevieria: spade dritte, appena ritorte
      const n = 17;
      for (let k = 0; k < n; k++) {
        const yaw = k * 2.39996;
        const q = Math.sqrt((k + 0.3) / n);
        const lean = 0.05 + q * 0.2;
        add({ len: h * (1 - 0.42 * q + r() * 0.08), wid: Math.max(0.035, R * 0.3), fold: 0.45, droop: -0.03, tip: 1 }, new THREE.Vector3(Math.cos(yaw) * R * 0.45 * q, 0, -Math.sin(yaw) * R * 0.45 * q), yaw, Math.PI / 2 - lean, (r() - 0.5) * 1.6, 0.68 + r() * 0.36, 9);
      }
    }
  } else if (kind === 'bloom') {
    // corolla: tre giri di petali sempre più chiusi verso il centro
    const R = Math.min(w, d) / 2;
    for (const [n, open, len, sh] of [[7, 0.25, 1, 0.8], [6, 0.7, 0.82, 0.95], [5, 1.15, 0.6, 1.08]]) for (let k = 0; k < n; k++) add({ len: R * len, wid: R * 0.8 * len, fold: -0.25, droop: 0.12, tip: 1 }, new THREE.Vector3(0, 0, 0), (k / n) * Math.PI * 2 + n, open, 0, sh + r() * 0.1, 3);
  } else if (kind === 'trail') {
    // rampicante e ricadente: tralci sottili con foglie a coppie, su tutto il riquadro
    const n = Math.round(Math.min(26, 6 + w * 12));
    for (let k = 0; k < n; k++) {
      let p = new THREE.Vector3((r() - 0.5) * w, -h / 2, (r() - 0.5) * d * 0.5);
      const H = h * (0.55 + 0.45 * r());
      const steps = Math.max(5, Math.round(H / 0.09));
      const ph = r() * 6;
      for (let q = 0; q < steps; q++) {
        const nx = p.clone().add(new THREE.Vector3(Math.sin(q * 0.7 + ph) * 0.035, H / steps, (r() - 0.5) * 0.02));
        nx.x = Math.max(-w / 2, Math.min(w / 2, nx.x));
        const dv = nx.clone().sub(p);
        add({ len: dv.length() * 1.05, wid: 0.007, fold: 0, droop: 0 }, p, Math.atan2(-dv.z, dv.x), Math.atan2(dv.y, Math.hypot(dv.x, dv.z)), 0, 0.5, 2);
        for (let c = 0; c < 2; c++) {
          const L = 0.055 + r() * 0.045;
          add({ len: L, wid: L * 0.75, fold: 0.25, droop: 0.4 }, p, -1.57 + (c ? 1 : -1) * (0.5 + r() * 0.9), 0.1 + r() * 0.5, (r() - 0.5) * 0.8, 0.7 + r() * 0.4, 4);
        }
        p = nx;
      }
    }
  } else if (kind === 'crown' || kind === 'hedge' || kind === 'ball' || kind === 'olive' || kind === 'needle') {
    // siepe: stessa chioma ma su una forma quasi squadrata (superellissoide), come una siepe potata
    const sq = (t: number) => (kind === 'hedge' ? Math.sign(t) * Math.pow(Math.abs(t), 0.16) : t);
    // chioma in misure vere: foglie di 4–10 cm su un ellissoide, con un nucleo scuro che chiude i vuoti
    const a = w / 2;
    const b = h / 2;
    const c = d / 2;
    const p16 = 1.6;
    const area = 4 * Math.PI * Math.pow((Math.pow(a * b, p16) + Math.pow(a * c, p16) + Math.pow(b * c, p16)) / 3, 1 / p16);
    // al massimo ~1300 foglie per chioma (circa 11 000 triangoli): le chiome grandi hanno foglie più grandi
    // invece che più numerose, così una villa con il giardino resta leggera anche sul telefono
    const slim = kind === 'olive' || kind === 'needle';
    const trim = kind === 'hedge' || kind === 'ball';
    const n = Math.round(Math.max(260, Math.min(slim ? 1700 : 1400, area * (slim ? 420 : trim ? 900 : 300)))) * (trim ? 2 : 1);
    // chioma a lobi: masse di foglie con rientranze in ombra, non una palla
    const lob = (x: number, y: number, z: number) => (trim ? 1 : kind === 'needle' ? 1 - 0.1 * (0.5 + 0.5 * Math.sin(x * 7 + y * 9 + seed)) : 1 - 0.3 * Math.pow(Math.max(0, 0.5 + 0.5 * Math.sin(x * 4.1 + seed) * Math.cos(y * 3.7 + seed * 0.6) * Math.sin(z * 4.4 + seed * 1.9) - 0.25 * Math.sin(x * 2.3 - z * 2.9 + seed * 2.3)), 1.2));
    const leafS = Math.min(0.42, Math.max(0.035, Math.sqrt((area * 1.8) / (n * 0.45))));
    for (let k = 0; k < n; k++) {
      const u = r() * 2 - 1;
      const ang = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      let nx = Math.cos(ang) * s;
      let nz = Math.sin(ang) * s;
      if (kind === 'hedge') {
        // potata: foglie distribuite in modo uniforme sulle facce, ognuna girata verso l'esterno
        const [fx, fy, fz] = [b * c, a * c, a * b];
        const q = r() * (2 * fx + fy + 2 * fz);
        const [e, g2, side] = [r() * 2 - 1, r() * 2 - 1, r() < 0.5 ? -1 : 1];
        const [px, py, pz] = q < 2 * fx ? [side, e, g2] : q < 2 * fx + fy ? [e, 1, g2] : [e, g2, side];
        // spigoli appena arrotondati
        const depth = 0.84 + r() * 0.17;
        const round = 1 - 0.09 * Math.max(0, Math.hypot(px, py, pz) - 1.25);
        const at = depth * round;
        const yaw = q < 2 * fx ? (side > 0 ? 0 : Math.PI) : q < 2 * fx + fy ? r() * 6.28 : side > 0 ? -Math.PI / 2 : Math.PI / 2;
        const L = leafS * (0.8 + r() * 0.5);
        add({ len: L, wid: L * 0.62, fold: 0.3, droop: 0.3 }, new THREE.Vector3(px * a * at, py * b * at, pz * c * at), yaw + (r() - 0.5) * 1.9, (q >= 2 * fx && q < 2 * fx + fy ? 0.9 : 0.2) + (r() - 0.5) * 1.2, (r() - 0.5) * 1.6, 0.62 + (depth - 0.84) * 2.4 + py * 0.12, 2);
        continue;
      }
      const inn = trim ? 0.88 + r() * 0.13 : kind === 'olive' ? 0.2 + r() ** 0.6 * 0.82 : slim ? 0.46 + r() * 0.56 : 0.6 + r() * 0.42;
      const lo = lob(nx, u, nz) * inn;
      const p = new THREE.Vector3(sq(nx) * a * lo, sq(u) * b * lo, sq(nz) * c * lo);
      const out = Math.atan2(-nz, nx);
      add(
        { len: leafS * (0.8 + r() * 0.5) * (slim ? 1.35 : 1), wid: leafS * (slim ? 0.2 : 0.45 + r() * 0.2), fold: 0.3, droop: 0.35 },
        p,
        out + (r() - 0.5) * 1.4,
        u * 1.1 + (r() - 0.5) * 0.9,
        (r() - 0.5) * 1.4,
        0.5 + (inn - 0.7) * 1.3 + (u + 1) * 0.13 + (lob(nx, u, nz) - 0.85) * 0.9,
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
      const j = (trim ? 0.9 : kind === 'olive' ? 0.16 : slim ? 0.5 : 0.6) * lob(x, y, z) + lump * 0.06 + Math.sin(x * 17 + y * 13 + z * 11) * 0.015;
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
  if (kind === 'crown' || kind === 'hedge' || kind === 'ball' || kind === 'olive' || kind === 'needle') {
    // ogni foglia mostra il diritto verso l'esterno
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    for (let i = 0; i < idx.length; i += 3) {
      const [A, B, C] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
      e1.set(pos[B] - pos[A], pos[B + 1] - pos[A + 1], pos[B + 2] - pos[A + 2]);
      e2.set(pos[C] - pos[A], pos[C + 1] - pos[A + 1], pos[C + 2] - pos[A + 2]);
      if (e1.cross(e2).dot(v.set(pos[A] / w, pos[A + 1] / h, pos[A + 2] / d)) < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    }
  }
  g.setIndex(idx);
  g.computeVertexNormals();
  if (kind === 'crown' || kind === 'hedge' || kind === 'ball' || kind === 'olive' || kind === 'needle') {
    // luce morbida: le foglie prendono anche la direzione della chioma, così si leggono i volumi
    const nn = g.attributes.normal;
    for (let i = 0; i < nn.count; i++) {
      v.set(pos[i * 3] / w, pos[i * 3 + 1] / h, pos[i * 3 + 2] / d).normalize().multiplyScalar(1.3);
      v.set(v.x + nn.getX(i) * 0.6, v.y + Math.abs(nn.getY(i)) * 0.6, v.z + nn.getZ(i) * 0.6).normalize();
      nn.setXYZ(i, v.x, v.y, v.z);
    }
  }
  // UV semplici (le foglie non hanno trama, ma il materiale le richiede per le mappe)
  const uv = new Float32Array((pos.length / 3) * 2);
  for (let i = 0; i < pos.length / 3; i++) {
    uv[i * 2] = pos[i * 3];
    uv[i * 2 + 1] = pos[i * 3 + 1];
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return fit(g, w, h, d);
}

