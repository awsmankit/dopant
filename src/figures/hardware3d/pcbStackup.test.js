import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ozToGramsPerM2, ozToMicron, nominalMicron, LAYERS, VIAS, viaSpans, viaConnects, viaVisibleFrom, layerDetail } from './pcbStackup.js';

// The chapter's arithmetic: 28.35 g per 0.0929 m² is 305 g/m², which at 8.96 g/cm³ is 34 µm ("about 35").
test('copper weight conversion matches the chapter', () => {
  assert.equal(Math.round(ozToGramsPerM2(1)), 305);
  assert.equal(Math.round(ozToMicron(1)), 34);
  assert.ok(ozToMicron(1) >= 34.0 && ozToMicron(1) <= 35.6);
  assert.equal(nominalMicron(1), 35);
  assert.equal(nominalMicron(0.5), 17.5);
});

test('stack-up order is signal, ground, power, signal', () => {
  const copper = LAYERS.filter((l) => l.kind === 'copper').sort((a, b) => b.index - a.index);
  assert.deepEqual(copper.map((l) => l.role), ['signal', 'ground plane', 'power plane', 'signal']);
  assert.deepEqual(copper.map((l) => l.oz), [1, 0.5, 0.5, 1]);
  assert.match(layerDetail(LAYERS.find((l) => l.id === 'l2')), /0.5 oz, about 17.5 µm/);
});

test('vias span and join the right layers', () => {
  const by = (id) => VIAS.find((v) => v.id === id);
  const spans = (v) => LAYERS.filter((l) => viaSpans(by(v), l)).map((l) => l.id);
  assert.deepEqual(spans('via-through'), ['l4', 'prepreg-b', 'l3', 'core', 'l2', 'prepreg-a', 'l1']);
  assert.deepEqual(spans('via-blind'), ['l2', 'prepreg-a', 'l1']);
  assert.deepEqual(spans('via-buried'), ['l3', 'core', 'l2']);
  const l2 = LAYERS.find((l) => l.id === 'l2');
  assert.equal(viaConnects(by('via-through'), l2), false); // passes the plane in a clearance hole
  assert.equal(viaConnects(by('via-blind'), l2), true);
  assert.deepEqual(viaVisibleFrom(by('via-through')), ['top', 'bottom']);
  assert.deepEqual(viaVisibleFrom(by('via-blind')), ['top']);
  assert.deepEqual(viaVisibleFrom(by('via-buried')), []);
});
