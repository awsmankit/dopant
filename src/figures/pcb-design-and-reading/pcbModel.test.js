import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ipcCurrent, ipcWidth, viaCurrent, traceResistance, sheetResistance, gap, segSeg,
  drcCheck, drcBoard, ratsnest, ratsnestLength, boardPads, boardTraces, boardVias, returnPath,
  K_INTERNAL, CLEARANCE, NETS, FLOW,
} from './pcbModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('IPC-2221 table in the chapter (1 oz, 10 °C rise)', () => {
  // [width mil, external A, internal A], printed to two decimals in the chapter
  for (const [w, ext, int] of [[10, 0.9, 0.45], [20, 1.48, 0.74], [50, 2.88, 1.44], [100, 4.76, 2.38]]) {
    near(ipcCurrent(w), ext, 0.005, `external ${w} mil`);
    near(ipcCurrent(w, { k: K_INTERNAL }), int, 0.005, `internal ${w} mil`);
  }
  // 10 mil: 0.048 × 10^0.44 × 14^0.725 by hand = 0.048 × 2.754 × 6.779 = 0.896 A
  near(ipcCurrent(10), 0.896, 0.001);
});

test('IPC-2221 widths quoted in the chapter', () => {
  near(ipcWidth(1), 11.6, 0.05, '1 A external');
  near(ipcWidth(1, { k: K_INTERNAL }), 30.3, 0.05, '1 A internal');
  near(ipcWidth(1, { thickMil: 2.8 }), 5.8, 0.05, '1 A on 2 oz');
  near(ipcWidth(1.5), 20.4, 0.05, 'worked example');
  near(ipcWidth(1.5, { k: K_INTERNAL }), 53, 0.1, 'worked example, inner');
  near(ipcWidth(3, { dT: 20 }), 34.8, 0.05, 'check question 1');
  near(ipcCurrent(59), 3.24, 0.01, '1.5 mm trace');
});

test('via current, as in TI SNVA766', () => {
  near(viaCurrent(8), 1.49, 0.005, '8 mil drill');
  near(viaCurrent(0.3 / 0.0254), 1.93, 0.01, '0.3 mm drill');
});

test('copper resistance', () => {
  near(sheetResistance() * 1e3, 0.48, 0.001, 'mΩ per square');
  near(traceResistance(100, 0.254), 0.189, 0.001, '100 mm × 0.254 mm');
  near(traceResistance(80, 0.2), 0.192, 0.001, 'check question 2');
  near(traceResistance(50, 0.52) * 1.5, 0.069, 0.001, 'worked example drop');
});

test('gap geometry against hand values', () => {
  assert.equal(gap({ kind: 'circle', x: 0, y: 0, r: 1 }, { kind: 'circle', x: 3, y: 4, r: 1 }), 3);
  // trace along y = 0, 0.2 wide; circle r 0.5 centred 1 mm above: 1 − 0.5 − 0.1 = 0.4
  near(gap({ kind: 'seg', a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, w: 0.2 }, { kind: 'circle', x: 5, y: 1, r: 0.5 }), 0.4, 1e-12);
  // rect 2 × 2 at the origin, circle r 1 at (3, 0): 3 − 1 − 1 = 1
  near(gap({ kind: 'rect', x: 0, y: 0, w: 2, h: 2 }, { kind: 'circle', x: 3, y: 0, r: 1 }), 1, 1e-12);
  // crossing segments touch
  assert.equal(segSeg({ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }).d, 0);
  // rects side by side 0.5 apart
  near(gap({ kind: 'rect', x: 0, y: 0, w: 1, h: 1 }, { kind: 'rect', x: 1.5, y: 0, w: 1, h: 1 }), 0.5, 1e-12);
});

test('DRC figure: the route statuses', () => {
  // straight through the via: a short
  assert.equal(drcCheck(2.6).results.find((r) => r.id === 'via').status, 'short');
  // at y = 1.6 the horizontal run is 1.0 mm from the via centre: 1.0 − 0.4 − 0.125 = 0.475 to the via;
  // and 0.6 below the upper ground trace: 0.6 − 0.125 − 0.125 = 0.35
  const ok = drcCheck(1.6);
  assert.ok(ok.pass);
  near(ok.results.find((r) => r.id === 'via').gap, 0.475, 1e-9);
  near(ok.results.find((r) => r.id === 'gndTop').gap, 0.35, 1e-9);
  // 0.3 mm from the upper ground trace centre: 0.3 − 0.25 = 0.05, below the 0.10 mm rule
  const close = drcCheck(1.3).results.find((r) => r.id === 'gndTop');
  near(close.gap, 0.05, 1e-9);
  assert.equal(close.status, 'too-close');
  assert.equal(CLEARANCE, 0.1);
});

test('the example board: nets, DRC before and after the fix', () => {
  const pads = boardPads();
  for (const net of NETS) assert.ok(pads.filter((p) => p.net === net).length >= 2, net);
  assert.deepEqual(drcBoard('fixed'), []);
  const errs = drcBoard('first');
  assert.equal(errs.length, 1);
  assert.deepEqual([errs[0].a, errs[0].b].sort(), ['D1.1', 'V3']);
  // via (27.2, 11.6) r 0.4 against the D1 anode pad corner (26.85, 11.285): √(0.35² + 0.315²) − 0.4
  near(errs[0].gap, Math.hypot(0.35, 0.315) - 0.4, 1e-9);
});

test('every trace ends on copper of its own net', () => {
  for (const variant of ['first', 'fixed']) {
    const copper = [...boardPads(), ...boardVias(variant)];
    for (const t of boardTraces(variant)) {
      for (const p of [t.pts[0], t.pts[t.pts.length - 1]]) {
        const hit = copper.find((c) => Math.hypot(c.x - p.x, c.y - p.y) < 1e-9);
        assert.ok(hit, `${variant}: trace end ${p.x},${p.y} is not on a pad or via`);
        assert.equal(hit.net, t.net);
      }
    }
  }
});

test('ratsnest: a spanning tree per net, shorter after placement', () => {
  const lines = ratsnest();
  const pads = boardPads().filter((p) => p.net);
  assert.equal(lines.length, pads.length - NETS.length);
  assert.ok(ratsnestLength('at') < ratsnestLength('heap'));
  assert.equal(FLOW.length, 8);
});

test('return path around a slot', () => {
  assert.equal(returnPath(15).crosses, false);
  const r = returnPath(6); // slot reaches 4 mm past the trace; margin 0.6, slot 2.4 wide
  assert.ok(r.crosses);
  near(r.extra, 2 * 4.6, 1e-9);
  near(r.area, 4.6 * 3.6, 1e-9);
});
