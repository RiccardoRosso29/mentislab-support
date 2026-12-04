import type { Project } from '../model/types';
import { assemble, Floor, resetSeq } from './demo-build';
import { autoRoof } from '../model/roof';

/**
 * Attico di esempio con terrazza ad L (≈ 126 m² di casa e 165 m² di terrazza), parapetto in vetro su tutto il bordo.
 * Dentro: ingresso, bagno ospiti, studio, open space con cucina a isola, suite con bagno e vasca.
 * Fuori: pranzo sotto la pergola con cucina da esterno, salotto attorno al braciere, idromassaggio,
 * lettini, letto da giardino, ulivi e fioriere; tetto verde sopra la casa.
 */
export const ATTICO_ID = 'demo-attico';
const H = 290;

export function atticoProject(): Project {
  resetSeq();
  const f = new Floor(H, 30, 12, 'antracite');
  f.loop(
    [
      [0, 0],
      [1400, 0],
      [1400, 900],
      [0, 900],
    ],
    [
      [
        { at: 150, w: 60, kind: 'window', sill: 125, h: 80, mech: 'tilt' },
        { at: 450, w: 100, kind: 'door', h: 240, style: 'noce' },
        { at: 750, w: 100, kind: 'window', sill: 90, h: 150 },
      ],
      [
        { at: 175, w: 80, kind: 'window', sill: 120, h: 100 },
        { at: 630, w: 240, kind: 'sliding', h: 250 },
      ],
      [
        { at: 250, w: 160, kind: 'window', sill: 40, h: 210, leaves: 2 },
        { at: 750, w: 320, kind: 'sliding', h: 250 },
        { at: 1150, w: 260, kind: 'sliding', h: 250 },
      ],
      [{ at: 250, w: 120, kind: 'window', sill: 105, h: 125 }],
    ],
  );
  f.wall([0, 380], [900, 380], 'int', [
    { at: 230, w: 75, kind: 'door', style: 'nera' },
    { at: 450, w: 180, kind: 'gap', h: 250 },
    { at: 760, w: 80, kind: 'door', style: 'nera', side: -1 },
  ]);
  f.wall([300, 0], [300, 380], 'int');
  f.wall([600, 0], [600, 380], 'int');
  f.wall([900, 0], [900, 900], 'int', [{ at: 450, w: 85, kind: 'door', style: 'nera', side: -1 }]);
  f.wall([900, 350], [1400, 350], 'int', [{ at: 60, w: 80, kind: 'door', style: 'nera' }]);

  f.rect('Bagno ospiti', 'cementine', 15, 15, 294, 374, { wallColor: '#e7eef0' });
  f.rect('Ingresso', 'terrazzo', 306, 15, 594, 374, { wallColor: '#2f4462' });
  f.rect('Studio', 'oak-light', 606, 15, 894, 374, { wallFinish: 'wood-slats' });
  f.rect('Soggiorno con cucina', 'oak-grey', 15, 386, 894, 885);
  f.rect('Bagno della suite', 'marble', 906, 15, 1385, 344, { wallFinish: 'concrete' });
  f.rect('Suite', 'oak-light', 906, 356, 1385, 885, { wallColor: '#d9c9b6' });

  // bagno ospiti
  f.item('vanity', 43, 120, 270, { w: 70 });
  f.item('toilet', 47.5, 260, 270);
  f.item('shower', 254, 55);
  f.item('wall-lamp', 17, 120, 270, { z: 180 });
  // ingresso
  f.item('console', 323.5, 200, 270, { w: 120 });
  f.item('mirror', 309, 200, 270, { w: 70, h: 100, d: 4, z: 95 });
  f.item('coat-rack', 560, 60);
  f.item('shoe-cabinet', 582, 220, 90, { w: 80 });
  f.item('plant', 330, 345);
  f.item('pendant', 450, 190, 0, { z: 205 });
  // studio
  f.item('desk', 750, 45, 0, { w: 150, d: 65 });
  f.item('office-chair', 750, 110, 180);
  f.item('bookcase', 879, 160, 90);
  f.item('bookcase', 879, 245, 90);
  f.item('armchair', 655, 250, 0, { color: '#2f4462' });
  f.item('floor-lamp', 625, 160);
  f.item('rug', 760, 200, 0, { w: 160, d: 200, color: '#8a7d6c' });
  // cucina
  f.item('oven-column', 45, 420, 270, { color: '#2b2d30' });
  [480, 540, 600, 660, 720, 780].forEach((y) => f.item('kitchen-base', 45, y, 270, { color: '#2b2d30' }));
  [480, 540, 780].forEach((y) => f.item('kitchen-wall', 32.5, y, 270, { color: '#2b2d30' }));
  f.item('fridge', 47.5, 852, 270);
  f.item('kitchen-island', 220, 620, 180, { w: 200, d: 95, color: '#d9d4cb' });
  [165, 220, 275].forEach((x) => f.item('stool', x, 702, 180));
  [180, 260].forEach((x) => f.item('pendant', x, 620, 0, { z: 205, w: 30, d: 30, color: '#2b2d30' }));
  // pranzo
  f.item('dining-table', 450, 640, 90, { w: 200, d: 95 });
  [590, 690].forEach((y) => {
    f.item('chair', 377, y, 270);
    f.item('chair', 523, y, 90);
  });
  f.item('chair', 450, 515, 0);
  f.item('chair', 450, 765, 180);
  f.item('pendant', 450, 640, 0, { z: 200, w: 70, d: 70 });
  // salotto
  f.item('tv-unit', 874, 650, 90, { w: 180, d: 40 });
  f.item('tv', 888, 650, 90, { w: 140, h: 82, z: 55 });
  f.item('sofa', 660, 650, 270, { w: 240, d: 95, color: '#d8d0c4' });
  f.item('coffee-table', 762, 650, 90, { w: 110, d: 60 });
  f.item('rug', 760, 650, 90, { w: 200, d: 290, color: '#bfb3a1' });
  f.item('floor-lamp', 870, 840);
  f.item('plant', 610, 860);
  f.item('side-table', 625, 495);
  // bagno della suite
  f.item('bathtub', 1347.5, 180, 90);
  f.item('vanity', 1100, 43, 0, { w: 160 });
  f.item('shower', 951, 60, 0, { w: 90, d: 90 });
  f.item('toilet', 938.5, 200, 270);
  f.item('plant', 1360, 320);
  // suite
  f.item('bed', 1170, 461, 0, { w: 180, d: 210, color: '#efe9df' });
  f.item('nightstand', 1057, 373.5, 0);
  f.item('nightstand', 1283, 373.5, 0);
  f.item('table-lamp', 1057, 373.5, 0, { z: 50 });
  f.item('table-lamp', 1283, 373.5, 0, { z: 50 });
  [630, 730, 830].forEach((y) => f.item('wardrobe', 936, y, 270, { color: '#d2c4b2' }));
  f.item('armchair', 1320, 820, 180, { color: '#8d6e58' });
  f.item('rug', 1170, 520, 0, { w: 240, d: 170, color: '#cbbba5' });
  f.item('vanity-table', 1150, 860, 180);

  // ---------- terrazza ad L ----------
  f.rail(
    [
      [-12, 915],
      [-12, 1500],
      [1900, 1500],
      [1900, -12],
      [1415, -12],
    ],
    'glass',
  );
  f.room(
    'Terrazza',
    'decking',
    [
      [-9, 915],
      [1415, 915],
      [1415, -9],
      [1897, -9],
      [1897, 1497],
      [-9, 1497],
    ],
    { outdoor: 'terrace' },
  );
  // pranzo sotto la pergola, con la cucina da esterno contro la facciata
  f.item('outdoor-kitchen', 130, 950, 0);
  f.item('pergola', 380, 1275, 0, { w: 400, d: 360 });
  f.item('out-table', 380, 1275, 0, { w: 220, d: 100 });
  [320, 440].forEach((x) => {
    f.item('out-chair', x, 1196, 0);
    f.item('out-chair', x, 1354, 180);
  });
  f.item('out-chair', 241, 1275, 270);
  f.item('out-chair', 519, 1275, 90);
  f.item('string-lights', 380, 1275, 0, { w: 380, z: 235 });
  f.item('olive-tree', 70, 1430);
  // salotto attorno al braciere davanti al soggiorno
  f.item('awning', 750, 1040, 0, { w: 500, d: 250, z: 250 });
  f.item('out-rug', 1010, 1260, 90, { w: 200, d: 300 });
  f.item('out-sofa', 1010, 1075, 0, { w: 220, d: 80 });
  f.item('out-sofa', 1010, 1445, 180, { w: 220, d: 80 });
  f.item('out-armchair', 840, 1260, 270);
  f.item('out-armchair', 1180, 1260, 90);
  f.item('fire-pit', 1010, 1260);
  f.item('lantern', 870, 1120);
  f.item('lantern', 1150, 1400);
  // angolo sud-est: lettini e ombrellone
  [1580, 1670].forEach((x) => f.item('sunbed', x, 1240, 0));
  f.item('umbrella', 1790, 1250);
  f.item('olive-tree', 1840, 1440);
  // terrazza est: idromassaggio, doccia, letto da giardino
  f.item('hot-tub', 1700, 660);
  f.item('out-shower', 1860, 860);
  f.item('daybed', 1650, 140);
  f.item('olive-tree', 1840, 40);
  f.item('vertical-garden', 1440, 400, 270, { w: 140 });
  f.item('pot-plant', 1450, 870);
  // fioriere lungo il vetro
  [680, 820, 1180, 1320].forEach((x) => f.item('planter', x, 1470, 0));
  [300, 450].forEach((y) => f.item('planter', 1870, y, 90));
  f.item('lavender', 1600, 1470, 0);
  f.item('pot-plant', 1450, 960);
  f.item('ground-spot', 600, 1480);
  f.item('ground-spot', 1300, 1480);
  f.facade({ color: '#f1ede6' });

  let p = assemble(ATTICO_ID, 'Attico con terrazza', H, [{ name: 'Attico', elev: 0, f }]);
  p = autoRoof(p, 'flat', 'verde');
  p = { ...p, roofs: p.roofs?.map((r) => ({ ...r, parapet: 50 })) };
  return p;
}
