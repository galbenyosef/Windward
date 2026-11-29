# Quality gates

Policy: [`AEI/CHARTER.md`](../../AEI/CHARTER.md) — implementers do not self-approve; verifiers re-run these checks.

1. `node source/wgsl-gate.mjs` — static + WebGPU compile + smoke, plus device-loss recovery and the thermal-bench hook. Run it when shaders or the GPU boot path change.
2. `node source/build.mjs` — pack `index.html` (runs budget gate unless `--no-gate` / `--dev`).
3. `node source/budget-gate.mjs` — showcase gzip ≤400 KB, brotli ≤350 KB, critical ≤200 KB gzip. Ceilings owned by AEI Continuous; agents must not raise them.
4. Browser load to Enter with no pipeline/bind-group errors when code changed.
5. Label unverified work; never invent pass results.
6. Significant “improvement” claims need baseline + after measurement under `AEI/evidence/`.
