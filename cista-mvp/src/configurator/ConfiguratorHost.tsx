import { lazy, Suspense } from 'react';
import { useStore } from '../model/store';
import { useBackLayer } from '../model/backLayer';
import { closeConfigurator, useConfigurator } from './store';

const Configurator = lazy(() => import('./Configurator'));

/** apre la pagina «Configura» sopra l'editor (computer e telefono); «indietro» la chiude senza applicare */
export default function ConfiguratorHost() {
  const id = useConfigurator((s) => s.id);
  const exists = useStore((s) => !!id && s.project.items.some((i) => i.id === id));
  useBackLayer(exists, closeConfigurator);
  if (!id || !exists) return null;
  return (
    <Suspense fallback={<div className="cfg cfg-wait" aria-busy="true">Preparo il mobile in 3D…</div>}>
      <Configurator key={id} id={id} />
    </Suspense>
  );
}
