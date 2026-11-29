import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, durationLabel, hoursForWeeks } from './schedule.js';

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

test('main stages run back to back at the weekly hours', () => {
  const { rows, totalWeeks } = buildSchedule({
    stages: [{ id: 'a', hours: 20 }, { id: 'b', hours: 30 }],
    hoursPerWeek: 10,
  });
  assert.deepEqual(rows, [
    { id: 'a', start: 0, end: 2 },
    { id: 'b', start: 2, end: 5 },
  ]);
  close(totalWeeks, 5, 'total');
});

test('a branch shares the hours and every hour is spent', () => {
  const { rows, totalWeeks, totalHours } = buildSchedule({
    stages: [{ id: 'a', hours: 10 }, { id: 'b', hours: 30 }, { id: 'c', hours: 30 }],
    hoursPerWeek: 10,
    branch: { id: 'r', hours: 10, from: 'b', share: 0.25 },
  });
  // Branch runs from week 1 at 2.5 h/week: done after 4 weeks (week 5). Stage b gets 7.5 h/week
  // for those 4 weeks (30 h), so b ends exactly at week 5 too; c then runs at 10 h/week.
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  close(byId.a.end, 1, 'a end');
  close(byId.b.end, 5, 'b end');
  close(byId.r.start, 1, 'r start');
  close(byId.r.end, 5, 'r end');
  close(byId.c.end, 8, 'c end');
  close(totalWeeks, totalHours / 10, 'finish = total hours / rate');
});

test('branch work left after the main stages gets the full hours', () => {
  const { rows, totalWeeks } = buildSchedule({
    stages: [{ id: 'a', hours: 7.5 }],
    hoursPerWeek: 10,
    branch: { id: 'r', hours: 10, from: 'a', share: 0.25 },
  });
  const r = rows.find((x) => x.id === 'r');
  // a: 7.5 h at 7.5 h/week = 1 week; r did 2.5 h, 7.5 h left at 10 h/week = 0.75 week.
  close(rows[0].end, 1, 'a end');
  close(r.end, 1.75, 'r end');
  close(totalWeeks, 1.75, 'total');
});

test('a branch whose start stage is skipped runs at the end', () => {
  const { rows } = buildSchedule({
    stages: [{ id: 'a', hours: 10 }],
    hoursPerWeek: 10,
    branch: { id: 'r', hours: 20, from: 'missing', share: 0.25 },
  });
  assert.deepEqual(rows[1], { id: 'r', start: 1, end: 3, branch: true });
});

test('hoursForWeeks clamps and rounds to half hours', () => {
  assert.equal(hoursForWeeks(100, 10), 10);
  assert.equal(hoursForWeeks(100, 1), 40);
  assert.equal(hoursForWeeks(100, 1000), 4);
  assert.equal(hoursForWeeks(100, 9), 11);
});

test('durationLabel reads naturally', () => {
  assert.equal(durationLabel(3), 'about 3 weeks');
  assert.equal(durationLabel(52), 'about 12 months');
  assert.equal(durationLabel(104), 'about 2 years');
});
