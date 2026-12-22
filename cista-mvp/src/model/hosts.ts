import type { Item, Project } from './types';
import { defOf } from './furniture';
import { columnX } from './runs';

/**
 * Mobili che «stanno su» o «stanno con» un altro mobile.
 * Il televisore si appoggia sul mobile TV, centrato e all'altezza del suo piano; la sedia va sotto la scrivania,
 * centrata e un po' infilata; le sedie si dispongono intorno al tavolo; il comodino si accosta al letto, allineato
 * alla testata; il tavolino si mette davanti al divano; la lampada da tavolo sul comodino.
 *
 * L'ospite ricorda a chi è agganciato (`Item.on`): quando si sposta o si ruota il mobile che lo regge, lo segue.
 */

type Slot = {
  /** posizione nel riferimento del mobile che ospita: x lungo la larghezza, y verso il fronte (+y) */
  x: number;
  y: number;
  /** rotazione rispetto al mobile che ospita */
  rot: number;
  /** quota della base (solo per chi si appoggia sopra) */
  z?: number;
  /** l'ospite può scorrere lungo la larghezza (appoggiato sopra): limiti in x */
  slide?: [number, number];
};

type Rule = { hosts: string[]; slots: (host: Item, it: Item) => Slot[] };

/** quanto la seduta si infila sotto il piano */
const tuck = (it: Item) => Math.min(it.d * 0.42, 24);
const top = (host: Item) => (host.z ?? 0) + host.h;

/** appoggiato sopra, verso il fondo del piano, centrato ma libero di scorrere */
function onTop(host: Item, it: Item, back = true): Slot[] {
  const y = back && it.d < host.d ? -host.d / 2 + it.d / 2 + 3 : 0;
  const lim = Math.max(0, host.w / 2 - it.w / 2);
  return [{ x: 0, y, rot: 0, z: top(host), slide: [-lim, lim] }];
}

/** appoggiato sulla cucina: su una colonna libera dal lavello e dai fuochi */
function onCounter(h: Item, it: Item): Slot[] {
  if (h.type !== 'kitchen-base') return onTop(h, it);
  const y = -h.d / 2 + it.d / 2 + 3;
  return columnX(h, (c) => !c.on).map((x) => ({ x, y: Math.min(y, h.d / 2 - it.d / 2), rot: 0, z: top(h) }));
}
const COUNTER = ['kitchen-base', 'kitchen-island', 'sideboard', 'trolley'];
const DESK = ['desk', 'sideboard', 'dining-table'];

const RULES: Record<string, Rule> = {
  microwave: { hosts: COUNTER, slots: onCounter },
  'coffee-machine': { hosts: COUNTER, slots: onCounter },
  computer: { hosts: DESK, slots: (h, it) => onTop(h, it) },
  laptop: { hosts: [...DESK, 'coffee-table'], slots: (h, it) => onTop(h, it, false) },
  printer: { hosts: [...DESK, 'bookcase', 'dresser'], slots: (h, it) => onTop(h, it) },
  'record-player': { hosts: ['sideboard', 'tv-unit', 'dresser', 'console'], slots: (h, it) => onTop(h, it) },
  vase: { hosts: ['dining-table', 'sideboard', 'coffee-table', 'console', 'dresser', 'side-table', 'kitchen-island', 'dining-round'], slots: (h, it) => onTop(h, it, false) },
  // la cappa si centra sopra i fuochi
  hood: { hosts: ['kitchen-base', 'cooker'], slots: (h, it) => (h.type === 'cooker' ? [0] : columnX(h, (c) => c.on === 'hob')).map((x) => ({ x, y: (it.d - h.d) / 2, rot: 0 })) },
  tv: { hosts: ['tv-unit', 'sideboard', 'dresser', 'desk'], slots: (h, it) => onTop(h, it) },
  'table-lamp': { hosts: ['nightstand', 'dresser', 'desk', 'sideboard', 'tv-unit', 'coffee-table'], slots: (h, it) => onTop(h, it, false) },
  'office-chair': { hosts: ['desk', 'dining-table'], slots: (h, it) => seats(h, it, true) },
  chair: { hosts: ['dining-table', 'desk'], slots: (h, it) => seats(h, it, h.type === 'desk') },
  stool: { hosts: ['dining-table', 'kitchen-base'], slots: (h, it) => seats(h, it, h.type !== 'dining-table') },
  'coffee-table': {
    hosts: ['sofa', 'sofa-chaise', 'sofa-bed'],
    slots: (h, it) => [{ x: 0, y: h.d / 2 + 40 + it.d / 2, rot: 0 }],
  },
  nightstand: {
    hosts: ['bed'],
    slots: (h, it) => [-1, 1].map((s) => ({ x: s * (h.w / 2 + it.w / 2 + 3), y: -h.d / 2 + it.d / 2, rot: 0 })),
  },
};

/**
 * Posti a sedere intorno a un piano: alla scrivania uno solo, davanti e al centro;
 * al tavolo uno ogni 60 cm sui due lati lunghi, più i capotavola se il tavolo è abbastanza lungo.
 */
function seats(h: Item, it: Item, frontOnly: boolean): Slot[] {
  const t = tuck(it);
  const fy = h.d / 2 + it.d / 2 - t;
  if (frontOnly) return [{ x: 0, y: fy, rot: 180 }];
  const n = Math.max(1, Math.floor(h.w / 60));
  const out: Slot[] = [];
  for (let k = 0; k < n; k++) {
    const x = -h.w / 2 + (h.w / n) * (k + 0.5);
    out.push({ x, y: fy, rot: 180 }, { x, y: -fy, rot: 0 });
  }
  if (h.w >= 140 && h.d >= 70) {
    const fx = h.w / 2 + it.d / 2 - t;
    out.push({ x: fx, y: 0, rot: 90 }, { x: -fx, y: 0, rot: 270 });
  }
  return out;
}

export const canHost = (host: Item, it: Item) => !!RULES[it.type]?.hosts.includes(host.type) && host.id !== it.id;
const ON_TOP = new Set(['tv', 'table-lamp', 'microwave', 'coffee-machine', 'computer', 'laptop', 'printer', 'record-player', 'vase']);
export const isOnTop = (it: Item) => ON_TOP.has(it.type);

const rad = (d: number) => (d * Math.PI) / 180;
const norm = (d: number) => ((Math.round(d) % 360) + 360) % 360;
/** da locale (del mobile che ospita) a mondo */
function toWorld(h: Item, x: number, y: number) {
  const c = Math.cos(rad(h.rot));
  const s = Math.sin(rad(h.rot));
  return { x: h.x + x * c - y * s, y: h.y + x * s + y * c };
}
function toLocal(h: Item, x: number, y: number) {
  const c = Math.cos(rad(h.rot));
  const s = Math.sin(rad(h.rot));
  const dx = x - h.x;
  const dy = y - h.y;
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}
const r1 = (n: number) => Math.round(n * 10) / 10;

function place(h: Item, it: Item, sl: Slot, lx?: number): Item {
  let x = sl.x;
  if (sl.slide && lx != null) {
    // centrato se ci si avvicina al centro, altrimenti dove lo lasci, sempre sopra il piano
    x = Math.abs(lx) < 12 ? 0 : Math.max(sl.slide[0], Math.min(sl.slide[1], lx));
  }
  const w = toWorld(h, x, sl.y);
  return { ...it, x: r1(w.x), y: r1(w.y), rot: norm(h.rot + sl.rot), z: sl.z ?? it.z, on: h.id };
}

/** posti già presi da altri ospiti dello stesso mobile */
function taken(p: Project, h: Item, it: Item) {
  return p.items.filter((o) => o.on === h.id && o.id !== it.id && o.type !== 'table-lamp' && o.type !== 'tv');
}

/**
 * Aggancio a un mobile ospitante mentre trascini: se il punto (x, y) cade sopra il mobile (per chi si appoggia)
 * o vicino a uno dei suoi posti, il mobile va lì, ruotato e all'altezza giusta. Altrimenti null.
 */
export function hostSnap(p: Project, it: Item, x: number, y: number): { item: Item; host: Item } | null {
  const rule = RULES[it.type];
  if (!rule) return null;
  let best: { item: Item; host: Item; d: number } | null = null;
  const reach = Math.max(35, Math.min(it.w, it.d) * 0.9);
  for (const h of p.items) {
    if (!canHost(h, it)) continue;
    const loc = toLocal(h, x, y);
    const busy = taken(p, h, it);
    for (const sl of rule.slots(h, it)) {
      if (sl.slide) {
        // sopra: il punto deve cadere entro il piano (con un po' di margine)
        if (Math.abs(loc.x) > h.w / 2 + 8 || Math.abs(loc.y) > h.d / 2 + 12) continue;
        const cand = place(h, it, sl, loc.x);
        if (!best || 0 < best.d) best = { item: cand, host: h, d: 0 };
        continue;
      }
      const d = Math.hypot(loc.x - sl.x, loc.y - sl.y);
      if (d > reach) continue;
      const cand = place(h, it, sl);
      if (busy.some((o) => Math.hypot(o.x - cand.x, o.y - cand.y) < 15)) continue;
      if (!best || d < best.d) best = { item: cand, host: h, d };
    }
  }
  return best ? { item: best.item, host: best.host } : null;
}

/**
 * Dove mettere un mobile appena aggiunto, se c'è chi lo può ospitare: il mobile selezionato se va bene,
 * altrimenti il primo con un posto libero (nella stessa stanza se possibile).
 */
export function autoHost(p: Project, it: Item, prefer?: string): Item | null {
  const rule = RULES[it.type];
  if (!rule) return null;
  const hosts = p.items.filter((h) => canHost(h, it));
  hosts.sort((a, b) => (b.id === prefer ? 1 : 0) - (a.id === prefer ? 1 : 0));
  for (const h of hosts) {
    // chi sta sopra: solo se sopra c'è ancora posto
    if (isOnTop(it) && p.items.some((o) => o.on === h.id && o.type === it.type)) continue;
    const busy = taken(p, h, it);
    for (const sl of rule.slots(h, it)) {
      const cand = place(h, it, sl, 0);
      if (busy.some((o) => Math.hypot(o.x - cand.x, o.y - cand.y) < 15)) continue;
      return cand;
    }
  }
  return null;
}

/**
 * Il mobile `prev` è diventato `next` (spostato o ruotato): chi gli è agganciato lo segue,
 * mantenendo la stessa posizione relativa. Se cambia l'altezza del piano, chi sta sopra si adegua.
 */
export function carryGuests(p: Project, prev: Item, next: Item): Project {
  if (!p.items.some((o) => o.on === prev.id)) return p;
  const dz = (next.z ?? 0) + next.h - ((prev.z ?? 0) + prev.h);
  const dr = next.rot - prev.rot;
  return {
    ...p,
    items: p.items.map((o) => {
      if (o.on !== prev.id) return o;
      const l = toLocal(prev, o.x, o.y);
      const w = toWorld(next, l.x, l.y);
      return { ...o, x: r1(w.x), y: r1(w.y), rot: norm(o.rot + dr), z: isOnTop(o) ? (o.z ?? 0) + dz : o.z };
    }),
  };
}

/** sganciato: chi stava sopra torna alla sua quota di partenza */
export function detach(it: Item): Item {
  if (!it.on) return it;
  const { on: _, ...rest } = it;
  return isOnTop(it) ? { ...rest, z: defOf(it.type).z } : rest;
}

/** eliminato un mobile: i suoi ospiti restano dove sono, sganciati */
export function releaseGuests(p: Project, hostId: string): Project {
  if (!p.items.some((o) => o.on === hostId)) return p;
  return { ...p, items: p.items.map((o) => (o.on === hostId ? detach(o) : o)) };
}

/**
 * Progetti già fatti (e la demo): chi sta già al suo posto viene agganciato, senza spostarlo.
 * La TV sopra il mobile TV, le sedie vicino a un posto del tavolo, il comodino accanto al letto.
 */
export function linkGuests(p: Project): Project {
  let changed = false;
  const items = p.items.map((it) => {
    const rule = RULES[it.type];
    if (!rule || it.on) return it;
    for (const h of p.items) {
      if (!canHost(h, it)) continue;
      const loc = toLocal(h, it.x, it.y);
      for (const sl of rule.slots(h, it)) {
        const near = sl.slide ? Math.abs(loc.x) <= h.w / 2 && Math.abs(loc.y) <= h.d / 2 : Math.hypot(loc.x - sl.x, loc.y - sl.y) < 30;
        if (!near) continue;
        changed = true;
        return sl.slide ? { ...it, on: h.id, z: sl.z } : { ...it, on: h.id };
      }
    }
    return it;
  });
  return changed ? { ...p, items } : p;
}
