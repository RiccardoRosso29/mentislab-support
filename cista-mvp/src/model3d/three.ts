import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildPieces, renderInsets, type Dims, type Piece } from './build';
import type { MaterialKey, ModelSpec } from './spec';
import { MAT_TEX, pbrMaps } from './texlib';
import { latheGeometry, leavesGeometry } from './organic';

const M = 0.01; // cm → m

type Look = { color: string; rough: number; metal?: number; tex?: 'wood' | 'fabric' | 'grain-light' | 'noise'; opacity?: number };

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
  ceramica: { label: 'Ceramica', color: '#f7f6f2', rough: 0.12 },
  vetro: { label: 'Vetro', color: '#e4eef0', rough: 0.03, opacity: 0.22 },
  schermo: { label: 'Schermo', color: '#0b0d10', rough: 0.08 },
  foglie: { label: 'Foglie', color: '#4d6b35', rough: 0.8, tex: 'noise' },
  terracotta: { label: 'Terracotta', color: '#b66a4c', rough: 0.85, tex: 'noise' },
  lana: { label: 'Lana', color: '#cbbfa9', rough: 1, tex: 'fabric' },
  cuoio: { label: 'Cuoio', color: '#8a5133', rough: 0.5 },
  ottone: { label: 'Ottone', color: '#c9a45c', rough: 0.3, metal: 1 },
  'velluto-blu': { label: 'Velluto blu', color: '#2f4462', rough: 0.9, tex: 'fabric' },
  teak: { label: 'Teak', color: '#a4754a', rough: 0.7, tex: 'wood' },
  rattan: { label: 'Rattan intrecciato', color: '#b99467', rough: 0.85, tex: 'fabric' },
  'tessuto-esterno': { label: 'Tessuto da esterno', color: '#e3ddd0', rough: 1, tex: 'fabric' },
  'metallo-antracite': { label: 'Alluminio antracite', color: '#3c4044', rough: 0.45, metal: 0.4 },
  cemento: { label: 'Cemento', color: '#b9b5ae', rough: 0.9, tex: 'noise' },
  acqua: { label: 'Acqua', color: '#3a9fc0', rough: 0.04, metal: 0.1, opacity: 0.82 },
  pietra: { label: 'Pietra', color: '#c4bcae', rough: 0.85, tex: 'noise' },
  ghiaia: { label: 'Ghiaia', color: '#b9b1a3', rough: 1, tex: 'fabric' },
  fiori: { label: 'Fiori', color: '#d0607a', rough: 0.8, tex: 'noise' },
  'fiori-lavanda': { label: 'Lavanda', color: '#8f7bbd', rough: 0.85, tex: 'fabric' },
  frutti: { label: 'Frutti', color: '#e58a2a', rough: 0.5 },
  'plastica-colorata': { label: 'Plastica colorata', color: '#e2b23a', rough: 0.4 },
  'legno-grigio': { label: 'Legno invecchiato', color: '#8b8479', rough: 0.8, tex: 'wood' },
  brace: { label: 'Fuoco', color: '#ff8a2a', rough: 0.9 },
  specchio: { label: 'Specchio', color: '#e8ecec', rough: 0.02, metal: 1 },
  boucle: { label: 'Bouclé', color: '#ece6da', rough: 1, tex: 'fabric' },
  'velluto-coste': { label: 'Velluto a coste', color: '#7a6a4f', rough: 0.9, tex: 'fabric' },
  jacquard: { label: 'Jacquard', color: '#b9a98c', rough: 0.95, tex: 'fabric' },
  'pelle-cognac': { label: 'Pelle cognac', color: '#a8673a', rough: 0.5 },
  'pelle-marrone': { label: 'Pelle marrone', color: '#6b4128', rough: 0.5 },
  spugna: { label: 'Spugna', color: '#f2f0ea', rough: 1, tex: 'fabric' },
  frassino: { label: 'Frassino', color: '#d8c3a0', rough: 0.6, tex: 'wood' },
  ciliegio: { label: 'Ciliegio', color: '#b06f48', rough: 0.55, tex: 'wood' },
  'rovere-nero': { label: 'Rovere tinto nero', color: '#2c2926', rough: 0.6, tex: 'wood' },
  bambu: { label: 'Bambù', color: '#d6b77e', rough: 0.6, tex: 'wood' },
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
  const pbr = MAT_TEX[key];
  const fabric = look.tex === 'fabric' || key === 'materasso' || key === 'biancheria';
  // laccati e laminati lucidi: un velo trasparente sopra (clearcoat) come la vernice vera; tessuti: sheen
  const glossy = !fabric && !look.metal && look.rough < 0.4;
  // texture fotografica (Poly Haven, CC0): colore, rilievo e ruvidezza veri; intanto la trama disegnata
  const photo = pbr ? pbrMaps(pbr, look.tex ? texture(look.tex, color) : null, tint) : null;
  const tinted = !!photo && (pbr!.mode === 'tint' || !!tint);
  const map = photo ? photo.map : look.tex ? texture(look.tex, color) : null;
  const m = new THREE.MeshPhysicalMaterial({
    color: map && !tinted ? '#ffffff' : color,
    roughness: photo ? Math.min(1, look.rough + 0.35) : look.rough,
    metalness: look.metal ?? 0,
    ...(fabric ? { sheen: 0.35, sheenRoughness: 0.8, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.2) } : {}),
    ...(glossy ? { clearcoat: 0.4, clearcoatRoughness: 0.25 } : {}),
    ...(look.opacity ? { transparent: true, opacity: look.opacity, depthWrite: false } : {}),
  });
  if (photo) {
    m.map = photo.map;
    m.normalMap = photo.normalMap;
    const k = pbr!.bump ?? 0.8;
    m.normalScale.set(k, k);
    m.roughnessMap = photo.roughnessMap;
  } else if (map) {
    m.map = map;
    // rilievo dalla stessa trama: la trama del tessuto e le venature catturano la luce radente
    m.bumpMap = map;
    m.bumpScale = fabric ? 2.2 : look.tex === 'wood' ? 0.8 : 0.25;
  }
  if (key === 'brace') {
    m.emissive = new THREE.Color('#ff6a1a');
    m.emissiveIntensity = 1.6;
  }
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

/**
 * Cuscino: scatola a spigoli molto morbidi con le facce bombate come un'imbottitura vera.
 * La forma di partenza è più piccola, così il rigonfiamento arriva esattamente alle misure dichiarate.
 */
function cushionGeometry(w: number, h: number, d: number, r: number, uvRep: number): THREE.BufferGeometry {
  const k = 0.16; // quanto si gonfia la faccia, in proporzione
  // si gonfia lungo lo spessore (l'asse più corto) e un poco sugli altri due
  const ax = [w, h, d];
  const thin = ax.indexOf(Math.min(...ax));
  const kk = [0, 1, 2].map((i) => (i === thin ? k : k * 0.25));
  const base = ax.map((a, i) => a / (1 + kk[i]));
  const rad = Math.min(r * 1.6, Math.min(...base) * 0.45);
  let g: THREE.BufferGeometry = new RoundedBoxGeometry(base[0], base[1], base[2], 6, rad);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const half = base.map((a) => a / 2);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = [v.x / half[0], v.y / half[1], v.z / half[2]];
    const out = [0, 1, 2].map((a) => {
      const o1 = n[(a + 1) % 3];
      const o2 = n[(a + 2) % 3];
      const crown = Math.max(0, 1 - o1 * o1) * Math.max(0, 1 - o2 * o2);
      return 1 + kk[a] * crown;
    });
    pos.setXYZ(i, v.x * out[0], v.y * out[1], v.z * out[2]);
  }
  g.computeVertexNormals();
  // UV proiettate dalla direzione dominante della normale, in centimetri reali (per la trama del tessuto)
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const ax2 = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const dom = ax2.indexOf(Math.max(...ax2));
    const p3 = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const [a, b] = dom === 0 ? [2, 1] : dom === 1 ? [0, 2] : [0, 1];
    uv[i * 2] = p3[a] / uvRep;
    uv[i * 2 + 1] = p3[b] / uvRep;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function geometryFor(p: Piece, inset = 0): THREE.BufferGeometry {
  // rientro (cm per lato) contro le facce coincidenti: vedi renderInsets
  const e = p.shape === 'leaves' || p.shape === 'lathe' ? 0 : inset;
  const w = Math.max(p.w - 2 * e, 0.05) * M;
  const h = Math.max(p.h - 2 * e, 0.05) * M;
  const d = Math.max(p.d - 2 * e, 0.05) * M;
  const look = LOOKS[p.mat];
  const rep = MAT_TEX[p.mat]?.cm ?? (look.tex ? REP[look.tex] : 100);
  if (p.axis === 'y' && (p.shape === 'cyl' || p.shape === 'taper')) {
    // disco rivolto in avanti: diametro su larghezza e altezza, spessore sulla profondità
    const r = (Math.min(p.w, p.h) / 2) * M;
    return new THREE.CylinderGeometry(r * (p.shape === 'taper' ? p.taper ?? 0.7 : 1), r, d, 32).rotateX(Math.PI / 2);
  }
  if (p.axis === 'x' && (p.shape === 'cyl' || p.shape === 'taper')) {
    // rullo coricato lungo la larghezza (bracciolo a rullo, poggiapiedi, risvolto del piumone)
    const r = (Math.min(p.d, p.h) / 2 - e) * M;
    return new THREE.CylinderGeometry(r * (p.shape === 'taper' ? p.taper ?? 0.7 : 1), r, w, 28).rotateZ(Math.PI / 2);
  }
  if (p.shape === 'cyl' || p.shape === 'taper') {
    const r = (Math.min(p.w, p.d) / 2) * M;
    return new THREE.CylinderGeometry(r * (p.shape === 'taper' ? p.taper ?? 0.7 : 1), r, h, 24);
  }
  if (p.shape === 'lathe') return latheGeometry(w, h, d, p.prof ?? [1, 1], !!p.open);
  if (p.shape === 'leaves') return leavesGeometry(w, h, d, p.leaf ?? 'crown', p.seed ?? 1);
  if (p.shape === 'cushion') return cushionGeometry(w, h, d, Math.max(0.001, (p.r ?? 4) * M), rep * M);
  if (p.shape === 'rbox') {
    const g = new RoundedBoxGeometry(w, h, d, 3, Math.max(0.001, (p.r ?? 1) * M));
    scaleBoxUV(g, p, rep);
    return g;
  }
  // anche i pannelli «dritti» hanno lo spigolo appena arrotondato (3 mm) come un pannello vero:
  // la luce lo prende e il mobile smette di sembrare fatto di scatole
  const minCm = Math.min(p.w, p.d, p.h);
  const g = minCm >= 0.9 && p.mat !== 'fessura' ? new RoundedBoxGeometry(w, h, d, 2, Math.min(0.3, minCm * 0.3) * M) : new THREE.BoxGeometry(w, h, d);
  scaleBoxUV(g, p, rep);
  return g;
}

/** foglie: due facce e colore per foglia (la tinta del materiale resta quella scelta) */
const leafMats = new Map<THREE.Material, THREE.Material>();
function leafMaterial(m: THREE.MeshStandardMaterial) {
  let x = leafMats.get(m);
  if (!x) {
    const c = m.clone();
    c.vertexColors = true;
    c.side = THREE.DoubleSide;
    c.roughness = 0.62;
    if (c instanceof THREE.MeshPhysicalMaterial) {
      c.sheen = 0.4;
      c.sheenColor = new THREE.Color('#d9f0a8');
    }
    leafMats.set(m, (x = c));
  }
  return x;
}
/** pezzi torniti cavi (vasi, paralumi): l'interno si vede */
const twoMats = new Map<THREE.Material, THREE.Material>();
function twoSided(m: THREE.MeshStandardMaterial) {
  let x = twoMats.get(m);
  if (!x) {
    const c = m.clone();
    c.side = THREE.DoubleSide;
    twoMats.set(m, (x = c));
  }
  return x;
}

/** costruisce il modello 3D: gruppo con origine al centro della base, fronte verso +z (come il resto della scena) */
export function buildObject(spec: ModelSpec, dims: Dims, opts: { tint?: string } = {}): THREE.Group {
  const g = new THREE.Group();
  const pieces = buildPieces(spec, dims);
  const insets = renderInsets(pieces);
  for (const [i, p] of pieces.entries()) {
    const tint = opts.tint && (p.mat === spec.mats.body || p.mat === spec.mats.front) ? opts.tint : undefined;
    const base = materialFor(p.mat, tint);
    const mesh = new THREE.Mesh(geometryFor(p, insets[i]), p.shape === 'leaves' ? leafMaterial(base) : p.open ? twoSided(base) : base);
    mesh.position.set(p.x * M, (p.z + p.h / 2) * M, p.y * M);
    if (p.tilt) {
      // inclinato attorno alla base: la cima va verso tiltDir (0 = retro, 90 = destra, 180 = fronte, 270 = sinistra)
      const a = (p.tilt * Math.PI) / 180;
      const dir = ((p.tiltDir ?? 0) * Math.PI) / 180;
      // direzione della cima in scena: x = destra, z = fronte
      const top = new THREE.Vector3(Math.sin(dir) * Math.sin(a), Math.cos(a), -Math.cos(dir) * Math.sin(a));
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top);
      mesh.position.set(p.x * M + top.x * (p.h / 2) * M, p.z * M + top.y * (p.h / 2) * M, p.y * M + top.z * (p.h / 2) * M);
    }
    // la profondità del pezzo (asse z della scena) punta verso yaw: 0 retro, 90 destra…
    if (p.yaw) mesh.rotation.y = (-p.yaw * Math.PI) / 180;
    mesh.castShadow = p.mat !== 'fessura' && p.mat !== 'vetro';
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
