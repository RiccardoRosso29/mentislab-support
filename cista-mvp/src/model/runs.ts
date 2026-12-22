import { collisions, deleteSel } from './edit';
import { defOf } from './furniture';
import { carryGuests } from './hosts';
import { nearestWall, roomAt, roomPolygon, wallGeom } from './project';
import { add, mul, uid, v } from './geometry';
import type { CabCell, CabColumn, FurnitureConfig, Item, Project, Room, Vec } from './types';

/**
 * File di moduli (cucina): basi, colonne e pensili si uniscono per i capi, girano negli angoli con il modulo ad
 * angolo e accolgono gli elettrodomestici. Un «capo» è un fianco libero: dove comincia, da che parte continua la fila
 * e come sta girato il modulo che ci si attacca.
 */
type Class = 'floor' | 'wall';
const CLASS: Record<string, Class> = { 'kitchen-base': 'floor', 'kitchen-corner': 'floor', 'kitchen-tall': 'floor', 'kitchen-wall': 'wall', 'kitchen-wall-corner': 'wall' };
export const runClass = (type: string): Class | undefined => CLASS[type];
export const isRun = (type: string) => type in CLASS;
export const isCorner = (type: string) => type === 'kitchen-corner' || type === 'kitchen-wall-corner';
/** quanto può essere lungo un braccio del modulo ad angolo, lungo il muro */
const LEG: Record<Class, { min: number; max: number; def: number }> = { floor: { min: 75, max: 125, def: 90 }, wall: { min: 52, max: 125, def: 62 } };
export const DEPTH: Record<Class, number> = { floor: 60, wall: 35 };
export const legDepth = (it: Pick<Item, 'type' | 'params'>) => it.params?.leg ?? DEPTH[CLASS[it.type] ?? 'floor'];

export type Side = 'l' | 'r';
type Port = { side: Side; /** spigolo contro il muro */ at: Vec; /** verso in cui continua la fila */ dir: Vec; /** rotazione del vicino */ rot: number };

const norm = (d: number) => ((Math.round(d * 10) / 10) % 360 + 360) % 360;
const r1 = (n: number) => Math.round(n * 10) / 10;
const axes = (rot: number) => {
  const a = (rot * Math.PI) / 180;
  const c = Math.round(Math.cos(a) * 1e9) / 1e9;
  const s = Math.round(Math.sin(a) * 1e9) / 1e9;
  return { x: v(c, s), y: v(-s, c) };
};
const at = (it: Pick<Item, 'x' | 'y' | 'rot'>, lx: number, ly: number): Vec => {
  const { x, y } = axes(it.rot);
  return add(add(v(it.x, it.y), mul(x, lx)), mul(y, ly));
};
const local = (it: Pick<Item, 'x' | 'y' | 'rot'>, p: Vec): Vec => {
  const { x, y } = axes(it.rot);
  const d = v(p.x - it.x, p.y - it.y);
  return v(d.x * x.x + d.y * x.y, d.x * y.x + d.y * y.y);
};
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;

/** i due capi di un modulo; nell'angolo «r» continua lungo il primo muro e «l» lungo l'altro */
export function portsOf(it: Item): Port[] {
  const { x, y } = axes(it.rot);
  const right: Port = { side: 'r', at: at(it, it.w / 2, -it.d / 2), dir: x, rot: it.rot };
  if (isCorner(it.type)) return [right, { side: 'l', at: at(it, -it.w / 2, it.d / 2), dir: y, rot: norm(it.rot - 90) }];
  return [right, { side: 'l', at: at(it, -it.w / 2, -it.d / 2), dir: mul(x, -1), rot: it.rot }];
}

const band = (a: Item, b: Item) => Math.min((a.z ?? 0) + a.h, (b.z ?? 0) + b.h) - Math.max(a.z ?? 0, b.z ?? 0) > 5;
const joins = (a: Port, b: Port, tol: number) => Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) < tol && dot(a.dir, b.dir) < -0.99;

/** chi è attaccato a quel capo */
export function neighbourAt(items: Item[], it: Item, side: Side): { item: Item; side: Side } | undefined {
  const p = portsOf(it).find((q) => q.side === side)!;
  for (const o of items) {
    if (o.id === it.id || CLASS[o.type] !== CLASS[it.type] || !band(o, it)) continue;
    const q = portsOf(o).find((k) => joins(p, k, 2.5));
    if (q) return { item: o, side: q.side };
  }
  return undefined;
}
export const freeSides = (items: Item[], it: Item): Side[] => (['r', 'l'] as Side[]).filter((s) => !neighbourAt(items, it, s));

/** tutta la fila: i moduli collegati a questo, di fianco o girando l'angolo */
export function runOf(items: Item[], it: Item): Item[] {
  const out = [it];
  for (const q of out) for (const s of ['l', 'r'] as Side[]) {
    const n = neighbourAt(items, q, s)?.item;
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

const cache = new WeakMap<Item[], Item[]>();
const drawn = new WeakMap<Item, Map<string, Item>>();
/** i mobili pronti da disegnare: ai moduli uniti si dice da che lato (niente sporgenze del piano né zoccoli interrotti) */
export function linked(items: Item[]): Item[] {
  const hit = cache.get(items);
  if (hit) return hit;
  const out = items.map((it) => {
    if (!isRun(it.type)) return it;
    const l = !!neighbourAt(items, it, 'l');
    const r = !!neighbourAt(items, it, 'r');
    if (!l && !r) return it;
    // lo stesso oggetto finché il modulo e i suoi lati non cambiano: il 3D non lo ricostruisce
    const m = drawn.get(it) ?? new Map<string, Item>();
    drawn.set(it, m);
    const k = `${l}${r}`;
    if (!m.has(k)) m.set(k, { ...it, link: { l, r } });
    return m.get(k)!;
  });
  cache.set(items, out);
  return out;
}

/** il modulo messo a quel capo, con la schiena sullo stesso muro */
function put(port: Pick<Port, 'at' | 'dir' | 'rot'>, it: Item): Item {
  const { y } = axes(port.rot);
  const c = add(add(port.at, mul(port.dir, it.w / 2)), mul(y, it.d / 2));
  return { ...it, x: r1(c.x), y: r1(c.y), rot: norm(port.rot) };
}

/** un angolo vero della stanza, con due muri: `x` e `y` sono i versi dei due bracci del modulo ad angolo */
type Nook = { at: Vec; x: Vec; y: Vec; rot: number };
export function nooks(p: Project): Nook[] {
  const out: Nook[] = [];
  const walled = (a: Vec, d: Vec) => {
    const q = add(a, mul(d, 30));
    const n = nearestWall(p, q, 60);
    return !!n && n.s >= -1 && n.s <= n.g.length + 1 && Math.abs(Math.abs((q.x - n.g.a.x) * n.g.n.x + (q.y - n.g.a.y) * n.g.n.y) - n.g.half) < 4;
  };
  for (const r of p.rooms) {
    const poly = roomPolygon(p, r);
    const n = poly.length;
    if (n < 3) continue;
    poly.forEach((a, i) => {
      const unit = (b: Vec) => {
        const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return v((b.x - a.x) / L, (b.y - a.y) / L);
      };
      const e1 = unit(poly[(i + 1) % n]);
      const e2 = unit(poly[(i + n - 1) % n]);
      if (Math.abs(dot(e1, e2)) > 0.05) return;
      const [x, y] = -e1.y * e2.x + e1.x * e2.y > 0 ? [e1, e2] : [e2, e1];
      // solo gli angoli interni: tra i due bracci dev'esserci la stanza
      if (roomAt(p, add(a, add(mul(x, 20), mul(y, 20))))?.id !== r.id || !walled(a, x) || !walled(a, y)) return;
      out.push({ at: a, x, y, rot: norm((Math.atan2(x.y, x.x) * 180) / Math.PI) });
    });
  }
  return out;
}
function cornerIn(k: Nook, base: Item, w: number, d: number): Item {
  const c = add(add(k.at, mul(k.x, w / 2)), mul(k.y, d / 2));
  return { ...base, x: r1(c.x), y: r1(c.y), rot: k.rot, w: r1(w), d: r1(d) };
}

const FINISH: (keyof FurnitureConfig)[] = ['body', 'front', 'detail', 'top', 'doorStyle', 'handle', 'legs', 'legH', 'topOver'];
/** lo stesso aspetto della cucina a cui si aggiunge: ante, piano, maniglie, stile e (tra moduli uguali) altezza e profondità */
export function matchFinish(it: Item, like: Item, look = true): Item {
  const config: FurnitureConfig = { ...it.config };
  if (look) for (const k of FINISH) {
    delete config[k];
    if (like.config?.[k] !== undefined) Object.assign(config, { [k]: like.config[k] });
  }
  const base = (t: string) => t === 'kitchen-base' || t === 'kitchen-corner';
  const twin = (base(it.type) && base(like.type)) || (it.type !== 'kitchen-tall' && like.type !== 'kitchen-tall' && CLASS[it.type] === CLASS[like.type]);
  const depth = isCorner(like.type) ? legDepth(like) : like.d;
  const same = CLASS[it.type] === CLASS[like.type];
  return {
    ...it,
    ...(look ? { style: like.style, color: like.color } : {}),
    config,
    ...(twin ? { h: like.h, z: like.z } : {}),
    ...(same ? (isCorner(it.type) ? { params: { ...it.params, leg: depth } } : { d: depth }) : {}),
  };
}

const cornerOf = (cls: Class, like: Item): Item => {
  const type = cls === 'floor' ? 'kitchen-corner' : 'kitchen-wall-corner';
  const d = defOf(type);
  const raw: Item = { id: uid('i'), type, x: 0, y: 0, rot: 0, w: d.w, d: d.d, h: d.h, z: d.z, config: d.config && structuredClone(d.config) };
  return matchFinish(raw, like);
};
const clear = (p: Project, ...its: Item[]) => {
  const bad = collisions(p);
  return its.every((i) => !bad.has(i.id));
};
const overWindow = (p: Project, it: Item) =>
  p.openings.some((o) => {
    const w = p.walls.find((k) => k.id === o.wallId);
    if (!w || o.sill >= (it.z ?? 0) + it.h || o.sill + o.height <= (it.z ?? 0)) return false;
    const g = wallGeom(p, w);
    const q = local(it, add(g.a, mul(g.dir, o.offset)));
    return Math.abs(q.x) < (it.w + o.width) / 2 - 2 && q.y < 0 && q.y > -it.d / 2 - 45 && Math.abs(dot(g.dir, axes(it.rot).x)) > 0.9;
  });

/** scosta indietro una fila di `by` cm; se comincia con un angolo, è il suo braccio ad accorciarsi */
function slideLine(p: Project, line: Item[], dir: Vec, by: number, minLeg: number): Project | null {
  if (line.some((i) => i.fixed)) return null;
  const moved: [Item, Item][] = [];
  for (const i of line) {
    const back = { ...i, x: r1(i.x - dir.x * by), y: r1(i.y - dir.y * by) };
    if (!isCorner(i.type) || line.length === 1) {
      if (isCorner(i.type)) return null;
      moved.push([i, back]);
      continue;
    }
    const along = Math.abs(dot(axes(i.rot).x, dir)) > 0.9 ? 'w' : 'd';
    if (i[along] - by < minLeg) return null;
    moved.push([i, { ...i, [along]: r1(i[along] - by), x: r1(i.x - (dir.x * by) / 2), y: r1(i.y - (dir.y * by) / 2) }]);
  }
  let q = p;
  for (const [a, b] of moved) q = carryGuests({ ...q, items: q.items.map((i) => (i.id === a.id ? b : i)) }, a, b);
  return clear(q, ...moved.map(([, b]) => b)) ? q : null;
}

export type Extended = { ok: true; p: Project; id: string; side: Side; turned?: boolean } | { ok: false; why: string };

/**
 * Attacca un modulo a un capo della fila. Se il muro finisce prima, gira l'angolo: mette da sé il modulo ad angolo
 * (o ci trasforma l'ultimo modulo semplice, o scosta la fila di pochi centimetri) e prosegue sull'altro muro.
 */
export function extendRun(p: Project, hostId: string, side: Side, draft: Item, look = true): Extended {
  const host = p.items.find((i) => i.id === hostId);
  if (!host) return { ok: false, why: 'Il modulo non c’è più.' };
  const port = portsOf(host).find((q) => q.side === side)!;
  const cls = CLASS[draft.type];
  if (neighbourAt(p.items, host, side)) return { ok: false, why: 'Da questo lato c’è già un modulo.' };
  const it = matchFinish({ ...draft, id: draft.id || uid('i') }, host, look);
  const other = (s: Side): Side => (s === 'l' ? 'r' : 'l');
  const nook = nooks(p).find((k) => {
    const d = v(k.at.x - port.at.x, k.at.y - port.at.y);
    const along = dot(d, port.dir);
    return along > -2 && along < 420 && Math.abs(d.x * port.dir.y - d.y * port.dir.x) < 6 && (dot(k.x, port.dir) < -0.99 || dot(k.y, port.dir) < -0.99);
  });
  const gap = nook ? Math.max(0, dot(v(nook.at.x - port.at.x, nook.at.y - port.at.y), port.dir)) : Infinity;
  const L = LEG[cls];

  if (!isCorner(it.type) && gap >= it.w - 0.5) {
    // se dopo questo modulo non resterebbe posto per girare, si gira già adesso
    const rest = gap - it.w;
    const now = nook && rest > 1 && rest < L.min && gap >= L.min && gap <= L.max;
    const placed = put(port, it);
    const q = { ...p, items: [...p.items, placed] };
    if (!now && clear(q, placed)) return cls === 'wall' && overWindow(p, placed) ? { ok: false, why: 'Qui c’è una finestra.' } : { ok: true, p: q, id: placed.id, side };
    if (!nook) return { ok: false, why: `Da questo lato non c’è posto per ${Math.round(it.w)} cm.` };
  }
  if (!nook) return { ok: false, why: isCorner(it.type) ? 'Da questo lato non c’è un angolo tra due muri.' : `Da questo lato non c’è posto per ${Math.round(it.w)} cm.` };

  const lonely = !isCorner(host.type) && host.type !== 'kitchen-tall' && plain(host) && !neighbourAt(p.items, host, other(side));
  /** `moved`: ultimi moduli della fila che passano dall'altra parte dell'angolo */
  const tries: { p: Project; gap: number; moved: Item[] }[] = [];
  if (gap >= L.min && gap <= L.max) tries.push({ p, gap, moved: [] });
  if (gap < L.min) {
    // un modulo semplice da solo diventa lui l'angolo
    if (lonely && host.w + gap >= L.min && host.w + gap <= L.max && !isCorner(it.type)) tries.push({ p: { ...p, items: p.items.filter((i) => i.id !== host.id) }, gap: host.w + gap, moved: [] });
    // altrimenti la fila si scosta quanto basta, o i suoi ultimi moduli girano l'angolo
    const line = [host];
    for (let n = neighbourAt(p.items, host, other(side)); n && line.length < 40; n = isCorner(n.item.type) ? undefined : neighbourAt(p.items, n.item, other(side))) line.push(n.item);
    let g = gap;
    for (let k = 0; k <= 2 && k < line.length && g <= L.max; k++) {
      const moved = line.slice(0, k);
      if (moved.some((i) => i.fixed || isCorner(i.type))) break;
      const gone = new Set(moved.map((i) => i.id));
      const base = { ...p, items: p.items.filter((i) => !gone.has(i.id)) };
      for (const want of [L.def, L.min]) {
        const q = want > g ? slideLine(base, line.slice(k), port.dir, want - g, L.min) : base;
        if (q) tries.push({ p: q, gap: Math.max(g, want), moved });
      }
      g += line[k].w;
    }
  }
  for (const t of tries)
    for (const leg of [L.def, L.min]) {
      const onX = dot(nook.x, port.dir) < -0.99;
      const c0 = cornerOf(cls, host);
      const turn = cornerIn(nook, isCorner(it.type) ? { ...c0, id: it.id } : c0, onX ? t.gap : leg, onX ? leg : t.gap);
      const q = { ...t.p, items: [...t.p.items, turn] };
      if (!clear(q, turn) || (cls === 'wall' && overWindow(p, turn))) continue;
      const out: Side = onX ? 'l' : 'r';
      if (isCorner(it.type)) return { ok: true, p: q, id: turn.id, side: out, turned: true };
      let q2 = q;
      let tail = turn;
      const placed: Item[] = [];
      for (const m of [...t.moved].reverse().concat(it)) {
        tail = put(portsOf(tail).find((k) => k.side === out)!, m);
        placed.push(tail);
        // chi era appoggiato sopra segue il suo modulo
        const old = p.items.find((i) => i.id === m.id);
        q2 = { ...q2, items: [...q2.items, tail] };
        if (old) q2 = carryGuests(q2, old, tail);
      }
      if (!clear(q2, ...placed) || (cls === 'wall' && placed.some((i) => overWindow(p, i)))) continue;
      return { ok: true, p: q2, id: tail.id, side: out, turned: true };
    }
  if (gap > L.max && isCorner(it.type)) return { ok: false, why: `L’angolo è a ${Math.round(gap)} cm: prima aggiungi un altro modulo.` };
  return { ok: false, why: gap < L.min ? `Mancano solo ${Math.round(gap)} cm all’angolo: per girare ne servono ${L.min}.` : 'Dietro l’angolo non c’è posto: c’è una porta o un altro mobile.' };
}

/** cm liberi tra la fine della fila e il muro, se sono pochi abbastanza da chiuderli allargando l'ultimo modulo */
export function fillGap(p: Project, it: Item, side: Side): number {
  if (isCorner(it.type) || neighbourAt(p.items, it, side)) return 0;
  const port = portsOf(it).find((q) => q.side === side)!;
  for (const k of nooks(p)) {
    const d = v(k.at.x - port.at.x, k.at.y - port.at.y);
    const along = dot(d, port.dir);
    if (along > 1 && along <= 30 && Math.abs(d.x * port.dir.y - d.y * port.dir.x) < 6) return r1(along);
  }
  return 0;
}
export function fillToWall(p: Project, id: string, side: Side): Project {
  const it = p.items.find((i) => i.id === id);
  const by = it ? fillGap(p, it, side) : 0;
  if (!it || !by) return p;
  const { dir } = portsOf(it).find((q) => q.side === side)!;
  return { ...p, items: p.items.map((i) => (i.id === id ? { ...i, w: r1(i.w + by), x: r1(i.x + (dir.x * by) / 2), y: r1(i.y + (dir.y * by) / 2) } : i)) };
}

/** i pensili sopra una fila di basi: stesse larghezze, cappa sopra i fuochi, niente davanti alle finestre */
export function wallRunAbove(p: Project, id: string): { p: Project; added: number } {
  const it = p.items.find((i) => i.id === id);
  if (!it || CLASS[it.type] !== 'floor') return { p, added: 0 };
  let q = p;
  let added = 0;
  for (const b of runOf(p.items, it)) {
    if (b.type === 'kitchen-tall') continue;
    const corner = isCorner(b.type);
    const def = defOf(corner ? 'kitchen-wall-corner' : 'kitchen-wall');
    const cols = b.config?.modules ?? [];
    const raw: Item = { id: uid('i'), type: def.type, x: 0, y: 0, rot: b.rot, w: b.w, d: corner ? b.d : def.d, h: def.h, z: def.z, config: { modules: corner ? def.config!.modules : cols.map((c) => ({ w: c.w, cells: (c.on === 'hob' ? [{ k: 'door', h: 5, n: 1 }, { k: 'hood', h: 1 }] : [{ k: 'door', h: 1, n: 1 }]) as CabCell[] })) } };
    const m = matchFinish(raw, b);
    const up = corner ? { ...m, x: b.x, y: b.y } : { ...m, ...at(b, 0, -b.d / 2 + m.d / 2) };
    const next = { ...q, items: [...q.items, up] };
    if (!clear(next, up) || overWindow(p, up)) continue;
    q = next;
    added++;
  }
  return { p: q, added };
}

/** modulo senza lavello, fuochi o elettrodomestici: può diventare un angolo senza perdere niente */
const plain = (it: Item) => (it.config?.modules ?? []).length <= 1 && (it.config?.modules ?? []).every((c) => !c.on && c.cells.every((k) => ['door', 'open', 'drawers', 'glass', 'flap'].includes(k.k)));

/** com'era prima di diventare un angolo da solo */
export const unturn = (it: Item): Item => {
  if (!it.turned) return it;
  const { turned, params: _p, ...rest } = it;
  return { ...rest, ...turned };
};

/**
 * Aggancio mentre si trascina: ai capi liberi degli altri moduli (già girato dal verso giusto) e, per l'angolo, agli
 * angoli della stanza. Un modulo semplice lasciato nell'angolo tra due file diventa lui il modulo ad angolo.
 */
export function snapRun(p: Project, it0: Item, x: number, y: number): { item: Item; to: string[] } | null {
  const cls = CLASS[it0.type];
  if (!cls) return null;
  const it = unturn(it0);
  const others = p.items.filter((o) => o.id !== it.id && CLASS[o.type] === cls && band(o, it));
  const L = LEG[cls];
  const legs = (k: Nook) => {
    // quanto manca, lungo ognuno dei due muri, al primo modulo rivolto verso l'angolo
    const reach = (dir: Vec) => {
      let best: { g: number; id: string } | null = null;
      for (const o of others)
        for (const q of portsOf(o)) {
          const d = v(q.at.x - k.at.x, q.at.y - k.at.y);
          const g = dot(d, dir);
          if (dot(q.dir, dir) > -0.99 || Math.abs(d.x * dir.y - d.y * dir.x) > 6 || g < L.min || g > L.max) continue;
          if (!best || g < best.g) best = { g, id: o.id };
        }
      return best as { g: number; id: string } | null;
    };
    return { x: reach(k.x), y: reach(k.y) };
  };
  const near = nooks(p)
    .map((k) => {
      const c = add(k.at, mul(add(k.x, k.y), 40));
      return { k, d: Math.hypot(c.x - x, c.y - y) };
    })
    .filter((q) => q.d < 48)
    .sort((a, b) => a.d - b.d)[0]?.k;
  if (near) {
    const g = legs(near);
    const to = [g.x?.id, g.y?.id].filter((s): s is string => !!s);
    if (isCorner(it.type)) return { item: cornerIn(near, it, g.x?.g ?? it.w, g.y?.g ?? it.d), to };
    if (it.type !== 'kitchen-tall' && g.x && g.y && plain(it)) {
      const c = cornerOf(cls, it);
      return { item: { ...cornerIn(near, { ...c, id: it.id }, g.x.g, g.y.g), turned: { type: it.type, w: it.w, d: it.d, config: it.config } }, to };
    }
  }
  let best: { item: Item; to: string[]; d: number } | null = null;
  for (const o of others)
    for (const side of freeSides(p.items.filter((i) => i.id !== it.id), o)) {
      const q = portsOf(o).find((k) => k.side === side)!;
      const cands = isCorner(it.type) ? [] : [put(q, it)];
      for (const c of cands) {
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < 24 && (!best || d < best.d)) best = { item: c, to: [o.id], d };
      }
    }
  return best && { item: best.item, to: best.to };
}

/** un modulo nuovo va da solo in coda alla cucina della stanza, se c'è: prima dal modulo scelto, poi dai capi liberi */
export function autoAttach(p: Project, it: Item, room: Room | undefined, prefer?: string): Project | null {
  const cls = CLASS[it.type];
  if (!cls) return null;
  const mates = p.items.filter((o) => CLASS[o.type] === cls && (o.id === prefer || (room && roomAt(p, o)?.id === room.id)));
  mates.sort((a, b) => (b.id === prefer ? 1 : 0) - (a.id === prefer ? 1 : 0));
  for (const m of mates)
    for (const s of freeSides(p.items, m)) {
      const r = extendRun(p, m.id, s, it, false);
      // il nuovo mobile è sempre l'ultimo della lista
      if (r.ok) return { ...r.p, items: [...r.p.items.filter((i) => i.id !== r.id), r.p.items.find((i) => i.id === r.id)!] };
    }
  // i primi pensili vanno sopra le basi, la cappa sopra i fuochi
  if (cls === 'wall' && !mates.length) {
    const hob = (o: Item) => !!o.config?.modules?.some((c) => c.on === 'hob');
    const hood = !!it.config?.modules?.some((c) => c.cells.some((k) => k.k === 'hood'));
    const bases = p.items.filter((o) => (isCorner(it.type) ? o.type === 'kitchen-corner' : o.type === 'kitchen-base') && (o.id === prefer || (room && roomAt(p, o)?.id === room.id)));
    const rank = (o: Item) => (hood && hob(o) ? 2 : 0) + (o.id === prefer ? 1 : 0);
    for (const b of bases.sort((a, c) => rank(c) - rank(a))) {
      const lx = hood && hob(b) ? columnX(b, (c) => c.on === 'hob')[0] : isCorner(it.type) ? 0 : (it.w - b.w) / 2;
      const q = at(b, lx, isCorner(it.type) ? 0 : (it.d - b.d) / 2);
      const c = isCorner(it.type) ? { ...it, x: b.x, y: b.y, rot: b.rot, w: b.w, d: b.d } : { ...it, x: r1(q.x), y: r1(q.y), rot: b.rot };
      const n = { ...p, items: [...p.items, c] };
      if (clear(n, c) && !overWindow(p, c)) return n;
    }
  }
  if (isCorner(it.type)) {
    for (const k of nooks(p)) {
      if (room && roomAt(p, add(k.at, add(mul(k.x, 25), mul(k.y, 25))))?.id !== room.id) continue;
      const c = cornerIn(k, it, it.w, it.d);
      const q = { ...p, items: [...p.items, c] };
      if (clear(q, c)) return q;
    }
  }
  return null;
}

/** lo stesso aspetto per tutta la cucina della stanza; le basi unite prendono anche la stessa altezza */
export function finishAll(p: Project, like: Item): Project {
  const room = roomAt(p, like)?.id;
  const run = new Set(runOf(p.items, like).map((i) => i.id));
  return {
    ...p,
    items: p.items.map((o) => {
      if (o.id === like.id || o.productId || !(run.has(o.id) || ((isRun(o.type) || o.type === 'kitchen-island') && roomAt(p, o)?.id === room))) return o;
      const m = matchFinish(o, like);
      return { ...m, d: o.d, z: o.z, h: run.has(o.id) ? m.h : o.h, params: o.params };
    }),
  };
}

/** dove cade il centro delle colonne che rispondono alla domanda (es. quella con i fuochi) */
export function columnX(it: Item, ok: (c: CabColumn) => boolean): number[] {
  const cols = it.config?.modules ?? [];
  const tot = cols.reduce((a, c) => a + c.w, 0) || 1;
  const out: number[] = [];
  let x0 = -it.w / 2;
  for (const c of cols) {
    const w = (it.w * c.w) / tot;
    if (ok(c)) out.push(x0 + w / 2);
    x0 += w;
  }
  return out;
}

// ---- elettrodomestici nel bancone ----

const INSERT: Record<string, CabCell['k']> = { 'washing-machine': 'washer', dryer: 'dryer' };
export const canInsert = (type: string) => type in INSERT;
/** la colonna del bancone sotto quel punto, se è libera e abbastanza larga per l'elettrodomestico */
export function slotUnder(p: Project, it: Item, x: number, y: number): { host: Item; col: number; at: Vec } | null {
  if (!canInsert(it.type)) return null;
  for (const h of p.items) {
    if (h.type !== 'kitchen-base' || h.fixed || h.h < 82) continue;
    const q = local(h, v(x, y));
    if (Math.abs(q.x) > h.w / 2 || Math.abs(q.y) > h.d / 2 + 8) continue;
    const cols = h.config?.modules ?? [];
    const tot = cols.reduce((a, c) => a + c.w, 0) || 1;
    let x0 = -h.w / 2;
    for (let i = 0; i < cols.length; i++) {
      const w = (h.w * cols[i].w) / tot;
      if (q.x <= x0 + w + 0.01 && w >= 57 && !cols[i].on) return { host: h, col: i, at: at(h, x0 + w / 2, (it.d - h.d) / 2 + 5) };
      x0 += w;
    }
  }
  return null;
}
/** lasciato sul bancone, l'elettrodomestico ci entra: la colonna diventa il suo vano, a filo sotto il piano */
export function dropInto(p: Project, id: string): { p: Project; host: string } | null {
  const it = p.items.find((i) => i.id === id);
  const s = it && !it.productId && slotUnder(p, it, it.x, it.y);
  if (!it || !s) return null;
  const modules = s.host.config!.modules!.map((c, i) => (i === s.col ? { w: c.w, cells: [{ k: INSERT[it.type], h: 1 }] } : c));
  const q = deleteSel(p, { kind: 'item', id });
  // il bancone va in fondo alla lista: è lui «l'ultimo mobile messo»
  const host = { ...s.host, label: undefined, config: { ...s.host.config, modules } };
  return { p: { ...q, items: [...q.items.filter((i) => i.id !== host.id), host] }, host: host.id };
}
/** mette l'elettrodomestico nella prima colonna che lo può accogliere */
export function insertInto(p: Project, it: Item, host: Item): Project | null {
  const tot = (host.config?.modules ?? []).reduce((a, c) => a + c.w, 0) || 1;
  let x0 = -host.w / 2;
  for (const c of host.config?.modules ?? []) {
    const w = (host.w * c.w) / tot;
    const q = at(host, x0 + w / 2, 0);
    x0 += w;
    if (c.cells.some((k) => !['door', 'open', 'gap'].includes(k.k))) continue;
    const r = dropInto({ ...p, items: [...p.items, { ...it, x: q.x, y: q.y }] }, it.id);
    if (r) return r.p;
  }
  return null;
}
