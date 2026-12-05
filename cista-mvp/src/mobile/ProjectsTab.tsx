import { useMemo, useState } from 'react';
import { ProjectThumb } from '../brand/Drawings';
import { Scene } from '../brand/Illustrations';
import { DEMOS } from '../data/demos';
import { deleteProject, duplicateProject, listProjects, openProject, renameProject } from '../model/projects';
import { newProject, statsOf, when } from './MobileHome';
import { TabHead } from './AppShell';

/** schermata «Progetti»: le tue case salvate su questo dispositivo, e le case di esempio */
export function ProjectsTab() {
  const [v, setV] = useState(0); // ridisegna dopo rinomina, copia o eliminazione
  const projects = useMemo(() => listProjects(), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const demos = useMemo(() => DEMOS.map((d) => ({ d, p: d.make() })), []);
  const [menu, setMenu] = useState('');
  const [renaming, setRenaming] = useState('');
  const [sure, setSure] = useState('');
  const refresh = () => setV((x) => x + 1);

  return (
    <div className="h ab-page" data-testid="projects">
      <main className="h-wrap">
        <TabHead
          title="Progetti"
          sub={projects.length ? `${projects.length} ${projects.length === 1 ? 'casa salvata' : 'case salvate'} su questo dispositivo` : 'Le tue case, salvate su questo dispositivo'}
          right={
            <button className="btn primary small ab-new" onClick={() => newProject()} data-testid="projects-new">
              <span aria-hidden="true">+</span> Nuovo
            </button>
          }
        />

        {projects.length === 0 ? (
          <button className="h-new" onClick={() => newProject()} data-testid="projects-empty">
            <Scene name="start" className="h-new-ill" />
            <span>
              <b>Inizia la tua casa</b>
              <span>Bastano un metro e cinque minuti</span>
            </span>
          </button>
        ) : (
          <ul className="pj-list">
            {projects.map(({ meta, project }) => (
              <li key={meta.id} className="pj" data-testid="project-card">
                <button className="pj-open" onClick={() => openProject(meta.id)} aria-label={`Apri ${project.name}`} data-testid="project-open">
                  <span className="pj-img">
                    <ProjectThumb p={project} />
                  </span>
                </button>
                <div className="pj-txt">
                  {renaming === meta.id ? (
                    <form
                      className="pj-rename"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const t = (new FormData(e.currentTarget).get('name') as string) ?? '';
                        renameProject(meta.id, t);
                        setRenaming('');
                        refresh();
                      }}
                    >
                      <input name="name" defaultValue={project.name} maxLength={60} autoFocus aria-label="Nome del progetto" data-testid="project-name" />
                      <button className="btn small primary">Salva</button>
                    </form>
                  ) : (
                    <button className="pj-name" onClick={() => openProject(meta.id)}>
                      <b>{project.name}</b>
                      <span>{statsOf(project)}</span>
                      <em>Modificato {when(meta.updatedAt)}</em>
                    </button>
                  )}
                </div>
                <button className="pj-more" aria-label={`Altre azioni per ${project.name}`} aria-expanded={menu === meta.id} onClick={() => (setMenu(menu === meta.id ? '' : meta.id), setSure(''))} data-testid="project-more">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
                    <circle cx="5" cy="12" r="1.8" />
                    <circle cx="12" cy="12" r="1.8" />
                    <circle cx="19" cy="12" r="1.8" />
                  </svg>
                </button>
                {menu === meta.id && (
                  <div className="pj-menu" role="menu">
                    <button role="menuitem" onClick={() => (setRenaming(meta.id), setMenu(''))} data-testid="project-rename">
                      Rinomina
                    </button>
                    <button role="menuitem" onClick={() => (duplicateProject(meta.id), setMenu(''), refresh())} data-testid="project-duplicate">
                      Duplica
                    </button>
                    <button
                      role="menuitem"
                      onClick={() => {
                        openProject(meta.id);
                        location.hash = '#lista';
                      }}
                    >
                      Lista acquisti
                    </button>
                    <button
                      role="menuitem"
                      className={sure === meta.id ? 'is-danger' : ''}
                      onClick={() => {
                        if (sure !== meta.id) return setSure(meta.id);
                        deleteProject(meta.id);
                        setMenu('');
                        refresh();
                      }}
                      data-testid="project-delete"
                    >
                      {sure === meta.id ? 'Sì, elimina per sempre' : 'Elimina'}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <section className="h-sec">
          <div className="h-sec-head">
            <h2>Case di esempio</h2>
          </div>
          {demos.map(({ d, p }) => (
            <a key={d.id} className="h-proj h-demo" href={`#${d.route}`} data-testid={`m-demo-${d.route}`}>
              <img className="h-demo-img" src={d.img} alt="" loading="lazy" width={1600} height={900} />
              <span>
                <b>{d.title}</b>
                <span>{statsOf(p)}</span>
                <em>{d.hint}</em>
              </span>
            </a>
          ))}
          <p className="note ab-note">Le case di esempio si possono modificare liberamente: alla prossima apertura tornano come prima.</p>
        </section>
      </main>
    </div>
  );
}
