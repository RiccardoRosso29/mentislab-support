/**
 * Marchio CiSta!: il punto esclamativo è un metro a nastro.
 * Il punto è la cassa del metro (con il perno del nastro arrotolato), l'asta è il nastro giallo
 * con le tacche nere e la linguetta in cima. Colori del metro: giallo nastro e nero.
 *
 * Nell'app si usa solo la versione estesa «CiSta!»; la compatta «CS!» è per favicon e icona.
 */

const TAPE = '#ffc21a';
const INK = '#16181d';

/** tacche del nastro: corte e lunghe alternate, come mm e cm */
function ticks(x: number, y0: number, y1: number, short: number, long: number) {
  const d: string[] = [];
  let i = 0;
  for (let y = y0; y <= y1 + 0.01; y += 2.4, i++) d.push(`M${x} ${y.toFixed(2)}h${i % 2 ? short : long}`);
  return d.join('');
}

/** il «!» a metro, disegnato in un riquadro 14 × 36 */
function TapeBang({ outline = true }: { outline?: boolean }) {
  return (
    <>
      {/* nastro */}
      <rect x="3.6" y="2.2" width="6.8" height="19.6" fill={TAPE} stroke={outline ? INK : 'none'} strokeWidth="1.2" />
      <path d={ticks(3.6, 5, 19.6, 2, 3.6)} stroke={INK} strokeWidth="1.1" />
      {/* linguetta in cima */}
      <rect x="2.6" y="0.6" width="8.8" height="2.6" rx="0.8" fill={INK} />
      {/* cassa del metro con il perno */}
      <rect x="1" y="24.4" width="12" height="10.8" rx="3.4" fill={TAPE} stroke={INK} strokeWidth="1.3" />
      <circle cx="7" cy="29.8" r="3" fill={INK} />
      <circle cx="7" cy="29.8" r="1.05" fill={TAPE} />
      <path d="M1.6 27.6h2.2" stroke={INK} strokeWidth="1.1" />
    </>
  );
}

/** versione compatta «CS!»: icona dell'app (piastrella scura) */
export function Mark({ size = 30, tile = true }: { size?: number; tile?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="mark">
      {tile && <rect width="64" height="64" rx="16" fill="#1c2230" />}
      <g fill="none" stroke="#fbf8f3" strokeWidth="5.8" strokeLinecap="round">
        <path d="M22.3 25.6A7.6 10 0 1 0 22.3 38.4" />
        <path d="M39.4 25.4A5.2 5 0 1 0 34.4 32A5.2 5 0 1 1 29.4 38.6" />
      </g>
      <g transform="translate(43.6 14.5) scale(.98)">
        <TapeBang outline={false} />
      </g>
    </svg>
  );
}

/** il «!» del nome, alto quanto le maiuscole */
export function Bang({ className = 'bang' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 14 36" aria-hidden="true">
      <TapeBang />
    </svg>
  );
}

/** versione estesa «CiSta!», l'unica usata dentro l'app */
export default function Logo(_: { size?: number; tagline?: boolean }) {
  return (
    <span className="logo" aria-label="CiSta!">
      <span className="wordmark" aria-hidden="true">
        CiSta
        <Bang />
      </span>
    </span>
  );
}
