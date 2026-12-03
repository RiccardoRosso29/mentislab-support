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

type Buy = 'todo' | 'bought' | 'have';
const BUY: [Buy, string][] = [
  ['todo', 'Da comprare'],
  ['bought', 'Acquistato'],
  ['have', 'Già in casa'],
];
const buyOf = (it: Item): Buy => it.buy ?? 'todo';

export default function ListPage({ embedded, onShow }: { embedded?: boolean; onShow?: (itemId: string) => void } = {}) {
  const project = useStore((s) => s.project);
  const apply = useStore((s) => s.apply);
  const [filter, setFilter] = useState<Buy | 'all'>('all');
  const setBuy = (ids: string[], b: Buy) => {
    apply((p) => mapItems(p, new Set(ids), (it) => ({ ...it, buy: b === 'todo' ? undefined : b })));
    track('list_status', { status: b, items: ids.length });
  };
  useEffect(() => track('list_viewed', { items: allItems(project).filter((i) => i.it.chosen).length }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const multi = levelsOf(project).length > 1;
  // riepilogo di tutti i mobili del modello, stanza per stanza (e piano per piano)
  type Line = { it: Item; qty: number; name: string; p?: Product; ids: string[] };
  const groups: { key: string; room: string; level?: string; lines: Map<string, Line>; n: number; active: boolean }[] = [];
  const count: Record<Buy, number> = { todo: 0, bought: 0, have: 0 };
  for (const { level, data, active } of allLevels(project)) {
    const q = active ? project : { ...project, ...data };
    const byRoom = new Map<string, (typeof groups)[number]>();
    for (const r of q.rooms) byRoom.set(r.id, { key: `${level.id}:${r.id}`, room: r.name, level: multi ? level.name : undefined, lines: new Map(), n: 0, active });
    const none = { key: `${level.id}:-`, room: 'Fuori dalle stanze', level: multi ? level.name : undefined, lines: new Map<string, Line>(), n: 0, active };
    for (const it of data.items) {
      const g = byRoom.get(roomAt(q, it)?.id ?? '') ?? none;
      const p = it.productId ? productById(it.productId) : undefined;
      const name = it.label ?? defOf(it.type).label;
      const k = [it.type, name, Math.round(it.w), Math.round(it.d), Math.round(it.h), p?.id ?? '', it.chosen ? 1 : 0, buyOf(it)].join('|');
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
  for (const { level, data, active } of allLevels(project)) for (const it of data.items) {
    if (!it.chosen || !it.productId || it.buy === 'have') continue;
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
  const total = list.reduce((a, r) => a + (r.p.price ?? 0) * units(r), 0);
  const missing = list.filter((r) => r.p.price == null).length;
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
        <p className="lead">Tutti i mobili della casa stanza per stanza. Segna cosa hai già acquistato e cosa c’è già in casa: sotto restano solo i prodotti da comprare, con negozio e prezzo.</p>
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
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <h2 className="l-h">Da comprare</h2>
          {list.length === 0 ? (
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
            <button className="btn" onClick={copy}>
              Copia la lista
            </button>
            <span className="note" role="status">
              {copied}
            </span>
          </div>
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
