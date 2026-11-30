import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialSystem, access, run, swmrHolds, coherentValue, CHAPTER_TRACE } from './mesiModel.js';

// Every expected value below was worked by hand from the Primer's MESI transitions (figure 7.4):
// I --own GetS, no other copy--> E;  I --own GetS, others have it--> S;  I --own GetM--> M;
// E --silent write--> M;  S --own Upgrade--> M;  E,M --other GetS--> S;  E,S,M --other GetM/Upgrade--> I.

test("the chapter's two-core trace, step by step (memory starts at A = 4)", () => {
  const { sys, steps } = run(CHAPTER_TRACE, 3, 4);
  const expected = [
    // states [C0, C1, C2], bus, source, writeback, memory after, value the reader gets
    { states: ['E', 'I', 'I'], bus: 'GetS', source: 'memory', writeback: false, mem: 4, readValue: 4 },
    { states: ['S', 'S', 'I'], bus: 'GetS', source: 0, writeback: false, mem: 4, readValue: 4 },
    { states: ['M', 'I', 'I'], bus: 'Upgrade', source: null, writeback: false, mem: 4 },
    { states: ['S', 'S', 'I'], bus: 'GetS', source: 0, writeback: true, mem: 5, readValue: 5 },
    { states: ['I', 'M', 'I'], bus: 'Upgrade', source: null, writeback: false, mem: 5 },
    { states: ['M', 'I', 'I'], bus: 'GetM', source: 1, writeback: false, mem: 5 },
  ];
  steps.forEach((s, k) => {
    const e = expected[k];
    assert.deepEqual(s.states, e.states, `step ${k + 1} states`);
    assert.equal(s.bus, e.bus, `step ${k + 1} bus`);
    assert.equal(s.source, e.source, `step ${k + 1} source`);
    assert.equal(s.writeback, e.writeback, `step ${k + 1} writeback`);
    assert.equal(s.mem, e.mem, `step ${k + 1} memory`);
    if ('readValue' in e) assert.equal(s.readValue, e.readValue, `step ${k + 1} value read`);
  });
  assert.equal(coherentValue(sys), 7);
  assert.equal(sys.mem, 5, 'memory is stale while core 0 holds 7 in M');
});

test('read then write by one core: one bus message with E, the second write is free', () => {
  const { steps } = run(
    [
      { core: 0, op: 'read' },
      { core: 0, op: 'write', value: 5 },
      { core: 0, op: 'write', value: 6 },
    ],
    2,
  );
  assert.deepEqual(steps.map((s) => s.bus), ['GetS', null, null]);
  assert.deepEqual(steps.map((s) => s.states[0]), ['E', 'M', 'M']);
});

test('a longer three-core sequence, worked by hand', () => {
  const trace = [
    { core: 0, op: 'read' }, // I->E from memory (4)
    { core: 0, op: 'write', value: 5 }, // E->M silent
    { core: 0, op: 'write', value: 6 }, // M hit
    { core: 1, op: 'read' }, // GetS, core 0 supplies 6 and writes back; both S
    { core: 2, op: 'read' }, // GetS, no owner, memory (now 6) supplies; all S
    { core: 2, op: 'write', value: 7 }, // Upgrade, cores 0 and 1 to I
    { core: 1, op: 'write', value: 8 }, // GetM, core 2 supplies, core 2 to I
    { core: 0, op: 'read' }, // GetS, core 1 supplies 8, writes back; cores 0 and 1 S
  ];
  const { sys, steps } = run(trace, 3, 4);
  assert.deepEqual(
    steps.map((s) => s.states.join('')),
    ['EII', 'MII', 'MII', 'SSI', 'SSS', 'IIM', 'IMI', 'SSI'],
  );
  assert.deepEqual(steps.map((s) => s.bus), ['GetS', null, null, 'GetS', 'GetS', 'Upgrade', 'GetM', 'GetS']);
  assert.deepEqual(steps.map((s) => s.source), ['memory', null, null, 0, 'memory', null, 2, 1]);
  assert.deepEqual(steps.map((s) => s.mem), [4, 4, 4, 6, 6, 6, 6, 8]);
  assert.equal(steps[3].readValue, 6);
  assert.equal(steps[4].readValue, 6);
  assert.equal(steps[7].readValue, 8);
  // the Upgrade by core 2 invalidated two copies
  assert.equal(steps[5].moves.filter((m) => m.kind === 'remote' && m.to === 'I').length, 2);
  assert.equal(coherentValue(sys), 8);
});

test('E is an owner: another core reading an E line gets the data from that cache', () => {
  let sys = initialSystem(2, 9);
  ({ sys } = access(sys, 0, 'read'));
  const { sys: after, step } = access(sys, 1, 'read');
  assert.equal(step.source, 0);
  assert.equal(step.writeback, false, 'E is clean: nothing to write back');
  assert.deepEqual(after.states, ['S', 'S']);
  assert.equal(after.values[1], 9);
});

test('another core writing an E line takes it without memory', () => {
  let sys = initialSystem(2, 9);
  ({ sys } = access(sys, 0, 'read'));
  const { sys: after, step } = access(sys, 1, 'write', 3);
  assert.equal(step.bus, 'GetM');
  assert.equal(step.source, 0);
  assert.deepEqual(after.states, ['I', 'M']);
});

test('random sequences keep single-writer-or-many-readers and always read the last write', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  let sys = initialSystem(4, 0);
  let last = 0;
  for (let k = 0; k < 5000; k++) {
    const core = Math.floor(rnd() * 4);
    if (rnd() < 0.5) {
      last += 1;
      ({ sys } = access(sys, core, 'write', last));
    } else {
      let step;
      ({ sys, step } = access(sys, core, 'read'));
      assert.equal(step.readValue, last, 'a read returns the last written value');
    }
    assert.ok(swmrHolds(sys.states), `SWMR broken: ${sys.states}`);
    assert.equal(coherentValue(sys), last);
    // a valid S copy always matches memory (MESI without an Owned state keeps memory clean under S)
    sys.states.forEach((s, i) => {
      if (s === 'S') assert.equal(sys.values[i], sys.mem);
    });
  }
});
