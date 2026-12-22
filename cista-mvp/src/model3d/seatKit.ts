import * as THREE from 'three';
import { buildPieces, type Dims, type Piece } from './build';
import type { Base } from './meshModels';
import { mountKit, type Mount } from './sofaKit';
import type { ModelSpec } from './spec';
import { buildFromPieces } from './three';

/**
 * Imbottiti piccoli in tessuto simulato (scripts/models/seat): qualunque mobile che dichiara un pezzo `kit`
 * (seduta, schienale, pouf, cuscino) lo riceve cucito e con le pieghe; il resto sono i pezzi su misura di sempre.
 */
const EDGE: Record<NonNullable<Piece['kit']>, [number, number, number]> = { pad: [13, 0, 13], disc: [0, 0, 0], chairback: [13, 0, 11], cube: [16, 8, 16], drum: [0, 8, 0], floor: [16, 0, 16], pillow: [0, 0, 0] };

export function mountOf(p: Piece): Mount {
  const base = { node: p.kit!, e: EDGE[p.kit!], key: p.mat, plain: p.pipe === false };
  if (!p.up) return { ...base, x: [p.x - p.w / 2, p.x + p.w / 2], y: [p.z, p.z + p.h], z: [p.y - p.d / 2, p.y + p.d / 2], yaw: p.yaw ? -p.yaw : undefined };
  if (p.lean) {
    // schienale dato come riquadro dritto con dentro la pendenza: faccia posteriore dal basso all'alto
    const L = Math.abs(p.lean[1]);
    const bend = p.bend ?? 0;
    const t = Math.max(1, p.d - bend - L);
    const a = Math.atan2(L, p.h);
    const len = p.h / Math.cos(a) - (t + bend * 0.5) * Math.sin(a);
    const cy = p.z + (len / 2) * Math.cos(a);
    const cz = p.y - p.d / 2 + L / 2;
    return { ...base, x: [p.x - p.w / 2, p.x + p.w / 2], y: [cy, cy + t], z: [cz - len / 2, cz + len / 2], tilt: -(90 - (a * 180) / Math.PI), bend: bend || undefined };
  }
  // in piedi: il pezzo coricato si alza attorno al centro della sua faccia posteriore
  const a = ((p.tilt ?? 0) * Math.PI) / 180;
  const bend = p.bend ?? 0;
  const t = Math.max(1, p.d - bend);
  const cy = p.z + (p.h / 2) * Math.cos(a) - (p.d / 2) * Math.sin(a);
  const cz = p.y - (p.h / 2) * Math.sin(a) - (p.d / 2) * Math.cos(a);
  return { ...base, x: [p.x - p.w / 2, p.x + p.w / 2], y: [cy, cy + t], z: [cz - p.h / 2, cz + p.h / 2], tilt: -(90 - (p.tilt ?? 0)), yaw: p.yaw ? -p.yaw : undefined, bend: bend || undefined };
}

export function buildSeatKit(base: Base, spec: ModelSpec, dims: Dims, tint?: string): THREE.Group {
  const pieces = buildPieces(spec, dims);
  const g = buildFromPieces(pieces.filter((p) => !p.kit), spec.mats, tint);
  const soft = pieces.filter((p) => p.kit);
  if (soft.length) g.add(mountKit(base, 'seat', soft.map((p) => ({ ...mountOf(p), tint: p.tint ?? (p.mat === spec.mats.body || p.mat === spec.mats.front ? tint : undefined) }))));
  return g;
}
