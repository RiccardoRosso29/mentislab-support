import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildObject, disposeObject } from './three';
import { buildRealistic, loadMeshModel, meshModelNow, meshRuleFor } from './meshModels';
import type { Item } from '../model/types';
import { texturesSettled } from './texlib';
import type { ModelSpec } from './spec';
import type { Dims } from './build';

/**
 * Foto «da catalogo» dei modelli 3D: il mobile su fondo carta, luce da studio e ombra morbida a terra.
 * Un solo motore grafico condiviso, una foto alla volta, poi si chiude (sul telefono la memoria grafica è poca).
 * Le foto restano in memoria per la sessione.
 */
const cache = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();
let gl: THREE.WebGLRenderer | null = null;
let env: THREE.Texture | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;

const SIZE = 320;

function renderer() {
  if (gl) return gl;
  gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(2);
  gl.setSize(SIZE, SIZE, false);
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.05;
  gl.outputColorSpace = THREE.SRGBColorSpace;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.VSMShadowMap;
  const pm = new THREE.PMREMGenerator(gl);
  env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  return gl;
}

function shoot(spec: ModelSpec, dims: Dims, tint?: string, type?: Item['type']): string {
  const r = renderer();
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.75;
  // mobili con un modello realistico (meshModels): la foto è quella del modello adattato alle misure
  const rule = type ? meshRuleFor(type) : null;
  const base = rule ? meshModelNow(rule.id) : null;
  const obj = rule && base ? buildRealistic(base, rule, dims, spec, tint) : buildObject(spec, dims, { tint });
  scene.add(obj);
  const sun = new THREE.DirectionalLight('#fff6ea', 1.6);
  const big = Math.max(dims.w, dims.d, dims.h) / 100;
  sun.position.set(big * 1.2, big * 2.6, big * 1.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 10;
  sun.shadow.blurSamples = 16;
  const sc = sun.shadow.camera as THREE.OrthographicCamera;
  sc.left = sc.bottom = -big * 1.2;
  sc.right = sc.top = big * 1.2;
  sc.far = big * 8;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(big * 6, big * 6), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  // inquadratura di 3/4 dall'alto, come le foto dei cataloghi; il mobile riempie il riquadro
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  const box = new THREE.Box3().setFromObject(obj);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const dir = new THREE.Vector3(0.62, 0.42, 0.95).normalize();
  // distanza giusta perché gli otto spigoli dell'ingombro stiano nel riquadro: una piantana non esce, un tappeto non resta piccolo
  let dist = (sphere.radius / Math.sin(((cam.fov / 2) * Math.PI) / 180)) * 0.92;
  const at = sphere.center.clone();
  const v = new THREE.Vector3();
  for (let turn = 0; turn < 4; turn++) {
    cam.position.copy(at).addScaledVector(dir, dist);
    cam.lookAt(at);
    cam.updateMatrixWorld();
    let [x0, x1, y0, y1] = [9, -9, 9, -9];
    for (let k = 0; k < 8; k++) {
      v.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).project(cam);
      [x0, x1, y0, y1] = [Math.min(x0, v.x), Math.max(x1, v.x), Math.min(y0, v.y), Math.max(y1, v.y)];
    }
    const half = dist * Math.tan(((cam.fov / 2) * Math.PI) / 180);
    at.add(v.set(((x0 + x1) / 2) * half, ((y0 + y1) / 2) * half, 0).applyQuaternion(cam.quaternion));
    dist *= Math.max(x1 - x0, y1 - y0) / 1.86;
  }
  cam.position.copy(at).addScaledVector(dir, dist);
  cam.lookAt(at);
  r.setClearColor(0x000000, 0);
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  disposeObject(obj);
  ground.geometry.dispose();
  (ground.material as THREE.Material).dispose();
  sun.shadow.map?.dispose();
  return url;
}

function closeSoon() {
  clearTimeout(idle);
  idle = setTimeout(() => {
    env?.dispose();
    gl?.dispose();
    gl?.forceContextLoss();
    gl = null;
    env = null;
  }, 4000);
}

export function productShot(key: string, spec: ModelSpec, dims: Dims, opts: { tint?: string; type?: Item['type'] } = {}): Promise<string> {
  const hit = cache.get(key);
  if (hit) return hit;
  const job = queue.then(
    async () => {
      // prima i materiali (fanno partire le texture fotografiche), poi la foto quando sono arrivate
      disposeObject(buildObject(spec, dims, opts));
      const rule = opts.type ? meshRuleFor(opts.type) : null;
      if (rule) await loadMeshModel(rule.id).catch(() => undefined);
      await Promise.race([texturesSettled(), new Promise((r) => setTimeout(r, 4000))]);
    },
  ).then(
    () =>
      new Promise<string>((res, rej) =>
        // una foto per fotogramma: la pagina resta fluida mentre le foto arrivano
        requestAnimationFrame(() => {
          try {
            res(shoot(spec, dims, opts.tint, opts.type));
          } catch (e) {
            rej(e);
          } finally {
            closeSoon();
          }
        }),
      ),
  );
  queue = job.catch(() => undefined);
  cache.set(key, job);
  return job;
}
