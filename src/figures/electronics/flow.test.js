import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flowPeriodSeconds } from './flow.js';

test('more current means faster dashes, none means still', () => {
  assert.equal(flowPeriodSeconds(0), 0);
  assert.equal(flowPeriodSeconds(1e-9), 0);
  assert.ok(flowPeriodSeconds(0.05) < flowPeriodSeconds(0.00048));
  assert.equal(flowPeriodSeconds(-0.01), flowPeriodSeconds(0.01));
  assert.equal(flowPeriodSeconds(5), 0.3);
});
