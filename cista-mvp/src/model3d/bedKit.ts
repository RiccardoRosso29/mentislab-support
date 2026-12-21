import * as THREE from 'three';
import { bed, bedLayout } from './bed';
import type { Dims } from './build';
import type { Base } from './meshModels';
import { mountKit, type Mount } from './sofaKit';
import type { BedFrame, ModelSpec } from './spec';
import { buildFromPieces } from './three';

/**
 * Letto con la biancheria in tessuto simulato (scripts/models/bed): piumone che ricade, guanciali e plaid.
 * Allargando il letto il piumone tiene i suoi bordi e si allunga solo al centro; il plaid lo segue.
 */
export function buildBedKit(base: Base, s: BedFrame & Pick<ModelSpec, 'mats'>, m: Dims, tint?: string): THREE.Group {
  const mats = s.mats;
  const L = bedLayout(s, m);
  const pieces = bed(s, m, mats.body, mats.front ?? mats.body, mats.detail ?? 'noce', false);
  const t = L.deck + s.mattressH;
  const over = 3.2;
  const z1 = L.y1 + 3;
  const z0 = Math.min(L.y0 + 45, z1 - 60);
  // il materasso si vede solo in testa; sotto il piumone rientra, così non buca il tessuto
  const cut = z0 + 5;
  const mattress = { z: L.deck, mat: 'materasso', shape: 'cushion', puff: 0.06 } as const;
  pieces.push({ ...mattress, x: 0, y: (L.y0 + cut) / 2, w: L.mw, d: cut - L.y0, h: s.mattressH, r: 5 });
  pieces.push({ ...mattress, x: 0, y: (cut - 6 + L.y1 - 9) / 2, w: L.mw - 18, d: L.y1 - 9 - cut + 6, h: s.mattressH - 2, r: 5 });
  const g = buildFromPieces(pieces, mats, tint);
  // il piano del materasso sta al 79% dell'altezza del piumone simulato
  const low = L.railTop - 1.5;
  const top = low + (t + 0.6 - low) / 0.79;
  const duvet: Pick<Mount, 'x' | 'y' | 'z' | 'e'> = { x: [-L.mw / 2 - over, L.mw / 2 + over], y: [low, top], z: [z0, z1], e: [26, 0, 24] };
  const list: Mount[] = [{ node: 'duvet', ...duvet, key: 'biancheria', tint: s.duvetTint }];
  if (s.throwOn !== false) list.push({ node: 'throw', like: 'duvet', ...duvet, key: 'lana' });
  const two = L.mw > 120;
  const pw = Math.min(two ? L.mw / 2 - 4 : L.mw - 10, 74);
  const ph = 44;
  for (const x of two ? [-L.mw / 4, L.mw / 4] : [0]) {
    // appoggiati alla testiera, uno davanti all'altro
    const lean = L.headD && m.h - t > 24;
    list.push({ node: 'bedpillow', x: [x - pw / 2, x + pw / 2], y: [t - 1, t + 13], z: lean ? [L.y0 + 1, L.y0 + 1 + ph] : [L.y0 + 2, L.y0 + 2 + ph], e: [0, 0, 0], key: 'biancheria', tilt: lean ? -16 : 0, yaw: x < 0 ? 2 : -3 });
  }
  g.add(mountKit(base, 'bed', list));
  return g;
}
