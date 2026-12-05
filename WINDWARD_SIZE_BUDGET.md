# Windward Size Budget Policy

## 1. Philosophy: One File Is Mandatory; Artificial Starvation Is Not

Windward ships as a single self-contained `index.html`. Under the historical AEI Continuous cap (`criticalGzip ≤ 200 KiB`), the codebase had already exceeded 200 KiB on `origin/main` (`185f114`, measured at **208.6 KiB `criticalGzip`**) following the addition of the 3-cascade spectral FFT ocean, 3D GPU FLIP/PIC shoreline solver, and Hipparcos star catalog. The founder previously lifted the hard cap to `1024 KiB` (`8b77514`) so physical ocean/fluid work would not be blocked by an obsolete ceiling.

Per WINDWARD ∞∞:
- **Never strip sophisticated visual, physical, or ecosystem systems** solely to squeeze under an arbitrary historical byte limit.
- **Never raise limits silently** or hide payload inside unmeasured "external" or falsely deferred chunks.
- **Provide a deliberate 15–25% revised engineering target** with early warning visibility and a preserved hard safety ceiling.

## 2. Three-Tier Budget Policy (`source/budget-caps.mjs` + `source/budget-gate.mjs`)

Both `source/budget-caps.mjs` and `source/budget-gate.mjs` carry dual-locked copies of all three tiers; `budget-gate.mjs` fails immediately if the two files drift out of sync.

| Metric | Warning Tier (WARN) | Revised Target Tier (OVER-TARGET WARN) | Hard Safety Ceiling (FAIL CI) | Current (`289bbfdc4d949306`) | Status |
| --- | ---: | ---: | ---: | ---: | --- |
| `criticalGzip` | **220 KiB** | **250 KiB** (+25% over legacy 200 KiB) | **1024 KiB** (founder `8b77514`) | **231.4 KiB** (236,930 bytes) | **WARN** (18.6 KiB under target) |
| `pageGzip` | **350 KiB** | **400 KiB** | **1024 KiB** | **260.0 KiB** (266,287 bytes) | **OK** (140.0 KiB under target) |
| `pageBrotli` | **305 KiB** | **350 KiB** | **1024 KiB** | **218.6 KiB** (223,824 bytes) | **OK** (131.4 KiB under target) |

### Tier Semantics
- **Below Warning (`OK`):** Healthy headroom; normal builds pass cleanly.
- **Warning → Target (`WARN`):** Early visibility that payload is approaching target; passes CI and prints remaining headroom.
- **Target → Hard Ceiling (`OVER-TARGET WARN`):** Explicitly flags budget overage in build/CI output so growth is never silent, requiring written justification in the PR description and `WINDWARD_SIZE_BUDGET.md` without blocking emergency or high-value physical features.
- **Above Hard Ceiling (`FAIL`):** Hard stop in CI and pre-commit; requires founder approval (`AEI/CHARTER.md` §8) to modify.

### Automatic Build-Time Large-Addition Alerts (`source/build.mjs`)
Every build compares against `source/.build-last.json` (local, gitignored) and automatically flags:
- Any single module growing by **≥ 10 KiB packed** or **≥ 3 KiB gzip**.
- Any change increasing `criticalGzip` by **≥ 5 KiB**.

## 3. Size Breakdown

The 16-hex values in older columns are build ids (FNV-1a), not SHA-256. The current page SHA-256 is `5ef5be46f1f68f8256529aef357d4ab793d156ff3455f4282c9aef495fdc6a4e`.

### Progression Across Milestones

| Metric | `185f114` | Foundation id `c9f5338ef236` | Current `1cee349` / `289bbfdc4d949306` |
| --- | ---: | ---: | ---: |
| `pageRaw` | 646.2 KiB | 719.1 KiB | **732.9 KiB** (750,447 bytes) |
| `pageGzip` | 231.6 KiB | 255.1 KiB | **260.0 KiB** |
| `pageBrotli` (q11) | 196.1 KiB | 214.5 KiB | **218.6 KiB** |
| `criticalRaw` | 578.1 KiB | 633.8 KiB | **647.2 KiB** (662,689 bytes) |
| `criticalGzip` | 208.6 KiB | 226.5 KiB | **231.4 KiB** (`WARN`; 18.6 KiB under 250) |
| Deferred packed / gzip | — | 81.8 KiB recorded then | **81.8 KiB packed / 27.4 KiB gzip** |
| Embedded WGSL packed | ~182.1 KiB | 204.2 KiB | **205.0 KiB** (32.1% of 637.6 KiB critical packed JS) |

### Per-Module Size Table (standalone gzip, build `289bbfdc4d949306`)

On the foundation page, `app.js` alone was 187.0 KiB packed / 62.3 KiB gzip. After Stage 12 it is 132.8 / 44.3, and `world-gen.js` (15.1 KiB gzip) plus `audio.js` (4.7 KiB gzip) hold what moved. `criticalGzip` fell 159 bytes on that split (231.532 → 231.377 KiB) and is unchanged on this docs batch.

| Module | Tier | Delivery | Packed | WGSL | Standalone Gzip | Brotli q5 |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `app.js` | critical | inline | 132.8 KiB | 1.3 KiB | 44.3 KiB | 41.9 KiB |
| `shaders.js` | critical | inline | 112.4 KiB | 112.3 KiB | 36.1 KiB | 35.1 KiB |
| `astro-data.js` | secondary | inline | 39.5 KiB | 0.0 KiB | 29.5 KiB | 29.4 KiB |
| `fish.js` | secondary | inline | 59.8 KiB | 10.3 KiB | 19.9 KiB | 19.4 KiB |
| `world-gen.js` | critical | inline | 43.1 KiB | 0.0 KiB | 15.1 KiB | 14.8 KiB |
| `shore.js` | critical | inline | 51.9 KiB | 29.1 KiB | 14.6 KiB | 14.1 KiB |
| `underwater.js` | secondary | inline | 37.5 KiB | 14.2 KiB | 13.5 KiB | 13.0 KiB |
| `insects.js` | secondary | inline | 33.3 KiB | 5.0 KiB | 12.3 KiB | 12.1 KiB |
| `sky.js` | critical | inline | 30.6 KiB | 27.3 KiB | 11.6 KiB | 11.4 KiB |
| `ancient-wreck.js` | optional | deferred | 30.7 KiB | 0.0 KiB | 10.4 KiB | 10.1 KiB |
| `birds.js` | secondary | inline | 21.3 KiB | 1.6 KiB | 7.8 KiB | 7.6 KiB |
| `env.js` | critical | inline | 15.7 KiB | 0.0 KiB | 6.3 KiB | 6.3 KiB |
| `stream.js` | critical | deferred | 16.2 KiB | 0.0 KiB | 5.5 KiB | 5.4 KiB |
| `astro.js` | secondary | inline | 12.8 KiB | 0.0 KiB | 5.0 KiB | 4.9 KiB |
| `deep-sea.js` | secondary | deferred | 16.6 KiB | 0.0 KiB | 4.8 KiB | 4.5 KiB |
| `audio.js` | critical | inline | 15.5 KiB | 0.0 KiB | 4.7 KiB | 4.6 KiB |
| `ocean.js` | critical | inline | 10.6 KiB | 4.0 KiB | 4.3 KiB | 4.2 KiB |
| `island.js` | critical | inline | 10.9 KiB | 0.0 KiB | 3.8 KiB | 3.8 KiB |
| `score.js` | optional | deferred | 8.9 KiB | 0.0 KiB | 3.0 KiB | 3.0 KiB |
| `ui.css` | critical | inline | 9.5 KiB | 0.0 KiB | 2.6 KiB | 2.4 KiB |
| `bench.js` | optional | deferred | 5.8 KiB | 0.0 KiB | 2.5 KiB | 2.4 KiB |
| `places-data.js` | secondary | deferred | 3.6 KiB | 0.0 KiB | 1.6 KiB | 1.5 KiB |
| `wildlife-core.js` | secondary | inline | 3.4 KiB | 0.0 KiB | 1.5 KiB | 1.5 KiB |
| `explore.js` | critical | inline | 2.3 KiB | 0.0 KiB | 1.0 KiB | 1.0 KiB |
| `audio-mix.js` | critical | inline | 1.7 KiB | 0.0 KiB | 0.8 KiB | 0.7 KiB |
| `gpu.js` | critical | inline | 1.4 KiB | 0.0 KiB | 0.6 KiB | 0.6 KiB |
| `scale.js` | critical | inline | 1.1 KiB | 0.0 KiB | 0.5 KiB | 0.5 KiB |

## 4. Major Size Findings & Compression Analysis

### Key Finding: `astro-data.js` Is the #3 Largest Gzip Contributor
`source/astro-data.js` contains a base64-encoded Hipparcos star catalog (`39.5 KiB` packed, **`29.5 KiB` gzip / `29.4 KiB` brotli** — 74.7% post-compression ratio vs ~33% for JS/WGSL). Its standalone gzip is **12.7%** of the current **231.4 KiB** `criticalGzip` (it was 14.1% when critical gzip was 209 KiB). The catalog itself did not grow.
- **Why it stays inline:** `app.js:2688` calls `astroStarBuffer(device)` before frame 1. Moving `astro-data.js` to a `ww-deferred-*` tag without changing that call would game the metric. Deferring the upload until after frame 1, or until night, would be an honest reclaim of about **29.5 KiB**. That move is not this batch.

### Minifier Evaluation: Custom Zero-Dep `packCode()` vs `esbuild` / `terser`
We evaluated introducing `esbuild` or `terser` as a build-time devDependency:
- **Zero-dependency `packCode()` (kept):** The O(N²) fix was measured at ~150 ms (was 14.1 s). Names stay, so stack traces stay readable, and WGSL template strings stay intact. This page is **260.0 KiB** gzip / **218.6 KiB** brotli.
- **`esbuild` / `terser` (not adopted):** An identifier minify was estimated, not measured, at ~25–35 KiB gzip on the JS, with no effect on the **205.0 KiB** of packed WGSL or the **29.5 KiB** star catalog. Headroom to the 250 KiB critical target is now **18.6 KiB**, not the 41 KiB of the foundation page. That is not a reason to add a minifier in this batch. Re-evaluate only if `criticalGzip` crosses 250 KiB after the honest deferrals, or if a measured minify beats them without hiding names we still need.

## 5. Budget Revision Governance

1. **Warning/Target adjustments** require an explicit PR updating both `source/budget-caps.mjs` and `source/budget-gate.mjs` plus a dated rationale in this file.
2. **Hard ceiling changes** require human founder approval per `AEI/CHARTER.md` §8 and `company/APPROVAL_MATRIX.md`.
3. **Methodology version:** `aei.budget/2` (3-tier policy; `pageGzip` / `pageBrotli` measured at zlib level 9 / brotli quality 11 on full `index.html`; `criticalGzip` measured on inline `<script>` + `<style>` excluding `<script type="text/plain" id="ww-deferred-*">`).
