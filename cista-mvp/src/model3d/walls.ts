import * as THREE from 'three';
import { pbrMaps, WALL_TEX } from './texlib';
import type { WallFinish } from '../model/types';

/**
 * Rivestimenti delle pareti, disegnati in centimetri veri come i pavimenti.
 * La texture si ripete ogni `rep` cm lungo il muro e `repV` cm in altezza:
 * le coordinate UV del muro sono in cm (vedi wallBox in View3D), quindi un mattone è sempre un mattone.
 * Il colore della pittura tinge carta, piastrelle, boiserie e mattoni (bianco caldo = mattone a vista).
 */
export const FINISH_REP: Record<Exclude<WallFinish, 'paint'>, { rep: number; repV: number; rough: number }> = {
  'wallpaper-stripes': { rep: 40, repV: 40, rough: 0.85 },
  'wallpaper-leaves': { rep: 64, repV: 64, rough: 0.85 },
  brick: { rep: 100, repV: 100, rough: 0.9 },
  subway: { rep: 60, repV: 60, rough: 0.2 },
  boiserie: { rep: 80, repV: 300, rough: 0.6 },
  concrete: { rep: 200, repV: 200, rough: 0.8 },
  stone: { rep: 120, repV: 120, rough: 0.95 },
  'wood-slats': { rep: 60, repV: 60, rough: 0.6 },
};
// finiture fotografiche: la ripetizione è il lato reale della foto
for (const [k, t] of Object.entries(WALL_TEX)) {
  const f = FINISH_REP[k as keyof typeof FINISH_REP];
  if (f && t) f.rep = f.repV = t.cm;
}

const PX = 512;

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function shade(hex: string, k: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + k)));
  return `#${c.getHexString()}`;
}

function draw(finish: Exclude<WallFinish, 'paint'>, color: string, plain: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = PX;
  c.height = finish === 'boiserie' ? PX * 2 : PX;
  const g = c.getContext('2d')!;
  const H = c.height;
  const rnd = rng(19);
  const spots = (n: number, r0: number, r1: number, rgb: string, a: number) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * PX;
      const y = rnd() * H;
      const r = r0 + rnd() * (r1 - r0);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${rgb},${a * rnd()})`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  // y del canvas va dall'alto in basso; in UV v cresce verso l'alto: disegniamo «capovolto» dove conta (boiserie)
  switch (finish) {
    case 'wallpaper-stripes': {
      g.fillStyle = shade(color, 0.04);
      g.fillRect(0, 0, PX, H);
      g.fillStyle = shade(color, -0.1);
      for (let k = 0; k < 4; k++) g.fillRect(k * (PX / 4), 0, PX / 8, H);
      g.fillStyle = shade(color, -0.2);
      for (let k = 0; k < 4; k++) g.fillRect(k * (PX / 4) + PX / 8 - 2, 0, 2, H);
      break;
    }
    case 'wallpaper-leaves': {
      g.fillStyle = shade(color, 0.03);
      g.fillRect(0, 0, PX, H);
      const leaf = plain ? '#6d8566' : shade(color, -0.28);
      const leafLight = plain ? '#9db08f' : shade(color, -0.14);
      for (let i = 0; i < 26; i++) {
        const x = rnd() * PX;
        const y = rnd() * H;
        const a = rnd() * Math.PI * 2;
        const L = 24 + rnd() * 30;
        for (const ox of [-PX, 0, PX])
          for (const oy of [-H, 0, H]) {
            g.save();
            g.translate(x + ox, y + oy);
            g.rotate(a);
            g.strokeStyle = leaf;
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(0, 0);
            g.quadraticCurveTo(L * 0.6, 6, L * 1.4, 2);
            g.stroke();
            for (let k = 1; k <= 4; k++) {
              for (const s of [-1, 1]) {
                g.fillStyle = k % 2 ? leaf : leafLight;
                g.beginPath();
                g.ellipse((k / 4) * L * 1.2, s * 8, 11, 4.5, s * 0.6, 0, Math.PI * 2);
                g.fill();
              }
            }
            g.restore();
          }
      }
      break;
    }
    case 'brick': {
      const mortar = plain ? '#d9d2c6' : shade(color, 0.06);
      g.fillStyle = mortar;
      g.fillRect(0, 0, PX, H);
      const cols = 4;
      const rows = 14;
      const bw = PX / cols;
      const bh = H / rows;
      for (let iy = 0; iy < rows; iy++)
        for (let ix = -1; ix < cols; ix++) {
          const x = ix * bw + (iy % 2 ? bw / 2 : 0);
          const y = iy * bh;
          const tr = rng(3 + (((ix % cols) + cols) % cols) * 17 + iy * 5);
          const base = plain ? `hsl(${12 + tr() * 10} ${42 + tr() * 18}% ${34 + tr() * 12}%)` : shade(color, (tr() - 0.6) * 0.08);
          g.fillStyle = base;
          g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
          g.save();
          g.beginPath();
          g.rect(x + 3, y + 3, bw - 6, bh - 6);
          g.clip();
          for (let k = 0; k < 30; k++) {
            g.fillStyle = `rgba(${tr() < 0.5 ? '0,0,0' : '255,255,255'},${tr() * 0.12})`;
            g.fillRect(x + tr() * bw, y + tr() * bh, 3, 2);
          }
          g.restore();
        }
      break;
    }
    case 'subway': {
      const tile = plain ? '#f6f5f1' : color;
      g.fillStyle = shade(tile, -0.12);
      g.fillRect(0, 0, PX, H);
      const cols = 4;
      const rows = 8;
      const tw = PX / cols;
      const th = H / rows;
      for (let iy = 0; iy < rows; iy++)
        for (let ix = -1; ix < cols; ix++) {
          const x = ix * tw + (iy % 2 ? tw / 2 : 0);
          const y = iy * th;
          const gr = g.createLinearGradient(x, y, x, y + th);
          gr.addColorStop(0, shade(tile, 0.04));
          gr.addColorStop(0.5, tile);
          gr.addColorStop(1, shade(tile, -0.05));
          g.fillStyle = gr;
          g.fillRect(x + 2, y + 2, tw - 4, th - 4);
          g.strokeStyle = 'rgba(255,255,255,.6)';
          g.lineWidth = 2;
          g.strokeRect(x + 4, y + 4, tw - 8, th - 8);
        }
      break;
    }
    case 'boiserie': {
      // 512 × 1024 = 80 × 300 cm; la riga in basso del canvas è il pavimento
      g.fillStyle = color;
      g.fillRect(0, 0, PX, H);
      const cm = H / 300;
      const top = H - 100 * cm;
      // cornice a 100 cm
      g.fillStyle = shade(color, 0.05);
      g.fillRect(0, top - 4 * cm, PX, 4 * cm);
      g.fillStyle = shade(color, -0.12);
      g.fillRect(0, top - 0.6 * cm, PX, 0.6 * cm);
      g.fillRect(0, top - 4.4 * cm, PX, 0.5 * cm);
      // pannello con modanatura
      const px = 8 * cm;
      const pw = PX - 16 * cm;
      const py = top + 10 * cm;
      const ph = 100 * cm - 26 * cm;
      g.strokeStyle = shade(color, -0.14);
      g.lineWidth = 1.2 * cm;
      g.strokeRect(px, py, pw, ph);
      g.strokeStyle = shade(color, 0.08);
      g.lineWidth = 0.6 * cm;
      g.strokeRect(px + 1.4 * cm, py + 1.4 * cm, pw - 2.8 * cm, ph - 2.8 * cm);
      // sopra la boiserie una seconda cornice ampia
      g.strokeStyle = shade(color, -0.1);
      g.lineWidth = 0.8 * cm;
      g.strokeRect(px, 30 * cm, pw, top - 44 * cm);
      break;
    }
    case 'concrete': {
      g.fillStyle = plain ? '#b9b5ae' : shade(color, -0.12);
      g.fillRect(0, 0, PX, H);
      spots(220, 10, 70, '90,85,80', 0.16);
      spots(160, 10, 60, '240,236,230', 0.16);
      g.drawImage(c, PX / 2, 0, PX / 2, H, 0, 0, PX / 2, H);
      // fori dei casseri
      g.fillStyle = 'rgba(60,58,55,.5)';
      for (const [x, y] of [[PX * 0.25, H * 0.25], [PX * 0.75, H * 0.25], [PX * 0.25, H * 0.75], [PX * 0.75, H * 0.75]]) {
        g.beginPath();
        g.arc(x, y, 5, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'stone': {
      g.fillStyle = '#6f675c';
      g.fillRect(0, 0, PX, H);
      const rows = 6;
      const rh = H / rows;
      for (let iy = 0; iy < rows; iy++) {
        let x = -rnd() * 60;
        while (x < PX) {
          const w = 50 + rnd() * 70;
          const tr = rng(Math.floor(x * 7 + iy * 131));
          const l = 52 + tr() * 18;
          g.fillStyle = plain ? `hsl(${30 + tr() * 12} ${10 + tr() * 10}% ${l}%)` : shade(color, (tr() - 0.6) * 0.18);
          const r = 10;
          const y = iy * rh;
          const draw1 = (ox: number) => {
            g.beginPath();
            g.roundRect(x + ox + 3, y + 3 + tr() * 3, w - 6, rh - 7 - tr() * 3, r);
            g.fill();
          };
          draw1(0);
          if (x + w > PX) draw1(-PX);
          if (x < 0) draw1(PX);
          x += w;
        }
      }
      spots(120, 6, 30, '0,0,0', 0.12);
      break;
    }
    case 'wood-slats': {
      g.fillStyle = '#3e2f22';
      g.fillRect(0, 0, PX, H);
      const n = 14;
      const sw = PX / n;
      for (let k = 0; k < n; k++) {
        const tr = rng(5 + k * 11);
        g.fillStyle = plain ? `hsl(${30 + tr() * 4} ${31 + tr() * 6}% ${56 + tr() * 7}%)` : shade(color, (tr() - 0.5) * 0.08);
        const e = sw * 0.13;
        g.fillRect(k * sw + e, 0, sw - 2 * e, H);
        for (let v = 0; v < 4; v++) {
          g.strokeStyle = `rgba(60,35,15,${0.1 + tr() * 0.15})`;
          g.lineWidth = 1;
          const x0 = k * sw + e + 2 + tr() * (sw - 2 * e - 4);
          g.beginPath();
          g.moveTo(x0, 0);
          for (let y = 0; y <= H; y += 16) g.lineTo(x0 + Math.sin((y / H) * Math.PI * 2 + v) * 1.5, y);
          g.stroke();
        }
        // spigoli: luce da un lato e ombra dall'altro, il listello sporge dal pannello scuro
        g.fillStyle = 'rgba(255,240,215,.35)';
        g.fillRect(k * sw + e, 0, 2, H);
        g.fillStyle = 'rgba(40,25,10,.3)';
        g.fillRect((k + 1) * sw - e - 3, 0, 3, H);
      }
      break;
    }
  }
  return c;
}

const cache = new Map<string, THREE.MeshStandardMaterial>();

/** materiale del rivestimento: il colore della stanza tinge il disegno (bianco caldo = colori naturali) */
export function finishMaterial(finish: Exclude<WallFinish, 'paint'>, color: string, plain: boolean): THREE.MeshStandardMaterial {
  const key = `${finish}|${color}|${plain}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const tex = new THREE.CanvasTexture(draw(finish, color, plain));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const spec = WALL_TEX[finish];
  // foto (Poly Haven, CC0): mattoni a vista col loro colore, oppure dipinti col colore della parete
  const tint = spec && (spec.mode === 'tint' || !plain) ? color : undefined;
  const ph = spec ? pbrMaps(spec, tex, tint) : null;
  const m = ph
    ? new THREE.MeshStandardMaterial({ map: ph.map, normalMap: ph.normalMap, roughnessMap: ph.roughnessMap, roughness: 1, color: tint ?? '#ffffff' })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: FINISH_REP[finish].rough });
  if (ph) m.normalScale.set(0.8, 0.8);
  cache.set(key, m);
  return m;
}

/** anteprima (data URL) per i bottoni */
export function finishPreview(finish: Exclude<WallFinish, 'paint'>, color: string, plain: boolean): string {
  const c = draw(finish, color, plain);
  const o = document.createElement('canvas');
  o.width = o.height = 120;
  const sy = finish === 'boiserie' ? c.height * 0.55 : 0;
  o.getContext('2d')!.drawImage(c, 0, sy, c.width, c.width, 0, 0, 120, 120);
  return o.toDataURL('image/jpeg', 0.8);
}
