import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NUMBERS, formatNumber, substituteNumbers, unknownNumberKeys } from './numbers.js';
import { renderMarkdown } from '../content/markdown.js';

test('every number has a value, a unit field and a source', () => {
  for (const [k, n] of Object.entries(NUMBERS)) {
    assert.equal(typeof n.value, 'number', k);
    assert.equal(typeof n.unit, 'string', k);
    assert.ok(n.source && n.source.length > 10, `${k} needs a source`);
  }
});

test('formatting and substitution', () => {
  assert.equal(formatNumber('a100.memBandwidth'), '1,555 GB/s');
  assert.equal(formatNumber('h100.memBandwidth'), '3.35 TB/s');
  assert.equal(formatNumber('tpuv1.macs'), '65,536');
  assert.equal(substituteNumbers('A100: {{num:a100.memBandwidth}}.'), 'A100: 1,555 GB/s.');
  assert.deepEqual(unknownNumberKeys('{{num:nope.x}} and {{num:a100.sms}}'), ['nope.x']);
  assert.match(renderMarkdown('Peak {{num:a100.fp16Tensor}}.').html, /312 TFLOPS/);
});

test('shared numbers agree with what they derive from', () => {
  // A100 bandwidth: 5 HBM2 stacks x 1024 bits x 2 transfers x 1215 MHz / 8 bits per byte
  assert.equal(Math.round((5 * 1024 * 2 * 1.215e9) / 8 / 1e9), NUMBERS['a100.memBandwidth'].value);
  // A100 FP16 tensor: 108 SMs x 4 tensor cores x 256 FMA x 2 FLOP x 1410 MHz
  assert.equal(Math.round((108 * 4 * 256 * 2 * 1.41e9) / 1e12), NUMBERS['a100.fp16Tensor'].value);
  // TPU v1: 65,536 MACs x 2 x 700 MHz
  assert.equal(Math.round((65536 * 2 * 700e6) / 1e12), NUMBERS['tpuv1.peak'].value);
});
