// A deterministic, simulated wafer bin map. Random defects are sprinkled over a 300 mm wafer at the
// chosen density (the Poisson picture of the yield chapter), plus one particle cluster and a slow ring at
// the rim, so the map shows the patterns the chapter teaches you to read. Each die follows the chapter's
// invented harvesting split: 144 identical units over 432/814 of the die, the rest shared logic that
// must be perfect.
import { poisson } from './yieldModel.js';

export const WAFER_MM = 300;
export const WAFER_R = WAFER_MM / 2;
export const UNITS = 144; // 12 x 12 units per die
export const UNIT_GRID = 12;
export const MIN_UNITS_BIN2 = 132; // a die with at least this many good units ships as bin 2
export const UNIT_FRACTION = 432 / 814; // share of the die area in harvestable units (chapter's split)
export const RIM_MM = 135; // dies reaching beyond this radius run slower (illustrative process gradient)
export const CLUSTER = { x: -62, y: -58, sigma: 10, count: 7 }; // y up: lower-left of the wafer
export const WAFER_AREA_CM2 = (Math.PI * WAFER_R * WAFER_R) / 100;

export const BINS = [
  { id: 'bin1', name: 'Bin 1: full speed, all 144 units', short: 'Bin 1', color: '#2a6b43' },
  { id: 'bin2', name: 'Bin 2: 132 units enabled', short: 'Bin 2', color: '#d9a400' },
  { id: 'bin3', name: 'Bin 3: lower frequency', short: 'Bin 3', color: '#e07020' },
  { id: 'fail', name: 'Fail', short: 'Fail', color: '#b50f27' },
];

/** Small, fast, seeded PRNG (mulberry32) so the same wafer appears on every visit. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A fixed, ordered pool of uniformly spread defect positions. Raising the density takes more of the
// pool, so existing defects stay put and new ones appear.
const POOL = (() => {
  const r = rng(171);
  const pts = [];
  for (let i = 0; i < 1200; i++) {
    const rad = WAFER_R * Math.sqrt(r());
    const ang = 2 * Math.PI * r();
    pts.push({ x: rad * Math.cos(ang), y: rad * Math.sin(ang), kind: 'random' });
  }
  return pts;
})();

const CLUSTER_PTS = (() => {
  const r = rng(7);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  return Array.from({ length: CLUSTER.count }, () => ({
    x: CLUSTER.x + gauss() * CLUSTER.sigma,
    y: CLUSTER.y + gauss() * CLUSTER.sigma,
    kind: 'cluster',
  }));
})();

/** Number of random defects on the wafer at density d0 (per cm²). */
export const defectCount = (d0) => Math.round(d0 * WAFER_AREA_CM2);

export function defects(d0) {
  return [...POOL.slice(0, Math.min(POOL.length, defectCount(d0))), ...CLUSTER_PTS];
}

/** Square dies of the given area, on a grid with one die centred on the wafer, kept if fully on the wafer. */
export function dieGrid(areaMm2) {
  const s = Math.sqrt(areaMm2);
  const n = Math.ceil(WAFER_R / s) + 1;
  const dies = [];
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x0 = i * s - s / 2;
      const y0 = j * s - s / 2;
      const far = Math.hypot(Math.max(Math.abs(x0), Math.abs(x0 + s)), Math.max(Math.abs(y0), Math.abs(y0 + s)));
      if (far <= WAFER_R) dies.push({ i, j, x0, y0, s, far });
    }
  }
  return dies;
}

/** Classifies each die from the defects that land in it. y is measured upward from the wafer centre. */
export function binMap(areaMm2, d0) {
  const dies = dieGrid(areaMm2);
  const pts = defects(d0);
  const unitW = (dies[0]?.s ?? 1) * UNIT_FRACTION;
  for (const d of dies) {
    const hits = pts.filter((p) => p.x >= d.x0 && p.x < d.x0 + d.s && p.y >= d.y0 && p.y < d.y0 + d.s);
    const badUnits = new Set();
    let uncore = 0;
    for (const p of hits) {
      const lx = p.x - d.x0;
      const ly = d.s - (p.y - d.y0); // from the die's top edge
      if (lx < unitW) {
        const col = Math.min(UNIT_GRID - 1, Math.floor((lx / unitW) * UNIT_GRID));
        const row = Math.min(UNIT_GRID - 1, Math.floor((ly / d.s) * UNIT_GRID));
        badUnits.add(row * UNIT_GRID + col);
      } else uncore++;
    }
    const goodUnits = UNITS - badUnits.size;
    const rim = d.far > RIM_MM;
    let bin;
    let reason;
    if (uncore > 0) {
      bin = 'fail';
      reason = 'defect in shared logic';
    } else if (goodUnits < MIN_UNITS_BIN2) {
      bin = 'fail';
      reason = `only ${goodUnits} good units`;
    } else if (rim) {
      bin = 'bin3';
      reason = 'near the rim, runs slower';
    } else if (badUnits.size > 0) {
      bin = 'bin2';
      reason = `${badUnits.size} unit${badUnits.size > 1 ? 's' : ''} switched off`;
    } else {
      bin = 'bin1';
      reason = 'no defects';
    }
    Object.assign(d, {
      hits,
      badUnits: [...badUnits],
      uncore,
      bin,
      reason,
      rim,
      randomFree: !hits.some((p) => p.kind === 'random'),
      inCluster: hits.some((p) => p.kind === 'cluster'),
    });
  }
  const counts = Object.fromEntries(BINS.map((b) => [b.id, dies.filter((d) => d.bin === b.id).length]));
  const total = dies.length;
  const randomFree = dies.filter((d) => d.randomFree).length;
  return {
    dies,
    defects: pts,
    counts,
    total,
    passing: total - counts.fail,
    yield: total ? (total - counts.fail) / total : 0,
    randomFreeFraction: total ? randomFree / total : 0,
    poissonYield: poisson(areaMm2, d0),
  };
}
