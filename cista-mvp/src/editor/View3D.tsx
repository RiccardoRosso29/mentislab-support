import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Fixture, Item, Project } from '../model/types';
import { useStore } from '../model/store';
import { defOf, type Part } from '../model/furniture';
import { roomPolygon, solidSpans, wallGeom, openingsOf } from '../model/project';
import { labelPoint } from '../model/geometry';
import { collisions, snapDrag } from '../model/edit';
import { modelFor } from '../data/productModels';
import { ProductObject, RenderCapture, StudioEnvironment } from '../model3d/studio';
import { floorMaps, FLOOR_REPEAT_M, FLOOR_ROUGH } from '../model3d/floors';
import { DEFAULT_WALL } from '../model/finishes';
import { activeLevel, allLevels, levelsOf, SLAB } from '../model/levels';
import { genericModel } from '../model3d/generic';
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
        if (poly.length < 3) return null;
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
        const c = labelPoint(poly);
        const y = p.ceiling * M;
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
function Lawn({ center, span }: { center: THREE.Vector3; span: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[center.x, -0.012, center.z]} receiveShadow>
      <circleGeometry args={[Math.max(30, span * 3), 64]} />
      <meshStandardMaterial map={grassTexture()} roughness={0.95} />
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
  const col = locked ? '#9aa6bf' : '#e0603f';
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
        <lineBasicMaterial color={locked ? '#6b6e72' : lifted ? '#e0603f' : '#121416'} />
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
    const g = genericModel(it);
    return g && validateSpec(g.spec, g.dims).errors.length === 0 ? g : null;
  }, [it, real]);
  const parts = useMemo(() => (real || generic ? [] : def.parts(it)), [it, def, real, generic]);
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
          <ProductObject spec={generic.spec} dims={generic.dims} tint={it.color} />
        </group>
      )}
      {parts.map((p, i) => (
        <mesh key={i} position={[p.x * M, (p.z + p.h / 2) * M, p.y * M]} castShadow receiveShadow>
          {p.shape === 'cyl' ? <cylinderGeometry args={[(p.w / 2) * M, (p.w / 2) * M, p.h * M, 32]} /> : <BevelBox w={p.w} h={p.h} d={p.d} />}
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
  const z1 = low ? Math.min(f.z1, 110) : f.z1;
  if (f.z0 >= z1 || f.kind === 'outlet') {
    if (f.kind !== 'outlet') return null;
  }
  const col =
    f.kind === 'radiator' ? '#f4f4f2' : f.kind === 'kitchen' ? '#eceae4' : f.kind === 'pillar' ? '#f3f2ef' : f.kind === 'outlet' ? '#ffffff' : f.kind === 'closet' ? '#f5f5f2' : '#e7e8e6';
  const h = Math.max(1, z1 - f.z0);
  // ante: 60 cm in cucina, 50 cm negli armadi
  const doors = Math.max(1, Math.round(f.w / (f.kind === 'kitchen' ? 60 : 50)));
  return (
    <group position={[f.x * M, 0, f.y * M]} rotation={[0, (-f.rot * Math.PI) / 180, 0]}>
      <mesh position={[0, (f.z0 + h / 2) * M, 0]} castShadow receiveShadow>
        <boxGeometry args={[f.w * M, h * M, Math.max(f.d, 1) * M]} />
        <meshStandardMaterial color={col} roughness={0.6} />
      </mesh>
      {f.kind === 'kitchen' && !low && (
        <mesh position={[0, (f.z1 + 2) * M, 0]} receiveShadow>
          <boxGeometry args={[f.w * M, 0.04, f.d * M + 0.02]} />
          <meshStandardMaterial color="#cfc9bd" roughness={0.28} />
        </mesh>
      )}
      {(f.kind === 'closet' || f.kind === 'kitchen') &&
        Array.from({ length: doors - 1 }, (_, k) => (
          <mesh key={k} position={[(-f.w / 2 + ((k + 1) * f.w) / doors) * M, (f.z0 + h / 2) * M, (f.d / 2 + 0.3) * M]}>
            <boxGeometry args={[0.004, h * M * 0.98, 0.004]} />
            <meshStandardMaterial color="#9aa0a4" />
          </mesh>
        ))}
      {snapped && <SnapGlow w={f.w} d={Math.max(f.d, 1)} h={h + f.z0} />}
    </group>
  );
}

/** colore della faccia di un muro: la pittura della stanza su cui si affaccia */
function sideRooms(p: Project) {
  const polys = p.rooms.map((r) => ({ r, poly: roomPolygon(p, r) })).filter((x) => x.poly.length > 2);
  const res = new Map<string, [string | undefined, string | undefined]>();
  for (const w of p.walls) {
    const g = wallGeom(p, w);
    const probe = (side: 1 | -1) => {
      for (const t of [0.5, 0.25, 0.75]) {
        const pt = { x: g.a.x + g.dir.x * g.length * t + g.n.x * (g.half + 4) * side, y: g.a.y + g.dir.y * g.length * t + g.n.y * (g.half + 4) * side };
        const hit = polys.find((x) => insidePoly(pt, x.poly));
        if (hit) return hit.r.wallColor;
      }
      return undefined;
    };
    res.set(w.id, [probe(1), probe(-1)]);
  }
  return res;
}

function Walls({ p, low }: { p: Project; low: boolean }) {
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ color: DEFAULT_WALL, roughness: 0.9 }), []);
  const paintCache = useMemo(() => new Map<string, THREE.MeshStandardMaterial>(), []);
  const paint = (hex?: string) => {
    if (!hex || hex === DEFAULT_WALL) return wallMat;
    let m = paintCache.get(hex);
    if (!m) paintCache.set(hex, (m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88 })));
    return m;
  };
  const sides = useMemo(() => sideRooms(p), [p.walls, p.rooms, p.nodes]); // eslint-disable-line react-hooks/exhaustive-deps
  const frameMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2b3035', roughness: 0.5 }), []);
  const glassMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#eef5f8', transparent: true, opacity: 0.22, roughness: 0.02, metalness: 0, ior: 1.5, reflectivity: 0.5 }), []);
  const doorMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: 0.5 }), []);
  const skirtMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f7f6f2', roughness: 0.35 }), []);
  // la sezione dei muri, vista dall'alto, è scura come il «poché» delle piante: le stanze si leggono a colpo d'occhio
  const capMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3b404b', roughness: 0.8 }), []);
  const cut = (h: number) => (low ? Math.min(h, 110) : h);
  return (
    <group>
      {p.walls.map((w) => {
        const g = wallGeom(p, w);
        const ang = -Math.atan2(g.dir.y, g.dir.x);
        // le facce +z / -z del box sono i due lati del muro (normale sinistra e destra): ognuna con la pittura della sua stanza
        const [cPos, cNeg] = sides.get(w.id) ?? [];
        const mPos = paint(cPos);
        const mNeg = paint(cNeg);
        const box = (s0: number, s1: number, z0: number, z1: number, mat: THREE.Material, t = w.thickness, key = '') => {
          const zt = cut(z1);
          if (zt - z0 < 0.5 || s1 - s0 < 0.2) return null;
          const c = { x: g.a.x + g.dir.x * ((s0 + s1) / 2), y: g.a.y + g.dir.y * ((s0 + s1) / 2) };
          const top = z1 >= w.height - 0.01 ? capMat : wallMat;
          const m = mat === wallMat ? [wallMat, wallMat, top, wallMat, mPos, mNeg] : mat;
          return (
            <mesh key={key} position={[c.x * M, ((z0 + zt) / 2) * M, c.y * M]} rotation={[0, ang, 0]} material={m} castShadow receiveShadow>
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
              const top = o.kind === 'gap' ? o.height : o.sill + o.height;
              const parts = [box(s0, s1, top, w.height, wallMat, w.thickness, 'lintel')];
              if (o.kind === 'window' || o.kind === 'window-fixed') {
                parts.push(box(s0, s1, 0, o.sill, wallMat, w.thickness, 'sill'));
                parts.push(box(s0, s1, o.sill, o.sill + 5, frameMat, 6, 'fb'));
                parts.push(box(s0, s1, top - 5, top, frameMat, 6, 'ft'));
                parts.push(box(s0, s0 + 5, o.sill, top, frameMat, 6, 'fl'));
                parts.push(box(s1 - 5, s1, o.sill, top, frameMat, 6, 'fr'));
                parts.push(box(s0 + 5, s1 - 5, o.sill + 5, top - 5, glassMat, 1, 'g'));
              } else if (o.kind === 'door' && !low) {
                // anta aperta a 75° verso il lato di apertura
                const hs = o.hinge === 'end' ? s1 : s0;
                const sign = o.hinge === 'end' ? -1 : 1;
                const hx = g.a.x + g.dir.x * hs + g.n.x * g.half * o.side;
                const hy = g.a.y + g.dir.y * hs + g.n.y * g.half * o.side;
                const a = (75 * Math.PI) / 180;
                const dx = g.dir.x * sign * Math.cos(a) + g.n.x * o.side * Math.sin(a);
                const dy = g.dir.y * sign * Math.cos(a) + g.n.y * o.side * Math.sin(a);
                const len = o.width - 6;
                parts.push(
                  <mesh key="leaf" position={[(hx + (dx * len) / 2) * M, (o.height / 2) * M, (hy + (dy * len) / 2) * M]} rotation={[0, -Math.atan2(dy, dx), 0]} material={doorMat} castShadow>
                    <boxGeometry args={[len * M, (o.height - 2) * M, 0.04]} />
                  </mesh>,
                );
              } else if (o.kind === 'sliding') {
                parts.push(box(s0, o.offset + 3, 0, o.height, doorMat, 4, 'sl1'));
              }
              return <group key={o.id}>{parts}</group>;
            })}
          </group>
        );
      })}
    </group>
  );
}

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
          <mesh key={r.id} geometry={geo} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
            <meshStandardMaterial map={maps.map} roughnessMap={maps.roughnessMap} roughness={FLOOR_ROUGH[r.floor] * 1.6} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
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
            {q.fixtures.map((f) => (
              <FixtureMesh key={f.id} f={f} low={false} />
            ))}
            {q.items.map((it) => (
              <ItemMesh key={it.id} it={it} selected={false} lifted={false} snapped={false} bad={false} ghost />
            ))}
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
    if (import.meta.env.DEV) (window as unknown as { __cista3d: unknown }).__cista3d = { camera, gl };
  }, [camera, gl]);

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
      const wasDrag = g.mode === 'drag';
      g = null;
      if (ctl.current) ctl.current.enabled = true;
      if (wasDrag) useStore.getState().set({ lift: null });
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
      let snap: ReturnType<typeof snapDrag> | null = null;
      st.apply((p) => {
        const it = p.items.find((i) => i.id === d.id);
        if (!it) return p;
        snap = snapDrag(p, it, d.orig.x + dx, d.orig.y + dy, e.shiftKey);
        const next = snap.item;
        return { ...p, items: p.items.map((i) => (i.id === d.id ? next : i)) };
      }, false);
      const sn = snap as ReturnType<typeof snapDrag> | null;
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
    return undefined;
  }, [sel, project]);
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
      <Canvas shadows frameloop="demand" camera={{ fov: 40, near: 0.05, far: 200, position: [8, 8, 12] }} onPointerMissed={() => cam !== 'walk' && useStore.getState().select(null)} gl={{ preserveDrawingBuffer: true }}>
        <color attach="background" args={[night ? '#16203d' : '#d6e6ee']} />
        <SkyDome center={center} night={night} />
        <StudioEnvironment intensity={night ? 0.06 : 0.35} />
        <RenderCapture />
        <SelAnchor />
        <hemisphereLight args={night ? ['#3a4a7a', '#1c2a1c', 0.18] : ['#dff1ff', '#a9b98f', 0.8]} />
        <directionalLight position={[center.x + 6, 12, center.z + 8]} intensity={night ? 0.22 : 1.9} color={night ? '#9fb4ff' : '#fff4e0'} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} />
        <ambientLight intensity={night ? 0.04 : 0.25} />
        {!low && <Ceilings p={project} walk={cam === 'walk'} />}
        <Lamps p={project} on={night} high={!low} />
        <Floors p={project} />
        <Walls p={project} low={low} />
        {project.fixtures.map((f) => (
          <FixtureMesh key={f.id} f={f} low={low} snapped={!!lift?.snapTo.includes(f.id)} />
        ))}
        {project.items.map((it) => (
          <ItemMesh key={it.id} it={it} selected={sel?.kind === 'item' && sel.id === it.id} lifted={lift?.id === it.id} snapped={!!lift?.snapTo.includes(it.id)} bad={bad.has(it.id)} />
        ))}
        <OtherLevels p={project} />
        <group position={[0, -groundY, 0]}>
          <Lawn center={center} span={span} />
        </group>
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
