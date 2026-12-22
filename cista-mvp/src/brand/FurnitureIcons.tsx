import type { ReactNode } from 'react';

/**
 * Pittogrammi dei mobili e degli strumenti di costruzione, disegnati per CiSta.
 * Vista frontale come un prospetto da catalogo: tratto inchiostro, campiture morbide
 * (tessuto = cotto chiaro, legno = miele, laccato = carta, vetro = cielo), una linea di terra.
 * Colori da token: --pic-fab, --pic-wood, --pic-lac, --pic-dark, --pic-glass, --pic-leaf.
 */
const F = 'var(--pic-fab)';
const W = 'var(--pic-wood)';
const L = 'var(--pic-lac)';
const D = 'var(--pic-dark)';
const G = 'var(--pic-glass)';
const V = 'var(--pic-leaf)';

const ground = <path d="M4 41h40" className="pic-ground" />;
const legs = (xs: number[], y0: number, y1 = 41) => xs.map((x) => <path key={x} d={`M${x} ${y0}V${y1}`} />);

const PICS: Record<string, ReactNode> = {
  sofa: (
    <>
      <rect x="9" y="15" width="30" height="13" rx="4" fill={F} />
      <rect x="8" y="25" width="32" height="10" rx="3" fill={F} />
      <path d="M24 26v9" />
      <rect x="4.5" y="21" width="7" height="14" rx="3.5" fill={F} />
      <rect x="36.5" y="21" width="7" height="14" rx="3.5" fill={F} />
      {legs([9, 39], 35, 39)}
    </>
  ),
  'sofa-chaise': (
    <>
      <rect x="6" y="16" width="26" height="12" rx="4" fill={F} />
      <rect x="4" y="21" width="6" height="14" rx="3" fill={F} />
      <rect x="9" y="26" width="35" height="9" rx="3" fill={F} />
      <path d="M21 26v9M31 26v9" />
      <path d="M31 30h13" opacity=".5" />
      {legs([8, 42], 35, 39)}
    </>
  ),
  'sofa-bed': (
    <>
      <rect x="9" y="12" width="30" height="12" rx="4" fill={F} />
      <rect x="5" y="22" width="38" height="9" rx="3" fill={F} />
      <path d="M24 22v9" />
      <rect x="7" y="33" width="34" height="4" rx="1.5" fill={L} strokeDasharray="2 2" />
      {legs([10, 38], 37, 40)}
    </>
  ),
  armchair: (
    <>
      <rect x="14" y="12" width="20" height="16" rx="5" fill={F} />
      <rect x="13" y="25" width="22" height="10" rx="3" fill={F} />
      <rect x="9" y="20" width="7" height="15" rx="3.5" fill={F} />
      <path d="M32 21.5a3.5 3.5 0 0 1 7 0V35h-7z" fill={F} />
      {legs([13, 35], 35, 40)}
    </>
  ),
  'coffee-table': (
    <>
      <rect x="6" y="26" width="36" height="4" rx="1.5" fill={W} />
      <path d="M9 30l1.5 11M39 30l-1.5 11M10 36h28" />
      <rect x="15" y="22" width="9" height="4" rx="1" fill={L} />
      <circle cx="31" cy="23.5" r="2.5" fill={V} />
    </>
  ),
  'tv-unit': (
    <>
      <rect x="5" y="26" width="38" height="11" rx="1.5" fill={L} />
      <path d="M17.7 26v11M30.3 26v11M15 31.5h1M19 31.5h1M28 31.5h1M32 31.5h1" />
      {legs([8, 40], 37)}
    </>
  ),
  tv: (
    <>
      <rect x="6" y="9" width="36" height="22" rx="2" fill={D} />
      <path d="M9 12l9 9" stroke="var(--pic-glare)" opacity=".6" />
      <path d="M24 31v5M16 37h16" />
      <path d="M14 41h20" className="pic-ground" />
    </>
  ),
  sideboard: (
    <>
      <rect x="4" y="20" width="40" height="17" rx="1.5" fill={W} />
      <path d="M17.3 20v17M30.6 20v17M15 26v5M19.5 26v5M28.4 26v5M33 26v5" />
      {legs([7, 41], 37)}
    </>
  ),
  bookcase: (
    <>
      <rect x="11" y="5" width="26" height="35" rx="1" fill={L} />
      <path d="M11 14h26M11 23h26M11 32h26" />
      <path d="M14 14V8M16.5 14V9M19 14V7.5M27 23v-6M29.5 23v-5" />
      <rect x="22" y="26" width="9" height="6" rx=".5" fill={F} />
      <path d="M14 32v-5l3 5" />
      {ground}
    </>
  ),
  'dining-table': (
    <>
      <rect x="4" y="19" width="40" height="4" rx="1.5" fill={W} />
      <path d="M8 23v18M40 23v18M8 27h32" />
      {ground}
    </>
  ),
  chair: (
    <>
      {/* sedia vista di fronte: schienale dietro, seduta imbottita, gambe leggermente aperte */}
      <path d="M17 24V9.5a3.5 3.5 0 0 1 3.5-3.5h7A3.5 3.5 0 0 1 31 9.5V24" fill={W} />
      <path d="M17 13h14M17 17h14" opacity=".45" />
      <path d="M19 27v12M29 27v12" opacity=".5" />
      <rect x="13" y="22.5" width="22" height="5" rx="2" fill={F} />
      <path d="M15 27.5l-1.5 13.5M33 27.5l1.5 13.5" strokeWidth="2" />
      {ground}
    </>
  ),
  stool: (
    <>
      <ellipse cx="24" cy="14" rx="10" ry="3" fill={W} />
      <path d="M17 16l-4 25M31 16l4 25M24 17v24M15 31h18" />
      {ground}
    </>
  ),
  desk: (
    <>
      <rect x="4" y="17" width="40" height="3.5" rx="1" fill={L} />
      <path d="M7 20.5V41" />
      <rect x="28" y="20.5" width="13" height="20.5" fill={W} />
      <path d="M28 27.3h13M28 34h13M33 24h3M33 30.5h3M33 37.5h3" />
      <rect x="10" y="9" width="11" height="8" rx="1" fill={D} />
      {ground}
    </>
  ),
  'office-chair': (
    <>
      <rect x="15" y="4" width="18" height="17" rx="6" fill={D} />
      <rect x="13" y="23" width="22" height="6" rx="3" fill={D} />
      <path d="M11 22v4h3M37 22v4h-3M24 29v6M12 37l12-2 12 2M14 38.5v1M34 38.5v1M24 35v4" />
      <circle cx="13" cy="40" r="1.4" fill="var(--ink)" />
      <circle cx="35" cy="40" r="1.4" fill="var(--ink)" />
      <circle cx="24" cy="40" r="1.4" fill="var(--ink)" />
    </>
  ),
  bed: (
    <>
      <rect x="4" y="12" width="7" height="27" rx="2" fill={F} />
      <rect x="9" y="27" width="35" height="9" rx="2" fill={W} />
      <rect x="10" y="21" width="34" height="7" rx="2.5" fill={L} />
      <rect x="12" y="17" width="10" height="5" rx="2.5" fill={L} />
      <path d="M26 21c4-2 10-2 18 0" fill="none" />
      {legs([13, 41], 36)}
    </>
  ),
  nightstand: (
    <>
      <rect x="13" y="17" width="22" height="19" rx="1.5" fill={W} />
      <path d="M13 26.5h22" />
      <circle cx="24" cy="22" r="1.2" fill="var(--ink)" />
      <circle cx="24" cy="31" r="1.2" fill="var(--ink)" />
      <path d="M21 17v-4h6v4M19 9h10l-2 4h-6z" fill={L} />
      {legs([15, 33], 36)}
    </>
  ),
  dresser: (
    <>
      <rect x="7" y="11" width="34" height="26" rx="1.5" fill={L} />
      <path d="M7 19.7h34M7 28.4h34M20 15.5h8M20 24h8M20 32.7h8" />
      <path d="M7 37h34v2H7z" fill={D} />
      {ground}
    </>
  ),
  wardrobe: (
    <>
      <rect x="9" y="4" width="30" height="34" rx="1" fill={L} />
      <path d="M24 4v34M21 17v8M27 17v8" />
      <path d="M9 38h30v3H9z" fill={D} />
    </>
  ),
  'shoe-cabinet': (
    <>
      <rect x="14" y="6" width="20" height="33" rx="1" fill={L} />
      <path d="M14 17h20M14 28h20M18 9.5h12M18 20.5h12M18 31.5h12" />
      {ground}
    </>
  ),
  'drying-rack': (
    <>
      <path d="M12 6v35M36 6v35M12 8h24M12 19h24M12 30h24" />
      <path d="M15 8v8l3-1 3 1V8" fill={F} />
      <path d="M26 19v9h6v-9" fill={G} />
      {ground}
    </>
  ),
  'washing-machine': (
    <>
      <rect x="10" y="6" width="28" height="34" rx="2.5" fill={L} />
      <path d="M10 13h28M14 9.5h7" />
      <circle cx="32" cy="9.5" r="1.6" />
      <circle cx="24" cy="26" r="9" fill={L} />
      <circle cx="24" cy="26" r="6" fill={G} />
      <path d="M21 24a4 4 0 0 1 4-2" stroke="var(--pic-glare)" />
    </>
  ),
  fridge: (
    <>
      <rect x="12" y="3" width="24" height="37" rx="2.5" fill={L} />
      <path d="M12 15h24M16 7v5M16 19v8" strokeWidth="2.2" />
      {ground}
    </>
  ),
  'kitchen-base': (
    <>
      <rect x="5" y="17" width="38" height="3.5" rx="1" fill={W} />
      <rect x="7" y="20.5" width="34" height="16" fill={L} />
      <path d="M24 20.5v16M19 24h3M26 24h3" />
      <path d="M8 36.5h32v4.5H8z" fill={D} />
      <path d="M17 17v-5a3 3 0 0 1 6 0" fill="none" />
    </>
  ),
  'kitchen-wall': (
    <>
      <path d="M4 4h40" className="pic-ground" />
      <rect x="7" y="4" width="34" height="17" fill={L} />
      <path d="M24 4v17M20 18h3M25 18h3" />
      <rect x="5" y="34" width="38" height="3" rx="1" fill={W} opacity=".55" />
      <path d="M24 21v13" strokeDasharray="1.5 2.5" opacity=".5" />
    </>
  ),
  shelf: (
    <>
      <path d="M4 10v30" className="pic-ground" />
      <rect x="4" y="22" width="36" height="3.5" rx="1" fill={W} />
      <path d="M9 25.5l4 4M33 25.5l4 4" />
      <path d="M12 22v-8M14.5 22v-6M17 22v-9" />
      <path d="M26 22c0-5 8-5 8 0z" fill={V} />
    </>
  ),
  toilet: (
    <>
      <rect x="10" y="7" width="12" height="17" rx="2" fill={L} />
      <path d="M12 24h24c0 7-5 10-10 10h-5l1 7h-8l1-8c-3-2-3-6-3-9z" fill={L} />
      <path d="M12 24h24" strokeWidth="2.4" />
      <path d="M14 10.5h4" />
      {ground}
    </>
  ),
  bidet: (
    <>
      <path d="M10 22h28c0 7-5 11-11 11h-2l1 8h-8l1-8c-6-1-9-5-9-11z" fill={L} />
      <path d="M10 22h28" strokeWidth="2.4" />
      <path d="M24 22v-5h4" />
      {ground}
    </>
  ),
  vanity: (
    <>
      <rect x="6" y="20" width="36" height="4" rx="1.5" fill={L} />
      <rect x="8" y="24" width="32" height="12" fill={W} />
      <path d="M8 30h32M20 27h8M20 33h8M10 36v5M38 36v5" />
      <path d="M24 20v-6h5v2" />
      <rect x="12" y="4" width="24" height="10" rx="1" fill={G} opacity=".9" />
    </>
  ),
  shower: (
    <>
      <rect x="6" y="36" width="36" height="5" rx="1" fill={L} />
      <rect x="8" y="6" width="32" height="30" fill={G} opacity=".75" />
      <path d="M36 6v30M36 9h-8M24 12h8" />
      <path d="M24 12a4 2 0 0 1 8 0z" fill={L} />
      <path d="M25 16v4M28 16v5M31 16v4" strokeDasharray="1 2" />
    </>
  ),
  bathtub: (
    <>
      <path d="M3 21h42v4c0 7-5 11-11 11H14C8 36 3 32 3 25z" fill={L} />
      <path d="M3 21h42" strokeWidth="2.4" />
      <path d="M10 36l-1.5 5M38 36l1.5 5M38 21v-8h-4v3" />
    </>
  ),
  rug: (
    <>
      <path d="M10 26h28l6 9H4z" fill={F} />
      <path d="M13 28.5h22l3 4.5H10z" fill="none" opacity=".55" />
      <path d="M5 35.5v3M9 35.5v3M13 35.5v3M17 35.5v3M21 35.5v3M25 35.5v3M29 35.5v3M33 35.5v3M37 35.5v3M41 35.5v3" />
    </>
  ),
  plant: (
    <>
      <path d="M24 28c-1-8-7-13-14-14 1 8 6 13 14 14zM24 28c1-10 6-17 13-19 0 10-5 17-13 19zM24 28c-1-6 0-14 0-21" fill={V} />
      <path d="M16 28h16l-2 13H18z" fill="var(--pic-clay)" />
      <path d="M16 31.5h16" />
    </>
  ),
  stairs: (
    <>
      <path d="M6 41V35h7v-6h7v-6h7v-6h7v-6h8v30" fill={W} />
      <path d="M6 35h7M13 29h7M20 23h7M27 17h7M34 11h8" />
      <path d="M8 30l30-24" opacity=".55" />
      {ground}
    </>
  ),
  'table-lamp': (
    <>
      <path d="M16 12h16l4 12H12z" fill={F} />
      <path d="M24 24v12M17 38h14" strokeWidth="2.2" />
      <path d="M19 27l-2 3M29 27l2 3" stroke="var(--pic-glow)" />
      {ground}
    </>
  ),
  pendant: (
    <>
      <path d="M18 4h12M24 4v14" />
      <path d="M24 18c-9 0-14 6-15 12h30c-1-6-6-12-15-12z" fill={D} />
      <path d="M20 33c1 2.5 2.4 3.5 4 3.5s3-1 4-3.5" fill="var(--pic-glow)" stroke="var(--pic-glow)" />
      <path d="M14 37l-2 4M34 37l2 4M24 39v3" stroke="var(--pic-glow)" />
    </>
  ),
  'ceiling-lamp': (
    <>
      <path d="M4 7h40" className="pic-ground" />
      <path d="M11 7h26v3c0 5-5.8 8-13 8s-13-3-13-8z" fill={L} />
      <path d="M16 23l-3 5M32 23l3 5M24 23v6M10 20l-4 3M38 20l4 3" stroke="var(--pic-glow)" />
    </>
  ),
  'spot-track': (
    <>
      <path d="M4 7h40" className="pic-ground" />
      <rect x="6" y="9" width="36" height="3" rx="1" fill={D} />
      {[12, 24, 36].map((x) => (
        <g key={x}>
          <path d={`M${x} 12v3`} />
          <rect x={x - 3.5} y="15" width="7" height="9" rx="2" fill={D} transform={`rotate(${(x - 24) * 0.9} ${x} 15)`} />
        </g>
      ))}
      <path d="M8 30l-2 6M24 29v7M40 30l2 6" stroke="var(--pic-glow)" />
    </>
  ),
  'wall-lamp': (
    <>
      <path d="M8 4v38" strokeWidth="3" opacity=".35" />
      <rect x="9" y="17" width="4" height="10" rx="1" fill={D} />
      <path d="M13 22h7" strokeWidth="2" />
      <path d="M17 12h12l5 12H12z" fill={F} />
      <path d="M18 29l-2 4M30 29l2 4M24 29v5M36 22l4 0" stroke="var(--pic-glow)" />
    </>
  ),
  'floor-lamp': (
    <>
      <path d="M17 5h14l4 10H13z" fill={F} />
      <path d="M24 15v24M17 41h14" strokeWidth="2.2" />
      <path d="M19 18l-2 4M29 18l2 4M24 18v5" stroke="var(--pic-glow)" />
    </>
  ),
  'bed-single': (
    <>
      <rect x="10" y="12" width="7" height="27" rx="2" fill={F} />
      <rect x="15" y="27" width="25" height="9" rx="2" fill={W} />
      <rect x="16" y="21" width="24" height="7" rx="2.5" fill={L} />
      <rect x="18" y="17" width="9" height="5" rx="2.5" fill={L} />
      {legs([19, 37], 36)}
    </>
  ),
  crib: (
    <>
      <rect x="8" y="14" width="32" height="22" rx="2" fill={L} />
      <path d="M8 14v27M40 14v27M8 18h32M8 32h32" strokeWidth="2" />
      <path d="M13 18v14M18 18v14M23 18v14M28 18v14M33 18v14" />
      <rect x="10" y="27" width="28" height="4" rx="2" fill={F} />
    </>
  ),
  'vanity-table': (
    <>
      <ellipse cx="24" cy="12" rx="9" ry="8" fill={G} />
      <path d="M24 20v3" />
      <rect x="6" y="23" width="36" height="7" rx="1" fill={L} />
      <path d="M20 26.5h8" />
      <path d="M9 30l-1 11M39 30l1 11" strokeWidth="2" />
      {ground}
    </>
  ),
  mirror: (
    <>
      <rect x="15" y="4" width="18" height="37" rx="9" fill={W} />
      <rect x="18" y="7" width="12" height="31" rx="6" fill={G} />
      <path d="M21 13l5-4M21 18l7-6" opacity=".6" />
      {ground}
    </>
  ),
  pouf: (
    <>
      <ellipse cx="24" cy="22" rx="14" ry="4" fill={F} />
      <path d="M10 22v13c0 2.5 6 4 14 4s14-1.5 14-4V22" fill={F} />
      <path d="M17 25.5v12M31 25.5v12" opacity=".5" />
      {ground}
    </>
  ),
  'side-table': (
    <>
      <ellipse cx="24" cy="19" rx="12" ry="3" fill={W} />
      <path d="M24 22v17" strokeWidth="2.2" />
      <ellipse cx="24" cy="40" rx="7" ry="1.5" fill={D} />
      <path d="M20 16v-6h8v6" fill={L} />
    </>
  ),
  'dining-round': (
    <>
      <ellipse cx="24" cy="18" rx="19" ry="4" fill={W} />
      <path d="M22 22h4l1 16h-6z" fill={W} />
      <ellipse cx="24" cy="39.5" rx="9" ry="1.8" fill={W} />
    </>
  ),
  piano: (
    <>
      <rect x="6" y="7" width="36" height="34" rx="1.5" fill={D} />
      <rect x="4" y="22" width="40" height="5" rx="1" fill={L} />
      <path d="M9 22v3M13 22v3M19 22v3M23 22v3M27 22v3M33 22v3M37 22v3" stroke="var(--ink)" strokeWidth="2" />
      <rect x="16" y="11" width="16" height="7" rx="1" fill={L} />
      <path d="M22 41v-3h4v3" />
    </>
  ),
  console: (
    <>
      <rect x="5" y="17" width="38" height="3.5" rx="1" fill={W} />
      <path d="M8 20.5V41M40 20.5V41M8 34h32" strokeWidth="1.8" />
      <rect x="13" y="9" width="7" height="8" rx="3" fill={V} />
      <path d="M30 17v-8h6v8" fill={L} />
      {ground}
    </>
  ),
  bench: (
    <>
      <rect x="4" y="22" width="40" height="5" rx="2" fill={F} />
      <rect x="5" y="27" width="38" height="3" rx="1" fill={W} />
      <path d="M8 30v11M40 30v11M8 36h32" strokeWidth="1.8" />
      {ground}
    </>
  ),
  'dining-bench': (
    <>
      <rect x="4" y="24" width="40" height="4" rx="1.5" fill={W} />
      <path d="M9 28v13M39 28v13M9 34h30" strokeWidth="2" />
      {ground}
    </>
  ),
  'coat-rack': (
    <>
      <path d="M24 7v32" strokeWidth="2.4" />
      <path d="M24 10l-7-3M24 10l7-3M24 15l-8 1M24 15l8 1" />
      <path d="M14 15c-3 4-3 11 1 15h6V16" fill={F} />
      <ellipse cx="24" cy="40" rx="8" ry="1.6" fill={D} />
      <circle cx="24" cy="6" r="1.6" fill={W} />
    </>
  ),
  dryer: (
    <>
      <rect x="9" y="5" width="30" height="36" rx="2" fill={L} />
      <path d="M9 12h30" />
      <circle cx="33" cy="8.5" r="1.4" />
      <rect x="13" y="7" width="12" height="3" rx="1" fill={D} />
      <circle cx="24" cy="26" r="9" fill={L} strokeWidth="2.2" />
      <circle cx="24" cy="26" r="6" fill={G} />
      <path d="M20 26c2-2 6-2 8 0" opacity=".6" />
    </>
  ),
  'kitchen-island': (
    <>
      <rect x="3" y="18" width="42" height="4" rx="1" fill={L} />
      <rect x="6" y="22" width="30" height="16" fill={L} />
      <path d="M16 22v16M26 22v16M13 30v-3M19 30v-3M29 30v-3" />
      <path d="M40 22v19M37 31h6" />
      <path d="M12 18v-6h4" />
      <rect x="6" y="38" width="30" height="3" fill={D} />
    </>
  ),
  'oven-column': (
    <>
      <rect x="13" y="3" width="22" height="38" rx="1" fill={L} />
      <rect x="15" y="17" width="18" height="12" rx="1" fill={D} />
      <rect x="17" y="20" width="14" height="6" rx="1" fill={G} />
      <path d="M13 15h22M13 31h22M17 18.5h14" />
      <path d="M31 8v4M31 34v4" />
    </>
  ),
  'drawer-unit': (
    <>
      <rect x="14" y="10" width="20" height="28" rx="1.5" fill={L} />
      <path d="M14 19.5h20M14 29h20M21 14.5h6M21 24h6M21 33.5h6" />
      <circle cx="17" cy="40" r="1.4" fill="var(--ink)" />
      <circle cx="31" cy="40" r="1.4" fill="var(--ink)" />
    </>
  ),
  'filing-cabinet': (
    <>
      <rect x="9" y="7" width="30" height="31" rx="1" fill={L} />
      <path d="M24 7v31M21 20v5M27 20v5" />
      <rect x="9" y="38" width="30" height="3" fill={D} />
    </>
  ),
  'wall-art': (
    <>
      <rect x="8" y="9" width="32" height="25" rx="1" fill={D} />
      <rect x="11" y="12" width="26" height="19" fill={L} />
      <path d="M11 28l8-8 6 6 4-3 8 6" fill={V} />
      <circle cx="31" cy="17" r="2.5" fill={W} />
    </>
  ),
  curtain: (
    <>
      <path d="M5 6h38" strokeWidth="2.2" />
      <path d="M8 6c-1 12 2 24 0 35h10c-3-10-4-24-2-35zM40 6c1 12-2 24 0 35H30c3-10 4-24 2-35z" fill={L} />
      <path d="M11 9v30M37 9v30" opacity=".5" />
      <path d="M18 10h12v25H18z" fill={G} opacity=".6" />
    </>
  ),
  basket: (
    <>
      <path d="M11 20h26l-3 21H14z" fill={W} />
      <path d="M12 25h24M13 30h22M13.5 35h21" opacity=".6" />
      <path d="M16 20c0-5 16-5 16 0" />
      <path d="M17 20c1-6 6-9 9-8" fill={L} />
    </>
  ),
  'out-table': (
    <>
      <rect x="4" y="18" width="40" height="4" rx="1" fill={W} />
      <path d="M14 18v4M24 18v4M34 18v4" opacity=".5" />
      <path d="M8 22v19M40 22v19M8 31h32" strokeWidth="2.2" />
      {ground}
    </>
  ),
  'bistro-table': (
    <>
      <ellipse cx="24" cy="17" rx="13" ry="3" fill={D} />
      <path d="M24 20v19" strokeWidth="2" />
      <path d="M17 41l7-4 7 4" />
      <path d="M21 14v-5h6v5" fill={V} />
    </>
  ),
  'out-chair': (
    <>
      <path d="M16 23V8h16v15" fill={W} />
      <path d="M16 12h16M16 16h16M16 20h16" />
      <rect x="12" y="23" width="24" height="4" rx="1" fill={W} />
      <path d="M11 19h4M33 19h4" strokeWidth="2.2" />
      <path d="M14 27v14M34 27v14M14 34h20" strokeWidth="1.8" />
      {ground}
    </>
  ),
  'out-sofa': (
    <>
      <rect x="6" y="14" width="36" height="15" rx="2" fill={W} />
      <path d="M6 18h36M6 22h36M6 26h36" opacity=".45" />
      <rect x="10" y="17" width="13" height="9" rx="3" fill={L} />
      <rect x="25" y="17" width="13" height="9" rx="3" fill={L} />
      <rect x="8" y="26" width="32" height="7" rx="2.5" fill={L} />
      <rect x="4" y="22" width="6" height="13" rx="2" fill={W} />
      <rect x="38" y="22" width="6" height="13" rx="2" fill={W} />
      {legs([8, 40], 35, 39)}
    </>
  ),
  'out-armchair': (
    <>
      <rect x="12" y="13" width="24" height="16" rx="2" fill={W} />
      <path d="M12 17h24M12 21h24M12 25h24" opacity=".45" />
      <rect x="16" y="16" width="16" height="10" rx="3" fill={L} />
      <rect x="14" y="26" width="20" height="7" rx="2.5" fill={L} />
      <rect x="9" y="21" width="6" height="14" rx="2" fill={W} />
      <rect x="33" y="21" width="6" height="14" rx="2" fill={W} />
      {legs([13, 35], 35, 39)}
    </>
  ),
  sunbed: (
    <>
      <path d="M5 30h30l8-14" strokeWidth="2.2" />
      <path d="M6 27h28l7-12 3 2-8 13H6z" fill={L} />
      <path d="M8 31v8M33 31v8" strokeWidth="2" />
      <circle cx="40" cy="38" r="2.4" fill={D} />
      {ground}
    </>
  ),
  'hanging-chair': (
    <>
      <path d="M9 41V6h18v5" strokeWidth="2.2" />
      <path d="M5 41h10" strokeWidth="2.2" />
      <path d="M27 11v4" />
      <path d="M27 15c-9 0-11 9-11 14 0 6 5 9 11 9s11-3 11-9c0-5-2-14-11-14z" fill={W} />
      <path d="M18 24c3 2 15 2 18 0M17 30c4 2 16 2 20 0" opacity=".5" />
      <rect x="20" y="26" width="14" height="6" rx="3" fill={L} />
    </>
  ),
  umbrella: (
    <>
      <path d="M4 18C8 8 16 5 24 5s16 3 20 13z" fill={F} />
      <path d="M14 18c1-6 5-11 10-13 5 2 9 7 10 13" opacity=".5" />
      <path d="M24 3v35" strokeWidth="2" />
      <rect x="17" y="37" width="14" height="4" rx="1" fill={D} />
    </>
  ),
  pergola: (
    <>
      <path d="M4 10h40v4H4z" fill={D} />
      <path d="M8 10V7M14 10V7M20 10V7M26 10V7M32 10V7M38 10V7" />
      <path d="M7 14v27M41 14v27" strokeWidth="2.6" />
      <path d="M13 41c0-6 4-8 8-8" fill="none" />
      <path d="M10 14c4 3 8 3 12 0M26 14c4 3 8 3 12 0" stroke="var(--pic-leaf)" strokeWidth="2.4" />
      {ground}
    </>
  ),
  lantern: (
    <>
      <path d="M24 4v3M19 7h10" />
      <path d="M16 13l8-6 8 6z" fill={D} />
      <rect x="17" y="13" width="14" height="22" rx="1" fill={G} />
      <rect x="21" y="23" width="6" height="10" rx="1" fill={L} />
      <path d="M24 23c-1.5-2 0-4 0-5 1 1 1.5 3 0 5z" fill="#f2c14e" />
      <rect x="15" y="35" width="18" height="4" rx="1" fill={D} />
    </>
  ),
  'string-lights': (
    <>
      <path d="M3 10c7 8 14 9 21 5s14-3 21 4" fill="none" />
      {[8, 16, 24, 32, 40].map((x, k) => (
        <g key={x}>
          <path d={`M${x} ${[15, 18, 15, 16, 19][k]}v3`} />
          <ellipse cx={x} cy={[21, 24, 21, 22, 25][k]} rx="2.2" ry="3" fill="#f2d377" />
        </g>
      ))}
    </>
  ),
  planter: (
    <>
      <path d="M8 26c0-8 6-12 9-12 1 5-2 10-9 12zM18 25c-1-9 3-15 7-16 1 7-1 13-7 16zM27 25c0-8 5-13 9-13 0 6-3 11-9 13zM34 26c2-6 5-8 8-8-1 5-3 7-8 8z" fill={V} />
      <rect x="5" y="25" width="38" height="14" rx="1" fill={D} />
      <path d="M5 29h38" opacity=".5" />
      {ground}
    </>
  ),
  'pot-plant': (
    <>
      <circle cx="24" cy="15" r="10" fill={V} />
      <circle cx="17" cy="20" r="6" fill={V} />
      <circle cx="31" cy="20" r="6" fill={V} />
      <path d="M16 26h16l-2.5 15h-11z" fill="var(--pic-clay)" />
      <path d="M15 26h18" strokeWidth="2" />
    </>
  ),
  'olive-tree': (
    <>
      <ellipse cx="24" cy="12" rx="15" ry="8" fill={V} />
      <ellipse cx="15" cy="16" rx="7" ry="4" fill={V} />
      <ellipse cx="33" cy="15" rx="7" ry="4" fill={V} />
      <path d="M24 19c-1 4 1 7-1 11M24 22c2-2 4-2 6-4" strokeWidth="2.2" />
      <path d="M17 30h14l-2 11H19z" fill="var(--pic-clay)" />
    </>
  ),
  'vertical-garden': (
    <>
      <rect x="9" y="5" width="30" height="34" rx="1" fill={W} />
      {[9, 19, 29].map((y) => (
        <g key={y}>
          <rect x="11" y={y + 4} width="26" height="5" rx="1.5" fill={D} />
          <path d={`M13 ${y + 4}c1-4 4-5 6-4M21 ${y + 4}c0-4 3-5 5-4M29 ${y + 4}c1-4 4-5 6-3`} fill={V} />
        </g>
      ))}
      {ground}
    </>
  ),
  bbq: (
    <>
      <path d="M13 22a11 9 0 0 1 22 0z" fill={D} />
      <path d="M21 13h6" strokeWidth="2.2" />
      <rect x="12" y="22" width="24" height="6" rx="2" fill={D} />
      <path d="M4 23h8M36 23h8" strokeWidth="2.4" stroke="var(--pic-wood)" />
      <path d="M15 28l-2 13M33 28l2 13M14 35h20" />
      <circle cx="35" cy="40" r="2" fill={D} />
      <path d="M20 9c0-2 2-2 1-5M26 9c0-2 2-2 1-5" opacity=".5" />
    </>
  ),
  'out-rug': (
    <>
      <path d="M10 26h28l6 9H4z" fill="#7f9a8c" />
      <path d="M9 29h30M7 32h34" stroke="var(--pic-lac)" strokeWidth="1.6" />
    </>
  ),
  'storage-box': (
    <>
      <rect x="5" y="16" width="38" height="5" rx="1.5" fill={D} />
      <rect x="6" y="21" width="36" height="18" rx="1.5" fill={W} />
      <path d="M6 26h36M6 31h36M6 35h36" opacity=".5" />
      <path d="M21 18.5h6" strokeWidth="2" />
      {ground}
    </>
  ),
  'out-shower': (
    <>
      <path d="M20 41V6h12" strokeWidth="2.6" stroke="var(--pic-wood)" />
      <ellipse cx="32" cy="8" rx="5" ry="1.6" fill={D} />
      <path d="M30 12l-1 6M32 12v7M34 12l1 6" stroke="var(--pic-glass)" strokeWidth="1.8" />
      <rect x="22" y="22" width="4" height="3" rx="1" fill={D} />
      <rect x="10" y="38" width="28" height="3" rx="1" fill={W} />
    </>
  ),
  pool: (
    <>
      <rect x="3" y="16" width="42" height="20" rx="2" fill={L} />
      <rect x="7" y="20" width="34" height="12" rx="1" fill="var(--pic-glass)" />
      <path d="M10 25c3-2 5 2 8 0s5 2 8 0 5 2 8 0 4 2 5 0" stroke="var(--pic-glass-ink)" />
      <path d="M33 10v13M38 10v13M33 13h5M33 17h5" strokeWidth="1.8" />
      {ground}
    </>
  ),
  'hot-tub': (
    <>
      <path d="M6 22h36v19H6z" fill={W} />
      <path d="M12 22v19M18 22v19M24 22v19M30 22v19M36 22v19" opacity=".4" />
      <rect x="4" y="18" width="40" height="5" rx="1.5" fill={L} />
      <path d="M10 18c2-2 4 0 6-2s4 0 6-2M26 18c2-2 4 0 6-2s4 0 6-2" stroke="var(--pic-glass-ink)" />
      <circle cx="16" cy="11" r="1.4" /><circle cx="22" cy="8" r="1.2" /><circle cx="30" cy="10" r="1.4" />
    </>
  ),
  hammock: (
    <>
      <path d="M5 41l3-30M43 41l-3-30" strokeWidth="2.6" />
      <path d="M3 41h42" strokeWidth="2.4" />
      <path d="M8 13l6 12M40 13l-6 12" />
      <path d="M13 24c5 9 17 9 22 0z" fill={F} />
    </>
  ),
  swing: (
    <>
      <path d="M4 8h40" strokeWidth="3" stroke={W} />
      <path d="M6 41 10 8M42 41 38 8" strokeWidth="2.6" />
      <path d="M17 9v22M27 9v22M23 9v18M33 9v18" />
      <rect x="15" y="30" width="14" height="3" rx="1" fill="#e2b23a" />
      <rect x="21" y="26" width="14" height="3" rx="1" fill="#e2b23a" opacity=".7" />
      {ground}
    </>
  ),
  'play-house': (
    <>
      <path d="M5 14 13 5l8 9z" fill="var(--pic-leaf)" />
      <path d="M6 14v27M20 14v27" strokeWidth="2.2" />
      <path d="M6 24h14" strokeWidth="2.4" stroke={W} />
      <path d="M20 24c8 0 10 6 14 12 2 3 5 5 10 5" stroke="#e2b23a" strokeWidth="3.4" fill="none" />
      <path d="M9 28v13M15 28v13M9 32h6M9 37h6" />
      {ground}
    </>
  ),
  trampoline: (
    <>
      <ellipse cx="24" cy="22" rx="20" ry="5" fill={D} />
      <ellipse cx="24" cy="22" rx="15" ry="3.2" fill={L} />
      <path d="M8 26v15M40 26v15M18 27v14M30 27v14" />
      {ground}
    </>
  ),
  sandbox: (
    <>
      <path d="M4 30h40v11H4z" fill={W} />
      <path d="M8 30c4-5 10-6 16-3s12-1 16 3z" fill="#e7d3a6" />
      <path d="M30 18l-4 12M26 18h8" strokeWidth="1.8" />
      {ground}
    </>
  ),
  gazebo: (
    <>
      <path d="M3 17 24 6l21 11z" fill={F} />
      <path d="M24 2v4" />
      <path d="M6 17v24M42 17v24M18 17v24M30 17v24" strokeWidth="2" />
      <path d="M6 17c3 6 9 6 12 0M30 17c3 6 9 6 12 0" fill={F} opacity=".6" />
      {ground}
    </>
  ),
  'garden-shed': (
    <>
      <path d="M4 17 24 6l20 11" fill={D} strokeWidth="2.2" />
      <path d="M8 16h32v25H8z" fill={W} />
      <path d="M8 22h32M8 28h32M8 34h32" opacity=".35" />
      <rect x="13" y="22" width="11" height="19" fill={L} />
      <rect x="29" y="22" width="7" height="7" fill={G} />
      {ground}
    </>
  ),
  carport: (
    <>
      <path d="M3 10h42v4H3z" fill={D} />
      <path d="M6 14v27M42 14v27" strokeWidth="2.6" />
      <path d="M11 34c0-6 3-9 8-9h10c5 0 8 3 8 9v3H11z" fill={L} />
      <path d="M15 25l3-5h12l3 5" fill={G} />
      <circle cx="16" cy="37" r="3" fill={D} /><circle cx="32" cy="37" r="3" fill={D} />
      {ground}
    </>
  ),
  awning: (
    <>
      <path d="M4 4v37" strokeWidth="2.6" />
      <rect x="4" y="8" width="8" height="5" rx="1" fill={L} />
      <path d="M10 10l32 9v5H38l-28-9z" fill={F} />
      <path d="M18 13l-2 5M26 15l-2 5M34 17l-2 5" stroke="#fff" strokeWidth="2" />
      <path d="M38 24h4v4h-4z" fill={F} />
      {ground}
    </>
  ),
  greenhouse: (
    <>
      <path d="M6 18 24 7l18 11v23H6z" fill={G} />
      <path d="M6 18h36M24 7v34M15 13v28M33 13v28" opacity=".6" />
      <circle cx="13" cy="35" r="3.5" fill={V} /><circle cx="35" cy="35" r="3.5" fill={V} />
      {ground}
    </>
  ),
  'garden-steps': (
    <>
      <path d="M6 41V33h12v-8h12v-8h12v24z" fill={L} />
      <path d="M6 33h12M18 25h12M30 17h12" strokeWidth="2.2" />
      {ground}
    </>
  ),
  deck: (
    <>
      <path d="M3 32h42v6H3z" fill={W} />
      <path d="M10 32v6M18 32v6M26 32v6M34 32v6M42 32v6" opacity=".45" />
      <path d="M6 38v3M42 38v3" />
      {ground}
    </>
  ),
  'garden-path': (
    <>
      <path d="M10 41 18 8h12l8 33z" fill="#e7e1d3" />
      <path d="M16 16h16M14 24h20M12 32h24" />
    </>
  ),
  'stepping-stones': (
    <>
      <ellipse cx="18" cy="37" rx="9" ry="3.5" fill={L} />
      <ellipse cx="30" cy="28" rx="8" ry="3" fill={L} />
      <ellipse cx="19" cy="20" rx="7" ry="2.6" fill={L} />
      <ellipse cx="29" cy="13" rx="6" ry="2.2" fill={L} />
      <path d="M6 41c2-2 3-2 5 0M38 33c2-2 3-2 5 0" stroke={V} />
    </>
  ),
  gravel: (
    <>
      <path d="M3 30h42v11H3z" fill="#ddd6c8" />
      {[[8, 34], [14, 37], [20, 33], [26, 36], [32, 34], [38, 37], [11, 39], [23, 39], [35, 39], [41, 32]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" fill={D} />
      ))}
    </>
  ),
  'flower-bed': (
    <>
      <path d="M3 34h42v7H3z" fill={L} />
      <path d="M8 34c0-8 4-10 6-10s4 4 4 10M20 34c0-10 3-12 5-12s5 3 5 12M31 34c0-7 3-9 5-9s4 3 4 9" fill={V} />
      <circle cx="14" cy="22" r="2.4" fill="#d0607a" /><circle cx="25" cy="19" r="2.4" fill="#e2b23a" /><circle cx="36" cy="23" r="2.4" fill="#d0607a" />
    </>
  ),
  'garden-wall': (
    <>
      <path d="M3 22h42v19H3z" fill={L} />
      <path d="M2 19h44v4H2z" fill={D} />
      <path d="M3 29h42M3 35h42M14 23v6M30 23v6M22 29v6M38 29v6M10 35v6M26 35v6" opacity=".5" />
    </>
  ),
  'gate-pillar': (
    <>
      <rect x="15" y="17" width="18" height="24" fill={L} />
      <path d="M13 14h22v3H13z" fill={D} />
      <path d="M19 14V7h10v7z" fill={G} />
      <path d="M18 7h12l-6-4z" fill={D} />
      <circle cx="24" cy="10.5" r="1.8" fill="#f2c14e" />
      <path d="M15 24h18M15 31h18" opacity=".4" />
    </>
  ),
  'low-hedge': (
    <>
      <path d="M4 41V26c0-4 4-6 7-4 1-4 7-5 9-1 2-3 7-3 9 0 2-3 8-2 9 2 3-1 6 1 6 4v14z" fill={V} />
      <path d="M12 30c2 2 4 2 6 0M26 32c2 2 4 2 6 0" opacity=".5" />
    </>
  ),
  trellis: (
    <>
      <rect x="10" y="33" width="28" height="8" fill="var(--pic-clay)" />
      <path d="M12 33V6h24v27M18 6v27M24 6v27M30 6v27M12 13h24M12 20h24M12 27h24" stroke={W} />
      <circle cx="17" cy="24" r="4" fill={V} /><circle cx="28" cy="17" r="4.5" fill={V} /><circle cx="21" cy="11" r="3.4" fill={V} />
      <circle cx="29" cy="16" r="1.4" fill="#d0607a" /><circle cx="20" cy="10" r="1.2" fill="#d0607a" />
    </>
  ),
  letterbox: (
    <>
      <path d="M22 26h4v15h-4z" fill={D} />
      <path d="M12 26V16c0-5 4-8 8-8h8c5 0 8 3 8 8v10z" fill={D} />
      <path d="M17 14h14" stroke="#fff" strokeWidth="2" />
      <path d="M36 12v-6h6v4h-6" fill="#d0607a" />
      {ground}
    </>
  ),
  'bike-rack': (
    <>
      <path d="M6 41V24a5 5 0 0 1 10 0v17M19 41V24a5 5 0 0 1 10 0v17M32 41V24a5 5 0 0 1 10 0v17" strokeWidth="2" />
      <circle cx="16" cy="32" r="8" fill="none" opacity=".45" />
      {ground}
    </>
  ),
  tree: (
    <>
      <path d="M22 41V24h4v17z" fill={W} />
      <path d="M24 26l-6-5M24 28l6-6" />
      <path d="M24 3c-9 0-15 6-14 13-4 2-5 8-1 11 3 3 9 2 15 0 6 2 12 3 15 0 4-3 3-9-1-11 1-7-5-13-14-13z" fill={V} />
      {ground}
    </>
  ),
  'fruit-tree': (
    <>
      <path d="M22 41V26h4v15z" fill={W} />
      <circle cx="24" cy="17" r="13" fill={V} />
      <circle cx="17" cy="15" r="2" fill="#e58a2a" /><circle cx="28" cy="11" r="2" fill="#e58a2a" /><circle cx="30" cy="21" r="2" fill="#e58a2a" /><circle cx="20" cy="23" r="2" fill="#e58a2a" />
      {ground}
    </>
  ),
  cypress: (
    <>
      <path d="M23 41v-5h2v5z" fill={W} />
      <path d="M24 2c-5 8-8 18-7 27 1 5 4 7 7 7s6-2 7-7c1-9-2-19-7-27z" fill="#5a7a46" />
      <path d="M22 12c2 3 2 6 0 9M26 18c-2 3-2 6 0 9" opacity=".45" />
      {ground}
    </>
  ),
  palm: (
    <>
      <path d="M22 41c1-10 1-20 2-28h3c0 8 0 18-1 28z" fill={W} />
      <path d="M25 13c-6-5-14-5-20 0 6-1 12 0 20 0zM25 13c6-5 14-5 20 0-6-1-12 0-20 0zM25 13c-3-6-9-9-15-8 5 1 10 4 15 8zM25 13c3-6 9-9 15-8-5 1-10 4-15 8zM25 13c-5 2-9 7-10 12 3-5 6-8 10-12zM25 13c5 2 9 7 10 12-3-5-6-8-10-12z" fill={V} />
      {ground}
    </>
  ),
  shrub: (
    <>
      <path d="M8 41c-4 0-5-6-2-9-1-5 4-9 8-7 2-5 10-6 13-2 4-3 11 0 11 5 4 1 5 7 2 9-2 2-5 4-8 4z" fill={V} />
      <path d="M16 32c2 2 5 2 7 0M28 30c2 2 4 2 6 0" opacity=".5" />
    </>
  ),
  lavender: (
    <>
      <path d="M4 41c0-6 4-9 8-9s6 3 8 0 8-3 10 0 4-1 8 0 6 4 6 9z" fill={V} />
      {[9, 15, 21, 27, 33, 39].map((x, k) => (
        <g key={x}>
          <path d={`M${x} 33V${20 + (k % 2) * 3}`} stroke={V} />
          <ellipse cx={x} cy={19 + (k % 2) * 3} rx="1.8" ry="4" fill="#8f7bbd" />
        </g>
      ))}
    </>
  ),
  'lamp-post': (
    <>
      <path d="M24 16v23" strokeWidth="2.6" />
      <path d="M18 39h12v2H18z" fill={D} />
      <path d="M19 9h10l-1 8h-8z" fill="#f6e3a6" />
      <path d="M17 9h14l-7-5z" fill={D} />
      <path d="M12 12l-3-2M36 12l3-2M12 16H8M36 16h4" stroke="#e2b23a" />
    </>
  ),
  bollard: (
    <>
      <rect x="19" y="14" width="10" height="27" rx="1" fill={D} />
      <rect x="19" y="17" width="10" height="5" fill="#f6e3a6" />
      <path d="M14 20h-3M34 20h3M15 15l-2-2M33 15l2-2" stroke="#e2b23a" />
      {ground}
    </>
  ),
  'ground-spot': (
    <>
      <path d="M18 41v-4h12v4z" fill={D} />
      <path d="M20 37l-6-26h20l-6 26z" fill="#f6e3a6" opacity=".6" />
      <path d="M20 37h8" stroke="#e2b23a" strokeWidth="2" />
      {ground}
    </>
  ),
  'garden-bench': (
    <>
      <path d="M6 16h36v4H6zM6 22h36v3H6z" fill={W} />
      <path d="M5 28h38v4H5z" fill={W} />
      <path d="M7 14v27M41 14v27M11 32v9M37 32v9" strokeWidth="2.4" />
      {ground}
    </>
  ),
  daybed: (
    <>
      <path d="M4 7h40v3H4z" fill={L} />
      <path d="M6 10v31M42 10v31" strokeWidth="2.2" />
      <path d="M6 10c2 10 2 20 0 28M42 10c-2 10-2 20 0 28" fill={F} opacity=".6" />
      <rect x="8" y="28" width="32" height="7" rx="2" fill={F} />
      <rect x="10" y="22" width="12" height="6" rx="3" fill={L} />
      <rect x="8" y="35" width="32" height="4" fill={W} />
      {ground}
    </>
  ),
  'outdoor-kitchen': (
    <>
      <rect x="3" y="20" width="42" height="21" fill={L} />
      <path d="M2 18h44v3H2z" fill={D} />
      <path d="M8 24h10v14H8zM20 24h10v14H20zM32 24h10v14H32z" fill={W} />
      <path d="M8 15h12v3H8z" fill={D} />
      <path d="M36 18V8h5v3" />
      <path d="M11 12c0-2 2-2 2-4M16 12c0-2 2-2 2-4" opacity=".5" />
    </>
  ),
  'pizza-oven': (
    <>
      <rect x="6" y="26" width="36" height="15" fill={L} />
      <path d="M14 33h20v8H14z" fill={W} />
      <path d="M4 24h40v3H4z" fill={D} />
      <path d="M9 24c0-9 7-14 15-14s15 5 15 14z" fill="var(--pic-clay)" />
      <path d="M19 24v-5a5 5 0 0 1 10 0v5z" fill={D} />
      <path d="M22 24c0-2 1-3 2-4 1 1 2 2 2 4z" fill="#f2a43a" />
      <path d="M30 12V4h5v9" fill={D} />
    </>
  ),
  'fire-pit': (
    <>
      <path d="M6 30h36l-3 11H9z" fill={L} />
      <path d="M6 30h36" strokeWidth="2.4" />
      <path d="M24 29c-6-3-5-9-1-13 0 3 2 5 4 5 1-3 0-6-2-9 6 3 8 9 6 13-1 2-3 4-7 4z" fill="#f2a43a" />
      <path d="M24 29c-2-2-1-5 1-7 1 2 2 3 2 5" fill="#f6d36b" />
      <path d="M15 30l18-3M15 27l18 3" stroke={W} strokeWidth="2.4" />
    </>
  ),
};

/** strumenti di costruzione: pittogrammi in pianta o in prospetto, stesso tratto */
const TOOLS: Record<string, ReactNode> = {
  roof: (
    <>
      <path d="M4 24 24 8l20 16" fill="var(--pic-clay)" strokeWidth="2.4" />
      <path d="M10 22v18h28V22L24 11z" fill="var(--pic-lac)" />
      <rect x="20" y="29" width="8" height="11" fill="var(--pic-wood)" />
      <path d="M32 14v-5h4v8" fill="var(--pic-lac)" />
    </>
  ),
  fence: (
    <>
      <path d="M7 14l3-4 3 4v26H7zM21 14l3-4 3 4v26h-6zM35 14l3-4 3 4v26h-6z" fill="var(--pic-wood)" />
      <path d="M4 20h40v5H4zM4 31h40v5H4z" fill="var(--pic-wood)" />
      <path d="M2 42h44" />
    </>
  ),
  garden: (
    <>
      <rect x="4" y="30" width="40" height="12" rx="2" fill="var(--pic-leaf)" />
      <circle cx="15" cy="17" r="9" fill="var(--pic-leaf)" />
      <path d="M15 26v6" strokeWidth="2.4" />
      <path d="M32 30c0-5 3-9 3-9s3 4 3 9" fill="var(--pic-leaf)" />
      <circle cx="28" cy="36" r="1.6" fill="var(--pic-clay)" />
      <circle cx="37" cy="38" r="1.6" fill="var(--pic-clay)" />
    </>
  ),
  terrace: (
    <>
      <path d="M6 14h36v8H6z" fill="var(--pic-lac)" />
      <rect x="6" y="22" width="36" height="18" fill="var(--pic-wood)" />
      <path d="M6 28h36M6 34h36" opacity=".5" />
      <path d="M6 40V22M42 40V22M6 26h36" strokeWidth="2.2" />
      <path d="M12 26v14M18 26v14M24 26v14M30 26v14M36 26v14" />
    </>
  ),
  room: (
    <>
      <rect x="8" y="10" width="32" height="26" fill="var(--pic-floor)" strokeWidth="3" />
      <path d="M8 42h32M8 40v4M40 40v4M44 10v26M42 10h4M42 36h4" />
    </>
  ),
  wall: (
    <>
      <path d="M6 38V14h36v24" fill="var(--pic-lac)" />
      <path d="M6 22h36M6 30h36M15 14v8M27 14v8M39 14v8M9 22v8M21 22v8M33 22v8M15 30v8M27 30v8M39 30v8" opacity=".7" />
      <circle cx="6" cy="38" r="2.4" fill="var(--pic-fab)" />
      <circle cx="42" cy="38" r="2.4" fill="var(--pic-fab)" />
    </>
  ),
  door: (
    <>
      <path d="M4 38h10M34 38h10" strokeWidth="3.2" />
      <path d="M14 38V18" strokeWidth="2.4" />
      <path d="M14 18a20 20 0 0 1 20 20" strokeDasharray="2 2.5" />
      <path d="M14 38h20" opacity=".35" />
    </>
  ),
  sliding: (
    <>
      <path d="M4 30h6M38 30h6" strokeWidth="3.2" />
      <rect x="10" y="26" width="16" height="3" fill="var(--pic-wood)" />
      <rect x="22" y="31" width="16" height="3" fill="var(--pic-wood)" />
      <path d="M14 20h12M22 20l4-2.5M22 20l4 2.5" />
    </>
  ),
  window: (
    <>
      <rect x="10" y="8" width="28" height="30" rx="1" fill="var(--pic-glass)" />
      <path d="M24 8v30M10 23h28M8 38h32" />
      <path d="M13 12l6 6" stroke="var(--pic-glare)" />
    </>
  ),
  gap: (
    <>
      <path d="M4 38V12h12v26M32 38V12h12v26" fill="var(--pic-lac)" />
      <path d="M16 12h16" strokeDasharray="2 2.5" />
      <path d="M19 26h10M19 26l3-2.5M19 26l3 2.5M29 26l-3-2.5M29 26l-3 2.5" />
    </>
  ),
  pillar: (
    <>
      <rect x="17" y="6" width="14" height="34" fill="var(--pic-lac)" />
      <path d="M17 6l14 14M17 16l14 14M17 26l14 14" opacity=".5" />
      {ground}
    </>
  ),
  radiator: (
    <>
      <rect x="8" y="14" width="32" height="20" rx="2" fill="var(--pic-lac)" />
      <path d="M14 16v16M20 16v16M26 16v16M32 16v16M11 34v5M37 34v5" />
      <path d="M16 11c-1-2 1-3 0-5M24 11c-1-2 1-3 0-5M32 11c-1-2 1-3 0-5" stroke="var(--pic-glow)" />
    </>
  ),
  obstacle: (
    <>
      <path d="M4 6h40" className="pic-ground" />
      <rect x="8" y="9" width="32" height="12" rx="3" fill="var(--pic-lac)" />
      <path d="M12 17h24" />
      <path d="M14 25c0 3 2 3 2 6M24 25c0 3 2 3 2 6M34 25c0 3 2 3 2 6" stroke="var(--pic-glass-ink)" />
      <path d="M8 38h32" strokeDasharray="2 2.5" />
    </>
  ),
  closet: (
    <>
      <path d="M6 6v34h36V6" fill="none" strokeWidth="3" />
      <rect x="10" y="8" width="28" height="30" fill="var(--pic-lac)" />
      <path d="M24 8v30M21 20v6M27 20v6" />
    </>
  ),
  outlet: (
    <>
      <rect x="11" y="11" width="26" height="26" rx="5" fill="var(--pic-lac)" />
      <circle cx="24" cy="24" r="8" />
      <circle cx="20.5" cy="24" r="1.4" fill="var(--ink)" />
      <circle cx="27.5" cy="24" r="1.4" fill="var(--ink)" />
    </>
  ),
  measure: (
    <>
      <rect x="5" y="16" width="20" height="20" rx="4" fill="var(--pic-fab)" />
      <circle cx="15" cy="26" r="4" />
      <path d="M25 30h18v6H25" fill="var(--pic-wood)" />
      <path d="M29 30v3M33 30v2M37 30v3M41 30v2" />
    </>
  ),
};

/** gruppi del catalogo generico → il loro mobile simbolo */
export const GROUP_PIC: Record<string, string> = {
  Soggiorno: 'sofa',
  Camera: 'bed',
  Studio: 'desk',
  Cucina: 'kitchen-base',
  Bagno: 'bathtub',
  'Ingresso e servizio': 'washing-machine',
  Illuminazione: 'pendant',
  Decorazione: 'plant',
  Esterno: 'umbrella',
  'Tavoli e sedie': 'out-table',
  Relax: 'out-sofa',
  'Ombra e luce': 'umbrella',
  'Piante e alberi': 'tree',
  'Barbecue e cucina': 'bbq',
  'Acqua e gioco': 'pool',
  Strutture: 'gazebo',
  'Vialetti e confini': 'garden-path',
};

export const hasPic = (type: string) => type in PICS;
export function FurniturePic({ type, size = 48, tool }: { type: string; size?: number; tool?: boolean }) {
  const body = (tool ? TOOLS[type] : (PICS[type] ?? TOOLS[type])) ?? PICS.sideboard;
  return (
    <svg className="pic" viewBox="0 0 48 48" width={size} height={size} fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {body}
    </svg>
  );
}
