# Windward Size Budget Policy

## 1. Philosophy: One File Is Mandatory; Artificial Starvation Is Not

Windward ships as a single self-contained `index.html`. Under the historical AEI Continuous cap (`criticalGzip ≤ 200 KiB`), the codebase had already exceeded 200 KiB on `origin/main` (`185f114`, measured at **208.6 KiB `criticalGzip`**) following the addition of the 3-cascade spectral FFT ocean, 3D GPU FLIP/PIC shoreline solver, and Hipparcos star catalog. The founder previously lifted the hard cap to `1024 KiB` (`8b77514`) so physical ocean/fluid work would not be blocked by an obsolete ceiling.

Per WINDWARD ∞∞:
- **Never strip sophisticated visual, physical, or ecosystem systems** solely to squeeze under an arbitrary historical byte limit.
- **Never raise limits silently** or hide payload inside unmeasured "external" or falsely deferred chunks.
- **Provide a deliberate 15–25% revised engineering target** with early warning visibility and a preserved hard safety ceiling.

## 2. Three-Tier Budget Policy (`source/budget-caps.mjs` + `source/budget-gate.mjs`)

Both `source/budget-caps.mjs` and `source/budget-gate.mjs` carry dual-locked copies of all three tiers; `budget-gate.mjs` fails immediately if the two files drift out of sync.

| Metric | Warning Tier (WARN) | Revised Target Tier (OVER-TARGET WARN) | Hard Safety Ceiling (FAIL CI) | Current (`c8a3d2c3ced07526`) | Status |
| --- | ---: | ---: | ---: | ---: | --- |
| `criticalGzip` | **220 KiB** | **250 KiB** (+25% over legacy 200 KiB) | **1024 KiB** (founder `8b77514`) | **226.8 KiB** | **WARN** (+23.2 KiB to target) |
| `pageGzip` | **350 KiB** | **400 KiB** | **1024 KiB** | **255.5 KiB** | **OK** (+144.5 KiB to target) |
| `pageBrotli` | **305 KiB** | **350 KiB** | **1024 KiB** | **214.8 KiB** | **OK** (+135.2 KiB to target) |

### Tier Semantics
- **Below Warning (`OK`):** Healthy headroom; normal builds pass cleanly.
- **Warning → Target (`WARN`):** Early visibility that payload is approaching target; passes CI and prints remaining headroom.
- **Target → Hard Ceiling (`OVER-TARGET WARN`):** Explicitly flags budget overage in build/CI output so growth is never silent, requiring written justification in the PR description and `WINDWARD_SIZE_BUDGET.md` without blocking emergency or high-value physical features.
- **Above Hard Ceiling (`FAIL`):** Hard stop in CI and pre-commit; requires founder approval (`AEI/CHARTER.md` §8) to modify.

### Automatic Build-Time Large-Addition Alerts (`source/build.mjs`)
Every build compares against `source/.build-last.json` (local, gitignored) and automatically flags:
- Any single module growing by **≥ 10 KiB packed** or **≥ 3 KiB gzip**.
- Any change increasing `criticalGzip` by **≥ 5 KiB**.

## 3. Current Size Breakdown (`sha256:c9f5338ef236`, Rebased on `origin/main` `a22f6ae5`)

### Progression Across Milestones

| Metric | Pre-Visual-Landing `185f114` | Pre-Rebase (`1d29601ec920`) | Current Rebased on `a22f6ae5` (`c9f5338ef236`) | Notes |
| --- | ---: | ---: | ---: | --- |
| `pageRaw` | 646.2 KiB | 646.4 KiB (+283 B) | **719.1 KiB** | +72.7 KiB from landed `underwater.js`, fine shoreline fluid, plant shadows, wreck dressing |
| `pageGzip` | 231.6 KiB | 232.0 KiB (+411 B) | **255.1 KiB** | +144.9 KiB headroom to 400 KiB target |
| `pageBrotli` (q11) | 196.1 KiB | 196.4 KiB (+331 B) | **214.5 KiB** | +135.5 KiB headroom to 350 KiB target |
| `criticalRaw` | 578.1 KiB | 578.4 KiB (+283 B) | **633.8 KiB** | 15 inline JS modules + 9.2 KiB CSS |
| `criticalGzip` | 208.6 KiB | 209.0 KiB (+443 B) | **226.5 KiB** | `WARN` tier (>220 KiB); +23.5 KiB headroom to 250 KiB target |
| `deferredRaw` | 64.5 KiB | 64.5 KiB (0 B) | **81.8 KiB** | 6 `ww-deferred-*` chunks (27.4 KiB gz / 26.6 KiB br) |
| Embedded WGSL | ~182.1 KiB | 182.1 KiB | **204.2 KiB** | 32.7% of critical packed JS |

### Per-Module Size Table (Sorted by Standalone Gzip — `c9f5338ef236`)

| Module | Tier | Delivery | Packed | WGSL | Standalone Gzip | Standalone Brotli |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `app.js` | critical | inline | 187.0 KiB | 1.3 KiB | 62.3 KiB | 59.3 KiB |
| `shaders.js` | critical | inline | 112.0 KiB | 112.0 KiB | 35.9 KiB | 34.9 KiB |
| `astro-data.js` | secondary | inline | 39.5 KiB | 0.0 KiB | 29.5 KiB | 29.4 KiB |
| `fish.js` | secondary | inline | 60.0 KiB | 10.3 KiB | 20.0 KiB | 19.5 KiB |
| `shore.js` | critical | inline | 51.7 KiB | 29.0 KiB | 14.6 KiB | 14.0 KiB |
| `underwater.js` | secondary | inline | 37.7 KiB | 14.3 KiB | 13.4 KiB | 13.1 KiB |
| `insects.js` | secondary | inline | 33.1 KiB | 5.0 KiB | 12.3 KiB | 12.0 KiB |
| `sky.js` | critical | inline | 30.3 KiB | 26.9 KiB | 11.5 KiB | 11.3 KiB |
| `ancient-wreck.js` | optional | deferred | 30.7 KiB | 0.0 KiB | 10.4 KiB | 10.1 KiB |
| `birds.js` | secondary | inline | 20.9 KiB | 1.6 KiB | 7.6 KiB | 7.4 KiB |
| `env.js` | critical | inline | 15.5 KiB | 0.0 KiB | 6.2 KiB | 6.2 KiB |
| `stream.js` | critical | deferred | 16.2 KiB | 0.0 KiB | 5.5 KiB | 5.4 KiB |
| `astro.js` | secondary | inline | 12.8 KiB | 0.0 KiB | 5.0 KiB | 4.9 KiB |
| `deep-sea.js` | secondary | deferred | 16.6 KiB | 0.0 KiB | 4.8 KiB | 4.5 KiB |
| `ocean.js` | critical | inline | 10.5 KiB | 3.9 KiB | 4.2 KiB | 4.2 KiB |
| `island.js` | critical | inline | 10.4 KiB | 0.0 KiB | 3.6 KiB | 3.5 KiB |
| `score.js` | optional | deferred | 8.9 KiB | 0.0 KiB | 3.0 KiB | 3.0 KiB |
| `bench.js` | optional | deferred | 5.8 KiB | 0.0 KiB | 2.5 KiB | 2.4 KiB |
| `ui.css` | critical | inline | 9.2 KiB | 0.0 KiB | 2.5 KiB | 2.3 KiB |
| `places-data.js` | secondary | deferred | 3.6 KiB | 0.0 KiB | 1.6 KiB | 1.5 KiB |
| `wildlife-core.js` | secondary | inline | 1.7 KiB | 0.0 KiB | 0.9 KiB | 0.8 KiB |
| `gpu.js` | critical | inline | 1.4 KiB | 0.0 KiB | 0.6 KiB | 0.6 KiB |

## 4. Major Size Findings & Compression Analysis

### Key Finding: `astro-data.js` Is the #3 Largest Gzip Contributor
`source/astro-data.js` contains a base64-encoded Hipparcos star catalog (`39.5 KiB` packed, **`29.5 KiB` gzip / `29.4 KiB` brotli** — 74.7% post-compression ratio vs ~33% for JS/WGSL). It alone accounts for **14.1% of `criticalGzip`**.
- **Why it was NOT moved to deferred in this batch:** `app.js:4225` calls `astroStarBuffer(device)` prior to frame 1. Moving `astro-data.js` to a `ww-deferred-*` tag without changing boot timing would be metric gaming. In a future startup-optimization cycle, deferring star-field upload until after frame 1 (or until night/twilight approaches) would honestly reclaim **~29.5 KiB `criticalGzip`** with zero visual loss during daytime startup.

### Minifier Evaluation: Custom Zero-Dep `packCode()` vs `esbuild` / `terser`
We evaluated introducing `esbuild` or `terser` as a build-time devDependency:
- **Zero-dependency `packCode()` (kept):** Now runs in ~150 ms (after eliminating an O(N²) V8 ConsString flattening bug that previously took 14.1 s), preserves JS identifiers for clean browser stack traces, safely preserves WGSL template strings, adds zero supply-chain attack surface, and achieves 232.0 KiB gzip / 196.4 KiB brotli.
- **`esbuild` / `terser` (deferred, not adopted yet):** Would likely cut JS identifier overhead by ~15–25% on JS (~25–35 KiB gzip) while leaving embedded WGSL (182.1 KiB, 32% of JS) and `astro-data.js` (29.5 KiB gzip) untouched. Given 41.0 KiB `criticalGzip` headroom and 168.0 KiB `pageGzip` headroom, the added dependency and stack-trace obfuscation cost is not yet justified. Re-evaluate only if `criticalGzip` crosses the 250 KiB target after legitimate lazy-loading (`astro-data.js` + post-Enter wildlife init).

## 5. Budget Revision Governance

1. **Warning/Target adjustments** require an explicit PR updating both `source/budget-caps.mjs` and `source/budget-gate.mjs` plus a dated rationale in this file.
2. **Hard ceiling changes** require human founder approval per `AEI/CHARTER.md` §8 and `company/APPROVAL_MATRIX.md`.
3. **Methodology version:** `aei.budget/2` (3-tier policy; `pageGzip` / `pageBrotli` measured at zlib level 9 / brotli quality 11 on full `index.html`; `criticalGzip` measured on inline `<script>` + `<style>` excluding `<script type="text/plain" id="ww-deferred-*">`).
