import * as THREE from 'three';
import type { Item } from '../model/types';
import type { MaterialKey, ModelSpec } from './spec';
import type { Dims } from './build';
import { MAT_TEX } from './texlib';
import { LOOKS, materialFor } from './three';
import { buildSofaKit } from './sofaKit';

/**
 * Modelli 3D realistici scaricati (Poly Haven, licenza CC0: uso commerciale libero; autori in assets/models/credits.json)
 * che si adattano alle misure del mobile senza sformarsi:
 *
 * - zone: lungo ogni asse il modello è diviso in tratti fissi (gambe, spessore del piano, fianchi, ripiani) e tratti
 *   che si possono allungare (il piano tra le gambe, l'altezza delle gambe). La differenza di misura va tutta nei
 *   tratti allungabili, così gambe e bordi restano uguali. Le zone si calcolano da sole in scripts (bake): un tratto
 *   è fisso se ci passano dettagli piccoli, allungabile se è attraversato solo da superfici lunghe e lisce.
 * - ripetizione: le ante della credenza si contano in base alla larghezza (una ogni ~80 cm, ~50 nell'armadio).
 * - in proporzione: la sedia cresce tutta insieme (al massimo un 12% di differenza tra un asse e l'altro).
 *
 * Le trame non si stirano mai: il modello prende i materiali del nostro catalogo (gli stessi legni e tessuti
 * di tutti gli altri mobili, così lo stile resta coerente) con coordinate in centimetri veri, calcolate dopo
 * l'adattamento. Del modello originale si tengono solo il rilievo (normal map) e le ombre di contatto (AO).
 */

type Zone = [number, number, 0 | 1];
type Group = { node: string; pipe?: boolean; part: 'body' | 'front' | 'detail'; tex: number; v: number; i: number; big: boolean; q0: number[]; q1: number[]; pos: number; nor: number; uv: number; idx: number };
type Meta = { src: string; tex: number; size: [number, number, number]; zones: Zone[][]; groups: Group[]; /** kit a pezzi: ingombro di ogni pezzo */ pieces?: Record<string, { lo: number[]; hi: number[] }>; doors?: { x0: number; x1: number; gap: number; dx0: number; dw: number } };

const METAS = import.meta.glob('../assets/models/*/meta.json', { eager: true, import: 'default' }) as Record<string, Meta>;
const BINS = import.meta.glob('../assets/models/*/mesh.bin', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const JPGS = import.meta.glob('../assets/models/*/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const metaOf = (id: string) => METAS[`../assets/models/${id}/meta.json`];

export type MeshModelId = 'table' | 'chair' | 'cabinet' | 'coffee' | 'armchair' | 'nightstand' | 'stool' | 'pendant' | 'sofa';
type Rule = {
  id: MeshModelId;
  /** kit: pezzi montati secondo la scheda del mobile (vedi sofaKit) */
  mode: 'zones' | 'proportional' | 'kit';
  door?: number;
  roles: Record<Group['part'], 'body' | 'front' | 'detail'>;
  /** parti imbottite: devono restare un tessuto o una pelle (un prodotto in legno non fa un cuscino di legno) */
  soft?: Group['part'];
  /** materiale fisso per una parte (il globo del lampadario è sempre vetro opalino) */
  fixed?: Partial<Record<Group['part'], MaterialKey>>;
};

const SOFT_KEYS = new Set<MaterialKey>(['cuoio', 'similpelle-bianca', 'pelle-cognac', 'pelle-marrone', 'velluto-blu', 'lana', 'spugna', 'materasso', 'biancheria']);
export const isSoft = (k: MaterialKey) => LOOKS[k].tex === 'fabric' || SOFT_KEYS.has(k) || !!MAT_TEX[k]?.bump;

const SAME = { body: 'body', front: 'front', detail: 'detail' } as const;

/** quali mobili usano un modello realistico (gli altri restano col modello costruito da noi) */
const RULES: Partial<Record<Item['type'], Rule>> = {
  'dining-table': { id: 'table', mode: 'zones', roles: { body: 'body', front: 'body', detail: 'body' } },
  desk: { id: 'table', mode: 'zones', roles: { body: 'body', front: 'body', detail: 'body' } },
  'coffee-table': { id: 'coffee', mode: 'zones', roles: SAME },
  armchair: { id: 'armchair', mode: 'proportional', roles: SAME, soft: 'front' },
  nightstand: { id: 'nightstand', mode: 'zones', roles: SAME },
  stool: { id: 'stool', mode: 'zones', roles: SAME },
  pendant: { id: 'pendant', mode: 'zones', roles: SAME, fixed: { front: 'ceramica' } },
  chair: { id: 'chair', mode: 'proportional', roles: { body: 'body', front: 'front', detail: 'body' }, soft: 'front' },
  sideboard: { id: 'cabinet', mode: 'zones', door: 80, roles: SAME },
  'tv-unit': { id: 'cabinet', mode: 'zones', door: 70, roles: SAME },
  // divani nostri (scripts/models/sofa): pezzi componibili
  sofa: { id: 'sofa', mode: 'kit', roles: SAME, soft: 'front' },
  'sofa-chaise': { id: 'sofa', mode: 'kit', roles: SAME, soft: 'front' },
  'sofa-bed': { id: 'sofa', mode: 'kit', roles: SAME, soft: 'front' },
  wardrobe: { id: 'cabinet', mode: 'zones', door: 50, roles: SAME },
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
    im.onload = () => {
      t.image = im;
      t.needsUpdate = true;
      listeners.forEach((f) => f());
    };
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

/** le tre funzioni di adattamento del modello a queste misure (cm) */
export function fitMaps(meta: Meta, rule: Rule, dims: Dims): AxisMap[] {
  const target = [dims.w, dims.h, dims.d];
  if (rule.mode === 'proportional') {
    const s = target.map((t, a) => t / meta.size[a]);
    const mean = Math.cbrt(s[0] * s[1] * s[2]);
    return s.map((k) => {
      const kk = Math.min(mean * 1.12, Math.max(mean * 0.88, k));
      return { f: (x: number) => x * kk, slope: () => kk };
    });
  }
  return [0, 1, 2].map((a) => {
    const lo = a === 1 ? 0 : -meta.size[a] / 2;
    const m = axisMap(meta.zones[a] ?? [], meta.size[a], target[a], lo);
    // centrato (x, z) o appoggiato a terra (y)
    const off = a === 1 ? -m.f(0) : -(m.f(-meta.size[a] / 2) + m.f(meta.size[a] / 2)) / 2;
    return { f: (x: number) => m.f(x) + off, slope: m.slope };
  });
}

/** materiale di una parte del modello: quello del mobile per il suo ruolo, con le eccezioni della regola */
export function partMaterial(rule: Rule, part: Group['part'], mats: ModelSpec['mats']): MaterialKey {
  const role = rule.roles[part];
  const key = (role === 'front' ? mats.front : role === 'detail' ? mats.detail : undefined) ?? mats.body;
  if (rule.fixed?.[part]) return rule.fixed[part]!;
  if (rule.soft === part && !isSoft(key)) return [mats.front, mats.body].find((k): k is MaterialKey => !!k && isSoft(k)) ?? 'tessuto-grigio-chiaro';
  return key;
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

const M = 0.01;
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
  if (rule.mode === 'kit' && spec.family === 'sofa') return buildSofaKit(base, spec, dims, tint);
  return buildMeshObject(base, rule, dims, spec.mats, tint, spec.modules, spec.plainDoors);
}

/**
 * Costruisce il modello adattato: gruppo con origine al centro della base e fronte verso +z (come buildObject).
 * `mats` sono i materiali del mobile (dal catalogo o dal prodotto abbinato), `tint` il colore della variante.
 */
export function buildMeshObject(base: Base, rule: Rule, dims: Dims, mats: ModelSpec['mats'], tint?: string, modules?: number, plain = false): THREE.Group {
  const { meta } = base;
  const [fx, fy, fz] = fitMaps(meta, rule, dims);
  const g = new THREE.Group();
  // ante: quante ne servono per questa larghezza, tutte uguali (ripetute dall'anta di sinistra)
  let doors: { x0: number; w: number; sx: number }[] = [{ x0: 0, w: 0, sx: 1 }];
  if (meta.doors) {
    const d = meta.doors;
    const X0 = fx.f(d.x0);
    const X1 = fx.f(d.x1);
    const n = modules ?? Math.max(1, Math.round((X1 - X0) / (rule.door ?? 80)));
    const w = (X1 - X0 - (n - 1) * d.gap) / n;
    doors = Array.from({ length: n }, (_, k) => ({ x0: X0 + k * (w + d.gap), w, sx: w / d.dw }));
  }
  if (meta.doors) {
    // pannello dell'anta: dietro i listelli (non si vede l'interno) oppure, con le ante lisce, al loro posto
    const parts = base.parts.filter((p) => p.g.node === 'door');
    const y0 = Math.min(...parts.map((p) => fy.f(p.g.q0[1])));
    const y1 = Math.max(...parts.map((p) => fy.f(p.g.q1[1])));
    const zb = Math.min(...parts.map((p) => fz.f(p.g.q0[2])));
    const zf = Math.max(...parts.map((p) => fz.f(p.g.q1[2])));
    const z1 = plain ? zf - 0.6 : zb + (zf - zb) * 0.35;
    const key = partMaterial(rule, 'front', mats);
    const rep = MAT_TEX[key]?.cm ?? 100;
    for (const dr of doors) {
      const W = dr.w + (plain ? 0 : meta.doors.gap);
      const geo = new THREE.BoxGeometry(W * M, (y1 - y0) * M, 1 * M);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      // venatura in verticale, in centimetri veri
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getY(i) * (y1 - y0)) / rep, (dr.x0 + uv.getX(i) * W) / rep);
      const mesh = new THREE.Mesh(geo, materialFor(key, tint && (key === mats.body || key === mats.front) ? tint : undefined));
      mesh.position.set((dr.x0 + dr.w / 2) * M, ((y0 + y1) / 2) * M, (z1 - 0.5) * M);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      if (plain) {
        // maniglia a barra vicino al bordo di apertura
        const H = Math.min(32, (y1 - y0) * 0.35);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2 * M, H * M, 1.6 * M), materialFor(mats.detail ?? 'metallo-nero'));
        bar.position.set((dr.x0 + dr.w - 4) * M, ((y0 + y1) / 2) * M, (zf + 0.2) * M);
        bar.castShadow = true;
        g.add(bar);
      }
    }
  }
  for (const p of base.parts) {
    const door = p.g.node === 'door';
    if (plain && door) continue;
    // tutta l'anta (cornice e listelli) è del materiale dei frontali
    const part = door ? 'front' : p.g.part;
    const role = rule.roles[part];
    const key = partMaterial(rule, part, mats);
    const useTint = tint && (role === 'body' || role === 'front') && (key === mats.body || key === mats.front) ? tint : undefined;
    const look = LOOKS[key];
    const rep = MAT_TEX[key]?.cm ?? (look.tex === 'fabric' ? 25 : look.tex ? 120 : 100);
    const copies = p.g.node === 'door' ? doors : [null];
    for (const dr of copies) {
      const n = p.g.v;
      const pos = new Float32Array(n * 3);
      const nor = new Float32Array(n * 3);
      const uv = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const x = p.pos[i * 3];
        const y = p.pos[i * 3 + 1];
        const z = p.pos[i * 3 + 2];
        const X = dr && meta.doors ? dr.x0 + (x - meta.doors.dx0) * dr.sx : fx.f(x);
        const sx = dr ? dr.sx : fx.slope(x);
        const Y = fy.f(y);
        const Z = fz.f(z);
        pos[i * 3] = X * M;
        pos[i * 3 + 1] = Y * M;
        pos[i * 3 + 2] = Z * M;
        // normale di una superficie allungata: si divide per l'allungamento dell'asse
        let nx = p.nor[i * 3] / sx;
        let ny = p.nor[i * 3 + 1] / fy.slope(y);
        let nz = p.nor[i * 3 + 2] / fz.slope(z);
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        nor[i * 3] = nx;
        nor[i * 3 + 1] = ny;
        nor[i * 3 + 2] = nz;
        // trama del nostro materiale proiettata dalla direzione dominante, in centimetri veri: non si stira mai
        const ax = Math.abs(nx);
        const ay = Math.abs(ny);
        const az = Math.abs(nz);
        const [u, v] = ay >= ax && ay >= az ? [X, Z] : ax >= az ? [Z, Y] : [X, Y];
        uv[i * 2] = u / rep;
        uv[i * 2 + 1] = v / rep;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('uv1', new THREE.BufferAttribute(p.uv1, 2));
      geo.setIndex(new THREE.BufferAttribute(p.idx, 1));
      const mesh = new THREE.Mesh(geo, modelMaterial(key, useTint, base, rule.id, p.g.tex ?? 0));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.meshModel = true;
      g.add(mesh);
    }
  }
  return g;
}
