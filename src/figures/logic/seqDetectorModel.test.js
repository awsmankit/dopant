import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_STREAM, MEALY_EDGES, mealyGates, runDetector } from './seqDetectorModel.js';

test("the chapter's gate equations implement every Mealy arrow", () => {
  for (const [from, x, to, z] of MEALY_EDGES) assert.deepEqual(mealyGates(from, x), { next: to, z }, `${from} on ${x}`);
});

test("the chapter's 8-cycle trace", () => {
  const { rows } = runDetector(CHAPTER_STREAM);
  const want = [
    [0, 'S0', 0, 'S0', 0],
    [1, 'S0', 0, 'S0', 0],
    [0, 'S1', 0, 'S1', 0],
    [1, 'S10', 0, 'S10', 0],
    [1, 'S101', 1, 'S101', 0],
    [0, 'S1', 0, 'S1011', 1],
    [1, 'S10', 0, 'S10', 0],
    [1, 'S101', 1, 'S101', 0],
  ];
  want.forEach(([x, mealy, mz, moore, oz], i) => assert.deepEqual(rows[i], { cycle: i + 1, x, mealy, mealyZ: mz, moore, mooreZ: oz }));
  // the overlapping match ending at cycle 12: Mealy in cycle 12, Moore in cycle 13
  const r13 = runDetector([...CHAPTER_STREAM, 0]).rows;
  assert.equal(r13[11].mealyZ, 1);
  assert.equal(r13[11].mooreZ, 0);
  assert.equal(r13[12].mooreZ, 1);
});

test('both machines agree with a direct string search on random streams (Moore one cycle late)', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) >> 16) & 1;
  for (let k = 0; k < 200; k++) {
    const s = Array.from({ length: 30 }, rnd);
    const { rows } = runDetector(s);
    rows.forEach((r, i) => {
      const match = i >= 3 && s.slice(i - 3, i + 1).join('') === '1011' ? 1 : 0;
      assert.equal(r.mealyZ, match);
      if (i + 1 < rows.length) assert.equal(rows[i + 1].mooreZ, match);
    });
  }
});
