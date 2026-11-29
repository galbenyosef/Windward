// Deferred marine extras (reef colour twins + deep-sea sharks) — off critical gzip.
// Appended before FishLife when ensureDeepSea() runs.
(function (g) {
  'use strict';
  if (typeof g.__wwAppendFishSpecies === 'function') {
    g.__wwAppendFishSpecies([
      // Reef colour twins 12–15 (shapeOf reuses critical meshes).
      { name: 'powder-blue tang', len: [0.18, 0.24], sb: 0.78, top: [0.26, 0.5, 0.7], bot: [0.26, 0.52, 0.72], wid: [0.06, 0.4, 0.7], ped: 0.055,
        tail: [0.0, 0.26, 0.45], dorsal: [0.22, 0.78, 0.13, 1], anal: [0.44, 0.78, 0.13, 1], pect: [0.27, -0.05, 0.17, 0.55], eye: [0.085, 0.07, 0.026, 0.05],
        fin: [[0.15, 0.35, 0.55], [0.55, 0.55, 0.2]],
        role: 2, cruise: 0.24, burst: 1.0, turn: 3.0, sep: 0.35, clear: 0.18, top_: 0.45, shy: 1.5, wander: 0.22, idle: 0.35, coh: 0.85, ali: 0.25, wag: 0.75, scull: 1.1, prey: 0, graze: 0.35, shapeOf: 3 },
      { name: 'sergeant major', len: [0.08, 0.12], sb: 0.72, top: [0.15, 0.42, 0.8], bot: [0.15, 0.45, 0.85], wid: [0.06, 0.38, 0.7], ped: 0.036,
        tail: [0.6, 0.4, 0], dorsal: [0.24, 0.7, 0.085, 3], anal: [0.47, 0.7, 0.075, 0], pect: [0.27, -0.03, 0.17, 0.5], eye: [0.085, 0.035, 0.026, 0.1],
        fin: [[0.55, 0.48, 0.12], [0.12, 0.1, 0.08]],
        role: 0, cruise: 0.22, burst: 1.1, turn: 5.5, sep: 0.09, clear: 0.1, top_: 0.3, shy: 1.4, wander: 0.45, idle: 0.35, coh: 1.15, ali: 0.55, wag: 1.05, scull: 1, prey: 1, shapeOf: 0 },
      { name: 'flame angelfish', len: [0.1, 0.14], sb: 0.8, top: [0.27, 0.52, 1.15], bot: [0.25, 0.55, 1.2], wid: [0.05, 0.4, 0.8], ped: 0.045,
        tail: [0.05, 0.2, 0.25], dorsal: [0.3, 0.8, 0.07, 3], anal: [0.52, 0.8, 0.075, 3], pect: [0.3, -0.04, 0.16, 0.5], eye: [0.115, 0.04, 0.028, 0.05],
        fin: [[0.85, 0.35, 0.05], [0.9, 0.55, 0.12]],
        role: 2, cruise: 0.2, burst: 0.85, turn: 4.2, sep: 0.18, clear: 0.12, top_: 0.35, shy: 1.3, wander: 0.28, idle: 0.32, coh: 0.95, ali: 0.28, wag: 0.85, scull: 1, prey: 1, graze: 0.45, shapeOf: 2 },
      { name: 'cleaner wrasse', len: [0.06, 0.09], sb: 0.76, top: [0.1, 0.42, 0.9], bot: [0.095, 0.45, 0.95], wid: [0.055, 0.38, 0.8], ped: 0.022,
        tail: [0.74, 0.3, 0], dorsal: [0.3, 0.74, 0.036, 0], anal: [0.54, 0.74, 0.03, 0], pect: [0.25, -0.02, 0.15, 0.35], eye: [0.07, 0.03, 0.023, 0.05],
        fin: [[0.15, 0.55, 0.55], [0.08, 0.22, 0.28]],
        role: 2, cruise: 0.28, burst: 1.2, turn: 5, sep: 0.12, clear: 0.08, top_: 0.35, shy: 1.1, wander: 0.4, idle: 0.25, coh: 0.7, ali: 0.35, wag: 1.15, scull: 0.9, prey: 1, shapeOf: 7 },
      { name: 'bluntnose sixgill', len: [1.85, 2.45], sb: 0.82, top: [0.125, 0.36, 0.55], bot: [0.11, 0.4, 0.6], wid: [0.085, 0.34, 0.55], ped: 0.028,
        tail: [0.48, 0.4, 0.2], dorsal: [0.48, 0.78, 0.07, 0], anal: [0.58, 0.8, 0.045, 0], pect: [0.2, -0.04, 0.26, 0.42], eye: [0.075, 0.015, 0.016, -0.2],
        fin: [[0.16, 0.14, 0.12], [0.06, 0.05, 0.05]],
        role: 4, cruise: 0.42, burst: 1.35, turn: 0.95, sep: 2.8, clear: 0.75, top_: 4.8, shy: 5.5, wander: 0.07, idle: 0.88, coh: 0.25, ali: 0.15, wag: 1.05, scull: 0.1, prey: 0, coarse: 1 },
      { name: 'bigeye sixgill', len: [1.35, 1.85], sb: 0.82, top: [0.12, 0.36, 0.55], bot: [0.105, 0.4, 0.6], wid: [0.08, 0.34, 0.55], ped: 0.026,
        tail: [0.48, 0.38, 0.2], dorsal: [0.48, 0.78, 0.065, 0], anal: [0.58, 0.8, 0.04, 0], pect: [0.2, -0.04, 0.24, 0.4], eye: [0.08, 0.03, 0.024, 0.05],
        fin: [[0.14, 0.13, 0.12], [0.05, 0.05, 0.05]],
        role: 4, cruise: 0.48, burst: 1.5, turn: 1.1, sep: 2.4, clear: 0.65, top_: 3.8, shy: 4.8, wander: 0.09, idle: 0.85, coh: 0.3, ali: 0.2, wag: 1.0, scull: 0.12, prey: 0, coarse: 1, shapeOf: 16 },
      { name: 'greenland shark', len: [2.2, 2.9], sb: 0.84, top: [0.14, 0.4, 0.5], bot: [0.12, 0.42, 0.55], wid: [0.1, 0.38, 0.5], ped: 0.032,
        tail: [0.35, 0.36, 0.35], dorsal: [0.4, 0.7, 0.055, 3], anal: [0.55, 0.74, 0.035, 3], pect: [0.22, -0.03, 0.22, 0.5], eye: [0.07, 0.025, 0.014, -0.1],
        fin: [[0.22, 0.2, 0.16], [0.1, 0.09, 0.07]],
        role: 4, cruise: 0.28, burst: 0.85, turn: 0.7, sep: 3.5, clear: 0.85, top_: 6.2, shy: 6.5, wander: 0.04, idle: 0.92, coh: 0.15, ali: 0.1, wag: 0.75, scull: 0.08, prey: 0, coarse: 1, shapeOf: 16 },
      { name: 'cookiecutter shark', len: [0.28, 0.42], sb: 0.78, top: [0.1, 0.4, 0.7], bot: [0.095, 0.42, 0.75], wid: [0.07, 0.38, 0.7], ped: 0.028,
        tail: [0.55, 0.28, 0.15], dorsal: [0.35, 0.65, 0.04, 3], anal: [0.5, 0.7, 0.03, 3], pect: [0.24, -0.02, 0.14, 0.35], eye: [0.09, 0.02, 0.02, 0.0],
        fin: [[0.28, 0.22, 0.18], [0.12, 0.08, 0.06]],
        role: 5, cruise: 0.35, burst: 1.6, turn: 2.8, sep: 0.55, clear: 0.45, top_: 2.8, shy: 2.4, wander: 0.22, idle: 0.7, coh: 0.85, ali: 0.75, wag: 1.2, scull: 0.25, prey: 0, coarse: 1 },
      { name: 'portuguese dogfish', len: [0.7, 0.95], sb: 0.8, top: [0.11, 0.38, 0.6], bot: [0.1, 0.4, 0.65], wid: [0.075, 0.36, 0.6], ped: 0.025,
        tail: [0.7, 0.32, 0.1], dorsal: [0.3, 0.55, 0.09, 2], anal: [0.52, 0.72, 0.04, 2], pect: [0.23, -0.03, 0.2, 0.38], eye: [0.075, 0.035, 0.018, 0.05],
        fin: [[0.2, 0.18, 0.16], [0.08, 0.07, 0.06]],
        role: 4, cruise: 0.38, burst: 1.45, turn: 1.5, sep: 1.6, clear: 0.4, top_: 3.2, shy: 3.6, wander: 0.1, idle: 0.8, coh: 0.45, ali: 0.35, wag: 0.9, scull: 0.18, prey: 0, coarse: 1, shapeOf: 10 }
    ]);
  }

  if (typeof g.__wwABS === 'function') {
    g.__wwABS([
      { id: 'tropicbird', role: 0, n: 8, len: 0.55, reach: 200, cruise: 10, burst: 15, flap: 3.6, glide: 0.68,
        sep: 5, coh: 0.35, ali: 0.7, alt: [45, 110], habitat: 'sea',
        body: [0.92, 0.93, 0.94], belly: [0.96, 0.96, 0.95], tip: [0.08, 0.08, 0.1], beak: [0.75, 0.35, 0.08],
        span: 1.15, fork: 0.7, neck: 0.1 },
      { id: 'heron', role: 3, n: 3, len: 0.85, reach: 75, cruise: 5.5, burst: 9, flap: 3.6, glide: 0.45,
        sep: 6, coh: 0.1, ali: 0.08, alt: [0.1, 0.4], habitat: 'shallow',
        body: [0.55, 0.58, 0.52], belly: [0.72, 0.74, 0.68], tip: [0.35, 0.36, 0.32], beak: [0.75, 0.55, 0.12],
        span: 1.2, fork: 0.05, neck: 0.65, legs: 1 },
      { id: 'kingfisher', role: 5, n: 6, len: 0.18, reach: 35, cruise: 8, burst: 14, flap: 12, glide: 0.08,
        sep: 2, coh: 0.15, ali: 0.1, alt: [2, 12], habitat: 'forest',
        body: [0.08, 0.42, 0.55], belly: [0.85, 0.55, 0.12], tip: [0.05, 0.28, 0.42], beak: [0.75, 0.45, 0.08],
        span: 0.38, fork: 0.08, neck: 0.04, hunt: 1 },
      { id: 'dove', role: 4, n: 8, len: 0.22, reach: 40, cruise: 6, burst: 10, flap: 7, glide: 0.2,
        sep: 1.2, coh: 0.45, ali: 0.25, alt: [3, 14], habitat: 'forest',
        body: [0.55, 0.52, 0.48], belly: [0.78, 0.76, 0.72], tip: [0.35, 0.32, 0.28], beak: [0.35, 0.28, 0.18],
        span: 0.42, fork: 0.05, neck: 0.06 }
    ]);
  }
  if (typeof g.__wwBM === 'function') g.__wwBM(function (BUGS) {
    BUGS[0].n = 12; BUGS[0].tints.push([0.55, 0.55, 0.58], [0.35, 0.08, 0.4]);
    BUGS[1].n = 9; BUGS[1].tints.push([0.55, 0.08, 0.45]);
    BUGS[2].n = 14; BUGS[2].tints.push([0.72, 0.08, 0.12, 0], [0.85, 0.55, 0.08, 0]);
    BUGS[3].n = 16; BUGS[4].n = 7; BUGS[4].tints.push([0.45, 0.28, 0.12, 3]);
    BUGS[7].n = 10; BUGS[7].tints.push([0.08, 0.22, 0.28]);
  });
  if (typeof g.__wwAB === 'function') {
    g.__wwAB([
      { id: 'hoverfly', site: 'bloom', n: 10, len: 0.01, reach: 14, tints: [[0.85, 0.75, 0.15], [0.9, 0.55, 0.08]], mesh: 5 },
      { id: 'ladybug', site: 'bloom', n: 8, len: 0.008, reach: 10, tints: [[0.75, 0.08, 0.05], [0.55, 0.05, 0.04]], mesh: 7 }
    ]);
  }
  if (typeof g.BugLife === 'function') {
    g.BugLife.prototype.hoverfly = function (a, dt) {
      const rnd = this.rnd, S = this.sites.bloom, i = a.site;
      a.t -= dt; a.ph += dt * (140 + a.seed * 50); a.amp = 0.8; a.wing = 0.08; a.sweep = 0.18;
      if (a.st === 0) {
        const w = Math.sin(this.time * 4.2 + a.seed * 11) * 0.03;
        const d = this.fly(a, S[i] + S[i + 3] * 0.03 + w, S[i + 1] + 0.05 + Math.abs(w) * 0.4, S[i + 2] + S[i + 4] * 0.03, 2.8, 12, dt);
        const gust = this.blow(a, 0.05, dt);
        if (d < 0.06 || a.t < -6 || (gust > 10 && d < 0.4)) { a.st = 1; a.t = (gust > 10 ? 2 : 0.6) + rnd() * (gust > 10 ? 4 : 1.8); }
      } else {
        const w = Math.sin(this.time * 3.5 + a.seed * 7) * 0.02;
        this.fly(a, S[i] + w, S[i + 1] + 0.04, S[i + 2] - w * 0.5, 0.55, 9, dt);
        a.pitch = 0.15; a.roll = Math.sin(this.time * 5 + a.seed) * 0.15;
        if ((a.t < 0 || a.scare) && !a.scare && envWindAt(a.x, a.z) > 10) a.t = 1.5 + rnd() * 2;
        if (a.t < 0 || a.scare) { this.bloom(a, rnd() < 0.7 ? 1.5 : 12); a.st = 0; a.t = 0; }
      }
    };
    g.BugLife.prototype.ladybug = function (a, dt) {
      const rnd = this.rnd, S = this.sites.bloom, i = a.site;
      a.t -= dt;
      if (a.st === 0) {
        a.amp = 0.55; a.ph += dt * 90; a.wing = 0.15; a.sweep = 0.3;
        const gust = envWindAt(a.x, a.z);
        const d = this.fly(a, S[i], S[i + 1] + 0.01, S[i + 2], 1.4, 8, dt);
        if (d < 0.03 || a.t < -5 || (gust > 10 && d < 0.45)) {
          a.st = 1; a.t = (gust > 10 ? 4 : 2) + rnd() * 6; a.x = S[i]; a.y = S[i + 1] + 0.006; a.z = S[i + 2];
          a.vx = a.vy = a.vz = 0; a.amp = 0; a.sweep = 1.1;
        }
      } else {
        a.amp = 0; a.sweep = 1.15; a.wing = 0.1; a.pitch = 0.2; a.roll = 0;
        a.yaw += Math.sin(this.time * 0.8 + a.seed * 20) * 0.4 * dt; a.gait += dt * 2.5;
        if ((a.t < 0 || a.scare) && !a.scare && envWindAt(a.x, a.z) > 10) a.t = 2 + rnd() * 3;
        if (a.t < 0 || a.scare) { this.bloom(a, rnd() < 0.6 ? 1.2 : 10); a.st = 0; a.t = 0; }
      }
    };
  }

  g.__wwSRT = function (ctx) {
    const school = ctx.school, tour = ctx.tour, heads = ctx.heads, rnd = ctx.rnd, f = ctx.f;
    let twin = 0;
    for (let hi = 0; hi < heads.length; hi++) {
      const h = heads[hi];
      twin++;
      if (h.branchy && twin % 3 === 0 && rnd() < 0.55 * f) school(13, (10 + rnd() * 14) * Math.min(f, 1.2), [h.x, Math.min(h.top + 0.4, -0.5), h.z], 0.55 + h.r * 0.35, null, 0);
      if (twin % 5 === 1 && rnd() < f) school(12, 1 + ((rnd() * 2) | 0), [h.x, Math.min(h.top + 0.35, -0.55), h.z], 0.65, tour(h, 28, 4, 1.0, 0.35), 8);
      if (twin % 4 === 2 && rnd() < f) school(14, 2, [h.x, Math.min(h.top + 0.28, -0.5), h.z], 0.4, tour(h, 22, 4, 0.9, 0.25), 7);
      if (h.anemone && rnd() < 0.45 * f) school(15, 1 + ((rnd() * 2) | 0), [h.anemone[0], h.anemone[1] + 0.12, h.anemone[2]], 0.55, tour(h, 18, 3, 0.85, 0.2), 5);
    }
  };

  g.__wwSeedDeepSharks = function (ctx) {
    const S = ctx.S, school = ctx.school, bedAt = ctx.bedAt, open = ctx.open, rnd = ctx.rnd, f = ctx.f, reef = ctx.reef;
    const deepLane = function (anchors, need) {
      const pts = [];
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i], b = bedAt(a[0], a[2]);
        if (b > -need) continue;
        pts.push([a[0], Math.max(a[1], b + 1.35), a[2]]);
      }
      return pts;
    };
    // Signature bluntnose sixgill — SE basin, always present. Indices shift after reef twins (12–15).
    {
      let pts = deepLane([[300, -8.2, -155], [275, -8.8, -175], [255, -7.6, -140], [285, -9.0, -190], [320, -8.0, -165], [290, -7.8, -130]], 6);
      if (pts.length < 2) {
        const b = bedAt(290, -160), y = Math.min(-6.8, b + 1.6);
        pts = [[290, y, -160], [312, y, -178], [276, y, -144]];
      }
      school(16, 1, pts[0], 2.8, pts, 0);
    }
    if (rnd() < 0.85 * Math.min(1, f + 0.3)) {
      const pts = deepLane([[260, -6.5, -145], [240, -7.0, -170], [285, -6.2, -185], [310, -6.8, -150], [270, -5.9, -125]], 5.5);
      if (pts.length > 2) school(17, 1, pts[0], 2.4, pts, 0);
    }
    {
      let pts = deepLane([[330, -9.5, -180], [300, -10.2, -210], [270, -9.0, -195], [350, -9.8, -160]], 7);
      if (pts.length < 2) {
        const b = bedAt(320, -190), y = Math.min(-8.5, b + 1.6);
        pts = [[320, y, -190], [295, y, -210], [338, y, -178]];
      }
      school(18, 1, pts[0], 3.2, pts, 0);
      S[S.length - 1].big = true;
    }
    for (let i = 0; i < Math.round(1 + 0.8 * f); i++) {
      const pts = [];
      for (let j = 0; j < 6; j++) {
        const p = [240 + rnd() * 120, -4.5 - rnd() * 3.5, -200 + rnd() * 140], b = bedAt(p[0], p[2]);
        if (b > -5.5) continue;
        p[1] = Math.min(p[1], b + 2.2);
        if (!pts.length || open(pts[pts.length - 1], p, 2.5)) pts.push(p);
      }
      if (pts.length > 2) school(19, 3 + ((rnd() * 4) | 0), pts[0], 1.6, pts, 0);
    }
    for (let i = 0; i < Math.round(1 + 0.7 * f); i++) {
      const pts = [];
      for (let j = 0; j < 6; j++) {
        const p = [200 + rnd() * 100, -5.5 - rnd() * 3.0, -40 + rnd() * 160], b = bedAt(p[0], p[2]);
        if (b > -4.5 || b < -14) continue;
        p[1] = b + 0.55 + rnd() * 0.7;
        if (!pts.length || open(pts[pts.length - 1], p, 2.0)) pts.push(p);
      }
      if (pts.length > 2) school(20, 1 + ((rnd() * 2) | 0), pts[0], 1.8, pts, 0);
    }
    // Rare wreck emerge — always sixgill.
    if (reef.wrecks && reef.wrecks.length) {
      const w = reef.wrecks[0];
      const route = [
        [w.x + 42, -8.4, w.z - 18], [w.x + 24, -6.8, w.z - 10], [w.x + 10, -4.6, w.z + 2],
        [w.x + 6, -4.1, w.z + 6], [w.x + 16, -5.4, w.z + 14], [w.x + 38, -7.8, w.z + 8]
      ].map(function (p) { const b = bedAt(p[0], p[2]); return [p[0], Math.max(p[1], b + 1.2), p[2]]; })
        .filter(function (p) { return bedAt(p[0], p[2]) < -2.8; });
      if (route.length > 2) {
        school(16, 1, route[0], 2.6, route, 5);
        // Mid-water hang under the wreck (not bed-hugging).
        S[S.length - 1].top_ = 2.4;
        S[S.length - 1].wreck = true;
      }
    }
  };

  function DeepSeaLife(world, reef, q) {
    this.world = world;
    this.reef = reef;
    this.q = q;
    this.ready = true;
    this.schools = [];
  }
  DeepSeaLife.prototype.update = function () {};
  DeepSeaLife.prototype.collect = function (out) { return out || []; };
  DeepSeaLife.prototype.find = function () { return null; };
  g.DeepSeaLife = DeepSeaLife;
  g.__wwDeepSeaReady = true;
})(typeof globalThis !== 'undefined' ? globalThis : this);
