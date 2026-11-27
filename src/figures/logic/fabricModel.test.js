import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLUMNS, ROUTING_SHARE, deviceCounts, floorplan } from './fabricModel.js';

test('chapter: XC7A100T has 15,850 slices = 63,400 LUTs and 126,800 flip-flops; 1.6 logic cells per LUT', () => {
  const c = deviceCounts();
  assert.equal(c.luts, 63400);
  assert.equal(c.ffs, 126800);
  assert.equal(c.cellsPerLut, 1.6);
  assert.equal(c.clbLuts, 8);
  assert.equal(c.clbFfs, 16);
  assert.equal(c.bramKb, 4860);
  assert.equal(c.lut6Bits, 64);
  assert.equal(ROUTING_SHARE.routing + ROUTING_SHARE.logic, 100);
});

test('floorplan: every interior cell is covered exactly once, with clock tiles in the corners and centre', () => {
  const tiles = floorplan();
  const seen = new Map();
  for (const t of tiles) {
    for (let dc = 0; dc < t.w; dc++)
      for (let dr = 0; dr < t.h; dr++) {
        const k = `${t.col + dc},${t.row + dr}`;
        assert.ok(!seen.has(k), `overlap at ${k}`);
        seen.set(k, t.kind);
      }
  }
  for (let col = 0; col < COLUMNS.length; col++) for (let row = 0; row < 8; row++) assert.ok(seen.has(`${col},${row}`));
  assert.equal(tiles.filter((t) => t.kind === 'CMT').length, 3);
  assert.equal(seen.get('-1,-1'), 'CMT');
  assert.equal(seen.get(`${COLUMNS.length},-1`), 'CMT');
});
