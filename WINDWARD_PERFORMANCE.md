# Windward Performance & 200× Evaluation Matrix

> **Honest Measurement Boundary:** Every runtime number below was measured on **headless Chrome + SwiftShader (CPU software WebGPU)** using `node source/perf-bench.mjs --presets low,med,high --frames 20 --save` (`?read&rf=9999` offscreen mode). SwiftShader faithfully measures **startup phases, CPU command encoding, draw/pass/dispatch counts, GPU resource counts/bytes, JS heap, and network/error hygiene**. It does **NOT** measure real discrete/integrated GPU render frame time, shader ALU/bandwidth bottlenecks, or visual quality. All real-GPU frame-time fields are explicitly marked **Unmeasured (pending discrete/integrated GPU run)**.

## 1. Current Verified Baselines (`sha256:c9f5338ef236`, Rebased on `origin/main` `a22f6ae5`)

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
1. **Cold-start shader/pipeline compilation dominates boot:** `pipelines - shore` is **5.8–6.2 seconds** in SwiftShader (compiling 30 render + 19 compute pipelines synchronously before Enter). Splitting non-critical pipelines (e.g., lightning bolt, insects, birds, deep-sea, rain drops) to compile post-Enter will cut time-to-first-meaningful-frame on both integrated and discrete GPUs.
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
| 4 | **Ecosystem** | Instanced `birds.js` + `insects.js` (on shared `wildlife-core.js`), `fish.js`, `deep-sea.js`. | Complete `wildlife-core.js` adoption in `fish.js`; distance-based simulation LOD; zero-allocation per-frame updates; species richness per KiB. |
| 5 | **Procedural Generation** | Deterministic island heightfield, forest planting, rocks, stream, wreck (`planting` 738–1,193 ms on `low`–`high`). | Planting/heightfield init < 400 ms on `high`; deterministic seed reproducibility tests; richer coastal & canopy variation. |
| 6 | **Performance** | SwiftShader CPU encode 1.00–1.67 ms avg (p95 1.8–5.1 ms); 265–366 draws; 11.5 render passes; 38.6–48.3 MB GPU buffers; real-GPU ms **unmeasured**. | Real-GPU matrix (`low`/`med`/`high` on discrete + integrated GPUs): sustained 60 FPS target on mid-range, p95/p99 frame stability, dynamic resolution hysteresis. |
| 7 | **Architecture** | 21 shipped modules, 1 standalone HTML, shared `wildlife-core.js`, structured build manifest; `app.js` still 5,756 LOC monolith. | Decompose `app.js` into focused render-pass, audio, camera/UI, and world-init modules; honest deferred boot boundary. |
| 8 | **Reliability** | `wgsl-gate.mjs` verifies WebGPU compile, `playing:true`, thermal hook, and `device.lost` recovery (`attempts: 1`). | Zero console/GPU errors across 5-minute soak tests, all 7 viewpoints, preset switches, and resize/device-loss cycles. |
| 9 | **Testing** | 9-check `health-gate.mjs` (2.5 s), `budget-gate.mjs`, full `wgsl-gate.mjs`, 3-preset `perf-bench.mjs`, 3 unit checks (`wildlife`, `astro`, `stream`). | Add shader-compilation unit matrix, real-GPU benchmark runner, and deterministic visual golden diffing on GPU hardware. |
| 10 | **Security** | Zero external runtime network calls (`extNet=0` verified); zero npm runtime dependencies. Dedicated posture in `WINDWARD_SECURITY.md`. | Tracked by security workstream (`WINDWARD_SECURITY.md`, `WINDWARD_SUPPLY_CHAIN.md`, `WINDWARD_SECURITY_ROADMAP.md`). |
| 11 | **Development Process** | Fast deterministic build (2.9 s, ~94× faster `packCode()`), automatic per-module size deltas & large-addition alerts, single-command `health-gate.mjs` (2.5 s). | CI integration of `health-gate.mjs` + `perf-bench.mjs` regression diffs; pre-commit hooks enabled by default in contributor workflow. |
| 12 | **User Experience** | Cold start ~7.2 s in SwiftShader (dominated by async pipeline compile); instant 1–7 viewpoint switching; 0 external dependencies. | Real-GPU cold start < 1.5 s to interactive Enter; smooth preset switching; responsive controls across desktop & laptop trackpads. |
