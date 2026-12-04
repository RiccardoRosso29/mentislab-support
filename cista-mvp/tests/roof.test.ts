import { describe, expect, it } from 'vitest';
import { addRoof, autoRoof, roofFaces, roofGables, updateRoof } from '../src/model/roof';
import { roofGeometry } from '../src/model3d/roofGeom';
import { addWall, emptyProject } from '../src/model/project';
import type { Project, Roof, RoofKind } from '../src/model/types';

function house(): Project {
  let p = emptyProject('t');
  const c = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 600 },
    { x: 0, y: 600 },
  ];
  for (let i = 0; i < 4; i++) p = addWall(p, c[i], c[(i + 1) % 4], { thickness: 30, kind: 'ext', height: 280 }).p;
  return p;
}
const base: Roof = { id: 'r', x0: 0, y0: 0, x1: 1000, y1: 600, kind: 'gable', pitch: 20, overhang: 50, ridge: 'x', z: 280, cover: 'coppi' };
const KINDS: RoofKind[] = ['flat', 'shed', 'gable', 'hip'];

describe('tetti', () => {
  it('il tetto automatico si appoggia sul filo esterno dei muri con il colmo lungo il lato lungo', () => {
    const p = autoRoof(house(), 'gable');
    const r = p.roofs![0];
    expect(r.x0).toBe(-15);
    expect(r.x1).toBe(1015);
    expect(r.y0).toBe(-15);
    expect(r.y1).toBe(615);
    expect(r.ridge).toBe('x');
    expect(r.z).toBe(280);
  });

  it('a due falde: colmo alla quota giusta, gronda più bassa del muro di quanto sporge', () => {
    const { faces, ridgeZ } = roofFaces(base);
    expect(faces).toHaveLength(2);
    const t = Math.tan((20 * Math.PI) / 180);
    expect(ridgeZ).toBeCloseTo(280 + 300 * t, 3);
    const minZ = Math.min(...faces.flatMap((f) => f.pts.map((q) => q[2])));
    expect(minZ).toBeCloseTo(280 - 50 * t, 3);
    expect(roofGables(base)).toHaveLength(2);
  });

  it('a padiglione: quattro falde e nessun timpano; ogni punto resta nello sporto', () => {
    const r = { ...base, kind: 'hip' as const };
    const { faces, box } = roofFaces(r);
    expect(faces).toHaveLength(4);
    expect(roofGables(r)).toHaveLength(0);
    for (const f of faces)
      for (const q of f.pts) {
        expect(q[0]).toBeGreaterThanOrEqual(box.X0 - 1e-6);
        expect(q[0]).toBeLessThanOrEqual(box.X1 + 1e-6);
        expect(q[1]).toBeGreaterThanOrEqual(box.Y0 - 1e-6);
        expect(q[1]).toBeLessThanOrEqual(box.Y1 + 1e-6);
      }
  });

  it('ogni tipo produce una geometria valida (niente NaN), con grondaie solo se in pendenza', () => {
    for (const kind of KINDS) {
      const r = { ...base, kind, parapet: kind === 'flat' ? 40 : undefined, cover: kind === 'flat' ? ('ghiaia' as const) : base.cover };
      const g = roofGeometry(r);
      expect(g.top).toBeTruthy();
      const pos = g.top!.getAttribute('position').array as Float32Array;
      expect([...pos].every(Number.isFinite)).toBe(true);
      if (kind === 'flat') {
        expect(g.gutter).toBeNull();
        expect(g.parapet).toBeTruthy();
      } else expect(g.gutter).toBeTruthy();
    }
  });

  it('disegnato a mano si aggancia ai muri vicini e si può modificare', () => {
    const { p, id } = addRoof(house(), { x: -30, y: 10 }, { x: 990, y: 580 }, 'shed');
    const r = p.roofs!.find((x) => x.id === id)!;
    expect(r.x0).toBe(-15);
    expect(r.x1).toBe(1015);
    const p2 = updateRoof(p, id, { pitch: 30 });
    expect(p2.roofs![0].pitch).toBe(30);
  });
});
