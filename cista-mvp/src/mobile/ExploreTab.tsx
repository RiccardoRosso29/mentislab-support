import { useMemo, useState } from 'react';
import { ProductShot } from '../brand/ProductShot';
import { allProducts, eur } from '../model/catalog';
import { CATALOG_LABEL } from '../model/furniture';
import { REAL_PRODUCTS } from '../model/features';
import { TabHead } from './AppShell';
import { KindsTab } from './KindsTab';

const STEP = 40;
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** schermata «Esplora»: i mobili veri dei negozi, per categoria, con il nostro modello 3D alle loro misure */
export function ExploreTab() {
  return REAL_PRODUCTS ? <ProductsTab /> : <KindsTab />;
}

function ProductsTab() {
  const all = useMemo(() => allProducts(), []);
  const cats = useMemo(() => Object.keys(CATALOG_LABEL).filter((c) => all.some((p) => p.category === c)), [all]);
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [n, setN] = useState(STEP);
  const shown = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    return all.filter((p) => (!cat || p.category === cat) && words.every((w) => norm(`${p.title} ${p.retailer} ${CATALOG_LABEL[p.category] ?? ''}`).includes(w)));
  }, [all, cat, q]);

  return (
    <div className="h ab-page" data-testid="explore">
      <main className="h-wrap">
        <TabHead title="Esplora" sub={`${all.length.toLocaleString('it-IT')} mobili veri dei negozi, con misure e modello 3D`} />
        <input
          className="m-search ex-search"
          type="search"
          value={q}
          onChange={(e) => (setQ(e.target.value), setN(STEP))}
          placeholder="Cerca un mobile, es. divano 3 posti"
          aria-label="Cerca tra i mobili"
          data-testid="explore-search"
        />
        <div className="m-chips ex-cats" role="group" aria-label="Categorie">
          <button className="chip" aria-pressed={!cat} onClick={() => (setCat(''), setN(STEP))}>
            Tutti
          </button>
          {cats.map((c) => (
            <button key={c} className="chip" aria-pressed={cat === c} onClick={() => (setCat(c), setN(STEP))} data-testid="explore-cat">
              {CATALOG_LABEL[c]}
            </button>
          ))}
        </div>
        <p className="note ex-count" data-testid="explore-count">
          {shown.length.toLocaleString('it-IT')} {shown.length === 1 ? 'mobile' : 'mobili'}
        </p>
        {shown.length === 0 ? (
          <p className="note">Nessun mobile trovato: prova con un’altra parola o un’altra categoria.</p>
        ) : (
          <div className="ex-grid">
            {shown.slice(0, n).map((p) => (
              <a key={p.id} className="h-prod" href={`#prodotto-${p.id}`} data-testid="explore-item">
                <span className="h-prod-img">
                  <ProductShot product={p} />
                </span>
                <b>{p.title}</b>
                <span>
                  {p.retailer}
                  {p.w ? ` · ${p.w} × ${p.d} × ${p.h} cm` : ''}
                </span>
                {p.price != null && <strong className="ex-price">{eur(p.price)}</strong>}
              </a>
            ))}
          </div>
        )}
        {n < shown.length && (
          <button className="btn ex-more" onClick={() => setN(n + STEP)} data-testid="explore-more">
            Mostra altri {Math.min(STEP, shown.length - n)}
          </button>
        )}
      </main>
    </div>
  );
}
