import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { DenoiseMaterial, GradientEquirectTexture, WebGLPathTracer } from 'three-gpu-pathtracer';

export type PathTraceOpts = {
  /** pixel totali massimi dell'immagine (il telefono ne regge meno) */
  maxPixels: number;
  /** proporzioni dell'immagine = quelle della vista */
  aspect: number;
  /** campioni per pixel: più sono, meno «grana» */
  samples: number;
  /** tempo massimo: allo scadere si consegna quello che c'è */
  maxMs: number;
  onProgress?: (f: number) => void;
};

/** copia «congelata» della scena: chi la guarda può continuare a modificare mentre il render lavora */
export function snapshotScene(scene: THREE.Scene, camera: THREE.Camera) {
  const snap = scene.clone(true) as THREE.Scene;
  snap.background = scene.background instanceof THREE.Color ? scene.background.clone() : new THREE.Color('#ecebe6');
  snap.environment = null;
  // cielo vero: sfondo e luce del cielo arrivano dalla stessa sfumatura (di giorno azzurro, di sera blu notte)
  const sky = scene.userData.sky;
  if (sky === 'day' || sky === 'night' || sky === true) {
    const night = sky === 'night';
    const tex = new GradientEquirectTexture(256);
    tex.topColor.set(night ? '#0b1430' : '#5fb4ff');
    tex.bottomColor.set(night ? '#2c3a66' : '#f3f8ff');
    tex.exponent = 2;
    tex.update();
    snap.background = tex;
    snap.userData.skyTex = tex;
    snap.userData.night = night;
  }
  const remove: THREE.Object3D[] = [];
  snap.traverse((ob) => {
    const m = (ob as THREE.Mesh).material as THREE.Material | undefined;
    if (ob.userData.overlay || (ob as THREE.Line).isLine || (ob as THREE.Sprite).isSprite) remove.push(ob);
    // il piano «solo ombre» della vista diventa un vero suolo opaco del colore dello sfondo
    else if (m && (m as THREE.ShadowMaterial).isShadowMaterial) {
      (ob as THREE.Mesh).material = new THREE.MeshStandardMaterial({ color: (snap.background as THREE.Color).clone().multiplyScalar(0.92), roughness: 1 });
    }
  });
  remove.forEach((ob) => ob.removeFromParent());
  const cam = camera.clone() as THREE.PerspectiveCamera;
  // fotocamera dentro casa (sotto il soffitto).
  // Di sera il soffitto è pieno da entrambi i lati: la luce delle lampade resta nella stanza e rimbalza sul soffitto.
  // Di giorno lascia passare la luce del cielo dall'alto: fa da «luce di schiarita» come quella che usano i fotografi d'interni,
  // altrimenti con le sole finestre la stanza verrebbe buia.
  snap.updateMatrixWorld(true);
  snap.traverse((ob) => {
    if (!ob.userData.ceiling) return;
    const mesh = ob as THREE.Mesh;
    if (cam.position.y < mesh.getWorldPosition(new THREE.Vector3()).y) {
      snap.userData.inside = true;
      if (snap.userData.night) {
        mesh.material = (mesh.material as THREE.Material).clone();
        (mesh.material as THREE.Material).side = THREE.DoubleSide;
      }
    }
  });
  return { scene: snap, camera: cam };
}

/**
 * Render fotorealistico con path tracing: la luce rimbalza tra pavimento, pareti e mobili come nella realtà.
 * Gira su un motore grafico SEPARATO (canvas fuori schermo), su una copia della scena:
 * la vista 3D resta viva e usabile, e se il telefono esaurisce la memoria grafica muore solo il render.
 * Restituisce un file JPEG.
 */
export async function pathTrace(source: { scene: THREE.Scene; camera: THREE.PerspectiveCamera }, o: PathTraceOpts): Promise<Blob> {
  const W = Math.round(Math.sqrt(o.maxPixels * o.aspect));
  const H = Math.round(W / o.aspect);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
  });
  const gl = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(1);
  gl.setSize(W, H, false);
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.outputColorSpace = THREE.SRGBColorSpace;

  const { scene, camera } = source;
  // dentro casa si espone per l'interno, come fa un fotografo
  gl.toneMappingExposure = scene.userData.inside ? (scene.userData.night ? 1.3 : 1.15) : 1;
  camera.aspect = o.aspect;
  camera.updateProjectionMatrix();

  // luce ambiente: il cielo, se c'è (casa sul prato); altrimenti la «stanza bianca» da studio (laboratorio prodotti)
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  if (scene.userData.skyTex) {
    scene.environment = scene.userData.skyTex as THREE.Texture;
    scene.environmentIntensity = scene.userData.night ? 0.25 : 0.9;
  } else {
    new THREE.CubeCamera(0.1, 100, cubeRT).update(gl, new RoomEnvironment() as unknown as THREE.Scene);
    scene.environment = cubeRT.texture;
    scene.environmentIntensity = 0.6;
  }

  const pt = new WebGLPathTracer(gl);
  const phoneish = o.maxPixels < 1.5e6;
  pt.tiles.set(phoneish ? 3 : 2, phoneish ? 3 : 2); // a riquadri: la GPU non resta bloccata a lungo
  pt.bounces = phoneish ? 4 : 6;
  pt.transmissiveBounces = 3;
  pt.filterGlossyFactor = 0.5;
  pt.renderDelay = 0;
  pt.minSamples = 1;
  pt.fadeDuration = 0;
  pt.dynamicLowRes = false;
  pt.rasterizeScene = false;
  pt.synchronizeRenderSize = true; // la superficie di calcolo prende le misure del canvas (W×H)
  pt.renderScale = 1;
  // ripulitura finale in due passaggi:
  // 1) i punti isolati troppo scuri o troppo chiari (rumore residuo) prendono il valore dei vicini
  // 2) filtro anti-grana che sfuma il rumore ma conserva gli spigoli
  const clean = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  const despeckle = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / H) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D map; uniform vec2 px; varying vec2 vUv;
        float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
        bool bad(vec3 c){ return any(isnan(c)) || any(isinf(c)) || lum(c) <= 0.0; }
        void main(){
          vec3 c = texture2D(map, vUv).rgb;
          vec3 sum = vec3(0.); float k = 0.;
          for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
            if (x == 0 && y == 0) continue;
            vec3 n = texture2D(map, vUv + vec2(float(x), float(y)) * px).rgb;
            if (bad(n)) continue;
            float w = (abs(x) + abs(y) <= 2) ? 1. : .5;
            sum += n * w; k += w;
          }
          vec3 avg = k > 0. ? sum / k : vec3(0.);
          // pixel senza valore (calcolo non riuscito) o «lucciola» isolata: prende il valore dei vicini
          if (bad(c) || lum(c) > lum(avg) * 4. + .05) c = avg;
          gl_FragColor = vec4(c, 1.);
        }`,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const sm = despeckle.material as THREE.ShaderMaterial;
  const denoise = new FullScreenQuad(new DenoiseMaterial({ blending: THREE.NoBlending, premultipliedAlpha: false }) as unknown as THREE.Material);
  const dm = denoise.material as unknown as { map: THREE.Texture | null; sigma: number; threshold: number; kSigma: number };
  dm.sigma = 2.2;
  dm.threshold = 0.12;
  dm.kSigma = 1;
  // durante il calcolo il canvas fuori schermo non lo guarda nessuno: si compone l'immagine solo alla fine
  let final = false;
  pt.renderToCanvasCallback = (target: THREE.WebGLRenderTarget, renderer: THREE.WebGLRenderer) => {
    if (!final) return;
    const prev = renderer.getRenderTarget();
    sm.uniforms.map.value = target.texture;
    renderer.setRenderTarget(clean);
    despeckle.render(renderer);
    renderer.setRenderTarget(prev);
    dm.map = clean.texture;
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    denoise.render(renderer);
    renderer.autoClear = ac;
  };

  try {
    pt.setScene(scene, camera);
    const t0 = performance.now();
    let last = performance.now();
    let lastSamples = 0;
    await new Promise<void>((resolve, reject) => {
      const step = () => {
        if (lost) return reject(new Error('memoria grafica esaurita'));
        // poco lavoro per frame: il telefono resta reattivo mentre si continua a usare l'app
        const until = performance.now() + (phoneish ? 12 : 24);
        do pt.renderSample();
        while (performance.now() < until && pt.samples < o.samples);
        if (pt.samples !== lastSamples) {
          lastSamples = pt.samples;
          last = performance.now();
        } else if (performance.now() - last > 20000) return reject(new Error('il render non avanza'));
        o.onProgress?.(Math.min(0.99, pt.samples / o.samples));
        if (pt.samples >= o.samples || performance.now() - t0 > o.maxMs) resolve();
        else setTimeout(step, 0); // non requestAnimationFrame: continua anche se la scheda non è in primo piano
      };
      step();
    });
    final = true;
    pt.renderSample();
    if (lost) throw new Error('memoria grafica esaurita');
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
    if (!blob || blob.size < 2000) throw new Error('immagine vuota');
    o.onProgress?.(1);
    return blob;
  } finally {
    // dispose() della libreria (0.0.23) cerca un campo che non esiste: si libera a mano
    const priv = pt as unknown as { _quad?: FullScreenQuad; _pathTracer?: { dispose(): void }; _lowResPathTracer?: { dispose(): void } };
    priv._quad?.dispose();
    priv._pathTracer?.dispose();
    priv._lowResPathTracer?.dispose();
    denoise.dispose();
    despeckle.dispose();
    sm.dispose();
    clean.dispose();
    (denoise.material as THREE.Material).dispose();
    cubeRT.dispose();
    (scene.userData.skyTex as THREE.Texture | undefined)?.dispose();
    gl.dispose();
    gl.forceContextLoss();
  }
}
