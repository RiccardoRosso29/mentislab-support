import { useEffect } from 'react';
import { productById } from '../model/catalog';
import { track } from '../model/analytics';
import ProductDetail from './ProductDetail';
import { closeProduct, useDetail } from './detail';

/** la scheda prodotto aperta, sopra qualsiasi schermata dell'app */
export default function ProductDetailHost() {
  const open = useDetail((s) => s.open);
  const p = open ? productById(open.productId) : undefined;
  useEffect(() => {
    if (p) track('product_viewed', { product: p.id, retailer: p.retailer, from: 'detail' });
  }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open || !p) return null;
  return <ProductDetail product={p} itemId={open.itemId} actions={open.actions} onClose={closeProduct} />;
}
