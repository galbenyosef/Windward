# Windward Roadmap & Top Leverage Opportunities

*Aligned to WINDWARD ∞∞ (`infinity-infinity-directive.md`). Consolidates completed work, active parallel workstreams, bounded execution cycles, Top 10 leverage items ranked by project-wide impact, known regressions, remaining risks, and unverified assumptions (folding in prior `NEXT_ACTIONS`).*

## 1. Completed Work (This Batch — Cycles 1 & 2 Foundation)

- [x] Full source & subsystem baseline audit on `origin/main` (`185f114`) covering all 21 shipped modules, 49 WebGPU pipelines, render graph, ocean FFT, shoreline FLIP/PIC, atmosphere, wildlife, audio, and startup lifecycle.
- [x] Deliberate 3-tier size-budget policy (`source/budget-caps.mjs`, `source/budget-gate.mjs`): `220 KiB` warn / `250 KiB` target / `1024 KiB` founder hard ceiling for `criticalGzip`, with dual-lock verification and clean `--json` output.
- [x] Deterministic single-file build upgrade (`source/build.mjs`): structured tier manifest, shared `buildPage()` API, per-module gzip/brotli/WGSL reporting, delta tracking, large-addition alerts, `--check-repro`, and **~94× speedup** in `packCode()` (14.1 s → ~150 ms) with byte-identical output (`sha256:1d29601ec920`).
- [x] Shared zero-allocation wildlife core (`source/wildlife-core.js` + `source/wildlife-check.mjs`) adopted in `birds.js` and `insects.js`.
- [x] Single-command 9-check repository health gate (`source/health-gate.mjs`, passes 9/9 in 2.5 s).
- [x] Reproducible 3-preset WebGPU benchmark harness (`source/perf-bench.mjs`) measuring `low` / `med` / `high` startup, CPU encode, 20-frame avg/min/max draw/pass/dispatch counts, GPU buffers/textures/pipelines, JS heap, and zero-external-network enforcement.
- [x] Full WINDWARD ∞∞ engineering documentation suite (10 canonical docs + `DEVELOPMENT_STANDARDS.md` update).

## 2. Recently Landed on `origin/main` (`a22f6ae5`) & Active Parallel Workstreams

The five visual/docs PRs landed onto `origin/main` (`a22f6ae5`) and Pages prior to this rebase — all preserved intact:
- **Shoreline Fluid (#116):** Fine-particle continuous SSFR shoreline fluid and 360° whole-island breaking surf (`source/shore.js`).
- **Underwater Reef (#117):** Underwater reef lighting, procedural seabed biomes, and wave-swaying translucent vegetation (`source/underwater.js`, included in `CRITICAL_MODULES`).
- **Plant Shadows (#118):** Restored dense grass, flower, and understory plant shadows (`source/shaders.js`, `source/app.js`).
- **Wreck Dressing & Viewpoints 1–8 (#121):** Moss, boulders, kelp, half-buried chest, and 8 fixed viewpoints (Key 8 = wreck) with occlusion/waterline check (`source/ancient-wreck.js`, `source/places-data.js`, `source/view-check.mjs`).
- **Evolution Entry (`cursor/evolution-entry-d0d2`):** `README.md`, `docs/updates/2026-12-04-evolution.md`, and assets.

Active parallel workstream (untouched by this batch):
- **Security Workstream:** `WINDWARD_SECURITY.md`, `WINDWARD_CRYPTO_INVENTORY.md`, `WINDWARD_SUPPLY_CHAIN.md`, `WINDWARD_SECURITY_ROADMAP.md`.

---

## 3. Top 10 Highest-Leverage Items (Ranked by Project-Wide Impact)

| Rank | Item | Primary Files | Measured / Expected Project-Wide Impact | Target Cycle |
| ---: | --- | --- | --- | --- |
| **1** | **Establish Real-GPU Hardware Benchmark Matrix (`--mode perf`) + Per-Pass GPU Timestamp Queries** | `source/app.js`, `source/perf-bench.mjs`, `WINDWARD_BENCHMARKS.md` | Eliminates our #1 blind spot: we currently have zero real-GPU shader timings for FFT, FLIP/PIC, volumetric clouds, and main pass. Every future graphics/perf decision depends on real hardware GPU ms. | Cycle 2–3 |
| **2** | **Split Critical vs Post-Enter WebGPU Pipeline Compilation** | `source/app.js` | Done for the pipelines that are not in the first picture. Paired SwiftShader ready **7.6–8.1 s → 5.3–5.4 s**. Lightning, birds, fish/deep-sea, insects, underwater plants, and the ripple sim compile on first use. Drops stayed, because spray uses that pipeline. `vsShore` / `vsBreaker` are not compiled. Real-GPU time is still unmeasured. No render graph in this batch. | Cycle 5 |
| **3** | **Decompose monolithic `source/app.js`** | `world-gen.js`, `audio.js`, `explore.js` done; pass list still in `app.js` | Stage 12: meshes and the voice graph moved with matching CPU locks. `app.js` is 4,236 lines (was 6,005). No render graph. Placement and the frame loop still conflict. | Cycle 2–3 |
| **4** | **Fix `?perf` Headless `onSubmittedWorkDone()` Stall + Add Bounded Queue-Drain Timeout** | `source/app.js:5518`, `source/perf-bench.mjs` | Restores `?perf` reliability on headless runners and slow/quirky WebGPU drivers without hanging the frame loop. | Cycle 2 |
| **5** | **Defer `astro-data.js` (29.5 KiB gzip) & True Post-Boot Chunks (`deep-sea.js`, `ancient-wreck.js`)** | `source/app.js`, `source/astro.js`, `source/build.mjs` | Honestly reclaims **~29.5 KiB `criticalGzip`** (14.1% of critical budget) with zero daytime visual impact, and aligns `ww-deferred-*` tags with real post-frame-1 execution. | Cycle 2 / 5 |
| **6** | **Optimize CPU Startup Heightfield + Forest Planting (`heights` + `planting`: 738–1,193 ms)** | `source/island.js`, `source/app.js` | Cuts main-thread boot stall by 40–60% on `high` preset via typed-array reuse and deferring off-view / underwater placement past frame 1. | Cycle 5 |
| **7** | **Reduce Per-Frame Draw Calls (265–366 draws/frame) & Tighten Reflection/Shadow Culling** | `source/app.js`, `source/shaders.js` | Lowers CPU encode p95 spikes (`4.7–5.1 ms` on `med`/`high`) and reduces GPU vertex/state-change overhead across main, shadow, and planar reflection passes. | Cycle 3 / 5 |
| **8** | **Fish force integrator still local; bird/insect weather shelter is CPU-only** | `source/fish.js`, `source/wildlife-core.js` | Stage 8 shared sim bands, fish cull/draw/stride, bird neighbour LOD, and rain shelter. The fish force loop is still its own integrator. No discrete-GPU eye-check of the flocks. | Cycle 4 remainder |
| **9** | **Ocean ↔ Shoreline Coupling & Volumetric Cloud Temporal/Cost Optimization (Real-GPU Guided)** | `source/ocean.js`, `source/shore.js`, `source/sky.js`, `source/shaders.js` | Improves Windward's two flagship visual systems (seamless deep-to-shore wave handoff + temporally stable clouds/shadows) guided by per-pass GPU timestamps and discrete-GPU visual review. | Cycle 3 |
| **10** | **Wire `health-gate.mjs` (2.5 s) + `perf-bench.mjs` into CI & `.githooks/pre-commit`** | `.githooks/pre-commit`, CI config | Locks in deterministic builds, 0-external-request guarantees, size-budget transparency, and startup/draw-count regression alerts on every PR automatically. | Cycle 2 |

---

## 4. Bounded WINDWARD ∞∞ Execution Cycles

| Cycle | Focus | Key Deliverables | Exit Criteria |
| --- | --- | --- | --- |
| **Cycle 1 (Done)** | Foundation Audit & Baseline | Full subsystem audit, size/WGSL/perf baselines on `origin/main` | Baselines recorded and reproducible |
| **Cycle 2 (In Progress → Next)** | Foundational Engineering | 3-tier budget, fast `build.mjs`, `health-gate.mjs`, `perf-bench.mjs`, `wildlife-core.js`, and first-use pipelines for systems absent from the opening picture (**done** on SwiftShader); next: real-GPU matrix, `?perf` fix, `app.js` split, honest `astro-data` deferral | All gates green; real-GPU baselines published |
| **Cycle 3 (Started)** | Flagship Graphics | Ocean FFT travel + crest whitecaps + FLIP/mesh waveform lock (this batch, CPU-measured). Still open: volumetric clouds, per-pass GPU timestamps, discrete-GPU sign-off | Measured GPU ms improvement or equal cost with discrete-GPU visual sign-off |
| **Cycle 4 (Started)** | Living Ecosystem | Shared sim bands, bird neighbour LOD, rain shelter, and fish cull/draw/stride on `wildlife-core.js` (CPU counts in `wildlife-check.mjs`, SwiftShader load only). Fish force integration stays in `fish.js`. Stage 7 shore-following beach detail and interior forest zoning are on `main`. Not a visual sign-off. | Discrete-GPU eye-check of flocks; no preset soak yet |
| **Cycle 5 (Started)** | Performance & Scaling | Stage 11: tested scaler starts at full quality; per-pipeline compile times. Exclusive SwiftShader `high`: terrain 1,464 ms, water 1,432 ms, sky 1,342 ms. Parallel ready stayed ~5.2 s. Real-GPU hysteresis still open | A compile cut on those three shaders that keeps the opening picture, then a real-GPU matrix |
| **Cycle 6** | Integration & Standalone Verification | End-to-end soak test (all 7 viewpoints, weather/hour sweeps, device-loss, audio), standalone `index.html` verification. Stage 10 bed levels (`audio-mix-check.mjs`) follow `env.sea` and place; the score still does not. Not a listen test. | Zero console/GPU errors; all gates + real-GPU eye-check green |
| **Cycle 7** | Independent Critique & Fixes | Skeptical 5-pass review (Architecture, Graphics, Performance, Reliability, UX); resolve top weaknesses | All significant findings resolved and re-measured |
| **Cycle 8** | Next-Generation Roadmap | Re-evaluate 200× matrix against updated hardware baselines; define next bounded batch | Updated roadmap & checkpoints |

*Stopping rule:* At most three substantial iterations per batch, followed by independent critique, verification, and a clean checkpoint. No unbounded self-rewriting loops.

Stage 12 phone controls: look and move are separate thumbs. The stick adds no filter. Time to 63% of a step stays the old approach: land 90.9 ms, swim 166.7 ms, fly 111.1 ms. Not a visual sign-off.

Stage 12 architecture: plant meshes and the voice graph left `app.js`. Mesh hashes and 30 filters match the previous page. `criticalGzip` 231.5 → 231.4 KiB. The pass list stayed. Not a visual sign-off.

---

## 5. Known Regressions, Remaining Risks & Unverified Assumptions

### Known Regressions
- **None introduced by this batch:** `health-gate.mjs` (9/9), full `wgsl-gate.mjs` (compile + load + thermal + device-loss recovery), and 3-preset `perf-bench.mjs` all pass with `0` console/GPU errors and `0` external network requests.
- **Pre-existing behavior documented:** `?perf` hangs on frame 1 in headless Chrome + SwiftShader (`source/app.js:3994`, tracked as TD-03).

### Remaining Risks
1. **Merge Coordination With 5 In-Flight PRs:** When PRs #115, #116, wreck/viewpoints, underwater reef, and grass shadows land on `main`, `index.html` must be rebuilt cleanly via `node source/build.mjs` (never manually merged) and re-verified with `health-gate.mjs` + `wgsl-gate.mjs`.
2. **Real-GPU Bottleneck Uncertainty:** Until `--mode perf` runs on discrete and integrated GPUs, GPU ALU/bandwidth rankings between ocean FFT, 3D FLIP/PIC, SSFR blur, and volumetric clouds remain unmeasured.
3. **`app.js` still owns the frame:** Plant meshes and voices are separate files. Placement, the sea mesh, and the pass list are still in the 4,236-line `app.js`, so those PRs still conflict.

### Unverified Assumptions (Explicitly Labeled)
- Visual appearance of `birds.js` and `insects.js` after migrating to `wildlife-core.js` has been verified by unit tests (`wildlife-check.mjs`), WebGPU compilation (`wgsl-gate.mjs`), and 28–34 frames of SwiftShader execution (`perf-bench.mjs`), **not** yet by discrete-GPU human visual inspection (behavior is mathematically identical for finite inputs and strictly safer for NaN/Infinity angles).
- Stage 8 flock LOD and rain shelter are counted in `wildlife-check.mjs` and the page reached `playing:true` on SwiftShader. That is not a discrete-GPU visual sign-off. Skipping the neighbour scan changes flock shape past `simNear`. A shower lowers coastal flocks and perches dragonflies, butterflies, and bees.
- Real-GPU cold-start pipeline compilation time (expected to be much faster than SwiftShader's 5.8–6.2 s, likely 300–1,200 ms depending on driver shader cache) is **unmeasured** until physical GPU testing.
