import { useMemo, useState } from 'react';
import { useStore } from '../model/store';
import { defOf, CATALOG_LABEL } from '../model/furniture';
import { evaluateFit, type FitResult } from '../model/compat';
import { affiliateUrl, eur, fmtDate, isAffiliate } from '../model/catalog';
import { fmtCm } from '../model/geometry';
import { track } from '../model/analytics';
import type { FitStatus, Item, Product } from '../model/types';
import { closeProduct, openProduct } from '../product/detail';
import { ProductShot } from '../brand/ProductShot';
import { FurniturePic } from '../brand/FurnitureIcons';
import { candidatesFor, diffText, similarity } from '../model/similar';

const LABEL: Record<FitStatus, string> = { ok: 'Ci sta', warn: 'Ci sta, con riserva', no: 'Non ci sta' };
const RANK: Record<FitStatus, number> = { ok: 0, warn: 1, no: 2 };

export function dimsText(p: Product) {
  const parts = [p.w != null ? fmtCm(p.w) : '?', p.d != null ? fmtCm(p.d) : '?'];
  return `${parts.join(' × ')} cm${p.h != null ? ` · h ${fmtCm(p.h)}` : ''}${p.openDepth ? ` · aperto ${fmtCm(p.openDepth)}` : ''}`;
}

export function ProductCard({ p, fit, slot, diff, onTry, onChoose }: { p: Product; fit?: FitResult; slot?: Item; diff?: string; onTry?: () => void; onChoose?: () => void }) {
  const chosen = slot?.productId === p.id && slot.chosen;
  const trying = slot?.productId === p.id && !slot.chosen;
  const detail = () =>
    openProduct(p.id, slot?.id, [
      ...(onTry && fit?.status !== 'no' && !chosen ? [{ id: 'try', label: trying ? 'In prova nel 3D' : 'Prova nel 3D', run: () => { closeProduct(); onTry(); } }] : []),
      ...(onChoose ? [{ id: 'choose', label: chosen ? 'Togli l’abbinamento' : 'Abbina', primary: !chosen, run: () => { closeProduct(); onChoose(); } }] : []),
    ]);
  // con la casa: il primo motivo dice perché; gli altri si leggono nella scheda
  const why = fit ? (fit.status === 'ok' ? fit.notes : fit.reasons) : [];
  return (
    <article className={`pcard${chosen ? ' chosen' : ''}${trying ? ' trying' : ''}`} data-testid="product-card" data-status={fit?.status}>
      <button className="pcard-pic" onClick={detail} aria-label={`Dettagli di ${p.title}`} tabIndex={-1}>
        <ProductShot product={p} />
        {chosen && <span className="pcard-flag">Abbinato</span>}
        {trying && <span className="pcard-flag try">In prova</span>}
      </button>
      <div className="pcard-main">
        <div className="ptop">
          <span className="retailer">{p.retailer}</span>
          {fit && <span className={`pill ${fit.status}`}>{LABEL[fit.status]}</span>}
          <a
            className="pcard-shop"
            href={affiliateUrl(p)}
            target="_blank"
            rel={`noopener ${isAffiliate(p) ? 'sponsored nofollow' : ''}`.trim()}
            onClick={() => track('outbound_click', { retailer: p.retailer, category: p.category, status: fit?.status ?? null, price: p.price, product: p.id })}
            aria-label={`Vedi su ${p.retailer}`}
          >
            ↗
          </a>
        </div>
        <h4>
          <button className="pcard-open" onClick={detail} data-testid="product-detail-open">
            {p.title}
          </button>
        </h4>
        {p.color && <p className="pcard-color">{p.color}</p>}
        <div className="pdims">
          {dimsText(p)} {p.dimsConfidence < 0.8 && <small>· da verificare</small>}
        </div>
        {diff && (
          <p className="pdiff" data-testid="product-diff">
            {diff}
          </p>
        )}
      </div>
      {why.length > 0 && (
        <ul className={`reasons ${fit!.status === 'ok' ? 'notes' : fit!.status}`}>
          <li>{why[0]}</li>
        </ul>
      )}
      <div className="pcard-foot">
        <span className="price">
          {p.price != null ? (p.pack ? `${eur(p.price)} per ${p.pack}` : eur(p.price)) : 'Prezzo sul sito'}
          <small>{p.price != null ? `al ${fmtDate(p.fetchedAt)}` : ''}</small>
        </span>
        {onTry && fit?.status !== 'no' && !chosen && (
          <button className="btn small" aria-pressed={trying} onClick={onTry} data-testid="try-3d">
            {trying ? 'In prova' : 'Prova'}
          </button>
        )}
        {onChoose && (
          <button className={`btn small${chosen ? '' : ' primary'}`} aria-pressed={chosen} onClick={onChoose} data-testid="choose">
            {chosen ? 'Togli' : 'Abbina'}
          </button>
        )}
      </div>
    </article>
  );
}

/**
 * La pagina «Abbina»: i prodotti veri che ci stanno al posto del mobile generico, dal più simile.
 * onChosen: chiamata quando un prodotto viene abbinato; onTried: quando lo si prova nel 3D
 * (sul telefono chiudono il foglio e mostrano il mobile al suo posto).
 */
export default function ProductPanel({ onChosen, onTried }: { onChosen?: () => void; onTried?: () => void } = {}) {
  const sel = useStore((s) => s.sel);
  const project = useStore((s) => s.project);
  const { apply } = useStore.getState();
  const [retailer, setRetailer] = useState('Tutti');
  const [maxPrice, setMaxPrice] = useState('');
  const [showNo, setShowNo] = useState(false);
  const [order, setOrder] = useState<'similar' | 'price'>('similar');
  const slot = sel?.kind === 'item' ? project.items.find((i) => i.id === sel.id) : undefined;
  const def = slot ? defOf(slot.type) : undefined;
  // la verifica usa lo spazio del modello (non il prodotto in prova)
  const base = useMemo(() => (slot?.model ? { ...slot, ...slot.model } : slot), [slot]);

  const results = useMemo(() => {
    if (!base || !def?.catalog) return [];
    return candidatesFor(def.catalog)
      .map((p) => ({ p, fit: evaluateFit(project, base, p), sim: similarity(base, p) }))
      .sort((a, b) => RANK[a.fit.status] - RANK[b.fit.status] || (order === 'similar' ? a.sim - b.sim : 0) || (a.p.price ?? 1e9) - (b.p.price ?? 1e9));
  }, [project, base, def, order]);

  if (!slot || !def) {
    return (
      <>
        <h3>Prodotti simili</h3>
        <p className="note">Seleziona un mobile nella pianta o nel 3D: qui vedrai i prodotti dei negozi più simili, prima quelli che ci stanno, con il motivo in centimetri.</p>
      </>
    );
  }
  if (!def.catalog) {
    return (
      <>
        <h3>{def.label}</h3>
        <p className="note">Per questo tipo di mobile non ci sono ancora prodotti nel catalogo. Prova con divani, letti, armadi, scrivanie, tavoli, comò, scarpiere o stendini.</p>
      </>
    );
  }
  const retailers = ['Tutti', ...new Set(results.map((r) => r.p.retailer))];
  const shown = results.filter((r) => (retailer === 'Tutti' || r.p.retailer === retailer) && (!maxPrice || (r.p.price ?? 0) <= Number(maxPrice)));
  const count = (s: FitStatus) => shown.filter((r) => r.fit.status === s).length;

  const tryIn3d = (p: Product, fit: FitResult) => {
    track('product_tried_in_3d', { product: p.id, status: fit.status });
    apply((pr) => ({
      ...pr,
      items: pr.items.map((i) =>
        i.id === slot.id
          ? {
              ...i,
              model: i.model ?? { w: i.w, d: i.d, h: i.h, x: i.x, y: i.y, color: i.color, params: i.params },
              x: fit.place.x,
              y: fit.place.y,
              w: fit.place.w,
              d: fit.place.d,
              h: fit.place.h,
              params: { ...(i.params ?? {}), ...(p.openDepth ? { openDepth: p.openDepth } : {}) },
              productId: p.id,
              chosen: i.productId === p.id ? i.chosen : false,
            }
          : i,
      ),
    }));
  };
  const choose = (p: Product, fit: FitResult) => {
    const already = slot.productId === p.id && slot.chosen;
    if (!already) {
      tryIn3d(p, fit);
      track('product_chosen', { product: p.id, retailer: p.retailer, status: fit.status, price: p.price });
    }
    apply((pr) => ({ ...pr, items: pr.items.map((i) => (i.id === slot.id ? { ...i, chosen: !already } : i)) }));
    if (!already) onChosen?.();
  };

  // se in questo punto non ci sta nulla, si vedono comunque i prodotti, con il motivo
  const groups: FitStatus[] = showNo || count('ok') + count('warn') === 0 ? ['ok', 'warn', 'no'] : ['ok', 'warn'];
  return (
    <div className="pp">
      <div className="pp-head">
        <span className="pp-pic">
          <FurniturePic type={slot.type} size={40} />
        </span>
        <span className="pp-what">
          <small>{CATALOG_LABEL[def.catalog]} per il tuo mobile</small>
          <b>{slot.label ?? def.label}</b>
          <span>
            {fmtCm(base!.w)} × {fmtCm(base!.d)} · h {fmtCm(base!.h)} cm
          </span>
        </span>
      </div>
      <p className="pp-sum">
        <span className="pp-sum-n">
          <b>{count('ok')}</b> ci stanno · <b>{count('warn')}</b> con riserva{count('no') ? ` · ${count('no')} no` : ''}
        </span>
        <span>Controllo passaggi, ante, fine parete e ostacoli. Abbinandolo, il mobile prende misure e colore del prodotto.</span>
      </p>
      <div className="pp-tools">
        <div className="seg pp-order" role="group" aria-label="Ordina">
          <button aria-pressed={order === 'similar'} onClick={() => setOrder('similar')} data-testid="product-order-similar">
            Più simili
          </button>
          <button aria-pressed={order === 'price'} onClick={() => setOrder('price')} data-testid="product-order-price">
            Prezzo
          </button>
        </div>
        <label className="pp-max">
          <span>fino a</span>
          <input inputMode="numeric" value={maxPrice} placeholder="—" aria-label="Prezzo massimo in euro" onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ''))} />
          <span>€</span>
        </label>
      </div>
      {retailers.length > 2 && (
        <div className="pp-shops" role="group" aria-label="Negozio">
          {retailers.map((r) => (
            <button key={r} className="chip" aria-pressed={retailer === r} onClick={() => setRetailer(r)}>
              {r}
            </button>
          ))}
        </div>
      )}
      {groups.map((g) => {
        const list = shown.filter((r) => r.fit.status === g);
        if (!list.length) return null;
        return (
          <section key={g} className="pp-group">
            <div className="group-title">
              <span className={`pill ${g}`}>{LABEL[g]}</span>
              <span className="note">{list.length}</span>
            </div>
            {list.map(({ p, fit }) => (
              <ProductCardTracked
                key={p.id}
                p={p}
                fit={fit}
                slot={slot}
                diff={diffText(base!, p)}
                onTry={() => {
                  tryIn3d(p, fit);
                  onTried?.();
                }}
                onChoose={() => choose(p, fit)}
              />
            ))}
          </section>
        );
      })}
      {count('no') > 0 && count('ok') + count('warn') > 0 && (
        <button className="btn small pp-more" onClick={() => setShowNo(!showNo)}>
          {showNo ? 'Nascondi quelli che non ci stanno' : `Mostra anche i ${count('no')} che non ci stanno, con il motivo`}
        </button>
      )}
      <p className="disclosure">
        Alcuni link sono di affiliazione: se acquisti, riceviamo una commissione senza costi per te. L’ordine dipende solo dalla compatibilità, dalla somiglianza con il mobile e dal prezzo. Il 3D è un nostro modello rappresentativo, con le misure e il colore del prodotto. Le misure vengono dai negozi: verificale sulla scheda prima di comprare.{' '}
        <a href="#come-guadagniamo">Come guadagniamo</a>
      </p>
    </div>
  );
}

const seen = new Set<string>();
function ProductCardTracked(props: Parameters<typeof ProductCard>[0]) {
  if (!seen.has(props.p.id)) {
    seen.add(props.p.id);
    track('product_viewed', { product: props.p.id, status: props.fit?.status ?? null });
  }
  return <ProductCard {...props} />;
}
