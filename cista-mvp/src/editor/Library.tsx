import { useRef, useState } from 'react';
import { useStore } from '../model/store';
import { CATEGORIES, outdoorKinds, ROOMS, searchKinds, sectionsOf, type Kind } from '../model/kinds';
import { BySwitch, useBy } from '../brand/ShelfBy';
import { KindShot } from '../brand/KindShot';
import { configureNew } from '../configurator/store';
import { TEMPLATES } from '../data/templates';
import { emptyProject } from '../model/project';
import type { Project, RailKind } from '../model/types';
import RoofPanel from './RoofPanel';
import { OUTDOOR_SUBS } from '../model/furnitureMore';
import { FENCE_KINDS, RAIL } from '../model/outdoor';

const Grid = ({ kinds }: { kinds: Kind[] }) =>
  kinds.length ? (
    <div className="lib-grid" style={{ marginTop: 6 }}>
      {kinds.map((f) => (
        <button key={f.id} title={f.hint} onClick={() => configureNew(f.type, { patch: f.patch })} data-testid={`lib-${f.id}`}>
          <KindShot type={f.type} id={f.id} patch={f.patch} size={64} />
          {f.label}
        </button>
      ))}
    </div>
  ) : (
    <p className="note">Nessun mobile con questo nome.</p>
  );

/** una categoria che si apre e si chiude: si vede tutto l'indice senza scorrere centinaia di mobili */
function Shelf({ id, label, sections, open = false }: { id: string; label: string; sections: { title: string; kinds: Kind[] }[]; open?: boolean }) {
  const [on, setOn] = useState(open);
  return (
    <details className="lib-shelf" open={on} onToggle={(e) => setOn(e.currentTarget.open)}>
      <summary data-testid={`lib-cat-${id}`}>
        {label} <span>{sections.reduce((n, s) => n + s.kinds.length, 0)}</span>
      </summary>
      {on &&
        sections.map((s) => (
          <div key={s.title}>
            {s.title && <p className="note lib-sub">{s.title}</p>}
            <Grid kinds={s.kinds} />
          </div>
        ))}
    </details>
  );
}

export default function Library() {
  const project = useStore((s) => s.project);
  const wallKind = useStore((s) => s.wallKind);
  const wallThickness = useStore((s) => s.wallThickness);
  const fenceKind = useStore((s) => s.fenceKind);
  const { setTool, apply, load, set } = useStore.getState();
  const fileRef = useRef<HTMLInputElement>(null);
  const jsonRef = useRef<HTMLInputElement>(null);
  const [by, setBy] = useBy();
  const [q, setQ] = useState('');

  const onImage = (f: File) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        // scala iniziale: l'immagine larga circa 10 m; poi si calibra con due punti
        const scale = 1000 / img.naturalWidth;
        apply((p) => ({ ...p, background: { src: String(r.result), x: 0, y: 0, scale, opacity: 0.5, visible: true, naturalW: img.naturalWidth, naturalH: img.naturalHeight } }));
        setTool('calibrate');
      };
      img.src = String(r.result);
    };
    r.readAsDataURL(f);
  };

  return (
    <div className="lib">
      <div>
        <p className="eyebrow">Mobili</p>
        <input className="m-search lib-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca: divano, forno, stendino…" aria-label="Cerca tra i mobili" data-testid="lib-search" />
        {!q.trim() && <BySwitch by={by} onChange={setBy} />}
        {q.trim() ? (
          <Grid kinds={[...searchKinds(q, false), ...searchKinds(q, true)]} />
        ) : (
          <>
            {(by === 'type' ? CATEGORIES : ROOMS).map((c, i) => (
              <Shelf key={c.id} id={c.id} label={c.label} open={i === 0} sections={sectionsOf(c.id)} />
            ))}
            <Shelf id="esterni" label="Terrazzo e giardino" sections={OUTDOOR_SUBS.map((s) => ({ title: s, kinds: outdoorKinds(s) }))} />
          </>
        )}
      </div>
      <div>
        <p className="eyebrow">Muri</p>
        <div className="fields" style={{ marginTop: 6 }}>
          <label className="field">
            Tipo
            <select value={wallKind} onChange={(e) => set({ wallKind: e.target.value as 'ext' | 'int', wallThickness: e.target.value === 'ext' ? 24 : 10 })}>
              <option value="int">Tramezzo</option>
              <option value="ext">Muro esterno</option>
            </select>
          </label>
          <label className="field">
            Spessore (cm)
            <input type="number" min={4} max={60} value={wallThickness} onChange={(e) => set({ wallThickness: Number(e.target.value) || 10 })} />
          </label>
        </div>
      </div>
      <div>
        <p className="eyebrow">Recinzione</p>
        <div className="fields" style={{ marginTop: 6 }}>
          <label className="field full">
            Tipo di recinzione
            <select value={fenceKind} onChange={(e) => { set({ fenceKind: e.target.value as RailKind }); setTool('fence'); }} data-testid="fence-kind">
              {FENCE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {RAIL[k].label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div>
        <p className="eyebrow">Tetto</p>
        <RoofPanel onDraw={() => setTool('roof')} />
      </div>
      <div>
        <p className="eyebrow">Planimetria da immagine</p>
        <p className="note" style={{ margin: '6px 0' }}>
          Carica una foto o la scansione della planimetria, calibra la scala con una misura che conosci e ricalca i muri.
        </p>
        <div className="row">
          <button className="btn small" onClick={() => fileRef.current?.click()}>
            Carica immagine
          </button>
          {project.background && (
            <>
              <button className="btn small" onClick={() => setTool('calibrate')}>
                Calibra
              </button>
              <button className="btn small" onClick={() => apply((p) => ({ ...p, background: p.background && { ...p.background, visible: !p.background.visible } }))}>
                {project.background.visible ? 'Nascondi' : 'Mostra'}
              </button>
            </>
          )}
        </div>
        {project.background && (
          <label className="field" style={{ marginTop: 8 }}>
            Opacità
            <input type="range" min={0.1} max={1} step={0.05} value={project.background.opacity} onChange={(e) => apply((p) => ({ ...p, background: p.background && { ...p.background, opacity: Number(e.target.value) } }), false)} />
          </label>
        )}
        <input id="bg-file" ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && onImage(e.target.files[0])} />
      </div>
      <div>
        <p className="eyebrow">Progetto</p>
        <div className="row" style={{ marginTop: 6 }}>
          <button className="btn small" onClick={() => load({ ...emptyProject('La mia casa') })}>
            Nuovo vuoto
          </button>
          {TEMPLATES.map((t) => (
            <button key={t.id} className="btn small" onClick={() => load(t.build())}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          <button
            className="btn small"
            onClick={() => {
              const blob = new Blob([JSON.stringify(project, null, 1)], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `${project.name.replace(/\W+/g, '-').toLowerCase()}.json`;
              a.click();
            }}
          >
            Esporta JSON
          </button>
          <button className="btn small" onClick={() => jsonRef.current?.click()}>
            Importa JSON
          </button>
          <input
            ref={jsonRef}
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const p = JSON.parse(await f.text()) as Project;
                if (p.version === 1) load(p);
              } catch {
                /* file non valido: ignorato */
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
