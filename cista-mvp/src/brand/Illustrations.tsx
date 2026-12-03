import type { ReactNode } from 'react';

/**
 * Illustrazioni decorative di CiSta: piccole scene a tratto d'inchiostro con campiture morbide,
 * nello stesso linguaggio dei pittogrammi dei mobili. Usano gli stessi token (--pic-*) e quindi
 * funzionano in chiaro e in scuro. Ogni scena sta in un riquadro 240 × 150.
 */
export type SceneName = 'measure' | 'choose' | 'fits' | 'renders' | 'list' | 'search' | 'start' | 'build' | 'levels' | 'paint' | 'floors' | 'replace';

const F = 'var(--pic-fab)';
const W = 'var(--pic-wood)';
const L = 'var(--pic-lac)';
const D = 'var(--pic-dark)';
const G = 'var(--pic-glass)';
const V = 'var(--pic-leaf)';
const C = 'var(--pic-clay)';
const B = 'var(--brand)';
const FL = 'var(--pic-floor)';

/** macchia di fondo morbida, un po' irregolare, come un acquerello */
const blob = (tone: string) => (
  <path d="M28 92c-6-34 22-66 66-72s96 2 112 30 4 66-26 82-92 14-120 4S32 116 28 92z" fill={tone} stroke="none" />
);
const ground = (y = 128, x0 = 22, x1 = 218) => <path d={`M${x0} ${y}H${x1}`} className="pic-ground" />;
/** scintille: piccoli segni che dicono «fatto» */
const spark = (x: number, y: number, s = 1) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={B}>
    <path d="M0-7v4M0 3v4M-7 0h4M3 0h4" />
  </g>
);

const SCENES: Record<SceneName, ReactNode> = {
  /* metro a nastro steso lungo una parete, con la misura in cima */
  measure: (
    <>
      {blob('var(--ill-1)')}
      <rect x="40" y="30" width="160" height="86" rx="3" fill={L} />
      <path d="M40 98h160" opacity=".35" />
      <rect x="128" y="46" width="44" height="30" rx="2" fill={G} />
      <path d="M150 46v30M128 61h44" opacity=".6" />
      {ground(128, 22, 218)}
      <rect x="40" y="116" width="160" height="12" fill={FL} />
      {/* metro */}
      <rect x="40" y="88" width="118" height="9" fill="#f4c542" />
      {[48, 58, 68, 78, 88, 98, 108, 118, 128, 138, 148].map((x, i) => (
        <path key={x} d={`M${x} 88v${i % 2 ? 3 : 5}`} strokeWidth="1.2" />
      ))}
      <rect x="152" y="80" width="30" height="26" rx="7" fill={B} />
      <circle cx="167" cy="93" r="6" fill={L} />
      <path d="M40 86v13" strokeWidth="2.4" />
      {/* quota */}
      <path d="M40 22h118M40 18v8M158 18v8" stroke={B} />
      <rect x="78" y="13" width="42" height="17" rx="4" fill={B} stroke="none" />
      <text x="99" y="25.5" textAnchor="middle" fill="#fff" stroke="none" fontSize="11" fontWeight="700" fontFamily="var(--f-tech)">
        238
      </text>
    </>
  ),
  /* un divano con il cartellino del prezzo e la borsa del negozio */
  choose: (
    <>
      {blob('var(--ill-2)')}
      {ground()}
      <rect x="52" y="58" width="104" height="36" rx="10" fill={F} />
      <rect x="48" y="86" width="112" height="26" rx="8" fill={F} />
      <path d="M104 88v24" />
      <rect x="36" y="76" width="22" height="38" rx="10" fill={F} />
      <rect x="150" y="76" width="22" height="38" rx="10" fill={F} />
      <path d="M54 114v12M154 114v12" strokeWidth="2.2" />
      <rect x="66" y="70" width="22" height="18" rx="6" fill={L} transform="rotate(-8 77 79)" />
      {/* cartellino */}
      <path d="M150 34l26-6 8 22-26 6z" fill={L} />
      <circle cx="155" cy="39" r="2" />
      <path d="M152 37c-10 8-18 14-22 22" strokeDasharray="2 3" />
      <text x="167" y="46" textAnchor="middle" fill={B} stroke="none" fontSize="9.5" fontWeight="800" fontFamily="var(--f-tech)" transform="rotate(-13 167 43)">
        €
      </text>
      {/* borsa */}
      <path d="M178 82h30l4 46h-38z" fill={B} />
      <path d="M186 82v-6a7 7 0 0 1 14 0v6" stroke={B} strokeWidth="2.2" />
      <path d="M186 96h22" stroke="#fff" opacity=".7" />
      <rect x="10" y="98" width="20" height="30" rx="2" fill={C} />
      <path d="M20 98c-8-10-12-22-4-34M20 98c4-14 12-22 20-26M20 98c-2-12 2-24 10-30" stroke={'var(--ink)'} />
      <ellipse cx="14" cy="70" rx="6" ry="10" fill={V} transform="rotate(-20 14 70)" />
      <ellipse cx="36" cy="74" rx="6" ry="10" fill={V} transform="rotate(50 36 74)" />
      <ellipse cx="29" cy="64" rx="5" ry="9" fill={V} transform="rotate(20 29 64)" />
    </>
  ),
  /* pianta vista dall'alto: il letto entra, le quote lo dicono */
  fits: (
    <>
      {blob('var(--ill-3)')}
      <rect x="44" y="22" width="152" height="108" rx="2" fill={FL} />
      <path d="M44 22h152v108H44z" strokeWidth="6" stroke={D} fill="none" />
      <path d="M150 130h-30" stroke={FL} strokeWidth="8" />
      <path d="M120 130a30 30 0 0 1 30-30" strokeDasharray="3 3" opacity=".6" />
      <rect x="62" y="34" width="62" height="72" rx="4" fill={L} />
      <rect x="62" y="34" width="62" height="12" rx="3" fill={W} />
      <rect x="68" y="50" width="22" height="12" rx="4" fill={F} />
      <rect x="96" y="50" width="22" height="12" rx="4" fill={F} />
      <path d="M62 70h62" opacity=".5" />
      <rect x="160" y="34" width="28" height="22" rx="2" fill={W} />
      {/* quote */}
      <path d="M124 82h36M124 78v8M160 78v8" stroke={B} />
      <rect x="128" y="88" width="28" height="14" rx="3" fill={B} stroke="none" />
      <text x="142" y="98.5" textAnchor="middle" fill="#fff" stroke="none" fontSize="9" fontWeight="700" fontFamily="var(--f-tech)">
        72
      </text>
      <circle cx="196" cy="24" r="14" fill="var(--ok)" stroke="none" />
      <path d="M189 24l5 5 9-10" stroke="#fff" strokeWidth="2.6" />
      {spark(214, 46, 0.8)}
    </>
  ),
  /* fotocamera sul treppiede davanti a un quadro della casa */
  renders: (
    <>
      {blob('var(--ill-4)')}
      {ground()}
      <rect x="96" y="20" width="110" height="80" rx="4" fill={L} />
      <rect x="104" y="28" width="94" height="64" rx="2" fill={G} />
      <path d="M104 92l28-26 18 14 20-20 28 32z" fill={V} />
      <circle cx="178" cy="44" r="8" fill="#f4c542" />
      <path d="M104 84h94" opacity=".3" />
      <path d="M150 100v28M128 128h44" />
      {/* fotocamera */}
      <path d="M52 76l-18 52M52 76l18 52M52 76v52" />
      <rect x="24" y="48" width="56" height="34" rx="6" fill={D} />
      <rect x="36" y="42" width="18" height="8" rx="2" fill={D} />
      <circle cx="56" cy="65" r="12" fill={G} />
      <circle cx="56" cy="65" r="6" fill={D} />
      <circle cx="32" cy="56" r="2.5" fill={B} stroke="none" />
      <path d="M70 58l24-14M70 70l24 14" stroke={B} strokeDasharray="2 4" />
      {spark(214, 108, 0.9)}
    </>
  ),
  /* borsa della spesa con lo scontrino */
  list: (
    <>
      {blob('var(--ill-2)')}
      {ground()}
      <path d="M74 54h66l8 74H66z" fill={B} />
      <path d="M90 54V42a17 17 0 0 1 34 0v12" stroke={B} strokeWidth="3" />
      <path d="M78 72h58" stroke="#fff" opacity=".6" />
      <path d="M140 34h46v92l-6-4-6 4-6-4-6 4-6-4-6 4-6-4-4 3z" fill={L} />
      {[48, 60, 72, 84].map((y, i) => (
        <g key={y}>
          <path d={`M148 ${y}h${[22, 16, 20, 14][i]}`} opacity=".55" />
          <path d={`M174 ${y}h6`} />
        </g>
      ))}
      <path d="M148 100h32" strokeWidth="2.2" />
      <rect x="30" y="94" width="34" height="34" rx="3" fill={W} />
      <path d="M30 104h34M47 94v34" opacity=".5" />
      {spark(204, 30)}
    </>
  ),
  /* lente su una scatola vuota */
  search: (
    <>
      {blob('var(--ill-5)')}
      {ground()}
      <path d="M58 76l52-18 52 18v52H58z" fill={W} />
      <path d="M58 76l52 18 52-18M110 94v34" />
      <path d="M58 76l-14 18 52 18 14-18M162 76l14 18-52 18-14-18" fill={W} opacity=".85" />
      <circle cx="150" cy="50" r="24" fill={G} strokeWidth="4" stroke={D} />
      <path d="M167 67l22 22" strokeWidth="8" stroke={D} />
      <path d="M140 42a12 12 0 0 1 12-6" stroke="#fff" strokeWidth="2.4" />
    </>
  ),
  /* foglio di progetto, squadra e matita */
  start: (
    <>
      {blob('var(--ill-1)')}
      <rect x="40" y="24" width="140" height="100" rx="4" fill={L} transform="rotate(-4 110 74)" />
      <g transform="rotate(-4 110 74)" opacity=".9">
        <path d="M56 40h60v34h40v38H56z" fill={FL} strokeWidth="4" />
        <path d="M116 74v20" strokeWidth="4" />
        <path d="M76 112a20 20 0 0 1 20-20" strokeDasharray="3 3" opacity=".6" />
        <path d="M56 32h60M56 29v6M116 29v6" stroke={B} />
      </g>
      <path d="M150 128l50-50v50z" fill={G} />
      <path d="M164 120l22-22v22z" fill="var(--panel)" />
      <g transform="rotate(38 140 56)">
        <rect x="126" y="16" width="12" height="76" rx="2" fill="#f4c542" />
        <path d="M126 92l6 14 6-14z" fill={W} />
        <path d="M130.5 102.5l1.5 3.5 1.5-3.5z" fill={D} />
        <rect x="126" y="12" width="12" height="8" rx="2" fill={C} />
      </g>
    </>
  ),
  /* muro di mattoni in costruzione e cazzuola */
  build: (
    <>
      {blob('var(--ill-3)')}
      {ground()}
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3, 4].map((c) => {
          const x = 44 + c * 30 + (r % 2 ? 15 : 0);
          if (r === 3 && c > 2) return null;
          if (x > 170) return null;
          return <rect key={`${r}-${c}`} x={x} y={100 - r * 20 + 8} width="28" height="18" rx="2" fill={c % 2 ? C : W} />;
        }),
      )}
      <path d="M150 52l40-22 10 10-34 30z" fill={G} />
      <path d="M166 70l-14 20" strokeWidth="3" />
      <rect x="142" y="86" width="12" height="20" rx="4" fill={W} transform="rotate(35 148 96)" />
    </>
  ),
  /* sezione di una casa su due piani con la scala */
  levels: (
    <>
      {blob('var(--ill-4)')}
      {ground()}
      <path d="M50 58l70-38 70 38" strokeWidth="3" fill={C} />
      <rect x="56" y="58" width="128" height="70" fill={L} />
      <path d="M56 93h128" strokeWidth="4" />
      <rect x="56" y="93" width="128" height="4" fill={FL} />
      <rect x="56" y="124" width="128" height="4" fill={FL} />
      <path d="M128 124h12v-6h10v-6h10v-6h10v-6h10" fill="none" strokeWidth="2" />
      <rect x="66" y="74" width="34" height="14" rx="4" fill={F} />
      <rect x="66" y="104" width="24" height="16" rx="2" fill={W} />
      <rect x="140" y="66" width="22" height="18" rx="2" fill={G} />
      <circle cx="120" cy="42" r="5" fill={G} />
      <path d="M196 82h18M196 112h18" stroke={B} />
      <text x="205" y="77" textAnchor="middle" fill={B} stroke="none" fontSize="10" fontWeight="800" fontFamily="var(--f-tech)">1</text>
      <text x="205" y="107" textAnchor="middle" fill={B} stroke="none" fontSize="10" fontWeight="800" fontFamily="var(--f-tech)">0</text>
    </>
  ),
  /* rullo che pittura una parete */
  paint: (
    <>
      {blob('var(--ill-2)')}
      {ground()}
      <rect x="36" y="26" width="168" height="102" fill={L} />
      <path d="M36 26h92v102H36z" fill="#9cc3b5" />
      <path d="M128 26c4 10-4 18 0 28s-4 20 0 30-4 22 0 44" fill="none" stroke="#9cc3b5" strokeWidth="6" />
      <rect x="112" y="44" width="56" height="18" rx="9" fill="#9cc3b5" />
      <path d="M168 53h10v26h-26v12" />
      <rect x="146" y="90" width="12" height="34" rx="5" fill={D} />
      <rect x="54" y="104" width="34" height="20" rx="3" fill={G} />
      <path d="M54 110h34" />
      <path d="M58 104c0-6 26-6 26 0" fill="#9cc3b5" />
      {spark(196, 30, 0.8)}
    </>
  ),
  /* campioni di pavimento a ventaglio */
  floors: (
    <>
      {blob('var(--ill-3)')}
      <g transform="rotate(-14 120 120)">
        <rect x="70" y="28" width="46" height="92" rx="4" fill={W} />
        {[44, 60, 76, 92, 108].map((y) => <path key={y} d={`M70 ${y}h46`} opacity=".4" />)}
      </g>
      <g transform="rotate(0 120 120)">
        <rect x="98" y="24" width="46" height="96" rx="4" fill="var(--panel)" />
        {[48, 72, 96].map((y) => <path key={y} d={`M98 ${y}h46`} opacity=".4" />)}
        <path d="M121 24v96" opacity=".4" />
      </g>
      <g transform="rotate(14 120 120)">
        <rect x="126" y="28" width="46" height="92" rx="4" fill={C} />
        {[52, 76, 100].map((y) => <path key={y} d={`M126 ${y}h46`} opacity=".4" />)}
        <path d="M149 28v92" opacity=".4" />
      </g>
      <circle cx="120" cy="120" r="5" fill={D} />
      {ground(130)}
    </>
  ),
  /* due mobili e le frecce dello scambio */
  replace: (
    <>
      {blob('var(--ill-5)')}
      {ground()}
      <rect x="34" y="70" width="58" height="40" rx="8" fill={F} />
      <rect x="30" y="94" width="66" height="20" rx="6" fill={F} />
      <path d="M38 114v12M88 114v12" strokeWidth="2.2" />
      <rect x="146" y="56" width="58" height="54" rx="4" fill={W} />
      <path d="M146 74h58M146 92h58" opacity=".5" />
      <path d="M170 65h10M170 83h10M170 101h10" strokeWidth="2.2" />
      <path d="M150 110v16M200 110v16" strokeWidth="2.2" />
      <path d="M104 64c12-16 28-16 38 0" stroke={B} strokeWidth="2.4" fill="none" />
      <path d="M136 56l6 8-10 2" stroke={B} strokeWidth="2.4" fill="none" />
      <path d="M142 118c-12 16-28 16-38 0" stroke={B} strokeWidth="2.4" fill="none" />
      <path d="M110 126l-6-8 10-2" stroke={B} strokeWidth="2.4" fill="none" />
    </>
  ),
};

export function Scene({ name, className, width }: { name: SceneName; className?: string; width?: number | string }) {
  return (
    <svg
      className={`ill${className ? ` ${className}` : ''}`}
      viewBox="0 0 240 150"
      width={width}
      fill="none"
      stroke="var(--ink)"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {SCENES[name]}
    </svg>
  );
}

/** stato vuoto illustrato: disegno, titolo, una riga di spiegazione e un'azione facoltativa */
export function EmptyState({ scene, title, children, action, testId }: { scene: SceneName; title: string; children?: ReactNode; action?: ReactNode; testId?: string }) {
  return (
    <div className="empty-ill" data-testid={testId}>
      <Scene name={scene} />
      <b>{title}</b>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
