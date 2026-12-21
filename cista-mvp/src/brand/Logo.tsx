/**
 * Marchio CiSta!: una spunta che è anche una squadra da falegname. L'angolo è di 90° esatti, i capi sono
 * tagliati dritti e il braccio lungo ha le tacche del righello: misurato e verificato, ci sta.
 * Icona: spunta inchiostro su piastrella gialla. Nome: «CiSta» con la spunta gialla al posto del «!».
 */

const TAPE = '#ffc21a';
const INK = '#16181d';

/** contorno della spunta (riquadro 76 × 62, angolo retto in basso) e le tre tacche sul bordo del braccio lungo */
const SHAPE = 'M1 31.8 30.4 61.3 75.8 15.8 61 1 30.4 31.6 15.8 17Z';
const TICKS = 'M52.2 42.3 44.7 34.8M61.3 33.2 55.8 27.7M70.4 24.1 62.9 16.6';

function Square({ ink, cut }: { ink: string; cut: string }) {
  return (
    <>
      <path d={SHAPE} fill={ink} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
      <path d={TICKS} fill="none" stroke={cut} strokeWidth="2.8" />
    </>
  );
}

/** icona dell'app */
export function Mark({ size = 30, tile = true }: { size?: number; tile?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="mark">
      {tile && <rect width="100" height="100" rx="23" fill={TAPE} />}
      <g transform="translate(15.2 21.2) scale(.9)">
        <Square ink={INK} cut={TAPE} />
      </g>
    </svg>
  );
}

/** la spunta al posto del «!»: appoggiata sulla riga di base, alta quanto le maiuscole */
export function Check({ className = 'bang' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 76.8 62.4" aria-hidden="true">
      <Square ink={TAPE} cut={INK} />
    </svg>
  );
}

/** versione estesa «CiSta✓»: C e S maiuscole, il resto minuscolo, la spunta al posto del «!» */
export default function Logo(_: { size?: number; tagline?: boolean }) {
  return (
    <span className="logo" aria-label="CiSta!">
      <span className="wordmark" aria-hidden="true">
        CiSta
        <Check />
      </span>
    </span>
  );
}
