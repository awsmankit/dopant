import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CELL, LAYERS, shapes, sitesWide, cellArea, PIN_A } from './inv1CellModel.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;

test('cell outline matches the chapter: 1.38 × 2.72 µm, three 0.46 µm sites, one row high', () => {
  assert.equal(CELL.width, 1.38);
  assert.equal(CELL.height, 2.72);
  assert.ok(near(sitesWide(), 3));
  assert.equal(Number(cellArea().toFixed(4)), 3.7536); // 3 sites × 1.2512 µm² from the floorplan example
});

test('met1 rails are 0.48 µm tall, centred on the bottom and top cell edges', () => {
  const rails = shapes().filter((s) => s.layer === 'met1');
  assert.equal(rails.length, 2);
  for (const s of rails) {
    assert.ok(s.exact);
    assert.ok(near(s.y1 - s.y0, 0.48));
    assert.ok(near(s.x1 - s.x0, CELL.width));
  }
  const vgnd = rails.find((s) => s.name === 'VGND');
  const vpwr = rails.find((s) => s.name === 'VPWR');
  assert.ok(near((vgnd.y0 + vgnd.y1) / 2, 0));
  assert.ok(near((vpwr.y0 + vpwr.y1) / 2, CELL.height));
});

test('input A is a 0.33 × 0.24 µm li1 rectangle', () => {
  const a = shapes().find((s) => s.name === 'A');
  assert.equal(a.layer, 'li1');
  assert.ok(near(a.x1 - a.x0, PIN_A.w) && near(a.y1 - a.y0, PIN_A.h));
});

test('layers and GDS numbers follow the chapter table', () => {
  assert.deepEqual(
    LAYERS.map((l) => `${l.id} ${l.gds} ${l.colour}`),
    ['nwell 64/20 green', 'diff 65/20 bright green', 'poly 66/20 red', 'li1 67/20 pale orange', 'mcon 67/44 grey', 'met1 68/20 blue'],
  );
  for (const s of shapes()) assert.ok(LAYERS.some((l) => l.id === s.layer));
  // only the shapes the chapter gives are marked exact
  assert.deepEqual(shapes().filter((s) => s.exact).map((s) => s.name).sort(), ['A', 'VGND', 'VPWR']);
  // poly crosses both diffusions (that is what makes the two transistors)
  const poly = shapes().find((s) => s.layer === 'poly');
  for (const d of shapes().filter((s) => s.layer === 'diff')) assert.ok(poly.y0 < d.y0 && poly.y1 > d.y1 && poly.x0 > d.x0 && poly.x1 < d.x1);
});
