import { lazy, Suspense, useEffect, useState } from 'react';
import { useStore, loadSaved, pKey } from './model/store';
import { demoByRoute, isDemo } from './data/demos';
import { lastProject } from './model/projects';
import { decodeProject } from './model/share';
import { emptyProject } from './model/project';
import EditorPage from './editor/EditorPage';
import Home from './pages/Home';
import ListPage from './pages/ListPage';
import SeoPage, { SEO_PAGES } from './pages/SeoPage';
import { HowItWorks, HowWeEarn, Privacy } from './pages/InfoPages';
import Metrics from './pages/Metrics';
import Review from './pages/Review';
const ModelLab = lazy(() => import('./pages/ModelLab'));
import MobileEditor from './mobile/MobileEditor';
import MyRenders from './mobile/Renders';
import AppShell, { type AppTab } from './mobile/AppShell';
import { ProjectsTab } from './mobile/ProjectsTab';
import { ExploreTab } from './mobile/ExploreTab';
import { ProfileTab } from './mobile/ProfileTab';
import { ProductPage, ModelsPage } from './product/ProductPage';
import StartDialog from './editor/StartDialog';
import Logo from './brand/Logo';
import { REAL_PRODUCTS } from './model/features';
import { getMarket, MARKETS, setMarket, type Market } from './model/market';

/** rotte nell'hash, così il sito funziona su qualsiasi hosting statico */
const route = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'home';

export default function App() {
  const [r, setR] = useState(route());
  const [start, setStart] = useState(false);
  const phone = usePhone();
  const project = useStore((s) => s.project);
  const chosen = project.items.filter((i) => i.chosen && i.productId).length;

  useEffect(() => {
    const on = () => setR(route());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    const st = useStore.getState();
    const demo = demoByRoute(r);
    if (demo) {
      if (st.project.id !== demo.id) st.load(demo.make());
    } else if (r === 'editor') {
      // un progetto dell'utente già aperto (nuovo, da una pianta o scelto tra i progetti) resta quello
      const id = st.project.id;
      const mine = !isDemo(id) && !/^(view|shared|deleted)-/.test(id);
      if (!mine) {
        const saved = loadSaved() ?? (lastProject() && JSON.parse(localStorage.getItem(pKey(lastProject()!.meta.id)) ?? 'null'));
        if (saved) st.load(saved);
        else st.load(emptyProject('La mia casa'));
      }
      const p = useStore.getState().project;
      if (!p.walls.length && !p.items.length) setStart(true);
    } else if (r.startsWith('lista-')) {
      decodeProject(r.slice('lista-'.length))
        .then((p) => st.load({ ...p, id: `view-${p.id}` }))
        .catch(() => alertLater('Il link della lista non è valido o è incompleto.'));
    } else if (r.startsWith('progetto-')) {
      decodeProject(r.slice('progetto-'.length))
        .then((p) => st.load({ ...p, id: `shared-${p.id}` }))
        .catch(() => alertLater('Il link del progetto non è valido o è incompleto.'));
    }
    window.scrollTo(0, 0);
  }, [r]);

  const isEditor = !!demoByRoute(r) || r === 'editor' || r.startsWith('progetto-');
  const seo = REAL_PRODUCTS ? SEO_PAGES.find((p) => p.id === r) : undefined;
  const nav: [string, string][] = [
    ['demo', 'Demo'],
    ['progetti', 'Progetti'],
    ['esplora', 'Mobili'],
    ['lista', 'Lista'],
    ['come-funziona', 'Come funziona'],
  ];
  const current = isEditor ? (demoByRoute(r) ? 'demo' : 'progetti') : r.startsWith('lista-') ? 'lista' : r;

  // sul telefono: app a tutto schermo, con i progetti come schermata iniziale
  // home, progetti, esplora e profilo: le schermate dell'app con la barra in basso
  const tab: AppTab | null = r === 'app' || (r === 'home' && phone) ? 'home' : phone && ['progetti', 'esplora', 'profilo'].includes(r) ? (r as AppTab) : null;
  if (tab) return <AppShell tab={tab} />;
  if (r === 'render') return <MyRenders />;
  // scheda di un prodotto e catalogo dei modelli 3D: pagine a sé, con il pulsante per tornare indietro
  if (REAL_PRODUCTS && r.startsWith('prodotto-')) return <ProductPage id={r.slice('prodotto-'.length)} />;
  if (REAL_PRODUCTS && r === 'mobili') return <ModelsPage />;
  if (isEditor && phone) return <MobileEditor key={project.id} readOnlyHint={r.startsWith('progetto-')} />;
  // la lista sul telefono fa parte dell'app: si apre dentro il progetto, con la barra in basso
  if (r === 'lista' && phone) return <MobileEditor key={project.id} pane="list" />;

  return (
    <div className="app">
      <header className="top">
        <a className="brand" href="#" aria-label="CiSta!, pagina iniziale">
          <Logo />
        </a>
        <nav className="nav" aria-label="Sezioni">
          {nav.map(([id, label]) => (
            <a key={id} href={`#${id}`} aria-current={current === id ? 'page' : undefined}>
              {label}
              {id === 'lista' && chosen > 0 && <span className="count">{chosen}</span>}
            </a>
          ))}
        </nav>
      </header>
      {isEditor ? (
        <EditorPage key={project.id} readOnlyHint={r.startsWith('progetto-')} />
      ) : (
        <div className="page">
          {r === 'home' && <Home />}
          {r === 'lista' && <ListPage />}
          {r === 'progetti' && <ProjectsTab />}
          {r === 'esplora' && <ExploreTab />}
          {r === 'profilo' && <ProfileTab />}
          {r.startsWith('lista-') && (project.id.startsWith('view-') ? <ListPage shared /> : <p className="page-in">Apro la lista…</p>)}
          {r === 'come-funziona' && <HowItWorks />}
          {r === 'come-guadagniamo' && <HowWeEarn />}
          {r === 'privacy' && <Privacy />}
          {r === 'metriche' && <Metrics />}
          {REAL_PRODUCTS && r === 'revisione' && <Review />}
          {REAL_PRODUCTS && r === 'modelli' && (
            <Suspense fallback={<p className="page-in">Carico i modelli 3D…</p>}>
              <ModelLab />
            </Suspense>
          )}
          {seo && <SeoPage page={seo} />}
          {!r.startsWith('lista-') && !['home', 'lista', 'progetti', 'esplora', 'profilo', 'come-funziona', 'come-guadagniamo', 'privacy', 'metriche', ...(REAL_PRODUCTS ? ['revisione', 'modelli'] : [])].includes(r) && !seo && (
            <div className="page-in narrow">
              <h1>Pagina non trovata</h1>
              <p>
                Torna alla <a href="#">pagina iniziale</a> o apri la <a href="#demo">demo</a>.
              </p>
            </div>
          )}
          <footer className="footer">
            <span>CiSta! · mobili che ci stanno, al centimetro</span>
            {REAL_PRODUCTS && <label className="market">
              Negozi
              <select
                value={getMarket()}
                onChange={(e) => {
                  setMarket(e.target.value as Market);
                  location.reload();
                }}
                data-testid="market"
              >
                {(Object.keys(MARKETS) as Market[]).map((m) => (
                  <option key={m} value={m}>
                    {MARKETS[m].label}
                  </option>
                ))}
              </select>
            </label>}
            <a href="#come-guadagniamo">Come guadagniamo</a>
            <a href="#privacy">Privacy</a>
            {(REAL_PRODUCTS ? SEO_PAGES : []).map((p) => (
              <a key={p.id} href={`#${p.id}`}>
                {p.short}
              </a>
            ))}
            <a href="#metriche">Metriche</a>
            {REAL_PRODUCTS && <a href="#revisione">Revisione misure</a>}
          </footer>
        </div>
      )}
      {start && <StartDialog onClose={() => setStart(false)} />}
    </div>
  );
}

function usePhone() {
  const q = '(max-width: 760px)';
  const [m, setM] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

function alertLater(msg: string) {
  setTimeout(() => {
    const el = document.createElement('div');
    el.className = 'modal-back';
    el.innerHTML = `<div class="modal"><h3>Link non valido</h3><p>${msg}</p><button class="btn primary">Chiudi</button></div>`;
    el.querySelector('button')!.addEventListener('click', () => el.remove());
    document.body.appendChild(el);
  }, 0);
}
