import { test } from 'node:test';
import assert from 'node:assert/strict';
import { netsOf, joinReason, dotMatters, CASES } from './junctionModel.js';

const [crossDot, cross, tee] = CASES;
const dotsOf = (c, on) => (on ? [c.at] : []);

test('the three drawings give the nets the chapter names', () => {
  assert.deepEqual(netsOf(crossDot.wires, dotsOf(crossDot, true)).map((n) => n.name), ['NET1']);
  assert.deepEqual(netsOf(cross.wires, dotsOf(cross, false)).map((n) => n.name), ['NET1', 'NET2']);
  assert.deepEqual(netsOf(tee.wires, dotsOf(tee, true)).map((n) => n.name), ['NET1']);
});

test('a crossing connects only with a dot; a wire end always connects', () => {
  assert.equal(joinReason(cross.wires[0], cross.wires[1], []), null);
  assert.equal(joinReason(cross.wires[0], cross.wires[1], [[100, 100]]), 'dot');
  assert.equal(joinReason(tee.wires[0], tee.wires[1], []), 'end');
  assert.equal(netsOf(tee.wires, []).length, 1);
  assert.equal(dotMatters(cross.wires[0], cross.wires[1]), true);
  assert.equal(dotMatters(tee.wires[0], tee.wires[1]), false);
});

test('a dot that is not on both wires connects nothing', () => {
  assert.equal(netsOf(cross.wires, [[40, 40]]).length, 2);
});
