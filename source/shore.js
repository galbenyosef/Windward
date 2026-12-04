// Real 3D GPU FLIP/PIC Shoreline Fluid Solver + Screen-Space Fluid Surface (SSFR)
// + Ballistic 3D Spray. Coupled at its seaward edge to the spectral open-sea ocean.
// Waves approach, shoal over the real island bathymetry, steepen, curl/fold over in 3D,
// crash with splash/spray, run up the beach sand as a foaming swash bore, and pull back.

const SHORE_NX = 128;
const SHORE_NZ = 56;
const FLUID_LU = 64.0;
const FLUID_LV = 28.0;
const FLUID_Y0 = -0.95;
const FLUID_Y1 = 1.45;
const FLUID_LY = FLUID_Y1 - FLUID_Y0;
const FLUID_MAX_P = 49152;
const FLUID_MAX_SPRAY = 4096;
const FLUID_MAX_GX = 96;
const FLUID_MAX_GY = 28;
const FLUID_MAX_GZ = 48;
const FLUID_MAX_CELLS = FLUID_MAX_GX * FLUID_MAX_GY * FLUID_MAX_GZ;

const FLUID_PRESETS = {
  off:  { name: 'off',  particles: 0,     spray: 0,    gx: 0,  gy: 0,  gz: 0,  iters: 0,  ssfrScale: 0,    blurRad: 0, pRad: 0.25 },
  low:  { name: 'low',  particles: 16384, spray: 1536, gx: 64, gy: 20, gz: 32, iters: 6,  ssfrScale: 0.50, blurRad: 4, pRad: 0.30 },
  med:  { name: 'med',  particles: 32768, spray: 3072, gx: 80, gy: 24, gz: 40, iters: 8,  ssfrScale: 0.65, blurRad: 5, pRad: 0.25 },
  high: { name: 'high', particles: 49152, spray: 4096, gx: 96, gy: 28, gz: 48, iters: 10, ssfrScale: 0.75, blurRad: 5, pRad: 0.21 }
};

function fluidSimWgsl() {
  return `
struct FluidU {
  origin: vec2<f32>,
  lu: f32,
  lv: f32,
  along: vec2<f32>,
  sea: vec2<f32>,
  y0: f32,
  ly: f32,
  time: f32,
  dt: f32,
  amp: f32,
  spd: f32,
  dir: f32,
  frq: f32,
  gx: u32,
  gy: u32,
  gz: u32,
  pCount: u32,
  sprayCount: u32,
  stepSeed: u32,
  windX: f32,
  windZ: f32,
}
struct Particle {
  posFoam: vec4<f32>,
  velFlag: vec4<f32>,
}
struct SprayP {
  posLife: vec4<f32>,
  velSize: vec4<f32>,
}
struct GridAcc {
  vx: atomic<i32>,
  vy: atomic<i32>,
  vz: atomic<i32>,
  w: atomic<i32>,
}

@group(0) @binding(0) var<uniform> U: FluidU;
@group(0) @binding(1) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(2) var<storage, read_write> sprays: array<SprayP>;
@group(0) @binding(3) var<storage, read_write> acc: array<GridAcc>;
@group(0) @binding(4) var<storage, read_write> gVel: array<vec4<f32>>;
@group(0) @binding(5) var<storage, read_write> gOld: array<vec4<f32>>;
@group(0) @binding(6) var<storage, read_write> pBufA: array<f32>;
@group(0) @binding(7) var<storage, read_write> pBufB: array<f32>;
@group(0) @binding(8) var bedTex: texture_2d<f32>;
@group(0) @binding(9) var oceanArr: texture_2d_array<f32>;
@group(0) @binding(10) var srcW: texture_2d<f32>;
@group(0) @binding(11) var dstW: texture_storage_2d<rgba16float, write>;
@group(0) @binding(12) var dstS: texture_storage_2d<rgba16float, write>;

const FP_SCALE: f32 = 4096.0;
const INV_FP: f32 = 1.0 / 4096.0;
const BED_NX: f32 = ${SHORE_NX}.0;
const BED_NZ: f32 = ${SHORE_NZ}.0;

${OCEAN_TAP_WGSL}

fn fHash(n: u32) -> f32 {
  var x = n;
  x = (x ^ 61u) ^ (x >> 16u);
  x = x + (x << 3u);
  x = x ^ (x >> 4u);
  x = x * 0x27d4eb2du;
  x = x ^ (x >> 15u);
  return f32(x & 0x00ffffffu) / 16777216.0;
}

fn toWorldXZ(u: f32, v: f32) -> vec2<f32> {
  return U.origin + U.along * u + U.sea * v;
}

fn rotSea(xz: vec2<f32>) -> vec2<f32> {
  let cs = cos(U.dir);
  let sn = sin(U.dir);
  return vec2<f32>(xz.x * cs - xz.y * sn, xz.x * sn + xz.y * cs);
}

fn bedInfo(u: f32, v: f32) -> vec2<f32> {
  let fx = clamp(u / U.lu, 0.0, 0.9999) * (BED_NX - 1.0);
  let fz = clamp(v / U.lv, 0.0, 0.9999) * (BED_NZ - 1.0);
  let i0 = i32(floor(fx));
  let j0 = i32(floor(fz));
  let i1 = min(i0 + 1, ${SHORE_NX - 1});
  let j1 = min(j0 + 1, ${SHORE_NZ - 1});
  let tx = fract(fx);
  let tz = fract(fz);
  let a = textureLoad(bedTex, vec2<i32>(i0, j0), 0).xy;
  let b = textureLoad(bedTex, vec2<i32>(i1, j0), 0).xy;
  let c = textureLoad(bedTex, vec2<i32>(i0, j1), 0).xy;
  let d = textureLoad(bedTex, vec2<i32>(i1, j1), 0).xy;
  return mix(mix(a, b, tx), mix(c, d, tx), tz);
}

fn bedNormalLocal(u: f32, v: f32) -> vec3<f32> {
  let e = 0.55;
  let bx = bedInfo(u + e, v).x - bedInfo(u - e, v).x;
  let bz = bedInfo(u, v + e).x - bedInfo(u, v - e).x;
  return normalize(vec3<f32>(-bx, 2.0 * e, -bz));
}

// Coupled open-sea incoming wave train + live FFT displacement.
// Returns vec4(eta, vy_orb, vv_orb, crestMask). Crests travel onshore (-v).
fn openWaveAt(u: f32, v: f32, y: f32, bed: f32, sDist: f32) -> vec4<f32> {
  let xz = toWorldXZ(u, v);
  let fft = oceanTapArr(oceanArr, 0, rotSea(xz) / 180.0);
  let amp = max(U.amp, 0.25);
  let spd = max(U.spd, 0.4);
  let frq = clamp(U.frq, 0.5, 1.8);
  let D = clamp(-bed, 0.35, 6.0);

  // Two coherent onshore swell trains (~15m wavelength so 1.5-2 distinct wave lines are always
  // shoaling and breaking inside the 28m surf band, peaking cleanly at ~0.75-1.05m — well below horizon).
  let k1 = 0.42 * frq;
  let w1 = sqrt(9.81 * k1 * tanh(min(k1 * max(D, 1.3), 6.0))) * spd;
  let grp = 0.80 + 0.22 * sin(0.065 * v + 0.16 * U.time + 0.03 * u);
  let a1 = 0.54 * amp * grp;
  let ph1 = k1 * (v + 0.12 * u) + w1 * U.time;

  let k2 = 0.62 * frq;
  let w2 = sqrt(9.81 * k2 * tanh(min(k2 * max(D, 1.0), 6.0))) * spd;
  let a2 = 0.14 * amp;
  let ph2 = k2 * (v - 0.16 * u) + w2 * U.time + 1.4;

  let c1 = cos(ph1);
  let s1 = sin(ph1);
  let c2 = cos(ph2);
  let s2 = sin(ph2);

  // Asymmetric Stokes sharpening on approaching crests.
  let etaSwell = a1 * (c1 + 0.28 * (c1 * c1 - s1 * s1)) + a2 * c2;
  let eta = clamp(etaSwell + fft.y * 0.28, -0.55, 0.92);

  let relH = clamp((y - bed) / max(eta - bed, 0.35), 0.0, 1.25);
  let orbDecay = mix(0.45, 1.25, relH);
  // Progressive wave moving in -v: onshore velocity at crest (vv < 0), rising ahead of crest (vy > 0).
  let vvOrb = -(a1 * w1 * (c1 + 0.38 * max(c1, 0.0) * c1) + a2 * w2 * c2) * orbDecay * 1.28;
  let vyOrb = -(a1 * w1 * s1 + a2 * w2 * s2) * orbDecay * 0.85;
  let crest = smoothstep(0.25, 0.88, c1) * smoothstep(1.2, 13.0, sDist);
  return vec4<f32>(eta, vyOrb, vvOrb, crest);
}

fn cIdx(ix: u32, iy: u32, iz: u32) -> u32 {
  return (iz * U.gy + iy) * U.gx + ix;
}

@compute @workgroup_size(256)
fn seedParts(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x;
  if (i >= ${FLUID_MAX_P}u) { return; }
  if (i >= U.pCount) {
    parts[i].posFoam = vec4<f32>(-10.0, -10.0, -10.0, 0.0);
    parts[i].velFlag = vec4<f32>(0.0, 0.0, 0.0, -1.0);
    return;
  }
  // Concentrate particles in the active upper breaking wave body & swash sheet.
  let h0 = fHash(i * 3u + 17u);
  let h1 = fHash(i * 3u + 31u);
  let h2 = fHash(i * 3u + 59u);
  let u = (0.01 + 0.98 * h0) * U.lu;
  var v = (0.16 + 0.83 * pow(h1, 0.85)) * U.lv;
  var bi = bedInfo(u, v);
  for (var tries = 0; tries < 6; tries++) {
    if (bi.x < 0.02 && bi.y > -0.2) { break; }
    v = clamp(v + 3.6, 0.5, U.lv - 0.4);
    bi = bedInfo(u, v);
  }
  let ow = openWaveAt(u, v, 0.0, bi.x, bi.y);
  let topY = max(bi.x + 0.08, min(ow.x, 0.95));
  let floorY = max(max(bi.x + 0.04, U.y0 + 0.04), topY - 0.68);
  let y = mix(floorY, topY, pow(h2, 0.55));
  let owY = openWaveAt(u, v, y, bi.x, bi.y);
  let vv = owY.z * smoothstep(-0.5, 4.5, bi.y);
  let vy = owY.y * smoothstep(-0.5, 4.5, bi.y);
  parts[i].posFoam = vec4<f32>(u, y, v, owY.w * 0.20);
  parts[i].velFlag = vec4<f32>(0.0, vy, vv, 1.0);
}

@compute @workgroup_size(256)
fn seedSprays(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x;
  if (i >= ${FLUID_MAX_SPRAY}u) { return; }
  sprays[i].posLife = vec4<f32>(0.0, -50.0, 0.0, 0.0);
  sprays[i].velSize = vec4<f32>(0.0, 0.0, 0.0, 0.08);
}

@compute @workgroup_size(256)
fn clearGrid(@builtin(global_invocation_id) id: vec3<u32>) {
  let total = U.gx * U.gy * U.gz;
  let i = id.x;
  if (i >= total) { return; }
  atomicStore(&acc[i].vx, 0);
  atomicStore(&acc[i].vy, 0);
  atomicStore(&acc[i].vz, 0);
  atomicStore(&acc[i].w, 0);
}

@compute @workgroup_size(256)
fn p2g(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x;
  if (i >= U.pCount) { return; }
  let pf = parts[i].posFoam;
  let vf = parts[i].velFlag;
  if (vf.w < 0.0) { return; }

  let fx = clamp(pf.x / U.lu * f32(U.gx) - 0.5, 0.0, f32(U.gx) - 1.001);
  let fy = clamp((pf.y - U.y0) / U.ly * f32(U.gy) - 0.5, 0.0, f32(U.gy) - 1.001);
  let fz = clamp(pf.z / U.lv * f32(U.gz) - 0.5, 0.0, f32(U.gz) - 1.001);
  let ix = u32(floor(fx));
  let iy = u32(floor(fy));
  let iz = u32(floor(fz));
  let tx = fx - f32(ix);
  let ty = fy - f32(iy);
  let tz = fz - f32(iz);

  let vx = clamp(vf.x, -12.0, 12.0);
  let vy = clamp(vf.y, -12.0, 12.0);
  let vz = clamp(vf.z, -12.0, 12.0);

  for (var dz = 0u; dz < 2u; dz++) {
    let wz = select(1.0 - tz, tz, dz == 1u);
    let cz = min(iz + dz, U.gz - 1u);
    for (var dy = 0u; dy < 2u; dy++) {
      let wy = select(1.0 - ty, ty, dy == 1u);
      let cy = min(iy + dy, U.gy - 1u);
      for (var dx = 0u; dx < 2u; dx++) {
        let wx = select(1.0 - tx, tx, dx == 1u);
        let cx = min(ix + dx, U.gx - 1u);
        let w = wx * wy * wz;
        if (w > 1e-4) {
          let idx = cIdx(cx, cy, cz);
          atomicAdd(&acc[idx].vx, i32(round(vx * w * FP_SCALE)));
          atomicAdd(&acc[idx].vy, i32(round(vy * w * FP_SCALE)));
          atomicAdd(&acc[idx].vz, i32(round(vz * w * FP_SCALE)));
          atomicAdd(&acc[idx].w, i32(round(w * FP_SCALE)));
        }
      }
    }
  }
}

@compute @workgroup_size(4, 4, 4)
fn gridForces(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= U.gx || id.y >= U.gy || id.z >= U.gz) { return; }
  let idx = cIdx(id.x, id.y, id.z);
  let du = U.lu / f32(U.gx);
  let dy = U.ly / f32(U.gy);
  let dv = U.lv / f32(U.gz);
  let u = (f32(id.x) + 0.5) * du;
  let y = U.y0 + (f32(id.y) + 0.5) * dy;
  let v = (f32(id.z) + 0.5) * dv;

  let bi = bedInfo(u, v);
  let bed = bi.x;
  let sDist = bi.y;
  let floorY = max(bed, U.y0 + 0.05);

  let isSolid = (y < floorY) || (id.y == 0u) || (sDist < -6.5) || (bed > 1.35);
  let wSum = f32(atomicLoad(&acc[idx].w)) * INV_FP;

  var vel = vec3<f32>(0.0);
  var cType = 0.0; // 0 = AIR, 1 = FLUID, 2 = SOLID
  if (isSolid) {
    cType = 2.0;
  } else if (wSum > 0.025) {
    cType = 1.0;
    let invW = 1.0 / wSum;
    vel = vec3<f32>(
      f32(atomicLoad(&acc[idx].vx)) * INV_FP * invW,
      f32(atomicLoad(&acc[idx].vy)) * INV_FP * invW,
      f32(atomicLoad(&acc[idx].vz)) * INV_FP * invW
    );
    // Save pre-force velocity for FLIP delta; hydrostatic buoyancy + gravity + wave-maker + shoaling curl happen next.
    gOld[idx] = vec4<f32>(vel, wSum);

    let ow = openWaveAt(u, v, y, bed, sDist);
    // Hydrostatic-split gravity: submerged ocean column is supported by hydrostatic pressure
    // so 8 Jacobi iterations focus cleanly on dynamic 3D wave curl & impact without slumping.
    // Anything above the equilibrium free surface (rising crests, curling lips, plunging jets,
    // and swash above sand) feels full -9.81 m/s^2 gravity!
    let eqSurf = mix(max(bed + 0.05, 0.0), max(ow.x, -0.05), smoothstep(-0.5, 4.5, sDist));
    let aboveFree = smoothstep(-0.14, 0.06, y - eqSurf);
    vel.y -= 9.81 * aboveFree * U.dt;
    // Gentle hydrostatic buoyancy keeps submerged volume up at sea level instead of sinking to y0.
    let subDef = max(eqSurf - 0.10 - y, 0.0) * smoothstep(-0.02, -0.35, bed);
    vel.y += min(subDef * 3.6, 1.8) * U.dt;

    // Seaward open-sea coupling zone: drive incoming waves from live spectral ocean + swell train.
    let seaRim = smoothstep(U.lv - 8.5, U.lv - 1.5, v);
    let deepRim = smoothstep(10.0, 16.0, sDist);
    let couple = max(seaRim, deepRim * 0.68);
    if (couple > 0.01) {
      let targetV = vec3<f32>(0.0, ow.y, ow.z);
      let pull = clamp(couple * U.dt * 8.0, 0.0, 0.85);
      vel = mix(vel, targetV, pull);
      let surfErr = ow.x - y;
      vel.y += clamp(surfErr, -0.55, 0.65) * couple * U.dt * 5.2;
    }

    // Real shoaling & plunging breaker dynamics in the coastal surf band:
    // Bottom drag slows the lower layer over the rising sand slope while upper wave crests
    // arch upward and pitch forward onshore over an air pocket into a 3D curling barrel.
    let depthAboveBed = max(y - bed, 0.0);
    let bedDrag = smoothstep(0.38, 0.0, depthAboveBed) * smoothstep(12.0, -2.0, sDist);
    vel.x *= max(0.0, 1.0 - bedDrag * U.dt * 3.8);
    vel.z *= max(0.0, 1.0 - bedDrag * U.dt * 3.8);

    // Upper-crest shoaling shear & pitch-forward curl in breaker band (sDist 0.4m..14m):
    // Peaks cleanly around y = 0.70..1.05m (1.5m below eye/horizon) so crests arch, fold over,
    // crash onto the shallow shelf, and drive foaming wash up the sand!
    let brkBand = smoothstep(0.3, 2.5, sDist) * smoothstep(14.5, 6.0, sDist);
    let upperCrest = smoothstep(0.14, 0.45, depthAboveBed) * smoothstep(-0.04, 0.24, y) * smoothstep(1.12, 0.78, y);
    let movingIn = smoothstep(0.25, -1.1, vel.z);
    if (brkBand * upperCrest > 0.01) {
      let curlDrive = brkBand * upperCrest * (0.45 + 0.55 * movingIn) * clamp(U.amp, 0.55, 1.35);
      // Throw arching upper lip forward onshore (-v) and steepen leading crest face (+y)
      vel.z -= curlDrive * 9.5 * U.dt;
      let liftMask = smoothstep(-0.25, 0.65, vel.y) * smoothstep(0.92, 0.20, y);
      vel.y += curlDrive * liftMask * 7.8 * U.dt;
    }

    // Gentle beach-slope wash momentum in the swash zone (sDist -3m..2.5m)
    let inSwash = smoothstep(2.8, -0.2, sDist) * smoothstep(-3.4, -0.8, sDist);
    if (inSwash > 0.01 && bed > -0.10) {
      // Slope gravity drains swash smoothly back seaward after run-up
      vel.z += 2.6 * inSwash * smoothstep(0.0, 0.35, bed) * U.dt;
    }

    // No-penetration against sloped beach bed
    if (depthAboveBed < dy * 1.2) {
      let bn = bedNormalLocal(u, v);
      let vn = dot(vel, bn);
      if (vn < 0.0) {
        vel -= bn * vn;
      }
    }
  } else {
    gOld[idx] = vec4<f32>(0.0, 0.0, 0.0, 0.0);
  }
  vel = clamp(vel, vec3<f32>(-5.5, -4.5, -5.5), vec3<f32>(5.5, 3.0, 5.5));
  gVel[idx] = vec4<f32>(vel, cType);
  pBufA[idx] = 0.0;
  pBufB[idx] = 0.0;
}

@compute @workgroup_size(4, 4, 4)
fn computeDiv(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= U.gx || id.y >= U.gy || id.z >= U.gz) { return; }
  let idx = cIdx(id.x, id.y, id.z);
  let c = gVel[idx];
  if (c.w < 0.5 || c.w > 1.5) {
    // Store 0 divergence for AIR/SOLID in gOld.w (reuse w channel after saving density)
    pBufA[idx] = 0.0;
    return;
  }
  let xm = select(id.x - 1u, 0u, id.x == 0u);
  let xp = min(id.x + 1u, U.gx - 1u);
  let ym = select(id.y - 1u, 0u, id.y == 0u);
  let yp = min(id.y + 1u, U.gy - 1u);
  let zm = select(id.z - 1u, 0u, id.z == 0u);
  let zp = min(id.z + 1u, U.gz - 1u);

  let vxL = gVel[cIdx(xm, id.y, id.z)];
  let vxR = gVel[cIdx(xp, id.y, id.z)];
  let vyD = gVel[cIdx(id.x, ym, id.z)];
  let vyU = gVel[cIdx(id.x, yp, id.z)];
  let vzB = gVel[cIdx(id.x, id.y, zm)];
  let vzF = gVel[cIdx(id.x, id.y, zp)];

  let du = U.lu / f32(U.gx);
  let dy = U.ly / f32(U.gy);
  let dv = U.lv / f32(U.gz);

  let uR = select(vxR.x, 0.0, vxR.w > 1.5);
  let uL = select(vxL.x, 0.0, vxL.w > 1.5);
  let vU = select(vyU.y, 0.0, vyU.w > 1.5);
  let vD = select(vyD.y, 0.0, vyD.w > 1.5);
  let wF = select(vzF.z, 0.0, vzF.w > 1.5);
  let wB = select(vzB.z, 0.0, vzB.w > 1.5);

  var div = (uR - uL) / (2.0 * du) + (vU - vD) / (2.0 * dy) + (wF - wB) / (2.0 * dv);
  // Mild density-drift stabilization only on heavily compressed cells (never explosive).
  let dens = gOld[idx].w;
  let restDens = 3.8;
  let comp = clamp(dens - restDens, 0.0, 1.2) * 0.22;
  div = clamp(div - comp, -6.0, 6.0);

  // Store divergence in gOld[idx].w for Jacobi iterations
  gOld[idx].w = div;
}

@compute @workgroup_size(4, 4, 4)
fn jacobiAtoB(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= U.gx || id.y >= U.gy || id.z >= U.gz) { return; }
  let idx = cIdx(id.x, id.y, id.z);
  let c = gVel[idx];
  if (c.w < 0.5 || c.w > 1.5) {
    pBufB[idx] = 0.0;
    return;
  }
  let xm = select(id.x - 1u, 0u, id.x == 0u);
  let xp = min(id.x + 1u, U.gx - 1u);
  let ym = select(id.y - 1u, 0u, id.y == 0u);
  let yp = min(id.y + 1u, U.gy - 1u);
  let zm = select(id.z - 1u, 0u, id.z == 0u);
  let zp = min(id.z + 1u, U.gz - 1u);

  let du = U.lu / f32(U.gx);
  let dy = U.ly / f32(U.gy);
  let dv = U.lv / f32(U.gz);
  let idx2 = 1.0 / (du * du);
  let idy2 = 1.0 / (dy * dy);
  let idz2 = 1.0 / (dv * dv);

  let iL = cIdx(xm, id.y, id.z);
  let iR = cIdx(xp, id.y, id.z);
  let iD = cIdx(id.x, ym, id.z);
  let iU = cIdx(id.x, yp, id.z);
  let iB = cIdx(id.x, id.y, zm);
  let iF = cIdx(id.x, id.y, zp);

  var rhs = -gOld[idx].w;
  var diag = 0.0;
  // Neumann (dp/dn = 0) on SOLID (type > 1.5), Dirichlet (p = 0) on AIR (type < 0.5)
  if (gVel[iL].w < 1.5) { diag += idx2; rhs += pBufA[iL] * idx2; }
  if (gVel[iR].w < 1.5) { diag += idx2; rhs += pBufA[iR] * idx2; }
  if (gVel[iD].w < 1.5) { diag += idy2; rhs += pBufA[iD] * idy2; }
  if (gVel[iU].w < 1.5) { diag += idy2; rhs += pBufA[iU] * idy2; }
  if (gVel[iB].w < 1.5) { diag += idz2; rhs += pBufA[iB] * idz2; }
  if (gVel[iF].w < 1.5) { diag += idz2; rhs += pBufA[iF] * idz2; }
  pBufB[idx] = select(0.0, rhs / max(diag, 1e-4), diag > 1e-4);
}

@compute @workgroup_size(4, 4, 4)
fn jacobiBtoA(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= U.gx || id.y >= U.gy || id.z >= U.gz) { return; }
  let idx = cIdx(id.x, id.y, id.z);
  let c = gVel[idx];
  if (c.w < 0.5 || c.w > 1.5) {
    pBufA[idx] = 0.0;
    return;
  }
  let xm = select(id.x - 1u, 0u, id.x == 0u);
  let xp = min(id.x + 1u, U.gx - 1u);
  let ym = select(id.y - 1u, 0u, id.y == 0u);
  let yp = min(id.y + 1u, U.gy - 1u);
  let zm = select(id.z - 1u, 0u, id.z == 0u);
  let zp = min(id.z + 1u, U.gz - 1u);

  let du = U.lu / f32(U.gx);
  let dy = U.ly / f32(U.gy);
  let dv = U.lv / f32(U.gz);
  let idx2 = 1.0 / (du * du);
  let idy2 = 1.0 / (dy * dy);
  let idz2 = 1.0 / (dv * dv);

  let iL = cIdx(xm, id.y, id.z);
  let iR = cIdx(xp, id.y, id.z);
  let iD = cIdx(id.x, ym, id.z);
  let iU = cIdx(id.x, yp, id.z);
  let iB = cIdx(id.x, id.y, zm);
  let iF = cIdx(id.x, id.y, zp);

  var rhs = -gOld[idx].w;
  var diag = 0.0;
  if (gVel[iL].w < 1.5) { diag += idx2; rhs += pBufB[iL] * idx2; }
  if (gVel[iR].w < 1.5) { diag += idx2; rhs += pBufB[iR] * idx2; }
  if (gVel[iD].w < 1.5) { diag += idy2; rhs += pBufB[iD] * idy2; }
  if (gVel[iU].w < 1.5) { diag += idy2; rhs += pBufB[iU] * idy2; }
  if (gVel[iB].w < 1.5) { diag += idz2; rhs += pBufB[iB] * idz2; }
  if (gVel[iF].w < 1.5) { diag += idz2; rhs += pBufB[iF] * idz2; }
  pBufA[idx] = select(0.0, rhs / max(diag, 1e-4), diag > 1e-4);
}

@compute @workgroup_size(4, 4, 4)
fn projectVel(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= U.gx || id.y >= U.gy || id.z >= U.gz) { return; }
  let idx = cIdx(id.x, id.y, id.z);
  let c = gVel[idx];
  if (c.w < 0.5 || c.w > 1.5) { return; }

  let xm = select(id.x - 1u, 0u, id.x == 0u);
  let xp = min(id.x + 1u, U.gx - 1u);
  let ym = select(id.y - 1u, 0u, id.y == 0u);
  let yp = min(id.y + 1u, U.gy - 1u);
  let zm = select(id.z - 1u, 0u, id.z == 0u);
  let zp = min(id.z + 1u, U.gz - 1u);

  let pc = pBufA[idx];
  let pL = select(pBufA[cIdx(xm, id.y, id.z)], pc, gVel[cIdx(xm, id.y, id.z)].w > 1.5);
  let pR = select(pBufA[cIdx(xp, id.y, id.z)], pc, gVel[cIdx(xp, id.y, id.z)].w > 1.5);
  let pD = select(pBufA[cIdx(id.x, ym, id.z)], pc, gVel[cIdx(id.x, ym, id.z)].w > 1.5);
  let pU = select(pBufA[cIdx(id.x, yp, id.z)], pc, gVel[cIdx(id.x, yp, id.z)].w > 1.5);
  let pB = select(pBufA[cIdx(id.x, id.y, zm)], pc, gVel[cIdx(id.x, id.y, zm)].w > 1.5);
  let pF = select(pBufA[cIdx(id.x, id.y, zp)], pc, gVel[cIdx(id.x, id.y, zp)].w > 1.5);

  let du = U.lu / f32(U.gx);
  let dy = U.ly / f32(U.gy);
  let dv = U.lv / f32(U.gz);
  var vel = c.xyz - vec3<f32>(
    (pR - pL) / (2.0 * du),
    (pU - pD) / (2.0 * dy),
    (pF - pB) / (2.0 * dv)
  );
  vel = clamp(vel, vec3<f32>(-5.5, -4.5, -5.5), vec3<f32>(5.5, 2.8, 5.5));
  gVel[idx] = vec4<f32>(vel, c.w);
  // Store delta-v in gOld.xyz for FLIP transfer
  gOld[idx] = vec4<f32>(vel - gOld[idx].xyz, gOld[idx].w);
}

fn trilinGrid(u: f32, y: f32, v: f32) -> mat2x3<f32> {
  let fx = clamp(u / U.lu * f32(U.gx) - 0.5, 0.0, f32(U.gx) - 1.001);
  let fy = clamp((y - U.y0) / U.ly * f32(U.gy) - 0.5, 0.0, f32(U.gy) - 1.001);
  let fz = clamp(v / U.lv * f32(U.gz) - 0.5, 0.0, f32(U.gz) - 1.001);
  let ix = u32(floor(fx));
  let iy = u32(floor(fy));
  let iz = u32(floor(fz));
  let tx = fx - f32(ix);
  let ty = fy - f32(iy);
  let tz = fz - f32(iz);

  var vPic = vec3<f32>(0.0);
  var vDel = vec3<f32>(0.0);
  var wTot = 0.0;
  for (var dz = 0u; dz < 2u; dz++) {
    let wz = select(1.0 - tz, tz, dz == 1u);
    let cz = min(iz + dz, U.gz - 1u);
    for (var dy = 0u; dy < 2u; dy++) {
      let wy = select(1.0 - ty, ty, dy == 1u);
      let cy = min(iy + dy, U.gy - 1u);
      for (var dx = 0u; dx < 2u; dx++) {
        let wx = select(1.0 - tx, tx, dx == 1u);
        let cx = min(ix + dx, U.gx - 1u);
        let w = wx * wy * wz;
        let idx = cIdx(cx, cy, cz);
        let gv = gVel[idx];
        if (gv.w > 0.5 && gv.w < 1.5) {
          vPic += gv.xyz * w;
          vDel += gOld[idx].xyz * w;
          wTot += w;
        }
      }
    }
  }
  if (wTot > 1e-4) {
    vPic /= wTot;
    vDel /= wTot;
  }
  return mat2x3<f32>(vPic, vDel);
}

fn nbrFluidMass(u: f32, y: f32, v: f32) -> f32 {
  let fx = clamp(u / U.lu * f32(U.gx) - 0.5, 0.0, f32(U.gx) - 1.001);
  let fy = clamp((y - U.y0) / U.ly * f32(U.gy) - 0.5, 0.0, f32(U.gy) - 1.001);
  let fz = clamp(v / U.lv * f32(U.gz) - 0.5, 0.0, f32(U.gz) - 1.001);
  let ix = u32(floor(fx));
  let iy = u32(floor(fy));
  let iz = u32(floor(fz));
  var total = 0.0;
  for (var dz = 0u; dz < 2u; dz++) {
    let cz = min(iz + dz, U.gz - 1u);
    for (var dy = 0u; dy < 2u; dy++) {
      let cy = min(iy + dy, U.gy - 1u);
      for (var dx = 0u; dx < 2u; dx++) {
        let cx = min(ix + dx, U.gx - 1u);
        total += f32(atomicLoad(&acc[cIdx(cx, cy, cz)].w)) * INV_FP;
      }
    }
  }
  return total;
}

@compute @workgroup_size(256)
fn g2pAdvect(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x;
  if (i >= U.pCount) { return; }
  let pf0 = parts[i].posFoam;
  let vf0 = parts[i].velFlag;
  if (vf0.w < 0.0) { return; }

  var p = pf0.xyz;
  var vel = vf0.xyz;
  var foam = pf0.w;

  let tr = trilinGrid(p.x, p.y, p.z);
  let vPic = tr[0];
  let vDel = tr[1];
  // 78% FLIP / 22% PIC: preserves energetic 3D curling, plunging lips, and swash momentum
  // while cleanly damping explosive pressure spikes.
  let flipRatio = 0.78;
  let vFlip = vel + vDel;
  vel = mix(vPic, vFlip, flipRatio);
  // Keep ballistic heights physically realistic for a tropical beach shorebreak (no sky plumes)
  if (p.y > 1.05) {
    vel.y -= (p.y - 1.05) * 16.0 * U.dt;
    vel *= exp(-U.dt * 1.4);
  }
  vel = clamp(vel, vec3<f32>(-5.5, -4.5, -5.5), vec3<f32>(5.5, 2.8, 5.5));

  // Direct beach-slope gravity drainage for thin swash so wash always thins and drains back
  // down the sand slope instead of stranding in solid-quantized MAC cells.
  let bi0 = bedInfo(p.x, p.z);
  let above0 = p.y - bi0.x;
  if (bi0.x > -0.18 && above0 < 0.28) {
    let bn0 = bedNormalLocal(p.x, p.z);
    let sandMask = smoothstep(-0.18, 0.06, bi0.x);
    vel.x += bn0.x * 9.81 * sandMask * U.dt;
    vel.z += (max(bn0.z, 0.22) * 9.81 * sandMask + 3.2 * smoothstep(-0.04, 0.20, bi0.x)) * U.dt;
    vel.y -= 9.81 * 0.45 * sandMask * U.dt;
  }

  // Midpoint advection
  let mid = p + vel * (0.5 * U.dt);
  let trMid = trilinGrid(mid.x, mid.y, mid.z);
  let vAdv = mix(vel, trMid[0], 0.35);
  p += vAdv * U.dt;

  // Bed interaction, foam aeration, and strict dry-sand straggler absorption.
  let bi = bedInfo(p.x, p.z);
  let bed = bi.x;
  let sDist = bi.y;
  let onSand = smoothstep(-0.20, 0.08, bed);
  let floorY = max(bed + mix(0.04, 0.012, onSand), U.y0 + 0.04);

  var impacted = 0.0;
  if (p.y < floorY) {
    p.y = floorY;
    let bn = bedNormalLocal(p.x, p.z);
    let vn = dot(vel, bn);
    if (vn < -0.45) { impacted = clamp(-vn * 0.40, 0.0, 1.0); }
    if (vn < 0.0) { vel -= bn * vn; }
    // Gentle friction on uprush, lower friction on seaward drawback so swash drains cleanly.
    let receding = smoothstep(-0.15, 0.35, vel.z);
    let dragRate = mix(mix(0.65, 1.65, onSand), 0.45, receding);
    let drag = exp(-U.dt * dragRate);
    vel.x *= drag;
    vel.z *= drag;
  }
  if (p.y > (U.y0 + U.ly) - 0.12) {
    p.y = (U.y0 + U.ly) - 0.12;
    vel.y = min(vel.y, 0.0);
  }

  // Local 3D neighborhood particle cohesion (1.0 = lone droplet, >= 3.2 = coherent sheet/wave)
  let nbrMass = nbrFluidMass(p.x, p.y, p.z);
  let dryThin = smoothstep(0.32, 0.02, bed);
  let cohesion = clamp(smoothstep(1.35, 3.3, nbrMass) * mix(1.0, dryThin, onSand), 0.0, 1.0);

  // Dynamic aeration / foam generation:
  // Localized to real plunging lips, bed/trough impacts, and active swash bores
  // so the liquid wave face stays crystal emerald-turquoise instead of solid milky white.
  let sp = length(vel);
  let aboveBed = p.y - bed;
  let plunge = smoothstep(0.18, 0.55, aboveBed) * smoothstep(-0.35, -1.6, vel.y) * smoothstep(1.0, 3.0, sp);
  let lipCrest = smoothstep(0.18, 0.52, p.y) * smoothstep(-0.9, -2.4, vel.z) * smoothstep(13.0, 1.0, sDist);
  let bore = smoothstep(0.32, 0.03, aboveBed) * smoothstep(-0.22, 0.28, bed) * smoothstep(0.65, 2.2, sp);
  let foamAdd = (plunge * 2.8 + lipCrest * 1.9 + impacted * 1.8 + bore * 1.85) * U.dt;
  // Crisp decay in open water; slower decay in thin swash for lacy receding trails.
  let decayRate = mix(0.50, 0.24, smoothstep(0.28, 0.04, aboveBed));
  foam = clamp(foam * exp(-U.dt * decayRate) + foamAdd, 0.0, 1.0);

  // Absorb stranded/spent thin droplets on dry sand (their wetness is already stored in shoreWet)
  // and recycle out-of-bounds particles into the seaward inflow belt.
  let strandedOnSand = (bed > 0.02 && aboveBed < 0.16 && nbrMass < 2.35 && vel.z > -0.40)
    || (bed > 0.10 && sp < 0.35 && aboveBed < 0.14);
  let outOfBounds = (p.x < 0.4) || (p.x > U.lu - 0.4)
    || (p.z < 0.6) || (p.z > U.lv - 0.4)
    || (bed > 0.36) || (sDist < -2.4) || (p.y > 1.35) || strandedOnSand;
  var outCoh = cohesion;
  if (outOfBounds) {
    let r0 = fHash(i * 7u + U.stepSeed * 13u + 19u);
    let r1 = fHash(i * 7u + U.stepSeed * 29u + 73u);
    let r2 = fHash(i * 7u + U.stepSeed * 43u + 131u);
    let nu = (0.015 + 0.97 * r0) * U.lu;
    // Respawn in seaward wave-maker inflow belt (v in [LV-7.5, LV-0.6])
    let nv = U.lv - 0.6 - r1 * 7.0;
    let nbi = bedInfo(nu, nv);
    let ow = openWaveAt(nu, nv, 0.0, nbi.x, nbi.y);
    let nTop = max(nbi.x + 0.08, min(ow.x, 0.95));
    let nFloor = max(max(nbi.x + 0.04, U.y0 + 0.04), nTop - 0.68);
    let ny = mix(nFloor, nTop, pow(r2, 0.55));
    let owY = openWaveAt(nu, nv, ny, nbi.x, nbi.y);
    p = vec3<f32>(nu, ny, nv);
    vel = vec3<f32>(0.0, owY.y, owY.z);
    foam = owY.w * 0.15;
    outCoh = 1.0;
  }

  parts[i].posFoam = vec4<f32>(p, foam);
  parts[i].velFlag = vec4<f32>(vel, outCoh);
}

@compute @workgroup_size(256)
fn stepSprays(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x;
  if (i >= U.sprayCount) { return; }
  var pl = sprays[i].posLife;
  var vs = sprays[i].velSize;

  if (pl.w > 0.0) {
    // Ballistic arc with gravity + wind drift + air drag
    vs.y -= 9.81 * U.dt;
    vs.x = mix(vs.x, U.windX * 0.45, U.dt * 0.9);
    vs.z = mix(vs.z, U.windZ * 0.45, U.dt * 0.9);
    pl = vec4<f32>(pl.xyz + vs.xyz * U.dt, pl.w - U.dt * 0.85);
    if (pl.y < -0.5) { pl.w = 0.0; }
  }

  if (pl.w <= 0.0 && U.pCount > 0u) {
    // Probe a pseudo-random fluid particle; spawn spray if it is plunging/crashing/foamy!
    let pIdx = (i * 11u + U.stepSeed * 97u) % U.pCount;
    let pf = parts[pIdx].posFoam;
    let vf = parts[pIdx].velFlag;
    let sp = length(vf.xyz);
    let bi = bedInfo(pf.x, pf.z);
    let highEnergy = (pf.w > 0.48 || (pf.y > bi.x + 0.30 && vf.z < -1.5 && sp > 2.1))
      && bi.y > -1.5 && bi.y < 14.0 && pf.y < 0.95;
    if (highEnergy) {
      let r0 = fHash(i * 5u + U.stepSeed * 19u + 11u);
      let r1 = fHash(i * 5u + U.stepSeed * 37u + 53u);
      let r2 = fHash(i * 5u + U.stepSeed * 61u + 97u);
      let wxz = toWorldXZ(pf.x, pf.z);
      let wVelXZ = U.along * (vf.x + (r0 - 0.5) * 1.6) + U.sea * (vf.z * 0.75 - 0.5 - r1 * 1.0);
      let wy = max(pf.y + 0.08, bi.x + 0.12);
      let wvy = 0.85 + r2 * 1.55 + max(-vf.y, 0.0) * 0.40;
      pl = vec4<f32>(wxz.x, wy, wxz.y, 0.35 + r1 * 0.50);
      vs = vec4<f32>(wVelXZ.x, wvy, wVelXZ.y, 0.035 + r0 * 0.065);
    }
  }
  sprays[i].posLife = pl;
  sprays[i].velSize = vs;
}

// Project 3D fluid column onto 2D shoreline wetness & state textures for fsTerrain wet sand
// and seamless handoff with open-sea water.
@compute @workgroup_size(8, 8)
fn updateWet(@builtin(global_invocation_id) id: vec3<u32>) {
  let x = id.x;
  let z = id.y;
  if (x >= ${SHORE_NX}u || z >= ${SHORE_NZ}u) { return; }
  let ip = vec2<i32>(i32(x), i32(z));
  let u = (f32(x) + 0.5) / BED_NX * U.lu;
  let v = (f32(z) + 0.5) / BED_NZ * U.lv;
  let bi = textureLoad(bedTex, ip, 0).xy;
  let bed = bi.x;
  let wet0 = textureLoad(srcW, ip, 0);

  // Sample 3D FLIP grid column at (u, v) to measure water column presence & mean velocity
  let gx = min(u32(floor(u / U.lu * f32(U.gx))), U.gx - 1u);
  let gz = min(u32(floor(v / U.lv * f32(U.gz))), U.gz - 1u);
  let dy = U.ly / f32(U.gy);
  var topY = bed;
  var colW = 0.0;
  var meanV = vec2<f32>(0.0);
  var maxSp = 0.0;
  var colMass = 0.0;
  for (var iy = 0u; iy < U.gy; iy++) {
    let idx = cIdx(gx, iy, gz);
    let gv = gVel[idx];
    let mass = f32(atomicLoad(&acc[idx].w)) * INV_FP;
    let yCell = U.y0 + (f32(iy) + 0.5) * dy;
    if (yCell >= bed - dy * 0.5 && mass > 0.15) {
      colMass += mass;
    }
    if (gv.w > 0.5 && gv.w < 1.5) {
      topY = max(topY, yCell + 0.5 * dy);
      colW += 1.0;
      meanV += vec2<f32>(gv.x, gv.z);
      maxSp = max(maxSp, length(gv.xyz));
    }
  }
  var hCol = max(topY - bed, 0.0);
  if (colW > 0.0) { meanV /= colW; } else { hCol = 0.0; }
  // Include thin swash mass hugging the sand slope so wet-sand sheet never drops out
  if (hCol < 0.04 && colMass > 0.45 && bed > -0.15 && bed < 0.40) {
    hCol = max(hCol, min(colMass * 0.035, 0.09));
  }
  let wVel = U.along * meanV.x + U.sea * meanV.y;
  let foamCol = clamp(smoothstep(1.0, 3.4, maxSp) * smoothstep(0.015, 0.14, hCol) + smoothstep(0.5, 2.2, colMass) * smoothstep(-0.08, 0.12, bed) * 0.45, 0.0, 1.0);

  // Record smooth wet-sand sheet & subtle receding lace even from thin swash cells
  var wet = wet0.x * exp(-U.dt * 0.048);
  if (hCol > 0.012) { wet = max(wet, smoothstep(0.01, 0.10, hCol)); }
  if (bed < 0.0) { wet = 1.0; }
  var groundFoam = wet0.z * exp(-U.dt * 0.10);
  if (bed > -0.15 && hCol > 0.012 && hCol < 0.35) {
    groundFoam = max(groundFoam, foamCol * 0.85);
  }

  textureStore(dstS, ip, vec4<f32>(hCol, wVel.x, wVel.y, foamCol));
  textureStore(dstW, ip, vec4<f32>(wet, bed, groundFoam, 0.0));
}

@compute @workgroup_size(8, 8)
fn copyWet(@builtin(global_invocation_id) id: vec3<u32>) {
  let x = id.x;
  let z = id.y;
  if (x >= ${SHORE_NX}u || z >= ${SHORE_NZ}u) { return; }
  let ip = vec2<i32>(i32(x), i32(z));
  textureStore(dstW, ip, textureLoad(srcW, ip, 0));
}
`;
}

function fluidSsfrWgsl(msaaSamples) {
  const depthType = msaaSamples > 1 ? 'texture_depth_multisampled_2d' : 'texture_depth_2d';
  return `
struct FrameMin {
  viewProj: mat4x4<f32>,
  invViewProj: mat4x4<f32>,
  reflVP: mat4x4<f32>,
  camPos: vec3<f32>,
  time: f32,
  sunDir: vec3<f32>,
  under: f32,
  sunCol: vec3<f32>,
  exposure: f32,
  horiz: vec3<f32>,
  tanHalf: f32,
  right: vec3<f32>,
  aspect: f32,
  upv: vec3<f32>,
  clipBelow: f32,
  fwd: vec3<f32>,
  steps: f32,
  reflPos: vec3<f32>,
  cloudOct: f32,
  gridO: vec2<f32>,
  cover: f32,
  camDamp: f32,
  res: vec2<f32>,
  reflOn: f32,
  pad0: f32,
}
struct SplatU {
  origin: vec2<f32>,
  lu: f32,
  lv: f32,
  along: vec2<f32>,
  sea: vec2<f32>,
  pRad: f32,
  ssfrW: f32,
  ssfrH: f32,
  blurRad: f32,
}
struct Particle {
  posFoam: vec4<f32>,
  velFlag: vec4<f32>,
}
struct SprayP {
  posLife: vec4<f32>,
  velSize: vec4<f32>,
}

@group(0) @binding(0) var<uniform> F: FrameMin;
@group(1) @binding(0) var<uniform> S: SplatU;
@group(1) @binding(1) var<storage, read> parts: array<Particle>;
@group(1) @binding(2) var<storage, read> sprays: array<SprayP>;
@group(1) @binding(3) var sceneDepth: ${depthType};

struct SplatV {
  @builtin(position) clip: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) worldC: vec3<f32>,
  @location(2) info: vec4<f32>, // rad, foam, speed, edgeFade
}

@vertex fn vsSplat(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> SplatV {
  var quad = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0)
  );
  let c = quad[vi];
  let pf = parts[ii].posFoam;
  let vf = parts[ii].velFlag;
  var o: SplatV;
  o.uv = c;
  let coh = vf.w;
  if (coh < 0.08 || F.under > 0.7) {
    o.clip = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    o.worldC = vec3<f32>(0.0);
    o.info = vec4<f32>(0.0);
    return o;
  }
  let wxz = S.origin + S.along * pf.x + S.sea * pf.z;
  let worldC = vec3<f32>(wxz.x, pf.y, wxz.y);
  let dist = dot(worldC - F.camPos, F.fwd);
  if (dist < 1.8 || dist > 240.0) {
    o.clip = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    o.worldC = vec3<f32>(0.0);
    o.info = vec4<f32>(0.0);
    return o;
  }
  // Keep particle radius physical, cohesion-thinned, and tightly screen-space capped near camera
  // so foreground droplets never smear across the lower viewport.
  let nearFade = smoothstep(1.8, 4.2, dist);
  let rad = min(S.pRad * mix(0.65, 1.0, coh) * (1.0 + clamp(dist * 0.005, 0.0, 0.45)), dist * 0.042);
  let wp = worldC + F.right * (c.x * rad) + F.upv * (c.y * rad);
  o.clip = F.viewProj * vec4<f32>(wp, 1.0);
  o.worldC = worldC;
  let edgeU = smoothstep(0.4, 5.0, pf.x) * smoothstep(S.lu - 0.4, S.lu - 5.0, pf.x);
  let edgeV = smoothstep(S.lv - 0.4, S.lv - 5.2, pf.z);
  let speed = clamp(length(vf.xyz) * 0.22, 0.0, 1.5);
  o.info = vec4<f32>(rad, pf.w, speed, edgeU * edgeV * coh * nearFade);
  return o;
}

struct SplatOut {
  @builtin(frag_depth) zNdc: f32,
  @location(0) linZ: f32,
  @location(1) attr: vec4<f32>,
}

@fragment fn fsSplat(in: SplatV) -> SplatOut {
  let r2 = dot(in.uv, in.uv);
  if (r2 > 1.0 || in.info.w < 0.01) { discard; }
  let nz = sqrt(1.0 - r2);
  let rad = in.info.x;
  let wSurf = in.worldC + F.right * (in.uv.x * rad) + F.upv * (in.uv.y * rad) - F.fwd * (nz * rad);
  let cp = F.viewProj * vec4<f32>(wSurf, 1.0);
  if (cp.w <= 0.05) { discard; }
  let zNdc = cp.z / cp.w;
  if (zNdc < 0.0 || zNdc >= 1.0) { discard; }
  // Occlude cleanly against full-resolution opaque sceneDepth (terrain, rocks, palms)
  let uvFull = in.clip.xy / vec2<f32>(S.ssfrW, S.ssfrH);
  let pxScene = vec2<i32>(clamp(uvFull * F.res, vec2<f32>(0.0), F.res - 1.0));
  let scZ = textureLoad(sceneDepth, pxScene, 0);
  if (zNdc >= scZ) { discard; }
  var res: SplatOut;
  res.zNdc = zNdc;
  res.linZ = cp.w;
  res.attr = vec4<f32>(in.info.y, in.info.z, in.info.w, 1.0);
  return res;
}

@vertex fn vsThick(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> SplatV {
  var quad = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0)
  );
  let c = quad[vi];
  let pf = parts[ii].posFoam;
  let vf = parts[ii].velFlag;
  var o: SplatV;
  o.uv = c;
  let coh = vf.w;
  if (coh < 0.08 || F.under > 0.7) {
    o.clip = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    o.worldC = vec3<f32>(0.0);
    o.info = vec4<f32>(0.0);
    return o;
  }
  let wxz = S.origin + S.along * pf.x + S.sea * pf.z;
  let worldC = vec3<f32>(wxz.x, pf.y, wxz.y);
  let dist = dot(worldC - F.camPos, F.fwd);
  if (dist < 1.8 || dist > 240.0) {
    o.clip = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    o.worldC = vec3<f32>(0.0);
    o.info = vec4<f32>(0.0);
    return o;
  }
  let nearFade = smoothstep(1.8, 4.2, dist);
  let rad = min(S.pRad * 1.15 * mix(0.65, 1.0, coh) * (1.0 + clamp(dist * 0.005, 0.0, 0.45)), dist * 0.048);
  let wp = worldC + F.right * (c.x * rad) + F.upv * (c.y * rad);
  o.clip = F.viewProj * vec4<f32>(wp, 1.0);
  o.worldC = worldC;
  let edgeU = smoothstep(0.4, 5.0, pf.x) * smoothstep(S.lu - 0.4, S.lu - 5.0, pf.x);
  let edgeV = smoothstep(S.lv - 0.4, S.lv - 5.2, pf.z);
  o.info = vec4<f32>(rad, pf.w, 0.0, edgeU * edgeV * coh * nearFade);
  return o;
}

@fragment fn fsThick(in: SplatV) -> @location(0) vec4<f32> {
  let r2 = dot(in.uv, in.uv);
  if (r2 > 1.0 || in.info.w < 0.01) { discard; }
  let cp = F.viewProj * vec4<f32>(in.worldC, 1.0);
  if (cp.w <= 0.05) { discard; }
  let zNdc = cp.z / cp.w;
  let uvFull = in.clip.xy / vec2<f32>(S.ssfrW, S.ssfrH);
  let pxScene = vec2<i32>(clamp(uvFull * F.res, vec2<f32>(0.0), F.res - 1.0));
  let scZ = textureLoad(sceneDepth, pxScene, 0);
  if (zNdc >= scZ) { discard; }
  let k = (1.0 - r2);
  let w = k * k;
  let thick = w * in.info.x * 0.48;
  return vec4<f32>(thick, thick * in.info.y, thick * in.info.w, w);
}

struct SprayV {
  @builtin(position) clip: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) alpha: f32,
  @location(2) dist: f32,
}

@vertex fn vsSpray(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> SprayV {
  var quad = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0)
  );
  let c = quad[vi];
  let pl = sprays[ii].posLife;
  let vs = sprays[ii].velSize;
  var o: SprayV;
  o.uv = c;
  if (pl.w <= 0.01 || F.under > 0.65) {
    o.clip = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    o.alpha = 0.0;
    o.dist = 0.0;
    return o;
  }
  let d = dot(pl.xyz - F.camPos, F.fwd);
  if (d < 0.4 || d > 190.0) {
    o.clip = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    o.alpha = 0.0;
    o.dist = 0.0;
    return o;
  }
  let lifeFade = clamp(pl.w * 2.2, 0.0, 1.0) * smoothstep(0.0, 0.25, pl.w);
  let rad = vs.w * (1.0 + (1.0 - clamp(pl.w, 0.0, 1.0)) * 1.6);
  let wp = pl.xyz + F.right * (c.x * rad) + F.upv * (c.y * rad);
  o.clip = F.viewProj * vec4<f32>(wp, 1.0);
  o.alpha = lifeFade * 0.62 * smoothstep(185.0, 25.0, d);
  o.dist = d;
  return o;
}

@fragment fn fsSpray(in: SprayV) -> @location(0) vec4<f32> {
  let r2 = dot(in.uv, in.uv);
  if (r2 > 1.0 || in.alpha < 0.01) { discard; }
  let pxScene = vec2<i32>(clamp(in.clip.xy, vec2<f32>(0.0), F.res - 1.0));
  let scZ = textureLoad(sceneDepth, pxScene, 0);
  if (in.clip.z >= scZ) { discard; }
  let core = exp(-r2 * 3.4) * (1.0 - r2);
  let sunLift = clamp(F.sunDir.y * 1.8 + 0.35, 0.25, 1.15);
  let litCol = mix(F.horiz * 0.9, vec3<f32>(0.97, 0.99, 1.0) * (0.65 + 0.45 * F.sunCol), 0.72) * sunLift;
  let col = clamp(litCol / (vec3<f32>(1.0) + litCol * 0.45), vec3<f32>(0.0), vec3<f32>(1.0));
  return vec4<f32>(col, core * in.alpha);
}
`;
}

function fluidBlurWgsl() {
  return `
struct BlurU {
  dirX: i32,
  dirY: i32,
  rad: i32,
  w: i32,
  h: i32,
  pad0: i32,
  pad1: i32,
  pad2: i32,
}
@group(0) @binding(0) var<uniform> B: BlurU;
@group(0) @binding(1) var srcZ: texture_2d<f32>;
@group(0) @binding(2) var srcA: texture_2d<f32>;
@group(0) @binding(3) var dstZ: texture_storage_2d<r32float, write>;
@group(0) @binding(4) var dstA: texture_storage_2d<rgba16float, write>;

// Narrow-range bilateral depth blur: smooths individual spheres into a continuous
// glossy 3D fluid surface while keeping overhanging curling wave silhouettes razor-sharp.
@compute @workgroup_size(8, 8)
fn blurAxis(@builtin(global_invocation_id) id: vec3<u32>) {
  let x = i32(id.x);
  let y = i32(id.y);
  if (x >= B.w || y >= B.h) { return; }
  let ip = vec2<i32>(x, y);
  let z0 = textureLoad(srcZ, ip, 0).x;
  let a0 = textureLoad(srcA, ip, 0);
  if (z0 <= 0.001) {
    textureStore(dstZ, ip, vec4<f32>(0.0, 0.0, 0.0, 0.0));
    textureStore(dstA, ip, vec4<f32>(0.0, 0.0, 0.0, 0.0));
    return;
  }
  let rad = B.rad;
  let sigS = max(f32(rad) * 0.52, 1.2);
  let inv2S2 = 0.5 / (sigS * sigS);
  // Tight narrow-range bilateral depth sigma: fuses adjacent fluid particles on the wave face
  // while never bridging air gaps or smearing wave silhouettes.
  let sigZ = max(0.14, z0 * 0.014);
  let inv2Z2 = 0.5 / (sigZ * sigZ);
  let maxJump = sigZ * 2.2;

  var sumZ = z0;
  var sumA = a0;
  var sumW = 1.0;

  for (var k = -rad; k <= rad; k++) {
    if (k == 0) { continue; }
    let np = clamp(ip + vec2<i32>(B.dirX * k, B.dirY * k), vec2<i32>(0), vec2<i32>(B.w - 1, B.h - 1));
    let zn = textureLoad(srcZ, np, 0).x;
    if (zn <= 0.001) { continue; }
    let dz = zn - z0;
    if (abs(dz) > maxJump) { continue; }
    let fk = f32(k);
    let w = exp(-fk * fk * inv2S2 - dz * dz * inv2Z2);
    sumZ += zn * w;
    sumA += textureLoad(srcA, np, 0) * w;
    sumW += w;
  }
  let invW = 1.0 / sumW;
  textureStore(dstZ, ip, vec4<f32>(sumZ * invW, 0.0, 0.0, 0.0));
  textureStore(dstA, ip, sumA * invW);
}
`;
}

async function createShore(device, world, anchor, oceanArrView, rocks, opts) {
  const nx = SHORE_NX, nz = SHORE_NZ;
  const lu = FLUID_LU, lv = FLUID_LV;
  const dx = lu / nx, dv = lv / nz;
  const seaX = anchor.fx, seaZ = anchor.fz;
  const alongX = -seaZ, alongZ = seaX;
  const originX = anchor.x - alongX * 14.0 - seaX * 9.0;
  const originZ = anchor.z - alongZ * 14.0 - seaZ * 9.0;

  const msaa = (opts && opts.msaa) || 1;
  const swapFmt = (opts && opts.swapFormat) || 'bgra8unorm';
  const geoLayout = opts && opts.geoLayout;
  const initQ = (opts && opts.fluidQuality) || 'med';

  // Build exact bathymetry + signed distance from local waterline (bed = 0)
  const bedData = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = originX + alongX * (i + 0.5) * dx + seaX * (j + 0.5) * dv;
      const z = originZ + alongZ * (i + 0.5) * dx + seaZ * (j + 0.5) * dv;
      let h = fieldSample(world, x, z);
      const band = smooth01(1.1, 0.15, h) * smooth01(-1.1, -0.15, h);
      const cusp = (vnoise(x * 0.11, z * 0.11 + 3.0) - 0.5) * 0.18
        + (vnoise(x * 0.29, z * 0.29 + 8.0) - 0.5) * 0.08;
      h += cusp * band;
      bedData[(j * nx + i) * 2] = h;
    }
  }
  if (rocks && rocks.length) {
    for (let r = 0; r < rocks.length; r += 4) {
      const rx = rocks[r], rz = rocks[r + 1], peak = rocks[r + 2], rad = Math.max(rocks[r + 3], 0.25);
      const dOx = rx - originX, dOz = rz - originZ;
      const fi = (dOx * alongX + dOz * alongZ) / dx;
      const fj = (dOx * seaX + dOz * seaZ) / dv;
      const i0 = Math.max(0, Math.floor(fi - rad / dx - 1));
      const i1 = Math.min(nx - 1, Math.ceil(fi + rad / dx + 1));
      const j0 = Math.max(0, Math.floor(fj - rad / dv - 1));
      const j1 = Math.min(nz - 1, Math.ceil(fj + rad / dv + 1));
      const r2 = rad * rad;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const x = originX + alongX * (i + 0.5) * dx + seaX * (j + 0.5) * dv;
          const z = originZ + alongZ * (i + 0.5) * dx + seaZ * (j + 0.5) * dv;
          const d2 = (x - rx) * (x - rx) + (z - rz) * (z - rz);
          if (d2 >= r2) continue;
          const t = 1 - d2 / r2;
          const mound = peak * (t * t * (3 - 2 * t));
          const o = (j * nx + i) * 2;
          if (mound > bedData[o]) bedData[o] = mound;
        }
      }
    }
  }
  // Compute signed seaward distance sDist from local bed=0 shoreline contour per column
  for (let i = 0; i < nx; i++) {
    let jShore = 0;
    for (let j = nz - 1; j >= 0; j--) {
      if (bedData[(j * nx + i) * 2] >= 0.0) { jShore = j + 0.5; break; }
    }
    for (let j = 0; j < nz; j++) {
      bedData[(j * nx + i) * 2 + 1] = (j + 0.5 - jShore) * dv;
    }
  }

  const bedTex = device.createTexture({
    size: [nx, nz],
    format: 'rg32float',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
  });
  device.queue.writeTexture(
    { texture: bedTex },
    bedData,
    { bytesPerRow: nx * 8, rowsPerImage: nz },
    { width: nx, height: nz }
  );

  // 2D footprint state & wet textures (still consumed by fsTerrain wet-sand darkening & fsWater handoff)
  const simUsage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING;
  const stateTex = device.createTexture({ size: [nx, nz], format: 'rgba16float', usage: simUsage });
  const wetTex = [0, 1].map(() => device.createTexture({ size: [nx, nz], format: 'rgba16float', usage: simUsage }));
  const wetShow = device.createTexture({ size: [nx, nz], format: 'rgba16float', usage: simUsage });

  // 3D FLIP GPU buffers (allocated once at max capacity so live quality switching needs no reload)
  const mkStorage = (bytes) => device.createBuffer({ size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC });
  const partBuf = mkStorage(FLUID_MAX_P * 32);
  const sprayBuf = mkStorage(FLUID_MAX_SPRAY * 32);
  const accBuf = mkStorage(FLUID_MAX_CELLS * 16);
  const velBuf = mkStorage(FLUID_MAX_CELLS * 16);
  const oldBuf = mkStorage(FLUID_MAX_CELLS * 16);
  const pBufA = mkStorage(FLUID_MAX_CELLS * 4);
  const pBufB = mkStorage(FLUID_MAX_CELLS * 4);

  const fluidUBuf = device.createBuffer({ size: 96, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const splatUBuf = device.createBuffer({ size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const blurUBufH = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const blurUBufV = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  // ShoreU uniform buffer (144 bytes, matches SH in shaders.js so geoLayout binding 5 stays intact!)
  const shoreUBuf = device.createBuffer({ size: 144, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

  const simMod = device.createShaderModule({ code: fluidSimWgsl() });
  const ssfrMod = device.createShaderModule({ code: fluidSsfrWgsl(msaa) });
  const blurMod = device.createShaderModule({ code: fluidBlurWgsl() });

  for (const [label, mod] of [['fluidSim', simMod], ['fluidSsfr', ssfrMod], ['fluidBlur', blurMod]]) {
    const info = await mod.getCompilationInfo();
    const errs = info.messages.filter((m) => m.type === 'error');
    if (errs.length) throw new Error(label + ': ' + errs.map((e) => e.lineNum + ':' + e.message).join('\n'));
  }

  const CS = GPUShaderStage.COMPUTE;
  const simLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: CS, buffer: { type: 'uniform' } },
      { binding: 1, visibility: CS, buffer: { type: 'storage' } },
      { binding: 2, visibility: CS, buffer: { type: 'storage' } },
      { binding: 3, visibility: CS, buffer: { type: 'storage' } },
      { binding: 4, visibility: CS, buffer: { type: 'storage' } },
      { binding: 5, visibility: CS, buffer: { type: 'storage' } },
      { binding: 6, visibility: CS, buffer: { type: 'storage' } },
      { binding: 7, visibility: CS, buffer: { type: 'storage' } },
      { binding: 8, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
      { binding: 9, visibility: CS, texture: { sampleType: 'float', viewDimension: '2d-array' } },
      { binding: 10, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
      { binding: 11, visibility: CS, storageTexture: { access: 'write-only', format: 'rgba16float' } },
      { binding: 12, visibility: CS, storageTexture: { access: 'write-only', format: 'rgba16float' } }
    ]
  });
  const simPL = device.createPipelineLayout({ bindGroupLayouts: [simLayout] });
  const mkCP = (mod, ep, pl) => device.createComputePipeline({ layout: pl, compute: { module: mod, entryPoint: ep } });
  const cPipes = {
    seedParts: mkCP(simMod, 'seedParts', simPL),
    seedSprays: mkCP(simMod, 'seedSprays', simPL),
    clearGrid: mkCP(simMod, 'clearGrid', simPL),
    p2g: mkCP(simMod, 'p2g', simPL),
    gridForces: mkCP(simMod, 'gridForces', simPL),
    computeDiv: mkCP(simMod, 'computeDiv', simPL),
    jacobiAtoB: mkCP(simMod, 'jacobiAtoB', simPL),
    jacobiBtoA: mkCP(simMod, 'jacobiBtoA', simPL),
    projectVel: mkCP(simMod, 'projectVel', simPL),
    g2pAdvect: mkCP(simMod, 'g2pAdvect', simPL),
    stepSprays: mkCP(simMod, 'stepSprays', simPL),
    updateWet: mkCP(simMod, 'updateWet', simPL),
    copyWet: mkCP(simMod, 'copyWet', simPL)
  };

  const bedView = bedTex.createView();
  const stateView = stateTex.createView();
  const wetViews = [wetTex[0].createView(), wetTex[1].createView()];
  const wetShowView = wetShow.createView();
  const makeSimBG = (srcW, dstW) => device.createBindGroup({
    layout: simLayout,
    entries: [
      { binding: 0, resource: { buffer: fluidUBuf } },
      { binding: 1, resource: { buffer: partBuf } },
      { binding: 2, resource: { buffer: sprayBuf } },
      { binding: 3, resource: { buffer: accBuf } },
      { binding: 4, resource: { buffer: velBuf } },
      { binding: 5, resource: { buffer: oldBuf } },
      { binding: 6, resource: { buffer: pBufA } },
      { binding: 7, resource: { buffer: pBufB } },
      { binding: 8, resource: bedView },
      { binding: 9, resource: oceanArrView },
      { binding: 10, resource: srcW },
      { binding: 11, resource: dstW },
      { binding: 12, resource: stateView }
    ]
  });
  const simBGs = [makeSimBG(wetViews[0], wetViews[1]), makeSimBG(wetViews[1], wetViews[0])];
  const wetCopyBG = [makeSimBG(wetViews[0], wetShowView), makeSimBG(wetViews[1], wetShowView)];

  // SSFR bilateral blur compute layout & pipeline
  const blurLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: CS, buffer: { type: 'uniform' } },
      { binding: 1, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
      { binding: 2, visibility: CS, texture: { sampleType: 'unfilterable-float' } },
      { binding: 3, visibility: CS, storageTexture: { access: 'write-only', format: 'r32float' } },
      { binding: 4, visibility: CS, storageTexture: { access: 'write-only', format: 'rgba16float' } }
    ]
  });
  const blurPipe = mkCP(blurMod, 'blurAxis', device.createPipelineLayout({ bindGroupLayouts: [blurLayout] }));

  // SSFR splat, thickness, and spray render pipelines
  const VS = GPUShaderStage.VERTEX, FS = GPUShaderStage.FRAGMENT;
  const ssfrLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: VS | FS, buffer: { type: 'uniform' } },
      { binding: 1, visibility: VS, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility: VS, buffer: { type: 'read-only-storage' } },
      { binding: 3, visibility: FS, texture: { sampleType: 'depth', multisampled: msaa > 1 } }
    ]
  });
  const ssfrPL = device.createPipelineLayout({ bindGroupLayouts: [geoLayout, ssfrLayout] });
  const splatPipe = device.createRenderPipeline({
    layout: ssfrPL,
    vertex: { module: ssfrMod, entryPoint: 'vsSplat' },
    fragment: { module: ssfrMod, entryPoint: 'fsSplat', targets: [{ format: 'r32float' }, { format: 'rgba16float' }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' }
  });
  const thickPipe = device.createRenderPipeline({
    layout: ssfrPL,
    vertex: { module: ssfrMod, entryPoint: 'vsThick' },
    fragment: {
      module: ssfrMod,
      entryPoint: 'fsThick',
      targets: [{
        format: 'rgba16float',
        blend: {
          color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
          alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' }
        }
      }]
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' }
  });
  const sprayPipe = device.createRenderPipeline({
    layout: ssfrPL,
    vertex: { module: ssfrMod, entryPoint: 'vsSpray' },
    fragment: {
      module: ssfrMod,
      entryPoint: 'fsSpray',
      targets: [{
        format: swapFmt,
        blend: {
          color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' }
        }
      }]
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'always' }
  });

  // SSFR offscreen textures (created & resized with viewport)
  let ssfrW = 2, ssfrH = 2;
  let ssfrDepthTex = null, ssfrDepthView = null;
  let ssfrZA = null, ssfrZB = null, ssfrZViewA = null, ssfrZViewB = null;
  let ssfrAA = null, ssfrAB = null, ssfrAViewA = null, ssfrAViewB = null;
  let ssfrThickTex = null, ssfrThickView = null;
  let ssfrBG = null, blurBGH = null, blurBGV = null;
  let lastSceneDepth = null, lastViewW = 2, lastViewH = 2;

  let preset = FLUID_PRESETS[initQ] || FLUID_PRESETS.med;
  let debugMode = (opts && opts.fdebug) || 0; // 0=normal, 1=depth/height/thick, 2=raw particle dots
  let needsReseed = false;
  let wetPing = 0;
  let stepCounter = 0;

  const fuBuf = new ArrayBuffer(96);
  const fuF = new Float32Array(fuBuf);
  const fuU = new Uint32Array(fuBuf);
  const suF = new Float32Array(12);
  const shF = new Float32Array(36);
  const blurH = new Int32Array(8);
  const blurV = new Int32Array(8);

  shF[0] = originX; shF[1] = originZ; shF[2] = dx; shF[3] = nx;
  shF[4] = alongX; shF[5] = alongZ; shF[6] = seaX; shF[7] = seaZ;
  shF[13] = nz;

  function allocateSSFR(viewW, viewH, sceneDepthView) {
    lastViewW = viewW;
    lastViewH = viewH;
    lastSceneDepth = sceneDepthView;
    const sc = preset.ssfrScale > 0 ? preset.ssfrScale : 0.5;
    const nw = Math.max(8, Math.round(viewW * sc));
    const nh = Math.max(8, Math.round(viewH * sc));
    const sizeChanged = (nw !== ssfrW || nh !== ssfrH || !ssfrZA);
    if (sizeChanged) {
      ssfrW = nw; ssfrH = nh;
      for (const t of [ssfrDepthTex, ssfrZA, ssfrZB, ssfrAA, ssfrAB, ssfrThickTex]) {
        if (t) t.destroy();
      }
      ssfrDepthTex = device.createTexture({ size: [ssfrW, ssfrH], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT });
      ssfrDepthView = ssfrDepthTex.createView();
      const zUsage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING;
      ssfrZA = device.createTexture({ size: [ssfrW, ssfrH], format: 'r32float', usage: zUsage });
      ssfrZB = device.createTexture({ size: [ssfrW, ssfrH], format: 'r32float', usage: zUsage });
      ssfrZViewA = ssfrZA.createView();
      ssfrZViewB = ssfrZB.createView();
      ssfrAA = device.createTexture({ size: [ssfrW, ssfrH], format: 'rgba16float', usage: zUsage });
      ssfrAB = device.createTexture({ size: [ssfrW, ssfrH], format: 'rgba16float', usage: zUsage });
      ssfrAViewA = ssfrAA.createView();
      ssfrAViewB = ssfrAB.createView();
      ssfrThickTex = device.createTexture({ size: [ssfrW, ssfrH], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      ssfrThickView = ssfrThickTex.createView();

      blurBGH = device.createBindGroup({
        layout: blurLayout,
        entries: [
          { binding: 0, resource: { buffer: blurUBufH } },
          { binding: 1, resource: ssfrZViewA },
          { binding: 2, resource: ssfrAViewA },
          { binding: 3, resource: ssfrZViewB },
          { binding: 4, resource: ssfrAViewB }
        ]
      });
      blurBGV = device.createBindGroup({
        layout: blurLayout,
        entries: [
          { binding: 0, resource: { buffer: blurUBufV } },
          { binding: 1, resource: ssfrZViewB },
          { binding: 2, resource: ssfrAViewB },
          { binding: 3, resource: ssfrZViewA },
          { binding: 4, resource: ssfrAViewA }
        ]
      });
    }
    if (sceneDepthView) {
      ssfrBG = device.createBindGroup({
        layout: ssfrLayout,
        entries: [
          { binding: 0, resource: { buffer: splatUBuf } },
          { binding: 1, resource: { buffer: partBuf } },
          { binding: 2, resource: { buffer: sprayBuf } },
          { binding: 3, resource: sceneDepthView }
        ]
      });
    }
    return sizeChanged;
  }

  function writeUniforms(time, dt) {
    const seaAmp = wp.amp * (typeof env !== 'undefined' ? env.sea : 1);
    const windSpd = typeof env !== 'undefined' ? env.wind : 4;
    const windAng = wp.dir;
    fuF[0] = originX; fuF[1] = originZ; fuF[2] = lu; fuF[3] = lv;
    fuF[4] = alongX; fuF[5] = alongZ; fuF[6] = seaX; fuF[7] = seaZ;
    fuF[8] = FLUID_Y0; fuF[9] = FLUID_LY; fuF[10] = time; fuF[11] = dt;
    fuF[12] = seaAmp; fuF[13] = wp.spd; fuF[14] = wp.dir; fuF[15] = Math.max(wp.frq, 0.25);
    fuU[16] = preset.gx; fuU[17] = preset.gy; fuU[18] = preset.gz; fuU[19] = preset.particles;
    fuU[20] = preset.spray; fuU[21] = (++stepCounter) >>> 0;
    fuF[22] = Math.cos(windAng) * windSpd; fuF[23] = Math.sin(windAng) * windSpd;
    device.queue.writeBuffer(fluidUBuf, 0, fuBuf);

    suF[0] = originX; suF[1] = originZ; suF[2] = lu; suF[3] = lv;
    suF[4] = alongX; suF[5] = alongZ; suF[6] = seaX; suF[7] = seaZ;
    suF[8] = debugMode === 2 ? 0.09 : preset.pRad; suF[9] = ssfrW; suF[10] = ssfrH; suF[11] = debugMode === 2 ? 0 : preset.blurRad;
    device.queue.writeBuffer(splatUBuf, 0, suF);

    blurH[0] = 1; blurH[1] = 0; blurH[2] = debugMode === 2 ? 0 : preset.blurRad; blurH[3] = ssfrW; blurH[4] = ssfrH;
    blurV[0] = 0; blurV[1] = 1; blurV[2] = debugMode === 2 ? 0 : preset.blurRad; blurV[3] = ssfrW; blurV[4] = ssfrH;
    device.queue.writeBuffer(blurUBufH, 0, blurH);
    device.queue.writeBuffer(blurUBufV, 0, blurV);

    // Keep SH uniform synced for shaders.js (SH.pad = fluidOn, SH.dx/nx/nz match shore domain!)
    shF[2] = dx; shF[3] = nx; shF[8] = time; shF[9] = dt;
    shF[10] = seaAmp; shF[11] = wp.spd; shF[12] = wp.dir;
    shF[13] = nz; shF[14] = Math.max(wp.frq, 0.25);
    shF[15] = preset.particles > 0 ? (debugMode ? (1.0 + debugMode) : 1.0) : 0.0; // SH.pad = 1 normal, 2 depth dbg, 3 pos dbg
    // Store dv in waves[0].x for shaders.js exact cross-shore transform if needed, plus wave params
    for (let i = 0; i < 4; i++) {
      const w = WAVES[i];
      const L = Math.hypot(w[0], w[1]) || 1;
      shF[16 + i * 4] = w[0] / L; shF[17 + i * 4] = w[1] / L;
      shF[18 + i * 4] = w[2]; shF[19 + i * 4] = w[3];
      shF[32 + i] = w[4];
    }
    device.queue.writeBuffer(shoreUBuf, 0, shF);
  }

  function encodeStep(enc, time, dt) {
    if (preset.particles === 0) {
      writeUniforms(time, dt);
      return;
    }
    const subDt = Math.min(dt, 0.024);
    writeUniforms(time, subDt);
    const cp = enc.beginComputePass();
    const bg = simBGs[wetPing];
    cp.setBindGroup(0, bg);
    if (needsReseed) {
      cp.setPipeline(cPipes.seedParts);
      cp.dispatchWorkgroups(Math.ceil(FLUID_MAX_P / 256));
      cp.setPipeline(cPipes.seedSprays);
      cp.dispatchWorkgroups(Math.ceil(FLUID_MAX_SPRAY / 256));
      needsReseed = false;
    }
    const totalCells = preset.gx * preset.gy * preset.gz;
    const wgCells = Math.ceil(totalCells / 256);
    const wgParts = Math.ceil(preset.particles / 256);
    const gx4 = Math.ceil(preset.gx / 4), gy4 = Math.ceil(preset.gy / 4), gz4 = Math.ceil(preset.gz / 4);

    cp.setPipeline(cPipes.clearGrid); cp.dispatchWorkgroups(wgCells);
    cp.setPipeline(cPipes.p2g); cp.dispatchWorkgroups(wgParts);
    cp.setPipeline(cPipes.gridForces); cp.dispatchWorkgroups(gx4, gy4, gz4);
    cp.setPipeline(cPipes.computeDiv); cp.dispatchWorkgroups(gx4, gy4, gz4);
    const pairs = Math.max(2, Math.floor(preset.iters / 2));
    for (let k = 0; k < pairs; k++) {
      cp.setPipeline(cPipes.jacobiAtoB); cp.dispatchWorkgroups(gx4, gy4, gz4);
      cp.setPipeline(cPipes.jacobiBtoA); cp.dispatchWorkgroups(gx4, gy4, gz4);
    }
    cp.setPipeline(cPipes.projectVel); cp.dispatchWorkgroups(gx4, gy4, gz4);
    cp.setPipeline(cPipes.g2pAdvect); cp.dispatchWorkgroups(wgParts);
    if (preset.spray > 0) {
      cp.setPipeline(cPipes.stepSprays);
      cp.dispatchWorkgroups(Math.ceil(preset.spray / 256));
    }
    cp.setPipeline(cPipes.updateWet);
    cp.dispatchWorkgroups(nx / 8, nz / 8);
    wetPing = 1 - wetPing;
    // Copy updated wetness into wetShowView for stable fragment reading
    cp.setBindGroup(0, wetCopyBG[wetPing]);
    cp.setPipeline(cPipes.copyWet);
    cp.dispatchWorkgroups(nx / 8, nz / 8);
    cp.end();
  }

  function seed(enc) {
    needsReseed = true;
    writeUniforms(0, 0.02);
    if (preset.particles === 0) return;
    const cp = enc.beginComputePass();
    cp.setBindGroup(0, simBGs[0]);
    cp.setPipeline(cPipes.seedParts);
    cp.dispatchWorkgroups(Math.ceil(FLUID_MAX_P / 256));
    cp.setPipeline(cPipes.seedSprays);
    cp.dispatchWorkgroups(Math.ceil(FLUID_MAX_SPRAY / 256));
    cp.end();
    needsReseed = false;
  }

  function encodeSSFR(enc, geoBG) {
    if (!ssfrBG || !ssfrZViewA) return;
    // Always clear SSFR buffers even when off so fsFluidShade safely discards.
    const sp = enc.beginRenderPass({
      colorAttachments: [
        { view: ssfrZViewA, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] },
        { view: ssfrAViewA, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }
      ],
      depthStencilAttachment: { view: ssfrDepthView, depthClearValue: 1.0, depthLoadOp: 'clear', depthStoreOp: 'store' }
    });
    if (preset.particles > 0) {
      sp.setPipeline(splatPipe);
      sp.setBindGroup(0, geoBG);
      sp.setBindGroup(1, ssfrBG);
      sp.draw(6, preset.particles);
    }
    sp.end();

    const tp = enc.beginRenderPass({
      colorAttachments: [{ view: ssfrThickView, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }]
    });
    if (preset.particles > 0) {
      tp.setPipeline(thickPipe);
      tp.setBindGroup(0, geoBG);
      tp.setBindGroup(1, ssfrBG);
      tp.draw(6, preset.particles);
    }
    tp.end();

    if (preset.particles > 0 && preset.blurRad > 0 && debugMode !== 2) {
      const bp = enc.beginComputePass();
      bp.setPipeline(blurPipe);
      const bx = Math.ceil(ssfrW / 8), by = Math.ceil(ssfrH / 8);
      // 1 clean separable H+V narrow-range bilateral pass: smooth surface without fogging silhouettes
      bp.setBindGroup(0, blurBGH); bp.dispatchWorkgroups(bx, by);
      bp.setBindGroup(0, blurBGV); bp.dispatchWorkgroups(bx, by);
      bp.end();
    }
  }

  function drawSpray(pass, geoBG) {
    if (preset.spray <= 0 || !ssfrBG) return;
    pass.setPipeline(sprayPipe);
    pass.setBindGroup(0, geoBG);
    pass.setBindGroup(1, ssfrBG);
    pass.draw(6, preset.spray);
  }

  function setQuality(level) {
    const next = FLUID_PRESETS[level];
    if (!next) return false;
    if (next.name === preset.name) return false;
    preset = next;
    needsReseed = preset.particles > 0;
    if (lastSceneDepth) allocateSSFR(lastViewW, lastViewH, lastSceneDepth);
    return true;
  }

  function getStats() {
    return {
      quality: preset.name,
      particles: preset.particles,
      sprayParticles: preset.spray,
      grid: [preset.gx, preset.gy, preset.gz],
      cells: preset.gx * preset.gy * preset.gz,
      jacobiIters: preset.iters,
      ssfrRes: [ssfrW, ssfrH],
      domainMeters: [lu, FLUID_LY, lv]
    };
  }

  async function dumpParticles(camPos) {
    const n = preset.particles;
    if (!n) return null;
    const bytes = n * 32;
    const stg = device.createBuffer({ size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = device.createCommandEncoder();
    enc.copyBufferToBuffer(partBuf, 0, stg, 0, bytes);
    device.queue.submit([enc.finish()]);
    await stg.mapAsync(GPUMapMode.READ);
    const f = new Float32Array(stg.getMappedRange().slice(0));
    stg.unmap(); stg.destroy();
    const ys = [], foams = [], dists = [], spds = [], vs = [];
    let active = 0, gt1 = 0, gt15 = 0, gt2 = 0, gt25 = 0, near5 = 0, near10 = 0;
    for (let i = 0; i < n; i++) {
      const u = f[i * 8], y = f[i * 8 + 1], v = f[i * 8 + 2], fm = f[i * 8 + 3];
      const vx = f[i * 8 + 4], vy = f[i * 8 + 5], vz = f[i * 8 + 6], fl = f[i * 8 + 7];
      if (fl < 0) continue;
      active++;
      const wx = originX + alongX * u + seaX * v;
      const wz = originZ + alongZ * u + seaZ * v;
      const d = camPos ? Math.hypot(wx - camPos[0], y - camPos[1], wz - camPos[2]) : 0;
      ys.push(y); foams.push(fm); dists.push(d); spds.push(Math.hypot(vx, vy, vz)); vs.push(v);
      if (y > 1.0) gt1++; if (y > 1.5) gt15++; if (y > 2.0) gt2++; if (y > 2.5) gt25++;
      if (d < 5) near5++; if (d < 10) near10++;
    }
    const pct = (arr, p) => { arr.sort((a, b) => a - b); return +arr[Math.min(arr.length - 1, Math.floor(arr.length * p))].toFixed(3); };
    const stat = (arr) => arr.length ? { min: pct(arr, 0), p10: pct(arr, 0.1), p50: pct(arr, 0.5), p90: pct(arr, 0.9), p99: pct(arr, 0.99), max: pct(arr, 1) } : null;
    return {
      active, n,
      origin: [+originX.toFixed(2), +originZ.toFixed(2)],
      anchor: [+anchor.x.toFixed(2), +anchor.z.toFixed(2), +anchor.h.toFixed(2)],
      along: [+alongX.toFixed(3), +alongZ.toFixed(3)],
      sea: [+seaX.toFixed(3), +seaZ.toFixed(3)],
      camPos: camPos ? camPos.map((x) => +x.toFixed(2)) : null,
      y: stat(ys), v: stat(vs), foam: stat(foams), speed: stat(spds), distToCam: stat(dists),
      counts: { gt1, gt15, gt2, gt25, near5, near10 }
    };
  }

  return {
    ubuf: shoreUBuf,
    stateView: stateView,
    wetView: wetShowView,
    get zView() { return ssfrZViewA; },
    get attrView() { return ssfrAViewA; },
    get thickView() { return ssfrThickView; },
    module: simMod,
    solverSteps: ['p2g', 'gridForces', 'jacobi', 'projectVel', 'g2pAdvect'],
    seed: seed,
    encode: encodeStep,
    resize: allocateSSFR,
    encodeSSFR: encodeSSFR,
    drawSpray: drawSpray,
    setQuality: setQuality,
    getStats: getStats,
    dumpParticles: dumpParticles,
    setDebug: (m) => { debugMode = m | 0; }
  };
}
