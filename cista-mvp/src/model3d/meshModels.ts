import * as THREE from 'three';
import type { Item } from '../model/types';
import type { MaterialKey, ModelSpec } from './spec';
import type { Dims } from './build';
import { MAT_TEX, waitTexture } from './texlib';
import { buildBedKit } from './bedKit';
import { buildObject, LOOKS, materialFor } from './three';
import { buildSofaKit } from './sofaKit';
import { buildSeatKit } from './seatKit';

/**
 * Modelli 3D nostri a pezzi componibili (scripts/models): imbottiti e biancheria con il tessuto simulato.
 * Ogni pezzo si porta alle misure del mobile tenendo uguali i bordi e allungando solo il tratto liscio in mezzo
 * (sofaKit, bedKit). I materiali sono quelli del catalogo, con la trama in centimetri veri; dal modello vengono
 * il rilievo delle pieghe e le ombre di contatto. Gli altri mobili sono costruiti da build.ts.
 */

type Zone = [number, number, 0 | 1];
type Group = { node: string; pipe?: boolean; part: 'body' | 'front' | 'detail'; tex: number; v: number; i: number; big: boolean; q0: number[]; q1: number[]; pos: number; nor: number; uv: number; idx: number };
type Meta = { src: string; tex: number; size: [number, number, number]; zones: Zone[][]; groups: Group[]; /** kit a pezzi: ingombro di ogni pezzo */ pieces?: Record<string, { lo: number[]; hi: number[] }> };

const METAS = import.meta.glob('../assets/models/*/meta.json', { eager: true, import: 'default' }) as Record<string, Meta>;
const BINS = import.meta.glob('../assets/models/*/mesh.bin', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const JPGS = import.meta.glob('../assets/models/*/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const metaOf = (id: string) => METAS[`../assets/models/${id}/meta.json`];

export type MeshModelId = 'sofa' | 'bed' | 'seat';
type Rule = {
  id: MeshModelId;
};

const SOFT_KEYS = new Set<MaterialKey>(['cuoio', 'similpelle-bianca', 'pelle-cognac', 'pelle-marrone', 'velluto-blu', 'lana', 'spugna', 'materasso', 'biancheria']);
export const isSoft = (k: MaterialKey) => LOOKS[k].tex === 'fabric' || SOFT_KEYS.has(k) || !!MAT_TEX[k]?.bump;

/** quali mobili usano un modello realistico (gli altri li costruisce build.ts) */
const RULES: Partial<Record<Item['type'], Rule>> = {
  // divani nostri (scripts/models/sofa): pezzi componibili
  sofa: { id: 'sofa' },
  'sofa-chaise': { id: 'sofa' },
  'sofa-bed': { id: 'sofa' },
  bed: { id: 'bed' },
  'bed-single': { id: 'bed' },
  armchair: { id: 'sofa' },
  ...Object.fromEntries((['chair', 'stool', 'bench', 'dining-bench', 'pouf', 'office-chair', 'piano', 'vanity-table', 'crib', 'out-chair', 'out-sofa', 'out-armchair', 'sunbed', 'hanging-chair', 'hammock', 'daybed', 'garden-bench', 'basket', 'storage-box'] as Item['type'][]).map((t) => [t, { id: 'seat' as const }])),
};

export function meshRuleFor(type: Item['type']): Rule | null {
  const r = RULES[type];
  return r && metaOf(r.id) ? r : null;
}

// ---------- geometria di base (caricata una volta per modello) ----------

export type Base = { meta: Meta; parts: { g: Group; pos: Float32Array; nor: Float32Array; uv1: Float32Array; idx: Uint16Array | Uint32Array }[]; nor: THREE.Texture[]; arm: THREE.Texture[]; /** ombre con i pezzi vicini accostati */ ctx: (THREE.Texture | null)[] };
const bases = new Map<MeshModelId, Promise<Base>>();
const ready = new Map<MeshModelId, Base>();

function decode(meta: Meta, buf: ArrayBuffer): Base['parts'] {
  return meta.groups.map((g) => {
    const q = new Uint16Array(buf, g.pos, g.v * 3);
    const pos = new Float32Array(g.v * 3);
    for (let i = 0; i < g.v; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = g.q0[a] + (q[i * 3 + a] / 65535) * (g.q1[a] - g.q0[a]);
    const n8 = new Int8Array(buf, g.nor, g.v * 4);
    const nor = new Float32Array(g.v * 3);
    for (let i = 0; i < g.v; i++) for (let a = 0; a < 3; a++) nor[i * 3 + a] = n8[i * 4 + a] / 127;
    const u16 = new Uint16Array(buf, g.uv, g.v * 2);
    const uv1 = new Float32Array(g.v * 2);
    for (let i = 0; i < g.v * 2; i++) uv1[i] = u16[i] / 65535;
    const idx = g.big ? new Uint32Array(buf.slice(g.idx, g.idx + g.i * 4)) : new Uint16Array(buf.slice(g.idx, g.idx + g.i * 2));
    return { g, pos, nor, uv1, idx };
  });
}

function tex(url: string | undefined, srgb: boolean) {
  const t = new THREE.Texture();
  if (url && typeof Image !== 'undefined') {
    const im = new Image();
    waitTexture(
      new Promise<void>((done) => {
        im.onload = () => {
          t.image = im;
          t.needsUpdate = true;
          done();
          listeners.forEach((f) => f());
        };
        im.onerror = () => done();
      }),
    );
    im.src = url;
  }
  t.channel = 1;
  t.flipY = false;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const listeners = new Set<() => void>();
/** avvisa quando un modello (o una sua texture) è pronto: la vista si ridisegna */
export function onMeshModelReady(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

/** modello pronto dai byte di mesh.bin (usato anche dai test, che leggono il file dal disco) */
export function baseFromBuffer(id: MeshModelId, buf: ArrayBuffer): Base {
  const meta = metaOf(id);
  const k = Array.from({ length: meta.tex ?? 1 }, (_, i) => i);
  return { meta, parts: decode(meta, buf), nor: k.map((i) => tex(JPGS[`../assets/models/${id}/nor${i}.jpg`], false)), arm: k.map((i) => tex(JPGS[`../assets/models/${id}/arm${i}.jpg`], false)), ctx: k.map((i) => (JPGS[`../assets/models/${id}/ctx${i}.jpg`] ? tex(JPGS[`../assets/models/${id}/ctx${i}.jpg`], false) : null)) };
}

/** byte del file: nell'anteprima a file unico è incorporato nella pagina (data:), e lì si decodifica senza rete */
async function bytes(url: string): Promise<ArrayBuffer> {
  if (url.startsWith('data:')) {
    const bin = atob(url.slice(url.indexOf(',') + 1));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }
  return (await fetch(url)).arrayBuffer();
}

export function loadMeshModel(id: MeshModelId): Promise<Base> {
  let p = bases.get(id);
  if (!p) {
    p = bytes(BINS[`../assets/models/${id}/mesh.bin`])
      .then((buf) => {
        const b = baseFromBuffer(id, buf);
        ready.set(id, b);
        listeners.forEach((f) => f());
        return b;
      });
    bases.set(id, p);
  }
  return p;
}

/** il modello già caricato (o null: intanto si mostra quello parametrico, e si avvia il caricamento) */
export function meshModelNow(id: MeshModelId): Base | null {
  const b = ready.get(id);
  if (!b) void loadMeshModel(id).catch(() => undefined);
  return b ?? null;
}

// ---------- adattamento alle misure ----------

/** funzione a tratti lungo un asse: i tratti fissi restano uguali, quelli allungabili prendono la differenza */
export type AxisMap = { f: (x: number) => number; slope: (x: number) => number };

export function axisMap(zones: Zone[], size: number, target: number, lo: number): AxisMap {
  const uniform = (k: number): AxisMap => ({ f: (x) => lo * k + (x - lo) * k, slope: () => k });
  if (!zones.length) return uniform(target / size);
  const fixed = zones.reduce((s, [a, b, st]) => s + (st ? 0 : b - a), 0);
  const stretch = zones.reduce((s, [a, b, st]) => s + (st ? b - a : 0), 0);
  let k = (target - fixed) / stretch;
  // troppo piccolo anche togliendo tutto il tratto allungabile: si accorcia anche il resto, in proporzione
  let kf = 1;
  const minK = 0.25;
  if (k < minK) {
    kf = (target - stretch * minK) / fixed;
    k = minK;
  }
  const a0 = zones[0][0];
  const starts: number[] = [];
  let acc = a0 * (target / size);
  for (const [a, b, st] of zones) {
    starts.push(acc);
    acc += (b - a) * (st ? k : kf);
  }
  const find = (x: number) => {
    for (let i = 0; i < zones.length; i++) if (x <= zones[i][1] + 1e-6) return i;
    return zones.length - 1;
  };
  return {
    f: (x) => {
      if (x < a0) return starts[0] + (x - a0) * kf;
      const i = find(x);
      const [a, , st] = zones[i];
      return starts[i] + (x - a) * (st ? k : kf);
    },
    slope: (x) => (zones[find(x)][2] ? k : kf),
  };
}

/** somma al rilievo del modello (pieghe, cuciture) quello fine del nostro materiale (trama, venature) */
function addWeave(m: THREE.MeshStandardMaterial, weave: THREE.Texture, k: number) {
  m.userData.weave = weave;
  m.userData.weaveScale = k;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.weaveMap = { value: weave };
    sh.uniforms.weaveScale = { value: k };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normalmap_pars_fragment>', '#include <normalmap_pars_fragment>\nuniform sampler2D weaveMap;\nuniform float weaveScale;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
#if defined( USE_NORMALMAP_TANGENTSPACE ) && defined( USE_MAP )
  vec3 weaveN = texture2D( weaveMap, vMapUv ).xyz;
  if ( weaveN.z > 0.1 ) { // finché la texture non è caricata è nera
    weaveN = weaveN * 2.0 - 1.0;
    weaveN.xy *= weaveScale;
    normal = normalize( getTangentFrame( - vViewPosition, normal, vMapUv ) * weaveN );
  }
#endif`,
      );
  };
  m.customProgramCacheKey = () => 'mesh-model-weave';
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function modelMaterial(key: MaterialKey, tint: string | undefined, base: Base, id: MeshModelId, t: number, near = false) {
  const ck = `${id}|${t}|${near && base.ctx[t] ? 'n' : ''}|${key}|${tint ?? ''}`;
  let m = matCache.get(ck);
  if (!m) {
    m = materialFor(key, tint).clone();
    // rilievo e ombre di contatto del modello vero (secondo set di coordinate), colore e ruvidezza dal nostro materiale
    const weave = m.normalMap;
    const k = m.normalScale.x;
    m.normalMap = base.nor[t] ?? null;
    // y invertita: le texture sono in convenzione glTF (v verso il basso) e la tangente è ricavata dalle coordinate
    m.normalScale = new THREE.Vector2(1, -1);
    if (weave) addWeave(m, weave, k);
    m.aoMap = (near && base.ctx[t]) || (base.arm[t] ?? null);
    m.aoMapIntensity = 1;
    matCache.set(ck, m);
  }
  return m;
}

/** il mobile realistico secondo la sua scheda: montato a pezzi (divani) o adattato alle misure (gli altri) */
export function buildRealistic(base: Base, rule: Rule, dims: Dims, spec: ModelSpec, tint?: string): THREE.Group {
  if (rule.id === 'bed' && spec.family === 'bed-frame') return buildBedKit(base, spec, dims, tint);
  if (rule.id === 'seat') return buildSeatKit(base, spec, dims, tint);
  if (spec.family === 'sofa') return buildSofaKit(base, spec, dims, tint);
  return buildObject(spec, dims, { tint });
}

