import type { Project } from '../model/types';
import { assemble, cols, Floor, resetSeq } from './demo-build';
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
const sage = '#8b967f';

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

  f.rect('Studio', 'oak-light', 15, 15, 324, 394, { wallColor: '#7d8a76' });
  f.rect('Ingresso', 'travertine', 336, 15, 754, 394, { wallFinish: 'boiserie' });
  f.rect('Bagno', 'tiles-light', 766, 15, 974, 394, { wallFinish: 'subway' });
  f.rect('Lavanderia', 'gres', 986, 15, 1185, 394);
  f.rect('Cucina', 'terrazzo', 15, 406, 444, 985, { wallColor: '#e9e1d3' });
  f.rect('Soggiorno e pranzo', 'herringbone', 456, 406, 1185, 985, { wallColor: '#f0e9dc' });

  // palette: rovere, bianco latte e verde salvia, con terracotta e ottone come accenti
  // studio
  f.item('desk', 50, 200, 270, { w: 150, d: 70, config: { pedestal: 'left', legs: 'block' } });
  f.item('office-chair', 118, 205, 90, { config: { body: 'pelle-cognac', x: { back: 'exec' } } });
  f.item('table-lamp', 38, 145, 270, { z: 75, h: 48, config: { detail: 'ottone', x: { base: 'stem', shade: 'dome' } } });
  f.item('bookcase', 115, 378, 180, { w: 200, d: 32, h: 225, config: { modules: cols('1 open4:3+door:1', '1 open4:3+door:1', '1 open4:3+door:1'), doorStyle: 'shaker', handle: 'knob' } });
  f.item('armchair', 240, 85, 20, { config: { body: 'velluto-coste', front: 'velluto-coste' }, color: '#b5714d' });
  f.item('floor-lamp', 302, 40, 0, { config: { x: { base: 'tripod', shade: 'drum' } } });
  f.item('rug', 185, 200, 0, { w: 200, d: 170, color: '#cfc0a5', config: { x: { pattern: 'border' } } });
  f.item('plant', 295, 362, 0, { h: 150, config: { x: { kind: 'ficus' } } });
  f.item('wall-art', 322, 160, 90, { w: 110, h: 50, z: 145, config: { x: { art: 'leaf', n: 3 } } });
  f.item('curtain', 165, 20, 0, { w: 190, h: 255, config: { x: { model: 'side' } } });
  // ingresso con la scala
  f.item('stairs', 709, 256.5, 180, { d: 275, config: { x: { model: 'open', rail: 'left', infill: 'bars' } } });
  f.item('console', 353.5, 150, 270, { w: 130, config: { body: 'rovere-chiaro' } });
  f.item('mirror', 338.5, 150, 270, { w: 80, h: 80, d: 4, z: 110, config: { x: { shape: 'round' } } });
  f.item('table-lamp', 353, 105, 270, { z: 80, h: 42, config: { x: { base: 'vase', shade: 'cone' } } });
  f.item('coat-rack', 372, 45);
  f.item('bench', 610, 37, 0, { w: 110, d: 40 });
  f.item('pendant', 500, 190, 0, { z: 185, w: 60, d: 60, config: { body: 'ottone', x: { shade: 'globe', n: 3 } } });
  f.item('plant', 622, 360, 0, { config: { x: { kind: 'monstera', pot: 'round' } } });
  f.item('rug', 480, 190, 0, { w: 130, d: 230, color: '#b9785a', config: { x: { pattern: 'diamond', fringe: true } } });
  // bagno
  f.item('shower', 929, 349, 0, { w: 90, d: 90 });
  f.item('vanity', 946, 200, 90, { w: 100, config: { body: 'rovere-chiaro' } });
  f.item('mirror', 971.5, 200, 90, { w: 80, h: 80, d: 4, z: 102, config: { x: { shape: 'arch' } } });
  f.item('wall-lamp', 965, 200, 90, { z: 190, config: { detail: 'ottone', x: { shade: 'globe' } } });
  f.item('toilet', 798.5, 290, 270);
  f.item('bidet', 793.5, 220, 270);
  f.item('rug', 885, 200, 0, { w: 55, d: 90, color: '#c9d0c2', config: { x: { pattern: 'stripes' } } });
  f.item('basket', 945, 42, 0, { config: { x: { lid: true } } });
  // lavanderia
  f.item('washing-machine', 1155, 60, 90);
  f.item('dryer', 1154, 125, 90);
  f.item('shelf', 1172, 92, 90, { w: 125, config: { x: { decor: true } } });
  f.item('drying-rack', 1145, 215, 90, { config: { x: { model: 'wood', full: true } } });
  f.item('wardrobe', 1016, 270, 270, { w: 180, h: 240, color: sage, config: { doorStyle: 'shaker', handle: 'knob', detail: 'ottone' } });
  f.item('basket', 1160, 310, 0, { config: { x: { handles: true } } });
  // cucina a telaio verde salvia: lavello sotto la finestra, cappa sul piano cottura, isola con gli sgabelli
  const kit = { doorStyle: 'shaker' as const, handle: 'knob' as const, detail: 'ottone' as const, top: 'marmo' as const };
  f.item('kitchen-base', 225, 955, 180, { w: 420, color: sage, config: { ...kit, modules: cols('60 drawers3', '60 dishwasher', '90 sink door', '60 drawers3', '90 hob oven:4+drawers1:1', '60 door') } });
  f.item('kitchen-wall', 105, 967.5, 180, { w: 180, color: sage, config: { ...kit, modules: cols('30 door', '90 door:5+hood:1', '60 glass2') } });
  f.item('kitchen-wall', 410, 967.5, 180, { w: 50, color: sage, config: { ...kit, modules: cols('1 glass2') } });
  f.item('oven-column', 45, 535, 270, { color: sage, config: { x: { handle: 'bar' } } });
  f.item('fridge', 47.5, 600, 270, { config: { x: { model: 'retro' } }, color: '#ece4d2' });
  f.item('kitchen-island', 230, 755, 0, { w: 220, d: 100, config: { ...kit, top: 'rovere-chiaro', modules: cols('1 drawers3', '1 door', '1 open2', '1 drawers3') } });
  [160, 230, 300].forEach((x) => f.item('stool', x, 684, 0, { h: 78, config: { pad: 'cane' } }));
  [175, 285].forEach((x) => f.item('pendant', x, 755, 0, { z: 190, w: 38, d: 38, config: { body: 'ottone', x: { shade: 'bell' } } }));
  f.item('plant', 55, 445, 0, { h: 130, config: { x: { kind: 'olive' } } });
  // soggiorno e pranzo
  f.item('tv-unit', 942, 426, 0, { w: 205, d: 40, config: { doorStyle: 'rattan' } });
  f.item('tv', 942, 410, 0, { w: 145, h: 85, z: 68, config: { x: { stand: 'wall', art: 'art' } } });
  f.item('sofa-chaise', 942, 705, 180, { w: 290, d: 98, color: '#e3dac9', config: { pillowTint: '#b5714d', pillows: 4 }, params: { chaiseDepth: 165, chaiseWidth: 110, chaiseArmW: 18, chaiseSide: -1 } });
  f.item('coffee-table', 890, 585, 0, { w: 95, d: 95, h: 36, config: { shape: 'round' } });
  f.item('rug', 940, 600, 90, { w: 210, d: 310, color: '#ddd0ba', config: { x: { pattern: 'diamond' } } });
  f.item('armchair', 1126, 495, 75, { color: sage });
  f.item('floor-lamp', 1160, 620, 0, { config: { x: { base: 'arc', shade: 'dome' } } });
  f.item('plant', 1155, 945, 0, { w: 60, d: 60, h: 200, config: { x: { kind: 'kentia', pot: 'round' } } });
  f.item('plant', 795, 435, 0, { h: 95, config: { x: { kind: 'snake', pot: 'stand' } } });
  f.item('bookcase', 1168, 800, 90, { w: 160, d: 32, h: 210 });
  f.item('dining-table', 630, 760, 0, { w: 180, d: 100, config: { legs: 'trestle' } });
  [585, 675].forEach((x) => {
    f.item('chair', x, 685, 0, { config: { back: 'cane', pad: 'cane' } });
    f.item('chair', x, 835, 180, { config: { back: 'cane', pad: 'cane' } });
  });
  f.item('chair', 740, 760, 90, { config: { back: 'cane', pad: 'cane', armrests: true } });
  f.item('pendant', 630, 760, 0, { z: 185, w: 75, d: 75, config: { x: { shade: 'paper' } } });
  f.item('sideboard', 478.5, 890, 270, { w: 150, config: { doorStyle: 'rattan' } });
  f.item('wall-art', 457.5, 890, 270, { w: 100, h: 70, z: 130, config: { x: { art: 'shapes' } } });
  f.item('table-lamp', 478, 840, 270, { z: 80, config: { detail: 'terracotta', x: { base: 'ball', shade: 'cone' } } });
  [700, 1000].forEach((x) => f.item('curtain', x, 979, 180, { w: 290, h: 262, config: { x: { sheer: true } } }));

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
  f.item('tree', 1250, -330, 0, { config: { x: { kind: 'multi' } } });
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
  f.item('shrub', 1270, 60);
  f.item('shrub', 1270, 940);
  // retro: cucina e pranzo all'aperto sotto la tenda, piscina, lettini
  f.item('awning', 690, 1150, 0, { w: 600, d: 280, z: 248 });
  f.item('outdoor-kitchen', 330, 1050, 0);
  f.item('out-table', 760, 1150, 0, { w: 200, d: 95, config: { x: { legs: 'x' } } });
  [710, 810].forEach((x) => {
    f.item('out-chair', x, 1074, 0);
    f.item('out-chair', x, 1226, 180);
  });
  f.item('out-chair', 631, 1150, 270);
  f.item('out-chair', 889, 1150, 90);
  f.item('pool', 650, 1435, 0, { w: 700, d: 260, config: { x: { entry: 'steps', shape: 'soft' } } });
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
  f.item('bathtub', 55, 125, 270, { w: 175, d: 80, config: { x: { model: 'claw', tap: 'floor' } } });
  f.item('vanity', 296, 120, 90, { w: 140, config: { body: 'rovere-chiaro', x: { n: 2 } } });
  f.item('mirror', 321.5, 120, 90, { w: 130, h: 80, d: 4, z: 105, config: { x: { shape: 'soft' } } });
  [42, 198].forEach((y) => f.item('wall-lamp', 315, y, 90, { z: 140, config: { detail: 'ottone', x: { shade: 'globe' } } }));
  f.item('shower', 60, 340, 0, { w: 90, d: 90 });
  f.item('toilet', 291.5, 260, 90);
  f.item('bidet', 296.5, 330, 90);
  f.item('rug', 215, 120, 0, { w: 70, d: 130, color: '#d9cfbd', config: { x: { pattern: 'plain' } } });
  f.item('plant', 225, 40, 0, { h: 130, config: { x: { kind: 'kentia', pot: 'round' } } });
  f.item('basket', 120, 45, 0, { config: { x: { throw: true } } });
  // bagno
  f.item('shower', 811, 60);
  f.item('vanity', 946, 200, 90, { config: { body: 'laminato-bianco' } });
  f.item('mirror', 971.5, 200, 90, { w: 70, h: 70, d: 4, z: 105, config: { x: { shape: 'round' } } });
  f.item('wall-lamp', 965, 200, 90, { z: 190, config: { x: { shade: 'half' } } });
  f.item('toilet', 798.5, 250, 270);
  f.item('bidet', 793.5, 325, 270);
  f.item('rug', 885, 200, 0, { w: 55, d: 90, config: { x: { pattern: 'stripes' } } });
  // cabina armadio: a giorno da un lato, ad ante dall'altro
  f.item('wardrobe', 1016, 140, 270, { w: 240, h: 250, config: { body: 'rovere-chiaro', front: 'rovere-chiaro', handle: 'groove', modules: cols('1 open1:2+drawers3:1', '1 open5', '1 open1:2+drawers3:1') } });
  f.item('wardrobe', 1155, 140, 90, { w: 240, h: 250, config: { body: 'rovere-chiaro', front: 'laminato-bianco', doorStyle: 'shaker', handle: 'knob', detail: 'ottone' } });
  f.item('pouf', 1086, 330, 0, { config: { body: 'boucle', front: 'boucle' } });
  // pianerottolo
  f.item('plant', 362, 42, 0, { h: 160, config: { x: { kind: 'ficus' } } });
  f.item('bookcase', 676, 31, 0, { w: 120, h: 200 });
  f.item('wall-art', 337.5, 190, 270, { z: 145, w: 90, h: 60, config: { x: { art: 'sun' } } });
  f.item('ceiling-lamp', 300, 460, 0, { z: 270 });
  f.item('ceiling-lamp', 900, 460, 0, { z: 270 });
  f.item('rug', 640, 460, 90, { w: 75, d: 260, color: '#b9785a', config: { x: { pattern: 'diamond', fringe: true } } });
  // camera matrimoniale
  f.item('bed', 407, 700, 90, { w: 190, d: 214, h: 115, config: { front: 'tessuto-beige', head: 'upholstered', duvetTint: '#f1ebdf' } });
  [582, 818].forEach((y) => {
    f.item('nightstand', 494, y, 90, { w: 42, d: 38 });
    f.item('table-lamp', 497, y, 90, { z: 50, config: { detail: 'terracotta', x: { base: 'vase', shade: 'cone' } } });
  });
  f.item('wall-art', 512.5, 700, 90, { w: 130, h: 60, z: 160, config: { x: { art: 'leaf', n: 2 } } });
  f.item('dresser', 170, 549, 0, { w: 150, config: { front: 'rovere-chiaro' } });
  f.item('mirror', 170, 528.5, 0, { w: 80, h: 80, d: 4, z: 105, config: { x: { shape: 'round' } } });
  f.item('armchair', 97, 890, 225, { color: '#b5714d' });
  f.item('floor-lamp', 36, 962, 0, { config: { x: { base: 'reading' } } });
  f.item('plant', 40, 560, 0, { h: 150, config: { x: { kind: 'kentia' } } });
  f.item('rug', 330, 700, 0, { w: 220, d: 280, color: '#d9ccb8', config: { x: { pattern: 'border' } } });
  f.item('curtain', 21, 760, 270, { w: 190, h: 262 });
  // camera degli ospiti
  f.item('bed', 751, 760, 90, { w: 170, d: 206, config: { head: 'slats', body: 'frassino', duvetTint: '#dfe5e6' } });
  [652, 868].forEach((y) => {
    f.item('nightstand', 836, y, 90, { w: 38, d: 34, config: { body: 'frassino' } });
    f.item('table-lamp', 838, y, 90, { z: 50, h: 38, config: { x: { base: 'ball', shade: 'globe' } } });
  });
  f.item('wardrobe', 556, 760, 270, { w: 180, h: 240, config: { doorStyle: 'shaker', handle: 'knob', detail: 'ottone' } });
  f.item('wall-art', 852.5, 760, 90, { w: 100, h: 50, z: 145, config: { x: { art: 'sun' } } });
  f.item('rug', 700, 760, 0, { w: 190, d: 240, color: '#a9bac3', config: { front: 'tessuto-beige', x: { pattern: 'stripes' } } });
  f.item('plant', 560, 945, 0, { h: 110, config: { x: { kind: 'monstera' } } });
  f.item('curtain', 690, 979, 180, { w: 190, h: 262, config: { x: { sheer: true } } });
  // cameretta
  f.item('bed-single', 1079, 895, 90, { config: { head: 'panel', duvetTint: '#e9c98d' } });
  f.item('desk', 1155, 665, 90, { config: { front: 'rovere-chiaro' } });
  f.item('office-chair', 1085, 665, 270, { color: '#c97b5a', config: { x: { back: 'soft', arms: false, head: false } } });
  f.item('table-lamp', 1168, 625, 90, { z: 75, h: 40, config: { x: { base: 'stem', shade: 'dome' } } });
  f.item('bookcase', 1062, 542, 0, { w: 120, h: 130, config: { modules: cols('1 open1:1.6+drawers1:1', '1 open2', '1 open1:1.6+drawers1:1') } });
  f.item('rug', 1010, 760, 0, { w: 160, d: 160, color: '#e0b58a', config: { x: { shape: 'round', pattern: 'plain' } } });
  f.item('pouf', 975, 740, 0, { color: '#c97b5a' });
  f.item('wall-art', 868, 760, 270, { w: 90, h: 60, z: 130, config: { x: { art: 'shapes' } } });
  f.item('pendant', 1010, 740, 0, { z: 200, w: 55, d: 55, config: { x: { shade: 'paper' } } });
  f.item('curtain', 1030, 979, 180, { w: 190, h: 262, config: { x: { model: 'side' } } });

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
    'Villa con giardino',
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
