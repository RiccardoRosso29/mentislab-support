import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { GradientEquirectTexture, WebGLPathTracer } from 'three-gpu-pathtracer';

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
  /** per annullare il render in corso */
  signal?: AbortSignal;
  /** solo per i confronti: false = senza filtro anti-grana */
  denoise?: boolean;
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
    tex.topColor.set(night ? '#0b1430' : '#7fb6e2');
    tex.bottomColor.set(night ? '#2c3a66' : '#f4f6f4');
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
  const roofs: THREE.Object3D[] = [];
  snap.traverse((ob) => {
    if (!ob.userData.ceiling) return;
    const mesh = ob as THREE.Mesh;
    // vista da fuori (dall'alto): a schermo il soffitto si vede solo da sotto, il path tracer invece lo vedrebbe
    // anche da sopra e coprirebbe le stanze come un tetto. Nel render da fuori il soffitto non c'è, come a schermo.
    if (cam.position.y >= mesh.getWorldPosition(new THREE.Vector3()).y) roofs.push(ob);
    else {
      snap.userData.inside = true;
      if (snap.userData.night) {
        mesh.material = (mesh.material as THREE.Material).clone();
        (mesh.material as THREE.Material).side = THREE.DoubleSide;
      }
    }
  });
  roofs.forEach((ob) => ob.removeFromParent());
  // mesh con più materiali (es. muri con la sommità scura): il path tracer li confonde con gli altri materiali
  // della scena, quindi si dividono in una mesh per materiale
  const multi: THREE.Mesh[] = [];
  snap.traverse((ob) => (ob as THREE.Mesh).isMesh && Array.isArray((ob as THREE.Mesh).material) && multi.push(ob as THREE.Mesh));
  for (const mesh of multi) {
    const mats = mesh.material as THREE.Material[];
    const geo = mesh.geometry;
    const index = geo.index;
    for (const g of geo.groups) {
      const sub = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(geo.attributes)) sub.setAttribute(k, a);
      if (index) sub.setIndex(new THREE.BufferAttribute((index.array as Uint16Array | Uint32Array).slice(g.start, g.start + g.count), 1));
      else sub.setDrawRange(g.start, g.count);
      const part = new THREE.Mesh(sub, mats[g.materialIndex ?? 0]);
      part.castShadow = mesh.castShadow;
      part.receiveShadow = mesh.receiveShadow;
      part.position.copy(mesh.position);
      part.quaternion.copy(mesh.quaternion);
      part.scale.copy(mesh.scale);
      mesh.parent?.add(part);
    }
    mesh.removeFromParent();
  }
  snap.updateMatrixWorld(true);
  // anche ciò che a schermo è nascosto resta fuori dal render
  const hiddenObs: THREE.Object3D[] = [];
  snap.traverse((ob) => !ob.visible && hiddenObs.push(ob));
  hiddenObs.forEach((ob) => ob.removeFromParent());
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
  pt.tiles.set(phoneish ? 3 : 2, phoneish ? 3 : 2);
  if ((window as unknown as { __ptTiles1?: boolean }).__ptTiles1) pt.tiles.set(1, 1); // a riquadri: la GPU non resta bloccata a lungo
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
  // ripulitura finale guidata dalla geometria (come i denoiser dei motori di rendering):
  // la scena si «fotografa» anche senza luce, una volta con normali e distanze e una con i colori dei materiali.
  // Il filtro sfuma la grana solo tra pixel della stessa superficie, e la trama dei materiali si rimette alla fine,
  // così spigoli, venature e tessuti restano nitidi.
  const den = makeDenoiser(gl, W, H);
  den.captureGuides(scene, camera);
  let final = false;
  pt.renderToCanvasCallback = (target: THREE.WebGLRenderTarget, renderer: THREE.WebGLRenderer) => {
    if (!final) return;
    den.run(renderer, target.texture, o.denoise !== false);
  };

  try {
    pt.setScene(scene, camera);
    const t0 = performance.now();
    let last = performance.now();
    let lastSamples = 0;
    const ctx = gl.getContext() as WebGL2RenderingContext;
    await new Promise<void>((resolve, reject) => {
      // un pezzo di calcolo alla volta, e il successivo solo quando la GPU l'ha finito:
      // la GPU non si ingolfa e l'app (pianta, 3D, menu) continua a disegnarsi fluida mentre il render lavora.
      const step = () => {
        if (o.signal?.aborted) return reject(new DOMException('render annullato', 'AbortError'));
        if (lost) return reject(new Error('memoria grafica esaurita'));
        const t = performance.now();
        pt.renderSample();
        const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        ctx.flush();
        const wait = () => {
          if (o.signal?.aborted) {
            if (sync) ctx.deleteSync(sync);
            return reject(new DOMException('render annullato', 'AbortError'));
          }
          const st = sync ? ctx.clientWaitSync(sync, 0, 0) : ctx.ALREADY_SIGNALED;
          if (st === ctx.TIMEOUT_EXPIRED) return void setTimeout(wait, 2);
          if (sync) ctx.deleteSync(sync);
          if (st === ctx.WAIT_FAILED || lost) return reject(new Error('memoria grafica esaurita'));
          const gpu = performance.now() - t;
          if (pt.samples !== lastSamples) {
            lastSamples = pt.samples;
            last = performance.now();
          } else if (performance.now() - last > 20000) return reject(new Error('il render non avanza'));
          o.onProgress?.(Math.min(0.99, pt.samples / o.samples));
          if (pt.samples >= o.samples || performance.now() - t0 > o.maxMs) return resolve();
          // pausa proporzionata al lavoro appena fatto: metà del tempo della GPU resta all'interfaccia
          setTimeout(step, Math.min(40, gpu * (phoneish ? 1 : 0.5)));
        };
        wait();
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
    den.dispose();
    cubeRT.dispose();
    (scene.userData.skyTex as THREE.Texture | undefined)?.dispose();
    gl.dispose();
    gl.forceContextLoss();
  }
}

/**
 * Filtro anti-grana «a trous» guidato da normali, distanze e colori dei materiali.
 * 1) lucciole e pixel non validi presi dai vicini, luce separata dal colore del materiale
 * 2) quattro passate a passo crescente (1, 2, 4, 8 px) che mediano solo tra pixel della stessa superficie
 * 3) il colore del materiale si rimette sopra, poi tone mapping
 */
function makeDenoiser(gl: THREE.WebGLRenderer, W: number, H: number) {
  const rt = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const guide = rt({ depthBuffer: true });
  const albedo = rt({ depthBuffer: true, samples: 4 });
  const ping = [rt(), rt()];
  const px = new THREE.Vector2(1 / W, 1 / H);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const head = 'float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); } bool isBg(vec4 g){ return dot(g.xyz, g.xyz) < .25; }';

  const prep = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, alb: { value: albedo.texture }, px: { value: px } },
      vertexShader: vs,
      fragmentShader: `uniform sampler2D map, alb; uniform vec2 px; varying vec2 vUv; ${head}
        bool bad(vec3 c){ return any(isnan(c)) || any(isinf(c)) || lum(c) <= 0.0; }
        void main(){
          vec3 c = texture2D(map, vUv).rgb;
          vec3 sum = vec3(0.); float k = 0.;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            if (x == 0 && y == 0) continue;
            vec3 n = texture2D(map, vUv + vec2(float(x), float(y)) * px).rgb;
            if (bad(n)) continue;
            sum += n; k += 1.;
          }
          vec3 avg = k > 0. ? sum / k : vec3(0.);
          if (bad(c) || lum(c) > lum(avg) * 5. + .1) c = avg;
          gl_FragColor = vec4(c / max(texture2D(alb, vUv).rgb, vec3(.03)), 1.);
        }`,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const atrous = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, guide: { value: guide.texture }, px: { value: px }, stepW: { value: 1 }, sigL: { value: 1 } },
      vertexShader: vs,
      fragmentShader: `uniform sampler2D map, guide; uniform vec2 px; uniform float stepW, sigL; varying vec2 vUv; ${head}
        void main(){
          vec4 c0 = texture2D(map, vUv); vec4 g0 = texture2D(guide, vUv);
          bool b0 = isBg(g0); float l0 = lum(c0.rgb);
          // pendenza locale della distanza: su un pavimento visto di scorcio la distanza cambia molto da un pixel all'altro
          float gx = abs(texture2D(guide, vUv + vec2(px.x, 0.)).w - g0.w);
          float gy = abs(texture2D(guide, vUv + vec2(0., px.y)).w - g0.w);
          float grad = min(max(gx, gy), g0.w * .05);
          float K[3]; K[0] = .375; K[1] = .25; K[2] = .0625;
          vec3 sum = vec3(0.); float ws = 0.;
          for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
            vec2 o = vec2(float(x), float(y));
            vec2 uv = vUv + o * px * stepW;
            vec4 c = texture2D(map, uv); vec4 g = texture2D(guide, uv);
            if (isBg(g) != b0) continue;
            float w = K[x < 0 ? -x : x] * K[y < 0 ? -y : y];
            if (!b0) {
              w *= pow(max(0., dot(g.xyz, g0.xyz)), 48.);
              w *= exp(-abs(g.w - g0.w) / (grad * length(o) * stepW * 1.5 + g0.w * .003 + 1e-4));
            }
            float l = lum(c.rgb);
            w *= exp(-abs(l - l0) / (sigL * (l + l0) * .5 + 1e-3));
            sum += c.rgb * w; ws += w;
          }
          gl_FragColor = vec4(ws > 0. ? sum / ws : c0.rgb, 1.);
        }`,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const out = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, alb: { value: albedo.texture } },
      vertexShader: vs,
      fragmentShader: `uniform sampler2D map, alb; varying vec2 vUv;
        void main(){
          gl_FragColor = vec4(texture2D(map, vUv).rgb * max(texture2D(alb, vUv).rgb, vec3(.03)), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const mats = [prep, atrous, out].map((q) => q.material as THREE.ShaderMaterial);

  return {
    /** normali, distanze e colori dei materiali, rasterizzati con la stessa inquadratura */
    captureGuides(scene: THREE.Scene, camera: THREE.Camera) {
      const hidden: THREE.Object3D[] = [];
      const swapped: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
      const made: THREE.Material[] = [];
      scene.traverse((ob) => {
        const mesh = ob as THREE.Mesh;
        if (!mesh.isMesh || !ob.visible) return;
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        // i vetri quasi trasparenti non contano: la guida è quello che si vede attraverso
        if (list.every((m) => m.transparent && m.opacity < 0.6)) {
          ob.visible = false;
          hidden.push(ob);
          return;
        }
        swapped.push([mesh, mesh.material]);
        const basic = list.map((m) => {
          const s = m as THREE.MeshStandardMaterial;
          const b = new THREE.MeshBasicMaterial({ color: s.color ?? new THREE.Color('#ffffff'), map: s.map ?? null, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, vertexColors: m.vertexColors });
          made.push(b);
          return b;
        });
        mesh.material = Array.isArray(mesh.material) ? basic : basic[0];
      });
      const nrm = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        vertexShader: 'varying vec3 vN; varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vD = -mv.z; gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.); gl_FragColor = vec4(n, vD); }',
      });
      const prevRT = gl.getRenderTarget();
      const prevClear = gl.getClearColor(new THREE.Color());
      const prevAlpha = gl.getClearAlpha();
      gl.setRenderTarget(albedo);
      gl.render(scene, camera);
      const bg = scene.background;
      scene.background = null;
      scene.overrideMaterial = nrm;
      gl.setClearColor(0x000000, 0);
      gl.setRenderTarget(guide);
      gl.clear();
      gl.render(scene, camera);
      scene.overrideMaterial = null;
      scene.background = bg;
      gl.setClearColor(prevClear, prevAlpha);
      gl.setRenderTarget(prevRT);
      swapped.forEach(([m, mat]) => (m.material = mat));
      hidden.forEach((ob) => (ob.visible = true));
      made.forEach((m) => m.dispose());
      nrm.dispose();
    },
    run(renderer: THREE.WebGLRenderer, noisy: THREE.Texture, filter = true) {
      const prev = renderer.getRenderTarget();
      mats[0].uniforms.map.value = noisy;
      renderer.setRenderTarget(ping[0]);
      prep.render(renderer);
      let src = 0;
      (filter ? [1, 2, 4, 8] : []).forEach((step, i) => {
        mats[1].uniforms.map.value = ping[src].texture;
        mats[1].uniforms.stepW.value = step;
        mats[1].uniforms.sigL.value = [1.1, 0.8, 0.6, 0.45][i];
        renderer.setRenderTarget(ping[1 - src]);
        atrous.render(renderer);
        src = 1 - src;
      });
      mats[2].uniforms.map.value = ping[src].texture;
      renderer.setRenderTarget(null);
      out.render(renderer);
      renderer.setRenderTarget(prev);
    },
    dispose() {
      [guide, albedo, ...ping].forEach((r) => r.dispose());
      [prep, atrous, out].forEach((q) => q.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
