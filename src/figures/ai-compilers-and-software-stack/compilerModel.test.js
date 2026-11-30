import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  attentionFlop,
  bigTile,
  captureBlock,
  chainTraffic,
  chipCoverage,
  FUSION_EXAMPLES,
  HLO_INTERMEDIATE_BYTES,
  LOWERING,
  mlpBlockKernels,
  RIDGE,
  schedule,
  STACK,
  tileForRidge,
  tileTraffic,
} from './compilerModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('H100 datasheet ridge point: 989.5 TFLOPS / 3.35 TB/s ≈ 295 FLOP per byte', () => {
  near(RIDGE, 295.37, 0.01);
});

test('the stack runs from model code to the chip', () => {
  assert.equal(STACK[0].id, 'model');
  assert.equal(STACK.at(-1).id, 'chip');
  assert.equal(new Set(STACK.map((s) => s.id)).size, STACK.length);
});

test('graph capture: eager, one graph, and graph breaks', () => {
  const eager = captureBlock(new Set(), true);
  assert.equal(eager.kernels.length, 6);
  assert.equal(eager.roundTrips, 5);
  const whole = captureBlock(new Set());
  assert.equal(whole.graphs.length, 1);
  assert.deepEqual(whole.kernels, [[0], [1, 2], [3], [4, 5]]);
  assert.equal(whole.roundTrips, 3);
  // A break between the bias add and GELU splits their fused kernel.
  const split = captureBlock(new Set([1]));
  assert.equal(split.graphs.length, 2);
  assert.deepEqual(split.kernels, [[0], [1], [2], [3], [4, 5]]);
  assert.equal(split.roundTrips, 4);
  // A break where a kernel boundary already is costs a trip to Python but no extra kernel.
  const free = captureBlock(new Set([2]));
  assert.equal(free.graphs.length, 2);
  assert.equal(free.kernels.length, 4);
});

test('fusion: matmul, bias and GELU on 8,192 × 8,192 bf16', () => {
  const ops = FUSION_EXAMPLES.mlp.ops;
  const unfused = chainTraffic(ops, [false, false]);
  const fused = chainTraffic(ops, [true, true]);
  assert.equal(ops[0].out, 134_217_728); // 134.2 MB per tensor
  assert.equal(unfused.bytes, 939_540_480); // x, W, b read; y written and read twice; y3 written
  assert.equal(fused.bytes, 402_669_568);
  assert.equal(unfused.bytes - fused.bytes, 536_870_912); // 537 MB saved = 4 × 134.2 MB
  assert.equal(unfused.kernels, 3);
  assert.equal(fused.kernels, 1);
  near(unfused.timeUs - fused.timeUs, 160.26, 0.01, 'µs saved at 3.35 TB/s');
});

test('fusion: attention for one head, 4,096 tokens, d = 128, fp16', () => {
  const ops = FUSION_EXAMPLES.attention.ops;
  const unfused = chainTraffic(ops, [false, false]);
  const half = chainTraffic(ops, [true, false]);
  const flash = chainTraffic(ops, [true, true]);
  assert.equal(ops[0].out, 33_554_432); // S is 33.6 MB
  assert.equal(unfused.bytes, 138_412_032); // 4 × 33.6 MB of S and P + 4 × 1.05 MB of Q, K, V, O
  assert.equal(half.bytes, 71_303_168);
  assert.equal(flash.bytes, 4_194_304); // only Q, K, V and O
  assert.equal(unfused.bytes / flash.bytes, 33);
  near(unfused.timeUs, 41.32, 0.01);
  assert.equal(attentionFlop(), 8_589_934_592); // 8.6 GFLOP
});

test('lowering: the optimised HLO has two fusions and a 262 kB intermediate', () => {
  const hlo = LOWERING.at(-1);
  assert.equal(hlo.groups.length, 2);
  assert.equal(HLO_INTERMEDIATE_BYTES, 262_144);
  for (const step of LOWERING) for (const g of step.groups) assert.ok(g.to < step.nodes.length);
});

test('tiling: the measured 256³ fp32 load counts', () => {
  const rows = [
    [16, 2_097_152, 8_650_752],
    [32, 1_048_576, 4_456_448],
    [64, 524_288, 2_359_296],
    [128, 262_144, 1_310_720],
  ];
  for (const [t, loads, bytes] of rows) {
    const r = tileTraffic({ m: 256, n: 256, k: 256, t, inBytes: 4, outBytes: 4 });
    assert.equal(r.loads, loads);
    assert.equal(r.bytes, bytes);
  }
  near(tileTraffic({ m: 256, n: 256, k: 256, t: 128, inBytes: 4, outBytes: 4 }).intensity, 25.6, 1e-9);
});

test('tiling: the 4,096³ fp16 multiply', () => {
  near(bigTile(64).bytes / 1e9, 4.33, 0.005);
  near(bigTile(64).intensity, 31.8, 0.05);
  near(bigTile(128).intensity, 63.0, 0.05);
  near(bigTile(256).intensity, 124.1, 0.05);
  assert.equal(bigTile(128).accBytes, 65_536); // 64 KiB of fp32 accumulators
  assert.equal(bigTile(256).accBytes, 262_144); // 256 KiB, a whole SM register file
  near(tileForRidge(), 636.7, 0.1);
  assert.ok(bigTile(512).intensity < RIDGE && bigTile(1024).intensity > RIDGE);
});

test('launches: big kernels hide launch cost, short kernels expose it', () => {
  const big = mlpBlockKernels(8192);
  assert.equal(big[1].bytes, 536_870_912);
  near(big[1].us, 160.26, 0.01);
  const s = schedule(big, 5);
  near(s.total, 336.52, 0.01);
  near(s.idle, 7, 1e-9); // 5 µs before the first kernel, 2 µs before the second
  const small = mlpBlockKernels(1024);
  assert.ok(small.every((k) => k.us === 3)); // 8.4 MB of weights is 2.5 µs, under the 3 µs floor
  const s2 = schedule(small, 5);
  assert.equal(s2.total, 28);
  assert.equal(s2.idle, 13);
  const g = schedule(small, 5, true);
  assert.equal(g.total, 20);
  assert.equal(g.idle, 5);
});

test('a new chip: what runs where', () => {
  assert.equal(chipCoverage({}).count, 0);
  assert.equal(chipCoverage({ library: true, compiler: true }).count, 0); // no driver, nothing runs
  const lib = chipCoverage({ driver: true, library: true });
  assert.equal(lib.count, 4);
  assert.equal(lib.hostRuns, 5);
  assert.equal(lib.transfers, 10);
  const all = chipCoverage({ driver: true, compiler: true });
  assert.equal(all.count, 11);
  assert.equal(all.transfers, 0);
});
