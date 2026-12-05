import { useEffect, useMemo, useRef, useState } from 'react';
import { FLOORS } from '../model/finishes';
import { addGarden, addTerrace, RAIL } from '../model/outdoor';
import { addRoof, roofFaces } from '../model/roof';
import { allLevels } from '../model/levels';
import { setAnchor } from '../model/anchor';
import { parseLength } from '../model/units';
import type { Dimension, Fixture, Item, Opening, Project, Vec } from '../model/types';
import { useStore, type Tool } from '../model/store';
import { add, dist, fmtCm, labelPoint, mul, norm, perp, sub, uid, v } from '../model/geometry';
import { addWall, changeWallLength, ensureNode, moveNode, roomArea, roomPolygon, snapToWall, solidSpans, wallGeom } from '../model/project';
import { defOf, newItem, zonesOf, type Part } from '../model/furniture';
import { addFixtureAt, addItem, addOpeningAt, clearances, collisions, slideOpening, dragTo } from '../model/edit';
import { track } from '../model/analytics';
import { usageIssues } from '../model/usage';

type ViewT = { s: number; tx: number; ty: number };
type Drag =
  | { mode: 'pan'; sx: number; sy: number; t: ViewT; tap?: { kind: 'room' | 'item' | 'fixture' | 'wall' | 'opening'; id: string } }
  | { mode: 'item' | 'fixture'; id: string; start: Vec; orig: { x: number; y: number }; moved: boolean }
  | { mode: 'node'; id: string; moved: boolean }
  | { mode: 'wall'; id: string; start: Vec; a: Vec; b: Vec; moved: boolean }
  | { mode: 'opening'; id: string; moved: boolean }
  | { mode: 'room-rect'; start: Vec; cur: Vec }
  | { mode: 'pinch'; d0: number; t: ViewT; mid: Vec };

const MAT_2D: Record<Part['mat'], string> = {
  main: '',
  cushion: '',
  wood: '#c9a77d',
  metal: '#aeb4b8',
  white: '#f2f1ec',
  dark: '#4a4f54',
  glass: '#cfe3ee',
  ceramic: '#fbfbf9',
  linen: '#efece6',
  screen: '#24292e',
  green: '#7a9a55',
};

export default function Plan2D({ fitKey }: { fitKey: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const project = useStore((s) => s.project);
  const sel = useStore((s) => s.sel);
  const lift = useStore((s) => s.lift);
  const tool = useStore((s) => s.tool);
  const isChain = tool === 'wall' || tool === 'fence';
  const fenceKind = useStore((s) => s.fenceKind);
  const placeType = useStore((s) => s.placeType);
  const showZones = useStore((s) => s.showZones);
  const wallKind = useStore((s) => s.wallKind);
  const wallThickness = useStore((s) => s.wallThickness);
  const { apply, checkpoint, select, setTool } = useStore.getState();

  const [t, setT] = useState<ViewT>({ s: 0.8, tx: 40, ty: 40 });
  const [cursor, setCursor] = useState<Vec | null>(null);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [chain, setChain] = useState<{ pts: Vec[]; first?: string } | null>(null);
  const [typed, setTyped] = useState('');
  const [measure, setMeasure] = useState<Vec | null>(null);
  const [calib, setCalib] = useState<Vec[]>([]);
  const [calibAsk, setCalibAsk] = useState<{ a: Vec; b: Vec } | null>(null);
  const [quote, setQuote] = useState<{ wallId: string; value: string; current: number; at: Vec } | null>(null);
  const [quotePrev, setQuotePrev] = useState<{ len: number; end: 'a' | 'b' } | null>(null);
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, Vec>());
  const downAt = useRef<{ x: number; y: number } | null>(null);
  const [, force] = useState(0);

  // adatta la vista al progetto quando cambia progetto
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const pts = project.nodes.length ? project.nodes : [{ x: 0, y: 0 }, { x: 800, y: 600 }];
    const xs = pts.map((n) => n.x);
    const ys = pts.map((n) => n.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const r = el.getBoundingClientRect();
    const s = Math.min((r.width - 60) / Math.max(200, x1 - x0), (r.height - 60) / Math.max(200, y1 - y0));
    setT({ s, tx: (r.width - (x1 - x0) * s) / 2 - x0 * s, ty: (r.height - (y1 - y0) * s) / 2 - y0 * s });
  }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const toW = (e: { clientX: number; clientY: number }): Vec => {
    const r = svgRef.current!.getBoundingClientRect();
    return v((e.clientX - r.left - t.tx) / t.s, (e.clientY - r.top - t.ty) / t.s);
  };

  /** aggancio: nodi, allineamento con i nodi, angoli multipli di 45° dal punto precedente, griglia di 5 cm */
  const snapPt = (pt: Vec, from?: Vec, free = false): { p: Vec; g: { x?: number; y?: number } } => {
    if (free) return { p: pt, g: {} };
    const tol = 12 / t.s;
    const near = project.nodes.find((n) => dist(n, pt) < tol);
    if (near) return { p: v(near.x, near.y), g: {} };
    let p = pt;
    if (from) {
      const d = sub(pt, from);
      const ang = Math.atan2(d.y, d.x);
      const step = Math.PI / 4;
      const sa = Math.round(ang / step) * step;
      if (Math.abs(sa - ang) < 0.12) {
        const l = Math.round(Math.hypot(d.x, d.y));
        p = add(from, v(Math.cos(sa) * l, Math.sin(sa) * l));
      }
    }
    const g: { x?: number; y?: number } = {};
    for (const n of project.nodes) {
      if (g.x == null && Math.abs(n.x - p.x) < 8 / t.s) {
        p = v(n.x, p.y);
        g.x = n.x;
      }
      if (g.y == null && Math.abs(n.y - p.y) < 8 / t.s) {
        p = v(p.x, n.y);
        g.y = n.y;
      }
    }
    if (g.x == null && !from) p = v(Math.round(p.x / 5) * 5, p.y);
    if (g.y == null && !from) p = v(p.x, Math.round(p.y / 5) * 5);
    return { p, g };
  };

  const hitOf = (e: React.PointerEvent | React.MouseEvent) => {
    const el = (e.target as Element).closest('[data-k]') as HTMLElement | null;
    return el ? { k: el.dataset.k!, id: el.dataset.id! } : null;
  };

  const finishChain = () => {
    setChain(null);
    setTyped('');
  };

  const addChainPoint = (p: Vec) => {
    if (!chain) {
      const r = ensureNode(project, p, 0.5);
      if (r.p !== project) apply(() => r.p);
      setChain({ pts: [p], first: r.id });
      return;
    }
    const last = chain.pts[chain.pts.length - 1];
    if (dist(last, p) < 1) return;
    const firstNode = chain.first ? project.nodes.find((n) => n.id === chain.first) : undefined;
    const closes = firstNode && chain.pts.length >= 3 && dist(firstNode, p) < 1;
    if (tool === 'fence') {
      // recinzione: muri-ringhiera, senza stanza quando il giro si chiude
      apply((pr) => {
        const r = addWall(pr, last, p, { thickness: RAIL[fenceKind].thickness, kind: 'ext', height: RAIL[fenceKind].height });
        return { ...r.p, walls: r.p.walls.map((w) => (w.id === r.wall.id ? { ...w, rail: fenceKind } : w)) };
      });
      if (closes) {
        finishChain();
        return;
      }
      setChain({ ...chain, pts: [...chain.pts, p] });
      setTyped('');
      return;
    }
    apply((pr) => addWall(pr, last, p, { thickness: wallThickness, kind: wallKind }).p);
    track('wall_drawn');
    if (closes) {
      // ciclo chiuso: nuova stanza dai nodi della catena
      apply((pr) => {
        const ids = chain.pts.map((q) => pr.nodes.find((n) => dist(n, q) < 0.6)!.id);
        const room = { id: uid('r'), name: `Stanza ${pr.rooms.length + 1}`, floor: 'parquet' as const, nodeIds: ids };
        return { ...pr, rooms: [...pr.rooms, room] };
      }, false);
      track('room_closed');
      finishChain();
      return;
    }
    setChain({ ...chain, pts: [...chain.pts, p] });
    setTyped('');
  };

  // ---------- puntatore ----------
  const onDown = (e: React.PointerEvent) => {
    // un clic nella pianta toglie il fuoco ai pulsanti, così Invio e le cifre arrivano all'editor
    (document.activeElement as HTMLElement | null)?.blur?.();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, v(e.clientX, e.clientY));
    downAt.current = { x: e.clientX, y: e.clientY };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      drag.current = { mode: 'pinch', d0: dist(a, b), t, mid: mul(add(a, b), 0.5) };
      return;
    }
    const w = toW(e);
    const hit = hitOf(e);
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, t };
      return;
    }
    if (isChain) {
      const from = chain?.pts[chain.pts.length - 1];
      addChainPoint(snapPt(w, from, e.shiftKey).p);
      return;
    }
    if (tool === 'room' || tool === 'terrace' || tool === 'garden' || tool === 'roof') {
      const p = snapPt(w).p;
      drag.current = { mode: 'room-rect', start: p, cur: p };
      return;
    }
    if (tool === 'door' || tool === 'sliding' || tool === 'gap' || tool === 'window' || tool === 'window-fixed') {
      const r = addOpeningAt(project, tool, w);
      if (r) {
        apply(() => r.p);
        select({ kind: 'opening', id: r.id });
        setTool('select');
      }
      return;
    }
    if (tool === 'pillar' || tool === 'radiator' || tool === 'outlet' || tool === 'obstacle' || tool === 'closet') {
      const r = addFixtureAt(project, tool, snapPt(w).p);
      apply(() => r.p);
      select({ kind: 'fixture', id: r.id });
      setTool('select');
      return;
    }
    if (tool === 'place' && placeType) {
      const it = newItem(placeType, w.x, w.y, 0);
      // un clic dentro la stanza basta: letti, armadi e divani si appoggiano al muro più vicino (entro 1,5 m)
      apply((p) => addItem(p, it, 150));
      select({ kind: 'item', id: it.id });
      track('item_placed', { type: placeType });
      setTool('select');
      // il mobile appena messo è uno «spazio»: si passa subito ai prodotti che ci stanno
      if (defOf(placeType).catalog) useStore.getState().set({ panel: 'products' });
      return;
    }
    if (tool === 'measure') {
      const p = snapPt(w).p;
      if (!measure) setMeasure(p);
      else {
        const d: Dimension = { id: uid('d'), a: measure, b: p, offset: 0, measured: false };
        apply((pr) => ({ ...pr, dims: [...pr.dims, d] }));
        select({ kind: 'dim', id: d.id });
        setMeasure(null);
      }
      return;
    }
    if (tool === 'calibrate') {
      const pts = [...calib, w];
      if (pts.length === 2) {
        setCalibAsk({ a: pts[0], b: pts[1] });
        setCalib([]);
      } else setCalib(pts);
      return;
    }
    // selezione
    if (!hit) {
      select(null);
      drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, t };
      return;
    }
    if (hit.k === 'quote') {
      const wl = project.walls.find((x) => x.id === hit.id)!;
      const g = wallGeom(project, wl);
      const cur = Number((e.target as Element).closest('[data-len]')?.getAttribute('data-len') ?? g.length);
      const r = svgRef.current!.getBoundingClientRect();
      setQuote({ wallId: hit.id, value: String(Math.round(cur * 10) / 10).replace('.', ','), current: cur, at: v(Math.min(e.clientX - r.left, r.width - 230), Math.min(e.clientY - r.top, r.height - 150)) });
      return;
    }
    // col dito: un elemento non ancora selezionato non si sposta mai. Il primo tocco lo seleziona,
    // il trascinamento sposta la vista; solo quando è selezionato (anello attorno) il dito lo porta con sé.
    const touch = e.pointerType !== 'mouse';
    const already = useStore.getState().sel?.id === hit.id;
    if (touch && !already && (hit.k === 'item' || hit.k === 'fixture' || hit.k === 'wall' || hit.k === 'opening')) {
      drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, t, tap: { kind: hit.k, id: hit.id } };
      return;
    }
    if (hit.k === 'room' || (hit.k === 'item' && project.items.find((i) => i.id === hit.id)?.fixed && useStore.getState().sel?.id !== hit.id)) {
      drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, t, tap: { kind: hit.k, id: hit.id } };
      return;
    }
    select({ kind: hit.k as never, id: hit.id });
    if (hit.k === 'item') {
      const it = project.items.find((i) => i.id === hit.id)!;
      if (!it.fixed) drag.current = { mode: 'item', id: it.id, start: w, orig: { x: it.x, y: it.y }, moved: false };
    } else if (hit.k === 'fixture') {
      const f = project.fixtures.find((i) => i.id === hit.id)!;
      drag.current = { mode: 'fixture', id: f.id, start: w, orig: { x: f.x, y: f.y }, moved: false };
    } else if (hit.k === 'node') {
      drag.current = { mode: 'node', id: hit.id, moved: false };
    } else if (hit.k === 'wall') {
      const wl = project.walls.find((x) => x.id === hit.id)!;
      const g = wallGeom(project, wl);
      drag.current = { mode: 'wall', id: hit.id, start: w, a: g.a, b: g.b, moved: false };
    } else if (hit.k === 'opening') {
      drag.current = { mode: 'opening', id: hit.id, moved: false };
    }
  };

  const onMove = (e: React.PointerEvent) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, v(e.clientX, e.clientY));
    const w = toW(e);
    const dr = drag.current;
    if (dr?.mode === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const k = dist(a, b) / dr.d0;
      const r = svgRef.current!.getBoundingClientRect();
      const mx = dr.mid.x - r.left;
      const my = dr.mid.y - r.top;
      // due dita: allargando si ingrandisce, spostandole insieme si trascina la pianta
      const now = mul(add(a, b), 0.5);
      if (useStore.getState().sel && tool === 'select') select(null);
      const s = Math.min(6, Math.max(0.08, dr.t.s * k));
      setT({ s, tx: now.x - r.left - ((mx - dr.t.tx) / dr.t.s) * s, ty: now.y - r.top - ((my - dr.t.ty) / dr.t.s) * s });
      return;
    }
    const from = isChain ? chain?.pts[chain.pts.length - 1] : undefined;
    const sp = snapPt(w, from, e.shiftKey);
    setCursor(isChain || tool === 'room' || tool === 'terrace' || tool === 'garden' || tool === 'roof' || tool === 'measure' ? sp.p : w);
    setGuides(isChain || tool === 'room' || tool === 'terrace' || tool === 'garden' || tool === 'roof' || dr?.mode === 'node' ? sp.g : {});
    if (!dr) return;
    if (dr.mode === 'pan') {
      setT({ ...dr.t, tx: dr.t.tx + e.clientX - dr.sx, ty: dr.t.ty + e.clientY - dr.sy });
      // muovere la vista chiude l'anello di azioni dell'elemento selezionato
      if (Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) >= 8 && useStore.getState().sel && tool === 'select') select(null);
      return;
    }
    if (dr.mode === 'room-rect') {
      drag.current = { ...dr, cur: sp.p };
      force((n) => n + 1);
      return;
    }
    const begin = () => {
      if (!('moved' in dr) || dr.moved) return;
      checkpoint();
      dr.moved = true;
    };
    // il dito deve muoversi davvero (8 px) prima che l'oggetto parta: un tocco tremolante non sposta niente
    if ('moved' in dr && !dr.moved && e.pointerType !== 'mouse' && downAt.current && Math.hypot(e.clientX - downAt.current.x, e.clientY - downAt.current.y) < 8) return;
    if (dr.mode === 'item') {
      begin();
      let to: string[] = [];
      let wall = false;
      apply((p) => {
        const r = dragTo(p, dr.id, dr.orig.x + w.x - dr.start.x, dr.orig.y + w.y - dr.start.y, e.shiftKey);
        to = r.to;
        wall = r.wall;
        return r.p;
      }, false);
      const lf = useStore.getState().lift;
      if (!lf || lf.snapTo.join() !== to.join() || lf.wall !== wall) useStore.getState().set({ lift: { id: dr.id, snapTo: to, wall } });
    } else if (dr.mode === 'fixture') {
      begin();
      apply((p) => {
        const f = p.fixtures.find((i) => i.id === dr.id)!;
        let next: Fixture = { ...f, x: dr.orig.x + w.x - dr.start.x, y: dr.orig.y + w.y - dr.start.y };
        if (!e.shiftKey && f.kind !== 'pillar') next = snapToWall(p, next, 18) ?? next;
        return { ...p, fixtures: p.fixtures.map((i) => (i.id === dr.id ? next : i)) };
      }, false);
    } else if (dr.mode === 'node') {
      begin();
      apply((p) => moveNode(p, dr.id, sp.p), false);
    } else if (dr.mode === 'wall') {
      begin();
      const g = wallGeom(project, project.walls.find((x) => x.id === dr.id)!);
      const k = Math.round((w.x - dr.start.x) * g.n.x + (w.y - dr.start.y) * g.n.y);
      const shift = mul(g.n, k);
      apply((p) => {
        const wl = p.walls.find((x) => x.id === dr.id)!;
        return moveNode(moveNode(p, wl.a, add(dr.a, shift)), wl.b, add(dr.b, shift));
      }, false);
    } else if (dr.mode === 'opening') {
      begin();
      apply((p) => slideOpening(p, dr.id, w), false);
    }
  };

  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    const dr = drag.current;
    drag.current = null;
    if (useStore.getState().lift) useStore.getState().set({ lift: null });
    if (dr?.mode === 'pan' && dr.tap && Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) < 8) select(dr.tap);
    if (dr?.mode === 'room-rect') {
      const a = dr.start;
      const b = dr.cur;
      if (tool === 'roof' && Math.abs(a.x - b.x) > 40 && Math.abs(a.y - b.y) > 40) {
        apply((pr) => addRoof(pr, a, b, 'gable').p);
        useStore.getState().set({ lowWalls: false });
        setTool('select');
        window.dispatchEvent(new CustomEvent('cista-roof', { detail: (useStore.getState().project.roofs ?? []).slice(-1)[0]?.id }));
      } else if (tool === 'garden' && Math.abs(a.x - b.x) > 40 && Math.abs(a.y - b.y) > 40) {
        let rid = '';
        apply((pr) => {
          const r = addGarden(pr, a, b);
          rid = r.roomId;
          return r.p;
        });
        if (rid) select({ kind: 'room', id: rid });
        setTool('select');
      } else if (tool === 'terrace' && Math.abs(a.x - b.x) > 40 && Math.abs(a.y - b.y) > 40) {
        let rid = '';
        apply((pr) => {
          const r = addTerrace(pr, a, b, 'metal');
          rid = r.roomId;
          return r.p;
        });
        if (rid) select({ kind: 'room', id: rid });
        track('room_closed');
        setTool('select');
      } else if (Math.abs(a.x - b.x) > 40 && Math.abs(a.y - b.y) > 40) {
        const corners = [a, v(b.x, a.y), b, v(a.x, b.y)];
        apply((pr) => {
          let p = pr;
          for (let i = 0; i < 4; i++) p = addWall(p, corners[i], corners[(i + 1) % 4], { thickness: wallThickness, kind: wallKind }).p;
          const ids = corners.map((c) => p.nodes.find((n) => dist(n, c) < 0.6)!.id);
          return { ...p, rooms: [...p.rooms, { id: uid('r'), name: `Stanza ${p.rooms.length + 1}`, floor: 'parquet', nodeIds: ids }] };
        });
        track('room_closed');
        setTool('select');
      }
      force((n) => n + 1);
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    const s = Math.min(6, Math.max(0.08, t.s * Math.exp(-e.deltaY * 0.0015)));
    setT({ s, tx: mx - ((mx - t.tx) / t.s) * s, ty: my - ((my - t.ty) / t.s) * s });
  };

  // ---------- tastiera ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (isChain && chain) {
        // cifre, virgola e, dopo un numero, le unità «m»/«mm» (es. 2,4m o 2400mm)
        if (/^[0-9]$/.test(e.key) || e.key === ',' || e.key === '.' || (typed && e.key === 'm')) {
          e.stopImmediatePropagation();
          setTyped((s) => s + (e.key === '.' ? ',' : e.key));
          e.preventDefault();
          return;
        }
        if (e.key === 'Backspace') {
          setTyped((s) => s.slice(0, -1));
          e.preventDefault();
          return;
        }
        if (e.key === 'Enter' && typed && cursor) {
          const last = chain.pts[chain.pts.length - 1];
          const dir = norm(sub(cursor, last));
          const len = parseLength(typed);
          if (len > 0) addChainPoint(add(last, mul(dir, len)));
          e.preventDefault();
          return;
        }
      }
      if (e.key === 'Escape') {
        if (chain) finishChain();
        setMeasure(null);
        setCalib([]);
        setTool('select');
        drag.current = null;
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  // ---------- dati derivati ----------
  const bad = useMemo(() => collisions(project), [project]);
  const issues = useMemo(() => usageIssues(project), [project]);
  const selItem = sel?.kind === 'item' ? project.items.find((i) => i.id === sel.id) : undefined;
  const clr = useMemo(() => (selItem ? clearances(project, selItem) : []), [project, selItem]);
  const fs = (px: number) => px / t.s;

  // posizione sullo schermo del mobile selezionato: i pulsanti delle azioni gli girano intorno
  useEffect(() => {
    const el = svgRef.current;
    const selRoom = sel?.kind === 'room' ? project.rooms.find((r) => r.id === sel.id) : undefined;
    const selWall = sel?.kind === 'wall' ? project.walls.find((w) => w.id === sel.id) : undefined;
    const selOpen = sel?.kind === 'opening' ? project.openings.find((o) => o.id === sel.id) : undefined;
    const wallAt = (wallId: string, s: number | null, r: number) => {
      const w = project.walls.find((x) => x.id === wallId);
      if (!w) return null;
      const g = wallGeom(project, w);
      const k = s ?? g.length / 2;
      return { x: g.a.x + g.dir.x * k, y: g.a.y + g.dir.y * k, r };
    };
    const at = selOpen
      ? wallAt(selOpen.wallId, selOpen.offset, selOpen.width / 2)
      : selWall
        ? wallAt(selWall.id, null, 0)
        : selItem
      ? { x: selItem.x, y: selItem.y, r: Math.hypot(selItem.w, selItem.d) / 2 }
      : selRoom
        ? (() => {
            const poly = roomPolygon(project, selRoom);
            return poly.length > 2 ? { ...labelPoint(poly), r: 0 } : null;
          })()
        : null;
    if (!at || !el) return setAnchor(null);
    const b = el.getBoundingClientRect();
    setAnchor({ x: b.left + t.tx + at.x * t.s, y: b.top + t.ty + at.y * t.s, r: Math.max(at.r * t.s, selRoom || selWall || selOpen ? 30 : 0) });
  }, [selItem, sel, project.rooms, project.nodes, project.openings, project.walls, t]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => setAnchor(null), []);

  const roomDrag = drag.current?.mode === 'room-rect' ? drag.current : null;
  const lastChain = chain?.pts[chain.pts.length - 1];
  const previewEnd = (() => {
    if (!lastChain || !cursor) return null;
    if (!typed) return cursor;
    const len = parseLength(typed);
    return len > 0 ? add(lastChain, mul(norm(sub(cursor, lastChain)), len)) : cursor;
  })();

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <svg
        ref={svgRef}
        className="plan"
        data-testid="plan" data-chain={chain ? "1" : undefined}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={onWheel}
        onDoubleClick={() => chain && finishChain()}
        style={{ cursor: tool === 'select' ? 'default' : 'crosshair' }}
      >
        <defs>
          <marker id="quote-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill="var(--accent)" />
          </marker>
          <pattern id="grid" width={50} height={50} patternUnits="userSpaceOnUse">
            <path d="M50 0H0V50" fill="none" stroke="var(--line)" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
          </pattern>
        </defs>
        <g transform={`translate(${t.tx} ${t.ty}) scale(${t.s})`}>
          <rect x={-5000} y={-5000} width={10000} height={10000} fill="url(#grid)" />
          {project.background?.visible && (
            <image
              href={project.background.src}
              x={project.background.x}
              y={project.background.y}
              width={project.background.naturalW * project.background.scale}
              height={project.background.naturalH * project.background.scale}
              opacity={project.background.opacity}
              preserveAspectRatio="none"
              style={{ pointerEvents: 'none' }}
            />
          )}
          <LevelBelow p={project} />
          <Rooms p={project} sel={sel} fs={fs} />
          {project.fixtures.map((f) => (
            <FixtureShape key={f.id} f={f} selected={sel?.kind === 'fixture' && sel.id === f.id} fs={fs} showZone={showZones} showLabel={t.s > 1.3 || (sel?.kind === 'fixture' && sel.id === f.id)} />
          ))}
          {/* in pianta: le sedie infilate sotto il tavolo stanno sotto il piano, la TV e le lampade sopra il loro mobile */}
          {[...project.items].sort((a, b) => layer(a) - layer(b)).map((it) => (
            <ItemShape key={it.id} it={it} selected={sel?.kind === 'item' && sel.id === it.id} bad={bad.has(it.id)} showZone={showZones || (sel?.kind === 'item' && sel.id === it.id)} fs={fs} />
          ))}
          {/* spazio d'uso che manca: la zona occupata (ante, sedia, lato del letto, passaggio) in rosso tratteggiato */}
          {issues.map((i) =>
            i.zone ? (
              <rect
                key={i.id}
                data-testid="usage-zone"
                x={-i.zone.w / 2}
                y={-i.zone.d / 2}
                width={i.zone.w}
                height={i.zone.d}
                transform={`translate(${i.zone.cx} ${i.zone.cy}) rotate(${i.zone.rot})`}
                fill={i.level === 'no' ? 'var(--no)' : 'var(--warn)'}
                fillOpacity={0.14}
                stroke={i.level === 'no' ? 'var(--no)' : 'var(--warn)'}
                strokeDasharray="5 3"
                strokeWidth={1.2}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            ) : null,
          )}
          {lift && <SnapTargets p={project} ids={lift.snapTo} />}
          <Walls p={project} sel={sel} fs={fs} tool={tool} />
          <RoofOutlines p={project} fs={fs} />
          <RoomLabels p={project} fs={fs} />
          {project.dims.map((d) => (
            <DimLine key={d.id} d={d} fs={fs} selected={sel?.kind === 'dim' && sel.id === d.id} />
          ))}
          {clr.map((c, i) => (
            <g key={i} pointerEvents="none">
              <line x1={c.from.x} y1={c.from.y} x2={c.to.x} y2={c.to.y} stroke="var(--ink)" strokeWidth={1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
              <Label at={mul(add(c.from, c.to), 0.5)} text={fmtCm(c.value)} fs={fs} color="var(--accent)" boxed size={11} />
            </g>
          ))}
          {/* anteprime degli strumenti */}
          {guides.x != null && <line x1={guides.x} y1={-5000} x2={guides.x} y2={5000} stroke="var(--accent)" strokeWidth={0.6} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />}
          {guides.y != null && <line x1={-5000} y1={guides.y} x2={5000} y2={guides.y} stroke="var(--accent)" strokeWidth={0.6} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />}
          {isChain && lastChain && previewEnd && (
            <g pointerEvents="none">
              <line x1={lastChain.x} y1={lastChain.y} x2={previewEnd.x} y2={previewEnd.y} stroke="var(--accent)" strokeWidth={wallThickness} strokeOpacity={0.35} />
              <line x1={lastChain.x} y1={lastChain.y} x2={previewEnd.x} y2={previewEnd.y} stroke="var(--accent)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
              <Label at={mul(add(lastChain, previewEnd), 0.5)} text={typed ? (/m/.test(typed) ? typed : `${typed} cm`) : `${fmtCm(dist(lastChain, previewEnd))} cm`} fs={fs} color="var(--accent)" boxed />
            </g>
          )}
          {chain?.pts.map((q, i) => <circle key={i} cx={q.x} cy={q.y} r={fs(4)} fill="var(--accent)" />)}
          {roomDrag && (
            <g pointerEvents="none">
              <rect
                x={Math.min(roomDrag.start.x, roomDrag.cur.x)}
                y={Math.min(roomDrag.start.y, roomDrag.cur.y)}
                width={Math.abs(roomDrag.cur.x - roomDrag.start.x)}
                height={Math.abs(roomDrag.cur.y - roomDrag.start.y)}
                fill="var(--accent-soft)"
                stroke="var(--accent)"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
              <Label
                at={mul(add(roomDrag.start, roomDrag.cur), 0.5)}
                text={`${fmtCm(Math.abs(roomDrag.cur.x - roomDrag.start.x))} × ${fmtCm(Math.abs(roomDrag.cur.y - roomDrag.start.y))} cm`}
                fs={fs}
                color="var(--accent)"
                boxed
              />
            </g>
          )}
          {measure && cursor && (
            <g pointerEvents="none">
              <line x1={measure.x} y1={measure.y} x2={cursor.x} y2={cursor.y} stroke="var(--accent)" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
              <Label at={mul(add(measure, cursor), 0.5)} text={`${fmtCm(dist(measure, cursor))} cm`} fs={fs} color="var(--accent)" boxed />
            </g>
          )}
          {calib.map((q, i) => <circle key={i} cx={q.x} cy={q.y} r={fs(5)} fill="var(--warn)" />)}
          {quote && quotePrev && <QuotePreview project={project} wallId={quote.wallId} delta={quotePrev.len - quote.current} end={quotePrev.end} fs={fs} />}
        </g>
      </svg>
      {quote && (
        <QuoteEditor
          q={quote}
          onPreview={(len, end) => setQuotePrev(len > 0 ? { len, end } : null)}
          onClose={() => {
            setQuote(null);
            setQuotePrev(null);
          }}
          onApply={(len, end) => {
            setQuotePrev(null);
            const delta = len - quote.current;
            if (Math.abs(delta) > 0.05) apply((p) => changeWallLength(p, quote.wallId, delta, end));
            setQuote(null);
          }}
        />
      )}
      {calibAsk && (
        <CalibDialog
          len={dist(calibAsk.a, calibAsk.b)}
          onCancel={() => setCalibAsk(null)}
          onOk={(real) => {
            const k = real / dist(calibAsk.a, calibAsk.b);
            apply((p) =>
              p.background
                ? {
                    ...p,
                    background: {
                      ...p.background,
                      scale: p.background.scale * k,
                      x: calibAsk.a.x - (calibAsk.a.x - p.background.x) * k,
                      y: calibAsk.a.y - (calibAsk.a.y - p.background.y) * k,
                    },
                  }
                : p,
            );
            setCalibAsk(null);
            setTool('select');
          }}
        />
      )}
      <div className="overlay-btns">
        <button className="btn small" onClick={() => setT((x) => ({ ...x, s: Math.min(6, x.s * 1.25) }))} aria-label="Ingrandisci">
          +
        </button>
        <button className="btn small" onClick={() => setT((x) => ({ ...x, s: Math.max(0.08, x.s / 1.25) }))} aria-label="Riduci">
          −
        </button>
        <span className="btn small" style={{ pointerEvents: 'none' }}>
          scala {Math.round(t.s * 100)} px/m
        </span>
      </div>
    </div>
  );
}

// ---------- componenti di disegno ----------

function Label({ at, text, fs, color = 'var(--ink)', boxed, size = 12, weight = 600 }: { at: Vec; text: string; fs: (n: number) => number; color?: string; boxed?: boolean; size?: number; weight?: number }) {
  // le misure in evidenza sono un pezzo di metro giallo con la cifra in inchiostro
  if (boxed) {
    const h = fs(size + 7);
    const w = fs(size * 0.5 * text.length + 10);
    return (
      <g pointerEvents="none">
        <rect x={at.x - w / 2} y={at.y - h / 2} width={w} height={h} rx={fs(2)} fill="var(--brand)" stroke="var(--brand-ink)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
        <text x={at.x} y={at.y} fontSize={fs(size)} fontWeight={700} fill="var(--brand-ink)" textAnchor="middle" dominantBaseline="central">
          {text}
        </text>
      </g>
    );
  }
  return (
    <text
      x={at.x}
      y={at.y}
      fontSize={fs(size)}
      fontWeight={weight}
      fill={color}
      textAnchor="middle"
      dominantBaseline="central"
      style={{ paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: fs(3.5), strokeLinejoin: 'round' }}
      pointerEvents="none"
    >
      {text}
    </text>
  );
}

/** in pianta il pavimento è una velatura del suo colore: si capisce a colpo d'occhio dove c'è legno o pietra */
const FLOOR: Record<string, string> = Object.fromEntries(FLOORS.map((f) => [f.id, `color-mix(in srgb, ${f.swatch} ${f.outdoor ? 48 : 26}%, var(--floor-parquet))`]));

/** il piano di sotto, a tratto leggero: aiuta a mettere i muri e la scala nello stesso punto */
function LevelBelow({ p }: { p: Project }) {
  const all = allLevels(p);
  const cur = all.findIndex((l) => l.active);
  const below = cur > 0 ? all[cur - 1] : null;
  if (!below) return null;
  const q = { ...p, ...below.data };
  return (
    <g opacity={0.22} pointerEvents="none" data-testid="plan-level-below">
      {q.walls.map((w) => {
        const g = wallGeom(q, w);
        return <line key={w.id} x1={g.a.x} y1={g.a.y} x2={g.b.x} y2={g.b.y} stroke="var(--ink)" strokeWidth={w.thickness} strokeDasharray="6 6" />;
      })}
    </g>
  );
}


function Rooms({ p, sel, fs }: { p: Project; sel: ReturnType<typeof useStore.getState>['sel']; fs: (n: number) => number }) {
  return (
    <g>
      {p.rooms.map((r) => {
        const poly = roomPolygon(p, r);
        if (poly.length < 3) return null;
        const selected = sel?.kind === 'room' && sel.id === r.id;
        return (
          <g key={r.id}>
            <polygon data-k="room" data-id={r.id} points={poly.map((q) => `${q.x},${q.y}`).join(' ')} fill={FLOOR[r.floor]} stroke={selected ? 'var(--ink)' : 'none'} strokeWidth={2} vectorEffect="non-scaling-stroke" />
            {selected &&
              poly.map((a, i) => {
                const b = poly[(i + 1) % poly.length];
                const mid = mul(add(a, b), 0.5);
                const nrm = norm(perp(sub(b, a)));
                // per le stanze disegnate, il lato interno corrisponde a un muro: la quota si può modificare
                const wallId = r.nodeIds
                  ? p.walls.find((w) => {
                      const n1 = r.nodeIds![i];
                      const n2 = r.nodeIds![(i + 1) % r.nodeIds!.length];
                      return (w.a === n1 && w.b === n2) || (w.a === n2 && w.b === n1);
                    })?.id
                  : undefined;
                const at = add(mid, mul(nrm, fs(12)));
                return (
                  <g key={i} data-k={wallId ? 'quote' : undefined} data-id={wallId} data-len={dist(a, b)} style={{ cursor: wallId ? 'pointer' : 'default' }}>
                    <Label at={at} text={fmtCm(dist(a, b))} fs={fs} color="var(--accent)" boxed />
                    {wallId && <circle cx={at.x} cy={at.y} r={fs(14)} fill="transparent" />}
                  </g>
                );
              })}
          </g>
        );
      })}
    </g>
  );
}

/** tetti visti dall'alto: gronda tratteggiata, colmi e displuvi a linea sottile */
function RoofOutlines({ p, fs }: { p: Project; fs: (n: number) => number }) {
  const roofs = p.roofs ?? [];
  if (!roofs.length) return null;
  return (
    <g pointerEvents="none" data-k="roofs">
      {roofs.map((r) => {
        const { faces } = roofFaces(r);
        return (
          <g key={r.id} data-roof={r.id}>
            {faces.map((f, i) =>
              f.pts.map((a, k) => {
                const b = f.pts[(k + 1) % f.pts.length];
                return (
                  <line
                    key={`${i}-${k}`}
                    x1={a[0]}
                    y1={a[1]}
                    x2={b[0]}
                    y2={b[1]}
                    stroke="var(--pic-clay, #b5643c)"
                    strokeWidth={fs(f.edge[k] ? 1.6 : 1.1)}
                    strokeDasharray={f.edge[k] ? `${fs(7)} ${fs(5)}` : undefined}
                    opacity={0.85}
                  />
                );
              }),
            )}
          </g>
        );
      })}
    </g>
  );
}

function RoomLabels({ p, fs }: { p: Project; fs: (n: number) => number }) {
  return (
    <g pointerEvents="none">
      {p.rooms.map((r) => {
        const poly = roomPolygon(p, r);
        if (poly.length < 3) return null;
        const c = labelPoint(poly);
        // il nome compare solo se ci sta nella stanza, alla scala attuale; altrimenti resta la superficie (o niente)
        const xs = poly.map((q) => q.x);
        const ys = poly.map((q) => q.y);
        const roomW = (Math.max(...xs) - Math.min(...xs)) / fs(1);
        const roomH = (Math.max(...ys) - Math.min(...ys)) / fs(1);
        const nameW = r.name.length * 7.6 + 8;
        const area = `${roomArea(p, r).toFixed(1).replace('.', ',')} m²`;
        if (roomH < 22 || roomW < 40) return null;
        if (roomW < nameW || roomH < 40) return <Label key={r.id} at={c} text={area} fs={fs} size={11.5} weight={500} color="var(--muted)" />;
        return (
          <g key={r.id}>
            <Label at={v(c.x, c.y - fs(8))} text={r.name} fs={fs} size={14} weight={700} />
            <Label at={v(c.x, c.y + fs(9))} text={area} fs={fs} size={11.5} weight={500} color="var(--muted)" />
          </g>
        );
      })}
    </g>
  );
}

/** bordi dei terrazzi: chiari e sottili, si distinguono dai muri pieni */
const RAIL_FILL = { parapet: '#a9acb2', metal: 'var(--panel)', glass: '#dbe9ef', wood: '#c69c6d', hedge: '#7f9f5a', net: '#dde8d6' } as const;

function Walls({ p, sel, fs, tool }: { p: Project; sel: ReturnType<typeof useStore.getState>['sel']; fs: (n: number) => number; tool: Tool }) {
  return (
    <g>
      {p.walls.map((w) => {
        const g = wallGeom(p, w);
        const ang = (Math.atan2(g.dir.y, g.dir.x) * 180) / Math.PI;
        const selected = sel?.kind === 'wall' && sel.id === w.id;
        return (
          <g key={w.id}>
            {solidSpans(p, w).map((s, i) => {
              const c = add(g.a, mul(g.dir, (s.s0 + s.s1) / 2));
              return (
                <rect
                  key={i}
                  data-k="wall"
                  data-id={w.id}
                  x={-(s.s1 - s.s0) / 2}
                  y={-w.thickness / 2}
                  width={s.s1 - s.s0}
                  height={w.thickness}
                  transform={`translate(${c.x} ${c.y}) rotate(${ang})`}
                  fill={selected ? 'var(--accent)' : w.rail ? RAIL_FILL[w.rail] : 'var(--wall)'}
                  stroke={w.rail && !selected ? 'var(--wall)' : undefined}
                  strokeWidth={w.rail ? 1.4 : undefined}
                  vectorEffect={w.rail ? 'non-scaling-stroke' : undefined}
                  strokeDasharray={w.rail === 'metal' ? '5 3' : undefined}
                />
              );
            })}
            {p.openings
              .filter((o) => o.wallId === w.id)
              .map((o) => (
                <OpeningShape key={o.id} o={o} p={p} selected={sel?.kind === 'opening' && sel.id === o.id} />
              ))}
            {selected && (
              <g data-k="quote" data-id={w.id} data-len={g.length} style={{ cursor: 'pointer' }}>
                <Label at={add(mul(add(g.a, g.b), 0.5), mul(g.n, w.thickness / 2 + fs(14)))} text={`${fmtCm(g.length)} (asse)`} fs={fs} color="var(--accent)" boxed />
                <circle cx={(g.a.x + g.b.x) / 2 + g.n.x * (w.thickness / 2 + fs(14))} cy={(g.a.y + g.b.y) / 2 + g.n.y * (w.thickness / 2 + fs(14))} r={fs(16)} fill="transparent" />
              </g>
            )}
          </g>
        );
      })}
      {(tool === 'select' || tool === 'wall' || tool === 'fence') &&
        p.nodes.map((n) => {
          const used = p.walls.some((w) => w.a === n.id || w.b === n.id);
          if (!used) return null;
          const show = sel?.kind === 'wall' && p.walls.some((w) => w.id === sel.id && (w.a === n.id || w.b === n.id));
          return (
            <circle
              key={n.id}
              data-k="node"
              data-id={n.id}
              cx={n.x}
              cy={n.y}
              r={fs(show ? 6 : 4)}
              fill={show ? 'var(--panel)' : 'transparent'}
              stroke={show ? 'var(--accent)' : 'transparent'}
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              style={{ cursor: 'move' }}
            />
          );
        })}
    </g>
  );
}

function OpeningShape({ o, p, selected }: { o: Opening; p: Project; selected: boolean }) {
  const w = p.walls.find((x) => x.id === o.wallId)!;
  const g = wallGeom(p, w);
  const s0 = o.offset - o.width / 2;
  const s1 = o.offset + o.width / 2;
  const at = (s: number, off = 0) => add(add(g.a, mul(g.dir, s)), mul(g.n, off));
  const stroke = selected ? 'var(--accent)' : 'var(--ink)';
  const line = (a: Vec, b: Vec, sw = 0.9, extra: Record<string, unknown> = {}) => (
    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={stroke} strokeWidth={sw} vectorEffect="non-scaling-stroke" pointerEvents="none" {...extra} />
  );
  // area da toccare più larga del muro sottile: col dito si prende anche un tramezzo da 8 cm
  const reach = Math.max(g.half, 16);
  const hit = (
    <polygon
      data-k="opening"
      data-id={o.id}
      data-testid={`opening-${o.kind}`}
      points={[at(s0, -reach), at(s1, -reach), at(s1, reach), at(s0, reach)].map((q) => `${q.x},${q.y}`).join(' ')}
      fill={selected ? 'var(--accent-soft)' : 'transparent'}
      style={{ cursor: 'pointer' }}
    />
  );
  // anta a battente: cerniera in `hs`, chiusa verso `os`, aperta a 90° sul lato `side`
  const leaf = (hs: number, os: number, len: number) => {
    const face = g.half * o.side;
    const hinge = at(hs, face);
    const leafEnd = add(hinge, mul(g.n, o.side * len));
    const other = at(os, face);
    const cr = (leafEnd.x - hinge.x) * (other.y - hinge.y) - (leafEnd.y - hinge.y) * (other.x - hinge.x);
    return (
      <>
        {line(hinge, leafEnd, 2.2)}
        <path d={`M${leafEnd.x},${leafEnd.y} A${len},${len} 0 0 ${cr > 0 ? 1 : 0} ${other.x},${other.y}`} fill="none" stroke="var(--muted)" strokeWidth={0.8} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" pointerEvents="none" />
      </>
    );
  };
  if (o.kind === 'window' || o.kind === 'window-fixed') {
    const mech = o.kind === 'window-fixed' ? 'fixed' : (o.mech ?? 'swing');
    return (
      <g>
        {hit}
        {[-g.half, -g.half / 3, g.half / 3, g.half].map((off, i) => (
          <g key={i}>{line(at(s0, off), at(s1, off))}</g>
        ))}
        {mech === 'slide' && (
          <>
            {line(at(s0, -g.half / 6), at(o.offset + o.width * 0.1, -g.half / 6), 2)}
            {line(at(o.offset - o.width * 0.1, g.half / 6), at(s1, g.half / 6), 2)}
          </>
        )}
        {mech === 'swing' && o.sill <= 5 && (o.leaves === 2 ? <>{leaf(s0, o.offset, o.width / 2)}{leaf(s1, o.offset, o.width / 2)}</> : leaf(o.hinge === 'end' ? s1 : s0, o.hinge === 'end' ? s0 : s1, o.width))}
        {mech === 'swing' && o.leaves === 2 && o.sill > 5 && line(at(o.offset, -g.half), at(o.offset, g.half), 1.4)}
        {mech === 'tilt' && line(at(o.offset - o.width * 0.3, g.half * o.side), at(o.offset, (g.half + 12) * o.side), 0.9, { strokeDasharray: '3 3' })}
        {mech === 'tilt' && line(at(o.offset, (g.half + 12) * o.side), at(o.offset + o.width * 0.3, g.half * o.side), 0.9, { strokeDasharray: '3 3' })}
      </g>
    );
  }
  if (o.kind === 'gap') {
    return (
      <g>
        {hit}
        {line(at(s0, 0), at(s1, 0), 0.8, { strokeDasharray: '5 4' })}
      </g>
    );
  }
  if (o.kind === 'sliding') {
    // l'anta corre verso il lato della «cerniera»: a scomparsa dentro il muro, esterna davanti al muro
    const dir = o.hinge === 'end' ? 1 : -1;
    const open = o.width * 0.45;
    if (o.pocket) {
      const pocket0 = dir < 0 ? s0 - o.width : s1;
      const pocket1 = dir < 0 ? s0 : s1 + o.width;
      return (
        <g>
          {hit}
          {line(at(pocket0, 0), at(pocket1, 0), 1, { strokeDasharray: '4 3' })}
          {line(at(s0 + dir * open, 0), at(s1 + dir * open, 0), 2.4)}
        </g>
      );
    }
    const off = (g.half + 3) * o.side;
    return (
      <g>
        {hit}
        {line(at(s0 + dir * open, off), at(s1 + dir * open, off), 2.4)}
        {line(at(s1 + dir * open - dir * 6, off), at(s1 + dir * open + dir * 6, off), 0.8)}
      </g>
    );
  }
  return (
    <g>
      {hit}
      {o.leaves === 2 ? (
        <>
          {leaf(s0, o.offset, o.width / 2)}
          {leaf(s1, o.offset, o.width / 2)}
        </>
      ) : (
        leaf(o.hinge === 'end' ? s1 : s0, o.hinge === 'end' ? s0 : s1, o.width)
      )}
    </g>
  );
}

function FixtureShape({ f, selected, fs, showZone, showLabel }: { f: Fixture; selected: boolean; fs: (n: number) => number; showZone: boolean; showLabel: boolean }) {
  const tr = `translate(${f.x} ${f.y}) rotate(${f.rot})`;
  const sw = { strokeWidth: selected ? 2.2 : 1.1, vectorEffect: 'non-scaling-stroke' as const };
  const stroke = selected ? 'var(--accent)' : undefined;
  const common = { 'data-k': 'fixture', 'data-id': f.id };
  const body = (() => {
    switch (f.kind) {
      case 'pillar':
        return <rect {...common} x={-f.w / 2} y={-f.d / 2} width={f.w} height={f.d} fill="var(--wall)" stroke={stroke ?? 'var(--wall)'} {...sw} />;
      case 'radiator':
        return <rect {...common} x={-f.w / 2} y={-f.d / 2} width={f.w} height={f.d} fill="var(--sheet)" stroke={stroke ?? 'var(--rad)'} {...sw} />;
      case 'outlet':
        return <rect {...common} x={-Math.max(f.w, fs(8)) / 2} y={-f.d / 2} width={Math.max(f.w, fs(8))} height={Math.max(f.d, fs(4))} fill="var(--rad)" stroke={stroke} {...sw} />;
      case 'obstacle':
        return <rect {...common} x={-f.w / 2} y={-f.d / 2} width={f.w} height={f.d} fill="transparent" stroke={stroke ?? 'var(--muted)'} strokeDasharray="3 3" {...sw} />;
      case 'closet':
        return (
          <g>
            <rect {...common} x={-f.w / 2} y={-f.d / 2} width={f.w} height={f.d} fill="var(--sheet)" stroke={stroke ?? 'var(--muted)'} strokeDasharray="6 3" {...sw} />
            <line x1={-f.w / 2} y1={-f.d / 2} x2={f.w / 2} y2={f.d / 2} stroke="var(--muted)" strokeWidth={0.7} strokeDasharray="6 3" vectorEffect="non-scaling-stroke" pointerEvents="none" />
          </g>
        );
      default:
        return (
          <g>
            <rect {...common} x={-f.w / 2} y={-f.d / 2} width={f.w} height={f.d} fill="var(--panel)" stroke={stroke ?? 'var(--ink)'} {...sw} />
            {f.kind === 'appliance' && <line x1={-f.w / 2} y1={-f.d / 2} x2={f.w / 2} y2={f.d / 2} stroke="var(--muted)" strokeWidth={0.7} vectorEffect="non-scaling-stroke" pointerEvents="none" />}
          </g>
        );
    }
  })();
  const label =
    f.kind === 'obstacle' ? `${f.label.toLowerCase()} · da h ${fmtCm(f.z0)}` : f.kind === 'closet' || f.kind === 'kitchen' || f.kind === 'appliance' ? f.label.toLowerCase() : '';
  return (
    <g>
      <g transform={tr}>
        {body}
        {showZone && f.frontClearance ? (
          <rect x={-f.w / 2} y={f.d / 2} width={f.w} height={f.frontClearance} fill="var(--zone)" stroke="var(--accent)" strokeDasharray="3 3" strokeWidth={0.6} vectorEffect="non-scaling-stroke" pointerEvents="none" />
        ) : null}
      </g>
      {label && showLabel && <Label at={v(f.x, f.y)} text={label} fs={fs} size={10.5} weight={500} color="var(--muted)" />}
    </g>
  );
}

function ItemShape({ it, selected, bad, showZone, fs }: { it: Item; selected: boolean; bad: boolean; showZone: boolean; fs: (n: number) => number }) {
  const def = defOf(it.type);
  const parts = def.parts(it).slice().sort((a, b) => a.z + a.h - (b.z + b.h));
  const color = it.color ?? def.color;
  const stroke = bad ? 'var(--no)' : 'var(--ink)';
  return (
    <g transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`} data-k="item" data-id={it.id} style={{ cursor: it.fixed ? 'pointer' : 'move' }} data-testid={`item-${it.type}`}>
      {showZone &&
        zonesOf(it).map((z, i) => (
          <rect key={i} x={z.x - z.w / 2} y={z.y - z.d / 2} width={z.w} height={z.d} fill="var(--zone)" stroke="var(--accent)" strokeDasharray="3 3" strokeWidth={0.6} vectorEffect="non-scaling-stroke" pointerEvents="none" />
        ))}
      {parts.map((pt, i) => {
        // tavola tecnica: arredi a tratto su fondo carta, il selezionato evidenziato in giallo metro
        void color;
        const fill = selected ? 'var(--brand)' : pt.mat === 'cushion' ? 'var(--concrete)' : pt.mat === 'main' ? 'var(--bg)' : MAT_2D[pt.mat];
        const op = selected && pt.mat === 'cushion' ? 0.55 : 1;
        if (pt.ghost) {
          const g = { fill: selected ? 'var(--brand)' : 'none', fillOpacity: 0.18, stroke, strokeWidth: 0.9, strokeDasharray: '6 4', vectorEffect: 'non-scaling-stroke' as const, pointerEvents: 'none' as const };
          return pt.shape === 'cyl' ? <ellipse key={i} cx={pt.x} cy={pt.y} rx={pt.w / 2} ry={pt.d / 2} {...g} /> : <rect key={i} x={pt.x - pt.w / 2} y={pt.y - pt.d / 2} width={pt.w} height={pt.d} {...g} />;
        }
        if (pt.shape === 'cyl')
          return <ellipse key={i} cx={pt.x} cy={pt.y} rx={pt.w / 2} ry={pt.d / 2} fill={fill} fillOpacity={op} stroke={stroke} strokeWidth={0.9} vectorEffect="non-scaling-stroke" />;
        return (
          <rect key={i} x={pt.x - pt.w / 2} y={pt.y - pt.d / 2} width={pt.w} height={pt.d} rx={pt.shape === 'round' ? Math.min(4, pt.w / 4, pt.d / 4) : 0} fill={fill} fillOpacity={op} stroke={stroke} strokeWidth={0.9} vectorEffect="non-scaling-stroke" />
        );
      })}
      <rect x={-it.w / 2} y={-it.d / 2} width={it.w} height={it.d} fill="transparent" stroke={selected || bad ? stroke : 'transparent'} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      {selected && (
        <text y={-it.d / 2 - fs(10)} fontSize={fs(12)} textAnchor="middle" fill="var(--ink)" fontWeight={700} transform={`rotate(${-it.rot} 0 ${-it.d / 2 - fs(10)})`} pointerEvents="none" style={{ paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: fs(3.5) }}>
          {`${fmtCm(it.w)} × ${fmtCm(it.d)} · h ${fmtCm(it.h)}`}
        </text>
      )}
    </g>
  );
}

function DimLine({ d, fs, selected }: { d: Dimension; fs: (n: number) => number; selected: boolean }) {
  const dir = norm(sub(d.b, d.a));
  const n = perp(dir);
  const a = add(d.a, mul(n, d.offset));
  const b = add(d.b, mul(n, d.offset));
  const color = d.measured ? 'var(--accent)' : 'var(--est)';
  const len = dist(d.a, d.b);
  const text = d.label ?? `${d.measured ? '' : '≈'}${fmtCm(len)}`;
  // a pianta intera le quote corte si sovrapporrebbero: compaiono avvicinando la pianta (o se selezionate)
  if (!selected && len / fs(1) < (d.measured ? Math.max(56, text.length * 9) : 320)) return null;
  const tick = (q: Vec) => {
    const k = mul(add(dir, n), fs(4));
    return <line x1={q.x - k.x} y1={q.y - k.y} x2={q.x + k.x} y2={q.y + k.y} stroke={color} strokeWidth={1.3} vectorEffect="non-scaling-stroke" />;
  };
  const mid = mul(add(a, b), 0.5);
  const ang = (Math.atan2(dir.y, dir.x) * 180) / Math.PI;
  const up = ang > 90 || ang <= -90 ? ang + 180 : ang;
  return (
    <g data-k="dim" data-id={d.id} style={{ cursor: 'pointer' }}>
      {/* le linee della quota non prendono i tocchi: sotto ci sono i mobili. Si seleziona toccando il numero */}
      <g pointerEvents="none">
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={selected ? 2 : 0.9} strokeDasharray={d.measured ? undefined : '5 3'} vectorEffect="non-scaling-stroke" />
        {tick(a)}
        {tick(b)}
      </g>
      <text
        x={mid.x}
        y={mid.y}
        transform={`rotate(${up} ${mid.x} ${mid.y}) translate(0 ${-fs(6)})`}
        fontSize={fs(12.5)}
        fontWeight={d.measured ? 700 : 500}
        fill={color}
        textAnchor="middle"
        style={{ paintOrder: 'stroke', stroke: 'var(--sheet)', strokeWidth: fs(4), strokeLinejoin: 'round' }}
      >
        {text}
      </text>
    </g>
  );
}

function layer(it: Item) {
  if (!it.on) return 0;
  return it.type === 'tv' || it.type === 'table-lamp' ? 2 : -1;
}

/** anteprima della modifica di una quota: i muri che si spostano tratteggiati e una freccia sul lato che si muove */
function QuotePreview({ project, wallId, delta, end, fs }: { project: Project; wallId: string; delta: number; end: 'a' | 'b'; fs: (n: number) => number }) {
  const w = project.walls.find((x) => x.id === wallId);
  if (!w || Math.abs(delta) < 0.05) return null;
  const next = changeWallLength(project, wallId, delta, end);
  const moved = new Set(next.nodes.filter((n) => { const o = project.nodes.find((m) => m.id === n.id); return o && (Math.abs(o.x - n.x) > 0.01 || Math.abs(o.y - n.y) > 0.01); }).map((n) => n.id));
  const g0 = wallGeom(project, w);
  const from = end === 'b' ? g0.b : g0.a;
  const dir = end === 'b' ? g0.dir : mul(g0.dir, -1);
  const to = add(from, mul(dir, delta));
  return (
    <g pointerEvents="none">
      {next.walls
        .filter((x) => moved.has(x.a) || moved.has(x.b))
        .map((x) => {
          const g = wallGeom(next, x);
          return <line key={x.id} x1={g.a.x} y1={g.a.y} x2={g.b.x} y2={g.b.y} stroke="var(--accent)" strokeWidth={2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />;
        })}
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--accent)" strokeWidth={3} vectorEffect="non-scaling-stroke" markerEnd="url(#quote-arrow)" />
      <circle cx={from.x} cy={from.y} r={fs(6)} fill="var(--accent)" />
      <Label at={to} text={`${delta > 0 ? '+' : '−'}${fmtCm(Math.abs(delta))} cm`} fs={fs} color="var(--accent)" boxed />
    </g>
  );
}

function QuoteEditor({
  q,
  onClose,
  onApply,
  onPreview,
}: {
  q: { value: string; at: Vec; current: number };
  onClose: () => void;
  onApply: (len: number, end: 'a' | 'b') => void;
  onPreview: (len: number, end: 'a' | 'b') => void;
}) {
  const [val, setVal] = useState(q.value);
  const [end, setEnd] = useState<'a' | 'b'>('b');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.select(), []);
  const len = parseLength(val);
  useEffect(() => onPreview(len, end), [len, end]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="quote-edit" style={{ left: Math.max(4, q.at.x + 8), top: Math.max(4, q.at.y + 8) }}>
      <label className="eyebrow" htmlFor="quote-input">
        Misura esatta (cm, oppure 2,40 m o 2400 mm)
      </label>
      <input
        id="quote-input"
        ref={ref}
        autoFocus
        value={val}
        inputMode="decimal"
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && len > 0) onApply(len, end);
          if (e.key === 'Escape') onClose();
        }}
      />
      <div className="row">
        <button className="btn small" aria-pressed={end === 'a'} onClick={() => setEnd('a')}>
          Sposta l'inizio
        </button>
        <button className="btn small" aria-pressed={end === 'b'} onClick={() => setEnd('b')}>
          Sposta la fine
        </button>
      </div>
      <p className="note">La freccia blu nella pianta mostra il lato che si sposta.</p>
      <button className="btn small primary" disabled={!(len > 0)} onClick={() => onApply(len, end)}>
        Applica (Invio)
      </button>
      <button className="btn small" onClick={onClose}>
        Annulla
      </button>
    </div>
  );
}

function CalibDialog({ len, onOk, onCancel }: { len: number; onOk: (real: number) => void; onCancel: () => void }) {
  const [val, setVal] = useState('');
  const real = parseLength(val);
  return (
    <div className="modal-back">
      <div className="modal" role="dialog" aria-labelledby="calib-t">
        <h3 id="calib-t">Calibra la scala</h3>
        <p className="note">Nel disegno i due punti distano {fmtCm(len)} cm. Quanto misurano davvero? Di solito si usa una parete lunga di cui conosci la misura.</p>
        <div className="field">
          <label htmlFor="calib-in">Distanza reale (cm, oppure m o mm)</label>
          <input id="calib-in" autoFocus inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} />
        </div>
        <div className="row">
          <button className="btn primary" disabled={!(real > 0)} onClick={() => onOk(real)}>
            Applica la scala
          </button>
          <button className="btn" onClick={onCancel}>
            Annulla
          </button>
        </div>
      </div>
    </div>
  );
}


/** mentre trascini: il mobile o l'armadio a cui ti stai agganciando si accende di giallo */
function SnapTargets({ p, ids }: { p: Project; ids: string[] }) {
  const boxes = ids.map((id) => p.items.find((i) => i.id === id) ?? p.fixtures.find((f) => f.id === id)).filter((b): b is Item | Fixture => !!b);
  return (
    <g pointerEvents="none" data-testid="snap-targets">
      {boxes.map((b) => (
        <rect key={b.id} x={-b.w / 2} y={-b.d / 2} width={b.w} height={b.d} transform={`translate(${b.x} ${b.y}) rotate(${b.rot})`} fill="var(--brand)" fillOpacity={0.35} stroke="var(--brand)" strokeWidth={4} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  );
}
