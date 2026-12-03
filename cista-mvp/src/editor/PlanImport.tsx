import { useEffect, useRef, useState } from 'react';
import { useStore } from '../model/store';
import { emptyProject } from '../model/project';
import { guessToProject, rasterFromImage, recognize, type PlanGuess } from '../model/recognize';
import { parseLength } from '../model/units';
import { track } from '../model/analytics';

type Loaded = { src: string; img: HTMLImageElement; factor: number; guess: PlanGuess | null };

const m = (cm: number) => (cm / 100).toFixed(2).replace('.', ',');

/**
 * Dalla planimetria al modello 3D, gratis e senza inviare l'immagine a nessuno: il riconoscimento gira nel browser.
 * Si vede subito cosa è stato trovato, si corregge la scala con la larghezza della casa e si crea il modello.
 * Se l'immagine è troppo confusa resta la strada del ricalco a mano, con l'immagine già in scala sotto.
 */
export default function PlanImport({ onClose, onDone }: { onClose: () => void; onDone?: () => void }) {
  const { load, set, setTool } = useStore.getState();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<Loaded | null>(null);
  const [width, setWidth] = useState('');

  useEffect(() => {
    // il selettore dei file si apre subito
    const t = setTimeout(() => fileRef.current?.click(), 60);
    return () => clearTimeout(t);
  }, []);

  const onFile = (f: File) => {
    setBusy(true);
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const { raster, factor } = await rasterFromImage(img);
        // lascia disegnare lo stato «sto leggendo» prima del calcolo
        await new Promise((ok) => setTimeout(ok, 30));
        const guess = recognize(raster);
        setData({ src: String(r.result), img, factor, guess });
        setWidth(guess ? m(houseWidth(guess, guess.cmPerPx)) : '');
        setBusy(false);
        track('plan_recognized', { walls: guess?.walls.length ?? 0, rooms: guess?.rooms.length ?? 0 });
      };
      img.onerror = () => setBusy(false);
      img.src = String(r.result);
    };
    r.readAsDataURL(f);
  };

  const g = data?.guess ?? null;
  // la scala: dalla larghezza scritta, altrimenti quella stimata dallo spessore dei muri
  const typed = parseLength(width.includes(',') || width.includes('.') || Number(width) < 50 ? `${width} m` : width);
  const k = g && typed > 100 ? typed / (g.box.x1 - g.box.x0 + extT(g)) : (g?.cmPerPx ?? 1);

  const create = () => {
    if (!data || !g) return;
    const p = guessToProject(g, k, { name: 'La mia casa', src: data.src, natural: { w: data.img.naturalWidth, h: data.img.naturalHeight }, factor: data.factor });
    load(p);
    set({ view: '3d' });
    setTool('select');
    track('project_started', { from: 'plan-auto', walls: p.walls.length, rooms: p.rooms.length });
    onDone?.();
    onClose();
  };
  const trace = () => {
    if (!data) return;
    const p = emptyProject('La mia casa');
    // in scala se il riconoscimento l'ha stimata, altrimenti l'immagine larga circa 10 m (poi si calibra)
    const scale = g ? k * data.factor : 1000 / data.img.naturalWidth;
    const ox = g ? -g.box.x0 * k : 0;
    const oy = g ? -g.box.y0 * k : 0;
    load({ ...p, background: { src: data.src, x: Math.round(ox), y: Math.round(oy), scale, opacity: 0.5, visible: true, naturalW: data.img.naturalWidth, naturalH: data.img.naturalHeight } });
    set({ view: '2d', panel: 'library' });
    setTool(g ? 'wall' : 'calibrate');
    track('project_started', { from: 'image' });
    onDone?.();
    onClose();
  };

  const W = data ? data.img.naturalWidth * data.factor : 1;
  const H = data ? data.img.naturalHeight * data.factor : 1;
  const nDoors = g ? g.walls.reduce((s, w) => s + w.gaps.length, 0) : 0;

  return (
    <div className="modal-back">
      <div className="modal wide pi" role="dialog" aria-labelledby="pi-t" data-testid="plan-import">
        <h3 id="pi-t">Dalla planimetria al modello 3D</h3>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} data-testid="plan-file" />
        {!data && (
          <div className="pi-pick">
            <p className="note">
              Carica lo screenshot o la foto della planimetria (quella dell’annuncio va benissimo). Riconosco muri, porte, finestre e stanze <b>direttamente sul tuo telefono</b>: gratis, e l’immagine non viene inviata a nessuno.
            </p>
            <button className="btn primary" onClick={() => fileRef.current?.click()} disabled={busy}>
              {busy ? 'Sto leggendo la planimetria…' : 'Scegli l’immagine'}
            </button>
            <p className="note">Funziona meglio con piante dritte, nitide e coi muri pieni scuri. Una foto storta o un disegno a mano si ricalcano più facilmente a mano.</p>
          </div>
        )}
        {data && (
          <>
            <div className="pi-view">
              <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Planimetria con i muri trovati">
                <image href={data.src} width={W} height={H} opacity={0.55} />
                {g?.rooms.map((r, i) => (
                  <polygon key={i} points={r.poly.map((q) => `${q.x},${q.y}`).join(' ')} fill="var(--brand)" fillOpacity={0.22} />
                ))}
                {g?.walls.map((w, i) => (
                  <line key={i} x1={w.a.x} y1={w.a.y} x2={w.b.x} y2={w.b.y} stroke={w.ext ? 'var(--ink)' : 'var(--brand-strong)'} strokeWidth={Math.max(3, w.t)} strokeOpacity={0.85} />
                ))}
                {g?.walls.flatMap((w, i) =>
                  w.gaps.map(([g0, g1, empty], j) => {
                    const dx = w.b.x - w.a.x;
                    const dy = w.b.y - w.a.y;
                    const L = Math.hypot(dx, dy) || 1;
                    return (
                      <line
                        key={`${i}-${j}`}
                        x1={w.a.x + (dx / L) * g0}
                        y1={w.a.y + (dy / L) * g0}
                        x2={w.a.x + (dx / L) * g1}
                        y2={w.a.y + (dy / L) * g1}
                        stroke={w.ext && !empty ? '#3a8fd6' : 'var(--ok)'}
                        strokeWidth={Math.max(4, w.t * 1.2)}
                      />
                    );
                  }),
                )}
              </svg>
            </div>
            {g ? (
              <div className="pi-side">
                <p className="pi-found" data-testid="plan-found">
                  Trovati <b>{g.walls.length} muri</b>, <b>{g.rooms.length} {g.rooms.length === 1 ? 'stanza' : 'stanze'}</b> e <b>{nDoors} {nDoors === 1 ? 'apertura' : 'aperture'}</b>.
                </p>
                <p className="note">
                  <span className="pi-key ext" /> muri esterni <span className="pi-key int" /> tramezzi <span className="pi-key door" /> porte <span className="pi-key win" /> finestre
                </p>
                <label className="field">
                  Larghezza della casa, da fuori a fuori (m)
                  <input inputMode="decimal" value={width} onChange={(e) => setWidth(e.target.value)} data-testid="plan-width" />
                </label>
                <p className="note">L’ho stimata dallo spessore dei muri. Se sulla planimetria c’è una quota, scrivila qui: tutto il resto si mette in scala.</p>
                <div className="row">
                  <button className="btn primary" onClick={create} data-testid="plan-create">
                    Crea il modello 3D
                  </button>
                  <button className="btn" onClick={trace}>
                    Ricalco a mano
                  </button>
                </div>
                <p className="note">Dopo puoi correggere tutto: tocca un muro per spostarlo o una quota per scrivere la misura vera.</p>
              </div>
            ) : (
              <div className="pi-side">
                <p className="pi-found" data-testid="plan-none">
                  Non trovo muri chiari in questa immagine.
                </p>
                <p className="note">Capita con le foto storte, i muri tratteggiati o le piante molto piccole. Puoi ricalcarla a mano: la metti sotto, la porti in scala con una misura che conosci e ci disegni sopra i muri.</p>
                <div className="row">
                  <button className="btn primary" onClick={trace}>
                    Ricalco a mano
                  </button>
                  <button className="btn" onClick={() => fileRef.current?.click()}>
                    Prova un’altra immagine
                  </button>
                </div>
              </div>
            )}
          </>
        )}
        <button className="btn small pi-close" onClick={onClose}>
          Annulla
        </button>
      </div>
    </div>
  );
}

/** spessore dei muri esterni in pixel (la larghezza «da fuori a fuori» include mezzo muro per parte) */
const extT = (g: PlanGuess) => {
  const ext = g.walls.filter((w) => w.ext).map((w) => w.t);
  return ext.length ? ext.reduce((a, b) => a + b, 0) / ext.length : 0;
};
const houseWidth = (g: PlanGuess, k: number) => (g.box.x1 - g.box.x0 + extT(g)) * k;
