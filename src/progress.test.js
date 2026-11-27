import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterStatus, lessonCounts } from './progress.js';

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
