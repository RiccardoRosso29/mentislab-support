import { lazy, Suspense } from 'react';
import { useStore } from '../model/store';
import { useBackLayer } from '../model/backLayer';
import { closeConfigurator, useConfigurator } from './store';

const Configurator = lazy(() => import('./Configurator'));

/** apre la pagina «Configura» sopra l'editor (computer e telefono); «indietro» la chiude senza applicare */
export default function ConfiguratorHost() {
  const { id, draft } = useConfigurator();
  const exists = useStore((s) => !!id && s.project.items.some((i) => i.id === id));
  const open = exists || !!draft;
  useBackLayer(open, closeConfigurator);
  if (!open) return null;
  return (
    <Suspense fallback={<div className="cfg cfg-wait" aria-busy="true">Preparo il mobile in 3D…</div>}>
      <Configurator key={draft?.item.id ?? id} id={id ?? undefined} draft={draft ?? undefined} />
    </Suspense>
  );
}
