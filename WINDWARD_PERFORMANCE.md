# Windward Performance & 200× Evaluation Matrix

> **Honest Measurement Boundary:** Every runtime number below was measured on **headless Chrome + SwiftShader (CPU software WebGPU)** using `node source/perf-bench.mjs --presets low,med,high --frames 20 --save` (`?read&rf=9999` offscreen mode). SwiftShader faithfully measures **startup phases, CPU command encoding, draw/pass/dispatch counts, GPU resource counts/bytes, JS heap, and network/error hygiene**. It does **NOT** measure real discrete/integrated GPU render frame time, shader ALU/bandwidth bottlenecks, or visual quality. All real-GPU frame-time fields are explicitly marked **Unmeasured (pending discrete/integrated GPU run)**.

## 1. Current Verified Baselines (paired run, 2026-12-04, headless Chrome + SwiftShader `[SOFTWARE]`)

Same command and VM as the “before” column: `node source/perf-bench.mjs --presets low,med,high --frames 20 --mode headless-read`. The after column is build `ca5bcc223bc639c1` (page SHA-256 `a0e25762…`). The committed page is SHA-256 `5ac26b7e5ae0fc8724ffd6dee6739ec549422fdb3b20cb1bd94eb7dd6ff5fceb`, which adds only a filter so a device-loss reload does not log in-flight pipeline rejections. That filter does not create pipelines. On that page the WGSL gate’s recovery load reached ready in 5,221 ms (one software-rendered load, not the three-preset bench). This is not an M1 Pro measurement and it is not a visual-quality result.

First-frame pipelines now compile before Enter. Lightning, birds, fish (deep-sea uses that same pipeline), underwater plants, insects, and the touch-ripple sim compile on the first draw that needs them. The unused `vsShore` / `vsBreaker` pipelines are not created. Wave spray, rain, and motes share `fsDrops`, and the opening composite draws the spray batch, so that pipeline stays on the first-frame path.

| Metric | `low` before → after | `med` before → after | `high` before → after |
| --- | ---: | ---: | ---: |
| Env ready (`ready`) | 8,079 → 5,333 ms | 7,605 → 5,299 ms | 7,894 → 5,386 ms |
| Pipelines mark (`pipelines`) | 8,048 → 5,300 ms | 7,570 → 5,263 ms | 7,845 → 5,343 ms |
| First frame (`frame1`) | 8,057 → 5,308 ms | 7,578 → 5,271 ms | 7,854 → 5,351 ms |
| Render pipelines at sample end | 31 → 23 | 31 → 23 | 31 → 25 |
| Compute pipelines | 21 → 21 | 21 → 21 | 21 → 21 |
| Draws / frame (avg, min..max) | 286.8 (201..293) → 283.8 (198..290) | 369.5 (369..371) → 365.8 (364..371) | 429.3 (428..431) → 410.7 (322..422) |
| Render passes | 11.5 (11..13) | 11.5 (11..13) | 11.5 (11..13) |
| Compute passes / dispatches | 3 / 29 | 3 / 31 | 3 / 33 |
| CPU frame avg / p95 | 1.12 / 3.1 → 1.06 / 3.0 ms | 1.81 / 4.9 → 1.07 / 1.8 ms | 1.17 / 2.4 → 1.22 / 2.7 ms |
| GPU buffers | 134 / 47.2 MB → 137 / 47.3 MB | 138 / 50.7 MB → 142 / 50.7 MB | 139 / 57.2 MB → 143 / 57.2 MB |
| External network / console errors | 0 / 0 | 0 / 0 | 0 / 0 |

Ready time fell 2.3–2.7 s. The pipelines mark moved with it, so the saving is the compile that no longer runs before the first picture. On `high`, the 20-frame window still overlaps deferred compiles (draw min 322, max 422). Passes and dispatches did not change. Shader code for the deferred systems is unchanged; a draw is skipped only until that pipeline exists. Real-GPU frame time remains unmeasured.

Critical gzip is 226.7 KiB (was 226.5 KiB on this pair), under the 250 KiB target and the 1024 KiB cap.

### Stage 11 — scaler and compile breakdown (2026-12-04, headless Chrome + SwiftShader `[SOFTWARE]`)

Before is this session's baseline on `0c93deb` (build `be44567a70fc4b52`), after is build `6d1a71296fc48125`. Same command: `node source/perf-bench.mjs --presets low,med,high --frames 20 --mode headless-read`. This is not the older pair in the table above, not an M1 Pro measurement, and not a visual-quality result. `?dyn=0` is on, so the scaler does not run during these frames.

| Metric | `low` before → after | `med` before → after | `high` before → after |
| --- | ---: | ---: | ---: |
| Env ready | 5,451 → 5,514 ms | 5,199 → 5,203 ms | 5,290 → 5,239 ms |
| CPU frame avg / p95 | 0.86 / 3.2 → 0.92 / 2.1 ms | 1.23 / 2.1 → 1.58 / 3.8 ms | 0.87 / 1.2 → 1.08 / 2.0 ms |
| CPU sim / encode (after only) | 0.34 / 0.27 ms | 0.68 / 0.57 ms | 0.46 / 0.21 ms |
| Draws / frame (avg) | 304.4 → 299.6 | 381.5 → 380.8 | 398.6 → 398.1 |
| Render passes | 11.5 | 11.5 | 11.5 |
| GPU buffers | 47.3 MB | 50.7 MB | 57.2 MB |

Ready moved by tens of milliseconds. That is the noise of this software compile, not a speedup. Draws, passes, and buffer bytes stayed on the previous row. Cull stayed 0 ms because the camera is still after Enter.

The parallel completion list ends at `drops` / `ocean.pack` (~5.1–5.5 s). Those names include queue wait. Exclusive times, `high` only, `node source/perf-bench.mjs --presets high --frames 12 --pipes serial` (ready **7,817 ms**, not the shipped boot):

| Pipeline | Exclusive ms | Pipeline | Exclusive ms |
| --- | ---: | --- | ---: |
| `terrain` | 1,464 | `drops` | 258 |
| `water` | 1,432 | `air` | 156 |
| `sky` | 1,342 | `cloudShadow` | 140 |
| `fluidShade` | 721 | `weather` | 137 |
| `mesh` | 518 | `shadowMesh` | 103 |
| `grass` | 371 | `blit` / `skyDim` | 86 |
| `cloud` | 311 | `skyIrr` | 78 |
| `skyBake` | 260 | ocean compute (4) | 16–55 |

Sum of the 22 boot pipelines: **7,695 ms**. Parallel ready on the same preset stayed **5,239 ms**, so the shipped path still overlaps the compiles. Do not boot serially. The next real cut is `terrain`, `water`, and `sky` (about 4.2 s of the 7.7 s), without dropping the opening picture. `ocean.pack` is 16 ms.

`criticalGzip` on this build is **229.800 KiB** (was 229.331 KiB), under the 250 KiB target and the 1024 KiB cap.

### Earlier session (`sha256:c9f5338ef236`, rebased on `origin/main` `a22f6ae5`)

These rows are from a previous session on this class of VM. The paired before/after above is the comparison for the pipeline change. They are not the same run.

### Startup & Frame Telemetry (Headless Chrome + SwiftShader `[SOFTWARE]`)

| Metric | `low` (921×518) | `med` (1152×648) | `high` (1280×720) | Real GPU Status |
| --- | ---: | ---: | ---: | --- |
| Device ready (`device`) | 33 ms | 27 ms | 33 ms | Pending |
| Terrain heights (`heights`) | 413 ms | 549 ms | 1,005 ms | Pending |
| Forest/scene planting (`planting`) | 1,182 ms | 1,391 ms | 2,130 ms | Pending |
| Ocean FFT init (`ocean`) | 1,364 ms | 1,596 ms | 2,314 ms | Pending |
| Shore FLIP/PIC init (`shore`) | 1,659 ms | 1,914 ms | 2,578 ms | Pending |
| Async pipelines compiled (`pipelines`) | 9,868 ms | 9,625 ms | 10,313 ms | Pending |
| First frame (`frame1`) | 9,879 ms | 9,634 ms | 10,323 ms | Pending |
| Env ready (`ready`) | 9,913 ms | 9,667 ms | 10,366 ms | Pending |
| CPU frame encode avg / p95 | 1.63 ms / 4.8 ms | 1.65 ms / 3.8 ms | 2.31 ms / 4.5 ms | Pending |
| CPU cull avg | < 0.05 ms | < 0.05 ms | < 0.05 ms | Pending |
| Submit interval avg / p95 / max (rAF-paced) | 16.53 / 20.3 / 20.3 ms | 16.65 / 22.8 / 23.1 ms | 16.27 / 21.0 / 21.4 ms | Pending |
| GPU timestamp query (`gpuMs`) | 0 / unresolved (SwiftShader) | 0 / unresolved (SwiftShader) | 0 / unresolved (SwiftShader) | **Unmeasured (real GPU required)** |
| Draws / frame (avg, min..max) | 286.8 (201..293) | 369.5 (369..371) | 429.1 (428..431) | Hardware-independent |
| Indexed draws / frame | 277.3 (192..282) | 360.0 | 419.6 (419..420) | Hardware-independent |
| Render passes / frame | 11.5 (11..13) | 11.5 (11..13) | 11.5 (11..13) | Hardware-independent |
| Compute passes / dispatches | 3 / 29 | 3 / 31 | 3 / 33 | Hardware-independent |
| GPU buffers (count / bytes) | 134 / 47.2 MB | 138 / 50.7 MB | 139 / 57.2 MB | Hardware-independent |
| GPU textures | 31 | 31 | 31 | Hardware-independent |
| Render / compute pipelines / shaders | 31 / 21 / 7 | 31 / 21 / 7 | 31 / 21 / 7 | Hardware-independent |
| JS heap used / total | 123.1 / 186.1 MB | 140.5 / 192.2 MB | 154.8 / 204.6 MB | Pending |
| External network requests | 0 | 0 | 0 | Verified |
| Console / GPU errors | 0 | 0 | 0 | Verified |

### Immediate Bottlenecks Evident From Baseline Data
1. **Cold-start shader/pipeline compilation still dominates boot, and it is smaller.** On the paired SwiftShader run, `pipelines - shore` fell from about 6.2–6.8 s to about 3.7–4.2 s after unused pipelines stopped compiling before the first picture. What remains is the first-frame set (sea, sky, clouds, land, plants, grass, shadows, air, spray). Rain drops were not split off: they share the spray pipeline, which the opening composite draws.
2. **CPU heightfield + planting scales steeply with preset:** `542 ms + 651 ms = 1,193 ms` on `high` vs `235 ms + 503 ms = 738 ms` on `low`. Profiling and tightening inner height/placement loops (or deferring off-island/deep-sea planting until after frame 1) directly reduces main-thread stall on all hardware.
3. **Draw-call count (265–366 draws/frame):** Most draws are indexed scene/foliage/rock/wildlife batches across main + shadow + reflection passes; merging compatible static geometry buckets or culling reflection/shadow passes more aggressively can cut CPU submission spikes (`p95 = 4.7–5.1 ms` on `med`/`high`).
4. **Real-GPU GPU-time blind spot:** Because SwiftShader cannot produce real GPU shader timings and `?perf` stalls on `onSubmittedWorkDone()` in headless Chrome, real-GPU profiling across discrete (Apple M-series / NVIDIA / AMD) and integrated GPUs is the highest-priority measurement gap.

---

## 2. WINDWARD ∞∞ 12-Dimension Evaluation Matrix

Per `infinity-infinity-directive.md`, "200×" is an engineering ambition, never a literal claim or fabricated multiplier. Each dimension tracks an honest current baseline and concrete measurable criteria.

| # | Dimension | Current Verified Baseline | Concrete Measurable Criteria for Next Cycles |
| --- | --- | --- | --- |
| 1 | **Visual Quality** | Unverified on discrete GPU in this batch (headless VM only). 49 pipelines compile & render with 0 errors. | Real-GPU visual checklist across Keys 1–7, dawn/noon/dusk/night, calm/storm; zero SSFR halos, flat-water seams, or harsh transitions. |
| 2 | **Ocean** | 3-cascade 128×128 JONSWAP FFT (`ocean.js`) + 3D FLIP/PIC (`shore.js`, 16K–49K particles, 6–10 Jacobi iters). | Measured real-GPU FFT + FLIP ms/frame; seamless deep-to-shallow wave coupling; zero stranded dry-sand artifacts across presets. |
| 3 | **Atmosphere** | 96³ Perlin-Worley 3D noise, 512² weather map, cloud shadow map, double-buffered sky panorama + mip irradiance (`sky.js`), lunar ephemeris + Hipparcos stars. | Measured volumetric cloud ms/frame; temporal stability without ghosting; coherent cloud-shadow attenuation on terrain/water/canopy. |
| 4 | **Ecosystem** | Shared `wwSimBand` / `wwFlockStep` / `wwWeatherDrop`. Bird neighbour scans drop past per-species `simNear` (180-frame run: 60,636 of 187,592 pair iterations, 67.6% skipped). Fish schools use the same band, stride, frustum, and draw packer. Shower lowers coastal flocks 6.87 m and frigates 1.39 m on the check's first frame. Fish force integration stays in `fish.js`. SwiftShader load only. | Discrete-GPU eye-check of flocks and rain shelter. Do not fold the fish force loop into `wwSteer3D` without a measured schooling change. |
| 5 | **Procedural Generation** | Deterministic island heightfield, forest planting, rocks, stream, wreck (`planting` 738–1,193 ms on `low`–`high`). | Planting/heightfield init < 400 ms on `high`; deterministic seed reproducibility tests; richer coastal & canopy variation. |
| 6 | **Performance** | SwiftShader software: ready ~5.2–5.5 s, CPU ~1 ms (sim larger than encode, cull 0 while still). Exclusive compile on `high`: terrain 1,464 / water 1,432 / sky 1,342 ms. Scaler starts at full quality (`scale-check.mjs`). Real-GPU ms **unmeasured**. | Cut terrain/water/sky compile without dropping the opening picture. Real-GPU matrix still open. Do not treat a parallel completion timestamp as a shader's cost. |
| 7 | **Architecture** | 21 shipped modules, 1 standalone HTML, shared `wildlife-core.js`, structured build manifest; `app.js` still 5,756 LOC monolith. | Decompose `app.js` into focused render-pass, audio, camera/UI, and world-init modules; honest deferred boot boundary. |
| 8 | **Reliability** | `wgsl-gate.mjs` verifies WebGPU compile, `playing:true`, thermal hook, and `device.lost` recovery (`attempts: 1`). | Zero console/GPU errors across 5-minute soak tests, all 7 viewpoints, preset switches, and resize/device-loss cycles. |
| 9 | **Testing** | 9-check `health-gate.mjs` (2.5 s), `budget-gate.mjs`, full `wgsl-gate.mjs`, 3-preset `perf-bench.mjs`, 3 unit checks (`wildlife`, `astro`, `stream`). | Add shader-compilation unit matrix, real-GPU benchmark runner, and deterministic visual golden diffing on GPU hardware. |
| 10 | **Security** | Zero external runtime network calls (`extNet=0` verified); zero npm runtime dependencies. Dedicated posture in `WINDWARD_SECURITY.md`. | Tracked by security workstream (`WINDWARD_SECURITY.md`, `WINDWARD_SUPPLY_CHAIN.md`, `WINDWARD_SECURITY_ROADMAP.md`). |
| 11 | **Development Process** | Fast deterministic build (2.9 s, ~94× faster `packCode()`), automatic per-module size deltas & large-addition alerts, single-command `health-gate.mjs` (2.5 s). | CI integration of `health-gate.mjs` + `perf-bench.mjs` regression diffs; pre-commit hooks enabled by default in contributor workflow. |
| 12 | **User Experience** | Paired SwiftShader ready 5.3–5.4 s after deferring pipelines the opening picture does not draw (was 7.6–8.1 s on the same command). Not a real-GPU figure. | Real-GPU cold start measured on discrete and integrated GPUs; smooth preset switching. |
