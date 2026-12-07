# Windward Roadmap & Top Leverage Opportunities

*Aligned to WINDWARD ∞∞ (`infinity-infinity-directive.md`). Consolidates completed work, active parallel workstreams, bounded execution cycles, Top 10 leverage items ranked by project-wide impact, known regressions, remaining risks, and unverified assumptions (folding in prior `NEXT_ACTIONS`).*

**Living world (primary product objective, 2026-12-07):** see [`docs/LIVING_WORLD_ARCHITECTURE.md`](docs/LIVING_WORLD_ARCHITECTURE.md) and living-world IDs `ER-LW-*` in [`docs/ENGINEERING_ROADMAP.md`](docs/ENGINEERING_ROADMAP.md). Shared `env-sim` hooks before new env content. Foliage haze #152 still blocks new leaf complexity.

## 1. Foundation (Cycles 1 & 2, landed)

- [x] Full source & subsystem baseline audit on `origin/main` (`185f114`).
- [x] Deliberate 3-tier size-budget policy (`source/budget-caps.mjs`, `source/budget-gate.mjs`): `220 KiB` warn / `250 KiB` target / `1024 KiB` founder hard ceiling for `criticalGzip`. Caps have not been raised.
- [x] Deterministic single-file build (`source/build.mjs`). The ~94× `packCode()` speedup was measured then (14.1 s → ~150 ms). The 16-hex id from that run (`1d29601ec920`) is FNV-1a, not SHA-256.
- [x] Shared wildlife core, `health-gate.mjs`, and `perf-bench.mjs`. The health gate was 9 checks in 2.5 s at that time. On `8ce2d44` it is **20/20 in 4.2 s**. The page bytes are the `1cee349` page.
- [x] Canonical WINDWARD docs. Stage 13 brought the current sections up to `1cee349`. Stage 14 re-ran the gates on `8ce2d44` and did not change the page.

## 2. Landed since that foundation (Origin `main` `1cee349`)

Stage 14 (`8ce2d44`) confirmed this page. The live Pages SHA-256 is still `5ef5be46f1f68f8256529aef357d4ab793d156ff3455f4282c9aef495fdc6a4e`.

Preserved on main, with the later stages:

- Shoreline fluid, underwater reef (`underwater.js` still in `CRITICAL_MODULES`), plant shadows, wreck viewpoints 1–8, Dec 4 evolution entry.
- Security gate and the cryptographic inventory. This batch did not change that policy.
- Stage 4: traveling spectral waves, crest whitecaps, FLIP/mesh waveform lock. CPU mirror. `vsShore` / `vsBreaker` uncompiled.
- Stage 5: low-sun Rayleigh column and cloud light march. CPU integral. Not a picture.
- Stage 6: underwater Snell window, dielectric Fresnel. CPU check. Not a picture.
- Stage 7: shore-following beach detail and interior forest zoning. CPU check. Not a picture.
- Stage 8: shared sim bands, bird neighbour LOD, rain shelter, fish cull/draw/stride.
- Stage 9: caustic derivative, shared god-ray web, Airy orbit decay.
- Caustic ridge hold: exponents stay **3.8** and **3.4**. A SwiftShader still showed the shading move. It is not a sign-off.
- Stage 10: bed levels follow `env.sea` and place. Not a listen test. The score still does not read weather.
- Stage 11: scaler starts at full quality. Exclusive SwiftShader compile on `high`: terrain 1,464 / water 1,432 / sky 1,342 ms. Not re-run in Stage 13 or Stage 14.
- Stage 12 phone: left 38% is a stick, the rest looks. A look sample returns no wish.
- Stage 12 architecture: plant meshes in `world-gen.js` (1,369 lines), voice graph in `audio.js` (409 lines). `app.js` is 4,236 lines. No render graph.

Numbers for each of those batches are in `WINDWARD_CHANGELOG.md`. None of them is an M1 Pro result.

---

## 3. Top 10 Highest-Leverage Items (Ranked by Project-Wide Impact)

| Rank | Item | Primary Files | Measured / Expected Project-Wide Impact | Target Cycle |
| ---: | --- | --- | --- | --- |
| **1** | **Real-GPU `--mode perf` matrix** | `source/app.js`, `source/perf-drain.js`, `source/perf-bench.mjs` | The queries exist. On SwiftShader `low` (2026-12-05, build `310f13acff1a89e3`) the drain state was **timeout**, pass state **unresolved**, and the GPU timestamp **unresolved**. **14** frames completed. The **752 ms** submit interval is the **750 ms** cap, not a frame time. A discrete GPU has not filled the pass map. Shore and the sky bake are not stamped. | Next |
| **2** | **Split Critical vs Post-Enter WebGPU Pipeline Compilation** | `source/app.js` | Done for the pipelines that are not in the first picture. Paired SwiftShader ready **7.6–8.1 s → 5.3–5.4 s**. Lightning, birds, fish/deep-sea, insects, underwater plants, and the ripple sim compile on first use. Drops stayed, because spray uses that pipeline. `vsShore` / `vsBreaker` are not compiled. Real-GPU time is still unmeasured. No render graph in this batch. | Cycle 5 |
| **3** | **Decompose monolithic `source/app.js`** | `world-gen.js`, `audio.js`, `explore.js` done; pass list still in `app.js` | Stage 12: meshes and the voice graph moved with matching CPU locks. `app.js` is 4,236 lines (was 6,005). No render graph. Placement and the frame loop still conflict. | Cycle 2–3 |
| **4** | **`?perf` drain cap** | `source/perf-drain.js`, `source/app.js` | Done for the hang. `wwPerfWait` caps the wait at **750 ms** and stores **0** on a miss. `perf-drain-check` locks that. The headless-read path does not take it (drain `n/a` on the `low` run). | Done this batch |
| **5** | **Defer `astro-data.js` (29.5 KiB standalone gzip) & True Post-Boot Chunks (`deep-sea.js`, `ancient-wreck.js`)** | `source/app.js`, `source/astro.js`, `source/build.mjs` | Standalone gzip is **12.7%** of the current **231.4 KiB** `criticalGzip`. Moving the catalog without moving `astroStarBuffer` off frame 1 would game the metric. | Cycle 2 / 5 |
| **6** | **Optimize CPU Startup Heightfield + Forest Planting** | `source/island.js`, `source/app.js` | Stage 14 software bench, milliseconds from script start (`low` / `med` / `high`): heights **252 / 393 / 593**, planting **802 / 971 / 1,301**. A cut has not been measured. Deferring off-view placement is still the candidate. | Cycle 5 |
| **7** | **Reduce Per-Frame Draw Calls** | `source/app.js`, `source/shaders.js` | Stage 14 software bench (`?dyn=0`, 20 frames): draws **305.1 / 370.4 / 399.4**. The med window was **283..386**, so that average is not a steady count. CPU p95 **4.2 / 2.9 / 2.4 ms**. Cull was 0 ms with the camera still. Real-GPU cost of those draws is unmeasured. | Cycle 3 / 5 |
| **8** | **Fish force integrator still local; bird/insect weather shelter is CPU-only** | `source/fish.js`, `source/wildlife-core.js` | Stage 8 shared sim bands, fish cull/draw/stride, bird neighbour LOD, and rain shelter. The fish force loop is still its own integrator. No discrete-GPU eye-check of the flocks. | Cycle 4 remainder |
| **9** | **Ocean ↔ Shoreline Coupling & Volumetric Cloud Temporal/Cost Optimization (Real-GPU Guided)** | `source/ocean.js`, `source/shore.js`, `source/sky.js`, `source/shaders.js` | Improves Windward's two flagship visual systems (seamless deep-to-shore wave handoff + temporally stable clouds/shadows) guided by per-pass GPU timestamps and discrete-GPU visual review. | Cycle 3 |
| **10** | **Node health gate on the hook and in CI** | `.githooks/pre-commit`, `.github/workflows/budget-gate.yml` | Done. Both run `node source/health-gate.mjs` (no browser). This batch's run was **21/21**, including `perf-drain-check`. `perf-bench` stays a manual software or hardware run. It is not in CI. | Done this batch |

---

## 4. Bounded WINDWARD ∞∞ Execution Cycles

| Cycle | Focus | Key Deliverables | Exit Criteria |
| --- | --- | --- | --- |
| **Cycle 1 (Done)** | Foundation Audit & Baseline | Full subsystem audit, size/WGSL/perf baselines on `origin/main` | Baselines recorded and reproducible |
| **Cycle 2 (Partial)** | Foundational Engineering | 3-tier budget, fast `build.mjs`, `health-gate.mjs` (now 20 checks), `perf-bench.mjs`, `wildlife-core.js`, and first-use pipelines (**done** on SwiftShader). `app.js` split is partial. Still open: real-GPU matrix, `?perf` stall, honest `astro-data` deferral | All gates green; real-GPU baselines published |
| **Cycle 3 (Partial)** | Flagship Graphics | Ocean travel, whitecaps, and shore lock; Rayleigh column and cloud light march; underwater Snell window. All CPU-checked. Still open: volumetric-cloud cost, per-pass GPU timestamps, discrete-GPU sign-off | Measured GPU ms improvement or equal cost with discrete-GPU visual sign-off |
| **Cycle 4 (Partial)** | Living Ecosystem | Shared sim bands, bird neighbour LOD, rain shelter, fish cull/draw/stride, shore-following beach detail, interior forest zoning. CPU checks and a SwiftShader load. Fish force integration stays in `fish.js`. Not a visual sign-off. | Discrete-GPU eye-check of flocks |
| **Cycle 5 (Partial)** | Performance & Scaling | Scaler starts at full quality. Exclusive SwiftShader `high` compile: terrain 1,464 ms, water 1,432 ms, sky 1,342 ms (Stage 11, not re-run in Stage 14). Stage 14 parallel ready on the same page was **5.2 / 5.2 / 5.3 s**. Real-GPU hysteresis still open | A compile cut on those three shaders that keeps the opening picture, then a real-GPU matrix |
| **Cycle 6 (Partial)** | Integration & Standalone Verification | Stage 14 re-ran build, budget, health 20/20, WGSL load, the 3-preset software bench, and `view-check` 8/8 on `8ce2d44`. The page digest matches live Pages. `view-check` is geometry, not a picture. Bed levels follow `env.sea`. The score still does not. No weather/hour picture soak and no listen test. | Zero console/GPU errors on a real GPU, plus a discrete-GPU eye-check |
| **Cycle 7** | Independent Critique & Fixes | Skeptical 5-pass review (Architecture, Graphics, Performance, Reliability, UX); resolve top weaknesses | All significant findings resolved and re-measured |
| **Cycle 8** | Next-Generation Roadmap | Re-evaluate 200× matrix against updated hardware baselines; define next bounded batch | Updated roadmap & checkpoints |

*Stopping rule:* At most three substantial iterations per batch, followed by independent critique, verification, and a clean checkpoint. No unbounded self-rewriting loops.

Stage 12 phone controls: look and move are separate thumbs. The stick adds no filter. Time to 63% of a step stays the old approach: land 90.9 ms, swim 166.7 ms, fly 111.1 ms. Not a visual sign-off.

Stage 12 architecture: plant meshes and the voice graph left `app.js`. Mesh hashes and 30 filters match the previous page. `criticalGzip` 231.5 → 231.4 KiB. The pass list stayed. Not a visual sign-off.

---

## 5. Known Regressions, Remaining Risks & Unverified Assumptions

### Known Regressions
- **None found on the Stage 14 run.** `health-gate.mjs` **20/20**, `wgsl-gate.mjs` (compile, `playing:true`, thermal hook, device-loss `attempts: 1`), and the 3-preset software bench (`extNet=0`, `errors=0`) passed on `8ce2d44`. Page bytes match `1cee349` and the live Pages file. `view-check` passed 8/8 as geometry only.
- **Pre-existing behavior documented:** `?perf` hangs on frame 1 in headless Chrome + SwiftShader (`source/app.js:3994`, tracked as TD-03). The bench does not use that mode.

### Remaining Risks
1. **Real-GPU bottleneck uncertainty:** `--mode perf` has not run on a discrete or integrated GPU. FFT, FLIP/PIC, SSFR, and the cloud march have no GPU milliseconds.
2. **`app.js` still owns the frame:** Placement, the sea mesh, and the pass list are in the 4,236-line file. There is no render graph.
3. **`criticalGzip` is in the warning tier:** **231.4 KiB**, **18.6 KiB** under the 250 KiB target, under the 1024 KiB cap. Caps were not raised. Crossing 250 KiB needs a written justification. Crossing 1024 KiB stops the build.

### Unverified Assumptions (Explicitly Labeled)
- Wildlife, beach detail, forest zoning, the caustic ridge hold, and the phone stick are locked by CPU checks and, where a load was run, by SwiftShader. SwiftShader is a software renderer. None of that is a discrete-GPU visual sign-off. The ridge-hold still is a grazing look up through the surface on that renderer.
- Skipping the bird neighbour scan changes flock shape past `simNear`. A shower lowers coastal flocks and perches dragonflies, butterflies, and bees. That is the check's count, not an eye-check.
- Real-GPU cold-start pipeline compilation time is **unmeasured**. The Stage 14 software ready time was **5.2 / 5.2 / 5.3 s**. That figure is SwiftShader. It is not an Apple GPU figure.
