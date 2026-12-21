import { useEffect, useMemo, useState } from 'react';
import { emptyProject, roomArea } from '../model/project';
import Logo from '../brand/Logo';
import { Icon, ProjectThumb } from '../brand/Drawings';
import { Scene } from '../brand/Illustrations';
import { ProductShot } from '../brand/ProductShot';
import { TEMPLATES } from '../data/templates';
import { PRODUCT_MODELS } from '../data/productModels';
import { productById, eur } from '../model/catalog';
import { allItems, allLevels } from '../model/levels';
import { loadRenders, renderUrl, useRenders } from '../model/renders';
import { RenderPill } from './Renders';
import { listProjects, openProject, startProject } from '../model/projects';
import { greeting, useProfile } from '../model/profile';
import heroImg from '../assets/hero.jpg';
import type { Project } from '../model/types';

const when = (t: number) => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const roomsOf = (p: Project) => allLevels(p).reduce((s, l) => s + l.data.rooms.filter((r) => !r.outdoor).length, 0);
const sqmAll = (p: Project) =>
  allLevels(p)
    .reduce((s, l) => s + l.data.rooms.reduce((a, r) => a + (r.outdoor ? 0 : roomArea({ ...p, ...l.data }, r)), 0), 0)
    .toLocaleString('it-IT', { maximumFractionDigits: 0 });

/** un progetto nuovo: «La mia casa», «La mia casa 2»… così nell'elenco si distinguono */
export function newProject(p?: Project) {
  const names = new Set(listProjects().map((x) => x.meta.name));
  let name = 'La mia casa';
  for (let i = 2; names.has(name); i++) name = `La mia casa ${i}`;
  startProject(p ? { ...p, name: p.name && p.name !== 'Nuova casa' ? p.name : name } : emptyProject(name));
}

/** «3 stanze · 64 m² · 21 mobili» */
export const statsOf = (p: Project) => `${n(roomsOf(p), 'stanza', 'stanze')} · ${sqmAll(p)} m² · ${n(allItems(p).length, 'mobile', 'mobili')}`;
export { when };

function RenderThumb({ id }: { id: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    renderUrl(id).then(setSrc);
  }, [id]);
  return src ? <img src={src} alt="" /> : <span className="g-shot-ph" />;
}

/** schermata Home dell'app: riprendi l'ultimo progetto, azioni rapide, piante pronte, mobili veri, render */
export function HomeTab() {
  const projects = useMemo(() => listProjects(), []);
  const last = projects[0];
  const name = useProfile((s) => s.name);
  const renders = useRenders((s) => s.list);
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
          <a className="h-avatar" href="#profilo" aria-label="Profilo e impostazioni" data-testid="m-avatar">
            {name ? name.trim()[0].toUpperCase() : <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" /></svg>}
          </a>
        </div>
      </header>

      <main className="h-wrap">
        {last ? (
          <>
            <p className="h-hi">
              {greeting()}
              {name ? `, ${name}` : ''}
            </p>
            <h1 className="h-title">Riprendi da dove eri rimasto</h1>
            <div className="h-cont">
              <button className="h-cont-main" onClick={() => openProject(last.meta.id)} data-testid="m-open-saved">
                <span className="h-cont-img">
                  <ProjectThumb p={last.project} />
                </span>
                <span className="h-cont-txt">
                  <b>{last.project.name}</b>
                  <span>{statsOf(last.project)}</span>
                  <em>Modificato {when(last.meta.updatedAt)}</em>
                </span>
              </button>
              <div className="h-cont-act">
                <button className="btn primary" onClick={() => openProject(last.meta.id)}>
                  Apri il progetto
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    openProject(last.meta.id);
                    location.hash = '#lista';
                  }}
                  data-testid="m-open-list"
                >
                  Lista acquisti
                </button>
              </div>
            </div>
          </>
        ) : (
          <section className="h-hero">
            <img className="h-hero-img" src={heroImg} alt="Il trilocale di esempio in 3D, arredato con mobili veri" />
            <div className="h-hero-txt">
              <h1>
                La tua casa, con mobili che <em>ci stanno davvero.</em>
              </h1>
              <p>Disegna le stanze con le tue misure, scegli mobili veri dei negozi e guardali in 3D prima di comprarli.</p>
              <div className="h-hero-cta">
                <button className="btn primary" data-testid="m-new" onClick={() => newProject()}>
                  Nuovo progetto
                </button>
                <a className="btn" href="#demo">
                  Vedi l’esempio
                </a>
              </div>
            </div>
          </section>
        )}

        <div className={`h-quick${last ? '' : ' is-3'}`}>
          {last && (
            <button onClick={() => newProject()} data-testid="m-new">
              <span className="h-quick-ic is-brand">
                <Icon name="plus" />
              </span>
              Nuovo progetto
            </button>
          )}
          <a href="#progetti">
            <span className="h-quick-ic">
              <Icon name="house" />
            </span>
            {projects.length ? `I miei progetti (${projects.length})` : 'Case di esempio'}
          </a>
          <a href="#esplora">
            <span className="h-quick-ic">
              <Icon name="sofa" />
            </span>
            Mobili dei negozi
          </a>
          <a href="#render">
            <span className="h-quick-ic">
              <Icon name="gallery" />
            </span>
            I miei render
          </a>
        </div>

        <section className="h-sec">
          <div className="h-sec-head">
            <h2>Parti da una pianta</h2>
          </div>
          <div className="h-rail">
            {TEMPLATES.map((t) => {
              const p = t.build();
              return (
                <button key={t.id} className="h-tpl" onClick={() => newProject(t.build())} data-testid={`h-tpl-${t.id}`}>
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
            <a href="#esplora">Esplora tutti</a>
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
      </main>
    </div>
  );
}

const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
