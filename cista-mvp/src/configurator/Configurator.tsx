import { roomAt } from '../model/project';
import { finishAll, isRun } from '../model/runs';
import { MODULES } from '../model/modules';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { useStore } from '../model/store';
import type { FurnitureConfig, Item, Project } from '../model/types';
import { chaiseArmW, defOf, tintOf } from '../model/furniture';
import { carryGuests } from '../model/hosts';
import { collisions } from '../model/edit';
import { usageIssues } from '../model/usage';
import { evaluateFit } from '../model/compat';
import { dimRange, presetsFor, resizeItem, type Preset } from '../model/resize';
import { parseLength } from '../model/units';
import { fmtCm } from '../model/geometry';
import { productById } from '../model/catalog';
import { modelFor } from '../data/productModels';
import { track } from '../model/analytics';
import { genericModel } from '../model3d/generic';
import { productModel } from '../model3d/productLook';
import { FURNITURE_STYLES, styleApplies } from '../model3d/styles';
import { configForStyle, configFromSpec, matControls, setMat, shapeControls, type Control } from '../model3d/config';
import { FurnitureObject, ProductObject, StudioEnvironment } from '../model3d/studio';
import { LOOKS } from '../model3d/three';
import { swatchOf } from '../model3d/texlib';
import type { MaterialKey, ModelSpec } from '../model3d/spec';
import type { Dims } from '../model3d/build';
import { LAB_VIEWS, Orbit, Quotes, type LabView } from '../pages/ModelLab';
import { placeItem } from '../model/placing';
import { startsOf, switchType } from '../model/kinds';
import { KindShot, OptionShot } from '../brand/KindShot';
import CabinetCells from './CabinetCells';
import { closeConfigurator, placeDraft, type Draft } from './store';
import Glyph from './glyphs';

/**
 * Pagina «Configura»: il mobile grande in 3D e tutti i suoi comandi. Si lavora su una copia: la casa cambia solo
 * con «Applica» (un solo passo da annullare). Mentre si regola, dice se in quel punto della stanza ci sta ancora.
 * Un mobile nuovo passa di qui prima di entrare in casa: si configura, si sceglie la stanza e poi si posa.
 */

const M = 0.01;
const COLORS = ['#f0ece4', '#d9cdb8', '#c9a98a', '#b5714d', '#8a3f35', '#d08c82', '#d9a441', '#8f9a77', '#56695a', '#7f9bb0', '#3f5873', '#2f3a4a', '#9a9a97', '#4a4c50', '#1f2023'];
const NBSP = '\u00a0';

type Tab = 'misure' | 'vani' | 'forma' | 'materiali' | 'stile' | 'spazio';
const TAB_LABEL: Record<Tab, string> = { misure: 'Misure', vani: 'Vani', forma: 'Forma', materiali: 'Materiali', stile: 'Stile', spazio: 'Posizione' };

type Look = { spec: ModelSpec; dims: Dims; tint?: string };
function lookOf(it: Item): Look | null {
  const prod = productById(it.productId);
  const real = modelFor(it.productId);
  if (real) return { spec: real.spec, dims: { w: it.w, d: it.d, h: it.h } };
  const g = prod ? productModel(prod, it) : genericModel(it);
  return g && { spec: g.spec, dims: g.dims, tint: 'tint' in g ? (g.tint as string | undefined) : tintOf(it) };
}

const swap = (p: Project, it: Item): Project => {
  const prev = p.items.find((i) => i.id === it.id)!;
  return carryGuests({ ...p, items: p.items.map((i) => (i.id === it.id ? it : i)) }, prev, it);
};

type Fit = { level: 'ok' | 'warn' | 'no'; text: string };
function fitOf(p: Project, it: Item): Fit {
  const q = swap(p, it);
  if (collisions(q).has(it.id)) {
    const why = evaluateFit(q, it, { w: it.w, d: it.d, h: it.h });
    return { level: 'no', text: why.status !== 'ok' && why.reasons[0] ? why.reasons[0] : 'Con queste misure tocca un muro o un altro mobile.' };
  }
  const iss = usageIssues(q).filter((i) => i.itemId === it.id);
  const worst = iss.find((i) => i.level === 'no') ?? iss[0];
  if (worst) return { level: 'warn', text: worst.text };
  return { level: 'ok', text: 'Entra e si usa bene in questo punto della stanza.' };
}

/** mobile ancora da posare: lo si prova nella stanza scelta */
function fitOfNew(p: Project, it: Item, roomId?: string): Fit {
  const room = p.rooms.find((r) => r.id === roomId);
  if (!room) return { level: 'ok', text: 'Dopo averlo aggiunto lo sposti dove vuoi.' };
  const q = placeItem(p, it, room, null);
  if (collisions(q).has(it.id)) return { level: 'no', text: `Non trovo un punto libero abbastanza grande in «${room.name}». Riduci le misure o scegli un’altra stanza.` };
  const iss = usageIssues(q).filter((i) => i.itemId === it.id);
  const worst = iss.find((i) => i.level === 'no') ?? iss[0];
  if (worst) return { level: 'warn', text: worst.text };
  return { level: 'ok', text: `C’è posto in «${room.name}».` };
}

function useNarrow() {
  const q = '(max-width: 820px)';
  const [n, setN] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const on = () => setN(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return n;
}

const show = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

/** misura con cursore e casella: il numero scritto vale anche oltre la corsa del cursore */
function Slider({ label, value, min, max, step = 1, unit = 'cm', onChange, id }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (n: number) => void; id: string }) {
  const [s, setS] = useState(show(value));
  useEffect(() => setS(show(value)), [value]);
  const commit = () => {
    const n = parseLength(s);
    if (Number.isFinite(n) && n > 0 && Math.abs(n - value) > 0.01) onChange(n);
    else setS(show(value));
  };
  const pct = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <div className="cfg-slider">
      <label htmlFor={`cfg-${id}`}>{label}</label>
      <span className="cfg-num">
        <input id={`cfg-${id}`} data-testid={`cfg-${id}`} inputMode="decimal" value={s} onChange={(e) => setS(e.target.value)} onFocus={(e) => e.target.select()} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} />
        {unit}
      </span>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} style={{ '--p': `${pct}%` } as React.CSSProperties} onChange={(e) => onChange(Number(e.target.value))} data-testid={`cfg-${id}-range`} />
    </div>
  );
}

function Stepper({ label, value, min, max, onChange, id }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; id: string }) {
  return (
    <div className="cfg-row">
      <span id={`cfgl-${id}`}>{label}</span>
      <span className="cfg-step" role="group" aria-labelledby={`cfgl-${id}`}>
        <button onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`${label}: uno in meno`} data-testid={`cfg-${id}-less`}>
          −
        </button>
        <output data-testid={`cfg-${id}`}>{value}</output>
        <button onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`${label}: uno in più`} data-testid={`cfg-${id}-more`}>
          +
        </button>
      </span>
    </div>
  );
}

function Toggle({ label, hint, value, onChange, id }: { label: string; hint?: string; value: boolean; onChange: (b: boolean) => void; id: string }) {
  return (
    <label className="cfg-row cfg-toggle">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} data-testid={`cfg-${id}`} />
    </label>
  );
}

function Choices({ label, k, options, value, onPick, shot }: { /** foto del modello con quella scelta, al posto del disegnino */ shot?: { it: Item; opt: string }; label: string; k: string; options: { v: string; label: string }[]; value: string; onPick: (v: string) => void }) {
  return (
    <div className="cfg-block">
      <p className="cfg-label">{label}</p>
      <div className="cfg-cards" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={o.v} role="radio" aria-checked={value === o.v} onClick={() => onPick(o.v)} data-testid={`cfg-${k}-${o.v}`}>
            {shot ? <OptionShot type={shot.it.type} opts={shot.it.config?.x} k={shot.opt} v={o.v} /> : <Glyph k={k} v={o.v} />}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Swatches({ label, options, value, onPick, tinted }: { tinted?: boolean; label: string; options: MaterialKey[]; value: MaterialKey; onPick: (v: MaterialKey) => void }) {
  return (
    <div className="cfg-block">
      <p className="cfg-label">
        {label} <b>{LOOKS[value].label}{tinted ? ' · colorato' : ''}</b>
      </p>
      <div className="cfg-sw" role="radiogroup" aria-label={label}>
        {options.map((k) => {
          const sw = swatchOf(k);
          return (
            <button key={k} role="radio" aria-checked={value === k} aria-label={LOOKS[k].label} title={LOOKS[k].label} onClick={() => onPick(k)} data-testid={`cfg-mat-${k}`}>
              <span style={{ backgroundColor: LOOKS[k].color }}>{sw && <i className={sw.tint ? 'tint' : ''} style={{ backgroundImage: `url("${sw.url}")` }} />}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Colors({ label, value, natural, onPick, id }: { label: string; value?: string; natural: string; onPick: (c?: string) => void; id: string }) {
  const custom = !!value && !COLORS.includes(value);
  return (
    <div className="cfg-block">
      <p className="cfg-label">{label}</p>
      <div className="cfg-sw round" role="radiogroup" aria-label={label}>
        <button role="radio" aria-checked={!value} className="wide" onClick={() => onPick(undefined)} data-testid={`${id}-none`}>
          {natural}
        </button>
        {COLORS.map((c) => (
          <button key={c} role="radio" aria-checked={value === c} aria-label={`Colore ${c}`} onClick={() => onPick(c)} data-testid={`${id}-${c.slice(1)}`}>
            <span style={{ background: c }} />
          </button>
        ))}
        <label className={custom ? 'on' : ''} title="Un altro colore">
          <span style={custom ? { background: value } : undefined} className={custom ? '' : 'any'} />
          <input type="color" value={value ?? '#c9b9a0'} onChange={(e) => onPick(e.target.value)} aria-label={`${label}: un altro colore`} data-testid={`${id}-custom`} />
        </label>
      </div>
    </div>
  );
}

function Preview({ it, fit, fresh }: { it: Item; fit: Fit; fresh?: boolean }) {
  const [view, setView] = useState<LabView>('3q');
  const [quotes, setQuotes] = useState(true);
  const look = useMemo(() => lookOf(it), [it]);
  const dims = look?.dims ?? { w: it.w, d: it.d, h: it.h };
  const real = !!modelFor(it.productId);
  return (
    <div className="cfg-view" data-testid="cfg-view">
      <Canvas shadows frameloop="demand" dpr={[1, 2]} camera={{ fov: 32, near: 0.05, far: 60 }}>
        <color attach="background" args={['#efe9df']} />
        <StudioEnvironment intensity={0.6} />
        <hemisphereLight args={['#ffffff', '#b9b2a8', 0.35]} />
        <directionalLight position={[-3.4, 4.6, 2.2]} intensity={1.8} shadow-radius={5} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-bias={-0.0004} shadow-normalBias={0.02} />
        {look && (real ? <ProductObject spec={look.spec} dims={dims} /> : <FurnitureObject type={it.type} spec={look.spec} dims={dims} tint={look.tint} />)}
        {!look && (
          <mesh position={[0, (dims.h / 2) * M, 0]} castShadow>
            <boxGeometry args={[dims.w * M, dims.h * M, dims.d * M]} />
            <meshStandardMaterial color={it.color ?? defOf(it.type).color} roughness={0.8} />
          </mesh>
        )}
        {quotes && <Quotes {...dims} />}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <shadowMaterial opacity={0.18} />
        </mesh>
        <Orbit {...dims} view={view} />
      </Canvas>
      <div className="cfg-views">
        <div className="seg" role="group" aria-label="Inquadratura">
          {(Object.keys(LAB_VIEWS) as LabView[]).map((k) => (
            <button key={k} aria-pressed={view === k} onClick={() => setView(k)}>
              {LAB_VIEWS[k].label}
            </button>
          ))}
        </div>
        <button className="cfg-q" aria-pressed={quotes} onClick={() => setQuotes(!quotes)}>
          Quote
        </button>
      </div>
      <p className={`cfg-fit ${fit.level}`} role="status" data-testid="cfg-fit" data-level={fit.level}>
        <b>{fit.level === 'ok' ? (fresh ? 'C’è posto' : 'Ci sta') : fit.level === 'warn' ? 'Ci sta, ma scomodo' : 'Non ci sta'}</b>
        <span>{fit.text}</span>
      </p>
    </div>
  );
}

export default function Configurator({ id, draft }: { id?: string; draft?: Draft }) {
  const house = useStore((s) => s.project);
  const orig = useRef(draft?.item ?? house.items.find((i) => i.id === id)!).current;
  // nuovo: non è ancora in casa; sostituzione: la casa si guarda con il mobile nuovo al posto del vecchio
  const fresh = !!draft && !draft.replaces;
  const project = useMemo(() => (draft?.replaces ? { ...house, items: house.items.map((i) => (i.id === orig.id ? orig : i)) } : house), [house, draft, orig]);
  const [roomId, setRoomId] = useState(draft?.roomId);
  const [it, setIt] = useState<Item>(orig);
  const [allStyle, setAllStyle] = useState(false);
  const [twins, setTwins] = useState(false);
  const [kitchen, setKitchen] = useState(true);
  const narrow = useNarrow();
  const def = defOf(it.type);
  const prod = productById(it.productId);
  const locked = !!prod;

  // l'anteprima e il controllo dello spazio seguono il cursore senza frenarlo
  const slow = useDeferredValue(it);
  const fit = useMemo(() => (fresh ? fitOfNew(project, slow, roomId) : fitOf(project, slow)), [project, slow, fresh, roomId]);
  const spec = useMemo(() => genericModel({ ...it, productId: undefined })?.spec ?? null, [it]);
  const same = draft ? 0 : project.items.filter((o) => o.id !== it.id && o.type === it.type && !o.productId).length;

  const up = (patch: Partial<Item>) => setIt((p) => ({ ...p, ...patch }));
  const size = (patch: Partial<Pick<Item, 'w' | 'd' | 'h'>>) =>
    // sempre dal mobile di partenza: avanti e indietro col cursore torna esattamente dov'era
    setIt((p) => {
      const next = { ...p, ...patch };
      if (fresh) return next;
      const at = resizeItem(project, { ...orig, rot: p.rot }, next);
      return at;
    });
  // cambiando i vani, «Base con lavello» non si chiama più così
  const cfg = (patch: Partial<FurnitureConfig>) => setIt((p) => ({ ...p, ...(patch.modules && MODULES.some((m) => m.label === p.label) ? { label: undefined } : {}), config: { ...p.config, ...patch } }));
  const mates = draft || !isRun(orig.type) ? 0 : project.items.filter((o) => o.id !== it.id && !o.productId && isRun(o.type) && roomAt(project, o)?.id === roomAt(project, orig)?.id).length;
  const pick = (type: string) => setIt((p) => (p.type === type ? p : fresh ? switchType(p, type) : resizeItem(project, orig, switchType(p, type))));
  const preset = (x: Preset) => {
    if (x.type && x.type !== it.type) pick(x.type);
    if (it.type === 'dining-table' || it.type === 'coffee-table') cfg({ shape: x.shape ?? (it.config?.shape === 'round' ? undefined : it.config?.shape) });
    size({ w: x.w, ...(x.d ? { d: x.d } : {}) });
  };
  const param = (k: string, v: number) => setIt((p) => ({ ...p, params: { ...p.params, [k]: v } }));
  /** le opzioni proprie del modello stanno dentro `x`, le altre sono voci della configurazione */
  const choose = (key: Control['key'], v: string | number | boolean) =>
    setIt((p) => ({ ...p, config: key.startsWith('x.') ? { ...p.config, x: { ...p.config?.x, [key.slice(2)]: v } } : { ...p.config, [key]: v, ...(key === 'arm' ? { armW: undefined } : {}) } }));
  const control = (c: Control) => {
    const id = c.key.replace('x.', '');
    if (c.kind === 'choice') return <Choices key={c.key} label={c.label} k={id} options={c.options} value={c.value} onPick={(v) => choose(c.key, v)} shot={c.key.startsWith('x.') ? { it, opt: id } : undefined} />;
    if (c.kind === 'range') return <Slider key={c.key} id={id} label={c.label} value={Math.round(c.value)} min={c.min} max={Math.max(c.min, c.max)} step={c.step} unit={c.unit} onChange={(v) => choose(c.key, Math.min(c.max, Math.max(c.min, v)))} />;
    if (c.kind === 'count') return <Stepper key={c.key} id={id} label={c.label} value={c.value} min={c.min} max={c.max} onChange={(v) => choose(c.key, v)} />;
    return <Toggle key={c.key} id={id} label={c.label} value={c.value} onChange={(v) => choose(c.key, v)} />;
  };

  const changed = it !== orig && JSON.stringify(it) !== JSON.stringify(orig);
  const apply = () => {
    if (fresh) {
      placeDraft(it, roomId);
      if (allStyle) useStore.getState().apply((q) => ({ ...q, items: q.items.map((i) => (!i.productId && i.id !== it.id && styleApplies(i.type) ? { ...i, style: it.style, color: undefined, config: configForStyle(i.config, i.type) } : i)) }), false);
    } else if (changed || draft || allStyle || twins)
      useStore.getState().apply((p) => {
        let q = swap(p, it);
        if (twins)
          for (const o of p.items)
            if (o.id !== it.id && o.type === it.type && !o.productId) {
              const next = { ...o, w: it.w, d: it.d, h: it.h, color: it.color, style: it.style, config: it.config, params: it.params };
              q = swap(q, resizeItem(q, o, next));
            }
        if (mates && kitchen) q = finishAll(q, q.items.find((i) => i.id === it.id)!);
        if (allStyle) q = { ...q, items: q.items.map((i) => (!i.productId && i.id !== it.id && styleApplies(i.type) ? { ...i, style: it.style, color: undefined, config: configForStyle(i.config, i.type) } : i)) };
        return q;
      });
    track('configurator_applied', { type: it.type, fit: fit.level });
    const done = draft?.onDone;
    closeConfigurator();
    done?.();
  };
  const unlink = () => {
    const look = prod && productModel(prod, it);
    setIt((p) => ({
      ...p,
      productId: undefined,
      chosen: false,
      model: undefined,
      style: undefined,
      color: look?.tint ?? p.color,
      config: look ? configFromSpec(look.spec) : p.config,
    }));
  };
  const resetLook = () => setIt((p) => ({ ...p, config: undefined, color: undefined, style: undefined }));

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      // le scorciatoie dell'editor (R, Canc…) non devono arrivare alla casa mentre si configura
      e.stopPropagation();
      if (e.key === 'Escape') closeConfigurator();
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, []);

  const shapes = !locked && spec ? shapeControls(it, spec) : [];
  const mats = !locked && spec ? matControls(it, spec) : [];
  const chaise = it.type === 'sofa-chaise';
  const sofa = it.type === 'sofa' || chaise || it.type === 'sofa-bed';
  const starts = locked ? undefined : startsOf(it.type);
  const cab = !locked && spec?.family === 'cabinet' && !spec.sliding && !spec.corner ? spec : null;
  const cArm = chaise ? chaiseArmW(it) : 0;

  const body: Partial<Record<Tab, ReactNode>> = {
    misure: locked ? (
      <div className="cfg-lock">
        <p>
          <b>{prod!.title}</b>
          {it.chosen ? 'È il prodotto che hai abbinato' : 'È il prodotto in prova'}: misure, forma e materiali sono quelli del negozio ({fmtCm(it.w)} × {fmtCm(it.d)} × h{NBSP}
          {fmtCm(it.h)} cm).
        </p>
        <button className="btn" onClick={unlink} data-testid="cfg-unlink">
          Scollega e personalizza
        </button>
        <p className="note">Parti da queste misure e da questo aspetto, poi cambi quello che vuoi. Il prodotto resta nel catalogo: potrai riabbinarlo.</p>
      </div>
    ) : (
      <>
        {starts && (
          <div className="cfg-block">
            <p className="cfg-label">{starts.title}</p>
            <div className="cfg-starts" role="radiogroup" aria-label={starts.title}>
              {starts.types.map((x) => (
                <button key={x.type} role="radio" aria-checked={it.type === x.type} onClick={() => pick(x.type)} data-testid={`cfg-start-${x.type}`}>
                  <KindShot type={x.type} size={58} />
                  {x.label}
                </button>
              ))}
            </div>
          </div>
        )}
        {sofa && (
          <>
            <div className="cfg-row">
              <span>
                Chaise longue
                <small>Guardando il divano da davanti</small>
              </span>
              <div className="seg" role="group" aria-label="Chaise longue">
                {([[0, 'Senza', 'none'], [-1, 'Sinistra', 'left'], [1, 'Destra', 'right']] as const).map(([side, label, key]) => (
                  <button
                    key={key}
                    aria-pressed={side === 0 ? !chaise : chaise && (it.params?.chaiseSide ?? 1) === side}
                    onClick={() => {
                      if (side === 0) return chaise && pick('sofa');
                      pick('sofa-chaise');
                      param('chaiseSide', side);
                    }}
                    data-testid={`cfg-chaise-${key}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {!chaise && <Toggle id="sofabed" label="Divano letto" hint="Si controlla anche lo spazio da aperto" value={it.type === 'sofa-bed'} onChange={(b) => pick(b ? 'sofa-bed' : 'sofa')} />}
          </>
        )}
        {it.type.startsWith('bed') && <p className="cfg-label cfg-lone">Materasso</p>}
        {presetsFor(it.type).length > 0 && (
          <div className="cfg-pre">
            {presetsFor(it.type).map((x) => (
              <button key={x.label} aria-pressed={it.w === x.w && (!x.d || it.d === x.d) && (!x.shape || it.config?.shape === x.shape)} onClick={() => preset(x)} data-testid={`cfg-preset-${x.w}`}>
                {x.label}
              </button>
            ))}
          </div>
        )}
        <Slider id="w" label="Larghezza" value={it.w} {...dimRange(it, 'w')} onChange={(n) => size({ w: n })} />
        <Slider id="d" label={chaise ? 'Profondità (senza chaise)' : 'Profondità'} value={it.d} {...dimRange(it, 'd')} onChange={(n) => size({ d: n })} />
        <Slider id="h" label="Altezza" value={it.h} {...dimRange(it, 'h')} onChange={(n) => size({ h: n })} />
        {chaise && (
          <>
            <Slider id="chaiseD" label="Profondità della chaise" value={it.params?.chaiseDepth ?? 160} min={it.d + 20} max={Math.max(220, it.params?.chaiseDepth ?? 0)} onChange={(n) => param('chaiseDepth', Math.max(it.d + 20, n))} />
            <Slider id="chaiseW" label="Larghezza della chaise" value={(it.params?.chaiseWidth ?? 90) - cArm} min={50} max={Math.max(70, Math.min(120, Math.floor(it.w * 0.5)))} onChange={(n) => param('chaiseWidth', Math.max(40, Math.min(n, it.w * 0.6)) + cArm)} />
          </>
        )}
        {it.type === 'sofa-bed' && <Slider id="open" label="Profondità da aperto" value={it.params?.openDepth ?? 220} min={Math.min(180, it.params?.openDepth ?? 180)} max={260} onChange={(n) => param('openDepth', n)} />}
      </>
    ),
    vani: cab ? (
      <CabinetCells
        key={it.type}
        type={it.type}
        spec={cab}
        dims={{ w: it.w, d: it.d, h: it.h }}
        onChange={(modules) => cfg({ modules })}
        slider={(p) => <Slider key={p.id} {...p} />}
        stepper={(p) => <Stepper key={p.id} {...p} />}
      />
    ) : undefined,
    forma: shapes.length ? (
      <>
        {it.type === 'wardrobe' && (
          <div className="cfg-row">
            <span>Apertura</span>
            <div className="seg" role="group" aria-label="Apertura delle ante">
              {[0, 1].map((s) => (
                <button key={s} aria-pressed={(it.params?.sliding ?? 0) === s} onClick={() => param('sliding', s)} data-testid={`cfg-sliding-${s}`}>
                  {s ? 'Scorrevole' : 'A battente'}
                </button>
              ))}
            </div>
          </div>
        )}
        {shapes.map(control)}
      </>
    ) : undefined,
    materiali: locked ? undefined : (
      <>
        {mats.map((m) => (
          <Swatches
            key={m.key}
            label={m.label}
            options={m.options}
            value={m.value}
            tinted={!!tintOf(it) && m.key !== 'detail' && m.key !== 'top'}
            onPick={(v) => setIt((p) => ({ ...p, config: setMat(p, p.config, m.key, v), color: m.key === 'detail' || m.key === 'top' ? p.color : undefined }))}
          />
        ))}
        {(spec?.family !== 'craft' || mats.some((m) => m.key !== 'detail')) && <Colors id="cfg-color" label={spec?.family === 'bed-frame' ? 'Colore della struttura' : 'Colore'} value={tintOf(it)} natural="Naturale" onPick={(c) => up({ color: c })} />}
        {spec?.family === 'sofa' && it.type !== 'armchair' && spec.pillows !== false && spec.pillows !== 0 && (
          <Colors id="cfg-pillow" label="Cuscini decorativi" value={it.config?.pillowTint} natural="Lana" onPick={(c) => cfg({ pillowTint: c })} />
        )}
        {spec?.family === 'bed-frame' && spec.studio && <Colors id="cfg-duvet" label="Piumone" value={it.config?.duvetTint} natural="Bianco" onPick={(c) => cfg({ duvetTint: c })} />}
      </>
    ),
    stile:
      !locked && styleApplies(it.type) ? (
        <>
          <div className="cfg-styles" role="radiogroup" aria-label="Stile">
            {FURNITURE_STYLES.map((st) => (
              <button key={st.id} role="radio" aria-checked={(it.style ?? 'moderno') === st.id} onClick={() => setIt((p) => ({ ...p, style: st.id, color: undefined, config: configForStyle(p.config, p.type) }))} data-testid={`style-${st.id}`}>
                <span style={{ background: `linear-gradient(135deg, ${st.swatch[0]} 50%, ${st.swatch[1]} 50%)` }} />
                <b>{st.label}</b>
                <small>{st.hint}</small>
              </button>
            ))}
          </div>
          <Toggle id="style-all" label="Usa questo stile per tutta la casa" hint="Cambia lo stile anche agli altri mobili" value={allStyle} onChange={setAllStyle} />
        </>
      ) : undefined,
    spazio: (
      <>
        {fresh && project.rooms.length > 0 && (
          <div className="cfg-block">
            <p className="cfg-label">In quale stanza lo metto?</p>
            <div className="cfg-pre" role="radiogroup" aria-label="Stanza">
              {project.rooms.map((r) => (
                <button key={r.id} role="radio" aria-checked={roomId === r.id} aria-pressed={roomId === r.id} onClick={() => setRoomId(r.id)} data-testid="cfg-room">
                  {r.name}
                </button>
              ))}
            </div>
            <p className="note">Si appoggia alla parete o al mobile giusto; poi lo sposti con un dito.</p>
          </div>
        )}
        {!fresh && <Slider id="rot" label="Rotazione" value={it.rot} min={0} max={345} step={15} unit="°" onChange={(n) => up({ rot: ((n % 360) + 360) % 360 })} />}
        {def.z != null && <Slider id="z" label="Altezza da terra" value={it.z ?? def.z} min={0} max={260} onChange={(n) => up({ z: n })} />}
        <Slider id="pass" label="Passaggio minimo davanti" value={it.passage?.min ?? def.passage.min} min={0} max={150} step={5} onChange={(n) => up({ passage: { min: n, comfort: Math.max(n, it.passage?.comfort ?? def.passage.comfort) } })} />
        <Slider id="comfort" label="Passaggio comodo davanti" value={it.passage?.comfort ?? def.passage.comfort} min={0} max={200} step={5} onChange={(n) => up({ passage: { min: Math.min(n, it.passage?.min ?? def.passage.min), comfort: n } })} />
        <Toggle id="fixed" label="Bloccato" hint="Non si sposta trascinandolo" value={!!it.fixed} onChange={(b) => up({ fixed: b })} />
      </>
    ),
  };
  const tabs = (Object.keys(TAB_LABEL) as Tab[]).filter((t) => body[t]);
  const [tab, setTab] = useState<Tab>('misure');
  const cur = tabs.includes(tab) ? tab : tabs[0];
  const scroller = useRef<HTMLDivElement>(null);
  const go = (t: Tab) => {
    setTab(t);
    if (narrow) scroller.current?.scrollTo({ top: 0 });
    else scroller.current?.querySelector(`#cfg-sec-${t}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="cfg" role="dialog" aria-modal="true" aria-label={`Configura: ${it.label ?? def.label}`} data-testid="configurator">
      <header className="cfg-top">
        <button className="cfg-x" onClick={closeConfigurator} aria-label={fresh ? 'Chiudi senza aggiungere' : 'Chiudi senza applicare'} data-testid="cfg-close">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <div>
          <h2>{it.label ?? def.label}</h2>
          <p>
            {fmtCm(it.w)} × {fmtCm(chaise ? Math.max(it.d, it.params?.chaiseDepth ?? 160) : it.d)} × h{NBSP}
            {fmtCm(it.h)} cm
          </p>
        </div>
        {!locked && (it.config || it.color || it.style) && (
          <button className="btn ghost small" onClick={resetLook} data-testid="cfg-reset">
            Aspetto di base
          </button>
        )}
        <button className="btn primary" onClick={apply} data-testid="cfg-apply">
          {fresh ? 'Aggiungi alla casa' : draft ? 'Sostituisci' : 'Applica'}
        </button>
      </header>
      <Preview it={slow} fit={fit} fresh={fresh} />
      <section className="cfg-panel">
        <nav className="cfg-tabs" role="tablist" aria-label="Cosa configurare">
          {tabs.map((t) => (
            <button key={t} role="tab" aria-selected={cur === t} onClick={() => go(t)} data-testid={`cfg-tab-${t}`}>
              {TAB_LABEL[t]}
            </button>
          ))}
        </nav>
        <div className="cfg-body" ref={scroller}>
          {(narrow ? [cur] : tabs).map((t) => (
            <div key={t} id={`cfg-sec-${t}`} className="cfg-sec">
              {!narrow && <h3>{TAB_LABEL[t]}</h3>}
              {body[t]}
            </div>
          ))}
          {narrow && !locked && (it.config || it.color || it.style) && (
            <button className="btn small" onClick={resetLook}>
              Torna all’aspetto di base
            </button>
          )}
          {mates > 0 && !locked && (
            <div className="cfg-sec">
              <Toggle id="kitchen" label="Stesso aspetto per tutta la cucina" hint="Ante, piano e maniglie anche sugli altri moduli" value={kitchen} onChange={setKitchen} />
            </div>
          )}
          {same > 0 && !locked && !isRun(it.type) && (
            <div className="cfg-sec">
              <Toggle id="twins" label={same === 1 ? `Applica anche all’altro mobile uguale` : `Applica anche agli altri ${same} mobili uguali`} hint={`${def.label}: stesse misure e stesso aspetto`} value={twins} onChange={setTwins} />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
