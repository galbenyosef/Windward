// Deferred: enterable overlook log cabin on the northern headland.
// Direct-eval'd from app.js so Mesh, tube, WOOD/ROCK/SOLID, faceNormals, fieldSample stay in scope.
(function (g) {
  const WOOD = 9;
  const ROCK = 4;
  const SOLID = 0;
  // Northern headland pad: level (~0.4 m Δh), ocean ~60 m NW, inland approach from south.
  // Keep in sync with CABIN_* in app.js planting clear.
  const CX = -20;
  const CZ = 102;
  const VIEW_YAW = 5.497787143782138; // local +Z faces ocean (NW)
  const HALF_W = 3.55;
  const HALF_D = 4.35;
  const WALL_H = 2.72;
  const LOG_R = 0.145;
  const DOOR_W = 1.42;
  const DOOR_H = 2.12;
  const WIN_W = 1.85;
  const WIN_H = 1.35;
  const WIN_SILL = 0.88;
  const CROSS_Z = -0.15;
  const BATH_X = -0.85;
  const BED_DOOR = 0.95;
  const BATH_DOOR = 0.78;
  const DECK_Z0 = HALF_D + 0.05;
  const DECK_Z1 = HALF_D + 3.6;
  // fsMesh cabin surface tags: floor(uv.x)=tag+fract(u). Lanterns keep uv.x>=50.
  const TAG_FLOOR = 30;
  const TAG_WALL = 31;
  const TAG_CEIL = 32;
  const TAG_FURN = 33;
  const TAG_STONE = 34;
  const TAG_LINEN = 35;
  const TAG_DOOR = 37;
  const TAG_CURTAIN = 38;
  const DOOR_OPEN_ANG = 1.65;

  function woodCol(u, v) {
    const t = 0.82 + 0.18 * ((Math.sin(u * 7.1 + v * 3.3) + 1) * 0.5);
    return [0.42 * t, 0.28 * t, 0.15 * t];
  }

  function rockCol(u) {
    const t = 0.75 + 0.25 * u;
    return [0.38 * t, 0.34 * t, 0.3 * t];
  }

  function tagUV(tag, u, v) {
    const fu = Math.max(0, Math.min(0.999, u - Math.floor(u)));
    return [tag + fu, v];
  }

  // Face-separated box so each side carries real UVs for procedural cabin materials.
  function box(m, x0, y0, z0, x1, y1, z1, kind, col, lampGlow, tag) {
    const c = col || (kind === ROCK ? rockCol(0.5) : woodCol(0.2, 0.2));
    const xA = Math.min(x0, x1), xB = Math.max(x0, x1);
    const yA = Math.min(y0, y1), yB = Math.max(y0, y1);
    const zA = Math.min(z0, z1), zB = Math.max(z0, z1);
    const dx = Math.max(xB - xA, 1e-4), dy = Math.max(yB - yA, 1e-4), dz = Math.max(zB - zA, 1e-4);
    const uLamp = lampGlow != null ? 50 + lampGlow : null;
    const faces = [
      // +Y top
      { n: [0, 1, 0], q: [[xA, yB, zA], [xB, yB, zA], [xB, yB, zB], [xA, yB, zB]], u: (p) => [(p[0] - xA) / dx, (p[2] - zA) / dz] },
      // -Y bottom
      { n: [0, -1, 0], q: [[xA, yA, zB], [xB, yA, zB], [xB, yA, zA], [xA, yA, zA]], u: (p) => [(p[0] - xA) / dx, (p[2] - zA) / dz] },
      // +Z
      { n: [0, 0, 1], q: [[xA, yA, zB], [xB, yA, zB], [xB, yB, zB], [xA, yB, zB]], u: (p) => [(p[0] - xA) / dx, (p[1] - yA) / dy] },
      // -Z
      { n: [0, 0, -1], q: [[xB, yA, zA], [xA, yA, zA], [xA, yB, zA], [xB, yB, zA]], u: (p) => [(p[0] - xA) / dx, (p[1] - yA) / dy] },
      // +X
      { n: [1, 0, 0], q: [[xB, yA, zA], [xB, yA, zB], [xB, yB, zB], [xB, yB, zA]], u: (p) => [(p[2] - zA) / dz, (p[1] - yA) / dy] },
      // -X
      { n: [-1, 0, 0], q: [[xA, yA, zB], [xA, yA, zA], [xA, yB, zA], [xA, yB, zB]], u: (p) => [(p[2] - zA) / dz, (p[1] - yA) / dy] }
    ];
    for (let f = 0; f < faces.length; f++) {
      const face = faces[f];
      const ids = [];
      for (let i = 0; i < 4; i++) {
        const p = face.q[i];
        const uv0 = face.u(p);
        let uu, vv;
        if (uLamp != null) {
          uu = uLamp;
          vv = lampGlow;
        } else if (tag != null) {
          const t = tagUV(tag, uv0[0] * (tag === TAG_FLOOR ? 2.4 : tag === TAG_CEIL ? 1.8 : 1.6), uv0[1] * (tag === TAG_FLOOR ? 3.2 : 1.4));
          uu = t[0];
          vv = t[1];
        } else {
          uu = p[0] * 0.35 + p[2] * 0.2;
          vv = p[1] * 0.45;
        }
        ids.push(m.v(p[0], p[1], p[2], face.n[0], face.n[1], face.n[2], c[0], c[1], c[2], 0, kind, uu, vv));
      }
      m.tri(ids[0], ids[1], ids[2]);
      m.tri(ids[0], ids[2], ids[3]);
    }
  }

  function logRun(m, axis, y, a0, a1, fixed, r, sides, gaps) {
    const spans = [[a0, a1]];
    if (gaps && gaps.length) {
      spans.length = 0;
      let cursor = a0;
      const ordered = gaps.slice().sort((A, B) => A[0] - B[0]);
      for (let g = 0; g < ordered.length; g++) {
        const lo = Math.max(a0, ordered[g][0]), hi = Math.min(a1, ordered[g][1]);
        if (hi <= lo) continue;
        if (lo > cursor + r * 0.4) spans.push([cursor, lo]);
        cursor = Math.max(cursor, hi);
      }
      if (cursor < a1 - r * 0.4) spans.push([cursor, a1]);
    }
    for (let s = 0; s < spans.length; s++) {
      const lo = spans[s][0], hi = spans[s][1];
      if (hi - lo < r * 1.2) continue;
      const run = [];
      const steps = Math.max(2, Math.ceil((hi - lo) / (r * 4)));
      for (let i = 0; i <= steps; i++) {
        const a = lo + (hi - lo) * (i / steps);
        if (axis === 'x') run.push([a, y, fixed]);
        else run.push([fixed, y, a]);
      }
      tube(m, run, sides, true, (u, ang, len) => {
        const c = woodCol(u * 4 + ang, y);
        return [r * (0.92 + 0.08 * Math.sin(ang * 3 + y * 5)), c[0], c[1], c[2], 0, WOOD, ang / 6.2832, len * 0.55];
      });
    }
  }

  // Open scenic window frame: sill, lintel, jambs, mullion. Hole stays empty so the world shows through.
  function windowFrame(m, axis, fixed, a0, a1, y0, y1, deep) {
    const d = deep || 0.1;
    const dark = [0.3, 0.2, 0.11];
    const mid = (a0 + a1) * 0.5;
    if (axis === 'x') {
      box(m, a0 - 0.07, y0 - 0.1, fixed - d, a1 + 0.07, y0 + 0.06, fixed + d, SOLID, dark, null, TAG_FURN);
      box(m, a0 - 0.07, y1 - 0.06, fixed - d, a1 + 0.07, y1 + 0.1, fixed + d, SOLID, dark, null, TAG_FURN);
      box(m, a0 - 0.09, y0, fixed - d, a0 + 0.06, y1, fixed + d, SOLID, dark, null, TAG_FURN);
      box(m, a1 - 0.06, y0, fixed - d, a1 + 0.09, y1, fixed + d, SOLID, dark, null, TAG_FURN);
      box(m, mid - 0.04, y0 + 0.04, fixed - d * 0.7, mid + 0.04, y1 - 0.04, fixed + d * 0.7, SOLID, dark, null, TAG_FURN);
      box(m, a0 + 0.08, (y0 + y1) * 0.5 - 0.035, fixed - d * 0.7, a1 - 0.08, (y0 + y1) * 0.5 + 0.035, fixed + d * 0.7, SOLID, dark, null, TAG_FURN);
    } else {
      box(m, fixed - d, y0 - 0.1, a0 - 0.07, fixed + d, y0 + 0.06, a1 + 0.07, SOLID, dark, null, TAG_FURN);
      box(m, fixed - d, y1 - 0.06, a0 - 0.07, fixed + d, y1 + 0.1, a1 + 0.07, SOLID, dark, null, TAG_FURN);
      box(m, fixed - d, y0, a0 - 0.09, fixed + d, y1, a0 + 0.06, SOLID, dark, null, TAG_FURN);
      box(m, fixed - d, y0, a1 - 0.06, fixed + d, y1, a1 + 0.09, SOLID, dark, null, TAG_FURN);
      box(m, fixed - d * 0.7, y0 + 0.04, mid - 0.04, fixed + d * 0.7, y1 - 0.04, mid + 0.04, SOLID, dark, null, TAG_FURN);
      box(m, fixed - d * 0.7, (y0 + y1) * 0.5 - 0.035, a0 + 0.08, fixed + d * 0.7, (y0 + y1) * 0.5 + 0.035, a1 - 0.08, SOLID, dark, null, TAG_FURN);
    }
  }

  function lantern(m, x, y, z, scale) {
    const s = scale || 1;
    // Warm bulb (emissive SOLID) + wood cage.
    box(m, x - 0.06 * s, y, z - 0.06 * s, x + 0.06 * s, y + 0.12 * s, z + 0.06 * s, SOLID, [1.4, 1.05, 0.55], 0.85);
    box(m, x - 0.08 * s, y - 0.04 * s, z - 0.08 * s, x + 0.08 * s, y, z + 0.08 * s, SOLID, [0.28, 0.18, 0.1], null, TAG_FURN);
    box(m, x - 0.09 * s, y + 0.12 * s, z - 0.09 * s, x + 0.09 * s, y + 0.16 * s, z + 0.09 * s, SOLID, [0.28, 0.18, 0.1], null, TAG_FURN);
    box(m, x - 0.015 * s, y + 0.16 * s, z - 0.015 * s, x + 0.015 * s, y + 0.32 * s, z + 0.015 * s, SOLID, [0.32, 0.22, 0.12], null, TAG_FURN);
  }

  function chair(m, x, y, z) {
    const seat = [0.4, 0.28, 0.16];
    const dark = [0.32, 0.22, 0.11];
    box(m, x - 0.32, y + 0.28, z - 0.28, x + 0.32, y + 0.36, z + 0.22, SOLID, seat, null, TAG_FURN);
    box(m, x - 0.3, y + 0.36, z - 0.3, x + 0.3, y + 0.78, z - 0.18, SOLID, seat, null, TAG_FURN);
    box(m, x - 0.38, y + 0.36, z - 0.2, x - 0.3, y + 0.52, z + 0.18, SOLID, dark, null, TAG_FURN);
    box(m, x + 0.3, y + 0.36, z - 0.2, x + 0.38, y + 0.52, z + 0.18, SOLID, dark, null, TAG_FURN);
    box(m, x - 0.3, y, z - 0.26, x - 0.22, y + 0.28, z - 0.18, SOLID, dark, null, TAG_FURN);
    box(m, x + 0.22, y, z - 0.26, x + 0.3, y + 0.28, z - 0.18, SOLID, dark, null, TAG_FURN);
    box(m, x - 0.3, y, z + 0.12, x - 0.22, y + 0.28, z + 0.2, SOLID, dark, null, TAG_FURN);
    box(m, x + 0.22, y, z + 0.12, x + 0.3, y + 0.28, z + 0.2, SOLID, dark, null, TAG_FURN);
  }

  function addFurniture(m, lod) {
    const hw = HALF_W, hd = HALF_D;
    const plank = [0.46, 0.32, 0.18];
    const dark = [0.3, 0.2, 0.11];
    const linen = [0.72, 0.68, 0.58];
    const clay = [0.55, 0.42, 0.32];
    const stone = [0.55, 0.52, 0.48];
    if (lod) {
      box(m, -1.4, 0.12, 1.2, 1.4, 0.55, 2.6, SOLID, plank, null, TAG_FURN);
      box(m, -hw + 0.25, 0.12, 0.4, -hw + 1.35, 0.95, 2.8, SOLID, dark, null, TAG_FURN);
      box(m, 0.6, 0.12, -hd + 0.35, hw - 0.35, 0.55, CROSS_Z - 0.35, SOLID, dark, null, TAG_FURN);
      return;
    }

    // --- Living (ocean half, +Z) ---
    box(m, -hw + 0.35, 0.12, 1.0, -hw + 1.15, 0.48, 2.9, SOLID, [0.38, 0.26, 0.15], null, TAG_FURN);
    box(m, -hw + 0.35, 0.48, 1.0, -hw + 1.15, 0.72, 1.2, SOLID, linen, null, TAG_LINEN);
    box(m, -hw + 0.35, 0.48, 2.7, -hw + 1.15, 0.72, 2.9, SOLID, linen, null, TAG_LINEN);
    box(m, -hw + 0.35, 0.48, 1.15, -hw + 0.5, 0.95, 2.75, SOLID, linen, null, TAG_LINEN);
    box(m, -0.55, 0.12, 1.7, 0.55, 0.18, 2.45, SOLID, plank, null, TAG_FURN);
    box(m, -0.5, 0.18, 1.75, 0.5, 0.42, 2.4, SOLID, [0.42, 0.3, 0.16], null, TAG_FURN);
    box(m, -1.1, 0.12, hd - 0.85, 1.1, 0.55, hd - 0.35, SOLID, dark, null, TAG_FURN);
    box(m, -1.05, 0.55, hd - 0.8, 1.05, 0.62, hd - 0.4, SOLID, plank, null, TAG_FURN);
    box(m, -1.5, 0.125, 1.1, 1.2, 0.135, 2.85, SOLID, [0.28, 0.22, 0.16], null, TAG_LINEN);

    // --- Kitchen (+X living side) ---
    box(m, hw - 1.45, 0.12, 0.5, hw - 0.3, 0.92, 2.95, SOLID, dark, null, TAG_FURN);
    box(m, hw - 1.45, 0.92, 0.5, hw - 0.3, 0.98, 2.95, SOLID, [0.5, 0.48, 0.44], null, TAG_STONE);
    box(m, hw - 1.2, 0.98, 1.55, hw - 0.55, 1.05, 2.15, SOLID, stone, null, TAG_STONE);
    box(m, hw - 1.12, 0.78, 1.62, hw - 0.63, 0.98, 2.08, SOLID, [0.35, 0.38, 0.4], null, TAG_STONE);
    box(m, hw - 1.35, 0.98, 2.35, hw - 0.4, 1.02, 2.85, SOLID, [0.15, 0.15, 0.16], null, TAG_STONE);
    box(m, hw - 1.2, 1.02, 2.45, hw - 0.95, 1.08, 2.7, SOLID, [0.2, 0.2, 0.22], null, TAG_STONE);
    box(m, hw - 0.8, 1.02, 2.45, hw - 0.55, 1.08, 2.7, SOLID, [0.2, 0.2, 0.22], null, TAG_STONE);
    box(m, hw - 1.35, 1.55, 0.6, hw - 0.35, 1.62, 1.4, SOLID, plank, null, TAG_FURN);
    box(m, hw - 1.35, 1.85, 0.6, hw - 0.35, 1.92, 1.4, SOLID, plank, null, TAG_FURN);
    box(m, hw - 1.3, 0.98, 0.7, hw - 0.9, 1.04, 1.05, SOLID, [0.55, 0.4, 0.22], null, TAG_FURN);
    box(m, hw - 0.75, 0.98, 0.85, hw - 0.55, 1.22, 1.05, SOLID, clay, null, TAG_STONE);

    // --- Bedroom (+X, −Z) ---
    box(m, 0.7, 0.12, -hd + 0.4, hw - 0.4, 0.42, CROSS_Z - 0.45, SOLID, dark, null, TAG_FURN);
    box(m, 0.78, 0.42, -hd + 0.48, hw - 0.48, 0.58, CROSS_Z - 0.55, SOLID, linen, null, TAG_LINEN);
    box(m, 0.78, 0.58, -hd + 0.48, hw - 0.48, 0.72, -hd + 0.7, SOLID, linen, null, TAG_LINEN);
    box(m, hw - 0.95, 0.12, CROSS_Z - 1.15, hw - 0.4, 0.55, CROSS_Z - 0.55, SOLID, dark, null, TAG_FURN);
    lantern(m, hw - 0.68, 0.58, CROSS_Z - 0.85, 0.7);
    box(m, 0.55, 0.12, -hd + 0.35, 1.15, 1.85, -hd + 0.95, SOLID, [0.36, 0.24, 0.13], null, TAG_FURN);

    // --- Bathroom (−X, −Z) ---
    box(m, -hw + 0.3, 0.12, -hd + 0.35, BATH_X - 0.25, 0.55, -hd + 1.55, SOLID, stone, null, TAG_STONE);
    box(m, -hw + 0.4, 0.45, -hd + 0.45, BATH_X - 0.35, 0.52, -hd + 1.45, SOLID, [0.45, 0.55, 0.6], null, TAG_STONE);
    box(m, -hw + 0.3, 0.12, CROSS_Z - 1.35, -hw + 1.05, 0.85, CROSS_Z - 0.45, SOLID, dark, null, TAG_FURN);
    box(m, -hw + 0.45, 0.85, CROSS_Z - 1.15, -hw + 0.9, 0.95, CROSS_Z - 0.65, SOLID, stone, null, TAG_STONE);
    box(m, BATH_X - 0.75, 0.12, -hd + 1.7, BATH_X - 0.25, 0.45, -hd + 2.25, SOLID, [0.75, 0.75, 0.72], null, TAG_STONE);
    box(m, BATH_X - 0.7, 0.45, -hd + 1.85, BATH_X - 0.3, 0.78, -hd + 2.15, SOLID, [0.78, 0.78, 0.76], null, TAG_STONE);

    lantern(m, -0.2, 2.15, 1.8, 1.0);
    lantern(m, hw - 0.9, 2.15, 1.6, 0.85);
    lantern(m, 1.6, 2.05, -hd + 1.5, 0.8);
    lantern(m, -hw + 0.9, 2.05, -hd + 1.2, 0.7);
    lantern(m, -DOOR_W * 0.5 - 0.35, 1.85, -hd - 0.15, 0.75);
    lantern(m, DOOR_W * 0.5 + 0.35, 1.85, -hd - 0.15, 0.75);
  }

  function addDeck(m, lod) {
    const deckCol = [0.4, 0.27, 0.14];
    const rail = [0.32, 0.21, 0.11];
    box(m, -2.4, -0.12, DECK_Z0, 2.4, 0.22, DECK_Z1, SOLID, deckCol, null, TAG_FLOOR);
    if (!lod) {
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.9;
        box(m, x - 0.02, 0.2, DECK_Z0 + 0.05, x + 0.02, 0.225, DECK_Z1 - 0.05, SOLID, [0.34, 0.22, 0.12], null, TAG_FURN);
      }
    }
    for (const x of [-2.25, -0.75, 0.75, 2.25]) {
      box(m, x - 0.07, -0.15, DECK_Z1 - 0.18, x + 0.07, 1.05, DECK_Z1 - 0.04, SOLID, rail, null, TAG_FURN);
    }
    box(m, -2.3, 0.95, DECK_Z1 - 0.16, 2.3, 1.05, DECK_Z1 - 0.05, SOLID, rail, null, TAG_FURN);
    box(m, -2.3, 0.55, DECK_Z1 - 0.16, 2.3, 0.62, DECK_Z1 - 0.05, SOLID, rail, null, TAG_FURN);
    box(m, -2.35, 0.95, DECK_Z0 + 0.2, -2.22, 1.05, DECK_Z1 - 0.05, SOLID, rail, null, TAG_FURN);
    box(m, 2.22, 0.95, DECK_Z0 + 0.2, 2.35, 1.05, DECK_Z1 - 0.05, SOLID, rail, null, TAG_FURN);
    if (!lod) {
      chair(m, -0.95, 0.22, DECK_Z0 + 1.55);
      chair(m, 0.95, 0.22, DECK_Z0 + 1.55);
      box(m, -0.22, 0.22, DECK_Z0 + 1.35, 0.22, 0.55, DECK_Z0 + 1.75, SOLID, rail, null, TAG_FURN);
      lantern(m, 0, 0.58, DECK_Z0 + 1.55, 0.65);
    }
  }

  // Curtain panel: subdivided sheet with fold UVs for alpha fabric shading.
  function curtainPanel(m, axis, fixed, a0, a1, y0, y1, inset) {
    const linen = [0.78, 0.72, 0.62];
    const folds = 7;
    const mid = (a0 + a1) * 0.5;
    for (let side = 0; side < 2; side++) {
      const lo = side === 0 ? a0 : mid;
      const hi = side === 0 ? mid : a1;
      for (let i = 0; i < folds; i++) {
        const t0 = i / folds, t1 = (i + 1) / folds;
        const aA = lo + (hi - lo) * t0;
        const aB = lo + (hi - lo) * t1;
        const depth = inset + 0.012 * Math.sin(i * 1.7 + side);
        const ids = [];
        // inset > 0 moves ocean (+Z) curtains inward (−Z). Side walls pass signed inset toward interior.
        const corners = axis === 'x'
          ? [[aA, y0, fixed - depth], [aB, y0, fixed - depth], [aB, y1, fixed - depth], [aA, y1, fixed - depth]]
          : [[fixed + depth, y0, aA], [fixed + depth, y0, aB], [fixed + depth, y1, aB], [fixed + depth, y1, aA]];
        const n = axis === 'x' ? [0, 0, -1] : [Math.sign(inset || 0.08) || 1, 0, 0];
        for (let c = 0; c < 4; c++) {
          const p = corners[c];
          const u = tagUV(TAG_CURTAIN, (c === 1 || c === 2 ? t1 : t0) + side, c < 2 ? 0 : 1)[0];
          const v = c < 2 ? 0 : 1;
          ids.push(m.v(p[0], p[1], p[2], n[0], n[1], n[2], linen[0], linen[1], linen[2], 0, SOLID, u, v));
        }
        m.tri(ids[0], ids[1], ids[2]);
        m.tri(ids[0], ids[2], ids[3]);
        // Backface so curtains read from outside too.
        const b = [];
        for (let c = 0; c < 4; c++) {
          const p = corners[c];
          const u = tagUV(TAG_CURTAIN, (c === 1 || c === 2 ? t1 : t0) + side, c < 2 ? 0 : 1)[0];
          const v = c < 2 ? 0 : 1;
          b.push(m.v(p[0], p[1], p[2], -n[0], -n[1], -n[2], linen[0], linen[1], linen[2], 0, SOLID, u, v));
        }
        m.tri(b[0], b[2], b[1]);
        m.tri(b[0], b[3], b[2]);
      }
    }
  }

  function makeCurtains(lod) {
    const m = new Mesh();
    if (lod) return m;
    const hw = HALF_W, hd = HALF_D;
    const oceanWins = [
      [-hw * 0.78, -hw * 0.78 + WIN_W],
      [hw * 0.78 - WIN_W, hw * 0.78]
    ];
    const sideWin = [0.15, 0.15 + WIN_W * 0.9];
    for (let w = 0; w < oceanWins.length; w++) {
      curtainPanel(m, 'x', hd - 0.04, oceanWins[w][0] + 0.06, oceanWins[w][1] - 0.06, WIN_SILL + 0.04, WIN_SILL + WIN_H - 0.06, 0.08);
    }
    curtainPanel(m, 'z', -hw + 0.04, sideWin[0] + 0.05, sideWin[1] - 0.05, WIN_SILL + 0.04, WIN_SILL + WIN_H * 0.95 - 0.06, 0.08);
    curtainPanel(m, 'z', hw - 0.04, sideWin[0] + 0.05, sideWin[1] - 0.05, WIN_SILL + 0.04, WIN_SILL + WIN_H * 0.95 - 0.06, -0.08);
    faceNormals(m);
    m.radius = Math.hypot(hw, hd) + 1;
    return m;
  }

  // Door leaf hinged at local x=0 (left jamb). Closed extends +X across the doorway.
  function makeDoor(lod) {
    const m = new Mesh();
    const thick = lod ? 0.07 : 0.055;
    const dark = [0.34, 0.22, 0.12];
    const plank = [0.42, 0.28, 0.15];
    box(m, 0.02, 0.06, -thick, DOOR_W - 0.02, DOOR_H - 0.04, thick, SOLID, plank, null, TAG_DOOR);
    if (!lod) {
      box(m, 0.1, 0.18, thick * 0.85, DOOR_W - 0.1, 0.26, thick * 1.15, SOLID, dark, null, TAG_DOOR);
      box(m, 0.1, DOOR_H * 0.48, thick * 0.85, DOOR_W - 0.1, DOOR_H * 0.48 + 0.08, thick * 1.15, SOLID, dark, null, TAG_DOOR);
      box(m, 0.1, DOOR_H - 0.28, thick * 0.85, DOOR_W - 0.1, DOOR_H - 0.2, thick * 1.15, SOLID, dark, null, TAG_DOOR);
      box(m, DOOR_W * 0.5 - 0.04, 0.2, thick * 0.85, DOOR_W * 0.5 + 0.04, DOOR_H - 0.22, thick * 1.15, SOLID, dark, null, TAG_DOOR);
      // Handle on free edge
      box(m, DOOR_W - 0.18, DOOR_H * 0.48 - 0.03, thick, DOOR_W - 0.08, DOOR_H * 0.48 + 0.03, thick + 0.05, SOLID, [0.55, 0.48, 0.32], null, TAG_STONE);
    }
    faceNormals(m);
    m.radius = DOOR_W + 0.4;
    return m;
  }

  function makeCabinShell(lod) {
    const m = new Mesh();
    const sides = lod ? 5 : 8;
    const r = lod ? LOG_R * 1.08 : LOG_R;
    const hw = HALF_W, hd = HALF_D;
    const step = r * 1.92;

    box(m, -hw - 0.35, -0.28, -hd - 0.35, hw + 0.35, 0.06, hd + 0.55, ROCK, [0.36, 0.32, 0.28]);
    // Interior floor planks (tagged rustic boards)
    box(m, -hw + 0.08, 0.05, -hd + 0.08, hw - 0.08, 0.12, hd - 0.08, SOLID, [0.4, 0.27, 0.14], null, TAG_FLOOR);

    const doorGap = [[-DOOR_W * 0.5, DOOR_W * 0.5]];
    const oceanWins = [
      [-hw * 0.78, -hw * 0.78 + WIN_W],
      [hw * 0.78 - WIN_W, hw * 0.78]
    ];
    const sideWin = [[0.15, 0.15 + WIN_W * 0.9]];

    const yTop = WALL_H;
    {
      const zf = hd;
      for (let y = r; y < yTop - r * 0.2; y += step) {
        const inWin = y > WIN_SILL && y < WIN_SILL + WIN_H;
        logRun(m, 'x', y, -hw, hw, zf, r * (0.94 + 0.06 * Math.sin(y * 11)), sides, inWin ? oceanWins : null);
      }
      for (let w = 0; w < oceanWins.length; w++) windowFrame(m, 'x', zf, oceanWins[w][0], oceanWins[w][1], WIN_SILL, WIN_SILL + WIN_H, 0.11);
    }
    // Door wall (−Z) — opening only; hinged leaf is a separate instance.
    {
      const zb = -hd;
      for (let y = r; y < yTop - r * 0.2; y += step) {
        const inDoor = y < DOOR_H;
        logRun(m, 'x', y, -hw, hw, zb, r * (0.94 + 0.06 * Math.sin(y * 9 + 1)), sides, inDoor ? doorGap : null);
      }
      box(m, -DOOR_W * 0.5 - 0.1, 0.05, zb - 0.1, -DOOR_W * 0.5 + 0.05, DOOR_H + 0.08, zb + 0.1, SOLID, [0.3, 0.2, 0.11], null, TAG_FURN);
      box(m, DOOR_W * 0.5 - 0.05, 0.05, zb - 0.1, DOOR_W * 0.5 + 0.1, DOOR_H + 0.08, zb + 0.1, SOLID, [0.3, 0.2, 0.11], null, TAG_FURN);
      box(m, -DOOR_W * 0.5 - 0.1, DOOR_H - 0.05, zb - 0.1, DOOR_W * 0.5 + 0.1, DOOR_H + 0.12, zb + 0.1, SOLID, [0.3, 0.2, 0.11], null, TAG_FURN);
    }
    for (const xw of [-hw, hw]) {
      for (let y = r; y < yTop - r * 0.2; y += step) {
        const inWin = y > WIN_SILL && y < WIN_SILL + WIN_H * 0.95;
        logRun(m, 'z', y, -hd, hd, xw, r * (0.94 + 0.06 * Math.sin(y * 8 + xw)), sides, inWin ? sideWin : null);
      }
      windowFrame(m, 'z', xw, sideWin[0][0], sideWin[0][1], WIN_SILL, WIN_SILL + WIN_H * 0.95, 0.1);
    }

    for (const [px, pz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) {
      const pts = [[px, 0.02, pz], [px, yTop + 0.15, pz]];
      tube(m, pts, sides, true, (u, ang, len) => {
        const c = woodCol(ang * 2, len);
        return [r * 1.15, c[0] * 0.92, c[1] * 0.92, c[2] * 0.92, 0, WOOD, ang / 6.2832, len * 0.4];
      });
    }

    const ridgeY = yTop + 1.55;
    const eaveY = yTop - 0.05;
    const over = 0.55;
    const roofCol = [0.28, 0.18, 0.1];
    {
      const thick = 0.09, z0 = -hd - over, z1 = hd + over + 0.25;
      const xE = -hw - over, xR = 0;
      const v = [];
      const pts = [
        [xE, eaveY, z0], [xR, ridgeY, z0], [xR, ridgeY, z1], [xE, eaveY, z1],
        [xE, eaveY + thick, z0], [xR, ridgeY + thick, z0], [xR, ridgeY + thick, z1], [xE, eaveY + thick, z1]
      ];
      for (let i = 0; i < 8; i++) {
        const q = pts[i];
        v.push(m.v(q[0], q[1], q[2], -0.5, 0.85, 0, roofCol[0], roofCol[1], roofCol[2], 0, WOOD, q[0] * 0.3, q[2] * 0.25));
      }
      const faces = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
      for (let f = 0; f < faces.length; f++) {
        const q = faces[f];
        m.tri(v[q[0]], v[q[1]], v[q[2]]);
        m.tri(v[q[0]], v[q[2]], v[q[3]]);
      }
    }
    {
      const thick = 0.09, z0 = -hd - over, z1 = hd + over + 0.25;
      const xE = hw + over, xR = 0;
      const v = [];
      const pts = [
        [xR, ridgeY, z0], [xE, eaveY, z0], [xE, eaveY, z1], [xR, ridgeY, z1],
        [xR, ridgeY + thick, z0], [xE, eaveY + thick, z0], [xE, eaveY + thick, z1], [xR, ridgeY + thick, z1]
      ];
      for (let i = 0; i < 8; i++) {
        const q = pts[i];
        v.push(m.v(q[0], q[1], q[2], 0.5, 0.85, 0, roofCol[0], roofCol[1], roofCol[2], 0, WOOD, q[0] * 0.3, q[2] * 0.25));
      }
      const faces = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
      for (let f = 0; f < faces.length; f++) {
        const q = faces[f];
        m.tri(v[q[0]], v[q[1]], v[q[2]]);
        m.tri(v[q[0]], v[q[2]], v[q[3]]);
      }
    }
    box(m, -0.08, ridgeY - 0.06, -hd - over, 0.08, ridgeY + 0.12, hd + over + 0.25, SOLID, [0.33, 0.22, 0.12], null, TAG_FURN);
    if (!lod) {
      for (const z of [-hd, hd]) {
        box(m, -0.12, yTop - 0.05, z - 0.06, 0.12, ridgeY - 0.05, z + 0.06, SOLID, [0.38, 0.25, 0.13], null, TAG_FURN);
        box(m, -hw * 0.55, yTop - 0.05, z - 0.05, -0.1, yTop + 0.85, z + 0.05, SOLID, [0.4, 0.27, 0.14], null, TAG_FURN);
        box(m, 0.1, yTop - 0.05, z - 0.05, hw * 0.55, yTop + 0.85, z + 0.05, SOLID, [0.4, 0.27, 0.14], null, TAG_FURN);
      }
    }

    // Interior partitions + ceiling (tagged wall / ceiling boards)
    const ceilY = yTop - 0.08;
    const plank = [0.46, 0.32, 0.18];
    const dark = [0.32, 0.22, 0.12];
    box(m, -hw + 0.12, ceilY - 0.04, -hd + 0.12, hw - 0.12, ceilY + 0.02, hd - 0.12, SOLID, [0.5, 0.38, 0.24], null, TAG_CEIL);
    // Interior wall lining behind living logs (reads as planked cabin walls)
    if (!lod) {
      box(m, -hw + 0.16, 0.12, -hd + 0.16, -hw + 0.22, ceilY - 0.04, hd - 0.16, SOLID, plank, null, TAG_WALL);
      box(m, hw - 0.22, 0.12, -hd + 0.16, hw - 0.16, ceilY - 0.04, hd - 0.16, SOLID, plank, null, TAG_WALL);
      box(m, -hw + 0.2, 0.12, hd - 0.22, hw - 0.2, ceilY - 0.04, hd - 0.16, SOLID, plank, null, TAG_WALL);
      box(m, -hw + 0.2, 0.12, -hd + 0.16, -DOOR_W * 0.5 - 0.12, ceilY - 0.04, -hd + 0.22, SOLID, plank, null, TAG_WALL);
      box(m, DOOR_W * 0.5 + 0.12, 0.12, -hd + 0.16, hw - 0.2, ceilY - 0.04, -hd + 0.22, SOLID, plank, null, TAG_WALL);
      box(m, -DOOR_W * 0.5 - 0.08, DOOR_H + 0.02, -hd + 0.16, DOOR_W * 0.5 + 0.08, ceilY - 0.04, -hd + 0.22, SOLID, plank, null, TAG_WALL);
    }
    box(m, -hw + 0.1, 0.12, CROSS_Z - 0.06, BATH_X - 0.05, ceilY - 0.02, CROSS_Z + 0.06, SOLID, plank, null, TAG_WALL);
    box(m, BATH_X + 0.05, 0.12, CROSS_Z - 0.06, 0.35, ceilY - 0.02, CROSS_Z + 0.06, SOLID, plank, null, TAG_WALL);
    box(m, 0.35 + BED_DOOR, 0.12, CROSS_Z - 0.06, hw - 0.1, ceilY - 0.02, CROSS_Z + 0.06, SOLID, plank, null, TAG_WALL);
    box(m, 0.32, 0.12, CROSS_Z - 0.08, 0.4, 2.05, CROSS_Z + 0.08, SOLID, dark, null, TAG_FURN);
    box(m, 0.35 + BED_DOOR - 0.05, 0.12, CROSS_Z - 0.08, 0.35 + BED_DOOR + 0.05, 2.05, CROSS_Z + 0.08, SOLID, dark, null, TAG_FURN);
    box(m, 0.32, 2.0, CROSS_Z - 0.08, 0.35 + BED_DOOR + 0.05, 2.12, CROSS_Z + 0.08, SOLID, dark, null, TAG_FURN);
    box(m, BATH_X - 0.06, 0.12, -hd + 0.1, BATH_X + 0.06, ceilY - 0.02, CROSS_Z - BATH_DOOR - 0.05, SOLID, plank, null, TAG_WALL);
    box(m, BATH_X - 0.06, 0.12, CROSS_Z - 0.05, BATH_X + 0.06, ceilY - 0.02, CROSS_Z + 0.02, SOLID, plank, null, TAG_WALL);
    box(m, BATH_X - 0.08, 0.12, CROSS_Z - BATH_DOOR - 0.08, BATH_X + 0.08, 2.05, CROSS_Z - BATH_DOOR + 0.02, SOLID, dark, null, TAG_FURN);
    box(m, BATH_X - 0.08, 0.12, CROSS_Z - 0.1, BATH_X + 0.08, 2.05, CROSS_Z - 0.02, SOLID, dark, null, TAG_FURN);
    box(m, BATH_X - 0.1, 2.0, CROSS_Z - BATH_DOOR - 0.05, BATH_X + 0.1, 2.12, CROSS_Z - 0.05, SOLID, dark, null, TAG_FURN);

    addFurniture(m, lod);
    addDeck(m, lod);

    faceNormals(m);
    let r2 = 1;
    for (let i = 0; i < m.pos.length; i += 3) {
      const d2 = m.pos[i] * m.pos[i] + m.pos[i + 1] * m.pos[i + 1] + m.pos[i + 2] * m.pos[i + 2];
      if (d2 > r2) r2 = d2;
    }
    m.radius = Math.sqrt(r2) + 1.5;
    m.wallH = yTop;
    return m;
  }

  function worldXZ(x, z, yaw, lx, lz) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    return [x + lx * cs - lz * sn, z + lx * sn + lz * cs];
  }

  function pushWallHits(hits, x, z, yaw) {
    const put = (lx, lz, rad) => {
      const p = worldXZ(x, z, yaw, lx, lz);
      hits.push(p[0], p[1], rad);
    };
    const r = 0.4;
    const step = 0.72;
    const doorClear = DOOR_W * 0.5 + 0.55;
    for (let lx = -HALF_W; lx <= HALF_W + 0.01; lx += step) {
      put(lx, HALF_D, r);
      if (Math.abs(lx) > doorClear) put(lx, -HALF_D, r);
    }
    for (let lz = -HALF_D + step; lz < HALF_D; lz += step) {
      put(-HALF_W, lz, r);
      put(HALF_W, lz, r);
    }
    put(-DOOR_W * 0.5 - 0.38, -HALF_D, r * 0.72);
    put(DOOR_W * 0.5 + 0.38, -HALF_D, r * 0.72);

    const ir = 0.28;
    const bedDoorLo = 0.35, bedDoorHi = 0.35 + BED_DOOR;
    const bathDoorLo = CROSS_Z - BATH_DOOR, bathDoorHi = CROSS_Z - 0.05;
    for (let lx = -HALF_W + 0.3; lx < HALF_W - 0.2; lx += 0.55) {
      if (lx > bedDoorLo - 0.15 && lx < bedDoorHi + 0.15) continue;
      put(lx, CROSS_Z, ir);
    }
    for (let lz = -HALF_D + 0.35; lz < CROSS_Z; lz += 0.55) {
      if (lz > bathDoorLo - 0.1 && lz < bathDoorHi + 0.1) continue;
      put(BATH_X, lz, ir);
    }
    put(-HALF_W + 0.75, 1.95, 0.55);
    put(HALF_W - 0.85, 1.7, 0.55);
    put(1.7, -HALF_D + 1.5, 0.7);
    put(-HALF_W + 0.9, -HALF_D + 0.95, 0.45);
    for (const lx of [-2.25, 2.25]) put(lx, DECK_Z1 - 0.1, 0.25);
  }

  function pushDoorHits(hits, x, z, yaw, open) {
    // Always four slots so open/close can rewrite walkHits in place.
    const put = (lx, lz, rad) => {
      const p = worldXZ(x, z, yaw, lx, lz);
      hits.push(p[0], p[1], rad);
    };
    if (!open) {
      // Closed: block the doorway (threshold stays clear enough that closing never traps).
      const xs = [-DOOR_W * 0.38, -DOOR_W * 0.13, DOOR_W * 0.13, DOOR_W * 0.38];
      for (let i = 0; i < 4; i++) put(xs[i], -HALF_D, 0.3);
    } else {
      // Open: block along the swung leaf; doorway walkable.
      const ang = DOOR_OPEN_ANG;
      const hinge = -DOOR_W * 0.5;
      const ts = [0.22, 0.45, 0.68, 0.9];
      for (let i = 0; i < 4; i++) {
        const t = ts[i];
        put(hinge + Math.cos(ang) * DOOR_W * t, -HALF_D + Math.sin(ang) * DOOR_W * t, 0.24);
      }
    }
  }

  function plantYard(ctx, x, z, yaw) {
    if (!ctx.plants) return;
    const putXZ = (lx, lz) => worldXZ(x, z, yaw, lx, lz);
    const fern = ctx.plants.fernIds;
    const shrub = ctx.plants.shrubIds;
    const flower = ctx.plants.flowerIds;
    const rock = ctx.plants.rockIds;
    const pick = (ids, ax, az) => ids[Math.abs(Math.floor(ax * 7.3 + az * 3.1)) % ids.length];
    const spots = [
      [-5.5, -2.5], [5.2, -3.0], [-6.2, 2.0], [6.0, 1.5],
      [-4.0, 5.5], [4.2, 5.8], [-7.5, 0.5], [7.2, -0.8],
      [-3.2, -6.5], [3.5, -6.2], [-5.0, 7.0], [5.5, 6.5]
    ];
    for (let i = 0; i < spots.length; i++) {
      const p = putXZ(spots[i][0], spots[i][1]);
      const h = fieldSample(ctx.world, p[0], p[1]);
      if (h < 8 || h > 30) continue;
      const tint = [0.82 + (i % 5) * 0.03, 0.88, 0.78];
      if (fern && i % 3 === 0) {
        const sc = 1.1 + (i % 4) * 0.15;
        ctx.scatter.add(pick(fern, p[0], p[1]), p[0], h, p[1], i * 1.7, sc, tint, 0.7, 0.9, 0.4);
      } else if (shrub && i % 3 === 1) {
        const sc = 1.2 + (i % 3) * 0.2;
        ctx.scatter.add(pick(shrub, p[0], p[1]), p[0], h, p[1], i * 2.1, sc, tint, 0.75, 0.85, 0.4);
      } else if (flower) {
        const f = flower[i % flower.length];
        const id = f.id != null ? f.id : f;
        ctx.scatter.add(id, p[0], h, p[1], i * 1.3, 0.95, [1, 1, 1], 1, 0.9, 0.5);
      }
      if (rock && i % 4 === 0) {
        const sc = 0.45 + (i % 3) * 0.12;
        ctx.scatter.add(pick(rock, p[0], p[1]), p[0], h - sc * 0.25, p[1], i, sc, [0.85, 0.8, 0.72], 0.55);
      }
    }
  }

  g.__wwOverlookCabin = function (ctx) {
    const site = ctx.site || {};
    const x = site.x != null ? site.x : CX;
    const z = site.z != null ? site.z : CZ;
    const yaw = site.yaw != null ? site.yaw : VIEW_YAW;
    const fine = makeCabinShell(0);
    const far = makeCabinShell(1);
    const id = ctx.scatter.proto([fine, far], fine.radius, [90, 220]);
    const ground = fieldSample(ctx.world, x, z);
    const y = ground - 0.04;
    ctx.scatter.add(id, x, y, z, yaw, 1, [1, 1, 1], 1, 0);

    const doorFine = makeDoor(0);
    const doorFar = makeDoor(1);
    const doorId = ctx.scatter.proto([doorFine, doorFar], doorFine.radius, [70, 160]);
    const hingeLocal = [-DOOR_W * 0.5, -HALF_D];
    const hinge = worldXZ(x, z, yaw, hingeLocal[0], hingeLocal[1]);
    // Start open so the cabin stays enterable; G closes / reopens near the doorway.
    const doorOpen0 = true;
    const doorYaw0 = yaw + (doorOpen0 ? DOOR_OPEN_ANG : 0);
    ctx.scatter.add(doorId, hinge[0], y, hinge[1], doorYaw0, 1, [1, 1, 1], 1, 0);
    const doorInst = ctx.scatter.kind.length - 1;

    const curtainMesh = makeCurtains(0);
    const curtainPacked = typeof packMeshes === 'function' ? packMeshes([curtainMesh]) : null;

    if (ctx.walkHits) {
      pushWallHits(ctx.walkHits, x, z, yaw);
    }
    const doorHitStart = ctx.walkHits ? ctx.walkHits.length : 0;
    if (ctx.walkHits) pushDoorHits(ctx.walkHits, x, z, yaw, doorOpen0);
    const doorHitCount = ctx.walkHits ? (ctx.walkHits.length - doorHitStart) / 3 : 0;

    plantYard(ctx, x, z, yaw);
    const doorLocal = [0, -HALF_D - 2.4];
    const approach = {
      x: x + doorLocal[0] * Math.cos(yaw) - doorLocal[1] * Math.sin(yaw),
      z: z + doorLocal[0] * Math.sin(yaw) + doorLocal[1] * Math.cos(yaw),
      yaw: yaw + Math.PI,
      pitch: -0.08
    };
    const interior = { x: x, z: z, yaw: yaw, pitch: -0.05 };
    const living = {
      x: x + 0 * Math.cos(yaw) - 1.8 * Math.sin(yaw),
      z: z + 0 * Math.sin(yaw) + 1.8 * Math.cos(yaw),
      yaw: yaw,
      pitch: -0.08
    };
    const ocean = {
      x: x + 0 * Math.cos(yaw) - (DECK_Z0 + 1.4) * Math.sin(yaw),
      z: z + 0 * Math.sin(yaw) + (DECK_Z0 + 1.4) * Math.cos(yaw),
      yaw: yaw,
      pitch: -0.1
    };

    function doorThresholdOccupied(px, pz) {
      // Local space near the doorway volume (includes a step inside and out).
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const dx = px - x, dz = pz - z;
      const lx = dx * cs + dz * sn;
      const lz = -dx * sn + dz * cs;
      return Math.abs(lx) < DOOR_W * 0.55 && lz > -HALF_D - 0.85 && lz < -HALF_D + 0.95;
    }

    function syncDoorCollision(open) {
      if (!ctx.walkHits || !doorHitCount) return;
      // Zero radii first, then rewrite closed/open pattern in place (fixed slot count).
      for (let i = 0; i < doorHitCount; i++) {
        ctx.walkHits[doorHitStart + i * 3 + 2] = 0.01;
      }
      const tmp = [];
      pushDoorHits(tmp, x, z, yaw, open);
      const n = Math.min(doorHitCount, tmp.length / 3);
      for (let i = 0; i < n; i++) {
        ctx.walkHits[doorHitStart + i * 3] = tmp[i * 3];
        ctx.walkHits[doorHitStart + i * 3 + 1] = tmp[i * 3 + 1];
        ctx.walkHits[doorHitStart + i * 3 + 2] = tmp[i * 3 + 2];
      }
    }

    function setDoorOpen(open, scatterData, rebuildWalk) {
      const oc = g.__overlookCabin;
      if (!oc) return false;
      if (!open && oc.doorOpen && typeof oc._playerXZ === 'function') {
        const p = oc._playerXZ();
        if (p && doorThresholdOccupied(p[0], p[1])) return false; // refuse close while standing in the doorway
      }
      oc.doorOpen = !!open;
      if (scatterData) {
        const o = doorInst * 12;
        scatterData[o + 3] = yaw + (oc.doorOpen ? DOOR_OPEN_ANG : 0);
      }
      syncDoorCollision(oc.doorOpen);
      if (typeof rebuildWalk === 'function') rebuildWalk();
      return true;
    }

    function toggleDoor(scatterData, rebuildWalk) {
      const oc = g.__overlookCabin;
      return setDoorOpen(!(oc && oc.doorOpen), scatterData, rebuildWalk);
    }

    function nearDoor(px, pz) {
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const dx = px - x, dz = pz - z;
      const lx = dx * cs + dz * sn;
      const lz = -dx * sn + dz * cs;
      return Math.abs(lx) < 1.35 && lz > -HALF_D - 2.2 && lz < -HALF_D + 1.6;
    }

    g.__overlookCabin = {
      x: x, y: y, z: z, yaw: yaw, ground: ground,
      halfW: HALF_W, halfD: HALF_D, wallH: WALL_H,
      approach: approach, interior: interior, living: living, ocean: ocean,
      deck: { z0: DECK_Z0, z1: DECK_Z1 },
      doorOpen: doorOpen0,
      doorInst: doorInst,
      doorW: DOOR_W,
      doorH: DOOR_H,
      hinge: { x: hinge[0], z: hinge[1] },
      curtainPacked: curtainPacked,
      curtainLocal: { x: 0, y: 0, z: 0, yaw: yaw },
      nearDoor: nearDoor,
      toggleDoor: toggleDoor,
      setDoorOpen: setDoorOpen,
      doorThresholdOccupied: doorThresholdOccupied,
      _playerXZ: null
    };
    return g.__overlookCabin;
  };

  g.__wwOverlookCabinSite = { x: CX, z: CZ, yaw: VIEW_YAW, clear: 16 };
})(typeof globalThis !== 'undefined' ? globalThis : this);
