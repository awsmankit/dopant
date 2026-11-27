import { test } from 'node:test';
import assert from 'node:assert/strict';
import { floorplan, utilisationForSide, EXAMPLE } from './floorplanModel.js';

test('reproduces the chapter worked example', () => {
  const f = floorplan(EXAMPLE);
  assert.equal(f.coreArea, 5);
  assert.equal(Math.round(f.width), 2236);
  assert.equal(Number(f.width.toFixed(2)), 2236.07);
  assert.equal(f.rows, 822);
  assert.equal(f.sitesPerRow, 4861);
  assert.equal(f.totalSites, 3995742);
  assert.equal(Number(f.siteArea.toFixed(4)), 1.2512);
  assert.equal(Number(f.offeredArea.toFixed(4)), 4.9995);
  // DEF DIEAREA (0 0) (2256060 2255840) at 1,000 units per µm with a 10 µm margin
  assert.equal(Math.round(f.dieWidth * 1000), 2256060);
  assert.equal(Math.round(f.dieHeight * 1000), 2255840);
});

test('utilisation and side are inverses', () => {
  assert.ok(Math.abs(utilisationForSide(Math.sqrt(5e6)) - 0.4) < 1e-12);
  const f = floorplan({ cellArea: 2, utilisation: 0.8 });
  assert.equal(f.coreArea, 2.5);
  assert.ok(f.rows < 822);
});
