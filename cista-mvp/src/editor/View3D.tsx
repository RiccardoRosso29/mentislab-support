import { linked } from '../model/runs';
import { settle } from './settle';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { buildFromPieces, disposeObject, materialFor } from '../model3d/three';
import { roofGeometry } from '../model3d/roofGeom';
import { roofMaps } from '../model3d/roofTex';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Fixture, Item, OpeningStyle, Project, Roof, WallFinish } from '../model/types';
import { useStore } from '../model/store';
import { defOf, tintOf, type Part } from '../model/furniture';
import { roomAt, roomPolygon, solidSpans, wallGeom, openingsOf } from '../model/project';
import { faceLook, faceSpans, wallRooms } from '../model/wallfaces';
import { labelPoint } from '../model/geometry';
import { collisions, dragTo } from '../model/edit';
import { modelFor } from '../data/productModels';
import { productById } from '../model/catalog';
import { productModel } from '../model3d/productLook';
import { FurnitureObject, ProductObject, RenderCapture, StudioEnvironment } from '../model3d/studio';
import { floorMaps, FLOOR_REPEAT_M, FLOOR_ROUGH } from '../model3d/floors';
import { onTexLoad } from '../model3d/texlib';
import { renderInsets, type Dims, type Piece } from '../model3d/build';
import type { ModelSpec } from '../model3d/spec';
import { kitchenRun, kitchenWallRun } from '../model/kitchen';
import { DEFAULT_WALL, DOOR_STYLES, WINDOW_STYLES } from '../model/finishes';
import { finishMaterial, FINISH_REP } from '../model3d/walls';
import { activeLevel, allLevels, levelsOf, SLAB } from '../model/levels';
import { bulbsOf } from '../model3d/bulbs';
import { genericModel } from '../model3d/generic';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isOutdoor } from '../model/outdoor';
import { setAnchor } from '../model/anchor';
import { validateSpec } from '../model3d/validate';

const M = 0.01; // cm → m


const MATS: Record<Exclude<Part['mat'], 'main' | 'cushion'>, THREE.MeshStandardMaterialParameters> = {
  wood: { color: '#b98f5d', roughness: 0.6 },
  metal: { color: '#c3c6c8', roughness: 0.3, metalness: 0.7 },
  white: { color: '#f2f1ec', roughness: 0.5 },
  dark: { color: '#2a2d31', roughness: 0.4 },
  glass: { color: '#cfe3ee', roughness: 0.05, transparent: true, opacity: 0.35 },
  ceramic: { color: '#fbfbf9', roughness: 0.15 },
  linen: { color: '#efece6', roughness: 0.95 },
  screen: { color: '#0c0e12', roughness: 0.1 },
  green: { color: '#6f8f47', roughness: 0.9 },
};

function partMaterial(p: Part, color: string) {
  if (p.mat === 'main') return { color, roughness: 0.75 };
  // tessuto: il «sheen» dà il velo chiaro radente dei tessuti veri
  if (p.mat === 'cushion') return { color: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.15), roughness: 0.95, sheen: 0.7, sheenRoughness: 0.8, sheenColor: new THREE.Color('#ffffff') };
  return MATS[p.mat];
}

/** lucchetto disegnato su una texture, per i mobili bloccati (niente emoji) */
let lockTex: THREE.CanvasTexture | null = null;
function lockTexture() {
  if (lockTex) return lockTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#121416';
  g.beginPath();
  g.roundRect(8, 8, 112, 112, 10);
  g.fill();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(64, 54, 20, Math.PI, 0);
  g.lineTo(84, 66);
  g.moveTo(44, 66);
  g.lineTo(44, 54);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.fillRect(34, 62, 60, 42);
  lockTex = new THREE.CanvasTexture(c);
  lockTex.colorSpace = THREE.SRGBColorSpace;
  return lockTex;
}

/** pedana sotto il mobile selezionato: gialla se si può spostare, grigia col lucchetto se è bloccato */
/** cielo: cupola con sfumatura dall'azzurro all'orizzonte chiaro (solo vista; il render usa il suo cielo) */
function SkyDome({ center, night }: { center: THREE.Vector3; night: boolean }) {
  const { scene, invalidate } = useThree();
  // il render fotorealistico usa un cielo vero solo per la casa (non per il laboratorio prodotti)
  useEffect(() => {
    scene.userData.sky = night ? 'night' : 'day';
    invalidate();
  }, [scene, night, invalidate]);
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(80, 32, 16);
    const col = new Float32Array(g.attributes.position.count * 3);
    const top = new THREE.Color(night ? '#0d1532' : '#8ec3e6');
    const hor = new THREE.Color(night ? '#3a4a7a' : '#f1f4f2');
    const c = new THREE.Color();
    for (let i = 0; i < g.attributes.position.count; i++) {
      const y = Math.max(0, g.attributes.position.getY(i) / 80);
      c.copy(hor).lerp(top, Math.pow(y, 0.6));
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }, [night]);
  return (
    <mesh geometry={geo} position={[center.x, 0, center.z]} userData={{ overlay: true }} renderOrder={-1}>
      <meshBasicMaterial vertexColors side={THREE.BackSide} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/**
 * Soffitto di ogni stanza, all'altezza vera del progetto.
 * È una superficie che guarda in basso: da dentro casa si vede, dall'alto (vista «casa delle bambole») è trasparente.
 * Camminando fa ombra, così la luce del giorno entra solo dalle finestre.
 */
/** allarga il poligono di `d` cm su ogni lato (spigoli a mitra): il soffitto entra nei muri e non lascia fessure */
function grow(poly: { x: number; y: number }[], d: number) {
  let a2 = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a2 += p.x * q.y - q.x * p.y;
  }
  const s = a2 > 0 ? 1 : -1; // normale verso l'esterno a seconda del verso del poligono
  const nrm = (p: { x: number; y: number }, q: { x: number; y: number }) => {
    const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return { x: (s * (q.y - p.y)) / l, y: (-s * (q.x - p.x)) / l };
  };
  return poly.map((p, i) => {
    const n1 = nrm(poly[(i + poly.length - 1) % poly.length], p);
    const n2 = nrm(p, poly[(i + 1) % poly.length]);
    const m = { x: n1.x + n2.x, y: n1.y + n2.y };
    const dot = Math.max(0.35, (m.x * n1.x + m.y * n1.y) / (Math.hypot(m.x, m.y) || 1));
    const ml = Math.hypot(m.x, m.y) || 1;
    return { x: p.x + (m.x / ml) * (d / dot), y: p.y + (m.y / ml) * (d / dot) };
  });
}

function Ceilings({ p, walk }: { p: Project; walk: boolean }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fbfaf7', roughness: 0.95, side: THREE.FrontSide }), []);
  return (
    <group>
      {p.rooms.map((r) => {
        const poly = roomPolygon(p, r);
        if (poly.length < 3 || isOutdoor(r)) return null;
        const geo = new THREE.ShapeGeometry(new THREE.Shape(grow(poly, 6).map((q) => new THREE.Vector2(q.x * M, q.y * M))));
        return <mesh key={r.id} geometry={geo} material={mat} rotation={[Math.PI / 2, 0, 0]} position={[0, (p.ceiling - 0.5) * M, 0]} castShadow={walk} receiveShadow userData={{ ceiling: true }} />;
      })}
    </group>
  );
}

/**
 * Una plafoniera al centro di ogni stanza (Ø 36 cm, a filo soffitto).
 * La sera è accesa: luce calda 3000 K che illumina la stanza (anche nel render fotorealistico, dove la plafoniera stessa emette luce).
 */
function Lamps({ p, on, high }: { p: Project; on: boolean; high: boolean }) {
  const shade = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }), []);
  const glow = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff7ea', emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0, roughness: 0.6 }), []);
  glow.emissiveIntensity = on ? 6 : 0;
  return (
    <group>
      {p.rooms.map((r) => {
        const poly = roomPolygon(p, r);
        if (poly.length < 3) return null;
        if (isOutdoor(r)) return null;
        const c = labelPoint(poly);
        const y = p.ceiling * M;
        // la stanza ha già il suo lampadario o la sua plafoniera: niente luce di serie
        if (p.items.some((it) => defOf(it.type).ceiling && insidePoly(it, poly))) return null;
        return (
          <group key={r.id} position={[c.x * M, 0, c.y * M]}>
            {high && (
              <>
                <mesh position={[0, y - 0.015, 0]} material={shade}>
                  <cylinderGeometry args={[0.18, 0.18, 0.03, 32]} />
                </mesh>
                <mesh position={[0, y - 0.045, 0]} material={glow}>
                  <sphereGeometry args={[0.175, 32, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
                </mesh>
              </>
            )}
            {on && <pointLight position={[0, Math.min(y - 0.25, 2.4), 0]} intensity={7} distance={9} decay={2} color="#ffd6a0" userData={{ lamp: true }} />}
          </group>
        );
      })}
      {on &&
        p.items
          .filter((it) => defOf(it.type).light)
          .map((it) => {
            const { glow: seen, light } = bulbsOf(it);
            const strong = it.type === 'pendant' || it.type === 'ceiling-lamp' || it.type === 'spot-track';
            return (
              <group key={it.id}>
              {seen.map((b, k) => (
                <mesh key={k} position={[b.x * M, b.z * M, b.y * M]} material={glow}>
                  <sphereGeometry args={[(b.dia / 2) * 1.06 * M, 16, 8]} />
                </mesh>
              ))}
              <pointLight
                position={[light[0] * M, light[2] * M, light[1] * M]}
                intensity={strong ? 7 : 2.2}
                distance={strong ? 9 : 5}
                decay={2}
                color={it.type === 'spot-track' ? '#fff0d8' : '#ffd6a0'}
                userData={{ lamp: true }}
              />
              </group>
            );
          })}
    </group>
  );
}

/** prato intorno alla casa: erba con un po' di variazione, che riceve le ombre */
let grassTex: THREE.CanvasTexture | null = null;
function grassTexture() {
  if (grassTex) return grassTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9dbb7f';
  g.fillRect(0, 0, 256, 256);
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `hsla(${88 + rnd() * 20} ${22 + rnd() * 18}% ${42 + rnd() * 18}% / .45)`;
    g.fillRect(rnd() * 256, rnd() * 256, 1.5, 3 + rnd() * 3);
  }
  grassTex = new THREE.CanvasTexture(c);
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(40, 40);
  grassTex.colorSpace = THREE.SRGBColorSpace;
  return grassTex;
}
/** Sole con ombre. Riquadro d'ombra stretto sulla casa, puntato al suo centro, e bias:
 *  senza, sulle superfici compaiono righe chiaro/scuro (shadow acne) che cambiano muovendo la camera. */
/**
 * Architettura (muri, pavimenti, soffitti, tetti, prato): disegnata «un filo più lontano» nella profondità
 * (polygon offset). Dove un mobile o un elemento fisso tocca esattamente un muro, un pavimento o il taglio
 * dei muri abbassati, vince sempre il mobile: niente più righe chiare e scure che cambiano muovendo la vista.
 * Vale per tutto ciò che sta dentro il gruppo, anche per gli elementi aggiunti in futuro.
 */
function Arch({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    // i mobili degli altri piani no: i loro materiali sono condivisi con quelli del piano attivo
    const push = (o: THREE.Object3D) => {
      if (o.userData.furniture) return;
      const mm = (o as THREE.Mesh).material;
      for (const m of !mm ? [] : Array.isArray(mm) ? mm : [mm]) {
        if (m.polygonOffset) continue;
        m.polygonOffset = true;
        m.polygonOffsetFactor = 1;
        m.polygonOffsetUnits = 4;
      }
      o.children.forEach(push);
    };
    if (ref.current) push(ref.current);
  });
  return <group ref={ref}>{children}</group>;
}

/** le texture fotografiche arrivano dopo: quando una è pronta, si ridisegna (la vista disegna solo su richiesta) */
function TexRefresh() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => onTexLoad(invalidate), [invalidate]);
  return null;
}

function SunLight({ center, span, night }: { center: THREE.Vector3; span: number; night: boolean }) {
  const ref = useRef<THREE.DirectionalLight>(null);
  const sh = Math.max(8, span * 0.75 + 3);
  useEffect(() => {
    const l = ref.current;
    if (!l) return;
    l.target.position.set(center.x, 0, center.z);
    l.target.updateMatrixWorld();
    const c = l.shadow.camera;
    c.left = -sh; c.right = sh; c.top = sh; c.bottom = -sh; c.near = 1; c.far = 60;
    c.updateProjectionMatrix();
    l.shadow.needsUpdate = true;
  }, [center, sh]);
  return (
    <directionalLight ref={ref} position={[center.x + 6, 12, center.z + 8]} intensity={night ? 0.22 : 1.9} color={night ? '#9fb4ff' : '#fff4e0'} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} />
  );
}

function Lawn({ center, span }: { center: THREE.Vector3; span: number }) {
  // abbastanza grande da non vederne il bordo neppure dall'alto con la casa intera nell'inquadratura
  const r = Math.max(40, span * 6);
  const map = useMemo(() => {
    const t = grassTexture().clone();
    // stessa grana dell'erba (una piastrella ogni ~1,5 m) qualunque sia la grandezza del prato
    t.repeat.set((2 * r) / 1.5, (2 * r) / 1.5);
    t.needsUpdate = true;
    return t;
  }, [r]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[center.x, -0.012, center.z]} receiveShadow>
      <circleGeometry args={[r, 96]} />
      <meshStandardMaterial map={map} roughness={0.95} />
    </mesh>
  );
}

/** segnalino che fluttua sopra il mobile selezionato: giallo = si sposta, grigio = bloccato */
function SelectionPin({ h, locked }: { h: number; locked: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.position.y = h * M + 0.32 + Math.sin(t * 3) * 0.05;
    ref.current.rotation.y = t * 1.6;
    invalidate();
  });
  const col = locked ? '#9aa6bf' : '#ffc21a';
  return (
    <group ref={ref} userData={{ overlay: true }}>
      <mesh rotation={[Math.PI, 0, 0]} userData={{ overlay: true }}>
        <coneGeometry args={[0.09, 0.2, 4]} />
        <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.35} roughness={0.35} flatShading />
      </mesh>
      <mesh position={[0, 0.13, 0]} userData={{ overlay: true }}>
        <octahedronGeometry args={[0.04, 0]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.4} flatShading />
      </mesh>
    </group>
  );
}

function SelectionPad({ w, d, h, locked, lifted, bad }: { w: number; d: number; h: number; locked: boolean; lifted: boolean; bad?: boolean }) {
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(w * M + 0.02, h * M + 0.02, d * M + 0.02)), [w, d, h]);
  // pedana più larga del mobile di 15 cm per lato, con il bordo inchiostro: si vede anche sotto un letto
  const pw = w * M + 0.3;
  const pd = d * M + 0.3;
  const rim = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-pw / 2, 0, -pd / 2),
      new THREE.Vector3(pw / 2, 0, -pd / 2),
      new THREE.Vector3(pw / 2, 0, pd / 2),
      new THREE.Vector3(-pw / 2, 0, pd / 2),
    ]);
    return g;
  }, [pw, pd]);
  const y0 = 0.006 - (lifted ? 0.04 : 0);
  return (
    <group userData={{ overlay: true }}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y0, 0]} userData={{ overlay: true }}>
        <planeGeometry args={[pw, pd]} />
        <meshBasicMaterial color={locked ? '#9aa6bf' : bad ? '#f0524f' : '#2fae58'} transparent opacity={lifted ? 0.85 : 0.6} depthWrite={false} />
      </mesh>
      <lineLoop geometry={rim} position={[0, y0 + 0.002, 0]} userData={{ overlay: true }}>
        <lineBasicMaterial color="#121416" />
      </lineLoop>
      <lineSegments geometry={edges} position={[0, (h / 2) * M, 0]} userData={{ overlay: true }}>
        <lineBasicMaterial color={locked ? '#6b6e72' : lifted ? '#ffc21a' : '#121416'} />
      </lineSegments>
      {!lifted && <SelectionPin h={h} locked={locked} />}
      {locked && (
        <sprite position={[0, h * M + 0.6, 0]} scale={[0.32, 0.32, 1]} userData={{ overlay: true }}>
          <spriteMaterial map={lockTexture()} depthTest={false} />
        </sprite>
      )}
    </group>
  );
}

/** contorno giallo sul mobile (o armadio) a cui ci si sta agganciando */
function SnapGlow({ w, d, h }: { w: number; d: number; h: number }) {
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(w * M + 0.03, h * M + 0.03, d * M + 0.03)), [w, d, h]);
  return (
    <lineSegments geometry={edges} position={[0, (h / 2) * M, 0]} userData={{ overlay: true }}>
      <lineBasicMaterial color="#e0a800" />
    </lineSegments>
  );
}

function ItemMesh({ it, selected, lifted, snapped, bad, ghost }: { it: Item; selected: boolean; lifted: boolean; snapped: boolean; bad: boolean; ghost?: boolean }) {
  const def = defOf(it.type);
  const real = modelFor(it.productId);
  // senza prodotto vero: lo stesso costruttore dei prodotti veri (cuscini, gambe, maniglie), se il tipo ce l'ha
  const generic = useMemo(() => {
    if (real) return null;
    // prodotto vero senza modello approvato: forma della sua linea, colore e materiale della variante
    const prod = it.productId ? productById(it.productId) : undefined;
    const g = prod ? productModel(prod, it) : genericModel(it);
    return g && validateSpec(g.spec, g.dims).errors.length === 0 ? g : null;
  }, [it, real]);
  const parts = useMemo(() => (real || generic ? [] : def.parts(it)), [it, def, real, generic]);
  const insets = useMemo(() => renderInsets(parts.map((p) => ({ x: p.x, y: p.y, z: p.z, w: p.w, h: p.h, d: p.shape === 'cyl' ? p.w : p.d }))), [parts]);
  const color = it.color ?? def.color;
  const { select, set } = useStore.getState();
  return (
    <group
      userData={ghost ? {} : { itemId: it.id, locked: !!it.fixed }}
      position={[it.x * M, (it.z ?? 0) * M + (lifted ? 0.04 : 0), it.y * M]}
      rotation={[0, (-it.rot * Math.PI) / 180, 0]}
      onClick={(e) => {
        if (ghost) return;
        e.stopPropagation();
        select({ kind: 'item', id: it.id });
        set({ panel: 'inspector' });
      }}
    >
      {real && <ProductObject spec={real.spec} dims={{ w: it.w, d: it.d, h: it.h }} />}
      {generic && (
        <group position={[0, 0, generic.dy * M]}>
          {/* modello realistico (meshModels) se il tipo ce l'ha, alle misure e nei materiali del mobile o del prodotto abbinato */}
          <FurnitureObject type={it.type} spec={generic.spec} dims={generic.dims} tint={'tint' in generic ? (generic.tint as string | undefined) : tintOf(it)} />
        </group>
      )}
      {parts.map((p, i) => (
        <mesh key={i} position={[p.x * M, (p.z + p.h / 2) * M, p.y * M]} castShadow receiveShadow>
          {p.shape === 'cyl' ? (
            <cylinderGeometry args={[(p.w / 2 - insets[i]) * M, (p.w / 2 - insets[i]) * M, (p.h - 2 * insets[i]) * M, 32]} />
          ) : (
            <BevelBox w={p.w - 2 * insets[i]} h={p.h - 2 * insets[i]} d={p.d - 2 * insets[i]} />
          )}
          <meshPhysicalMaterial {...partMaterial(p, color)} />
        </mesh>
      ))}
      {selected && <SelectionPad w={it.w} d={it.d} h={it.h} locked={!!it.fixed} lifted={lifted} bad={bad} />}
      {snapped && !selected && <SnapGlow w={it.w} d={it.d} h={it.h} />}
    </group>
  );
}

/** scatola con gli spigoli smussati di 4 mm: la luce li prende e il mobile smette di sembrare un blocco */
function BevelBox({ w, h, d }: { w: number; h: number; d: number }) {
  const geo = useMemo(() => {
    const r = Math.min(0.4, w / 4, h / 4, d / 4);
    return r < 0.15 ? new THREE.BoxGeometry(w * M, h * M, d * M) : new RoundedBoxGeometry(w * M, h * M, d * M, 2, r * M);
  }, [w, h, d]);
  return <primitive object={geo} attach="geometry" />;
}

function FixtureMesh({ f, low, snapped }: { f: Fixture; low: boolean; snapped?: boolean }) {
  const shape = useMemo(() => fixtureShape(f), [f]);
  useEffect(() => () => void (shape?.obj && disposeObject(shape.obj)), [shape]);
  const z1 = low ? Math.min(f.z1, 110) : f.z1;
  if (f.z0 >= z1 || f.kind === 'outlet') {
    if (f.kind !== 'outlet') return null;
  }
  const col = f.kind === 'radiator' ? '#f4f4f2' : f.kind === 'kitchen' ? '#eceae4' : f.kind === 'pillar' ? '#f3f2ef' : f.kind === 'outlet' ? '#ffffff' : f.kind === 'closet' ? '#f5f5f2' : '#e7e8e6';
  const h = Math.max(1, z1 - f.z0);
  return (
    <group position={[f.x * M, 0, f.y * M]} rotation={[0, (-f.rot * Math.PI) / 180, 0]}>
      {shape && !low ? (
        <group position={[0, f.z0 * M, 0]}>{shape.obj ? <primitive object={shape.obj} /> : <FurnitureObject type={shape.type!} spec={shape.spec!} dims={shape.dims!} />}</group>
      ) : (
        <mesh position={[0, (f.z0 + h / 2) * M, 0]} castShadow receiveShadow>
          {/* 1 mm più piccolo per lato: il cielo dell'armadio a muro non coincide col taglio del muro (sfarfallio) */}
          <boxGeometry args={[(f.w - 0.2) * M, (h - 0.2) * M, (Math.max(f.d, 1) - 0.2) * M]} />
          <meshStandardMaterial color={col} roughness={0.6} />
        </mesh>
      )}
      {snapped && <SnapGlow w={f.w} d={Math.max(f.d, 1)} h={h + f.z0} />}
    </group>
  );
}

/** armadi a muro, cucine e frigoriferi fissi si costruiscono come i mobili del catalogo; il termosifone a colonne */
function fixtureShape(f: Fixture): { type?: string; spec?: ModelSpec; dims?: Dims; obj?: THREE.Group } | null {
  // 1 mm di aria per lato: fianchi e cielo non coincidono con i muri attorno (sfarfallio)
  const [w, d, h] = [f.w - 0.2, Math.max(f.d, 1) - 0.2, f.z1 - f.z0 - 0.2];
  if (f.kind === 'radiator') {
    // l'asse lungo può essere la profondità: le colonne corrono sempre lungo il muro
    const obj = buildFromPieces(radiatorPieces(Math.max(w, d), Math.min(w, d), h), { body: 'laminato-bianco' });
    if (d > w) obj.rotation.y = Math.PI / 2;
    return { obj };
  }
  const type = f.kind === 'closet' ? 'wardrobe' : f.kind === 'kitchen' && f.z0 < 20 ? 'kitchen-base' : f.kind === 'kitchen' ? 'kitchen-wall' : f.kind === 'appliance' && /frig/i.test(f.label) && h > 120 ? 'fridge' : null;
  if (!type || w < 25 || d < 25) return null;
  const run = type === 'kitchen-base' ? kitchenRun(w) : type === 'kitchen-wall' ? kitchenWallRun(w) : undefined;
  const m = genericModel({ id: f.id, type, x: 0, y: 0, rot: 0, w, d, h, ...(run ? { config: { modules: run } } : {}) });
  return m && validateSpec(m.spec, m.dims).errors.length === 0 ? { type, spec: m.spec, dims: m.dims } : null;
}

function radiatorPieces(w: number, d: number, h: number): Piece[] {
  const n = Math.max(3, Math.round(w / 5));
  const p = w / n;
  const t = Math.min(2.6, d * 0.4);
  const out: Piece[] = [];
  const add = (shape: Piece['shape'], x: number, y: number, z: number, pw: number, pd: number, ph: number, extra: Partial<Piece> = {}) => out.push({ shape, x, y, z, w: pw, d: pd, h: ph, mat: 'laminato-bianco', ...extra });
  for (let k = 0; k < n; k++) for (const s of d > 6 ? [-1, 1] : [0]) add('cyl', -w / 2 + p * (k + 0.5), s * (d / 2 - t / 2 - 0.3), 1.5, t, t, h - 3);
  for (const z of [0, h - 4]) add('rbox', 0, 0, z, w, d - 0.4, 4, { r: 1.4 });
  add('cyl', w / 2 - 2, d / 2 - 1.5, 1, 3.4, 3.4, 5, { mat: 'inox' });
  return out;
}

/** colore della faccia di un muro: la pittura della stanza su cui si affaccia */
type Look = { color?: string; finish?: WallFinish } | undefined;
/** per ogni muro, i tratti delle due facce con l'aspetto della stanza su cui danno */
function faceLooks(p: Project) {
  const res = new Map<string, [{ s0: number; s1: number; look: Look }[], { s0: number; s1: number; look: Look }[]]>();
  for (const w of p.walls) {
    const one = (side: 1 | -1) => faceSpans(p, w, side).map((t) => ({ s0: t.s0, s1: t.s1, look: faceLook(w, side, t.room) }));
    res.set(w.id, [one(1), one(-1)]);
  }
  return res;
}

/**
 * Pezzo di muro con le UV delle due facce in centimetri lungo il muro e in altezza:
 * così carta da parati, mattoni e piastrelle hanno la loro misura vera e continuano fra un pezzo e l'altro.
 */
const boxCache = new Map<string, THREE.BoxGeometry>();
function wallBox(L: number, H: number, T: number, sC: number, zC: number, rep: [number, number]) {
  const key = [L, H, T, sC, zC, rep[0], rep[1]].map((n) => Math.round(n * 10)).join('|');
  let geo = boxCache.get(key);
  if (geo) return geo;
  geo = new THREE.BoxGeometry(L * M, H * M, T * M);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  // facce +z (vertici 16-19) e -z (20-23): i due lati del muro
  for (let i = 16; i < 24; i++) {
    const s = sC + pos.getX(i) / M;
    const z = zC + pos.getY(i) / M;
    uv.setXY(i, (i < 20 ? s : -s) / rep[0], z / rep[1]);
  }
  uv.needsUpdate = true;
  boxCache.set(key, geo);
  return geo;
}

const DOOR_COLOR = Object.fromEntries(DOOR_STYLES.map((d) => [d.id, d.color]));
const WIN_COLOR = Object.fromEntries(WINDOW_STYLES.map((d) => [d.id, d.color]));
const matCache = new Map<string, THREE.Material>();
function flatMat(color: string, rough = 0.5, metal = 0) {
  const k = `${color}|${rough}|${metal}`;
  let m = matCache.get(k);
  if (!m) matCache.set(k, (m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal })));
  return m;
}
const glassMat = new THREE.MeshPhysicalMaterial({ color: '#eef5f8', transparent: true, opacity: 0.22, roughness: 0.02, metalness: 0, ior: 1.5, reflectivity: 0.5 });
const frostMat = new THREE.MeshPhysicalMaterial({ color: '#f4f7f8', transparent: true, opacity: 0.72, roughness: 0.55 });
const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
const hitSelMat = new THREE.MeshBasicMaterial({ color: '#ff7a45', transparent: true, opacity: 0.22, depthWrite: false });

/** anta di porta, in coordinate locali: x lungo l'anta (0 = cerniera), y in altezza, z spessore */
function DoorLeaf({ len, h, style }: { len: number; h: number; style: OpeningStyle }) {
  const col = DOOR_COLOR[style] ?? DOOR_COLOR.liscia;
  const body = flatMat(col, style === 'noce' || style === 'legno' ? 0.6 : 0.45);
  const handle = flatMat(style === 'nera' ? '#c9a45c' : '#bfc3c6', 0.25, 1);
  const T = 4;
  const parts: JSX.Element[] = [];
  if (style === 'vetro' || style === 'nera') {
    const fw = style === 'nera' ? 4 : 7;
    const fm = style === 'nera' ? flatMat('#25272a', 0.4, 0.4) : flatMat('#ecebe6', 0.45);
    parts.push(
      <mesh key="t" position={[(len / 2) * M, (h - fw / 2) * M, 0]} material={fm} castShadow><boxGeometry args={[len * M, fw * M, T * M]} /></mesh>,
      <mesh key="b" position={[(len / 2) * M, (fw / 2) * M, 0]} material={fm}><boxGeometry args={[len * M, fw * M, T * M]} /></mesh>,
      <mesh key="l" position={[(fw / 2) * M, (h / 2) * M, 0]} material={fm} castShadow><boxGeometry args={[fw * M, h * M, T * M]} /></mesh>,
      <mesh key="r" position={[(len - fw / 2) * M, (h / 2) * M, 0]} material={fm}><boxGeometry args={[fw * M, h * M, T * M]} /></mesh>,
      <mesh key="g" position={[(len / 2) * M, (h / 2) * M, 0]} material={style === 'vetro' ? frostMat : glassMat}><boxGeometry args={[(len - fw * 2) * M, (h - fw * 2) * M, 0.8 * M]} /></mesh>,
    );
    if (style === 'nera') for (const k of [1, 2, 3]) parts.push(<mesh key={`bar${k}`} position={[(len / 2) * M, ((h * k) / 4) * M, 0]} material={fm}><boxGeometry args={[len * M, 2 * M, T * M]} /></mesh>);
  } else {
    parts.push(
      <mesh key="leaf" position={[(len / 2) * M, (h / 2) * M, 0]} material={body} castShadow>
        <boxGeometry args={[len * M, h * M, T * M]} />
      </mesh>,
    );
    if (style === 'pantografata') {
      // due specchiature in rilievo per faccia
      const pm = flatMat('#e4e1d8', 0.5);
      for (const z of [1, -1])
        for (const [y0, y1] of [[h * 0.52, h - 14], [14, h * 0.45]])
          parts.push(
            <mesh key={`p${z}${y0}`} position={[(len / 2) * M, ((y0 + y1) / 2) * M, z * (T / 2 + 0.3) * M]} material={pm}>
              <boxGeometry args={[(len - 22) * M, (y1 - y0) * M, 0.6 * M]} />
            </mesh>,
          );
    }
  }
  // maniglia su entrambe le facce
  for (const z of [1, -1])
    parts.push(
      <mesh key={`h${z}`} position={[(len - 7) * M, 105 * M, z * (T / 2 + 2) * M]} material={handle}>
        <boxGeometry args={[12 * M, 1.6 * M, 1.6 * M]} />
      </mesh>,
    );
  return <>{parts}</>;
}

/**
 * Bordo di un terrazzo: parapetto in muratura con copertina, ringhiera in metallo (montanti, corrimano, bacchette)
 * o parapetto in vetro. I pezzi ripetuti sono uniti in una sola geometria: tante bacchette, una sola mesh.
 */
const railMetal = new THREE.MeshStandardMaterial({ color: '#3c4044', roughness: 0.45, metalness: 0.4 });
const railPlaster = new THREE.MeshStandardMaterial({ color: '#ece8e0', roughness: 0.9 });
const railStone = new THREE.MeshStandardMaterial({ color: '#d9d4ca', roughness: 0.6 });
// copie: i muri hanno il loro polygon offset (vedi Arch) e non devono toccare i materiali dei mobili
const railWood = materialFor('teak').clone();
const railLeaf = materialFor('foglie').clone();
const railNet = new THREE.MeshStandardMaterial({ color: '#4d6b45', roughness: 0.7, metalness: 0.2, transparent: true, opacity: 0.55, side: THREE.DoubleSide });

function Railing({ p, wallId }: { p: Project; wallId: string }) {
  const w = p.walls.find((x) => x.id === wallId)!;
  const g = wallGeom(p, w);
  const ang = -Math.atan2(g.dir.y, g.dir.x);
  const H = w.height;
  const ops = p.openings.filter((o) => o.wallId === w.id);
  const opKey = ops.map((o) => `${o.kind}:${o.offset}:${o.width}:${o.height}`).join('|');
  const parts = useMemo(() => {
    const L: Record<'metal' | 'glass' | 'wall' | 'stone' | 'wood' | 'leaf' | 'net', THREE.BufferGeometry[]> = { metal: [], glass: [], wall: [], stone: [], wood: [], leaf: [], net: [] };
    // box lungo il muro: s da a verso b, z da terra, t spessore
    const box = (list: THREE.BufferGeometry[], s0: number, s1: number, z0: number, z1: number, t: number, y = 0) => {
      if (s1 - s0 < 0.1 || z1 - z0 < 0.1) return;
      const geo = new THREE.BoxGeometry((s1 - s0) * M, (z1 - z0) * M, t * M);
      geo.translate(((s0 + s1) / 2 - g.length / 2) * M, ((z0 + z1) / 2) * M, y * M);
      list.push(geo);
    };
    // tratti pieni tra le aperture (i cancelli stanno nei buchi)
    const cuts = ops.map((o) => [o.offset - o.width / 2, o.offset + o.width / 2] as [number, number]).sort((x, y) => x[0] - y[0]);
    const segs: [number, number][] = [];
    let cur = 0;
    for (const [c0, c1] of cuts) {
      if (c0 > cur) segs.push([cur, c0]);
      cur = Math.max(cur, c1);
    }
    if (cur < g.length) segs.push([cur, g.length]);
    for (const [a, b] of segs) {
      const len = b - a;
      if (w.rail === 'parapet') {
        box(L.wall, a, b, 0, H - 5, w.thickness);
        box(L.stone, a - 2, b + 2, H - 5, H, w.thickness + 4);
      } else if (w.rail === 'hedge') {
        // siepe: base piena e bordo superiore mosso
        box(L.leaf, a + 4, b - 4, 0, H - 12, w.thickness);
        const n = Math.max(1, Math.round(len / 45));
        for (let k = 0; k < n; k++) {
          const s0 = a + 4 + ((len - 8) * k) / n;
          const s1 = a + 4 + ((len - 8) * (k + 1)) / n;
          box(L.leaf, s0, s1, H - 14, H - 4 + ((k * 7) % 3) * 4, w.thickness - 6 + (k % 2) * 4);
        }
      } else if (w.rail === 'wood' || w.rail === 'net') {
        const step = w.rail === 'wood' ? 180 : 250;
        const n = Math.max(1, Math.ceil(len / step));
        for (let k = 0; k <= n; k++) {
          const s = Math.min(b - 4.5, Math.max(a + 4.5, a + (len * k) / n));
          box(L.metal, s - (w.rail === 'wood' ? 4.5 : 2.5), s + (w.rail === 'wood' ? 4.5 : 2.5), 0, H, w.rail === 'wood' ? 9 : 5);
        }
        if (w.rail === 'wood') {
          for (let z = 4; z < H - 6; z += 15) box(L.wood, a, b, z, z + 12.5, 2.2, 1.5);
          box(L.wood, a, b, H - 4, H, 6);
        } else {
          box(L.net, a, b, 4, H - 4, 0.6);
          box(L.metal, a, b, H - 4, H - 2, 1.2);
          box(L.metal, a, b, 4, 6, 1.2);
        }
      } else {
        const posts = Math.max(1, Math.ceil(len / (w.rail === 'glass' ? 150 : 120)));
        for (let k = 0; k <= posts; k++) {
          const s = Math.min(b - 2, Math.max(a + 2, a + (len * k) / posts));
          box(L.metal, s - 2, s + 2, 0, H - 4, 4);
        }
        box(L.metal, a, b, H - 4, H, 6);
        if (w.rail === 'glass') box(L.glass, a + 2, b - 2, 6, H - 6, 1.2);
        else {
          box(L.metal, a, b, 8, 11, 3);
          for (let s = a + 8; s < b - 4; s += 11) box(L.metal, s - 0.6, s + 0.6, 11, H - 4, 1.2);
        }
      }
    }
    // cancelli: porta = cancello pedonale, scorrevole = cancello carrabile; il varco resta aperto
    for (const o of ops) {
      if (o.kind !== 'door' && o.kind !== 'sliding') continue;
      const s0 = o.offset - o.width / 2;
      const s1 = o.offset + o.width / 2;
      const gh = Math.min(o.height, Math.max(120, H));
      box(L.metal, s0 - 6, s0, 0, gh + 10, 8);
      box(L.metal, s1, s1 + 6, 0, gh + 10, 8);
      if (w.rail === 'wood') {
        box(L.metal, s0 + 1, s1 - 1, 4, 7, 4);
        box(L.metal, s0 + 1, s1 - 1, gh - 3, gh, 4);
        for (let z = 9; z < gh - 6; z += 15) box(L.wood, s0 + 2, s1 - 2, z, z + 12.5, 2.2);
      } else {
        box(L.metal, s0 + 1, s1 - 1, 6, 10, 4);
        box(L.metal, s0 + 1, s1 - 1, gh - 4, gh, 4);
        for (let s = s0 + 7; s < s1 - 4; s += 12) box(L.metal, s - 0.8, s + 0.8, 10, gh - 4, 1.6);
      }
    }
    const merge = (l: THREE.BufferGeometry[]) => (l.length ? mergeGeometries(l) : null);
    return Object.fromEntries(Object.entries(L).map(([k, v]) => [k, merge(v)])) as Record<keyof typeof L, THREE.BufferGeometry | null>;
  }, [w.rail, w.thickness, H, g.length, opKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = { x: (g.a.x + g.b.x) / 2, y: (g.a.y + g.b.y) / 2 };
  const pick = (e: { stopPropagation: () => void; delta: number }) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    useStore.getState().select({ kind: 'wall', id: w.id });
  };
  return (
    <group position={[c.x * M, 0, c.y * M]} rotation={[0, ang, 0]} onClick={pick}>
      {parts.wall && <mesh geometry={parts.wall} material={railPlaster} castShadow receiveShadow />}
      {parts.stone && <mesh geometry={parts.stone} material={railStone} castShadow receiveShadow />}
      {parts.metal && <mesh geometry={parts.metal} material={railMetal} castShadow />}
      {parts.glass && <mesh geometry={parts.glass} material={glassMat} />}
      {parts.wood && <mesh geometry={parts.wood} material={railWood} castShadow receiveShadow />}
      {parts.leaf && <mesh geometry={parts.leaf} material={railLeaf} castShadow receiveShadow />}
      {parts.net && <mesh geometry={parts.net} material={railNet} />}
    </group>
  );
}

function Walls({ p, low }: { p: Project; low: boolean }) {
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ color: DEFAULT_WALL, roughness: 0.9 }), []);
  const paintCache = useMemo(() => new Map<string, THREE.MeshStandardMaterial>(), []);
  const paint = (side?: { color?: string; finish?: WallFinish }) => {
    const hex = side?.color;
    if (side?.finish && side.finish !== 'paint') return finishMaterial(side.finish, hex ?? DEFAULT_WALL, !hex || hex.toLowerCase() === DEFAULT_WALL);
    if (!hex || hex === DEFAULT_WALL) return wallMat;
    let m = paintCache.get(hex);
    if (!m) paintCache.set(hex, (m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88 })));
    return m;
  };
  const sel = useStore((s) => s.sel);
  const looks = useMemo(() => faceLooks(p), [p.walls, p.rooms, p.nodes]); // eslint-disable-line react-hooks/exhaustive-deps
  const skirtMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f7f6f2', roughness: 0.35 }), []);
  // la sezione dei muri, vista dall'alto, è scura come il «poché» delle piante: le stanze si leggono a colpo d'occhio
  const capMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3b404b', roughness: 0.8 }), []);
  const cut = (h: number) => (low ? Math.min(h, 110) : h);
  return (
    <group>
      {p.walls.map((w) => {
        if (w.rail) return <Railing key={w.id} p={p} wallId={w.id} />;
        const g = wallGeom(p, w);
        const ang = -Math.atan2(g.dir.y, g.dir.x);
        // le facce +z / -z del box sono i due lati del muro: ogni tratto ha la finitura della stanza su cui dà,
        // così il colore si ferma dove finisce la stanza anche se il muro continua
        const [fPos, fNeg] = looks.get(w.id) ?? [[], []];
        const lookAt = (fs: { s0: number; s1: number; look: Look }[], s: number) => fs.find((t) => s >= t.s0 && s <= t.s1)?.look;
        const cuts = [...new Set([...fPos, ...fNeg].flatMap((t) => [t.s0, t.s1]))].sort((x, y) => x - y);
        const repOf = (f?: WallFinish): [number, number] => (f && f !== 'paint' ? [FINISH_REP[f].rep, FINISH_REP[f].repV] : [100, 100]);
        const box = (s0: number, s1: number, z0: number, z1: number, mat: THREE.Material, t = w.thickness, key = ''): JSX.Element | null => {
          if (mat === wallMat) {
            const inner = cuts.filter((c) => c > s0 + 0.5 && c < s1 - 0.5);
            if (inner.length) {
              const xs = [s0, ...inner, s1];
              return <Fragment key={key}>{xs.slice(1).map((e, i) => box1(xs[i], e, z0, z1, mat, t, `${key}-${i}`))}</Fragment>;
            }
          }
          return box1(s0, s1, z0, z1, mat, t, key);
        };
        const box1 = (s0: number, s1: number, z0: number, z1: number, mat: THREE.Material, t: number, key: string) => {
          const zt = cut(z1);
          if (zt - z0 < 0.5 || s1 - s0 < 0.2) return null;
          const c = { x: g.a.x + g.dir.x * ((s0 + s1) / 2), y: g.a.y + g.dir.y * ((s0 + s1) / 2) };
          const top = z1 >= w.height - 0.01 ? capMat : wallMat;
          const sPos = lookAt(fPos, (s0 + s1) / 2);
          const sNeg = lookAt(fNeg, (s0 + s1) / 2);
          // le due facce possono avere ripetizioni diverse: si usa quella della faccia con un rivestimento
          const rep = sPos?.finish && sPos.finish !== 'paint' ? repOf(sPos.finish) : repOf(sNeg?.finish);
          const m = mat === wallMat ? [wallMat, wallMat, top, wallMat, paint(sPos), paint(sNeg)] : mat;
          return (
            <mesh
              key={key}
              position={[c.x * M, ((z0 + zt) / 2) * M, c.y * M]}
              rotation={[0, ang, 0]}
              material={m}
              geometry={wallBox(s1 - s0, zt - z0, t, (s0 + s1) / 2, (z0 + zt) / 2, rep)}
              castShadow
              receiveShadow
              onClick={
                mat === wallMat
                  ? (e) => {
                      // tocco su una faccia del muro: si seleziona quella parete (per colorarla da sola)
                      const nz = e.face?.normal.z ?? 0;
                      if (Math.abs(nz) < 0.5 || e.delta > 6) return;
                      e.stopPropagation();
                      const st = useStore.getState();
                      const side = nz > 0 ? 1 : -1;
                      // la stanza da cui la si guarda: quella appena davanti al punto toccato
                      const pt = { x: e.point.x / M + g.n.x * side * 8, y: e.point.z / M + g.n.y * side * 8 };
                      st.select({ kind: 'wall', id: w.id });
                      st.set({ wallSide: side, wallRoom: roomAt(st.project, pt)?.id ?? null, panel: 'inspector' });
                    }
                  : undefined
              }
            />
          );
        };
        // un pezzo qualsiasi (telai, ante) posato sul muro: s lungo il muro, off verso la normale
        const piece = (key: string, s0: number, s1: number, z0: number, z1: number, t: number, mat: THREE.Material, off = 0) => {
          const zt = cut(z1);
          if (zt - z0 < 0.5 || s1 - s0 < 0.2) return null;
          const cs = (s0 + s1) / 2;
          return (
            <mesh key={key} position={[(g.a.x + g.dir.x * cs + g.n.x * off) * M, ((z0 + zt) / 2) * M, (g.a.y + g.dir.y * cs + g.n.y * off) * M]} rotation={[0, ang, 0]} material={mat} castShadow>
              <boxGeometry args={[(s1 - s0) * M, (zt - z0) * M, t * M]} />
            </mesh>
          );
        };
        return (
          <group key={w.id}>
            {solidSpans(p, w).map((s, i) => box(s.s0, s.s1, 0, w.height, wallMat, w.thickness, `s${i}`))}
            {/* battiscopa da 8 cm su entrambe le facce */}
            {solidSpans(p, w).map((s, i) => box(s.s0, s.s1, 0, 8, skirtMat, w.thickness + 2.4, `b${i}`))}
            {openingsOf(p, w.id).map((o) => {
              const s0 = o.offset - o.width / 2;
              const s1 = o.offset + o.width / 2;
              const isWin = o.kind === 'window' || o.kind === 'window-fixed';
              const top = o.kind === 'gap' ? o.height : o.sill + o.height;
              const parts: (JSX.Element | null)[] = [box(s0, s1, top, w.height, wallMat, w.thickness, 'lintel')];
              // soglia in pietra nel varco delle porte: tra i pavimenti delle due stanze non resta un buco
              if (!isWin) parts.push(box(s0, s1, 0, 0.5, sogliaMat, w.thickness + 0.4, 'soglia'));
              if (isWin) {
                const fm = flatMat(WIN_COLOR[o.style ?? 'antracite'] ?? WIN_COLOR.antracite, o.style === 'legno' ? 0.6 : 0.4, o.style === 'alluminio' ? 0.6 : 0);
                const mech = o.kind === 'window-fixed' ? 'fixed' : (o.mech ?? 'swing');
                const z0 = o.sill;
                parts.push(box(s0, s1, 0, o.sill, wallMat, w.thickness, 'sill'));
                // davanzale in pietra sporgente
                if (o.sill > 5) parts.push(piece('ds', s0 - 3, s1 + 3, o.sill - 3, o.sill, w.thickness + 6, flatMat('#e6e2da', 0.5)));
                parts.push(piece('fb', s0, s1, z0, z0 + 5, 6, fm), piece('ft', s0, s1, top - 5, top, 6, fm), piece('fl', s0, s0 + 5, z0, top, 6, fm), piece('fr', s1 - 5, s1, z0, top, 6, fm));
                if (mech === 'slide') {
                  // due ante sfalsate in profondità che si sovrappongono al centro
                  const m = o.offset;
                  parts.push(piece('a1', s0 + 5, m + 4, z0 + 5, top - 5, 2.5, glassMat, -1.6), piece('a1f', m, m + 4, z0 + 5, top - 5, 3, fm, -1.6));
                  parts.push(piece('a2', m - 4, s1 - 5, z0 + 5, top - 5, 2.5, glassMat, 1.6), piece('a2f', m - 4, m, z0 + 5, top - 5, 3, fm, 1.6));
                } else {
                  parts.push(piece('g', s0 + 5, s1 - 5, z0 + 5, top - 5, 1, glassMat));
                  if (o.leaves === 2 && mech === 'swing') parts.push(piece('mid', o.offset - 3, o.offset + 3, z0 + 5, top - 5, 6, fm));
                  if (mech === 'tilt') parts.push(piece('tb', s0 + 5, s1 - 5, top - 9, top - 5, 6, fm));
                  // traverso per le portafinestre
                  if (o.sill <= 5 && o.height > 200) parts.push(piece('tr', s0 + 5, s1 - 5, z0 + 5, z0 + 20, 6, fm));
                  if (mech !== 'fixed') {
                    const hm = flatMat('#c9ccce', 0.25, 1);
                    const hs = mech === 'tilt' ? [o.offset] : o.leaves === 2 ? [o.offset - 6] : [o.hinge === 'end' ? s0 + 9 : s1 - 9];
                    for (const hx of hs) parts.push(mech === 'tilt' ? piece(`hd${hx}`, hx - 6, hx + 6, top - 12, top - 10, 2, hm, (w.thickness / 2 - 1) * o.side) : piece(`hd${hx}`, hx - 1, hx + 1, z0 + Math.min(o.height / 2, 110) - 6, z0 + Math.min(o.height / 2, 110) + 6, 2, hm, 4 * o.side));
                  }
                }
              } else if (o.kind !== 'gap') {
                const style = o.style ?? 'liscia';
                // coprifilo attorno al vano, sulle due facce
                const cf = flatMat(style === 'vetro' || style === 'nera' ? '#ecebe6' : (DOOR_COLOR[style] ?? '#f4f3ef'), 0.45);
                parts.push(piece('cl', s0 - 7, s0, 0, top + 7, w.thickness + 3, cf), piece('cr', s1, s1 + 7, 0, top + 7, w.thickness + 3, cf), piece('ct', s0 - 7, s1 + 7, top, top + 7, w.thickness + 3, cf));
                if (!low) {
                  const h = o.height - 2;
                  const leafAt = (hs: number, sign: 1 | -1, len: number, deg: number, key: string) => {
                    const hx = g.a.x + g.dir.x * hs + g.n.x * g.half * o.side;
                    const hy = g.a.y + g.dir.y * hs + g.n.y * g.half * o.side;
                    const a = (deg * Math.PI) / 180;
                    const dx = g.dir.x * sign * Math.cos(a) + g.n.x * o.side * Math.sin(a);
                    const dy = g.dir.y * sign * Math.cos(a) + g.n.y * o.side * Math.sin(a);
                    return (
                      <group key={key} position={[hx * M, 0, hy * M]} rotation={[0, -Math.atan2(dy, dx), 0]}>
                        <DoorLeaf len={len} h={h} style={style} />
                      </group>
                    );
                  };
                  if (o.kind === 'door') {
                    if (o.leaves === 2) parts.push(leafAt(s0, 1, o.width / 2 - 3, 70, 'l1'), leafAt(s1, -1, o.width / 2 - 3, 70, 'l2'));
                    else parts.push(o.hinge === 'end' ? leafAt(s1, -1, o.width - 6, 75, 'l') : leafAt(s0, 1, o.width - 6, 75, 'l'));
                  } else {
                    // scorrevole: aperta per metà, verso il lato scelto; esterna davanti al muro, a scomparsa dentro
                    const dir = o.hinge === 'end' ? 1 : -1;
                    const sh = o.width * 0.45 * dir;
                    const ls = s0 + sh;
                    const off = o.pocket ? 0 : (g.half + 3) * o.side;
                    parts.push(
                      <group key="sl" position={[(g.a.x + g.dir.x * ls + g.n.x * off) * M, 0, (g.a.y + g.dir.y * ls + g.n.y * off) * M]} rotation={[0, ang, 0]}>
                        <DoorLeaf len={o.width} h={h} style={style} />
                      </group>,
                    );
                    if (!o.pocket) parts.push(piece('rail', Math.min(s0, s0 + sh) - 4, Math.max(s1, s1 + sh) + 4, top + 1, top + 5, 3, flatMat('#9a9da0', 0.3, 0.8), (g.half + 3) * o.side));
                  }
                }
              }
              // il vano intero si tocca per selezionare la porta o la finestra
              const selected = sel?.kind === 'opening' && sel.id === o.id;
              const hz = Math.max(4, cut(top));
              const cs = (s0 + s1) / 2;
              parts.push(
                <mesh
                  key="hit"
                  userData={{ overlay: true }}
                  position={[(g.a.x + g.dir.x * cs) * M, (hz / 2) * M, (g.a.y + g.dir.y * cs) * M]}
                  rotation={[0, ang, 0]}
                  material={selected ? hitSelMat : hitMat}
                  onClick={(e) => {
                    e.stopPropagation();
                    useStore.getState().select({ kind: 'opening', id: o.id });
                    useStore.getState().set({ panel: 'inspector' });
                  }}
                >
                  <boxGeometry args={[o.width * M, hz * M, (w.thickness + 6) * M]} />
                </mesh>,
              );
              return <group key={o.id}>{parts}</group>;
            })}
          </group>
        );
      })}
    </group>
  );
}

const sogliaMat = new THREE.MeshStandardMaterial({ color: '#d8d2c6', roughness: 0.45 });

function Floors({ p }: { p: Project }) {
  return (
    <group>
      {p.rooms.map((r) => {
        const poly = roomPolygon(p, r);
        if (poly.length < 3) return null;
        const shape = new THREE.Shape(poly.map((q) => new THREE.Vector2(q.x * M, q.y * M)));
        const geo = new THREE.ShapeGeometry(shape);
        // UV in metri veri: le doghe e le piastrelle hanno le loro misure reali
        const rep = FLOOR_REPEAT_M[r.floor];
        const pos = geo.attributes.position;
        const uv = geo.attributes.uv;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / rep, pos.getY(i) / rep);
        const maps = floorMaps(r.floor);
        return (
          <mesh
            key={r.id}
            geometry={geo}
            rotation={[Math.PI / 2, 0, 0]}
            position={[0, 0.002, 0]}
            receiveShadow
            onClick={(e) => {
              // tocco sul pavimento: si seleziona la stanza (pavimento e pareti si cambiano da lì)
              if (e.delta > 6) return;
              e.stopPropagation();
              useStore.getState().select({ kind: 'room', id: r.id });
            }}
          >
            <meshStandardMaterial map={maps.map} roughnessMap={maps.roughnessMap} normalMap={maps.normalMap} normalScale={new THREE.Vector2(0.6, 0.6)} roughness={maps.photo ? 0.95 : FLOOR_ROUGH[r.floor] * 1.6} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
}

const roofUnder = new THREE.MeshStandardMaterial({ color: '#8f6c4c', roughness: 0.8 });
const roofFlatUnder = new THREE.MeshStandardMaterial({ color: '#e7e2d9', roughness: 0.9 });
const roofGutter = new THREE.MeshStandardMaterial({ color: '#4a4f54', roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide });
const roofCoping = new THREE.MeshStandardMaterial({ color: '#d9d4ca', roughness: 0.7 });
const coverMats = new Map<string, THREE.MeshStandardMaterial>();
const gableMats = new Map<string, THREE.MeshStandardMaterial>();

/** tetti: si vedono quando non c'è un piano sopra quello attivo che passi sotto la loro gronda; con le pareti basse si tolgono */
function Roofs({ p }: { p: Project }) {
  const all = allLevels(p);
  const cur = all.find((l) => l.active)!;
  const above = all.filter((l) => l.level.elev > cur.level.elev);
  const shown = (p.roofs ?? []).filter((r) => above.every((l) => l.level.elev >= r.z - 1));
  return (
    <group position={[0, -cur.level.elev * M, 0]}>
      {shown.map((r) => (
        <RoofMesh key={r.id} r={r} />
      ))}
    </group>
  );
}

function RoofMesh({ r }: { r: Roof }) {
  const geo = useMemo(() => roofGeometry(r), [r]);
  useEffect(() => () => Object.values(geo).forEach((g) => g?.dispose()), [geo]);
  let cover = coverMats.get(r.cover);
  if (!cover) {
    const maps = roofMaps(r.cover);
    cover = new THREE.MeshStandardMaterial({ map: maps.map, roughnessMap: maps.roughnessMap, roughness: r.cover === 'lamiera' ? 0.5 : 0.9, metalness: r.cover === 'lamiera' ? 0.35 : 0 });
    coverMats.set(r.cover, cover);
  }
  const gc = r.gableColor ?? DEFAULT_WALL;
  let gable = gableMats.get(gc);
  if (!gable) gableMats.set(gc, (gable = new THREE.MeshStandardMaterial({ color: gc, roughness: 0.9 })));
  const pick = (e: { stopPropagation: () => void; delta: number }) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    window.dispatchEvent(new CustomEvent('cista-roof', { detail: r.id }));
  };
  return (
    <group onClick={pick}>
      {geo.top && <mesh geometry={geo.top} material={cover} castShadow receiveShadow />}
      {geo.under && <mesh geometry={geo.under} material={r.kind === 'flat' ? roofFlatUnder : roofUnder} castShadow receiveShadow />}
      {geo.gables && <mesh geometry={geo.gables} material={gable} castShadow receiveShadow />}
      {geo.gutter && <mesh geometry={geo.gutter} material={roofGutter} castShadow />}
      {geo.parapet && <mesh geometry={geo.parapet} material={roofCoping} castShadow receiveShadow />}
    </group>
  );
}

/**
 * Gli altri piani della casa: quelli sotto il piano attivo si vedono interi, impilati alla loro quota,
 * come in una sezione; quelli sopra restano nascosti per poter guardare dentro.
 * Sotto il piano attivo c'è il solaio, così il piano «galleggia» sulla casa come nella realtà.
 */
function OtherLevels({ p }: { p: Project }) {
  const all = allLevels(p);
  const cur = all.find((l) => l.active)!;
  const below = all.filter((l) => l.level.elev < cur.level.elev);
  const slab = useMemo(() => {
    if (!below.length) return null;
    return p.rooms
      .map((r) => roomPolygon(p, r))
      .filter((poly) => poly.length > 2)
      .map((poly) => {
        const shape = new THREE.Shape(grow(poly, 12).map((q) => new THREE.Vector2(q.x * M, q.y * M)));
        return new THREE.ExtrudeGeometry(shape, { depth: SLAB * M, bevelEnabled: false });
      });
  }, [p.rooms, p.nodes, below.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      {slab?.map((g, i) => (
        <mesh key={i} geometry={g} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#e9e6e0" roughness={0.9} />
        </mesh>
      ))}
      {below.map((l) => {
        const q = { ...p, ...l.data };
        return (
          <group key={l.level.id} position={[0, (l.level.elev - cur.level.elev) * M, 0]}>
            <Floors p={q} />
            <Walls p={q} low={false} />
            <group userData={{ furniture: true }}>
              {q.fixtures.map((f) => (
                <FixtureMesh key={f.id} f={f} low={false} />
              ))}
              {linked(q.items).map((it) => (
                <ItemMesh key={it.id} it={it} selected={false} lifted={false} snapped={false} bad={false} ghost />
              ))}
            </group>
          </group>
        );
      })}
    </group>
  );
}

function Controls({ center, span }: { center: THREE.Vector3; span: number }) {
  const cam = useStore((s) => s.cam);
  const sel = useStore((s) => s.sel);
  const project = useStore((s) => s.project);
  const { camera, gl, invalidate, size, scene } = useThree();
  const ctl = useRef<OrbitControls>();
  const keys = useRef(new Set<string>());
  const look = useRef({ yaw: 0, pitch: 0 });

  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.1;
    // gesti come nelle app di arredo: un dito sposta la vista sul piano del pavimento,
    // due dita girano (spostandole insieme) e avvicinano (allargandole)
    c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    c.screenSpacePanning = false;
    c.maxPolarAngle = Math.PI * 0.49;
    c.addEventListener('change', () => invalidate());
    // muovere la vista (un dito o due) chiude l'anello di azioni dell'elemento selezionato
    let from: { p: THREE.Vector3; t: THREE.Vector3 } | null = null;
    c.addEventListener('start', () => (from = { p: camera.position.clone(), t: c.target.clone() }));
    c.addEventListener('end', () => (from = null));
    c.addEventListener('change', () => {
      if (!from || !useStore.getState().sel) return;
      if (camera.position.distanceTo(from.p) > 0.08 || c.target.distanceTo(from.t) > 0.08) {
        from = null;
        useStore.getState().select(null);
      }
    });
    ctl.current = c;
    return () => c.dispose();
  }, [camera, gl, invalidate]);

  useEffect(() => {
    const c = ctl.current!;
    if (cam === 'walk') {
      c.enabled = false;
      // parte dal centro della stanza selezionata o di quella con il mobile selezionato
      let start = center.clone();
      const room =
        sel?.kind === 'room'
          ? project.rooms.find((r) => r.id === sel.id)
          : sel?.kind === 'item'
            ? project.rooms.find((r) => {
                const it = project.items.find((i) => i.id === sel.id);
                if (!it) return false;
                const poly = roomPolygon(project, r);
                return poly.length > 2 && insidePoly(it, poly);
              })
            : undefined;
      if (room) {
        const lp = labelPoint(roomPolygon(project, room));
        start = new THREE.Vector3(lp.x * M, 0, lp.y * M);
      }
      camera.position.set(start.x, 1.6, start.z);
      look.current = { yaw: 0, pitch: -0.05 };
      (camera as THREE.PerspectiveCamera).fov = 70;
    } else {
      c.enabled = true;
      (camera as THREE.PerspectiveCamera).fov = 40;
      c.target.copy(center);
      // in verticale (telefono) l'angolo orizzontale è stretto: la camera si allontana per vedere tutta la casa
      const asp = size.width / Math.max(1, size.height);
      const d = Math.max(span, 5) * (asp < 1 ? 1.25 / Math.max(asp, 0.45) : 1);
      if (cam === 'top') camera.position.set(center.x, d * 1.6, center.z + 0.01);
      else camera.position.set(center.x + d * 0.5, d * 0.95, center.z + d * 0.9);
      c.update();
    }
    (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
    invalidate();
  }, [cam, center, span, size.width > size.height]); // eslint-disable-line react-hooks/exhaustive-deps

  // la vista non scappa via: il punto guardato resta entro la casa (più un margine)
  useEffect(() => {
    const c = ctl.current;
    if (!c) return;
    const lim = Math.max(span, 4) * 0.7;
    const clampT = () => {
      const t = c.target;
      const nx = Math.min(center.x + lim, Math.max(center.x - lim, t.x));
      const nz = Math.min(center.z + lim, Math.max(center.z - lim, t.z));
      if (nx !== t.x || nz !== t.z || t.y !== 0) {
        const dx = nx - t.x;
        const dz = nz - t.z;
        const dy = -t.y;
        t.set(nx, 0, nz);
        camera.position.x += dx;
        camera.position.y += dy;
        camera.position.z += dz;
      }
    };
    c.addEventListener('change', clampT);
    return () => c.removeEventListener('change', clampT);
  }, [center, span, camera]);

  // solo in sviluppo: i test e2e proiettano i mobili sullo schermo per trascinarli
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __cista3d: unknown }).__cista3d = { camera, gl, scene, invalidate, get controls() { return ctl.current; } };
  }, [camera, gl, scene, invalidate]);

  /*
   * spostare i mobili nel 3D senza toglierti la vista:
   * - tocco breve su un mobile = lo selezioni (pedana gialla: si può spostare; grigia col lucchetto: è bloccato)
   * - trascini un mobile GIÀ selezionato = lo sposti
   * - tieni premuto 0,35 s su un mobile qualsiasi = lo sollevi e lo sposti
   * - trascini altrove (o un mobile non selezionato senza aspettare) = sposti la vista; con due dita giri e avvicini
   */
  useEffect(() => {
    if (cam === 'walk') return;
    const host = gl.domElement.parentElement;
    if (!host) return;
    const ray = new THREE.Raycaster();
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    type G = { pid: number; id: string; px: { x: number; y: number }; start: THREE.Vector3; orig: { x: number; y: number }; mode: 'wait' | 'drag'; moved: boolean; timer?: number };
    let g: G | null = null;
    const pointers = new Set<number>();
    const cast = (e: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      return ray;
    };
    const hitItem = (e: PointerEvent) => {
      const rc = cast(e);
      for (const h of rc.intersectObjects(scene.children, true)) {
        let o: THREE.Object3D | null = h.object;
        let overlay = false;
        while (o && !o.userData.itemId) {
          if (o.userData.overlay) overlay = true;
          o = o.parent;
        }
        if (!o) {
          if (overlay) continue;
          return null; // il primo oggetto colpito è un muro o il pavimento
        }
        return { id: o.userData.itemId as string, locked: !!o.userData.locked, pt: rc.ray.intersectPlane(floor, new THREE.Vector3()) };
      }
      return null;
    };
    const startDrag = (cur: G) => {
      cur.mode = 'drag';
      if (ctl.current) ctl.current.enabled = false;
      const st = useStore.getState();
      st.select({ kind: 'item', id: cur.id });
      st.set({ lift: { id: cur.id, snapTo: [], wall: false } });
      navigator.vibrate?.(12);
      invalidate();
    };
    const stop = () => {
      if (!g) return;
      clearTimeout(g.timer);
      const wasDrag = g.mode === 'drag' && g.moved ? g.id : null;
      const lifted = g.mode === 'drag';
      g = null;
      if (ctl.current) ctl.current.enabled = true;
      if (lifted) useStore.getState().set({ lift: null });
      if (wasDrag) settle(wasDrag);
      invalidate();
    };
    const down = (e: PointerEvent) => {
      pointers.add(e.pointerId);
      if (pointers.size > 1) return stop(); // due dita: zoom/rotazione, mai spostamento
      if (g || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const h = hitItem(e);
      if (!h || !h.pt) return;
      const st = useStore.getState();
      const it = st.project.items.find((i) => i.id === h.id);
      if (!it) return;
      const selected = st.sel?.kind === 'item' && st.sel.id === h.id;
      g = { pid: e.pointerId, id: h.id, px: { x: e.clientX, y: e.clientY }, start: h.pt, orig: { x: it.x, y: it.y }, mode: 'wait', moved: false };
      if (h.locked) {
        g = null; // bloccato: il tocco lo seleziona soltanto (onClick) e la vista gira come al solito
        return;
      }
      if (selected) {
        // già in modifica: il dito lo prende subito, la vista resta ferma
        e.stopPropagation();
        e.preventDefault();
        host.setPointerCapture?.(e.pointerId);
        startDrag(g);
        return;
      }
      if (e.pointerType !== 'mouse') {
        // dito su un oggetto non selezionato: è sempre la vista che si muove.
        // Per spostarlo prima lo si tocca (si seleziona), poi lo si trascina.
        g = null;
        return;
      }
      const cur = g;
      cur.timer = window.setTimeout(() => g === cur && cur.mode === 'wait' && startDrag(cur), 350);
    };
    const move = (e: PointerEvent) => {
      if (!g || e.pointerId !== g.pid) return;
      if (g.mode === 'wait') {
        // si è mosso prima della pressione lunga: voleva girare la stanza
        if (Math.hypot(e.clientX - g.px.x, e.clientY - g.px.y) > 8) {
          clearTimeout(g.timer);
          g = null;
        }
        return;
      }
      // soglia in pixel: un tocco che trema non sposta l'oggetto
      if (!g.moved && Math.hypot(e.clientX - g.px.x, e.clientY - g.px.y) < 10) return;
      const pt = cast(e).ray.intersectPlane(floor, new THREE.Vector3());
      if (!pt) return;
      const dx = (pt.x - g.start.x) / M;
      const dy = (pt.z - g.start.z) / M;
      if (!g.moved && Math.hypot(dx, dy) < 2) return;
      const st = useStore.getState();
      if (!g.moved) {
        st.checkpoint();
        g.moved = true;
      }
      const d = g;
      let snap: { to: string[]; wall: boolean } | null = null;
      st.apply((p) => {
        const r = dragTo(p, d.id, d.orig.x + dx, d.orig.y + dy, e.shiftKey);
        snap = r;
        return r.p;
      }, false);
      const sn = snap as { to: string[]; wall: boolean } | null;
      if (sn) {
        const prev = st.lift;
        if (!prev || prev.wall !== sn.wall || prev.snapTo.join() !== sn.to.join()) st.set({ lift: { id: d.id, snapTo: sn.to, wall: sn.wall } });
      }
      invalidate();
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (!g || e.pointerId !== g.pid) return;
      stop();
    };
    host.addEventListener('pointerdown', down, { capture: true });
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    return () => {
      host.removeEventListener('pointerdown', down, { capture: true });
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      stop();
    };
  }, [cam, gl, camera, scene, invalidate]);

  useEffect(() => {
    if (cam !== 'walk') return;
    const el = gl.domElement;
    let last: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => (last = { x: e.clientX, y: e.clientY });
    const move = (e: PointerEvent) => {
      if (!last) return;
      look.current.yaw -= (e.clientX - last.x) * 0.005;
      look.current.pitch = Math.max(-1.2, Math.min(1.2, look.current.pitch - (e.clientY - last.y) * 0.005));
      last = { x: e.clientX, y: e.clientY };
      invalidate();
    };
    const up = () => (last = null);
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      keys.current.add(e.key.toLowerCase());
      invalidate();
    };
    const ku = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const pad = (e: Event) => {
      const k = (e as CustomEvent<string>).detail;
      keys.current.add(k);
      setTimeout(() => keys.current.delete(k), 220);
      invalidate();
    };
    el.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('keydown', kd);
    addEventListener('keyup', ku);
    addEventListener('cista-walk', pad);
    return () => {
      el.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('keydown', kd);
      removeEventListener('keyup', ku);
      removeEventListener('cista-walk', pad);
    };
  }, [cam, gl, invalidate]);

  useFrame((_, dt) => {
    if (cam === 'walk') {
      const k = keys.current;
      const fwd = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
      const side = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0);
      const turn = (k.has('arrowleft') ? 1 : 0) - (k.has('arrowright') ? 1 : 0);
      look.current.yaw += turn * dt * 1.6;
      const sp = 1.4 * Math.min(dt, 0.05);
      const { yaw, pitch } = look.current;
      camera.position.x += (-Math.sin(yaw) * fwd + Math.cos(yaw) * side) * sp;
      camera.position.z += (-Math.cos(yaw) * fwd - Math.sin(yaw) * side) * sp;
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      if (fwd || side || turn) invalidate();
    } else ctl.current?.update();
  });
  return null;
}

function insidePoly(pt: { x: number; y: number }, poly: { x: number; y: number }[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** proietta il mobile selezionato sullo schermo: i pulsanti delle azioni lo seguono mentre giri la casa */
function SelAnchor() {
  const { camera, gl } = useThree();
  const sel = useStore((s) => s.sel);
  const wallSide = useStore((s) => s.wallSide);
  const wallRoom = useStore((s) => s.wallRoom);
  const project = useStore((s) => s.project);
  const it = useMemo(() => {
    if (sel?.kind === 'item') return project.items.find((i) => i.id === sel.id);
    if (sel?.kind === 'room') {
      const r = project.rooms.find((x) => x.id === sel.id);
      const poly = r ? roomPolygon(project, r) : [];
      if (poly.length < 3) return undefined;
      const lp = labelPoint(poly);
      // la stanza: un punto sul pavimento, al centro
      return { x: lp.x, y: lp.y, z: 0, w: 60, d: 0, h: 0 };
    }
    if (sel?.kind === 'wall' || sel?.kind === 'opening') {
      // la parete: il punto toccato è a metà muro, sul lato scelto; la porta o finestra: al centro del vano
      const o = sel.kind === 'opening' ? project.openings.find((x) => x.id === sel.id) : undefined;
      const w = project.walls.find((x) => x.id === (o ? o.wallId : sel.id));
      if (!w) return undefined;
      const g = wallGeom(project, w);
      // la parete vista da una stanza: a metà del suo tratto in quella stanza
      const span = o ? undefined : wallRooms(project, w).find((x) => x.side === wallSide && (x.room?.id ?? null) === wallRoom);
      const s = o ? o.offset : span ? (span.s0 + span.s1) / 2 : g.length / 2;
      const side = o ? 0 : (wallSide ?? 0) * (g.half + 2);
      const z0 = o ? o.sill : 0;
      const h = o ? o.height : Math.min(w.height, 200);
      return { x: g.a.x + g.dir.x * s + g.n.x * side, y: g.a.y + g.dir.y * s + g.n.y * side, z: z0, w: o ? o.width : 40, d: 0, h };
    }
    return undefined;
  }, [sel, project, wallSide, wallRoom]);
  useEffect(() => {
    if (!it) setAnchor(null);
  }, [it]);
  useEffect(() => () => setAnchor(null), []);
  useFrame(() => {
    if (!it) return;
    const c = new THREE.Vector3(it.x * M, ((it.z ?? 0) + it.h / 2) * M, it.y * M);
    const v = c.clone().project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) return setAnchor(null);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const e = c.addScaledVector(right, (Math.hypot(it.w, it.d) / 2) * M).project(camera);
    const b = gl.domElement.getBoundingClientRect();
    const x = b.left + ((v.x + 1) / 2) * b.width;
    const y = b.top + ((1 - v.y) / 2) * b.height;
    setAnchor({ x, y, r: Math.abs(e.x - v.x) * 0.5 * b.width });
  });
  return null;
}

export default function View3D() {
  const project = useStore((s) => s.project);
  const sel = useStore((s) => s.sel);
  const cam = useStore((s) => s.cam);
  // camminando dentro casa le pareti sono sempre intere: si vede la stanza come dal vero
  const low = useStore((s) => s.lowWalls) && cam !== 'walk';
  const lift = useStore((s) => s.lift);
  const night = useStore((s) => s.daytime) === 'night';
  const bad = useMemo(() => (sel?.kind === 'item' ? collisions(project) : new Set<string>()), [project, sel]);
  // quota del piano attivo: il prato resta al piano terra
  const groundY = (levelsOf(project)[activeLevel(project)]?.elev ?? 0) * M;
  const { center, span } = useMemo(() => {
    const xs = project.nodes.map((n) => n.x);
    const ys = project.nodes.map((n) => n.y);
    if (!xs.length) return { center: new THREE.Vector3(4, 0, 3), span: 10 };
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return { center: new THREE.Vector3(((x0 + x1) / 2) * M, 0, ((y0 + y1) / 2) * M), span: Math.max(x1 - x0, y1 - y0) * M };
  }, [project.id, project.nodes.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="three" data-testid="view3d">
      <Canvas shadows frameloop="demand" camera={{ fov: 40, near: 0.1, far: 200, position: [8, 8, 12] }} onPointerMissed={() => cam !== 'walk' && useStore.getState().select(null)} gl={{ preserveDrawingBuffer: true }}>
        <color attach="background" args={[night ? '#16203d' : '#d6e6ee']} />
        <SkyDome center={center} night={night} />
        <StudioEnvironment intensity={night ? 0.06 : 0.35} />
        <RenderCapture />
        <SelAnchor />
        <hemisphereLight args={night ? ['#3a4a7a', '#1c2a1c', 0.18] : ['#dff1ff', '#a9b98f', 0.8]} />
        <SunLight center={center} span={span} night={night} />
        <TexRefresh />
        <ambientLight intensity={night ? 0.04 : 0.25} />
        <Arch>
          {!low && <Ceilings p={project} walk={cam === 'walk'} />}
          <Floors p={project} />
          <Walls p={project} low={low} />
          <OtherLevels p={project} />
          {!low && cam !== 'walk' && <Roofs p={project} />}
          <group position={[0, -groundY, 0]}>
            <Lawn center={center} span={span} />
          </group>
        </Arch>
        <Lamps p={project} on={night} high={!low} />
        {project.fixtures.map((f) => (
          <FixtureMesh key={f.id} f={f} low={low} snapped={!!lift?.snapTo.includes(f.id)} />
        ))}
        {linked(project.items).map((it) => (
          <ItemMesh key={it.id} it={it} selected={sel?.kind === 'item' && sel.id === it.id} lifted={lift?.id === it.id} snapped={!!lift?.snapTo.includes(it.id)} bad={bad.has(it.id)} />
        ))}
        <Controls center={center} span={span} />
      </Canvas>
      {cam === 'walk' && (
        <div className="walkpad" aria-label="Muoviti">
          <span />
          <button onPointerDown={() => dispatchEvent(new CustomEvent('cista-walk', { detail: 'w' }))} aria-label="Avanti">
            ▲
          </button>
          <span />
          <button onPointerDown={() => dispatchEvent(new CustomEvent('cista-walk', { detail: 'arrowleft' }))} aria-label="Gira a sinistra">
            ⟲
          </button>
          <button onPointerDown={() => dispatchEvent(new CustomEvent('cista-walk', { detail: 's' }))} aria-label="Indietro">
            ▼
          </button>
          <button onPointerDown={() => dispatchEvent(new CustomEvent('cista-walk', { detail: 'arrowright' }))} aria-label="Gira a destra">
            ⟳
          </button>
        </div>
      )}
    </div>
  );
}
