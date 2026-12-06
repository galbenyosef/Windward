# Windward Recursive Improvement, Research & Independent Review

*Implements the WINDWARD ∞∞ recursive cycle (`DISCOVER → AUDIT → PRIORITIZE → DESIGN → IMPLEMENT → TEST → MEASURE → CRITIQUE → IMPROVE → DOCUMENT`). Consolidates research findings (explicitly distinguishing established facts from speculative hypotheses), the 5-pass independent review, Cycle E skeptical critique, and process improvements.*

---

## 0. Scorecard — foundation batch on `eb5c365` (2026-12-05)

Baseline is Origin `main` `eb5c365`, the live page SHA-256 `9d61168797141e5f8e5345a1ce4edad1bf65f0d7f3fbca762f469b8269f7cb39` (757,662 bytes, page gzip 262.6 KiB). Lighting penumbra and bloom are already on that tip. This batch did not edit shaders, ocean, terrain, or foliage. Not a visual sign-off. Not an M1 Pro result. No Pages push.

| Check | Measured |
| --- | --- |
| Page after this batch | SHA-256 `a29addc66025d214438ef826293435da9ef9c55a89e4f95077bb169d110fa86a`, 760,428 bytes, build id `310f13acff1a89e3` |
| Size | `criticalGzip` **234.9 KiB** (warn 220, target 250, cap 1024). Page gzip **263.2 KiB**. Caps not raised |
| Health | **21/21**, including `perf-drain-check` |
| Load | `playing:true`, ready **5,324 ms**, pipelines **5,294 ms**, device-loss `attempts: 1`. SwiftShader |
| `?perf` low, 8 sample frames | **14** frames completed. Drain **timeout**. Pass queries **unresolved**. GPU timestamp **unresolved**. `errors=0`. The **752 ms** submit interval is the **750 ms** cap, not a frame time |
| `?read` low, 8 sample frames | Ready **5,119 ms**. CPU avg **0.75 ms**. Submit interval **16.69 ms**. Draws **303.5**. Drain and pass stamps stay off this path |

Three cycles shipped: the bounded drain, named pass queries that refuse a 0 as a time, and the node health gate on the pre-commit hook and the budget workflow.

### Critique
The drain no longer stalls the frame, and it does not invent a GPU millisecond. Pass queries on this software renderer did not return; the report says unresolved. Shore and the sky bake are still unstamped. A real GPU has not run `--mode perf`.

### Next cycle, in order
1. Run `--mode perf` on a discrete GPU and record the pass map. This VM cannot fill that table.
2. Low-sun cloud self-shadow, measured here and not shipped. On a sine slab from 1.0 to 1.8 km, four taps with the 3.2 km clamp keep **31%** of the integral at sun cosine **0.08** and height 1.05 km, and **15%** at cosine **0.05**. The same four taps over a longer room (horizontal cap 12 km) stay within **2%** at cosine 0.08 and within **7%** at 0.05. Cosines **0.85** and **0.507** stay on the short path (**102%**). `sky.js` only, when that file is free.
3. Ozone shape, measured and not shipped. A 25 km tent normalized to the current zenith column gives green transmittance **0.780** at cosine 0.08; the Rayleigh-shaped ozone gives **0.722**. Framed cosine 0.507 moves **0.002**. Do not retune the framed ground colour to hide it.

---

## 1. Research Synthesis (Established vs Speculative)

### Established (Verified by Code Inspection or Measurement in This Repo)
1. **Single-file transfer is not the startup wait.** On `1cee349` the page is **260.0 KiB** gzip / **218.6 KiB** brotli. This SwiftShader run's ready time is **5.2 / 5.3 / 5.6 s**. Heights plus planting is **1.0 / 1.4 / 1.9 s**. The rest of ready is first-frame pipeline compile. An earlier session's 232.0 KiB gzip and 5.8–6.2 s compile (30 render pipelines) is the pre-deferral page.
2. **`astro-data.js` is still incompressible and still inline.** Standalone gzip **29.5 KiB**, **12.7%** of the current **231.4 KiB** `criticalGzip` (the 14.1% figure was when critical gzip was 209 KiB). `astroStarBuffer` still runs before frame 1.
3. **4 of 6 `ww-deferred-*` chunks still run before frame 1:** `places-data.js` at parse, then `stream.js`, `deep-sea.js`, and `ancient-wreck.js` during boot. `score.js` waits for audio start. `bench.js` waits for `?bench` or `?perf`.
4. **`packCode()` array buffering** cut packing from **14,132 ms → ~150 ms (~94×)** on the foundation measurement. The 16-hex id `1d29601ec920` from that run is FNV-1a, not SHA-256. This batch's full `node source/build.mjs` took **3.4 s** and did not change the page.
5. **`?perf` used to stall on SwiftShader.** The unbounded wait was `onSubmittedWorkDone()` (it sat at `app.js:3994` before this batch; the call moved earlier when `app.js` was split). Section 0 caps that wait at **750 ms** and does not record the cap as a GPU time. `--mode headless-read` (`?read&rf=9999&dyn=0`) is still the path that does not take the drain. It is labeled `[SOFTWARE]`.
6. **Shared wildlife primitives (`wildlife-core.js`):** `wwWrapAngle` stops the unbounded `while (turn > Math.PI)` loop on non-finite angles. Stage 8 moved fish bands, stride, frustum, draw packing, and yaw wrap onto this module. The fish force loop stayed in `fish.js`. Standalone gzip of `wildlife-core.js` on this page is **1.5 KiB**.
7. **Stage 8 distance LOD is a neighbour-scan skip, not a coarser integrator (measured 2026-12-04, `d2db148355263ca8`):** `wwFlockStep` matches the previous bird loop. On 24 birds at 8 m spacing, bands are 9 / 9 / 6 and the scan does 216 of 576 iterations. A 180-frame `BirdLife` run skipped 126,956 of 187,592 pair iterations (67.6%). `criticalGzip` moved 227.8 → 228.8 KiB. The fish force loop was left in `fish.js` on purpose.
8. **Stage 10 bed levels follow one sea (measured 2026-12-04):** The retired swell gain did not change between clear and storm. `wwAudioMix` reads `env.sea` (daytime clear fixed point **1.037**, storm **3.408**). Heard swell ratio is **1.494** after a 0.42 power and a 2.6× ceiling. Canopy rain is **0.280×** the open beach; leaf patter is **3.571×**. Clear-trade ocean, wind, and insect gains match the retired formulas. The FFT spectra stay baked at wind `[7.5, 1.2]`. Not a listen test.
9. **Stage 12 phone look and move are separate samples (measured 2026-12-04, build `23171e87298be0b0`):** A look sample returns no wish. A move sample returns no turn. The stick is unfiltered (0 ms). Approach time to 63% at 60 Hz is land **90.9 ms** (frame 6), swim **166.7 ms** (frame 10), fly **111.1 ms** (frame 7). A 160 px swipe turns **90°** (was **27.6°**). Keyboard wish max abs difference against the old walk and fly is under **1e-9**. Headless layout: 390×844 and 844×390 bar buttons **44 px**; 1280×800 stays **31 px**. `criticalGzip` **229.8 → 231.5 KiB**. Not a visual sign-off. SwiftShader here is a software renderer.
10. **Stage 12 split plant meshes and the voice graph (measured 2026-12-04, build `289bbfdc4d949306`):** `app.js` 6,005 → 4,236 lines. Twelve archetype meshes, four forest samples, and one scatter draw match the pre-split fingerprint. The voice graph keeps 30 filters and 130 nodes. A clear noon sets the cicada bus to 0.032 and birds to 0.5. `criticalGzip` 231.5 → 231.4 KiB (159 bytes down). Headless Chrome + SwiftShader load `playing:true`, ready 5,252 ms. That renderer is software. Not an M1 Pro result and not a visual sign-off. The air beds still ease the gain node, so those AudioParams stay 0. That was not retargeted.

### Speculative / Unverified Hypotheses (Require Real-GPU Measurement Before Acting)
1. **Volumetric cloud march vs FLIP/PIC Jacobi pressure projection GPU cost:** Likely the two largest real-GPU fragment/compute consumers on `high` preset — **unverified** until per-pass WebGPU `timestamp-query` telemetry runs on discrete & integrated GPUs.
2. **AST minifier (`esbuild`/`terser`) savings:** Estimated ~25–35 KiB gzip on JS identifiers. Not measured. Packed WGSL is now 205.0 KiB and headroom to the 250 KiB critical target is **18.6 KiB**. That estimate is not a reason to add a minifier before the honest deferrals.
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
| **2** | **Headless benchmark hang on `?perf` & swapchain loss on normal load** | The stall is `onSubmittedWorkDone()` (now `app.js:3994`; it was line 5518 when this row was written). Normal mode has no compositor swapchain in headless Chrome. | Added `--mode headless-read` (`?read&rf=9999&dyn=0`) as the headless mode, labeled `[SOFTWARE]`. `--mode perf` stays for a physical GPU. | **Hang/timeout → 3/3 presets pass** on that mode. Stage 13's run was 21.9 s, ready 5.2 / 5.3 / 5.6 s. |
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

1. Shorten `terrain`, `water`, and `sky` pipeline compile (1,464 / 1,432 / 1,342 ms exclusive on SwiftShader `high`, Stage 11, not re-run in Stage 13 or Stage 14) without taking them out of the opening picture. Do not boot with `?pipes=serial`.
2. Run `node source/perf-bench.mjs --mode perf --presets low,med,high --frames 60 --save` on physical discrete and integrated GPUs and fill `WINDWARD_BENCHMARKS.md` §5. This software run does not fill that table.
3. Add per-pass WebGPU timestamp queries behind `?perf` so a graphics change targets a measured GPU pass. A parallel completion timestamp is not that measurement.
4. What is still structural: the pass list in the 4,236-line `app.js` (meshes and the voice graph already left), the `?perf` queue-drain stall at line 3994, and an honest deferral of `astro-data.js` together with the boot-time eval of `deep-sea.js` / `ancient-wreck.js`. Do not start a render graph until a measurement says the pass list needs one.

## 8. Stage 13 integration (docs and gates, not a visual sign-off)

The current-state docs had drifted to the foundation page (health 9/9, criticalGzip 226.5 KiB, `app.js` at 5,756 lines, a 16-hex build id labeled SHA-256). Stages 4–12, the ridge hold, the phone stick, and the architecture split were already on `1cee349` and in the changelog.

This batch rewrote the current sections from one gate run and did not change product code. `index.html` rebuilt with no diff. Health **20/20** in 4.2 s. WGSL load `playing:true` on SwiftShader in 18.0 s (ready 5,275 ms). Three-preset software bench in 21.9 s (ready 5,209 / 5,286 / 5,584 ms). `view-check` 8/8 in 1.5 s, geometry only. `criticalGzip` **231.4 KiB**, 18.6 KiB under 250, under 1024. Caps not raised.

No new check. The existing locks already fail if `underwater.js` leaves the critical list, the ridge exponents move, phone look starts walking, `vsShore` / `vsBreaker` get compiled, or the budget literals drift. `view-check` stays out of `health-gate` so that gate stays zero-browser.

No M1 Pro number. No discrete-GPU sign-off. No listen test. The Stage 11 exclusive compile list was not repeated.

## 9. Stage 14 integration (gates again, not a visual sign-off)

Stage 14 started from Origin `main` `8ce2d44`, whose page is the Stage 13 page. SHA-256 `5ef5be46f1f68f8256529aef357d4ab793d156ff3455f4282c9aef495fdc6a4e`, **750,447** bytes, build id `289bbfdc4d949306`. The rebuild matched the file on disk. No product edit.

Health **20/20** in 4.2 s. WGSL STATIC OK and LOAD OK `playing:true` in 17.3 s (ready **4,788 ms**, pipelines **4,762 ms**, thermal `{n:10, cut:2, rise:2.3}`, device-loss `attempts: 1`). Three-preset software bench in 21.6 s (ready **5,209 / 5,154 / 5,349 ms**, `extNet=0`, `errors=0`, systems **5/5**, GPU timestamp unresolved). `view-check` **8/8** in 1.2 s, geometry and waterline only. `criticalGzip` **236,930** bytes (**231.4 KiB**), **19,070** bytes under 250 KiB, under 1024 KiB. Caps not raised.

The same locks still fail the build if they move: `underwater.js` inline in `CRITICAL_MODULES`, ridge exponents **3.8** and **3.4**, a phone look sample that returns a wish, `vsShore` / `vsBreaker` compiled as pipelines, the security gate, and the 3-tier literals. All of those passed. `explore-check` still reports stick **0 ms** and **160 px → 90.0°**.

The med draw window was **283..386** (average **370.4**). The page digest did not change, and that frame was not chased. Parallel `high` completion still ends in queue wait (`drops` **5,281 ms**). The Stage 11 exclusive compile list was not repeated.

No still. No inspected frame. No M1 Pro number. No listen test. `?perf` was not run.
