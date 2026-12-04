import { useEffect, useState } from 'react';
import { useStore } from '../model/store';
import type { Roof, RoofCover, RoofKind } from '../model/types';
import { autoRoof, DEFAULT_PITCH, removeRoof, ROOF_COVERS, ROOF_KINDS, updateRoof } from '../model/roof';
import { roofMaps } from '../model3d/roofTex';

/** piccolo prospetto del tipo di tetto */
export function RoofPic({ kind, size = 44 }: { kind: RoofKind; size?: number }) {
  const d =
    kind === 'gable'
      ? 'M6 24 24 10l18 14'
      : kind === 'hip'
      ? 'M5 24 15 12h18l10 12'
      : kind === 'shed'
      ? 'M6 24 42 12'
      : 'M6 16h36';
  return (
    <svg viewBox="0 0 48 40" width={size} height={(size * 40) / 48} aria-hidden fill="none" stroke="var(--ink)" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d={`${d}${kind === 'flat' ? 'v4H6z' : ''}`} fill="var(--pic-clay)" />
      <rect x="10" y={kind === 'flat' ? 20 : kind === 'shed' ? 22 : 22} width="28" height={kind === 'flat' ? 16 : 14} fill="var(--pic-lac)" />
      <rect x="21" y="28" width="6" height="8" fill="var(--pic-wood)" />
      <path d="M4 36h40" />
    </svg>
  );
}

function CoverSwatch({ cover }: { cover: RoofCover }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const t = setTimeout(() => {
      const img = roofMaps(cover).map.image as HTMLCanvasElement;
      const c = document.createElement('canvas');
      c.width = c.height = 120;
      c.getContext('2d')!.drawImage(img, 0, 0, 512, 512, 0, 0, 120, 120);
      setSrc(c.toDataURL());
    }, 30);
    return () => clearTimeout(t);
  }, [cover]);
  return <span className="m-swatch-img" style={{ background: src ? `url(${src}) center/cover` : 'var(--panel)' }} />;
}

/**
 * Tetti della casa: si aggiungono sopra il piano più alto con un tocco (il colmo segue il lato lungo),
 * oppure si disegnano a mano sopra un garage o un portico. Poi si sceglie tipo, manto, pendenza e sporgenza.
 */
export default function RoofPanel({ selected, onDraw }: { selected?: string; onDraw?: () => void }) {
  const project = useStore((s) => s.project);
  const { apply, set } = useStore.getState();
  const roofs = project.roofs ?? [];
  const [cur, setCur] = useState<string | undefined>(selected ?? roofs[0]?.id);
  useEffect(() => {
    if (selected) setCur(selected);
  }, [selected]);
  useEffect(() => {
    const on = (e: Event) => setCur((e as CustomEvent<string>).detail);
    window.addEventListener('cista-roof', on);
    return () => window.removeEventListener('cista-roof', on);
  }, []);
  const r = roofs.find((x) => x.id === cur) ?? roofs[0];
  const up = (patch: Partial<Roof>) => r && apply((p) => updateRoof(p, r.id, patch));
  const add = (kind: RoofKind) => {
    apply((p) => autoRoof(p, kind));
    set({ lowWalls: false, view: '3d' });
    setCur(undefined);
  };
  const walls = project.walls.some((w) => w.kind === 'ext' && !w.rail) || (project.levels ?? []).some((l) => l.data?.walls.some((w) => w.kind === 'ext'));
  return (
    <div className="roofp" data-testid="roof-panel">
      {!r ? (
        <>
          <p className="note">{walls ? 'Scegli la forma: il tetto si appoggia sui muri esterni del piano più alto, con il colmo lungo il lato lungo.' : 'Prima disegna i muri esterni della casa: il tetto si appoggia su di loro.'}</p>
          <div className="m-swatches">
            {(Object.keys(ROOF_KINDS) as RoofKind[]).map((k) => (
              <button key={k} className="m-swatch roof-kind" disabled={!walls} onClick={() => add(k)} data-testid={`roof-add-${k}`}>
                <span className="m-swatch-img roof-pic">
                  <RoofPic kind={k} size={56} />
                </span>
                <b>{ROOF_KINDS[k].label}</b>
                <span>{ROOF_KINDS[k].hint}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          {roofs.length > 1 && (
            <div className="chips" role="tablist">
              {roofs.map((x, i) => (
                <button key={x.id} className="btn small" aria-pressed={x.id === r.id} onClick={() => setCur(x.id)}>
                  Tetto {i + 1} · {ROOF_KINDS[x.kind].label.toLowerCase()}
                </button>
              ))}
            </div>
          )}
          <p className="m-sec-t">Forma</p>
          <div className="m-swatches roof-kinds">
            {(Object.keys(ROOF_KINDS) as RoofKind[]).map((k) => (
              <button
                key={k}
                className="m-swatch roof-kind"
                aria-pressed={r.kind === k}
                data-testid={`roof-kind-${k}`}
                onClick={() =>
                  up({
                    kind: k,
                    pitch: k === 'flat' ? 0 : r.pitch || DEFAULT_PITCH,
                    overhang: k === 'flat' ? 0 : r.kind === 'flat' ? 50 : r.overhang,
                    cover: k === 'flat' ? (ROOF_COVERS[r.cover].flat ? r.cover : 'ghiaia') : ROOF_COVERS[r.cover].pitched ? r.cover : 'coppi',
                    parapet: k === 'flat' ? (r.parapet ?? 40) : r.parapet,
                  })
                }
              >
                <span className="m-swatch-img roof-pic">
                  <RoofPic kind={k} size={48} />
                </span>
                <b>{ROOF_KINDS[k].label}</b>
              </button>
            ))}
          </div>
          <p className="m-sec-t">Manto</p>
          <div className="m-swatches">
            {(Object.keys(ROOF_COVERS) as RoofCover[])
              .filter((c) => (r.kind === 'flat' ? ROOF_COVERS[c].flat : ROOF_COVERS[c].pitched))
              .map((c) => (
                <button key={c} className="m-swatch" aria-pressed={r.cover === c} onClick={() => up({ cover: c })} data-testid={`roof-cover-${c}`}>
                  <CoverSwatch cover={c} />
                  <b>{ROOF_COVERS[c].label}</b>
                  <span>{ROOF_COVERS[c].hint}</span>
                </button>
              ))}
          </div>
          <div className="fields roof-fields">
            {r.kind !== 'flat' ? (
              <>
                <label className="field full">
                  Pendenza: {Math.round(r.pitch)}° ({Math.round(Math.tan((r.pitch * Math.PI) / 180) * 100)} %)
                  <input type="range" min={5} max={45} value={r.pitch} onChange={(e) => up({ pitch: Number(e.target.value) })} data-testid="roof-pitch" />
                </label>
                <label className="field full">
                  Sporgenza della gronda: {Math.round(r.overhang)} cm
                  <input type="range" min={0} max={120} step={5} value={r.overhang} onChange={(e) => up({ overhang: Number(e.target.value) })} />
                </label>
              </>
            ) : (
              <label className="field full">
                Parapetto: {Math.round(r.parapet ?? 0)} cm
                <input type="range" min={0} max={110} step={5} value={r.parapet ?? 0} onChange={(e) => up({ parapet: Number(e.target.value) })} />
              </label>
            )}
            <label className="field">
              Gronda a (cm)
              <input type="number" value={Math.round(r.z)} onChange={(e) => up({ z: Number(e.target.value) || r.z })} />
            </label>
          </div>
          <div className="m-row2">
            {(r.kind === 'gable' || r.kind === 'shed') && (
              <button className="btn" onClick={() => up({ ridge: r.ridge === 'x' ? 'y' : 'x' })} data-testid="roof-turn">
                {r.kind === 'gable' ? 'Gira il colmo' : 'Gira la falda'}
              </button>
            )}
            {r.kind === 'shed' && (
              <button className="btn" onClick={() => up({ low: r.low === -1 ? 1 : -1 })}>
                Inverti la pendenza
              </button>
            )}
          </div>
          <div className="m-row2">
            <button className="btn" onClick={() => add('gable')}>
              + Altro tetto sulla casa
            </button>
            <button
              className="btn danger"
              onClick={() => {
                apply((p) => removeRoof(p, r.id));
                setCur(undefined);
              }}
              data-testid="roof-delete"
            >
              Togli questo tetto
            </button>
          </div>
        </>
      )}
      {onDraw && (
        <button className="btn m-wide" onClick={onDraw} data-testid="roof-draw">
          Disegna un tetto a mano (garage, portico, corpo basso)
        </button>
      )}
      <p className="note">Per guardare dentro casa usa le pareti basse: il tetto si toglie da solo e torna quando le rialzi.</p>
    </div>
  );
}
