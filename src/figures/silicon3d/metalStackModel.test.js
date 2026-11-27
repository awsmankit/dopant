import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAYERS, layerById, rPerMm, timesMet5, tracksPerMm, tracks, layerBases, wireSegments, viaSites, netShapes, NET, BLOCK, GAP } from './metalStackModel.js';

const round = (v, d) => Number(v.toFixed(d));

test('resistance of 1 mm at minimum width matches the chapter table', () => {
  assert.equal(Math.round(rPerMm(layerById('li1'))), 71765);
  assert.equal(round(rPerMm(layerById('met1')), 1), 892.9);
  assert.equal(Math.round(rPerMm(layerById('met2'))), 893);
  assert.equal(Math.round(rPerMm(layerById('met3'))), 157);
  assert.equal(Math.round(rPerMm(layerById('met4'))), 157);
  assert.equal(round(rPerMm(layerById('met5')), 1), 17.8);
});

test('the chapter ratios: 50× resistance, 10× pitch, 3.4× thickness', () => {
  const m1 = layerById('met1');
  const m5 = layerById('met5');
  // Note: dividing the rounded table values, 892.9 / 17.8, gives 50.16; the chapter's 50.1 is the ratio of
  // the unrounded values (892.86 / 17.81 = 50.13).
  assert.equal(round(rPerMm(m1) / rPerMm(m5), 1), 50.1); // the chapter's 50.1 uses unrounded values
  assert.equal(round(timesMet5(m1), 1), 50.1);
  assert.equal(round(m5.pitch / m1.pitch, 1), 10);
  assert.equal(round(m5.thickness / m1.thickness, 1), 3.4);
  assert.equal(Math.round(tracksPerMm(m1)), 2941);
  assert.equal(Math.round(tracksPerMm(m5)), 294);
});

test('directions alternate as in the SKY130 LEF', () => {
  assert.deepEqual(LAYERS.map((l) => l.dir).join(''), 'vhvhvh');
});

test('scene geometry: tracks, stack heights, the long net', () => {
  assert.equal(tracks(layerById('met5')).length, 2);
  assert.equal(tracks(layerById('met1')).length, 20);
  for (const l of LAYERS) for (const t of tracks(l)) assert.ok(Math.abs(t) + l.minWidth / 2 <= BLOCK / 2);
  const b0 = layerBases(0);
  const b1 = layerBases(1);
  assert.equal(b0.length, LAYERS.length + 1);
  // total metal thickness 3.6 µm plus five gaps
  assert.equal(round(b0[6] - b0[0], 6), round(3.6 + 5 * GAP, 6));
  assert.equal(round(b1[5] - b0[5], 6), 5); // explode adds per gap
  const segs = wireSegments();
  assert.ok(segs.every((s) => s.a >= -BLOCK / 2 - 1e-9 && s.b <= BLOCK / 2 + 1e-9 && s.b > s.a));
  // met4 track of the net is kept free
  assert.ok(!segs.some((s) => s.layer === 4 && Math.abs(s.track - NET.x) < 1e-9));
  // lower layers have shorter wires on average than upper ones
  const avg = (i) => {
    const l = segs.filter((s) => s.layer === i);
    return l.reduce((a, s) => a + s.b - s.a, 0) / l.length;
  };
  assert.ok(avg(1) < avg(3) && avg(3) < avg(5));
  const vias = viaSites(segs);
  assert.ok(vias.length > 20);
  for (const v of vias) assert.ok(v.size <= Math.min(LAYERS[v.below].minWidth, LAYERS[v.below + 1].minWidth));
  const net = netShapes();
  assert.equal(net.vias.length, 8); // four vias up at A, four down at B
  assert.equal(net.lengthUm, 5.2);
});
