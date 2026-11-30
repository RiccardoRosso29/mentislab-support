/**
 * Lettura di una lunghezza digitata dall'utente, in centimetri.
 * Accetta la virgola italiana e le unità: «123,4» → 123,4 cm · «1234 mm» → 123,4 · «3,5 m» → 350 · «2m 40» → 240.
 * Senza unità vale in centimetri. Restituisce NaN se il testo non è una misura.
 */
export function parseLength(input: string): number {
  const s = input.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!s) return NaN;
  // «2 m 40» / «2m40»: metri e centimetri
  const mc = /^(\d+)\s*m\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:cm)?$/.exec(s);
  if (mc) return Number(mc[1]) * 100 + Number(mc[2].replace(',', '.'));
  const m = /^(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?$/.exec(s);
  if (!m) return NaN;
  const n = Number(m[1].replace(',', '.'));
  if (m[2] === 'mm') return n / 10;
  if (m[2] === 'm') return n * 100;
  return n;
}
