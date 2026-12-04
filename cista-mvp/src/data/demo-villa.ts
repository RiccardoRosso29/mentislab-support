import type { Project } from '../model/types';
import { assemble, Floor, resetSeq } from './demo-build';
import { addTerrace } from '../model/outdoor';
import { autoRoof } from '../model/roof';

/**
 * Villa indipendente di esempio: due piani da 12 × 10 m (≈ 220 m²), tetto a padiglione in coppi,
 * giardino recintato con piscina, posto auto coperto, orto con serra, giochi e zona pranzo all'aperto.
 * Piano terra: ingresso con scala, studio, bagno, lavanderia, cucina con isola, soggiorno-pranzo sul giardino.
 * Primo piano: tre camere (la padronale con balcone), due bagni, cabina armadio.
 */
export const VILLA_ID = 'demo-villa';
const H = 280;

function groundFloor(): Floor {
  const f = new Floor(H, 30, 12, 'legno');
  // perimetro: fronte su strada in alto, giardino sul retro in basso
  f.loop(
    [
      [0, 0],
      [1200, 0],
      [1200, 1000],
      [0, 1000],
    ],
    [
      [
        { at: 165, w: 120, kind: 'window', sill: 90, h: 140 },
        { at: 470, w: 110, kind: 'door', h: 240, style: 'noce' },
        { at: 870, w: 60, kind: 'window', sill: 125, h: 80, mech: 'tilt' },
        { at: 1090, w: 80, kind: 'window', sill: 110, h: 100 },
      ],
      [{ at: 700, w: 180, kind: 'window', sill: 40, h: 190, leaves: 2 }],
      [
        { at: 200, w: 260, kind: 'sliding', h: 240 },
        { at: 500, w: 260, kind: 'sliding', h: 240 },
        { at: 900, w: 160, kind: 'window', sill: 100, h: 125, leaves: 2 },
      ],
      [
        { at: 300, w: 120, kind: 'window', sill: 105, h: 125 },
        { at: 800, w: 100, kind: 'window', sill: 90, h: 140 },
      ],
    ],
  );
  f.wall([0, 400], [1200, 400], 'int', [
    { at: 395, w: 80, kind: 'door', style: 'liscia' },
    { at: 550, w: 160, kind: 'gap', h: 240 },
    { at: 1090, w: 80, kind: 'door', style: 'liscia', side: -1 },
  ]);
  f.wall([330, 0], [330, 400], 'int', [{ at: 300, w: 80, kind: 'door', style: 'liscia' }]);
  f.wall([760, 0], [760, 400], 'int', [{ at: 50, w: 70, kind: 'door', style: 'liscia' }]);
  f.wall([980, 0], [980, 400], 'int');
  f.wall([450, 400], [450, 1000], 'int', [{ at: 250, w: 220, kind: 'gap', h: 240 }]);

  f.rect('Studio', 'oak-light', 15, 15, 324, 394, { wallColor: '#6f7f68' });
  f.rect('Ingresso', 'travertine', 336, 15, 754, 394, { wallFinish: 'boiserie' });
  f.rect('Bagno', 'tiles-light', 766, 15, 974, 394, { wallFinish: 'subway' });
  f.rect('Lavanderia', 'gres', 986, 15, 1185, 394);
  f.rect('Cucina', 'terrazzo', 15, 406, 444, 985, { wallColor: '#e9e1d3' });
  f.rect('Soggiorno e pranzo', 'herringbone', 456, 406, 1185, 985);

  // studio
  f.item('desk', 45, 200, 270, { w: 140, d: 70 });
  f.item('office-chair', 120, 200, 90);
  f.item('bookcase', 70, 379, 180);
  f.item('bookcase', 155, 379, 180);
  f.item('armchair', 245, 90, 0);
  f.item('floor-lamp', 305, 40);
  f.item('rug', 200, 220, 90, { w: 140, d: 200, color: '#b9a88c' });
  f.item('plant', 300, 370);
  // ingresso con la scala
  f.item('stairs', 709, 256.5, 180, { d: 275 });
  f.item('console', 353.5, 150, 270);
  f.item('wall-art', 337.5, 150, 270, { w: 70, h: 90, z: 120, color: '#486a7a' });
  f.item('coat-rack', 375, 45);
  f.item('shoe-cabinet', 600, 27);
  f.item('pendant', 545, 200, 0, { z: 195 });
  f.item('plant', 620, 360);
  f.item('rug', 470, 120, 0, { w: 120, d: 180, color: '#8a5a44' });
  // bagno
  f.item('shower', 934, 354);
  f.item('vanity', 946, 200, 90);
  f.item('toilet', 798.5, 290, 270);
  f.item('bidet', 793.5, 220, 270);
  f.item('wall-lamp', 972, 200, 90, { z: 185 });
  // lavanderia
  f.item('washing-machine', 1155, 60, 90);
  f.item('dryer', 1154, 125, 90);
  f.item('drying-rack', 1150, 200);
  f.item('wardrobe', 1016, 280, 270, { w: 120, color: '#ece7de' });
  f.item('basket', 1160, 300);
  // cucina con isola
  [45, 105, 165, 225, 285, 345, 405].forEach((x) => f.item('kitchen-base', x, 955, 180, { color: '#4f5b55' }));
  [45, 105, 165, 405].forEach((x) => f.item('kitchen-wall', x, 967.5, 180, { color: '#4f5b55' }));
  f.item('oven-column', 45, 535, 270, { color: '#4f5b55' });
  f.item('fridge', 47.5, 600, 270);
  f.item('kitchen-island', 230, 760, 0, { w: 200, d: 100, color: '#e8e2d6' });
  [170, 230, 290].forEach((x) => f.item('stool', x, 688, 0));
  [190, 270].forEach((x) => f.item('pendant', x, 760, 0, { z: 195, w: 35, d: 35 }));
  f.item('plant', 60, 445);
  // soggiorno e pranzo
  f.item('tv-unit', 950, 423.5, 0, { w: 200, d: 40 });
  f.item('tv', 950, 410, 0, { w: 145, h: 85, z: 55 });
  f.item('sofa', 950, 700, 180, { w: 260, d: 95, color: '#c9bba3' });
  f.item('coffee-table', 950, 585, 0, { w: 120, d: 60 });
  f.item('rug', 950, 600, 90, { w: 200, d: 290, color: '#c8b79a' });
  f.item('armchair', 1140, 520, 90, { color: '#6b7a5f' });
  f.item('side-table', 1150, 440);
  f.item('floor-lamp', 1155, 640);
  f.item('plant', 1160, 955);
  f.item('dining-table', 630, 760, 0, { w: 180, d: 100 });
  [585, 675].forEach((x) => {
    f.item('chair', x, 685, 0);
    f.item('chair', x, 835, 180);
  });
  f.item('chair', 745, 760, 90);
  f.item('pendant', 630, 760, 0, { z: 195, w: 60, d: 60 });
  f.item('sideboard', 478.5, 905, 270);
  f.item('wall-art', 457.5, 905, 270, { w: 100, h: 70, z: 130, color: '#b36a4e' });

  outdoors(f);
  f.facade({ finish: 'stone' });
  return f;
}

/** giardino, recinzione, posto auto, piscina, orto, giochi */
function outdoors(f: Floor) {
  const g = { outdoor: 'garden' as const };
  // recinzione: ringhiera sul fronte (con cancelletto e cancello carraio), siepe sugli altri lati
  f.rail(
    [
      [-500, -600],
      [1700, -600],
    ],
    'metal',
    [
      [
        { at: 400, w: 360, kind: 'sliding', h: 160 },
        { at: 970, w: 110, kind: 'door', h: 160 },
      ],
    ],
  );
  f.rail(
    [
      [1700, -600],
      [1700, 1700],
      [-500, 1700],
      [-500, -600],
    ],
    'hedge',
  );
  f.room('Cortile e posto auto', 'porphyry', [
    [-470, -597],
    [300, -597],
    [300, -15],
    [-470, -15],
  ], g);
  f.rect('Giardino davanti', 'grass', 300, -597, 1670, -15, g);
  f.rect('Giardino ovest', 'grass', -470, -15, -15, 1015, g);
  f.rect('Giardino est', 'grass', 1215, -15, 1670, 1015, g);
  f.rect('Orto e frutteto', 'grass', -470, 1015, 200, 1670, g);
  f.rect('Zona piscina', 'outdoor-tiles', 200, 1015, 1300, 1670, { outdoor: 'terrace' });
  f.rect('Prato dei giochi', 'grass', 1300, 1015, 1670, 1670, g);

  // ingresso: cancelletto, vialetto, luci
  f.item('gate-pillar', 395, -600);
  f.item('gate-pillar', 545, -600);
  f.item('letterbox', 610, -575);
  f.item('garden-path', 470, -306, 0, { d: 580 });
  [-480, -300, -120].forEach((y) => {
    f.item('bollard', 405, y);
    f.item('bollard', 535, y);
  });
  f.item('lavender', 580, -420, 90);
  f.item('lavender', 580, -220, 90);
  f.item('lavender', 360, -220, 90);
  f.item('olive-tree', 370, -70);
  f.item('olive-tree', 580, -70);
  f.item('flower-bed', 860, -70);
  f.item('flower-bed', 1090, -70);
  f.item('tree', 1250, -330);
  f.item('garden-bench', 1250, -560, 0);
  f.item('lamp-post', 700, -560);
  // posto auto coperto sul cortile in porfido
  f.item('carport', -100, -300, 0);
  f.item('bike-rack', 140, -450, 0, { w: 150 });
  f.item('lamp-post', 260, -560);
  // lati
  [100, 300, 500, 700, 900].forEach((y) => f.item('cypress', -420, y));
  f.item('hammock', -230, 500, 90);
  f.item('fruit-tree', 1450, 250);
  f.item('garden-shed', 1540, 800, 90);
  f.item('shrub', 1260, 60);
  f.item('shrub', 1260, 940);
  // retro: cucina e pranzo all'aperto sotto la tenda, piscina, lettini
  f.item('awning', 690, 1150, 0, { w: 600, d: 280, z: 248 });
  f.item('outdoor-kitchen', 330, 1050, 0);
  f.item('out-table', 760, 1150, 0, { w: 200, d: 95 });
  [710, 810].forEach((x) => {
    f.item('out-chair', x, 1074, 0);
    f.item('out-chair', x, 1226, 180);
  });
  f.item('out-chair', 631, 1150, 270);
  f.item('out-chair', 889, 1150, 90);
  f.item('pool', 650, 1435, 0, { w: 700, d: 260 });
  [1090, 1170, 1250].forEach((x) => f.item('sunbed', x, 1440, 0));
  f.item('umbrella', 1130, 1600);
  f.item('out-shower', 1020, 1250);
  f.item('pot-plant', 1270, 1640);
  f.item('pot-plant', 230, 1640);
  f.item('lantern', 1050, 1060);
  // orto e frutteto
  f.item('greenhouse', -350, 1500, 180);
  f.item('fruit-tree', -60, 1250);
  f.item('flower-bed', 60, 1560, 0, { w: 220, d: 120 });
  f.item('stepping-stones', -100, 1450, 90, { d: 260 });
  f.item('fire-pit', -300, 1205);
  f.item('garden-bench', -300, 1060, 0);
  // giochi
  f.item('swing', 1468, 1200, 90);
  f.item('play-house', 1485, 1440, 0);
  f.item('ground-spot', 1250, -100);
  f.item('ground-spot', 1450, 120);
}

function firstFloor(): Floor {
  const f = new Floor(H, 30, 12, 'legno');
  f.loop(
    [
      [0, 0],
      [1200, 0],
      [1200, 1000],
      [0, 1000],
    ],
    [
      [
        { at: 165, w: 80, kind: 'window', sill: 120, h: 100, mech: 'tilt' },
        { at: 545, w: 80, kind: 'window', sill: 100, h: 140 },
        { at: 870, w: 60, kind: 'window', sill: 125, h: 80, mech: 'tilt' },
        { at: 1090, w: 80, kind: 'window', sill: 110, h: 110 },
      ],
      [{ at: 760, w: 120, kind: 'window', sill: 90, h: 140 }],
      [
        { at: 170, w: 120, kind: 'window', sill: 90, h: 140 },
        { at: 510, w: 120, kind: 'window', sill: 90, h: 140 },
        { at: 940, w: 140, kind: 'door', h: 230, leaves: 2, style: 'vetro' },
      ],
      [{ at: 240, w: 120, kind: 'window', sill: 90, h: 140 }],
    ],
  );
  f.wall([0, 400], [330, 400], 'int', [{ at: 250, w: 80, kind: 'door', style: 'liscia' }]);
  f.wall([760, 400], [1200, 400], 'int', [
    { at: 110, w: 75, kind: 'door', style: 'liscia' },
    { at: 330, w: 80, kind: 'door', style: 'liscia' },
  ]);
  f.wall([330, 0], [330, 400], 'int');
  f.wall([760, 0], [760, 400], 'int');
  f.wall([980, 0], [980, 400], 'int');
  f.wall([0, 520], [1200, 520], 'int', [
    { at: 420, w: 85, kind: 'door', style: 'liscia', side: -1 },
    { at: 600, w: 80, kind: 'door', style: 'liscia', side: -1 },
    { at: 940, w: 80, kind: 'door', style: 'liscia', side: -1 },
  ]);
  f.wall([520, 520], [520, 1000], 'int');
  f.wall([860, 520], [860, 1000], 'int');
  // parapetto in vetro sul vuoto della scala
  f.rail(
    [
      [336, 400],
      [640, 400],
    ],
    'glass',
  );

  f.rect('Bagno padronale', 'marble', 15, 15, 324, 394, { wallFinish: 'subway', wallColor: '#e9efee' });
  f.rect('Scala', 'oak-grey', 336, 15, 754, 406);
  f.rect('Bagno', 'tiles-green', 766, 15, 974, 394);
  f.rect('Cabina armadio', 'oak-light', 986, 15, 1185, 394);
  f.room('Disimpegno', 'oak-grey', [
    [15, 406],
    [336, 406],
    [754, 406],
    [1185, 406],
    [1185, 514],
    [15, 514],
  ]);
  f.rect('Camera matrimoniale', 'oak-light', 15, 526, 514, 985, { wallColor: '#c9b8a6' });
  f.rect('Camera degli ospiti', 'oak-light', 526, 526, 854, 985, { wallColor: '#b9c6cf' });
  f.rect('Cameretta', 'oak-light', 866, 526, 1185, 985, { wallColor: '#e7cfa9' });

  // bagno padronale
  f.item('bathtub', 52.5, 120, 270);
  f.item('vanity', 296, 120, 90, { w: 140 });
  f.item('shower', 60, 340, 0, { w: 90, d: 90 });
  f.item('toilet', 291.5, 260, 90);
  f.item('plant', 200, 40);
  // bagno
  f.item('shower', 811, 60);
  f.item('vanity', 946, 200, 90);
  f.item('toilet', 798.5, 250, 270);
  // cabina armadio
  [80, 180].forEach((y) => {
    f.item('wardrobe', 1016, y, 270, { color: '#d8cdbd' });
    f.item('wardrobe', 1155, y, 90, { color: '#d8cdbd' });
  });
  f.item('pouf', 1090, 300);
  // pianerottolo
  f.item('plant', 360, 40);
  f.item('bookcase', 700, 30, 0, { w: 80 });
  f.item('wall-art', 545, 17, 0, { z: 150, w: 60, h: 40 });
  f.item('ceiling-lamp', 300, 460, 0, { z: 270 });
  f.item('ceiling-lamp', 900, 460, 0, { z: 270 });
  // camera matrimoniale
  f.item('bed', 409, 700, 90, { w: 180, d: 210, color: '#ece6da' });
  f.item('nightstand', 496.5, 587, 90);
  f.item('nightstand', 496.5, 813, 90);
  f.item('table-lamp', 496.5, 587, 90, { z: 50 });
  f.item('table-lamp', 496.5, 813, 90, { z: 50 });
  f.item('wall-art', 512.5, 700, 90, { w: 120, h: 60, z: 130, color: '#8c6d55' });
  f.item('dresser', 200, 548.5, 0, { w: 140 });
  f.item('armchair', 75, 660, 270, { color: '#a8806a' });
  f.item('floor-lamp', 50, 590);
  f.item('rug', 380, 700, 90, { w: 200, d: 280, color: '#d7ccbc' });
  f.item('curtain', 22, 760, 270, { w: 180 });
  // camera degli ospiti
  f.item('bed', 754, 760, 90, { color: '#e1e6e8' });
  f.item('nightstand', 836.5, 657, 90);
  f.item('nightstand', 836.5, 863, 90);
  f.item('wardrobe', 556, 760, 270, { w: 150, color: '#ece7de' });
  f.item('rug', 720, 760, 90, { w: 160, d: 230, color: '#9fb3bf' });
  f.item('plant', 560, 950);
  // cameretta
  f.item('bed-single', 1081, 900, 90, { color: '#f0dcae' });
  f.item('desk', 1155, 640, 90);
  f.item('office-chair', 1090, 640, 270);
  f.item('bookcase', 960, 541, 0);
  f.item('rug', 1020, 800, 0, { w: 140, d: 200, color: '#e0a77a' });
  f.item('pouf', 1000, 760, 0, { color: '#d97b5f' });

  // balcone della camera padronale, sopra il pranzo all'aperto
  const t = addTerrace(f.p, { x: 60, y: 1020 }, { x: 480, y: 1180 }, 'glass', 'Balcone');
  f.p = t.p;
  f.item('bistro-table', 330, 1100);
  f.item('out-chair', 270, 1100, 270);
  f.item('out-chair', 390, 1100, 90);
  f.item('planter', 120, 1140, 0, { w: 90 });
  f.facade({ color: '#ecd9bd' });
  return f;
}

export function villaProject(): Project {
  resetSeq();
  const g = groundFloor();
  const u = firstFloor();
  let p = assemble(
    VILLA_ID,
    'Villa con giardino e piscina',
    H,
    [
      { name: 'Piano terra', elev: 0, f: g },
      { name: 'Primo piano', elev: H + 30, f: u },
    ],
    1,
  );
  p = autoRoof(p, 'hip', 'coppi');
  p = { ...p, roofs: p.roofs?.map((r) => ({ ...r, pitch: 22, overhang: 70 })) };
  return p;
}
