#!/usr/bin/env node
// Living-world env-sim read hooks. Locks the named surface over env.js so audio,
// wildlife, and future ecology share one weather/wind/TOD/humidity — not a second climate.
// Not a picture and not a discrete-GPU sign-off.
import { readFileSync } from 'fs';
import vm from 'vm';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const ctx = { Math, Number, console };
vm.createContext(ctx);
vm.runInContext(read('source/env.js') + '\nglobalThis.env = env; globalThis.envWindAt = envWindAt;\n', ctx);
vm.runInContext(read('source/env-sim.js') + '\nglobalThis.envSim = envSim; globalThis.envSimHooks = envSimHooks; globalThis.envSimWindAt = envSimWindAt; globalThis.envSimCapture = envSimCapture; globalThis.envSimTempC = envSimTempC;\n', ctx);

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log('ok  ' + name);
  else {
    failed++;
    console.error('FAIL ' + name + (detail ? ' — ' + detail : ''));
  }
}

const env = ctx.env;
const sim = ctx.envSimHooks();

check('schemaVersion is 1', sim.schemaVersion === 1);
check('hooks return the shared object', ctx.envSimHooks() === ctx.envSim);

env.hour = 15.8;
env.wx = 'clear';
env.cover = 0.08;
env.v[1] = 0.42;
env.mist = 0.1;
env.humid = 0.55;
env.wet = 0.2;
env.dew = 0.05;
env.haze = 0.3;
env.wx0 = 0.6;
env.wz0 = -0.8;
env.speed = 7.5;
env.gust = 0.7;
env.sea = 1.15;
env.night = 0.1;
env.expo = 0.9;
env.gnd = 0.85;
env.sun = [0.2, 0.55, 0.1];

check('rain mirrors env.v[1]', sim.rain === 0.42);
check('humid mirrors env.humid', sim.humid === 0.55);
check('hour mirrors env.hour', sim.hour === 15.8);
check('windX/Z mirror trades', sim.windX === 0.6 && sim.windZ === -0.8);
check('sea mirrors env.sea', sim.sea === 1.15);
check('cover mirrors env.cover', sim.cover === 0.08);
check('wx mirrors env.wx', sim.wx === 'clear');

const t = ctx.envSimTempC();
check('tempC is finite tropical', Number.isFinite(t) && t > 15 && t < 40, 't=' + t);

env.v[1] = 1;
env.night = 1;
env.sun = [0, -0.2, 0];
const cold = ctx.envSimTempC();
check('storm night is cooler than clear afternoon', cold < t, cold + ' vs ' + t);

env.wx0 = 1; env.wz0 = 0; env.speed = 6; env.gust = 0.5;
env.gustOff[0] = 0; env.gustOff[1] = 0;
const a = ctx.envSimWindAt(12.5, -4);
const b = ctx.envWindAt(12.5, -4);
check('envSimWindAt matches envWindAt', Math.abs(a - b) < 1e-12, a + ' vs ' + b);

const snap = ctx.envSimCapture();
check('capture rain matches live hook', snap.rain === sim.rain);
check('capture tempC matches', Math.abs(snap.tempC - sim.tempC) < 1e-12);
const reused = ctx.envSimCapture(snap);
check('capture reuses out object', reused === snap);

const appSrc = read('source/app.js');
const birdsSrc = read('source/birds.js');
const buildSrc = read('source/build.mjs');
check('build manifests env-sim.js', buildSrc.includes("'env-sim.js'"));
check('app audio reads envSimHooks', appSrc.includes('envSimHooks()'));
check('app wind uses envSimWindAt', appSrc.includes('envSimWindAt(camX, camZ)'));
check('birds flocks read envSimHooks', birdsSrc.includes('envSimHooks()'));
check('birds wind uses envSimWindAt', birdsSrc.includes('envSimWindAt(f.cx, f.cz)'));
check('no parallel WEATHER table in env-sim', !read('source/env-sim.js').includes('const WEATHER'));

if (failed) {
  console.error('env-sim-check FAIL ' + failed);
  process.exit(1);
}
console.log('env-sim-check passed');
