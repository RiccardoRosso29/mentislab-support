import type { Project, Room, Wall, WallFace } from './types';
import { roomAt, wallGeom } from './project';

/** tratto di una faccia di muro: da s0 a s1 (cm dall'inizio del muro), con la stanza su cui dà */
export type FaceSpan = { s0: number; s1: number; room?: Room };

const STEP = 3;

/**
 * Le stanze lungo una faccia del muro (1 = verso la normale sinistra a→b).
 * Un muro lungo può dare su più stanze dallo stesso lato: ogni tratto ha la sua.
 */
export function faceSpans(p: Project, w: Wall, side: 1 | -1): FaceSpan[] {
  const g = wallGeom(p, w);
  if (g.length < 1) return [];
  const off = (g.half + 4) * side;
  const at = (s: number) => roomAt(p, { x: g.a.x + g.dir.x * s + g.n.x * off, y: g.a.y + g.dir.y * s + g.n.y * off });
  const n = Math.max(1, Math.ceil(g.length / STEP));
  const out: FaceSpan[] = [];
  for (let i = 0; i < n; i++) {
    const s0 = (g.length * i) / n;
    const s1 = (g.length * (i + 1)) / n;
    const r = at((s0 + s1) / 2);
    const last = out[out.length - 1];
    if (last && last.room?.id === r?.id) last.s1 = s1;
    else out.push({ s0, s1, room: r });
  }
  // tratti senza stanza piccolissimi agli angoli (dentro i muri che si incrociano): seguono il vicino
  for (let i = 0; i < out.length; i++) {
    const t = out[i];
    if (!t.room && t.s1 - t.s0 < 30 && out.length > 1) t.room = (out[i - 1] ?? out[i + 1]).room;
  }
  return out.reduce<FaceSpan[]>((acc, t) => {
    const last = acc[acc.length - 1];
    if (last && last.room?.id === t.room?.id) last.s1 = t.s1;
    else acc.push({ ...t });
    return acc;
  }, []);
}

/** le stanze che toccano il muro, coi loro tratti: è la scelta «da quale stanza la guardi» */
export function wallRooms(p: Project, w: Wall): { room?: Room; side: 1 | -1; s0: number; s1: number }[] {
  const res: { room?: Room; side: 1 | -1; s0: number; s1: number }[] = [];
  for (const side of [1, -1] as const)
    for (const t of faceSpans(p, w, side)) {
      if (t.s1 - t.s0 < 20) continue;
      const same = res.find((x) => x.side === side && x.room?.id === t.room?.id);
      if (same) {
        same.s0 = Math.min(same.s0, t.s0);
        same.s1 = Math.max(same.s1, t.s1);
      } else res.push({ room: t.room, side, s0: t.s0, s1: t.s1 });
    }
  return res;
}

/** come appare la faccia di un tratto: la parete dipinta da sola vince sulla stanza */
export function faceLook(w: Wall, side: 1 | -1, room?: Room): WallFace | undefined {
  const own = room?.wallFaces?.[w.id];
  if (own && (own.color || own.finish)) return { color: own.color ?? room?.wallColor, finish: own.finish ?? room?.wallFinish };
  // lato esterno (senza stanza) o progetti di prima: la faccia salvata sul muro
  const legacy = w.faces?.[side === 1 ? 'l' : 'r'];
  if (legacy && (legacy.color || legacy.finish)) return { color: legacy.color ?? room?.wallColor, finish: legacy.finish ?? room?.wallFinish };
  if (room && (room.wallColor || room.wallFinish)) return { color: room.wallColor, finish: room.wallFinish };
  return undefined;
}

export type PaintScope = 'wall' | 'room' | 'house';

/**
 * Pittura: «wall» solo il tratto di questa parete nella stanza, «room» tutte le pareti della stanza,
 * «house» tutte le stanze del progetto. Con patch null la parete torna come il resto della stanza.
 */
export function paintWall(p: Project, wallId: string, side: 1 | -1, roomId: string | undefined, patch: WallFace | null, scope: PaintScope): Project {
  const face = (f?: WallFace) => (f && (f.color || f.finish) ? f : undefined);
  if (scope === 'wall') {
    if (!roomId)
      return {
        ...p,
        walls: p.walls.map((x) => {
          if (x.id !== wallId) return x;
          const key = side === 1 ? 'l' : 'r';
          const faces = { ...x.faces, [key]: patch ? face({ ...x.faces?.[key], ...patch }) : undefined };
          return { ...x, faces: faces.l || faces.r ? faces : undefined };
        }),
      };
    return {
      ...p,
      rooms: p.rooms.map((r) => {
        if (r.id !== roomId) return r;
        const wf = { ...r.wallFaces };
        const next = patch ? face({ ...wf[wallId], ...patch }) : undefined;
        if (next) wf[wallId] = next;
        else delete wf[wallId];
        return { ...r, wallFaces: Object.keys(wf).length ? wf : undefined };
      }),
    };
  }
  const look = patch ?? {};
  const touch = (r: Room) => scope === 'house' || r.id === roomId;
  const finish = look.finish === 'paint' ? undefined : look.finish;
  return {
    ...p,
    rooms: p.rooms.map((r) => (touch(r) ? { ...r, wallColor: look.color ?? r.wallColor, wallFinish: 'finish' in look ? finish : r.wallFinish, wallFaces: undefined } : r)),
  };
}
