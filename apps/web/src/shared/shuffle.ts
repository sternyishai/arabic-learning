/** A random integer in [0, max), from the crypto source when there is one */
function randomInt(max: number): number {
  if (globalThis.crypto?.getRandomValues) {
    // rejection sampling, so every value is equally likely
    const limit = Math.floor(0x1_0000_0000 / max) * max;
    const buf = new Uint32Array(1);
    do globalThis.crypto.getRandomValues(buf); while (buf[0] >= limit);
    return buf[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/** Fisher–Yates shuffle into a new array */
export function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * How alike two orders of the same items look: one point for each item in
 * the same place, one for each pair of neighbours kept together (either way round).
 */
export function likeness<K>(a: readonly K[], b: readonly K[]): number {
  const posB = new Map(b.map((k, i) => [k, i]));
  let score = 0;
  a.forEach((k, i) => {
    if (posB.get(k) === i) score++;
    if (i > 0) {
      const p = posB.get(a[i - 1])!;
      if (Math.abs(p - posB.get(k)!) === 1) score++;
    }
  });
  return score;
}

const CANDIDATES = 40;

/**
 * A shuffle that looks clearly different from `current` and from every order
 * in `recent` (e.g. the lesson order and the last few shuffles): among many
 * random orders it keeps the one least like any of them, and never an exact repeat
 * when another order exists.
 */
export function freshShuffle<T, K>(
  current: readonly T[],
  key: (item: T) => K,
  recent: readonly (readonly T[])[] = [],
): T[] {
  if (current.length < 2) return [...current];
  const refs = [current, ...recent].map((o) => o.map(key));
  const seen = new Set(refs.map((r) => JSON.stringify(r)));
  let best: T[] = [];
  let bestScore = Infinity;
  for (let n = 0; n < CANDIDATES; n++) {
    const cand = shuffled(current);
    const keys = cand.map(key);
    // the order on screen counts double: it is what the eye compares with
    const score = refs.reduce((s, r, i) => s + likeness(keys, r) * (i === 0 ? 2 : 1), 0)
      + (seen.has(JSON.stringify(keys)) ? 1000 : 0);
    if (score < bestScore) { best = cand; bestScore = score; }
    if (score === 0) break;
  }
  return best;
}
