import * as THREE from 'three';
import type { MaterialKey } from './spec';

/**
 * Texture fotografiche PBR (colore, rilievo, ruvidezza) da Poly Haven, licenza CC0: si possono usare
 * liberamente anche in un prodotto commerciale, senza obbligo di citazione (gli autori sono comunque
 * elencati in assets/tex/credits.json).
 *
 * I materiali nascono subito con la trama disegnata al volo; appena l'immagine vera è scaricata
 * la stessa texture cambia immagine, così non serve ricostruire nulla e la vista si aggiorna da sola.
 */
const URLS = import.meta.glob('../assets/tex/*/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urlOf = (id: string, map: 'col' | 'nor' | 'arm') => URLS[`../assets/tex/${id}/${map}.jpg`];

export type TexSpec = {
  /** cartella in assets/tex */
  id: string;
  /** lato reale dell'immagine, in cm */
  cm: number;
  /** color: si usano i colori della foto; tint: la foto diventa una trama neutra colorata col colore scelto */
  mode: 'color' | 'tint';
  /** moltiplicatore della luminosità (solo «color») */
  mul?: number;
  /** quanto conta il rilievo */
  bump?: number;
  /** «tint» con un colore fisso già nella texture (pavimenti, pareti: lo stesso legno in due tinte) */
  color?: string;
};

export const MAT_TEX: Partial<Record<MaterialKey, TexSpec>> = {
  'rovere-chiaro': { id: 'white_oak_veneer', cm: 50, mode: 'color', mul: 1.05 },
  'rovere-sonoma': { id: 'oak_veneer_01', cm: 120, mode: 'color' },
  noce: { id: 'walnut_veneer', cm: 120, mode: 'color', mul: 0.8 },
  'marrone-nero': { id: 'smoked_walnut_veneer', cm: 100, mode: 'color', mul: 0.35 },
  teak: { id: 'teak_veneer', cm: 100, mode: 'color', mul: 0.9 },
  'legno-grigio': { id: 'washed_grey_oak_veneer', cm: 100, mode: 'tint' },
  'mordente-bianco': { id: 'white_maple_veneer', cm: 100, mode: 'tint' },
  'tessuto-grigio-scuro': { id: 'hessian_230', cm: 27, mode: 'tint', bump: 1 },
  'tessuto-grigio-chiaro': { id: 'rough_linen', cm: 27, mode: 'tint', bump: 1 },
  'tessuto-beige': { id: 'rough_linen', cm: 27, mode: 'tint', bump: 1 },
  'tessuto-verde': { id: 'rough_linen', cm: 27, mode: 'tint', bump: 1 },
  'tessuto-esterno': { id: 'rough_linen', cm: 27, mode: 'tint', bump: 1 },
  materasso: { id: 'waffle_pique_cotton', cm: 28, mode: 'tint' },
  biancheria: { id: 'stretch_poplin', cm: 29, mode: 'tint' },
  lana: { id: 'poly_wool_herringbone', cm: 27, mode: 'tint', bump: 1.2 },
  'velluto-blu': { id: 'velour_velvet', cm: 28, mode: 'tint' },
  cuoio: { id: 'brown_leather', cm: 40, mode: 'tint' },
  'similpelle-bianca': { id: 'leather_white', cm: 30, mode: 'tint' },
  cemento: { id: 'concrete_floor_01', cm: 200, mode: 'tint' },
  terracotta: { id: 'clay_plaster', cm: 100, mode: 'tint' },
  rattan: { id: 'tatami_mat', cm: 60, mode: 'tint', bump: 1.2 },
  boucle: { id: 'curly_teddy_natural', cm: 34, mode: 'tint', bump: 1.4 },
  'velluto-coste': { id: 'ribbed_corduroy', cm: 27, mode: 'tint', bump: 1.3 },
  jacquard: { id: 'quatrefoil_jacquard_fabric', cm: 28, mode: 'tint', bump: 1 },
  'pelle-cognac': { id: 'fabric_leather_02', cm: 50, mode: 'color' },
  'pelle-marrone': { id: 'fabric_leather_01', cm: 40, mode: 'color', mul: 0.8 },
  spugna: { id: 'terry_cloth', cm: 37, mode: 'tint', bump: 1.2 },
  frassino: { id: 'ash_veneer', cm: 100, mode: 'color' },
  ciliegio: { id: 'cherry_veneer', cm: 100, mode: 'color', mul: 0.85 },
  'rovere-nero': { id: 'black_oak_veneer', cm: 100, mode: 'tint' },
  bambu: { id: 'bamboo_veneer', cm: 100, mode: 'color' },
  marmo: { id: 'marble_01', cm: 150, mode: 'color', mul: 1.1 },
};

/** pavimenti fotografici: lato reale in cm (al posto della ripetizione dei pavimenti disegnati) */
/** foto del materiale per i campioni di scelta (null: solo colore) */
export const swatchOf = (k: MaterialKey) => {
  const t = MAT_TEX[k];
  const url = t && urlOf(t.id, 'col');
  return url ? { url, tint: t.mode === 'tint' } : null;
};

export const FLOOR_TEX: Record<string, TexSpec> = {
  parquet: { id: 'wood_floor', cm: 170, mode: 'color' },
  'oak-grey': { id: 'laminate_floor_02', cm: 170, mode: 'color' },
  herringbone: { id: 'herringbone_parquet', cm: 340, mode: 'color' },
  travertine: { id: 'marble_01', cm: 150, mode: 'color', mul: 1.08 },
  'tiles-warm': { id: 'terracotta_floor_tiles', cm: 208, mode: 'color', mul: 1.25 },
  gravel: { id: 'gravel_floor_02', cm: 200, mode: 'color' },
  'oak-light': { id: 'wood_floor', cm: 170, mode: 'tint', color: '#e2cfb2' },
  'parquet-dark': { id: 'wood_floor', cm: 170, mode: 'tint', color: '#7a5236' },
  'wood-tiles': { id: 'dark_wooden_planks', cm: 200, mode: 'color', mul: 1.25 },
  gres: { id: 'granite_tile', cm: 360, mode: 'tint', color: '#bdb8b0' },
  'tiles-black': { id: 'granite_tile', cm: 360, mode: 'color', mul: 0.75 },
  slate: { id: 'patterned_slate_tiles', cm: 220, mode: 'color' },
  marble: { id: 'marble_01', cm: 150, mode: 'tint', color: '#efeeea' },
  terrazzo: { id: 'terrazzo_tiles', cm: 200, mode: 'tint', color: '#ddd6ca' },
  cementine: { id: 'marble_mosaic_tiles', cm: 160, mode: 'color', mul: 1.1 },
  concrete: { id: 'concrete_floor_01', cm: 200, mode: 'tint', color: '#cdcac4' },
  carpet: { id: 'terry_cloth', cm: 37, mode: 'tint', color: '#b9ae9d' },
  decking: { id: 'wood_floor_deck', cm: 180, mode: 'color' },
  'outdoor-tiles': { id: 'large_grey_tiles', cm: 300, mode: 'color' },
  'tiles-light': { id: 'square_tiles', cm: 240, mode: 'tint', color: '#f1eee8' },
};

/** finiture delle pareti fotografiche (lato reale in cm); «tint» si colora col colore scelto per la parete */
export const WALL_TEX: Partial<Record<string, TexSpec>> = {
  brick: { id: 'red_brick_03', cm: 100, mode: 'color' },
  subway: { id: 'long_white_tiles', cm: 127, mode: 'color' },
  stone: { id: 'large_grey_tiles', cm: 150, mode: 'tint' },
  'wood-slats': { id: 'wood_plank_wall', cm: 100, mode: 'color', mul: 1.4 },
  concrete: { id: 'white_plaster_02', cm: 100, mode: 'tint' },
};

const listeners = new Set<() => void>();
/** avvisa (per esempio la vista 3D, che disegna solo su richiesta) quando arriva una texture */
export function onTexLoad(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}
const pending = new Set<Promise<unknown>>();
/** anche le ombre e i rilievi dei modelli a pezzi contano come texture in arrivo */
export function waitTexture(p: Promise<unknown>) {
  pending.add(p);
  void p.finally(() => pending.delete(p));
}
/** si risolve quando tutte le texture richieste finora sono arrivate (per le foto dei mobili e i render) */
export function texturesSettled(): Promise<void> {
  return Promise.all([...pending]).then(() => undefined);
}

const imgCache = new Map<string, Promise<HTMLImageElement>>();
function image(url: string): Promise<HTMLImageElement> {
  let p = imgCache.get(url);
  if (!p) {
    p = new Promise((res, rej) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = url;
    });
    imgCache.set(url, p);
  }
  return p;
}

/** foto → trama neutra: stessa grana e stesse ombre, luminosità media fissa, pronta per essere colorata */
const neutralCache = new Map<string, HTMLCanvasElement>();
function neutral(im: HTMLImageElement, key: string, color?: string): HTMLCanvasElement {
  const hit = neutralCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const px = d.data;
  let sum = 0;
  const L = new Float32Array(px.length / 4);
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    L[j] = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    sum += L[j];
  }
  const mean = sum / L.length || 1;
  // colore fisso (#rrggbb, sRGB come lo vede chi lo sceglie) che moltiplica la trama neutra, di luminosità media 0,9
  const k = color ? [1, 3, 5].map((o) => parseInt(color.slice(o, o + 2), 16) / 255 / 0.9) : [1, 1, 1];
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    // contrasto un po' ridotto: la foto resta riconoscibile ma il colore scelto domina
    const v = Math.max(0, Math.min(255, 255 * (0.9 + 0.75 * (L[j] / mean - 1))));
    px[i] = Math.min(255, v * k[0]);
    px[i + 1] = Math.min(255, v * k[1]);
    px[i + 2] = Math.min(255, v * k[2]);
  }
  g.putImageData(d, 0, 0);
  neutralCache.set(key, c);
  return c;
}

/** «colore» con la luminosità corretta (es. noce più scuro della foto) */
function scaled(im: HTMLImageElement, mul: number, key: string): HTMLCanvasElement | HTMLImageElement {
  if (mul === 1) return im;
  const hit = neutralCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) for (let k = 0; k < 3; k++) d.data[i + k] = Math.min(255, d.data[i + k] * mul);
  g.putImageData(d, 0, 0);
  neutralCache.set(key, c);
  return c;
}

function flat(color: string, srgb: boolean): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.fillRect(0, 0, 4, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export type PbrMaps = { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture; ready: Promise<void> };

/**
 * Tre texture subito utilizzabili (segnaposto) che diventano le foto vere appena caricate.
 * `placeholder` è la trama disegnata da mostrare intanto (null = tinta unita).
 * Con `tint` la foto si colora (tessuti nel colore scelto, legno tinto).
 */
export function pbrMaps(spec: TexSpec, placeholder: THREE.Texture | null, tint?: string): PbrMaps | null {
  if (typeof document === 'undefined') return null;
  const col = urlOf(spec.id, 'col');
  const nor = urlOf(spec.id, 'nor');
  const arm = urlOf(spec.id, 'arm');
  if (!col || !nor || !arm) return null;
  // texture nuova (non un clone: il clone condividerebbe l'immagine con la trama disegnata, che altri materiali usano)
  const map = placeholder ? new THREE.Texture(placeholder.image) : flat('#ffffff', true);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  const normalMap = flat('#8080ff', false);
  const roughnessMap = flat('#ffffff', false);
  const neutralMode = spec.mode === 'tint' || !!tint;
  const ready = Promise.all([image(col), image(nor), image(arm)]).then(
    ([c, n, a]) => {
      map.image = neutralMode ? neutral(c, `${spec.id}|${spec.color ?? ''}`, spec.color) : scaled(c, spec.mul ?? 1, `${spec.id}*${spec.mul}`);
      normalMap.image = n;
      roughnessMap.image = a;
      // la foto ha un'altra misura del segnaposto: si libera la texture già caricata sulla scheda grafica,
      // altrimenti la foto finisce scritta nello spazio vecchio e restano pezzi del segnaposto (a chiazze)
      for (const t of [map, normalMap, roughnessMap]) {
        t.dispose();
        t.needsUpdate = true;
      }
      listeners.forEach((f) => f());
    },
    () => undefined,
  );
  pending.add(ready);
  ready.finally(() => pending.delete(ready));
  return { map, normalMap, roughnessMap, ready };
}
