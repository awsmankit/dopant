import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STAGES, TAPEOUT_T, bugAt, COST_ITEMS, costPerChip, breakEvenVolume, profit, TT, TT_PROCESSES, parseShape, shapeArea,
  nearestShape, smallestShapeFor, ttOrder, ttAnalogPins, WAFER_SPACE, waferSpaceSlot, EUROPRACTICE, areaPriced, routesFor,
  FLOW, PDKS, PATH,
} from './tapeoutModel.js';

const r = (v, d) => Number(v.toFixed(d));

test('break-even = NRE / (price − unit cost), hand-worked', () => {
  // the figure's default: $50M NRE, $250 price, $50 unit cost -> 50,000,000 / 200 = 250,000
  assert.equal(breakEvenVolume(50e6, 250, 50), 250_000);
  // $10M NRE at the same margin -> 50,000
  assert.equal(breakEvenVolume(10e6, 250, 50), 50_000);
  // check question: $30M NRE, $170 price, $50 unit -> 30,000,000 / 120 = 250,000; margin $60 -> 500,000
  assert.equal(breakEvenVolume(30e6, 170, 50), 250_000);
  assert.equal(breakEvenVolume(30e6, 110, 50), 500_000);
  // no margin, no break-even
  assert.equal(breakEvenVolume(1e6, 50, 50), Infinity);
  assert.equal(breakEvenVolume(1e6, 40, 50), Infinity);
  // at the break-even volume profit is zero and cost per chip equals the price
  assert.equal(profit(250_000, 50e6, 250, 50), 0);
  assert.equal(costPerChip(250_000, 50e6, 50), 250);
  assert.equal(profit(100_000, 50e6, 250, 50), -30e6);
});

test('NRE spread over volume: cost per chip = NRE / n + unit cost', () => {
  assert.equal(costPerChip(10_000, 50e6, 50), 5_050);
  assert.equal(costPerChip(1_000_000, 50e6, 50), 100);
  assert.equal(costPerChip(1, 2e6, 3), 2_000_003);
});

test('Tiny Tapeout: tile areas from tile_sizes.yaml and the calculator prices', () => {
  assert.equal(r(shapeArea('sky', '1x1'), 4), 0.018); // 161.00 × 111.52 µm = 17,954.72 µm²
  assert.equal(r(shapeArea('ihp', '1x1'), 4), 0.0313); // 202.08 × 154.98 = 31,318.36 µm²
  assert.equal(r(shapeArea('gf', '1x1'), 4), 0.0557); // 346.64 × 160.72 = 55,711.98 µm²
  assert.equal(r(shapeArea('gf', '4x8'), 3), 2.247); // 1440.32 × 1560.16
  assert.equal(r(shapeArea('sky', '8x4'), 3), 0.705); // 1378.16 × 511.36 = 704,736 µm²
  assert.deepEqual(parseShape('8x2'), { cols: 8, rows: 2, tiles: 16 });
  // calculator, 30 Nov 2026: 1 digital tile 70 € + kit 300 € + shipping 15 € = 385 €; individual kit 100 € -> 185 €
  assert.equal(ttOrder(1), 385);
  assert.equal(ttOrder(1, true), 185);
  assert.equal(ttOrder(2), 455); // analog minimum of two tiles
  assert.equal(ttOrder(2, true), 255);
  assert.equal(ttAnalogPins(2), 80);
  assert.equal(ttAnalogPins(4), 280);
  // € per mm² of one tile: 70 / area
  assert.equal(Math.round(TT.tilePrice / shapeArea('sky', '1x1')), 3899);
  assert.equal(Math.round(TT.tilePrice / shapeArea('gf', '1x1')), 1256);
});

test('Tiny Tapeout: picking shapes', () => {
  assert.equal(smallestShapeFor('gf', 0.05), '1x1');
  assert.equal(smallestShapeFor('gf', 0.1), '1x2'); // 0.1128 mm², two tiles
  assert.equal(smallestShapeFor('gf', 2.2), '4x8');
  assert.equal(smallestShapeFor('gf', 4), null); // 4 mm² is about 72 one-tile areas: wrong unit
  assert.equal(nearestShape('sky', 2, 2), '2x2');
  assert.equal(nearestShape('sky', 2, 1), '1x1'); // no 2x1 on SKY130; 1x1 and 2x2 are equally near, first listed wins
  assert.equal(nearestShape('gf', 4, 7), '4x6'); // 4x6 and 4x8 are equally near, first listed wins
  for (const p of Object.keys(TT_PROCESSES)) assert.ok(TT_PROCESSES[p].shapes['1x1']);
});

test('wafer.space Run 3 slots and the worked example', () => {
  assert.equal(WAFER_SPACE.slots.length, 4);
  for (const s of WAFER_SPACE.slots) {
    assert.ok(Math.abs(s.die[0] * s.die[1] - s.dieArea) < 0.05, s.id); // die dimensions match the stated area
    assert.ok(s.core < s.usable && s.usable < s.dieArea, s.id);
  }
  assert.equal(waferSpaceSlot(1.5).price, 3000);
  assert.equal(waferSpaceSlot(3.1).id, 'halfw'); // 3.1 mm² core -> 0.5 × 1 slot
  assert.equal(waferSpaceSlot(3.1).price + WAFER_SPACE.cob, 6500); // $6.50 per packaged die
  assert.equal(r(3.1 / waferSpaceSlot(3.1).core, 3), 0.695);
  assert.equal(waferSpaceSlot(13), null);
  assert.equal(waferSpaceSlot(13, false).id, 'full'); // with no default pad ring, 19.65 mm² is usable
  assert.equal(WAFER_SPACE.slots[3].price / WAFER_SPACE.diesPerSlot, 8);
  assert.equal(r(WAFER_SPACE.slots[3].price / WAFER_SPACE.slots[3].dieArea, 1), 397.6);
  assert.equal(Math.round(WAFER_SPACE.slots[3].price / WAFER_SPACE.slots[3].core), 619);
});

test('Europractice minimum areas and the price ladder', () => {
  assert.equal(areaPriced(4, EUROPRACTICE.gf180), 5478); // 6 mm² minimum × 913 €
  assert.equal(areaPriced(10, EUROPRACTICE.gf180), 9130);
  assert.equal(areaPriced(4, { ...EUROPRACTICE.gf180, perMm2: EUROPRACTICE.gf180.discounted }), 4980);
  assert.equal(areaPriced(0.5, EUROPRACTICE.sg13g2), 5840); // 0.8 mm² minimum × 7,300 €
  assert.equal(areaPriced(2, EUROPRACTICE.sg13g2), 14600);
  const at = (area) => Object.fromEntries(routesFor(area).map((x) => [x.id, x.price]));
  assert.deepEqual(at(0.05), { tt: 385, ws: 3000, cf: 14950, ep: 5478, ihp: 5840 });
  assert.deepEqual(at(4), { tt: null, ws: 5000, cf: 14950, ep: 5478, ihp: 29200 });
  assert.deepEqual(at(14), { tt: null, ws: null, cf: 14950, ep: 12782, ihp: 102200 });
  assert.equal(at(20).cf, null);
});

test('timeline, cost cards, flow and path are well formed', () => {
  assert.equal(bugAt(TAPEOUT_T - 1).after, false);
  assert.equal(bugAt(TAPEOUT_T + 1).after, true);
  for (const s of STAGES) assert.equal(Boolean(s.after), s.start >= TAPEOUT_T, s.id);
  assert.equal(COST_ITEMS.filter((c) => c.kind === 'nre').length, 5);
  assert.equal(COST_ITEMS.filter((c) => c.kind === 'unit').length, 4);
  assert.equal(new Set(FLOW.map((f) => f.id)).size, FLOW.length);
  assert.equal(PDKS.length, 3);
  assert.equal(PATH.length, 6);
});
