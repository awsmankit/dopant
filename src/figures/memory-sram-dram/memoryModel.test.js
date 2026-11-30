import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  KINDS, afterPowerLoss, clickBit, eraseBlock,
  addressBits, splitAddress, joinAddress, toBinary, capacityBits,
  sramCell,
  holdTimeUs, dropAfter, refreshTrace, tRefiUs, refreshBusy, DDR4_REFRESH, LEAK,
  shareSignal, readSteps, SHARE,
  accessCase, accessTimeline, clocksToNs, peakGBs,
} from './memoryModel.js';

const kind = (id) => KINDS.find((k) => k.id === id);
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

test('power loss: SRAM, DRAM and registers forget, ROM and flash keep', () => {
  const bits = [1, 0, 1, 1];
  assert.deepEqual(afterPowerLoss(kind('sram'), bits), [null, null, null, null]);
  assert.deepEqual(afterPowerLoss(kind('dram'), bits), [null, null, null, null]);
  assert.deepEqual(afterPowerLoss(kind('reg'), bits), [null, null, null, null]);
  assert.deepEqual(afterPowerLoss(kind('rom'), bits), bits);
  assert.deepEqual(afterPowerLoss(kind('flash'), bits), bits);
  assert.equal(kind('dram').refresh, true);
  assert.equal(kind('sram').refresh, false);
  assert.equal(kind('sram').perBit, '6 transistors');
});

test('writing: RAM flips, ROM refuses, flash programs 1 to 0 only, erase sets the block to 1', () => {
  assert.deepEqual(clickBit(kind('sram'), [1, 0], 1, true).bits, [1, 1]);
  assert.deepEqual(clickBit(kind('dram'), [null, 0], 0, true).bits, [1, 0]);
  assert.deepEqual(clickBit(kind('rom'), [1, 0], 0, true).bits, [1, 0]);
  assert.deepEqual(clickBit(kind('flash'), [1, 0], 0, true).bits, [0, 0]);
  assert.deepEqual(clickBit(kind('flash'), [1, 0], 1, true).bits, [1, 0]);
  assert.match(clickBit(kind('flash'), [1, 0], 1, true).note, /Erase/);
  assert.deepEqual(clickBit(kind('sram'), [1, 0], 0, false).bits, [1, 0]);
  assert.deepEqual(eraseBlock([0, 1, 0]), [1, 1, 1]);
});

test('addresses: bits, row/column split, capacity', () => {
  assert.equal(addressBits(1024), 10);
  assert.equal(addressBits(4096), 12);
  assert.equal(addressBits(16), 4);
  // 1011: row bits 10 = 2, column bits 11 = 3
  assert.deepEqual(splitAddress(0b1011, 2), { row: 2, col: 3 });
  assert.equal(joinAddress(2, 3, 2), 11);
  assert.equal(toBinary(11, 4), '1011');
  assert.equal(toBinary(2, 4), '0010');
  // 4096 words with 7 column bits: 5 row bits, 32 rows
  assert.equal(splitAddress(4095, 7).row, 31);
  // Micron 16Gb x8: 16 banks, 17 row bits, 10 column bits, 8 bits wide = 2^34 bits = 16 Gb
  assert.equal(capacityBits({ banks: 16, rowBits: 17, colBits: 10, width: 8 }), 2 ** 34);
  // 1024 x 32 memory holds 4096 bytes
  assert.equal(capacityBits({ rowBits: 10, colBits: 0, width: 32 }) / 8, 4096);
});

test('6T SRAM: hold keeps the bit, write flips it, read leaves it and dips the 0 side', () => {
  const hold = sramCell(1, { power: true, wl: false, driver: 'w0' });
  assert.equal(hold.q, 1, 'write driver does nothing while the word line is off');
  assert.equal(hold.mode, 'hold');
  assert.deepEqual(hold.on, { p1: true, n1: false, p2: false, n2: true, a1: false, a2: false });

  const write = sramCell(1, { power: true, wl: true, driver: 'w0' });
  assert.equal(write.q, 0);
  assert.equal(write.qb, 1);
  assert.equal(write.mode, 'write');
  assert.deepEqual(write.on, { p1: false, n1: true, p2: true, n2: false, a1: true, a2: true });

  const afterClose = sramCell(write.q, { power: true, wl: false, driver: 'read' });
  assert.equal(afterClose.q, 0, 'the loop holds the new value after the word line closes');

  const read1 = sramCell(1, { power: true, wl: true, driver: 'read' });
  assert.equal(read1.q, 1);
  assert.equal(read1.bl, 'high');
  assert.equal(read1.blb, 'dip');
  assert.equal(read1.sense, 1);
  const read0 = sramCell(0, { power: true, wl: true, driver: 'read' });
  assert.equal(read0.bl, 'dip');
  assert.equal(read0.sense, 0);

  const off = sramCell(1, { power: false, wl: true, driver: 'w1' });
  assert.equal(off.q, null);
  const back = sramCell(off.q, { power: true, wl: false, driver: 'read' });
  assert.equal(back.q, null, 'after power returns the old bit is gone');
});

test('DRAM leakage: the notes example gives 50 µs', () => {
  assert.equal(holdTimeUs(50, 1, 1), 50);
  assert.equal(holdTimeUs(LEAK.cFf, LEAK.dropV, 2), 25);
  close(dropAfter(10, 1, 50), 0.2); // 20 mV per µs
  const ok = refreshTrace({ intervalUs: 40, iNa: 1 });
  assert.equal(ok.survived, true);
  close(Math.max(...ok.pts.map((p) => p[1])), 0.8);
  const lost = refreshTrace({ intervalUs: 60, iNa: 1 });
  assert.equal(lost.survived, false);
  assert.equal(lost.lostAt, 50);
  assert.equal(refreshTrace({ intervalUs: 50, iNa: 1 }).survived, true);
});

test('DDR4 refresh: 7.8125 µs, 4.48 % busy, 8.96 % when hot', () => {
  const refi = tRefiUs(DDR4_REFRESH.windowMs, DDR4_REFRESH.commands);
  assert.equal(refi, 7.8125);
  assert.equal(tRefiUs(DDR4_REFRESH.hotWindowMs, DDR4_REFRESH.commands), 3.90625);
  close(refreshBusy(350, refi) * 100, 4.48);
  close(refreshBusy(350, 3.90625) * 100, 8.96);
});

test('DRAM read: 30 fF on 300 fF moves the bit line 45 mV, then the read restores the cell', () => {
  close(shareSignal(0.5, 30, 300), 0.5 * 30 / 330);
  assert.equal(Math.round(shareSignal(0.5, 30, 300) * 1000), 45);
  const s = readSteps(1);
  assert.equal(s[0].bitline, 0);
  assert.equal(s[0].cell, SHARE.swingV);
  assert.equal(Math.round(s[1].cell * 1000), 45, 'after sharing the cell itself holds only 45 mV');
  assert.equal(s[1].cell, s[1].bitline);
  assert.equal(s[2].bitline, 0.5);
  assert.equal(s[3].cell, 0.5, 'restored');
  assert.equal(s[3].wl, false);
  const z = readSteps(0);
  assert.equal(Math.round(z[1].bitline * 1000), -45);
  assert.equal(z[2].sensed, 0);
});

test('DDR4-3200: hit 13.75 ns, miss 27.5 ns, conflict 41.25 ns', () => {
  assert.equal(accessCase(null, 3), 'miss');
  assert.equal(accessCase(3, 3), 'hit');
  assert.equal(accessCase(2, 3), 'conflict');
  assert.equal(clocksToNs(22), 13.75);
  const hit = accessTimeline('hit');
  assert.deepEqual(hit.cmds.map((c) => [c.name, c.clock]), [['READ', 0]]);
  assert.equal(hit.dataClock, 22);
  assert.equal(hit.latencyNs, 13.75);
  const miss = accessTimeline('miss');
  assert.deepEqual(miss.cmds.map((c) => [c.name, c.clock]), [['ACT', 0], ['READ', 22]]);
  assert.equal(miss.latencyNs, 27.5);
  const conflict = accessTimeline('conflict');
  assert.deepEqual(conflict.cmds.map((c) => [c.name, c.clock]), [['PRE', 0], ['ACT', 22], ['READ', 44]]);
  assert.equal(conflict.dataClock, 66);
  assert.equal(conflict.dataEnd, 70);
  assert.equal(conflict.latencyNs, 41.25);
  // burst of 8 transfers = 4 clocks = 2.5 ns; 3200 MT/s × 8 B = 25.6 GB/s
  assert.equal(clocksToNs(4), 2.5);
  close(peakGBs(3200, 8), 25.6);
});
