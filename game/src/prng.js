// Ember Spire — deterministic randomness. A seed is a promise: the same number
// always grows the same island, the same veins, the same trees and shards.

/** mulberry32, plus the few helpers world generation keeps asking for. */
const GOLDEN_GAMMA = 0x6d2b79f5; // the 32-bit Weyl constant mulberry32 adds each call

export function seeded(seed) {
  let state = seed >>> 0;
  const unit = () => {
    state = (state + GOLDEN_GAMMA) | 0;
    let z = Math.imul(state ^ (state >>> 15), 1 | state);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
  return {
    unit,
    span: (lo, hi) => lo + unit() * (hi - lo),
    whole: (lo, hi) => lo + Math.floor(unit() * (hi - lo + 1)),
    odds: (p) => unit() < p,
    pick: (list) => list[Math.floor(unit() * list.length)],
  };
}

/** Hash an integer lattice point to [0, 1) without carrying a stream. */
export function lattice(x, z, salt) {
  let h = (salt ^ Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 2D value noise: bilinear with a smoothstep ease. */
export function smoothNoise(x, z, salt) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ex = fx * fx * (3 - 2 * fx);
  const ez = fz * fz * (3 - 2 * fz);
  const a = lattice(ix, iz, salt);
  const b = lattice(ix + 1, iz, salt);
  const c = lattice(ix, iz + 1, salt);
  const d = lattice(ix + 1, iz + 1, salt);
  return a + (b - a) * ex + (c - a) * ez + (a - b - c + d) * ex * ez;
}
