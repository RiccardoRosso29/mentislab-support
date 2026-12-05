import { hasChaise } from '../model3d/productLook';
import { productsFor } from './catalog';
import type { Item, Product } from './types';

/** categorie vicine: un divano dritto si abbina anche a un divano della categoria «con chaise», e viceversa */
const NEAR: Record<string, string[]> = { sofa: ['sofa-chaise'], 'sofa-chaise': ['sofa'] };

/** i prodotti tra cui scegliere per un mobile generico: la sua categoria e quelle vicine */
export const candidatesFor = (catalog?: string) => (catalog ? [catalog, ...(NEAR[catalog] ?? [])].flatMap((c) => productsFor(c)) : []);

/** lo spazio del mobile generico: le misure del modello, non quelle del prodotto in prova */
type Base = Pick<Item, 'type' | 'w' | 'd' | 'h'>;

/**
 * Quanto un prodotto vero somiglia al mobile generico della casa: 0 = identico.
 * Conta lo scarto delle misure (la larghezza pesa di più, l'altezza di meno)
 * e le caratteristiche che cambiano la forma (la chaise di un divano).
 */
export function similarity(base: Base, p: Product): number {
  const rel = (a: number | null | undefined, b: number, k: number) => (a == null ? 0.25 * k : (Math.abs(a - b) / Math.max(b, 1)) * k);
  let s = rel(p.w, base.w, 1) + rel(p.d, base.d, 0.7) + rel(p.h, base.h, 0.4);
  if (base.type === 'sofa-chaise' || base.type === 'sofa') {
    const want = base.type === 'sofa-chaise';
    if (want !== hasChaise(p)) s += 0.3;
  }
  return s;
}

/** «2 cm più largo · 5 meno profondo»: com'è il prodotto rispetto al mobile della casa */
export function diffText(base: Base, p: Product): string {
  const parts: string[] = [];
  const one = (v: number | null | undefined, b: number, more: string, less: string) => {
    if (v == null) return;
    const d = Math.round(v - b);
    if (Math.abs(d) < 1) return;
    parts.push(`${Math.abs(d)} cm ${d > 0 ? more : less}`);
  };
  one(p.w, base.w, 'più largo', 'più stretto');
  one(p.d, base.d, 'più profondo', 'meno profondo');
  one(p.h, base.h, 'più alto', 'più basso');
  if (base.type === 'sofa-chaise' && !hasChaise(p)) parts.push('senza chaise');
  if (base.type === 'sofa' && hasChaise(p)) parts.push('con chaise');
  return parts.length ? parts.join(' · ') : 'stesse misure del mobile nella casa';
}
