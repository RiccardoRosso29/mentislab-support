import { useStore } from '../model/store';
import { dropInto } from '../model/runs';

/** fine del trascinamento: la lavatrice lasciata su una base della cucina ci entra e resta selezionato il bancone */
export function settle(id: string) {
  const { project, apply, select } = useStore.getState();
  const r = dropInto(project, id);
  if (!r) return;
  // stesso passo di annulla del trascinamento
  apply(() => r.p, false);
  select({ kind: 'item', id: r.host });
}
