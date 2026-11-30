import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_BY_ID } from '../../course/curriculum.js';
import {
  THIS_CHAPTER, ROLES, FLOWS, ROLE_BY_ID, inputsOf, outputsOf, edgePoint, arrowPoints, chapterLabel,
  PATHS, pathCounts, PROJECTS, TARGETS, rankFor, STAGES, packChips, QUESTIONS, claimStatus,
} from './careerModel.js';

const here = CHAPTER_BY_ID[THIS_CHAPTER].number;
const allChapterRefs = [
  ...ROLES.flatMap((r) => r.chapters),
  ...PATHS.flatMap((p) => p.steps.filter((s) => s.chapter).map((s) => s.chapter)),
  ...PROJECTS.flatMap((p) => p.chapters),
];

test('every linked chapter exists and comes before this one', () => {
  for (const id of allChapterRefs) {
    assert.ok(CHAPTER_BY_ID[id], `unknown chapter ${id}`);
    assert.ok(CHAPTER_BY_ID[id].number < here, `${id} is not earlier than this chapter`);
  }
});

test('chapter labels cut the title at the colon', () => {
  assert.equal(chapterLabel('designing-an-ai-accelerator'), 'Designing an AI accelerator');
  assert.equal(chapterLabel('roofline-bottleneck-analysis'), 'The roofline model and finding the bottleneck');
});

test('the team map: the brief roles are all there and the three first doors are marked', () => {
  assert.deepEqual(ROLES.map((r) => r.id).sort(), ['arch', 'compiler', 'dft', 'fw', 'pd', 'rtl', 'val', 'verif']);
  assert.deepEqual(ROLES.filter((r) => r.entry).map((r) => r.id).sort(), ['arch', 'compiler', 'verif']);
  for (const f of FLOWS) {
    assert.ok(ROLE_BY_ID[f.from] && ROLE_BY_ID[f.to], `bad flow ${f.from} -> ${f.to}`);
  }
});

test('inputs and outputs follow the arrows (hand-listed)', () => {
  assert.deepEqual(inputsOf('verif'), [
    'the spec to check against (from architecture and performance modelling)',
    'RTL to test (from RTL design)',
  ]);
  assert.deepEqual(outputsOf('dft'), [
    'scan chains and test logic (to physical design)',
    'scan access for debugging (to silicon validation)',
    'test patterns for the factory tester',
  ]);
  for (const r of ROLES) {
    assert.ok(inputsOf(r.id).length >= 1, `${r.id} has no inputs`);
    assert.ok(outputsOf(r.id).length >= 1, `${r.id} has no outputs`);
  }
});

test('no two boxes overlap', () => {
  for (const a of ROLES) for (const b of ROLES) {
    if (a === b) continue;
    const A = a.box; const B = b.box;
    const apart = A.x + A.w <= B.x || B.x + B.w <= A.x || A.y + A.h <= B.y || B.y + B.h <= A.y;
    assert.ok(apart, `${a.id} overlaps ${b.id}`);
  }
});

test('edgePoint leaves a box on its border (hand-worked)', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 }; // centre (50, 25)
  assert.deepEqual(edgePoint(a, { x: 300, y: 0, w: 100, h: 50 }), { x: 100, y: 25 }); // straight right
  assert.deepEqual(edgePoint(a, { x: 0, y: 200, w: 100, h: 50 }), { x: 50, y: 50 }); // straight down
  // towards (250, 125): dx 200, dy 100; tx = 50/200 = 0.25, ty = 25/100 = 0.25 -> the corner (100, 50)
  assert.deepEqual(edgePoint(a, { x: 200, y: 100, w: 100, h: 50 }), { x: 100, y: 50 });
});

test('arrowPoints offsets sideways and bends through via points', () => {
  const a = { x: 0, y: 0, w: 100, h: 50 };
  const b = { x: 300, y: 0, w: 100, h: 50 };
  assert.deepEqual(arrowPoints(a, b, 0), [{ x: 100, y: 25 }, { x: 300, y: 25 }]);
  assert.deepEqual(arrowPoints(a, b, 6), [{ x: 100, y: 31 }, { x: 300, y: 31 }]);
  // bend at (50, 100) then (350, 100): leaves a's bottom at (50, 50), enters b's bottom at (350, 50)
  assert.deepEqual(arrowPoints(a, b, 0, [{ x: 50, y: 100 }, { x: 350, y: 100 }]), [
    { x: 50, y: 50 }, { x: 50, y: 100 }, { x: 350, y: 100 }, { x: 350, y: 50 },
  ]);
});

test('no straight arrow passes through a third box', () => {
  const inside = (pt, r) => pt.x > r.x + 1 && pt.x < r.x + r.w - 1 && pt.y > r.y + 1 && pt.y < r.y + r.h - 1;
  for (const f of FLOWS) {
    const pts = arrowPoints(ROLE_BY_ID[f.from].box, ROLE_BY_ID[f.to].box, 0, f.via);
    for (let k = 0; k + 1 < pts.length; k++) {
      for (let t = 0; t <= 1; t += 0.02) {
        const pt = { x: pts[k].x + (pts[k + 1].x - pts[k].x) * t, y: pts[k].y + (pts[k + 1].y - pts[k].y) * t };
        for (const r of ROLES) {
          if (r.id === f.from || r.id === f.to) continue;
          assert.ok(!inside(pt, r.box), `${f.from} -> ${f.to} crosses ${r.id}`);
        }
      }
    }
  }
});

test('path counts (hand-counted)', () => {
  const c = Object.fromEntries(PATHS.map((p) => [p.id, pathCounts(p)]));
  assert.deepEqual([c.perf.have, c.perf.total], [3, 9]);
  assert.deepEqual([c.compiler.have, c.compiler.total], [3, 9]);
  assert.deepEqual([c.verif.have, c.verif.total], [3, 8]);
  assert.deepEqual([c.pd.have, c.pd.total], [1, 8]);
  // every first door starts with more already done than the later door
  for (const p of PATHS.filter((x) => x.first)) assert.ok(c[p.id].share > c.pd.share);
  // the steps you have come first on every path
  for (const p of PATHS) {
    const firstNew = p.steps.findIndex((s) => !s.have);
    assert.ok(p.steps.slice(firstNew).every((s) => !s.have), `${p.id}: have-steps after new ones`);
  }
});

test('project ranking (hand-ordered)', () => {
  assert.deepEqual(rankFor('pd').slice(0, 2).map((p) => p.id), ['asicflow', 'tinytapeout']);
  assert.deepEqual(rankFor('perf').slice(0, 2).map((p) => p.id), ['roofline', 'fpga']);
  assert.deepEqual(rankFor('verif').slice(0, 2).map((p) => p.id), ['systolic', 'cpu']);
  assert.equal(rankFor('compiler')[0].id, 'kernel');
  for (const t of TARGETS) {
    assert.equal(rankFor(t.id).length, PROJECTS.length);
    assert.ok(PROJECTS.some((p) => p.proves[t.id] === 2), `nothing proves ${t.id} strongly`);
  }
});

test('the tools map has every stage populated', () => {
  for (const s of STAGES) {
    assert.ok(s.tools.length >= 1);
    assert.ok(ROLE_BY_ID[s.role], `${s.id}: unknown role`);
  }
});

test('packChips wraps at the width (hand-worked)', () => {
  // widths: 'ab' -> 2*7+20 = 34, 'abcd' -> 48, 'abcdef' -> 62; gap 6
  const rows = packChips(['ab', 'abcd', 'abcdef'], 100);
  // row 1: ab at 0 (34), abcd at 40 (ends 88); abcdef at 94 would end 156 > 100 -> new row
  assert.deepEqual(rows, [[{ name: 'ab', x: 0, w: 34 }, { name: 'abcd', x: 40, w: 48 }], [{ name: 'abcdef', x: 0, w: 62 }]]);
});

test('claim status counts asked questions', () => {
  assert.equal(claimStatus(new Set()).n, 0);
  assert.match(claimStatus(new Set(['peak'])).verdict, /^5 questions still open/);
  assert.match(claimStatus(new Set(QUESTIONS.slice(0, 5).map((q) => q.id))).verdict, /^1 question still open/);
  assert.match(claimStatus(new Set(QUESTIONS.map((q) => q.id))).verdict, /^All checked/);
});

test('wrapText breaks at spaces (hand-worked)', async () => {
  const { wrapText } = await import('./careerModel.js');
  assert.deepEqual(wrapText('A design through an open ASIC flow', 22), ['A design through an', 'open ASIC flow']);
  assert.deepEqual(wrapText('short', 22), ['short']);
  assert.deepEqual(wrapText('Systolic array, bit-exact tests', 22), ['Systolic array,', 'bit-exact tests']);
});
