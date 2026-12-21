import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { newItem, footprintOf } from '../src/model/furniture';
import { emptyProject } from '../src/model/project';
import { resizeItem } from '../src/model/resize';
import type { Item } from '../src/model/types';
import { genericModel } from '../src/model3d/generic';
import { applyConfig, configForStyle, shapeControls } from '../src/model3d/config';
import { baseFromBuffer } from '../src/model3d/meshModels';
import { buildSofaKit, layoutSofa, spanMap } from '../src/model3d/sofaKit';
import type { ModelSpec } from '../src/model3d/spec';

type SofaSpec = Extract<ModelSpec, { family: 'sofa' }>;
const item = (type: string, o: Partial<Item> = {}): Item => ({ ...newItem(type, 0, 0), ...o });
const sofa = (it: Item) => {
  const g = genericModel(it)!;
  return { spec: g.spec as SofaSpec, dims: g.dims, pieces: layoutSofa(g.spec as SofaSpec, g.dims) };
};
const b = readFileSync(new URL('../src/assets/models/sofa/mesh.bin', import.meta.url));
const kit = baseFromBuffer('sofa', b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

describe('divano a pezzi', () => {
  it('occupa le misure chieste con ogni bracciolo e piedino', () => {
    for (const w of [150, 220, 310])
      for (const arm of ['square', 'slim', 'round'] as const)
        for (const legs of ['taper', 'block', 'metal', 'hidden'] as const) {
          const { spec, dims } = sofa(item('sofa', { w, d: 95, h: 85, config: { arm, legs, pillows: 0 } }));
          const size = new THREE.Box3().setFromObject(buildSofaKit(kit, spec, dims), true).getSize(new THREE.Vector3());
          expect(size.x * 100).toBeCloseTo(w, 0);
          expect(Math.abs(size.z * 100 - 95)).toBeLessThan(2);
          expect(Math.abs(size.y * 100 - 85)).toBeLessThan(2);
        }
  });

  it('allargandolo i braccioli restano uguali', () => {
    const arm = (w: number) => sofa(item('sofa', { w })).pieces.find((p) => p.piece.startsWith('arm'))!.x;
    const len = ([a, c]: [number, number]) => c - a;
    expect(len(arm(160))).toBeCloseTo(len(arm(300)), 5);
  });

  it('i bordi di un pezzo non si deformano: si allunga solo il centro', () => {
    const m = spanMap(0, 70, [0, 110], 14);
    expect(m.f(14)).toBeCloseTo(14);
    expect(m.f(70) - m.f(56)).toBeCloseTo(14);
    expect(m.f(70)).toBeCloseTo(110);
  });

  it('la chaise continua la seduta e non passa davanti al bracciolo', () => {
    for (const side of [1, -1]) {
      const it = item('sofa-chaise', { w: 280, d: 95, params: { chaiseSide: side, chaiseDepth: 160, chaiseWidth: 95 } });
      const { pieces, dims } = sofa(it);
      const seat = pieces.filter((p) => p.piece === 'seat').sort((p, q) => q.z[1] - p.z[1])[0];
      const arm = pieces.find((p) => p.piece.startsWith('arm') && Math.sign(p.x[0] + p.x[1]) === side)!;
      // stessa altezza delle altre sedute, un solo cuscino dallo schienale fino in fondo
      expect(new Set(pieces.filter((p) => p.piece === 'seat').map((p) => p.y.join())).size).toBe(1);
      expect(seat.z[1]).toBeCloseTo(dims.d / 2, 3);
      // di fianco al bracciolo, mai sopra o davanti
      if (side > 0) expect(seat.x[1]).toBeLessThanOrEqual(arm.x[0]);
      else expect(seat.x[0]).toBeGreaterThanOrEqual(arm.x[1]);
      // il bracciolo si ferma con il divano, non arriva in fondo alla chaise
      expect(arm.z[1]).toBeLessThan(seat.z[1] - 50);
      // la pianta lascia libero l'angolo davanti al bracciolo
      const [main, ch] = footprintOf(it);
      const armW = arm.x[1] - arm.x[0];
      expect(main.w / 2 - Math.abs(ch.x) - ch.w / 2).toBeCloseTo(armW, 0);
    }
  });
});

describe('scelte del configuratore', () => {
  it('ogni comando del divano cambia davvero la scheda', () => {
    const it = item('sofa', { w: 240 });
    const base = genericModel(it)!.spec as SofaSpec;
    const c = applyConfig(base, { arm: 'round', armW: 24, seatH: 48, seats: 2, legs: 'metal', pillows: 4, piping: false }, it) as SofaSpec;
    expect(c).toMatchObject({ armStyle: 'round', armW: 24, seatH: 48, seatCushions: 2, backCushions: 2, legStyle: 'metal', pillows: 4, piping: false });
    expect(c.mats.detail).toBe('metallo-nero');
    // la scheda di partenza non si tocca
    expect(base.armStyle).not.toBe('round');
  });

  it('i valori fuori misura si fermano ai limiti', () => {
    const it = item('sofa', { w: 150, h: 80 });
    const c = applyConfig(genericModel(it)!.spec, { armW: 90, seatH: 200, seats: 9 }, it) as SofaSpec;
    expect(c.armW).toBeLessThanOrEqual(27);
    expect(c.seatH).toBeLessThanOrEqual(54);
    expect(c.seatCushions).toBeLessThanOrEqual(2);
  });

  it('ogni valore mostrato sta dentro la sua corsa', () => {
    for (const type of ['sofa', 'sofa-chaise', 'sofa-bed', 'wardrobe', 'sideboard', 'dresser', 'bookcase', 'bed'])
      for (const k of [0.7, 1, 1.4]) {
        const base = item(type);
        const it = { ...base, w: Math.round(base.w * k) };
        for (const c of shapeControls(it, genericModel(it)!.spec)) {
          if (c.kind !== 'range' && c.kind !== 'count') continue;
          expect(c.value, `${type} ${c.key}`).toBeGreaterThanOrEqual(c.min);
          expect(c.value, `${type} ${c.key}`).toBeLessThanOrEqual(c.max);
        }
      }
  });

  it('cambiando stile restano le scelte che non dipendono dallo stile', () => {
    expect(configForStyle({ arm: 'round', body: 'noce', seatH: 46 })).toEqual({ seatH: 46 });
    expect(configForStyle({ arm: 'round' })).toBeUndefined();
  });
});

describe('cambio di misure', () => {
  it('il retro resta contro il muro in ogni verso', () => {
    for (const rot of [0, 90, 180, 270]) {
      const a = item('sofa', { x: 300, y: 300, rot, w: 200, d: 90 });
      const p = { ...emptyProject('x'), items: [a] };
      const n = resizeItem(p, a, { ...a, d: 110 });
      const back = (i: Item) => [i.x + (Math.sin((rot * Math.PI) / 180) * i.d) / 2, i.y - (Math.cos((rot * Math.PI) / 180) * i.d) / 2];
      expect(back(n)[0]).toBeCloseTo(back(a)[0], 1);
      expect(back(n)[1]).toBeCloseTo(back(a)[1], 1);
    }
  });
});
