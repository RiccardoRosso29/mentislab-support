import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { DenoiseMaterial, WebGLPathTracer } from 'three-gpu-pathtracer';

export type PathTraceOpts = {
  /** larghezza dell'immagine in pixel */
  width: number;
  /** campioni per pixel: più sono, meno «grana» */
  samples: number;
  /** tempo massimo: allo scadere si consegna quello che c'è */
  maxMs: number;
  onProgress?: (f: number) => void;
};

/**
 * Render fotorealistico con path tracing: la luce rimbalza tra pavimento, pareti e mobili come nella realtà,
 * quindi ombre morbide, luce riflessa colorata, riflessi veri su vetro e laccati, velo dei tessuti.
 * Gira sulla GPU del telefono o del computer, sulla stessa scena che stai guardando.
 */
export async function pathTrace(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, size: { width: number; height: number }, o: PathTraceOpts): Promise<string> {
  const prevPR = gl.getPixelRatio();
  const prevEnv = scene.environment;
  const prevEnvI = scene.environmentIntensity;

  // quote, selezioni, linee d'aiuto e il finto pavimento per le ombre non vanno nel render
  const hidden: THREE.Object3D[] = [];
  const swapped: { mesh: THREE.Mesh; mat: THREE.Material }[] = [];
  scene.traverse((ob) => {
    const m = (ob as THREE.Mesh).material as THREE.Material | undefined;
    const helper = ob.userData.overlay || (ob as THREE.Line).isLine || (ob as THREE.Sprite).isSprite;
    if (helper && ob.visible) hidden.push(ob);
    // il piano «solo ombre» della vista diventa un vero suolo opaco del colore dello sfondo: ombre morbide vere
    if (m && (m as THREE.ShadowMaterial).isShadowMaterial && ob.visible) {
      const bg = scene.background instanceof THREE.Color ? scene.background : new THREE.Color('#ecebe6');
      swapped.push({ mesh: ob as THREE.Mesh, mat: m });
      (ob as THREE.Mesh).material = new THREE.MeshStandardMaterial({ color: bg.clone().multiplyScalar(0.92), roughness: 1 });
    }
  });
  hidden.forEach((ob) => (ob.visible = false));

  // luce ambiente: la stessa «stanza bianca» della vista, ma come cubo (il path tracer non legge le mappe PMREM)
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const cubeCam = new THREE.CubeCamera(0.1, 100, cubeRT);
  const room = new RoomEnvironment();
  cubeCam.update(gl, room as unknown as THREE.Scene);
  scene.environment = cubeRT.texture;
  scene.environmentIntensity = 0.6;

  const pr = Math.min(o.width, 3200) / size.width;
  gl.setPixelRatio(pr);
  gl.setSize(size.width, size.height, false);

  const pt = new WebGLPathTracer(gl);
  pt.tiles.set(2, 2); // a quadranti: la GPU del telefono non resta bloccata a lungo
  pt.bounces = 6;
  pt.transmissiveBounces = 4;
  pt.filterGlossyFactor = 0.5; // meno «lucciole» sui materiali lucidi
  pt.renderDelay = 0;
  pt.minSamples = 1;
  pt.fadeDuration = 0;
  pt.dynamicLowRes = false;
  pt.rasterizeScene = true;
  const denoise = new FullScreenQuad(new DenoiseMaterial({ blending: THREE.NoBlending, premultipliedAlpha: false }) as unknown as THREE.Material);
  const dm = denoise.material as unknown as { map: THREE.Texture | null; sigma: number; threshold: number; kSigma: number };
  dm.sigma = 2.2;
  dm.threshold = 0.12;
  dm.kSigma = 1;
  pt.renderToCanvasCallback = (target: THREE.WebGLRenderTarget, renderer: THREE.WebGLRenderer) => {
    dm.map = target.texture;
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    denoise.render(renderer);
    renderer.autoClear = ac;
  };

  try {
    pt.setScene(scene, camera);
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const step = () => {
        // più passate per frame sul computer, una sul telefono
        const until = performance.now() + 24;
        do pt.renderSample();
        while (performance.now() < until && pt.samples < o.samples);
        o.onProgress?.(Math.min(1, pt.samples / o.samples));
        if (pt.samples >= o.samples || performance.now() - t0 > o.maxMs) resolve();
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    // ultima passata sul canvas e foto, nello stesso frame
    pt.renderSample();
    return gl.domElement.toDataURL('image/jpeg', 0.93);
  } finally {
    // dispose() della libreria (0.0.23) cerca un campo che non esiste: si libera a mano
    const priv = pt as unknown as { _quad?: FullScreenQuad; _pathTracer?: { dispose(): void }; _lowResPathTracer?: { dispose(): void } };
    priv._quad?.dispose();
    priv._pathTracer?.dispose();
    priv._lowResPathTracer?.dispose();
    denoise.dispose();
    (denoise.material as THREE.Material).dispose();
    cubeRT.dispose();
    scene.environment = prevEnv;
    scene.environmentIntensity = prevEnvI;
    hidden.forEach((ob) => (ob.visible = true));
    for (const sw of swapped) {
      (sw.mesh.material as THREE.Material).dispose();
      sw.mesh.material = sw.mat;
    }
    gl.setPixelRatio(prevPR);
    gl.setSize(size.width, size.height, false);
    gl.render(scene, camera);
  }
}
