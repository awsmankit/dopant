import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PCIE,
  pcieLink,
  linkGBps,
  NVLINK,
  nvlinkPerGpu,
  gbitToGB,
  pathBetween,
  buildTopology,
  topologyStats,
  minBisectionBruteForce,
  hopsFrom,
  TOPOLOGIES,
  TOPOLOGY_SIZES,
  ringAllReduce,
  ringBytesPerGpu,
  ringAllReduceTime,
  crossoverBytes,
  hierarchicalAllReduceTime,
  parallelismPlan,
  layerParams,
} from './interconnectModel.js';

const near = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

test('PCIe: lanes × rate × line code', () => {
  assert.deepEqual(PCIE.map((p) => p.gtps), [2.5, 5, 8, 16, 32, 64, 128]); // each generation doubles from 3.0 on
  near(pcieLink('1.0', 1).dataGBps, 0.25); // 2.5 GT/s × 8/10 / 8
  near(pcieLink('3.0', 1).dataGBps, 0.98462); // 8 × 128/130 / 8
  near(pcieLink('5.0', 16).rawGBps, 64); // the H100's "128 GB/s" is 2 × 64, before encoding
  near(pcieLink('5.0', 16).dataGBps, 63.015);
  near(pcieLink('6.0', 16).dataGBps, 121.0); // Wikipedia's x16 figure
  near(pcieLink('7.0', 16).dataGBps, 242.0);
  near(2 * pcieLink('6.0', 16).rawGBps, 256); // PCI-SIG: "up to 256 GB/s via x16" (both directions)
  near(2 * pcieLink('7.0', 16).rawGBps, 512); // PCI-SIG: "up to 512 GB/s bi-directionally"
  near(linkGBps(32, 4), 16);
});

test('NVLink per GPU, from links × per-link rate', () => {
  const h100 = nvlinkPerGpu(NVLINK.gen4);
  assert.equal(h100.eachWay, 450);
  assert.equal(h100.total, NVLINK.gen4.totalGBps); // 900 GB/s
  assert.equal(h100.perPairGbps, 100); // 25 GB/s over two pairs = 100 Gb/s of data per pair
  const a100 = nvlinkPerGpu(NVLINK.gen3);
  assert.equal(a100.total, 600);
  assert.equal(a100.perPairGbps, 50);
  // NVLink Switch totals on NVIDIA's page are GPUs × per-GPU bandwidth.
  assert.equal(8 * 900, 7200); // 7.2 TB/s for an 8-GPU H100 domain
  near(72 * NVLINK.gen5.totalGBps, 129_600); // "130 TB/s" for NVL72
  assert.equal(72 * NVLINK.gen6.totalGBps, 216_000); // 216 TB/s
  assert.equal(gbitToGB(400), 50);
  near(450 / 50, 9); // scale-up vs scale-out per GPU, each way
  near(450 / pcieLink('5.0', 16).dataGBps, 7.14);
});

test('paths in two 8-GPU servers', () => {
  assert.equal(pathBetween(0, 7).kind, 'scale-up');
  assert.equal(pathBetween(0, 7).eachWayGBps, 450);
  assert.equal(pathBetween(7, 8).kind, 'scale-out');
  assert.equal(pathBetween(7, 8).eachWayGBps, 50);
  assert.equal(pathBetween(3, 3).kind, 'self');
});

test('topology numbers, worked by hand', () => {
  const s = (k, n) => topologyStats(buildTopology(k, n));
  assert.deepEqual(
    [s('ring', 8).links, s('ring', 8).worstHops, s('ring', 8).bisection, s('ring', 8).maxPorts],
    [8, 4, 2, 2],
  );
  assert.deepEqual([s('ring', 64).worstHops, s('ring', 64).bisection], [32, 2]);
  assert.deepEqual([s('torus', 4).links, s('torus', 4).worstHops, s('torus', 4).bisection], [4, 2, 2]);
  assert.deepEqual([s('torus', 8).links, s('torus', 8).worstHops, s('torus', 8).bisection], [12, 3, 4]);
  assert.deepEqual([s('torus', 16).links, s('torus', 16).worstHops, s('torus', 16).bisection], [32, 4, 8]); // 2k with k = 4
  assert.deepEqual([s('torus', 64).links, s('torus', 64).worstHops, s('torus', 64).bisection], [128, 8, 16]);
  assert.deepEqual([s('switch', 16).links, s('switch', 16).worstHops, s('switch', 16).bisection, s('switch', 16).switchPorts], [16, 2, 8, 16]);
  assert.deepEqual([s('fat-tree', 4).links, s('fat-tree', 4).worstHops, s('fat-tree', 4).bisection], [8, 4, 2]);
  assert.deepEqual([s('fat-tree', 16).links, s('fat-tree', 16).worstHops, s('fat-tree', 16).bisection, s('fat-tree', 16).switchPorts], [32, 4, 8, 8]);
  assert.deepEqual([s('fat-tree', 64).links, s('fat-tree', 64).bisection, s('fat-tree', 64).switchPorts, s('fat-tree', 64).switches], [128, 32, 16, 16]);
  // A switched network keeps every trip short; within one leaf it is 2 links.
  assert.equal(hopsFrom(buildTopology('fat-tree', 16), 0)[1], 2);
});

test('the drawn middle cut is a smallest equal split (brute force)', () => {
  for (const [k, n] of [['ring', 8], ['ring', 16], ['torus', 8], ['torus', 16], ['switch', 8], ['fat-tree', 4], ['fat-tree', 8], ['fat-tree', 16]]) {
    const t = buildTopology(k, n);
    assert.equal(topologyStats(t).bisection, minBisectionBruteForce(t), `${k} ${n}`);
  }
});

test('every topology and size builds and is connected', () => {
  for (const k of TOPOLOGIES) {
    for (const n of TOPOLOGY_SIZES) {
      const st = topologyStats(buildTopology(k, n));
      assert.ok(Number.isFinite(st.worstHops), `${k} ${n}`);
      assert.equal(st.gpus, n);
    }
  }
});

test('ring all-reduce, chunk by chunk', () => {
  const { steps, full } = ringAllReduce(4);
  assert.equal(steps.length, 1 + 2 * 3);
  // After the reduce-scatter (3 steps) GPU r owns the full sum of chunk r+1: R0 has B, R1 C, R2 D, R3 A.
  const rs = steps[3];
  assert.equal(rs.phase, 'reduce-scatter');
  for (let r = 0; r < 4; r++) assert.equal(rs.holds[r][(r + 1) % 4], full);
  // Every link carries exactly one chunk per step, and each GPU sends to its right neighbour.
  for (const st of steps.slice(1)) {
    assert.equal(st.sends.length, 4);
    assert.deepEqual(st.sends.map((x) => x.to), [1, 2, 3, 0]);
  }
  // At the end every GPU holds every chunk fully summed.
  const last = steps.at(-1);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) assert.equal(last.holds[r][c], full);
  assert.equal(last.chunksSentPerGpu, 6); // 2(N − 1) chunks of S/N
  for (const n of [2, 3, 5, 6]) {
    const run = ringAllReduce(n);
    for (const row of run.steps.at(-1).holds) for (const c of row) assert.equal(c, run.full, `N = ${n}`);
  }
});

test('ring all-reduce traffic and time (α–β model)', () => {
  assert.equal(ringBytesPerGpu(2, 1), 1);
  assert.equal(ringBytesPerGpu(4, 1), 1.5);
  near(ringBytesPerGpu(1024, 1), 1.998);
  // 8 GPUs in one server, 1 GB, 450 GB/s, α = 1 µs: 3.89 ms + 0.014 ms = 3.90 ms.
  const inServer = ringAllReduceTime({ n: 8, bytes: 1e9, bw: 450e9, alpha: 1e-6 });
  near(inServer.bandwidth * 1e3, 3.8889);
  near(inServer.latency * 1e3, 0.014);
  near(inServer.total * 1e3, 3.9029);
  // Check-yourself question: 64 ranks, 4 MB, 50 GB/s, α = 5 µs.
  const q = ringAllReduceTime({ n: 64, bytes: 4e6, bw: 50e9, alpha: 5e-6 });
  near(q.bandwidth * 1e3, 0.1575);
  near(q.latency * 1e3, 0.63);
  assert.equal(q.limitedBy, 'latency');
  near(crossoverBytes(64, 5e-6, 50e9), 16e6);
  // At the crossover the two terms are equal.
  const x = ringAllReduceTime({ n: 64, bytes: 16e6, bw: 50e9, alpha: 5e-6 });
  near(x.latency, x.bandwidth, 1e-9);
  // A flat ring over 1,024 GPUs pays 2 × 1023 × 5 µs = 10.23 ms of latency alone.
  near(ringAllReduceTime({ n: 1024, bytes: 1e9, bw: 50e9, alpha: 5e-6 }).latency * 1e3, 10.23);
});

test('hierarchical all-reduce, 128 servers of 8 (worked example)', () => {
  const h = hierarchicalAllReduceTime({
    servers: 128,
    perServer: 8,
    bytes: 1e9,
    inner: { bw: 450e9, alpha: 1e-6 },
    outer: { bw: 50e9, alpha: 5e-6 },
  });
  near(h.reduceScatter * 1e3, 1.9514);
  near(h.across.bandwidth * 1e3, 4.9609);
  near(h.across.latency * 1e3, 1.27);
  near(h.total * 1e3, 10.134);
  near(crossoverBytes(128, 5e-6, 50e9), 32e6); // per-GPU shard; 8 × 32 MB = 256 MB of gradient
});

test('parallelism plans for the toy model (8 layers, h = 8,192, s = 4,096, b = 1, BF16, 4 GPUs)', () => {
  assert.equal(layerParams(8192), 805_306_368);
  const dp = parallelismPlan('data');
  assert.equal(dp.weightsPerGpu, 12_884_901_888);
  assert.equal(dp.bytesPerGpu, 19_327_352_832); // 2 × 3/4 × 12.9 GB
  const tp = parallelismPlan('tensor');
  assert.equal(tp.weightsPerGpu, 3_221_225_472);
  assert.equal(tp.perLayer, 402_653_184); // 8 × 4096 × 8192 × 3/4 × 2 bytes
  assert.equal(tp.messages, 32);
  const pp = parallelismPlan('pipeline');
  assert.equal(pp.perBoundary, 67_108_864); // 4096 × 8192 × 2 bytes
  assert.equal(pp.weightsPerGpu, 3_221_225_472);
});

test('worked example: can tensor parallelism cross servers? (t = 8)', () => {
  const m = { layers: 1, h: 8192, s: 4096, b: 1, bytes: 2, gpus: 8 };
  const v = parallelismPlan('tensor', m).perLayer;
  assert.equal(v, 469_762_048); // 470 MB
  const flops = (72 * m.b * m.s * m.h * m.h) / 8;
  near(flops, 2.474e12);
  const compute = flops / 400e12;
  near(compute * 1e3, 6.185);
  near((v / 450e9) * 1e3, 1.044);
  near((v / 50e9) * 1e3, 9.395);
  near(v / compute / 1e9, 75.95);
  // Check-yourself: h = 4,096, s = 2,048, t = 4, 300 TFLOPs.
  const q = parallelismPlan('tensor', { layers: 1, h: 4096, s: 2048, b: 1, bytes: 2, gpus: 4 }).perLayer;
  near(q / 1e6, 100.66);
  const t = (72 * 2048 * 4096 * 4096) / 4 / 300e12;
  near(t * 1e3, 2.0616);
  near(q / t / 1e9, 48.83);
  near((q / 450e9) * 1e3, 0.2237);
});
