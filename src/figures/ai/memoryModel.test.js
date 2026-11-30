import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, onChipBytes, fastestThatFits, WORKING_SETS } from './memoryModel.js';

test('A100 hierarchy numbers match the chapter', () => {
  const by = Object.fromEntries(LEVELS.map((l) => [l.id, l]));
  assert.equal(by.reg.total / 1024, 27648);
  assert.equal(Number((by.reg.total / by.l2.total).toFixed(3)), 0.675);
  assert.equal(by.l2.total / 1024, 40960);
  assert.equal(Math.round(onChipBytes() / 1024 / 1024), 87);
  // "about 87 MiB ... which is 0.7% of the weights"
  assert.equal(Number(((onChipBytes() / WORKING_SETS[2].bytes) * 100).toFixed(1)), 0.7);
  assert.equal(Number((WORKING_SETS[2].bytes / 1e9).toFixed(1)), 12.9);
  assert.equal(Number((WORKING_SETS[3].bytes / 1e9).toFixed(1)), 128.8);
  assert.equal(fastestThatFits(8192).id, 'reg');
  assert.equal(fastestThatFits(WORKING_SETS[1].bytes).id, 'hbm');
  assert.equal(fastestThatFits(WORKING_SETS[3].bytes).id, 'host');
});

test('interface bandwidth = width x rate', async () => {
  const { interfaceGBs, pinsFor } = await import('./memoryModel.js');
  assert.equal(Number(interfaceGBs(5120, 2.43).toFixed(1)), 1555.2);
  assert.equal(interfaceGBs(384, 24), 1152);
  assert.equal(Math.round(interfaceGBs(1024, 2.43)), 311);
  assert.deepEqual([interfaceGBs(32, 19), interfaceGBs(32, 24)], [76, 96]);
  assert.equal(Number((interfaceGBs(1024, 9.2) / 1000).toFixed(1)), 1.2);
  assert.equal(Math.round(pinsFor(1555, 24)), 518);
});
