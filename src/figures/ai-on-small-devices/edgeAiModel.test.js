import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARDS, ESP_PERSON, FRAME_30FPS, IMAGE_CONV, KB, KWS_PARAMS, MB, GB, TARGETS, TFLM_VWW_CYCLES, YESNO_DENSE,
  convMacs, convOut, convWeights, denseMacs, denseParams, fits, fmtBytes, fmtTime, inferenceSeconds, int8View,
  modelBytes, placement, quantize, scaleFor, DEMO_WEIGHTS, DEMO_DRAGGED,
} from './edgeAiModel.js';

const board = (id) => BOARDS.find((b) => b.id === id);
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('lesson 1: only the on-device model works offline and keeps the data at home', () => {
  assert.equal(placement('device', false).works, true);
  assert.equal(placement('cloud', true).works, true);
  assert.equal(placement('cloud', false).works, false);
  assert.equal(placement('device', true).dataStaysHome, true);
  assert.equal(placement('cloud', true).dataStaysHome, false);
});

test('lesson 2: bytes = parameters × bytes per parameter', () => {
  assert.equal(modelBytes(1000, 'float32'), 4000);
  assert.equal(modelBytes(1000, 'int8'), 1000);
  // The MLPerf Tiny keyword model: 38,600 parameters.
  assert.equal(modelBytes(KWS_PARAMS, 'float32'), 154_400);
  assert.equal(modelBytes(KWS_PARAMS, 'int8'), 38_600);
  // int8 is 4× smaller.
  assert.equal(modelBytes(KWS_PARAMS, 'float32') / modelBytes(KWS_PARAMS, 'int8'), 4);
});

test('lesson 2: board memories from the datasheets, and what fits', () => {
  assert.equal(board('uno').store, 32_768);
  assert.equal(board('uno').work, 2048);
  assert.equal(board('pico').store, 2_097_152);
  assert.equal(board('pico').work, 264 * 1024);
  assert.equal(board('esp32').work, 520 * 1024);
  assert.equal(board('pi5').store, 8 * 1024 ** 3);
  // Even the int8 keyword model (38,600 bytes) is bigger than the Uno's 32,768 bytes of flash.
  assert.equal(fits(38_600, board('uno')), false);
  assert.equal(fits(154_400, board('pico')), true);
  // A billion float32 parameters (4 GB) is too much for every microcontroller, fine for an 8 GB Pi 5.
  assert.equal(fits(modelBytes(1e9, 'float32'), board('esp32')), false);
  assert.equal(fits(modelBytes(1e9, 'float32'), board('pi5')), true);
  assert.equal(fits(modelBytes(3e9, 'float32'), board('pi5')), false); // 12 GB
  assert.equal(fits(modelBytes(3e9, 'int8'), board('pi5')), true); // 3 GB
});

test('lesson 3: int8 with the largest weight mapped to 127', () => {
  const scale = scaleFor([...DEMO_WEIGHTS, DEMO_DRAGGED]);
  near(scale, 0.5 / 127, 1e-12); // 0.003937
  assert.equal(quantize(0.5, scale), 127);
  assert.equal(quantize(-0.5, scale), -127);
  const v = int8View(0.11, scale); // 0.11 ÷ 0.003937 = 27.94, rounds to 28
  assert.equal(v.q, 28);
  near(v.back, 0.11024, 1e-5);
  near(v.error, 0.00024, 1e-5);
  // The error is never more than half a step.
  for (let w = -0.5; w <= 0.5; w += 0.0137) assert.ok(Math.abs(int8View(w, scale).error) <= scale / 2 + 1e-12);
  // One big weight stretches the steps for every other weight.
  const wide = scaleFor([...DEMO_WEIGHTS, 2]);
  near(wide / scale, 4, 1e-9);
  assert.equal(quantize(0.03, scale), 8); // 7.62 rounds to 8
  assert.equal(quantize(0.03, wide), 2); // 1.905 rounds to 2
});

test('lesson 4: a dense layer does inputs × outputs MACs', () => {
  assert.equal(denseMacs(3, 2), 6);
  assert.equal(denseMacs(YESNO_DENSE.inputs, YESNO_DENSE.outputs), 7840); // 1,960 × 4
  assert.equal(denseParams(1960, 4), 7844);
  assert.equal(denseMacs(4096, 4096), 16_777_216);
});

test('lesson 5: a convolution does out_h × out_w × out_c × k_h × k_w × in_c MACs', () => {
  assert.equal(convOut(12, 3), 10);
  assert.equal(convOut(96, 3), 94);
  // The drawn example: 12 × 12 grey image, 3 × 3 kernel, 8 output channels.
  const small = { outH: 10, outW: 10, outC: 8, kH: 3, kW: 3, inC: 1 };
  assert.equal(convMacs(small), 7200);
  assert.equal(convWeights(small), 72);
  // The chapter's 96 × 96 example: 94 × 94 × 8 × 3 × 3 × 1.
  assert.equal(convMacs(IMAGE_CONV), 636_192);
  assert.equal(convWeights(IMAGE_CONV), 72);
  // A colour input triples the work: 3 input channels.
  assert.equal(convMacs({ ...IMAGE_CONV, inC: 3 }), 1_908_576);
  assert.equal(convMacs({ outH: 2, outW: 2, outC: 1, kH: 2, kW: 2, inC: 1 }), 16);
});

test('lesson 6: time ≈ MACs ÷ MACs per second', () => {
  const rate = (id) => TARGETS.find((t) => t.id === id).rate;
  assert.equal(rate('uno'), 16e6);
  assert.equal(rate('hat13'), 6.5e12);
  near(inferenceSeconds(636_192, rate('uno')), 0.039762, 1e-6); // 39.8 ms, slower than one 30 fps frame
  assert.ok(inferenceSeconds(636_192, rate('uno')) > FRAME_30FPS);
  near(inferenceSeconds(636_192, rate('esp32')), 0.0026508, 1e-7); // 2.65 ms
  near(inferenceSeconds(636_192, rate('hat13')), 97.9e-9, 0.1e-9); // about 98 ns
  near(inferenceSeconds(7840, rate('uno')), 0.00049, 1e-9); // 0.49 ms
  near(FRAME_30FPS * 1000, 33.33, 0.01);
});

test('measured numbers: optimized code is many times faster on the same chip', () => {
  const esp = ESP_PERSON[0];
  near(esp.plainMs / esp.tunedMs, 10.75, 0.01);
  near((TFLM_VWW_CYCLES.optimized / TFLM_VWW_CYCLES.clock) * 1000, 50.6, 0.05);
  near((TFLM_VWW_CYCLES.reference / TFLM_VWW_CYCLES.clock) * 1000, 197.8, 0.05);
});

test('formatting', () => {
  assert.equal(fmtBytes(38_600), '37.7 KB');
  assert.equal(fmtBytes(2 * MB), '2 MB');
  assert.equal(fmtBytes(8 * GB), '8 GB');
  assert.equal(fmtBytes(32 * KB), '32 KB');
  assert.equal(fmtTime(0.039762), '39.8 ms');
  assert.equal(fmtTime(97.9e-9), '97.9 ns');
});
