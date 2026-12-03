/**
 * Marchio CiSta!: le iniziali «CS» seguite da un punto esclamativo fatto come un metro da falegname.
 * L'asta del «!» è un tratto di metro con le tacche (una lunga ogni cinque), il punto è il nottolino.
 * Inchiostro + cotto. Il metro resta sempre color cotto, anche nel tema scuro.
 */

/** tacche del metro lungo l'asta: corte ogni 2,5, lunghe ogni 5 unità (come i mm e i cm) */
function ticks(x: number, y0: number, y1: number, short: number, long: number) {
  const d: string[] = [];
  let i = 0;
  for (let y = y0; y <= y1 + 0.01; y += 2.5, i++) d.push(`M${x} ${y.toFixed(2)}h${i % 2 ? short : long}`);
  return d.join('');
}

export function Mark({ size = 30, tile = true }: { size?: number; tile?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="mark">
      {tile && <rect width="64" height="64" rx="16" fill="var(--mark-bg)" />}
      <g fill="none" stroke="var(--mark-ink)" strokeWidth="5.8" strokeLinecap="round">
        {/* C */}
        <path d="M23.3 25.6A7.6 10 0 1 0 23.3 38.4" />
        {/* S */}
        <path d="M40.4 25.4A5.2 5 0 1 0 35.4 32A5.2 5 0 1 1 30.4 38.6" />
      </g>
      {/* ! come un metro */}
      <rect x="46.5" y="16" width="9" height="25" rx="2" fill="var(--brand)" />
      <path d={ticks(46.5, 19, 38, 2.4, 4.2)} stroke="var(--mark-bg)" strokeWidth="1.3" />
      <circle cx="51" cy="47.4" r="3.9" fill="var(--brand)" />
    </svg>
  );
}

/** il «!» del nome, da mettere dopo il testo: stessa altezza delle maiuscole */
export function Bang({ className = 'bang' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 12 34" aria-hidden="true">
      <rect x="1" y="0" width="10" height="23" rx="2" fill="var(--brand)" />
      <path d={ticks(1, 3, 20.5, 2.6, 4.6)} stroke="var(--bg)" strokeWidth="1.3" />
      <circle cx="6" cy="29.6" r="4.2" fill="var(--brand)" />
    </svg>
  );
}

export default function Logo({ size = 30 }: { size?: number; tagline?: boolean }) {
  return (
    <span className="logo" aria-label="CiSta!">
      <Mark size={size} />
      <span className="wordmark" aria-hidden="true">
        CiSta
        <Bang />
      </span>
    </span>
  );
}
