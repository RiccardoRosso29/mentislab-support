import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExtraIcon } from '../brand/ExtraIcons';
import { track } from '../model/analytics';
import { eur } from '../model/catalog';
import { EXTRA_ICONS, SECTION_IDEAS, extrasOf, guessIcon, iconOf, qtyOf } from '../model/extras';
import { uid } from '../model/geometry';
import type { ListExtra, ListSection, Project } from '../model/types';
import { BUY, BuyIcon, MoneyInput, TextInput, hostOf, safeUrl, type Buy } from './ListPage';

const buyOf = (x: ListExtra): Buy => x.buy ?? 'todo';
const labelOf = (b: Buy) => BUY.find(([k]) => k === b)![1];

/**
 * Sezioni libere della Lista: come stanze in più, ma per le cose che non stanno nella pianta né nel 3D
 * (bicchieri, piatti, lenzuola…). Ogni oggetto ha nome, quantità, prezzo, negozio o link e il suo stato.
 */
export function ListExtras({ project, apply, shared, filter }: { project: Project; apply: (f: (p: Project) => Project) => void; shared?: boolean; filter: Buy | 'all' }) {
  const sections = extrasOf(project);
  const [editing, setEditing] = useState(''); // id dell'oggetto o della sezione aperti
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [sure, setSure] = useState(''); // sezione da eliminare: secondo tocco per confermare

  const setSections = (f: (s: ListSection[]) => ListSection[]) => apply((p) => ({ ...p, extras: f(extrasOf(p)) }));
  const setSection = (sid: string, patch: Partial<ListSection>) => setSections((ss) => ss.map((s) => (s.id === sid ? { ...s, ...patch } : s)));
  const setItem = (sid: string, xid: string, patch: Partial<ListExtra>) =>
    setSections((ss) =>
      ss.map((s) =>
        s.id === sid
          ? {
              ...s,
              items: s.items.map((x) => {
                if (x.id !== xid) return x;
                const out: ListExtra = { ...x, ...patch };
                for (const k of Object.keys(out) as (keyof ListExtra)[]) if (out[k] === undefined || out[k] === '') delete out[k];
                return out;
              }),
            }
          : s,
      ),
    );
  const addSection = (name: string) => {
    const n = name.trim();
    if (!n) return;
    const s: ListSection = { id: uid('sec'), name: n.slice(0, 60), items: [] };
    setSections((ss) => [...ss, s]);
    setAdding(false);
    setNewName('');
    track('list_section_added', { name: n.slice(0, 40) });
  };
  const addItem = (sid: string, name: string) => {
    const n = name.trim();
    if (!n) return;
    setSections((ss) => ss.map((s) => (s.id === sid ? { ...s, items: [...s.items, { id: uid('obj'), name: n.slice(0, 80) }] } : s)));
    track('list_extra_added', { icon: guessIcon(n) });
  };
  const removeItem = (sid: string, xid: string) => setSections((ss) => ss.map((s) => (s.id === sid ? { ...s, items: s.items.filter((x) => x.id !== xid) } : s)));

  const shown = sections.map((s) => ({ s, view: s.items.filter((x) => filter === 'all' || buyOf(x) === filter) })).filter(({ view }) => filter === 'all' || view.length);
  if (shared && !sections.some((s) => s.items.length)) return null;
  const ideas = SECTION_IDEAS.filter((i) => !sections.some((s) => s.name.toLowerCase() === i.toLowerCase()));

  return (
    <div className="l-extras" data-testid="list-extras">
      <div className="l-xhead">
        <h2 className="l-h">Altri acquisti</h2>
        <p className="note">Piatti, bicchieri, lenzuola… le cose della casa che non stanno nella pianta. Le conti nel totale e le spunti quando le hai prese.</p>
      </div>
      <div className="l-rooms">
        {shown.map(({ s, view }) => {
          const cost = s.items.reduce((a, x) => a + (x.buy !== 'have' && x.price != null ? x.price * qtyOf(x) : 0), 0);
          return (
            <section key={s.id} className="l-room l-xsec" data-testid="list-section">
              <header>
                <span className="l-xsec-ic">
                  <ExtraIcon id={iconOf(s)} size={20} />
                </span>
                <b>{s.name}</b>
                <span className="note">
                  {s.items.length} {s.items.length === 1 ? 'oggetto' : 'oggetti'}
                  {cost > 0 ? ` · ${eur(Math.round(cost))}` : ''}
                </span>
                {!shared && (
                  <button className="l-edit l-xsec-edit" aria-expanded={editing === s.id} aria-label={`Modifica la sezione ${s.name}`} onClick={() => setEditing(editing === s.id ? '' : s.id)} data-testid="list-section-edit">
                    <Pencil />
                  </button>
                )}
              </header>
              {editing === s.id && !shared && (
                <div className="l-form" data-testid="list-section-form">
                  <label className="field wide">
                    Nome della sezione
                    <TextInput value={s.name} onCommit={(t) => t && setSection(s.id, { name: t.slice(0, 60) })} testId="list-section-rename" />
                  </label>
                  <IconPicker name={s.name} value={s.icon} onPick={(icon) => setSection(s.id, { icon })} />
                  <div className="l-form-end">
                    <button
                      className={`btn small ${sure === s.id ? 'danger' : 'ghost'}`}
                      onClick={() => {
                        if (sure !== s.id && s.items.length) return setSure(s.id);
                        setSections((ss) => ss.filter((x) => x.id !== s.id));
                        setSure('');
                        setEditing('');
                      }}
                      data-testid="list-section-delete"
                    >
                      {sure === s.id ? `Sì, elimina anche ${s.items.length === 1 ? 'l’oggetto' : `i ${s.items.length} oggetti`}` : 'Elimina la sezione'}
                    </button>
                    <button className="btn small" onClick={() => setEditing('')}>
                      Fatto
                    </button>
                  </div>
                </div>
              )}
              <ul>
                {view.map((x) => (
                  <li key={x.id} className={`l-item l-x is-${buyOf(x)}`} data-testid="list-extra">
                    <span className="l-pic is-icon" data-icon={iconOf(x)}>
                      <ExtraIcon id={iconOf(x)} size={24} />
                    </span>
                    <div className="l-what">
                      <b className="l-xname">
                        {qtyOf(x) > 1 && <span className="l-qty">{qtyOf(x)} ×</span>}
                        {x.name}
                      </b>
                      {(x.shop || x.price != null || x.url) && (
                        <span className="l-own">
                          {[x.shop, x.price != null ? `${eur(x.price * qtyOf(x))}${qtyOf(x) > 1 ? ` (${eur(x.price)} l’uno)` : ''}` : ''].filter(Boolean).join(' · ')}
                          {x.url && (
                            <a href={safeUrl(x.url)} target="_blank" rel="noopener noreferrer">
                              {hostOf(x.url)} ↗
                            </a>
                          )}
                        </span>
                      )}
                      {x.note && <span className="note l-xnote">{x.note}</span>}
                    </div>
                    {shared ? (
                      <span className={`l-state is-${buyOf(x)}`}>
                        <BuyIcon b={buyOf(x)} /> {labelOf(buyOf(x))}
                      </span>
                    ) : (
                      <div className="l-side">
                        <StatusPicker value={buyOf(x)} name={x.name} onPick={(b) => setItem(s.id, x.id, { buy: b === 'todo' ? undefined : b })} prefix="list-x" />
                        <button
                          className={`l-edit${x.note || x.url || x.price != null || x.shop ? ' has' : ''}`}
                          aria-expanded={editing === x.id}
                          aria-label={`Modifica ${x.name}`}
                          onClick={() => setEditing(editing === x.id ? '' : x.id)}
                          data-testid="list-x-edit"
                        >
                          <Pencil />
                        </button>
                      </div>
                    )}
                    {editing === x.id && !shared && (
                      <div className="l-form" data-testid="list-x-form">
                        <label className="field wide">
                          Nome
                          <TextInput value={x.name} onCommit={(t) => t && setItem(s.id, x.id, { name: t.slice(0, 80) })} testId="list-x-name" />
                        </label>
                        <label className="field">
                          Quantità
                          <TextInput value={x.qty ? String(x.qty) : ''} onCommit={(t) => setItem(s.id, x.id, { qty: Math.min(999, Math.max(1, Math.round(Number(t) || 1))) > 1 ? Math.min(999, Math.round(Number(t))) : undefined })} testId="list-x-qty" placeholder="1" type="number" />
                        </label>
                        <label className="field">
                          Prezzo a pezzo (€)
                          <MoneyInput value={x.price} onCommit={(n) => setItem(s.id, x.id, { price: n })} label="Prezzo a pezzo" testId="list-x-price" placeholder="es. 3,50" bare />
                        </label>
                        <label className="field">
                          Negozio
                          <TextInput value={x.shop} onCommit={(t) => setItem(s.id, x.id, { shop: t.slice(0, 60) })} testId="list-x-shop" placeholder="es. mercato, online" />
                        </label>
                        <label className="field">
                          Link
                          <TextInput value={x.url} onCommit={(t) => setItem(s.id, x.id, { url: t })} testId="list-x-url" placeholder="https://…" type="url" />
                        </label>
                        <label className="field wide">
                          Nota
                          <TextInput value={x.note} onCommit={(t) => setItem(s.id, x.id, { note: t })} testId="list-x-note" placeholder="es. colore bianco, 6 pezzi" />
                        </label>
                        <IconPicker name={x.name} value={x.icon} onPick={(icon) => setItem(s.id, x.id, { icon })} />
                        <div className="l-form-end">
                          <button className="btn small ghost" onClick={() => removeItem(s.id, x.id)} data-testid="list-x-delete">
                            Elimina
                          </button>
                          <button className="btn small" onClick={() => setEditing('')}>
                            Fatto
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {!shared && filter === 'all' && <AddRow onAdd={(n) => addItem(s.id, n)} />}
            </section>
          );
        })}
        {!shared &&
          (adding ? (
            <section className="l-room l-xnew" data-testid="list-section-new-form">
              <form
                className="l-xnew-f"
                onSubmit={(e) => {
                  e.preventDefault();
                  addSection(newName);
                }}
              >
                <span className="l-xsec-ic">
                  <ExtraIcon id={guessIcon(newName)} size={20} />
                </span>
                <input autoFocus value={newName} maxLength={60} placeholder="Nome della sezione, es. Cucina e tavola" onChange={(e) => setNewName(e.target.value)} aria-label="Nome della nuova sezione" data-testid="list-section-name" />
                <button className="btn primary small" disabled={!newName.trim()} data-testid="list-section-create">
                  Crea
                </button>
              </form>
              {ideas.length > 0 && (
                <div className="l-xideas">
                  <span className="note">Oppure:</span>
                  {ideas.map((i) => (
                    <button key={i} className="chip" onClick={() => addSection(i)} data-testid="list-section-idea">
                      <ExtraIcon id={guessIcon(i)} size={16} />
                      {i}
                    </button>
                  ))}
                </div>
              )}
              <button className="l-xcancel" onClick={() => setAdding(false)}>
                Annulla
              </button>
            </section>
          ) : (
            <button className="l-xadd-sec" onClick={() => setAdding(true)} data-testid="list-section-new">
              <span aria-hidden="true">+</span> Nuova sezione
            </button>
          ))}
      </div>
    </div>
  );
}

/** riga per aggiungere un oggetto: scrivi il nome e premi Invio, l'icona arriva da sola */
function AddRow({ onAdd }: { onAdd: (name: string) => void }) {
  const [t, setT] = useState('');
  return (
    <form
      className="l-xadd"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(t);
        setT('');
      }}
    >
      <span className="l-xadd-ic" aria-hidden="true">
        {t.trim() ? <ExtraIcon id={guessIcon(t)} size={20} /> : '+'}
      </span>
      <input value={t} maxLength={80} placeholder="Aggiungi un oggetto, es. Bicchieri" onChange={(e) => setT(e.target.value)} aria-label="Nuovo oggetto" data-testid="list-x-add" />
      {t.trim() && (
        <button className="btn small primary" data-testid="list-x-add-ok">
          Aggiungi
        </button>
      )}
    </form>
  );
}

/** l'icona: «Auto» (dal nome, nessuna griglia) oppure «Scegli», che apre la griglia di tutte le icone */
function IconPicker({ name, value, onPick }: { name: string; value?: string; onPick: (icon: string | undefined) => void }) {
  const [choose, setChoose] = useState(!!value);
  const auto = guessIcon(name);
  return (
    <div className="field wide l-xicons">
      Icona
      <div className="l-xicon-mode" role="radiogroup" aria-label="Icona">
        <button
          role="radio"
          aria-checked={!choose}
          onClick={() => {
            setChoose(false);
            onPick(undefined);
          }}
          data-testid="list-x-icon-auto"
        >
          <ExtraIcon id={auto} size={18} />
          Auto
        </button>
        <button
          role="radio"
          aria-checked={choose}
          onClick={() => {
            setChoose(true);
            if (!value) onPick(auto);
          }}
          data-testid="list-x-icon-choose"
        >
          {value && choose ? <ExtraIcon id={value} size={18} /> : null}
          Scegli
        </button>
      </div>
      {!choose && <small className="note">Scelta dal nome «{name}».</small>}
      {choose && (
        <div className="l-xicon-grid" role="radiogroup" aria-label="Scegli l'icona" data-testid="list-x-icon-grid">
          {EXTRA_ICONS.map((i) => (
            <button key={i.id} role="radio" aria-checked={value === i.id} aria-label={i.label} title={i.label} className="l-xicon" onClick={() => onPick(i.id)} data-testid={`list-x-icon-${i.id}`}>
              <ExtraIcon id={i.id} size={20} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * stato in una tendina: da comprare, acquistato, già in casa. La tendina si apre sopra la pagina
 * (non dentro la sezione), così non viene tagliata dai bordi; se sotto non c'è spazio si apre verso l'alto.
 */
export function StatusPicker({ value, name, onPick, prefix }: { value: Buy; name: string; onPick: (b: Buy) => void; prefix: string }) {
  const [pos, setPos] = useState<{ top: number; right: number; up: boolean } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  // dove aprire la tendina: sotto il tasto, sopra se sotto non c'è posto; sempre dentro lo schermo
  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    // lo spazio libero è quello tra la barra in alto e la barra in basso dell'app (se ci sono)
    const lo = Math.min(window.innerHeight, document.querySelector('.m-tabs, .ab-tabs')?.getBoundingClientRect().top ?? Infinity);
    const hi = Math.max(0, document.querySelector('.m-top, .h-top, header.top')?.getBoundingClientRect().bottom ?? 0);
    if (!r || r.bottom < hi || r.top > lo) return null;
    const H = 140;
    const up = lo - r.bottom < H + 12 && r.top - hi > H + 12;
    const top = up ? r.top - 6 : Math.min(r.bottom + 6, lo - H - 8);
    return { top: Math.max(hi + 8, top), right: Math.max(8, window.innerWidth - r.right), up };
  };
  const open = () => setPos(place());
  useEffect(() => {
    if (!pos) return;
    const close = (e: Event) => {
      const t = e.target as Element;
      if (t.closest?.('.l-state-menu') || btn.current?.contains(t)) return;
      setPos(null);
    };
    // scorrendo, la tendina segue il tasto (e si chiude se il tasto esce dallo schermo)
    const follow = () => setPos(place());
    document.addEventListener('pointerdown', close);
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      document.removeEventListener('pointerdown', close);
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  }, [!!pos]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span className="l-state-wrap">
      <button
        ref={btn}
        className={`l-state-btn is-${value}`}
        aria-haspopup="menu"
        aria-expanded={!!pos}
        aria-label={`Stato: ${labelOf(value)}. Cambia`}
        title={labelOf(value)}
        onClick={() => (pos ? setPos(null) : open())}
        data-testid={`${prefix}-status`}
      >
        <BuyIcon b={value} />
      </button>
      {pos &&
        createPortal(
          <span className={`l-state-menu is-float${pos.up ? ' is-up' : ''}`} role="menu" aria-label={`Stato di ${name}`} style={{ top: pos.top, right: pos.right }}>
            {BUY.map(([b, t]) => (
              <button
                key={b}
                role="menuitemradio"
                aria-checked={value === b}
                className={`l-buy-${b}`}
                onClick={() => {
                  onPick(b);
                  setPos(null);
                }}
                data-testid={`${prefix}-buy-${b}`}
              >
                <BuyIcon b={b} />
                {t}
              </button>
            ))}
          </span>,
          document.body,
        )}
    </span>
  );
}

function Pencil() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  );
}
