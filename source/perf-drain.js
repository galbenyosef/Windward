// ?perf pacing and timestamp reads. A timeout is not a GPU time.
// A timestamp of 0, a negative delta, or a multi-second spike is unresolved.

const WW_PERF_DRAIN_CAP_MS = 750;

// resolved is true only when onSubmittedWorkDone fulfilled.
// waitedMs is the wall time until that fulfillment. The cap is the hang bound.
function wwPerfWait(resolved, waitedMs, capMs) {
  const cap = capMs > 0 ? capMs : WW_PERF_DRAIN_CAP_MS;
  if (resolved === true && waitedMs >= 0 && waitedMs < cap) {
    return { state: 'resolved', waitMs: waitedMs };
  }
  return { state: 'timeout', waitMs: 0 };
}

// Nanoseconds from a timestamp query pair. Null is not 0 ms of GPU work.
function wwPassMs(deltaNs) {
  if (typeof deltaNs !== 'bigint' && typeof deltaNs !== 'number') return null;
  if (typeof deltaNs === 'number' && !Number.isFinite(deltaNs)) return null;
  const ms = Number(deltaNs) / 1e6;
  if (!(ms > 0) || ms >= 10000) return null;
  return ms;
}

// names[i] pairs with deltas[i] (end minus begin). All-null is unresolved,
// never a frame that cost nothing.
function wwPassReads(names, deltas) {
  const passes = {};
  let unresolved = 0;
  const n = names.length;
  for (let i = 0; i < n; i++) {
    const ms = wwPassMs(deltas[i]);
    passes[names[i]] = ms;
    if (ms == null) unresolved++;
  }
  let state = 'idle';
  if (n > 0) state = unresolved === n ? 'unresolved' : (unresolved ? 'partial' : 'resolved');
  return { passes, state };
}
