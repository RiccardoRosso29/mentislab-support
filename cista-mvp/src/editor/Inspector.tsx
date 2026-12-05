import RailPicker from './RailPicker';
import { OUTDOOR_LABEL, RAIL } from '../model/outdoor';
import { carryGuests } from '../model/hosts';
import { useEffect, useState } from 'react';
import { useStore } from '../model/store';
import type { Fixture, FurnitureStyle, Item, Opening, Project, Room, Wall } from '../model/types';
import { DOOR_STYLES, FLOORS, WINDOW_STYLES } from '../model/finishes';
import WallPaint from './WallPaint';
import { FURNITURE_STYLES, styleApplies } from '../model3d/styles';
import { defOf } from '../model/furniture';
import { deleteSel, duplicateSel, rotateSel } from '../model/edit';
import { roomArea, roomAt, wallGeom } from '../model/project';
import { parseLength } from '../model/units';
import { suggestionsFor } from '../data/roomTypes';
import { fmtCm } from '../model/geometry';
import { productById } from '../model/catalog';
import { track } from '../model/analytics';

function Num({ label, value, onCommit, step = 1, full }: { label: string; value: number; onCommit: (n: number) => void; step?: number; full?: boolean }) {
  const [s, setS] = useState(String(Math.round(value * 10) / 10).replace('.', ','));
  useEffect(() => setS(String(Math.round(value * 10) / 10).replace('.', ',')), [value]);
  const commit = () => {
    const n = parseLength(s.replace(/^-/, '')) * (s.trim().startsWith('-') ? -1 : 1);
    if (Number.isFinite(n) && Math.abs(n - value) > 0.01) onCommit(n);
    else setS(String(Math.round(value * 10) / 10).replace('.', ','));
  };
  const id = `f-${label.replace(/\W+/g, '-')}`;
  return (
    <label className={`field${full ? ' full' : ''}`} htmlFor={id}>
      {label}
      <input id={id} inputMode="decimal" value={s} step={step} onChange={(e) => setS(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} />
    </label>
  );
}

/** misura presa in casa = bloccata: si sblocca solo confermando (come magicplan), così non si cambia per sbaglio */
function MeasuredLock({ measured, onChange }: { measured: boolean; onChange: (m: boolean) => void }) {
  const [ask, setAsk] = useState(false);
  if (!measured) {
    return (
      <button className="btn small" onClick={() => onChange(true)} data-testid="lock-measure">
        Segna come misurata in casa (la blocca)
      </button>
    );
  }
  return (
    <div className="locked" data-testid="measure-locked">
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7zm2 0h4V5a2 2 0 0 0-4 0z" fill="currentColor" />
      </svg>
      {ask ? (
        <>
          <span>Questa misura l’hai presa tu. La sblocco?</span>
          <button
            className="btn small"
            onClick={() => {
              onChange(false);
              setAsk(false);
            }}
          >
            Sì, sblocca
          </button>
          <button className="btn small" onClick={() => setAsk(false)}>
            No
          </button>
        </>
      ) : (
        <>
          <span>Misurata in casa: bloccata</span>
          <button className="btn small" onClick={() => setAsk(true)}>
            Sblocca
          </button>
        </>
      )}
    </div>
  );
}

function Txt({ label, value, onCommit, full = true }: { label: string; value: string; onCommit: (s: string) => void; full?: boolean }) {
  const [s, setS] = useState(value);
  useEffect(() => setS(value), [value]);
  const id = `t-${label.replace(/\W+/g, '-')}`;
  return (
    <label className={`field${full ? ' full' : ''}`} htmlFor={id}>
      {label}
      <input id={id} value={s} onChange={(e) => setS(e.target.value)} onBlur={() => s !== value && onCommit(s)} onKeyDown={(e) => e.key === 'Enter' && s !== value && onCommit(s)} />
    </label>
  );
}

/** onFindProducts: sul telefono apre il foglio «Abbina» (sul computer c'è la scheda Prodotti del pannello) */
export default function Inspector({ onFindProducts }: { onFindProducts?: () => void } = {}) {
  const sel = useStore((s) => s.sel);
  const project = useStore((s) => s.project);
  const { apply, select, set } = useStore.getState();
  if (!sel) {
    return (
      <>
        <h3>Nessuna selezione</h3>
        <p className="note">Tocca un mobile, un muro, una porta o una stanza nella pianta (o un mobile nel 3D) per vederne le misure e modificarle.</p>
        <div className="callout">
          Il cuore di CiSta!: seleziona un mobile e apri <b>Prodotti</b> per vedere solo i prodotti reali che ci stanno in quello spazio, con il motivo in centimetri.
        </div>
      </>
    );
  }
  const actions = (
    <div className="row">
      {(sel.kind === 'item' || sel.kind === 'fixture') && (
        <button className="btn small" onClick={() => apply((p) => rotateSel(p, sel, 90))}>
          Ruota 90°
        </button>
      )}
      {sel.kind === 'item' && (
        <button
          className="btn small"
          onClick={() => {
            const r = duplicateSel(project, sel);
            apply(() => r.p);
            select(r.sel);
          }}
        >
          Duplica
        </button>
      )}
      <button
        className="btn small"
        onClick={() => {
          apply((p) => deleteSel(p, sel));
          select(null);
        }}
      >
        Elimina
      </button>
    </div>
  );

  if (sel.kind === 'item') {
    const it = project.items.find((i) => i.id === sel.id);
    if (!it) return null;
    const def = defOf(it.type);
    // cambiando misure o posizione, chi è appoggiato o agganciato a questo mobile lo segue
    const up = (patch: Partial<Item>) =>
      apply((p) => {
        const prev = p.items.find((i) => i.id === it.id)!;
        const next = { ...prev, ...patch };
        return carryGuests({ ...p, items: p.items.map((i) => (i.id === it.id ? next : i)) }, prev, next);
      });
    const upParam = (k: string, val: number) => up({ params: { ...(it.params ?? {}), [k]: val } });
    const prod = productById(it.productId);
    return (
      <>
        <div>
          <p className="eyebrow">{def.group}</p>
          <h3>{it.label ?? def.label}</h3>
          {prod && (
            <p className="note" style={{ marginTop: 4 }}>
              {it.chosen ? 'Abbinato' : 'In prova'}: {prod.retailer} · {prod.title}
            </p>
          )}
        </div>
        {def.catalog && (
          <button
            className="btn primary"
            data-testid="find-products"
            onClick={() => {
              if (onFindProducts) onFindProducts();
              else set({ panel: 'products' });
              track('slot_search_opened', { type: it.type });
            }}
          >
            {it.chosen && prod ? 'Cambia il prodotto abbinato' : 'Abbina un prodotto vero'}
          </button>
        )}
        {!it.productId && styleApplies(it.type) && <StylePicker value={it.style ?? 'moderno'} onPick={(st) => up({ style: st, color: undefined })} onAll={(st) => apply((p) => ({ ...p, items: p.items.map((i) => (!i.productId && styleApplies(i.type) ? { ...i, style: st, color: undefined } : i)) }))} />}
        <div className="fields">
          <Num label="Larghezza (cm)" value={it.w} onCommit={(n) => up({ w: n })} />
          <Num label="Profondità (cm)" value={it.d} onCommit={(n) => up({ d: n })} />
          <Num label="Altezza (cm)" value={it.h} onCommit={(n) => up({ h: n })} />
          <Num label="Rotazione (°)" value={it.rot} onCommit={(n) => up({ rot: ((n % 360) + 360) % 360 })} />
          {def.z != null && <Num label="Da terra (cm)" value={it.z ?? def.z} onCommit={(n) => up({ z: n })} />}
          {it.type === 'sofa-bed' && <Num label="Ingombro da aperto (cm)" value={it.params?.openDepth ?? 220} onCommit={(n) => upParam('openDepth', n)} />}
          {it.type === 'sofa-chaise' && (
            <>
              <Num label="Profondità chaise (cm)" value={it.params?.chaiseDepth ?? 160} onCommit={(n) => upParam('chaiseDepth', n)} />
              <Num label="Larghezza chaise (cm)" value={it.params?.chaiseWidth ?? 90} onCommit={(n) => upParam('chaiseWidth', n)} />
              <label className="field">
                Chaise a
                <select value={it.params?.chaiseSide ?? 1} onChange={(e) => upParam('chaiseSide', Number(e.target.value))}>
                  <option value={1}>destra</option>
                  <option value={-1}>sinistra</option>
                </select>
              </label>
            </>
          )}
          {it.type === 'wardrobe' && (
            <label className="field">
              Ante
              <select value={it.params?.sliding ?? 0} onChange={(e) => upParam('sliding', Number(e.target.value))}>
                <option value={0}>a battente</option>
                <option value={1}>scorrevoli</option>
              </select>
            </label>
          )}
          <label className="field">
            Colore
            <input type="color" value={it.color ?? def.color} onChange={(e) => up({ color: e.target.value })} />
          </label>
          <Num label="Passaggio minimo davanti" value={it.passage?.min ?? def.passage.min} onCommit={(n) => up({ passage: { min: n, comfort: Math.max(n, it.passage?.comfort ?? def.passage.comfort) } })} />
          <Num label="Passaggio comodo davanti" value={it.passage?.comfort ?? def.passage.comfort} onCommit={(n) => up({ passage: { min: Math.min(n, it.passage?.min ?? def.passage.min), comfort: n } })} />
        </div>
        <label className="check">
          <input type="checkbox" checked={!!it.fixed} onChange={(e) => up({ fixed: e.target.checked })} /> Fisso (non si sposta trascinando)
        </label>
        {it.model && (
          <button className="btn small" onClick={() => up({ ...it.model!, productId: undefined, chosen: false, model: undefined })}>
            Torna al modello ({fmtCm(it.model.w)} × {fmtCm(it.model.d)})
          </button>
        )}
        {actions}
      </>
    );
  }

  if (sel.kind === 'fixture') {
    const f = project.fixtures.find((i) => i.id === sel.id);
    if (!f) return null;
    const up = (patch: Partial<Fixture>) => apply((p) => ({ ...p, fixtures: p.fixtures.map((i) => (i.id === f.id ? { ...i, ...patch } : i)) }));
    return (
      <>
        <div>
          <p className="eyebrow">Elemento fisso</p>
          <h3>{f.label}</h3>
        </div>
        <div className="fields">
          <Txt label="Nome" value={f.label} onCommit={(s) => up({ label: s })} />
          <Num label="Larghezza (cm)" value={f.w} onCommit={(n) => up({ w: n })} />
          <Num label="Profondità / sporgenza (cm)" value={f.d} onCommit={(n) => up({ d: n })} />
          <Num label="Da terra (cm)" value={f.z0} onCommit={(n) => up({ z0: n })} />
          <Num label="Fino a (cm)" value={f.z1} onCommit={(n) => up({ z1: n })} />
          <Num label="Rotazione (°)" value={f.rot} onCommit={(n) => up({ rot: n })} />
          {(f.kind === 'closet' || f.kind === 'appliance' || f.kind === 'kitchen') && (
            <Num label="Spazio libero davanti (cm)" value={f.frontClearance ?? 0} onCommit={(n) => up({ frontClearance: n })} />
          )}
        </div>
        <label className="check">
          <input type="checkbox" checked={!!f.measured} onChange={(e) => up({ measured: e.target.checked })} /> Misure prese in casa
        </label>
        {f.kind === 'closet' && (
          <div>
            <p className="eyebrow">Interni</p>
            {(f.sections ?? []).map((s, k) => {
              const upS = (patch: Partial<NonNullable<Fixture['sections']>[number]>) =>
                up({ sections: (f.sections ?? []).map((x, j) => (j === k ? { ...x, ...patch } : x)) });
              return (
                <div key={k} className="fields" style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)' }}>
                  <Txt label="Parte" value={s.label} onCommit={(v) => upS({ label: v })} />
                  <Num label="Larghezza interna" value={s.w} onCommit={(n) => upS({ w: n })} />
                  <Num label="Profondità interna" value={s.d} onCommit={(n) => upS({ d: n })} />
                  <Num label="Larghezza utile" value={s.usableW ?? s.w} onCommit={(n) => upS({ usableW: n })} />
                  <Num label="Profondità utile" value={s.usableD ?? s.d} onCommit={(n) => upS({ usableD: n })} />
                  <Txt label="Mensole e note" value={s.shelves ?? ''} onCommit={(v) => upS({ shelves: v })} />
                </div>
              );
            })}
            <button className="btn small" style={{ marginTop: 8 }} onClick={() => up({ sections: [...(f.sections ?? []), { label: 'Nuova parte', w: 50, d: 55 }] })}>
              Aggiungi parte
            </button>
          </div>
        )}
        {actions}
      </>
    );
  }

  if (sel.kind === 'opening') {
    const o = project.openings.find((i) => i.id === sel.id);
    if (!o) return null;
    const up = (patch: Partial<Opening>) => apply((p) => ({ ...p, openings: p.openings.map((i) => (i.id === o.id ? { ...i, ...patch } : i)) }));
    const isWin = o.kind === 'window' || o.kind === 'window-fixed';
    return (
      <>
        <div>
          <p className="eyebrow">Apertura</p>
          <h3>{openingTitle(o)}</h3>
        </div>
        <OpeningStyler o={o} up={up} />
        <div className="fields">
          <Num label="Larghezza senza coprifilo" value={o.width} onCommit={(n) => up({ width: n })} />
          <Num label="Altezza" value={o.height} onCommit={(n) => up({ height: n })} />
          {isWin && <Num label="Davanzale da terra" value={o.sill} onCommit={(n) => up({ sill: n })} />}
          <Num label="Posizione sul muro" value={o.offset} onCommit={(n) => up({ offset: n })} />
        </div>
        <label className="check">
          <input type="checkbox" checked={!!o.measured} onChange={(e) => up({ measured: e.target.checked })} /> Misurata in casa
        </label>
        {actions}
      </>
    );
  }

  if (sel.kind === 'wall') {
    const w = project.walls.find((i) => i.id === sel.id);
    if (!w) return null;
    const g = wallGeom(project, w);
    const up = (patch: Partial<Wall>) => apply((p: Project) => ({ ...p, walls: p.walls.map((i) => (i.id === w.id ? { ...i, ...patch } : i)) }));
    if (w.rail)
      return (
        <>
          <div>
            <p className="eyebrow">Terrazzo</p>
            <h3>{RAIL[w.rail].label}</h3>
            <p className="note">Lunghezza {fmtCm(g.length)} cm. Il tipo vale per tutto il bordo del terrazzo.</p>
          </div>
          <RailPicker wallId={w.id} />
          <div className="fields">
            <Num label="Altezza (cm)" value={w.height} onCommit={(n) => up({ height: n })} />
          </div>
          {actions}
        </>
      );
    return (
      <>
        <div>
          <p className="eyebrow">Muro</p>
          <h3>{w.kind === 'ext' ? 'Muro esterno' : 'Tramezzo'}</h3>
          <p className="note">Lunghezza sull’asse {fmtCm(g.length)} cm. Per la misura esatta tocca la quota blu nella pianta, oppure seleziona la stanza e tocca il lato interno.</p>
        </div>
        <div className="fields">
          <Num label="Spessore (cm)" value={w.thickness} onCommit={(n) => up({ thickness: n })} />
          <Num label="Altezza (cm)" value={w.height} onCommit={(n) => up({ height: n })} />
          <label className="field full">
            Tipo
            <select value={w.kind} onChange={(e) => up({ kind: e.target.value as Wall['kind'] })}>
              <option value="ext">Muro esterno</option>
              <option value="int">Tramezzo</option>
            </select>
          </label>
        </div>
        <p className="eyebrow">Colore di questa parete</p>
        <WallPaint wallId={w.id} />
        {actions}
      </>
    );
  }

  if (sel.kind === 'room') {
    const r = project.rooms.find((i) => i.id === sel.id);
    if (!r) return null;
    const up = (patch: Partial<Room>) => apply((p) => ({ ...p, rooms: p.rooms.map((i) => (i.id === r.id ? { ...i, ...patch } : i)) }));
    return (
      <>
        <div>
          <p className="eyebrow">{r.outdoor ? OUTDOOR_LABEL[r.outdoor] : 'Stanza'} · {roomArea(project, r).toFixed(1).replace('.', ',')} m²</p>
          <h3>{r.name}</h3>
          <p className="note">Le quote blu lungo i lati sono le misure interne, a filo dei muri finiti.{r.nodeIds ? ' Toccane una per scrivere la misura esatta.' : ''}</p>
        </div>
        {!project.items.some((it) => roomAt(project, it)?.id === r.id) && (
          <div className="callout suggest">
            <b>Cosa ti serve qui?</b>
            <span className="note">Scegli un mobile e fai clic nella stanza: vicino a un muro si aggancia da solo. Poi apri «Prodotti» per vedere quelli che ci stanno.</span>
            <div className="chips">
              {suggestionsFor(r.name).map((t) => (
                <button key={t} className="btn small" onClick={() => useStore.getState().setTool('place', t)} data-testid={`suggest-${t}`}>
                  + {defOf(t).label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="fields">
          <Txt label="Nome" value={r.name} onCommit={(s) => up({ name: s })} />
          <label className="field">
            Ambiente
            <select
              value={r.outdoor ?? ''}
              data-testid="room-outdoor"
              onChange={(e) => {
                const o = (e.target.value || undefined) as Room['outdoor'];
                const outFloor = !!FLOORS.find((f) => f.id === r.floor)?.outdoor;
                up({ outdoor: o, floor: !!o === outFloor ? r.floor : o ? (o === 'garden' ? 'grass' : 'decking') : 'parquet' });
              }}
            >
              <option value="">Interno</option>
              <option value="terrace">Terrazzo</option>
              <option value="balcony">Balcone</option>
              <option value="garden">Giardino</option>
            </select>
          </label>
          <label className="field full">
            Pavimento
            <select value={r.floor} onChange={(e) => up({ floor: e.target.value as Room['floor'] })} data-testid="room-floor">
              {(r.outdoor ? [true, false] : [false, true]).map((out) => (
                <optgroup key={String(out)} label={out ? 'Da esterno' : 'Da interno'}>
                  {FLOORS.filter((f) => !!f.outdoor === out).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label} · {f.hint}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {!r.outdoor && <p className="note full">Per il colore delle pareti tocca il muro che vuoi dipingere.</p>}
        </div>
        {r.outdoor && (
          <>
            <p className="eyebrow">Ringhiera</p>
            <RailPicker roomId={r.id} />
          </>
        )}
        {actions}
      </>
    );
  }

  if (sel.kind === 'dim') {
    const d = project.dims.find((i) => i.id === sel.id);
    if (!d) return null;
    const up = (patch: Partial<typeof d>) => apply((p) => ({ ...p, dims: p.dims.map((i) => (i.id === d.id ? { ...i, ...patch } : i)) }));
    return (
      <>
        <div>
          <p className="eyebrow">Quota</p>
          <h3>{d.label ?? `${fmtCm(Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y))} cm`}</h3>
          <p className="note">Le misure prese in casa si vedono in blu e prevalgono sul disegno; quelle stimate in grigio con «≈».</p>
        </div>
        <MeasuredLock measured={d.measured} onChange={(m) => up({ measured: m })} />
        <div className="fields">
          {!d.measured && <Txt label="Testo della quota (la misura reale)" value={d.label ?? ''} onCommit={(s) => up({ label: s || undefined })} />}
          <Num label="Scostamento dalla linea (cm)" value={d.offset} onCommit={(n) => up({ offset: n })} />
        </div>
        {actions}
      </>
    );
  }
  return null;
}

/** stile del mobile: stesso ingombro, altri materiali, gambe e maniglie */
function StylePicker({ value, onPick, onAll }: { value: FurnitureStyle; onPick: (s: FurnitureStyle) => void; onAll: (s: FurnitureStyle) => void }) {
  return (
    <div className="stylepick" data-testid="item-style">
      <p className="eyebrow">Stile</p>
      <div className="stylepick-row" role="radiogroup" aria-label="Stile del mobile">
        {FURNITURE_STYLES.map((st) => (
          <button key={st.id} role="radio" aria-checked={value === st.id} onClick={() => onPick(st.id)} title={st.hint} data-testid={`style-${st.id}`}>
            <span className="stylepick-dot" style={{ background: `linear-gradient(135deg, ${st.swatch[0]} 50%, ${st.swatch[1]} 50%)` }} />
            {st.label}
          </button>
        ))}
      </div>
      <button className="btn small" onClick={() => onAll(value)} data-testid="style-all">
        Usa lo stile «{FURNITURE_STYLES.find((x) => x.id === value)?.label}» per tutti i mobili
      </button>
    </div>
  );
}

export function openingTitle(o: Opening) {
  if (o.kind === 'gap') return 'Varco';
  if (o.kind === 'window-fixed') return 'Finestra fissa';
  if (o.kind === 'window') {
    if (o.sill <= 5) return 'Portafinestra';
    return o.mech === 'tilt' ? 'Finestra a vasistas' : o.mech === 'slide' ? 'Finestra scorrevole' : o.leaves === 2 ? 'Finestra a due ante' : 'Finestra a un’anta';
  }
  if (o.kind === 'sliding') return o.pocket ? 'Porta a scomparsa' : 'Porta scorrevole';
  return o.leaves === 2 ? 'Porta a due ante' : 'Porta a battente';
}

type Variant = { id: string; label: string; patch: Partial<Opening>; is: (o: Opening) => boolean };
const DOOR_VARIANTS: Variant[] = [
  { id: 'swing', label: 'Battente', patch: { kind: 'door', leaves: 1 }, is: (o) => o.kind === 'door' && o.leaves !== 2 },
  { id: 'double', label: 'Due ante', patch: { kind: 'door', leaves: 2 }, is: (o) => o.kind === 'door' && o.leaves === 2 },
  { id: 'sliding', label: 'Scorrevole esterna', patch: { kind: 'sliding', pocket: false }, is: (o) => o.kind === 'sliding' && !o.pocket },
  { id: 'pocket', label: 'A scomparsa', patch: { kind: 'sliding', pocket: true }, is: (o) => o.kind === 'sliding' && !!o.pocket },
  { id: 'gap', label: 'Varco senza porta', patch: { kind: 'gap' }, is: (o) => o.kind === 'gap' },
];
const WINDOW_VARIANTS: Variant[] = [
  { id: 'one', label: 'Un’anta', patch: { kind: 'window', leaves: 1, mech: 'swing' }, is: (o) => o.kind === 'window' && o.sill > 5 && (o.mech ?? 'swing') === 'swing' && o.leaves !== 2 },
  { id: 'two', label: 'Due ante', patch: { kind: 'window', leaves: 2, mech: 'swing' }, is: (o) => o.kind === 'window' && o.sill > 5 && (o.mech ?? 'swing') === 'swing' && o.leaves === 2 },
  { id: 'tilt', label: 'Vasistas', patch: { kind: 'window', leaves: 1, mech: 'tilt' }, is: (o) => o.kind === 'window' && o.mech === 'tilt' },
  { id: 'slide', label: 'Scorrevole', patch: { kind: 'window', leaves: 2, mech: 'slide' }, is: (o) => o.kind === 'window' && o.mech === 'slide' },
  { id: 'fixed', label: 'Fissa', patch: { kind: 'window-fixed' }, is: (o) => o.kind === 'window-fixed' },
  { id: 'french', label: 'Portafinestra', patch: { kind: 'window', leaves: 2, mech: 'swing', sill: 0, height: 240 }, is: (o) => o.kind === 'window' && o.sill <= 5 && o.mech !== 'slide' },
];

/** tipo, finitura e verso di porte e finestre, con lo schizzo in pianta che cambia subito */
export function OpeningStyler({ o, up }: { o: Opening; up: (patch: Partial<Opening>) => void }) {
  const isWin = o.kind === 'window' || o.kind === 'window-fixed';
  const variants = isWin ? WINDOW_VARIANTS : DOOR_VARIANTS;
  const styles = isWin ? WINDOW_STYLES : DOOR_STYLES;
  const style = o.style ?? styles[0].id;
  const turns = o.kind === 'door' || o.kind === 'sliding' || (o.kind === 'window' && o.mech !== 'slide');
  return (
    <div className="ostyle" data-testid="opening-styler">
      <div className="seg ostyle-what" role="radiogroup" aria-label="Porta o finestra">
        <button role="radio" aria-pressed={!isWin} aria-checked={!isWin} onClick={() => isWin && up({ kind: 'door', sill: 0, height: 210, leaves: 1, style: undefined })} data-testid="opening-is-door">
          Porta
        </button>
        <button role="radio" aria-pressed={isWin} aria-checked={isWin} onClick={() => !isWin && up({ kind: 'window', sill: 90, height: 140, leaves: 1, mech: 'swing', style: undefined })} data-testid="opening-is-window">
          Finestra
        </button>
      </div>
      <div className="ostyle-grid" role="radiogroup" aria-label="Tipo">
        {variants.map((v) => (
          <button key={v.id} role="radio" aria-checked={v.is(o)} onClick={() => up(!isWin && v.id !== 'gap' && o.kind === 'gap' ? { ...v.patch, height: 210 } : v.patch.kind === 'window' && o.sill <= 5 && v.id !== 'french' ? { ...v.patch, sill: 90, height: 140 } : v.patch)} data-testid={`opening-v-${v.id}`}>
            <OpeningGlyph o={{ ...o, ...v.patch }} />
            {v.label}
          </button>
        ))}
      </div>
      {o.kind !== 'gap' && (
        <>
          <p className="eyebrow">Finitura</p>
          <div className="stylepick-row" role="radiogroup" aria-label="Finitura">
            {styles.map((st) => (
              <button key={st.id} role="radio" aria-checked={style === st.id} onClick={() => up({ style: st.id })} data-testid={`opening-s-${st.id}`}>
                <span className="stylepick-dot" style={{ background: st.color }} />
                {st.label}
              </button>
            ))}
          </div>
        </>
      )}
      {turns && (
        <div className="row ostyle-flip">
          <button className="btn small" onClick={() => up({ hinge: o.hinge === 'end' ? 'start' : 'end' })} data-testid="opening-flip-hinge">
            ⇆ {o.kind === 'sliding' ? 'Scorre dall’altra parte' : 'Cerniere dall’altra parte'}
          </button>
          {o.kind !== 'sliding' && (
            <button className="btn small" onClick={() => up({ side: o.side === 1 ? -1 : 1 })} data-testid="opening-flip-side">
              ⇅ Si apre dall’altro lato
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** schizzo in pianta dell'apertura (muro orizzontale, 0..60 × -30..30) */
function OpeningGlyph({ o }: { o: Opening }) {
  const W = 40;
  const x0 = 10;
  const x1 = x0 + W;
  // lo schizzo del tipo è sempre «aperto verso l'alto»: il verso vero si cambia coi bottoni sotto
  const s = -1;
  const wall = (
    <>
      <rect x={0} y={-4} width={x0} height={8} fill="currentColor" opacity={0.55} />
      <rect x={x1} y={-4} width={60 - x1} height={8} fill="currentColor" opacity={0.55} />
    </>
  );
  let body: JSX.Element;
  const isWin = o.kind === 'window' || o.kind === 'window-fixed';
  if (o.kind === 'gap') body = <line x1={x0} y1={0} x2={x1} y2={0} stroke="currentColor" strokeDasharray="3 3" />;
  else if (isWin) {
    const ln = [-3, -1, 1, 3].map((y) => <line key={y} x1={x0} y1={y} x2={x1} y2={y} stroke="currentColor" strokeWidth={0.6} />);
    const leaves =
      o.kind === 'window-fixed' || o.mech === 'tilt'
        ? null
        : o.mech === 'slide'
          ? (
              <>
                <line x1={x0} y1={-1.5} x2={x0 + W * 0.6} y2={-1.5} stroke="currentColor" strokeWidth={2} />
                <line x1={x1 - W * 0.6} y1={1.5} x2={x1} y2={1.5} stroke="currentColor" strokeWidth={2} />
              </>
            )
          : o.leaves === 2
            ? (
                <path d={`M${x0},0 l0,${s * 20} A20,20 0 0 ${s > 0 ? 0 : 1} ${x0 + 20},0 M${x1},0 l0,${s * 20} A20,20 0 0 ${s > 0 ? 1 : 0} ${x1 - 20},0`} fill="none" stroke="currentColor" strokeWidth={1} />
              )
            : <path d={`M${o.hinge === 'end' ? x1 : x0},0 l0,${s * W} A${W},${W} 0 0 ${(o.hinge === 'end') === s > 0 ? 1 : 0} ${o.hinge === 'end' ? x0 : x1},0`} fill="none" stroke="currentColor" strokeWidth={1} />;
    const tilt = o.mech === 'tilt' ? <path d={`M${x0 + 4},${s * 3} L${(x0 + x1) / 2},${s * 12} L${x1 - 4},${s * 3}`} fill="none" stroke="currentColor" strokeDasharray="2 2" /> : null;
    body = (
      <>
        {ln}
        {leaves}
        {tilt}
      </>
    );
  } else if (o.kind === 'sliding') {
    const left = o.hinge !== 'end';
    body = o.pocket ? (
      <>
        <line x1={left ? 0 : x1} y1={0} x2={left ? x0 : 60} y2={0} stroke="currentColor" strokeDasharray="2 2" strokeWidth={2} />
        <line x1={left ? x0 - 18 : x1 + 18} y1={0} x2={left ? x0 + 12 : x1 - 12} y2={0} stroke="var(--brand-strong)" strokeWidth={2.4} />
      </>
    ) : (
      <line x1={left ? x0 - 16 : x0 + 16} y1={s * 7} x2={left ? x1 - 16 : x1 + 16} y2={s * 7} stroke="var(--brand-strong)" strokeWidth={2.4} />
    );
  } else if (o.leaves === 2) {
    body = <path d={`M${x0},0 l0,${s * 20} A20,20 0 0 ${s > 0 ? 0 : 1} ${x0 + 20},0 M${x1},0 l0,${s * 20} A20,20 0 0 ${s > 0 ? 1 : 0} ${x1 - 20},0`} fill="none" stroke="var(--brand-strong)" strokeWidth={1.4} />;
  } else {
    const h = o.hinge === 'end' ? x1 : x0;
    const e = o.hinge === 'end' ? x0 : x1;
    body = <path d={`M${h},0 l0,${s * W} A${W},${W} 0 0 ${(o.hinge === 'end') === s > 0 ? 1 : 0} ${e},0`} fill="none" stroke="var(--brand-strong)" strokeWidth={1.4} />;
  }
  return (
    <svg className="ostyle-glyph" viewBox="-2 -43 64 50" aria-hidden="true">
      {wall}
      {body}
    </svg>
  );
}
