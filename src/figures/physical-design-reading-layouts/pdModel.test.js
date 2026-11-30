import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STAGES, OVERVIEW, lcg, stageCells, stageWires,
  GRID, START, GOOD, legal, moveBlock, terminals, blockRects, routeFloorplan,
  RULES, START_LAYOUT, checkLayout, sameNets,
} from './pdModel.js';

test('the stages run in the flow order', () => {
  assert.deepEqual(STAGES.map((s) => s.id), ['floorplan', 'place', 'cts', 'route', 'finish']);
});

test('the generator is a standard LCG (first value worked by hand)', () => {
  // (1 × 1664525 + 1013904223) mod 2^32 = 1015568748; ÷ 2^32 = 0.236455525…
  assert.ok(Math.abs(lcg(1)() - 1015568748 / 2 ** 32) < 1e-15);
});

test('overview cells sit in rows, on whole sites, never on a macro or on each other', () => {
  const { cells, fillers } = stageCells();
  const taken = new Set();
  for (const c of [...cells, ...fillers]) {
    assert.ok(Number.isInteger(c.x) && Number.isInteger(c.w) && c.w >= 1);
    assert.ok(c.row >= 0 && c.row < OVERVIEW.rows && c.x >= 0 && c.x + c.w <= OVERVIEW.sites);
    for (let s = c.x; s < c.x + c.w; s++) {
      const k = `${c.row}:${s}`;
      assert.ok(!taken.has(k), `site ${k} used twice`);
      taken.add(k);
      assert.ok(!OVERVIEW.macros.some((m) => s >= m.x && s < m.x + m.w && c.row >= m.y && c.row < m.y + m.h));
    }
  }
  // Cells and fillers together fill every free site: 12 × 60 sites minus two 16 × 5 macros = 560.
  assert.equal(taken.size, 12 * 60 - 2 * 16 * 5);
});

test('overview wires run horizontally on met1, turn at a via, and run vertically on met2', () => {
  const { cells } = stageCells();
  const wires = stageWires(cells);
  assert.ok(wires.length > 20);
  for (const w of wires) {
    assert.ok(w.h.x1 >= w.h.x0);
    if (w.v) {
      // the via sits where the horizontal run meets the vertical one
      assert.equal(w.via.row, w.h.row);
      assert.ok(w.via.x === w.h.x0 || w.via.x === w.h.x1);
      assert.equal(w.v.x, w.via.x);
      assert.ok(w.v.row0 <= w.h.row && w.h.row <= w.v.row1 && w.v.row1 - w.v.row0 <= 3);
    }
  }
});

test('placements must stay in the core, off the pin columns, and not overlap', () => {
  assert.ok(legal(START) && legal(GOOD));
  assert.ok(!legal({ ...GOOD, act: { x: 0, y: 3 } })); // on the pin column
  assert.ok(!legal({ ...GOOD, act: { x: 5, y: 3 } })); // overlaps the MAC array
  assert.deepEqual(moveBlock(GOOD, 'act', 5, 3), GOOD);
  assert.deepEqual(moveBlock(GOOD, 'act', 1, 8).act, { x: 1, y: 8 });
});

test('a 4 × 4 block alone in open space has 16 free gcells around it', () => {
  const place = { act: { x: 1, y: 9 }, wgt: { x: 11, y: 9 }, mac: { x: 6, y: 2 } };
  const rects = blockRects(place);
  const blocked = new Uint8Array(GRID.cols * GRID.rows);
  for (const r of rects) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) blocked[y * GRID.cols + x] = 1;
  assert.equal(terminals('mac', rects, blocked).length, 16);
});

test('the good floorplan routes in 20.8 mm with no overflow (worked by hand)', () => {
  // in→act: the pin gcells touch the SRAM, 32 wires × 1 gcell. act→MAC and weights→MAC: the blocks are
  // one gcell apart, 96 × 1 each. MAC→out: 6 gcells from the MAC's right edge to the pins, 32 × 6.
  // (32 + 96 + 96 + 192) wire-gcells × 50 µm = 20.8 mm.
  const r = routeFloorplan(GOOD);
  assert.equal(r.unrouted, 0);
  assert.ok(Math.abs(r.wireLengthMm - 20.8) < 1e-9);
  assert.equal(r.overflow, 0);
  // Busiest gcell: 12 local wires + two bundles of 16 = 44 of 48.
  assert.ok(Math.abs(r.worst - 44 / 48) < 1e-9);
});

test('the poor start has longer wires and overflowing gcells', () => {
  const bad = routeFloorplan(START);
  const good = routeFloorplan(GOOD);
  assert.equal(bad.unrouted, 0);
  assert.ok(bad.wireLengthMm > 4 * good.wireLengthMm);
  assert.ok(bad.overflow > 0 && bad.worst > 1);
});

test('DRC: SKY130 met1 width and spacing are both 0.14 µm', () => {
  assert.equal(RULES.m1Width, 0.14);
  assert.equal(RULES.m1Space, 0.14);
  assert.deepEqual(checkLayout(START_LAYOUT).drc, []);
  assert.deepEqual(checkLayout({ ...START_LAYOUT, aWidth: 0.13 }).drc.map((e) => e.rule), ['m1.1']);
  assert.deepEqual(checkLayout({ ...START_LAYOUT, gap: 0.1 }).drc.map((e) => e.rule), ['m1.2']);
  assert.deepEqual(checkLayout({ ...START_LAYOUT, gap: 0.14 }).drc, []); // exactly the minimum is legal
});

test('LVS: touching wires are a short, a wire that stops early is an open', () => {
  const clean = checkLayout(START_LAYOUT);
  assert.ok(clean.matches && clean.lvs.length === 0);
  const short = checkLayout({ ...START_LAYOUT, gap: 0 });
  assert.equal(short.drc.length, 0); // one merged shape breaks no spacing rule
  assert.ok(!short.matches);
  assert.deepEqual(short.lvs.map((e) => e.kind), ['short']);
  assert.ok(sameNets(short.nets, [['A1', 'A2', 'Y1', 'Y2']]));
  // A2's contact is 0.17 µm wide, centred at 2.45 µm: the wire must reach 2.45 + 0.085 = 2.535 µm.
  assert.ok(checkLayout({ ...START_LAYOUT, aEnd: 2.535 }).matches);
  const open = checkLayout({ ...START_LAYOUT, aEnd: 2.5 });
  assert.deepEqual(open.lvs.map((e) => e.kind), ['open']);
  assert.ok(sameNets(open.nets, [['A1'], ['A2'], ['Y1', 'Y2']]));
});
