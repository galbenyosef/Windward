// Measured picture scaler. One second of frames, then one change.
// Starts at the preset's full picture. A slow second sheds a pass, then
// pixels, and a fast run gives them back. The two never move in the same
// second, so a resize hitch is not also a missing cloud.
// A pixel cut that does not lift a rate already at 30 is undone and locked:
// the frame was not fill-bound. A cut within 6 s of a rise sets the ceiling
// to that cut, so a failed climb is not retried.
// Thresholds are the ones the frame loop already used. They are not a
// measured GPU budget. SwiftShader does not time the shaders.

function wwScaleCreate() {
  return {
    scale: 1,
    ceil: 1,
    lock: 0,
    good: 0,
    prev: 0,
    undoScale: 1,
    upAt: -1e9,
    pace: 0,
    floor: 0,
    undoPace: -1,
    resize: 0,
    reason: ''
  };
}

function wwScaleStep(s, fps, now) {
  s.resize = 0;
  s.reason = '';
  if (!(fps > 0) || fps !== fps) { s.reason = 'skip'; return s; }
  if (fps > 55) s.floor = 0;
  let changedPace = 0;
  if (s.undoPace >= 0) {
    if (fps < 32) {
      s.pace = s.undoPace;
      s.floor = s.pace;
      s.reason = 'pace-restore';
    }
    s.undoPace = -1;
    changedPace = 1;
  } else if (fps < 28 && s.pace < 3) {
    s.pace++;
    changedPace = 1;
    s.reason = 'pace-down';
  } else if (fps > 46 && s.pace > s.floor) {
    s.undoPace = s.pace;
    s.pace--;
    changedPace = 1;
    s.reason = 'pace-up';
  }
  if (changedPace) {
    s.prev = 0;
    s.good = 0;
    return s;
  }
  if (s.prev && fps < s.prev * 1.04 && fps >= 30) {
    s.scale = s.undoScale;
    s.lock = 1;
    s.prev = 0;
    s.good = 0;
    s.resize = 1;
    s.reason = 'scale-undo';
    return s;
  }
  s.prev = 0;
  if (fps < 33 && s.scale > 0.5 && !s.lock) {
    s.prev = fps;
    s.undoScale = s.scale;
    const cut = fps < 18 ? 0.62 : fps < 26 ? 0.75 : 0.86;
    s.scale = Math.max(0.5, s.scale * cut);
    if (now - s.upAt < 6000) s.ceil = s.scale;
    s.good = 0;
    s.resize = 1;
    s.reason = 'scale-down';
    return s;
  }
  if (fps > 40 && s.scale < s.ceil && s.pace === 0) {
    s.good++;
    if (s.good >= 4) {
      s.scale = Math.min(s.ceil, s.scale / 0.86);
      s.upAt = now;
      s.good = 0;
      s.resize = 1;
      s.reason = 'scale-up';
    } else s.reason = 'scale-hold';
    return s;
  }
  s.good = 0;
  return s;
}
