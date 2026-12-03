import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PRODUCT_MODELS } from '../data/productModels';
import { affiliateUrl, eur, productById } from '../model/catalog';
import { buildPieces, piecesBounds } from '../model3d/build';
import { ProductObject, RenderCapture, StudioEnvironment, requestRender } from '../model3d/studio';
import { LOOKS } from '../model3d/three';
import { fmtCm } from '../model/geometry';
import { RenderDialog } from '../editor/RenderDialog';

const M = 0.01;

function labelSprite(text: string) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const fs = 44;
  g.font = `600 ${fs}px "Barlow Condensed", system-ui, sans-serif`;
  const tw = g.measureText(text).width;
  c.width = Math.ceil(tw + 28);
  c.height = fs + 20;
  g.font = `600 ${fs}px "Barlow Condensed", system-ui, sans-serif`;
  g.fillStyle = '#1f4fd8';
  g.beginPath();
  g.roundRect(0, 0, c.width, c.height, 12);
  g.fill();
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.fillText(text, 14, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  const hM = 0.065;
  s.scale.set((hM * c.width) / c.height, hM, 1);
  s.renderOrder = 10;
  return s;
}

/** quote nel 3D: larghezza sul bordo davanti in basso, profondità sul fianco destro, altezza sullo spigolo */
function Quotes({ w, d, h }: { w: number; d: number; h: number }) {
  const group = useMemo(() => {
    const g = new THREE.Group();
    const mat = new THREE.LineBasicMaterial({ color: '#1f4fd8', depthTest: false });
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
    ld.position.set(xr * M + 0.06, 0.04, 0);
    g.add(ld);
    // altezza: spigolo davanti a destra
    seg([xr, 0, zf], [xr, h, zf]);
    seg([xr - tick, h, zf], [xr + tick, h, zf]);
    const lh = labelSprite(`${fmtCm(h)} cm`);
    lh.position.set(xr * M + 0.08, (h / 2) * M, zf * M);
    g.add(lh);
    g.userData.overlay = true;
    return g;
  }, [w, d, h]);
  return <primitive object={group} />;
}

function Orbit({ w, d, h }: { w: number; d: number; h: number }) {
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
  useEffect(() => {
    // inquadra tutto il mobile, quote comprese, anche in verticale sul telefono
    const c = ref.current!;
    const cam = camera as THREE.PerspectiveCamera;
    const r = (0.5 * Math.hypot(w + 30, d + 30, h)) * M;
    const vf = (cam.fov * Math.PI) / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * (size.width / size.height));
    const dist = (r / Math.sin(Math.min(vf, hf) / 2)) * 1.05;
    c.target.set(0, (h / 2) * M * 0.9, 0);
    const dir = new THREE.Vector3(0.55, 0.42, 0.72).normalize();
    camera.position.copy(c.target).addScaledVector(dir, dist);
    c.minDistance = dist * 0.35;
    c.maxDistance = dist * 3;
    c.maxPolarAngle = Math.PI / 2 - 0.03;
    c.update();
    invalidate();
  }, [w, d, h, size.width, size.height, camera, invalidate]);
  return null;
}

export default function ModelLab() {
  const [idx, setIdx] = useState(0);
  const [quotes, setQuotes] = useState(true);
  const [box, setBox] = useState(false);
  const [render, setRender] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const pm = PRODUCT_MODELS[idx];
  const p = productById(pm.productId)!;
  const dims = { w: p.w!, d: p.d!, h: p.h! };
  const b = piecesBounds(buildPieces(pm.spec, dims));
  const mats = [...new Set(Object.values(pm.spec.mats))].map((k) => LOOKS[k].label);

  return (
    <div className="page-in lab">
      <p className="eyebrow">Laboratorio</p>
      <h1>Modelli 3D dei prodotti veri</h1>
      <p className="lead">
        L’ingombro viene dal sito del negozio e il modello lo rispetta al millimetro. Dentro, ripiani, cassetti e cuscini seguono le foto del prodotto.
      </p>
      <div className="chips lab-chips" role="tablist" aria-label="Prodotti">
        {PRODUCT_MODELS.map((m, i) => {
          const pp = productById(m.productId)!;
          return (
            <button key={m.productId} role="tab" aria-selected={i === idx} className={i === idx ? 'chip on' : 'chip'} onClick={() => setIdx(i)} data-testid={`lab-${m.productId}`}>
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
          <Orbit {...dims} />
          <RenderCapture />
        </Canvas>
        <div className="lab-tools">
          <label className="menu-check">
            <input type="checkbox" checked={quotes} onChange={(e) => setQuotes(e.target.checked)} /> Quote
          </label>
          <label className="menu-check">
            <input type="checkbox" checked={box} onChange={(e) => setBox(e.target.checked)} data-testid="lab-box" /> Ingombro dal sito
          </label>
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
        <h2>{p.title}</h2>
        <p className="note">
          {p.retailer} · {p.color} · {eur(p.price)}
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
              <th>Sito del negozio</th>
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
        <a className="btn" href={affiliateUrl(p)} target="_blank" rel="noopener sponsored">
          Vedi su {p.retailer} ↗
        </a>
      </section>
      {render && <RenderDialog src={render} name={p.title} onClose={() => setRender(null)} />}
    </div>
  );
}
