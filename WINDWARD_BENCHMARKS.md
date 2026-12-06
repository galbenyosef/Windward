# Windward Benchmarks

## 1. Benchmark Harness (`source/perf-bench.mjs`)

`source/perf-bench.mjs` is a zero-dependency Node 22 benchmark harness (native `http` + native `WebSocket` speaking Chrome DevTools Protocol directly) that launches an isolated headless Chrome instance per quality preset (`low`, `med`, `high`) serving the built standalone `index.html`.

### What It Measures (Zero Shipped App Overhead)
Before page scripts execute, `perf-bench.mjs` injects a CDP `Page.addScriptToEvaluateOnNewDocument` hook wrapping `GPUAdapter`, `GPUDevice`, `GPUCommandEncoder`, `GPURenderPassEncoder`, `GPUComputePassEncoder`, and `GPUQueue`. Draw, pass, and resource counters live in the harness, not in the page. The page itself records boot-pipeline milliseconds and per-frame sim/encode splits on `window.__perf` (a few `performance.now()` calls).

Collected metrics per preset:
- **Build & payload:** SHA-256 hash, raw/gzip/brotli `index.html`, `criticalGzip`, deferred chunk count & bytes.
- **Startup milestones (`window.__perf`):** `t0`, `device`, `kick`, `heights`, `planting`, `buffers`, `ocean`, `shore`, `pipelines`, `frame1`, `ready`.
- **CPU & submit timing:** Post-warmup `GPUQueue.submit` intervals (`avg`, `min`, `p50`, `p95`, `p99`, `max`), per-frame CPU time (`cpuFrameLastMs`), sim (`cpuSimLastMs`), command encode (`cpuEncodeLastMs`), and cull (`cpuCullLastMs`).
- **Boot pipelines:** `window.__perf.pipeBoot` is each first-frame pipeline's milliseconds from its own start. In parallel mode that includes queue wait. `--pipes serial` (`?pipes=serial`) compiles one at a time so the number is that pipeline's wait. Serial boot is slower and is not the shipped path.
- **Per-frame GPU work (averaged + min..max across sampled window):** `draws`, `drawIndexed`, `drawNonIndexed`, `renderPasses`, `computePasses`, `dispatches`.
- **GPU resource inventory:** Created `buffers` (count + total bytes), `textures`, `renderPipelines`, `computePipelines`, `shaderModules`, `bindGroups`, and `window.__fluidStats`.
- **Memory & hygiene:** `performance.memory` JS heap (`usedMB` / `totalMB`), external network request audit (fails if `> 0`), console/GPU error audit (fails if `> 0`), and subsystem init flags (`fishLife`, `stream`, `astro`, `bench`, `deviceLostHook`).

### Usage

```bash
# Default headless SwiftShader benchmark across all 3 presets, saving source/.perf-bench-last.json
node source/perf-bench.mjs --presets low,med,high --frames 20 --save

# Machine-readable JSON output for CI or diffing
node source/perf-bench.mjs --presets med --frames 20 --json

# Real-GPU hardware mode (uses ?perf which awaits GPU queue drain + WebGPU timestamp queries)
node source/perf-bench.mjs --mode perf --presets low,med,high --frames 60 --save

# Exclusive shader-compile times on one preset (slower boot; measurement only)
node source/perf-bench.mjs --presets high --frames 12 --pipes serial --save
```

---

## 2. Critical Technical Note: `--mode headless-read` vs `--mode perf`

During Stage 2 benchmark bring-up, we uncovered two headless Chrome + SwiftShader behaviors in `source/app.js` that every benchmark consumer must understand:

1. **`?perf` no longer waits forever.** It still calls `onSubmittedWorkDone()`, then `wwPerfWait` with a **750 ms** cap. A miss stores `timeout` and wait **0**. On SwiftShader `low`, build `310f13acff1a89e3`, **14** frames completed, drain **timeout**, pass queries **unresolved**. The submit interval sat on **752 ms**. That is the cap, not a frame time and not a GPU time. `--mode headless-read` does not take this path.
2. **Why normal swapchain mode fails after frame 3 on headless Chrome:** Without `?read` (offscreen render target), headless Chrome has no live compositor swapchain, causing WebGPU to destroy the device (`Device was destroyed`) after ~3 frames.
3. **Why `--mode headless-read` (`?read&rf=9999&q=<preset>&dyn=0`) works cleanly:** It renders offscreen continuously at full steady-state pipeline depth for 28–34+ frames with zero console/GPU errors, accurately measuring startup, CPU encode, draw/pass/dispatch counts, GPU resource allocations, heap, and network hygiene.
4. **What `--mode headless-read` does NOT measure:** Real-GPU fragment/compute execution time (`gpuTimestampMs` resolves to `0` on SwiftShader despite the adapter advertising `timestamp-query`). Real-GPU frame timing **must** be measured with `--mode perf` on physical GPU hardware.

---

## 3. Paired run — deferred pipelines, 2026-12-04 (Headless Chrome + SwiftShader `[SOFTWARE]`)

- **Command:** `node source/perf-bench.mjs --presets low,med,high --frames 20 --mode headless-read`
- **Before:** build on `9ca8f0a5`, page SHA-256 `c9f5338ef2368d74234fee44acbb3db5b206ba41c7fbcddc3253bf33844c3cb5`
- **After:** build `ca5bcc223bc639c1`, page SHA-256 `a0e25762254bddc3d8afbf8d8b6624863501728e8945ad54d4d8bd10f861e687`. The committed page (`5ac26b7e5ae0fc8724ffd6dee6739ec549422fdb3b20cb1bd94eb7dd6ff5fceb`) only adds a lost-device log filter. The WGSL gate recovery load on that page reached ready in 5,221 ms.
- **Renderer:** `google / swiftshader [SOFTWARE]`. Not a discrete GPU and not a visual check.
- **Result:** **PASS** both times (3/3 presets, 0 external requests, 0 console errors, 5/5 subsystems)

| Preset | Ready before → after (ms) | Pipelines mark (ms) | Render pipelines | Draws avg (min..max) |
| --- | ---: | ---: | ---: | --- |
| `low` | 8,079 → 5,333 | 8,048 → 5,300 | 31 → 23 | 286.8 (201..293) → 283.8 (198..290) |
| `med` | 7,605 → 5,299 | 7,570 → 5,263 | 31 → 23 | 369.5 (369..371) → 365.8 (364..371) |
| `high` | 7,894 → 5,386 | 7,845 → 5,343 | 31 → 25 | 429.3 (428..431) → 410.7 (322..422) |

Compute pipelines stayed 21. Render passes stayed 11.5 (11..13). Dispatches stayed 29 / 31 / 33. On `high`, the sample window still overlaps deferred compiles (draw min 322).

## 3b. Stage 13 page — 2026-12-04 (Headless Chrome + SwiftShader `[SOFTWARE]`)

- **Command:** `node source/perf-bench.mjs --presets low,med,high --frames 20 --mode headless-read`
- **Page:** Origin `1cee349`, build id `289bbfdc4d949306`, SHA-256 `5ef5be46f1f68f8256529aef357d4ab793d156ff3455f4282c9aef495fdc6a4e`, `732.9 KiB` raw / `260.0 KiB` gzip / `218.6 KiB` brotli / `231.4 KiB` criticalGzip
- **Renderer:** `google / swiftshader [SOFTWARE]`. Not a discrete GPU and not a visual check. `?dyn=0`.
- **Result:** **PASS** (3/3, 21.9 s, 0 external requests, 0 console errors, 5/5 subsystems). GPU timestamp unresolved.

| Preset | Ready (ms) | CPU avg / p95 (ms) | Draws avg (min..max) | Render pipes | Passes | Dispatches |
| --- | ---: | ---: | --- | ---: | --- | ---: |
| `low` | 5,209 | 0.96 / 1.6 | 304.3 (303..308) | 23 | 11.5 (11..13) | 29 |
| `med` | 5,286 | 1.48 / 3.4 | 379.8 (379..384) | 23 | 11.5 (11..13) | 31 |
| `high` | 5,584 | 0.99 / 1.7 | 398.1 (396..404) | 24 | 11.5 (11..13) | 33 |

Not paired with section 3. Do not subtract these ready times from section 3 and call the difference a speedup.

## 4. Earlier baseline — 2026-12-04 (Headless Chrome + SwiftShader `[SOFTWARE]`)

- **Build id:** `c9f5338ef236` (FNV-1a, not SHA-256). `719.1 KiB` raw / `255.1 KiB` gzip / `214.5 KiB` brotli / `226.5 KiB` criticalGzip; rebased on `origin/main` `a22f6ae5`. This is not the current page.
- **Command:** `node source/perf-bench.mjs --presets low,med,high --frames 20 --save`
- **Renderer:** `google / swiftshader [SOFTWARE]`, Linux 6.12 VM
- **Result:** **PASS** (3/3 presets, `0` external network requests, `0` console/GPU errors, `5/5` subsystems initialized)

| Preset | Viewport | Ready (ms) | CPU Avg / p95 (ms) | Submit Interval p50 / p95 (ms) | Draws Avg (min..max) | Render Passes | Compute Dispatches | GPU Buffers | JS Heap (MB) |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: | --- | ---: |
| `low` | 921×518 | 9,913 | 1.63 / 4.8 | 16.8 / 20.3 | 286.8 (201..293) | 11.5 (11..13) | 29 | 134 (47.2 MB) | 123.1 / 186.1 |
| `med` | 1152×648 | 9,667 | 1.65 / 3.8 | 15.8 / 22.8 | 369.5 (369..371) | 11.5 (11..13) | 31 | 138 (50.7 MB) | 140.5 / 192.2 |
| `high` | 1280×720 | 10,366 | 2.31 / 4.5 | 17.1 / 21.0 | 429.1 (428..431) | 11.5 (11..13) | 33 | 139 (57.2 MB) | 154.8 / 204.6 |

### Build & Gate Tooling Benchmarks (Same VM, Measured Before/After Cycle E Fix)

| Command | Before (`packCode` O(N²) bug) | After (Array-buffered `packCode`) | Speedup |
| --- | ---: | ---: | ---: |
| `buildPage({ skipCompression: true })` | 14,132 ms | ~150 ms | **~94×** |
| `node source/build.mjs` (full build + brotli q11 + budget-gate) | 17.2 s | 2.9 s | **5.9×** |
| `node source/health-gate.mjs` (then 9/9, including 2× repro) | 31.2 s | 2.5 s | **12.5×** |

The health gate is now 20 checks. On this VM that run took **4.2 s**. The 2.5 s figure is the 9-check measurement, not the current one.

---

## 5. Real-GPU Benchmark Matrix (Pending Hardware Execution)

No physical GPU is attached to this cloud VM. Future real-GPU runs should record results in this table using `--mode perf`:

| Hardware Tier | Device / Browser | Preset | GPU Frame (ms) | CPU Encode (ms) | FPS Avg / p99 | Ready (ms) | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Discrete Desktop | *Pending* | `high` | *Unmeasured* | *Unmeasured* | *Unmeasured* | *Unmeasured* | Run `--mode perf --presets low,med,high --frames 60` |
| Apple Silicon (Unified) | *Pending* | `high` / `med` | *Unmeasured* | *Unmeasured* | *Unmeasured* | *Unmeasured* | Check Safari & Chrome WebGPU |
| Integrated Laptop GPU | *Pending* | `med` / `low` | *Unmeasured* | *Unmeasured* | *Unmeasured* | *Unmeasured* | Validate dynamic resolution & thermal hook |
