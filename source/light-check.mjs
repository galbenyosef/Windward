#!/usr/bin/env node
/**
 * Lighting check. Not part of the page, and not a picture.
 *
 * The underwater ceiling used dot(I, -N). From below that cosine is ≤ 0, so
 * Snell's window transmitted nothing at every upward angle. The exit path now
 * uses the upward cosine and the unpolarized dielectric Fresnel for n = 1.333.
 *
 * Also records two measurements that were not shipped:
 *   open-sea waterFresnel vs the same dielectric (the horizon band would move)
 *   sunUnder's 0.75 vs 1/1.333 (already within 0.02°)
 *
 * SwiftShader is not involved. This does not sign off a look.
 *
 * Usage: node source/light-check.mjs
 */
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shaderSrc = readFileSync(join(root, 'source/shaders.js'), 'utf8');

let failed = 0;
function fail(msg) {
  failed++;
  console.error('FAIL', msg);
}
function ok(msg) { console.log('OK  ', msg); }
function assert(cond, msg) { if (cond) ok(msg); else fail(msg); }

const N_WATER = 1.333;

function clamp01(x) { return Math.min(1, Math.max(0, x)); }
function pow5(x) {
  const c = clamp01(x);
  const c2 = c * c;
  return c2 * c2 * c;
}
function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// eta = n_incident / n_transmitted. Must match fresnelDielectric in shaders.js.
function fresnelEta(cosI, eta) {
  const c = clamp01(cosI);
  const sin2T = eta * eta * (1 - c * c);
  if (sin2T >= 1) return 1;
  const cosT = Math.sqrt(1 - sin2T);
  const rs = (eta * c - cosT) / (eta * c + cosT);
  const rp = (c - eta * cosT) / (c + eta * cosT);
  return 0.5 * (rs * rs + rp * rp);
}

// Independent form, n1 and n2 written out, so the eta form is not checked against itself.
function fresnelN(cosI, n1, n2) {
  const c = clamp01(cosI);
  const sin2T = (n1 / n2) * (n1 / n2) * (1 - c * c);
  if (sin2T >= 1) return 1;
  const cosT = Math.sqrt(1 - sin2T);
  const rs = (n1 * c - n2 * cosT) / (n1 * c + n2 * cosT);
  const rp = (n2 * c - n1 * cosT) / (n2 * c + n1 * cosT);
  return 0.5 * (rs * rs + rp * rp);
}

// The ceiling before this batch. ci = sat(dot(I, -N)) = sat(-cosUp).
function oldWindow(cosUp) {
  const ci = clamp01(-cosUp);
  const kWin = 1 - 1.769 * (1 - ci * ci);
  const win = smoothstep(-0.04, 0.34, kWin);
  return win;
}

function waterFresnel(ndv, rough) {
  const f0 = 0.02;
  const grazing = Math.max(1 - rough * 1.05, f0);
  const schlick = f0 + (grazing - f0) * pow5(1 - ndv);
  return schlick * 0.82 * (1 - smoothstep(0.12, 0.78, 1 - ndv)) + schlick * smoothstep(0.12, 0.78, 1 - ndv);
}

// WGSL refract. n faces the incident side.
function refract(i, n, eta) {
  const cosi = n[0] * i[0] + n[1] * i[1] + n[2] * i[2];
  const k = 1 - eta * eta * (1 - cosi * cosi);
  if (k < 0) return [0, 0, 0];
  const scale = eta * cosi + Math.sqrt(k);
  return [eta * i[0] - scale * n[0], eta * i[1] - scale * n[1], eta * i[2] - scale * n[2]];
}

assert(shaderSrc.includes('fn fresnelDielectric(cosI: f32, eta: f32)'), 'fresnelDielectric is in the shader');
assert(shaderSrc.includes('eta * eta * (1.0 - c * c)'), 'Fresnel uses eta squared, not 1.769, on the exit');
assert(shaderSrc.includes('return 0.5 * (rs * rs + rp * rp);'), 'Fresnel is the unpolarized sum');
assert(shaderSrc.includes('let cosUp = dot(I, N);'), 'exit cosine is against the upward normal');
assert(shaderSrc.includes('fr = fresnelDielectric(cosUp, 1.333);'), 'exit reflectance uses n = 1.333');
assert(shaderSrc.includes('win = 1.0 - fr;'), 'exit transmission is 1 - R');
assert(shaderSrc.includes('let rr = refract(I, -N, 1.333);'), 'exit ray uses the downward incident normal');
assert(!shaderSrc.includes('dot(I, -N)'), 'the inverted cosine is gone');
assert(shaderSrc.includes('1.0 - 1.769 * (1.0 - ci * ci)'), 'the downward waterline branch is unchanged');
assert(shaderSrc.includes('return mix(schlick * 0.82, schlick, smoothstep(0.12, 0.78, 1.0 - ndv));'), 'open-sea waterFresnel is unchanged');
assert(shaderSrc.includes('F.sunDir.xz * 0.75'), 'sunUnder keeps 0.75');

let maxEtaGap = 0;
for (const cos of [1, 0.95, 0.85, 0.75, 0.7, 0.67, 0.6613, 0.66, 0.5, 0.2, 0.02]) {
  maxEtaGap = Math.max(maxEtaGap, Math.abs(fresnelEta(cos, N_WATER) - fresnelN(cos, N_WATER, 1)));
}
assert(maxEtaGap < 1e-12, `eta form matches the n1/n2 form (${maxEtaGap.toExponential(1)})`);

const r0 = ((N_WATER - 1) / (N_WATER + 1)) ** 2;
assert(Math.abs(fresnelN(1, N_WATER, 1) - r0) < 1e-12, `normal reflectance is ${r0.toFixed(5)}`);

const cosCrit = Math.sqrt(1 - 1 / (N_WATER * N_WATER));
assert(Math.abs(cosCrit - 0.6612) < 5e-4, `critical cosine is ${cosCrit.toFixed(4)} (48.6°)`);
assert(fresnelN(cosCrit, N_WATER, 1) === 1, 'reflectance is 1 at the critical cosine');
assert(fresnelN(0.5, N_WATER, 1) === 1, 'reflectance is 1 past the critical angle');

const upward = [1, 0.95, 0.85, 0.75, 0.7];
let maxOld = 0;
for (const cos of upward) {
  const told = oldWindow(cos);
  const tNew = 1 - fresnelN(cos, N_WATER, 1);
  maxOld = Math.max(maxOld, told);
  // 0.70 is near the critical cosine (0.661), so reflectance has already climbed.
  const floor = cos >= 0.75 ? 0.9 : 0.8;
  assert(tNew > floor, `transmission at cos ${cos.toFixed(2)} is ${tNew.toFixed(3)} (was ${told.toFixed(3)})`);
}
assert(maxOld === 0, 'the old window transmitted 0 on every upward view');
const tZenith = 1 - fresnelN(1, N_WATER, 1);
assert(Math.abs(tZenith - (1 - r0)) < 1e-12, `zenith transmission is ${(tZenith * 100).toFixed(2)}%`);

// 30° inside the water must leave at asin(n * sin 30°).
{
  const th = Math.PI / 6;
  const I = [Math.sin(th), Math.cos(th), 0];
  const rr = refract(I, [0, -1, 0], N_WATER);
  const len = Math.hypot(rr[0], rr[1], rr[2]);
  const sinT = Math.abs(rr[0] / len);
  const sinExpect = Math.sin(th) * N_WATER;
  assert(Math.abs(sinT - sinExpect) < 1e-6, `exit sine ${sinT.toFixed(5)} matches n sin i (${sinExpect.toFixed(5)})`);
  assert(rr[1] > 0, 'the exit ray still climbs');
}

// Open-sea curve, measured and left. Exact dielectric at ndv 0.20 is lower;
// shipping that would retune the horizon mirror. The 0.82 term is already
// faded there, and it only moves steep reflectance by a few thousandths.
{
  const atHorizon = waterFresnel(0.2, 0.02);
  const exactH = fresnelN(0.2, 1, N_WATER);
  const atNadir = waterFresnel(1, 0.02);
  const exactN = fresnelN(1, 1, N_WATER);
  assert(Math.abs(atHorizon - 0.3342) < 0.001, `open-sea Fresnel at ndv 0.20 stays ${atHorizon.toFixed(4)}`);
  console.log('OK   left open-sea Fresnel: ndv 0.20 is ' + atHorizon.toFixed(4) + ', exact would be ' + exactH.toFixed(4));
  console.log('OK   left open-sea Fresnel: ndv 1.00 is ' + atNadir.toFixed(4) + ', exact would be ' + exactN.toFixed(4));
}

{
  let worst = 0;
  for (const sy of [1, 0.7, 0.5, 0.3, 0.15, 0.08]) {
    const sx = Math.sqrt(Math.max(0, 1 - sy * sy));
    const h1 = sx * 0.75;
    const y1 = Math.sqrt(Math.max(0, 1 - h1 * h1));
    const h2 = sx / N_WATER;
    const y2 = Math.sqrt(Math.max(0, 1 - h2 * h2));
    const a1 = Math.atan2(h1, y1);
    const a2 = Math.atan2(h2, y2);
    worst = Math.max(worst, Math.abs(a1 - a2) * 180 / Math.PI);
  }
  assert(worst < 0.05, `sunUnder 0.75 is within ${worst.toFixed(3)}° of 1/1.333`);
}

if (failed) {
  console.error(`${failed} light-check assertion(s) failed`);
  process.exit(1);
}
console.log('light-check passed — underwater window matches dielectric Fresnel');
