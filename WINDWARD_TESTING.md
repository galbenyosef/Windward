# Windward Testing & Verification Gates

## 1. Governing Verification Rule

No build, optimization, shader edit, or architectural refactor is complete without running the relevant automated gates and reporting results honestly (`AEI/CHARTER.md`, `DEVELOPMENT_STANDARDS.md`). Headless Chrome + SwiftShader runs prove **syntax, WGSL compilation, pipeline creation, startup lifecycle, CPU encoding, draw/pass counts, device-loss recovery, and zero-error execution**; they are **never** a substitute for real-GPU frame-rate profiling or visual inspection on physical GPU hardware.

## 2. Verification Command Matrix

| Command | Duration (This VM) | What It Verifies | When Required |
| --- | ---: | --- | --- |
| `node source/health-gate.mjs` | **4.2 s** | 20 repo health checks (JS syntax, manifest, standalone HTML, deterministic build, `budget-gate`, `security-gate`, WGSL static scan, `wildlife-check`, `astro-check`, `stream-check`, `ocean-check`, `sky-check`, `light-check`, `terrain-zone-check`, `underwater-check`, `audio-mix-check`, `audio-graph-check`, `world-gen-check`, `scale-check`, `explore-check`). Zero-browser. | Every code or build change |
| `node source/build.mjs` | **3.4 s** | Deterministic single-file pack (`index.html`), per-module breakdown, delta vs `.build-last.json`, large-addition alerts, runs `budget-gate.mjs` | Every shipped source edit |
| `node source/build.mjs --check-repro` | *(not re-timed this batch)* | Verifies 2× in-memory rebuilds produce identical bytes and match on-disk `index.html`. Health-gate's deterministic-build check covered that match on this run. | Release / CI checks |
| `node source/budget-gate.mjs` | *(inside health and the build)* | Dual-lock verification of `budget-caps.mjs` vs `budget-gate.mjs` and 3-tier size check (`warn` / `target` / `hard ceiling`); supports `--json` | Every build & pre-commit |
| `node source/wgsl-gate.mjs` | **18.0 s** | Static WGSL reserved-id / `?:` scan + build + headless Chrome + SwiftShader `[SOFTWARE]` `createShaderModule` / `getCompilationInfo` + smoke load to `playing:true` + thermal hook + `device.lost` recovery (`attempts: 1`). Not a picture and not an M1 Pro result. | Every WGSL, shader-adjacent, or runtime JS ship |
| `node source/wgsl-gate.mjs --static-only` | **~0.3 s** | Fast static WGSL scan across all `ALL_JS_FILES` (single source of truth imported from `build.mjs`) | Pre-commit & `health-gate` |
| `node source/perf-bench.mjs --presets low,med,high --frames 20 --mode headless-read` | **21.9 s** | Isolated headless Chrome + SwiftShader `[SOFTWARE]` benchmark per preset: startup milestones, CPU encode/cull, 20-frame avg/min/max draw/pass/dispatch counts, GPU buffers/textures/pipelines, JS heap, 0 external network calls, 0 console/GPU errors. Not real-GPU frame time. | Baseline / perf / architecture changes |
| `node source/view-check.mjs` | **1.5 s** | Eight viewpoint waterline and occlusion tests against the running scene graph. Geometry only. It does not draw a picture and it is not part of `health-gate` (that gate stays zero-browser). | Viewpoint or placement changes |
| `node source/wildlife-check.mjs` | **~0.2 s** | `wildlife-core.js` (wrap, steer, frustum, draws, species, `wwSimBand` / `wwSimScale` vs the fish ternary and stride, `wwFlockStep` vs the old bird loop, `wwWeatherDrop`) plus a `BirdLife` run: band counts, pair-iteration savings, rain altitude, and a frigate carry probe. Fish frustum and draw loops are compared to the old inlined code. | Wildlife changes & `health-gate` |
| `node source/astro-check.mjs` | **~0.1 s** | Unit test for lunar ephemeris, sun altitude, and star catalog invariants (`astro.js` / `astro-data.js`) | Astronomy changes & `health-gate` |
| `node source/stream-check.mjs` | **~0.1 s** | Unit test for stream channel geometry and flow invariants (`stream.js`) | Stream changes & `health-gate` |
| `node source/ocean-check.mjs` | **~0.3 s** | CPU mirror of the spectral evolve and the shared shore waveform: t=0 open-sea height, traveling-wave correlation, crest whitecap coverage, FLIP/mesh phase lock. Not a picture and not a GPU timing | Ocean changes & `health-gate` |
| `node source/sky-check.mjs` | **~0.1 s** | Rayleigh `chapScale` against an 8000-step `exp(-h/8 km)` integral, sea-level `envSunT` locked to that sum, and the cloud light march against a 200-step slab. Not a picture and not a GPU timing | Atmosphere changes & `health-gate` |
| `node source/light-check.mjs` | **~0.1 s** | Underwater exit Fresnel against the unpolarized dielectric for n = 1.333, including the old window that transmitted 0. Not a picture and not a GPU timing | Lighting changes & `health-gate` |
| `node source/underwater-check.mjs` | **~0.2 s** | Capillary lens derivative, caustic/god-ray correlation, Airy orbit decay, and the ridge exponents held at 3.8 and 3.4. Not a picture and not a GPU timing | Underwater changes & `health-gate` |
| `node source/audio-mix-check.mjs` | **~0.1 s** | `wwAudioMix` levels: clear-trade identity with the retired ocean, wind, and insect gains; storm swell and rain-on-water hiss; canopy rain versus leaf patter. Not a listen test and not a picture | Audio / weather changes & `health-gate` |
| `node source/audio-graph-check.mjs` | **~0.3 s** | Fake AudioContext lock of the voice graph: 30 filters, oscillator rates, cicada bus 0.032 on a clear noon, bird amount 0.5. Air-bed AudioParams stay 0. Not a listen test | Audio graph changes & `health-gate` |
| `node source/world-gen-check.mjs` | **~0.7 s** | Plant mesh hashes, forest mask, one scatter draw, `underwater.js` still in the critical list, and `vsShore` / `vsBreaker` still uncompiled. Not a picture | Vegetation mesh changes & `health-gate` |
| `node source/terrain-zone-check.mjs` | **~0.2 s** | Dry-beach detail against the old 29 m sine, and forest zoning against the loose ridge test. Open-sea and wet-strand heights stay locked. Not a picture and not a GPU timing | Terrain / forest changes & `health-gate` |
| `node source/scale-check.mjs` | **~0.1 s** | `wwScaleStep` starts at full quality and sheds a pass before pixels. Not a frame-time measurement | Scaler changes & `health-gate` |
| `node source/explore-check.mjs` | **~0.2 s** | Phone look/move split, keyboard wish against the previous walk and fly, approach time to 63% (land 90.9 ms, swim 166.7 ms, fly 111.1 ms), dive rates. `--viewport` measures the shipped bar in headless Chrome (layout only, not a picture) | Control / UX changes & `health-gate` |

## 3. Pre-Commit Hook

Enable the repository's lightweight pre-commit hook:

```bash
git config core.hooksPath .githooks
```

`.githooks/pre-commit` executes:
1. `node source/wgsl-gate.mjs --static-only`
2. `node source/budget-gate.mjs`

*(The hook does not yet run `node source/health-gate.mjs`, which completed 20/20 in 4.2 s on this VM.)*

## 4. Verification Boundary: Headless vs Real GPU

| Capability | Headless SwiftShader VM | Physical GPU (Discrete / Integrated) |
| --- | --- | --- |
| JS syntax, bundle integrity, determinism, size budget | Verified | Verified |
| WGSL compilation (`getCompilationInfo`) & bind-group validation | Verified | Verified |
| Device-loss recovery & thermal hook smoke | Verified | Verified |
| Startup CPU phases (`heights`, `planting`, `ocean`, `shore`) | Verified (relative) | Verified (target hardware) |
| Draw calls, render/compute passes, dispatches, GPU buffer bytes | Verified (exact) | Verified (exact) |
| Zero external network requests & zero console/GPU errors | Verified | Verified |
| Real GPU frame time (`timestamp-query` / `?perf` queue drain) | **Not valid** (SwiftShader is software CPU rasterization) | **Required** |
| Visual fidelity (water refraction, SSFR foam, clouds, lighting, foliage) | **Not valid** (SwiftShader is never visual acceptance) | **Required** |

## 5. Latest Verification Run (Stage 13, Origin `main` `1cee349`, 2026-12-04)

`index.html` SHA-256 `5ef5be46f1f68f8256529aef357d4ab793d156ff3455f4282c9aef495fdc6a4e` (750,447 bytes). Build id `289bbfdc4d949306` (FNV-1a, not SHA-256). Headless Chrome + SwiftShader is marked `[SOFTWARE]` below. Not an M1 Pro result and not a visual sign-off.

- `node source/build.mjs`: **PASS** in 3.4 s. The file did not change. `732.9 KiB` raw / `260.0 KiB` gzip / `218.6 KiB` brotli / `231.4 KiB` criticalGzip.
- `node source/budget-gate.mjs`: **PASS** (`status: "warn"` — `criticalGzip 231.4 KiB` above the 220 KiB warn, **18.6 KiB** under the 250 KiB target, under the 1024 KiB cap). Caps were not raised.
- `node source/health-gate.mjs`: **PASS (20/20, 4.2 s, 50 source files, 20 critical + 6 deferred chunks)**. Includes `underwater-check` (ridge exponents 3.8 and 3.4), `explore-check` (look returns no wish), and `world-gen-check` (`underwater.js` stays in the critical list).
- `node source/wgsl-gate.mjs`: **PASS** in 18.0 s. `STATIC OK`, `LOAD OK`, `playing: true`, pipelines 5,247 ms, ready 5,275 ms, `thermal: { n: 10, cut: 2, rise: 2.3 }`, `recovered: { attempts: 1 }`. SwiftShader `[SOFTWARE]`.
- `node source/perf-bench.mjs --presets low,med,high --frames 20 --mode headless-read`: **PASS (3/3, 21.9 s)**. Ready 5,209 / 5,286 / 5,584 ms. Draws 304.3 / 379.8 / 398.1. `extNet=0`, `errors=0`, `systems=5/5`. GPU timestamp unresolved.
- `node source/view-check.mjs`: **PASS (8/8, 1.5 s)**. Geometry and waterline. Not a rendered frame.
- **Unverified:** Real-GPU frame timing (`--mode perf`) and a discrete-GPU eye-check. No listen test. Stage 11's exclusive shader times were not re-run.

The foundation run (health 9/9, criticalGzip 226.5 KiB, build id `c9f5338ef236`) is an earlier session. It is in the changelog. It is not this page.
