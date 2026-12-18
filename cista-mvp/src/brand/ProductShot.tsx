import { useEffect, useMemo, useRef, useState } from 'react';
import { modelFor } from '../data/productModels';
import { productShot } from '../model3d/thumbs';
import { productModel } from '../model3d/productLook';
import { validateSpec } from '../model3d/validate';
import { photosOf } from '../model/catalog';
import type { Product } from '../model/types';
import { Elevation } from './Drawings';

/** il modello 3D da fotografare: quello fatto a mano se c'è, altrimenti il nostro modello alle misure e nel colore del prodotto */
function shotModel(p: Product) {
  const real = modelFor(p.id);
  if (real && p.w && p.d && p.h) return { spec: real.spec, dims: { w: p.w, d: p.d, h: p.h }, tint: undefined as string | undefined };
  const g = productModel(p);
  if (!g || validateSpec(g.spec, g.dims).errors.length) return null;
  return { spec: g.spec, dims: g.dims, tint: g.tint };
}

/**
 * immagine del prodotto: la foto vera del negozio se c'è; altrimenti la foto del nostro modello 3D,
 * altrimenti il prospetto disegnato alle sue misure. La foto del modello si fa solo quando l'immagine
 * entra nello schermo: in un carosello lungo non si fotografano prodotti che nessuno guarda.
 */
export function ProductShot({ product, className }: { product: Product; className?: string }) {
  const [bad, setBad] = useState(false);
  const photo = bad ? undefined : photosOf(product)[0];
  const m = useMemo(() => (photo ? null : shotModel(product)), [product.id, photo]); // eslint-disable-line react-hooks/exhaustive-deps
  const [src, setSrc] = useState<string | null>(null);
  const [seen, setSeen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!m || seen) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setSeen(true);
    const io = new IntersectionObserver((es) => es.some((x) => x.isIntersecting) && setSeen(true), { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [m, seen]);
  useEffect(() => {
    if (!m || !seen) return;
    let alive = true;
    productShot(`${product.id}:${m.tint ?? ''}`, m.spec, m.dims, { tint: m.tint, type: modelFor(product.id) ? undefined : product.category })
      .then((u) => alive && setSrc(u))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [m, seen, product.id]);
  if (photo) return <img className={`${className ?? ''} shot-photo`} src={photo} alt={product.title} loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} />;
  if (m && src) return <img className={className} src={src} alt={product.title} loading="lazy" />;
  if (m) return <span ref={ref} className={`${className ?? ''} shot-wait`} aria-hidden="true" />;
  return <Elevation product={product} className={className} />;
}
