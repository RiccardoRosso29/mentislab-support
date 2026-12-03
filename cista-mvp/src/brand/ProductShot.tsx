import { useEffect, useState } from 'react';
import { modelFor } from '../data/productModels';
import { productShot } from '../model3d/thumbs';
import type { Product } from '../model/types';
import { Elevation } from './Drawings';

/** immagine del prodotto: la foto del modello 3D se c'è, altrimenti il prospetto disegnato alle sue misure */
export function ProductShot({ product, className }: { product: Product; className?: string }) {
  const pm = modelFor(product.id);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!pm || !product.w || !product.d || !product.h) return;
    let alive = true;
    productShot(product.id, pm.spec, { w: product.w, d: product.d, h: product.h })
      .then((u) => alive && setSrc(u))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [product.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (pm && src) return <img className={className} src={src} alt={product.title} loading="lazy" />;
  if (pm) return <span className={`${className ?? ''} shot-wait`} aria-hidden="true" />;
  return <Elevation product={product} className={className} />;
}
