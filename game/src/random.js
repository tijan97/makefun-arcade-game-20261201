// Seeded randomness for EMBER RUSH: a tiny mulberry32 generator plus the helpers
// the world uses. Screenshots pass ?seed=N so every shot renders the same sky;
// live play seeds from Math.random so no two runs are alike.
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

// A float in [min, max).
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// An integer in [min, max] inclusive.
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one element of an array.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A stable starfield for a seed: 110 stars with position, size and twinkle phase.
export function makeStarfield(seed, width, height) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: rng() * width,
      y: rng() * height,
      r: 0.6 + rng() * 1.7,
      phase: rng() * Math.PI * 2,
      speed: 0.6 + rng() * 1.8,
    });
  }
  return stars;
}
