import { PRODUCT_MODELS } from '../data/productModels';
import { eur, productById } from '../model/catalog';
import { ProductShot } from '../brand/ProductShot';
import { Icon } from '../brand/Drawings';
import ProductDetail from './ProductDetail';

/** torna alla pagina da cui si è arrivati; aperta da un link diretto, va alla pagina iniziale */
function back() {
  if (history.length > 1) history.back();
  else location.hash = '#';
}

/** scheda di un prodotto aperta da un link (#prodotto-…): stessa scheda dell'app, a tutta pagina */
export function ProductPage({ id }: { id: string }) {
  const p = productById(id);
  if (!p)
    return (
      <div className="pd-missing">
        <p>Questo prodotto non è più nel catalogo.</p>
        <a className="btn" href="#">
          Torna alla pagina iniziale
        </a>
      </div>
    );
  return <ProductDetail product={p} onClose={back} />;
}

/** tutti i mobili con il modello 3D fedele */
export function ModelsPage() {
  return (
    <div className="pd pd-list" data-testid="models-page">
      <header className="pd-top">
        <button className="m-icon" onClick={back} aria-label="Indietro">
          <Icon name="back" />
        </button>
        <span className="pd-top-t">
          <b>Mobili veri, in 3D</b>
        </span>
      </header>
      <div className="pd-body">
        <p className="note">Modelli costruiti sulle misure e sulle foto dei negozi: tocca un mobile per vederlo da vicino.</p>
        <div className="pd-grid">
          {PRODUCT_MODELS.map((m) => {
            const p = productById(m.productId);
            if (!p) return null;
            return (
              <a key={p.id} className="h-prod" href={`#prodotto-${p.id}`} data-testid={`models-${p.id}`}>
                <span className="h-prod-img">
                  <ProductShot product={p} />
                </span>
                <b>{p.title}</b>
                <span>
                  {p.retailer} · {p.w} × {p.d} × {p.h} cm{p.price ? ` · ${eur(p.price)}` : ''}
                </span>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
