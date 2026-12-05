# Windward Architecture

*Audited against actual codebase rebased onto `origin/main` `a22f6ae5` (shoreline fluid, underwater reef `underwater.js`, plant shadows, wreck dressing & viewpoints 1–8, Dec 4 evolution entry).*

## 1. Distribution & Build Architecture

Windward compiles 26 browser source modules (`source/*.js`) plus `source/ui.css` into a single standalone HTML file (`index.html`) via `source/build.mjs`. No bundler or runtime npm dependency is used.

- **Critical inline script (`<script>`)**: 20 JS modules concatenated in strict load order (including `underwater.js`, `wildlife-core.js`, `audio-mix.js`, `scale.js`, `explore.js`, `world-gen.js`, and `audio.js`), stripped of comments and redundant whitespace by `packCode()` (preserving identifier names for runtime stack traces and WGSL template semantics). Stage 12 moved plant meshes and the voice graph out of `app.js` without a render graph. Build `289bbfdc4d949306`.
- **Deferred inline chunks (`<script type="text/plain" id="ww-deferred-*">`)**: 6 modules embedded inside inert `<script type="text/plain">` tags and evaluated on demand via `loadDeferred(id)` (`new Function(...)`) in `source/app.js`.
- **HTML shell & CSS**: 3.6 KiB HTML shell + 9.2 KiB packed CSS (`source/ui.css`, 2.5 KiB gzip).
- **Determinism**: `buildPage()` produces byte-identical output across repeated runs (`sha256:c9f5338ef236` on current HEAD), verified by `node source/build.mjs --check-repro` and `node source/health-gate.mjs`.

### Module Inventory & Honest Tier Classification

| Module | Tier | Delivery | Packed | WGSL | Gzip | Role |
| --- | --- | --- | ---: | ---: | ---: | --- |
| `gpu.js` | critical | inline | 1.4 KiB | 0.0 KiB | 0.6 KiB | WebGPU device helpers & feature checks |
| `island.js` | critical | inline | 10.4 KiB | 0.0 KiB | 3.6 KiB | Island heightfield, bathymetry, biome & slope queries |
| `sky.js` | critical | inline | 30.3 KiB | 26.9 KiB | 11.5 KiB | 96³ Perlin-Worley 3D noise, weather map, cloud shadows, sky panorama/irradiance |
| `shaders.js` | critical | inline | 112.0 KiB | 112.0 KiB | 35.9 KiB | Core WGSL shaders (water, terrain, mesh, foliage, plant shadows, sky, clouds, air, blit) |
| `ocean.js` | critical | inline | 10.5 KiB | 3.9 KiB | 4.2 KiB | 3-cascade 128×128 Tessendorf JONSWAP FFT ocean compute solver |
| `shore.js` | critical | inline | 51.7 KiB | 29.0 KiB | 14.6 KiB | 3D GPU FLIP/PIC fine-particle shoreline fluid solver, 360° surf, SSFR & spray |
| `wildlife-core.js` | secondary | inline | 1.7 KiB | 0.0 KiB | 0.9 KiB | Shared zero-alloc wildlife steering, angle wrap, frustum cull, draw packing |
| `fish.js` | secondary | inline | 60.0 KiB | 10.3 KiB | 20.0 KiB | Marine ecosystem (reef fish, schools, pelagic species, sharks) |
| `underwater.js` | secondary | inline | 37.7 KiB | 14.3 KiB | 13.4 KiB | Underwater reef lighting, procedural seabed biomes & wave-swaying translucent flora |
| `astro-data.js` | secondary | inline | 39.5 KiB | 0.0 KiB | 29.5 KiB | Base64 Hipparcos star catalog (incompressible; read pre-frame-1) |
| `astro.js` | secondary | inline | 12.8 KiB | 0.0 KiB | 5.0 KiB | Real lunar ephemeris, sun/star placement, celestial GPU buffers |
| `env.js` | critical | inline | 15.5 KiB | 0.0 KiB | 6.2 KiB | Unified weather, wind, day/night & atmosphere state |
| `audio-mix.js` | critical | inline | 1.7 KiB | 0.0 KiB | 0.8 KiB | Place and weather levels for the procedural beds (`wwAudioMix`) |
| `insects.js` | secondary | inline | 33.1 KiB | 5.0 KiB | 12.3 KiB | Butterflies, dragonflies, fireflies & terrestrial pollinators |
| `birds.js` | secondary | inline | 20.9 KiB | 1.6 KiB | 7.6 KiB | Avian flocking, soaring, perching, instanced wing animation |
| `scale.js` | critical | inline | 1.1 KiB | 0.0 KiB | 0.5 KiB | Measured resolution and pass-pace scaler (`wwScaleStep`). Starts at the preset's full picture |
| `explore.js` | critical | inline | 2.3 KiB | 0.0 KiB | 1.0 KiB | Walk, swim, fly, and the phone stick/look wish |
| `world-gen.js` | critical | inline | 43.1 KiB | 0.0 KiB | 15.1 KiB | Plant meshes, forest mask, scatter. Same functions as the old `app.js` block. Build `289bbfdc4d949306` |
| `audio.js` | critical | inline | 15.5 KiB | 0.0 KiB | 4.7 KiB | Procedural surf, wind, wildlife, and weather voices |
| `app.js` | critical | inline | 132.8 KiB | 1.3 KiB | 44.3 KiB | Boot, render loop, camera, placement, UI. Meshes and the voice graph are no longer in this file |
| `stream.js` | critical | deferred* | 16.2 KiB | 0.0 KiB | 5.5 KiB | Terrain/grass LOD streaming manager |
| `places-data.js` | secondary | deferred* | 3.6 KiB | 0.0 KiB | 1.6 KiB | Eight fixed viewpoints (Keys 1–8, Key 8 = wreck) and place metadata |
| `deep-sea.js` | secondary | deferred* | 16.6 KiB | 0.0 KiB | 4.8 KiB | Deep-sea floor bathymetry & abyssal life |
| `ancient-wreck.js` | optional | deferred* | 30.7 KiB | 0.0 KiB | 10.4 KiB | Sunken ancient wreck with moss, boulders, kelp & half-buried chest |
| `score.js` | optional | deferred | 8.9 KiB | 0.0 KiB | 3.0 KiB | Generative Web Audio musical score (post-Enter) |
| `bench.js` | optional | deferred | 5.8 KiB | 0.0 KiB | 2.5 KiB | `?bench` / `?perf` telemetry & HUD harness |

> **Honest Deferred Chunk Audit (`*` above):** Although 6 modules live in `<script type="text/plain" id="ww-deferred-*">` chunks (64.5 KiB raw / 22.2 KiB gzip), **4 of the 6** (`stream.js`, `places-data.js`, `deep-sea.js`, `ancient-wreck.js`) are evaluated during initial boot in `app.js` before frame 1. Only `score.js` (loaded after user Enter / audio start) and `bench.js` (loaded on `?bench` or `?perf`) are truly post-boot deferred. Similarly, `astro-data.js` (29.5 KiB gzip — 14.1% of `criticalGzip`) remains in the critical inline pack because `app.js` calls `astroStarBuffer(device)` prior to frame 1. We disclose this transparently instead of gaming the `criticalGzip` metric.

---

## 2. Startup Lifecycle

Measured in `source/app.js` via `mark(...)` milestones (`window.__perf`):

1. **`t0` → `device` (~21–26 ms SwiftShader):** Request WebGPU adapter & device (`timestamp-query` requested when offered by adapter), configure canvas swapchain context, attach `uncapturederror` and `device.lost` recovery handlers (`window.__onDeviceLost`).
2. **`kick` (~24–30 ms):** Kick off asynchronous shader module creation (`7` `GPUShaderModule`s total) and the first-frame `createRenderPipelineAsync` / ocean `createComputePipelineAsync` work in parallel with CPU world generation. Lightning, birds, fish, underwater plants, insects, and the ripple sim are not created here.
3. **`heights` (~220–542 ms depending on preset):** Build procedural island heightfield, coastal bathymetry, and beach masks (`island.js`).
4. **`planting` (~700–1,193 ms):** Generate procedural vegetation (trees, palms, ferns, moss, dense grass patches, rocks, stream banks, ancient wreck) and upload static geometry buffers (`buffers` ~758–1,200 ms).
5. **`ocean` (~819–1,329 ms):** Initialize 3-cascade 128×128 spectral FFT ocean compute resources (`ocean.js`).
6. **`shore` (~1,001–1,553 ms):** Initialize 3D GPU FLIP/PIC shoreline fluid buffers, grid, SSFR render targets, and ballistic spray (`shore.js`).
7. **`pipelines` → `frame1` → `ready` (paired SwiftShader run, 2026-12-04: ready 5,299–5,386 ms, was 7,605–8,079 ms on the same command):** Await the first-frame pipelines (sea, sky, clouds, land, plants, grass, shadows, air, spray, ocean FFT), render the first frame, and reveal Enter (`window.__ready = true`). Other render pipelines compile on first use. Compute pipeline count at the sample stayed 21 (ocean, sky-noise bake, shore solver), because those run before the first frame.

---

## 3. WebGPU Render & Compute Architecture

Every frame is encoded by `source/app.js` into WebGPU command buffers. Measured per-frame totals across presets (`perf-bench.mjs`): **3 compute passes (29–33 workgroup dispatches)**, **11 steady-state render passes (13 on periodic sky/shadow update frames)**, and **265–366 draw calls** (256–357 indexed).

### Pipeline Inventory

The old boot created 31 render pipelines and 21 compute pipelines before the first picture. The first picture now waits on 18 render pipelines plus the 4 ocean compute pipelines.

- **First frame (`app.js`, awaited):** `water`, `sky`, `weather`, `cloudShadow`, `skyBake`, `skyDim`, `skyIrr`, `cloud`, `terrain`, `mesh`, `shadowTerrain`, `shadowMesh`, `shadowGrass`, `blit`, `fluidShade`, `grass`, `air`, `drops`, and ocean `evolve` / `ifft_rows` / `ifft_cols` / `pack_fields`.
- **First use (`app.js`, same shaders, created when a draw needs them):** `bolt`, `bird`, `fish` (deep-sea animals use this pipeline), `uwVeg`, `shadowFish`, `bug`, `shadowBug`, `sim`.
- **Not compiled:** `vsShore` and `vsBreaker`. The entry points remain in the shader. Nothing binds those meshes; the surf is the FFT sheet plus the shore solver.
- **Compile cost (SwiftShader, software, high, one pipeline at a time):** `terrain` 1464 ms, `water` 1432 ms, `sky` 1342 ms. The ocean pack shader is 16 ms. A parallel completion timestamp is queue wait plus compile, so the last name in that list is not the expensive shader. The shipped boot still starts them together. `?pipes=serial` is a measurement only.
- **Picture scaler (`scale.js`):** `wwScaleCreate` starts at full resolution and pace 0. One measured second may shed a pass or pixels, never both. Captures, `?dyn=0`, and the benchmark do not step it. The thresholds are the previous frame-loop values, not a discrete-GPU budget.
- **Shoreline SSFR & Spray Render Pipelines (`shore.js` — 3 total):** Particle depth pass, particle thickness/smooth pass, ballistic spray pass.
- **Compute Pipelines (19 total):**
  - *Ocean FFT (`ocean.js` — 4):* `evolve` (spectral dispersion), `ifft_rows`, `ifft_cols`, `pack_fields` (height, choppy displacement, slopes, Jacobian foam into 6-layer `rgba16float` 2D texture array).
  - *Atmosphere (`sky.js` — 1):* 96³ 3D Perlin-Worley cloud noise bake (startup/on-demand).
  - *Shoreline FLIP/PIC (`shore.js` — 14):* Particle advection, P2G splat, grid forces/wave injection, divergence, Jacobi pressure projection (6/8/10 iterations for `low`/`med`/`high`), gradient subtraction, G2P velocity transfer, foam/spray emission, and SSFR prep.

### Per-Frame Execution Graph (`source/app.js:5170–5330`)

```
[Compute Pass 1] Ocean 3-Cascade FFT (180m / 28m / 4.5m @ 128x128) -> 6-layer rgba16float array
[Compute Pass 2] Shoreline 3D FLIP/PIC (16K/32K/49K particles, 6-10 Jacobi iters) -> SSFR inputs
[Compute Pass 3] Interactive water ripple sim / auxiliary compute updates
       |
[Render Pass — Paced] Weather map (512^2), Cloud shadow map, Double-buffered Sky Panorama + Mip Irradiance
[Render Pass — Paced] Island Shadow Map (re-baked when sun moves >= 0.5 deg)
[Render Pass — Paced] Near Shadow Map (2048px; turn-taking paced when camera/sun steady)
[Render Pass]         Planar Water Reflection Pass
[Render Pass]         Main HDR Scene Pass (rgba16float: terrain, meshes, foliage, grass, wildlife, sky)
[Render Passes]       Shoreline SSFR Depth / Thickness / Bilateral Blur Passes
[Render Pass — Cond]  Lightning Bolt Pass (storm weather only)
[Render Pass]         Volumetric Cloud March Pass
[Render Pass]         Atmospheric Air / Aerial Perspective Pass
[Render Pass]         Final Swapchain Composite (HDR blit + ocean water + fluidShade + spray + rain drops + insects)
```

*Turn-taking frame pacing (`3ee9ca2`):* Heavy periodic passes (distant sky irradiance, shadow refreshes, slow cloud updates) are staggered across frames rather than stacking in a single frame spike.

---

## 4. Major Subsystems

### 4.1 Ocean Flagship (`source/ocean.js`)
- 3-cascade Tessendorf spectral FFT (`128×128` per cascade: `180 m` swell, `28 m` wind waves, `4.5 m` capillary/chop).
- JONSWAP wave spectrum + Donelan-Banner directional spreading + dedicated long-period swell component. The three cascades are baked at wind `[7.5, 1.2]`. Live weather does not rebuild that spectrum (open-sea η stays on the baked field). It scales the evolve amplitude by `env.sea`, the same factor the Gerstner uses.
- Packs displacement, normal slopes, and Jacobian folding (whitecap/foam mask) into a 6-layer `rgba16float` 2D array texture sampled by the water vertex and fragment shaders.

### 4.2 Shoreline Fluid Solver (`source/shore.js`)
- Real-time 3D GPU FLIP/PIC fluid solver operating over a `64 m × 2.4 m × 28 m` coastal domain anchored to the beach wash zone.
- Quality-scaled simulation budgets:
  - `low`: 16,384 fluid particles, 1,536 spray particles, `64×20×32` grid (40,960 cells), 6 Jacobi iterations, `461×259` SSFR.
  - `med`: 32,768 fluid particles, 3,072 spray particles, `80×24×40` grid (76,800 cells), 8 Jacobi iterations, `749×421` SSFR.
  - `high`: 49,152 fluid particles, 4,096 spray particles, `96×28×48` grid (129,024 cells), 10 Jacobi iterations, `960×540` SSFR.
- Rendered via Screen-Space Fluid Rendering (SSFR) with depth smoothing, thickness attenuation, shoreline wash blending, and ballistic spray particles.

### 4.3 Atmosphere, Sky & Astronomy (`source/sky.js`, `source/env.js`, `source/astro.js`, `source/astro-data.js`)
- Procedural 96³ 3D Perlin-Worley noise volume, 512² scrolling weather map, cloud shadow map, and double-buffered equirectangular sky panorama with mip-chain diffuse irradiance for IBL.
- Physical sun/moon ephemeris and Hipparcos star catalog (`astro-data.js`) driving real celestial positions, night illumination, and twilight color shifts.
- `env.js` provides a single source of truth for wind vector, storm intensity, rain, fog, ambient light, and time-of-day interpolation across every visual and audio subsystem.

### 4.4 Living Wildlife & Shared Core (`source/wildlife-core.js`, `birds.js`, `insects.js`, `fish.js`, `deep-sea.js`)
- All wildlife renders via hardware instancing with GPU vertex-shader locomotion (wing beats, tail undulation, fin articulation) and CPU-side behavioral state machines.
- **`source/wildlife-core.js` (introduced in Stage 2):** Consolidates duplicated zero-allocation helpers across wildlife modules:
  - `wwWrapAngle(a)` — O(1) NaN/Infinity-safe angle wrap to `[-π, π]` (eliminating unbounded `while (turn > Math.PI)` loops).
  - `wwSteer3D(...)` — unified 3D turn-rate-limited heading/pitch steering.
  - `wwInFrustum(...)` — shared bounding-sphere frustum culling.
  - `wwBuildDraws(...)` — species-sorted draw-bucket builder.
  - `wwRegisterSpecies(...)` — common species registry hook (`__wwABS`, `__wwAB`).
- Stage 8 adds `wwSimBand`, `wwSimScale` (fish-school 3-frame stride), `wwFlockStep` (bird separation / alignment / cohesion, with a centre-only skip), and `wwWeatherDrop`.
- `birds.js` and `insects.js` use the shared helpers. Flocking species carry `simNear` / `simMid` on the species row. Past `simNear` the neighbour scan is skipped. Frigates past `simMid` are carried with the flock. A shower lowers coastal flocks and perches dragonflies, butterflies, and bees. Moths stay up. The dry gust clamp is unchanged.
- `fish.js` uses `wwSimBand`, `wwSimScale`, `wwInFrustum`, `wwBuildDraws`, and `wwWrapAngle`. The per-fish force integrator stays in `fish.js` (bed, predators, blocks). It is not the bird arrival steer. Verified by `source/wildlife-check.mjs`.

### 4.5 Procedural Audio (`source/audio-mix.js`, `source/audio.js`, `source/score.js`)
- 100% Web Audio API procedural synthesis: master bus, depth-modulated underwater lowpass filter, ocean surf & swell noise generators, wind resonance, bird/insect voices, thunder bursts, splash transients, and LFO-modulated stereo panning.
- `wwAudioMix` is the bed-level reader of the shared state: `env.sea`, `env.v[1]`, and `envWindAt`, then place (shore, canopy, underwater). Clear-trade gains match the previous ocean, wind, and insect formulas. A storm raises the swell; rain on open water raises the hiss; a canopy moves that rain onto the leaf patter. Checked in `source/audio-mix-check.mjs`. The voice graph itself is `source/audio.js`, locked by `source/audio-graph-check.mjs` (30 filters, not a listen test). The five air beds still ease the gain node, so their AudioParams stay at 0.
- `source/score.js` loads lazily after Enter. It plays the written phrases. It does not read weather or the hour.

### 4.6 GPU Resource Footprint (Measured Across Presets on `a22f6ae5` + PR #119)

| Resource Type | `low` | `med` | `high` |
| --- | ---: | ---: | ---: |
| GPU Buffers (count / bytes) | 134 / 47.2 MB | 138 / 50.7 MB | 139 / 57.2 MB |
| GPU Textures | 31 | 31 | 31 |
| Render Pipelines | 31 | 31 | 31 |
| Compute Pipelines | 21 | 21 | 21 |
| Shader Modules | 7 | 7 | 7 |
| JS Heap Used / Total | 123.1 / 186.1 MB | 140.5 / 192.2 MB | 154.8 / 204.6 MB |

## 5. Architectural Strengths & Known Constraints

- **Strengths:** Clean single-file output; zero runtime network/library risk; physically grounded ocean/shore/sky algorithms; turn-taking frame pacing; automated device-loss recovery; fast deterministic build (~2.9 s).
- **Primary Structural Bottlenecks (tracked in `WINDWARD_TECHNICAL_DEBT.md`):**
  1. `source/app.js` is still the boot and the render loop (4,236 lines). Plant meshes and the voice graph now live in `world-gen.js` and `audio.js`. Placement, the sea mesh, and the pass list stayed. There is no render graph.
  2. First-frame pipeline compilation still dominates cold start (about 3.7–4.2 s of the SwiftShader `pipelines` mark after the split). Lightning, birds, fish, insects, and the ripple sim no longer compile before that mark.
  3. 4 of 6 `ww-deferred-*` chunks plus 29.5 KiB gzip `astro-data.js` still execute before frame 1.
  4. `?perf` mode hangs on headless SwiftShader due to `device.queue.onSubmittedWorkDone()` gating `scheduleFrame()` (documented in `WINDWARD_BENCHMARKS.md`).
