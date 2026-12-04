import { useEffect, useState } from 'react';
import { readVersions, useStore } from '../model/store';
import { isDemo } from '../data/demos';

const hhmm = (t: number) => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const when = (t: number) =>
  new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** stato del salvataggio sempre visibile: la paura più grande nelle recensioni dei concorrenti è perdere il progetto */
export function SaveStatus({ readOnly, onVersions }: { readOnly: boolean; onVersions: () => void }) {
  const project = useStore((s) => s.project);
  const savedAt = useStore((s) => s.savedAt);
  const error = useStore((s) => s.saveError);
  if (isDemo(project.id)) {
    return (
      <span className="save" data-state="demo" title="La demo torna com'era a ogni apertura: per salvare, apri «La mia casa».">
        Demo · non si salva
      </span>
    );
  }
  if (readOnly) return <span className="save" data-state="demo">Progetto condiviso: copia di sola lettura</span>;
  if (error) {
    return (
      <span className="save" data-state="error" role="alert">
        Non salvato: lo spazio del browser è pieno. Esporta il progetto dal pannello Mobili.
      </span>
    );
  }
  return (
    <button className="save" data-state="ok" onClick={onVersions} title="Il progetto si salva da solo in questo browser. Clic per le versioni precedenti." data-testid="save-status">
      {savedAt ? `Salvato alle ${hhmm(savedAt)}` : 'Si salva da solo'} · versioni
    </button>
  );
}

export function VersionsDialog({ onClose }: { onClose: () => void }) {
  const id = useStore((s) => s.project.id);
  const versions = readVersions().filter((v) => v.project.id === id);
  const { load } = useStore.getState();
  return (
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-labelledby="ver-t">
        <h3 id="ver-t">Versioni precedenti</h3>
        <p className="note">Una copia ogni 10 minuti di lavoro, le ultime 10, solo in questo browser. Ripristinare una versione non cancella le altre.</p>
        {versions.length === 0 ? (
          <p className="note">Nessuna versione ancora: la prima si crea con la prossima modifica.</p>
        ) : (
          <ul className="versions">
            {versions.map((v) => (
              <li key={v.at}>
                <span>
                  {when(v.at)} · {v.project.rooms.length} stanze, {v.project.items.length} mobili
                </span>
                <button
                  className="btn small"
                  onClick={() => {
                    load({ ...v.project });
                    onClose();
                  }}
                >
                  Ripristina
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="row">
          <button className="btn" onClick={onClose}>
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}

const SHORTCUTS: [string, string][] = [
  ['V', 'Seleziona e sposta'],
  ['M', 'Muri a catena (digita la lunghezza: 240, 2,4m, 2400mm, poi Invio)'],
  ['S', 'Stanza rettangolare'],
  ['P · F', 'Porta · finestra'],
  ['C · T · O · A', 'Pilastro · termosifone · ostacolo in alto · armadio a muro'],
  ['Q', 'Metro e quote'],
  ['B', 'Mostra o nascondi la planimetria di sfondo'],
  ['R · Maiusc+R', 'Ruota il mobile di 90° · di 15°'],
  ['Frecce · Maiusc+frecce', 'Sposta il mobile di 1 cm · di 10 cm'],
  ['Ctrl+D', 'Duplica'],
  ['Canc', 'Elimina'],
  ['Ctrl+Z · Ctrl+Maiusc+Z', 'Annulla · ripeti'],
  ['Maiusc tenuto', 'Disegna senza aggancio'],
  ['Esc', 'Finisci il muro, torna a Seleziona'],
  ['?', 'Questo elenco'],
];

export function HelpDialog({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-labelledby="help-t">
        <h3 id="help-t">Scorciatoie da tastiera</h3>
        <table className="keys">
          <tbody>
            {SHORTCUTS.map(([k, d]) => (
              <tr key={k}>
                <th>
                  {k.split(' · ').map((x, i) => (
                    <span key={x}>
                      {i > 0 && ' · '}
                      <kbd>{x}</kbd>
                    </span>
                  ))}
                </th>
                <td>{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="row">
          <button className="btn primary" onClick={onClose} autoFocus>
            Ho capito
          </button>
        </div>
      </div>
    </div>
  );
}

const PHONE_KEY = 'cista:phone-note';
/** sul telefono lo diciamo subito: si consulta e si inseriscono le misure, si disegna meglio da tablet o computer */
export function PhoneNote() {
  const [show, setShow] = useState(() => {
    try {
      return matchMedia('(max-width: 700px)').matches && !localStorage.getItem(PHONE_KEY);
    } catch {
      return false;
    }
  });
  if (!show) return null;
  return (
    <div className="phone-note" role="note">
      <span>Sul telefono puoi guardare la casa, scrivere le misure prese col metro e scegliere i prodotti. Per disegnare la pianta è più comodo un tablet o un computer.</span>
      <button
        className="btn small"
        onClick={() => {
          try {
            localStorage.setItem(PHONE_KEY, '1');
          } catch {
            /* niente */
          }
          setShow(false);
        }}
      >
        Ok
      </button>
    </div>
  );
}
