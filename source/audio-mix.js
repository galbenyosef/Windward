// Bed levels for the island's own sound. One read of the shared sea, rain, and gust
// via env-sim hooks (same fields as env.sea / env.v[1] / envWindAt). The picture
// already scales Gerstner/FFT by env.sea and wets water with rain. These gains
// follow that same state, then split by place: open water keeps the rain hiss,
// a canopy keeps the leaf patter.
// wwTradeSea is the daytime fixed point of envStep (nightCalm = 1, place cover 0,
// opening water amp 1.05). The ear is unity on that clear trade.

function wwTradeSea(cover, rain, wind, gust) {
  const boost = 0.55 + 0.45 * Math.min(1.05, 1.5) + 0.15 * rain + 0.1 * gust;
  const speed = wind * boost;
  const storm = cover * (0.35 + 0.65 * rain);
  const stormSea = storm < 1 ? storm : 1;
  return (0.72 + 0.28 * (speed / 4.5)) * (1 + 0.75 * stormSea);
}

const WW_SEA_REF = wwTradeSea(0.08, 0, 4.5, 0.35);
function wwSeaRef() { return WW_SEA_REF; }

function wwNum(x, d) {
  return typeof x === 'number' && x === x && x !== Infinity && x !== -Infinity ? x : d;
}

// s: muted, shore, near, wood, under (0/1), uw (smoothed), rain, sea, gust, alt, land, dark.
function wwAudioMix(s) {
  const m = s.muted ? 0 : 1;
  const shore = wwNum(s.shore, 0);
  const near = wwNum(s.near, 0);
  const woodIn = wwNum(s.wood, 0);
  const wood = woodIn < 0 ? 0 : woodIn > 1 ? 1 : woodIn;
  const uw = wwNum(s.uw, 0);
  const rain = wwNum(s.rain, 0);
  const gust = wwNum(s.gust, 0);
  const alt = wwNum(s.alt, 0);
  const land = wwNum(s.land, 0);
  const dark = wwNum(s.dark, 0);
  const seaIn = wwNum(s.sea, WW_SEA_REF);
  const seaN = seaIn / WW_SEA_REF;
  const seaC = seaN < 0.65 ? 0.65 : seaN > 2.6 ? 2.6 : seaN;
  const seaHear = Math.pow(seaC, 0.42);
  const openSky = 1 - wood * 0.72;
  const rainSea = rain * openSky * (0.35 + 0.65 * near) * (1 - 0.92 * uw);
  const wet = 1 - 0.78 * uw;
  const oceanBed = 0.42 + 0.58 * shore;
  const underK = s.under ? 0.15 : 1;
  const underP = s.under ? 0.3 : 1;
  return {
    seaHear: seaHear,
    openSky: openSky,
    rainSea: rainSea,
    swell: m * 0.2 * oceanBed * (0.55 + 0.7 * near) * wet * seaHear,
    surf: m * 0.17 * oceanBed * (0.65 + 0.7 * near) * wet * (0.9 + 0.1 * seaHear),
    body: m * 0.11 * oceanBed * (0.4 + 0.9 * near) * (1 - 0.88 * uw) * (0.85 + 0.15 * seaHear),
    hiss: m * 0.028 * near * (0.7 + 0.5 * shore) * (1 - 0.92 * uw) * (1 + 1.15 * rainSea),
    rainOpen: m * 0.085 * rain * openSky * underK,
    patter: m * 0.075 * rain * rain * (0.28 + 0.72 * wood) * underP,
    wind: m * 0.028 * (0.3 + Math.min(alt, 80) / 80) * (1 - 0.95 * uw) * (land > 8 ? 1.2 : 0.85) * (0.3 + 0.7 * gust * gust / 22),
    insect: m * 0.012 * Math.max(0, Math.min(1, (land - 0.8) / 5)) * (1 - uw) * (1 - 0.7 * dark) * (1 - Math.min(1, rain * 2)) * (1 - 0.35 * Math.min(1, gust / 10))
  };
}
