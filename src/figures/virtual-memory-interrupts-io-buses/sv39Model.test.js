import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitVa, joinVa, walk, exampleMemory, SATP_PPN, EXAMPLE_VA, hex, makePte, tableCount, PAGE } from './sv39Model.js';

test('chapter: splitting 0x40123456', () => {
  const { vpn, offset } = splitVa(0x40123456n);
  assert.deepEqual(vpn, [0x123, 0, 1]);
  assert.equal(offset, 0x456);
  assert.equal(joinVa(1, 0, 0x123, 0x456), 0x40123456n);
});

test('chapter check-yourself: 0xC0001ABC splits into 3, 0, 1, 0xABC', () => {
  const { vpn, offset } = splitVa(0xc0001abcn);
  assert.deepEqual(vpn, [1, 0, 3]);
  assert.equal(offset, 0xabc);
});

test('chapter: the PTE encodings', () => {
  assert.equal(hex(makePte(0x80002, ['V'])), '0x20000801');
  assert.equal(hex(makePte(0x80003, ['V'])), '0x20000c01');
  assert.equal(hex(makePte(0x80123, ['V', 'R', 'W', 'U', 'A', 'D'])), '0x20048cd7');
});

test('chapter worked walk: 0x40123456 -> 0x80123456', () => {
  const r = walk(EXAMPLE_VA, exampleMemory(), SATP_PPN);
  assert.equal(r.fault, undefined);
  assert.deepEqual(r.steps.map((s) => hex(s.pteAddr)), ['0x80001008', '0x80002000', '0x80003918']);
  assert.deepEqual(r.steps.map((s) => hex(s.pte)), ['0x20000801', '0x20000c01', '0x20048cd7']);
  assert.deepEqual(r.steps.map((s) => s.kind), ['pointer', 'pointer', 'leaf']);
  assert.deepEqual(r.steps.map((s) => hex(s.table)), ['0x80001000', '0x80002000', '0x80003000']);
  assert.equal(hex(r.pa), '0x80123456');
});

test('chapter: three regions need seven tables (28 KiB); stack and code walks work', () => {
  const mem = exampleMemory();
  assert.equal(tableCount(mem), 7);
  assert.equal(tableCount(mem) * Number(PAGE), 28 * 1024);
  assert.deepEqual(splitVa(0x3fffffe000n).vpn, [510, 511, 255]);
  assert.ok(walk(0x3fffffe000n, mem, SATP_PPN).pa);
  assert.ok(walk(0x10000n, mem, SATP_PPN).pa);
});

test('faults: unmapped VPN[2] faults at level 2 with load cause 13; store to code faults with 15', () => {
  const mem = exampleMemory();
  const r = walk(0xc0001abcn, mem, SATP_PPN);
  assert.equal(r.fault.level, 2);
  assert.equal(r.fault.cause, 13);
  assert.equal(r.steps.length, 1);
  const s = walk(0x10000n, mem, SATP_PPN, { access: 'store' });
  assert.equal(s.fault.cause, 15);
});

test('hand-worked: code and stack walks land on the expected pages', () => {
  const mem = exampleMemory();
  // 0x10000: VPN[2] = 0, VPN[1] = 0, VPN[0] = 16 -> code page 0x80200
  assert.deepEqual(splitVa(0x10000n).vpn, [16, 0, 0]);
  assert.equal(hex(walk(0x10000n, mem, SATP_PPN, { access: 'fetch' }).pa), '0x80200000');
  // 0x3fffffe000: VPN[0] = 510 -> stack page 0x80300 + (510 - 504) = 0x80306
  assert.equal(hex(walk(0x3fffffe000n, mem, SATP_PPN).pa), '0x80306000');
  // a user-mode store to a read-only code page is a store page fault (15)
  assert.equal(walk(0x10000n, mem, SATP_PPN, { access: 'store' }).fault.cause, 15);
  // a supervisor access to a U = 1 page is allowed by this simplified model only when userMode = false
  assert.equal(hex(walk(EXAMPLE_VA, mem, SATP_PPN, { userMode: false }).pa), '0x80123456');
});

test('megapage leaf at level 1: lower VPN copied into the physical address', () => {
  const mem = new Map();
  mem.set(0x80001000n + 1n * 8n, makePte(0x80002, ['V']));
  // level-1 entry 0 is a leaf for a 2 MiB page at PPN 0x80200 (aligned: low 9 bits zero)
  mem.set(0x80002000n, makePte(0x80200, ['V', 'R', 'W', 'U', 'A', 'D']));
  const r = walk(0x40123456n, mem, SATP_PPN);
  assert.equal(r.steps.length, 2);
  assert.equal(hex(r.pa), '0x80323456');
  // misaligned superpage faults
  mem.set(0x80002000n, makePte(0x80201, ['V', 'R', 'W', 'U', 'A', 'D']));
  assert.equal(walk(0x40123456n, mem, SATP_PPN).fault.reason, 'misaligned superpage');
});
