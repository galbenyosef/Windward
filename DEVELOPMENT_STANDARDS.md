# Windward development standards

Engineering governance: [AEI/CHARTER.md](AEI/CHARTER.md) (evidence, independent verification, model independence, versioned contracts). Size budgets and methodology: [AEI/BUDGETS.md](AEI/BUDGETS.md). This file is the **product load/WGSL hard gate** AEI verification must execute when product code changes. Operating documents: [OPERATIONS/](OPERATIONS/).

Hard rule: **application load + WebGPU shader/pipeline success are non-negotiable.** A JS build alone never marks work done. Ocean / underwater feature work stays frozen until a verified baseline and this gate are green.

## Before every WGSL (or shader-adjacent) ship

1. Edit source.
2. Run `node source/wgsl-gate.mjs` (static reserved-id / `?:` scan + WebGPU `createShaderModule` + `getCompilationInfo` on every assembled module + smoke load + device-loss recovery and thermal-hook smoke).
3. JS build via `node source/build.mjs` (the gate runs build when needed).
4. Browser load must reach Enter with no reserved-keyword, invalid-character, or pipeline/bind-group errors.
5. Smoke ocean + underwater when those systems are in the baseline.
6. Only then push Origin and GitHub Pages.

## Ban list inside WGSL

- JS ternary `?:` inside shader template strings
- Reserved identifiers as user names (`filter`, `active`, … — full WGSL reserved list)
- Invalid Unicode / bad template escapes
- Type-incompatible `select`
- Bind-group / pipeline layouts that omit resources an entry point uses

JS `.filter()`, Web Audio `filter` nodes, and WebGPU sampler/texture filtering APIs are not WGSL identifiers — leave them alone.

## Temporary load restores

Disabling a feature (e.g. grass shadows) to restore Pages is allowed only as a hotfix, must be called out in the commit, and must be restored under the gate afterward.

## Commands

```bash
node source/build.mjs          # pack index.html + per-module breakdown + 3-tier budget gate + security gate (~2.9s)
node source/health-gate.mjs    # 9-check repo health gate: syntax, manifest, HTML, determinism, budget, WGSL static, unit checks (~2.5s)
node source/budget-gate.mjs    # 3-tier size policy (warn 220/350/305, target 250/400/350, cap 1024 KiB), then security gate
node source/security-gate.mjs  # shipped-page network, crypto API, secrets, dependency inventory; writes dist hashes (not a signature)
node source/wgsl-gate.mjs      # static + WebGPU compile + smoke load + thermal + device-loss recovery (required for WGSL/runtime ships)
node source/wgsl-gate.mjs --static-only   # reserved-id / ?: scan only across ALL_JS_FILES
node source/perf-bench.mjs --presets low,med,high --frames 20 --save  # multi-preset headless benchmark (use --mode perf on real GPUs)
```

Canonical engineering docs: `WINDWARD_VISION.md`, `WINDWARD_ARCHITECTURE.md`, `WINDWARD_ROADMAP.md`, `WINDWARD_PERFORMANCE.md`, `WINDWARD_BENCHMARKS.md`, `WINDWARD_SIZE_BUDGET.md`, `WINDWARD_TESTING.md`, `WINDWARD_TECHNICAL_DEBT.md`, `WINDWARD_CHANGELOG.md`, `WINDWARD_RECURSIVE_IMPROVEMENT.md`. Security posture: `WINDWARD_SECURITY.md`.

`node source/budget-gate.mjs --json` and `--skip-security` skip the security gate. Pre-commit: `.githooks/pre-commit` runs the static WGSL scan and the budget gate (and, through that, the security gate); enable with `git config core.hooksPath .githooks`.
