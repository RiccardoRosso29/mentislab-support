import { create } from 'zustand';
import { track } from '../model/analytics';
import { newItem } from '../model/furniture';
import { dropRoom, placeItem } from '../model/placing';
import { roomAt } from '../model/project';
import { isRun, matchFinish } from '../model/runs';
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
export function configureNew(type: string, opts: { roomId?: string; onDone?: () => void; patch?: Partial<Item> } = {}) {
  const { project, sel } = useStore.getState();
  const roomId = opts.roomId ?? dropRoom(project, sel, type)?.id;
  const raw: Item = { ...newItem(type, 0, 0), ...(opts.patch ? structuredClone(opts.patch) : {}) };
  // un modulo in più nasce già uguale alla cucina che c'è
  const mate = isRun(type) ? (project.items.find((i) => sel?.kind === 'item' && i.id === sel.id && isRun(i.type)) ?? project.items.find((i) => isRun(i.type) && roomAt(project, i)?.id === roomId)) : undefined;
  useConfigurator.setState({ id: null, draft: { item: mate ? matchFinish(raw, mate) : raw, roomId, onDone: opts.onDone } });
  track('configurator_opened', { type, new: true });
}

/** sostituire un mobile: stesso posto e stesso verso, il retro resta dov'era; prima si configura il nuovo */
export function configureReplacement(id: string, type: string, onDone?: () => void, patch?: Partial<Item>) {
  const old = useStore.getState().project.items.find((i) => i.id === id);
  if (!old) return;
  const next = { ...switchType({ ...old, config: old.config, productId: undefined, chosen: false, model: undefined, buy: undefined }, type), ...(patch ? structuredClone(patch) : {}) };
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
  // di solito è l'ultimo arrivato; se è entrato in una base, resta selezionata la base
  const now = useStore.getState().project.items;
  const placed = now.length > project.items.length ? now.at(-1) : (now.find((i) => sel?.kind === 'item' && i.id === sel.id) ?? now.at(-1));
  if (placed) select({ kind: 'item', id: placed.id });
  track('item_placed', { type: it.type });
}
