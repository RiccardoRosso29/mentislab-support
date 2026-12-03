import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useStore, type Tool } from '../model/store';
import Plan2D from '../editor/Plan2D';
import Inspector from '../editor/Inspector';
import ProductPanel from '../editor/ProductPanel';
import Survey from '../editor/Survey';
import StartDialog from '../editor/StartDialog';
import { SaveStatus, VersionsDialog } from '../editor/EditorChrome';
import { addItemFree, collisions, deleteSel, duplicateSel, rotateSel } from '../model/edit';
import { CATALOG_LABEL, defOf, FURNITURE, newItem } from '../model/furniture';
import { allProducts, eur } from '../model/catalog';
import { modelFor, PRODUCT_MODELS } from '../data/productModels';
import { labelPoint, fmtCm } from '../model/geometry';
import { roomAt, roomPolygon } from '../model/project';
import { startRender, useRenders } from '../model/renders';
import { RenderPill, RenderToasts } from './Renders';
import { Icon, type IconName } from '../brand/Drawings';
import { FurniturePic, GROUP_PIC } from '../brand/FurnitureIcons';
import { useAnchor } from '../model/anchor';
import { ProductShot } from '../brand/ProductShot';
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

function CatTile({ pic, label, count, onClick, testId, tone }: { pic: string; label: string; count?: number; onClick: () => void; testId?: string; tone?: number }) {
  return (
    <button className="m-cat" onClick={onClick} data-testid={testId}>
      <span className={`m-cat-pic t${tone ?? 0}`}>
        <FurniturePic type={pic} size={52} />
      </span>
      <b>{label}</b>
      {count !== undefined && <span>{count === 1 ? '1 prodotto' : `${count} prodotti`}</span>}
    </button>
  );
}

function ProductRow({ p, model, onDone }: { p: Product; model: boolean; onDone: () => void }) {
  return (
    <li>
      <ProductShot product={p} className="m-elev" />
      <div className="m-prod-txt">
        <b>{p.title}</b>
        <span className="note">
          {p.retailer} · {fmtCm(p.w!)} × {fmtCm(p.d!)} × h {fmtCm(p.h!)} cm · {p.price ? eur(p.price) : 'prezzo sul sito'}
        </span>
        {model && <span className="badge-3d">Modello 3D fedele</span>}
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
  );
}

/**
 * Catalogo in due passi, come nelle app di arredo: prima la categoria (con il suo disegno), poi i mobili.
 * In alto si sceglie tra prodotti veri dei negozi e mobili generici; la ricerca vale ovunque.
 */
function AddSheet({ onDone }: { onDone: () => void }) {
  const [tab, setTab] = useState<'real' | 'generic'>('real');
  const [cat, setCat] = useState<string>('');
  const [q, setQ] = useState('');
  const products = useMemo(() => allProducts().filter((p) => p.w && p.d && p.h), []);
  const withModel = useMemo(() => new Set(PRODUCT_MODELS.map((m) => m.productId)), []);
  const cats = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of products) if (CATALOG_LABEL[p.category]) n.set(p.category, (n.get(p.category) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]);
  }, [products]);
  const groups = [...new Set(FURNITURE.map((f) => f.group))];
  const ql = q.trim().toLowerCase();
  const byModel = (a: Product, b: Product) => Number(withModel.has(b.id)) - Number(withModel.has(a.id));
  const realShown = products
    .filter((p) => (ql ? `${p.title} ${p.retailer} ${CATALOG_LABEL[p.category] ?? ''}`.toLowerCase().includes(ql) : cat === '3d' ? withModel.has(p.id) : cat === 'all' || p.category === cat))
    .sort(byModel)
    .slice(0, 60);
  const genShown = FURNITURE.filter((f) => (ql ? `${f.label} ${f.group}`.toLowerCase().includes(ql) : f.group === cat));
  const switchTab = (t: 'real' | 'generic') => {
    setTab(t);
    setCat('');
  };
  const catTitle = tab === 'real' ? (cat === '3d' ? 'Con modello 3D fedele' : cat === 'all' ? 'Tutti i prodotti' : CATALOG_LABEL[cat]) : cat;
  return (
    <>
      <div className="seg m-seg" role="tablist">
        <button role="tab" aria-pressed={tab === 'real'} onClick={() => switchTab('real')} data-testid="m-tab-real">
          Prodotti veri
        </button>
        <button role="tab" aria-pressed={tab === 'generic'} onClick={() => switchTab('generic')} data-testid="m-tab-generic">
          Mobili generici
        </button>
      </div>
      <label className="m-searchbox">
        <Icon name="search" size={20} />
        <input type="search" placeholder={tab === 'real' ? 'Cerca: Billy, divano letto, scrivania…' : 'Cerca: letto, lavatrice, tappeto…'} value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {!ql && cat && (
        <div className="m-cathead">
          <button className="m-back" onClick={() => setCat('')} data-testid="m-cat-back">
            <span aria-hidden="true">‹</span> Categorie
          </button>
          <h3>{catTitle}</h3>
        </div>
      )}
      {tab === 'real' ? (
        !ql && !cat ? (
          <div className="m-cats">
            <CatTile pic="sofa" label="Con modello 3D" count={withModel.size} onClick={() => setCat('3d')} testId="m-cat-3d" tone={1} />
            {cats.map(([c, n], i) => (
              <CatTile key={c} pic={c} label={CATALOG_LABEL[c]} count={n} onClick={() => setCat(c)} testId={`m-cat-${c}`} tone={(i % 4) + 2} />
            ))}
            <CatTile pic="bookcase" label="Tutti i prodotti" count={products.length} onClick={() => setCat('all')} testId="m-cat-all" tone={0} />
          </div>
        ) : (
          <>
            <ul className="m-products">
              {realShown.map((p) => (
                <ProductRow key={p.id} p={p} model={withModel.has(p.id)} onDone={onDone} />
              ))}
            </ul>
            {!realShown.length && <p className="m-empty">Nessun prodotto trovato. Prova con un’altra parola o tra i mobili generici.</p>}
            <p className="note">Le misure vengono dal sito del negozio. Dopo averlo aggiunto, «Ci sta?» controlla passaggi, ante e ostacoli.</p>
          </>
        )
      ) : !ql && !cat ? (
        <div className="m-cats">
          {groups.map((g, i) => (
            <CatTile key={g} pic={GROUP_PIC[g] ?? 'sideboard'} label={g} onClick={() => setCat(g)} testId={`m-group-${i}`} tone={(i % 5) + 1} />
          ))}
        </div>
      ) : (
        <div className="m-grid m-types">
          {genShown.map((f) => (
            <button
              key={f.type}
              className="m-type"
              data-testid={`m-generic-${f.type}`}
              onClick={() => {
                addGeneric(f.type);
                onDone();
              }}
            >
              <FurniturePic type={f.type} size={56} />
              <b>{f.label}</b>
              <span>
                {f.w} × {f.d} cm
              </span>
            </button>
          ))}
          {!genShown.length && <p className="m-empty">Nessun mobile con questo nome.</p>}
        </div>
      )}
    </>
  );
}

const CAMS: { id: 'orbit' | 'top' | 'walk'; icon: IconName; label: string; hint: string }[] = [
  { id: 'orbit', icon: 'orbit', label: 'Panoramica', hint: 'Giri intorno alla casa' },
  { id: 'top', icon: 'top', label: 'Dall’alto', hint: 'Come la pianta, in 3D' },
  { id: 'walk', icon: 'walk', label: 'Cammina', hint: 'Dentro casa, ad altezza d’occhi' },
];

/**
 * Comandi della vista in una sola riga: 2D/3D, poi (nel 3D) l'inquadratura — tre modi alternativi in un menu —
 * e due interruttori indipendenti: pareti alte/basse e giorno/sera.
 */
function ViewControls({ is3d }: { is3d: boolean }) {
  const cam = useStore((s) => s.cam);
  const low = useStore((s) => s.lowWalls);
  const night = useStore((s) => s.daytime) === 'night';
  const { set } = useStore.getState();
  const [open, setOpen] = useState(false);
  const cur = CAMS.find((c) => c.id === cam) ?? CAMS[0];
  return (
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
        <div className="m-vtools" role="group" aria-label="Opzioni del 3D">
          <button className="m-vbtn m-cambtn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="m-cam">
            <Icon name={cur.icon} size={20} />
            <span>{cur.label}</span>
            <Icon name="chevron" size={16} />
          </button>
          <span className="m-vsep" aria-hidden="true" />
          <button
            className="m-vbtn"
            aria-pressed={!low}
            disabled={cam === 'walk'}
            onClick={() => set({ lowWalls: !low })}
            aria-label={low ? 'Pareti basse: tocca per alzarle' : 'Pareti alte: tocca per abbassarle'}
            title={low ? 'Pareti basse' : 'Pareti alte'}
            data-testid="m-walls"
          >
            <Icon name="walls" size={20} />
          </button>
          <button
            className="m-vbtn"
            aria-pressed={night}
            onClick={() => set({ daytime: night ? 'day' : 'night' })}
            aria-label={night ? 'Sera: luci accese' : 'Giorno'}
            title={night ? 'Sera: luci accese' : 'Giorno'}
            data-testid="m-night"
          >
            <Icon name={night ? 'moon' : 'sun'} size={20} />
          </button>
        </div>
      )}
      {is3d && open && (
        <>
          <div className="m-menu-back" onClick={() => setOpen(false)} />
          <div className="m-menu" role="menu" aria-label="Inquadratura">
            {CAMS.map((c) => (
              <button
                key={c.id}
                role="menuitemradio"
                aria-checked={cam === c.id}
                data-testid={`m-cam-${c.id}`}
                onClick={() => {
                  set({ cam: c.id });
                  setOpen(false);
                }}
              >
                <Icon name={c.icon} size={22} />
                <span>
                  <b>{c.label}</b>
                  <small>{c.hint}</small>
                </span>
                {cam === c.id && <Icon name="check" size={18} />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

type RingAction = { id: string; icon: IconName; label: string; run: () => void; tone?: 'brand' | 'danger'; pressed?: boolean };

/** pulsanti delle azioni disposti ad arco intorno al mobile selezionato: seguono il mobile nella pianta e nel 3D */
function ItemRing({ actions }: { actions: RingAction[] }) {
  const a = useAnchor((s) => s.a);
  const lift = useStore((s) => s.lift);
  if (!a || lift) return null;
  const vw = innerWidth;
  const vh = innerHeight;
  const top = 128;
  const bottom = vh - 190;
  const n = actions.length;
  // raggio: abbastanza largo da non coprire il mobile e da tenere i tasti distanziati (≥ 56 px fra i centri)
  const arc = (160 * Math.PI) / 180;
  const R = Math.min(170, Math.max(a.r + 34, ((n - 1) * 56) / arc, 72));
  const up = a.y - R > top + 8 || a.y + R > bottom;
  const [a0, a1] = up ? [190, 350] : [10, 170];
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  return (
    <div className="m-ring" data-testid="m-ring">
      {actions.map((x, i) => {
        const ang = ((n === 1 ? (a0 + a1) / 2 : a0 + ((a1 - a0) * i) / (n - 1)) * Math.PI) / 180;
        const px = clamp(a.x + Math.cos(ang) * R, 26, vw - 26);
        const py = clamp(a.y + Math.sin(ang) * R, top, bottom);
        return (
          <button
            key={x.id}
            className={`m-ring-btn${x.tone ? ` ${x.tone}` : ''}`}
            style={{ left: px, top: py, animationDelay: `${i * 22}ms` }}
            onClick={x.run}
            aria-label={x.label}
            title={x.label}
            aria-pressed={x.pressed}
            data-testid={x.id}
          >
            <Icon name={x.icon} size={22} />
          </button>
        );
      })}
    </div>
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
  const sel = useStore((s) => s.sel);
  const tool = useStore((s) => s.tool);
  const past = useStore((s) => s.past);
  const future = useStore((s) => s.future);
  const { set, undo, redo, apply, select, setTool } = useStore.getState();
  const [sheet, setSheet] = useState<SheetId>(null);
  const [start, setStart] = useState(!project.walls.length && !project.items.length && !readOnlyHint);
  const busy = useRenders((s) => !!s.job);
  const [versions, setVersions] = useState(false);
  const is3d = view === '3d';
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
    if (busy) return;
    select(null);
    if (!is3d) set({ view: '3d' });
    // lascia montare la vista 3D prima di «fotografarla»; poi il render lavora in background
    await new Promise((r) => setTimeout(r, is3d ? 80 : 1500));
    if (startRender({ id: project.id, name: project.name })) track('render_created', { items: project.items.length });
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
        {busy ? (
          <RenderPill />
        ) : (
          <button className="btn primary m-render" onClick={doRender} data-testid="m-render">
            <Icon name="render" />
            Render
          </button>
        )}
      </header>
      <main className="m-main">
        {is3d ? (
          <Suspense fallback={<div className="three" />}>
            <View3D />
          </Suspense>
        ) : (
          <Plan2D fitKey={project.id} />
        )}
        <ViewControls is3d={is3d} />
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
            {!item && (
              <div className="m-actions">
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
            )}
          </div>
        )}
      </main>
      {item && sel && tool === 'select' && !sheet && (
        <ItemRing
          actions={[
            { id: 'm-rotate', icon: 'rotate', label: 'Ruota di 90°', run: () => apply((p) => rotateSel(p, sel, 90)) },
            {
              id: 'm-dup',
              icon: 'copy',
              label: 'Duplica',
              run: () => {
                const r = duplicateSel(useStore.getState().project, sel);
                apply(() => r.p);
                select(r.sel);
              },
            },
            { id: 'm-edit', icon: 'sliders', label: 'Misure e proprietà', run: () => setSheet('edit') },
            ...(defOf(item.type).catalog ? [{ id: 'm-products', icon: 'check' as const, label: 'Ci sta? Scegli un prodotto vero', run: () => setSheet('products'), tone: 'brand' as const }] : []),
            {
              id: 'm-lock',
              icon: item.fixed ? 'lock' : 'unlock',
              label: item.fixed ? 'Sblocca' : 'Blocca',
              pressed: !!item.fixed,
              run: () => apply((p) => ({ ...p, items: p.items.map((i) => (i.id === item.id ? { ...i, fixed: !i.fixed } : i)) })),
            },
            {
              id: 'm-delete',
              icon: 'trash',
              label: 'Elimina',
              tone: 'danger',
              run: () => {
                apply((p) => deleteSel(p, sel));
                select(null);
              },
            },
          ]}
        />
      )}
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
          <div className="m-grid m-types">
            {BUILD.map(([t, l, h]) => (
              <button
                key={t}
                className="m-type"
                data-testid={`m-tool-${t}`}
                onClick={() => {
                  set({ view: '2d' });
                  setTool(t);
                  setSheet(null);
                }}
              >
                <FurniturePic type={t} tool size={48} />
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
      <RenderToasts />
    </div>
  );
}
