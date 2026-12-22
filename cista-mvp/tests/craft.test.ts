import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { defOf, newItem } from '../src/model/furniture';
import type { Item } from '../src/model/types';
import { buildPieces, piecesBounds, type Dims } from '../src/model3d/build';
import { bulbsOf } from '../src/model3d/bulbs';
import { applyConfig, configForStyle, matControls, shapeControls } from '../src/model3d/config';
import { CRAFT_TYPES, craftOf } from '../src/model3d/craft';
import type { Opts } from '../src/model3d/craft/kit';
import { genericModel } from '../src/model3d/generic';
import { meshRuleFor } from '../src/model3d/meshModels';
import { MATERIAL_KEYS } from '../src/model3d/spec';
import { atticoProject } from '../src/data/demo-attico';
import { villaProject } from '../src/data/demo-villa';
import { collisions } from '../src/model/edit';
import { FURNITURE_STYLES, styleApplies } from '../src/model3d/styles';
import { buildObject } from '../src/model3d/three';

/** Modelli «craft»: ogni opzione, a misure diverse, deve dare un mobile intero e dentro l'ingombro. */
const item = (type: string, over: Partial<Item> = {}): Item => ({ ...newItem(type as Item['type'], 0, 0), ...over });
const variants = (type: string): Opts[] => [{}, ...craftOf(type)!.opts.flatMap((d): Opts[] => ('of' in d ? Object.keys(d.of).map((v) => ({ [d.k]: v })) : 'on' in d ? [{ [d.k]: !d.on }] : []))];

describe('modelli craft', () => {
  for (const type of CRAFT_TYPES)
    it(`${type}: ogni opzione sta nelle misure`, () => {
      expect(defOf(type as Item['type']).label).toBeTruthy();
      let kit = false;
      for (const x of variants(type))
        for (const [a, b, c] of [[1, 1, 1], [0.7, 1, 1], [1.5, 1, 1.1], [1, 0.8, 0.85], [1, 1.4, 1]]) {
          const it0 = item(type);
          const m: Dims = { w: it0.w * a, d: it0.d * b, h: it0.h * c };
          const { spec, dims } = genericModel({ ...it0, ...m, config: { x } })!;
          const ps = buildPieces(spec, dims);
          const where = `${JSON.stringify(x)} ${[a, b, c]}`;
          kit ||= ps.some((p) => p.kit);
          expect(ps.length, where).toBeGreaterThan(0);
          expect(ps.every((p) => [p.x, p.y, p.z, p.w, p.d, p.h].every(Number.isFinite)), where).toBe(true);
          const q = piecesBounds(ps);
          expect(q.w, where).toBeLessThan(m.w + 0.5);
          expect(q.d, where).toBeLessThan(m.d + 0.5);
          expect(q.h, where).toBeLessThan(m.h + 0.5);
          expect(Math.abs(q.z0), where).toBeLessThan(0.5);
        }
      // i cuscini in tessuto simulato hanno bisogno del loro modello
      if (kit) expect(meshRuleFor(type as Item['type'])?.id).toBe('seat');
    });

  it('la geometria non ha buchi (niente NaN) e resta leggera', () => {
    for (const type of CRAFT_TYPES) {
      const { spec, dims } = genericModel(item(type))!;
      let tri = 0;
      buildObject(spec, dims).traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const g = o.geometry as THREE.BufferGeometry;
        expect((g.attributes.position.array as Float32Array).some((v) => !Number.isFinite(v)), type).toBe(false);
        tri += (g.index?.count ?? g.attributes.position.count) / 3;
      });
      expect(tri, type).toBeLessThan(75000);
    }
  });

  it('i comandi seguono le opzioni e cambiarle cambia il modello', () => {
    for (const type of CRAFT_TYPES) {
      const it0 = item(type);
      const { spec } = genericModel(it0)!;
      for (const c of shapeControls(it0, spec)) {
        expect(c.key.startsWith('x.')).toBe(true);
        if (c.kind === 'range' || c.kind === 'count') {
          expect(c.value, `${type} ${c.key}`).toBeGreaterThanOrEqual(c.min);
          expect(c.value, `${type} ${c.key}`).toBeLessThanOrEqual(c.max);
        }
        if (c.kind !== 'choice') continue;
        const base = JSON.stringify(buildPieces(spec, it0));
        for (const o of c.options.filter((q) => q.v !== c.value)) {
          const s = applyConfig(spec, { x: { [c.key.slice(2)]: o.v } }, it0);
          expect(JSON.stringify(buildPieces(s, it0)) !== base, `${type} ${c.key}=${o.v}`).toBe(true);
        }
      }
      for (const m of matControls(it0, spec)) {
        expect(m.options).toContain(m.value);
        expect(m.options.every((k) => (MATERIAL_KEYS as readonly string[]).includes(k))).toBe(true);
      }
    }
  });

  it('gli stili usano solo opzioni e materiali che il modello prevede', () => {
    for (const type of CRAFT_TYPES) {
      const c = craftOf(type)!;
      for (const s of FURNITURE_STYLES) {
        for (const [k, v] of Object.entries(c.styles?.[s.id] ?? {})) {
          const d = c.opts.find((q) => q.k === k);
          expect(d, `${type} ${s.id} ${k}`).toBeTruthy();
          if (d && 'of' in d) expect(Object.keys(d.of), `${type} ${s.id} ${k}`).toContain(v);
        }
        expect(genericModel(item(type, { style: s.id })), type).toBeTruthy();
      }
    }
    expect(styleApplies('floor-lamp')).toBe(true);
  });

  it('una lampada tonda resta tonda anche in un riquadro stretto e lungo', () => {
    const { spec, dims } = genericModel(item('floor-lamp', { w: 30, d: 60 }))!;
    for (const p of buildPieces(spec, dims)) if (p.shape === 'lathe') expect(p.w).toBeCloseTo(p.d, 1);
  });

  it('cambiando stile si azzerano solo le opzioni decise dallo stile', () => {
    expect(configForStyle({ x: { base: 'arc', light: true } }, 'floor-lamp')).toEqual({ x: { light: true } });
    expect(configForStyle({ x: { base: 'arc' } }, 'floor-lamp')).toBeUndefined();
  });

  it('la luce parte dalla lampadina, anche con il braccio ad arco e il mobile ruotato', () => {
    const it0 = item('floor-lamp', { x: 100, y: 200, w: 40, d: 110, config: { x: { base: 'arc' } } });
    const a = bulbsOf(it0);
    expect(a.glow.length).toBeGreaterThan(0);
    const dy = a.light[1] - 200;
    expect(dy).toBeGreaterThan(15);
    const r = bulbsOf({ ...it0, rot: 90 });
    expect(r.light[0] - 100).toBeCloseTo(-dy, 1);
    for (const t of ['pendant', 'ceiling-lamp', 'spot-track', 'wall-lamp', 'table-lamp', 'lamp-post', 'lantern']) expect(bulbsOf(item(t)).light.every(Number.isFinite), t).toBe(true);
  });

  it('nelle case demo nessun mobile è segnato in rosso', () => {
    for (const p of [villaProject(), atticoProject()]) expect(p.items.filter((i) => collisions(p).has(i.id)).map((i) => i.type), p.name).toEqual([]);
  });

  it('sedia: la seduta si sceglie imbottita, in legno o in paglia', () => {
    const it0 = item('chair', { config: { pad: 'cane', back: 'cane' } });
    const { spec, dims } = genericModel(it0)!;
    expect(buildPieces(spec, dims).filter((p) => p.mat === 'paglia').length).toBe(2);
    expect(matControls(it0, spec).some((m) => m.key === 'front')).toBe(false);
  });
});
