// Deferred: one huge wooden wreck on the deep basin floor. Off the critical pack.
// Shelf hulls in fish.js (x 232 and x 240) are a different, smaller habitat.
// Direct-eval'd before plantReef so Mesh, tube, LEAF and fieldSample are in scope.
(function (g) {
  const WOOD = 9;
  const WX = 336, WZ = -150;
  // Must match the centre drop of ancientHollow in coastHeight.
  const HOLLOW = 0.55;
  // Bow toward the west. The heeled port side is the northern lip, toward the island.
  const YAW = Math.PI + 0.18;
  const HEEL = 1.2;

  function woodTube(m, pts, r0, r1, sides, col) {
    tube(m, pts, sides, false, (u) => [r0 + (r1 - r0) * u, col[0], col[1], col[2], 0, WOOD, u * 3, 0.4]);
  }

  function makeAncientHull(lod) {
    const m = new Mesh();
    const rings = lod ? 16 : 44;
    const sides = lod ? 9 : 20;
    const L = 56;
    const beam = 13.2;
    const depth = 8.4;
    const cH = Math.cos(HEEL), sH = Math.sin(HEEL);
    const anchors = [];
    const xf = (x, y, z) => [x, y * cH - z * sH, y * sH + z * cH];
    const section = (u) => {
      let f = Math.sin(Math.pow(Math.min(Math.max(u, 0), 1), 0.88) * Math.PI);
      f = 0.18 + 0.82 * Math.pow(Math.max(f, 0), 0.6);
      if (u < 0.15) f *= 0.22 + (u / 0.15) * 0.78;
      if (u > 0.9) {
        const t = (u - 0.9) / 0.1;
        f *= 1 - t * t * 0.92;
      }
      return f;
    };
    const timber = (u, ang, y) => {
      const n = ihash((u * 80) | 0, (ang * 30) | 0);
      const q = ihash((u * 17) | 0, (ang * 11 + 5) | 0);
      let c = n < 0.42 ? [0.1, 0.07, 0.045] : n < 0.68 ? [0.16, 0.11, 0.07] : [0.24, 0.16, 0.09];
      if (q > 0.78) c = [0.1, 0.2, 0.09];
      else if (q > 0.64) c = [0.22, 0.24, 0.16];
      else if (q < 0.05) c = [0.3, 0.15, 0.07];
      const sh = 0.48 + 0.52 * Math.max(0, Math.min(1, y / depth));
      return [c[0] * sh, c[1] * sh, c[2] * sh];
    };
    const missing = (i, k, u, ang) => {
      const h = ihash(i * 3 + 1, k * 5 + 2);
      if (Math.sin(ang) < 0.2) return false;
      if (u < 0.13 && ang > 0.7 && h > 0.22) return true;
      // Amidships wound on the port (high) side — the way into the hold.
      if (u > 0.36 && u < 0.64 && ang > 1.65 && ang < 2.95) return true;
      if (u > 0.16 && u < 0.88 && h > 0.8) return true;
      if (u > 0.2 && u < 0.72 && ang < 1.05 && h > 0.88) return true;
      return false;
    };

    const grid = [];
    for (let i = 0; i <= rings; i++) {
      const u = i / rings;
      const x = (u - 0.46) * L;
      const f = section(u);
      const row = [];
      for (let k = 0; k <= sides; k++) {
        const ang = Math.PI * (k / sides);
        const half = beam * 0.5 * f;
        let y = depth * (1 - Math.sin(ang)) * (0.76 + 0.24 * f);
        let z = Math.cos(ang) * half * (0.7 + 0.3 * Math.sin(ang));
        y += (ihash(i + 8, k + 3) - 0.48) * 0.28 * (0.35 + Math.sin(ang));
        z *= 1 + (ihash(i + 2, k + 9) - 0.5) * 0.05;
        if (ang < 0.9) {
          const stove = 1 - ang / 0.9;
          z *= 1 - 0.14 * stove;
          y -= 0.45 * stove;
        }
        y += Math.pow(Math.max(0, (u - 0.78) / 0.22), 1.35) * 1.15 * Math.sin(ang);
        const p = xf(x, y, z);
        const col = timber(u, ang, y);
        row.push(m.v(p[0], p[1], p[2], 0, 1, 0, col[0], col[1], col[2], 0, WOOD, u * 5, ang / Math.PI));
      }
      grid.push(row);
    }
    for (let i = 0; i < rings; i++) {
      const u = (i + 0.5) / rings;
      for (let k = 0; k < sides; k++) {
        const ang = Math.PI * ((k + 0.5) / sides);
        if (missing(i, k, u, ang)) continue;
        const a = grid[i][k], b = grid[i + 1][k], c = grid[i][k + 1], d = grid[i + 1][k + 1];
        m.tri(a, b, c);
        m.tri(c, b, d);
      }
    }

    const keelN = lod ? 6 : 11;
    const keel = [];
    for (let i = 0; i <= keelN; i++) {
      const u = 0.06 + i / keelN * 0.88;
      keel.push(xf((u - 0.46) * L, 0.02, 0));
    }
    woodTube(m, keel, 0.38, 0.2, lod ? 5 : 6, [0.09, 0.06, 0.04]);

    const ribN = lod ? 6 : 12;
    for (let i = 0; i < ribN; i++) {
      const u = 0.14 + (i + 0.5) / ribN * 0.7;
      const f = section(u);
      const broken = ihash(i + 21, 6) > 0.62;
      const steps = lod ? 4 : 7;
      const pts = [];
      const a0 = broken ? 1.15 : 0.28;
      const a1 = 2.9;
      for (let s = 0; s <= steps; s++) {
        const ang = a0 + (a1 - a0) * (s / steps);
        const half = beam * 0.5 * f * 0.84;
        const y = depth * (1 - Math.sin(ang)) * (0.76 + 0.24 * f) * 0.9 + 0.2;
        const z = Math.cos(ang) * half * (0.7 + 0.3 * Math.sin(ang)) * 0.92;
        const x = (u - 0.46) * L;
        pts.push(xf(x, y, z));
        if (!lod && s > 0 && s < steps) {
          const kind = ang > 1.7 ? (ihash(i + 4, s) > 0.45 ? 0 : 2) : 1;
          anchors.push([x, y + 0.15, z * 0.9, kind]);
        }
      }
      woodTube(m, pts, 0.15, 0.08, lod ? 4 : 5, [0.11, 0.075, 0.05]);
    }

    // A few deck beams still spanning the hold. Most of the deck is gone.
    const beamN = lod ? 2 : 4;
    for (let i = 0; i < beamN; i++) {
      const u = 0.22 + i * 0.16;
      if (u > 0.4 && u < 0.6) continue;
      const f = section(u);
      const x = (u - 0.46) * L;
      const y = depth * (0.7 + 0.12 * f);
      const half = beam * 0.5 * f * 0.7;
      const span = ihash(i + 9, 2) > 0.55 ? 0.35 : 1;
      woodTube(m, [xf(x, y, half * 0.15), xf(x, y + 0.15, -half * span)], 0.12, 0.07, 4, [0.14, 0.1, 0.06]);
    }

    // Bow deck patch — a few sprung planks, not a solid lid.
    if (!lod) {
      for (let i = 0; i < 5; i++) {
        const u = 0.78 + i * 0.018;
        const f = section(u);
        const x = (u - 0.46) * L;
        const y = depth * 0.78;
        const half = beam * 0.28 * f;
        const sag = (ihash(i + 30, 1) - 0.3) * 0.6;
        const p0 = xf(x, y + sag, half);
        const p1 = xf(x, y + sag * 0.4, -half * 0.8);
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
        const ul = Math.hypot(ux, uy, uz) || 1;
        const nx = -uz / ul, nz = ux / ul;
        const w = 0.28;
        const col = [0.15, 0.1, 0.06];
        const v = (px, py, pz) => m.v(px, py, pz, 0, 1, 0, col[0], col[1], col[2], 0, WOOD, u * 5, 0.8);
        const a = v(p0[0] + nx * w, p0[1], p0[2] + nz * w);
        const b = v(p0[0] - nx * w, p0[1], p0[2] - nz * w);
        const c = v(p1[0] + nx * w, p1[1] + 0.05, p1[2] + nz * w);
        const d = v(p1[0] - nx * w, p1[1] + 0.05, p1[2] - nz * w);
        m.tri(a, c, b); m.tri(b, c, d);
      }
    }

    // Snapped mainmast. Heeled with the hull, so it leans instead of standing.
    const mx = 1.5;
    woodTube(m, [
      xf(mx, depth * 0.55, -0.3),
      xf(mx - 0.4, depth * 0.95, -0.5),
      xf(mx - 1.1, depth + (lod ? 6 : 9.5), -0.8)
    ], 0.42, 0.16, lod ? 5 : 6, [0.13, 0.09, 0.055]);
    // Stump of a second mast, broken short.
    if (!lod) {
      woodTube(m, [
        xf(-8, depth * 0.5, 0.2),
        xf(-8.3, depth * 0.85, 0.05),
        xf(-8.6, depth + 2.4, -0.15)
      ], 0.28, 0.12, 5, [0.12, 0.08, 0.05]);
      // Bowsprit, cracked and drooping.
      woodTube(m, [
        xf(L * 0.42, depth * 0.45, 0),
        xf(L * 0.5, depth * 0.35, 0.3),
        xf(L * 0.56, depth * 0.05, 0.55)
      ], 0.16, 0.06, 4, [0.12, 0.08, 0.05]);
    }

    // Fallen spar along the buried side.
    woodTube(m, [
      xf(-6, 0.8, beam * 0.28),
      xf(4, 0.35, beam * 0.36),
      xf(14, 0.15, beam * 0.22)
    ], 0.2, 0.1, lod ? 4 : 5, [0.12, 0.08, 0.05]);

    // Port rail — kelp and fans take these explicitly so the high side is grown over.
    if (!lod) {
      for (let i = 1; i < 8; i++) {
        const u = 0.18 + i * 0.08;
        if (u > 0.38 && u < 0.62) continue;
        const f = section(u);
        const x = (u - 0.46) * L;
        const y = depth * (0.82 + 0.08 * f);
        const z = -beam * 0.42 * f;
        anchors.push([x, y, z, i % 3 === 0 ? 1 : 0]);
        anchors.push([x, y * 0.45, z * 0.15, 2]);
      }
    }

    let yMin = 1e9, yMax = -1e9;
    const pc = m.pos.length;
    for (let i = 1; i < pc; i += 3) {
      if (m.pos[i] < yMin) yMin = m.pos[i];
      if (m.pos[i] > yMax) yMax = m.pos[i];
    }
    for (let i = 1; i < pc; i += 3) m.pos[i] -= yMin;
    // Rail is the port gunwale amidships, not the mast tip.
    const railP = xf(0, depth * 0.9, -beam * 0.46 * section(0.5));
    const rail = railP[1] - yMin;
    for (let i = 0; i < anchors.length; i++) {
      const p = xf(anchors[i][0], anchors[i][1], anchors[i][2]);
      anchors[i][0] = p[0];
      anchors[i][1] = p[1] - yMin;
      anchors[i][2] = p[2];
    }

    // Silt apron on the buried flank. Emitted after the wood shift so the keel stays at y = 0.
    const apronN = lod ? 8 : 16;
    let prev = null;
    for (let i = 0; i <= apronN; i++) {
      const u = 0.06 + i / apronN * 0.86;
      const f = section(u);
      const x = (u - 0.46) * L;
      const hi = xf(x, 3.1, beam * 0.12 * f);
      const mid = xf(x, 1.1, beam * 0.34 * f);
      const lo = xf(x, -0.15, beam * 0.62 * f);
      const col = [0.28, 0.26, 0.17];
      const sand = (p, sh, v) => m.v(p[0], p[1] - yMin, p[2], 0, 1, 0, col[0] * sh, col[1] * sh, col[2] * sh, 0, 0, u, v);
      const row = [sand(hi, 0.72, 0), sand(mid, 0.9, 0.5), sand(lo, 1, 1)];
      if (prev) {
        m.tri(prev[0], row[0], prev[1]); m.tri(prev[1], row[0], row[1]);
        m.tri(prev[1], row[1], prev[2]); m.tri(prev[2], row[1], row[2]);
      }
      prev = row;
    }

    // Stiff growth baked into the hull (sway 0 — live kelp is scattered on the anchors).
    const frondN = lod ? 22 : 110;
    for (let i = 0; i < frondN; i++) {
      const u = 0.12 + ihash(i, 1) * 0.76;
      const ang = 0.4 + ihash(i, 2) * 2.4;
      const f = section(u);
      const x = (u - 0.46) * L;
      const y = depth * (1 - Math.sin(ang)) * (0.76 + 0.24 * f) + 0.05;
      const z = Math.cos(ang) * beam * 0.5 * f * (0.7 + 0.3 * Math.sin(ang));
      const p = xf(x, y, z);
      const py = p[1] - yMin;
      if (py < 0.4) continue;
      const h = 0.35 + ihash(i, 3) * (ang > 1.5 ? 1.6 : 0.7);
      const lean = (ihash(i, 4) - 0.5) * 0.8;
      const gcol = ihash(i, 5) > 0.55 ? [0.08, 0.24, 0.09] : [0.14, 0.3, 0.11];
      const x0 = p[0], z0 = p[2];
      const x1 = x0 + lean * h, z1 = z0 + (ihash(i, 6) - 0.5) * h;
      const w = 0.08 + ihash(i, 7) * 0.1;
      const nx = -(z1 - z0), nz = x1 - x0;
      const nl = Math.hypot(nx, nz) || 1;
      const l = m.v(x0 - nx / nl * w, py, z0 - nz / nl * w, 0, 1, 0, gcol[0], gcol[1], gcol[2], 0, LEAF, -1, 0);
      const tip = m.v(x1, py + h, z1, 0, 1, 0, gcol[0] * 1.2, gcol[1] * 1.15, gcol[2], 0, LEAF, 0, 1);
      const r = m.v(x0 + nx / nl * w, py, z0 + nz / nl * w, 0, 1, 0, gcol[0] * 0.85, gcol[1], gcol[2], 0, LEAF, 1, 0);
      m.tri(l, tip, r);
    }

    // Soft fans and pale sheets on the high side and in the hold.
    const fanN = lod ? 5 : 18;
    for (let i = 0; i < fanN; i++) {
      const u = 0.2 + (i + 0.3) / fanN * 0.6;
      const inside = i % 2 === 0;
      const f = section(u);
      const x = (u - 0.46) * L;
      const ang = inside ? 1.9 : 2.4;
      const y = depth * (1 - Math.sin(ang)) * 0.85 * (0.7 + 0.3 * f) + 0.3;
      const z = Math.cos(ang) * beam * 0.32 * f;
      const p = xf(x, y, z);
      const py = p[1] - yMin;
      const h = 0.7 + ihash(i + 3, 8) * 1.1;
      const w = 0.45 + ihash(i + 1, 8) * 0.55;
      const tones = [[0.45, 0.28, 0.3], [0.4, 0.36, 0.22], [0.32, 0.38, 0.28], [0.42, 0.3, 0.38]];
      const col = tones[i % tones.length];
      const yaw = ihash(i, 9) * 6.28;
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const rows = [];
      const nr = 3;
      for (let ir = 0; ir <= nr; ir++) {
        const row = [];
        const t = ir / nr;
        const ww = w * Math.sin(t * Math.PI) * (0.35 + 0.65 * t);
        const yy = py + h * t;
        for (let s = -1; s <= 1; s += 2) {
          row.push(m.v(p[0] + cs * ww * s, yy, p[2] + sn * ww * s, -sn, 0.35, cs, col[0], col[1], col[2], 0, CORAL, 2, t));
        }
        rows.push(row);
      }
      // Spine plus the two edges were stored as pairs; rebuild as a simple 2-wide sheet.
      // rows[ir] = [left, right]
      for (let ir = 0; ir < nr; ir++) {
        m.tri(rows[ir][0], rows[ir + 1][0], rows[ir][1]);
        m.tri(rows[ir][1], rows[ir + 1][0], rows[ir + 1][1]);
      }
    }

    // Centre the footprint on the instance so the placement point is the wreck, not the keel.
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < m.pos.length; i += 3) {
      if (m.pos[i] < x0) x0 = m.pos[i];
      if (m.pos[i] > x1) x1 = m.pos[i];
      if (m.pos[i + 2] < z0) z0 = m.pos[i + 2];
      if (m.pos[i + 2] > z1) z1 = m.pos[i + 2];
    }
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    for (let i = 0; i < m.pos.length; i += 3) { m.pos[i] -= cx; m.pos[i + 2] -= cz; }
    for (let i = 0; i < anchors.length; i++) { anchors[i][0] -= cx; anchors[i][2] -= cz; }

    faceNormals(m);
    let r2 = 1;
    for (let i = 0; i < m.pos.length; i += 3) {
      const d2 = m.pos[i] * m.pos[i] + m.pos[i + 1] * m.pos[i + 1] + m.pos[i + 2] * m.pos[i + 2];
      if (d2 > r2) r2 = d2;
    }
    m.rail = rail;
    m.top = yMax - yMin;
    m.radius = Math.sqrt(r2) + 1.5;
    m.anchors = lod ? [] : anchors;
    return m;
  }

  g.__wwAncientWreck = function (ctx) {
    const fine = makeAncientHull(0);
    const far = makeAncientHull(1);
    const id = ctx.scatter.proto([fine, far], fine.radius, [170, 380]);
    const natural = fieldSample(ctx.world, WX, WZ) + HOLLOW;
    // High gunwale within a diver's reach (~6 m). Bilge stays under the surrounding bed.
    let wy = -7.15 - fine.rail;
    if (natural - wy < 2.3) wy = natural - 2.9;
    ctx.scatter.add(id, WX, wy, WZ, YAW, 1, [0.8, 0.92, 0.76], 1, 0);
    const cs = Math.cos(YAW), sn = Math.sin(YAW);
    const put = (x, y, z) => [WX + x * cs - z * sn, wy + y, WZ + x * sn + z * cs];
    for (let i = -4; i <= 4; i++) {
      const p = put(i * 5.4, 2.2, 1.1);
      ctx.blocks.push(p[0], p[1], p[2], 3.2);
    }
    ctx.wrecks.push({ x: WX, y: wy + fine.rail, z: WZ, r: fine.radius * 0.75, ancient: true, keel: wy, top: wy + fine.top });
    for (let i = 0; i < 6; i++) {
      const p = put(-18 + i * 7, fine.rail * (0.35 + (i % 3) * 0.2), -0.6);
      ctx.bubbles.push(p[0], p[1], p[2]);
    }

    const rnd = seeded(73421);
    const kelp = ctx.kelp, fans = ctx.fans, whip = ctx.whip, vine = ctx.seaVine, anem = ctx.anem;
    const growKelp = (x, y, z, sc) => {
      const room = (-0.35 - y) / 4.2;
      if (room < 0.35) return;
      const s = Math.min(sc, room);
      ctx.scatter.add(kelp[(rnd() * kelp.length) | 0], x, y, z, rnd() * 6.28, s, [0.7 + rnd() * 0.25, 1, 0.68 + rnd() * 0.2], 1);
    };
    let fansN = 0, vinesN = 0, whipsN = 0;
    for (let i = 0; i < fine.anchors.length; i++) {
      const a = fine.anchors[i];
      const p = put(a[0], a[1], a[2]);
      if (p[1] > -0.8) continue;
      const k = a[3];
      if (k === 0) growKelp(p[0], p[1], p[2], 0.9 + rnd() * 0.85);
      else if (k === 1 && fansN < 22) {
        const sc = 0.9 + rnd() * 1.3;
        const which = rnd() < 0.5 ? fans[(rnd() * fans.length) | 0] : whip[(rnd() * whip.length) | 0];
        ctx.scatter.add(which, p[0], p[1], p[2], rnd() * 6.28, sc, [0.7 + rnd() * 0.3, 0.65 + rnd() * 0.3, 0.6 + rnd() * 0.3], 0.8 + rnd() * 0.5);
        if (rnd() < 0.5) whipsN++; else fansN++;
      } else if (k === 2 && vinesN < 18) {
        ctx.scatter.add(vine[(rnd() * vine.length) | 0], p[0], p[1], p[2], rnd() * 6.28, 1.1 + rnd() * 0.8, [0.75 + rnd() * 0.2, 1, 0.7], 1);
        vinesN++;
      }
    }
    // Around the hull, on the basin floor: kelp, fans, whips, anemones.
    for (let i = 0; i < 34; i++) {
      const ang = rnd() * 6.2832, d = 6 + rnd() * 18;
      const x = WX + Math.cos(ang) * d, z = WZ + Math.sin(ang) * d;
      const b = fieldSample(ctx.world, x, z);
      if (b > -8 || b < -24) continue;
      const pick = rnd();
      if (pick < 0.34) growKelp(x, b, z, 1.1 + rnd() * 0.7);
      else if (pick < 0.62) {
        ctx.scatter.add(fans[(rnd() * fans.length) | 0], x, b, z, rnd() * 6.28, 0.8 + rnd() * 1.1, [0.65 + rnd() * 0.3, 0.6 + rnd() * 0.3, 0.55 + rnd() * 0.3], 1);
      } else if (pick < 0.84) {
        ctx.scatter.add(whip[(rnd() * whip.length) | 0], x, b, z, rnd() * 6.28, 0.7 + rnd() * 0.9, [0.55 + rnd() * 0.3, 0.6 + rnd() * 0.3, 0.7 + rnd() * 0.25], 1.1);
      } else if (anem) {
        ctx.scatter.add(anem, x, b, z, rnd() * 6.28, 0.8 + rnd() * 0.6, [0.85, 0.9, 0.8], 1);
      }
    }
    // A second pass of kelp up inside the open hold, from anchors that sit low.
    for (let i = 0; i < fine.anchors.length; i++) {
      const a = fine.anchors[i];
      if (a[3] !== 2 && a[3] !== 0) continue;
      if (a[1] > fine.rail * 0.55) continue;
      const p = put(a[0], a[1], a[2]);
      if (ihash(i + 12, 15) > 0.55) growKelp(p[0], p[1], p[2], 1.2 + rnd() * 0.6);
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
