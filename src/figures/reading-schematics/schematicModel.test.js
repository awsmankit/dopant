import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MESSY,
  TIDY,
  WIRES,
  canPlace,
  clampToSheet,
  crossings,
  junctions,
  labelOf,
  namedNets,
  netlistLines,
  netsFromLayout,
  pinPoint,
  routeAll,
} from './schematicModel.js';

const EXPECTED = [
  { name: '+5V', pins: ['C1.1', 'R1.1'] },
  { name: 'unnamed', pins: ['D1.A', 'R1.2'] },
  { name: 'GND', pins: ['C1.2', 'D1.K'] },
];

test('the tidy layout reads as the expected three nets, with no crossings', () => {
  assert.deepEqual(netlistLines(netsFromLayout(TIDY)), EXPECTED);
  assert.equal(crossings(TIDY).length, 0);
  // a T on the +5V rail and a T on the ground return
  assert.equal(junctions(TIDY).length, 2);
});

test('moving parts changes the drawing, not the netlist', () => {
  assert.deepEqual(netlistLines(netsFromLayout(MESSY)), EXPECTED);
  assert.ok(crossings(MESSY).length >= 1, 'the messy layout should have wires crossing without dots');
  // a sweep of R1 positions across the sheet never changes the nets
  for (let x = 40; x <= 400; x += 40) {
    for (let y = 60; y <= 260; y += 40) {
      const pos = clampToSheet('R1', x, y);
      if (!canPlace(TIDY, 'R1', pos)) continue;
      assert.deepEqual(netlistLines(netsFromLayout({ ...TIDY, R1: pos })), EXPECTED, `R1 at ${pos.x},${pos.y}`);
    }
  }
});

test('every route starts and ends on its pins and uses only straight segments', () => {
  for (const layout of [TIDY, MESSY]) {
    routeAll(layout).forEach((pts, i) => {
      const [a, b] = WIRES[i].map((r) => pinPoint(layout, r));
      assert.deepEqual([pts[0].x, pts[0].y], [a.x, a.y]);
      assert.deepEqual([pts.at(-1).x, pts.at(-1).y], [b.x, b.y]);
      for (let k = 1; k < pts.length; k++) assert.ok(pts[k].x === pts[k - 1].x || pts[k].y === pts[k - 1].y);
    });
  }
});

test('parts cannot be dropped on top of each other', () => {
  assert.equal(canPlace(TIDY, 'R1', TIDY.D1), false);
  assert.equal(canPlace(TIDY, 'R1', TIDY.R1), true);
});

test('names connect: global labels and power symbols join across sheets', () => {
  const nets = namedNets({});
  assert.equal(nets.length, 4);
  assert.ok(nets.every((n) => n.ok && n.pins.length === 2));
});

test('a local label connects only on its own sheet, and a typo makes a new net', () => {
  const local = namedNets({ 'U2.SDA': 1 });
  assert.equal(local.length, 5);
  assert.deepEqual(local.find((n) => n.scope === 'local').pins, ['U2.SDA']);
  assert.deepEqual(local.find((n) => n.key === 'g:SDA').pins, ['U1.SDA']);
  const typo = namedNets({ 'U2.SCL': 2 });
  assert.equal(labelOf({ ref: 'U2.SCL', kind: 'signal', name: 'SCL', sheet: 2 }, { 'U2.SCL': 2 }).text, 'SCL1');
  assert.equal(typo.filter((n) => !n.ok).length, 2);
  // both local on different sheets: still not connected
  assert.equal(namedNets({ 'U1.SDA': 1, 'U2.SDA': 1 }).filter((n) => n.name === 'SDA').length, 2);
});

test('no junction dot appears where a single wire merely bends', () => {
  for (let x = 40; x <= 360; x += 20) {
    for (let y = 60; y <= 260; y += 20) {
      const pos = clampToSheet('R1', x, y);
      if (!canPlace(TIDY, 'R1', pos)) continue;
      // with only R1 moved, the +5V and GND Ts stay; the R1-D1 net is a single wire and never branches
      const extra = junctions({ ...TIDY, R1: pos }).filter((d) => !((d.x === 210 && d.y === 62) || (d.x === 210 && d.y === 268)));
      for (const d of extra) assert.notEqual(d.wire, 2, `R1 at ${pos.x},${pos.y}: dot on the single R1-D1 wire`);
    }
  }
});
