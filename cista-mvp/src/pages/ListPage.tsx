import { allLevels, levelsOf } from '../model/levels';
import { EmptyState } from '../brand/Illustrations';
import { useEffect, useState } from 'react';
import { useStore } from '../model/store';
import { affiliateUrl, eur, fmtDate, isAffiliate, productById } from '../model/catalog';
import { roomAt } from '../model/project';
import { defOf } from '../model/furniture';
import { track } from '../model/analytics';
import { dimsText } from '../editor/ProductPanel';
import type { Product } from '../model/types';

export default function ListPage() {
  const project = useStore((s) => s.project);
  useEffect(() => track('list_viewed', { items: project.items.filter((i) => i.chosen).length }), []); // eslint-disable-line react-hooks/exhaustive-deps

  // stesso prodotto scelto più volte (es. 4 sedie): una riga con la quantità
  const rows = new Map<string, { p: Product; qty: number; rooms: Set<string>; label: string }>();
  // tutti i piani della casa: ogni mobile con la stanza del suo piano
  for (const { level, data, active } of allLevels(project)) for (const it of data.items) {
    if (!it.chosen || !it.productId) continue;
    const p = productById(it.productId);
    if (!p) continue;
    const q = active ? project : { ...project, ...data };
    const multi = levelsOf(project).length > 1;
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
      `Lista acquisti · ${project.name}`,
      ...list.map((r) => `- ${r.label} (${[...r.rooms].join(', ')}): ${r.p.retailer} ${r.p.title}, ${dimsText(r.p)}, ${r.qty > 1 ? `${r.qty} pz, ` : ''}${eur(r.p.price != null ? r.p.price * units(r) : null)} — ${r.p.url}`),
      `Totale indicativo: ${total > 0 ? eur(total) : 'da verificare'}${missing ? ` (${missing} senza prezzo)` : ''}`,
      'Fatta con CiSta: mobili che ci stanno, al centimetro.',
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
        <h1>Lista acquisti</h1>
        <p className="lead">I prodotti che hai scelto per i mobili della casa, con il negozio e il prezzo rilevato. Prima di ordinare controlla misure e prezzo sulla scheda.</p>
      </div>
      {list.length === 0 ? (
        <EmptyState scene="list" title="La lista è ancora vuota">
          Apri la <a href="#demo">demo</a> o <a href="#editor">la tua casa</a>, seleziona un mobile e scegli un prodotto: lo ritrovi qui con negozio e prezzo.
        </EmptyState>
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
