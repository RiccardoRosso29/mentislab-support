import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useStore, type Tool } from '../model/store';
import Plan2D from '../editor/Plan2D';
import Inspector from '../editor/Inspector';
import ProductPanel from '../editor/ProductPanel';
import Survey from '../editor/Survey';
import StartDialog from '../editor/StartDialog';
import { RenderDialog } from '../editor/RenderDialog';
import { SaveStatus, VersionsDialog } from '../editor/EditorChrome';
import { addItemFree, collisions, deleteSel, duplicateSel, rotateSel } from '../model/edit';
import { CATALOG_LABEL, defOf, FURNITURE, newItem } from '../model/furniture';
import { allProducts, eur } from '../model/catalog';
import { modelFor, PRODUCT_MODELS } from '../data/productModels';
import { labelPoint, fmtCm } from '../model/geometry';
import { roomAt, roomPolygon } from '../model/project';
import { requestRender } from '../model3d/renderRequest';
import { Elevation, Icon } from '../brand/Drawings';
import { track } from '../model/analytics';
import type { Product, Project, Vec } from '../model/types';

const View3D = lazy(() => import('../editor/View3D'));

type SheetId = 'add' | 'build' | 'edit' | 'products' | 'survey' | null;

/** stato del mobile selezionato: si può spostare? e mentre lo sposti, a cosa si aggancia */
function MoveHint({ locked }: { locked: boolean }) {
  const lift = useStore((s) => s.lift);
  const project = useStore((s) => s.project);
  if (locked) return <span className="m-move locked" data-testid="m-move">Bloccato: tocca «Sblocca» per spostarlo</span>;
  if (!lift) return <span className="m-move" data-testid="m-move">Trascinalo per spostarlo: si aggancia a muri e mobili</span>;
  const names = lift.snapTo.map((id) => {
    const it = project.items.find((i) => i.id === id);
    if (it) return (it.label ?? defOf(it.type).label).toLowerCase();
    return project.fixtures.find((f) => f.id === id)?.label.toLowerCase() ?? '';
  });
  const parts = [lift.wall ? 'al muro' : '', names.length ? `a ${names.join(' e ')}` : ''].filter(Boolean);
  return (
    <span className="m-move live" data-testid="m-move">
      {parts.length ? `Agganciato ${parts.join(' e ')}` : 'Libero'}
    </span>
  );
}

function Sheet({ title, onClose, children, testId }: { title: string; onClose: () => void; children: ReactNode; testId?: string }) {
  return (
    <div className="m-sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="m-sheet" role="dialog" aria-label={title} data-testid={testId}>
        <header>
          <span className="m-grip" aria-hidden="true" />
          <h2>{title}</h2>
          <button className="m-icon" onClick={onClose} aria-label="Chiudi">
            <Icon name="close" />
          </button>
        </header>
        <div className="m-sheet-body">{children}</div>
      </section>
    </div>
  );
}

/** dove posare un mobile aggiunto dal catalogo: nella stanza selezionata o in quella del mobile selezionato, altrimenti nella più grande */
function dropRoom(p: Project) {
  const { sel } = useStore.getState();
  let room = sel?.kind === 'room' ? p.rooms.find((r) => r.id === sel.id) : undefined;
  if (!room && sel?.kind === 'item') {
    const it = p.items.find((i) => i.id === sel.id);
    if (it) room = roomAt(p, it);
  }
  if (!room && p.rooms.length) {
    room = [...p.rooms].sort((a, b) => area(roomPolygon(p, b)) - area(roomPolygon(p, a)))[0];
  }
  return room;
}
function dropPoint(p: Project): { at: Vec; poly: Vec[] } {
  const room = dropRoom(p);
  if (!room) return { at: { x: 300, y: 300 }, poly: [] };
  const poly = roomPolygon(p, room);
  return { at: labelPoint(poly), poly };
}
const area = (poly: Vec[]) => Math.abs(poly.reduce((s, q, i) => s + q.x * poly[(i + 1) % poly.length].y - poly[(i + 1) % poly.length].x * q.y, 0)) / 2;

function addProduct(p: Product) {
  const def = FURNITURE.find((f) => f.catalog === p.category) ?? defOf('sideboard');
  const { apply, select } = useStore.getState();
  const pr = useStore.getState().project;
  const { at, poly } = dropPoint(pr);
  const base = newItem(def.type, at.x, at.y);
  const it = {
    ...base,
    w: p.w ?? base.w,
    d: p.d ?? base.d,
    h: p.h ?? base.h,
    productId: p.id,
    chosen: false,
    params: { ...(base.params ?? {}), ...(p.openDepth ? { openDepth: p.openDepth } : {}) },
  };
  apply((q) => addItemFree(q, it, poly));
  const placed = useStore.getState().project.items.at(-1);
  if (placed) select({ kind: 'item', id: placed.id });
  track('product_tried_in_3d', { product: p.id, from: 'catalog' });
}

function addGeneric(type: string) {
  const { apply, select } = useStore.getState();
  const { at, poly } = dropPoint(useStore.getState().project);
  apply((q) => addItemFree(q, newItem(type, at.x, at.y), poly));
  const placed = useStore.getState().project.items.at(-1);
  if (placed) select({ kind: 'item', id: placed.id });
}

function AddSheet({ onDone }: { onDone: () => void }) {
  const [tab, setTab] = useState<'real' | 'generic'>('real');
  const [cat, setCat] = useState<string>('');
  const [q, setQ] = useState('');
  const products = useMemo(() => allProducts().filter((p) => p.w && p.d && p.h), []);
  const cats = useMemo(() => [...new Set(products.map((p) => p.category))].filter((c) => CATALOG_LABEL[c]), [products]);
  const withModel = new Set(PRODUCT_MODELS.map((m) => m.productId));
  const shown = products
    .filter((p) => (!cat || p.category === cat) && (!q || p.title.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => Number(withModel.has(b.id)) - Number(withModel.has(a.id)))
    .slice(0, 60);
  const groups = [...new Set(FURNITURE.map((f) => f.group))];
  return (
    <>
      <div className="seg m-seg" role="tablist">
        <button role="tab" aria-pressed={tab === 'real'} onClick={() => setTab('real')}>
          Prodotti veri
        </button>
        <button role="tab" aria-pressed={tab === 'generic'} onClick={() => setTab('generic')} data-testid="m-tab-generic">
          Mobili generici
        </button>
      </div>
      {tab === 'real' ? (
        <>
          <input className="m-search" type="search" placeholder="Cerca: Billy, divano letto, scrivania…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="chips m-chips">
            <button className={!cat ? 'chip on' : 'chip'} onClick={() => setCat('')}>
              Tutti
            </button>
            {cats.map((c) => (
              <button key={c} className={cat === c ? 'chip on' : 'chip'} onClick={() => setCat(c)}>
                {CATALOG_LABEL[c]}
              </button>
            ))}
          </div>
          <ul className="m-products">
            {shown.map((p) => (
              <li key={p.id}>
                <Elevation product={p} className="m-elev" />
                <div className="m-prod-txt">
                  <b>{p.title}</b>
                  <span className="note">
                    {p.retailer} · {fmtCm(p.w!)} × {fmtCm(p.d!)} × h {fmtCm(p.h!)} cm · {p.price ? eur(p.price) : 'prezzo sul sito'}
                  </span>
                  {withModel.has(p.id) && <span className="badge-3d">Modello 3D fedele</span>}
                </div>
                <button
                  className="btn primary small"
                  data-testid={`m-add-${p.id}`}
                  onClick={() => {
                    addProduct(p);
                    onDone();
                  }}
                >
                  Aggiungi
                </button>
              </li>
            ))}
          </ul>
          <p className="note">Le misure vengono dal sito del negozio. Dopo averlo aggiunto, «Ci sta?» controlla passaggi, ante e ostacoli.</p>
        </>
      ) : (
        groups.map((g) => (
          <div key={g} className="m-group">
            <h3>{g}</h3>
            <div className="m-grid">
              {FURNITURE.filter((f) => f.group === g).map((f) => (
                <button
                  key={f.type}
                  className="m-tile"
                  data-testid={`m-generic-${f.type}`}
                  onClick={() => {
                    addGeneric(f.type);
                    onDone();
                  }}
                >
                  <b>{f.label}</b>
                  <span>
                    {f.w} × {f.d}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))
      )}
    </>
  );
}

const BUILD: [Tool, string, string][] = [
  ['room', 'Stanza', 'Trascina da un angolo all’altro'],
  ['wall', 'Muri', 'Tocca ogni angolo, poi Fine'],
  ['door', 'Porta', 'Tocca un muro'],
  ['sliding', 'Scorrevole', 'Tocca un muro'],
  ['window', 'Finestra', 'Tocca un muro'],
  ['gap', 'Varco', 'Tocca un muro'],
  ['pillar', 'Pilastro', 'Tocca dove si trova'],
  ['radiator', 'Termosifone', 'Tocca vicino al muro'],
  ['obstacle', 'Ostacolo in alto', 'Condizionatore, pensile…'],
  ['closet', 'Armadio a muro', 'Tocca vicino al muro'],
  ['outlet', 'Presa', 'Tocca vicino al muro'],
  ['measure', 'Metro', 'Due tocchi per una quota'],
];
const TOOL_HINT = Object.fromEntries(BUILD.map(([t, l, h]) => [t, `${l}: ${h.toLowerCase()}`])) as Record<string, string>;

export default function MobileEditor({ readOnlyHint }: { readOnlyHint?: boolean }) {
  const project = useStore((s) => s.project);
  const view = useStore((s) => s.view);
  const cam = useStore((s) => s.cam);
  const sel = useStore((s) => s.sel);
  const tool = useStore((s) => s.tool);
  const past = useStore((s) => s.past);
  const future = useStore((s) => s.future);
  const { set, undo, redo, apply, select, setTool } = useStore.getState();
  const [sheet, setSheet] = useState<SheetId>(null);
  const [start, setStart] = useState(!project.walls.length && !project.items.length && !readOnlyHint);
  const [render, setRender] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [versions, setVersions] = useState(false);
  const is3d = view === '3d';
  const low = useStore((s) => s.lowWalls);
  // sul telefono il 3D parte con le pareti basse: si vede dentro la stanza come in una casa delle bambole
  useEffect(() => {
    if (!useStore.getState().lowWalls) set({ lowWalls: true });
    if (useStore.getState().view === 'split') set({ view: '2d' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const item = sel?.kind === 'item' ? project.items.find((i) => i.id === sel.id) : undefined;
  const overlap = item ? collisions(project).has(item.id) : false;
  const real = item ? modelFor(item.productId) : undefined;
  const prod = item?.productId ? allProducts().find((p) => p.id === item.productId) : undefined;

  const doRender = async () => {
    setBusy(true);
    select(null);
    if (!is3d) set({ view: '3d' });
    // lascia montare la vista 3D prima di chiedere il render
    await new Promise((r) => setTimeout(r, is3d ? 50 : 1200));
    try {
      setProgress(0);
      setRender(await requestRender(2048, { onProgress: setProgress }));
      track('render_created', { items: project.items.length });
    } catch {
      /* vista 3D non pronta */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="m-app" data-testid="m-editor">
      <header className="m-top">
        <a className="m-icon" href="#app" aria-label="I tuoi progetti">
          <Icon name="back" />
        </a>
        <div className="m-title">
          <b>{project.name}</b>
          <SaveStatus readOnly={!!readOnlyHint} onVersions={() => setVersions(true)} />
        </div>
        <button className="m-icon" onClick={undo} disabled={!past.length} aria-label="Annulla">
          <Icon name="undo" />
        </button>
        <button className="m-icon" onClick={redo} disabled={!future.length} aria-label="Ripeti">
          <Icon name="redo" />
        </button>
        <button className="btn primary m-render" onClick={doRender} disabled={busy} data-testid="m-render">
          <Icon name="render" />
          {busy ? 'Render…' : 'Render'}
        </button>
      </header>
      <main className="m-main">
        {is3d ? (
          <Suspense fallback={<div className="three" />}>
            <View3D />
          </Suspense>
        ) : (
          <Plan2D fitKey={project.id} />
        )}
        <div className="m-float-top">
          <div className="seg m-viewseg" role="group" aria-label="Vista">
            <button aria-pressed={!is3d} onClick={() => set({ view: '2d' })} data-testid="m-2d">
              2D
            </button>
            <button aria-pressed={is3d} onClick={() => set({ view: '3d' })} data-testid="m-3d">
              3D
            </button>
          </div>
          {is3d && (
            <div className="seg m-viewseg" role="group" aria-label="Camera">
              {(['orbit', 'top', 'walk'] as const).map((m) => (
                <button key={m} aria-pressed={cam === m} onClick={() => set({ cam: m })}>
                  {m === 'orbit' ? 'Giro' : m === 'top' ? 'Alto' : 'Cammina'}
                </button>
              ))}
              <button aria-pressed={!low} onClick={() => set({ lowWalls: !low })} title="Pareti alte o basse">
                Pareti
              </button>
            </div>
          )}
        </div>
        {tool !== 'select' && (
          <div className="m-toolbar" role="status">
            <span>{TOOL_HINT[tool] ?? 'Tocca nella pianta'}</span>
            <button className="btn primary small" onClick={() => setTool('select')} data-testid="m-tool-done">
              Fine
            </button>
          </div>
        )}
        {sel && tool === 'select' && (
          <div className="m-selbar" data-testid="m-selbar">
            <div className="m-selname">
              <b>{item ? (prod?.title ?? item.label ?? defOf(item.type).label) : sel.kind === 'room' ? project.rooms.find((r) => r.id === sel.id)?.name ?? 'Stanza' : 'Elemento'}</b>
              {prod && (
                <span className="note">
                  {prod.retailer}
                  {real ? ' · modello 3D fedele' : ''}
                </span>
              )}
              {item && (
                <span className="note">
                  {fmtCm(item.w)} × {fmtCm(item.d)} × h {fmtCm(item.h)} cm
                </span>
              )}
              {item && <MoveHint locked={!!item.fixed} />}
              {overlap && <span className="m-warn">Si sovrappone a un altro elemento</span>}
            </div>
            <div className="m-actions">
              {item && (
                <button
                  className={item.fixed ? 'on' : ''}
                  aria-pressed={!!item.fixed}
                  data-testid="m-lock"
                  onClick={() => apply((p) => ({ ...p, items: p.items.map((i) => (i.id === item.id ? { ...i, fixed: !i.fixed } : i)) }))}
                >
                  {item.fixed ? 'Sblocca' : 'Blocca'}
                </button>
              )}
              {item && (
                <button onClick={() => apply((p) => rotateSel(p, sel, 90))} data-testid="m-rotate">
                  Ruota
                </button>
              )}
              {sel.kind !== 'room' && sel.kind !== 'wall' && (
                <button
                  onClick={() => {
                    const r = duplicateSel(useStore.getState().project, sel);
                    apply(() => r.p);
                    select(r.sel);
                  }}
                >
                  Duplica
                </button>
              )}
              <button onClick={() => setSheet('edit')} data-testid="m-edit">
                Misure
              </button>
              {item && defOf(item.type).catalog && (
                <button className="on" onClick={() => setSheet('products')} data-testid="m-products">
                  Ci sta?
                </button>
              )}
              <button
                className="danger"
                onClick={() => {
                  apply((p) => deleteSel(p, sel));
                  select(null);
                }}
                aria-label="Elimina"
              >
                Elimina
              </button>
            </div>
          </div>
        )}
      </main>
      <nav className="m-tabs" aria-label="Azioni">
        <button onClick={() => setSheet('add')} data-testid="m-add">
          <Icon name="add" />
          Aggiungi
        </button>
        <button onClick={() => setSheet('build')} data-testid="m-build">
          <Icon name="build" />
          Costruisci
        </button>
        <button onClick={() => setSheet('survey')}>
          <Icon name="measure" />
          Misure
        </button>
        <a href="#lista">
          <Icon name="list" />
          Lista
        </a>
      </nav>

      {sheet === 'add' && (
        <Sheet title="Aggiungi" onClose={() => setSheet(null)} testId="m-sheet-add">
          <AddSheet onDone={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet === 'build' && (
        <Sheet title="Costruisci" onClose={() => setSheet(null)}>
          <button
            className="btn primary m-wide"
            onClick={() => {
              setSheet(null);
              setStart(true);
            }}
          >
            Nuova stanza con le misure
          </button>
          <div className="m-grid">
            {BUILD.map(([t, l, h]) => (
              <button
                key={t}
                className="m-tile"
                data-testid={`m-tool-${t}`}
                onClick={() => {
                  set({ view: '2d' });
                  setTool(t);
                  setSheet(null);
                }}
              >
                <b>{l}</b>
                <span>{h}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {sheet === 'edit' && (
        <Sheet title="Misure e proprietà" onClose={() => setSheet(null)}>
          <Inspector />
        </Sheet>
      )}
      {sheet === 'products' && (
        <Sheet title="Ci sta?" onClose={() => setSheet(null)} testId="m-sheet-products">
          <ProductPanel />
        </Sheet>
      )}
      {sheet === 'survey' && (
        <Sheet title="Misure prese col metro" onClose={() => setSheet(null)}>
          <Survey />
        </Sheet>
      )}
      {start && <StartDialog onClose={() => setStart(false)} />}
      {versions && <VersionsDialog onClose={() => setVersions(false)} />}
      {busy && (
        <div className="m-rendering" role="status" data-testid="m-rendering">
          <b>Render fotorealistico</b>
          <span>La luce rimbalza su pareti, pavimento e mobili: più aspetti, meno grana.</span>
          <div className="m-progress">
            <i style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <span className="note">{Math.round(progress * 100)}%</span>
        </div>
      )}
      {render && <RenderDialog src={render} name={project.name} onClose={() => setRender(null)} />}
    </div>
  );
}
