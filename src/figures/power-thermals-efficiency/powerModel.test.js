import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOCKS, blockPower, breakEvenReuse, chipPower, claimTflops, clockOnPowerContour, decodeReuse, dennard, dynamicPower,
  dynamicScale, ENERGY_45NM, energyPerMac, energyPerOpPct, energyRatio, facilityPower, FETCH, junctionTemp, layerTheta,
  MAC_PJ, maxClockPct, maxPower, operatingStatus, perWatt, powerPct, temperatureStack, THERMAL,
} from './powerModel.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const thetas = THERMAL.layers.map((l) => l.theta);

test('dynamic power: the 192 W illustration', () => {
  // 10^10 nodes × 0.2 fF × 0.8² V² × 0.1 × 1.5 GHz = 192 W
  near(dynamicPower({ nodes: 1e10, alpha: 0.1, C: 0.2e-15, V: 0.8, f: 1.5e9 }), 192, 1e-9);
});

test('dynamic power scales with V² f (check question 1)', () => {
  const k = dynamicScale(0.85, 1.5, 0.75, 1.3);
  near(k, 0.675, 0.001); // 0.7785 × 0.8667
  near(500 * k, 337.4, 0.1);
});

test('gating: clock gating keeps leakage, power gating removes it', () => {
  const all = chipPower(BLOCKS, {});
  assert.deepEqual(all, { dyn: 76, leak: 24, total: 100 });
  assert.deepEqual(blockPower(BLOCKS[0], 'clock-gated'), { dyn: 0, leak: 4 });
  assert.deepEqual(blockPower(BLOCKS[0], 'power-gated'), { dyn: 0, leak: 0 });
  const twoOff = chipPower(BLOCKS, { mx3: 'clock-gated', mx4: 'clock-gated' });
  assert.deepEqual(twoOff, { dyn: 44, leak: 24, total: 68 });
  const twoDark = chipPower(BLOCKS, { mx3: 'power-gated', mx4: 'power-gated' });
  assert.deepEqual(twoDark, { dyn: 44, leak: 16, total: 60 });
});

test('voltage and frequency: the 0.9 V to 0.75 V worked example', () => {
  near(maxClockPct(0.9), 100);
  near(powerPct(0.9, 100), 100);
  near(maxClockPct(0.75), 83.333, 0.001);
  near(powerPct(0.75, maxClockPct(0.75)), 57.87, 0.01); // 0.833³
  near(energyPerOpPct(0.75), 69.44, 0.01); // 0.833²
  // 1.2 slower units restore throughput at 1.2 × 0.579 = 0.694 of the power
  near((1 / (0.75 / 0.9)) * powerPct(0.75, maxClockPct(0.75)) / 100, 0.694, 0.001);
  // 10 % more voltage and clock: 1.1³ = 1.331 of the power
  near(powerPct(0.99, maxClockPct(0.99)), 133.1, 0.01);
  assert.equal(operatingStatus(0.99, 110), 'power');
  assert.equal(operatingStatus(0.75, 90), 'timing');
  assert.equal(operatingStatus(0.75, 83), 'ok');
  near(clockOnPowerContour(0.75, 100), 144, 1e-9); // 100 / (0.75/0.9)²
});

test('Dennard scaling: constant power density, then doubling', () => {
  const on = dennard(Math.SQRT2, true);
  near(on.perTransistor, 0.5);
  near(on.density, 2);
  near(on.powerDensity, 1);
  const off = dennard(Math.SQRT2, false);
  near(off.perTransistor, 1);
  near(off.powerDensity, 2);
});

test('energy table (Horowitz 2014, 45 nm): ratios in the text', () => {
  const by = Object.fromEntries(ENERGY_45NM.map((e) => [e.id, e]));
  const r = energyRatio(by.dram, by.fmul16);
  near(r.low, 1181.8, 0.1);
  near(r.high, 2363.6, 0.1);
  near(energyRatio(by.sram32k, by.add8).low, 666.67, 0.01);
  near(energyRatio(by.mul32, by.mul8).low, 15.5, 1e-9); // 3.1 / 0.2
  near(energyRatio(by.dram, by.add8).low, 43333.3, 0.1);
});

test('reuse: break-even near a thousand for DRAM and tens for SRAM', () => {
  near(MAC_PJ, 1.5);
  near(breakEvenReuse(FETCH.dram.pj), 866.67, 0.01);
  near(breakEvenReuse(FETCH.sram.pj), 13.33, 0.01);
  const b1 = energyPerMac(decodeReuse(1), FETCH.dram.pj);
  assert.equal(decodeReuse(1), 4);
  near(b1.total, 326.5);
  near(b1.moveShare, 0.9954, 0.0001);
  const even = energyPerMac(breakEvenReuse(FETCH.dram.pj), FETCH.dram.pj);
  near(even.moveShare, 0.5);
});

test('thermal chain: the 80.6 °C worked example', () => {
  near(layerTheta(50e-6, 5, 814e-6), 0.01229, 0.00001);
  near(layerTheta(50e-6, 1, 814e-6), 0.06143, 0.00001);
  near(junctionTemp(700, 30, thetas), 80.61, 0.01);
  near(maxPower(90, 30, thetas), 829.9, 0.1);
  const stack = temperatureStack(700, 30, thetas);
  near(stack[1], 58); // across the cold plate: 700 × 0.040 = 28 K
  near(stack[2], 66.61, 0.01); // TIM: 8.61 K
  near(stack[3], 80.61, 0.01); // die and lid: 14 K
  // check question: 400 W, 0.05 + 0.08 K/W, 35 °C air
  near(junctionTemp(400, 35, [0.05, 0.08]), 87);
  near(maxPower(95, 35, [0.05, 0.08]), 461.5, 0.1);
});

test('TOPS/W claims for one H100 SXM at 700 W', () => {
  const dense16 = claimTflops({ precision: 'fp16', sparse: false, rate: 'peak' });
  assert.equal(dense16, 989.5);
  near(perWatt(dense16, 700).tpw, 1.4136, 0.0001);
  near(perWatt(dense16, 700).pjPerOp, 0.7074, 0.0001);
  near(perWatt(claimTflops({ precision: 'fp16', sparse: true, rate: 'peak' }), 700).tpw, 2.827, 0.001);
  near(perWatt(claimTflops({ precision: 'fp8', sparse: true, rate: 'peak' }), 700).tpw, 5.654, 0.001);
  const sus = perWatt(claimTflops({ precision: 'fp16', sparse: false, rate: 'sustained' }), 700);
  near(sus.tpw, 0.5714, 0.0001);
  near(sus.pjPerOp, 1.75);
  assert.equal(claimTflops({ precision: 'fp8', sparse: false, rate: 'sustained' }), null);
  near(400 / 989.5, 0.404, 0.001); // about 41 % of the dense peak, as the Llama 3 paper reports
});

test('PUE', () => {
  near(facilityPower(20, 1.5) - facilityPower(20, 1.2), 6);
  near(6 * 8760, 52560);
});
