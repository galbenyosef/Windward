#!/usr/bin/env node
/**
 * Showcase budget gate — measure index.html against warning, target, and hard ceiling tiers.
 *
 * Policy: see WINDWARD_SIZE_BUDGET.md.
 *   - Below WARNING: OK
 *   - WARNING..TARGET: WARN (approaching target; passes CI)
 *   - TARGET..CEILING: OVER-TARGET warning (growth visible, never silent; passes CI)
 *   - Above CEILING: FAIL (exits non-zero)
 *
 * After a passing size check it runs source/security-gate.mjs (dev-only; does not
 * modify index.html). --json and --skip-security skip that second step.
 * Usage: node source/budget-gate.mjs [--json] [--skip-build] [--skip-security]
 */
import { readFileSync, existsSync } from 'fs';
import { gzipSync, brotliCompressSync, constants as zc } from 'zlib';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import {
  ACTIVE,
  CEILINGS,
  CEILINGS_KIB,
  ORIGINAL_CEILINGS_KIB,
  TARGETS,
  TARGETS_KIB,
  WARNINGS,
  WARNINGS_KIB,
  KiB,
} from './budget-caps.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const wantJson = process.argv.includes('--json');
const skipBuild = process.argv.includes('--skip-build');

// Locked literals — must match CEILINGS_KIB, TARGETS_KIB, and WARNINGS_KIB.
const LOCKED_LITERALS = Object.freeze({
  pageGzip: 1024,
  pageBrotli: 1024,
  criticalGzip: 1024,
});
const LOCKED_TARGETS = Object.freeze({
  pageGzip: 400,
  pageBrotli: 350,
  criticalGzip: 250,
});
const LOCKED_WARNINGS = Object.freeze({
  pageGzip: 350,
  pageBrotli: 305,
  criticalGzip: 220,
});

function fail(msg) {
  console.error('budget-gate FAIL: ' + msg);
  process.exit(1);
}

function kb(n) {
  return (n / KiB).toFixed(1) + ' KiB';
}

function checkPolicyLocked() {
  for (const k of Object.keys(LOCKED_LITERALS)) {
    if (CEILINGS_KIB[k] !== LOCKED_LITERALS[k]) {
      fail(
        `ceiling ${k} is ${CEILINGS_KIB[k]} KiB but locked literal is ${LOCKED_LITERALS[k]} KiB — ` +
          'agents must not raise hard ceilings without founder approval',
      );
    }
    if (TARGETS_KIB[k] !== LOCKED_TARGETS[k]) {
      fail(
        `target ${k} is ${TARGETS_KIB[k]} KiB but locked literal is ${LOCKED_TARGETS[k]} KiB — ` +
          'budget target revisions must be deliberate and synchronized',
      );
    }
    if (WARNINGS_KIB[k] !== LOCKED_WARNINGS[k]) {
      fail(
        `warning ${k} is ${WARNINGS_KIB[k]} KiB but locked literal is ${LOCKED_WARNINGS[k]} KiB — ` +
          'warning threshold revisions must be deliberate and synchronized',
      );
    }
    if (!(WARNINGS_KIB[k] <= TARGETS_KIB[k] && TARGETS_KIB[k] <= CEILINGS_KIB[k])) {
      fail(`tier ordering invalid for ${k}: warning <= target <= ceiling required`);
    }
  }
  for (const k of Object.keys(ACTIVE)) {
    if (ACTIVE[k] > CEILINGS[k]) {
      fail(`active ${k} (${ACTIVE[k]}) exceeds ceiling (${CEILINGS[k]})`);
    }
  }
}

function extract(html, tag) {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i');
  const m = html.match(re);
  return m ? m[1] : '';
}

function deferredPayloads(html) {
  const out = [];
  const re = /<script\b[^>]*\bid=["']ww-deferred-[^"']+["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out;
}

export function measureHtml(htmlBuf) {
  const html = htmlBuf.toString('utf8');
  const css = extract(html, 'style');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  let criticalJs = '';
  for (const [, attrs, body] of scripts) {
    if (/\bid\s*=\s*["']ww-deferred-/i.test(attrs)) continue;
    if (/\btype\s*=\s*["']text\/plain["']/i.test(attrs)) continue;
    criticalJs += body;
  }

  const criticalBuf = Buffer.from(css + '\n' + criticalJs);
  const pageGzip = gzipSync(htmlBuf, { level: 9 }).length;
  const pageBrotli = brotliCompressSync(htmlBuf, {
    params: { [zc.BROTLI_PARAM_QUALITY]: 11 },
  }).length;
  const criticalGzip = gzipSync(criticalBuf, { level: 9 }).length;
  const criticalBrotli = brotliCompressSync(criticalBuf, {
    params: { [zc.BROTLI_PARAM_QUALITY]: 11 },
  }).length;
  const deferred = deferredPayloads(html);
  const deferredRaw = deferred.reduce((n, s) => n + Buffer.byteLength(s), 0);

  const checks = [
    ['pageGzip', pageGzip],
    ['pageBrotli', pageBrotli],
    ['criticalGzip', criticalGzip],
  ];
  const warningList = [];
  const failed = [];
  let status = 'ok';
  const metrics = {};

  for (const [name, got] of checks) {
    const warn = WARNINGS[name];
    const target = TARGETS[name];
    const cap = ACTIVE[name];
    let tier = 'ok';
    if (got > cap) {
      tier = 'fail';
      failed.push(name);
      status = 'fail';
    } else if (got > target) {
      tier = 'over-target';
      warningList.push(`${name} ${kb(got)} exceeds target ${kb(target)} (ceiling ${kb(cap)})`);
      if (status !== 'fail') status = 'over-target';
    } else if (got >= warn) {
      tier = 'warn';
      warningList.push(`${name} ${kb(got)} approaching target ${kb(target)} (warn at ${kb(warn)})`);
      if (status === 'ok') status = 'warn';
    }
    metrics[name] = {
      bytes: got,
      warn,
      target,
      cap,
      headroomToTarget: target - got,
      headroomToCap: cap - got,
      tier,
    };
  }

  return {
    pageRaw: htmlBuf.length,
    pageGzip,
    pageBrotli,
    criticalRaw: criticalBuf.length,
    criticalGzip,
    criticalBrotli,
    deferredRaw,
    deferredChunks: deferred.length,
    caps: {
      pageGzip: ACTIVE.pageGzip,
      pageBrotli: ACTIVE.pageBrotli,
      criticalGzip: ACTIVE.criticalGzip,
    },
    targets: { ...TARGETS },
    warnings: { ...WARNINGS },
    originalCeilingsKib: { ...ORIGINAL_CEILINGS_KIB },
    warningsKib: { ...WARNINGS_KIB },
    targetsKib: { ...TARGETS_KIB },
    ceilingsKib: { ...CEILINGS_KIB },
    metrics,
    warningList,
    failed,
    status,
    passed: failed.length === 0,
  };
}

function main() {
  checkPolicyLocked();

  if (!skipBuild) {
    const args = [join(root, 'source', 'build.mjs'), '--no-gate'];
    if (wantJson) args.push('--quiet');
    const r = spawnSync(process.execPath, args, {
      cwd: root,
      stdio: wantJson ? ['ignore', 'ignore', 'inherit'] : 'inherit',
    });
    if (r.status !== 0) process.exit(r.status || 1);
  }

  const indexPath = join(root, 'index.html');
  if (!existsSync(indexPath)) fail('index.html missing — run node source/build.mjs first');

  const htmlBuf = readFileSync(indexPath);
  const m = measureHtml(htmlBuf);

  if (wantJson) {
    console.log(JSON.stringify(m, null, 2));
    if (!m.passed) {
      console.error('budget-gate FAIL: over hard ceiling: ' + m.failed.join(', '));
      process.exit(1);
    }
    return;
  }

  // Before the size report, so a successful build's last lines stay the size
  // check and "budget-gate passed" (the WGSL gate prints those two).
  if (!process.argv.includes('--skip-security')) {
    const sec = spawnSync(process.execPath, [join(root, 'source', 'security-gate.mjs')], {
      cwd: root,
      stdio: 'inherit',
    });
    if (sec.status !== 0) process.exit(sec.status || 1);
  }

  console.log('budget-gate — showcase sizes (warn / target / hard ceiling)');
  console.log(
    `  page raw ${kb(m.pageRaw)}, critical raw ${kb(m.criticalRaw)}, deferred chunks ${m.deferredChunks} (${kb(m.deferredRaw)} raw)`,
  );
  for (const name of ['pageGzip', 'pageBrotli', 'criticalGzip']) {
    const row = m.metrics[name];
    const badge =
      row.tier === 'fail'
        ? 'OVER CEILING'
        : row.tier === 'over-target'
          ? 'OVER TARGET (WARN)'
          : row.tier === 'warn'
            ? 'WARN'
            : 'OK';
    const targetDelta =
      row.headroomToTarget >= 0
        ? `+${kb(row.headroomToTarget)} to target`
        : `${kb(row.headroomToTarget)} over target`;
    console.log(
      `  ${name.padEnd(14)} ${kb(row.bytes).padStart(10)} / target ${kb(row.target).padStart(9)} / cap ${kb(row.cap).padStart(10)}  [${badge}] (${targetDelta})`,
    );
  }
  for (const w of m.warningList) {
    console.log('  WARN: ' + w);
  }
  if (!m.passed) fail('over hard ceiling: ' + m.failed.join(', '));
  console.log('budget-gate passed');
}

const isCli =
  process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (isCli) main();
