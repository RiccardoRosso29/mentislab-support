import { useEffect, useMemo, useState } from 'react';
import { loadSaved, useStore } from '../model/store';
import { emptyProject, roomArea } from '../model/project';
import Logo from '../brand/Logo';
import { Icon, ProjectThumb } from '../brand/Drawings';
import { Scene } from '../brand/Illustrations';
import { ProductShot } from '../brand/ProductShot';
import { TEMPLATES } from '../data/templates';
import { PRODUCT_MODELS } from '../data/productModels';
import { productById, eur } from '../model/catalog';
import { DEMOS } from '../data/demos';
import { allItems, allLevels } from '../model/levels';
import { loadRenders, renderUrl, useRenders } from '../model/renders';
import { RenderPill, RenderToasts } from './Renders';
import heroImg from '../assets/hero.jpg';
import type { Project } from '../model/types';

const when = (t: number) => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const roomsOf = (p: Project) => allLevels(p).reduce((s, l) => s + l.data.rooms.filter((r) => !r.outdoor).length, 0);
const sqmAll = (p: Project) =>
  allLevels(p)
    .reduce((s, l) => s + l.data.rooms.reduce((a, r) => a + (r.outdoor ? 0 : roomArea({ ...p, ...l.data }, r)), 0), 0)
    .toLocaleString('it-IT', { maximumFractionDigits: 0 });
const sqm = (p: Project) => p.rooms.reduce((s, r) => s + (r.outdoor ? 0 : roomArea(p, r)), 0).toLocaleString('it-IT', { maximumFractionDigits: 0 });

function open(p: Project) {
  useStore.getState().load(p);
  location.hash = '#editor';
}

function RenderThumb({ id }: { id: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    renderUrl(id).then(setSrc);
  }, [id]);
  return src ? <img src={src} alt="" /> : <span className="g-shot-ph" />;
}

/** schermata iniziale dell'app: copertina, i tuoi progetti, stanze da cui partire, mobili veri, render */
export default function MobileHome() {
  const saved = loadSaved();
  const hasSaved = !!saved && (saved.walls.length > 0 || saved.items.length > 0);
  const savedAt = useStore((s) => s.savedAt);
  const renders = useRenders((s) => s.list);
  const demos = useMemo(() => DEMOS.map((d) => ({ d, p: d.make() })), []);
  useEffect(() => {
    loadRenders();
  }, []);

  return (
    <div className="h" data-testid="m-home">
      <header className="h-top">
        <Logo />
        <div className="h-top-r">
          <RenderPill />
          <a className="h-icon" href="#render" aria-label={`I miei render${renders.length ? `: ${renders.length}` : ''}`} data-testid="m-my-renders">
            <Icon name="gallery" />
            {renders.length > 0 && <i>{renders.length}</i>}
          </a>
        </div>
      </header>

      <main className="h-wrap">
        <section className="h-hero">
          <img className="h-hero-img" src={heroImg} alt="Il trilocale di esempio in 3D, arredato con mobili veri" />
          <div className="h-hero-txt">
            <h1>
              La tua casa, con mobili che <em>ci stanno davvero.</em>
            </h1>
            <p>Disegna le stanze con le tue misure, scegli mobili veri dei negozi e guardali in 3D prima di comprarli.</p>
            <div className="h-hero-cta">
              <button className="btn primary" data-testid="m-new" onClick={() => open(emptyProject('La mia casa'))}>
                Nuovo progetto
              </button>
              <a className="btn" href="#demo">
                Vedi l’esempio
              </a>
            </div>
          </div>
        </section>

        <section className="h-sec">
          <div className="h-sec-head">
            <h2>I tuoi progetti</h2>
          </div>
          {hasSaved && saved && (
            <a className="h-proj" href="#editor" data-testid="m-open-saved">
              <span className="h-proj-img">
                <ProjectThumb p={saved} />
              </span>
              <span>
                <b>{saved.name}</b>
                <span>
                  {n(saved.rooms.length, 'stanza', 'stanze')} · {sqm(saved)} m² · {n(saved.items.length, 'mobile', 'mobili')}
                </span>
                {savedAt && <em>Salvato {when(savedAt)}</em>}
              </span>
            </a>
          )}
          {demos.map(({ d, p }) => (
            <a key={d.id} className="h-proj h-demo" href={`#${d.route}`} data-testid={`m-demo-${d.route}`}>
              <img className="h-demo-img" src={d.img} alt="" loading="lazy" width={1600} height={900} />
              <span>
                <b>{d.title}</b>
                <span>
                  {n(roomsOf(p), 'stanza', 'stanze')} · {sqmAll(p)} m² · {n(allItems(p).length, 'mobile', 'mobili')}
                </span>
                <em>{d.hint}</em>
              </span>
            </a>
          ))}
          {!hasSaved && (
            <button className="h-new" style={{ marginTop: 10 }} onClick={() => open(emptyProject('La mia casa'))}>
              <Scene name="start" className="h-new-ill" />
              <span>
                <b>Inizia la tua casa</b>
                <span>Bastano un metro e cinque minuti</span>
              </span>
            </button>
          )}
        </section>

        <section className="h-sec">
          <div className="h-sec-head">
            <h2>Parti da una pianta</h2>
          </div>
          <div className="h-rail">
            {TEMPLATES.map((t) => {
              const p = t.build();
              return (
                <button key={t.id} className="h-tpl" onClick={() => open(t.build())} data-testid={`h-tpl-${t.id}`}>
                  <span className="h-tpl-img">
                    <ProjectThumb p={p} />
                  </span>
                  <b>{t.label}</b>
                  <span>{t.area}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="h-sec">
          <div className="h-sec-head">
            <h2>Mobili veri, in 3D</h2>
            <a href="#mobili">Tutti i modelli</a>
          </div>
          <div className="h-rail">
            {PRODUCT_MODELS.map((m) => {
              const p = productById(m.productId);
              if (!p) return null;
              return (
                <a key={p.id} className="h-prod" href={`#prodotto-${p.id}`} data-testid={`h-prod-${p.id}`}>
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
        </section>

        {renders.length > 0 && (
          <section className="h-sec">
            <div className="h-sec-head">
              <h2>I tuoi render</h2>
              <a href="#render">Vedi tutti</a>
            </div>
            <div className="h-rail h-shots">
              {renders.slice(0, 8).map((r) => (
                <a key={r.id} className="g-shot" href="#render">
                  <RenderThumb id={r.id} />
                  <span className="g-shot-cap">
                    <b>{r.projectName}</b>
                    <small>{when(r.createdAt)}</small>
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}

        <section className="h-sec">
          <div className="h-sec-head">
            <h2>Come funziona</h2>
            <a href="#come-funziona">Di più</a>
          </div>
          <div className="h-steps">
            <div className="h-step">
              <Scene name="measure" />
              <b>Misura</b>
              <span>Disegna le stanze con le misure prese in casa.</span>
            </div>
            <div className="h-step">
              <Scene name="choose" />
              <b>Scegli</b>
              <span>Mobili veri di IKEA, Leroy Merlin e altri.</span>
            </div>
            <div className="h-step">
              <Scene name="fits" />
              <b>Ci sta</b>
              <span>Controlliamo passaggi, ante e cassetti al centimetro.</span>
            </div>
          </div>
        </section>

        <footer className="h-foot">
          <a href="#come-funziona">Come funziona</a>
          <a href="#lista">Lista acquisti</a>
          <a href="#mobili">Modelli 3D</a>
          <span>I progetti restano in questo browser, senza registrazione.</span>
        </footer>
      </main>
      <RenderToasts />
    </div>
  );
}

const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
