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
| **Ocean & Shoreline** | Traveling 3-cascade FFT plus the FLIP/PIC shoreline. CPU mirror in `ocean-check.mjs` (correlation 0.861, shore RMSE 0). `vsShore` / `vsBreaker` stay uncompiled. Not a picture. | A discrete-GPU look at the shore handoff, and real-GPU milliseconds for the FFT and the solver. |
| **Atmosphere & Sky** | Rayleigh `chapScale` and a shared cloud light march, checked against a fine integral. 96³ noise, weather map, panorama, lunar ephemeris, Hipparcos catalog. Not a picture. | Real-GPU cloud cost, then a look at temporal stability. |
| **Living Ecosystem** | Shared distance bands, flock neighbour LOD, rain shelter, fish cull and stride. Counted in `wildlife-check.mjs`. Not a discrete-GPU sign-off. | A discrete-GPU look at flocks and rain perch. The fish force loop stays in `fish.js` until a measured schooling change needs a shared one. |
| **Procedural World** | Shore-following beach detail and an interior forest of rain, kapok, breadfruit, and fig (`terrain-zone-check.mjs`). Wreck and stream remain. Not a picture. | A discrete-GPU look at the beach and the interior, after the CPU locks. |
| **Underwater & Controls** | Snell window uses dielectric Fresnel. Caustic ridge exponents stay 3.8 and 3.4. Phone: left 38% is a stick, the rest looks. CPU checks. The SwiftShader ridge still is not a sign-off. | A deep dive and a coarse-pointer pass on a real device. |
| **Adaptive Performance** | Presets, a scaler that starts at full quality, and first-use pipelines for systems the opening picture does not draw. This software run's ready time is 5.2 / 5.3 / 5.6 s. Not an M1 Pro figure. | Real-GPU telemetry. Do not boot serially to chase the SwiftShader compile list. |
| **Engineering & Governance** | One HTML file, 3-tier budget (warn 220 / target 250 / cap 1024 KiB, not raised), `health-gate` 20/20, security gate, WGSL gate. `app.js` is 4,236 lines; meshes and the voice graph are separate files. The pass list stayed. | Real-GPU benchmark matrix. No render graph until a measurement asks for one. |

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
