import { useMemo, useState } from 'react';
import { useStore } from '../model/store';
import { defOf, CATALOG_LABEL } from '../model/furniture';
import { evaluateFit, type FitResult } from '../model/compat';
import { affiliateUrl, eur, fmtDate, isAffiliate } from '../model/catalog';
import { fmtCm } from '../model/geometry';
import { track } from '../model/analytics';
import type { FitStatus, Item, Product } from '../model/types';
import { closeProduct, openProduct } from '../product/detail';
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
  return (
    <article className={`pcard${chosen ? ' chosen' : ''}`} data-testid="product-card" data-status={fit?.status}>
      <div className="ptop">
        <span className="retailer">{p.retailer}</span>
        {fit && <span className={`pill ${fit.status}`}>{LABEL[fit.status]}</span>}
        {p.rating ? (
          <span className="note">
            ★ {p.rating} ({p.ratingCount})
          </span>
        ) : null}
      </div>
      <h4>
        <button
          className="pcard-open"
          onClick={() =>
            openProduct(p.id, slot?.id, [
              ...(onTry && fit?.status !== 'no' ? [{ id: 'try', label: trying ? 'In prova nel 3D' : 'Prova nel 3D', run: () => { closeProduct(); onTry(); } }] : []),
              ...(onChoose ? [{ id: 'choose', label: chosen ? 'Togli l’abbinamento' : 'Abbina a questo mobile', primary: !chosen, run: () => { closeProduct(); onChoose(); } }] : []),
            ])
          }
          data-testid="product-detail-open"
        >
          {p.title} <span className="pcard-more">Dettagli ›</span>
        </button>
      </h4>
      {p.color && <p className="note">{p.color}</p>}
      <div className="pdims">
        {dimsText(p)} {p.dimsConfidence < 0.8 && <small>· misure da verificare</small>}
      </div>
      {diff && (
        <p className="pdiff" data-testid="product-diff">
          {diff}
        </p>
      )}
      {fit && fit.reasons.length > 0 && (
        <ul className={`reasons ${fit.status}`}>
          {fit.reasons.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      )}
      {fit && fit.status !== 'no' && fit.notes.length > 0 && (
        <ul className="reasons notes">
          {fit.notes.slice(0, 3).map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      )}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="price">
          {p.pack ? `${eur(p.price)} per ${p.pack}` : eur(p.price)}
          <br />
          <small>{p.price != null ? `rilevato il ${fmtDate(p.fetchedAt)}, può cambiare` : 'non lo abbiamo: guardalo sul sito'}</small>
        </span>
        <a
          className="btn small"
          href={affiliateUrl(p)}
          target="_blank"
          rel={`noopener ${isAffiliate(p) ? 'sponsored nofollow' : ''}`.trim()}
          onClick={() => track('outbound_click', { retailer: p.retailer, category: p.category, status: fit?.status ?? null, price: p.price, product: p.id })}
        >
          Vedi su {p.retailer} ↗
        </a>
      </div>
      {(onTry || onChoose) && (
        <div className="row">
          {onTry && fit?.status !== 'no' && (
            <button className="btn small" aria-pressed={trying} onClick={onTry} data-testid="try-3d">
              {trying ? 'In prova nel 3D' : 'Prova nel 3D'}
            </button>
          )}
          {onChoose && (
            <button className={`btn small${chosen ? '' : ' primary'}`} aria-pressed={chosen} onClick={onChoose} data-testid="choose">
              {chosen ? 'Abbinato ✓ · togli' : 'Abbina a questo mobile'}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

/** onChosen: chiamata quando un prodotto viene scelto (sul telefono chiude il foglio e mostra il mobile al suo posto) */
export default function ProductPanel({ onChosen }: { onChosen?: () => void } = {}) {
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

  const groups: FitStatus[] = showNo ? ['ok', 'warn', 'no'] : ['ok', 'warn'];
  return (
    <>
      <div>
        <p className="eyebrow">
          {CATALOG_LABEL[def.catalog]} · spazio del modello {fmtCm(base!.w)} × {fmtCm(base!.d)} · h {fmtCm(base!.h)}
        </p>
        <h3>Prodotti simili da abbinare</h3>
        <p className="note">
          {count('ok')} ci stanno, {count('warn')} con riserva, {count('no')} non ci stanno. Controllo passaggi, ante, fine della parete, termosifoni e ostacoli in alto. Quando ne abbini uno, nel 3D il mobile prende le sue misure e il suo colore.
        </p>
      </div>
      <div className="filters">
        <label className="field">
          Negozio
          <select value={retailer} onChange={(e) => setRetailer(e.target.value)}>
            {retailers.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Ordina
          <select value={order} onChange={(e) => setOrder(e.target.value as 'similar' | 'price')} data-testid="product-order">
            <option value="similar">Più simili</option>
            <option value="price">Prezzo</option>
          </select>
        </label>
        <label className="field">
          Prezzo massimo (€)
          <input inputMode="numeric" value={maxPrice} placeholder="nessuno" onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ''))} />
        </label>
      </div>
      {groups.map((g) => {
        const list = shown.filter((r) => r.fit.status === g);
        if (!list.length) return null;
        return (
          <section key={g} style={{ display: 'grid', gap: 10 }}>
            <div className="group-title">
              <span className={`pill ${g}`}>{LABEL[g]}</span>
              <span className="note">{list.length}</span>
            </div>
            {list.map(({ p, fit }) => (
              <ProductCardTracked key={p.id} p={p} fit={fit} slot={slot} diff={diffText(base!, p)} onTry={() => tryIn3d(p, fit)} onChoose={() => choose(p, fit)} />
            ))}
          </section>
        );
      })}
      {count('no') > 0 && (
        <button className="btn small" onClick={() => setShowNo(!showNo)}>
          {showNo ? 'Nascondi quelli che non ci stanno' : `Mostra anche i ${count('no')} che non ci stanno, con il motivo`}
        </button>
      )}
      <p className="disclosure">
        Alcuni link sono di affiliazione: se acquisti, riceviamo una commissione senza costi per te. L’ordine dipende solo dalla compatibilità, dalla somiglianza con il mobile e dal prezzo. Il 3D è un nostro modello rappresentativo, con le misure e il colore del prodotto. Le misure vengono dai negozi: verificale sempre sulla scheda prima di comprare.{' '}
        <a href="#come-guadagniamo">Come guadagniamo</a>
      </p>
    </>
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
