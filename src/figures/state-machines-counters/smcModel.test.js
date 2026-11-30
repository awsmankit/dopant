import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPTER_STREAM,
  addOne,
  bin,
  codeOf,
  counterRun,
  detectorNext,
  detectorTrace,
  detectorZ,
  encodingInfo,
  flipFlopsFor,
  nextCount,
  statesFor,
  tickCounter,
} from './smcModel.js';
import { runDetector } from '../logic/seqDetectorModel.js';

test('an n-bit counter has 2ⁿ states and wraps (gate level)', () => {
  assert.equal(statesFor(3), 8);
  assert.equal(statesFor(4), 16);
  const run = counterRun(3, 0, 9).map((s) => s.count);
  assert.deepEqual(run, [0, 1, 2, 3, 4, 5, 6, 7, 0, 1]);
  const run4 = counterRun(4, 13, 4).map((s) => s.count);
  assert.deepEqual(run4, [13, 14, 15, 0, 1]);
  for (let n = 1; n <= 4; n++) {
    for (let v = 0; v < statesFor(n); v++) assert.equal(addOne(n, v).sum, nextCount(n, v));
  }
});

test('the adder drops its carry out at the wrap', () => {
  // 111 + 1 = 1000; the register only keeps 3 bits, so it loads 000.
  assert.deepEqual(addOne(3, 7), { count: 7, sum: 0, carry: 1 });
  assert.deepEqual(addOne(3, 5), { count: 5, sum: 6, carry: 0 });
  assert.equal(bin(5, 3), '101');
});

test('tick counters from the chapter', () => {
  // 100 MHz to 1 Hz: N = 100 000 000; 2²⁶ = 67 108 864 is too small, 2²⁷ = 134 217 728 is enough.
  assert.deepEqual(tickCounter(100e6, 1), { N: 100_000_000, bits: 27, terminal: 99_999_999, hex: '5F5E0FF' });
  // 12 MHz to 1 kHz (1 ms): 12 000 clocks, 14 bits, terminal count 11 999.
  const t = tickCounter(12e6, 1e3);
  assert.equal(t.N, 12_000);
  assert.equal(t.bits, 14);
  assert.equal(t.terminal, 11_999);
});

test('1011 detector: the chapter trace, cycles 1 to 8', () => {
  const mealy = detectorTrace('mealy', CHAPTER_STREAM);
  const moore = detectorTrace('moore', CHAPTER_STREAM);
  assert.deepEqual(
    mealy.slice(0, 8).map((r) => [r.state, r.z]),
    [['S0', 0], ['S0', 0], ['S1', 0], ['S10', 0], ['S101', 1], ['S1', 0], ['S10', 0], ['S101', 1]],
  );
  assert.deepEqual(
    moore.slice(0, 8).map((r) => [r.state, r.z]),
    [['S0', 0], ['S0', 0], ['S1', 0], ['S10', 0], ['S101', 0], ['S1011', 1], ['S10', 0], ['S101', 0]],
  );
  // Mealy says z = 1 in cycles 5, 8 and 12; Moore one cycle later (cycle 13 is after the stream).
  assert.deepEqual(mealy.filter((r) => r.z).map((r) => r.cycle), [5, 8, 12]);
  assert.deepEqual(moore.filter((r) => r.z).map((r) => r.cycle), [6, 9]);
  assert.equal(detectorNext('moore', 'S101', 1), 'S1011');
});

test('Moore output ignores the input; Mealy output does not', () => {
  assert.equal(detectorZ('mealy', 'S101', 1), 1);
  assert.equal(detectorZ('mealy', 'S101', 0), 0);
  assert.equal(detectorZ('moore', 'S1011', 0), 1);
  assert.equal(detectorZ('moore', 'S101', 1), 0);
});

test('the Mealy table agrees with the gate-level machine in the logic folder', () => {
  const ref = runDetector(CHAPTER_STREAM).rows;
  const mine = detectorTrace('mealy', CHAPTER_STREAM);
  assert.deepEqual(mine.map((r) => [r.state, r.z]), ref.map((r) => [r.mealy, r.mealyZ]));
  assert.deepEqual(detectorTrace('moore', CHAPTER_STREAM).map((r) => r.state), ref.map((r) => r.moore));
});

test('k flip-flops hold up to 2ᵏ states', () => {
  assert.equal(flipFlopsFor(2), 1);
  assert.equal(flipFlopsFor(4), 2);
  assert.equal(flipFlopsFor(5), 3);
  assert.equal(flipFlopsFor(8), 3);
  assert.equal(flipFlopsFor(13), 4);
  assert.equal(flipFlopsFor(16), 4);
  // The chapter's numbers: 5 states leave 8 − 5 = 3 codes (binary) or 32 − 5 = 27 (one-hot).
  assert.deepEqual(encodingInfo(5, 'binary'), { flipFlops: 3, codes: 8, unused: 3 });
  assert.deepEqual(encodingInfo(5, 'onehot'), { flipFlops: 5, codes: 32, unused: 27 });
  // Check question: 13 states.
  assert.deepEqual(encodingInfo(13, 'binary'), { flipFlops: 4, codes: 16, unused: 3 });
  assert.deepEqual(encodingInfo(13, 'onehot'), { flipFlops: 13, codes: 8192, unused: 8179 });
  assert.equal(codeOf(2, 5, 'binary'), '010');
  assert.equal(codeOf(0, 4, 'onehot'), '1000');
  assert.equal(codeOf(3, 4, 'onehot'), '0001');
});
