import { create } from 'zustand';
import { track } from '../model/analytics';
import { useStore } from '../model/store';

/** pagina «Configura»: quale mobile si sta configurando */
export const useConfigurator = create<{ id: string | null }>(() => ({ id: null }));
export function openConfigurator(id: string) {
  const it = useStore.getState().project.items.find((i) => i.id === id);
  if (!it) return;
  useConfigurator.setState({ id });
  track('configurator_opened', { type: it.type });
}
export const closeConfigurator = () => useConfigurator.setState({ id: null });
