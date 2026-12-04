# Update · December 4, 2026 — Windward since first release

*For new visitors and for anyone who tried it early. Written for the December 4 landing that brings the shoreline, wreck viewpoints, underwater reef, and plant-shadow updates onto `main`.*

Windward is a tropical island drawn live in the browser with WebGPU: walk the beach, swim, dive, fly. Everything is generated when the page opens, so the whole world still ships as one HTML file with no images, models, or audio files.

This is the first long update since the first public commit on November 20. The work has not stopped since; about 360 commits landed in 16 days. This page says where it started, what changed, what is true today, and what is not.

**[Open the live page](https://jordanz00.github.io/Windward/)** · Best in Chrome, with WebGPU. Free, MIT.

---

## Where it started (Nov 20)

The first release was small. In `d7f7686`:

- A fixed-seed island: beach, cliffs, bay, reef shelf, a few palms and rocks.
- Water as a set of Gerstner swells plus ripple normals, with colour from depth and a mirror pass on Medium and High.
- Six places on keys `1`–`6`, walk / swim / fly, a phone mode, and a card of controls.
- Eight source files. `index.html` was about 93 KB.

It was a convincing sketch of an island, not a world.

## How it evolved

The project grew by iteration, not by one big plan. Several systems were rebuilt more than once, and some attempts were rolled back. The themes, in rough order:

| Dates | Theme | What changed |
| --- | --- | --- |
| Nov 20–21 | **Ocean and island basics** | Wind-driven spectral swell, refraction, reflections, caustics; crests that pitch forward and run up the sand. Palms, shade trees, forest, rocks, dry-sand relief. First reef with coral, seagrass, and eight fish species. An original underwater score. |
| Nov 21–23 | **Sky, weather, light** | Sky rebuilt as one atmosphere: weather map, volumetric cloud families, cloud shadows, god rays. Golden-hour opening. Thunderstorms with lightning that lights cloud, rain, land, and sea. First-person walk from Enter, wind in the trees. |
| Nov 22–29 | **Performance and stability** | Benchmark (`B`), cell-sorted plant culling, adaptive resolution, a ~30 fps pacing target, turn-taking on heavy passes, recovery from a lost GPU device. A WGSL load gate was added after shader and script errors broke page loads. |
| Nov 24 | **Underwater world** | Bathymetry zones and biomes, deep-sea sharks (signature sixgill), shelf wrecks, an infinite sea floor, a seamless above↔under transition. |
| Nov 24–Dec 2 | **Plants and wildlife** | Forest crowns, vines, moss, layered ground cover, tropical grass, irregular trunks. Birds and beach wildlife, insects, flowers, reef plants, wind that bends all of it. Contact AO and shadows for grass and flowers. |
| Nov 24–27 | **Night and clouds** | Moon phase and moonlight; a procedural star field; fluffy volumetric clouds with less banding. |
| Nov 25–Dec 2 | **Shoreline, repeatedly** | The hardest part. Shoaling and breaking, a shallow-water shore solver, run-up and retreat, a particle belt along the shore, one water surface from sand to open sea, rounder crests, no inland water blobs. Several approaches were tried, tuned, and replaced. |
| Nov 28–Dec 2 | **Presentation** | A cinematic body camera. Keys `1`–`7` are seven composed views that snap instantly and keep your hour and weather; Hour and Weather chips; one Places control. |
| Dec 3 | **Deep sea, again** | A few sharks placed where a swimmer can reach them; an ancient wreck on the deep plain. |
| Dec 4 | **Ocean replaced** | The ocean is now a three-cascade spectral FFT sea with a GPU FLIP/PIC fluid solver along the shore, drawn through a screen-space fluid surface (#113). Two follow-up fixes removed a fog-wall artefact and stranded cyan blobs on the beach. |

Alongside the app, the repo gained an engineering process: size ceilings, a WGSL gate, evidence and independent-review rules under `AEI/`, and company/studio notes. Those are about how the work is checked, not about what the page shows.

## What's new since first release

- **A different ocean.** Spectral FFT cascades plus a 3D GPU shoreline fluid solver, not stacked Gerstner swells.
- **A living reef and a deep sea.** Coral, seagrass, schools, birds, insects, five solitary sharks, shelf wrecks, an ancient deep wreck.
- **One atmosphere.** Volumetric clouds, cloud shadows, weather you can pick, thunderstorms, golden hour to a moonlit night.
- **Island you can walk.** Forest, grass, moss, flowers, sand relief, trees that shade the beach and bend in the wind.
- **Eight composed views** on keys `1`–`8`, with a cinematic camera. First release had six plain places. Key `8` is the wreck; key `7` stays the moonlit view.
- **Sound.** Surf, wind, weather, an underwater score, and effects, all synthesized in Web Audio.
- **A page that tries to stay up.** Resolution follows frame rate; a lost GPU device triggers a reload onto a new one; gates catch shader errors before a push.

| First release | Now |
| --- | --- |
| ![First build](../../media/readme-showcase/first-beach.jpg) | ![Current build](../../media/readme-showcase/beach-eye.jpg) |

Earlier side-by-sides are in the README [Gallery](../../README.md#gallery).

![Shoreline fluid solver, Dec 4 work, two views](assets/2026-12-04-shoreline-solver.jpg)

*Dec 4 shoreline-solver capture (SwiftShader software rendering, UI hidden). Not a discrete-GPU review.*

## Just landed

These four updates are in this build. The sentences below describe the code that landed. They are not a claim about how it looks on a discrete GPU. Captures and gates for this landing are headless SwiftShader only. Jordan's Mac M1 Pro eye-check is still required.

| | Item | What landed |
| --- | --- | --- |
| [#116](https://cursor.com/codebase/jordan-zabady/windward-8148/pull/116) | Finer shoreline fluid around the whole island | Fine, high-density screen-space fluid on the beach near the camera, and a phase-matched breaking surf around the whole island. Open-sea displacement at 26 m and beyond is unchanged. |
| [#121](https://cursor.com/codebase/jordan-zabady/windward-8148/pull/121) | Wreck dressing, and viewpoints `1`–`8` (the wreck is `8`) | Moss, kelp, vines, fans, boulders, casks, an anchor, and a sprung chest on the wreck. Keys `1`–`8` are fixed poses. `7` stays moonlit. `8` looks at the wreck. README controls now say `1`–`8`. |
| [#117](https://cursor.com/codebase/jordan-zabady/windward-8148/pull/117) | Coral reef, underwater caustics, and god rays | Caustics and volumetric god rays driven by the live FFT sea, a varied seabed, swaying translucent vegetation, richer coral, and more reef animals. |
| [#118](https://cursor.com/codebase/jordan-zabady/windward-8148/pull/118) | Grass, flower, and plant shadows | Dense lawn tufts, flowers, and understory plants cast into the near shadow map again. |

## Current state

- Build, from `node source/build.mjs` on this landing: `index.html` 718.8 KB, gzip 254.7 KB, brotli 214.2 KB, critical gzip 226.1 KB. Source with comments 937.1 KB, of which shaders 294.9 KB. First release was 93 KB. The owner lifted the size ceilings to 1024 KB for the new ocean; they were 400 / 350 / 200 KB.
- `node source/budget-gate.mjs` exit 0: page gzip 254.7 KB, brotli 214.2 KB, critical gzip 226.1 KB, each under 1024.0 KB.
- `node source/wgsl-gate.mjs` exit 0 on headless SwiftShader: static scan OK, load OK with `playing: true`, thermal sample early 10 ms / late 23 ms, device-loss recovery attempts 1. That is a compile and load check, not a discrete-GPU accept.
- `node source/view-check.mjs` exit 0: all eight viewpoints pass the tree, terrain, and swell-envelope test. That check does not judge the picture.

## Known limits

- **Visuals are not verified on a discrete GPU.** Gates and captures here run on SwiftShader (CPU WebGPU). They show that shaders compile, the page loads, and frames draw. They are not a review of how it looks or runs on a real GPU. Jordan's Mac M1 Pro eye-check is still required.
- **Frame rate is not proven.** Owner measurements on Nov 28 showed about 15–17 fps at 960×540 on an Apple M1 Pro. Later work targets about 30 fps. No newer real-GPU number is recorded.
- **Not AAA, not photoreal, not for sale.** It is a free open-source experiment. Some surf, foam, and light still look wrong in places, and the shoreline has been rebuilt several times for that reason.
- Requires WebGPU. High detail is for a desktop GPU; phones run Low.
- Thin palm leaflets can shimmer. `?msaa=4` helps in some browsers and breaks on at least one Mac.

## Try it

Open the [live page](https://jordanz00.github.io/Windward/), wait for **Enter**, and press it. `1`–`8` jumps between views (`8` is the wreck), `Q` dives, `F` flies, `C` hides the controls. Full controls and the file map are in the [README](../../README.md).
