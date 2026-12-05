# Windward Recursive Improvement, Research & Independent Review

*Implements the WINDWARD ∞∞ recursive cycle (`DISCOVER → AUDIT → PRIORITIZE → DESIGN → IMPLEMENT → TEST → MEASURE → CRITIQUE → IMPROVE → DOCUMENT`). Consolidates research findings (explicitly distinguishing established facts from speculative hypotheses), the 5-pass independent review, Cycle E skeptical critique, and process improvements.*

---

## 1. Research Synthesis (Established vs Speculative)

### Established (Verified by Code Inspection or Measurement in This Repo)
1. **Single-file overhead is NOT the primary startup bottleneck:** `index.html` is `232.0 KiB` gzip / `196.4 KiB` brotli (sub-100 ms transfer on typical broadband). Cold start in headless SwiftShader is dominated by **async WebGPU pipeline compilation (5.8–6.2 s for 30 render + 19 compute pipelines)** and **CPU heightfield + forest planting (0.74–1.19 s)**.
2. **Incompressible data (`astro-data.js`) drives 14.1% of `criticalGzip`:** Base64 Hipparcos star coordinates compress only to 74.7% (`39.5 KiB → 29.5 KiB` gzip). Deferring star upload past frame 1 yields far higher payload return per engineering hour than risky JS minification.
3. **4 of 6 `ww-deferred-*` chunks are currently boot-critical in practice:** `stream.js`, `places-data.js`, `deep-sea.js`, and `ancient-wreck.js` are evaluated before frame 1; only `score.js` and `bench.js` defer past Enter.
4. **Custom zero-dep `packCode()` is fast once O(N²) V8 ConsString flattening is removed:** Switching from `out[out.length - 1]` on concatenated strings to array buffering cut packing time from **14,132 ms → ~150 ms (~94×)** while keeping 100% deterministic output (`sha256:1d29601ec920`) and readable stack traces.
5. **Headless Chrome + SwiftShader `?perf` stall root cause:** `device.queue.onSubmittedWorkDone()` at `source/app.js:5518` hangs indefinitely on frame 1 under SwiftShader, while standard swapchain mode drops the device on frame 3. Offscreen `?read&rf=9999` avoids both and reliably yields CPU, draw/pass, resource, memory, and network baselines.
6. **Zero-allocation shared wildlife primitives (`wildlife-core.js`):** Consolidating `wwWrapAngle`, `wwSteer3D`, `wwInFrustum`, `wwBuildDraws`, and `wwRegisterSpecies` removes duplicated steering math and fixes an unbounded `while (turn > Math.PI)` infinite-loop risk on NaN/Infinity inputs with only +283 B raw net change (expected to go net-negative once `fish.js` adopts it).
7. **Stage 8 distance LOD is a neighbour-scan skip, not a coarser integrator (measured 2026-12-04, `d2db148355263ca8`):** `wwFlockStep` matches the previous bird loop. On 24 birds at 8 m spacing, bands are 9 / 9 / 6 and the scan does 216 of 576 iterations. A 180-frame `BirdLife` run skipped 126,956 of 187,592 pair iterations (67.6%). `criticalGzip` moved 227.8 → 228.8 KiB. The fish force loop was left in `fish.js` on purpose.
8. **Stage 10 bed levels follow one sea (measured 2026-12-04):** The retired swell gain did not change between clear and storm. `wwAudioMix` reads `env.sea` (daytime clear fixed point **1.037**, storm **3.408**). Heard swell ratio is **1.494** after a 0.42 power and a 2.6× ceiling. Canopy rain is **0.280×** the open beach; leaf patter is **3.571×**. Clear-trade ocean, wind, and insect gains match the retired formulas. The FFT spectra stay baked at wind `[7.5, 1.2]`. Not a listen test.
9. **Stage 12 phone look and move are separate samples (measured 2026-12-04, build `23171e87298be0b0`):** A look sample returns no wish. A move sample returns no turn. The stick is unfiltered (0 ms). Approach time to 63% at 60 Hz is land **90.9 ms** (frame 6), swim **166.7 ms** (frame 10), fly **111.1 ms** (frame 7). A 160 px swipe turns **90°** (was **27.6°**). Keyboard wish max abs difference against the old walk and fly is under **1e-9**. Headless layout: 390×844 and 844×390 bar buttons **44 px**; 1280×800 stays **31 px**. `criticalGzip` **229.8 → 231.5 KiB**. Not a visual sign-off. SwiftShader here is a software renderer.
10. **Stage 12 split plant meshes and the voice graph (measured 2026-12-04, build `289bbfdc4d949306`):** `app.js` 6,005 → 4,236 lines. Twelve archetype meshes, four forest samples, and one scatter draw match the pre-split fingerprint. The voice graph keeps 30 filters and 130 nodes. A clear noon sets the cicada bus to 0.032 and birds to 0.5. `criticalGzip` 231.5 → 231.4 KiB (159 bytes down). Headless Chrome + SwiftShader load `playing:true`, ready 5,252 ms. That renderer is software. Not an M1 Pro result and not a visual sign-off. The air beds still ease the gain node, so those AudioParams stay 0. That was not retargeted.

### Speculative / Unverified Hypotheses (Require Real-GPU Measurement Before Acting)
1. **Volumetric cloud march vs FLIP/PIC Jacobi pressure projection GPU cost:** Likely the two largest real-GPU fragment/compute consumers on `high` preset — **unverified** until per-pass WebGPU `timestamp-query` telemetry runs on discrete & integrated GPUs.
2. **AST minifier (`esbuild`/`terser`) savings:** Estimated ~25–35 KiB gzip reduction on JS identifiers (no impact on 182.1 KiB WGSL or 29.5 KiB `astro-data.js`) — **not measured** and deferred while 41.0 KiB `criticalGzip` headroom remains.
3. **Real-GPU pipeline compile latency:** Expected to be 5–15× faster than SwiftShader (and cached across page reloads by browser GPU shader caches), but still likely the #1 cold-start contributor on first visit — **unverified** until hardware benchmarking.

---

## 2. Five-Pass Independent Review & Cycle E Skeptical Critique (This Batch)

Before finalizing this batch, we performed a critical 5-pass audit across **Architecture, Graphics, Performance, Reliability, and Product Experience** to challenge our own implementation.

### Pass-by-Pass Findings
1. **Architecture Pass:**
   - Verified zero edits to any file owned by the 5 in-flight PRs or the 4 security docs.
   - Confirmed single source of truth (`ALL_JS_FILES` exported by `build.mjs`, imported by `wgsl-gate.mjs` and `health-gate.mjs`), closing a real bug where `wgsl-gate.mjs` skipped 3 deferred JS files.
   - Confirmed honest accounting: did NOT move `astro-data.js` into a fake deferred chunk while `app.js` still calls `astroStarBuffer()` pre-frame-1.
2. **Graphics Pass:**
   - Verified 0 WGSL errors across all 7 shader modules and 49 WebGPU pipelines via full `node source/wgsl-gate.mjs`.
   - Verified `birds.js` and `insects.js` steering math preserves exact finite-input semantics via `wildlife-check.mjs`.
   - Explicitly flagged that SwiftShader is NOT visual acceptance; discrete-GPU inspection is still required for visual sign-off.
3. **Performance Pass (Caught Weakness #1):**
   - Profiling `buildPage()` revealed an **O(N²) V8 ConsString flattening bottleneck** in `packCode()` (`source/build.mjs:108`) taking **14.1 seconds** per build and **31.2 seconds** for `health-gate.mjs`.
4. **Reliability Pass (Caught Weaknesses #2 & #3):**
   - Testing `perf-bench.mjs` revealed that `?perf` hung on frame 1 in headless Chrome + SwiftShader (`onSubmittedWorkDone()` stall) and normal swapchain mode destroyed the device on frame 3.
   - Inspecting `source/.perf-bench-last.json` revealed two subtle telemetry bugs: (a) `gpuTimestampMs` falsely reported `"unavailable (renderer lacks timestamp-query)"` even though `hasTimestampQuery` was `true` (SwiftShader returned `0`/unresolved timestamps), and (b) `perFrameCounts` sampled only the single last frame, causing `low` to look like it had more render passes (`13`) than `med`/`high` (`11`) purely due to landing on a periodic sky/shadow-update frame!
5. **Product Experience Pass:**
   - Verified standalone `index.html` loads cleanly with `0` external network requests, `0` console/GPU errors, `5/5` subsystems initialized, thermal hook active, and `device.lost` recovery succeeding on attempt 1.

---

## 3. Top 3 Real Weaknesses Caught & Fixed in Cycle E

| # | Weakness Discovered | Root Cause | Fix Applied | Verified Before → After |
| --- | --- | --- | --- | --- |
| **1** | **14.1 s build time & 31.2 s health gate** | `source/build.mjs` `packCode()` read `out[out.length - 1]` on a growing concatenated V8 `ConsString`, forcing O(N) string flattening on every whitespace run (O(N²) total). | Replaced string concatenation + indexing with an array buffer (`out.push(...)`) and tracked `last` char; kept official Brotli q11 for `index.html` and fast q5/q6 for per-module diagnostics + `skipCompression` for repro checks. | `packCode` / `buildPage(noComp)`: **14,132 ms → ~150 ms (~94×)**; `build.mjs`: **17.2 s → 2.9 s (5.9×)**; `health-gate.mjs`: **31.2 s → 2.5 s (12.5×)**; byte-identical `sha256:1d29601ec920`. |
| **2** | **Headless benchmark hang on `?perf` & swapchain loss on normal load** | `app.js:5518` gates `?perf` frames on `device.queue.onSubmittedWorkDone()` (stalls on SwiftShader); normal mode has no compositor swapchain in headless Chrome (device lost on frame 3). | Added `--mode headless-read` (`?read&rf=9999&dyn=0`) as default headless mode with explicit `[SOFTWARE]` renderer labeling, preserving `--mode perf` for physical GPU hardware runs. | **Hang/timeout → 3/3 presets pass cleanly** (`low`, `med`, `high`, 28–34 frames each, 0 errors, 0 external requests). |
| **3** | **Inaccurate `timestamp-query` label & single-frame pass-count sampling bias in `perf-bench.mjs`** | Line 454 printed `"renderer lacks timestamp-query"` when `hasTimestampQuery === true` and `gpuMs === 0`; `perFrameCounts` reported only `lastFrame`, misrepresenting periodic 13-pass shadow/sky frames as steady-state on `low`. | Distinguished `hasTimestampQuery` true (`"timestamp-query returned 0 / unresolved on software renderer"`) vs false; averaged `draws`, `renderPasses`, `computePasses`, and `dispatches` across all 20 post-warmup frames with `(min..max)` bounds. | Accurate `timestamp-query` reporting; all 3 presets now cleanly show `renderPasses = 11.5 (11..13)` (11 steady-state + periodic 2-pass sky/shadow update). |

---

## 4. Process Improvements Delivered

1. **Fast Inner Feedback Loop:** A full 9-check repository health gate (`node source/health-gate.mjs`) now runs in **2.5 seconds** — fast enough for developers and agents to run after every single edit without friction.
2. **Impossible-to-Miss Size Visibility:** Every `node source/build.mjs` prints per-module gzip/brotli/WGSL sizes, delta vs previous build, automatic large-addition warnings, and 3-tier budget headroom.
3. **Single Source of Truth for Module Lists:** `source/build.mjs` exports `ALL_JS_FILES` and `buildPage()`, eliminating drift between the builder, `wgsl-gate.mjs`, and `health-gate.mjs`.
4. **Zero-Overhead External Benchmarking:** CDP prototype instrumentation inside `perf-bench.mjs` measures GPU resource creation, draws, passes, and dispatches without adding a single byte to shipped `index.html`.

## 5. Stage 4 ocean batch (measured, not a visual sign-off)

CPU mirror (`source/ocean-check.mjs`), same formulas as the GPU evolve:

| Check | Before | After |
| --- | ---: | ---: |
| Swell RMS at t=0 vs t=4 s | 0.480 → 0.253 (standing) | 0.480 → 0.480, t=0 field identical |
| Downwind correlation at 1.6 s | 0.38 (lag-0 was −0.82) | 0.861 at lag 9 |
| Swell whitecap texels | ~0% (Jacobian never crossed 0.76) | 1.60% of crests, trough share 0 |
| Shore waveform RMSE, sDist 4–18 m | 0.127 m | 0 (FLIP uses the mesh skew) |

`vsShore` / `vsBreaker` remain uncompiled. SwiftShader did not yield a still: present drops the device, and the offscreen readback does not resolve here. No M1 Pro number.

## 6. Stage 11 compile breakdown (measured, not a visual sign-off)

SwiftShader software renderer, 2026-12-04, build `6d1a71296fc48125`. The parallel bench's last pipeline name (`ocean.pack` at ~5.1 s) is the end of the queue. One-at-a-time compile on `high` puts `terrain` / `water` / `sky` at 1,464 / 1,432 / 1,342 ms and `ocean.pack` at 16 ms. Sum 7,695 ms, serial ready 7,817 ms. The shipped parallel boot stays ~5.2 s and was not reordered. The scaler no longer sheds the cloud pass before a measured second (`source/scale-check.mjs`). Frame draws on `?dyn=0` stayed on the previous row. No discrete-GPU number.

## 7. Next-Cycle Opportunities

1. Shorten `terrain`, `water`, and `sky` pipeline compile (1,464 / 1,432 / 1,342 ms exclusive on SwiftShader `high`) without taking them out of the opening picture. Do not boot with `?pipes=serial`.
2. Run `node source/perf-bench.mjs --mode perf --presets low,med,high --frames 60 --save` on physical discrete + integrated GPU hardware and populate `WINDWARD_BENCHMARKS.md` §5.
3. Add per-pass WebGPU timestamp queries behind `?perf` so Cycle 3 graphics optimization targets verified GPU hotspots. A parallel completion timestamp is not that measurement.
4. Remaining structural paydowns: split the `app.js` monolith, fix the `?perf` headless queue-drain timeout, and honestly defer `astro-data.js` plus the boot-time eval of `deep-sea.js` / `ancient-wreck.js`. The first-picture pipeline split is measured on SwiftShader (ready 7.6–8.1 s → 5.3–5.4 s). Do not start a render graph until a measurement says the pass list needs one.
