import type { Item, Project, Vec } from './types';
import { localExtent, obbCorners, obbOverlap, toWorld, v, type Frame, type OBB } from './geometry';
import { collectObstacles, itemRef, prep, agree, type Obstacle } from './obstacles';
import { defOf, zonesOf, type Zone } from './furniture';
import { companions } from './edit';
import { roomAt } from './project';

/**
 * «Ci sta davvero?»: un mobile può entrare e restare inutilizzabile. Qui si controlla tutta la casa:
 * ante e cassetti che si aprono, la sedia che si scosta, i lati del letto per salirci, il passaggio davanti
 * ai mobili e le porte che, aprendosi, urtano qualcosa. Ogni avviso dice quanto spazio manca.
 */

export type Issue = {
  id: string;
  /** 'no' = non si usa / non si passa; 'warn' = si usa male */
  level: 'no' | 'warn';
  /** mobile da cui parte l'avviso (per selezionarlo) */
  itemId?: string;
  openingId?: string;
  /** frase breve per la barra e la lista */
  text: string;
  /** quanto spazio manca, se si sa */
  missing?: number;
  /** zona da evidenziare in pianta */
  zone?: OBB;
  at: Vec;
  room?: string;
};

const cm = (n: number) => String(Math.round(n));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ON_TOP_Z = 100;

/** il mobile, chi gli è agganciato e chi lo regge non sono ostacoli tra loro */
function related(p: Project, it: Item, o: Obstacle) {
  if (o.sourceId === it.id) return true;
  if (o.kind !== 'item' && o.kind !== 'overhead') return false;
  const other = p.items.find((x) => x.id === o.sourceId);
  if (!other) return false;
  if (other.type === 'rug') return true;
  return companions(it, other);
}

const frameOf = (it: Item): Frame => ({ o: v(it.x, it.y), rot: it.rot });
const obbOfZone = (it: Item, z: { x: number; y: number; w: number; d: number }): OBB => {
  const c = toWorld(frameOf(it), v(z.x, z.y));
  return { cx: c.x, cy: c.y, w: z.w, d: z.d, rot: it.rot };
};

/** zone d'uso in più che il catalogo non dice: i lati del letto per salirci */
function extraZones(it: Item): Zone[] {
  if (it.type !== 'bed') return [];
  // a metà letto in giù, così i comodini accanto alla testata non contano
  const len = it.d / 2;
  const y = len / 2;
  const side = 50;
  return [-1, 1].map((s) => ({ x: s * (it.w / 2 + side / 2), y, w: side, d: len, kind: 'access' as const, label: s < 0 ? 'lato sinistro per salire' : 'lato destro per salire' }));
}

/** quanto manca per liberare la zona: la parte occupata misurata dal mobile verso l'esterno */
function missingFor(it: Item, z: Zone, hit: Obstacle[]) {
  const F = frameOf(it);
  let need = 0;
  for (const o of hit) {
    const e = localExtent(F, obbCorners(o.obb));
    if (Math.abs(z.x) > it.w / 2) {
      // zona di lato (letto)
      const s = Math.sign(z.x);
      const far = z.x + (s * z.w) / 2;
      need = Math.max(need, s > 0 ? far - e.x0 : e.x1 - far);
    } else {
      const s = Math.sign(z.y) || 1;
      const far = z.y + (s * z.d) / 2;
      need = Math.max(need, s > 0 ? far - e.y0 : e.y1 - far);
    }
  }
  const size = Math.abs(z.x) > it.w / 2 ? z.w : z.d;
  return Math.max(1, Math.min(size, Math.round(need)));
}

export function usageIssues(p: Project): Issue[] {
  const out: Issue[] = [];
  const obs = collectObstacles(p).filter((o) => o.hard && o.kind !== 'outlet');
  const roomName = (pt: Vec) => roomAt(p, pt)?.name;

  for (const it of p.items) {
    if ((it.z ?? 0) >= ON_TOP_Z || it.on && (it.type === 'tv' || it.type === 'table-lamp')) continue;
    const ref = itemRef(it);
    const zones = [...zonesOf(it), ...extraZones(it)];
    let zoneIssue = false;

    // 1. zone d'uso: ante, cassetti, sedia, letto aperto, lati del letto
    const bedSides: { z: Zone; hit: Obstacle[] }[] = [];
    for (const z of zones) {
      const zo = obbOfZone(it, z);
      const hit = obs.filter((o) => o.kind !== 'door-swing' && o.z0 < 150 && !related(p, it, o) && obbOverlap(zo, o.obb) > 2);
      if (it.type === 'bed') {
        bedSides.push({ z, hit });
        continue;
      }
      if (!hit.length) continue;
      zoneIssue = true;
      const fixed = hit.some((o) => !o.movable);
      const what = hit[0].ref;
      const miss = missingFor(it, z, hit);
      out.push({
        id: `${it.id}:${z.kind}:${z.label}`,
        level: z.kind !== 'seat' && (fixed || miss >= z.d * 0.6) ? 'no' : 'warn',
        itemId: it.id,
        text: `${cap(z.label)}${z.label.toLowerCase().includes(defOf(it.type).label.toLowerCase()) ? '' : ` ${prep('di', ref)}`}: urta ${what}. Mancano ${cm(miss)} cm.`,
        missing: miss,
        zone: zo,
        at: { x: zo.cx, y: zo.cy },
        room: roomName(it),
      });
    }

    // 2. letto: matrimoniale accessibile da entrambi i lati, singolo almeno da uno
    if (it.type === 'bed' && bedSides.length === 2) {
      const blocked = bedSides.filter((b) => b.hit.length);
      const double = it.w >= 120;
      if ((double && blocked.length) || (!double && blocked.length === 2)) {
        for (const b of double ? blocked : blocked.slice(0, 1)) {
          const miss = missingFor(it, b.z, b.hit);
          const zo = obbOfZone(it, b.z);
          zoneIssue = true;
          out.push({
            id: `${it.id}:${b.z.label}`,
            level: miss >= 40 ? 'no' : 'warn',
            itemId: it.id,
            text: double
              ? `${cap(ref)}: dal ${b.z.label.replace(' per salire', '')} restano ${cm(Math.max(0, 50 - miss))} cm per salire, fino ${prep('a', b.hit[0].ref)}. Ne servono 50.`
              : `${cap(ref)}: nessun lato libero per salire. Mancano ${cm(miss)} cm.`,
            missing: miss,
            zone: zo,
            at: { x: zo.cx, y: zo.cy },
            room: roomName(it),
          });
        }
      }
    }

    // 3. passaggio davanti
    const def = defOf(it.type);
    const pass = it.passage ?? def.passage;
    if (!zoneIssue && pass.min > 0) {
      const F = frameOf(it);
      const hw = it.w / 2 - 2;
      const hd = it.d / 2;
      let best = Infinity;
      let bref = '';
      for (const o of obs) {
        if (o.kind === 'door-swing' || o.z0 >= 150 || related(p, it, o)) continue;
        const e = localExtent(F, obbCorners(o.obb));
        if (Math.min(e.x1, hw) - Math.max(e.x0, -hw) <= 1) continue;
        const g = e.y0 - hd;
        if (g < -1) continue;
        if (g < best) {
          best = g;
          bref = o.ref;
        }
      }
      if (Number.isFinite(best) && best >= 2 && best < pass.comfort) {
        const lvl = best < pass.min ? 'no' : 'warn';
        const len = pass.comfort;
        const zo = obbOfZone(it, { x: 0, y: hd + best / 2, w: it.w, d: best });
        out.push({
          id: `${it.id}:passage`,
          level: lvl,
          itemId: it.id,
          text:
            lvl === 'no'
              ? `Davanti ${prep('a', ref)} restano ${cm(best)} cm fino ${prep('a', bref)}: non ci si passa. Ne servono almeno ${cm(pass.min)}.`
              : `Davanti ${prep('a', ref)} restano ${cm(best)} cm fino ${prep('a', bref)}: si passa, ma di lato. Comodi da ${cm(len)}.`,
          missing: Math.round((lvl === 'no' ? pass.min : len) - best),
          zone: zo,
          at: { x: zo.cx, y: zo.cy },
          room: roomName(it),
        });
      }
    }
  }

  // 4. porte che, aprendosi, urtano un mobile
  for (const sw of obs.filter((o) => o.kind === 'door-swing')) {
    const hits = obs.filter((o) => (o.kind === 'item' || o.kind === 'fixture') && o.z0 < 150 && obbOverlap(sw.obb, o.obb) > 2);
    const items = hits.map((o) => p.items.find((x) => x.id === o.sourceId)).filter((x): x is Item => !!x && x.type !== 'rug' && !x.fixed);
    const fixtures = hits.filter((o) => o.kind === 'fixture');
    const first = items[0];
    if (!first && !fixtures.length) continue;
    const what = first ? itemRef(first) : fixtures[0].ref;
    out.push({
      id: `${sw.sourceId}:swing`,
      level: 'no',
      itemId: first?.id,
      openingId: sw.sourceId,
      text: `La porta, aprendosi, urta ${what}: ${first ? agree(what, 'va spostato') : 'gira il verso della porta'}.`,
      zone: sw.obb,
      at: { x: sw.obb.cx, y: sw.obb.cy },
      room: roomName({ x: sw.obb.cx, y: sw.obb.cy }),
    });
  }

  // prima i blocchi, poi gli avvisi
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'no' ? -1 : 1));
}

export const issueFor = (issues: Issue[], itemId: string) => issues.filter((i) => i.itemId === itemId);
