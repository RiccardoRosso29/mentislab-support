import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PRODUCT_MODELS } from '../data/productModels';
import type { ProductModel } from '../model3d/spec';
import { validateSpec } from '../model3d/validate';
import { affiliateUrl, eur, productById } from '../model/catalog';
import { buildPieces, piecesBounds } from '../model3d/build';
import { ProductObject, RenderCapture, StudioEnvironment, requestRender } from '../model3d/studio';
import { LOOKS } from '../model3d/three';
import { fmtCm } from '../model/geometry';
import { RenderDialog } from '../editor/RenderDialog';

const M = 0.01;

/** etichetta della quota: sempre grande uguale sullo schermo, qualunque sia la distanza (un armadio o un comodino) */
function labelSprite(text: string) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const fs = 44;
  g.font = `700 ${fs}px "DM Sans", system-ui, sans-serif`;
  const tw = g.measureText(text).width;
  c.width = Math.ceil(tw + 40);
  c.height = fs + 28;
  g.font = `700 ${fs}px "DM Sans", system-ui, sans-serif`;
  g.fillStyle = '#16181d';
  g.beginPath();
  g.roundRect(0, 0, c.width, c.height, 22);
  g.fill();
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.fillText(text, 20, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, sizeAttenuation: false }));
  const hM = 1;
  s.scale.set((hM * c.width) / c.height, hM, 1);
  s.renderOrder = 10;
  return s;
}

/** quote nel 3D: larghezza sul bordo davanti in basso, profondità sul fianco destro, altezza sullo spigolo */
export function Quotes({ w, d, h }: { w: number; d: number; h: number }) {
  const group = useMemo(() => {
    const g = new THREE.Group();
    const mat = new THREE.LineBasicMaterial({ color: '#16181d', depthTest: false });
    const off = 10;
    const tick = 4;
    const seg = (a: number[], b: number[]) => {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a.map((v) => v * M)), new THREE.Vector3(...b.map((v) => v * M))]);
      const l = new THREE.Line(geo, mat);
      l.renderOrder = 9;
      g.add(l);
    };
    // larghezza: davanti, a terra
    const zf = d / 2 + off;
    seg([-w / 2, 0.5, zf], [w / 2, 0.5, zf]);
    seg([-w / 2, 0.5, zf - tick], [-w / 2, 0.5, zf + tick]);
    seg([w / 2, 0.5, zf - tick], [w / 2, 0.5, zf + tick]);
    const lw = labelSprite(`${fmtCm(w)} cm`);
    lw.position.set(0, 0.04, zf * M + 0.04);
    g.add(lw);
    // profondità: lato destro, a terra
    const xr = w / 2 + off;
    seg([xr, 0.5, -d / 2], [xr, 0.5, d / 2]);
    seg([xr - tick, 0.5, -d / 2], [xr + tick, 0.5, -d / 2]);
    seg([xr - tick, 0.5, d / 2], [xr + tick, 0.5, d / 2]);
    const ld = labelSprite(`${fmtCm(d)} cm`);
    ld.position.set(xr * M + 0.06, 0.04, (-d / 6) * M);
    g.add(ld);
    // altezza: spigolo davanti a destra
    seg([xr, 0, zf], [xr, h, zf]);
    seg([xr - tick, h, zf], [xr + tick, h, zf]);
    const lh = labelSprite(`${fmtCm(h)} cm`);
    lh.position.set(xr * M + 0.02, h * 0.66 * M, zf * M);
    g.add(lh);
    g.userData.overlay = true;
    return g;
  }, [w, d, h]);
  // alte 26 px (22 sui riquadri piccoli) a qualunque distanza e in qualunque finestra
  const size = useThree((x) => x.size);
  const fov = useThree((x) => (x.camera as THREE.PerspectiveCamera).fov);
  useMemo(() => {
    const k = ((size.height < 420 ? 22 : 26) / size.height) * 2 * Math.tan((fov * Math.PI) / 360);
    group.traverse((o) => {
      if (!(o instanceof THREE.Sprite)) return;
      o.userData.ratio ??= o.scale.x / o.scale.y;
      o.scale.set(k * o.userData.ratio, k, 1);
    });
  }, [group, size.height, fov]);
  return <primitive object={group} />;
}

/** inquadrature fisse, per confrontare il modello con le foto del prodotto (il fronte del mobile guarda verso +z) */
export const LAB_VIEWS = {
  '3q': { label: '3/4', dir: [0.55, 0.42, 0.72] },
  front: { label: 'Fronte', dir: [0, 0.12, 1] },
  side: { label: 'Lato', dir: [1, 0.12, 0] },
  top: { label: 'Alto', dir: [0, 1, 0.02] },
} as const;
export type LabView = keyof typeof LAB_VIEWS;

/** scheda passata da fuori (la catena foto → modello apre il laboratorio con la scheda da controllare) */
type External = { spec: ProductModel['spec']; dims: { w: number; d: number; h: number }; title: string; view?: LabView; quotes?: boolean };
const external = (): External | undefined => (window as unknown as { __cistaLabSpec?: External }).__cistaLabSpec;

export function Orbit({ w, d, h, view }: { w: number; d: number; h: number; view: LabView }) {
  const { camera, gl, invalidate } = useThree();
  const ref = useRef<OrbitControls>();
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.addEventListener('change', () => invalidate());
    ref.current = c;
    let raf = 0;
    const tick = () => {
      if (c.update()) invalidate();
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      c.dispose();
    };
  }, [camera, gl, invalidate]);
  const { size } = useThree();
  const fit = useRef<{ view: LabView; dist: number } | null>(null);
  useEffect(() => {
    // inquadra tutto il mobile, quote comprese, anche in verticale sul telefono
    const c = ref.current!;
    const cam = camera as THREE.PerspectiveCamera;
    const r = (0.5 * Math.hypot(w + 30, d + 30, h)) * M;
    const vf = (cam.fov * Math.PI) / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * (size.width / size.height));
    const dist = (r / Math.sin(Math.min(vf, hf) / 2)) * 1.05;
    const oldTarget = c.target.clone();
    c.target.set(0, (h / 2) * M * 0.9, 0);
    // cambiano solo le misure (configuratore): resta l'angolo scelto col dito, si adatta la distanza
    const keep = fit.current?.view === view;
    const dir = keep ? camera.position.clone().sub(oldTarget).normalize() : new THREE.Vector3(...LAB_VIEWS[view].dir).normalize();
    const zoom = keep ? camera.position.distanceTo(oldTarget) / fit.current!.dist : 1;
    fit.current = { view, dist };
    camera.position.copy(c.target).addScaledVector(dir, dist * zoom);
    c.minDistance = dist * 0.35;
    c.maxDistance = dist * 3;
    c.maxPolarAngle = Math.PI / 2 - 0.03;
    c.update();
    invalidate();
  }, [w, d, h, view, size.width, size.height, camera, invalidate]);
  return null;
}

export default function ModelLab() {
  const ext = useMemo(external, []);
  const [idx, setIdx] = useState(0);
  const [quotes, setQuotes] = useState(ext?.quotes ?? true);
  const [box, setBox] = useState(false);
  const [view, setView] = useState<LabView>(ext?.view ?? '3q');
  const [photo, setPhoto] = useState<string | null>(null);
  const [mix, setMix] = useState(0.5);
  const [render, setRender] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const pm: ProductModel = ext ? { productId: 'esterno', spec: ext.spec } : PRODUCT_MODELS[idx];
  const p = ext ? undefined : productById(pm.productId)!;
  const title = ext ? ext.title : p!.title;
  const dims = ext ? ext.dims : { w: p!.w!, d: p!.d!, h: p!.h! };
  const b = piecesBounds(buildPieces(pm.spec, dims));
  const check = useMemo(() => validateSpec(pm.spec, dims), [pm, dims.w, dims.d, dims.h]); // eslint-disable-line react-hooks/exhaustive-deps
  const mats = [...new Set(Object.values(pm.spec.mats))].map((k) => LOOKS[k].label);

  return (
    <div className="page-in lab">
      <p className="eyebrow">Laboratorio</p>
      <h1>Modelli 3D dei prodotti veri</h1>
      <p className="lead">
        L’ingombro viene dal sito del negozio e il modello lo rispetta al millimetro. Dentro, ripiani, cassetti e cuscini seguono le foto del prodotto.
      </p>
      <div className="chips lab-chips" role="tablist" aria-label="Prodotti" hidden={!!ext}>
        {PRODUCT_MODELS.map((m, i) => {
          const pp = productById(m.productId)!;
          return (
            <button key={m.productId} role="tab" aria-selected={i === idx} className={i === idx ? 'chip on' : 'chip'} onClick={() => { setIdx(i); setPhoto(null); }} data-testid={`lab-${m.productId}`}>
              {pp.title.split(' ')[0]}
            </button>
          );
        })}
      </div>
      <div className="lab-view" data-testid="lab-view">
        <Canvas shadows frameloop="demand" dpr={[1, 2]} camera={{ fov: 35, near: 0.05, far: 60 }} gl={{ preserveDrawingBuffer: true }}>
          <color attach="background" args={['#eceeef']} />
          <StudioEnvironment intensity={0.6} />
          <hemisphereLight args={['#ffffff', '#b9b2a8', 0.35]} />
          <directionalLight position={[2.5, 4.5, 3.2]} intensity={1.7} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-bias={-0.0004} shadow-normalBias={0.02} />
          <ProductObject key={pm.productId} spec={pm.spec} dims={dims} />
          {quotes && <Quotes {...dims} />}
          {box && (
            <lineSegments position={[0, (dims.h / 2) * M, 0]}>
              <edgesGeometry args={[new THREE.BoxGeometry(dims.w * M, dims.h * M, dims.d * M)]} />
              <lineBasicMaterial color="#d9480f" depthTest={false} />
            </lineSegments>
          )}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[40, 40]} />
            <shadowMaterial opacity={0.22} />
          </mesh>
          <Orbit {...dims} view={view} />
          <RenderCapture />
        </Canvas>
        {photo && <img className="lab-photo" src={photo} alt="Foto del prodotto" style={{ opacity: mix }} data-testid="lab-photo" />}
        <div className="seg lab-views" role="group" aria-label="Inquadratura" hidden={!!ext}>
          {(Object.keys(LAB_VIEWS) as LabView[]).map((k) => (
            <button key={k} aria-pressed={view === k} onClick={() => setView(k)} data-testid={`lab-view-${k}`}>
              {LAB_VIEWS[k].label}
            </button>
          ))}
        </div>
        <div className="lab-tools" hidden={!!ext}>
          <label className="menu-check">
            <input type="checkbox" checked={quotes} onChange={(e) => setQuotes(e.target.checked)} /> Quote
          </label>
          <label className="menu-check">
            <input type="checkbox" checked={box} onChange={(e) => setBox(e.target.checked)} data-testid="lab-box" /> Ingombro dal sito
          </label>
          <label className="menu-check lab-file">
            <input
              type="file"
              accept="image/*"
              data-testid="lab-photo-input"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setPhoto(URL.createObjectURL(f));
                setQuotes(false);
              }}
            />
            📷 Confronta con una foto
          </label>
          {photo && (
            <label className="menu-check">
              Modello
              <input type="range" min={0} max={1} step={0.05} value={mix} onChange={(e) => setMix(Number(e.target.value))} aria-label="Quanto si vede la foto sopra il modello" />
              Foto
            </label>
          )}
          <button
            className="btn primary small"
            disabled={busy}
            data-testid="lab-render"
            onClick={async () => {
              setBusy(true);
              try {
                setProgress(0);
                setRender(URL.createObjectURL((await requestRender({ onProgress: setProgress })).blob));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? `Render… ${Math.round(progress * 100)}%` : 'Render'}
          </button>
        </div>
      </div>
      <section className="lab-card">
        <h2>{title}</h2>
        {p && (
          <p className="note">
            {p.retailer} · {p.color} · {eur(p.price)}
          </p>
        )}
        <p className={check.errors.length ? 'lab-check bad' : 'lab-check'} data-testid="lab-check">
          {check.errors.length ? `✗ ${check.errors.join(' · ')}` : `✓ Controllo automatico superato${check.warnings.length ? ` · da guardare: ${check.warnings.join(' · ')}` : ''}`}
        </p>
        <table className="lab-dims">
          <thead>
            <tr>
              <th />
              <th>Larghezza</th>
              <th>Profondità</th>
              <th>Altezza</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>{p ? 'Sito del negozio' : 'Scheda prodotto'}</th>
              <td>{fmtCm(dims.w)}</td>
              <td>{fmtCm(dims.d)}</td>
              <td>{fmtCm(dims.h)}</td>
            </tr>
            <tr data-testid="lab-model-dims">
              <th>Modello 3D</th>
              <td>{fmtCm(Math.round(b.w * 10) / 10)}</td>
              <td>{fmtCm(Math.round(b.d * 10) / 10)}</td>
              <td>{fmtCm(Math.round(b.h * 10) / 10)}</td>
            </tr>
          </tbody>
        </table>
        <p className="note">Misure in cm. La riga del modello è calcolata dalla geometria, non copiata.</p>
        <p>{pm.spec.source}</p>
        {pm.notes && <p className="note">{pm.notes}</p>}
        <p className="note">Materiali: {mats.join(', ')}.</p>
        {p && (
          <a className="btn" href={affiliateUrl(p)} target="_blank" rel="noopener sponsored">
            Vedi su {p.retailer} ↗
          </a>
        )}
      </section>
      {render && <RenderDialog src={render} name={title} onClose={() => setRender(null)} />}
    </div>
  );
}
