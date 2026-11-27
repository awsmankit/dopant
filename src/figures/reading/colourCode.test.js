import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode, formatOhms, range, COLOURS, allowed, EXAMPLES } from './colourCode.js';

test('the chapter and IEC 60062 examples decode correctly', () => {
  const v = (b) => {
    const d = decode(b);
    return `${formatOhms(d.ohms)} ±${d.tol} %`;
  };
  assert.equal(v(['violet', 'green', 'yellow', 'gold']), '750 kΩ ±5 %');
  assert.equal(v(['brown', 'black', 'orange', 'gold']), '10 kΩ ±5 %');
  assert.equal(v(['yellow', 'violet', 'red', 'gold']), '4.7 kΩ ±5 %');
  assert.equal(v(['red', 'yellow', 'white', 'orange', 'brown']), '249 kΩ ±1 %');
  assert.equal(v(['blue', 'grey', 'red']), '6.8 kΩ ±20 %');
  assert.equal(decode(['violet', 'green', 'yellow', 'gold']).digits, 75);
  assert.equal(decode(['violet', 'green', 'yellow', 'gold']).exp, 4);
  for (const e of EXAMPLES) assert.ok(decode(e.bands).ok);
});

test('tolerances follow IEC 60062:2016 Table 1, not the common web charts', () => {
  assert.equal(COLOURS.grey.tol, 0.01);
  assert.equal(COLOURS.orange.tol, 0.05);
  assert.equal(COLOURS.yellow.tol, 0.02);
  assert.equal(COLOURS.black.tol, null);
  assert.equal(COLOURS.white.tol, null);
  assert.equal(COLOURS.pink.exp, -3);
  assert.deepEqual(allowed('tol'), ['brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'gold', 'silver']);
});

test('gold and silver multipliers give values below 10 ohms', () => {
  assert.equal(formatOhms(decode(['yellow', 'violet', 'gold', 'gold']).ohms), '4.7 Ω');
  assert.equal(formatOhms(decode(['yellow', 'violet', 'silver', 'gold']).ohms), '0.47 Ω');
});

test('reading from the wrong end', () => {
  const back4 = decode(['gold', 'orange', 'black', 'brown']);
  assert.equal(back4.ok, false);
  assert.equal(back4.badBand, 0);
  // A 5-band part read backwards can still look valid, which is why the tolerance band is set apart.
  const back5 = decode(['brown', 'orange', 'white', 'yellow', 'red']);
  assert.equal(back5.ok, true);
  assert.equal(formatOhms(back5.ohms), '1.39 MΩ');
  assert.equal(back5.tol, 2);
});

test('tolerance range', () => {
  assert.deepEqual(range(decode(['brown', 'black', 'orange', 'gold'])), [9500, 10500]);
});
