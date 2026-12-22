import type { CabCell, CabColumn, Item, LevelData, Opening, OpeningKind, Project, RailKind, Room, Wall, WallFace } from '../model/types';
import { addWall } from '../model/project';
import { newItem } from '../model/furniture';
import { RAIL } from '../model/outdoor';
import { perp, norm, sub } from '../model/geometry';

/**
 * Piccolo costruttore per le case di esempio: muri con le loro aperture (posizione del centro misurata
 * dal primo estremo del muro), stanze come poligoni del filo interno, mobili con le misure del catalogo.
 * Le coordinate sono in cm, con y verso il basso della pianta.
 */
export type Op = {
  /** centro dell'apertura, in cm dal punto `a` del muro */
  at: number;
  w: number;
  kind: OpeningKind;
  h?: number;
  sill?: number;
} & Partial<Pick<Opening, 'hinge' | 'side' | 'leaves' | 'mech' | 'style' | 'pocket'>>;

/**
 * Colonne di un mobile componibile scritte in breve, da sinistra a destra (guardandolo di fronte):
 * «90 sink door», «60 hob oven:4+drawers1», «80 open3». Larghezza, che cosa c'è sul piano, vani dall'alto in basso.
 */
export function cols(...list: string[]): CabColumn[] {
  return list.map((s) => {
    const [w, ...rest] = s.split(' ');
    const on = rest.length > 1 ? (rest[0] as CabColumn['on']) : undefined;
    const cells = rest[rest.length - 1].split('+').map((q): CabCell => {
      const [, k, n, h] = /^([a-z]+)(\d*)(?::([\d.]+))?$/.exec(q)!;
      return { k: k as CabCell['k'], h: h ? +h : 1, ...(n ? { n: +n } : {}) };
    });
    return { w: +w, cells, ...(on ? { on } : {}) };
  });
}

type XY = [number, number];

let seq = 0;
const id = (p: string) => `${p}-${++seq}`;

export class Floor {
  p: Project;
  constructor(
    readonly ceiling: number,
    readonly ext = 30,
    readonly int = 12,
    readonly winStyle: Opening['style'] = 'bianco',
  ) {
    this.p = {
      version: 1,
      id: 'tmp',
      name: '',
      ceiling,
      nodes: [],
      walls: [],
      openings: [],
      fixtures: [],
      items: [],
      rooms: [],
      dims: [],
      settings: { passageMin: 45, passageComfort: 60, tolerance: 2 },
    };
  }

  wall(a: XY, b: XY, kind: 'ext' | 'int', ops: Op[] = [], extra: Partial<Wall> = {}): string {
    const r = addWall(this.p, { x: a[0], y: a[1] }, { x: b[0], y: b[1] }, { thickness: kind === 'ext' ? this.ext : this.int, kind, height: this.ceiling });
    const wall = { ...r.wall, ...extra };
    this.p = { ...r.p, walls: r.p.walls.map((w) => (w.id === wall.id ? wall : w)) };
    for (const o of ops) {
      const win = o.kind === 'window' || o.kind === 'window-fixed';
      this.p.openings.push({
        id: id('o'),
        wallId: wall.id,
        kind: o.kind,
        offset: o.at,
        width: o.w,
        height: o.h ?? (win ? 140 : o.kind === 'sliding' ? 240 : 215),
        sill: o.sill ?? (win ? 90 : 0),
        hinge: o.hinge ?? 'end',
        side: o.side ?? 1,
        leaves: o.leaves,
        mech: o.mech,
        style: o.style ?? (win || o.kind === 'sliding' ? this.winStyle : undefined),
        pocket: o.pocket,
      });
    }
    return wall.id;
  }

  /** catena di muri esterni chiusa (in senso orario sulla pianta) */
  loop(pts: XY[], ops: Op[][] = []) {
    return pts.map((a, i) => this.wall(a, pts[(i + 1) % pts.length], 'ext', ops[i] ?? []));
  }

  /** ringhiere, parapetti, siepi e recinzioni: una catena aperta di tratti dello stesso tipo */
  rail(pts: XY[], kind: RailKind, ops: Op[][] = []) {
    const r = RAIL[kind];
    return pts.slice(1).map((b, i) => this.wall(pts[i], b, 'ext', ops[i] ?? [], { rail: kind, thickness: r.thickness, height: r.height }));
  }

  room(name: string, floor: Room['floor'], poly: XY[], extra: Partial<Room> = {}): string {
    const r: Room = { id: id('r'), name, floor, poly: poly.map(([x, y]) => ({ x, y })), ...extra };
    this.p.rooms.push(r);
    return r.id;
  }
  /** stanza rettangolare dal filo interno */
  rect(name: string, floor: Room['floor'], x0: number, y0: number, x1: number, y1: number, extra: Partial<Room> = {}) {
    return this.room(
      name,
      floor,
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ],
      extra,
    );
  }

  /** mobile con le misure del catalogo; rot: 0 = fronte verso il basso della pianta, 90 a sinistra, 180 in alto, 270 a destra */
  item(type: string, x: number, y: number, rot = 0, extra: Partial<Item> = {}): Item {
    const it = { ...newItem(type, x, y, rot), id: id('i'), ...extra };
    this.p.items.push(it);
    return it;
  }

  /** colore o rivestimento della faccia esterna dei muri perimetrali (quella lontana dal centro della casa) */
  facade(face: WallFace) {
    const ext = this.p.walls.filter((w) => w.kind === 'ext' && !w.rail);
    const pts = ext.flatMap((w) => [w.a, w.b]).map((nid) => this.p.nodes.find((n) => n.id === nid)!);
    const cx = pts.reduce((s, q) => s + q.x, 0) / pts.length;
    const cy = pts.reduce((s, q) => s + q.y, 0) / pts.length;
    this.p.walls = this.p.walls.map((w) => {
      if (w.kind !== 'ext' || w.rail) return w;
      const a = this.p.nodes.find((n) => n.id === w.a)!;
      const b = this.p.nodes.find((n) => n.id === w.b)!;
      const n = perp(norm(sub(b, a)));
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      // la normale sinistra (lato «l») guarda fuori se si allontana dal centro
      const out = (mx + n.x - cx) ** 2 + (my + n.y - cy) ** 2 > (mx - cx) ** 2 + (my - cy) ** 2;
      return { ...w, faces: { ...w.faces, [out ? 'l' : 'r']: face } };
    });
  }

  data(): LevelData {
    const { nodes, walls, openings, fixtures, items, rooms, dims } = this.p;
    return { nodes, walls, openings, fixtures, items, rooms, dims };
  }
}

/** mette insieme i piani: il piano `active` è quello che si apre per primo */
export function assemble(pid: string, name: string, ceiling: number, floors: { name: string; elev: number; f: Floor }[], active = 0): Project {
  const datas = floors.map((x) => x.f.data());
  return {
    version: 1,
    id: pid,
    name,
    ceiling,
    ...datas[active],
    levels:
      floors.length > 1
        ? floors.map((x, i) => ({ id: `l${i}`, name: x.name, elev: x.elev, data: i === active ? undefined : datas[i] }))
        : undefined,
    level: floors.length > 1 ? active : undefined,
    settings: { passageMin: 45, passageComfort: 60, tolerance: 2 },
  };
}

export const resetSeq = () => {
  seq = 0;
};
