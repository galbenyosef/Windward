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
