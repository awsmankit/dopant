import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandwidthGBs, ddrGbps, a100Summary, stacksBandwidth } from './hbmModel.js';

// Values printed in the memory-systems chapter.
test('A100 HBM2 numbers match the chapter', () => {
  const s = a100Summary();
  assert.equal(s.rate, 2.43);
  assert.equal(s.pins, 5120);
  assert.equal(Math.round(s.perStackGBs), 311);
  assert.equal(Number(s.totalGBs.toFixed(1)), 1555.2);
  assert.equal(s.perStackGB, 8);
  assert.equal(s.perDieGB, 1);
  assert.equal(s.controllers512, 10);
  assert.equal(Number(stacksBandwidth(5).toFixed(1)), 1555.2);
});

test('JEDEC headline numbers follow from width × rate', () => {
  assert.equal(Number(bandwidthGBs(1024, 6.4).toFixed(1)), 819.2); // HBM3
  assert.equal(bandwidthGBs(2048, 8), 2048); // HBM4
  assert.equal(ddrGbps(1215), 2.43);
});

test('part descriptions quote the model numbers', async () => {
  const { HBM_PARTS } = await import('./hbmModel.js');
  const text = HBM_PARTS.map((p) => p.detail).join(' ');
  assert.match(text, /1 GB \(8 GB per stack ÷ 8 dies\)/);
  assert.match(text, /5,120 data wires of five stacks/);
  assert.match(text, /1,024-bit interface/);
});
