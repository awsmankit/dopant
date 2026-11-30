import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterStatus, joinNumbers, lessonCounts, lowerFirst, nextChapter, partProgress, shortTitle } from './progress.js';

test('chapter status from a progress record', () => {
  assert.equal(chapterStatus({}), 'new');
  assert.equal(chapterStatus(undefined), 'new');
  assert.equal(chapterStatus({ visited: true }), 'progress');
  assert.equal(chapterStatus({ lessons: { a: true } }), 'progress');
  assert.equal(chapterStatus({ lessons: { a: false } }), 'new');
  assert.equal(chapterStatus({ stepIndex: 2 }), 'progress');
  assert.equal(chapterStatus({ done: { loop: true } }), 'progress');
  assert.equal(chapterStatus({ complete: true }), 'done');
  assert.deepEqual(lessonCounts({ lessons: { a: true, b: true, c: false }, lessonsTotal: 6 }), { done: 2, total: 6 });
  assert.deepEqual(lessonCounts({}), { done: 0, total: null });
});

const COURSE = [{ id: 'a' }, { id: 'b' }, { id: 'c', optional: true }, { id: 'd' }, { id: 'e' }];

test('next chapter to open', () => {
  const ids = (records, avail) => nextChapter(COURSE, records, avail)?.id ?? null;
  assert.equal(ids({}), 'a');
  assert.equal(ids({ a: { complete: true } }), 'b');
  // Optional chapters are passed over unless started.
  assert.equal(ids({ a: { complete: true }, b: { complete: true } }), 'd');
  assert.equal(ids({ a: { complete: true }, b: { complete: true }, c: { visited: true } }), 'c');
  // A skipped chapter does not hold the learner back; it comes back once the rest are done.
  assert.equal(ids({ a: { complete: true }, d: { complete: true } }), 'e');
  assert.equal(ids({ a: { complete: true }, d: { complete: true }, e: { complete: true } }), 'b');
  // Unavailable chapters are never suggested; when everything is done there is no next chapter.
  assert.equal(ids({}, (id) => id !== 'a'), 'b');
  const all = Object.fromEntries(COURSE.map((c) => [c.id, { complete: true }]));
  assert.equal(ids(all), null);
  // Only the optional chapter left: it is suggested rather than nothing.
  assert.equal(ids({ ...all, c: {} }), 'c');
});

test('part progress ignores optional chapters', () => {
  const part = { chapters: COURSE };
  const p = partProgress(part, { a: { complete: true }, b: { complete: true }, d: { complete: true } });
  assert.equal(p.done, 3);
  assert.equal(p.total, 4);
  assert.equal(p.complete, false);
  assert.deepEqual(p.remaining.map((c) => c.id), ['e']);
  assert.equal(partProgress(part, { a: { complete: true }, b: { complete: true }, d: { complete: true }, e: { complete: true } }).complete, true);
  assert.equal(partProgress({ chapters: [] }, {}).complete, false);
});

test('small text helpers', () => {
  assert.equal(lowerFirst('Read a schematic'), 'read a schematic');
  assert.equal(lowerFirst('RTL first'), 'RTL first');
  assert.equal(joinNumbers([2]), '2');
  assert.equal(joinNumbers([2, 3]), '2 and 3');
  assert.equal(joinNumbers([2, 3, 5]), '2, 3 and 5');
  assert.equal(shortTitle('The big picture: from a battery to an AI chip'), 'The big picture');
  assert.equal(shortTitle('Waves and frequency'), 'Waves and frequency');
});
