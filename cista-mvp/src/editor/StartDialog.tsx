import { useState } from 'react';
import { useStore } from '../model/store';
import { TEMPLATES, buildShapeRoom, type RoomShape } from '../data/templates';
import { ROOM_TYPES } from '../data/roomTypes';
import { emptyProject } from '../model/project';
import { parseLength } from '../model/units';
import { track } from '../model/analytics';
import { Scene } from '../brand/Illustrations';
import PlanImport from './PlanImport';

/**
 * Primo ingresso in «La mia casa». Tre strade grandi, come suggerisce lo scouting (docs/ux-scouting.md):
 * la stanza rettangolare da misure digitate porta a una stanza vera in pochi secondi, senza account.
 */
export default function StartDialog({ onClose }: { onClose: () => void }) {
  const { load, set, setTool, select } = useStore.getState();
  const [w, setW] = useState('');
  const [d, setD] = useState('');
  const [type, setType] = useState(1);
  const [plan, setPlan] = useState(false);
  const [shape, setShape] = useState<RoomShape>('rect');
  const [cw, setCw] = useState('');
  const [cd, setCd] = useState('');
  const W = parseLength(w);
  const D = parseLength(d);
  // angolo mancante (L) o nicchia: se non scritti, metà stanza per la L e 120 × 60 per la nicchia
  const CW = parseLength(cw) || (shape === 'L' ? Math.round(W / 2) : 120);
  const CD = parseLength(cd) || (shape === 'L' ? Math.round(D / 2) : 60);
  const shapeOk = shape === 'rect' || (shape === 'L' ? CW >= 30 && CD >= 30 && CW < W - 50 && CD < D - 50 : CW >= 40 && CD >= 20 && CW < W && CD <= 300);
  const valid = W >= 100 && W <= 2000 && D >= 100 && D <= 2000 && shapeOk;

  const startRoom = () => {
    const t = ROOM_TYPES[type];
    // misure interne da muro a muro; i muri esterni (24 cm) stanno fuori
    const p = buildShapeRoom(t.name, t.floor, shape, W, D, CW, CD);
    load(p);
    set({ view: 'split', panel: 'inspector' });
    setTool('select');
    select({ kind: 'room', id: p.rooms[0].id });
    track('project_started', { from: shape === 'rect' ? 'rect' : `shape-${shape}`, w: W, d: D });
    onClose();
  };

  if (plan) return <PlanImport onClose={() => setPlan(false)} onDone={onClose} />;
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
            <div className="seg start-shapes" role="radiogroup" aria-label="Forma della stanza">
              {(
                [
                  ['rect', 'Rettangolare', 'M3 4h18v16H3z'],
                  ['L', 'A L', 'M3 4h10v7h8v9H3z'],
                  ['niche', 'Con nicchia', 'M3 8h6V4h6v4h6v12H3z'],
                ] as const
              ).map(([id, label, d]) => (
                <button key={id} type="button" role="radio" aria-checked={shape === id} aria-pressed={shape === id} onClick={() => setShape(id)} data-testid={`start-shape-${id}`}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d={d} strokeLinejoin="round" />
                  </svg>
                  {label}
                </button>
              ))}
            </div>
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
            {shape !== 'rect' && (
              <div className="fields two">
                <label className="field">
                  {shape === 'L' ? 'Angolo che manca: largo' : 'Nicchia: larga'}
                  <input id="start-cw" inputMode="decimal" value={cw} onChange={(e) => setCw(e.target.value)} placeholder={String(CW || '')} />
                </label>
                <label className="field">
                  {shape === 'L' ? 'profondo' : 'profonda'}
                  <input id="start-cd" inputMode="decimal" value={cd} onChange={(e) => setCd(e.target.value)} placeholder={String(CD || '')} />
                </label>
              </div>
            )}
            {(w || d) && !valid && <p className="note">{shapeOk ? 'Scrivi due misure tra 1 e 20 metri.' : shape === 'L' ? 'L’angolo che manca deve essere più piccolo della stanza.' : 'La nicchia deve essere più stretta della parete.'}</p>}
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
            <h4>Il 3D dalla planimetria</h4>
            <p className="note">Carichi lo screenshot dell’annuncio: riconosco muri, porte, finestre e stanze e creo il modello 3D. Gratis, direttamente nel browser.</p>
            <button className="btn primary" onClick={() => setPlan(true)} data-testid="start-plan">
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
