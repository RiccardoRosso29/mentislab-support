import { useEffect, useState } from 'react';
import { etaOf, levelOf } from '../model3d/renderRequest';
import { EmptyState } from '../brand/Illustrations';
import { cancelRender, deleteRender, loadRenders, renderUrl, useRenders, type RenderMeta } from '../model/renders';
import { RenderDialog } from '../editor/RenderDialog';

const when = (t: number) => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** pastiglia con l'avanzamento del render in background: toccala per andare ai tuoi render */
export function RenderPill() {
  const job = useRenders((s) => s.job);
  if (!job) return null;
  const pct = Math.round(job.progress * 100);
  return (
    <a className="g-pill" href="#render" data-testid="render-pill" aria-label={`Render in corso, ${pct}%`}>
      <svg viewBox="0 0 36 36" width="22" height="22" aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="5" />
        <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray={`${(pct / 100) * 94.2} 94.2`} transform="rotate(-90 18 18)" strokeLinecap="round" />
      </svg>
      {pct}%
    </a>
  );
}

/** avvisi: render partito, pronto o non riuscito */
export function RenderToasts() {
  const job = useRenders((s) => s.job);
  const ready = useRenders((s) => s.ready);
  const error = useRenders((s) => s.error);
  const [open, setOpen] = useState<{ meta: RenderMeta; url: string } | null>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!job) return;
    setStarted(true);
    const t = setTimeout(() => setStarted(false), 4000);
    return () => clearTimeout(t);
  }, [job?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {job && started && (
        <div className="g-toast" role="status" data-testid="render-started">
          <button className="g-toast-x" aria-label="Chiudi" data-testid="render-started-close" onClick={() => setStarted(false)}>
            ×
          </button>
          <b>Render {levelOf(job.level).label} avviato</b>
          <span>Ci vorrà {etaOf(job.level).replace('~', 'circa ')}. Continua pure a lavorare: ti avviso quando è pronto.</span>
          <div className="row">
            <button className="btn small" onClick={() => setStarted(false)}>
              Ok
            </button>
            <button className="btn small ghost" data-testid="render-cancel" onClick={cancelRender}>
              Annulla render
            </button>
          </div>
        </div>
      )}
      {!job && ready && !open && (
        <div className="g-toast good" role="status" data-testid="render-ready">
          <button className="g-toast-x" aria-label="Chiudi" onClick={() => useRenders.setState({ ready: null })}>
            ×
          </button>
          <b>Il render è pronto!</b>
          <span>{ready.projectName}</span>
          <div className="row">
            <button
              className="btn primary small"
              data-testid="render-open"
              onClick={async () => {
                const url = await renderUrl(ready.id);
                if (url) setOpen({ meta: ready, url });
              }}
            >
              Guarda
            </button>
            <button className="btn small" onClick={() => useRenders.setState({ ready: null })}>
              Dopo
            </button>
          </div>
        </div>
      )}
      {!job && error && (
        <div className="g-toast bad" role="alert">
          <b>Render non riuscito</b>
          <span>{error}</span>
          <button className="btn small" onClick={() => useRenders.setState({ error: null })}>
            Ok
          </button>
        </div>
      )}
      {open && (
        <RenderDialog
          src={open.url}
          name={open.meta.projectName}
          onClose={() => {
            setOpen(null);
            useRenders.setState({ ready: null });
          }}
        />
      )}
    </>
  );
}

function Thumb({ meta, onOpen }: { meta: RenderMeta; onOpen: (url: string) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    renderUrl(meta.id).then(setUrl);
  }, [meta.id]);
  return (
    <button className="g-shot" onClick={() => url && onOpen(url)} data-testid="render-shot">
      {url ? <img src={url} alt={`Render di ${meta.projectName}`} loading="lazy" /> : <span className="g-shot-ph" />}
      <span className="g-shot-cap">
        <b>{meta.projectName}</b>
        <small>
          {when(meta.createdAt)} · {meta.level ? levelOf(meta.level).label : meta.quality === 'photo' ? 'fotorealistico' : 'rapido'}
        </small>
      </span>
    </button>
  );
}

/** «I miei render»: la galleria di tutti i render fatti in questo browser */
export default function MyRenders() {
  const list = useRenders((s) => s.list);
  const job = useRenders((s) => s.job);
  const [open, setOpen] = useState<{ meta: RenderMeta; url: string } | null>(null);
  useEffect(() => {
    loadRenders();
  }, []);
  return (
    <div className="m-home g-renders" data-testid="my-renders">
      <header className="m-home-top g-head">
        <a className="btn small" href="#app">
          ‹ Progetti
        </a>
      </header>
      <h1>I miei render</h1>
      {job && (
        <div className="g-card g-job">
          <b>In lavorazione: {job.projectName}</b>
          <div className="m-progress">
            <i style={{ width: `${Math.round(job.progress * 100)}%` }} />
          </div>
          <span className="note">{Math.round(job.progress * 100)}% · puoi tornare al progetto, continua da solo</span>
          <button className="btn small" onClick={cancelRender} data-testid="render-cancel-g">
            Annulla
          </button>
        </div>
      )}
      {list.length ? (
        <div className="g-gallery">
          {list.map((m) => (
            <div key={m.id} className="g-shot-wrap">
              <Thumb meta={m} onOpen={(url) => setOpen({ meta: m, url })} />
              <button className="g-del" aria-label="Elimina render" onClick={() => deleteRender(m.id)}>
                ×
              </button>
            </div>
          ))}
        </div>
      ) : (
        !job && (
          <EmptyState scene="renders" title="Nessun render ancora" testId="g-empty">
            Apri un progetto e tocca «Render»: la foto della tua casa arriva qui.
          </EmptyState>
        )
      )}
      {open && <RenderDialog src={open.url} name={open.meta.projectName} onClose={() => setOpen(null)} />}
    </div>
  );
}
