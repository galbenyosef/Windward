// Primary ocean: Noniv/web-ocean Tessendorf core on Windward's WebGPU path.
// 1:1 — JONSWAP+Donelan-Banner+swell, capillary ω²=gk+σk³, chop λ, Jacobian J.
// Adapted — 3×128² tiles (not 6×256), spatial Dx=-λ∇η (not dual spectral FFT),
// Windward disk mesh + SWE shore ownership (not CDLOD / open-ocean-only).

const OCEAN_N = 128;
const OCEAN_CHOP = 1.25; // web-ocean misc.x default

const OCEAN_TAP_WGSL = `
fn oceanTap(tex: texture_2d<f32>, p: vec2<f32>) -> vec4<f32> {
  let q = fract(p) * ${OCEAN_N}.0;
  let i = vec2<i32>(floor(q));
  let f = fract(q);
  let j = (i + 1) & vec2<i32>(${OCEAN_N - 1});
  let k = i & vec2<i32>(${OCEAN_N - 1});
  return mix(mix(textureLoad(tex, k, 0), textureLoad(tex, vec2<i32>(j.x, k.y), 0), f.x),
             mix(textureLoad(tex, vec2<i32>(k.x, j.y), 0), textureLoad(tex, j, 0), f.x), f.y);
}
// Tile slopes live in the rotated spectrum frame. R^T brings ∂η back to world XZ
// so chop leans the crest along the swell, not along world X.
fn oceanGradWorld(g: vec2<f32>, ang: f32) -> vec2<f32> {
  let cs = cos(ang);
  let sn = sin(ang);
  return vec2<f32>(cs * g.x + sn * g.y, -sn * g.x + cs * g.y);
}
`;

const OCEAN_WGSL = `
struct OceanU {
  time: f32,
  size: f32,
  chop: f32,
  pad1: f32,
}
@group(0) @binding(0) var<storage, read> h0s: array<vec2<f32>>;
@group(0) @binding(1) var<storage, read_write> spec: array<vec2<f32>>;
@group(0) @binding(2) var<uniform> U: OceanU;
@group(0) @binding(3) var outTex: texture_storage_2d<rgba16float, write>;

const ON: u32 = 128u;
const OLOG: u32 = 7u;
const TAU: f32 = 6.28318530718;
const GRAV: f32 = 9.81;
const SURF: f32 = 7.4e-5;

fn cmul(a: vec2<f32>, b: vec2<f32>) -> vec2<f32> {
  return vec2<f32>(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}
fn brev7(x: u32) -> u32 {
  var v = x & 0xffu;
  v = ((v & 0x55u) << 1u) | ((v & 0xaau) >> 1u);
  v = ((v & 0x33u) << 2u) | ((v & 0xccu) >> 2u);
  v = ((v & 0x0fu) << 4u) | ((v & 0xf0u) >> 4u);
  return (v >> 1u) & 0x7fu;
}
fn k_of(i: u32, size: f32) -> f32 {
  var n = i32(i);
  if (n >= 64) { n = n - 128; }
  return f32(n) * TAU / size;
}
fn omegaOf(k: f32) -> f32 { return sqrt(GRAV * k + SURF * k * k * k); }

@compute @workgroup_size(16, 16)
fn evolve(@builtin(global_invocation_id) id: vec3<u32>) {
  let x = id.x;
  let z = id.y;
  if (x >= ON || z >= ON) { return; }
  let idx = z * ON + x;
  let nx = (ON - x) % ON;
  let nz = (ON - z) % ON;
  let h0 = h0s[idx];
  let h0n = h0s[nz * ON + nx];
  let k = vec2<f32>(k_of(x, U.size), k_of(z, U.size));
  let len = length(k);
  // web-ocean: deep-water + capillary; shore SWE still owns nearshore free surface.
  let w = select(0.0, omegaOf(len), len > 1e-5);
  let ph = -w * U.time;
  let e = vec2<f32>(cos(ph), sin(ph));
  let en = vec2<f32>(e.x, -e.y);
  let a = cmul(h0, e);
  let b = cmul(vec2<f32>(h0n.x, -h0n.y), en);
  spec[idx] = a + b;
}

var<workgroup> col: array<vec2<f32>, 128>;

fn butterfly(tid: u32) {
  for (var stage = 0u; stage < OLOG; stage++) {
    workgroupBarrier();
    let span = 1u << (stage + 1u);
    let half = span >> 1u;
    let inGroup = tid & (span - 1u);
    if (inGroup < half) {
      let i0 = tid;
      let i1 = tid + half;
      let ang = TAU * f32(inGroup) / f32(span);
      let w = vec2<f32>(cos(ang), sin(ang));
      let a = col[i0];
      let b = cmul(col[i1], w);
      col[i0] = a + b;
      col[i1] = a - b;
    }
  }
  workgroupBarrier();
}

@compute @workgroup_size(128)
fn ifft_rows(@builtin(workgroup_id) gid: vec3<u32>, @builtin(local_invocation_index) tid: u32) {
  let row = gid.x;
  col[tid] = spec[row * ON + brev7(tid)];
  butterfly(tid);
  spec[row * ON + tid] = col[tid] / f32(ON);
}

@compute @workgroup_size(128)
fn ifft_cols(@builtin(workgroup_id) gid: vec3<u32>, @builtin(local_invocation_index) tid: u32) {
  let c = gid.x;
  col[tid] = spec[brev7(tid) * ON + c];
  butterfly(tid);
  spec[tid * ON + c] = col[tid] / f32(ON);
}

@compute @workgroup_size(16, 16)
fn slopes(@builtin(global_invocation_id) id: vec3<u32>) {
  let x = id.x;
  let y = id.y;
  if (x >= ON || y >= ON) { return; }
  let h = spec[y * ON + x].x;
  let hr = spec[y * ON + (x + 1u) % ON].x;
  let hl = spec[y * ON + (x + ON - 1u) % ON].x;
  let hu = spec[((y + 1u) % ON) * ON + x].x;
  let hd = spec[((y + ON - 1u) % ON) * ON + x].x;
  let e = U.size / f32(ON);
  let sx = (hr - hl) / (2.0 * e);
  let sz = (hu - hd) / (2.0 * e);
  // Jacobian of spatial chop Dx=-λ∂η/∂x (adapted; web-ocean does this spectrally).
  let lam = U.chop;
  let hrr = spec[y * ON + (x + 2u) % ON].x;
  let hll = spec[y * ON + (x + ON - 2u) % ON].x;
  let huu = spec[((y + 2u) % ON) * ON + x].x;
  let hdd = spec[((y + ON - 2u) % ON) * ON + x].x;
  let hru = spec[((y + 1u) % ON) * ON + (x + 1u) % ON].x;
  let hrd = spec[((y + ON - 1u) % ON) * ON + (x + 1u) % ON].x;
  let hlu = spec[((y + 1u) % ON) * ON + (x + ON - 1u) % ON].x;
  let hld = spec[((y + ON - 1u) % ON) * ON + (x + ON - 1u) % ON].x;
  let jxx = -lam * (hrr + hll - 2.0 * h) / (4.0 * e * e);
  let jzz = -lam * (huu + hdd - 2.0 * h) / (4.0 * e * e);
  let jxz = -lam * (hru - hrd - hlu + hld) / (4.0 * e * e);
  let J = (1.0 + jxx) * (1.0 + jzz) - jxz * jxz;
  textureStore(outTex, vec2<i32>(i32(x), i32(y)), vec4<f32>(h, sx, sz, J));
}
`;

function oceanRand(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function oceanGauss(rnd) {
  const u = Math.max(1e-7, rnd());
  const v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * v);
}
function oceanBreve(x, bits) {
  let y = 0;
  for (let i = 0; i < bits; i++) y = (y << 1) | ((x >> i) & 1);
  return y;
}
function oceanIfft2(h0, n) {
  const bits = Math.log2(n) | 0;
  const spec = new Float32Array(h0);
  const col = new Float32Array(n * 2);
  const pass = (read, write, stride, count) => {
    for (let g = 0; g < count; g++) {
      for (let tid = 0; tid < n; tid++) {
        const src = read(g, oceanBreve(tid, bits));
        col[tid * 2] = src[0];
        col[tid * 2 + 1] = src[1];
      }
      for (let stage = 0; stage < bits; stage++) {
        const span = 1 << (stage + 1);
        const half = span >> 1;
        const next = new Float32Array(col);
        for (let tid = 0; tid < n; tid++) {
          const inGroup = tid & (span - 1);
          if (inGroup < half) {
            const i0 = tid, i1 = tid + half;
            const ang = Math.PI * 2 * inGroup / span;
            const wr = Math.cos(ang), wi = Math.sin(ang);
            const br = col[i1 * 2] * wr - col[i1 * 2 + 1] * wi;
            const bi = col[i1 * 2] * wi + col[i1 * 2 + 1] * wr;
            next[i0 * 2] = col[i0 * 2] + br;
            next[i0 * 2 + 1] = col[i0 * 2 + 1] + bi;
            next[i1 * 2] = col[i0 * 2] - br;
            next[i1 * 2 + 1] = col[i0 * 2 + 1] - bi;
          }
        }
        col.set(next);
      }
      for (let tid = 0; tid < n; tid++) write(g, tid, col[tid * 2] / n, col[tid * 2 + 1] / n);
    }
  };
  const row = new Float32Array(spec);
  pass(
    (g, i) => [spec[g * n * 2 + i * 2], spec[g * n * 2 + i * 2 + 1]],
    (g, i, re, im) => { row[g * n * 2 + i * 2] = re; row[g * n * 2 + i * 2 + 1] = im; },
    1, n
  );
  pass(
    (g, i) => [row[i * n * 2 + g * 2], row[i * n * 2 + g * 2 + 1]],
    (g, i, re, im) => { spec[i * n * 2 + g * 2] = re; spec[i * n * 2 + g * 2 + 1] = im; },
    n, n
  );
  return spec;
}

// web-ocean spectrum 1:1 (JONSWAP wind sea + Donelan-Banner + cos^{2s} swell), CPU h0.
// band clips to this cascade's wavelength window (Windward 3-tile split of their 6 cascades).
function makeOceanH0(n, size, wind, A, band, target, slopeTarget, seed, tilt) {
  const rnd = oceanRand(seed);
  const h0 = new Float32Array(n * n * 2);
  const g = 9.81;
  const surf = 7.4e-5;
  const wx = wind[0], wz = wind[1];
  const U10 = Math.hypot(wx, wz) || 1;
  const wDir = Math.atan2(wz, wx);
  const fetch = 90000; // web-ocean fetchKm=90
  const gamma = 3.3;
  const swellHs = 1.8;
  const swellDir = wDir + 0.35;
  const swellLen = Math.max(band[1] * 0.85, band[0] * 2);
  const swellWp = Math.sqrt(g * 2 * Math.PI / swellLen);
  const swellSpread = 48;
  const omegaOf = (k) => Math.sqrt(g * k + surf * k * k * k);
  const dOmegaOf = (k) => (g + 3 * surf * k * k) / (2 * omegaOf(k));
  const wrap = (a) => {
    let x = a;
    x = x - 2 * Math.PI * Math.floor((x + Math.PI) / (2 * Math.PI));
    return x;
  };
  const jonswap = (w, wp, alpha, gam) => {
    const sigma = w <= wp ? 0.07 : 0.09;
    const d = (w - wp) / (sigma * wp);
    const r = Math.exp(-0.5 * d * d);
    const q = wp / w;
    const q2 = q * q;
    return alpha * g * g / (w * w * w * w * w) * Math.exp(-1.25 * q2 * q2) * Math.pow(gam, r);
  };
  const donelanBanner = (theta, w, wp) => {
    const ratio = w / wp;
    let beta;
    if (ratio < 0.95) beta = 2.61 * Math.pow(ratio, 1.3);
    else if (ratio < 1.6) beta = 2.28 * Math.pow(ratio, -1.3);
    else {
      const eps = -0.4 + 0.8393 * Math.exp(-0.567 * Math.log(ratio * ratio));
      beta = Math.pow(10, eps);
    }
    const sh = 1 / Math.cosh(Math.min(20, Math.max(-20, beta * theta)));
    return beta / (2 * Math.tanh(beta * Math.PI)) * sh * sh;
  };
  const cosSpread = (theta, s) => {
    const q = Math.sqrt(s + 0.25) / (2 * Math.sqrt(Math.PI));
    return q * Math.pow(Math.abs(Math.cos(theta * 0.5)), 2 * s);
  };
  const kOf = (i) => {
    let k = i;
    if (k >= n / 2) k -= n;
    return k * Math.PI * 2 / size;
  };
  const shortCut = 0.0012;
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const kx = kOf(x), kz = kOf(z);
      const k2 = kx * kx + kz * kz;
      const o = (z * n + x) * 2;
      if (k2 < 1e-8) { h0[o] = 0; h0[o + 1] = 0; continue; }
      const k = Math.sqrt(k2);
      const lambda = Math.PI * 2 / k;
      if (lambda < band[0] || lambda > band[1]) { h0[o] = 0; h0[o + 1] = 0; continue; }
      const w = omegaOf(k);
      const theta = Math.atan2(kz, kx);
      let Sw = 0;
      if (U10 > 0.1) {
        const alpha = 0.076 * Math.pow(U10 * U10 / (fetch * g), 0.22);
        const wp = 22 * Math.pow(g * g / (U10 * fetch), 1 / 3);
        Sw = jonswap(w, wp, alpha, gamma) * donelanBanner(wrap(theta - wDir), w, wp);
      }
      if (swellHs > 0.001) {
        const gs = 6;
        const hs4 = swellHs * 0.25;
        const alphaS = hs4 * hs4 * 5 * Math.pow(swellWp, 4) / (g * g) * (1 - 0.287 * Math.log(gs));
        Sw += jonswap(w, swellWp, alphaS, gs) * cosSpread(wrap(theta - swellDir), swellSpread);
      }
      Sw *= Math.exp(-k2 * shortCut * shortCut);
      Sw *= dOmegaOf(k) / k;
      // Legacy A + tilt keep cascade energy dials used by app.js callers.
      Sw *= Math.max(A, 1e-8) * 1e4 * (tilt ? Math.pow(k, tilt) : 1);
      const dk = 2 * Math.PI / size;
      let amp = Math.sqrt(Math.max(Sw, 0)) * dk * 0.5;
      const u = Math.max(0, Math.min(1, (lambda - band[1] * 0.42) / (band[1] * 0.58)));
      amp *= 1 - u * u * (3 - 2 * u);
      h0[o] = oceanGauss(rnd) * amp;
      h0[o + 1] = oceanGauss(rnd) * amp;
    }
  }
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const nx = (n - x) % n, nz = (n - z) % n;
      if (nz * n + nx < z * n + x) continue;
      const o = (z * n + x) * 2;
      const p = (nz * n + nx) * 2;
      h0[p] = h0[o];
      h0[p + 1] = -h0[o + 1];
    }
  }
  h0[0] = 0; h0[1] = 0;
  const spatial = oceanIfft2(h0, n);
  let hs = 0, hn = 0, ss = 0, sn = 0;
  const e = size / n;
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const h = spatial[(z * n + x) * 2];
      hs += h * h; hn++;
      const hr = spatial[(z * n + ((x + 1) % n)) * 2];
      const hl = spatial[(z * n + ((x + n - 1) % n)) * 2];
      const dx = (hr - hl) / (2 * e);
      ss += dx * dx; sn++;
    }
  }
  const hStd = Math.sqrt(hs / hn) || 1;
  const sStd = Math.sqrt(ss / sn) || 1;
  const scale = slopeTarget ? (slopeTarget / sStd) : (target / hStd);
  for (let i = 0; i < h0.length; i++) h0[i] *= scale;
  return h0;
}
