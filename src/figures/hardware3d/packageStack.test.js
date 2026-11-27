import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, LADDER, connectionInfo, TOP_INDEX } from './packageStack.js';

test('parts are ordered bottom to top with unique ids', () => {
  const ids = new Set(PARTS.map((p) => p.id));
  assert.equal(ids.size, PARTS.length);
  for (let i = 1; i < PARTS.length; i++) assert.ok(PARTS[i].index >= PARTS[i - 1].index);
  assert.equal(TOP_INDEX, 7);
});

// The chapter's figure spec: C4 about 100 to 130 µm, micro-bumps about 25 to 55 µm, board balls about 1 mm.
test('connection pitches match the chapter', () => {
  assert.deepEqual(connectionInfo('c4'), { pitch: '100 to 130 µm', density: '59 to 100 per mm²' });
  assert.deepEqual(connectionInfo('micro'), { pitch: '25 to 55 µm', density: '331 to 1,600 per mm²' });
  assert.deepEqual(connectionInfo('balls'), { pitch: 'about 1,000 µm', density: 'about 1 per mm²' });
  assert.equal(connectionInfo('lid'), null);
  assert.deepEqual(LADDER.map((l) => l.id), ['balls', 'c4', 'micro']);
});
