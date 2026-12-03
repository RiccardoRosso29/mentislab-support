import { allItems, allLevels, levelsOf } from '../model/levels';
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

export default function ListPage() {
  const project = useStore((s) => s.project);
  useEffect(() => track('list_viewed', { items: allItems(project).filter((i) => i.it.chosen).length }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const multi = levelsOf(project).length > 1;
  // riepilogo di tutti i mobili del modello, stanza per stanza (e piano per piano)
  type Line = { it: Item; qty: number; name: string; p?: Product };
  const groups: { key: string; room: string; level?: string; lines: Map<string, Line>; n: number }[] = [];
  for (const { level, data, active } of allLevels(project)) {
    const q = active ? project : { ...project, ...data };
    const byRoom = new Map<string, (typeof groups)[number]>();
    for (const r of q.rooms) byRoom.set(r.id, { key: `${level.id}:${r.id}`, room: r.name, level: multi ? level.name : undefined, lines: new Map(), n: 0 });
    const none = { key: `${level.id}:-`, room: 'Fuori dalle stanze', level: multi ? level.name : undefined, lines: new Map<string, Line>(), n: 0 };
    for (const it of data.items) {
      const g = byRoom.get(roomAt(q, it)?.id ?? '') ?? none;
      const p = it.productId ? productById(it.productId) : undefined;
      const name = it.label ?? defOf(it.type).label;
      const k = [it.type, name, Math.round(it.w), Math.round(it.d), Math.round(it.h), p?.id ?? '', it.chosen ? 1 : 0].join('|');
      const l = g.lines.get(k) ?? { it, qty: 0, name, p };
      l.qty++;
      g.lines.set(k, l);
      g.n++;
    }
    for (const g of [...byRoom.values(), none]) if (g.n) groups.push(g);
  }
  const nItems = groups.reduce((a, g) => a + g.n, 0);

  // stesso prodotto scelto più volte (es. 4 sedie): una riga con la quantità
  const rows = new Map<string, { p: Product; qty: number; rooms: Set<string>; label: string }>();
  // tutti i piani della casa: ogni mobile con la stanza del suo piano
  for (const { level, data, active } of allLevels(project)) for (const it of data.items) {
    if (!it.chosen || !it.productId) continue;
    const p = productById(it.productId);
    if (!p) continue;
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
      ...groups.flatMap((g) => [`${g.room}${g.level ? ` (${g.level})` : ''}:`, ...[...g.lines.values()].map((l) => `  - ${l.qty > 1 ? `${l.qty} × ` : ''}${l.name}, ${cm(l.it)}${l.p && l.it.chosen ? ` → ${l.p.retailer} ${l.p.title}` : ''}`)]),
      '',
      'Da comprare:',
      ...list.map((r) => `- ${r.label} (${[...r.rooms].join(', ')}): ${r.p.retailer} ${r.p.title}, ${dimsText(r.p)}, ${r.qty > 1 ? `${r.qty} pz, ` : ''}${eur(r.p.price != null ? r.p.price * units(r) : null)} — ${r.p.url}`),
      `Totale indicativo: ${total > 0 ? eur(total) : 'da verificare'}${missing ? ` (${missing} senza prezzo)` : ''}`,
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
    <div className="page-in">
      <div style={{ display: 'grid', gap: 8 }}>
        <span className="eyebrow">{project.name}</span>
        <h1>Lista</h1>
        <p className="lead">Tutti i mobili della casa stanza per stanza, e sotto i prodotti che hai scelto da comprare, con negozio e prezzo.</p>
      </div>
      {nItems === 0 ? (
        <EmptyState scene="list" title="Non ci sono ancora mobili">
          Apri la <a href="#demo">demo</a> o <a href="#editor">la tua casa</a> e aggiungi i mobili: qui trovi il riepilogo di tutto quello che c’è nel modello.
        </EmptyState>
      ) : (
        <>
          <div className="l-stats">
            <div>
              <b data-testid="list-count">{nItems}</b>
              <span>{nItems === 1 ? 'mobile' : 'mobili'} nel progetto</span>
            </div>
            <div>
              <b>{groups.length}</b>
              <span>{groups.length === 1 ? 'stanza' : 'stanze'} arredate</span>
            </div>
            <div>
              <b>{list.reduce((a, r) => a + r.qty, 0)}</b>
              <span>con un prodotto scelto</span>
            </div>
            <div className="all">
              <b>{total > 0 ? eur(total) : '—'}</b>
              <span>totale indicativo</span>
            </div>
          </div>

          <h2 className="l-h">Tutti i mobili</h2>
          <div className="l-rooms">
            {groups.map((g) => (
              <section key={g.key} className="l-room" data-testid="list-room">
                <header>
                  <b>{g.room}</b>
                  {g.level && <span className="l-level">{g.level}</span>}
                  <span className="note">
                    {g.n} {g.n === 1 ? 'mobile' : 'mobili'}
                  </span>
                </header>
                <ul>
                  {[...g.lines.values()].map((l) => (
                    <li key={l.it.id} className="l-item" data-testid="list-item">
                      <FurniturePic type={l.it.type} size={40} />
                      <div className="l-what">
                        <b>
                          {l.qty > 1 && <span className="l-qty">{l.qty} ×</span>}
                          {l.name}
                        </b>
                        <span className="note">{cm(l.it)}</span>
                      </div>
                      {l.p ? (
                        <span className={`l-tag ${l.it.chosen ? 'chosen' : 'trial'}`}>
                          {l.it.chosen ? '' : 'In prova · '}
                          {l.p.retailer}
                          {l.p.price != null && l.it.chosen ? ` · ${eur(l.p.price)}` : ''}
                        </span>
                      ) : (
                        <span className="l-tag">Generico</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <h2 className="l-h">Da comprare</h2>
          {list.length === 0 ? (
            <p className="note">Nessun prodotto scelto ancora: seleziona un mobile, tocca «Ci sta?» e scegli un prodotto reale. Lo ritrovi qui con negozio e prezzo.</p>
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
                <span className="retailer">Totale indicativo</span>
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
