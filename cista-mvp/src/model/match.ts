import { useStore } from './store';
import { evaluateFit, type FitResult } from './compat';
import { defOf } from './furniture';
import { candidatesFor, diffText, similarity } from './similar';
import { track } from './analytics';
import type { FitStatus, Item, Product } from './types';

const RANK: Record<FitStatus, number> = { ok: 0, warn: 1, no: 2 };

/** lo spazio del mobile generico: le misure del modello, non quelle del prodotto abbinato */
export const baseOf = (it: Item): Item => (it.model ? { ...it, ...it.model } : it);

/**
 * i prodotti più simili a un mobile della casa, dal più simile: prima quelli che ci stanno, poi con riserva;
 * con `withNo` anche quelli che non ci stanno (in fondo, segnalati). Senza quelli in `skip`.
 */
export function similarFor(itemId: string, n = 6, skip: string[] = [], withNo = false): { p: Product; fit: FitResult; diff: string }[] {
  const project = useStore.getState().project;
  const it = project.items.find((i) => i.id === itemId);
  if (!it) return [];
  const base = baseOf(it);
  return candidatesFor(defOf(it.type).catalog)
    .filter((p) => !skip.includes(p.id))
    .map((p) => ({ p, fit: evaluateFit(project, base, p), sim: similarity(base, p) }))
    .filter((r) => withNo || r.fit.status !== 'no')
    .sort((a, b) => RANK[a.fit.status] - RANK[b.fit.status] || a.sim - b.sim || (a.p.price ?? 1e9) - (b.p.price ?? 1e9))
    .slice(0, n)
    .map(({ p, fit }) => ({ p, fit, diff: diffText(base, p) }));
}

/** abbina un prodotto vero al mobile: il nostro modello prende le sue misure (al posto giusto) e il suo colore */
export function matchProduct(itemId: string, p: Product) {
  const { project, apply } = useStore.getState();
  const it = project.items.find((i) => i.id === itemId);
  if (!it) return;
  const fit = evaluateFit(project, baseOf(it), p);
  track('product_chosen', { product: p.id, retailer: p.retailer, status: fit.status, price: p.price });
  apply((pr) => ({
    ...pr,
    items: pr.items.map((i) =>
      i.id === itemId
        ? {
            ...i,
            model: i.model ?? { w: i.w, d: i.d, h: i.h, x: i.x, y: i.y, color: i.color, params: i.params },
            ...fit.place,
            rot: i.rot,
            params: { ...(i.params ?? {}), ...(p.openDepth ? { openDepth: p.openDepth } : {}) },
            productId: p.id,
            chosen: true,
          }
        : i,
    ),
  }));
}

/** toglie l'abbinamento: il mobile torna generico, con le sue misure di prima */
export function unmatch(itemId: string) {
  useStore.getState().apply((pr) => ({
    ...pr,
    items: pr.items.map((i) => {
      if (i.id !== itemId) return i;
      const { model, productId: _p, chosen: _c, ...rest } = i;
      return model ? { ...rest, ...model } : rest;
    }),
  }));
}
