import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYMBOLS } from './symbolSheet.js';

const here = dirname(fileURLToPath(import.meta.url));
const chapter = readFileSync(join(here, '../../content/reading-schematics.md'), 'utf8');

test('every symbol row quotes the chapter table', () => {
  for (const s of SYMBOLS) {
    const row = `| ${s.part} | ${s.looks} | ${s.check} |`;
    assert.ok(chapter.includes(row), `${s.id}: row not found: ${row}`);
  }
});

test('every part in the chapter table is drawn', () => {
  const parts = [...chapter.matchAll(/^\| ([^|]+?) \| [^|]+ \| [^|]+ \|$/gm)].map((m) => m[1]).filter((p) => p !== 'Part' && !p.startsWith('---'));
  const tableParts = parts.slice(0, parts.indexOf('Supply rail') + 1);
  for (const p of tableParts) assert.ok(SYMBOLS.some((s) => s.part === p), `missing ${p}`);
});
