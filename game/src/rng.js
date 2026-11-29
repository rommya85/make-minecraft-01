// Deterministic randomness: mulberry32 for generation and effects, and smooth value
// noise for the island's outline. A seed always rebuilds the same island, ore and shards.

export function seeded(seed) {
  let state = seed | 0;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.between = (lo, hi) => lo + next() * (hi - lo);
  next.int = (lo, hi) => Math.floor(next.between(lo, hi + 1));
  next.chance = (p) => next() < p;
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  return next;
}

/** Integer hash to a unit float; stable for any pair of integers and a salt. */
function lattice(ix, iy, salt) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 2D value noise in [0,1] with a smoothstep fade between lattice points. */
export function makeNoise2(seed) {
  const salt = seed | 0;
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = lattice(x0, y0, salt);
    const b = lattice(x0 + 1, y0, salt);
    const c = lattice(x0, y0 + 1, salt);
    const d = lattice(x0 + 1, y0 + 1, salt);
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
  };
}

/** Two octaves of the same noise, still in [0,1], for a less regular coastline. */
export function makeTerrainNoise(seed) {
  const coarse = makeNoise2(seed + 17);
  const fine = makeNoise2(seed + 91);
  return (x, z) => coarse(x * 0.07, z * 0.07) * 0.72 + fine(x * 0.19, z * 0.19) * 0.28;
}
