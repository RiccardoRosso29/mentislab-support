import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildPieces, type Dims, type Piece } from './build';
import type { MaterialKey, ModelSpec } from './spec';

const M = 0.01; // cm → m

type Look = { color: string; rough: number; metal?: number; tex?: 'wood' | 'fabric' | 'grain-light' | 'noise' };

export const LOOKS: Record<MaterialKey, Look & { label: string }> = {
  'laminato-bianco': { label: 'Laminato bianco', color: '#f1f0eb', rough: 0.55, tex: 'noise' },
  'mordente-bianco': { label: 'Legno mordente bianco', color: '#ebe7de', rough: 0.6, tex: 'grain-light' },
  'rovere-chiaro': { label: 'Rovere chiaro', color: '#caa77b', rough: 0.6, tex: 'wood' },
  'rovere-sonoma': { label: 'Rovere Sonoma', color: '#c49f69', rough: 0.6, tex: 'wood' },
  noce: { label: 'Noce', color: '#6d4a33', rough: 0.55, tex: 'wood' },
  'marrone-nero': { label: 'Marrone-nero', color: '#3a2f2a', rough: 0.55, tex: 'wood' },
  'tessuto-grigio-scuro': { label: 'Tessuto grigio scuro', color: '#4b4e53', rough: 1, tex: 'fabric' },
  'tessuto-grigio-chiaro': { label: 'Tessuto grigio chiaro', color: '#a8a9a6', rough: 1, tex: 'fabric' },
  'tessuto-beige': { label: 'Tessuto beige', color: '#cbbda5', rough: 1, tex: 'fabric' },
  'tessuto-verde': { label: 'Tessuto verde', color: '#5f6f4d', rough: 1, tex: 'fabric' },
  'similpelle-bianca': { label: 'Similpelle bianca', color: '#eeeae3', rough: 0.45 },
  'metallo-bianco': { label: 'Metallo bianco', color: '#efeee9', rough: 0.35, metal: 0.3 },
  'metallo-nero': { label: 'Metallo nero', color: '#26282b', rough: 0.4, metal: 0.5 },
  'metallo-cromo': { label: 'Cromo', color: '#d6d8da', rough: 0.15, metal: 1 },
  'plastica-nera': { label: 'Plastica nera', color: '#1d1e20', rough: 0.5 },
  materasso: { label: 'Materasso', color: '#f3f1eb', rough: 0.95, tex: 'fabric' },
  biancheria: { label: 'Biancheria', color: '#d9dee2', rough: 0.95, tex: 'fabric' },
  fessura: { label: 'Scanalatura', color: '#9c9a94', rough: 0.8 },
};

/** ripetizione della texture in cm */
const REP: Record<NonNullable<Look['tex']>, number> = { wood: 120, 'grain-light': 120, fabric: 25, noise: 60 };

const texCache = new Map<string, THREE.Texture>();
function texture(kind: NonNullable<Look['tex']>, color: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const key = `${kind}:${color}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.fillRect(0, 0, S, S);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (kind === 'wood' || kind === 'grain-light') {
    // venature lungo u: linee ondulate, più o meno scure
    const strength = kind === 'wood' ? 1 : 0.3;
    for (let k = 0; k < 160; k++) {
      const y0 = rnd() * S;
      const amp = 0.5 + rnd() * 2.5;
      const f = 0.5 + rnd() * 1.5;
      const dark = rnd() < 0.5;
      g.strokeStyle = dark ? `rgba(60,35,15,${(0.05 + rnd() * 0.12) * strength})` : `rgba(255,245,225,${(0.05 + rnd() * 0.1) * strength})`;
      g.lineWidth = 0.6 + rnd() * 2.2;
      g.beginPath();
      for (let x = 0; x <= S; x += 8) {
        const y = y0 + Math.sin((x / S) * Math.PI * 2 * f + k) * amp;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  } else if (kind === 'fabric') {
    // trama: puntinato fine + righe incrociate leggere
    const img = g.getImageData(0, 0, S, S);
    for (let i = 0; i < img.data.length; i += 4) {
      const px = (i / 4) % S;
      const py = Math.floor(i / 4 / S);
      const weave = ((px >> 1) + (py >> 1)) % 2 ? 7 : -7;
      const n = (rnd() - 0.5) * 22 + weave;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
  } else {
    const img = g.getImageData(0, 0, S, S);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (rnd() - 0.5) * 6;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  texCache.set(key, t);
  return t;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function materialFor(key: MaterialKey, tint?: string): THREE.MeshStandardMaterial {
  const look = LOOKS[key];
  const color = tint ?? look.color;
  const ck = `${key}:${color}`;
  const hit = matCache.get(ck);
  if (hit) return hit;
  const map = look.tex ? texture(look.tex, color) : null;
  const m = new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : color, roughness: look.rough, metalness: look.metal ?? 0 });
  if (map) m.map = map;
  matCache.set(ck, m);
  return m;
}

/**
 * UV in centimetri reali: la texture ha la stessa scala su tutti i pezzi, e la venatura segue il pannello
 * (orizzontale sui ripiani, verticale sui fianchi).
 */
function scaleBoxUV(geo: THREE.BufferGeometry, p: Piece, rep: number) {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const n = uv.count;
  const perFace = n / 6;
  // ordine delle facce di BoxGeometry: +x, -x, +y(alto), -y, +z(fronte), -z
  const faceDims: [number, number][] = [
    [p.d, p.h],
    [p.d, p.h],
    [p.w, p.d],
    [p.w, p.d],
    [p.w, p.h],
    [p.w, p.h],
  ];
  for (let i = 0; i < n; i++) {
    const f = Math.min(5, Math.floor(i / perFace));
    const [du, dv] = faceDims[f];
    let u = (uv.getX(i) * du) / rep;
    let v = (uv.getY(i) * dv) / rep;
    // venatura verticale: sui fianchi la linea del legno corre lungo l'altezza
    if (p.grain === 'z' && f !== 2 && f !== 3) [u, v] = [v, u];
    uv.setXY(i, u + p.x / rep, v + p.z / rep);
  }
  uv.needsUpdate = true;
}

function geometryFor(p: Piece): THREE.BufferGeometry {
  const w = Math.max(p.w, 0.05) * M;
  const h = Math.max(p.h, 0.05) * M;
  const d = Math.max(p.d, 0.05) * M;
  const look = LOOKS[p.mat];
  const rep = look.tex ? REP[look.tex] : 100;
  if (p.shape === 'cyl' || p.shape === 'taper') {
    const r = (Math.min(p.w, p.d) / 2) * M;
    return new THREE.CylinderGeometry(r * (p.shape === 'taper' ? p.taper ?? 0.7 : 1), r, h, 24);
  }
  if (p.shape === 'rbox') {
    const g = new RoundedBoxGeometry(w, h, d, 3, Math.max(0.001, (p.r ?? 1) * M));
    scaleBoxUV(g, p, rep);
    return g;
  }
  const g = new THREE.BoxGeometry(w, h, d);
  scaleBoxUV(g, p, rep);
  return g;
}

/** costruisce il modello 3D: gruppo con origine al centro della base, fronte verso +z (come il resto della scena) */
export function buildObject(spec: ModelSpec, dims: Dims, opts: { tint?: string } = {}): THREE.Group {
  const g = new THREE.Group();
  for (const p of buildPieces(spec, dims)) {
    const tint = opts.tint && (p.mat === spec.mats.body || p.mat === spec.mats.front) ? opts.tint : undefined;
    const mesh = new THREE.Mesh(geometryFor(p), materialFor(p.mat, tint));
    mesh.position.set(p.x * M, (p.z + p.h / 2) * M, p.y * M);
    mesh.castShadow = p.mat !== 'fessura';
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

export function disposeObject(o: THREE.Object3D) {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).geometry.dispose();
  });
}
