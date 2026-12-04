#!/usr/bin/env node
// Node unit checks for shared procedural wildlife helpers (no GPU required).
// Run: node source/wildlife-check.mjs
import { readFileSync } from 'fs';
import vm from 'vm';

const ctx = { Math, Number, Array, Int32Array, Float32Array, console };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('./wildlife-core.js', import.meta.url), 'utf8'), ctx);

let failed = 0;
function check(name, cond, detail) {
  if (cond) {
    console.log('ok  ' + name);
  } else {
    failed++;
    console.error('FAIL ' + name + (detail ? ' — ' + detail : ''));
  }
}

const { wwWrapAngle, wwSteer3D, wwInFrustum, wwBuildDraws, wwRegisterSpecies } = ctx;

// 1. Angle wrapping
check('wrap 0', Math.abs(wwWrapAngle(0)) < 1e-12);
check('wrap +3*PI -> ~PI or -PI', Math.abs(Math.abs(wwWrapAngle(3 * Math.PI)) - Math.PI) < 1e-6);
check('wrap +2.5*PI -> +0.5*PI', Math.abs(wwWrapAngle(2.5 * Math.PI) - Math.PI * 0.5) < 1e-6);
check('wrap -2.5*PI -> -0.5*PI', Math.abs(wwWrapAngle(-2.5 * Math.PI) + Math.PI * 0.5) < 1e-6);
check('wrap NaN -> 0 (no hang)', wwWrapAngle(NaN) === 0);
check('wrap Infinity -> 0 (no hang)', wwWrapAngle(Infinity) === 0);

// 2. 3D steering convergence & finite banking
const opt = {
  slowDist: 0.8, slowSlope: 3.2, fastSlope: 5.5,
  dragNearDist: 0.35, dragNear: 3.5, dragFar: 0.8,
  minHoriz: 0.12, yawRate: 8, rollKeep: 0.85, rollGain: 1.2, rollMax: 0.65,
  pitchBias: 0.45, pitchGain: 0.55,
};
const agent = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0 };
let d0 = wwSteer3D(agent, 10, 2, 5, 6, 12, 0.05, opt);
let dLast = d0;
for (let i = 0; i < 60; i++) dLast = wwSteer3D(agent, 10, 2, 5, 6, 12, 0.05, opt);
check('steer moves toward target', dLast < d0 * 0.2, `d0=${d0.toFixed(2)} dLast=${dLast.toFixed(2)}`);
check('steer roll clamped', Math.abs(agent.roll) <= opt.rollMax + 1e-9);
check('steer state finite', Number.isFinite(agent.x) && Number.isFinite(agent.yaw) && Number.isFinite(agent.pitch));

// 3. Frustum culling (identity clip matrix: x,y in [-1,1], w=1)
const idVP = new Float32Array([
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1,
]);
check('frustum inside origin', wwInFrustum(idVP, 0, 0, 0, 0.1, 0.1) === true);
check('frustum outside x', wwInFrustum(idVP, 1.5, 0, 0, 0.1, 0.1) === false);
check('frustum edge margin includes', wwInFrustum(idVP, 1.05, 0, 0, 0.1, 0.1) === true);
const behindVP = new Float32Array([
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, -1,
  0, 0, 0, 0,
]);
check('frustum behind camera rejected', wwInFrustum(behindVP, 0, 0, 2, 0.2, 0.1) === false);

// 4. Instanced draw bucket builder
const counts = new Int32Array([0, 3, 0, 2]);
const starts = new Int32Array(4);
const ranges = [
  { first: 0, count: 12, base: 0 },
  { first: 12, count: 24, base: 10 },
  { first: 36, count: 18, base: 20 },
  { first: 54, count: 30, base: 30 },
];
const draws = [];
wwBuildDraws(counts, starts, ranges, draws, 4);
check('draws total end', draws.end === 5);
check('draws tuple count', draws.length === 10);
check('draws first tuple', draws[0] === 12 && draws[1] === 24 && draws[2] === 10 && draws[3] === 0 && draws[4] === 3);
check('draws second tuple', draws[5] === 54 && draws[6] === 30 && draws[7] === 30 && draws[8] === 3 && draws[9] === 2);
check('starts prefix sums', starts[0] === 0 && starts[1] === 0 && starts[2] === 3 && starts[3] === 3);

// 5. Species registration
const cat = [{ id: 'a' }];
const added = wwRegisterSpecies(cat, [{ id: 'b' }, null, { id: 'c' }]);
check('register species valid count', added === 2 && cat.length === 3 && cat[2].id === 'c');
check('register species ignores non-array', wwRegisterSpecies(cat, null) === 0);

if (failed) {
  console.error(`wildlife-check: ${failed} failed`);
  process.exit(1);
}
console.log('wildlife-check passed');
