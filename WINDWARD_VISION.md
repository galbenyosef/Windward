# Windward Vision

## What Windward Is

Windward is a living, procedural tropical world rendered in real-time WebGPU and distributed as a **single self-contained HTML file** (`index.html`). There is no backend, no CDN, no runtime asset server, and no third-party framework. Once `index.html` is obtained, the entire island, ocean, atmosphere, underwater world, wildlife ecosystem, and procedural audio soundscape run locally in the browser with zero required network calls.

The viewer can walk beaches and forest trails, wade through breaking shoreline surf, swim and dive through reefs and deep-sea plains to an ancient wreck, fly above the island and through volumetric clouds, shift time of day and weather, or simply observe the world evolve. Windward is an immersive procedural environment — not a bloated game engine or an artificially gamified UI.

## Nonnegotiable Principles

1. **Single-File Standalone Distribution** — `index.html` is the sole shipped artifact. All JavaScript, WGSL shaders, CSS, star catalog data, and procedural generators are embedded at build time via `node source/build.mjs`. Zero external runtime `<script>`, `<link>`, image, model, or `fetch()` dependencies are permitted (verified automatically by `source/health-gate.mjs` and `source/perf-bench.mjs`).
2. **Native Web Stack Discipline** — Lightweight vanilla JavaScript, WebGPU, WGSL, procedural synthesis, and Web Audio. No heavyweight frameworks; third-party tools or libraries are introduced only when measurably justified and kept out of the runtime bundle.
3. **Algorithmic Depth Over Simplification** — Never strip sophisticated physical systems (3-cascade spectral FFT ocean, 3D GPU FLIP/PIC shoreline fluid solver, Rayleigh/Mie sky and volumetric clouds, real lunar/Hipparcos astronomy, procedural Web Audio) to hit an arbitrary byte count or inflate superficial FPS numbers.
4. **Evidence Before Claims** — Every performance, quality, or size claim is backed by reproducible measurements in this repository. Headless SwiftShader runs verify compilation, startup, CPU encoding, draw/pass counts, memory, and zero-error execution; they are **never** presented as real-GPU frame rates or visual acceptance. Discrete-GPU inspection is required before visual changes are called complete.
5. **Coherent Living World** — Wind, ocean swells, breaking surf, volumetric clouds, cloud shadows, sunlight/moonlight, rain, forest sway, birds, insects, marine life, and spatialized procedural audio read from a unified environment state (`source/env.js`) with smooth transitions across time of day and weather.

## Quality & Evolution Horizon (WINDWARD ∞∞)

Windward evolves under the WINDWARD ∞∞ discipline: bounded, evidence-driven recursive improvement cycles (`DISCOVER → AUDIT → PRIORITIZE → DESIGN → IMPLEMENT → TEST → MEASURE → CRITIQUE → IMPROVE → DOCUMENT`). The goal is higher visual fidelity, physical coherence, hardware scalability, reliability, and engineering leverage per unit of complexity — never more code for its own sake.

### Target Capability Pillars

| Pillar | Current Foundation | Long-Term Target |
| --- | --- | --- |
| **Ocean & Shoreline** | 3-cascade 128×128 Tessendorf JONSWAP FFT (`ocean.js`) + 3D GPU FLIP/PIC shoreline solver with SSFR & ballistic spray (`shore.js`) | Seamless deep-to-shallow wave coupling, crisp foam persistence, physically grounded refraction/caustics, adaptive hardware scaling |
| **Atmosphere & Sky** | 96³ Perlin-Worley 3D noise, 512² weather map, cloud shadows, double-buffered sky panorama + mip irradiance (`sky.js`), lunar ephemeris & Hipparcos catalog (`astro.js`) | Temporally stable volumetric clouds, crisp aerial perspective, coherent cloud-shadow projection onto ocean/canopy/terrain |
| **Living Ecosystem** | Instanced birds, insects, reef fish, and deep-sea life. Shared `wildlife-core.js` distance bands, flock neighbour LOD, and rain shelter. Counted in `wildlife-check.mjs`. Not a discrete-GPU sign-off. | More species on those tables, and a discrete-GPU look at flocks and rain perch. Fish schooling stays on its own integrator until a measured change needs a shared one. |
| **Procedural World** | Seeded island heightfield, beaches, forest planting, rocks, grass, ancient wreck (`island.js`, `stream.js`, `ancient-wreck.js`) | Richer coastal morphology, bathymetry-coupled reefs, forest diversity, deterministic world seeds |
| **Adaptive Performance** | `low` / `med` / `high` quality presets, dynamic resolution hook, frame-pacing turn-taking | Real-GPU telemetry across discrete/integrated/mobile tiers, hysteresis-controlled dynamic scaling, fast startup pipeline compilation |
| **Engineering & Governance** | Deterministic single-file build (`build.mjs`), 3-tier size budget (`budget-gate.mjs`), 9-check `health-gate.mjs`, full `wgsl-gate.mjs`, multi-preset `perf-bench.mjs` | Automated regression tracking, real-GPU benchmark matrix, modularized `app.js`, and permanent security posture (`WINDWARD_SECURITY.md`) |

## Related Canonical Documents

- Architecture: `WINDWARD_ARCHITECTURE.md`
- Roadmap & Top Leverage Items: `WINDWARD_ROADMAP.md`
- Performance & 200× Evaluation Matrix: `WINDWARD_PERFORMANCE.md`
- Reproducible Benchmarks: `WINDWARD_BENCHMARKS.md`
- Size Budget Policy: `WINDWARD_SIZE_BUDGET.md`
- Testing & Verification Gates: `WINDWARD_TESTING.md`
- Technical Debt Register: `WINDWARD_TECHNICAL_DEBT.md`
- Changelog & Evolution History: `WINDWARD_CHANGELOG.md`
- Recursive Improvement & Independent Reviews: `WINDWARD_RECURSIVE_IMPROVEMENT.md`
- Security Governance: `WINDWARD_SECURITY.md` (maintained by the security workstream)
