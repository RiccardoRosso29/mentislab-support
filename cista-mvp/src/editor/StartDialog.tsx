import { useState } from 'react';
import { useStore } from '../model/store';
import { TEMPLATES, buildFromRects } from '../data/templates';
import { ROOM_TYPES } from '../data/roomTypes';
import { emptyProject } from '../model/project';
import { parseLength } from '../model/units';
import { track } from '../model/analytics';
import { Scene } from '../brand/Illustrations';

/**
 * Primo ingresso in «La mia casa». Tre strade grandi, come suggerisce lo scouting (docs/ux-scouting.md):
 * la stanza rettangolare da misure digitate porta a una stanza vera in pochi secondi, senza account.
 */
export default function StartDialog({ onClose }: { onClose: () => void }) {
  const { load, set, setTool, select } = useStore.getState();
  const [w, setW] = useState('');
  const [d, setD] = useState('');
  const [type, setType] = useState(1);
  const W = parseLength(w);
  const D = parseLength(d);
  const valid = W >= 100 && W <= 2000 && D >= 100 && D <= 2000;

  const startRoom = () => {
    const t = ROOM_TYPES[type];
    // le coordinate dei rettangoli sono sull'asse dei muri esterni (24 cm): l'interno resta W × D
    const p = buildFromRects(t.name, [{ name: t.name, floor: t.floor, x0: 0, y0: 0, x1: W + 24, y1: D + 24 }], [
      { kind: 'door', x: Math.min(60, W / 2), y: D + 24, width: 80 },
      { kind: 'window', x: (W + 24) / 2, y: 0, width: Math.min(120, W - 40) },
    ]);
    load(p);
    set({ view: 'split', panel: 'inspector' });
    setTool('select');
    select({ kind: 'room', id: p.rooms[0].id });
    track('project_started', { from: 'rect', w: W, d: D });
    onClose();
  };

  return (
    <div className="modal-back">
      <div className="modal wide" role="dialog" aria-labelledby="start-t">
        <Scene name="start" className="start-ill" />
        <h3 id="start-t">Da dove partiamo?</h3>
        <p className="note">Gratis e senza registrazione: il progetto si salva da solo in questo browser e puoi esportarlo quando vuoi.</p>
        <div className="start-grid">
          <form
            className="start-card primary"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) startRoom();
            }}
          >
            <span className="eyebrow">Il modo più rapido</span>
            <h4>Una stanza con le sue misure</h4>
            <p className="note">Misura col metro da muro a muro, sul pavimento. Puoi scrivere 340, 3,4 m o 3400 mm.</p>
            <label className="field">
              Stanza
              <select value={type} onChange={(e) => setType(Number(e.target.value))} id="start-type">
                {ROOM_TYPES.map((t, i) => (
                  <option key={t.name} value={i}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="fields two">
              <label className="field">
                Larghezza (cm)
                <input id="start-w" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} placeholder="es. 340" autoFocus />
              </label>
              <label className="field">
                Profondità (cm)
                <input id="start-d" inputMode="decimal" value={d} onChange={(e) => setD(e.target.value)} placeholder="es. 280" />
              </label>
            </div>
            {(w || d) && !valid && <p className="note">Scrivi due misure tra 1 e 20 metri.</p>}
            <button className="btn primary" type="submit" disabled={!valid} data-testid="start-room">
              Crea la stanza {valid ? `${String(W).replace('.', ',')} × ${String(D).replace('.', ',')} cm` : ''}
            </button>
          </form>
          <div className="start-card">
            <span className="eyebrow">Casa intera</span>
            <h4>Parti da un modello</h4>
            <p className="note">Una pianta tipica da correggere con le tue misure: tocchi una quota e scrivi quella vera.</p>
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                className="btn"
                onClick={() => {
                  load(t.build());
                  track('project_started', { from: t.id });
                  onClose();
                }}
              >
                {t.label} <span className="note">{t.area}</span>
              </button>
            ))}
          </div>
          <div className="start-card">
            <span className="eyebrow">Hai la planimetria?</span>
            <h4>Ricalca l’immagine</h4>
            <p className="note">Carichi la foto o lo screenshot della planimetria, la metti in scala con una misura che conosci e ci disegni sopra i muri.</p>
            <button
              className="btn"
              onClick={() => {
                load(emptyProject('La mia casa'));
                set({ view: '2d', panel: 'library' });
                track('project_started', { from: 'image' });
                onClose();
                setTimeout(() => document.getElementById('bg-file')?.click(), 50);
              }}
            >
              Carica la planimetria
            </button>
            <button
              className="btn"
              onClick={() => {
                load(emptyProject('La mia casa'));
                set({ view: '2d', panel: 'library' });
                setTool('wall');
                track('project_started', { from: 'blank' });
                onClose();
              }}
            >
              Disegna i muri a mano
            </button>
          </div>
        </div>
        <p className="note">
          Vuoi prima vedere come funziona? <a href="#demo" onClick={onClose}>Apri la casa di esempio arredata</a>.
        </p>
      </div>
    </div>
  );
}
