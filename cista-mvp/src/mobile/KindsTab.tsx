import { useState } from 'react';
import { KindShot } from '../brand/KindShot';
import { configureNew } from '../configurator/store';
import { DEMOS } from '../data/demos';
import { CATEGORIES, ROOMS, searchKinds, sectionsOf, type Kind } from '../model/kinds';
import { OUTDOOR_SUBS } from '../model/furnitureMore';
import { BySwitch, useBy } from '../brand/ShelfBy';
import { lastProject, openProject } from '../model/projects';
import { useStore } from '../model/store';
import { TabHead } from './AppShell';

/** dal catalogo alla casa: apre l'ultimo progetto (o la casa di esempio) con il configuratore già su quel mobile */
export function tryKind(type: string, patch?: Kind['patch']) {
  const last = lastProject();
  if (last) openProject(last.meta.id);
  else {
    useStore.getState().load(DEMOS[0].make());
    location.hash = `#${DEMOS[0].route}`;
  }
  configureNew(type, { patch });
}

const Card = ({ k }: { k: Kind }) => (
  <button className="h-prod" onClick={() => tryKind(k.type, k.patch)} data-testid="explore-item">
    <span className="h-prod-img">
      <KindShot type={k.type} id={k.id} patch={k.patch} size={150} />
    </span>
    <b>{k.label}</b>
    {k.hint && <span>{k.hint}</span>}
  </button>
);

/** schermata «Mobili»: tutti i mobili da configurare, per tipo o per stanza */
export function KindsTab() {
  const [q, setQ] = useState('');
  const [by, setBy] = useBy();
  const groups = [...(by === 'type' ? CATEGORIES : ROOMS), ...OUTDOOR_SUBS.map((s) => ({ id: s, label: `Esterni: ${s.toLowerCase()}` }))];
  const [group, setGroup] = useState<string>(groups[0].id);
  const sections = q.trim() ? [{ title: '', kinds: [...searchKinds(q, false), ...searchKinds(q, true)] }] : sectionsOf(group);
  const found = sections.flatMap((s) => s.kinds);
  return (
    <div className="h ab-page" data-testid="explore">
      <main className="h-wrap">
        <TabHead title="Mobili" sub="Scegline uno, configuralo in 3D e mettilo in casa" />
        <input className="m-search ex-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca un mobile, es. comodino" aria-label="Cerca tra i mobili" data-testid="explore-search" />
        {!q.trim() && (
          <BySwitch
            by={by}
            onChange={(b) => {
              setBy(b);
              setGroup((b === 'type' ? CATEGORIES : ROOMS)[0].id);
            }}
          />
        )}
        {!q.trim() && (
          <div className="m-chips ex-cats" role="group" aria-label={by === 'type' ? 'Categorie' : 'Stanze'}>
            {groups.map((g) => (
              <button key={g.id} className="chip" aria-pressed={group === g.id} onClick={() => setGroup(g.id)} data-testid="explore-cat">
                {g.label}
              </button>
            ))}
          </div>
        )}
        {found.length === 0 ? (
          <p className="note">Nessun mobile trovato: prova con un nome più semplice.</p>
        ) : (
          sections.map((s) => (
            <section key={s.title}>
              {s.title && <h2 className="shelf-h">{s.title}</h2>}
              <div className="ex-grid">
                {s.kinds.map((k) => (
                  <Card key={k.id} k={k} />
                ))}
              </div>
            </section>
          ))
        )}
      </main>
    </div>
  );
}
