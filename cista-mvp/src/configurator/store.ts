import { create } from 'zustand';
import { track } from '../model/analytics';
import { newItem } from '../model/furniture';
import { dropRoom, placeItem } from '../model/placing';
import { switchType } from '../model/kinds';
import { useStore } from '../model/store';
import type { Item } from '../model/types';

/**
 * Pagina «Configura». Due usi:
 * - un mobile della casa (`id`): si applica al suo posto;
 * - un mobile nuovo (`draft`): si configura prima, e solo dopo entra nella pianta e nel 3D.
 */
export type Draft = { item: Item; /** stanza proposta */ roomId?: string; /** mobile che sostituisce */ replaces?: string; onDone?: () => void };
export const useConfigurator = create<{ id: string | null; draft: Draft | null }>(() => ({ id: null, draft: null }));

export function openConfigurator(id: string) {
  const it = useStore.getState().project.items.find((i) => i.id === id);
  if (!it) return;
  useConfigurator.setState({ id, draft: null });
  track('configurator_opened', { type: it.type });
}

/** nuovo mobile dal catalogo: prima si configura, poi si posa. Chiudendo senza confermare, la casa non cambia. */
export function configureNew(type: string, opts: { roomId?: string; onDone?: () => void } = {}) {
  const { project, sel } = useStore.getState();
  const roomId = opts.roomId ?? dropRoom(project, sel, type)?.id;
  useConfigurator.setState({ id: null, draft: { item: newItem(type, 0, 0), roomId, onDone: opts.onDone } });
  track('configurator_opened', { type, new: true });
}

/** sostituire un mobile: stesso posto e stesso verso, il retro resta dov'era; prima si configura il nuovo */
export function configureReplacement(id: string, type: string, onDone?: () => void) {
  const old = useStore.getState().project.items.find((i) => i.id === id);
  if (!old) return;
  const next = switchType({ ...old, config: old.config, productId: undefined, chosen: false, model: undefined, buy: undefined }, type);
  const a = (old.rot * Math.PI) / 180;
  const shift = (next.d - old.d) / 2;
  const item = { ...next, x: old.x - Math.sin(a) * shift, y: old.y + Math.cos(a) * shift };
  useConfigurator.setState({ id: null, draft: { item, replaces: id, onDone } });
  track('configurator_opened', { type, replace: true });
}

export const closeConfigurator = () => useConfigurator.setState({ id: null, draft: null });

/** la bozza confermata entra nella casa e resta selezionata */
export function placeDraft(it: Item, roomId?: string) {
  const { project, sel, apply, select } = useStore.getState();
  const room = project.rooms.find((r) => r.id === roomId);
  apply((p) => placeItem(p, it, room, sel));
  const placed = useStore.getState().project.items.at(-1);
  if (placed) select({ kind: 'item', id: placed.id });
  track('item_placed', { type: it.type });
}
