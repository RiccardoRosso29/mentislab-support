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
};

/** strumenti di costruzione: pittogrammi in pianta o in prospetto, stesso tratto */
const TOOLS: Record<string, ReactNode> = {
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
};

export function FurniturePic({ type, size = 48, tool }: { type: string; size?: number; tool?: boolean }) {
  const body = (tool ? TOOLS[type] : PICS[type]) ?? PICS.sideboard;
  return (
    <svg className="pic" viewBox="0 0 48 48" width={size} height={size} fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {body}
    </svg>
  );
}
