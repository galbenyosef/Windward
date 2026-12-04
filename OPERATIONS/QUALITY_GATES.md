# Quality gates

Product load and shader rules in full: [DEVELOPMENT_STANDARDS.md](../DEVELOPMENT_STANDARDS.md). These are the checks that decide whether work can land.

## Chrome load and WebGPU

Shader and pipeline success means `node source/wgsl-gate.mjs` reports **STATIC OK** and **LOAD OK** with `playing: true`. A JavaScript build by itself is not done.

## Size

`criticalGzip` stays under 200 KiB. `node source/budget-gate.mjs` fails the build when critical gzip exceeds the 200 KiB ceiling in `source/budget-caps.mjs`.

## Security

`node source/security-gate.mjs` checks the shipped page and the dependency inventory. `node source/budget-gate.mjs` runs it after the size checks. It does not change `index.html`. Details: [WINDWARD_SECURITY.md](../WINDWARD_SECURITY.md).

## Rebuild

Rebuild the page with `node source/build.mjs`. Never hand-edit `index.html`.

## Visual accept

A visual accept comes only from real-GPU frames on Jordan's MacBook Pro (Apple M1 Pro). SwiftShader stills are not acceptance.
