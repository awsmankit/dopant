import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BLINK_ORDER, moveLine, runOrder, looksLike, IDE_START, ideStep, IDE_CODE, TYPO_LINE,
  BLINK_TOKENS, WORDS, toInt16, INT_MIN, INT_MAX, varSteps, VAR_CODE, buttonPass, BUTTON_CODE,
  SERIAL_CODE, SERIAL_TOGGLE, passText, passMs, serialAt, bitsToValue, valueToBits, toHex2, toBin8,
  singleBit, placeValue, HEX_DIGITS,
} from './programModel.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('lesson 1: Blink order blinks 1 s on, 1 s off', () => {
  const r = runOrder(BLINK_ORDER, 2);
  assert.equal(r.totalMs, 4000);
  assert.deepEqual(r.segments, [
    { t0: 0, t1: 1000, level: 1 },
    { t0: 1000, t1: 2000, level: 0 },
    { t0: 2000, t1: 3000, level: 1 },
    { t0: 3000, t1: 4000, level: 0 },
  ]);
  const l = looksLike(BLINK_ORDER);
  assert.equal(l.kind, 'blink');
  assert.equal(l.onMs, 1000);
});

test('lesson 1: reordered lines change what the LED does', () => {
  assert.equal(looksLike(['on', 'off', 'wait1', 'wait2']).kind, 'off');
  assert.equal(looksLike(['off', 'on', 'wait1', 'wait2']).kind, 'on');
  assert.equal(looksLike(['on', 'wait1', 'wait2', 'off']).kind, 'on'); // off, then on again at once
  assert.equal(looksLike(['wait1', 'on', 'wait2', 'off']).kind, 'blink');
  assert.ok(runOrder(['on', 'off', 'wait1', 'wait2']).blips.length > 0);
  assert.deepEqual(moveLine(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moveLine(['a', 'b', 'c', 'd'], 3, 0), ['d', 'a', 'b', 'c']);
});

test('lesson 2: upload needs a board and a sketch that compiles', () => {
  assert.equal(IDE_CODE[TYPO_LINE].trim(), 'digitalWrite(LED_BUILTIN, HIGH);');
  let s = ideStep(IDE_START, 'upload');
  assert.equal(s.uploaded, false);
  assert.equal(s.tone, 'bad');
  s = ideStep(s, 'verify');
  assert.equal(s.tone, 'ok'); // Verify compiles without a board
  s = ideStep(s, 'plug');
  s = ideStep(s, 'typo');
  s = ideStep(s, 'upload');
  assert.equal(s.uploaded, false);
  assert.match(s.log, /expected ';' before 'delay'/);
  s = ideStep(ideStep(s, 'typo'), 'upload');
  assert.equal(s.uploaded, true);
  assert.equal(ideStep(s, 'unplug').uploaded, false);
});

test('lesson 3: every Blink token has an explanation', () => {
  for (const line of BLINK_TOKENS) for (const [, key] of line) if (key) assert.ok(WORDS[key], `no entry for ${key}`);
  const code = BLINK_TOKENS.map((l) => l.map(([t]) => t).join(''));
  assert.equal(code[2], '  pinMode(LED_BUILTIN, OUTPUT);');
  assert.equal(code[8], '  delay(1000);');
  assert.match(WORDS.ms.text, /1000 ms = 1 second/);
  assert.match(WORDS.ledBuiltin.text, /pin 13/);
});

test('lesson 4: int on an Uno is 16-bit, -32,768 to 32,767', () => {
  assert.equal(INT_MIN, -(2 ** 15));
  assert.equal(INT_MAX, 2 ** 15 - 1);
  assert.equal(toInt16(32767), 32767);
  assert.equal(toInt16(32768), -32768);
  assert.equal(toInt16(-32769), 32767);
  assert.equal(toInt16(5), 5);
  // check question: counting once a second from 0 passes 32,767 after about 9.1 hours
  near(INT_MAX / 3600, 9.1, 0.01);
});

test('lesson 4: the variables step-through', () => {
  const s = varSteps(0, 2);
  assert.equal(s.length, 3 + 2 * 4);
  assert.equal(VAR_CODE[s[3].line].trim(), 'count = count + 1;');
  assert.equal(s[3].count, 1);
  assert.equal(s[4].ledOn, true);
  assert.equal(s[5].led, true);
  assert.equal(s[7].count, 2);
  assert.equal(s[8].ledOn, false);
  assert.equal(s[s.length - 1].t, 2000);
  const big = varSteps(32766, 2);
  assert.equal(big[3].count, 32767);
  assert.equal(big[7].count, -32768);
  assert.equal(big[7].overflow, true);
});

test('lesson 5: if/else with the button', () => {
  assert.equal(BUTTON_CODE[4].trim(), 'if (buttonState == HIGH) {');
  assert.deepEqual(buttonPass(true), { read: 'HIGH', stateAfter: 'HIGH', condition: true, branch: 'if', led: true });
  assert.deepEqual(buttonPass(false), { read: 'LOW', stateAfter: 'LOW', condition: false, branch: 'else', led: false });
  // one equals sign: always true, LED always on
  assert.equal(buttonPass(false, true).led, true);
  assert.equal(buttonPass(false, true).stateAfter, 'HIGH');
});

test('lesson 6: Serial Monitor output', () => {
  assert.equal(SERIAL_CODE[3].trim(), 'Serial.begin(9600);');
  for (const i of SERIAL_TOGGLE) assert.ok(SERIAL_CODE[i].startsWith('  '));
  const none = new Set();
  assert.equal(passText(none, 0), 'count = 0\r\n');
  const r = serialAt(none, 2999);
  assert.equal(r.passes, 3);
  assert.deepEqual(r.lines.filter(Boolean), ['count = 0', 'count = 1', 'count = 2']);
  // println commented out: everything on one line
  const noLn = serialAt(new Set([8]), 2999);
  assert.deepEqual(noLn.lines, ['count = count = count = ']);
  // count + 1 commented out: 0 forever
  assert.deepEqual(serialAt(new Set([9]), 1999).lines.filter(Boolean), ['count = 0', 'count = 0']);
  // delay commented out: 11 characters at 9600 baud, 10 bits each = 11.46 ms, about 87 lines a second
  near(passMs(new Set([10]), 5), (11 * 10 * 1000) / 9600, 1e-9);
  near(passMs(new Set([10]), 5), 11.46, 0.01);
  near(serialAt(new Set([10]), 100).perSecond, 87.3, 0.1);
});

test('lesson 7: bits, bytes and hex', () => {
  assert.equal(bitsToValue([1, 1, 1, 1, 1, 1, 1, 1]), 255);
  assert.equal(toHex2(255), '0xFF');
  assert.equal(HEX_DIGITS.indexOf('A'), 10);
  assert.equal(1 << 5, 32);
  assert.equal(placeValue(5), 32);
  assert.equal(toBin8(32), '0b00100000');
  assert.equal(toHex2(32), '0x20');
  assert.equal(singleBit(32), 5);
  assert.equal(singleBit(40), null);
  assert.equal(singleBit(0), null);
  assert.deepEqual(valueToBits(0b00100000), [0, 0, 1, 0, 0, 0, 0, 0]);
  // check questions
  assert.equal(0b00001010, 10);
  assert.equal(toHex2(10), '0x0A');
  assert.equal((1 << 5) + (1 << 3), 40);
  assert.equal(toHex2(40), '0x28');
  assert.equal(0x7b, 123); // integer constants reference: 0x7B = 123
  assert.equal(parseInt('0101', 8), 65); // a leading 0 means octal
});
