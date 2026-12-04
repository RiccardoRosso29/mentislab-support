/**
 * Marchio CiSta!: il nome (C e S maiuscole, il resto minuscolo) con la spunta-righello gialla al posto
 * del punto esclamativo. Il tratto lungo della spunta ha le tacche di un metro: misurato e verificato.
 * Colori: giallo nastro e nero. Nell'app si usa la versione estesa; l'icona (favicon, app) è la sola spunta.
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

/**
 * Spunta con il righello: il tratto lungo ha le tacche ritagliate, come un metro. Sostituisce il «!» del nome:
 * misurato e verificato, ci sta.
 */
function checkTicks(x2: number, y2: number, x3: number, y3: number, sw: number, n: number) {
  const dx = x3 - x2;
  const dy = y3 - y2;
  const L = Math.hypot(dx, dy);
  // normale verso il basso a destra: le tacche partono dal bordo esterno del tratto
  let nx = -dy / L;
  let ny = dx / L;
  if (nx + ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const d: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = 0.3 + (i * 0.55) / (n - 1);
    const ex = x2 + dx * t + (nx * sw) / 2;
    const ey = y2 + dy * t + (ny * sw) / 2;
    const len = sw * (i % 2 ? 0.32 : 0.55);
    d.push(`M${ex.toFixed(2)} ${ey.toFixed(2)}L${(ex - nx * len).toFixed(2)} ${(ey - ny * len).toFixed(2)}`);
  }
  return d.join('');
}

function RulerCheck({ pts, sw, ink, cut, n }: { pts: [number, number, number, number, number, number]; sw: number; ink: string; cut: string; n: number }) {
  const [x1, y1, x2, y2, x3, y3] = pts;
  return (
    <>
      <path d={`M${x1} ${y1}L${x2} ${y2}L${x3} ${y3}`} fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
      <path d={checkTicks(x2, y2, x3, y3, sw, n)} stroke={cut} strokeWidth={sw * 0.16} />
    </>
  );
}

/** icona dell'app: piastrella scura con la spunta-righello gialla */
export function Mark({ size = 30, tile = true }: { size?: number; tile?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="mark">
      {tile && <rect width="100" height="100" rx="22.4" fill={INK} />}
      <RulerCheck pts={[24, 52, 42, 70, 78, 26]} sw={12} ink={TAPE} cut={INK} n={5} />
    </svg>
  );
}

/**
 * la spunta al posto del «!»: alta quanto le maiuscole, appoggiata sulla riga di base,
 * così la punta in alto è allineata con la cima della C, della S e della t
 */
export function Check({ className = 'bang' }: { className?: string }) {
  return (
    <svg className={className} viewBox="2.6 1.6 35.8 43.8" aria-hidden="true">
      <RulerCheck pts={[7, 30, 16, 41, 34, 6]} sw={8.5} ink={TAPE} cut={INK} n={4} />
    </svg>
  );
}

/** il vecchio «!» a metro (resta per chi lo usa ancora) */
export function Bang({ className = 'bang' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 14 36" aria-hidden="true">
      <TapeBang />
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
