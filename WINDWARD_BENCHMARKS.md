# Windward Benchmarks

## 1. Benchmark Harness (`source/perf-bench.mjs`)

`source/perf-bench.mjs` is a zero-dependency Node 22 benchmark harness (native `http` + native `WebSocket` speaking Chrome DevTools Protocol directly) that launches an isolated headless Chrome instance per quality preset (`low`, `med`, `high`) serving the built standalone `index.html`.

### What It Measures (Zero Shipped App Overhead)
Before page scripts execute, `perf-bench.mjs` injects a CDP `Page.addScriptToEvaluateOnNewDocument` hook wrapping `GPUAdapter`, `GPUDevice`, `GPUCommandEncoder`, `GPURenderPassEncoder`, `GPUComputePassEncoder`, and `GPUQueue`. Because instrumentation lives exclusively in the harness, `index.html` carries zero benchmark overhead.

Collected metrics per preset:
- **Build & payload:** SHA-256 hash, raw/gzip/brotli `index.html`, `criticalGzip`, deferred chunk count & bytes.
- **Startup milestones (`window.__perf`):** `t0`, `device`, `kick`, `heights`, `planting`, `buffers`, `ocean`, `shore`, `pipelines`, `frame1`, `ready`.
- **CPU & submit timing:** Post-warmup `GPUQueue.submit` intervals (`avg`, `min`, `p50`, `p95`, `p99`, `max`), per-frame CPU encode time (`cpuFrameLastMs`), and CPU cull time (`cpuCullLastMs`).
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
```

---

## 2. Critical Technical Note: `--mode headless-read` vs `--mode perf`

During Stage 2 benchmark bring-up, we uncovered two headless Chrome + SwiftShader behaviors in `source/app.js` that every benchmark consumer must understand:

1. **Why `?perf` hangs on headless SwiftShader:** In `source/app.js:5518`, `?perf` gates `scheduleFrame()` behind `device.queue.onSubmittedWorkDone()`. Under headless Chrome + SwiftShader (`--disable-gpu --use-angle=swiftshader`), `onSubmittedWorkDone()` stalls indefinitely on frame 1 after pipeline compilation.
2. **Why normal swapchain mode fails after frame 3 on headless Chrome:** Without `?read` (offscreen render target), headless Chrome has no live compositor swapchain, causing WebGPU to destroy the device (`Device was destroyed`) after ~3 frames.
3. **Why `--mode headless-read` (`?read&rf=9999&q=<preset>&dyn=0`) works cleanly:** It renders offscreen continuously at full steady-state pipeline depth for 28–34+ frames with zero console/GPU errors, accurately measuring startup, CPU encode, draw/pass/dispatch counts, GPU resource allocations, heap, and network hygiene.
4. **What `--mode headless-read` does NOT measure:** Real-GPU fragment/compute execution time (`gpuTimestampMs` resolves to `0` on SwiftShader despite the adapter advertising `timestamp-query`). Real-GPU frame timing **must** be measured with `--mode perf` on physical GPU hardware.

---

## 3. Baseline Run — 2026-12-04 (Headless Chrome + SwiftShader `[SOFTWARE]`)

- **Build:** `sha256:c9f5338ef236` (`719.1 KiB` raw / `255.1 KiB` gzip / `214.5 KiB` brotli / `226.5 KiB` criticalGzip; rebased on `origin/main` `a22f6ae5`)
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
| `node source/health-gate.mjs` (9/9 checks incl. 2× repro build) | 31.2 s | 2.5 s | **12.5×** |

---

## 4. Real-GPU Benchmark Matrix (Pending Hardware Execution)

No physical GPU is attached to this cloud VM. Future real-GPU runs should record results in this table using `--mode perf`:

| Hardware Tier | Device / Browser | Preset | GPU Frame (ms) | CPU Encode (ms) | FPS Avg / p99 | Ready (ms) | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Discrete Desktop | *Pending* | `high` | *Unmeasured* | *Unmeasured* | *Unmeasured* | *Unmeasured* | Run `--mode perf --presets low,med,high --frames 60` |
| Apple Silicon (Unified) | *Pending* | `high` / `med` | *Unmeasured* | *Unmeasured* | *Unmeasured* | *Unmeasured* | Check Safari & Chrome WebGPU |
| Integrated Laptop GPU | *Pending* | `med` / `low` | *Unmeasured* | *Unmeasured* | *Unmeasured* | *Unmeasured* | Validate dynamic resolution & thermal hook |
