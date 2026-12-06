// A small deterministic random source: the same seed always deals the same registers, so a
// screenshot staged from a seed is the same frame every time it is taken.
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One of `list`, chosen by the random source. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length) % list.length];
}

/** `list` shuffled in place by the random source (Fisher-Yates). */
export function shuffle(random, list) {
  for (let index = list.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    const held = list[index];
    list[index] = list[other];
    list[other] = held;
  }
  return list;
}
