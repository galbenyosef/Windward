/**
 * Showcase page size-budget policy (KiB = 1024 bytes).
 *
 * Three-tier policy (see WINDWARD_SIZE_BUDGET.md):
 *   1. WARNINGS_KIB — approaching target budget; emits WARN without failing CI.
 *   2. TARGETS_KIB  — deliberate revised target (+25% over original 200 KiB critical cap);
 *                     exceeding emits OVER-TARGET warning so growth is never hidden.
 *   3. CEILINGS_KIB — hard safety ceiling (founder-approved in commit 8b77514);
 *                     exceeding fails budget-gate.
 *
 * Dual lock: CEILINGS_KIB, TARGETS_KIB, and WARNINGS_KIB must match LOCKED_LITERALS
 * in source/budget-gate.mjs. Agents must not silently raise caps without documented
 * founder approval.
 */

export const KiB = 1024;

/** Historical original AEI Continuous ceilings (KiB) from commit 830f6db, for reference. */
export const ORIGINAL_CEILINGS_KIB = Object.freeze({
  pageGzip: 400,
  pageBrotli: 350,
  criticalGzip: 200,
});

/** Warning thresholds (KiB) — ~87-88% of target budget. */
export const WARNINGS_KIB = Object.freeze({
  pageGzip: 350,
  pageBrotli: 305,
  criticalGzip: 220,
});

/** Deliberate revised target budgets (KiB) — +25% critical headroom over original 200 KiB. */
export const TARGETS_KIB = Object.freeze({
  pageGzip: 400,
  pageBrotli: 350,
  criticalGzip: 250,
});

/** Hard safety ceilings (KiB) — founder-approved ceiling from commit 8b77514. */
export const CEILINGS_KIB = Object.freeze({
  pageGzip: 1024,
  pageBrotli: 1024,
  criticalGzip: 1024,
});

export const WARNINGS = Object.freeze({
  pageGzip: WARNINGS_KIB.pageGzip * KiB,
  pageBrotli: WARNINGS_KIB.pageBrotli * KiB,
  criticalGzip: WARNINGS_KIB.criticalGzip * KiB,
});

export const TARGETS = Object.freeze({
  pageGzip: TARGETS_KIB.pageGzip * KiB,
  pageBrotli: TARGETS_KIB.pageBrotli * KiB,
  criticalGzip: TARGETS_KIB.criticalGzip * KiB,
});

/**
 * Byte hard ceilings derived from CEILINGS_KIB.
 * Active enforcement uses these; keep in sync with LOCKED_LITERALS in budget-gate.
 */
export const CEILINGS = Object.freeze({
  pageGzip: CEILINGS_KIB.pageGzip * KiB,
  pageBrotli: CEILINGS_KIB.pageBrotli * KiB,
  criticalGzip: CEILINGS_KIB.criticalGzip * KiB,
});

/** Active hard fail caps (must be <= CEILINGS). */
export const ACTIVE = Object.freeze({
  pageGzip: CEILINGS.pageGzip,
  pageBrotli: CEILINGS.pageBrotli,
  criticalGzip: CEILINGS.criticalGzip,
});
