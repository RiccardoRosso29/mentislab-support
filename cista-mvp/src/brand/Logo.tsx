/**
 * Marchio CiSta: una quota (linea di misura con i due tagli) su un quadrato giallo metro.
 * La quota è il segno che ritorna in tutta l'interfaccia: le misure misurate, le distanze, i motivi in centimetri.
 */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="mark">
      <rect width="32" height="32" rx="3" fill="var(--brand)" stroke="var(--brand-ink)" strokeWidth="1.5" />
      <path d="M7 9v14M25 9v14" stroke="var(--brand-ink)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M7 16h18" stroke="var(--brand-ink)" strokeWidth="2.2" />
      <path d="M11.5 12.5 7.8 16l3.7 3.5M20.5 12.5l3.7 3.5-3.7 3.5" fill="none" stroke="var(--brand-ink)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export default function Logo({ tagline = true }: { tagline?: boolean }) {
  return (
    <span className="logo">
      <Mark />
      <span className="wordmark">
        Ci<b>Sta</b>
      </span>
      {tagline && <small>mobili che ci stanno, al centimetro</small>}
    </span>
  );
}
