// Shared procedural wildlife helpers: steering, angle wrapping, frustum culling,
// instanced draw-bucket packing, and data-driven species registration.
// Kept intentionally narrow so birds, insects, and marine life retain their own
// distinct state machines while sharing common math and GPU draw collection.

const WW_TAU = Math.PI * 2;

// Wrap angle delta into [-PI, PI] in O(1) without risking infinite loops on NaN/huge angles.
function wwWrapAngle(a) {
  if (!Number.isFinite(a)) return 0;
  return a - Math.round(a / WW_TAU) * WW_TAU;
}

// Smooth 3D arrival steering with acceleration clamp, exponential drag, and optional banking.
// `opt` should be a static species-family config object to avoid per-frame allocations.
function wwSteer3D(a, tx, ty, tz, vmax, acc, dt, opt) {
  const dx = tx - a.x, dy = ty - a.y, dz = tz - a.z;
  const d = Math.hypot(dx, dy, dz) || 1e-6;
  const slope = d < opt.slowDist ? opt.slowSlope : opt.fastSlope;
  const sp = Math.min(vmax, d * slope);
  const ax = dx / d * sp - a.vx;
  const ay = dy / d * sp - a.vy;
  const az = dz / d * sp - a.vz;
  const al = Math.hypot(ax, ay, az) || 1e-6;
  const k = Math.min(1, acc * dt / al);
  a.vx += ax * k; a.vy += ay * k; a.vz += az * k;
  const drag = Math.exp(-dt * (d < opt.dragNearDist ? opt.dragNear : opt.dragFar));
  a.vx *= drag; a.vy *= drag; a.vz *= drag;
  a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
  const h = Math.hypot(a.vx, a.vz);
  if (h > opt.minHoriz) {
    const turn = wwWrapAngle(Math.atan2(a.vz, a.vx) - a.yaw);
    a.yaw += turn * Math.min(1, dt * opt.yawRate);
    a.roll = Math.max(-opt.rollMax, Math.min(opt.rollMax, a.roll * opt.rollKeep + turn * opt.rollGain));
    a.pitch = Math.atan2(a.vy, h + opt.pitchBias) * opt.pitchGain;
  }
  return d;
}

// Clip-space frustum containment test with bounding margin.
function wwInFrustum(vp, x, y, z, pad, nearPad) {
  const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (cw < -(nearPad == null ? pad : nearPad)) return false;
  const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
  if (Math.abs(cx) > cw + pad) return false;
  const cv = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
  return Math.abs(cv) <= cw + pad;
}

// Prefix-sum slot counts into `starts` and emit flat instanced draw tuples into `draws`.
// Tuple layout: [firstIndex, indexCount, baseVertex, firstInstance, instanceCount].
function wwBuildDraws(counts, starts, ranges, draws, nSlots) {
  const n = nSlots == null ? counts.length : nSlots;
  let run = 0;
  draws.length = 0;
  for (let k = 0; k < n; k++) {
    starts[k] = run;
    const c = counts[k];
    if (c) {
      const g = ranges[k];
      draws.push(g.first, g.count, g.base, run, c);
      run += c;
    }
  }
  draws.end = run;
  return draws;
}

// Data-driven species catalog append helper (used by extension/species packs).
function wwRegisterSpecies(catalog, entries) {
  if (!Array.isArray(catalog) || !Array.isArray(entries)) return 0;
  let added = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (!e || typeof e !== 'object') continue;
    catalog.push(e);
    added++;
  }
  return added;
}

// Distance simulation band. 0 = full, 1 = cheap (no neighbour scan, or a 3-frame stride),
// 2 = group carry. Non-finite distances match the fish ternary: they fall through to band 2.
function wwSimBand(dist, near, mid) {
  if (!(dist < mid)) return 2;
  if (!(dist < near)) return 1;
  return 0;
}

// dt multiplier. Band 0 steps every frame. Band 1 steps when (frame + id) % 3 === 0, at 3× dt,
// which is the fish-school stride. Band 2 returns 0 so the caller carries the group instead.
function wwSimScale(frame, id, band) {
  if (!(band > 0)) return 1;
  if (band >= 2) return 0;
  return ((frame + (id | 0)) % 3) === 0 ? 3 : 0;
}

// Separation, alignment, cohesion, then a pull toward the group centre.
// `opt` is a reused species-family object. `skipNeighbors` keeps the centre pull and drops the
// O(n) scan, which is the mid-distance bird band. Returns how many neighbours were averaged.
let wwFlockIters = 0, wwFlockCalls = 0, wwFlockSkips = 0, wwFlockPotential = 0;
function wwFlockStats(reset) {
  if (reset) { wwFlockIters = 0; wwFlockCalls = 0; wwFlockSkips = 0; wwFlockPotential = 0; }
  return { iters: wwFlockIters, calls: wwFlockCalls, skips: wwFlockSkips, potential: wwFlockPotential };
}
function wwFlockStep(a, mates, lo, hi, group, dt, opt) {
  wwFlockCalls++;
  wwFlockPotential += (hi - lo);
  let sx = 0, sy = 0, sz = 0, ax = 0, az = 0, cx = 0, cy = 0, cz = 0, n = 0;
  if (!opt.skipNeighbors) {
    const sep = opt.sep, sep2 = sep * sep;
    for (let i = lo; i < hi; i++) {
      wwFlockIters++;
      const o = mates[i];
      if (!o.on || o.fk !== group || o === a) continue;
      const dx = a.x - o.x, dy = a.y - o.y, dz = a.z - o.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < sep2 && d2 > 1e-6) {
        const d = Math.sqrt(d2), k = (1 - d / sep) / d;
        sx += dx * k; sy += dy * k; sz += dz * k;
      }
      ax += o.vx; az += o.vz; cx += o.x; cy += o.y; cz += o.z; n++;
    }
    if (n) {
      const inv = 1 / n;
      ax *= inv; az *= inv; cx *= inv; cy *= inv; cz *= inv;
      a.vx += (ax - a.vx) * opt.ali * dt * 2;
      a.vz += (az - a.vz) * opt.ali * dt * 2;
      a.vx += (cx - a.x) * opt.coh * dt * 0.35;
      a.vy += (cy - a.y) * opt.coh * dt * 0.25;
      a.vz += (cz - a.z) * opt.coh * dt * 0.35;
    }
    a.vx += sx * opt.sepGain * dt; a.vy += sy * opt.sepUp * dt; a.vz += sz * opt.sepGain * dt;
  } else wwFlockSkips++;
  a.vx += (group.cx - a.x) * opt.centerH * dt;
  a.vz += (group.cz - a.z) * opt.centerH * dt;
  a.vy += (group.cy - a.y) * opt.centerV * dt;
  return n;
}

// How hard weather should push a flyer down, 0..1. `rain` is envSim.rain (env.v[1]),
// `gust` is m/s from envSimWindAt. Sea habitat ignores gust and only eases in heavy rain.
// Other habitats shelter from either. Callers should pass shared env-sim values.
function wwWeatherDrop(rain, gust, habitat) {
  const r = Number.isFinite(rain) && rain > 0 ? rain : 0;
  const g = Number.isFinite(gust) && gust > 0 ? gust : 0;
  if (habitat === 'sea') return r > 0.85 ? Math.min(0.35, (r - 0.85) * 0.9) : 0;
  let drop = 0;
  if (r > 0.3) drop = Math.min(1, (r - 0.3) / 0.7);
  if (g > 8) drop = Math.max(drop, Math.min(1, (g - 8) / 7));
  return drop;
}
