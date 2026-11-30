import type { Product } from './types';

/** mercati: decidono quali negozi e quali schede prodotto vede l'utente. La lingua dell'interfaccia resta l'italiano. */
export type Market = 'it' | 'es';

export const MARKETS: Record<Market, { label: string; country: string; stores: string[] }> = {
  it: { label: 'Italia', country: 'in Italia', stores: ['IKEA Italia', 'Leroy Merlin Italia', 'Amazon.it'] },
  es: { label: 'Spagna', country: 'in Spagna', stores: ['IKEA España', 'Leroy Merlin España', 'Amazon.es'] },
};

const KEY = 'cista:market';

export function getMarket(): Market {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'it' || v === 'es') return v;
  } catch {
    /* archiviazione non disponibile */
  }
  const env = (import.meta.env?.VITE_MARKET as string | undefined) ?? '';
  return env === 'es' ? 'es' : 'it';
}

export function setMarket(m: Market) {
  try {
    localStorage.setItem(KEY, m);
  } catch {
    /* archiviazione non disponibile */
  }
}

/** mercato di una scheda dal dominio del negozio (amazon.it, leroymerlin.es, ikea.com/it/…) */
export function marketOf(p: Pick<Product, 'url'>): Market | null {
  try {
    const u = new URL(p.url);
    if (/\.it$/.test(u.hostname) || u.pathname.startsWith('/it/')) return 'it';
    if (/\.es$/.test(u.hostname) || u.pathname.startsWith('/es/')) return 'es';
  } catch {
    /* link non valido */
  }
  return null;
}
