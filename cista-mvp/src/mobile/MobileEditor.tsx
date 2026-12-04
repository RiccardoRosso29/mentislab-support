import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore, type Tool } from '../model/store';
import Plan2D from '../editor/Plan2D';
import Inspector, { openingTitle } from '../editor/Inspector';
import ProductPanel from '../editor/ProductPanel';
import StartDialog from '../editor/StartDialog';
import PlanImport from '../editor/PlanImport';
import { SaveStatus, VersionsDialog } from '../editor/EditorChrome';
import { addItemFree, collisions, deleteSel, duplicateSel, rotateSel } from '../model/edit';
import { CATALOG_LABEL, defOf, FURNITURE, newItem } from '../model/furniture';
import { allProducts, eur } from '../model/catalog';
import { modelFor, PRODUCT_MODELS } from '../data/productModels';
import { labelPoint, fmtCm } from '../model/geometry';
import { roomAt, roomPolygon } from '../model/project';
import { startRender, useRenders } from '../model/renders';
import { RenderPill, RenderToasts } from './Renders';
import ListPage from '../pages/ListPage';
import UsageList, { issueSummary, useIssues } from '../editor/UsageList';
import { autoHost, isOnTop } from '../model/hosts';
import { Icon, type IconName } from '../brand/Drawings';
import { Scene, EmptyState } from '../brand/Illustrations';
import { DEFAULT_WALL, FLOORS, PAINTS, WALL_FINISHES } from '../model/finishes';
import WallPaint, { FinishSwatch } from '../editor/WallPaint';
import { bestRoom, roomShot } from '../model/shots';
import { activeLevel, addLevel, levelsOf, removeLevel, switchLevel } from '../model/levels';
import { floorMaps } from '../model3d/floors';
import { FurniturePic, GROUP_PIC } from '../brand/FurnitureIcons';
import { useAnchor } from '../model/anchor';
import { ProductShot } from '../brand/ProductShot';
import { track } from '../model/analytics';
import type { FloorMaterial, Item, Product, Project, Vec, WallFinish } from '../model/types';

const View3D = lazy(() => import('../editor/View3D'));

type SheetId = 'wallpaint' | 'usage' | 'add' | 'build' | 'edit' | 'products' | 'replace' | 'floor' | 'paint' | 'levels' | 'render' | null;

/** stato del mobile selezionato: si può spostare? e mentre lo sposti, a cosa si aggancia */
function MoveHint({ locked, item }: { locked: boolean; item?: Item }) {
  const lift = useStore((s) => s.lift);
  const project = useStore((s) => s.project);
  if (locked) return <span className="m-move locked" data-testid="m-move">Bloccato: tocca «Sblocca» per spostarlo</span>;
  const nameOf = (id: string) => {
    const it = project.items.find((i) => i.id === id);
    if (it) return (it.label ?? defOf(it.type).label).toLowerCase();
    return project.fixtures.find((f) => f.id === id)?.label.toLowerCase() ?? '';
  };
  // agganciato a un altro mobile: lo dice con le parole giuste (sopra, al tavolo, accanto al letto…)
  const cur = item ? project.items.find((i) => i.id === item.id) : undefined;
  const host = cur?.on ? project.items.find((i) => i.id === cur.on) : undefined;
  const guests = cur ? project.items.filter((i) => i.on === cur.id).length : 0;
  if (cur && host) {
    const h = nameOf(host.id);
    const how = isOnTop(cur)
      ? `Appoggiato ${SU[host.type] ?? `su ${h}`}, alla sua altezza`
      : SEAT_TYPES.has(cur.type)
        ? host.type === 'desk'
          ? 'Sotto la scrivania, centrata'
          : 'Al tavolo, al suo posto'
        : cur.type === 'nightstand'
          ? 'Accanto al letto, allineato alla testata'
          : 'Davanti al divano, centrato';
    return (
      <span className={`m-move${lift ? ' live' : ''}`} data-testid="m-move">
        {how}
        {lift ? '' : ': segue il mobile quando lo sposti'}
      </span>
    );
  }
  if (!lift)
    return (
      <span className="m-move" data-testid="m-move">
        {guests ? `Trascinalo per spostarlo: ${guests === 1 ? 'il mobile agganciato lo segue' : `i ${guests} mobili agganciati lo seguono`}` : 'Trascinalo per spostarlo: si aggancia a muri e mobili'}
      </span>
    );
  const names = lift.snapTo.map(nameOf);
  const parts = [lift.wall ? 'al muro' : '', names.length ? `a ${names.join(' e ')}` : ''].filter(Boolean);
  return (
    <span className="m-move live" data-testid="m-move">
      {parts.length ? `Agganciato ${parts.join(' e ')}` : 'Libero'}
    </span>
  );
}
const SEAT_TYPES = new Set(['chair', 'office-chair', 'stool']);
const SU: Record<string, string> = {
  'tv-unit': 'sul mobile TV',
  sideboard: 'sulla credenza',
  dresser: 'sul cassettone',
  desk: 'sulla scrivania',
  nightstand: 'sul comodino',
  'coffee-table': 'sul tavolino',
};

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

/**
 * Un solo passo nella cronologia del browser per tutto ciò che sta «sopra» la casa (fogli, finestre, Lista):
 * «indietro» lo chiude. Se si chiude con la X, il passo aggiunto viene tolto.
 */
let layersOpen = 0;
function useBackLayer(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    layersOpen++;
    // se il passo c'è già (ad es. un nuovo montaggio del componente) non se ne aggiunge un altro
    if (!history.state?.cistaLayer) history.pushState({ cistaLayer: true }, '');
    const on = () => closeRef.current();
    addEventListener('popstate', on);
    return () => {
      removeEventListener('popstate', on);
      layersOpen--;
      // chiuso con la X: toglie il passo, ma solo se nel frattempo non se n'è aperto un altro
      setTimeout(() => {
        if (layersOpen === 0 && history.state?.cistaLayer) history.back();
      }, 0);
    };
  }, [open]);
}

/** nome leggibile di ciò che è selezionato (stanza, muro, porta, ostacolo, quota) */
function selName(p: Project, sel: NonNullable<ReturnType<typeof useStore.getState>['sel']>) {
  switch (sel.kind) {
    case 'room':
      return p.rooms.find((r) => r.id === sel.id)?.name ?? 'Stanza';
    case 'wall':
      return 'Muro';
    case 'node':
      return 'Angolo del muro';
    case 'opening':
      {
        const o = p.openings.find((x) => x.id === sel.id);
        return o ? openingTitle(o) : 'Apertura';
      }
    case 'fixture':
      return p.fixtures.find((f) => f.id === sel.id)?.label ?? 'Ostacolo';
    case 'dim':
      return 'Quota';
    default:
      return 'Elemento';
  }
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
    // un prodotto vero scelto dal catalogo va subito nella lista da comprare
    chosen: true,
    params: { ...(base.params ?? {}), ...(p.openDepth ? { openDepth: p.openDepth } : {}) },
  };
  apply((q) => addSmart(q, it, poly));
  const placed = useStore.getState().project.items.at(-1);
  if (placed) select({ kind: 'item', id: placed.id });
  track('product_chosen', { product: p.id, from: 'catalog' });
}

/**
 * Aggiunge un mobile: se c'è un mobile che lo può ospitare (la TV e il mobile TV, la sedia e il tavolo…)
 * lo mette lì, preferendo quello selezionato; altrimenti cerca un posto libero contro un muro.
 */
function addSmart(q: Project, it: Item, poly: Vec[]): Project {
  const sel = useStore.getState().sel;
  const hosted = autoHost(q, it, sel?.kind === 'item' ? sel.id : undefined);
  return hosted ? { ...q, items: [...q.items, hosted] } : addItemFree(q, it, poly);
}

function addGeneric(type: string) {
  const { apply, select } = useStore.getState();
  const { at, poly } = dropPoint(useStore.getState().project);
  apply((q) => addSmart(q, newItem(type, at.x, at.y), poly));
  const placed = useStore.getState().project.items.at(-1);
  if (placed) select({ kind: 'item', id: placed.id });
}

/**
 * Sostituisce un mobile tenendo posto e orientamento: il retro resta dov'era (contro il muro),
 * cambiano tipo, misure e prodotto.
 */
function replaceItem(id: string, next: { type: string; w: number; d: number; h: number; productId?: string; params?: Record<string, number> }) {
  const { apply } = useStore.getState();
  apply((p) => ({
    ...p,
    items: p.items.map((i) => {
      if (i.id !== id) return i;
      const def = defOf(next.type);
      const a = (i.rot * Math.PI) / 180;
      const shift = (next.d - i.d) / 2;
      // il fronte guarda verso +y locale: spostiamo il centro in avanti di metà della differenza di profondità
      return {
        ...i,
        type: next.type,
        w: next.w,
        d: next.d,
        h: next.h,
        x: i.x - Math.sin(a) * shift,
        y: i.y + Math.cos(a) * shift,
        z: def.z,
        productId: next.productId,
        chosen: !!next.productId,
        buy: undefined,
        params: next.params,
        color: next.productId ? undefined : def.color,
        label: undefined,
        model: undefined,
      };
    }),
  }));
  track('item_replaced', { type: next.type, product: next.productId ?? '' });
}
function replaceWithProduct(id: string, p: Product) {
  const def = FURNITURE.find((f) => f.catalog === p.category) ?? defOf('sideboard');
  const base = newItem(def.type, 0, 0);
  replaceItem(id, { type: def.type, w: p.w ?? base.w, d: p.d ?? base.d, h: p.h ?? base.h, productId: p.id, params: { ...(base.params ?? {}), ...(p.openDepth ? { openDepth: p.openDepth } : {}) } });
}
function replaceWithGeneric(id: string, type: string) {
  const base = newItem(type, 0, 0);
  replaceItem(id, { type, w: base.w, d: base.d, h: base.h, params: base.params });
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

function ProductRow({ p, model, onPick, verb }: { p: Product; model: boolean; onPick: (p: Product) => void; verb: string }) {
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
        onClick={() => onPick(p)}
      >
        {verb}
      </button>
    </li>
  );
}

/**
 * Catalogo in due passi, come nelle app di arredo: prima la categoria (con il suo disegno), poi i mobili.
 * In alto si sceglie tra prodotti veri dei negozi e mobili generici; la ricerca vale ovunque.
 */
function AddSheet({ onDone, replace }: { onDone: () => void; replace?: Item }) {
  const rdef = replace ? defOf(replace.type) : undefined;
  const [tab, setTab] = useState<'real' | 'generic'>(replace && !rdef?.catalog ? 'generic' : 'real');
  const [cat, setCat] = useState<string>(replace ? (rdef?.catalog ?? rdef?.group ?? '') : '');
  const pickProduct = (p: Product) => {
    if (replace) replaceWithProduct(replace.id, p);
    else addProduct(p);
    onDone();
  };
  const pickGeneric = (type: string) => {
    if (replace) replaceWithGeneric(replace.id, type);
    else addGeneric(type);
    onDone();
  };
  const verb = replace ? 'Sostituisci' : 'Aggiungi';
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
      {replace && (
        <div className="m-banner" data-testid="m-replace-banner">
          <Scene name="replace" />
          <p>
            Stai sostituendo <b>{replace.productId ? (allProducts().find((x) => x.id === replace.productId)?.title ?? rdef?.label) : rdef?.label}</b>. Il nuovo mobile prende il suo posto, con il retro nello stesso punto.
          </p>
        </div>
      )}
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
                <ProductRow key={p.id} p={p} model={withModel.has(p.id)} onPick={pickProduct} verb={verb} />
              ))}
            </ul>
            {!realShown.length && (
              <EmptyState scene="search" title="Nessun prodotto trovato">
                Prova con un’altra parola o tra i mobili generici.
              </EmptyState>
            )}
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
              onClick={() => pickGeneric(f.type)}
            >
              <FurniturePic type={f.type} size={56} />
              <b>{f.label}</b>
              <span>
                {f.w} × {f.d} cm
              </span>
            </button>
          ))}
          {!genShown.length && (
            <EmptyState scene="search" title="Nessun mobile con questo nome">
              Prova con un nome più semplice: letto, divano, tavolo…
            </EmptyState>
          )}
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
function ViewControls({ is3d, onLevels }: { is3d: boolean; onLevels: () => void }) {
  const project = useStore((s) => s.project);
  const lvls = levelsOf(project);
  const lv = lvls[activeLevel(project)];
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
      <div className="m-vtools" role="group" aria-label="Opzioni della vista">
        <button className="m-vbtn m-lvlbtn" onClick={onLevels} aria-label={`Piano: ${lv.name}. Tocca per cambiare o aggiungere piani`} title={lv.name} data-testid="m-levels">
          <Icon name="levels" size={20} />
          <span>{lvls.length > 1 || !is3d ? lv.name.replace('Piano terra', 'Terra').replace('Piano ', 'P') : ''}</span>
        </button>
        {is3d && (
          <>
          <span className="m-vsep" aria-hidden="true" />
          <button className="m-vbtn m-cambtn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} aria-label={`Inquadratura: ${cur.label}`} data-testid="m-cam">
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
          </>
        )}
      </div>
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

/** anteprima vera del pavimento: la stessa texture del 3D, ritagliata in un riquadro */
const floorPreview = new Map<string, string>();
function FloorSwatch({ id }: { id: FloorMaterial }) {
  const [src, setSrc] = useState(floorPreview.get(id) ?? '');
  useEffect(() => {
    if (src) return;
    // la texture si genera al volo: la prepariamo dopo il primo disegno del foglio
    const t = setTimeout(() => {
      const img = floorMaps(id).map.image as HTMLCanvasElement;
      const c = document.createElement('canvas');
      c.width = c.height = 160;
      c.getContext('2d')!.drawImage(img, 0, 0, img.width * 0.5, img.height * 0.5, 0, 0, 160, 160);
      const u = c.toDataURL('image/jpeg', 0.8);
      floorPreview.set(id, u);
      setSrc(u);
    }, 30);
    return () => clearTimeout(t);
  }, [id, src]);
  const f = FLOORS.find((x) => x.id === id)!;
  return <span className="m-swatch-img" style={{ background: src ? `url(${src}) center / cover` : f.swatch }} />;
}

function FloorSheet({ roomId }: { roomId: string }) {
  const project = useStore((s) => s.project);
  const { apply } = useStore.getState();
  const room = project.rooms.find((r) => r.id === roomId);
  if (!room) return null;
  const setFloor = (floor: FloorMaterial, all = false) => apply((p) => ({ ...p, rooms: p.rooms.map((r) => (all || r.id === roomId ? { ...r, floor } : r)) }));
  return (
    <>
      <div className="m-banner">
        <Scene name="floors" />
        <p>
          Pavimento di <b>{room.name}</b>. Lo vedi subito nel 3D e nel render, con le misure vere di doghe e piastrelle.
        </p>
      </div>
      <div className="m-swatches">
        {FLOORS.map((f) => (
          <button key={f.id} className="m-swatch" aria-pressed={room.floor === f.id} onClick={() => setFloor(f.id)} data-testid={`m-floor-${f.id}`}>
            <FloorSwatch id={f.id} />
            <b>{f.label}</b>
            <span>{f.hint}</span>
          </button>
        ))}
      </div>
      <button className="btn m-wide" onClick={() => setFloor(room.floor, true)} data-testid="m-floor-all">
        Usa questo pavimento in tutte le stanze
      </button>
    </>
  );
}

function PaintSheet({ roomId }: { roomId: string }) {
  const project = useStore((s) => s.project);
  const { apply } = useStore.getState();
  const room = project.rooms.find((r) => r.id === roomId);
  if (!room) return null;
  const cur = room.wallColor ?? DEFAULT_WALL;
  const setColor = (hex: string, all = false) => apply((p) => ({ ...p, rooms: p.rooms.map((r) => (all || r.id === roomId ? { ...r, wallColor: hex } : r)) }));
  const name = PAINTS.find((c) => c.hex.toLowerCase() === cur.toLowerCase())?.name ?? 'Colore personalizzato';
  const setFinish = (f: WallFinish) => apply((p) => ({ ...p, rooms: p.rooms.map((r) => (r.id === roomId ? { ...r, wallFinish: f === 'paint' ? undefined : f } : r)) }));
  return (
    <>
      <div className="m-paint-hero" style={{ ['--wall' as string]: cur }}>
        <Scene name="paint" />
        <div>
          <b>{name}</b>
          <span>Pareti di {room.name}: il colore vale per i lati dei muri che guardano dentro la stanza.</span>
        </div>
      </div>
      <div className="m-paints" role="radiogroup" aria-label="Colore delle pareti">
        {PAINTS.map((c) => (
          <button key={c.hex} role="radio" aria-checked={cur.toLowerCase() === c.hex.toLowerCase()} aria-label={c.name} title={c.name} style={{ background: c.hex }} onClick={() => setColor(c.hex)} data-testid={`m-paint-${c.hex.slice(1)}`} />
        ))}
        <label className="m-paint-custom" title="Scegli un altro colore">
          <input type="color" value={cur} onChange={(e) => setColor(e.target.value)} aria-label="Altro colore" />
          <Icon name="plus" size={18} />
        </label>
      </div>
      <p className="eyebrow m-finish-t">Rivestimento</p>
      <div className="m-swatches m-finishes">
        {WALL_FINISHES.map((f) => (
          <button key={f.id} className="m-swatch" aria-pressed={(room.wallFinish ?? 'paint') === f.id} onClick={() => setFinish(f.id)} data-testid={`m-finish-${f.id}`}>
            <FinishSwatch id={f.id} color={cur} />
            <b>{f.label}</b>
            <span>{f.hint}</span>
          </button>
        ))}
      </div>
      <button className="btn m-wide" onClick={() => apply((p) => ({ ...p, rooms: p.rooms.map((r) => ({ ...r, wallColor: cur, wallFinish: room.wallFinish })) }))} data-testid="m-paint-all">
        Usa queste pareti in tutte le stanze
      </button>
    </>
  );
}

function LevelsSheet({ onDone }: { onDone: () => void }) {
  const project = useStore((s) => s.project);
  const { apply, select } = useStore.getState();
  const ls = levelsOf(project);
  const cur = activeLevel(project);
  const [copy, setCopy] = useState(true);
  const go = (fn: (p: Project) => Project) => {
    select(null);
    apply(fn);
  };
  return (
    <>
      <div className="m-banner">
        <Scene name="levels" />
        <p>Ogni piano ha le sue stanze e i suoi mobili. Nel 3D vedi il piano scelto sopra quelli di sotto, come in una casa vera.</p>
      </div>
      <ul className="m-levels">
        {[...ls.keys()].reverse().map((i) => {
          const l = ls[i];
          const d = i === cur ? project : l.data;
          return (
            <li key={l.id} className={i === cur ? 'on' : ''}>
              <button
                className="m-level-pick"
                onClick={() => {
                  go((p) => switchLevel(p, i));
                  onDone();
                }}
                aria-current={i === cur}
                data-testid={`m-level-${i}`}
              >
                <span className="m-level-n">{l.elev === 0 ? 'T' : l.elev > 0 ? ls.filter((x) => x.elev > 0 && x.elev <= l.elev).length : 'S'}</span>
                <span>
                  <b>{l.name}</b>
                  <small>
                    {d?.rooms.length ?? 0} stanze · {d?.items.length ?? 0} mobili · quota {l.elev >= 0 ? '+' : ''}
                    {(l.elev / 100).toLocaleString('it-IT')} m
                  </small>
                </span>
              </button>
              {ls.length > 1 && (
                <button className="m-icon" aria-label={`Elimina ${l.name}`} onClick={() => go((p) => removeLevel(p, i))} data-testid={`m-level-del-${i}`}>
                  <Icon name="trash" size={20} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <label className="m-check">
        <input type="checkbox" checked={copy} onChange={(e) => setCopy(e.target.checked)} />
        Ricopia i muri esterni e le finestre del piano attuale
      </label>
      <div className="m-row2">
        <button
          className="btn primary"
          onClick={() => {
            go((p) => addLevel(p, 'above', copy));
            track('level_added', { where: 'above', copy });
            onDone();
          }}
          data-testid="m-level-add"
        >
          <Icon name="plus" size={18} /> Piano sopra
        </button>
        <button
          className="btn"
          onClick={() => {
            go((p) => addLevel(p, 'below', copy));
            track('level_added', { where: 'below', copy });
            onDone();
          }}
        >
          Piano sotto
        </button>
      </div>
      <p className="note">Per collegare i piani aggiungi una «Scala» da Aggiungi › Mobili generici › Ingresso e servizio.</p>
    </>
  );
}

/** scelta del render: la foto di una stanza ad altezza d'occhi (consigliata) o la casa com'è nella vista */
function RenderChooser({ onRoom, onView }: { onRoom: (id: string) => void; onView: () => void }) {
  const project = useStore((s) => s.project);
  const best = bestRoom(project);
  const rooms = [...project.rooms].sort((a, b) => (a.id === best?.id ? -1 : b.id === best?.id ? 1 : 0));
  const count = (id: string) => {
    const r = project.rooms.find((x) => x.id === id)!;
    const poly = roomPolygon(project, r);
    return project.items.filter((i) => poly.length > 2 && insidePoly(i, poly)).length;
  };
  return (
    <>
      <div className="m-banner">
        <Scene name="renders" />
        <p>
          <b>Foto della stanza</b>: la fotocamera si mette in un angolo, a 1,45 m, e la luce entra dalle finestre come dal vero. Il render lavora in background: puoi continuare a progettare.
        </p>
      </div>
      <div className="m-shots">
        {rooms.map((r) => (
          <button key={r.id} className="m-shot" onClick={() => onRoom(r.id)} data-testid={`m-render-room-${r.id}`}>
            <span className="m-shot-ico">
              <Icon name="render" size={22} />
            </span>
            <span>
              <b>{r.name}</b>
              <small>
                {count(r.id)} mobili{r.id === best?.id ? ' · consigliata' : ''}
              </small>
            </span>
          </button>
        ))}
      </div>
      <button className="btn m-wide" onClick={onView} data-testid="m-render-view">
        Tutta la casa, come la vedi ora
      </button>
    </>
  );
}
const insidePoly = (pt: Vec, poly: Vec[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
    if (poly[i].y > pt.y !== poly[j].y > pt.y && pt.x < ((poly[j].x - poly[i].x) * (pt.y - poly[i].y)) / (poly[j].y - poly[i].y) + poly[i].x) c = !c;
  return c;
};

/** la prima volta in 3D: come si muove la vista, poi sparisce da solo */
function GestureHint() {
  const [show, setShow] = useState(() => {
    try {
      return !localStorage.getItem('cista:gestures3d');
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (!show) return;
    try {
      localStorage.setItem('cista:gestures3d', '1');
    } catch {
      /* niente */
    }
    const t = setTimeout(() => setShow(false), 5000);
    return () => clearTimeout(t);
  }, [show]);
  if (!show) return null;
  return (
    <div className="m-gesture" role="status" onClick={() => setShow(false)} data-testid="m-gesture">
      <span>☝️ Un dito: sposta la vista</span>
      <span>✌️ Due dita: gira e avvicina</span>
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
const TOOL_HINT = {
  ...Object.fromEntries(BUILD.map(([t, l, h]) => [t, `${l}: ${h.toLowerCase()}`])),
  calibrate: 'Scala: tocca due punti della planimetria di cui conosci la distanza',
} as Record<string, string>;

export default function MobileEditor({ readOnlyHint, pane: pane0 = 'model' }: { readOnlyHint?: boolean; pane?: 'model' | 'list' }) {
  const project = useStore((s) => s.project);
  const view = useStore((s) => s.view);
  const cam = useStore((s) => s.cam);
  const sel = useStore((s) => s.sel);
  const tool = useStore((s) => s.tool);
  const past = useStore((s) => s.past);
  const future = useStore((s) => s.future);
  const { set, undo, redo, apply, select, setTool } = useStore.getState();
  // camminando, le frecce salgono sopra la barra di ciò che è selezionato (nome della stanza, azioni)
  const mainRef = useRef<HTMLElement>(null);
  const selbarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = selbarRef.current;
    const main = mainRef.current;
    if (!main) return;
    if (!el) {
      main.style.removeProperty('--selbar-h');
      return;
    }
    const ro = new ResizeObserver(() => main.style.setProperty('--selbar-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  });
  const [sheet, setSheet] = useState<SheetId>(null);
  const [planImport, setPlanImport] = useState(false);
  // «Casa» (pianta o 3D) oppure «Lista»: due schede dello stesso progetto, con la barra in basso sempre presente
  const [pane, setPane] = useState(pane0);
  const toModel = (then?: SheetId) => {
    setPane('model');
    setSheet(then ?? null);
  };
  const [start, setStart] = useState(pane0 === 'model' && !project.walls.length && !project.items.length && !readOnlyHint);
  // il tasto «indietro» del telefono chiude il foglio aperto (o torna dalla Lista alla casa) invece di uscire dal progetto
  const layer = !!sheet || start || planImport || (pane === 'list' && pane0 === 'model');
  useBackLayer(layer, () => {
    if (planImport) setPlanImport(false);
    else if (sheet) setSheet(null);
    else if (start) setStart(false);
    else setPane('model');
  });
  const busy = useRenders((s) => !!s.job);
  const [versions, setVersions] = useState(false);
  const is3d = view === '3d';
  // sul telefono il 3D parte con le pareti basse: si vede dentro la stanza come in una casa delle bambole
  useEffect(() => {
    if (!useStore.getState().lowWalls) set({ lowWalls: true });
    if (useStore.getState().view === 'split') set({ view: '2d' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const item = sel?.kind === 'item' ? project.items.find((i) => i.id === sel.id) : undefined;
  const room = sel?.kind === 'room' ? project.rooms.find((r) => r.id === sel.id) : undefined;
  const opening = sel?.kind === 'opening' ? project.openings.find((o) => o.id === sel.id) : undefined;
  const overlap = item ? collisions(project).has(item.id) : false;
  const issues = useIssues();
  const itemIssue = item ? issues.find((i) => i.itemId === item.id) : undefined;
  const real = item ? modelFor(item.productId) : undefined;
  const prod = item?.productId ? allProducts().find((p) => p.id === item.productId) : undefined;

  const doRender = async (roomId?: string) => {
    if (busy) return;
    setSheet(null);
    select(null);
    const st = useStore.getState();
    const room = roomId ? st.project.rooms.find((r) => r.id === roomId) : undefined;
    const shot = room ? (roomShot(st.project, room) ?? undefined) : undefined;
    // foto della stanza: pareti intere e soffitto, come dal vero; dopo lo scatto la vista torna com'era
    const prevLow = st.lowWalls;
    if (shot) set({ lowWalls: false });
    if (!is3d) set({ view: '3d' });
    // lascia montare la vista 3D prima di «fotografarla»; poi il render lavora in background
    await new Promise((r) => setTimeout(r, is3d ? (shot ? 400 : 80) : 1500));
    if (startRender({ id: project.id, name: project.name }, { shot, onCaptured: shot ? () => set({ lowWalls: prevLow }) : undefined })) track('render_created', { items: project.items.length });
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
          <button className="btn primary m-render" onClick={() => (project.rooms.length ? setSheet('render') : doRender())} data-testid="m-render">
            <Icon name="render" />
            Render
          </button>
        )}
      </header>
      {pane === 'list' ? (
        <main className="m-main m-listpane" data-testid="m-list">
          <ListPage
            embedded
            onShow={(id) => {
              select({ kind: 'item', id });
              toModel();
            }}
          />
        </main>
      ) : (
      <main className="m-main" ref={mainRef}>
        {is3d ? (
          <Suspense fallback={<div className="three" />}>
            <View3D />
          </Suspense>
        ) : (
          <Plan2D fitKey={project.id} />
        )}
        <ViewControls is3d={is3d} onLevels={() => setSheet('levels')} />
        {!sel && tool === 'select' && !readOnlyHint && (project.rooms.length === 0 || project.items.length === 0) && (
          <div className="m-next" data-testid="m-next">
            {project.rooms.length === 0 ? (
              <>
                <span>
                  <b>Disegna la prima stanza</b>
                  Con le misure prese col metro, o partendo da un modello.
                </span>
                <button className="btn primary small" onClick={() => setStart(true)}>
                  Inizia
                </button>
              </>
            ) : (
              <>
                <span>
                  <b>Ora metti i mobili</b>
                  Scegli prodotti veri dei negozi: ti diciamo se ci stanno.
                </span>
                <button className="btn primary small" onClick={() => setSheet('add')} data-testid="m-next-add">
                  Aggiungi
                </button>
              </>
            )}
          </div>
        )}
        {issues.length > 0 && !sel && tool === 'select' && (
          <button className={`m-usage ${issues.some((i) => i.level === 'no') ? 'no' : 'warn'}`} onClick={() => setSheet('usage')} data-testid="m-usage">
            <Icon name="alert" />
            {issueSummary(issues)}
          </button>
        )}
        {is3d && cam !== 'walk' && !sel && <GestureHint />}
        {tool !== 'select' && (
          <div className="m-toolbar" role="status">
            <span>{TOOL_HINT[tool] ?? 'Tocca nella pianta'}</span>
            <button className="btn primary small" onClick={() => setTool('select')} data-testid="m-tool-done">
              Fine
            </button>
          </div>
        )}
        {sel && tool === 'select' && (
          <div className="m-selbar" data-testid="m-selbar" ref={selbarRef}>
            <div className="m-selname">
              <b>{item ? (prod?.title ?? item.label ?? defOf(item.type).label) : selName(project, sel)}</b>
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
              {item && <MoveHint locked={!!item.fixed} item={item} />}
              {itemIssue ? (
                <button className={`m-warn m-warn-btn ${itemIssue.level}`} onClick={() => setSheet('usage')} data-testid="m-item-issue">
                  {itemIssue.text}
                </button>
              ) : (
                overlap && <span className="m-warn">Si sovrappone a un altro elemento</span>
              )}
            </div>
            {!item && !room && sel.kind !== 'wall' && sel.kind !== 'opening' && (
              <div className="m-actions">
                {(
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
      )}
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
            { id: 'm-replace', icon: 'replace', label: 'Sostituisci', run: () => setSheet('replace') },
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
      {(sel?.kind === 'wall' || sel?.kind === 'opening') && tool === 'select' && !sheet && (
        <ItemRing
          actions={
            sel.kind === 'wall'
              ? [
                  { id: 'm-wall-paint', icon: 'paint' as const, label: 'Colore di questa parete', run: () => setSheet('wallpaint'), tone: 'brand' as const },
                  { id: 'm-wall-side', icon: 'side' as const, label: 'Passa all’altro lato della parete', run: () => set({ wallSide: useStore.getState().wallSide === -1 ? 1 : -1 }) },
                  { id: 'm-edit', icon: 'sliders' as const, label: 'Spessore e altezza', run: () => setSheet('edit') },
                  {
                    id: 'm-delete',
                    icon: 'trash' as const,
                    label: 'Elimina il muro',
                    tone: 'danger' as const,
                    run: () => {
                      apply((p) => deleteSel(p, sel));
                      select(null);
                    },
                  },
                ]
              : [
                  { id: 'm-edit', icon: 'door' as const, label: 'Tipo, finitura e misure', run: () => setSheet('edit'), tone: 'brand' as const },
                  ...(opening && (opening.kind === 'door' || opening.kind === 'sliding' || (opening.kind === 'window' && opening.mech !== 'slide'))
                    ? [
                        {
                          id: 'm-hinge',
                          icon: 'hinge' as const,
                          label: opening.kind === 'sliding' ? 'Scorre dall’altra parte' : 'Cerniere dall’altra parte',
                          run: () => apply((p) => ({ ...p, openings: p.openings.map((o) => (o.id === sel.id ? { ...o, hinge: o.hinge === 'end' ? ('start' as const) : ('end' as const) } : o)) })),
                        },
                      ]
                    : []),
                  ...(opening && opening.kind !== 'gap' && opening.kind !== 'window-fixed' && opening.mech !== 'slide'
                    ? [
                        {
                          id: 'm-flip',
                          icon: 'swing' as const,
                          label: opening.kind === 'sliding' ? 'Anta sull’altro lato del muro' : 'Si apre dall’altro lato',
                          run: () => apply((p) => ({ ...p, openings: p.openings.map((o) => (o.id === sel.id ? { ...o, side: o.side === 1 ? (-1 as const) : (1 as const) } : o)) })),
                        },
                      ]
                    : []),
                  {
                    id: 'm-dup',
                    icon: 'copy' as const,
                    label: 'Duplica',
                    run: () => {
                      const r = duplicateSel(useStore.getState().project, sel);
                      apply(() => r.p);
                      select(r.sel);
                    },
                  },
                  {
                    id: 'm-delete',
                    icon: 'trash' as const,
                    label: 'Elimina',
                    tone: 'danger' as const,
                    run: () => {
                      apply((p) => deleteSel(p, sel));
                      select(null);
                    },
                  },
                ]
          }
        />
      )}
      {room && sel && tool === 'select' && !sheet && (
        <ItemRing
          actions={[
            { id: 'm-floor', icon: 'floor', label: 'Pavimento', run: () => setSheet('floor'), tone: 'brand' },
            { id: 'm-paint', icon: 'paint', label: 'Pittura delle pareti', run: () => setSheet('paint') },
            { id: 'm-edit', icon: 'sliders', label: 'Nome e misure', run: () => setSheet('edit') },
            {
              id: 'm-delete',
              icon: 'trash',
              label: 'Elimina la stanza',
              tone: 'danger',
              run: () => {
                apply((p) => deleteSel(p, sel));
                select(null);
              },
            },
          ]}
        />
      )}
      <nav className="m-tabs" aria-label="Sezioni del progetto">
        <button onClick={() => toModel()} aria-current={pane === 'model' && !sheet ? 'page' : undefined} data-testid="m-tab-home">
          <Icon name="house" />
          Casa
        </button>
        <button className="m-tab-add" onClick={() => toModel('add')} data-testid="m-add">
          <Icon name="add" />
          Aggiungi
        </button>
        <button onClick={() => toModel('build')} aria-current={sheet === 'build' ? 'page' : undefined} data-testid="m-build">
          <Icon name="build" />
          Costruisci
        </button>
        <button
          onClick={() => {
            select(null);
            setSheet(null);
            setPane('list');
          }}
          aria-current={pane === 'list' ? 'page' : undefined}
          data-testid="m-tab-list"
        >
          <Icon name="list" />
          Lista
        </button>
      </nav>

      {sheet === 'usage' && (
        <Sheet title="Ci sta davvero?" onClose={() => setSheet(null)} testId="m-sheet-usage">
          <UsageList issues={issues} onPick={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet === 'add' && (
        <Sheet title="Aggiungi" onClose={() => setSheet(null)} testId="m-sheet-add">
          <AddSheet onDone={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet === 'build' && (
        <Sheet title="Costruisci" onClose={() => setSheet(null)}>
          <div className="m-banner">
            <Scene name="build" />
            <p>Disegna muri, porte e finestre con le misure prese in casa. Gli ostacoli (pilastri, termosifoni) servono a capire cosa ci sta.</p>
          </div>
          {project.background && (
            <div className="m-row2">
              <button className="btn" onClick={() => apply((p) => (p.background ? { ...p, background: { ...p.background, visible: !p.background.visible } } : p), false)}>
                {project.background.visible ? 'Nascondi la planimetria' : 'Mostra la planimetria'}
              </button>
              <button
                className="btn"
                onClick={() => {
                  set({ view: '2d' });
                  setTool('calibrate');
                  setSheet(null);
                }}
              >
                Rifai la scala
              </button>
            </div>
          )}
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
      {sheet === 'replace' && item && (
        <Sheet title="Sostituisci" onClose={() => setSheet(null)} testId="m-sheet-replace">
          <AddSheet onDone={() => setSheet(null)} replace={item} />
        </Sheet>
      )}
      {sheet === 'floor' && room && (
        <Sheet title="Pavimento" onClose={() => setSheet(null)} testId="m-sheet-floor">
          <FloorSheet roomId={room.id} />
        </Sheet>
      )}
      {sheet === 'paint' && room && (
        <Sheet title="Pittura" onClose={() => setSheet(null)} testId="m-sheet-paint">
          <PaintSheet roomId={room.id} />
        </Sheet>
      )}
      {sheet === 'levels' && (
        <Sheet title="Piani" onClose={() => setSheet(null)} testId="m-sheet-levels">
          <LevelsSheet onDone={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet === 'render' && (
        <Sheet title="Che foto facciamo?" onClose={() => setSheet(null)} testId="m-sheet-render">
          <RenderChooser onRoom={(id) => doRender(id)} onView={() => doRender()} />
        </Sheet>
      )}
      {sheet === 'wallpaint' && sel?.kind === 'wall' && (
        <Sheet title="Colore di questa parete" onClose={() => setSheet(null)} testId="m-sheet-wallpaint">
          <WallPaint wallId={sel.id} />
        </Sheet>
      )}
      {sheet === 'edit' && (
        <Sheet title="Misure e proprietà" onClose={() => setSheet(null)}>
          <Inspector />
        </Sheet>
      )}
      {sheet === 'products' && (
        <Sheet title="Ci sta?" onClose={() => setSheet(null)} testId="m-sheet-products">
          <ProductPanel onChosen={() => setSheet(null)} />
        </Sheet>
      )}
      {planImport && <PlanImport onClose={() => setPlanImport(false)} />}
      {start && (
        <StartDialog
          onClose={() => {
            setStart(false);
            select(null);
          }}
        />
      )}
      {versions && <VersionsDialog onClose={() => setVersions(false)} />}
      <RenderToasts />
    </div>
  );
}
