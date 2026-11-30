import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findAbbreviations, isAbbreviation } from './figureTerms.js';

test('only abbreviations count, never ordinary words', () => {
  assert.ok(isAbbreviation('HBM') && isAbbreviation('kΩ') && isAbbreviation('V') && isAbbreviation('PyTorch'));
  assert.ok(!isAbbreviation('current') && !isAbbreviation('load') && !isAbbreviation("Ohm's law"));
});

test('finds the glossary abbreviations in a drawing label text, once each', () => {
  const found = findAbbreviations('HBM stacks and a PCB, then HBM again; the load is current');
  const seen = found.map((f) => f.seen);
  assert.ok(seen.includes('HBM') && seen.includes('PCB'), seen.join());
  assert.equal(seen.filter((s) => s === 'HBM').length, 1);
  assert.ok(!seen.includes('load') && !seen.includes('current'));
});

test('does not match inside longer tokens', () => {
  assert.equal(findAbbreviations('XHBMX HBM1 THBM').length, 0);
});
