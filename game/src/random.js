// A small seeded random source (mulberry32) so a screenshot seed always stages the same
// match, and the crowd, the kickoff scatter and the AI's choices stay reproducible.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value in [min, max) from a seeded source. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one entry of `list` from a seeded source. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** Clamp `v` into [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Length of a 2D vector. */
export function length(x, y) {
  return Math.hypot(x, y);
}

/** Move `v` toward `target` by at most `maxDelta`. */
export function approach(v, target, maxDelta) {
  if (v < target) return Math.min(target, v + maxDelta);
  return Math.max(target, v - maxDelta);
}
