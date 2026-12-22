// node ios/core/check.cjs: il motore funziona con il solo linguaggio JavaScript, senza niente del browser?
const vm = require('vm');
const fs = require('fs');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(__dirname + '/dist/core.js', 'utf8'), ctx);
const r = JSON.parse(vm.runInContext(`(() => {
  const K = core;
  const mk = (id) => { const m = K.MODULES.find((x) => x.id === id); return { ...K.newItem(m.type, 0, 0), ...K.modulePatch(m) }; };
  let p = { ...K.buildShapeRoom('Cucina', 'gres', 'rect', 420, 360), openings: [] };
  p = K.placeItem(p, mk('k-corner'), p.rooms[0], null);
  let id = p.items[0].id;
  for (const m of ['k-sink', 'k-washer', 'k-hob']) { const e = K.extendRun(p, id, 'r', mk(m)); if (e.ok) { p = e.p; id = e.id; } }
  const failed = [];
  for (const f of K.FURNITURE) try {
    const m = K.genericModel(K.newItem(f.type, 0, 0));
    if (!K.buildPieces(m.spec, m.dims).every((q) => K.T.geometryFor(q).attributes.position.count > 0)) failed.push(f.type);
  } catch (e) { failed.push(f.type + ': ' + e.message); }
  return JSON.stringify({ moduli: p.items.length, urti: K.collisions(p).size, mobili: K.FURNITURE.length, failed });
})()`, ctx));
console.log(r);
process.exit(r.moduli === 4 && !r.urti && !r.failed.length ? 0 : 1);
