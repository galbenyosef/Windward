#!/usr/bin/env node
/**
 * Frame-rate scaler. Not part of the page, and not a GPU timing.
 *
 * The live loop used to shed the cloud pass before any second was measured.
 * wwScaleCreate starts at full scale and pace 0. A slow second moves pace
 * or pixels, never both. A pixel cut that fails to lift a rate already at
 * 30 is undone and locked. These are the existing thresholds, not a claim
 * that 33 fps was measured on a discrete GPU.
 *
 * Usage: node source/scale-check.mjs
 */
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import vm from 'vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'source/scale.js'), 'utf8');
const ctx = { Math };
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: 'scale.js' });
const { wwScaleCreate, wwScaleStep } = ctx;

let failed = 0;
function fail(msg) { failed++; console.error('FAIL', msg); }
function ok(msg) { console.log('OK  ', msg); }
function assert(cond, msg) { if (cond) ok(msg); else fail(msg); }
function near(a, b) { return Math.abs(a - b) < 1e-9; }

const fresh = wwScaleCreate();
assert(fresh.scale === 1 && fresh.pace === 0 && fresh.lock === 0 && fresh.ceil === 1, 'starts at full picture');

{
  const s = wwScaleCreate();
  for (let i = 0; i < 8; i++) wwScaleStep(s, 60, i * 1000);
  assert(s.scale === 1 && s.pace === 0 && s.resize === 0 && s.lock === 0, '60 fps keeps every pass and every pixel');
}

{
  const s = wwScaleCreate();
  wwScaleStep(s, 22, 1000);
  assert(s.reason === 'pace-down' && s.pace === 1 && s.resize === 0 && s.scale === 1, 'first slow second sheds a pass, not pixels');
  wwScaleStep(s, 22, 2000);
  wwScaleStep(s, 22, 3000);
  assert(s.pace === 3 && s.scale === 1, 'pace stops at 3 before pixels move');
  wwScaleStep(s, 22, 4000);
  const expect = Math.max(0.5, 0.75);
  assert(s.reason === 'scale-down' && s.resize === 1 && near(s.scale, expect) && s.pace === 3, 'pixels drop only once pace is full');
}

{
  const s = wwScaleCreate();
  s.pace = 3;
  wwScaleStep(s, 25, 1000);
  const cut = s.scale;
  assert(near(cut, 0.75) && s.prev === 25, '25 fps cuts by 0.75 and remembers the rate');
  wwScaleStep(s, 31, 2000);
  assert(s.reason === 'scale-down' && s.prev === 31, '31 fps is not a failed cut, so it may cut again');
  const mid = s.scale;
  wwScaleStep(s, 32, 3000);
  assert(s.reason === 'scale-undo' && s.lock === 1 && near(s.scale, cut) && s.resize === 1, 'a cut that stays under +4% at >=30 is undone and locked');
  assert(near(mid, cut * 0.86), 'the undone cut was the 0.86 step');
  wwScaleStep(s, 20, 4000);
  assert(s.scale === cut && s.lock === 1 && s.reason !== 'scale-down', 'a lock blocks further pixel cuts');
}

{
  const s = wwScaleCreate();
  s.scale = 0.75;
  let rose = 0;
  for (let i = 1; i <= 4; i++) {
    wwScaleStep(s, 50, i * 1000);
    if (s.reason === 'scale-up') rose = i;
  }
  const climbed = Math.min(1, 0.75 / 0.86);
  assert(rose === 4 && s.resize === 1 && near(s.scale, climbed) && s.upAt === 4000, 'four fast seconds climb one pixel step');
  wwScaleStep(s, 30, 5000);
  assert(s.reason === 'scale-down' && near(s.ceil, s.scale), 'a cut within 6 s of a rise becomes the ceiling');
  const capped = s.ceil;
  s.pace = 0;
  s.good = 0;
  for (let i = 0; i < 4; i++) wwScaleStep(s, 50, 20000 + i * 1000);
  assert(s.scale <= capped + 1e-9 && s.reason !== 'scale-up', 'a later climb does not pass the ceiling');
}

{
  const s = wwScaleCreate();
  s.pace = 2;
  wwScaleStep(s, 50, 1000);
  assert(s.reason === 'pace-up' && s.pace === 1 && s.undoPace === 2 && s.resize === 0, 'a fast second gives one pass back as a trial');
  wwScaleStep(s, 20, 2000);
  assert(s.reason === 'pace-restore' && s.pace === 2 && s.floor === 2, 'a trial that falls under 32 is put back and floored');
  wwScaleStep(s, 50, 3000);
  assert(s.pace === 2 && s.reason === '', 'the floor holds the pass while the rate is only 50');
  wwScaleStep(s, 60, 4000);
  assert(s.floor === 0 && s.reason === 'pace-up' && s.pace === 1, '60 fps clears the floor and gives the pass back');
}

{
  const s = wwScaleCreate();
  for (let i = 0; i < 6; i++) wwScaleStep(s, 16, 1000 + i * 1000);
  assert(s.scale >= 0.5 - 1e-9, 'pixels do not go under half');
  assert(s.pace === 3, 'pace does not go past 3');
}

{
  const s = wwScaleCreate();
  wwScaleStep(s, NaN, 0);
  wwScaleStep(s, 0, 0);
  assert(s.scale === 1 && s.pace === 0 && s.reason === 'skip', 'a bad window does not move the picture');
}

assert(failed === 0, failed ? failed + ' failed' : 'scale-check passed');
process.exit(failed ? 1 : 0);
