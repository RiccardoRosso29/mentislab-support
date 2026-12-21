import { useState } from 'react';
import { KindShot } from '../brand/KindShot';
import { configureNew } from '../configurator/store';
import { DEMOS } from '../data/demos';
import { KINDS, kindsOf, searchKinds, type Kind } from '../model/kinds';
import { lastProject, openProject } from '../model/projects';
import { useStore } from '../model/store';
import { TabHead } from './AppShell';

/** dal catalogo alla casa: apre l'ultimo progetto (o la casa di esempio) con il configuratore già su quel mobile */
export function tryKind(type: string) {
  const last = lastProject();
  if (last) openProject(last.meta.id);
  else {
    useStore.getState().load(DEMOS[0].make());
    location.hash = `#${DEMOS[0].route}`;
  }
  configureNew(type);
}

const Card = ({ k }: { k: Kind }) => (
  <button className="h-prod" onClick={() => tryKind(k.type)} data-testid="explore-item">
    <span className="h-prod-img">
      <KindShot type={k.type} size={150} />
    </span>
    <b>{k.label}</b>
    {k.hint && <span>{k.hint}</span>}
  </button>
);

/** schermata «Mobili»: tutti i mobili da configurare, stanza per stanza */
export function KindsTab() {
  const [q, setQ] = useState('');
  const groups = [...new Set(KINDS.map((k) => k.group))];
  const [group, setGroup] = useState<string>(groups[0]);
  const found = q.trim() ? [...searchKinds(q, false), ...searchKinds(q, true)] : kindsOf(group);
  return (
    <div className="h ab-page" data-testid="explore">
      <main className="h-wrap">
        <TabHead title="Mobili" sub="Scegline uno, configuralo in 3D e mettilo in casa" />
        <input className="m-search ex-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca un mobile, es. comodino" aria-label="Cerca tra i mobili" data-testid="explore-search" />
        {!q.trim() && (
          <div className="m-chips ex-cats" role="group" aria-label="Stanze">
            {groups.map((g) => (
              <button key={g} className="chip" aria-pressed={group === g} onClick={() => setGroup(g)} data-testid="explore-cat">
                {g}
              </button>
            ))}
          </div>
        )}
        {found.length === 0 ? (
          <p className="note">Nessun mobile trovato: prova con un nome più semplice.</p>
        ) : (
          <div className="ex-grid">
            {found.map((k) => (
              <Card key={k.id} k={k} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
