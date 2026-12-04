import { useEffect, useState } from 'react';
import { modelFor } from '../data/productModels';
import { productShot } from '../model3d/thumbs';
import { photosOf } from '../model/catalog';
import type { Product } from '../model/types';
import { Elevation } from './Drawings';

/**
 * immagine del prodotto: la foto vera del negozio se c'è; altrimenti la foto del modello 3D,
 * altrimenti il prospetto disegnato alle sue misure
 */
export function ProductShot({ product, className }: { product: Product; className?: string }) {
  const [bad, setBad] = useState(false);
  const photo = bad ? undefined : photosOf(product)[0];
  const pm = photo ? undefined : modelFor(product.id);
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
  }, [product.id, bad]); // eslint-disable-line react-hooks/exhaustive-deps
  if (photo) return <img className={`${className ?? ''} shot-photo`} src={photo} alt={product.title} loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} />;
  if (pm && src) return <img className={className} src={src} alt={product.title} loading="lazy" />;
  if (pm) return <span className={`${className ?? ''} shot-wait`} aria-hidden="true" />;
  return <Elevation product={product} className={className} />;
}
