import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STAGES, DOCS, DATASHEET_PARTS, STAGE_NOTE } from './documentMap.js';

const here = dirname(fileURLToPath(import.meta.url));
const chapter = readFileSync(join(here, '../../content/reading-hardware-drawings.md'), 'utf8');

test('every document row is quoted from the chapter tables', () => {
  for (const [name, d] of Object.entries(DOCS)) {
    assert.ok(chapter.includes(`| ${name} | ${d.what} | ${d.read} | ${d.taught} |`), name);
  }
});

test('the stages and documents named in the figure spec are placed', () => {
  assert.deepEqual(
    STAGES.map((s) => s.id),
    ['requirements', 'architecture', 'rtl', 'synthesis', 'layout', 'fabrication', 'package', 'board', 'system'],
  );
  const at = (stage) => STAGES.find((s) => s.id === stage).docs;
  for (const d of ['Block diagram', 'Microarchitecture block diagram']) assert.ok(at('architecture').includes(d));
  for (const d of ['Register map', 'Waveform']) assert.ok(at('rtl').includes(d));
  for (const d of ['Floorplan', 'GDS layout']) assert.ok(at('layout').includes(d));
  assert.ok(at('package').includes('Package drawing and land pattern'));
  for (const d of ['Schematic', 'PCB layout', 'Gerber files', 'Bill of materials (BOM)']) assert.ok(at('board').includes(d));
  for (const d of ['System topology diagram', 'Power tree']) assert.ok(at('system').includes(d));
  for (const d of DATASHEET_PARTS) assert.ok(DOCS[d], d);
  for (const s of STAGES) assert.ok(s.docs.length || STAGE_NOTE[s.id], s.id);
});
