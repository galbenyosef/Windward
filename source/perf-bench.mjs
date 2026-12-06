#!/usr/bin/env node
/**
 * Windward reproducible performance & resource benchmark.
 *
 * Launches an isolated headless Chrome instance per quality preset against a local
 * loopback server serving index.html, and records:
 *   - Build size & compression summary + SHA-256
 *   - Exact renderer / adapter label (explicitly flags SwiftShader software rendering)
 *   - Network audit (asserts zero unintended external runtime requests)
 *   - Startup phase timings (device, heights, planting, ocean, shore, pipelines, frame1, ready)
 *   - Steady-state frame telemetry (avg/p50/p95/p99/max frame ms, CPU ms, CPU cull ms, GPU ms or unavailable)
 *   - Per-frame draw calls, render passes, compute dispatches, WebGPU resource counts
 *   - Core & deferred subsystem initialization verification
 *
 * Modes:
 *   --mode headless-read  (default) Uses ?read&rf=9999&q=<preset>&dyn=0 so headless SwiftShader
 *                         avoids swapchain destroy AND avoids the onSubmittedWorkDone() hang.
 *                         Measures real startup, CPU frame/cull cost, draw/pass/resource counts,
 *                         and rAF submission cadence (explicitly NOT real-GPU render timing).
 *   --mode perf           Uses ?perf&q=<preset>&dyn=0 for real-GPU hardware runs where
 *                         onSubmittedWorkDone() and timestamp-query work natively.
 *
 * Zero external npm dependencies (uses Node 22 built-in http + WebSocket).
 * Usage: node source/perf-bench.mjs [--presets low,med,high] [--frames 20] [--mode headless-read|perf] [--json] [--save]
 */
import { readFileSync, writeFileSync, existsSync, rmSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import http from 'http';
import { measureHtml } from './budget-gate.mjs';
import { contentFingerprint } from './build.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const wantJson = args.includes('--json');
const saveOut = args.includes('--save');
const presetsArg = args.find((a, i, arr) => arr[i - 1] === '--presets') || 'low,med,high';
const PRESETS = presetsArg.split(',').map((s) => s.trim()).filter(Boolean);
const SAMPLE_FRAMES = Math.max(8, parseInt(args.find((a, i, arr) => arr[i - 1] === '--frames') || '20', 10) || 20);
const MODE = args.find((a, i, arr) => arr[i - 1] === '--mode') || 'headless-read';
const PIPES = args.find((a, i, arr) => arr[i - 1] === '--pipes') || 'parallel';
const WARMUP_FRAMES = 6;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return +sorted[idx].toFixed(2);
}

function summarize(arr) {
  if (!arr.length) return null;
  const sorted = [...arr].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  return {
    n: sorted.length,
    avg: +(sum / sorted.length).toFixed(2),
    min: +sorted[0].toFixed(2),
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    max: +sorted[sorted.length - 1].toFixed(2),
  };
}

function getJSON(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let d = '';
      res.on('data', (c) => { d += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(d)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

function startStaticServer() {
  const indexPath = join(root, 'index.html');
  const indexBuf = readFileSync(indexPath);
  const srv = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(indexBuf);
      return;
    }
    if (urlPath === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }
    res.writeHead(404);
    res.end('not found');
  });
  return new Promise((resolve, reject) => {
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      resolve({ server: srv, port: srv.address().port });
    });
  });
}

async function withChrome(debugPort, fn) {
  const profile = `/tmp/ww-perf-chrome-${process.pid}-${debugPort}-${Date.now()}`;
  const chrome = spawn(
    'google-chrome',
    [
      '--headless=new',
      '--disable-gpu',
      '--enable-unsafe-webgpu',
      '--use-angle=swiftshader',
      '--window-size=1280,720',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  let ver = null;
  for (let i = 0; i < 50; i++) {
    try {
      ver = await getJSON(`http://127.0.0.1:${debugPort}/json/version`);
      break;
    } catch {
      await sleep(200);
    }
  }
  if (!ver) {
    chrome.kill('SIGKILL');
    throw new Error('Headless Chrome did not expose DevTools endpoint');
  }
  try {
    return await fn(ver);
  } finally {
    chrome.kill('SIGKILL');
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

// Injected BEFORE page scripts run (benchmark-only; zero shipped overhead).
const INSTRUMENTATION_SCRIPT = `(() => {
  const stats = {
    resources: { buffers: 0, bufferBytes: 0, textures: 0, renderPipelines: 0, computePipelines: 0, shaderModules: 0, bindGroups: 0 },
    frame: { draws: 0, drawIndexed: 0, renderPasses: 0, computePasses: 0, dispatches: 0 },
    frameSamples: [],
    lastFrame: null,
    submitDeltas: [],
    cpuLast: [],
    cullLast: [],
    simLast: [],
    encodeLast: [],
    adapterInfo: null,
    hasTimestampQuery: false
  };
  window.__wwBenchStats = stats;

  const wrap = (proto, key, fn) => {
    if (!proto || typeof proto[key] !== 'function') return;
    const orig = proto[key];
    proto[key] = function (...a) { return fn.call(this, orig, a); };
  };

  if (typeof GPUAdapter !== 'undefined') {
    wrap(GPUAdapter.prototype, 'requestDevice', function (orig, a) {
      try {
        stats.hasTimestampQuery = !!(this.features && this.features.has('timestamp-query'));
        const info = this.info || null;
        if (info) {
          stats.adapterInfo = {
            vendor: info.vendor || '',
            architecture: info.architecture || '',
            device: info.device || '',
            description: info.description || '',
            isFallbackAdapter: !!this.isFallbackAdapter
          };
        }
      } catch {}
      return orig.apply(this, a);
    });
  }
  if (typeof GPUDevice !== 'undefined') {
    wrap(GPUDevice.prototype, 'createBuffer', function (orig, a) {
      stats.resources.buffers++;
      if (a[0] && a[0].size) stats.resources.bufferBytes += a[0].size;
      return orig.apply(this, a);
    });
    wrap(GPUDevice.prototype, 'createTexture', function (orig, a) {
      stats.resources.textures++;
      return orig.apply(this, a);
    });
    wrap(GPUDevice.prototype, 'createRenderPipeline', function (orig, a) {
      stats.resources.renderPipelines++;
      return orig.apply(this, a);
    });
    wrap(GPUDevice.prototype, 'createRenderPipelineAsync', function (orig, a) {
      stats.resources.renderPipelines++;
      return orig.apply(this, a);
    });
    wrap(GPUDevice.prototype, 'createComputePipeline', function (orig, a) {
      stats.resources.computePipelines++;
      return orig.apply(this, a);
    });
    wrap(GPUDevice.prototype, 'createComputePipelineAsync', function (orig, a) {
      stats.resources.computePipelines++;
      return orig.apply(this, a);
    });
    wrap(GPUDevice.prototype, 'createShaderModule', function (orig, a) {
      stats.resources.shaderModules++;
      return orig.apply(this, a);
    });
    wrap(GPUDevice.prototype, 'createBindGroup', function (orig, a) {
      stats.resources.bindGroups++;
      return orig.apply(this, a);
    });
  }
  if (typeof GPUCommandEncoder !== 'undefined') {
    wrap(GPUCommandEncoder.prototype, 'beginRenderPass', function (orig, a) {
      stats.frame.renderPasses++;
      return orig.apply(this, a);
    });
    wrap(GPUCommandEncoder.prototype, 'beginComputePass', function (orig, a) {
      stats.frame.computePasses++;
      return orig.apply(this, a);
    });
  }
  if (typeof GPURenderPassEncoder !== 'undefined') {
    wrap(GPURenderPassEncoder.prototype, 'draw', function (orig, a) {
      stats.frame.draws++;
      return orig.apply(this, a);
    });
    wrap(GPURenderPassEncoder.prototype, 'drawIndexed', function (orig, a) {
      stats.frame.drawIndexed++;
      return orig.apply(this, a);
    });
  }
  if (typeof GPUComputePassEncoder !== 'undefined') {
    wrap(GPUComputePassEncoder.prototype, 'dispatchWorkgroups', function (orig, a) {
      stats.frame.dispatches++;
      return orig.apply(this, a);
    });
  }
  if (typeof GPUQueue !== 'undefined') {
    let lastSubmitT = 0;
    wrap(GPUQueue.prototype, 'submit', function (orig, a) {
      const now = performance.now();
      const f = stats.frame;
      if (f.renderPasses > 0 || f.computePasses > 0) {
        stats.lastFrame = {
          draws: f.draws + f.drawIndexed,
          drawNonIndexed: f.draws,
          drawIndexed: f.drawIndexed,
          renderPasses: f.renderPasses,
          computePasses: f.computePasses,
          dispatches: f.dispatches
        };
        if ((window.__frames || 0) > ${WARMUP_FRAMES}) {
          stats.frameSamples.push(stats.lastFrame);
          if (lastSubmitT > 0) stats.submitDeltas.push(now - lastSubmitT);
          lastSubmitT = now;
          if (window.__perf && window.__perf.cpuFrameLastMs != null) stats.cpuLast.push(window.__perf.cpuFrameLastMs);
          if (window.__perf && window.__perf.cpuCullLastMs != null) stats.cullLast.push(window.__perf.cpuCullLastMs);
          if (window.__perf && window.__perf.cpuSimLastMs != null) stats.simLast.push(window.__perf.cpuSimLastMs);
          if (window.__perf && window.__perf.cpuEncodeLastMs != null) stats.encodeLast.push(window.__perf.cpuEncodeLastMs);
        } else {
          lastSubmitT = now;
        }
        f.draws = 0; f.drawIndexed = 0; f.renderPasses = 0; f.computePasses = 0; f.dispatches = 0;
      }
      return orig.apply(this, a);
    });
  }
})();`;

async function runPresetIsolated(port, debugPort, preset) {
  return withChrome(debugPort, async (ver) => {
    const ws = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', rej, { once: true });
    });
    let id = 0;
    const pending = new Map();
    const events = [];
    ws.addEventListener('message', (ev) => {
      const data = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
      if (data.id && pending.has(data.id)) {
        pending.get(data.id)(data);
        pending.delete(data.id);
      } else {
        events.push(data);
      }
    });
    const send = (method, params, sessionId) =>
      new Promise((res) => {
        const mid = ++id;
        pending.set(mid, res);
        const payload = { id: mid, method };
        if (params) payload.params = params;
        if (sessionId) payload.sessionId = sessionId;
        ws.send(JSON.stringify(payload));
      });

    const t = await send('Target.createTarget', { url: 'about:blank' });
    const targetId = t.result.targetId;
    const a = await send('Target.attachToTarget', { targetId, flatten: true });
    const session = a.result.sessionId;

    for (const m of ['Runtime.enable', 'Page.enable', 'Network.enable']) {
      await send(m, undefined, session);
    }
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    }, session);
    await send('Page.addScriptToEvaluateOnNewDocument', { source: INSTRUMENTATION_SCRIPT }, session);

    const networkRequests = [];
    const externalRequests = [];
    const consoleErrors = [];
    const pipeQ = PIPES === 'serial' ? '&pipes=serial' : '';
    const query = (MODE === 'perf' ? `perf&q=${preset}&dyn=0` : `read&rf=9999&q=${preset}&dyn=0`) + pipeQ;
    const url = `http://127.0.0.1:${port}/index.html?${query}`;

    const drainEvents = () => {
      while (events.length) {
        const ev = events.shift();
        if (!ev || ev.sessionId !== session) continue;
        const p = ev.params || {};
        if (ev.method === 'Network.requestWillBeSent') {
          const u = p.request && p.request.url ? p.request.url : '';
          if (u && !u.startsWith('data:') && !u.startsWith('blob:')) {
            networkRequests.push(u);
            if (!u.startsWith(`http://127.0.0.1:${port}/`)) externalRequests.push(u);
          }
        } else if (ev.method === 'Runtime.consoleAPICalled' && p.type === 'error') {
          const line = (p.args || []).map((x) => x.value ?? x.description ?? '').join(' ');
          if (!/favicon|404/.test(line)) consoleErrors.push(line);
        } else if (ev.method === 'Runtime.exceptionThrown') {
          const ed = p.exceptionDetails || {};
          consoleErrors.push(((ed.text || '') + ' ' + ((ed.exception && ed.exception.description) || '')).trim());
        }
      }
    };

    const evalVal = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true }, session);
      return r.result && r.result.result ? r.result.result.value : null;
    };

    await send('Page.navigate', { url }, session);

    const deadline = Date.now() + (PIPES === 'serial' ? 90000 : 45000);
    let clicked = false;
    let readySeen = false;

    while (Date.now() < deadline) {
      drainEvents();
      const snap = await evalVal(`(() => {
        const b = document.getElementById('go');
        const perf = window.__perf || null;
        return {
          ready: !!window.__ready,
          playing: !!(document.body && document.body.classList.contains('playing')),
          goReady: !!(b && !b.hidden),
          frames: window.__frames || 0,
          perf,
          gpuErr: window.__gpuerr || null,
          fps: window.__fps || 0,
          frameMs: window.__frameMs || 0,
          cpuFrameMs: window.__cpuFrameMs || 0,
          gpuMs: window.__gpuMs || 0,
          gpuWaitMs: window.__gpuWaitMs || 0,
          gpuWaitState: window.__gpuWaitState || null,
          passGpu: window.__passGpu || null,
          passGpuState: window.__passGpuState || null,
          view: window.__view || null,
          fluidStats: window.__fluidStats || null,
          systems: {
            fishLife: !!window.__fishLife,
            stream: !!window.__stream,
            astro: !!window.__astro,
            bench: !!window.__bench,
            deviceLostHook: typeof window.__onDeviceLost === 'function'
          },
          mem: performance.memory ? {
            usedMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
            totalMB: +(performance.memory.totalJSHeapSize / 1048576).toFixed(1)
          } : null,
          benchStats: window.__wwBenchStats ? {
            resources: window.__wwBenchStats.resources,
            lastFrame: window.__wwBenchStats.lastFrame,
            frameSamples: window.__wwBenchStats.frameSamples.slice(-64),
            submitDeltas: window.__wwBenchStats.submitDeltas.slice(-64),
            cpuLast: window.__wwBenchStats.cpuLast.slice(-64),
            cullLast: window.__wwBenchStats.cullLast.slice(-64),
            simLast: window.__wwBenchStats.simLast.slice(-64),
            encodeLast: window.__wwBenchStats.encodeLast.slice(-64),
            adapterInfo: window.__wwBenchStats.adapterInfo,
            hasTimestampQuery: window.__wwBenchStats.hasTimestampQuery
          } : null
        };
      })()`);

      if (!snap) {
        await sleep(200);
        continue;
      }
      if (snap.gpuErr) {
        consoleErrors.push('gpuErr: ' + snap.gpuErr);
        break;
      }
      if ((snap.ready || snap.goReady) && !snap.playing && !clicked) {
        clicked = true;
        readySeen = true;
        await evalVal(`(() => { const b = document.getElementById('go'); if (b && !b.hidden) b.click(); return 1; })()`);
        await sleep(150);
        continue;
      }
      if (snap.playing) readySeen = true;

      if (readySeen && snap.frames >= WARMUP_FRAMES + SAMPLE_FRAMES) {
        ws.close();
        const bs = snap.benchStats || {};
        const frameDeltaStats = summarize((bs.submitDeltas || []).slice(-SAMPLE_FRAMES));
        const cpuStats = summarize((bs.cpuLast || []).slice(-SAMPLE_FRAMES));
        const cullStats = summarize((bs.cullLast || []).slice(-SAMPLE_FRAMES));
        const simStats = summarize((bs.simLast || []).slice(-SAMPLE_FRAMES));
        const encodeStats = summarize((bs.encodeLast || []).slice(-SAMPLE_FRAMES));
        const fSamples = (bs.frameSamples || []).slice(-SAMPLE_FRAMES);
        const avgCount = (key) => {
          if (!fSamples.length) return bs.lastFrame ? bs.lastFrame[key] : null;
          const vals = fSamples.map((s) => s[key]);
          return {
            avg: +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1),
            min: Math.min(...vals),
            max: Math.max(...vals),
          };
        };
        const perFrameCounts = fSamples.length
          ? {
              samples: fSamples.length,
              draws: avgCount('draws'),
              drawNonIndexed: avgCount('drawNonIndexed'),
              drawIndexed: avgCount('drawIndexed'),
              renderPasses: avgCount('renderPasses'),
              computePasses: avgCount('computePasses'),
              dispatches: avgCount('dispatches'),
            }
          : bs.lastFrame || null;
        const adapter = bs.adapterInfo || {};
        const desc = [adapter.vendor, adapter.architecture, adapter.device, adapter.description].filter(Boolean).join(' / ');
        const isSwiftShader = /swiftshader|software|llvmpipe/i.test(desc) || !!adapter.isFallbackAdapter;
        const gpuTimestampMs =
          snap.gpuMs > 0
            ? +snap.gpuMs.toFixed(2)
            : bs.hasTimestampQuery
              ? 'unavailable (timestamp-query returned 0 / unresolved on software renderer)'
              : 'unavailable (adapter lacks timestamp-query)';

        return {
          preset,
          mode: MODE,
          ok: consoleErrors.length === 0 && externalRequests.length === 0,
          renderer: {
            label: desc || 'headless WebGPU (SwiftShader)',
            softwareRenderer: isSwiftShader,
            hasTimestampQuery: !!bs.hasTimestampQuery,
            viewport: snap.view || '1280x720',
          },
          startupMs: snap.perf
            ? {
                scriptStart: snap.perf.t0 ?? null,
                deviceReady: snap.perf.device ?? null,
                pipelinesKicked: snap.perf.kick ?? null,
                heightsBuilt: snap.perf.heights ?? null,
                plantingDone: snap.perf.planting ?? null,
                buffersUploaded: snap.perf.buffers ?? null,
                oceanInit: snap.perf.ocean ?? null,
                shoreInit: snap.perf.shore ?? null,
                pipelinesCompiled: snap.perf.pipelines ?? null,
                firstFrame: snap.perf.frame1 ?? null,
                envReady: snap.perf.ready ?? null,
              }
            : null,
          framesSampled: snap.frames,
          frameSubmitIntervalMs: frameDeltaStats,
          cpuFrameMs: cpuStats,
          cpuAvgFromPerfMs:
            snap.perf && snap.perf.cpuN > 0 ? +(snap.perf.cpuMs / snap.perf.cpuN).toFixed(2) : null,
          cpuCullMs: cullStats,
          cpuSimMs: simStats,
          cpuEncodeMs: encodeStats,
          pipeCompileMs: snap.perf && (snap.perf.pipeBoot || snap.perf.pipeMs) ? (snap.perf.pipeBoot || snap.perf.pipeMs) : null,
          pipeCompileMax: snap.perf && (snap.perf.pipeBootMax || snap.perf.pipeMax) ? (snap.perf.pipeBootMax || snap.perf.pipeMax) : null,
          pipeCompileN: snap.perf ? snap.perf.pipeN ?? null : null,
          pipeMode: snap.perf && snap.perf.pipeMode ? snap.perf.pipeMode : PIPES,
          gpuTimestampMs,
          gpuQueueDrainMs: snap.gpuWaitState === 'resolved' ? +Number(snap.gpuWaitMs).toFixed(2) : null,
          gpuQueueDrainState: snap.gpuWaitState || null,
          passGpuMs: snap.passGpu,
          passGpuState: snap.passGpuState || null,
          perFrameCounts,
          gpuResources: bs.resources || null,
          fluidStats: snap.fluidStats || null,
          jsHeap: snap.mem || null,
          systemsInitialized: snap.systems,
          network: {
            totalRequests: networkRequests.length,
            externalRequests,
          },
          consoleErrors,
        };
      }
      await sleep(150);
    }

    ws.close();
    return {
      preset,
      mode: MODE,
      ok: false,
      error: 'timed out waiting for frames',
      network: { totalRequests: networkRequests.length, externalRequests },
      consoleErrors,
    };
  });
}

async function main() {
  const indexPath = join(root, 'index.html');
  if (!existsSync(indexPath)) {
    console.error('perf-bench FAIL: index.html missing — run node source/build.mjs first');
    process.exit(1);
  }
  const htmlBuf = readFileSync(indexPath);
  const sizeReport = measureHtml(htmlBuf);
  const buildId = contentFingerprint(htmlBuf);

  const { server, port } = await startStaticServer();
  const baseDebugPort = 9230 + (process.pid % 400);

  const results = [];
  try {
    for (let i = 0; i < PRESETS.length; i++) {
      results.push(await runPresetIsolated(port, baseDebugPort + i, PRESETS[i]));
    }
  } finally {
    server.close();
  }

  const allOk = results.every((r) => r.ok);
  const payload = {
    recordedAtUtc: new Date().toISOString(),
    mode: MODE,
    environment:
      MODE === 'headless-read'
        ? 'headless Chrome + SwiftShader software WebGPU (?read&rf=9999 offscreen — measures startup, CPU encode/cull, draw/pass/resource counts; NOT real-GPU render frame time)'
        : 'Chrome WebGPU (?perf — waits for GPU queue drain)',
    build: {
      buildId,
      pageRaw: sizeReport.pageRaw,
      pageGzip: sizeReport.pageGzip,
      pageBrotli: sizeReport.pageBrotli,
      criticalRaw: sizeReport.criticalRaw,
      criticalGzip: sizeReport.criticalGzip,
      deferredRaw: sizeReport.deferredRaw,
      deferredChunks: sizeReport.deferredChunks,
    },
    presets: results,
    passed: allOk,
  };

  if (saveOut) {
    writeFileSync(join(root, 'source', '.perf-bench-last.json'), JSON.stringify(payload, null, 2) + '\n', 'utf8');
  }

  if (wantJson) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    const kb = (n) => (n / 1024).toFixed(1) + ' KiB';
    console.log(`perf-bench — ${payload.environment}`);
    console.log(
      `  build id:${buildId} | HTML ${kb(sizeReport.pageRaw)} raw / ${kb(sizeReport.pageGzip)} gz / ${kb(sizeReport.pageBrotli)} br | critical ${kb(sizeReport.criticalGzip)} gz`,
    );
    for (const r of results) {
      if (r.error) {
        console.log(`  [${r.preset}] FAIL — ${r.error} (errors: ${r.consoleErrors.join('; ')})`);
        continue;
      }
      const s = r.startupMs || {};
      const f = r.frameSubmitIntervalMs || {};
      const c = r.cpuFrameMs || {};
      const p = r.perFrameCounts || {};
      const g = r.gpuResources || {};
      console.log(
        `  [${r.preset}] ${r.ok ? 'OK' : 'FAIL'} | renderer: ${r.renderer.label}${r.renderer.softwareRenderer ? ' [SOFTWARE]' : ''} | view=${r.renderer.viewport}`,
      );
      console.log(
        `    startup: device=${s.deviceReady}ms heights=${s.heightsBuilt}ms planting=${s.plantingDone}ms ocean=${s.oceanInit}ms shore=${s.shoreInit}ms pipes=${s.pipelinesCompiled}ms frame1=${s.firstFrame}ms ready=${s.envReady}ms`,
      );
      console.log(
        `    frame (${r.framesSampled}f): submit-interval avg=${f.avg}ms p50=${f.p50}ms p95=${f.p95}ms p99=${f.p99}ms max=${f.max}ms${r.gpuQueueDrainState === 'timeout' ? ' (this interval is the drain cap, not a frame time)' : ''} | CPU=${c.avg ?? r.cpuAvgFromPerfMs}ms (p95=${c.p95 ?? 'n/a'}ms, sim=${r.cpuSimMs?.avg ?? 'n/a'}ms, encode=${r.cpuEncodeMs?.avg ?? 'n/a'}ms, cull=${r.cpuCullMs?.avg ?? 'n/a'}ms) | GPU-ts=${r.gpuTimestampMs} | drain=${r.gpuQueueDrainState || 'n/a'}${r.gpuQueueDrainState === 'resolved' ? ' ' + r.gpuQueueDrainMs + 'ms' : ''} | passes=${r.passGpuState || 'n/a'}`,
      );
      if (r.pipeCompileMs) {
        const ranked = Object.entries(r.pipeCompileMs).sort((a, b) => a[1] - b[1]);
        const line = ranked.map(([n, ms]) => `${n}=${ms}`).join(' ');
        const kind = r.pipeMode === 'serial'
          ? 'exclusive (one at a time)'
          : 'completion from a shared start (queue wait included; the last name is not the cost)';
        console.log(`    pipes ${kind} n=${r.pipeCompileN ?? ranked.length}: ${line}`);
      }
      const fmtC = (v) =>
        v && typeof v === 'object' ? (v.min === v.max ? `${v.avg}` : `${v.avg} (${v.min}..${v.max})`) : String(v);
      console.log(
        `    counts (${p.samples || 1}f): draws=${fmtC(p.draws)} (idx=${fmtC(p.drawIndexed)}) renderPasses=${fmtC(p.renderPasses)} computePasses=${fmtC(p.computePasses)} dispatches=${fmtC(p.dispatches)} | resources: bufs=${g.buffers} (${(g.bufferBytes / 1048576).toFixed(1)} MB) tex=${g.textures} rPipes=${g.renderPipelines} cPipes=${g.computePipelines} shaders=${g.shaderModules}`,
      );
      console.log(
        `    checks: extNet=${r.network.externalRequests.length} errors=${r.consoleErrors.length} heap=${r.jsHeap ? r.jsHeap.usedMB + '/' + r.jsHeap.totalMB + 'MB' : 'n/a'} systems=${Object.values(r.systemsInitialized || {}).filter(Boolean).length}/5`,
      );
    }
  }
  process.exit(allOk ? 0 : 1);
}

main().catch((err) => {
  console.error('perf-bench FAIL: ' + (err && err.stack ? err.stack : err));
  process.exit(1);
});
