import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildPieces, renderInsets, type Dims, type Piece } from './build';
import type { MaterialKey, ModelSpec } from './spec';
import { MAT_TEX, pbrMaps } from './texlib';
import { isShape, projectUV, shapeGeometry } from './shapes';
import { latheGeometry, leavesGeometry } from './organic';

const M = 0.01; // cm → m

type Look = { color: string; rough: number; metal?: number; tex?: 'wood' | 'fabric' | 'grain-light' | 'noise' | 'cane' | 'wicker' | 'marble'; opacity?: number };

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
  biancheria: { label: 'Biancheria', color: '#ebe8e1', rough: 0.95, tex: 'fabric' },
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
  intreccio: { label: 'Intreccio naturale', color: '#c6a476', rough: 0.65, tex: 'wicker' },
  'intreccio-scuro': { label: 'Intreccio antracite', color: '#5a5a59', rough: 0.6, tex: 'wicker' },
  paglia: { label: 'Paglia di Vienna', color: '#cfb287', rough: 0.7, tex: 'cane' },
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
  opale: { label: 'Vetro opalino', color: '#fbf6ea', rough: 0.25 },
  led: { label: 'Luce', color: '#fff3dc', rough: 0.6 },
  smalto: { label: 'Laccato', color: '#c8cfc4', rough: 0.3 },
  marmo: { label: 'Marmo', color: '#f1efea', rough: 0.2, tex: 'marble' },
  velo: { label: 'Velo', color: '#f7f4ec', rough: 1, opacity: 0.5 },
  rete: { label: 'Rete', color: '#2a2c2f', rough: 0.9, opacity: 0.72 },
  inox: { label: 'Acciaio satinato', color: '#c3c6c8', rough: 0.38, metal: 0.85 },
};

/** ripetizione della texture in cm */
const REP: Record<NonNullable<Look['tex']>, number> = { wood: 120, 'grain-light': 120, fabric: 25, noise: 60, cane: 6, wicker: 11, marble: 140 };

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
  } else if (kind === 'cane') {
    // paglia di Vienna: coppie di fili dritti, incrociate in diagonale; nei fori si vede scuro
    g.fillStyle = 'rgba(70,45,20,.82)';
    g.fillRect(0, 0, S, S);
    const q = S / 4;
    const line = (x0: number, y0: number, x1: number, y1: number, w: number) => {
      for (const [c0, lw] of [['rgba(60,35,15,.55)', w + S / 90], [color, w]] as [string, number][]) {
        g.strokeStyle = c0;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
    };
    for (let k = -4; k <= 8; k++) {
      line(k * q, 0, k * q + S, S, S / 34);
      line(k * q, 0, k * q - S, S, S / 34);
    }
    for (let k = 0; k <= 4; k++) for (const e of [-1, 1]) line(0, k * q + q / 2 + e * S / 40, S, k * q + q / 2 + e * S / 40, S / 34);
    for (let k = 0; k <= 4; k++) for (const e of [-1, 1]) line(k * q + q / 2 + e * S / 40, 0, k * q + q / 2 + e * S / 40, S, S / 34);
  } else if (kind === 'wicker') {
    // intreccio di fibra: fasce piatte che passano sopra e sotto, ognuna più scura dove si infila sotto le altre
    const n = 8;
    const q = S / n;
    for (let a = 0; a < n; a++)
      for (let b = 0; b < n; b++) {
        const flat = (a + b) % 2 === 0;
        const x = a * q;
        const y = b * q;
        const along = flat ? g.createLinearGradient(x, 0, x + q, 0) : g.createLinearGradient(0, y, 0, y + q);
        for (const [t, v] of [[0, 0.5], [0.25, 0.08], [0.5, 0], [0.75, 0.08], [1, 0.5]]) along.addColorStop(t, `rgba(30,18,8,${v})`);
        g.fillStyle = along;
        g.fillRect(x, y, q, q);
        g.fillStyle = `rgba(255,245,225,${0.05 + rnd() * 0.12})`;
        if (flat) g.fillRect(x + q * 0.2, y + q * 0.25, q * 0.6, q * 0.2);
        else g.fillRect(x + q * 0.25, y + q * 0.2, q * 0.2, q * 0.6);
        g.fillStyle = 'rgba(25,15,8,.42)';
        if (flat) g.fillRect(x, y, q, 2), g.fillRect(x, y + q - 2, q, 2);
        else g.fillRect(x, y, 2, q), g.fillRect(x + q - 2, y, 2, q);
      }
  } else if (kind === 'marble') {
    // marmo chiaro: nuvole grigie appena accennate, poche vene larghe in diagonale e un reticolo sottile
    const vein = (n: number, w: number, a: number, blur: number, wob: number) => {
      for (let k = 0; k < n; k++) {
        const x0 = rnd() * S;
        const slope = 0.35 + rnd() * 0.35;
        const ph = rnd() * 6;
        const pts: [number, number][] = [];
        for (let y = 0; y <= S; y += 8) pts.push([x0 + slope * y + (Math.sin((y / S) * Math.PI * 4 + ph) * 9 + Math.sin((y / S) * Math.PI * 14 + ph * 2) * 3 + (rnd() - 0.5) * 5) * wob, y]);
        g.filter = blur ? `blur(${blur}px)` : 'none';
        g.lineWidth = w * (0.6 + rnd() * 0.8);
        g.strokeStyle = `rgba(${rnd() < 0.3 ? '150,128,98' : '112,114,118'},${a * (0.6 + rnd() * 0.6)})`;
        for (const ox of [-S, 0, S]) {
          g.beginPath();
          pts.forEach(([x, y], i) => (i ? g.lineTo(x + ox, y) : g.moveTo(x + ox, y)));
          g.stroke();
        }
      }
    };
    vein(4, 46, 0.1, 18, 1.6);
    vein(3, 7, 0.3, 3, 1.4);
    vein(3, 2, 0.5, 0.6, 1.4);
    vein(7, 0.9, 0.28, 0, 2);
    g.filter = 'none';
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
/** quello che uno specchio riflette quando non si traccia la luce: una stanza chiara, invece del buio dello studio fotografico */
let reflection: THREE.Texture | null | undefined;
function roomReflection() {
  if (reflection !== undefined) return reflection;
  if (typeof document === 'undefined') return (reflection = null);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  const v = g.createLinearGradient(0, 0, 0, 256);
  for (const [t, col] of [[0, '#f3f0ea'], [0.3, '#ebe6dd'], [0.36, '#dcd5c9'], [0.58, '#cfc7ba'], [0.62, '#a8937a'], [1, '#8f7c66']] as [number, string][]) v.addColorStop(t, col);
  g.fillStyle = v;
  g.fillRect(0, 0, 512, 256);
  // finestre luminose e qualche massa scura (porte, mobili) lungo le pareti
  g.filter = 'blur(3px)';
  for (const [x, y, w, h, col] of [[60, 86, 46, 58, '#ffffff'], [312, 86, 60, 58, '#fbfdff'], [180, 96, 30, 62, '#a99e8f'], [420, 118, 60, 40, '#9c8b78'], [250, 126, 34, 30, '#b9ab99']] as [number, number, number, number, string][]) {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return (reflection = t);
}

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
  const photo = pbr ? pbrMaps(pbr, look.tex ? texture(look.tex, pbr.mode === 'tint' || tint ? '#ffffff' : color) : null, tint) : null;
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
  } else if (map && look.tex === 'marble') m.map = map;
  else if (map) {
    m.map = map;
    // rilievo dalla stessa trama: la trama del tessuto e le venature catturano la luce radente
    m.bumpMap = map;
    m.bumpScale = fabric ? 2.2 : look.tex === 'wood' ? 0.8 : 0.25;
  }
  if (key === 'specchio') {
    m.envMap = roomReflection();
    m.envMapIntensity = 1;
  }
  if (key === 'brace') {
    m.emissive = new THREE.Color('#ff6a1a');
    m.emissiveIntensity = 1.6;
  }
  // le lampade: paralume opalino appena luminoso, diffusore acceso
  if (key === 'opale' || key === 'led') {
    m.emissive = new THREE.Color(key === 'led' ? '#ffe2b0' : '#ffedcf');
    m.emissiveIntensity = key === 'led' ? 0.9 : 0.22;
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

export function geometryFor(p: Piece, inset = 0): THREE.BufferGeometry {
  // rientro (cm per lato) contro le facce coincidenti: vedi renderInsets
  const e = p.shape === 'leaves' || p.shape === 'lathe' || p.shape === 'strut' || p.shape === 'tube' ? 0 : inset;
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
  if (p.shape === 'lathe') return latheGeometry(w, h, d, p.prof ?? [1, 1], !!p.open || !!p.hollow, p.hollow ? 0.025 : 0.06, !p.hollow);
  if (p.shape === 'leaves') return leavesGeometry(w, h, d, p.leaf ?? 'crown', p.seed ?? 1);
  if (isShape(p)) {
    const g = shapeGeometry(p, w / M, h / M, d / M);
    projectUV(g, rep, p.grain ?? (p.shape === 'strut' ? 'z' : undefined));
    return g.scale(M, M, M);
  }
  if (p.shape === 'rbox') {
    const g = new RoundedBoxGeometry(w, h, d, (p.r ?? 1) > 2 ? 3 : (p.r ?? 1) > 0.5 ? 2 : 1, Math.max(0.001, (p.r ?? 1) * M));
    scaleBoxUV(g, p, rep);
    return g;
  }
  // anche i pannelli «dritti» hanno lo spigolo appena arrotondato (3 mm) come un pannello vero:
  // la luce lo prende e il mobile smette di sembrare fatto di scatole
  const minCm = Math.min(p.w, p.d, p.h);
  const g = minCm >= 0.9 && p.mat !== 'fessura' ? new RoundedBoxGeometry(w, h, d, 1, Math.min(0.3, minCm * 0.3) * M) : new THREE.BoxGeometry(w, h, d);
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

/** i pezzi con lo stesso materiale diventano un oggetto solo: un armadio a listelli non pesa come cento mobili */
function mergeByMaterial(meshes: THREE.Mesh[], g: THREE.Group) {
  const by = new Map<THREE.Material, THREE.Mesh[]>();
  for (const m of meshes) by.set(m.material as THREE.Material, [...(by.get(m.material as THREE.Material) ?? []), m]);
  for (const [mat, list] of by) {
    if (list.length === 1) {
      g.add(...list);
      continue;
    }
    const geos = list.map((m) => {
      m.updateMatrix();
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      const c = new THREE.BufferGeometry();
      // il colore per foglia c'è su tutti i pezzi dello stesso materiale o su nessuno
      for (const k of ['position', 'normal', 'uv', 'color']) if (src.attributes[k]) c.setAttribute(k, src.attributes[k]);
      return c.applyMatrix4(m.matrix);
    });
    const merged = mergeGeometries(geos);
    list.forEach((m) => m.geometry.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
}

/** costruisce il modello 3D: gruppo con origine al centro della base, fronte verso +z (come il resto della scena) */
export function buildObject(spec: ModelSpec, dims: Dims, opts: { tint?: string } = {}): THREE.Group {
  return buildFromPieces(buildPieces(spec, dims), spec.mats, opts.tint);
}

/** tappeti: il colore scelto è quello del fondo, il disegno resta del suo */
const PATTERNED = new Set<string>(['lana']);
const BARE = new Set<string>(['ceramica', 'vetro', 'specchio', 'schermo', 'inox']);

export function buildFromPieces(pieces: Piece[], mats: ModelSpec['mats'], color?: string): THREE.Group {
  const g = new THREE.Group();
  const meshes: THREE.Mesh[] = [];
  const insets = renderInsets(pieces);
  for (const [i, p] of pieces.entries()) {
    // il colore scelto va su struttura e frontali, mai sulla ceramica di un lavabo o su vetro e specchi
    const tint = p.tint ?? (color && (p.mat === mats.body || (p.mat === mats.front && !BARE.has(p.mat) && !PATTERNED.has(mats.body))) ? color : undefined);
    const base = materialFor(p.mat, tint);
    const mesh = new THREE.Mesh(geometryFor(p, insets[i]), p.shape === 'leaves' ? leafMaterial(base) : p.open || p.hollow || p.shape === 'sheet' ? twoSided(base) : base);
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
    mesh.castShadow = p.mat !== 'fessura' && p.mat !== 'vetro' && p.mat !== 'velo';
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }
  mergeByMaterial(meshes, g);
  return g;
}

export function disposeObject(o: THREE.Object3D) {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).geometry.dispose();
  });
}
