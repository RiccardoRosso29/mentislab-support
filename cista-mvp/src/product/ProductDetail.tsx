import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { useStore } from '../model/store';
import { affiliateUrl, eur, fmtDate, isAffiliate, photosOf } from '../model/catalog';
import { evaluateFit } from '../model/compat';
import { CATALOG_LABEL, defOf, newItem, zonesOf } from '../model/furniture';
import { fmtCm } from '../model/geometry';
import { modelFor } from '../data/productModels';
import { LOOKS } from '../model3d/three';
import { track } from '../model/analytics';
import { Icon } from '../brand/Drawings';
import type { FitStatus, Product } from '../model/types';
import { closeProduct, openProduct, type DetailAction } from './detail';
import { baseOf, matchProduct, similarFor, unmatch } from '../model/match';
import { productModel } from '../model3d/productLook';
import { ProductShot } from '../brand/ProductShot';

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
 * per usarlo, i materiali, il prezzo con la data, e, se lo si guarda per un mobile della casa, se ci sta
 * e gli altri prodotti che ci stanno al suo posto, in un carosello.
 */
export default function ProductDetail({ product: p, itemId, actions, onClose }: { product: Product; itemId?: string; actions?: DetailAction[]; onClose: () => void }) {
  const project = useStore((s) => s.project);
  const slot = itemId ? project.items.find((i) => i.id === itemId) : undefined;
  const fit = useMemo(() => (slot ? evaluateFit(project, baseOf(slot), p) : undefined), [slot, project, p]);
  const pm = modelFor(p.id);
  const def = defOf(p.category);
  const tint = useMemo(() => productModel(p)?.tint, [p]);
  // lo spazio d'uso del mobile alle misure del prodotto: ante, cassetti, sedia…
  const probe = { ...newItem(p.category, 0, 0), w: p.w ?? def.w, d: p.d ?? def.d, h: p.h ?? def.h };
  const zones = zonesOf(probe);
  const area = p.w && p.d ? (p.w * p.d) / 10000 : null;
  const mats = pm ? [...new Set(Object.values(pm.spec.mats))].map((k) => LOOKS[k]?.label).filter(Boolean) : [];
  const out = () => track('outbound_click', { retailer: p.retailer, category: p.category, status: fit?.status ?? null, price: p.price, product: p.id });
  const matched = !!slot && slot.productId === p.id && !!slot.chosen;
  const slotName = slot ? (slot.label ?? defOf(slot.type).label) : '';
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
        <Media product={p} />

        <section className="pd-head">
          <span className="pd-kicker">
            {p.retailer} · {CATALOG_LABEL[p.category] ?? def.label}
          </span>
          <h1>{p.title}</h1>
          {p.color && (
            <p className="pd-color">
              {tint && <i className="pd-swatch" style={{ background: tint }} aria-hidden="true" />}
              {p.color}
            </p>
          )}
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
          <div className="pd-dims" aria-label="Misure">
            <div>
              <span>Larghezza</span>
              <b>{p.w != null ? fmtCm(p.w) : '—'}</b>
            </div>
            <div>
              <span>Profondità</span>
              <b>{p.d != null ? fmtCm(p.d) : '—'}</b>
            </div>
            <div>
              <span>Altezza</span>
              <b>{p.h != null ? fmtCm(p.h) : '—'}</b>
            </div>
            {p.openDepth ? (
              <div>
                <span>Da aperto</span>
                <b>{fmtCm(p.openDepth)}</b>
              </div>
            ) : null}
          </div>
        </section>

        {fit && slot && (
          <section className={`pd-fit ${fit.status}`} data-testid="pd-fit">
            <div className="pd-fit-top">
              <span className="pd-fit-ic" aria-hidden="true">
                {fit.status === 'no' ? '✕' : fit.status === 'warn' ? '!' : '✓'}
              </span>
              <div>
                <small>{matched ? 'Abbinato al tuo mobile' : 'Al posto del tuo mobile'}</small>
                <h2>
                  «{slotName}» · {FIT[fit.status].toLowerCase()}
                </h2>
              </div>
            </div>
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
            {matched && (
              <button
                className="pd-unmatch"
                onClick={() => {
                  unmatch(slot.id);
                  closeProduct();
                }}
                data-testid="pd-unmatch"
              >
                Togli l’abbinamento
              </button>
            )}
          </section>
        )}

        {slot && defOf(slot.type).catalog && <SimilarRail itemId={slot.id} current={p.id} title={matched ? 'Altri che ci stanno' : 'Anche questi ci stanno'} />}

        <section className="pd-sec">
          <h2>Le misure</h2>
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
          {isAffiliate(p) ? 'Link di affiliazione: se acquisti riceviamo una commissione, senza costi per te. ' : ''}Prezzo e disponibilità possono cambiare: fa fede il sito del negozio. Il modello 3D è nostro: rappresenta misure e colore del prodotto, non la sua forma esatta.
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

/**
 * Carosello orizzontale dei prodotti che ci stanno al posto del mobile: tutti quelli compatibili e con riserva,
 * dal più simile. Ognuno con la foto (o quella del nostro modello 3D, fatta quando entra nello schermo).
 */
function SimilarRail({ itemId, current, title }: { itemId: string; current: string; title: string }) {
  const project = useStore((s) => s.project);
  const list = useMemo(() => similarFor(itemId, Infinity, [current], true), [itemId, current, project]); // eslint-disable-line react-hooks/exhaustive-deps
  const ref = useRef<HTMLDivElement>(null);
  if (!list.length) return null;
  const fits = list.filter((r) => r.fit.status !== 'no').length;
  const go = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  const open = (q: Product, no: boolean) =>
    openProduct(q.id, itemId, [
      {
        id: 'match',
        label: no ? 'Abbina comunque' : 'Abbina questo',
        primary: true,
        run: () => {
          matchProduct(itemId, q);
          closeProduct();
        },
      },
    ]);
  return (
    <section className="pd-rail-sec" data-testid="pd-similar">
      <div className="pd-rail-head">
        <h2>{fits ? title : 'Altri prodotti simili'}</h2>
        <span className="pd-rail-n">{fits ? `${fits} su ${list.length}` : list.length}</span>
        <span className="pd-rail-nav">
          <button onClick={() => go(-1)} aria-label="Precedenti">
            ‹
          </button>
          <button onClick={() => go(1)} aria-label="Successivi">
            ›
          </button>
        </span>
      </div>
      {!fits && (
        <p className="pd-rail-note">
          In questo punto non ci sta nessun prodotto: spesso il limite è il posto, non il mobile. Sposta il mobile o quello che ha intorno, oppure guarda comunque quelli qui sotto.
        </p>
      )}
      <div className="pd-rail" ref={ref} role="list">
        {list.map(({ p: q, fit: f, diff }) => (
          <button key={q.id} className={`pd-rc${f.status === 'no' ? ' is-no' : ''}`} role="listitem" onClick={() => open(q, f.status === 'no')} data-testid="pd-similar-item">
            <span className="pd-rc-img">
              <ProductShot product={q} />
              <span className={`pill ${f.status}`}>{FIT[f.status]}</span>
            </span>
            <span className="pd-rc-b">
              <small className="pd-rc-shop">{q.retailer}</small>
              <b className="pd-rc-t">{q.title}</b>
              <small className="pd-rc-d">{f.status === 'no' ? (f.reasons[0] ?? diff) : diff}</small>
              <b className="pd-rc-p">{q.price != null ? eur(q.price) : 'Prezzo sul sito'}</b>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/**
 * Foto vere del negozio e modello 3D, uno alla volta. Se ci sono foto si parte da quelle: è ciò che si
 * guarda prima di comprare. Le foto che non si caricano spariscono; se non ne resta nessuna, resta il 3D.
 */
function Media({ product: p }: { product: Product }) {
  const [broken, setBroken] = useState<string[]>([]);
  const photos = photosOf(p).filter((u) => !broken.includes(u));
  const [mode, setMode] = useState<'foto' | '3d'>(photos.length ? 'foto' : '3d');
  const shown = photos.length ? mode : '3d';
  return (
    <>
      {shown === 'foto' ? (
        <Gallery photos={photos} title={p.title} credit={p.retailer} onBroken={(u) => setBroken((b) => [...b, u])} />
      ) : (
        <Suspense fallback={<div className="pd-viewer pd-wait">Carico il modello 3D…</div>}>
          <ProductViewer product={p} />
        </Suspense>
      )}
      {photos.length ? (
        <div className="pd-media-tabs seg" role="tablist" aria-label="Foto o modello 3D">
          <button role="tab" aria-pressed={shown === 'foto'} onClick={() => setMode('foto')} data-testid="pd-tab-photos">
            Foto ({photos.length})
          </button>
          <button role="tab" aria-pressed={shown === '3d'} onClick={() => setMode('3d')} data-testid="pd-tab-3d">
            Modello 3D
          </button>
        </div>
      ) : (
        <p className="pd-nophoto" data-testid="pd-nophoto">
          Le foto di {p.retailer} non sono ancora qui: guardale sul sito prima di comprare.
        </p>
      )}
    </>
  );
}

function Gallery({ photos, title, credit, onBroken }: { photos: string[]; title: string; credit: string; onBroken: (u: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const go = (k: number) => {
    const el = ref.current;
    if (!el) return;
    const i = Math.max(0, Math.min(photos.length - 1, k));
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };
  return (
    <div className="pd-viewer pd-gallery" data-testid="pd-gallery">
      <div
        className="pd-photos"
        ref={ref}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(at + 1);
          if (e.key === 'ArrowLeft') go(at - 1);
        }}
        aria-label={`Foto di ${title}`}
      >
        {photos.map((u, i) => (
          <img key={u} src={u} alt={`${title}, foto ${i + 1} di ${photos.length}`} loading={i ? 'lazy' : 'eager'} referrerPolicy="no-referrer" onError={() => onBroken(u)} data-testid="pd-photo" />
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <button className="pd-nav prev" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Foto precedente">
            ‹
          </button>
          <button className="pd-nav next" onClick={() => go(at + 1)} disabled={at >= photos.length - 1} aria-label="Foto successiva">
            ›
          </button>
          <span className="pd-count">
            {Math.min(at, photos.length - 1) + 1}/{photos.length}
          </span>
        </>
      )}
      <span className="pd-badge">Foto: {credit}</span>
    </div>
  );
}
