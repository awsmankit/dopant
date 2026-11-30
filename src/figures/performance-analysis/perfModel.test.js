import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  amdahl,
  amdahlLimit,
  cpiContributions,
  cycles,
  energyMetrics,
  EXAMPLE_MIX,
  execTime,
  fanOutSlow,
  fixedJobTime,
  geometricMean,
  gustafson,
  harmonicMean,
  layoutFlame,
  MACHINES,
  mean,
  median,
  mips,
  nearestRank,
  offloadRun,
  PROFILE,
  RUNS,
  runStats,
  tValue95,
  wallAndCpu,
  weightedCpi,
} from './perfModel.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const r2 = (x) => Number(x.toFixed(2));

test('iron law: machines A and B', () => {
  const { A, B } = MACHINES;
  near(execTime(A.instructions, A.cpi, A.clockHz), 0.4); // 10^9 × 1.2 ÷ 3 GHz
  near(execTime(B.instructions, B.cpi, B.clockHz), 0.36); // 10^9 × 0.9 ÷ 2.5 GHz
  near(0.4 / 0.36, 1.111, 0.001); // B is 1.11× faster despite the lower clock
  near(cycles(1e9, 1.2), 1.2e9);
});

test('iron law: check question 1 (compiler change)', () => {
  near(execTime(4e9, 1.5, 2e9), 3.0);
  near(execTime(3.2e9, 1.7, 2e9), 2.72);
  near(3.0 / 2.72, 1.103, 0.001);
});

test('MIPS misleads: the faster machine has fewer MIPS', () => {
  const tx = execTime(1e9, 1.5, 2e9);
  const ty = execTime(2e9, 1.0, 2e9);
  near(tx, 0.75);
  near(ty, 1.0);
  assert.equal(Math.round(mips(1e9, tx)), 1333);
  assert.equal(Math.round(mips(2e9, ty)), 2000);
});

test('weighted CPI: the example mix gives 4.4', () => {
  // (5 × 50 + 4 × 25 + 4 × 15 + 3 × 8 + 3 × 2) ÷ 100 = 440 ÷ 100
  near(weightedCpi(EXAMPLE_MIX), 4.4, 1e-12);
  const parts = cpiContributions(EXAMPLE_MIX);
  near(parts[0].part, 2.5); // loads: 0.5 × 5
  near(parts.reduce((n, p) => n + p.part, 0), 4.4, 1e-12);
});

test("weighted CPI: Wikipedia's second example and its run time", () => {
  const mix = [
    { name: 'integer', share: 45000, cycles: 1 },
    { name: 'data transfer', share: 32000, cycles: 2 },
    { name: 'floating point', share: 15000, cycles: 2 },
    { name: 'control', share: 8000, cycles: 2 },
  ];
  near(weightedCpi(mix), 1.55);
  near(execTime(100000, 1.55, 400e6), 0.0003875);
});

test('weighted CPI: check question (50 % at 1, 30 % at 3, 20 % at 2 cycles)', () => {
  near(weightedCpi([{ share: 0.5, cycles: 1 }, { share: 0.3, cycles: 3 }, { share: 0.2, cycles: 2 }]), 1.8);
});

test("Amdahl's law matches the table for p = 0.9", () => {
  assert.equal(r2(amdahl(0.9, 8)), 4.71);
  assert.equal(r2(amdahl(0.9, 64)), 8.77);
  assert.equal(r2(amdahl(0.9, 1024)), 9.91);
  near(amdahlLimit(0.9), 10, 1e-12);
  assert.equal(amdahl(0.9, 1), 1);
  const t = fixedJobTime(0.9, 8);
  near(t.serial + t.parallel, t.total);
  near(1 / t.total, amdahl(0.9, 8));
});

test("Amdahl's law: check questions and common mistakes", () => {
  near(amdahl(0.8, 16), 4.0); // 1 ÷ (0.2 + 0.05)
  near(amdahlLimit(0.8), 5);
  assert.equal(r2(amdahl(0.8, 32)), 4.44);
  assert.equal(r2(amdahl(0.05, 10)), 1.05); // 10× on 5 % of the run
  assert.equal(Number(amdahl(0.95, 100).toFixed(1)), 16.8);
  assert.equal(r2(amdahl(0.2, 4)), 1.18); // a 20 % function made 4× faster: 1 ÷ 0.85
  assert.equal(r2(amdahl(0.35, 2)), 1.21); // matmul 2× faster: 1 ÷ 0.825
  assert.equal(r2(amdahl(0.07, 2)), 1.04); // gelu 2× faster
});

test('accelerator offload: 10 s program, 70 % kernel, 20× faster, 0.5 s transfer', () => {
  const noMove = offloadRun({ total: 10, p: 0.7, factor: 20 });
  near(noMove.time, 3.35);
  assert.equal(r2(noMove.speedup), 2.99);
  assert.equal(r2(noMove.ceiling), 3.33);
  const withMove = offloadRun({ total: 10, p: 0.7, factor: 20, transfer: 0.5 });
  near(withMove.kernel, 0.35);
  near(withMove.time, 3.85);
  assert.equal(r2(withMove.speedup), 2.6);
  assert.equal(r2(withMove.best), 2.86); // 10 ÷ (3 + 0.5), however fast the accelerator
  near(noMove.best, noMove.ceiling);
});

test("Gustafson's scaled speedup", () => {
  near(gustafson(0.1, 64), 57.7);
  near(gustafson(0.05, 100), 95.05);
  assert.equal(gustafson(0.1, 1), 1);
  near(64 - 63 * 0.1, gustafson(0.1, 64)); // the chapter's n − (n − 1) × s form
});

test('wall-clock and CPU time', () => {
  // 1 s on one thread, 2 s of parallel work: CPU time is 3 s whatever happens.
  const a = wallAndCpu({ serial: 1, wait: 0, parallel: 2, threads: 1 });
  assert.deepEqual([a.wall, a.cpu], [3, 3]);
  const b = wallAndCpu({ serial: 1, wait: 2, parallel: 2, threads: 1 });
  assert.deepEqual([b.wall, b.cpu], [5, 3]); // waiting adds wall-clock time only
  const c = wallAndCpu({ serial: 1, wait: 0, parallel: 2, threads: 4 });
  assert.deepEqual([c.wall, c.cpu], [1.5, 3]); // four threads: CPU time is twice the wall-clock time
});

test('repeated runs: the chapter statistics', () => {
  const all = runStats(RUNS);
  near(all.mean, 10.225, 1e-9);
  assert.equal(Number(all.sd.toFixed(3)), 0.218);
  assert.equal(Number(all.ci.toFixed(3)), 0.138);
  near(all.median, 10.2, 1e-12);
  const warm = runStats(RUNS.slice(1));
  assert.equal(Number(warm.mean.toFixed(3)), 10.173);
  assert.equal(Number(warm.sd.toFixed(3)), 0.127);
  assert.equal(Number(warm.ci.toFixed(3)), 0.085);
  near(warm.median, 10.2, 1e-12);
  assert.equal(tValue95(11), 2.201);
  assert.equal(tValue95(10), 2.228);
  assert.ok(Number.isNaN(runStats([10.8]).sd)); // one run has no spread
  assert.throws(() => tValue95(0));
});

test('latency percentiles and the tail', () => {
  const lat = [8, 9, 9, 10, 10, 10, 11, 11, 12, 12, 12, 13, 13, 14, 15, 16, 18, 22, 35, 120];
  near(mean(lat), 19.0);
  assert.equal(median(lat), 12);
  assert.equal(nearestRank(lat, 0.9), 22);
  assert.equal(nearestRank(lat, 0.95), 35);
  assert.equal(nearestRank(lat, 0.99), 120);
  assert.equal(Math.round(fanOutSlow(0.01, 100) * 100), 63);
  assert.equal(Math.round(fanOutSlow(0.0001, 2000) * 100), 18);
  assert.equal(Number(fanOutSlow(0.02, 50).toFixed(3)), 0.636);
  assert.equal(Number((1 - 0.99 ** (1 / 50)).toFixed(4)), 0.0002);
  near(1000 * 0.02, 20); // Little's law: 1000 requests/s × 20 ms
});

test('averaging results', () => {
  // Normalised to A, B's ratios are 10 and 0.1; normalised to B, A's are 0.1 and 10.
  near(mean([10, 0.1]), 5.05);
  near(geometricMean([10, 0.1]), 1, 1e-12);
  assert.equal(Number((1001 / 110).toFixed(1)), 9.1);
  // 100 Gflop in 10, 100 and 40 s: rates 10, 1 and 2.5 Gflop/s.
  near(mean([10, 1, 2.5]), 4.5);
  near(harmonicMean([10, 1, 2.5]), 2, 1e-12);
  near(300 / 150, 2);
  // Check question: P 2 s and 8 s, Q 4 s and 4 s.
  near(mean([2, 0.5]), 1.25);
  near(geometricMean([2, 0.5]), 1, 1e-12);
});

test('energy metrics', () => {
  assert.deepEqual(energyMetrics(100, 1), { energy: 100, edp: 100, ed2p: 100 });
  const y = energyMetrics(60, 1.5);
  near(y.energy, 90);
  near(y.edp, 135);
  near(y.ed2p, 202.5);
  const x6 = energyMetrics(80, 2);
  const y6 = energyMetrics(50, 3);
  assert.deepEqual([x6.energy, x6.edp, x6.ed2p], [160, 320, 640]);
  assert.deepEqual([y6.energy, y6.edp, y6.ed2p], [150, 450, 1350]);
});

test('counter arithmetic in the worked bottleneck example', () => {
  near(8.0e9 / 6.0e9, 1.333, 0.001); // IPC
  near((10e6 / 8.0e9) * 1000, 1.25); // LLC MPKI
  near((80e6 / 8.0e9) * 1000, 10); // branch MPKI
  near((10e6 * 200) / 6.0e9, 0.333, 0.001); // memory bound, at most a third of cycles
  near((80e6 * 15) / 6.0e9, 0.2); // branch cost
  near(amdahl(0.2, Infinity), 1.25);
  assert.equal(r2(amdahl(0.1, Infinity)), 1.11);
});

test('flame graph layout', () => {
  const boxes = Object.fromEntries(layoutFlame(PROFILE).map((b) => [b.name, b]));
  near(boxes.main.self, 0.05);
  near(boxes.train_step.self, 0, 1e-12);
  // alphabetical, packed from the parent's left edge
  assert.equal(boxes.backward.x0, 0);
  near(boxes.forward.x0, 0.4);
  near(boxes.optimizer.x0, 0.9);
  near(boxes.gelu.x0, 0.4);
  near(boxes.layernorm.x0, 0.47);
  near(boxes.matmul.x0, 0.55);
  near(boxes.gemm_kernel.x0, 0.55);
  near(boxes.forward.self, 0, 1e-12);
  near(boxes.matmul.self, 0.02);
  assert.equal(boxes.gemm_kernel.depth, 4);
  for (const b of Object.values(boxes)) assert.ok(b.x0 + b.share <= 1 + 1e-12);
});
