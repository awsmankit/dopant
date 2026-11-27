// Model for the divider-loading figure. Plain functions so they can be tested and so the figure never
// does arithmetic inline.
export const DIVIDER = { vin: 12, r1: 15000, r2: 10000 };

export const parallel = (a, b) => (a * b) / (a + b);

/** Output of an R1/R2 divider with load RL across R2 (RL = Infinity means unloaded). */
export function loadedOutput(rl, { vin, r1, r2 } = DIVIDER) {
  const bottom = Number.isFinite(rl) ? parallel(r2, rl) : r2;
  return (vin * bottom) / (r1 + bottom);
}

export function errorPercent(rl, d = DIVIDER) {
  const unloaded = loadedOutput(Infinity, d);
  return ((unloaded - loadedOutput(rl, d)) / unloaded) * 100;
}
