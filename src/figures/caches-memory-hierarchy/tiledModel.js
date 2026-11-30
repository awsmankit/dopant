// Main-memory traffic of a tiled N x N matrix multiply C = A x B, as counted in the caches chapter:
// keep a T x T tile of C on chip and, for each of the N / T steps along the shared dimension, load a
// T x T tile of A and of B. Traffic for C itself (N^2) is ignored, as in the chapter.

export const N_DEFAULT = 4096;
export const FP32 = 4;

export const loadsNoReuse = (n) => 2 * n ** 3;
export const loadsPerStep = (t) => 2 * t * t;
export const stepsPerTile = (n, t) => n / t;
export const cTiles = (n, t) => (n / t) ** 2;
export const loadsPerCTile = (n, t) => loadsPerStep(t) * stepsPerTile(n, t);
export const loadsTiled = (n, t) => loadsPerCTile(n, t) * cTiles(n, t);
export const footprintBytes = (t, bytes = FP32) => 3 * t * t * bytes;

/** Largest power-of-two tile size (up to n) whose three tiles fit in `capacity` bytes, or 0 if none. */
export function largestFittingTile(capacity, n = N_DEFAULT, bytes = FP32) {
  let best = 0;
  for (let t = 1; t <= n; t *= 2) if (footprintBytes(t, bytes) <= capacity) best = t;
  return best;
}

/** On-chip memories the chapter mentions, for comparison with the tile footprint. */
export const CAPACITIES = [
  { bytes: 32 * 1024, label: '32 KiB L1 cache' },
  { bytes: 1024 * 1024, label: '1 MiB scratchpad' },
  { bytes: 24 * 1024 * 1024, label: '24 MiB TPU buffer' },
];

export function formatBytes(b) {
  const units = ['B', 'KiB', 'MiB', 'GiB'];
  let v = b;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return `${Number(v.toPrecision(4))} ${units[u]}`;
}

export const formatCount = (n) => Math.round(n).toLocaleString('en-US');
