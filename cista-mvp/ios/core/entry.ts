(globalThis as any).structuredClone ??= (v: unknown) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
/** Il motore di CiSta senza interfaccia: gira in JavaScriptCore, senza DOM né WebGL. */
import { newItem, FURNITURE } from '../../src/model/furniture';
import { buildShapeRoom } from '../../src/data/templates';
import { placeItem } from '../../src/model/placing';
import { dragTo, collisions } from '../../src/model/edit';
import { extendRun, linked } from '../../src/model/runs';
import { MODULES, modulePatch } from '../../src/model/modules';
import { genericModel } from '../../src/model3d/generic';
import { buildPieces } from '../../src/model3d/build';
import * as T from '../../src/model3d/three';
(globalThis as any).core = { newItem, FURNITURE, buildShapeRoom, placeItem, dragTo, collisions, extendRun, linked, MODULES, modulePatch, genericModel, buildPieces, T };
