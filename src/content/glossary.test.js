import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLOSSARY } from './glossary.js';
import { CHAPTER_BY_ID } from '../course/curriculum.js';

test('glossary: unique terms, real chapters, short plain definitions', () => {
  const seen = new Set();
  for (const g of GLOSSARY) {
    assert.ok(!seen.has(g.term), `duplicate term ${g.term}`);
    seen.add(g.term);
    assert.ok(g.match.length > 0, `${g.term}: needs at least one spelling`);
    assert.ok(g.taught === null || CHAPTER_BY_ID[g.taught], `${g.term}: unknown chapter ${g.taught}`);
    assert.ok(g.def.length > 15 && g.def.length < 200, `${g.term}: definition should be one short line`);
  }
});

test('glossary: no spelling belongs to two terms', () => {
  const owner = new Map();
  for (const g of GLOSSARY) for (const m of g.match) {
    const k = m.toLowerCase();
    // The same entry may list spellings that differ only by case (mΩ and MΩ); two entries may not share one.
    assert.ok(!owner.has(k) || owner.get(k) === g.term, `"${m}" is in both ${owner.get(k)} and ${g.term}`);
    owner.set(k, g.term);
  }
});
