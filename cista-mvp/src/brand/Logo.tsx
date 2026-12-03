/**
 * Marchio CiSta: una «C» che abbraccia un blocco che ci sta esattamente dentro.
 * La C è l'iniziale; il blocco è il mobile; lo spazio intorno, uguale su tre lati, è la misura giusta.
 * Inchiostro + cotto. Il blocco resta sempre color cotto, anche nel tema scuro.
 */
export function Mark({ size = 30, tile = true }: { size?: number; tile?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="mark">
      {tile && <rect width="64" height="64" rx="16" fill="var(--mark-bg)" />}
      <path d="M45.5 19.5A19 19 0 1 0 45.5 44.5" fill="none" stroke="var(--mark-ink)" strokeWidth="8" strokeLinecap="round" />
      <rect x="22" y="23" width="18" height="18" rx="3.5" fill="var(--brand)" />
    </svg>
  );
}

export default function Logo({ size = 30 }: { size?: number; tagline?: boolean }) {
  return (
    <span className="logo" aria-label="CiSta">
      <Mark size={size} />
      <span className="wordmark" aria-hidden="true">
        cista
      </span>
    </span>
  );
}
