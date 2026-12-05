import { allItems, allLevels, levelsOf, mapItems } from '../model/levels';
import { EmptyState } from '../brand/Illustrations';
import { FurniturePic } from '../brand/FurnitureIcons';
import { useEffect, useState } from 'react';
import { useStore } from '../model/store';
import { affiliateUrl, eur, fmtDate, isAffiliate, productById } from '../model/catalog';
import { roomAt } from '../model/project';
import { defOf } from '../model/furniture';
import { track } from '../model/analytics';
import { dimsText } from '../editor/ProductPanel';
import type { Item, Product } from '../model/types';
import { encodeProject } from '../model/share';
import { openProduct } from '../product/detail';
import { ProductShot } from '../brand/ProductShot';
import { ListExtras } from './ListExtras';
import { extrasOf, extrasTotals, qtyOf } from '../model/extras';
import { ExtraIcon } from '../brand/ExtraIcons';
import { iconOf } from '../model/extras';

export type Buy = 'todo' | 'bought' | 'have';
export const BUY: [Buy, string][] = [
  ['todo', 'Da comprare'],
  ['bought', 'Acquistato'],
  ['have', 'Già in casa'],
];
const buyOf = (it: Item): Buy => it.buy ?? 'todo';

/** onMatch: apre i prodotti simili per abbinarne uno al mobile (sul telefono, il foglio «Abbina» sul modello) */
export default function ListPage({ embedded, onShow, onMatch, shared }: { embedded?: boolean; onShow?: (itemId: string) => void; onMatch?: (itemId: string) => void; shared?: boolean } = {}) {
  const project = useStore((s) => s.project);
  const apply = useStore((s) => s.apply);
  const [editing, setEditing] = useState('');
  // stato del mobile (da comprare, acquistato, in casa): un solo tasto che apre la tendina
  const [stateMenu, setStateMenu] = useState('');
  useEffect(() => {
    if (!stateMenu) return;
    const close = (e: PointerEvent) => !(e.target as Element).closest?.('.l-state-wrap') && setStateMenu('');
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [stateMenu]);
  // sul computer «Da abbinare» apre l'editor con il mobile selezionato e la scheda dei prodotti
  const goMatch =
    onMatch ??
    ((id: string) => {
      const st = useStore.getState();
      st.select({ kind: 'item', id });
      st.set({ panel: 'products' });
      location.hash = '#editor';
    });
  const setInfo = (ids: string[], patch: Partial<Pick<Item, 'price' | 'url' | 'note'>>) => {
    apply((p) => mapItems(p, new Set(ids), (it) => clean({ ...it, ...patch })));
  };
  const setBudget = (room: string | null, n: number | undefined) =>
    apply((p) => {
      const b = { ...p.budget, rooms: { ...p.budget?.rooms } };
      if (room) {
        if (n) b.rooms[room] = n;
        else delete b.rooms[room];
      } else b.total = n || undefined;
      return { ...p, budget: b };
    });
  const [filter, setFilter] = useState<Buy | 'all'>('all');
  const setBuy = (ids: string[], b: Buy) => {
    apply((p) => mapItems(p, new Set(ids), (it) => ({ ...it, buy: b === 'todo' ? undefined : b })));
    track('list_status', { status: b, items: ids.length });
  };
  useEffect(() => track('list_viewed', { items: allItems(project).filter((i) => i.it.chosen).length }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const multi = levelsOf(project).length > 1;
  // riepilogo di tutti i mobili del modello, stanza per stanza (e piano per piano)
  type Line = { it: Item; qty: number; name: string; p?: Product; ids: string[] };
  const groups: { key: string; rid?: string; room: string; level?: string; lines: Map<string, Line>; n: number; active: boolean; spent: number; todo: number }[] = [];
  const count: Record<Buy, number> = { todo: 0, bought: 0, have: 0 };
  // abbinamenti: i mobili generici che hanno un catalogo, e quanti hanno già un prodotto vero
  const match = { all: 0, done: 0 };
  for (const { level, data, active } of allLevels(project)) {
    const q = active ? project : { ...project, ...data };
    const byRoom = new Map<string, (typeof groups)[number]>();
    for (const r of q.rooms) byRoom.set(r.id, { key: `${level.id}:${r.id}`, rid: r.id, room: r.name, level: multi ? level.name : undefined, lines: new Map(), n: 0, active, spent: 0, todo: 0 });
    const none = { key: `${level.id}:-`, rid: undefined as string | undefined, room: 'Fuori dalle stanze', level: multi ? level.name : undefined, lines: new Map<string, Line>(), n: 0, active, spent: 0, todo: 0 };
    for (const it of data.items) {
      const g = byRoom.get(roomAt(q, it)?.id ?? '') ?? none;
      const p = it.productId ? productById(it.productId) : undefined;
      const name = it.label ?? defOf(it.type).label;
      const k = [it.type, name, Math.round(it.w), Math.round(it.d), Math.round(it.h), p?.id ?? '', it.chosen ? 1 : 0, buyOf(it), it.price ?? '', it.url ?? '', it.note ?? ''].join('|');
      const c = unitPrice(it, p);
      if (c != null && it.buy === 'bought') g.spent += c;
      if (c != null && !it.buy) g.todo += c;
      const l = g.lines.get(k) ?? { it, qty: 0, name, p, ids: [] };
      l.qty++;
      l.ids.push(it.id);
      count[buyOf(it)]++;
      if (defOf(it.type).catalog && buyOf(it) !== 'have') {
        match.all++;
        if (p && it.chosen) match.done++;
      }
      g.lines.set(k, l);
      g.n++;
    }
    for (const g of [...byRoom.values(), none]) if (g.n) groups.push(g);
  }
  const nItems = groups.reduce((a, g) => a + g.n, 0);
  // le sezioni libere della Lista (bicchieri, piatti…): contano nel totale e nei filtri
  const extras = extrasOf(project);
  const ex = extrasTotals(extras);
  count.todo += ex.toBuy;
  count.bought += ex.bought;
  count.have += ex.have;
  const hasAny = nItems + ex.n > 0;
  const shown = groups
    .map((g) => ({ ...g, view: [...g.lines.values()].filter((l) => filter === 'all' || buyOf(l.it) === filter) }))
    .filter((g) => g.view.length);

  // stesso prodotto scelto più volte (es. 4 sedie): una riga con la quantità
  const rows = new Map<string, { p: Product; qty: number; rooms: Set<string>; label: string }>();
  let spent = 0;
  let nBought = 0;
  // tutti i piani della casa: ogni mobile con la stanza del suo piano
  // mobili senza prodotto del catalogo ma con prezzo o link scritti a mano
  const own = new Map<string, { it: Item; qty: number; rooms: Set<string>; label: string }>();
  for (const { level, data, active } of allLevels(project)) for (const it of data.items) {
    if (it.buy === 'have') continue;
    if (!(it.chosen && it.productId && productById(it.productId))) {
      if (it.price == null && !it.url) continue;
      if (it.buy === 'bought') {
        spent += it.price ?? 0;
        nBought++;
        continue;
      }
      const q = active ? project : { ...project, ...data };
      const label = it.label ?? defOf(it.type).label;
      const k = [label, it.price ?? '', it.url ?? '', it.note ?? ''].join('|');
      const r = own.get(k) ?? { it, qty: 0, rooms: new Set<string>(), label };
      r.qty++;
      r.rooms.add((roomAt(q, it)?.name ?? 'Senza stanza') + (multi ? ` (${level.name})` : ''));
      own.set(k, r);
      continue;
    }
    const p = productById(it.productId);
    if (!p) continue;
    if (it.buy === 'bought') {
      spent += (p.price ?? 0) / (p.pack ?? 1);
      nBought++;
      continue;
    }
    const q = active ? project : { ...project, ...data };
    const room = (roomAt(q, it)?.name ?? 'Senza stanza') + (multi ? ` (${level.name})` : '');
    const r = rows.get(p.id) ?? { p, qty: 0, rooms: new Set<string>(), label: it.label ?? defOf(it.type).label };
    r.qty++;
    r.rooms.add(room);
    rows.set(p.id, r);
  }
  const list = [...rows.values()];
  const units = (r: (typeof list)[number]) => (r.p.pack ? Math.ceil(r.qty / r.p.pack) : r.qty);
  const ownList = [...own.values()];
  spent += ex.spent;
  nBought += ex.bought;
  const total = list.reduce((a, r) => a + (r.p.price ?? 0) * units(r), 0) + ownList.reduce((a, r) => a + (r.it.price ?? 0) * r.qty, 0) + ex.todo;
  // altri acquisti ancora da fare, per negozio
  const exTodo = extras.flatMap((sec) => sec.items.filter((x) => !x.buy).map((x) => ({ x, sec })));
  const exShops = [...new Set(exTodo.map(({ x }) => x.shop?.trim() || (x.url ? hostOf(x.url) : '') || 'Negozio da scegliere'))];
  const exShopOf = (x: (typeof exTodo)[number]['x']) => x.shop?.trim() || (x.url ? hostOf(x.url) : '') || 'Negozio da scegliere';
  const budget = project.budget?.total;
  const [link, setLink] = useState('');
  const share = async () => {
    const url = `${location.href.split('#')[0]}#lista-${await encodeProject(project)}`;
    track('list_shared', { items: nItems });
    try {
      if (navigator.share) {
        await navigator.share({ title: `Lista · ${project.name}`, text: 'La lista dei mobili della casa, fatta con CiSta!', url });
        return;
      }
    } catch {
      /* condivisione annullata: mostro il link */
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied('Link copiato: chi lo apre vede la lista, senza poterla modificare.');
      setTimeout(() => setCopied(''), 4000);
    } catch {
      setLink(url);
    }
  };
  const missing = list.filter((r) => r.p.price == null).length + ownList.filter((r) => r.it.price == null).length + ex.missing;
  const stores = [...new Set(list.map((r) => r.p.retailer))].map((st) => ({
    st,
    n: list.filter((r) => r.p.retailer === st).length,
    sum: list.filter((r) => r.p.retailer === st).reduce((a, r) => a + (r.p.price ?? 0) * units(r), 0),
  }));
  const [copied, setCopied] = useState('');
  const copy = async () => {
    const text = [
      `Lista · ${project.name}`,
      `Mobili nel progetto: ${nItems}`,
      ...groups.flatMap((g) => [`${g.room}${g.level ? ` (${g.level})` : ''}:`, ...[...g.lines.values()].map((l) => `  - ${l.qty > 1 ? `${l.qty} × ` : ''}${l.name}, ${cm(l.it)}${l.p && l.it.chosen ? ` → ${l.p.retailer} ${l.p.title}` : ''} [${BUY.find(([b]) => b === buyOf(l.it))![1]}]`)]),
      '',
      'Da comprare:',
      ...list.map((r) => `- ${r.label} (${[...r.rooms].join(', ')}): ${r.p.retailer} ${r.p.title}, ${dimsText(r.p)}, ${r.qty > 1 ? `${r.qty} pz, ` : ''}${eur(r.p.price != null ? r.p.price * units(r) : null)} — ${r.p.url}`),
      ...ownList.map((r) => `- ${r.label} (${[...r.rooms].join(', ')}): ${r.it.note ? `${r.it.note}, ` : ''}${r.qty > 1 ? `${r.qty} pz, ` : ''}${eur(r.it.price != null ? r.it.price * r.qty : null)}${r.it.url ? ` — ${r.it.url}` : ''}`),
      ...extras.flatMap((sec) => (sec.items.length ? [``, `${sec.name}:`, ...sec.items.map((x) => `  - ${qtyOf(x) > 1 ? `${qtyOf(x)} × ` : ''}${x.name}${x.shop ? `, ${x.shop}` : ''}${x.price != null ? `, ${eur(x.price * qtyOf(x))}` : ''} [${BUY.find(([b]) => b === (x.buy ?? 'todo'))![1]}]${x.url ? ` — ${x.url}` : ''}`)] : [])),
      `Ancora da spendere: ${total > 0 ? eur(total) : 'da verificare'}${missing ? ` (${missing} senza prezzo)` : ''}`,
      'Fatta con CiSta!: mobili che ci stanno, al centimetro.',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied('Lista copiata: incollala in un messaggio o in una nota.');
    } catch {
      setCopied('Non riesco a copiare: seleziona la tabella e copiala a mano.');
    }
    setTimeout(() => setCopied(''), 4000);
  };

  return (
    <div className={embedded ? 'page-in l-embedded' : 'page-in'}>
      <div className="l-top">
        <div className="l-top-t">
          {!embedded && <span className="eyebrow">{project.name}</span>}
          <h1>Lista</h1>
          <p className="lead">{shared ? 'Lista condivisa: i mobili della casa e quello che resta da comprare.' : 'I mobili della casa stanza per stanza, e quello che resta da comprare.'}</p>
        </div>
        {hasAny && (
          <div className="l-top-actions">
            {!shared && (
              <button className="btn primary small" onClick={share} data-testid="list-share">
                Condividi
              </button>
            )}
            <button className="btn small" onClick={copy} data-testid="list-copy">
              Copia testo
            </button>
          </div>
        )}
      </div>
      {shared && (
        <p className="l-shared" data-testid="list-shared">
          Sola lettura: è una copia della lista di chi te l’ha mandata. Per modificarla serve il progetto.
        </p>
      )}
      {(copied || link) && (
        <div className="l-copied">
          {copied && (
            <span className="note" role="status">
              {copied}
            </span>
          )}
          {link && (
            <label className="field">
              Copia questo link e mandalo a chi vive con te
              <input readOnly value={link} onFocus={(e) => e.target.select()} data-testid="list-link" />
            </label>
          )}
        </div>
      )}
      {!hasAny ? (
        <>
        <EmptyState scene="list" title="Non ci sono ancora mobili">
          {embedded ? 'Tocca «Interni» o «Esterni» e metti i mobili nella casa: qui trovi il riepilogo di tutto quello che c’è nel modello.' : <>Apri la <a href="#demo">demo</a> o <a href="#editor">la tua casa</a> e aggiungi i mobili: qui trovi il riepilogo di tutto quello che c’è nel modello.</>}
        </EmptyState>
        {!shared && <ListExtras project={project} apply={apply} shared={shared} filter="all" />}
        </>
      ) : (
        <>
          {match.all > 0 && (
            <section className="l-match" data-testid="list-match" aria-label="Abbinamenti">
              <div className="l-match-t">
                <b data-testid="list-match-n">
                  {match.done} su {match.all}
                </b>{' '}
                {match.all === 1 ? 'mobile abbinato' : 'mobili abbinati'} a un prodotto vero
              </div>
              <div className="l-match-bar" aria-hidden="true">
                <i style={{ width: `${(100 * match.done) / match.all}%` }} />
              </div>
              <p className="note">
                {match.done === match.all
                  ? 'Ogni mobile ha il suo prodotto: nel 3D hanno le sue misure e il suo colore.'
                  : `${match.all - match.done} ancora da abbinare: tocca «Da abbinare» su un mobile e scegli tra i prodotti dei negozi più simili.`}
              </p>
            </section>
          )}
          <section className="l-sum" data-testid="list-budget" aria-label="Riepilogo della spesa">
            <div className="l-sum-top">
              <div className="l-sum-main">
                <span className="l-sum-k">Totale della casa</span>
                <b className="l-sum-v" data-testid="list-total">
                  {spent + total > 0 ? eur(Math.round(spent + total)) : list.length + ownList.length + exTodo.length ? 'da verificare' : eur(0)}
                </b>
              </div>
              <div className="l-sum-budget">
                <span className="l-sum-k">Budget</span>
                {shared ? <b>{budget ? eur(budget) : '—'}</b> : <MoneyInput value={budget} onCommit={(n) => setBudget(null, n)} label="Budget della casa" testId="list-budget-total" placeholder="—" small />}
              </div>
            </div>
            <BudgetBar spent={spent} todo={total} budget={budget} />
            <div className="l-sum-legend">
              <span>
                <i className="l-dot spent" />
                Speso <b>{eur(Math.round(spent))}</b>
              </span>
              <span>
                <i className="l-dot todo" />
                Da spendere <b>{total > 0 ? eur(Math.round(total)) : '—'}</b>
              </span>
              {budget ? (
                <span className={budget - spent - total >= 0 ? 'l-left' : 'l-left over'}>
                  {budget - spent - total >= 0 ? 'Restano' : 'Sfori di'} <b data-testid="list-budget-left">{eur(Math.abs(Math.round(budget - spent - total)))}</b>
                </span>
              ) : null}
            </div>
            {missing > 0 && (
              <p className="note l-sum-note">
                {missing} {missing > 1 ? 'voci' : 'voce'} senza prezzo: il totale è indicativo.
              </p>
            )}
          </section>

          <div className="l-head">
            <h2 className="l-h">Mobili</h2>
            <div className="m-chips l-filter" role="group" aria-label="Mostra">
              {([['all', 'Tutti', nItems + ex.n], ...BUY.map(([b, t]) => [b, t, count[b]])] as [Buy | 'all', string, number][]).map(([b, t, n]) => (
                <button key={b} className="chip" aria-pressed={filter === b} onClick={() => setFilter(b)} data-testid={`list-filter-${b}`}>
                  {b !== 'all' && <BuyIcon b={b} />}
                  {t} <span data-testid={b === 'all' ? 'list-count' : `list-n-${b}`}>{n}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="l-rooms">
            {shown.length === 0 && <p className="note">{nItems === 0 ? 'Nessun mobile nella casa: aggiungili da «Interni» o «Esterni».' : 'Nessun mobile in questo gruppo.'}</p>}
            {shown.map((g) => (
              <section key={g.key} className="l-room" data-testid="list-room">
                <header>
                  <b>{g.room}</b>
                  {g.level && <span className="l-level">{g.level}</span>}
                  <span className="note">
                    {g.n} {g.n === 1 ? 'mobile' : 'mobili'}
                    {g.spent + g.todo > 0 ? ` · ${eur(Math.round(g.spent + g.todo))}` : ''}
                  </span>
                </header>
                {g.rid && (project.budget?.rooms?.[g.rid] || g.spent + g.todo > 0) && (
                  <div className="l-room-budget">
                    {shared ? (
                      <span className="note">Budget {project.budget?.rooms?.[g.rid] ? eur(project.budget.rooms[g.rid]) : '—'}</span>
                    ) : (
                      <label className="l-room-b">
                        Budget
                        <MoneyInput value={project.budget?.rooms?.[g.rid]} onCommit={(n) => setBudget(g.rid!, n)} label={`Budget ${g.room}`} small testId="list-budget-room" placeholder="—" />
                      </label>
                    )}
                    <BudgetBar spent={g.spent} todo={g.todo} budget={project.budget?.rooms?.[g.rid]} />
                  </div>
                )}
                <ul>
                  {g.view.map((l) => (
                    <li key={l.it.id} className={`l-item is-${buyOf(l.it)}`} data-testid="list-item">
                      {l.p && l.it.chosen ? (
                        <button className="l-pic" onClick={() => openProduct(l.p!.id, g.active ? l.it.id : undefined)} aria-label={`Scheda di ${l.p.title}`} tabIndex={-1}>
                          <ProductShot product={l.p} />
                        </button>
                      ) : (
                        <span className="l-pic is-generic">
                          <FurniturePic type={l.it.type} size={34} />
                        </span>
                      )}
                      <div className="l-what">
                        {onShow && g.active ? (
                          <button className="l-show" onClick={() => onShow(l.ids[0])} data-testid="list-show">
                            {l.qty > 1 && <span className="l-qty">{l.qty} ×</span>}
                            {l.name}
                          </button>
                        ) : (
                        <b>
                          {l.qty > 1 && <span className="l-qty">{l.qty} ×</span>}
                          {l.name}
                        </b>
                        )}
                        {(l.it.note || l.it.url || (l.it.price != null && !(l.p && l.it.chosen))) && (
                          <span className="l-own">
                            {l.it.price != null && !(l.p && l.it.chosen) && <b>{eur(l.it.price)}</b>}
                            {l.it.note && <i>{l.it.note}</i>}
                            {l.it.url && (
                              <a href={safeUrl(l.it.url)} target="_blank" rel="noopener noreferrer">
                                {hostOf(l.it.url)} ↗
                              </a>
                            )}
                          </span>
                        )}
                        <span className="note l-dims">
                          {cm(l.it)}
                          {l.p && (
                            <>
                              <button className={`l-pbtn${l.it.chosen ? ' l-prod' : ''}`} onClick={() => openProduct(l.p!.id, g.active ? l.it.id : undefined)} data-testid="list-product">
                                {l.it.chosen ? '' : 'in prova: '}
                                {l.p.retailer} {l.p.title}
                                {l.p.price != null && l.it.chosen ? ` ${eur(l.p.price)}` : ''}
                              </button>
                            </>
                          )}
                          {defOf(l.it.type).catalog && !(l.p && l.it.chosen) && buyOf(l.it) !== 'have' && (
                            g.active && !shared ? (
                              <button className="l-tomatch" onClick={() => goMatch(l.ids[0])} data-testid="list-match-open">
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <path d="M3 12V4h8l9 9-8 8z" />
                                  <circle cx="7.5" cy="8.5" r="1.4" />
                                </svg>
                                {l.p ? 'Scegli il prodotto' : 'Abbina un prodotto'}
                              </button>
                            ) : (
                              <span className="l-tomatch is-tag">Da abbinare</span>
                            )
                          )}
                        </span>
                      </div>
                      {shared ? (
                        <span className={`l-state is-${buyOf(l.it)}`}>
                          <BuyIcon b={buyOf(l.it)} /> {BUY.find(([b]) => b === buyOf(l.it))![1]}
                        </span>
                      ) : (
                      <div className="l-side">
                        <span className="l-state-wrap">
                          <button
                            className={`l-state-btn is-${buyOf(l.it)}`}
                            aria-haspopup="menu"
                            aria-expanded={stateMenu === l.ids[0]}
                            aria-label={`Stato: ${BUY.find(([b]) => b === buyOf(l.it))![1]}. Cambia`}
                            title={BUY.find(([b]) => b === buyOf(l.it))![1]}
                            onClick={() => setStateMenu(stateMenu === l.ids[0] ? '' : l.ids[0])}
                            data-testid="list-status"
                          >
                            <BuyIcon b={buyOf(l.it)} />
                          </button>
                          {stateMenu === l.ids[0] && (
                            <span className="l-state-menu" role="menu" aria-label={`Stato di ${l.name}`}>
                              {BUY.map(([b, t]) => (
                                <button
                                  key={b}
                                  role="menuitemradio"
                                  aria-checked={buyOf(l.it) === b}
                                  className={`l-buy-${b}`}
                                  onClick={() => {
                                    setBuy(l.ids, b);
                                    setStateMenu('');
                                  }}
                                  data-testid={`list-buy-${b}`}
                                >
                                  <BuyIcon b={b} />
                                  {t}
                                </button>
                              ))}
                            </span>
                          )}
                        </span>
                        <button
                          className={`l-edit${l.it.note || l.it.url || l.it.price != null ? ' has' : ''}`}
                          aria-expanded={editing === l.ids[0]}
                          aria-label={l.p && l.it.chosen ? 'Aggiungi una nota' : 'Prezzo, link e nota'}
                          title={l.p && l.it.chosen ? 'Nota' : 'Prezzo, link, nota'}
                          onClick={() => setEditing(editing === l.ids[0] ? '' : l.ids[0])}
                          data-testid="list-edit"
                        >
                          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M4 20h4L19 9l-4-4L4 16z" />
                            <path d="M13.5 6.5l4 4" />
                          </svg>
                        </button>
                      </div>
                      )}
                      {editing === l.ids[0] && !shared && (
                        <div className="l-form" data-testid="list-form">
                          {!(l.p && l.it.chosen) && (
                            <label className="field">
                              Prezzo a pezzo (€)
                              <MoneyInput value={l.it.price} onCommit={(n) => setInfo(l.ids, { price: n })} label="Prezzo" testId="list-price" placeholder="es. 249" bare />
                            </label>
                          )}
                          {!(l.p && l.it.chosen) && (
                            <label className="field">
                              Link al negozio
                              <TextInput value={l.it.url} onCommit={(t) => setInfo(l.ids, { url: t })} testId="list-url" placeholder="https://…" type="url" />
                            </label>
                          )}
                          <label className="field wide">
                            Nota
                            <TextInput value={l.it.note} onCommit={(t) => setInfo(l.ids, { note: t })} testId="list-note" placeholder="es. aspetto i saldi, consegna 12/01" />
                          </label>
                          <button className="btn small" onClick={() => setEditing('')}>
                            Fatto
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <ListExtras project={project} apply={apply} shared={shared} filter={filter} />

          <h2 className="l-h">Da comprare</h2>
          {list.length + ownList.length + exTodo.length === 0 ? (
            <p className="note">
              {nBought > 0
                ? 'Hai già preso tutto quello che avevi scelto.'
                : 'Nessun mobile abbinato ancora: tocca «Da abbinare» su un mobile e abbina un prodotto vero. Lo ritrovi qui con negozio e prezzo.'}
            </p>
          ) : (
            <div className="l-shop">
              {stores.map((x) => (
                <section key={x.st} className="l-store">
                  <header>
                    <b>{x.st}</b>
                    <span className="note">
                      {x.n} {x.n > 1 ? 'prodotti' : 'prodotto'} · <b>{x.sum > 0 ? eur(Math.round(x.sum)) : 'da verificare'}</b>
                    </span>
                  </header>
                  <ul>
                    {list
                      .filter((r) => r.p.retailer === x.st)
                      .map((r) => (
                        <li key={r.p.id} className="l-line" data-testid="list-row">
                          <button className="l-line-what" onClick={() => openProduct(r.p.id)} data-testid="list-row-open">
                            <b>
                              {r.qty > 1 && <span className="l-qty">{r.p.pack ? `${units(r)} conf.` : `${r.qty} ×`}</span>}
                              {r.p.title}
                            </b>
                            <span className="note">
                              {r.label} · {[...r.rooms].join(', ')} · {dimsText(r.p)}
                            </span>
                          </button>
                          <div className="l-line-end">
                            <b>{eur(r.p.price != null ? r.p.price * units(r) : null)}</b>
                            <small className="note">{fmtDate(r.p.fetchedAt)}</small>
                          </div>
                          <a
                            className="l-go"
                            href={affiliateUrl(r.p)}
                            target="_blank"
                            rel={`noopener ${isAffiliate(r.p) ? 'sponsored nofollow' : ''}`.trim()}
                            aria-label={`Apri ${r.p.title} su ${r.p.retailer}`}
                            onClick={() => track('outbound_click', { retailer: r.p.retailer, category: r.p.category, status: 'chosen', price: r.p.price, product: r.p.id })}
                          >
                            ↗
                          </a>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
              {ownList.length > 0 && (
                <section className="l-store">
                  <header>
                    <b>Scelti da te</b>
                    <span className="note">
                      {ownList.length} {ownList.length > 1 ? 'voci' : 'voce'}
                    </span>
                  </header>
                  <ul>
                    {ownList.map((r, i) => (
                      <li key={`own-${i}`} className="l-line" data-testid="list-row-own">
                        <div className="l-line-what">
                          <b>
                            {r.qty > 1 && <span className="l-qty">{r.qty} ×</span>}
                            {r.label}
                          </b>
                          <span className="note">
                            {[...r.rooms].join(', ')} · {cm(r.it)}
                            {r.it.note ? ` · ${r.it.note}` : ''}
                          </span>
                        </div>
                        <div className="l-line-end">
                          <b>{eur(r.it.price != null ? r.it.price * r.qty : null)}</b>
                          {r.it.url && <small className="note">{hostOf(r.it.url)}</small>}
                        </div>
                        {r.it.url ? (
                          <a className="l-go" href={safeUrl(r.it.url)} target="_blank" rel="noopener noreferrer" aria-label={`Apri il link di ${r.label}`}>
                            ↗
                          </a>
                        ) : (
                          <span />
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {exShops.map((shop) => {
                const rows = exTodo.filter(({ x }) => exShopOf(x) === shop);
                const sum = rows.reduce((a, { x }) => a + (x.price ?? 0) * qtyOf(x), 0);
                return (
                  <section key={`x-${shop}`} className="l-store">
                    <header>
                      <b>{shop}</b>
                      <span className="note">
                        {rows.length} {rows.length > 1 ? 'oggetti' : 'oggetto'} · <b>{sum > 0 ? eur(Math.round(sum)) : 'da verificare'}</b>
                      </span>
                    </header>
                    <ul>
                      {rows.map(({ x, sec }) => (
                        <li key={x.id} className="l-line l-xline" data-testid="list-row-extra">
                          <div className="l-line-what">
                            <b>
                              <span className="l-xline-ic" aria-hidden="true">
                                <ExtraIcon id={iconOf(x)} size={16} />
                              </span>
                              {qtyOf(x) > 1 && <span className="l-qty">{qtyOf(x)} ×</span>}
                              {x.name}
                            </b>
                            <span className="note">
                              {sec.name}
                              {x.note ? ` · ${x.note}` : ''}
                            </span>
                          </div>
                          <div className="l-line-end">
                            <b>{eur(x.price != null ? x.price * qtyOf(x) : null)}</b>
                          </div>
                          {x.url ? (
                            <a className="l-go" href={safeUrl(x.url)} target="_blank" rel="noopener noreferrer" aria-label={`Apri il link di ${x.name}`}>
                              ↗
                            </a>
                          ) : (
                            <span />
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
          {nBought > 0 && (
            <p className="note l-spent" data-testid="list-spent">
              Già acquistati: {nBought} {nBought === 1 ? 'prodotto' : 'prodotti'}
              {spent > 0 ? `, circa ${eur(Math.round(spent))}` : ''}.
            </p>
          )}
        </>
      )}
      <p className="disclosure">
        Alcuni link sono di affiliazione: se acquisti, riceviamo una commissione senza costi per te. I prezzi sono quelli rilevati alla data indicata e possono cambiare. <a href="#come-guadagniamo">Come guadagniamo</a>
      </p>
    </div>
  );
}

/** misure d'ingombro in cm: larghezza × profondità × altezza */
function cm(it: Item) {
  return `${Math.round(it.w)} × ${Math.round(it.d)} × ${Math.round(it.h)} cm`;
}

/** icone dello stato: carrello (da comprare), spunta (acquistato), casetta (già in casa) */
export function BuyIcon({ b }: { b: Buy }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {b === 'todo' && (
        <>
          <path d="M3 4h2.2l2.2 10.2a1.6 1.6 0 0 0 1.6 1.3h8.1a1.6 1.6 0 0 0 1.6-1.2L20.5 8H6.2" />
          <circle cx="9.5" cy="19.5" r="1.3" />
          <circle cx="17" cy="19.5" r="1.3" />
        </>
      )}
      {b === 'bought' && <path d="m4.5 12.5 4.8 4.8L19.5 7" />}
      {b === 'have' && (
        <>
          <path d="M4 11 12 4l8 7" />
          <path d="M6 9.5V20h12V9.5" />
          <path d="M10 20v-5h4v5" />
        </>
      )}
    </svg>
  );
}

/** prezzo a pezzo: quello scritto a mano, altrimenti quello del prodotto scelto */
function unitPrice(it: Item, p?: Product): number | undefined {
  if (it.chosen && p?.price != null) return p.price / (p.pack ?? 1);
  return it.price;
}

/** toglie i campi vuoti, così due mobili uguali restano sulla stessa riga */
function clean(it: Item): Item {
  const out = { ...it };
  if (out.price == null || !Number.isFinite(out.price)) delete out.price;
  if (!out.url) delete out.url;
  if (!out.note) delete out.note;
  return out;
}

/** solo link web: niente javascript: o altro */
export function safeUrl(u: string) {
  const t = u.trim();
  const withProto = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const url = new URL(withProto);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '#';
  } catch {
    return '#';
  }
}
export const hostOf = (u: string) => {
  try {
    return new URL(safeUrl(u)).hostname.replace(/^www\./, '') || 'link';
  } catch {
    return 'link';
  }
};

/** barra del budget: speso (pieno), da spendere (tratteggiato), oltre il budget in rosso */
function BudgetBar({ spent, todo, budget }: { spent: number; todo: number; budget?: number }) {
  const max = Math.max(budget ?? 0, spent + todo, 1);
  const over = budget != null && spent + todo > budget;
  return (
    <div className={`l-bar${over ? ' over' : ''}`} role="img" aria-label={`Speso ${eur(Math.round(spent))}, da spendere ${eur(Math.round(todo))}${budget ? ` su ${eur(budget)}` : ''}`}>
      <span className="l-bar-spent" style={{ width: `${(spent / max) * 100}%` }} />
      <span className="l-bar-todo" style={{ width: `${(todo / max) * 100}%` }} />
      {budget != null && budget < max && <span className="l-bar-limit" style={{ left: `${(budget / max) * 100}%` }} />}
    </div>
  );
}

/** campo in euro: si salva quando lo lasci (o con Invio) */
export function MoneyInput({ value, onCommit, label, testId, placeholder, small, bare }: { value?: number; onCommit: (n: number | undefined) => void; label: string; testId?: string; placeholder?: string; small?: boolean; bare?: boolean }) {
  const [t, setT] = useState(value != null ? String(value) : '');
  useEffect(() => setT(value != null ? String(value) : ''), [value]);
  const commit = () => {
    const n = parseFloat(t.replace(/€|\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
    const v = t.trim() && Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : undefined;
    if (v !== value) onCommit(v);
  };
  return (
    <span className={`l-money${small ? ' small' : ''}${bare ? ' bare' : ''}`}>
      <span aria-hidden="true">€</span>
      <input inputMode="decimal" aria-label={label} value={t} placeholder={placeholder} onChange={(e) => setT(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} data-testid={testId} />
    </span>
  );
}

export function TextInput({ value, onCommit, testId, placeholder, type = 'text' }: { value?: string; onCommit: (t: string) => void; testId?: string; placeholder?: string; type?: string }) {
  const [t, setT] = useState(value ?? '');
  useEffect(() => setT(value ?? ''), [value]);
  return (
    <input
      type={type}
      value={t}
      maxLength={300}
      placeholder={placeholder}
      onChange={(e) => setT(e.target.value)}
      onBlur={() => t.trim() !== (value ?? '') && onCommit(t.trim())}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      data-testid={testId}
    />
  );
}
