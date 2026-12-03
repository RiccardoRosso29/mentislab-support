import { loadSaved, useStore } from '../model/store';
import { emptyProject } from '../model/project';
import Logo from '../brand/Logo';
import { roomArea } from '../model/project';
import { ProjectThumb } from '../brand/Drawings';
import { useEffect } from 'react';
import { loadRenders, useRenders } from '../model/renders';
import { RenderPill, RenderToasts } from './Renders';

const when = (t: number) => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** schermata iniziale dell'app sul telefono: i progetti, poi le scorciatoie */
export default function MobileHome() {
  const saved = loadSaved();
  const savedAt = useStore((s) => s.savedAt);
  const renders = useRenders((s) => s.list.length);
  useEffect(() => {
    loadRenders();
  }, []);
  const area = saved ? saved.rooms.reduce((s, r) => s + roomArea(saved, r), 0) : 0;
  return (
    <div className="m-home" data-testid="m-home">
      <header className="m-home-top">
        <Logo />
        <RenderPill />
      </header>
      <h1>I tuoi progetti</h1>
      <div className="m-projects">
        {saved && (saved.walls.length > 0 || saved.items.length > 0) ? (
          <a className="m-project" href="#editor" data-testid="m-open-saved">
            <ProjectThumb p={saved} className="m-thumb" />
            <b>{saved.name}</b>
            <span>
              {saved.rooms.length} stanze · {area.toLocaleString('it-IT', { maximumFractionDigits: 1 })} m² · {saved.items.length} mobili
            </span>
            {savedAt && <span className="note">Salvato {when(savedAt)}</span>}
          </a>
        ) : (
          <button
            className="m-project new"
            data-testid="m-new"
            onClick={() => {
              useStore.getState().load(emptyProject('La mia casa'));
              location.hash = '#editor';
            }}
          >
            <b>Nuovo progetto</b>
            <span>Disegna la prima stanza con le misure prese col metro</span>
          </button>
        )}
        <a className="m-project demo" href="#demo">
          <b>Trilocale di esempio</b>
          <span>63 m², arredato con prodotti veri: guardalo e prova a cambiare i mobili</span>
        </a>
      </div>
      <h2>Scopri</h2>
      <div className="m-links">
        <a href="#render" data-testid="m-my-renders">
          <b>I miei render{renders ? ` (${renders})` : ''}</b>
          <span>Le foto delle tue stanze, anche quelle ancora in lavorazione</span>
        </a>
        <a href="#modelli">
          <b>Modelli 3D dei prodotti</b>
          <span>Billy, Kallax, Malm… alle misure del sito, con render</span>
        </a>
        <a href="#lista">
          <b>Lista acquisti</b>
          <span>I prodotti che hai scelto, divisi per negozio</span>
        </a>
        <a href="#come-funziona">
          <b>Come funziona</b>
          <span>Misure, «ci sta» e prodotti veri</span>
        </a>
      </div>
      <RenderToasts />
      <p className="note">Il progetto resta in questo browser: niente registrazione.</p>
    </div>
  );
}
