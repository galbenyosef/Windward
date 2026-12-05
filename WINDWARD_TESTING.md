# Windward Testing & Verification Gates

## 1. Governing Verification Rule

No build, optimization, shader edit, or architectural refactor is complete without running the relevant automated gates and reporting results honestly (`AEI/CHARTER.md`, `DEVELOPMENT_STANDARDS.md`). Headless Chrome + SwiftShader runs prove **syntax, WGSL compilation, pipeline creation, startup lifecycle, CPU encoding, draw/pass counts, device-loss recovery, and zero-error execution**; they are **never** a substitute for real-GPU frame-rate profiling or visual inspection on physical GPU hardware.

## 2. Verification Command Matrix

| Command | Duration (This VM) | What It Verifies | When Required |
| --- | ---: | --- | --- |
| `node source/health-gate.mjs` | **~4 s** | 20 repo health checks (JS syntax, manifest, standalone HTML, deterministic build, `budget-gate`, `security-gate`, WGSL static scan, `wildlife-check`, `astro-check`, `stream-check`, `ocean-check`, `sky-check`, `light-check`, `terrain-zone-check`, `underwater-check`, `audio-mix-check`, `audio-graph-check`, `world-gen-check`, `scale-check`, `explore-check`) | Every code or build change |
| `node source/build.mjs` | **~2.9 s** | Deterministic single-file pack (`index.html`), per-module breakdown, delta vs `.build-last.json`, large-addition alerts, runs `budget-gate.mjs` | Every shipped source edit |
| `node source/build.mjs --check-repro` | **~1.5 s** | Verifies 2× in-memory rebuilds produce identical SHA-256 and match on-disk `index.html` | Release / CI checks |
| `node source/budget-gate.mjs` | **~0.8 s** | Dual-lock verification of `budget-caps.mjs` vs `budget-gate.mjs` and 3-tier size check (`warn` / `target` / `hard ceiling`); supports `--json` | Every build & pre-commit |
| `node source/wgsl-gate.mjs` | **~45 s** | Static WGSL reserved-id / `?:` scan + build + headless WebGPU `createShaderModule` / `getCompilationInfo` + smoke load to `playing:true` + thermal hook + `device.lost` recovery (`attempts: 1`) | Every WGSL, shader-adjacent, or runtime JS ship |
| `node source/wgsl-gate.mjs --static-only` | **~0.3 s** | Fast static WGSL scan across all `ALL_JS_FILES` (single source of truth imported from `build.mjs`) | Pre-commit & `health-gate` |
| `node source/perf-bench.mjs --presets low,med,high --frames 20 --save` | **~28 s** | Isolated headless Chrome benchmark per preset: startup milestones, CPU encode/cull, 20-frame avg/min/max draw/pass/dispatch counts, GPU buffers/textures/pipelines, JS heap, 0 external network calls, 0 console/GPU errors | Baseline / perf / architecture changes |
| `node source/wildlife-check.mjs` | **~0.2 s** | `wildlife-core.js` (wrap, steer, frustum, draws, species, `wwSimBand` / `wwSimScale` vs the fish ternary and stride, `wwFlockStep` vs the old bird loop, `wwWeatherDrop`) plus a `BirdLife` run: band counts, pair-iteration savings, rain altitude, and a frigate carry probe. Fish frustum and draw loops are compared to the old inlined code. | Wildlife changes & `health-gate` |
| `node source/astro-check.mjs` | **~0.1 s** | Unit test for lunar ephemeris, sun altitude, and star catalog invariants (`astro.js` / `astro-data.js`) | Astronomy changes & `health-gate` |
| `node source/stream-check.mjs` | **~0.1 s** | Unit test for stream channel geometry and flow invariants (`stream.js`) | Stream changes & `health-gate` |
| `node source/ocean-check.mjs` | **~0.3 s** | CPU mirror of the spectral evolve and the shared shore waveform: t=0 open-sea height, traveling-wave correlation, crest whitecap coverage, FLIP/mesh phase lock. Not a picture and not a GPU timing | Ocean changes & `health-gate` |
| `node source/sky-check.mjs` | **~0.1 s** | Rayleigh `chapScale` against an 8000-step `exp(-h/8 km)` integral, sea-level `envSunT` locked to that sum, and the cloud light march against a 200-step slab. Not a picture and not a GPU timing | Atmosphere changes & `health-gate` |
| `node source/light-check.mjs` | **~0.1 s** | Underwater exit Fresnel against the unpolarized dielectric for n = 1.333, including the old window that transmitted 0. Not a picture and not a GPU timing | Lighting changes & `health-gate` |
| `node source/underwater-check.mjs` | **~0.2 s** | Capillary lens derivative, caustic/god-ray correlation, and Airy orbit decay against the retired constants. Not a picture and not a GPU timing | Underwater changes & `health-gate` |
| `node source/audio-mix-check.mjs` | **~0.1 s** | `wwAudioMix` levels: clear-trade identity with the retired ocean, wind, and insect gains; storm swell and rain-on-water hiss; canopy rain versus leaf patter. Not a listen test and not a picture | Audio / weather changes & `health-gate` |
| `node source/audio-graph-check.mjs` | **~0.3 s** | Fake AudioContext lock of the voice graph: 30 filters, oscillator rates, cicada bus 0.032 on a clear noon, bird amount 0.5. Air-bed AudioParams stay 0. Not a listen test | Audio graph changes & `health-gate` |
| `node source/world-gen-check.mjs` | **~0.7 s** | Plant mesh hashes, forest mask, and one scatter draw against the pre-split fingerprint. Not a picture | Vegetation mesh changes & `health-gate` |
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

*(Recommended future upgrade: point `.githooks/pre-commit` to `node source/health-gate.mjs`, which now completes all 9 checks in ~2.5 s.)*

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

## 5. Latest Verification Run (`cursor/size-budget-architecture-fcd4`, Rebased on `origin/main` `a22f6ae5`)

All checks executed on 2026-12-04 against `index.html` (`sha256:c9f5338ef236`):
- `node source/build.mjs`: **PASS** (`719.1 KiB` raw / `255.1 KiB` gzip / `214.5 KiB` brotli / `226.5 KiB` criticalGzip)
- `node source/build.mjs --check-repro`: **PASS** (`REPRO OK sha256:c9f5338ef236`)
- `node source/budget-gate.mjs`: **PASS** (`status: "warn"` — `criticalGzip 226.5 KiB` > 220 KiB warn, +23.5 KiB below 250 KiB target / 1024 KiB cap)
- `node source/health-gate.mjs`: **PASS (9/9 — 34 source files, 15 critical + 6 deferred chunks)**
- `node source/wgsl-gate.mjs`: **PASS** (`STATIC OK`, `LOAD OK`, `playing: true`, `thermal: { n: 10, cut: 2, rise: 2.3 }`, `recovered: { attempts: 1 }`)
- `node source/perf-bench.mjs --presets low,med,high --frames 20 --save`: **PASS (3/3 presets, `extNet=0`, `errors=0`, `systems=5/5`)**
- **Unverified (blocked on physical GPU):** Real-GPU frame timing (`--mode perf`) and discrete-GPU visual eye-check.
