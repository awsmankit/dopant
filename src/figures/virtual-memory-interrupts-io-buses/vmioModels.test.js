import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAMS, translate, physicalOwners, averageCycles, strideRun, PAGE_SIZES, tlbReach } from './vmModel.js';
import { trapRun, mcauseValue, CAUSE, vectoredTarget, hex } from './trapModel.js';
import { REGIONS, decode, checkMap, fmtAddr, copyWork, HOLE } from './ioModel.js';

// ---- pages: hand-worked with page = address >> 12, offset = address & 0xfff ----
test('same virtual address, two programs, two physical places', () => {
  const a = translate(PROGRAMS.A.map, 0x1234);
  const b = translate(PROGRAMS.B.map, 0x1234);
  assert.deepEqual([a.page, a.offset, a.phys, a.pa], [1, 0x234, 7, 0x7234]);
  assert.deepEqual([b.page, b.offset, b.phys, b.pa], [1, 0x234, 9, 0x9234]);
  assert.equal(translate(PROGRAMS.A.map, 0x7ffc).pa, 0xaffc); // stack page 7 -> physical page 10
  assert.equal(translate(PROGRAMS.A.map, 0x3000).fault, true); // page 3 is unmapped
});

test('no physical page is given to both programs', () => {
  const used = [...Object.values(PROGRAMS.A.map), ...Object.values(PROGRAMS.B.map)];
  assert.equal(new Set(used).size, used.length);
  assert.equal(physicalOwners().filter(Boolean).length, 8);
});

// ---- TLB: the chapter's simplified model, 1 + 100 + miss rate × 3 × 100 ----
test('chapter numbers: 99 % hits -> 104 cycles, 90 % -> 131 cycles', () => {
  assert.equal(Math.round(averageCycles(0.99) * 1000) / 1000, 104);
  assert.equal(Math.round(averageCycles(0.9) * 1000) / 1000, 131);
  assert.equal(averageCycles(1), 101);
  assert.equal(averageCycles(0), 401);
});

test('stride walk over 16 KiB: one miss per 4 KiB page touched', () => {
  const s64 = strideRun(64);
  assert.equal(s64.accesses.length, 256);
  assert.equal(s64.misses, 4);
  assert.equal(s64.hitRate, 252 / 256);
  assert.equal(s64.avg, 101 + (4 / 256) * 300); // 105.6875
  const s1024 = strideRun(1024);
  assert.deepEqual([s1024.accesses.length, s1024.misses, s1024.avg], [16, 4, 176]);
  const s4096 = strideRun(4096);
  assert.deepEqual([s4096.accesses.length, s4096.misses, s4096.avg], [4, 4, 401]);
  assert.deepEqual(s64.tlb.map((e) => [hex(e.virt), hex(e.phys)]), [
    ['0x40120000', '0x80120000'],
    ['0x40121000', '0x80121000'],
    ['0x40122000', '0x80122000'],
    ['0x40123000', '0x80123000'],
  ]);
});

test('a 2 MiB megapage covers the whole array with one entry', () => {
  const r = strideRun(64, PAGE_SIZES.mega);
  assert.equal(r.misses, 1);
  assert.deepEqual(r.tlb.map((e) => [hex(e.virt), hex(e.phys)]), [['0x40000000', '0x80000000']]);
  assert.equal(strideRun(4096, PAGE_SIZES.mega).avg, 101 + 0.25 * 300);
});

test('TLB reach: 64 entries x 4 KiB = 256 KiB, x 2 MiB = 128 MiB', () => {
  assert.equal(tlbReach(64, 4096), 256 * 1024);
  assert.equal(tlbReach(64, PAGE_SIZES.mega), 128 * 1024 * 1024);
});

// ---- traps ----
test('mcause values from the specification', () => {
  assert.equal(hex(mcauseValue(CAUSE.timer)), '0x8000000000000007');
  assert.equal(hex(mcauseValue(CAUSE.timer, 32)), '0x80000007');
  assert.equal(mcauseValue(CAUSE.load), 13n);
  assert.equal(mcauseValue(CAUSE.store), 15n);
});

test('an interrupt resumes at the next instruction', () => {
  const r = trapRun('interrupt', 2);
  assert.equal(hex(r.mepc), '0x1000c');
  assert.equal(r.resume, 3);
  assert.equal(r.order.filter((o) => o.lane === 'program').length, 6); // every instruction runs once
  assert.equal(trapRun('interrupt', 5), null);
});

test('a page fault reruns the instruction that faulted', () => {
  const r = trapRun('exception', 1);
  assert.equal(hex(r.mepc), '0x10004');
  assert.equal(r.mcause, 13n);
  assert.equal(hex(r.mtval), '0x40123450');
  const runs = r.order.filter((o) => o.lane === 'program' && o.row === 1).map((o) => o.status);
  assert.deepEqual(runs, ['faulted', 'rerun']);
  assert.equal(trapRun('exception', 3).mcause, 15n);
  assert.equal(trapRun('exception', 0), null); // an addi cannot page-fault
});

test('vectored mtvec: chapter examples', () => {
  assert.equal(vectoredTarget(0x80000000, CAUSE.timer), 0x8000001c);
  assert.equal(vectoredTarget(0x80000000, { interrupt: true, code: 11 }), 0x8000002c);
  assert.equal(vectoredTarget(0x80000000, CAUSE.load), 0x80000000);
});

// ---- memory map ----
test('the invented map is clean and decodes as the chapter says', () => {
  assert.deepEqual(checkMap(), []);
  assert.equal(decode(0x1000_1004).id, 'dma');
  assert.equal(decode(0x8000_0000 + 5).id, 'dram');
  assert.equal(decode(HOLE), null);
  const dma = REGIONS.find((r) => r.id === 'dma');
  assert.equal(fmtAddr(dma.base + dma.registers.find((g) => g.name === 'STATUS').offset), '0x1000_1004');
  assert.equal(fmtAddr(dma.base + dma.registers.find((g) => g.name === 'LEN').offset), '0x1000_1010');
});

test('PLIC address arithmetic from its specification (source 35, context 1)', () => {
  const id = 35;
  const ctx = 1;
  assert.equal(4 * id, 0x8c);
  assert.equal(0x1000 + 4 * Math.floor(id / 32), 0x1004);
  assert.equal(id % 32, 3);
  assert.equal(0x2000 + 0x80 * ctx + 4 * Math.floor(id / 32), 0x2084);
  assert.equal(0x200000 + 0x1000 * ctx, 0x201000);
});

test('DMA against a CPU copy: 4096 bytes is 1024 stores', () => {
  const w = copyWork(4096);
  assert.equal(w.cpu.stores, 1024);
  assert.equal(w.cpu.loads, 1024);
  assert.equal(w.dma.registerWrites, 4);
  assert.equal(copyWork(16384).cpu.stores, 4096);
});

// ---- AXI arithmetic quoted in the chapter folds ----
test('AXI bursts: 4 KiB boundary checks', () => {
  const crosses = (start, bytes) => Math.floor(start / 4096) !== Math.floor((start + bytes - 1) / 4096);
  assert.equal(0x0fc0 + 8 * 16 - 1, 0x103f);
  assert.equal(crosses(0x0fc0, 128), true);
  assert.equal(crosses(0x1000, 256 * 16), false);
  assert.equal(0x1f80 + 512 - 1, 0x217f);
  assert.equal(crosses(0x1f80, 512), true);
  assert.equal((0x2000 - 0x1f80) / 8, 16);
  assert.equal(512 / 8 - 16, 48);
  // WRAP: 4 beats of 4 bytes from 0x34 wrap at the 16-byte boundary 0x30
  const wrap = (start, beats, size) => {
    const total = beats * size;
    const lo = start - (start % total);
    return Array.from({ length: beats }, (_, k) => lo + ((start - lo + k * size) % total));
  };
  assert.deepEqual(wrap(0x34, 4, 4), [0x34, 0x38, 0x3c, 0x30]);
});

test('sparse Sv39 tree is 28 KiB; a flat table would be 1 GiB', () => {
  assert.equal(7 * 4096, 28 * 1024);
  assert.equal(2 ** 27 * 8, 2 ** 30);
});
