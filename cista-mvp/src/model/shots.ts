import type { Project, Room } from './types';
import { roomPolygon, wallGeom } from './project';
import { labelPoint, pointInPolygon, polygonArea } from './geometry';

/** inquadratura del render: posizione e punto guardato in metri (x, altezza, y della pianta) */
export type Shot = { pos: [number, number, number]; target: [number, number, number]; fov: number; aspect: number; /** da dove arriva il sole (versore), per farlo entrare dalla finestra inquadrata */ sun?: [number, number, number] };

const EYE = 145; // cm: altezza della fotocamera, come un fotografo d'interni
const ASPECT = 4 / 3;

/** la stanza da fotografare: quella scelta, altrimenti la più arredata e grande */
export function bestRoom(p: Project): Room | undefined {
  const score = (r: Room) => {
    const poly = roomPolygon(p, r);
    if (poly.length < 3) return -1;
    const n = p.items.filter((i) => pointInPolygon(i, poly)).length;
    return n * 4 + polygonArea(poly) / 10000;
  };
  return [...p.rooms].sort((a, b) => score(b) - score(a))[0];
}

/** distanza dal punto `o` lungo l'angolo `a` fino al primo muro (cm), al massimo `max` */
function castWalls(segs: [number, number, number, number][], ox: number, oy: number, a: number, max = 1500) {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  let best = max;
  for (const [x1, y1, x2, y2] of segs) {
    const ex = x2 - x1;
    const ey = y2 - y1;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((x1 - ox) * ey - (y1 - oy) * ex) / den;
    const u = ((x1 - ox) * dy - (y1 - oy) * dx) / den;
    if (t > 1 && u >= 0 && u <= 1 && t < best) best = t;
  }
  return best;
}

/**
 * Foto della stanza come la scatterebbe un fotografo: da un angolo, a 1,45 m, con il grandangolo.
 * Si provano più punti e più direzioni; per ognuna si «lanciano» raggi verso i muri:
 * vince la vista profonda e libera che inquadra più mobili e almeno una finestra (la luce fa la foto),
 * senza un muro a un palmo dall'obiettivo (nelle stanze a L capita).
 */
export function roomShot(p: Project, room: Room): Shot | null {
  const poly = roomPolygon(p, room);
  if (poly.length < 3) return null;
  const c = labelPoint(poly);
  const items = p.items.filter((i) => pointInPolygon(i, poly) && i.h > 20);
  const segs: [number, number, number, number][] = p.walls.map((w) => {
    const g = wallGeom(p, w);
    // un muro si vede dalla sua faccia: lo spostiamo verso la fotocamera di metà spessore quando serve (approssimato col centro)
    return [g.a.x, g.a.y, g.b.x, g.b.y];
  });
  const windows = p.openings
    .filter((o) => o.kind.startsWith('window') || o.kind === 'sliding')
    .map((o) => {
      const w = p.walls.find((x) => x.id === o.wallId);
      if (!w) return null;
      const g = wallGeom(p, w);
      const x = g.a.x + g.dir.x * o.offset;
      const y = g.a.y + g.dir.y * o.offset;
      // normale verso fuori: dal lato opposto alla stanza
      const side = pointInPolygon({ x: x + g.n.x * (g.half + 20), y: y + g.n.y * (g.half + 20) }, poly) ? -1 : 1;
      return { x, y, nx: g.n.x * side, ny: g.n.y * side, w: o.width };
    })
    .filter((q): q is { x: number; y: number; nx: number; ny: number; w: number } => !!q);
  // punti di ripresa: gli angoli rientrati di 45 cm, più qualche punto lungo i lati
  const spots: { x: number; y: number }[] = [];
  for (let i = 0; i < poly.length; i++) {
    const v = poly[i];
    for (const k of [45, 70]) {
      const dx = c.x - v.x;
      const dy = c.y - v.y;
      const d = Math.hypot(dx, dy) || 1;
      spots.push({ x: v.x + (dx / d) * k, y: v.y + (dy / d) * k });
    }
    const n = poly[(i + 1) % poly.length];
    const mx = (v.x + n.x) / 2;
    const my = (v.y + n.y) / 2;
    const d = Math.hypot(c.x - mx, c.y - my) || 1;
    spots.push({ x: mx + ((c.x - mx) / d) * 45, y: my + ((c.y - my) / d) * 45 });
  }
  const H_FOV = 2 * Math.atan(Math.tan((56 * Math.PI) / 360) * ASPECT);
  let best: { s: number; cam: { x: number; y: number }; a: number; depth: number } | null = null;
  for (const cam of spots) {
    if (!pointInPolygon(cam, poly)) continue;
    // niente punti attaccati al muro
    let near = Infinity;
    for (let k = 0; k < 16; k++) near = Math.min(near, castWalls(segs, cam.x, cam.y, (k / 16) * Math.PI * 2));
    if (near < 30) continue;
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * Math.PI * 2;
      let sum = 0;
      let blocked = 0;
      const N = 15;
      for (let j = 0; j < N; j++) {
        const r = castWalls(segs, cam.x, cam.y, a - H_FOV / 2 + (H_FOV * j) / (N - 1));
        sum += Math.min(r, 900);
        if (r < 140) blocked++;
      }
      const depth = sum / N;
      let s = depth / 100 - blocked * 1.5;
      const inView = (q: { x: number; y: number }, half: number) => {
        let da = Math.atan2(q.y - cam.y, q.x - cam.x) - a;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) > half) return false;
        const dist = Math.hypot(q.x - cam.x, q.y - cam.y);
        return castWalls(segs, cam.x, cam.y, Math.atan2(q.y - cam.y, q.x - cam.x)) > dist - 25;
      };
      for (const it of items) if (inView(it, H_FOV * 0.45)) s += 1.6 + Math.min(1.5, (it.w * it.d) / 25000);
      let win = 0;
      for (const w of windows) if (inView(w, H_FOV * 0.5)) win++;
      s += Math.min(2, win) * 2;
      if (!best || s > best.s) best = { s, cam, a, depth };
    }
  }
  if (!best) return null;
  const look = Math.min(400, Math.max(150, best.depth * 0.8));
  const tx = best.cam.x + Math.cos(best.a) * look;
  const ty = best.cam.y + Math.sin(best.a) * look;
  // il sole entra dalla finestra più grande della stanza che si vede (o almeno della stanza), di sbieco e da 35° d'altezza:
  // disegna sul pavimento le macchie di luce che fanno «vera» una foto d'interni
  const b = best;
  const facing = (w: (typeof windows)[number]) => {
    let da = Math.atan2(w.y - b.cam.y, w.x - b.cam.x) - b.a;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    return Math.abs(da) < H_FOV * 0.6 ? 2 : 0;
  };
  const mine = windows.filter((w) => Math.min(...poly.map((v, i) => segDist(w, v, poly[(i + 1) % poly.length]))) < 40);
  const win = [...mine].sort((a, c) => facing(c) + c.w / 100 - (facing(a) + a.w / 100))[0];
  let sun: [number, number, number] | undefined;
  if (win) {
    const side = 0.55; // di sbieco: la luce attraversa la stanza in diagonale
    const ox = win.nx * Math.cos(side) - win.ny * Math.sin(side);
    const oy = win.nx * Math.sin(side) + win.ny * Math.cos(side);
    const el = (35 * Math.PI) / 180;
    sun = [ox * Math.cos(el), Math.sin(el), oy * Math.cos(el)];
  }
  return { pos: [best.cam.x / 100, EYE / 100, best.cam.y / 100], target: [tx / 100, 1.05, ty / 100], fov: 56, aspect: ASPECT, sun };
}

function segDist(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / (ex * ex + ey * ey || 1)));
  return Math.hypot(p.x - a.x - ex * t, p.y - a.y - ey * t);
}
