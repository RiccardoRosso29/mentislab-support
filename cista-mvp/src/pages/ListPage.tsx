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

type Buy = 'todo' | 'bought' | 'have';
const BUY: [Buy, string][] = [
  ['todo', 'Da comprare'],
  ['bought', 'Acquistato'],
  ['have', 'Già in casa'],
];
const buyOf = (it: Item): Buy => it.buy ?? 'todo';

export default function ListPage({ embedded, onShow, shared }: { embedded?: boolean; onShow?: (itemId: string) => void; shared?: boolean } = {}) {
  const project = useStore((s) => s.project);
  const apply = useStore((s) => s.apply);
  const [editing, setEditing] = useState('');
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
      g.lines.set(k, l);
      g.n++;
    }
    for (const g of [...byRoom.values(), none]) if (g.n) groups.push(g);
  }
  const nItems = groups.reduce((a, g) => a + g.n, 0);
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
  const total = list.reduce((a, r) => a + (r.p.price ?? 0) * units(r), 0) + ownList.reduce((a, r) => a + (r.it.price ?? 0) * r.qty, 0);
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
  const missing = list.filter((r) => r.p.price == null).length + ownList.filter((r) => r.it.price == null).length;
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
      <div style={{ display: 'grid', gap: 8 }}>
        {!embedded && <span className="eyebrow">{project.name}</span>}
        <h1>Lista</h1>
        <p className="lead">
          {shared
            ? 'Lista condivisa: tutti i mobili della casa stanza per stanza, con quello che resta da comprare.'
            : 'Tutti i mobili della casa stanza per stanza. Segna cosa hai già acquistato e cosa c’è già in casa: sotto restano solo i prodotti da comprare, con negozio e prezzo.'}
        </p>
        {shared && (
          <p className="l-shared" data-testid="list-shared">
            Sola lettura: è una copia della lista di chi te l’ha mandata. Per modificarla serve il progetto.
          </p>
        )}
      </div>
      {nItems === 0 ? (
        <EmptyState scene="list" title="Non ci sono ancora mobili">
          {embedded ? 'Tocca «Aggiungi» e metti i mobili nella casa: qui trovi il riepilogo di tutto quello che c’è nel modello.' : <>Apri la <a href="#demo">demo</a> o <a href="#editor">la tua casa</a> e aggiungi i mobili: qui trovi il riepilogo di tutto quello che c’è nel modello.</>}
        </EmptyState>
      ) : (
        <>
          <div className="l-stats">
            <div>
              <b data-testid="list-count">{nItems}</b>
              <span>{nItems === 1 ? 'mobile' : 'mobili'} nel progetto</span>
            </div>
            <div className="todo">
              <b data-testid="list-n-todo">{count.todo}</b>
              <span>da comprare</span>
            </div>
            <div className="bought">
              <b data-testid="list-n-bought">{count.bought}</b>
              <span>{count.bought === 1 ? 'acquistato' : 'acquistati'}</span>
            </div>
            <div className="have">
              <b data-testid="list-n-have">{count.have}</b>
              <span>già in casa</span>
            </div>
          </div>

          <div className="l-budget" data-testid="list-budget">
            <div className="l-budget-top">
              <h2 className="l-h">Budget</h2>
              {shared ? (
                <b>{budget ? eur(budget) : 'non indicato'}</b>
              ) : (
                <MoneyInput value={budget} onCommit={(n) => setBudget(null, n)} label="Budget della casa" testId="list-budget-total" placeholder="es. 5000" />
              )}
            </div>
            <BudgetBar spent={spent} todo={total} budget={budget} />
            <p className="note">
              Speso <b>{eur(Math.round(spent))}</b> · da spendere <b>{total > 0 ? eur(Math.round(total)) : '—'}</b>
              {budget ? (
                <>
                  {' '}
                  · {budget - spent - total >= 0 ? 'restano' : 'sfori di'} <b data-testid="list-budget-left">{eur(Math.abs(Math.round(budget - spent - total)))}</b>
                </>
              ) : null}
              {missing > 0 && `. ${missing} ${missing > 1 ? 'voci' : 'voce'} senza prezzo`}
            </p>
          </div>

          <div className="l-head">
            <h2 className="l-h">Tutti i mobili</h2>
            <div className="m-chips l-filter" role="group" aria-label="Mostra">
              {([['all', 'Tutti', nItems], ...BUY.map(([b, t]) => [b, t, count[b]])] as [Buy | 'all', string, number][]).map(([b, t, n]) => (
                <button key={b} className="chip" aria-pressed={filter === b} onClick={() => setFilter(b)} data-testid={`list-filter-${b}`}>
                  {t} <span>{n}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="l-rooms">
            {shown.length === 0 && <p className="note">Nessun mobile in questo gruppo.</p>}
            {shown.map((g) => (
              <section key={g.key} className="l-room" data-testid="list-room">
                <header>
                  <b>{g.room}</b>
                  {g.level && <span className="l-level">{g.level}</span>}
                  <span className="note">
                    {g.n} {g.n === 1 ? 'mobile' : 'mobili'}
                  </span>
                </header>
                {g.rid && (shared ? project.budget?.rooms?.[g.rid] || g.spent + g.todo > 0 : true) && (
                  <div className="l-room-budget">
                    {shared ? (
                      <span className="note">Budget {project.budget?.rooms?.[g.rid] ? eur(project.budget.rooms[g.rid]) : '—'}</span>
                    ) : (
                      <MoneyInput value={project.budget?.rooms?.[g.rid]} onCommit={(n) => setBudget(g.rid!, n)} label={`Budget ${g.room}`} small testId="list-budget-room" placeholder="budget" />
                    )}
                    <BudgetBar spent={g.spent} todo={g.todo} budget={project.budget?.rooms?.[g.rid]} />
                    <span className="note">
                      {g.spent + g.todo > 0 ? `${eur(Math.round(g.spent + g.todo))} in tutto` : 'nessun prezzo'}
                    </span>
                  </div>
                )}
                <ul>
                  {g.view.map((l) => (
                    <li key={l.it.id} className={`l-item is-${buyOf(l.it)}`} data-testid="list-item">
                      <FurniturePic type={l.it.type} size={40} />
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
                        <span className="note">
                          {cm(l.it)} ·{' '}
                          {l.p ? (
                            <span className={l.it.chosen ? 'l-prod' : ''}>
                              {l.it.chosen ? '' : 'in prova: '}
                              {l.p.retailer} {l.p.title}
                              {l.p.price != null && l.it.chosen ? ` ${eur(l.p.price)}` : ''}
                            </span>
                          ) : (
                            'generico'
                          )}
                        </span>
                      </div>
                      {shared ? (
                        <span className={`l-state is-${buyOf(l.it)}`}>
                          <BuyIcon b={buyOf(l.it)} /> {BUY.find(([b]) => b === buyOf(l.it))![1]}
                        </span>
                      ) : (
                      <div className="l-side">
                      <div className="l-buy" role="radiogroup" aria-label={`Stato di ${l.name}`}>
                        {BUY.map(([b, t]) => (
                          <button
                            key={b}
                            role="radio"
                            aria-checked={buyOf(l.it) === b}
                            className={`l-buy-${b}`}
                            title={t}
                            onClick={() => setBuy(l.ids, b)}
                            data-testid={`list-buy-${b}`}
                          >
                            <BuyIcon b={b} />
                            <span>{t}</span>
                          </button>
                        ))}
                      </div>
                      <button className="l-edit" aria-expanded={editing === l.ids[0]} onClick={() => setEditing(editing === l.ids[0] ? '' : l.ids[0])} data-testid="list-edit">
                        {l.it.note || l.it.url || l.it.price != null ? 'Modifica' : l.p && l.it.chosen ? '+ nota' : '+ prezzo, link, nota'}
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

          <h2 className="l-h">Da comprare</h2>
          {list.length + ownList.length === 0 ? (
            <p className="note">
              {nBought > 0
                ? 'Hai già preso tutto quello che avevi scelto.'
                : 'Nessun prodotto scelto ancora: seleziona un mobile, tocca «Ci sta?» e scegli un prodotto reale. Lo ritrovi qui con negozio e prezzo.'}
            </p>
          ) : (
            <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Stanza</th>
                    <th>Mobile</th>
                    <th>Prodotto</th>
                    <th>Misure</th>
                    <th className="num">Qtà</th>
                    <th className="num">Prezzo</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.p.id} data-testid="list-row">
                      <td>{[...r.rooms].join(', ')}</td>
                      <td>{r.label}</td>
                      <td>
                        <span className="retailer">{r.p.retailer}</span>
                        <br />
                        {r.p.title}
                      </td>
                      <td>{dimsText(r.p)}</td>
                      <td className="num">{r.p.pack ? `${units(r)} conf. da ${r.p.pack}` : r.qty}</td>
                      <td className="num">
                        {eur(r.p.price != null ? r.p.price * units(r) : null)}
                        <br />
                        <small className="note">{fmtDate(r.p.fetchedAt)}</small>
                      </td>
                      <td>
                        <a
                          className="btn small"
                          href={affiliateUrl(r.p)}
                          target="_blank"
                          rel={`noopener ${isAffiliate(r.p) ? 'sponsored nofollow' : ''}`.trim()}
                          onClick={() => track('outbound_click', { retailer: r.p.retailer, category: r.p.category, status: 'chosen', price: r.p.price, product: r.p.id })}
                        >
                          {r.p.retailer} ↗
                        </a>
                      </td>
                    </tr>
                  ))}
                  {ownList.map((r, i) => (
                    <tr key={`own-${i}`} data-testid="list-row-own">
                      <td>{[...r.rooms].join(', ')}</td>
                      <td>{r.label}</td>
                      <td>
                        <span className="retailer">{r.it.url ? hostOf(r.it.url) : 'Scelto da te'}</span>
                        {r.it.note && (
                          <>
                            <br />
                            {r.it.note}
                          </>
                        )}
                      </td>
                      <td>{cm(r.it)}</td>
                      <td className="num">{r.qty}</td>
                      <td className="num">{eur(r.it.price != null ? r.it.price * r.qty : null)}</td>
                      <td>
                        {r.it.url && (
                          <a className="btn small" href={safeUrl(r.it.url)} target="_blank" rel="noopener noreferrer">
                            Apri ↗
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="totals">
              {stores.map((x) => (
                <div key={x.st} className="total-store">
                  <span className="retailer">{x.st}</span>
                  <b>{x.sum > 0 ? eur(x.sum) : 'da verificare'}</b>
                  <span className="note">
                    {x.n} {x.n > 1 ? 'prodotti' : 'prodotto'}
                  </span>
                </div>
              ))}
              <div className="total-store all">
                <span className="retailer">Ancora da spendere</span>
                <b data-testid="list-total">{total > 0 ? eur(total) : 'da verificare'}</b>
                {missing > 0 && (
                  <span className="note">
                    {total > 0 ? '+ ' : ''}
                    {missing} {missing > 1 ? 'prodotti' : 'prodotto'} senza prezzo nei nostri dati: guardalo sul sito del negozio
                  </span>
                )}
              </div>
            </div>
            </>
          )}
          {nBought > 0 && (
            <p className="note l-spent" data-testid="list-spent">
              Già acquistati: {nBought} {nBought === 1 ? 'prodotto' : 'prodotti'}
              {spent > 0 ? `, circa ${eur(Math.round(spent))}` : ''}.
            </p>
          )}
          <div className="row">
            {!shared && (
              <button className="btn primary" onClick={share} data-testid="list-share">
                Condividi la lista
              </button>
            )}
            <button className="btn" onClick={copy}>
              Copia come testo
            </button>
            <span className="note" role="status">
              {copied}
            </span>
          </div>
          {link && (
            <label className="field">
              Copia questo link e mandalo a chi vive con te
              <input readOnly value={link} onFocus={(e) => e.target.select()} data-testid="list-link" />
            </label>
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
function BuyIcon({ b }: { b: Buy }) {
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
const hostOf = (u: string) => {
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
function MoneyInput({ value, onCommit, label, testId, placeholder, small, bare }: { value?: number; onCommit: (n: number | undefined) => void; label: string; testId?: string; placeholder?: string; small?: boolean; bare?: boolean }) {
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

function TextInput({ value, onCommit, testId, placeholder, type = 'text' }: { value?: string; onCommit: (t: string) => void; testId?: string; placeholder?: string; type?: string }) {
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
