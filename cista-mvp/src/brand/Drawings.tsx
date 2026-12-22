import type { Product, Project } from '../model/types';
import { roomPolygon, wallGeom } from '../model/project';
import { defOf, FURNITURE, newItem, type Mat } from '../model/furniture';
import { buildPieces } from '../model3d/build';
import { modelFor } from '../data/productModels';
import type { MaterialKey } from '../model3d/spec';
import { fmtCm } from '../model/geometry';

/** miniatura del progetto: la pianta come su una tavola, muri pieni e arredi a tratto */
export function ProjectThumb({ p, className }: { p: Project; className?: string }) {
  const xs = p.nodes.map((n) => n.x);
  const ys = p.nodes.map((n) => n.y);
  if (!xs.length) return <svg className={className} viewBox="0 0 100 60" aria-hidden="true" />;
  const pad = 30;
  const x0 = Math.min(...xs) - pad;
  const y0 = Math.min(...ys) - pad;
  const w = Math.max(...xs) - x0 + pad;
  const h = Math.max(...ys) - y0 + pad;
  return (
    <svg className={className} viewBox={`${x0} ${y0} ${w} ${h}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {p.rooms.map((r) => {
        const poly = roomPolygon(p, r);
        return <polygon key={r.id} points={poly.map((q) => `${q.x},${q.y}`).join(' ')} fill={`var(--floor-${r.floor})`} />;
      })}
      {p.items.map((it) => (
        <rect
          key={it.id}
          x={-it.w / 2}
          y={-it.d / 2}
          width={it.w}
          height={it.d}
          transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`}
          fill={it.productId ? 'var(--brand-soft)' : 'var(--concrete)'}
          stroke={it.productId ? 'var(--brand)' : 'var(--faint)'}
          strokeWidth={1.2}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {p.walls.map((wl) => {
        const g = wallGeom(p, wl);
        return <line key={wl.id} x1={g.a.x} y1={g.a.y} x2={g.b.x} y2={g.b.y} stroke="var(--wall)" strokeWidth={wl.thickness} strokeLinecap="square" />;
      })}
    </svg>
  );
}

const ELEV_FILL: Partial<Record<MaterialKey | Mat, string>> = {
  'rovere-chiaro': '#d9bd94',
  'rovere-sonoma': '#d4b27f',
  noce: '#8a6448',
  'marrone-nero': '#4a3d36',
  'tessuto-grigio-scuro': '#6b6f75',
  'tessuto-grigio-chiaro': '#bdbebb',
  'tessuto-beige': '#d8ccb6',
  'tessuto-verde': '#7b8a68',
  cuoio: '#9a6343',
  ottone: '#c9a45c',
  'velluto-blu': '#3f5470',
  boucle: '#ece6da',
  'velluto-coste': '#8f7f62',
  jacquard: '#c9bb9f',
  'pelle-cognac': '#b47a4e',
  'pelle-marrone': '#7d5238',
  frassino: '#e0cead',
  ciliegio: '#bf8360',
  'rovere-nero': '#3a3633',
  bambu: '#dcc290',
  'metallo-nero': '#2a2c2f',
  'plastica-nera': '#2a2c2f',
  'metallo-cromo': '#c9ccce',
  fessura: '#9c9a94',
  materasso: '#f6f4ef',
  biancheria: '#e2e6ea',
  wood: '#d9bd94',
  dark: '#2a2c2f',
  metal: '#c9ccce',
  cushion: 'var(--concrete)',
};

/**
 * Prospetto frontale quotato: il prodotto disegnato alle sue misure, con larghezza e altezza sul nastro.
 * Usa il modello 3D fedele se c'è, altrimenti il mobile generico della stessa categoria.
 */
export function Elevation({ product, className }: { product: Product; className?: string }) {
  const W = product.w ?? 80;
  const H = product.h ?? 80;
  const D = product.d ?? 40;
  const m = modelFor(product.id);
  type R = { x: number; z: number; w: number; h: number; y: number; d: number; fill: string };
  let rects: R[];
  if (m) {
    rects = buildPieces(m.spec, { w: W, d: D, h: H }).map((q) => ({ x: q.x, z: q.z, w: q.w, h: q.h, y: q.y, d: q.d, fill: ELEV_FILL[q.mat] ?? 'var(--bg)' }));
  } else {
    const def = FURNITURE.find((f) => f.catalog === product.category) ?? defOf('sideboard');
    const it = { ...newItem(def.type, 0, 0), w: W, d: D, h: H };
    rects = def.parts(it).map((q) => ({ x: q.x, z: q.z, w: q.w, h: q.h, y: q.y, d: q.d, fill: ELEV_FILL[q.mat] ?? 'var(--bg)' }));
  }
  // dal fondo verso il fronte: i pezzi davanti coprono quelli dietro
  rects.sort((a, b) => a.y + a.d / 2 - (b.y + b.d / 2));
  const S = Math.max(W, H);
  const padL = S * 0.04;
  const padR = S * 0.2;
  const padB = S * 0.2;
  const vb = `${-W / 2 - padL} ${-H - S * 0.05} ${W + padL + padR} ${H + S * 0.05 + padB}`;
  const fs = S * 0.09;
  const tape = (x: number, y: number, t: string, vertical = false) => {
    const tw = fs * 0.52 * t.length + fs * 0.6;
    const th = fs * 1.25;
    return (
      <g transform={`translate(${x} ${y})${vertical ? ' rotate(-90)' : ''}`}>
        <rect x={-tw / 2} y={-th / 2} width={tw} height={th} rx={fs * 0.12} fill="var(--brand)" stroke="var(--brand-ink)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <text x={0} y={0} fontSize={fs} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="var(--brand-ink)" fontFamily="var(--f-tech)">
          {t}
        </text>
      </g>
    );
  };
  const yb = S * 0.1;
  const xr = W / 2 + S * 0.1;
  return (
    <svg className={className} viewBox={vb} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <line x1={-W / 2 - padL} y1={0} x2={W / 2 + padR} y2={0} stroke="var(--ink)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {rects.map((r, i) =>
        r.w > 0.3 && r.h > 0.3 ? (
          <rect key={i} x={r.x - r.w / 2} y={-(r.z + r.h)} width={r.w} height={r.h} fill={r.fill} stroke="var(--ink)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
        ) : null,
      )}
      <g stroke="var(--ink)" strokeWidth={1} vectorEffect="non-scaling-stroke">
        <line x1={-W / 2} y1={yb} x2={W / 2} y2={yb} vectorEffect="non-scaling-stroke" />
        <line x1={-W / 2} y1={yb - fs * 0.4} x2={-W / 2} y2={yb + fs * 0.4} vectorEffect="non-scaling-stroke" />
        <line x1={W / 2} y1={yb - fs * 0.4} x2={W / 2} y2={yb + fs * 0.4} vectorEffect="non-scaling-stroke" />
        <line x1={xr} y1={0} x2={xr} y2={-H} vectorEffect="non-scaling-stroke" />
        <line x1={xr - fs * 0.4} y1={-H} x2={xr + fs * 0.4} y2={-H} vectorEffect="non-scaling-stroke" />
        <line x1={xr - fs * 0.4} y1={0} x2={xr + fs * 0.4} y2={0} vectorEffect="non-scaling-stroke" />
      </g>
      {tape(0, yb, fmtCm(W))}
      {tape(xr, -H / 2, fmtCm(H), true)}
    </svg>
  );
}

/** icone a tratto della barra in basso, disegnate come segni da tavola */
export type IconName =
  | 'add' | 'build' | 'measure' | 'list' | 'back' | 'close' | 'undo' | 'redo' | 'render' | 'gallery' | 'sofa' | 'check' | 'cube'
  | 'attach' | 'rotate' | 'copy' | 'sliders' | 'lock' | 'unlock' | 'trash' | 'orbit' | 'top' | 'walk' | 'walls' | 'sun' | 'moon' | 'chevron' | 'search' | 'fit'
  | 'floor' | 'paint' | 'levels' | 'replace' | 'plus' | 'house' | 'alert' | 'hinge' | 'swing' | 'door' | 'side' | 'walls-low' | 'clock' | 'info' | 'outdoor' | 'done' | 'tag';
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const d: Record<string, JSX.Element> = {
    add: (
      <>
        <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />
        <path d="M12 8v8M8 12h8" />
      </>
    ),
    outdoor: (
      <>
        <path d="M3 11.5a9 6.5 0 0 1 18 0z" />
        <path d="M12 5v15M8.5 20h7M9 11.5c0-3 1.2-5.5 3-6.5M15 11.5c0-3-1.2-5.5-3-6.5" />
      </>
    ),
    build: (
      <>
        <path d="M3 20h18M3 20V5h18v15" />
        <path d="M3 10h18M3 15h18M9 5v5M15 10v5M9 15v5" />
      </>
    ),
    measure: (
      <>
        <path d="M3 8v8M21 8v8M3 12h18" />
        <path d="M7 9.5 3.5 12 7 14.5M17 9.5l3.5 2.5-3.5 2.5" />
      </>
    ),
    alert: (
      <>
        <path d="M12 4 21 19.5H3z" />
        <path d="M12 10v4.5M12 17v.5" />
      </>
    ),
    house: (
      <>
        <path d="M3.5 11 12 4l8.5 7" />
        <path d="M5.5 9.5V20h13V9.5" />
        <path d="M10 20v-5.5h4V20" />
      </>
    ),
    list: (
      <>
        <path d="M8 6h13M8 12h13M8 18h13" />
        <path d="M3.5 6h1M3.5 12h1M3.5 18h1" />
      </>
    ),
    gallery: (
      <>
        <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
        <circle cx="9" cy="10" r="1.8" />
        <path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" />
      </>
    ),
    sofa: (
      <>
        <path d="M5 11V8.5A2.5 2.5 0 0 1 7.5 6h9A2.5 2.5 0 0 1 19 8.5V11" />
        <path d="M3.5 12.5a1.8 1.8 0 0 1 3.5 0V14h10v-1.5a1.8 1.8 0 0 1 3.5 0V18h-17z" />
        <path d="M6 18v1.5M18 18v1.5" />
      </>
    ),
    check: (
      <>
        <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
        <path d="m8 12.5 3 3 5-6" />
      </>
    ),
    cube: (
      <>
        <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" />
        <path d="M4 7.5 12 12l8-4.5M12 12v9" />
      </>
    ),
    back: <path d="M15 4 7 12l8 8" />,
    close: <path d="M6 6l12 12M18 6 6 18" />,
    undo: (
      <>
        <path d="M9 14 4 9l5-5" />
        <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
      </>
    ),
    redo: (
      <>
        <path d="m15 14 5-5-5-5" />
        <path d="M20 9H10a6 6 0 0 0 0 12h3" />
      </>
    ),
    render: (
      <>
        {/* fotocamera */}
        <path d="M3.5 8.5a2 2 0 0 1 2-2h2.2l1.6-2.2h5.4l1.6 2.2h2.2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
        <circle cx="12" cy="13" r="3.6" />
        <path d="M17.2 9.4h.01" strokeWidth="2.4" />
      </>
    ),
    rotate: (
      <>
        <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
        <path d="M19.5 4v4.5H15" />
      </>
    ),
    attach: (
      <>
        <rect x="3.5" y="7" width="8" height="11" rx="1" />
        <path d="M14.5 7h2M19 7h1.5v2M20.5 11.5v2M20.5 16v2H19M16.5 18h-2M17.5 10.5v4M15.5 12.5h4" />
      </>
    ),
    copy: (
      <>
        <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
        <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
      </>
    ),
    sliders: (
      <>
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
      </>
    ),
    lock: (
      <>
        <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
        <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
      </>
    ),
    unlock: (
      <>
        <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
        <path d="M8 10.5V8a4 4 0 0 1 7.7-1.5" />
      </>
    ),
    trash: (
      <>
        <path d="M4.5 7h15M10 4.5h4M6.5 7l1 12.5h9l1-12.5" />
        <path d="M10 10.5v6M14 10.5v6" />
      </>
    ),
    orbit: (
      <>
        {/* panoramica: la casa vista da fuori, con la freccia che le gira attorno */}
        <path d="M5.5 10.5 12 6l6.5 4.5" />
        <path d="M7 9.6V16h10V9.6" />
        <path d="M10.5 16v-3.5h3V16" />
        <path d="M3.6 14.2C1.6 15.6 2.4 17.6 6 18.7c3.5 1 8.5 1 12 0 3.3-1 4.2-2.9 2.5-4.3" />
        <path d="M18 12.9l2.6 1.4-1.3 2.6" />
      </>
    ),
    top: (
      <>
        {/* pianta: vista dall'alto con un muro interno e una porta */}
        <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />
        <path d="M3.5 12H10M14 12h6.5M12 3.5v4.5" />
        <path d="M10 12a4 4 0 0 1 4-4" strokeDasharray="1.6 1.8" />
      </>
    ),
    walk: (
      <>
        <circle cx="13" cy="4.5" r="1.8" />
        <path d="M11 21l2-6 3 3v3M13 15l-1-6 4 2.5 2.5-1M12 9l-3 1.5-1.5 3.5" />
      </>
    ),
    walls: (
      <>
        {/* pareti alte: due pareti piene che salgono dall'angolo del pavimento */}
        <path d="M2.5 16.5 12 21l9.5-4.5L12 12z" opacity=".5" />
        <path d="M2.5 16.5V6L12 1.5V12zM12 12V1.5L21.5 6v10.5z" fill="currentColor" fillOpacity=".22" />
      </>
    ),
    'walls-low': (
      <>
        {/* pareti basse: le stesse pareti tagliate a metà; il tratteggio è l'altezza vera */}
        <path d="M2.5 16.5 12 21l9.5-4.5L12 12z" opacity=".5" />
        <path d="M2.5 16.5v-4.5L12 7.5V12zM12 12V7.5l9.5 4.5v4.5z" fill="currentColor" fillOpacity=".22" />
        <path d="M2.5 9V6L12 1.5 21.5 6v3M12 1.5v3" strokeDasharray="1.5 2" opacity=".6" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 11v5.5" />
        <path d="M12 7.6h.01" strokeWidth="2.6" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
      </>
    ),
    moon: <path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z" />,
    chevron: <path d="M7 10l5 5 5-5" />,
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6" />
        <path d="M15 15l5 5" />
      </>
    ),
    fit: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
    floor: (
      <>
        <path d="M3 14 12 9l9 5-9 5z" />
        <path d="M7.5 11.5l9 5M12 9l-4.5 7.5" opacity=".55" />
        <path d="M3 14v2.5l9 5 9-5V14" />
      </>
    ),
    hinge: (
      <>
        {/* cerniera dall'altra parte: anta con l'arco e una freccia orizzontale */}
        <path d="M3 20h4M17 20h4" />
        <path d="M7 20V8M7 8a12 12 0 0 1 10 12" strokeDasharray="2.5 2" />
        <path d="M10 4h9M16 1.5 19 4l-3 2.5" />
      </>
    ),
    swing: (
      <>
        {/* si apre dall'altro lato: anta sopra e sotto il muro */}
        <path d="M3 12h18" />
        <path d="M6 12V4M6 4a8 8 0 0 1 8 8" />
        <path d="M18 12v8M18 20a8 8 0 0 1-8-8" strokeDasharray="2.5 2" />
      </>
    ),
    door: (
      <>
        <rect x="6" y="3" width="12" height="18" rx="1" />
        <path d="M3 21h18M15 12h.01" strokeWidth="2.4" />
      </>
    ),
    side: (
      <>
        {/* l'altro lato della parete */}
        <rect x="10.5" y="3" width="3" height="18" rx=".8" />
        <path d="M7 9l-3 3 3 3M17 9l3 3-3 3" />
      </>
    ),
    paint: (
      <>
        <rect x="4" y="3.5" width="14" height="6" rx="2" />
        <path d="M18 6.5h2.5v5H11v3" />
        <rect x="9" y="14.5" width="4" height="6.5" rx="1.5" />
      </>
    ),
    levels: (
      <>
        <path d="M12 3 3 7.5l9 4.5 9-4.5z" />
        <path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5" />
      </>
    ),
    replace: (
      <>
        {/* due frecce opposte: scambia un oggetto con un altro */}
        <path d="M4 8.5h14.5" />
        <path d="m15 5 3.5 3.5L15 12" />
        <path d="M20 15.5H5.5" />
        <path d="M9 12 5.5 15.5 9 19" />
      </>
    ),
    done: <path d="m5 12.5 4.5 4.5L19 7.5" strokeWidth="2.6" />,
    tag: (
      <>
        <path d="M3.5 12.2V5a1.5 1.5 0 0 1 1.5-1.5h7.2l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-7 7a1.5 1.5 0 0 1-2.1 0z" />
        <circle cx="8" cy="8" r="1.4" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
  };
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d[name]}
    </svg>
  );
}
