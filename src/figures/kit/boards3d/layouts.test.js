import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUTS, localBox, partBox, pickBoxes, boardExtent } from './layouts.js';
import { DIMS } from './dims.js';
import { BOARD_PARTS as UNO_PARTS } from '../../microcontrollers-arduino/mcuModel.js';
import { partsFor } from '../../raspberry-pi-linux/piModel.js';

const near = (a, b, tol = 0.05) => Math.abs(a - b) <= tol;
const OVERHANG = new Set(['usbB', 'dcJack', 'microUsb', 'usbC', 'microHdmi', 'rj45', 'usbA2', 'avJack', 'module', 'microSd', 'sideButton']);

test('every part type has a box', () => {
  for (const [id, l] of Object.entries(LAYOUTS)) {
    for (const p of l.parts) {
      const b = localBox(p, l.thickness);
      assert.ok(b.w > 0 && b.d > 0 && b.h > 0, `${id}: ${p.t}`);
    }
  }
});

test('parts stay on the board, except sockets that overhang an edge as on the real board', () => {
  for (const [id, l] of Object.entries(LAYOUTS)) {
    for (const p of l.parts) {
      const b = partBox(p, l.thickness);
      const inside = b.x0 >= -0.01 && b.y0 >= -0.01 && b.x1 <= l.w + 0.01 && b.y1 <= l.h + 0.01;
      if (OVERHANG.has(p.t)) assert.ok(b.x0 > -7 && b.y0 > -3 && b.x1 < l.w + 7 && b.y1 < l.h + 3, `${id}: ${p.t} overhangs too far`);
      else assert.ok(inside, `${id}: ${p.t} at ${p.at} leaves the board`);
    }
  }
});

test('turning a part swaps its footprint', () => {
  const p = { t: 'usbC', at: [10, 50] };
  const a = partBox(p);
  const b = partBox({ ...p, rot: -90 });
  assert.ok(near(a.x1 - a.x0, b.y1 - b.y0) && near(a.y1 - a.y0, b.x1 - b.x0));
});

test('Uno: every clickable part of the explorer is modelled', () => {
  const picks = pickBoxes(LAYOUTS.uno);
  for (const part of UNO_PARTS) assert.ok(picks[part.id], `missing ${part.id}`);
});

test('Uno: headers on the 0.1 in grid, D13 where the board artwork says, the 0.16 in gap', () => {
  const [h10, h8] = LAYOUTS.uno.parts.filter((p) => p.t === 'header' && p.female && p.at[1] < 5);
  const pinX = (h, i) => h.at[0] - ((h.n - 1) / 2) * 2.54 + i * 2.54;
  assert.ok(near(pinX(h10, 4), 28.94)); // SCL, SDA, AREF, GND, D13
  assert.ok(near(pinX(h8, 0) - pinX(h10, 9), 0.16 * 25.4, 0.01));
});

test('Pi 4 and Pi 5: every clickable part is modelled, heights from the Pi 4 drawing', () => {
  for (const model of ['pi4', 'pi5']) {
    const picks = pickBoxes(LAYOUTS[model]);
    for (const part of partsFor(model)) assert.ok(picks[part.id], `${model}: missing ${part.id}`);
  }
  const top = (t) => partBox(LAYOUTS.pi4.parts.find((p) => p.t === t)).top;
  assert.equal(top('header'), 8.5);
  assert.equal(top('rj45'), 13.5);
  assert.equal(top('usbA2'), 16.0);
  assert.equal(top('soc'), 2.4);
  assert.equal(DIMS.ffc15.h, 5.5);
});

test('Pi connector centres match the mechanical drawings', () => {
  const xs = (m, t) => LAYOUTS[m].parts.filter((p) => p.t === t).map((p) => p.at[0]);
  assert.deepEqual(xs('pi4', 'microHdmi'), [3.5 + 7.7 + 14.8, 3.5 + 7.7 + 14.8 + 13.5]);
  assert.deepEqual(xs('pi4', 'usbC'), [3.5 + 7.7]);
  assert.deepEqual(xs('pi5', 'microHdmi'), [25.8, 39.2]);
  const ys = (m, t) => LAYOUTS[m].parts.filter((p) => p.t === t).map((p) => 56 - p.at[1]);
  assert.deepEqual(ys('pi4', 'usbA2'), [27, 9]);
  assert.deepEqual(ys('pi4', 'rj45'), [45.75]);
  assert.ok(near(ys('pi5', 'rj45')[0], 10.2));
  // The right-edge sockets overhang by about 3 mm (Pi 5 drawing).
  assert.ok(near(boardExtent(LAYOUTS.pi5).x1, 88, 0.15));
});

test('ESP32 module overhangs the board by its antenna, 6.04 mm (Espressif drawing)', () => {
  const m = partBox(LAYOUTS.esp32.parts.find((p) => p.t === 'module'));
  assert.ok(near(m.x1 - LAYOUTS.esp32.w, 6.04, 0.05));
  assert.ok(near(m.x1 - m.x0, 25.5) && near(m.y1 - m.y0, 18.0));
});
