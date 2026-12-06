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

  function woodCol(u, v) {
    const t = 0.82 + 0.18 * ((Math.sin(u * 7.1 + v * 3.3) + 1) * 0.5);
    return [0.42 * t, 0.28 * t, 0.15 * t];
  }

  function rockCol(u) {
    const t = 0.75 + 0.25 * u;
    return [0.38 * t, 0.34 * t, 0.3 * t];
  }

  // Axis-aligned box. Lamp: kind SOLID + lampGlow (uv.x=50+ marks emissive in fsMesh).
  function box(m, x0, y0, z0, x1, y1, z1, kind, col, lampGlow) {
    const c = col || (kind === ROCK ? rockCol(0.5) : woodCol(0.2, 0.2));
    const xA = Math.min(x0, x1), xB = Math.max(x0, x1);
    const yA = Math.min(y0, y1), yB = Math.max(y0, y1);
    const zA = Math.min(z0, z1), zB = Math.max(z0, z1);
    const p = [
      [xA, yA, zA], [xB, yA, zA], [xB, yA, zB], [xA, yA, zB],
      [xA, yB, zA], [xB, yB, zA], [xB, yB, zB], [xA, yB, zB]
    ];
    const id = [];
    const uLamp = lampGlow != null ? 50 + lampGlow : null;
    for (let i = 0; i < 8; i++) {
      const q = p[i];
      const u = uLamp != null ? uLamp : (q[0] * 0.35 + q[2] * 0.2);
      const v = uLamp != null ? lampGlow : (q[1] * 0.45);
      id.push(m.v(q[0], q[1], q[2], 0, 1, 0, c[0], c[1], c[2], 0, kind, u, v));
    }
    const faces = [
      [0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]
    ];
    for (let f = 0; f < faces.length; f++) {
      const q = faces[f];
      m.tri(id[q[0]], id[q[1]], id[q[2]]);
      m.tri(id[q[0]], id[q[2]], id[q[3]]);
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
      box(m, a0 - 0.07, y0 - 0.1, fixed - d, a1 + 0.07, y0 + 0.06, fixed + d, WOOD, dark);
      box(m, a0 - 0.07, y1 - 0.06, fixed - d, a1 + 0.07, y1 + 0.1, fixed + d, WOOD, dark);
      box(m, a0 - 0.09, y0, fixed - d, a0 + 0.06, y1, fixed + d, WOOD, dark);
      box(m, a1 - 0.06, y0, fixed - d, a1 + 0.09, y1, fixed + d, WOOD, dark);
      box(m, mid - 0.04, y0 + 0.04, fixed - d * 0.7, mid + 0.04, y1 - 0.04, fixed + d * 0.7, WOOD, dark);
      box(m, a0 + 0.08, (y0 + y1) * 0.5 - 0.035, fixed - d * 0.7, a1 - 0.08, (y0 + y1) * 0.5 + 0.035, fixed + d * 0.7, WOOD, dark);
    } else {
      box(m, fixed - d, y0 - 0.1, a0 - 0.07, fixed + d, y0 + 0.06, a1 + 0.07, WOOD, dark);
      box(m, fixed - d, y1 - 0.06, a0 - 0.07, fixed + d, y1 + 0.1, a1 + 0.07, WOOD, dark);
      box(m, fixed - d, y0, a0 - 0.09, fixed + d, y1, a0 + 0.06, WOOD, dark);
      box(m, fixed - d, y0, a1 - 0.06, fixed + d, y1, a1 + 0.09, WOOD, dark);
      box(m, fixed - d * 0.7, y0 + 0.04, mid - 0.04, fixed + d * 0.7, y1 - 0.04, mid + 0.04, WOOD, dark);
      box(m, fixed - d * 0.7, (y0 + y1) * 0.5 - 0.035, a0 + 0.08, fixed + d * 0.7, (y0 + y1) * 0.5 + 0.035, a1 - 0.08, WOOD, dark);
    }
  }

  function lantern(m, x, y, z, scale) {
    const s = scale || 1;
    // Warm bulb (emissive SOLID) + wood cage.
    box(m, x - 0.06 * s, y, z - 0.06 * s, x + 0.06 * s, y + 0.12 * s, z + 0.06 * s, SOLID, [1.4, 1.05, 0.55], 0.85);
    box(m, x - 0.08 * s, y - 0.04 * s, z - 0.08 * s, x + 0.08 * s, y, z + 0.08 * s, WOOD, [0.28, 0.18, 0.1]);
    box(m, x - 0.09 * s, y + 0.12 * s, z - 0.09 * s, x + 0.09 * s, y + 0.16 * s, z + 0.09 * s, WOOD, [0.28, 0.18, 0.1]);
    box(m, x - 0.015 * s, y + 0.16 * s, z - 0.015 * s, x + 0.015 * s, y + 0.32 * s, z + 0.015 * s, WOOD, [0.32, 0.22, 0.12]);
  }

  function chair(m, x, y, z, yaw) {
    // Adirondack-ish lounge facing +local Z after yaw bake via manual offsets (pre-rotated in caller).
    const seat = [0.4, 0.28, 0.16];
    const dark = [0.32, 0.22, 0.11];
    box(m, x - 0.32, y + 0.28, z - 0.28, x + 0.32, y + 0.36, z + 0.22, WOOD, seat);
    box(m, x - 0.3, y + 0.36, z - 0.3, x + 0.3, y + 0.78, z - 0.18, WOOD, seat);
    box(m, x - 0.38, y + 0.36, z - 0.2, x - 0.3, y + 0.52, z + 0.18, WOOD, dark);
    box(m, x + 0.3, y + 0.36, z - 0.2, x + 0.38, y + 0.52, z + 0.18, WOOD, dark);
    box(m, x - 0.3, y, z - 0.26, x - 0.22, y + 0.28, z - 0.18, WOOD, dark);
    box(m, x + 0.22, y, z - 0.26, x + 0.3, y + 0.28, z - 0.18, WOOD, dark);
    box(m, x - 0.3, y, z + 0.12, x - 0.22, y + 0.28, z + 0.2, WOOD, dark);
    box(m, x + 0.22, y, z + 0.12, x + 0.3, y + 0.28, z + 0.2, WOOD, dark);
  }

  function addFurniture(m, lod) {
    const hw = HALF_W, hd = HALF_D;
    const plank = [0.46, 0.32, 0.18];
    const dark = [0.3, 0.2, 0.11];
    const linen = [0.72, 0.68, 0.58];
    const clay = [0.55, 0.42, 0.32];
    const stone = [0.55, 0.52, 0.48];
    if (lod) {
      // Coarse LOD: blocky stand-ins.
      box(m, -1.4, 0.12, 1.2, 1.4, 0.55, 2.6, WOOD, plank);
      box(m, -hw + 0.25, 0.12, 0.4, -hw + 1.35, 0.95, 2.8, WOOD, dark);
      box(m, 0.6, 0.12, -hd + 0.35, hw - 0.35, 0.55, CROSS_Z - 0.35, WOOD, dark);
      return;
    }

    // --- Living (ocean half, +Z) ---
    // Sofa against −X wall, facing ocean windows.
    box(m, -hw + 0.35, 0.12, 1.0, -hw + 1.15, 0.48, 2.9, WOOD, [0.38, 0.26, 0.15]);
    box(m, -hw + 0.35, 0.48, 1.0, -hw + 1.15, 0.72, 1.2, WOOD, linen);
    box(m, -hw + 0.35, 0.48, 2.7, -hw + 1.15, 0.72, 2.9, WOOD, linen);
    box(m, -hw + 0.35, 0.48, 1.15, -hw + 0.5, 0.95, 2.75, WOOD, linen);
    // Coffee table
    box(m, -0.55, 0.12, 1.7, 0.55, 0.18, 2.45, WOOD, plank);
    box(m, -0.5, 0.18, 1.75, 0.5, 0.42, 2.4, WOOD, [0.42, 0.3, 0.16]);
    // Low shelf / sideboard under ocean windows
    box(m, -1.1, 0.12, hd - 0.85, 1.1, 0.55, hd - 0.35, WOOD, dark);
    box(m, -1.05, 0.55, hd - 0.8, 1.05, 0.62, hd - 0.4, WOOD, plank);
    // Rug suggestion (thin dark mat)
    box(m, -1.5, 0.125, 1.1, 1.2, 0.135, 2.85, SOLID, [0.28, 0.22, 0.16]);

    // --- Kitchen (+X living side) ---
    box(m, hw - 1.45, 0.12, 0.5, hw - 0.3, 0.92, 2.95, WOOD, dark);
    box(m, hw - 1.45, 0.92, 0.5, hw - 0.3, 0.98, 2.95, WOOD, [0.5, 0.48, 0.44]);
    // Sink basin
    box(m, hw - 1.2, 0.98, 1.55, hw - 0.55, 1.05, 2.15, SOLID, stone);
    box(m, hw - 1.12, 0.78, 1.62, hw - 0.63, 0.98, 2.08, SOLID, [0.35, 0.38, 0.4]);
    // Stove block
    box(m, hw - 1.35, 0.98, 2.35, hw - 0.4, 1.02, 2.85, SOLID, [0.15, 0.15, 0.16]);
    box(m, hw - 1.2, 1.02, 2.45, hw - 0.95, 1.08, 2.7, SOLID, [0.2, 0.2, 0.22]);
    box(m, hw - 0.8, 1.02, 2.45, hw - 0.55, 1.08, 2.7, SOLID, [0.2, 0.2, 0.22]);
    // Upper shelves
    box(m, hw - 1.35, 1.55, 0.6, hw - 0.35, 1.62, 1.4, WOOD, plank);
    box(m, hw - 1.35, 1.85, 0.6, hw - 0.35, 1.92, 1.4, WOOD, plank);
    // Cutting board / crock accents
    box(m, hw - 1.3, 0.98, 0.7, hw - 0.9, 1.04, 1.05, WOOD, [0.55, 0.4, 0.22]);
    box(m, hw - 0.75, 0.98, 0.85, hw - 0.55, 1.22, 1.05, SOLID, clay);

    // --- Bedroom (+X, −Z) ---
    box(m, 0.7, 0.12, -hd + 0.4, hw - 0.4, 0.42, CROSS_Z - 0.45, WOOD, dark);
    box(m, 0.78, 0.42, -hd + 0.48, hw - 0.48, 0.58, CROSS_Z - 0.55, SOLID, linen);
    box(m, 0.78, 0.58, -hd + 0.48, hw - 0.48, 0.72, -hd + 0.7, SOLID, linen); // pillows
    // Nightstand
    box(m, hw - 0.95, 0.12, CROSS_Z - 1.15, hw - 0.4, 0.55, CROSS_Z - 0.55, WOOD, dark);
    lantern(m, hw - 0.68, 0.58, CROSS_Z - 0.85, 0.7);
    // Small wardrobe
    box(m, 0.55, 0.12, -hd + 0.35, 1.15, 1.85, -hd + 0.95, WOOD, [0.36, 0.24, 0.13]);

    // --- Bathroom (−X, −Z) ---
    // Tub
    box(m, -hw + 0.3, 0.12, -hd + 0.35, BATH_X - 0.25, 0.55, -hd + 1.55, SOLID, stone);
    box(m, -hw + 0.4, 0.45, -hd + 0.45, BATH_X - 0.35, 0.52, -hd + 1.45, SOLID, [0.45, 0.55, 0.6]);
    // Vanity + basin
    box(m, -hw + 0.3, 0.12, CROSS_Z - 1.35, -hw + 1.05, 0.85, CROSS_Z - 0.45, WOOD, dark);
    box(m, -hw + 0.45, 0.85, CROSS_Z - 1.15, -hw + 0.9, 0.95, CROSS_Z - 0.65, SOLID, stone);
    // Toilet block
    box(m, BATH_X - 0.75, 0.12, -hd + 1.7, BATH_X - 0.25, 0.45, -hd + 2.25, SOLID, [0.75, 0.75, 0.72]);
    box(m, BATH_X - 0.7, 0.45, -hd + 1.85, BATH_X - 0.3, 0.78, -hd + 2.15, SOLID, [0.78, 0.78, 0.76]);

    // --- Warm interior lighting ---
    lantern(m, -0.2, 2.15, 1.8, 1.0); // living ceiling
    lantern(m, hw - 0.9, 2.15, 1.6, 0.85); // kitchen
    lantern(m, 1.6, 2.05, -hd + 1.5, 0.8); // bedroom
    lantern(m, -hw + 0.9, 2.05, -hd + 1.2, 0.7); // bath
    // Exterior porch lanterns by door
    lantern(m, -DOOR_W * 0.5 - 0.35, 1.85, -hd - 0.15, 0.75);
    lantern(m, DOOR_W * 0.5 + 0.35, 1.85, -hd - 0.15, 0.75);
  }

  function addDeck(m, lod) {
    const deckCol = [0.4, 0.27, 0.14];
    const rail = [0.32, 0.21, 0.11];
    // Elevated timber deck facing ocean (+Z).
    box(m, -2.4, -0.12, DECK_Z0, 2.4, 0.22, DECK_Z1, WOOD, deckCol);
    // Plank score (visual ridges)
    if (!lod) {
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.9;
        box(m, x - 0.02, 0.2, DECK_Z0 + 0.05, x + 0.02, 0.225, DECK_Z1 - 0.05, WOOD, [0.34, 0.22, 0.12]);
      }
    }
    // Posts + rail toward ocean
    for (const x of [-2.25, -0.75, 0.75, 2.25]) {
      box(m, x - 0.07, -0.15, DECK_Z1 - 0.18, x + 0.07, 1.05, DECK_Z1 - 0.04, WOOD, rail);
    }
    box(m, -2.3, 0.95, DECK_Z1 - 0.16, 2.3, 1.05, DECK_Z1 - 0.05, WOOD, rail);
    box(m, -2.3, 0.55, DECK_Z1 - 0.16, 2.3, 0.62, DECK_Z1 - 0.05, WOOD, rail);
    // Side rails
    box(m, -2.35, 0.95, DECK_Z0 + 0.2, -2.22, 1.05, DECK_Z1 - 0.05, WOOD, rail);
    box(m, 2.22, 0.95, DECK_Z0 + 0.2, 2.35, 1.05, DECK_Z1 - 0.05, WOOD, rail);
    // Two chairs facing ocean (local +Z)
    if (!lod) {
      chair(m, -0.95, 0.22, DECK_Z0 + 1.55);
      chair(m, 0.95, 0.22, DECK_Z0 + 1.55);
      // Small side table between chairs
      box(m, -0.22, 0.22, DECK_Z0 + 1.35, 0.22, 0.55, DECK_Z0 + 1.75, WOOD, rail);
      lantern(m, 0, 0.58, DECK_Z0 + 1.55, 0.65);
    }
    // Stairs down toward inland approach left of door... actually ocean deck stays level with floor.
  }

  function makeCabinShell(lod) {
    const m = new Mesh();
    const sides = lod ? 5 : 8;
    const r = lod ? LOG_R * 1.08 : LOG_R;
    const hw = HALF_W, hd = HALF_D;
    const step = r * 1.92;

    box(m, -hw - 0.35, -0.28, -hd - 0.35, hw + 0.35, 0.06, hd + 0.55, ROCK, [0.36, 0.32, 0.28]);
    box(m, -hw + 0.08, 0.05, -hd + 0.08, hw - 0.08, 0.12, hd - 0.08, WOOD, [0.4, 0.27, 0.14]);

    const doorGap = [[-DOOR_W * 0.5, DOOR_W * 0.5]];
    const oceanWins = [
      [-hw * 0.78, -hw * 0.78 + WIN_W],
      [hw * 0.78 - WIN_W, hw * 0.78]
    ];
    const sideWin = [[0.15, 0.15 + WIN_W * 0.9]];

    const yTop = WALL_H;
    // Ocean wall (+Z) — large open scenic windows
    {
      const zf = hd;
      for (let y = r; y < yTop - r * 0.2; y += step) {
        const inWin = y > WIN_SILL && y < WIN_SILL + WIN_H;
        logRun(m, 'x', y, -hw, hw, zf, r * (0.94 + 0.06 * Math.sin(y * 11)), sides, inWin ? oceanWins : null);
      }
      for (let w = 0; w < oceanWins.length; w++) windowFrame(m, 'x', zf, oceanWins[w][0], oceanWins[w][1], WIN_SILL, WIN_SILL + WIN_H, 0.11);
    }
    // Door wall (−Z)
    {
      const zb = -hd;
      for (let y = r; y < yTop - r * 0.2; y += step) {
        const inDoor = y < DOOR_H;
        logRun(m, 'x', y, -hw, hw, zb, r * (0.94 + 0.06 * Math.sin(y * 9 + 1)), sides, inDoor ? doorGap : null);
      }
      box(m, -DOOR_W * 0.5 - 0.1, 0.05, zb - 0.1, -DOOR_W * 0.5 + 0.05, DOOR_H + 0.08, zb + 0.1, WOOD, [0.3, 0.2, 0.11]);
      box(m, DOOR_W * 0.5 - 0.05, 0.05, zb - 0.1, DOOR_W * 0.5 + 0.1, DOOR_H + 0.08, zb + 0.1, WOOD, [0.3, 0.2, 0.11]);
      box(m, -DOOR_W * 0.5 - 0.1, DOOR_H - 0.05, zb - 0.1, DOOR_W * 0.5 + 0.1, DOOR_H + 0.12, zb + 0.1, WOOD, [0.3, 0.2, 0.11]);
    }
    // Side walls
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

    // Roof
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
    box(m, -0.08, ridgeY - 0.06, -hd - over, 0.08, ridgeY + 0.12, hd + over + 0.25, WOOD, [0.33, 0.22, 0.12]);
    if (!lod) {
      for (const z of [-hd, hd]) {
        box(m, -0.12, yTop - 0.05, z - 0.06, 0.12, ridgeY - 0.05, z + 0.06, WOOD, [0.38, 0.25, 0.13]);
        box(m, -hw * 0.55, yTop - 0.05, z - 0.05, -0.1, yTop + 0.85, z + 0.05, WOOD, [0.4, 0.27, 0.14]);
        box(m, 0.1, yTop - 0.05, z - 0.05, hw * 0.55, yTop + 0.85, z + 0.05, WOOD, [0.4, 0.27, 0.14]);
      }
    }

    // Interior partitions + ceiling
    const ceilY = yTop - 0.08;
    const plank = [0.46, 0.32, 0.18];
    const dark = [0.32, 0.22, 0.12];
    box(m, -hw + 0.12, ceilY - 0.04, -hd + 0.12, hw - 0.12, ceilY + 0.02, hd - 0.12, WOOD, [0.5, 0.38, 0.24]);
    box(m, -hw + 0.1, 0.12, CROSS_Z - 0.06, BATH_X - 0.05, ceilY - 0.02, CROSS_Z + 0.06, WOOD, plank);
    box(m, BATH_X + 0.05, 0.12, CROSS_Z - 0.06, 0.35, ceilY - 0.02, CROSS_Z + 0.06, WOOD, plank);
    box(m, 0.35 + BED_DOOR, 0.12, CROSS_Z - 0.06, hw - 0.1, ceilY - 0.02, CROSS_Z + 0.06, WOOD, plank);
    box(m, 0.32, 0.12, CROSS_Z - 0.08, 0.4, 2.05, CROSS_Z + 0.08, WOOD, dark);
    box(m, 0.35 + BED_DOOR - 0.05, 0.12, CROSS_Z - 0.08, 0.35 + BED_DOOR + 0.05, 2.05, CROSS_Z + 0.08, WOOD, dark);
    box(m, 0.32, 2.0, CROSS_Z - 0.08, 0.35 + BED_DOOR + 0.05, 2.12, CROSS_Z + 0.08, WOOD, dark);
    box(m, BATH_X - 0.06, 0.12, -hd + 0.1, BATH_X + 0.06, ceilY - 0.02, CROSS_Z - BATH_DOOR - 0.05, WOOD, plank);
    box(m, BATH_X - 0.06, 0.12, CROSS_Z - 0.05, BATH_X + 0.06, ceilY - 0.02, CROSS_Z + 0.02, WOOD, plank);
    box(m, BATH_X - 0.08, 0.12, CROSS_Z - BATH_DOOR - 0.08, BATH_X + 0.08, 2.05, CROSS_Z - BATH_DOOR + 0.02, WOOD, dark);
    box(m, BATH_X - 0.08, 0.12, CROSS_Z - 0.1, BATH_X + 0.08, 2.05, CROSS_Z - 0.02, WOOD, dark);
    box(m, BATH_X - 0.1, 2.0, CROSS_Z - BATH_DOOR - 0.05, BATH_X + 0.1, 2.12, CROSS_Z - 0.05, WOOD, dark);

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

  function pushWallHits(hits, x, z, yaw) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const put = (lx, lz, rad) => {
      hits.push(x + lx * cs - lz * sn, z + lx * sn + lz * cs, rad);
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
    // Furniture / kitchen / bed blockers (low cylinders)
    put(-HALF_W + 0.75, 1.95, 0.55); // sofa
    put(HALF_W - 0.85, 1.7, 0.55); // kitchen counter
    put(1.7, -HALF_D + 1.5, 0.7); // bed
    put(-HALF_W + 0.9, -HALF_D + 0.95, 0.45); // tub
    // Deck rail posts
    for (const lx of [-2.25, 2.25]) put(lx, DECK_Z1 - 0.1, 0.25);
  }

  function plantYard(ctx, x, z, yaw) {
    if (!ctx.plants) return;
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const putXZ = (lx, lz) => [x + lx * cs - lz * sn, z + lx * sn + lz * cs];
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
    if (ctx.walkHits) pushWallHits(ctx.walkHits, x, z, yaw);
    plantYard(ctx, x, z, yaw);
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const doorLocal = [0, -HALF_D - 2.4];
    const approach = {
      x: x + doorLocal[0] * cs - doorLocal[1] * sn,
      z: z + doorLocal[0] * sn + doorLocal[1] * cs,
      yaw: yaw + Math.PI,
      pitch: -0.08
    };
    const interior = { x: x, z: z, yaw: yaw, pitch: -0.05 };
    const living = {
      x: x + 0 * cs - 1.8 * sn,
      z: z + 0 * sn + 1.8 * cs,
      yaw: yaw,
      pitch: -0.08
    };
    const ocean = {
      x: x + 0 * cs - (DECK_Z0 + 1.4) * sn,
      z: z + 0 * sn + (DECK_Z0 + 1.4) * cs,
      yaw: yaw,
      pitch: -0.1
    };
    g.__overlookCabin = {
      x: x, y: y, z: z, yaw: yaw, ground: ground,
      halfW: HALF_W, halfD: HALF_D, wallH: WALL_H,
      approach: approach, interior: interior, living: living, ocean: ocean,
      deck: { z0: DECK_Z0, z1: DECK_Z1 }
    };
    return g.__overlookCabin;
  };

  g.__wwOverlookCabinSite = { x: CX, z: CZ, yaw: VIEW_YAW, clear: 16 };
})(typeof globalThis !== 'undefined' ? globalThis : this);
