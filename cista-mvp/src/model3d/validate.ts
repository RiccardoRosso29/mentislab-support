import { buildPieces, footprint, piecesBounds, type Dims, type Piece } from './build';
import { MATERIAL_KEYS, type ModelSpec } from './spec';

/**
 * Controlli automatici su una scheda costruttiva, prima che diventi un modello 3D.
 *
 * - errori: il modello è sbagliato (ingombro diverso dal prodotto, pezzi sospesi nel vuoto, valori impossibili)
 * - avvisi: il modello è possibile ma strano (da guardare con la foto accanto)
 *
 * È il «cancello» della catena foto → modello: una scheda con errori non entra nel catalogo,
 * e gli errori vengono rimandati al passo di lettura delle foto perché li corregga.
 */
export type Check = { errors: string[]; warnings: string[] };

const TOL = 0.5; // cm

function supported(ps: Piece[]): number[] {
  // un pezzo è «appoggiato» se tocca terra o se poggia/si incastra su un altro pezzo (con le impronte che si sovrappongono)
  const bad: number[] = [];
  ps.forEach((p, i) => {
    if (p.z <= TOL) return;
    const ok = ps.some((q, j) => {
      if (j === i) return false;
      // impronte in pianta (per i pezzi ruotati, il rettangolo che li contiene)
      const [pw, pd] = footprint(p);
      const [qw, qd] = footprint(q);
      const overlapX = Math.min(p.x + pw, q.x + qw) - Math.max(p.x - pw, q.x - qw);
      const overlapY = Math.min(p.y + pd, q.y + qd) - Math.max(p.y - pd, q.y - qd);
      const touchZ = p.z <= q.z + q.h + TOL && p.z + p.h >= q.z - TOL;
      return overlapX > -TOL && overlapY > -TOL && touchZ;
    });
    if (!ok) bad.push(i);
  });
  return bad;
}

export function validateSpec(spec: ModelSpec, dims: Dims): Check {
  const errors: string[] = [];
  const warnings: string[] = [];
  const e = (m: string) => errors.push(m);
  const w = (m: string) => warnings.push(m);
  for (const k of ['body', 'front', 'detail'] as const) {
    const v = spec.mats?.[k];
    if (v !== undefined && !(MATERIAL_KEYS as readonly string[]).includes(v)) e(`materiale «${v}» sconosciuto (${k})`);
  }
  if (!spec.mats?.body) e('manca il materiale del corpo');
  if (!spec.source || spec.source.length < 10) w('manca la fonte: dire cosa viene dalla scheda e cosa è stimato dalle foto');

  const { w: W, d: D, h: H } = dims;
  switch (spec.family) {
    case 'cube-shelf': {
      const cw = (W - 2 * spec.outer - (spec.cols - 1) * spec.inner) / spec.cols;
      const ch = (H - (spec.legH ?? 0) - 2 * spec.outer - (spec.rows - 1) * spec.inner) / spec.rows;
      if (spec.cols < 1 || spec.rows < 1 || spec.cols > 10 || spec.rows > 10) e('numero di vani fuori misura (1–10 per lato)');
      if (cw < 8 || ch < 8) e(`vani troppo piccoli (${cw.toFixed(1)} × ${ch.toFixed(1)} cm)`);
      if (spec.outer < 0.8 || spec.outer > 8 || spec.inner < 0.8 || spec.inner > 6) e('spessori dei pannelli non plausibili (0,8–8 cm)');
      break;
    }
    case 'bookcase':
      if (spec.shelves < 0 || spec.shelves > 15) e('ripiani fuori misura (0–15)');
      if (spec.side < 0.8 || spec.side > 6 || spec.shelf < 0.8 || spec.shelf > 6) e('spessori non plausibili (0,8–6 cm)');
      if (spec.plinth < 0 || spec.plinth > 20) e('zoccolo non plausibile (0–20 cm)');
      if ((spec.drawers || spec.doors) && (spec.drawers?.h ?? 0) + (spec.doors?.h ?? 0) > H - spec.plinth - 10) e('ante/cassetti più alti del mobile');
      break;
    case 'drawer-chest':
      if (spec.cols < 1 || spec.rows < 1 || spec.cols > 6 || spec.rows > 12) e('griglia di cassetti fuori misura');
      if (spec.rowRatios) {
        const sum = spec.rowRatios.reduce((a, b) => a + b, 0);
        if (spec.rowRatios.length !== spec.rows) e(`rowRatios ha ${spec.rowRatios.length} valori, servono ${spec.rows}`);
        if (Math.abs(sum - 1) > 0.02) e(`rowRatios somma ${sum.toFixed(2)}, deve fare 1`);
      }
      if ((H - spec.plinth - (spec.legH ?? 0)) / spec.rows < 6) e('cassetti troppo bassi (< 6 cm)');
      break;
    case 'sofa':
      if (spec.seatH < 25 || spec.seatH > 60 || spec.seatH >= H) e(`altezza seduta non plausibile (${spec.seatH} cm)`);
      if (spec.armH > H + TOL) e('braccioli più alti del divano');
      if (spec.arms !== 'none' && spec.armH < spec.seatH - 5) w('braccioli più bassi della seduta: controllare');
      if (spec.armW * (spec.arms === 'both' ? 2 : 1) > W * 0.5) e('braccioli troppo larghi per la larghezza');
      if (spec.backD < 5 || spec.backD > D * 0.5) e('schienale troppo sottile o troppo profondo');
      if (spec.seatCushions < 1 || spec.seatCushions > 6 || spec.backCushions < 0 || spec.backCushions > 8) e('numero di cuscini non plausibile');
      if (spec.legH < 0 || spec.legH > 30) e('gambe non plausibili (0–30 cm)');
      if (spec.chaise && (spec.chaise.w < 50 || spec.chaise.w > W * 0.7)) e('chaise longue troppo stretta o troppo larga');
      break;
    case 'desk':
      if (spec.top < 1 || spec.top > 8) e('spessore del piano non plausibile (1–8 cm)');
      if (spec.legW < 1.5 || spec.legW > 20) e('gambe non plausibili (1,5–20 cm)');
      if (spec.inset < 0 || spec.inset > Math.min(W, D) / 3) e('rientro delle gambe non plausibile');
      if (spec.pedestal && (spec.pedestal.w < 20 || spec.pedestal.w > W * 0.6 || spec.pedestal.drawers < 1 || spec.pedestal.drawers > 6)) e('cassettiera non plausibile');
      if (H < 60 || H > 125) w(`altezza ${H} cm insolita per una scrivania: controllare la famiglia`);
      break;
    case 'bed-frame':
      if (spec.mattressW > W + TOL || spec.mattressL > D + TOL) e('il materasso non entra nel letto');
      if (W - spec.mattressW > 60 || D - spec.mattressL > 60) w('struttura molto più grande del materasso: controllare');
      if (spec.deckZ < 5 || spec.deckZ + 5 > H) e('quota della rete non plausibile');
      if (spec.headH > H + TOL) e('testiera più alta del letto');
      if (spec.footH > spec.headH) w('pediera più alta della testiera');
      break;
    case 'custom':
      if (!spec.parts?.length) e('nessun pezzo');
      if (spec.parts?.length > 120) e('troppi pezzi (> 120): semplificare');
      spec.parts?.forEach((p, i) => {
        if (![p.x, p.y, p.z, p.w, p.d, p.h].every(Number.isFinite)) e(`pezzo ${i} «${p.name}»: valori non numerici`);
        else if (p.w <= 0 || p.d <= 0 || p.h <= 0) e(`pezzo ${i} «${p.name}»: misure nulle o negative`);
        else if (p.z < -TOL) e(`pezzo ${i} «${p.name}»: sotto il pavimento`);
        if (p.mat !== undefined && !(MATERIAL_KEYS as readonly string[]).includes(p.mat)) e(`pezzo ${i} «${p.name}»: materiale «${p.mat}» sconosciuto`);
      });
      if (spec.parts?.length) {
        // pezzi liberi: prima di riscalare, l'insieme deve già avere più o meno l'ingombro vero (entro il 10 %)
        const raw = piecesBounds(spec.parts.map((p) => ({ ...p, mat: 'fessura' as const })));
        const off = [raw.w / W, raw.d / D, raw.h / H].map((r) => Math.abs(r - 1));
        if (off.some((x) => x > 0.1)) e(`i pezzi misurano ${raw.w.toFixed(0)} × ${raw.d.toFixed(0)} × ${raw.h.toFixed(0)} cm invece di ${W} × ${D} × ${H}: correggere le misure dei pezzi`);
        else if (off.some((x) => x > 0.03)) w('i pezzi si discostano di qualche % dall’ingombro: verranno riscalati');
      }
      break;
  }
  if (errors.length) return { errors, warnings };

  // controlli sul modello montato: ingombro identico al prodotto, nessun pezzo sospeso
  let ps: Piece[];
  try {
    ps = buildPieces(spec, dims);
  } catch (err) {
    return { errors: [`il modello non si monta: ${(err as Error).message}`], warnings };
  }
  if (ps.some((p) => ![p.x, p.y, p.z, p.w, p.d, p.h].every(Number.isFinite))) e('il modello montato ha valori non numerici');
  const b = piecesBounds(ps);
  // i modelli craft non si allargano a forza (una lampada tonda in un riquadro largo resta tonda): possono solo essere più piccoli
  const off = (v: number, max: number) => (spec.family === 'craft' ? v - max : Math.abs(v - max)) > TOL;
  if (off(b.w, W) || off(b.d, D) || off(b.h, H))
    e(`il modello misura ${b.w.toFixed(1)} × ${b.d.toFixed(1)} × ${b.h.toFixed(1)} invece di ${W} × ${D} × ${H}`);
  if (Math.abs(b.z0) > TOL) e('il modello non appoggia a terra');
  const floating = supported(ps);
  if (floating.length) {
    const names = spec.family === 'custom' ? floating.map((i) => `«${spec.parts[i]?.name ?? i}»`).join(', ') : `${floating.length}`;
    (spec.family === 'custom' ? e : w)(`pezzi sospesi nel vuoto: ${names}`);
  }
  return { errors, warnings };
}
