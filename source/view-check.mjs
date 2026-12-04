#!/usr/bin/env node
/**
 * Windward viewpoint check. Loads index.html in headless Chrome, takes the eight number-key
 * cameras from the running scene (window.__scene.shots), and for each one:
 *   - ray-tests a 25x13 fan across the 60 degree frame against every tree instance (palm,
 *     broadleaf, canopy) and the height field, and fails the view when a trunk or crown is
 *     within a few metres of the lens, trees fill the middle third, or terrain is at the lens;
 *   - requires the eye to be clearly above or clearly below the water: at least 1.5 m above
 *     (or 1.0 m below) calm sea level, and clear of the swell envelope at that spot by 0.8 m
 *     above or 1.0 m below, so a crest or trough cannot put the lens through the surface.
 * Software-only geometry: it does not render and says nothing about how a view looks.
 *
 * Usage: node source/view-check.mjs [--port 8766] [--json]
 * Exit 0 only when all eight views pass.
 */
import { spawn } from 'child_process';
import { createRequire } from 'module';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import http from 'http';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const portArg = args.indexOf('--port');
const PORT = portArg >= 0 ? Number(args[portArg + 1]) : 8766;
const CPORT = String(9400 + Math.floor(Math.random() * 300));
const WebSocket = (() => {
  for (const base of [join(root, 'package.json'), '/tmp/ww-gate-deps/package.json']) {
    try { return createRequire(base)('ws'); } catch { /* next */ }
  }
  console.error('view-check needs the ws package (npm i --prefix /tmp/ww-gate-deps ws)');
  process.exit(2);
})();
const THRESH = { aboveMsl: 1.5, aboveSwell: 0.8, belowMsl: 1.0, belowSwell: 1.0, minWood: 6, centreWood: 0.12, totalWood: 0.6, minGround: 1.5, groundNear: 0.3 };

const PAGE = `const S = window.__scene, sc = S.scatter, D = sc.data, K = sc.kind;
const woodSet = new Set(S.woody.flat());
const lodTris = new Map();
function lodFor(p) {
  if (lodTris.has(p)) return lodTris.get(p);
  const m = sc.protos[p].lods[Math.min(1, sc.protos[p].lods.length - 1)];
  const P = m.pos, I = m.idx;
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); }
  const o = { P, I, b: [x0, y0, z0, x1, y1, z1] };
  lodTris.set(p, o); return o;
}
const wood = [];
for (let i = 0; i < sc.n; i++) if (woodSet.has(K[i])) wood.push(i);
function rayTri(ox, oy, oz, dx, dy, dz, P, a, b, c) {
  const ax = P[a], ay = P[a + 1], az = P[a + 2];
  const e1x = P[b] - ax, e1y = P[b + 1] - ay, e1z = P[b + 2] - az, e2x = P[c] - ax, e2y = P[c + 1] - ay, e2z = P[c + 2] - az;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-9) return -1;
  const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az;
  const u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) return -1;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) return -1;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t > 0 ? t : -1;
}
let cand = wood;
function woodHit(ex, ey, ez, dx, dy, dz, maxT) {
  let best = maxT, who = -1;
  for (const i of cand) {
    const o = i * 12, x = D[o], y = D[o + 1], z = D[o + 2], rot = D[o + 3], s = D[o + 4], sy = D[o + 5];
    const L = lodFor(K[i]), b = L.b;
    const c = Math.cos(rot), sn = Math.sin(rot);
    // local = unspin(world - pos)/scale ; spinY: x' = x c - z s ; z' = x s + z c  => inverse uses -rot
    const rx = ex - x, ry = ey - y, rz = ez - z;
    const lox = (rx * c + rz * sn) / s, loy = ry / (s * sy), loz = (-rx * sn + rz * c) / s;
    const ldx = (dx * c + dz * sn) / s, ldy = dy / (s * sy), ldz = (-dx * sn + dz * c) / s;
    let t0 = 0, t1 = best;
    const lo = [lox, loy, loz], ld = [ldx, ldy, ldz];
    let ok = true;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(ld[k]) < 1e-9) { if (lo[k] < b[k] || lo[k] > b[k + 3]) { ok = false; break; } }
      else { let a = (b[k] - lo[k]) / ld[k], bb = (b[k + 3] - lo[k]) / ld[k]; if (a > bb) { const t = a; a = bb; bb = t; } if (a > t0) t0 = a; if (bb < t1) t1 = bb; if (t0 > t1) { ok = false; break; } }
    }
    if (!ok) continue;
    const P = L.P, I = L.I;
    for (let q = 0; q < I.length; q += 3) {
      const t = rayTri(lox, loy, loz, ldx, ldy, ldz, P, I[q] * 3, I[q + 1] * 3, I[q + 2] * 3);
      if (t > 0 && t < best) { best = t; who = i; }
    }
  }
  return { t: best, who };
}
function groundHit(ex, ey, ez, dx, dy, dz, maxT) {
  let prev = ey - S.field(ex, ez);
  for (let t = 0.4; t < maxT; t += 0.4) {
    const h = ey + dy * t - S.field(ex + dx * t, ez + dz * t);
    if (h < 0) return t;
  }
  return maxT;
}

const thx = 1.026, thy = 0.577;
function evalPose(p, cols, rows, keepGrid) {
  cand = wood.filter((i) => Math.hypot(D[i * 12] - p.x, D[i * 12 + 2] - p.z) < 62 + sc.protos[K[i]].r * D[i * 12 + 4] * 1.3);
  const cy = Math.cos(p.pitch), fx = Math.sin(p.yaw) * cy, fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * cy;
  const rx = Math.cos(p.yaw), rz = Math.sin(p.yaw);
  const upx = -rz * fy, upy = rz * fx - rx * fz, upz = rx * fy;
  const M = { n: 0, w: 0, wl: 0, wc: 0, wr: 0, near: 0, sky: 0, sea: 0, land: 0, landLow: 0, gnear: 0, minW: 1e9, minG: 1e9, nc: 0, nl: 0, nr: 0, nLow: 0 };
  const grid = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const u = (c / (cols - 1) * 2 - 1) * thx, v = (1 - r / (rows - 1) * 2) * thy;
      let dx = fx + rx * u + upx * v, dy = fy + upy * v, dz = fz + rz * u + upz * v;
      const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      const g = groundHit(p.x, p.y, p.z, dx, dy, dz, 300);
      const w = woodHit(p.x, p.y, p.z, dx, dy, dz, Math.min(g, 70));
      const third = c < cols / 3 ? 0 : c < cols * 2 / 3 ? 1 : 2;
      M.n++; if (third === 0) M.nl++; else if (third === 1) M.nc++; else M.nr++;
      const low = r >= rows / 2; if (low) M.nLow++;
      let ch = ' ';
      if (w.who >= 0) {
        M.w++; if (third === 0) M.wl++; else if (third === 1) M.wc++; else M.wr++;
        M.minW = Math.min(M.minW, w.t); if (w.t < 8) M.near++;
        ch = w.t < 8 ? '#' : w.t < 25 ? 'x' : 'o';
      } else if (g < 300) {
        const hx = p.x + dx * g, hz = p.z + dz * g, h = S.field(hx, hz);
        if (h < -0.05) { M.sea++; ch = '~'; } else { M.land++; if (low) M.landLow++; ch = h > 0.25 ? '.' : ':'; }
        if (g < 3) M.gnear++;
        M.minG = Math.min(M.minG, g);
      } else { M.sky++; ch = ' '; }
      line += ch;
    }
    grid.push(line);
  }
  const o = { x: +p.x.toFixed(1), y: +p.y.toFixed(2), z: +p.z.toFixed(1), yaw: +p.yaw.toFixed(3), pitch: +p.pitch.toFixed(3), fly: !!p.fly,
    bed: +S.field(p.x, p.z).toFixed(2), wood: +(M.w / M.n).toFixed(2), wl: +(M.wl / M.nl).toFixed(2), wc: +(M.wc / M.nc).toFixed(2), wr: +(M.wr / M.nr).toFixed(2),
    minWood: +M.minW.toFixed(1), near: +(M.near / M.n).toFixed(2), sky: +(M.sky / M.n).toFixed(2), sea: +(M.sea / M.n).toFixed(2), land: +(M.land / M.n).toFixed(2),
    landLow: +(M.landLow / Math.max(1, M.nLow)).toFixed(2), minG: +M.minG.toFixed(1), gnear: +(M.gnear / M.n).toFixed(2) };
  if (keepGrid) o.grid = grid;
  return o;
}

const names = S.SPACES.map((s) => s.title);
const T = window.__VC;
const rows = [];
S.shots().forEach((p, i) => {
  const m = evalPose(p, 25, 13, false);
  let lo = 1e9, hi = -1e9;
  for (let t = 0; t < 60; t += 0.5) { const w = S.waveY(p.x, p.z, t); lo = Math.min(lo, w); hi = Math.max(hi, w); }
  const side = p.y >= 0 ? 'above' : 'below';
  const msl = p.y, clear = side === 'above' ? p.y - hi : lo - p.y;
  const fails = [];
  if (side === 'above' && !(msl >= T.aboveMsl && clear >= T.aboveSwell)) fails.push('eye not clear above the water');
  if (side === 'below' && !(-msl >= T.belowMsl && clear >= T.belowSwell)) fails.push('eye not clear below the water');
  if (m.minWood < T.minWood) fails.push('tree within ' + T.minWood + ' m of the lens');
  if (m.wc > T.centreWood) fails.push('trees fill the centre third');
  if (m.wood > T.totalWood) fails.push('trees fill the frame');
  if (m.minG < T.minGround) fails.push('terrain within ' + T.minGround + ' m of the lens');
  if (m.gnear > T.groundNear) fails.push('terrain fills the near frame');
  rows.push({ key: i + 1, name: names[i], fly: !!p.fly, x: m.x, y: m.y, z: m.z, side, swell: [+lo.toFixed(2), +hi.toFixed(2)], clearance: +clear.toFixed(2), bed: m.bed,
    wood: m.wood, woodCentre: m.wc, minWood: m.minWood > 1e8 ? null : m.minWood, minGround: m.minG > 1e8 ? null : m.minG, groundNear: m.gnear, pass: fails.length === 0, fails });
});
return rows;
`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const getJSON = (u) => new Promise((res, rej) => http.get(u, (r) => { let b = ''; r.on('data', (d) => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej));

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const chrome = spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--disable-gpu', '--enable-unsafe-webgpu', '--use-angle=swiftshader', '--window-size=960,540',
  `--remote-debugging-port=${CPORT}`, `--user-data-dir=/tmp/ww-view-check-${process.pid}`, 'about:blank'], { stdio: 'ignore' });
let rows = null, failure = null;
try {
  for (let i = 0; i < 50; i++) { try { await getJSON(`http://127.0.0.1:${CPORT}/json/version`); break; } catch { await sleep(200); } }
  const ver = await getJSON(`http://127.0.0.1:${CPORT}/json/version`);
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.once('open', r); ws.once('error', j); });
  let id = 0; const pending = new Map();
  ws.on('message', (raw) => { const d = JSON.parse(raw.toString()); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } });
  const send = (method, params, sessionId) => new Promise((resolve) => { const m = ++id; pending.set(m, resolve); const p = { id: m, method }; if (params) p.params = params; if (sessionId) p.sessionId = sessionId; ws.send(JSON.stringify(p)); });
  const t = await send('Target.createTarget', { url: 'about:blank' });
  const a = await send('Target.attachToTarget', { targetId: t.result.targetId, flatten: true });
  const s = a.result.sessionId;
  await send('Runtime.enable', {}, s); await send('Page.enable', {}, s);
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html?shot=1&q=low` }, s);
  const ev = async (expression, timeout) => {
    const r = await Promise.race([send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, s), sleep(timeout).then(() => ({ timeout: true }))]);
    if (r.timeout) return { err: 'timeout' };
    const x = r.result;
    if (x && x.exceptionDetails) return { err: (x.exceptionDetails.exception && x.exceptionDetails.exception.description) || x.exceptionDetails.text };
    return { v: x && x.result ? x.result.value : null };
  };
  let up = false;
  for (let i = 0; i < 600 && !up; i++) { const r = await ev('!!(window.__scene && window.__scene.shots().length)', 5000); up = !!r.v; if (!up) await sleep(500); }
  if (!up) throw new Error('scene did not come up');
  const out = await ev(`(async()=>{window.__VC=${JSON.stringify(THRESH)};${PAGE}})()`, 600000);
  if (out.err) throw new Error(out.err);
  rows = out.v;
} catch (e) { failure = e; } finally { chrome.kill('SIGKILL'); server.kill(); }
if (failure) { console.error('view-check error: ' + failure.message); process.exit(2); }
if (args.includes('--json')) console.log(JSON.stringify(rows, null, 1));
else {
  console.log('key  name            side   eye y   swell lo..hi   clear  bed     wood  centre  nearestTree  pass');
  for (const r of rows) {
    console.log(String(r.key).padEnd(4) + r.name.padEnd(16) + r.side.padEnd(7) + String(r.y).padEnd(8) + (r.swell[0] + '..' + r.swell[1]).padEnd(15) + String(r.clearance).padEnd(7) +
      String(r.bed).padEnd(8) + String(r.wood).padEnd(6) + String(r.woodCentre).padEnd(8) + String(r.minWood === null ? '-' : r.minWood).padEnd(13) + (r.pass ? 'ok' : 'FAIL ' + r.fails.join('; ')));
  }
}
const bad = rows.filter((r) => !r.pass).length;
console.log(bad ? `${bad} of ${rows.length} views fail` : `all ${rows.length} views pass`);
process.exit(bad ? 1 : 0);
