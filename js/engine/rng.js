// シード付き乱数(mulberry32)。状態は state.rng に持つので、同じシードなら同じ展開になる。
export function rand(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randInt(s, min, max) {
  return min + Math.floor(rand(s) * (max - min + 1));
}

export function pick(s, arr) {
  return arr[Math.floor(rand(s) * arr.length)];
}

export function shuffle(s, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newSeed() {
  const a = new Uint32Array(1);
  (globalThis.crypto || { getRandomValues: (x) => { x[0] = (Math.random() * 4294967296) >>> 0; return x; } }).getRandomValues(a);
  return a[0];
}
