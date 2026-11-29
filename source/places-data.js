// Places strip copy and the seven number-key cameras. Eval'd from app.js (direct) so
// WEATHER, lookYP, fieldSample and downhillYaw are in scope. var so the names land there.
// Keys 1–7 snap to nShots. Shift+1–6 still uses PLACES.
var wxRow = (id) => WEATHER[id].slice(1);
var PLACES = [
  { title: 'Palm Beach', line: 'White sand, leaning palms and the wash running up the shore', swatch: 'linear-gradient(#bfe0ea, #37a9a0 48%, #efe3c4 52%)' },
  { title: 'Cliff Overlook', line: 'High on the bluff, with the cove and its shallows below', swatch: 'linear-gradient(#c9d8e2, #4f9f9c 46%, #2f5a3c 78%)' },
  { title: 'Island From Above', line: 'The whole island, ringed by reef and turquoise water', swatch: 'radial-gradient(circle at 50% 55%, #2f6b3a 0 22%, #e4d6ae 23% 30%, #46bfae 31% 56%, #1d6a94)' },
  { title: 'Lagoon Shallows', line: 'Knee-deep in clear water, with palms along the lagoon shore', swatch: 'linear-gradient(#d3ecee, #58c6b6 50%, #cfe3c4)' },
  { title: 'Offshore', line: 'Out on the swell, the island standing across the water', swatch: 'linear-gradient(#b7cbe4 40%, #2c7a50 41% 47%, #1d6f98 48%, #0f4a70)' },
  { title: 'Coral Garden', line: 'Under the surface, beside a coral head and its school', swatch: 'linear-gradient(#2a8fa2, #1f6f86 55%, #e8b7b0)' }
];
var SPACES = [
  { title: 'Golden Paradise', line: 'Along the sand. The wash runs to a high horizon.', swatch: 'linear-gradient(#f6d7a2, #e08a3c 48%, #efe3c4)', hour: ENV_OPEN, wx: 'clear', v: wxRow('clear'), wet: 0, dur: 3.2, spot: 0 },
  { title: 'Tropical Morning', line: 'From the bank. The lagoon is a field, the far shore a band.', swatch: 'linear-gradient(#f7e7c1, #7ec8c3 52%, #d7ead0)', hour: 8, wx: 'clouds', v: [0.14, 0, 0.38, 0.74, 2.8, 0.18, 0.24, 0.06, 0.3, 0.18], wet: 0.22, dur: 3.0, spot: 3 },
  { title: 'Blue Paradise', line: 'The lens on the water, looking down the near shore.', swatch: 'linear-gradient(#9fd4f2, #1f7eb8 46%, #3ec6b0)', hour: 12, wx: 'clear', v: wxRow('clear'), wet: 0, dur: 2.6, spot: 3 },
  { title: 'Cloud Kingdom', line: 'The whole island, a shape in the sea.', swatch: 'linear-gradient(#f4f7fb, #8aa4c4 42%, #4d6d58)', hour: ENV_H0, wx: 'clouds', v: [0.55, 0, 0, 0.5, 6.5, 0.55, 0.7, 0.4, 1.05, 0.35], wet: 0, dur: 3.6, spot: 2 },
  { title: 'Sunset Dream', line: 'Open sky. The coast is only a mark on a low horizon.', swatch: 'linear-gradient(#f3a07a, #c45b78 44%, #2a3d6b)', hour: 18.02, wx: 'after', v: wxRow('after'), wet: 0.85, dur: 3.4, spot: 4 },
  { title: 'Tropical Storm', line: 'Down the bluff. The cove fills the frame.', swatch: 'linear-gradient(#6d7888, #2c3a48 50%, #1a2830)', hour: ENV_H0, wx: 'storm', v: wxRow('storm'), wet: 1, dur: 3.8, spot: 1 },
  { title: 'Moonlit Island', line: 'Low over the water. The palms are a fringe against the sky.', swatch: 'linear-gradient(#1b2740, #3d5a7a 48%, #c5d2e4)', hour: 22.5, wx: 'clear', v: [0.05, 0, 0.16, 0.4, 2.0, 0.12, 0.1, 0, 0.1, 0.45], wet: 0.05, dur: 3.6, spot: 0 }
];
var shots = [];
var goShot = function (i) {
  const s = shots[i];
  if (!s) { goSpot(SPACES[i] && SPACES[i].spot); return; }
  orbit = false;
  camX = s.x; camY = s.y; camZ = s.z; yaw = s.yaw; pitch = s.pitch;
  setFlyMode(!!s.fly); dive = s.dive || 0;
  mode = 2;
  velX = velY = velZ = 0;
  present.y = present.pitch = present.roll = 0;
};
var nShots = function (world) {
  const rnd = mulberry32(0x51A7C0DE);
  const sunYaw = Math.atan2(SUN[0], -SUN[2]);
  const sdx = Math.sin(sunYaw), sdz = -Math.cos(sunYaw);
  const beach = hunt(world, rnd, 5000, (x, z, h, s) => {
    if (h < 0.25 || h > 0.85 || s > 0.16 || x > -40) return -1;
    if (fieldSample(world, x + sdx * 6, z + sdz * 6) > -0.8) return -1;
    if (fieldSample(world, x - sdx * 5, z - sdz * 5) < 0.4) return -1;
    return 8 - Math.abs(h - 0.45) * 5 - s * 6 - Math.abs(z) * 0.003;
  }) || { x: -150, z: 6, h: 0.5 };
  const cliff = hunt(world, rnd, 2000, (x, z, h, s) => {
    if (h < 12 || h > 34 || s < 0.28) return -1;
    return s * 2 + (z > 20 ? 1.5 : 0) + (x < 40 ? 0.4 : 0);
  }) || { x: -10, z: 90, h: 20 };
  const lagoon = hunt(world, rnd, 2000, (x, z, h, s) => {
    if (h < 0.35 || h > 1.3 || s > 0.3 || x < 50) return -1;
    const w = fieldSample(world, x + 18, z);
    if (w > -0.3 || w < -3) return -1;
    return 4 - Math.abs(h - 0.6) - s;
  }) || { x: 130, z: 8, h: 0.6 };
  const shore = findBeach(world);
  const wade = findShallows(world, lagoon, sdx, sdz) || { x: lagoon.x, z: lagoon.z, h: lagoon.h, yaw: downhillYaw(world, lagoon.x, lagoon.z) };
  const g = { shore, beach, cliff, wade, sunYaw, sdx, sdz };
  const bed = (x, z) => fieldSample(world, x, z);
  const yawToward = (dx, dz) => Math.atan2(dx, -dz);
  const fx = shore ? shore.fx : g.sdx, fz = shore ? shore.fz : g.sdz;
  const ox = shore ? shore.x : beach.x, oz = shore ? shore.z : beach.z;
  const ax0 = -fz, az0 = fx;
  const sand = (x, z) => { const h = bed(x, z); return h > 0.25 && h < 1.5; };
  const ax = sand(ox - ax0 * 14, oz - az0 * 14) && !sand(ox + ax0 * 14, oz + az0 * 14) ? -ax0 : ax0;
  const az = ax === ax0 ? az0 : -az0;
  const onSand = (x, z) => { const h = bed(x, z); return h > 0.3 && h < 2.2; };
  let x1 = ox + ax * 40 - fx * 2.6, z1 = oz + az * 40 - fz * 2.6;
  for (let k = 0; k < 8 && !onSand(x1, z1); k++) { x1 -= fx * 1.6; z1 -= fz * 1.6; }
  if (!onSand(x1, z1)) {
    x1 = ox - ax * 36 - fx * 2.6; z1 = oz - az * 36 - fz * 2.6;
    for (let k = 0; k < 8 && !onSand(x1, z1); k++) { x1 -= fx * 1.6; z1 -= fz * 1.6; }
  }
  const yawA = yawToward(ax, az), yawW = yawToward(fx, fz);
  let turn = yawW - yawA;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  const h1 = bed(x1, z1);
  const shot1 = { x: x1, y: Math.max(h1, 0.05) + 1.58, z: z1, yaw: yawA + Math.sign(turn || 1) * 0.9, pitch: -0.22, fly: false, dive: 0 };
  const wy = wade.yaw, bx = -Math.sin(wy), bz = Math.cos(wy);
  const px = Math.cos(wy), pz = Math.sin(wy);
  let x2 = wade.x + px * 24 + bx * 8, z2 = wade.z + pz * 24 + bz * 8, h2 = bed(x2, z2), side = 1;
  for (let s = 1; s >= -1; s -= 2) {
    let got = false;
    for (let d = 16; d <= 48; d += 2) {
      for (let inn = 4; inn <= 18; inn += 4) {
        const nx = wade.x + px * d * s + bx * inn, nz = wade.z + pz * d * s + bz * inn, nh = bed(nx, nz);
        if (nh > 0.55 && nh < 2.6) { x2 = nx; z2 = nz; h2 = nh; side = s; got = true; break; }
      }
      if (got) break;
    }
    if (got) break;
  }
  const y2 = Math.max(h2, 0.05) + 1.62;
  const yp2 = lookYP(wade.x - px * 20 * side - x2, 0.35 - y2, wade.z - pz * 20 * side - z2);
  const shot2 = { x: x2, y: y2, z: z2, yaw: yp2[0], pitch: Math.max(-0.12, Math.min(0.02, yp2[1])), fly: false, dive: 0 };
  let x3 = wade.x - px * side * 28, z3 = wade.z - pz * side * 28, h3 = bed(x3, z3);
  if (h3 > -0.05) {
    x3 = wade.x + Math.sin(wy) * 18; z3 = wade.z - Math.cos(wy) * 18; h3 = bed(x3, z3);
  }
  const shot3 = { x: x3, y: h3 > 0.25 ? h3 + 0.38 : 0.42, z: z3, yaw: shot2.yaw + 1.57, pitch: -0.05, fly: true, dive: 0 };
  const aimX = 8, aimY = 5, aimZ = -6, range = 700, depress = 0.38;
  const horiz = range * Math.cos(depress), azm = g.sunYaw + 0.85;
  let x4 = aimX - Math.sin(azm) * horiz, z4 = aimZ + Math.cos(azm) * horiz;
  const y4 = aimY + range * Math.sin(depress);
  const rr = Math.hypot(x4, z4);
  if (rr > 880) { x4 *= 880 / rr; z4 *= 880 / rr; }
  const yp4 = lookYP(aimX - x4, aimY - y4, aimZ - z4);
  const shot4 = { x: x4, y: y4, z: z4, yaw: yp4[0], pitch: yp4[1], fly: true, dive: 0 };
  let x5 = beach.x + g.sdx * 80, z5 = beach.z + g.sdz * 80;
  for (let d = 80; d <= 760; d += 20) {
    const nx = beach.x + g.sdx * d, nz = beach.z + g.sdz * d;
    if (Math.hypot(nx, nz) > 860) break;
    const nh = bed(nx, nz);
    if (nh < -1.2) { x5 = nx; z5 = nz; }
    if (nh < -6 && d >= 420) break;
  }
  const yp5 = lookYP(beach.x - x5, 1.5, beach.z - z5);
  const shot5 = { x: x5, y: 6.5, z: z5, yaw: yp5[0], pitch: 0.1, fly: true, dive: 0 };
  const cy = downhillYaw(world, cliff.x, cliff.z);
  const lx = Math.cos(cy), lz = Math.sin(cy);
  let x6 = cliff.x, z6 = cliff.z, h6 = cliff.h;
  for (let dir = 1; dir >= -1; dir -= 2) {
    for (let d = 8; d <= 26; d += 2) {
      const nx = cliff.x + lx * d * dir, nz = cliff.z + lz * d * dir, nh = bed(nx, nz);
      if (nh > 8 && nh > cliff.h - 3 && nh < cliff.h + 6) { x6 = nx; z6 = nz; h6 = nh; }
    }
    if (Math.hypot(x6 - cliff.x, z6 - cliff.z) > 8) break;
  }
  const shot6 = { x: x6, y: Math.max(h6, 0.2) + 1.72, z: z6, yaw: downhillYaw(world, x6, z6) + 0.22, pitch: -0.58, fly: false, dive: 0 };
  const x7 = ox + fx * 22, z7 = oz + fz * 22, h7 = bed(x7, z7);
  const y7 = h7 > 0.9 ? h7 + 1.15 : 1.15;
  const yp7 = lookYP(ox - x7, 5.6 - y7, oz - z7);
  const shot7 = { x: x7, y: y7, z: z7, yaw: yp7[0], pitch: yp7[1], fly: true, dive: 0 };
  return [shot1, shot2, shot3, shot4, shot5, shot6, shot7];
};
