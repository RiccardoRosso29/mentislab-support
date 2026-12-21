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
  /** foto d'interni ad altezza d'occhi: più rimbalzi di luce, sviluppo «fotografico» */
  photo?: boolean;
  /**
   * pixel massimi calcolati in una volta: un'immagine più grande (HD, 4K) si calcola a tasselli
   * e si ricompone, così la memoria grafica del telefono non si esaurisce (Safari altrimenti chiude la pagina)
   */
  tilePixels?: number;
};

/** copia «congelata» della scena: chi la guarda può continuare a modificare mentre il render lavora */
export function snapshotScene(scene: THREE.Scene, camera: THREE.Camera, opts: { sealed?: boolean } = {}) {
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
  // modelli scaricati (meshModels): rilievo e ombre di contatto stanno sul secondo set di coordinate, che il path tracer
  // non legge (li applicherebbe con le coordinate sbagliate). Nel render restano la forma e la trama del nostro materiale;
  // le ombre di contatto le calcola lui.
  const ptMats = new Map<THREE.Material, THREE.Material>();
  snap.traverse((ob) => {
    const mesh = ob as THREE.Mesh;
    if (!mesh.isMesh || !ob.userData.meshModel || Array.isArray(mesh.material)) return;
    let m = ptMats.get(mesh.material);
    if (!m) {
      const c = (mesh.material as THREE.MeshStandardMaterial).clone();
      const src = mesh.material.userData;
      const k = (src.weaveScale as number | undefined) ?? 1;
      c.normalMap = (src.weave as THREE.Texture | undefined) ?? null;
      c.normalScale.set(k, k);
      c.aoMap = null;
      ptMats.set(mesh.material, (m = c));
    }
    mesh.material = m;
  });
  // vetri: a schermo sono «trasparenti al 20%», nel path tracer diventano vetro vero (trasmissione),
  // così il sole entra dalle finestre e disegna le sue macchie di luce sul pavimento
  const glass = new Map<THREE.Material, THREE.Material>();
  snap.traverse((ob) => {
    const mesh = ob as THREE.Mesh;
    const m = mesh.material as THREE.MeshPhysicalMaterial | undefined;
    if (!mesh.isMesh || !m || Array.isArray(m) || !m.transparent || m.opacity > 0.5) return;
    let g = glass.get(m);
    if (!g) {
      g = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 1, opacity: 1, transparent: false, roughness: 0.02, metalness: 0, ior: 1.5, thickness: 0.006 });
      glass.set(m, g);
    }
    mesh.material = g;
  });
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
      // foto d'interni: stanza chiusa come dal vero, la luce entra solo dalle finestre (sole compreso)
      if (snap.userData.night || opts.sealed) {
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
  // tasselli: righe × colonne di pezzi quasi quadrati, con un bordo in più che poi si scarta (il filtro anti-grana
  // ha bisogno dei pixel vicini, così le giunture non si vedono)
  const tileMax = o.tilePixels ?? Infinity;
  const n = W * H <= tileMax ? 1 : Math.ceil((W * H) / (tileMax * 0.8));
  const cols = n === 1 ? 1 : Math.max(1, Math.round(Math.sqrt(n * (W / H))));
  const rows = n === 1 ? 1 : Math.ceil(n / cols);
  const ov = n === 1 ? 0 : 24;
  const cw = Math.ceil(W / cols);
  const ch = Math.ceil(H / rows);
  const TW = cw + 2 * ov;
  const TH = ch + 2 * ov;
  const tiles = cols * rows;

  const canvas = document.createElement('canvas');
  canvas.width = TW;
  canvas.height = TH;
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
  });
  const gl = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(1);
  gl.setSize(TW, TH, false);
  // AgX: le luci forti (finestre, sole sul pavimento) sfumano come in una foto invece di «bruciare»
  gl.toneMapping = o.photo ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
  gl.outputColorSpace = THREE.SRGBColorSpace;

  const { scene, camera } = source;
  // dentro casa si espone per l'interno, come fa un fotografo
  gl.toneMappingExposure = o.photo ? (scene.userData.night ? 1.9 : 1.45) : scene.userData.inside ? (scene.userData.night ? 1.3 : 1.15) : 1;
  camera.aspect = W / H;
  if (tiles > 1) camera.setViewOffset(W, H, -ov, -ov, TW, TH);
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
  const phoneish = TW * TH < 1.5e6;
  pt.tiles.set(phoneish ? 3 : 2, phoneish ? 3 : 2);
  if ((window as unknown as { __ptTiles1?: boolean }).__ptTiles1) pt.tiles.set(1, 1); // a riquadri: la GPU non resta bloccata a lungo
  // dentro una stanza la luce arriva quasi tutta di rimbalzo: servono più rimbalzi
  pt.bounces = o.photo ? (phoneish ? 6 : 8) : phoneish ? 4 : 6;
  pt.transmissiveBounces = 3;
  pt.filterGlossyFactor = 0.5;
  pt.renderDelay = 0;
  pt.minSamples = 1;
  pt.fadeDuration = 0;
  pt.dynamicLowRes = false;
  pt.rasterizeScene = false;
  pt.synchronizeRenderSize = true; // la superficie di calcolo prende le misure del canvas
  pt.renderScale = 1;
  // ripulitura finale guidata dalla geometria (come i denoiser dei motori di rendering):
  // la scena si «fotografa» anche senza luce, una volta con normali e distanze e una con i colori dei materiali.
  // Il filtro sfuma la grana solo tra pixel della stessa superficie, e la trama dei materiali si rimette alla fine,
  // così spigoli, venature e tessuti restano nitidi.
  const den = makeDenoiser(gl, TW, TH);
  let final = false;
  pt.renderToCanvasCallback = (target: THREE.WebGLRenderTarget, renderer: THREE.WebGLRenderer) => {
    if (!final) return;
    den.run(renderer, target.texture, o.denoise !== false);
  };
  // l'immagine intera, ricomposta tassello per tassello
  const full = tiles > 1 ? document.createElement('canvas') : canvas;
  if (tiles > 1) {
    full.width = W;
    full.height = H;
  }

  try {
    pt.setScene(scene, camera);
    const t0 = performance.now();
    const ctx = gl.getContext() as WebGL2RenderingContext;
    for (let k = 0; k < tiles; k++) {
      const tx = (k % cols) * cw;
      const ty = Math.floor(k / cols) * ch;
      if (tiles > 1) {
        camera.setViewOffset(W, H, tx - ov, ty - ov, TW, TH);
        camera.updateProjectionMatrix();
        pt.updateCamera();
      }
      den.captureGuides(scene, camera);
      final = false;
      // il tempo che resta si divide fra i tasselli che mancano (la preparazione della scena non conta)
      const tileStart = performance.now();
      const tileEnd = tileStart + Math.max(0, t0 + o.maxMs - tileStart) / (tiles - k);
      let last = performance.now();
      let lastSamples = 0;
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
            o.onProgress?.(Math.min(0.99, (k + Math.min(1, pt.samples / o.samples)) / tiles));
            // a tempo scaduto si consegna, ma ogni tassello ha almeno qualche campione: tasselli con meno
            // campioni verrebbero più scuri degli altri
            if (pt.samples >= o.samples || (performance.now() > tileEnd && pt.samples >= Math.min(o.samples, tiles > 1 ? 8 : 1))) return resolve();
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
      if (tiles > 1) {
        // si tiene solo il centro del tassello: il bordo in più serviva al filtro
        const c2 = full.getContext('2d')!;
        const w = Math.min(cw, W - tx);
        const h = Math.min(ch, H - ty);
        c2.drawImage(canvas, ov, ov, w, h, tx, ty, w, h);
        pt.reset();
      }
    }
    const out = develop(full, { photo: !!o.photo, night: !!scene.userData.night });
    const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/jpeg', 0.92));
    if (!blob || blob.size < 2000) throw new Error('immagine vuota');
    o.onProgress?.(1);
    return blob;
  } finally {
    camera.clearViewOffset();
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
 * «Sviluppo» della foto, come in camera oscura digitale:
 * - alone morbido intorno alle luci forti (finestre, sole sul pavimento, lampade): la lente non è perfetta
 * - leggera vignettatura ai bordi, che porta l'occhio al centro
 * - un filo di contrasto e calore nelle luci (luce del giorno vera, non da monitor)
 */
function develop(src: HTMLCanvasElement, o: { photo: boolean; night: boolean }): HTMLCanvasElement {
  const W = src.width;
  const H = src.height;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const g = out.getContext('2d');
  if (!g) return src;
  g.drawImage(src, 0, 0);
  // alone: solo i pixel quasi bianchi, sfocati e sommati in «schiarisci»
  const k = Math.max(1, Math.round(Math.min(W, H) / 220));
  const hi = document.createElement('canvas');
  hi.width = Math.ceil(W / 4);
  hi.height = Math.ceil(H / 4);
  const h = hi.getContext('2d')!;
  h.filter = 'brightness(1.0)';
  h.drawImage(src, 0, 0, hi.width, hi.height);
  const px = h.getImageData(0, 0, hi.width, hi.height);
  const d = px.data;
  const thr = o.night ? 200 : 228;
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    const f = Math.max(0, (l - thr) / (255 - thr));
    d[i] *= f;
    d[i + 1] *= f;
    d[i + 2] *= f;
  }
  h.putImageData(px, 0, 0);
  g.save();
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = o.photo ? 0.55 : 0.35;
  g.filter = `blur(${6 * k}px)`;
  g.drawImage(hi, 0, 0, W, H);
  g.globalAlpha = o.photo ? 0.35 : 0.2;
  g.filter = `blur(${18 * k}px)`;
  g.drawImage(hi, 0, 0, W, H);
  g.restore();
  // curva a S: neri più pieni, luci più brillanti; un filo di saturazione (le foto d'interni non sono grigie)
  if (o.photo) {
    const im = g.getImageData(0, 0, W, H);
    const a = im.data;
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) {
      const x = i / 255;
      const sc = x * x * (3 - 2 * x);
      lut[i] = Math.round((x * 0.62 + sc * 0.38) * 255);
    }
    for (let i = 0; i < a.length; i += 4) {
      const r = lut[a[i]];
      const gg = lut[a[i + 1]];
      const b = lut[a[i + 2]];
      const l = (r + gg + b) / 3;
      a[i] = l + (r - l) * 1.12;
      a[i + 1] = l + (gg - l) * 1.12;
      a[i + 2] = l + (b - l) * 1.12;
    }
    g.putImageData(im, 0, 0);
  }
  // esposizione automatica (come la fotocamera): la luminosità media va verso un grigio medio,
  // con una curva che schiarisce i mezzi toni senza bruciare le finestre
  if (o.photo) {
    const sw = 64;
    const sh = Math.max(1, Math.round((64 * H) / W));
    const m = document.createElement('canvas');
    m.width = sw;
    m.height = sh;
    const mg = m.getContext('2d')!;
    mg.drawImage(out, 0, 0, sw, sh);
    const md = mg.getImageData(0, 0, sw, sh).data;
    let sum = 0;
    for (let i = 0; i < md.length; i += 4) sum += 0.2126 * md[i] + 0.7152 * md[i + 1] + 0.0722 * md[i + 2];
    const mean = sum / (md.length / 4) / 255;
    const gain = Math.min(2.4, Math.max(0.75, Math.log(1 - 0.46) / Math.log(1 - Math.min(0.95, Math.max(0.02, mean)))));
    if (Math.abs(gain - 1) > 0.04) {
      const lut = new Uint8ClampedArray(256);
      for (let i = 0; i < 256; i++) lut[i] = Math.round((1 - Math.pow(1 - i / 255, gain)) * 255);
      const im = g.getImageData(0, 0, W, H);
      const a = im.data;
      for (let i = 0; i < a.length; i += 4) {
        a[i] = lut[a[i]];
        a[i + 1] = lut[a[i + 1]];
        a[i + 2] = lut[a[i + 2]];
      }
      g.putImageData(im, 0, 0);
    }
  }
  // calore e contrasto appena accennati
  g.save();
  g.globalCompositeOperation = 'soft-light';
  g.globalAlpha = o.photo ? 0.18 : 0.1;
  g.fillStyle = o.night ? '#ffb070' : '#ffd7a8';
  g.fillRect(0, 0, W, H);
  g.restore();
  // vignettatura
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) / 2);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(20,14,8,${o.photo ? 0.32 : 0.18})`);
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  return out;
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
