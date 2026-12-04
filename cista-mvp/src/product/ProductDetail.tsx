import { lazy, Suspense, useMemo } from 'react';
import { useStore } from '../model/store';
import { affiliateUrl, eur, fmtDate, isAffiliate } from '../model/catalog';
import { evaluateFit } from '../model/compat';
import { CATALOG_LABEL, defOf, newItem, zonesOf } from '../model/furniture';
import { fmtCm } from '../model/geometry';
import { modelFor } from '../data/productModels';
import { LOOKS } from '../model3d/three';
import { track } from '../model/analytics';
import { Icon } from '../brand/Drawings';
import type { FitStatus, Product } from '../model/types';
import type { DetailAction } from './detail';

const ProductViewer = lazy(() => import('./ProductViewer'));

const FIT: Record<FitStatus, string> = { ok: 'Ci sta', warn: 'Ci sta, con riserva', no: 'Non ci sta' };
const SOURCE: Record<Product['dimsSource'], string> = {
  manual: 'controllate a mano sulla scheda del negozio',
  feed: 'dai dati ufficiali del negozio',
  parsed: 'lette dalla scheda del negozio',
  llm: 'ricavate dalla descrizione del negozio',
};

/**
 * Scheda completa di un prodotto: il modello 3D grande, le misure (e da dove vengono), lo spazio che serve
 * per usarlo, i materiali, il prezzo con la data, e, se lo si guarda per un mobile della casa, se ci sta.
 */
export default function ProductDetail({ product: p, itemId, actions, onClose }: { product: Product; itemId?: string; actions?: DetailAction[]; onClose: () => void }) {
  const project = useStore((s) => s.project);
  const slot = itemId ? project.items.find((i) => i.id === itemId) : undefined;
  const fit = useMemo(() => (slot ? evaluateFit(project, slot, p) : undefined), [slot, project, p]);
  const pm = modelFor(p.id);
  const def = defOf(p.category);
  // lo spazio d'uso del mobile alle misure del prodotto: ante, cassetti, sedia…
  const probe = { ...newItem(p.category, 0, 0), w: p.w ?? def.w, d: p.d ?? def.d, h: p.h ?? def.h };
  const zones = zonesOf(probe);
  const area = p.w && p.d ? (p.w * p.d) / 10000 : null;
  const mats = pm ? [...new Set(Object.values(pm.spec.mats))].map((k) => LOOKS[k]?.label).filter(Boolean) : [];
  const out = () => track('outbound_click', { retailer: p.retailer, category: p.category, status: fit?.status ?? null, price: p.price, product: p.id });
  return (
    <div className="pd" role="dialog" aria-label={p.title} data-testid="product-detail">
      <header className="pd-top">
        <button className="m-icon" onClick={onClose} aria-label="Indietro" data-testid="pd-close">
          <Icon name="back" />
        </button>
        <span className="pd-top-t">
          <b>{p.title}</b>
          <small>{p.retailer}</small>
        </span>
      </header>
      <div className="pd-body">
        <Suspense fallback={<div className="pd-viewer pd-wait">Carico il modello 3D…</div>}>
          <ProductViewer product={p} />
        </Suspense>

        <section className="pd-head">
          <span className="pd-kicker">
            {p.retailer} · {CATALOG_LABEL[p.category] ?? def.label}
          </span>
          <h1>{p.title}</h1>
          {p.color && <p className="pd-color">{p.color}</p>}
          <div className="pd-price">
            <b data-testid="pd-price">{p.price != null ? (p.pack ? `${eur(p.price)} per ${p.pack}` : eur(p.price)) : 'Prezzo sul sito'}</b>
            <small>{p.price != null ? `rilevato il ${fmtDate(p.fetchedAt)}, può cambiare` : 'non lo abbiamo nei nostri dati'}</small>
          </div>
          {p.rating ? (
            <p className="pd-rating" aria-label={`Valutazione ${p.rating} su 5`}>
              <span className="pd-stars" style={{ ['--r' as string]: String(p.rating / 5) }} aria-hidden="true">
                ★★★★★
              </span>
              {String(p.rating).replace('.', ',')} · {p.ratingCount} recensioni sul sito
            </p>
          ) : null}
        </section>

        {fit && slot && (
          <section className={`pd-fit ${fit.status}`} data-testid="pd-fit">
            <h2>
              <span className={`pill ${fit.status}`}>{FIT[fit.status]}</span> {slot.productId === p.id ? "dove l'hai messo" : <>al posto di «{slot.label ?? defOf(slot.type).label}»</>}
            </h2>
            {fit.reasons.length > 0 && (
              <ul>
                {fit.reasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            )}
            {fit.status !== 'no' && fit.notes.length > 0 && (
              <ul className="pd-notes">
                {fit.notes.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="pd-sec">
          <h2>Misure</h2>
          <div className="pd-dims">
            <div>
              <span>Larghezza</span>
              <b>{p.w != null ? `${fmtCm(p.w)} cm` : '—'}</b>
            </div>
            <div>
              <span>Profondità</span>
              <b>{p.d != null ? `${fmtCm(p.d)} cm` : '—'}</b>
            </div>
            <div>
              <span>Altezza</span>
              <b>{p.h != null ? `${fmtCm(p.h)} cm` : '—'}</b>
            </div>
            {p.openDepth ? (
              <div>
                <span>Da aperto</span>
                <b>{fmtCm(p.openDepth)} cm</b>
              </div>
            ) : null}
          </div>
          <ul className="pd-facts">
            {area != null && <li>Occupa {area.toFixed(2).replace('.', ',')} m² di pavimento.</li>}
            <li>
              Misure {SOURCE[p.dimsSource]}
              {p.dimsConfidence < 0.8 ? ': da verificare prima di comprare.' : '.'}
            </li>
            {p.dimsText && <li className="pd-quote">Sulla scheda: «{p.dimsText}»</li>}
            {p.pack ? <li>Confezione da {p.pack} pezzi.</li> : null}
          </ul>
        </section>

        <section className="pd-sec">
          <h2>Spazio per usarlo</h2>
          <ul className="pd-facts">
            {zones.map((z, i) => (
              <li key={i}>
                {z.label[0].toUpperCase() + z.label.slice(1)}: {fmtCm(z.d)} cm davanti
              </li>
            ))}
            <li>
              Per passarci davanti: almeno {def.passage.min} cm, comodi {def.passage.comfort} cm.
            </li>
          </ul>
        </section>

        {pm && (
          <section className="pd-sec">
            <h2>Com’è fatto</h2>
            <p>{pm.spec.source}</p>
            {pm.notes && <p className="note">{pm.notes}</p>}
            {mats.length > 0 && <p className="note">Materiali: {mats.join(', ')}.</p>}
          </section>
        )}

        <section className="pd-sec">
          <h2>Dati del prodotto</h2>
          <dl className="pd-dl">
            <dt>Negozio</dt>
            <dd>{p.retailer}</dd>
            {p.sku && (
              <>
                <dt>Codice articolo</dt>
                <dd>{p.sku}</dd>
              </>
            )}
            <dt>Categoria</dt>
            <dd>{CATALOG_LABEL[p.category] ?? def.label}</dd>
            <dt>Aggiornato</dt>
            <dd>{fmtDate(p.fetchedAt)}</dd>
          </dl>
          {p.note && <p className="note">{p.note}</p>}
        </section>
        <p className="disclosure">
          {isAffiliate(p) ? 'Link di affiliazione: se acquisti riceviamo una commissione, senza costi per te. ' : ''}Prezzo e disponibilità possono cambiare: fa fede il sito del negozio.
        </p>
      </div>
      <footer className="pd-foot">
        {actions?.map((a) => (
          <button key={a.id} className={`btn${a.primary ? ' primary' : ''}`} onClick={a.run} data-testid={`pd-${a.id}`}>
            {a.label}
          </button>
        ))}
        <a className={`btn${actions?.some((a) => a.primary) ? '' : ' primary'}`} href={affiliateUrl(p)} target="_blank" rel={`noopener ${isAffiliate(p) ? 'sponsored nofollow' : ''}`.trim()} onClick={out} data-testid="pd-shop">
          Vedi su {p.retailer} ↗
        </a>
      </footer>
    </div>
  );
}
