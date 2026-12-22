import { suggestionsFor } from '../data/roomTypes';
import { addItemFree } from './edit';
import { labelPoint } from './geometry';
import { autoHost } from './hosts';
import { autoAttach, insertInto, isRun, canInsert } from './runs';
import { roomAt, roomPolygon } from './project';
import { usageIssues } from './usage';
import type { Item, Project, Room, Vec } from './types';
import type { Sel } from './store';

/** posare un mobile appena configurato: in quale stanza e in che punto */

const areaOf = (poly: Vec[]) => Math.abs(poly.reduce((s, q, i) => s + q.x * poly[(i + 1) % poly.length].y - poly[(i + 1) % poly.length].x * q.y, 0)) / 2;

/** la stanza selezionata o quella del mobile selezionato; altrimenti quella adatta al mobile, altrimenti la più grande */
export function dropRoom(p: Project, sel: Sel, type: string): Room | undefined {
  if (sel?.kind === 'room') {
    const r = p.rooms.find((x) => x.id === sel.id);
    if (r) return r;
  }
  if (sel?.kind === 'item') {
    const it = p.items.find((i) => i.id === sel.id);
    const r = it && roomAt(p, it);
    if (r) return r;
  }
  const by = [...p.rooms].sort((a, b) => areaOf(roomPolygon(p, b)) - areaOf(roomPolygon(p, a)));
  return by.find((r) => suggestionsFor(r.name).includes(type)) ?? by[0];
}

/**
 * Mette il mobile nella stanza: se c'è un mobile che lo può ospitare (la TV e il mobile TV, la sedia e il tavolo…)
 * va lì, preferendo quello selezionato; altrimenti cerca un posto libero contro un muro. È sempre l'ultimo della lista.
 */
export function placeItem(p: Project, it: Item, room: Room | undefined, sel: Sel): Project {
  const poly = room ? roomPolygon(p, room) : [];
  const at = room ? labelPoint(poly) : { x: 300, y: 300 };
  const base = { ...it, x: at.x, y: at.y };
  const prefer = sel?.kind === 'item' ? sel.id : undefined;
  // un ospite nella stanza scelta, non altrove (a meno che non sia proprio il mobile selezionato)
  const near = room && !prefer ? { ...p, items: p.items.filter((i) => roomAt(p, i)?.id === room.id) } : p;
  if (isRun(it.type)) {
    const q = autoAttach(p, base, room, prefer);
    if (q) return q;
  }
  // con una base della cucina selezionata, la lavatrice va nel bancone
  const counter = prefer ? p.items.find((i) => i.id === prefer) : undefined;
  if (counter && canInsert(it.type) && counter.type === 'kitchen-base' && (!room || roomAt(p, counter)?.id === room.id)) {
    const q = insertInto(p, base, counter);
    if (q) return q;
  }
  const hosted = autoHost(near, base, prefer);
  if (hosted) return { ...p, items: [...p.items, hosted] };
  // tra i punti liberi, quello che lascia usare meglio sia il mobile nuovo sia quelli già in casa
  const bother = (q: Project) => usageIssues(q).reduce((a, i) => a + (i.level === 'no' ? 10 : 1), 0);
  const now = bother(p);
  return addItemFree(p, base, poly, (q) => Math.max(0, bother(q) - now));
}
