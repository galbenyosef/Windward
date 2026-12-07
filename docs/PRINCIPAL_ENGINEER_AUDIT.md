# Principal Engineer Audit — Windward

| | |
| --- | --- |
| Scope | Phase 1 repository audit + prioritized backlog (no wholesale rewrite) |
| Tip audited | Origin `main` `40b6cbfa8fa0c5144be98ddb557d4855744e1f86` (water LOD) |
| Page SHA-256 | `945e8e6ae5aecaa3970d131cb48b5494315dc404e8681d751e25a09823bc9e35` (794,876 bytes) |
| Build id (FNV-1a) | `5a33e0301022945f` |
| Audit date | 2026-12-07 |
| Auditor role | Principal SE / architect pass (implementer self-check; not independent AEI acceptance) |
| AEI status | Architecture approved; **not operational** until First Acceptance Milestone (`AEI/CHARTER.md`) |

**Method.** Inspect structure, build, CI, major modules, gates, WGSL/WebGPU lifecycle, and docs vs tip. Run real gates. Do **not** invent frame times, visual passes, or Mac/discrete-GPU results. Environmental lanes (storm #157, foliage #152) are noted only; they remain separate.

**Gates run this pass (this VM):**

| Command | Result |
| --- | --- |
| `node source/build.mjs` | PASS; `criticalGzip` **239.3 KiB** / target 250 (**WARN**); pageGzip 273.2; pageBrotli 229.6 |
| `node source/health-gate.mjs` | PASS **23/23** (zero-browser) |
| `node source/security-gate.mjs` | PASS (via build/budget) |
| Live Pages fetch `https://jordanz00.github.io/Windward/` | HTTP 200; SHA-256 **matches** tip byte-for-byte |

`wgsl-gate.mjs` (full browser compile + load) was **not** re-run in this docs-only pass; last documented tip path for water LOD reported STATIC OK + LOAD OK `playing:true` on that lane. This audit does not claim a fresh WGSL load.

---

## 1. Repository snapshot

### Layout

| Area | Role |
| --- | --- |
| `source/*.js` + `ui.css` | Modular product sources → packed `index.html` |
| `source/build.mjs` | Deterministic zero-dep single-HTML packer + budget/security |
| `source/*-gate.mjs`, `*-check.mjs` | Health, WGSL, budget, security, CPU unit locks |
| `index.html` | Shipped standalone artifact (~777 KiB raw / ~273 KiB gzip) |
| Root `WINDWARD_*.md` | Canonical engineering docs (many still pinned to Stage 13/14 SHAs) |
| `docs/` | Sparse product docs (`updates/`, ocean review); this audit + roadmap |
| `AEI/`, `company/`, `tools/` | Governance / company OS / AEI tooling (orthogonal to page load) |
| `.github/workflows/` | `budget-gate.yml`, `security-gate.yml`, `windward-daily.yml` |

### Module sizes (LOC, tip)

Largest product modules: `app.js` **4424**, `shaders.js` **3976**, `shore.js` **1868**, `fish.js` **1769**, `world-gen.js` **1415**, `underwater.js` **1289**, `sky.js` **1170**. Manifest: **21** critical + **7** deferred chunks (`build.mjs`).

### Build & package

- Product build is `node source/build.mjs` (not wired as an npm script except indirectly).
- `package.json` `engines.node` is `>=22`; product scripts are mostly company/AEI; only product script is `security:gate`.
- Pre-commit (`.githooks/pre-commit`) runs `health-gate.mjs` when hooksPath is enabled.

---

## 2. Findings (P0–P3)

Each finding: **id**, severity, evidence, impact, solution, acceptance.

### P0 — foundation / release integrity

#### PEA-P0-01 — CI Node version diverges from `engines`

| | |
| --- | --- |
| **Severity** | P0 |
| **Evidence** | `package.json` requires Node `>=22`. `.github/workflows/security-gate.yml` and `windward-daily.yml` use Node 22. `.github/workflows/budget-gate.yml` still pins `node-version: '20'`. This VM runs `v22.23.5`. |
| **Impact** | Budget/health CI can pass or fail on a Node line the repo no longer claims to support; silent drift between local and PR checks. |
| **Solution** | Align `budget-gate.yml` to Node 22 (same as engines + other workflows). |
| **Acceptance** | All product workflows declare Node 22; `budget-gate` + `health-gate` green on that runner. |

*Status in this PR:* tiny fix applied (Node 20 → 22).

#### PEA-P0-02 — Full WGSL/WebGPU gate not in CI

| | |
| --- | --- |
| **Severity** | P0 |
| **Evidence** | CI runs `budget-gate.mjs` + `health-gate.mjs` (static WGSL only) and `security-gate.mjs`. No workflow invokes `node source/wgsl-gate.mjs` (compile + smoke load + device-loss). `DEVELOPMENT_STANDARDS.md` requires that gate for WGSL/runtime ships. |
| **Impact** | Shader/pipeline regressions can merge if authors skip the local browser gate. Violates zero-tolerance load policy relative to automated release gates. |
| **Solution** | Add a CI job (or path-filtered workflow) that runs `wgsl-gate.mjs` where headless Chrome + WebGPU/SwiftShader is available; keep static scan in health-gate for fast feedback. |
| **Acceptance** | PR touching `source/**` / `index.html` fails CI when WGSL compile or smoke load fails; documented as headless ≠ visual sign-off. |

#### PEA-P0-03 — Canonical docs claim a stale Pages / tip digest

| | |
| --- | --- |
| **Severity** | P0 |
| **Evidence** | `WINDWARD_ROADMAP.md`, `WINDWARD_ARCHITECTURE.md`, `WINDWARD_SIZE_BUDGET.md`, `WINDWARD_TESTING.md` still cite Stage 13/14 page SHA-256 `5ef5be46…` and commits `1cee349` / `8ce2d44`. Tip + live Pages (fetched 2026-12-07) are SHA-256 `945e8e6a…` at `40b6cbf`. |
| **Impact** | Agents and humans treat obsolete baselines as current; provenance and “Pages match” claims are false until refreshed. |
| **Solution** | Refresh tip/Pages fingerprint section in the canonical set (or add a single `docs/windward-engineering-baseline.md` pointer preferences already name) with measured tip values; mark older Stage 14 numbers historical. |
| **Acceptance** | One documented current tip SHA-256 + commit; older figures labeled historical; no open claim that live Pages is still `5ef5be46…`. |

*Note:* Deploy integrity itself is **currently healthy** (Pages == tip). The defect is **documentation provenance**, not a broken remirror on this fetch.

#### PEA-P0-04 — `criticalGzip` WARN with thin headroom

| | |
| --- | --- |
| **Severity** | P0 (budget risk) |
| **Evidence** | This pass: `criticalGzip` **239.3 KiB** / target **250** / warn **220** / cap **1024** → status **WARN** (~10.7 KiB under target). Caps in `source/budget-caps.mjs` unchanged. |
| **Impact** | Parallel FX lanes (storm, foliage, cabin polish) can cross 250 without a written justification; foundation work then competes with emergency size cuts. |
| **Solution** | Treat critical headroom as a release gate: defer true post-boot work (`astro-data` + GPU upload together; stop “deferred” chunks that `eval` during boot); no cap raise without founder record. |
| **Acceptance** | Written budget plan tied to measured KiB; WARN→OK path or explicit founder over-target note before shipping large FX. |

#### PEA-P0-05 — Agent quality rule still states obsolete critical ≤200 KB

| | |
| --- | --- |
| **Severity** | P0 (policy drift) |
| **Evidence** | `.cursor/rules/04-quality-gates.mdc` says “critical ≤200 KB”. Active policy is warn 220 / target 250 / ceiling 1024 (`budget-caps.mjs`, `WINDWARD_SIZE_BUDGET.md`). |
| **Impact** | Agents may fight legitimate growth under 250 or mis-report budget failures. |
| **Solution** | Align the rule text to the three-tier policy (warn/target/ceiling). |
| **Acceptance** | Cursor quality-gate rule matches `budget-caps.mjs` literals. |

*Status in this PR:* tiny fix applied.

---

### P1 — orchestration, lifecycle, verification depth

#### PEA-P1-01 — Monolithic `app.js` still owns boot + frame

| | |
| --- | --- |
| **Severity** | P1 |
| **Evidence** | `source/app.js` **4424** LOC; still packs boot, placement, camera, pass list, device-loss, UI. Prior Stage 12 moved meshes (`world-gen.js`) and voice (`audio.js`); TD-01 still open. |
| **Impact** | High merge conflict rate; hard to review lifecycle vs graphics; blocks safe parallel modernization. |
| **Solution** | Staged extractions with hash/CPU locks (camera/lifecycle, pass graph, placement) — **no** wholesale rewrite; one seam per PR. |
| **Acceptance** | Measured split: byte/behavior locks green; `app.js` LOC and responsibility list shrink without render-graph vanity. |

#### PEA-P1-02 — Deferred chunks evaluated during boot

| | |
| --- | --- |
| **Severity** | P1 |
| **Evidence** | `app.js` eagerly `eval`s `ww-deferred-places` near top-level (~L405). `ww-deferred-stream` evals during load (~L2643–2647) with comment “eval during load like deep-sea”. Cabin/wreck/deep-sea also path-eval. Budget treats them as non-critical gzip while CPU still pays boot cost. |
| **Impact** | Size metric can look healthier than startup cost; conflicts with honest post-Enter deferral goals (TD-05). |
| **Solution** | Align delivery with first use (Enter / underwater / stream enable); keep criticalGzip honest. |
| **Acceptance** | Trace which chunks run before `playing:true`; only true post-boot work stays deferred; health/perf notes updated with measured boot deltas (no invented ms). |

#### PEA-P1-03 — Real-GPU performance matrix still missing

| | |
| --- | --- |
| **Severity** | P1 |
| **Evidence** | Roadmap Top-1 leverage item; SwiftShader `?perf` drain historically **timeout** / pass ms **unresolved**. No M1 Pro / discrete matrix recorded on tip `40b6cbf`. |
| **Impact** | Cannot prioritize FFT vs FLIP vs clouds vs vegetation with evidence; risks optimizing the wrong pass. |
| **Solution** | Jordan (or designated GPU host) runs `perf-bench.mjs --mode perf` presets; stamp shore + sky bake; publish immutable evidence record. |
| **Acceptance** | Per-preset pass map with non-null GPU ms on physical GPU; SwiftShader labeled software-only. |

#### PEA-P1-04 — Device-loss recovery exists but is reload-only

| | |
| --- | --- |
| **Severity** | P1 |
| **Evidence** | `app.js` `onDeviceLost` stops RAF, caps attempts via `sessionStorage` (`wwgln`), `location.replace` for unexpected loss; `destroyed` does not auto-recover. `wgsl-gate.mjs` smokes the hook. No in-process resource rebuild. |
| **Impact** | Acceptable for a showcase reload path; weak for long sessions / adapter resets without full navigation. |
| **Solution** | Keep reload path; document contract; later optional in-process recreate behind feature flag with gate coverage. |
| **Acceptance** | Written lifecycle contract + gate asserting attempt cap and no double-recover; no claim of seamless in-process restore until implemented and tested. |

#### PEA-P1-05 — Open FX PRs stale or unverified on tip

| | |
| --- | --- |
| **Severity** | P1 |
| **Evidence** | Foliage haze **#152** base `300dbe7` (behind tip). Storm volume **#157** base `40b6cbf` (current) but no discrete-GPU eye-check / no after still (SwiftShader present hang). Several older ocean PRs (#114, #106, #104, #101, #63, #55, #54, #111) remain open on ancient bases. |
| **Impact** | Dual concurrent rewrites risk; reviewer fatigue; accidental merge of obsolete shore work. |
| **Solution** | Keep storm + foliage as exclusive lanes; close or rebase-or-retire stale ocean PRs; no merge without tip rebase + gates + Jordan GPU when visual. |
| **Acceptance** | Active lane list ≤ agreed set; stale PRs closed or explicitly parked with base SHA noted. |

#### PEA-P1-06 — Health/testing docs out of sync with 23/23 gate

| | |
| --- | --- |
| **Severity** | P1 |
| **Evidence** | Tip `health-gate` **23/23**. `WINDWARD_TESTING.md` still says 21/21 (and Stage 14 section 20/20). `DEVELOPMENT_STANDARDS.md` still says “9-check”. |
| **Impact** | Operators under-run checks; false confidence when citing old counts. |
| **Solution** | Update command matrix + latest-run section to tip measurements only. |
| **Acceptance** | Docs list current check set; historical counts labeled. |

---

### P2 — performance, build, DX

#### PEA-P2-01 — Product npm scripts missing

| | |
| --- | --- |
| **Severity** | P2 |
| **Evidence** | `package.json` scripts are company/AEI-centric; no `build` / `health` / `wgsl` aliases (only `security:gate`). |
| **Impact** | Slow onboarding; agents invent command variants. |
| **Solution** | Add thin npm script aliases to existing node entrypoints. |
| **Acceptance** | `npm run build|health|wgsl|budget` documented and exit codes match direct node invokes. |

#### PEA-P2-02 — Boot pipeline / planting cost unmeasured on real GPU

| | |
| --- | --- |
| **Severity** | P2 |
| **Evidence** | TD-02/TD-07/TD-12: SwiftShader ready ~5.2–5.4 s after first-use deferrals; terrain/water/sky exclusive compiles previously ~1.3–1.5 s each on software. Tip not re-benched here. |
| **Impact** | Enter latency regressions hard to catch. |
| **Solution** | After PEA-P1-03, trim compile/planting with measurements only. |
| **Acceptance** | Before/after ready ms on same GPU preset; opening picture preserved. |

#### PEA-P2-03 — Custom `packCode()` vs AST minify tradeoff

| | |
| --- | --- |
| **Severity** | P2 |
| **Evidence** | Zero-dep stripper keeps identifiers; docs estimate (not measured this pass) ~25–35 KiB gzip recoverable. |
| **Impact** | Optional headroom if deferrals insufficient; stack traces suffer if adopted blindly. |
| **Solution** | Measure on tip before adopting; prefer honest deferral first. |
| **Acceptance** | Measured delta table or explicit reject with date. |

#### PEA-P2-04 — Duplicate budget work in CI

| | |
| --- | --- |
| **Severity** | P2 |
| **Evidence** | `budget-gate.yml` runs `budget-gate.mjs` then `health-gate.mjs` (which re-runs budget/security). TD-10. |
| **Impact** | Extra CI minutes only. |
| **Solution** | Single entry (`health-gate`) or document intentional double-lock. |
| **Acceptance** | Workflow YAML matches written intent; no silent skip of security. |

---

### P3 — docs taxonomy & long-horizon

#### PEA-P3-01 — Split brain: root `WINDWARD_*.md` vs `docs/` vs preferences path

| | |
| --- | --- |
| **Severity** | P3 |
| **Evidence** | Preferences name `docs/windward-engineering-baseline.md` (absent). Canonical set lives at repo root. `docs/` mostly updates + this audit. |
| **Impact** | Agents look in the wrong place. |
| **Solution** | Either add the baseline stub that points to root canons + tip SHA, or update preferences in a later coordinator pass. |
| **Acceptance** | One obvious “start here” path resolves to current tip facts. |

#### PEA-P3-02 — AEI not yet operational

| | |
| --- | --- |
| **Severity** | P3 (governance) |
| **Evidence** | `AEI/CHARTER.md`: architecture approved, implementation not verified; First Acceptance Milestone pending. |
| **Impact** | No independent evidence ledger for “verified improvement” at scale. |
| **Solution** | Continue AEI foundation sequence without dashboard-before-evidence. |
| **Acceptance** | First Acceptance Milestone evidence preserved per charter. |

#### PEA-P3-03 — No dual full rewrites

| | |
| --- | --- |
| **Severity** | P3 (standing constraint) |
| **Evidence** | Directive + preferences: Cursor small verified stages; Grok High adversarial review; preserve standalone HTML. |
| **Impact** | Parallel “new engine” attempts would destroy reviewability. |
| **Solution** | Enforce single-lane ownership in roadmap IDs below. |
| **Acceptance** | Roadmap shows exclusive owners; conflicts escalated before code. |

---

## 3. Environmental accuracy status (parallel lanes)

| Lane | State on / vs tip `40b6cbf` | Verified? |
| --- | --- | --- |
| **Ocean / water LOD** | Landed on `main` (`40b6cbf`). Hysteresis + soft fades vs hard pops (shore/shaders/app). Open-sea η path reported untouched by that lane. | Gates (build, optics, WGSL load on that lane). **No discrete-GPU eye-check.** |
| **Overlook cabin** | On `main` (shell → furnished → bright open doorway; curtains/door removed per Jordan). Deferred `overlook-cabin.js`. | Build/health/WGSL on cabin lanes. **No Mac visual sign-off.** |
| **Thunderstorm volume (#157)** | Open PR `cursor/thunderstorm-volume-21ae` @ `bceaaa5`, base `40b6cbf`. Thicker storm mass + volumetric `boltAt` scatter claimed in code. | Build/WGSL/sky-check on that branch. SwiftShader after-still failed. **Unverified on real GPU.** Separate lane — do not merge into this audit PR. |
| **Foliage haze (#152)** | Open PR `cursor/foliage-haze-p0-9c3d` @ `bb2682a`, base **`300dbe7` (stale)**. Hash stipple → geometric cutout. | Health 23/23 + WGSL on that branch; SwiftShader before/after stills exist. **Needs rebase to tip + Mac eye-check.** Blocks new veg complexity until addressed (preferences). |

**Simulation-quality upgrade** continues in those lanes; this audit prioritizes engineering foundation when FX and maturity compete.

---

## 4. What this pass deliberately did not do

- No wholesale `app.js` / shader rewrite.
- No merge, no Pages publish.
- No storm (#157) or foliage (#152) code in this branch.
- No invented FPS, GPU ms, or visual “fixed” claims.
- No AEI First Acceptance declaration.

---

## 5. Recommended sequence (see also `docs/ENGINEERING_ROADMAP.md`)

1. Land this audit + CI Node/policy nits.
2. **P0:** WGSL CI job; refresh tip/Pages provenance docs; budget headroom plan.
3. **P1:** Real-GPU matrix; deferral honesty; `app.js` seam #1; retire/rebase stale PRs; foliage rebase; storm GPU review.
4. **P2–P3:** npm aliases, CI dedupe, baseline stub, AEI milestone — without dual rewrites.
