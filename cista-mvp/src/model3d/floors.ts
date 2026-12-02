import * as THREE from 'three';

/**
 * Pavimenti procedurali ad alta risoluzione, disegnati in centimetri veri:
 * parquet a doghe di rovere sfalsate, gres 60×60 effetto pietra, cotto 30×30, ceramica 20×20, microcemento.
 * Ogni pavimento ha anche la sua mappa di ruvidità (le fughe sono opache, la piastrella lucida),
 * così nel render fotorealistico i riflessi si comportano come su un pavimento vero.
 */
export type FloorKind = 'parquet' | 'gres' | 'tiles-warm' | 'tiles-light' | 'concrete';

/** quanti metri copre una ripetizione della texture */
export const FLOOR_REPEAT_M: Record<FloorKind, number> = { parquet: 1.6, gres: 1.2, 'tiles-warm': 1.2, 'tiles-light': 0.8, concrete: 2 };
/** ruvidità media: moltiplicata per la mappa */
export const FLOOR_ROUGH: Record<FloorKind, number> = { parquet: 0.55, gres: 0.45, 'tiles-warm': 0.8, 'tiles-light': 0.3, concrete: 0.7 };

const PX = 1024;

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** rumore a macchie morbide (somma di cerchi sfumati): pietra, cemento, variazioni di tono */
function mottle(g: CanvasRenderingContext2D, rnd: () => number, n: number, r0: number, r1: number, rgb: string, a: number, x0 = 0, y0 = 0, w = PX, h = PX) {
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * w;
    const y = y0 + rnd() * h;
    const r = r0 + rnd() * (r1 - r0);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${a * rnd()})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function canvases() {
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = PX;
    return c;
  };
  const col = mk();
  const rough = mk();
  return { col, rough, g: col.getContext('2d')!, r: rough.getContext('2d')! };
}

function parquet() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(11);
  const cm = PX / 160; // 1024 px = 160 cm
  const plankW = 16 * cm;
  r.fillStyle = '#8c8c8c';
  r.fillRect(0, 0, PX, PX);
  for (let row = 0; row < PX / plankW; row++) {
    const y = row * plankW;
    let x = -rnd() * 120 * cm;
    while (x < PX) {
      const len = (70 + rnd() * 90) * cm;
      // tono della doga: rovere naturale, un po' diverso per ognuna
      const l = 52 + rnd() * 12;
      const h = 30 + rnd() * 6;
      const s = 38 + rnd() * 14;
      const draw = (ox: number) => {
        g.fillStyle = `hsl(${h} ${s}% ${l}%)`;
        g.fillRect(x + ox, y, len, plankW);
        // venature: linee lunghe e ondulate nel senso della doga
        g.save();
        g.beginPath();
        g.rect(x + ox, y, len, plankW);
        g.clip();
        for (let k = 0; k < 22; k++) {
          const yy = y + rnd() * plankW;
          const amp = 0.6 + rnd() * 2.2;
          const fr = 0.004 + rnd() * 0.01;
          const ph = rnd() * 6;
          g.strokeStyle = `hsla(${h - 4} ${s + 8}% ${l - 14 - rnd() * 10}% / ${0.18 + rnd() * 0.25})`;
          g.lineWidth = 0.6 + rnd() * 1.4;
          g.beginPath();
          for (let t = 0; t <= len; t += 6) {
            const py = yy + Math.sin(ph + t * fr) * amp + Math.sin(t * fr * 3.1) * amp * 0.3;
            if (t === 0) g.moveTo(x + ox + t, py);
            else g.lineTo(x + ox + t, py);
          }
          g.stroke();
        }
        // nodi, ogni tanto
        if (rnd() < 0.25) {
          const kx = x + ox + rnd() * len;
          const ky = y + plankW * (0.3 + rnd() * 0.4);
          const gr = g.createRadialGradient(kx, ky, 0, kx, ky, 6 + rnd() * 6);
          gr.addColorStop(0, `hsla(${h - 8} 45% ${l - 30}% / .7)`);
          gr.addColorStop(1, `hsla(${h} 40% ${l}% / 0)`);
          g.fillStyle = gr;
          g.fillRect(kx - 14, ky - 14, 28, 28);
        }
        mottle(g, rnd, 6, 20, 60, '255,240,220', 0.12, x + ox, y, len, plankW);
        g.restore();
        // fuga smussata tra le doghe
        g.fillStyle = 'rgba(45,25,10,.55)';
        g.fillRect(x + ox, y, 1.6, plankW);
        g.fillRect(x + ox, y, len, 1.4);
        r.fillStyle = '#d8d8d8';
        r.fillRect(x + ox, y, 2, plankW);
        r.fillRect(x + ox, y, len, 2);
        const v = 120 + Math.round(rnd() * 40);
        r.fillStyle = `rgb(${v},${v},${v})`;
        r.fillRect(x + ox + 2, y + 2, len - 2, plankW - 2);
      };
      draw(0);
      if (x < 0) draw(PX); // la texture si ripete: la doga tagliata a sinistra continua a destra
      x += len;
    }
  }
  return { col, rough };
}

function tiles(opts: { tileCm: number; spanCm: number; hue: number; sat: number; light: number; vary: number; grout: string; stone: boolean; seed: number }) {
  const { col, rough, g, r } = canvases();
  const rnd = rng(opts.seed);
  const cm = PX / opts.spanCm;
  const t = opts.tileCm * cm;
  const gw = Math.max(2, 0.3 * cm);
  g.fillStyle = opts.grout;
  g.fillRect(0, 0, PX, PX);
  r.fillStyle = '#e6e6e6';
  r.fillRect(0, 0, PX, PX);
  for (let iy = 0; iy < PX / t; iy++)
    for (let ix = 0; ix < PX / t; ix++) {
      const x = ix * t + gw / 2;
      const y = iy * t + gw / 2;
      const w = t - gw;
      const l = opts.light + (rnd() - 0.5) * opts.vary;
      g.fillStyle = `hsl(${opts.hue + (rnd() - 0.5) * 4} ${opts.sat}% ${l}%)`;
      g.fillRect(x, y, w, w);
      g.save();
      g.beginPath();
      g.rect(x, y, w, w);
      g.clip();
      if (opts.stone) {
        mottle(g, rnd, 40, 10, 60, '0,0,0', 0.08, x, y, w, w);
        mottle(g, rnd, 30, 8, 40, '255,255,255', 0.12, x, y, w, w);
        for (let k = 0; k < 400; k++) {
          g.fillStyle = `rgba(${rnd() < 0.5 ? '30,30,30' : '255,255,255'},${rnd() * 0.18})`;
          g.fillRect(x + rnd() * w, y + rnd() * w, 1.5, 1.5);
        }
      } else mottle(g, rnd, 10, 20, 80, '0,0,0', 0.06, x, y, w, w);
      // spigolo appena più chiaro: la piastrella ha un bordo arrotondato
      g.strokeStyle = 'rgba(255,255,255,.25)';
      g.lineWidth = 1.5;
      g.strokeRect(x + 1, y + 1, w - 2, w - 2);
      g.restore();
      const v = 110 + Math.round(rnd() * 30);
      r.fillStyle = `rgb(${v},${v},${v})`;
      r.fillRect(x, y, w, w);
    }
  return { col, rough };
}

function concrete() {
  const { col, rough, g, r } = canvases();
  const rnd = rng(5);
  g.fillStyle = '#b9b5ae';
  g.fillRect(0, 0, PX, PX);
  mottle(g, rnd, 260, 20, 140, '90,85,80', 0.16);
  mottle(g, rnd, 200, 20, 120, '240,236,230', 0.16);
  // le macchie vicino ai bordi si ripetono dall'altra parte: niente cuciture visibili
  g.drawImage(col, PX / 2, 0, PX / 2, PX, 0, 0, PX / 2, PX);
  r.fillStyle = '#a0a0a0';
  r.fillRect(0, 0, PX, PX);
  mottle(r, rnd, 160, 30, 160, '255,255,255', 0.2);
  return { col, rough };
}

const cache = new Map<FloorKind, { map: THREE.Texture; roughnessMap: THREE.Texture }>();

export function floorMaps(kind: FloorKind) {
  const hit = cache.get(kind);
  if (hit) return hit;
  const c =
    kind === 'parquet'
      ? parquet()
      : kind === 'gres'
        ? tiles({ tileCm: 60, spanCm: 120, hue: 35, sat: 6, light: 72, vary: 5, grout: '#a9a59e', stone: true, seed: 3 })
        : kind === 'tiles-warm'
          ? tiles({ tileCm: 30, spanCm: 120, hue: 18, sat: 48, light: 52, vary: 12, grout: '#cfc5b6', stone: false, seed: 9 })
          : kind === 'tiles-light'
            ? tiles({ tileCm: 20, spanCm: 80, hue: 40, sat: 8, light: 92, vary: 3, grout: '#c9c6bf', stone: false, seed: 4 })
            : concrete();
  const mk = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const res = { map: mk(c.col, true), roughnessMap: mk(c.rough, false) };
  cache.set(kind, res);
  return res;
}
