# Engineering Roadmap — Principal Modernization Backlog

Companion to [`docs/PRINCIPAL_ENGINEER_AUDIT.md`](PRINCIPAL_ENGINEER_AUDIT.md).  
Tip baseline for this backlog: Origin `main` `40b6cbf` · page SHA-256 `945e8e6a…` (see audit).

**Rules.** Unique IDs. Small verified stages. No dual full rewrites of the same system. Storm (#157) and foliage (#152) stay exclusive visual lanes. Implementer does not self-approve visual or AEI acceptance. Prefer foundation when FX and maturity compete.

Status key: `open` · `in_progress` · `blocked` · `done`

---

## P0 — Foundation

| ID | Title | Status | Acceptance criteria |
| --- | --- | --- | --- |
| **ER-P0-01** | Align CI Node to `engines` (≥22) | `done` (this PR) | `budget-gate.yml` uses Node 22; matches `package.json` engines and sibling workflows; budget + health still pass. |
| **ER-P0-02** | Align agent budget rule to three-tier caps | `done` (this PR) | `.cursor/rules/04-quality-gates.mdc` states warn/target/ceiling consistent with `source/budget-caps.mjs` (not “critical ≤200”). |
| **ER-P0-03** | Put full `wgsl-gate` in CI | `open` | Path-filtered workflow runs `node source/wgsl-gate.mjs` on product changes; fails on compile/load/device-loss smoke failure; docs label headless ≠ visual sign-off. |
| **ER-P0-04** | Refresh tip / Pages provenance in canonical docs | `open` | Root canons (or new baseline stub) record tip commit + SHA-256 `945e8e6a…` (or newer measured tip); retire live claims of `5ef5be46…`; historical Stage 14 figures labeled. |
| **ER-P0-05** | CriticalGzip headroom plan | `open` | Written plan with measured KiB levers (honest deferral first); no silent cap raise; WARN cleared or founder over-target note before large FX land. |
| **ER-P0-06** | Source→deploy integrity check habit | `open` | Remirror / release checklist compares Origin `index.html` SHA-256 to live Pages; recorded on each publish (Pages already matched tip on 2026-12-07 fetch). |

## P1 — Lifecycle, tests, orchestration

| ID | Title | Status | Acceptance criteria |
| --- | --- | --- | --- |
| **ER-P1-01** | Real-GPU `--mode perf` matrix | `open` | Presets low/med/high on physical GPU; pass map non-null where queries supported; SwiftShader runs labeled software; evidence filed immutably. |
| **ER-P1-02** | Honest deferred-chunk boot trace | `open` | Document which `ww-deferred-*` eval before `playing:true`; move at least one falsely deferred chunk to true post-boot **or** reclassify; health/perf notes updated with measured boot effect. |
| **ER-P1-03** | `app.js` seam #1 (lifecycle or camera) | `open` | One extracted module with behavior locks; no wholesale rewrite; conflict surface reduced; gates green. |
| **ER-P1-04** | Device-loss contract doc + gate assert | `open` | Written reload/attempt-cap contract; gate covers destroyed vs recoverable; no false “seamless restore” claim. |
| **ER-P1-05** | Sync testing docs to health 23/23 | `open` | `WINDWARD_TESTING.md` + `DEVELOPMENT_STANDARDS.md` command blurbs match tip check count/set. |
| **ER-P1-06** | Stale PR hygiene | `open` | Ocean leftovers on ancient bases closed or explicitly parked; active visual set = foliage (#152 rebase) + storm (#157) unless Jordan renames lanes. |
| **ER-P1-07** | Foliage haze #152 rebase + GPU review | `open` | Rebased to current `main`; gates green; Jordan discrete-GPU eye-check before merge; no opacity/blur conceal. |
| **ER-P1-08** | Storm volume #157 GPU review | `open` | Jordan eye-check thick Cb + volumetric lightning scatter; no flat flash; no ocean-LOD rewrite in that PR. |

## P2 — Perf, build, DX

| ID | Title | Status | Acceptance criteria |
| --- | --- | --- | --- |
| **ER-P2-01** | Product npm script aliases | `open` | `build`, `health`, `wgsl`, `budget` scripts invoke existing node tools; README/standards mention them. |
| **ER-P2-02** | Boot compile / planting cut (post real-GPU) | `open` | Depends on ER-P1-01; measured ready-ms improvement on same GPU; opening picture preserved. |
| **ER-P2-03** | Measure AST minify vs deferral | `open` | Tip measurement table or dated reject; prefer deferral if it wins headroom without hiding boot cost. |
| **ER-P2-04** | CI budget double-run intent | `open` | Workflow either single-entry `health-gate` or documented double-lock; security never skipped. |
| **ER-P2-05** | Draw/pass cost on real GPU | `open` | Profile draw buckets on physical GPU before merging passes; no software-only “GPU ms” claims. |

## P3 — Docs taxonomy & AEI

| ID | Title | Status | Acceptance criteria |
| --- | --- | --- | --- |
| **ER-P3-01** | Engineering baseline stub | `open` | `docs/windward-engineering-baseline.md` (or preference update) points to tip facts + canon index. |
| **ER-P3-02** | AEI First Acceptance Milestone | `open` | Evidence per `AEI/CHARTER.md`; no dashboard-before-foundation. |
| **ER-P3-03** | Standing anti-rewrite guard | `open` | Roadmap/audit cited in briefs; dual concurrent rewrites of same subsystem escalated before code. |

---

## Environmental accuracy (tracking only)

| ID | Lane | Owner lane | Notes |
| --- | --- | --- | --- |
| **ER-ENV-01** | Water LOD | Landed `40b6cbf` | Needs Jordan approach-from-altitude eye-check. |
| **ER-ENV-02** | Overlook cabin | On `main` | Bright open doorway; needs Mac walkthrough. |
| **ER-ENV-03** | Storm volume | PR **#157** | See ER-P1-08. |
| **ER-ENV-04** | Foliage haze P0 | PR **#152** | See ER-P1-07; blocks new veg complexity. |

---

## Definition of done (every ER item)

1. Implemented (or explicitly rejected with evidence).  
2. Relevant gates run for real (commands + outcomes recorded).  
3. Docs updated where claims change.  
4. Measured where the item is about size/perf (no invented numbers).  
5. Risks stated; visual items await Jordan GPU when required.
