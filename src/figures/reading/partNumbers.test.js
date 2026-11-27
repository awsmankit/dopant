import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, spell, capCode, formatFarads } from './partNumbers.js';

const part = (id) => PARTS.find((p) => p.id === id);

test('fields spell the part numbers in the chapter', () => {
  assert.equal(spell(part('murata').fields()), 'GRM31CR71E475KA88');
  assert.equal(spell(part('atmega').fields('PU')), 'ATmega328P-PU');
  assert.equal(spell(part('atmega').fields('PN')), 'ATmega328P-PN');
  assert.equal(spell(part('atmega').fields('AU')), 'ATmega328P-AU');
  assert.equal(spell(part('atmega').fields('AUR')), 'ATmega328P-AUR');
  assert.equal(spell(part('transistor').fields('RLRAG')), '2N3904RLRAG');
  assert.equal(spell(part('transistor').fields('G')), '2N3904G');
  assert.equal(spell(part('transistor').fields('RLRA')), '2N3904RLRA');
  assert.equal(spell(part('transistor').fields('bulk')), '2N3904');
});

test('capacitance code 475 is 4.7 uF and 104 is 100 nF', () => {
  assert.equal(formatFarads(capCode('475')), '4.7 µF');
  assert.equal(formatFarads(capCode('104')), '100 nF');
  assert.equal(formatFarads(capCode('220')), '22 pF');
});
