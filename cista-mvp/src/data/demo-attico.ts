import type { Project } from '../model/types';
import { assemble, cols, Floor, resetSeq } from './demo-build';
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

  f.rect('Bagno ospiti', 'cementine', 15, 15, 294, 374, { wallColor: '#dfe6e2' });
  f.rect('Ingresso', 'terrazzo', 306, 15, 594, 374, { wallColor: '#4a5a55' });
  f.rect('Studio', 'oak-light', 606, 15, 894, 374, { wallFinish: 'wood-slats' });
  f.rect('Soggiorno con cucina', 'oak-grey', 15, 386, 894, 885, { wallColor: '#ece5da' });
  f.rect('Bagno della suite', 'marble', 906, 15, 1385, 344, { wallFinish: 'concrete' });
  f.rect('Suite', 'oak-light', 906, 356, 1385, 885, { wallColor: '#d9ccba' });

  // palette: noce, nero opaco e tessuti greige, con il verde oliva e il cuoio come accenti
  const greige = '#cfc5b5';
  const olive = '#7c8062';

  // bagno ospiti
  f.item('vanity', 43, 120, 270, { w: 80, config: { body: 'rovere-chiaro', x: { basin: 'bowl' } } });
  f.item('mirror', 17.5, 120, 270, { w: 60, d: 4, h: 80, z: 102, config: { x: { shape: 'arch' } } });
  f.item('wall-lamp', 22, 120, 270, { z: 190, config: { x: { shade: 'globe' } } });
  f.item('toilet', 47.5, 240, 270);
  f.item('bidet', 42.5, 315, 270);
  f.item('shower', 249, 60, 0, { w: 90, d: 90, config: { detail: 'metallo-nero' } });
  f.item('rug', 120, 125, 0, { w: 55, d: 90, config: { x: { pattern: 'stripes' } } });
  f.item('basket', 268, 135, 0, { w: 38, d: 38, h: 45, config: { x: { throw: true } } });
  // ingresso
  f.item('console', 323.5, 200, 270, { w: 120, config: { body: 'noce' } });
  f.item('mirror', 308.5, 200, 270, { w: 85, h: 85, d: 4, z: 105, config: { x: { shape: 'round' } } });
  f.item('table-lamp', 323, 160, 270, { z: 80, h: 42, config: { x: { base: 'ball', shade: 'dome' } } });
  f.item('coat-rack', 555, 60, 0, { config: { body: 'noce', x: { full: true } } });
  f.item('shoe-cabinet', 580, 220, 90, { w: 120, d: 28, config: { front: 'noce', body: 'noce' } });
  f.item('wall-art', 592, 220, 90, { w: 90, h: 60, z: 140, config: { x: { art: 'arches' } } });
  f.item('plant', 332, 340, 0, { h: 150, config: { x: { kind: 'kentia' } } });
  f.item('pendant', 450, 190, 0, { z: 205, w: 55, d: 55, config: { x: { shade: 'paper' } } });
  f.item('rug', 440, 195, 0, { w: 120, d: 210, color: '#c9bda9', config: { x: { pattern: 'border' } } });
  // studio
  f.item('desk', 750, 50, 0, { w: 160, d: 70, config: { body: 'noce', front: 'noce', pedestal: 'right' } });
  f.item('office-chair', 735, 115, 180, { config: { body: 'pelle-cognac', x: { back: 'soft' } } });
  f.item('table-lamp', 690, 40, 0, { z: 75, h: 48, config: { detail: 'ottone', x: { base: 'stem', shade: 'dome' } } });
  f.item('bookcase', 879, 195, 90, { w: 200, h: 230, config: { body: 'noce', front: 'noce', modules: cols('1 open3:3+drawers2:1', '1 open4:3+door:1', '1 open3:3+drawers2:1') } });
  f.item('armchair', 674, 240, 315, { color: olive });
  f.item('floor-lamp', 625, 165, 0, { config: { x: { base: 'reading' } } });
  f.item('rug', 755, 215, 0, { w: 170, d: 200, color: '#b5a68f', config: { x: { pattern: 'blocks' } } });
  f.item('plant', 632, 345, 0, { h: 95, config: { x: { kind: 'snake', pot: 'cylinder' } } });
  // cucina: colonna forno, base con lavello sotto la finestra, frigo; pensili ai lati della finestra
  f.item('oven-column', 45, 420, 270, { h: 220, config: { body: 'noce', x: { second: 'coffee' } } });
  f.item('kitchen-base', 45, 635, 270, { w: 370, config: { body: 'noce', front: 'noce', top: 'marmo', modules: cols('60 drawers3', '60 dishwasher', '90 sink door', '70 drawers3', '90 hob drawers2') } });
  f.item('kitchen-wall', 32.5, 510, 270, { w: 120, config: { body: 'noce', front: 'noce', modules: cols('30 door', '90 door:5+hood:1') } });
  f.item('kitchen-wall', 32.5, 770, 270, { w: 100, config: { body: 'noce', front: 'noce', modules: cols('1 glass1', '1 glass1') } });
  f.item('fridge', 47.5, 852, 270, { config: { x: { model: 'single' } } });
  // l'isola guarda la cucina e dietro ha il piano che sporge per gli sgabelli
  f.item('kitchen-island', 233, 640, 90, { w: 210, d: 95, color: '#3a3d3b', config: { top: 'marmo', modules: cols('1 drawers3', '1 door', '1 open2', '1 drawers3') } });
  [575, 640, 705].forEach((y) => f.item('stool', 305, y, 90, { h: 78, config: { body: 'noce', front: 'pelle-cognac', detail: 'metallo-nero' } }));
  [585, 695].forEach((y) => f.item('pendant', 233, y, 0, { z: 200, w: 32, d: 32, config: { x: { shade: 'dome' } } }));
  // pranzo
  f.item('dining-table', 478, 640, 90, { w: 200, d: 95, config: { body: 'noce', legs: 'panel', edge: 'round' } });
  [590, 690].forEach((y) => {
    f.item('chair', 405, y, 270, { config: { body: 'noce', front: 'boucle', back: 'soft' } });
    f.item('chair', 551, y, 90, { config: { body: 'noce', front: 'boucle', back: 'soft' } });
  });
  f.item('chair', 478, 515, 0, { config: { body: 'noce', front: 'boucle', back: 'soft', armrests: true } });
  f.item('chair', 478, 765, 180, { config: { body: 'noce', front: 'boucle', back: 'soft', armrests: true } });
  f.item('pendant', 478, 640, 0, { z: 195, w: 75, d: 75, config: { x: { shade: 'paper' } } });
  // salotto
  f.item('tv-unit', 874, 650, 90, { w: 220, d: 40, h: 45, config: { body: 'noce', front: 'noce' } });
  f.item('tv', 888, 650, 90, { w: 145, h: 84, z: 60, config: { x: { stand: 'wall', art: 'art' } } });
  f.item('sofa', 655, 650, 270, { w: 250, d: 98, color: greige, config: { pillowTint: olive, legs: 'metal' } });
  f.item('coffee-table', 762, 645, 90, { w: 100, d: 56, h: 34, config: { shape: 'round', body: 'marmo', legs: 'panel' } });
  f.item('rug', 765, 650, 0, { w: 200, d: 300, color: '#d8cdbc', config: { x: { pattern: 'diamond' } } });
  f.item('armchair', 800, 480, 0, { color: '#a8745a' });
  f.item('floor-lamp', 640, 508, 0, { config: { x: { base: 'arc', shade: 'dome' } } });
  f.item('side-table', 640, 805, 0, { config: { body: 'marmo' } });
  f.item('plant', 855, 835, 0, { w: 55, d: 55, h: 190, config: { x: { kind: 'ficus', pot: 'cylinder' } } });
  f.item('sideboard', 635, 408, 0, { w: 130, d: 42, config: { body: 'noce', front: 'noce' } });
  f.item('table-lamp', 590, 408, 0, { z: 80, config: { x: { base: 'ribbed', shade: 'drum' } } });
  f.item('wall-art', 645, 388, 0, { w: 70, h: 90, z: 125, config: { x: { art: 'sun' } } });
  f.item('curtain', 650, 879, 180, { w: 350, h: 275, config: { x: { sheer: true } } });
  // bagno della suite
  f.item('bathtub', 1340, 175, 90, { w: 175, d: 80, config: { x: { model: 'oval', tap: 'floor' } } });
  f.item('vanity', 1120, 43, 0, { w: 160, config: { body: 'noce', front: 'marmo', x: { basin: 'bowl', n: 2 } } });
  f.item('mirror', 1120, 17.5, 0, { w: 150, h: 85, d: 4, z: 105, config: { x: { shape: 'soft' } } });
  [1032, 1208].forEach((x) => f.item('wall-lamp', x, 22, 0, { z: 135, config: { detail: 'ottone', x: { shade: 'updown' } } }));
  f.item('shower', 961, 62.5, 0, { w: 110, d: 95, config: { detail: 'metallo-nero', x: { model: 'walkin' } } });
  f.item('toilet', 938.5, 210, 270);
  f.item('bidet', 933.5, 280, 270);
  f.item('rug', 1120, 130, 90, { w: 70, d: 130, color: '#cfc5b5', config: { x: { pattern: 'plain' } } });
  f.item('plant', 1355, 310, 0, { h: 130, config: { x: { kind: 'monstera' } } });
  f.item('basket', 1290, 40, 0, { config: { x: { throw: true } } });
  // suite
  f.item('bed', 1170, 463, 0, { w: 190, d: 214, h: 115, config: { front: 'boucle', head: 'upholstered', duvetTint: '#efe9df' } });
  [1052, 1288].forEach((x) => {
    f.item('nightstand', x, 375, 0, { w: 45, d: 38, config: { body: 'noce', front: 'noce' } });
    f.item('table-lamp', x, 372, 0, { z: 50, config: { x: { base: 'bottle', shade: 'cone' } } });
  });
  f.item('wall-art', 1170, 358, 0, { w: 130, h: 60, z: 160, config: { x: { art: 'lines' } } });
  f.item('wardrobe', 936, 710, 270, { w: 320, h: 255, config: { body: 'noce', front: 'noce', handle: 'groove', modules: cols('1 door', '1 door', '0.9 open5', '1 door', '1 door', '1 door') } });
  f.item('armchair', 1310, 800, 135, { color: '#8d6e58' });
  f.item('floor-lamp', 1355, 735, 0, { config: { x: { base: 'tripod', shade: 'drum' } } });
  f.item('rug', 1170, 545, 0, { w: 290, d: 200, color: '#d5c8b4', config: { x: { pattern: 'border' } } });
  f.item('curtain', 1158, 879, 180, { w: 268, h: 275 });
  f.item('curtain', 1379, 630, 90, { w: 270, h: 275 });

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
  f.item('outdoor-kitchen', 130, 950, 0, { config: { front: 'teak' } });
  f.item('pergola', 380, 1275, 0, { w: 400, d: 360, config: { x: { green: true, light: true } } });
  f.item('out-table', 380, 1275, 0, { w: 220, d: 100 });
  const rope = { config: { x: { model: 'rope', cushion: true } } };
  [320, 440].forEach((x) => {
    f.item('out-chair', x, 1196, 0, rope);
    f.item('out-chair', x, 1354, 180, rope);
  });
  f.item('out-chair', 241, 1275, 270, rope);
  f.item('out-chair', 519, 1275, 90, rope);
  f.item('string-lights', 380, 1275, 0, { w: 380, z: 235 });
  f.item('olive-tree', 70, 1430);
  // salotto attorno al braciere davanti al soggiorno
  f.item('awning', 750, 1040, 0, { w: 500, d: 250, z: 250 });
  f.item('out-rug', 1010, 1260, 90, { w: 200, d: 300, color: '#b9ad97', config: { x: { pattern: 'stripes' } } });
  f.item('out-sofa', 1010, 1075, 0, { w: 220, d: 80 });
  f.item('out-sofa', 1010, 1445, 180, { w: 220, d: 80 });
  f.item('out-armchair', 840, 1260, 270);
  f.item('out-armchair', 1180, 1260, 90);
  f.item('fire-pit', 1010, 1260);
  f.item('lantern', 870, 1120);
  f.item('lantern', 1150, 1400);
  // angolo sud-est: lettini e ombrellone
  [1580, 1670].forEach((x) => f.item('sunbed', x, 1240, 0));
  f.item('umbrella', 1790, 1250, 0, { config: { x: { model: 'side' } } });
  f.item('olive-tree', 1840, 1440);
  // terrazza est: idromassaggio, doccia, letto da giardino
  f.item('hot-tub', 1700, 660);
  f.item('out-shower', 1860, 860);
  f.item('daybed', 1650, 140, 0, { config: { x: { curtains: true } } });
  f.item('olive-tree', 1840, 40);
  f.item('vertical-garden', 1440, 400, 270, { w: 140 });
  f.item('pot-plant', 1450, 870);
  // fioriere lungo il vetro
  [680, 820, 1180, 1320].forEach((x, k) => f.item('planter', x, 1470, 0, { config: { x: { kind: k % 2 ? 'grass' : 'green' } } }));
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
