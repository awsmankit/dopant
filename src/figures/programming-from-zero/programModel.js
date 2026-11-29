// Data and small simulators for "Programming from zero: your first Arduino sketch".
// Behaviour follows the Arduino language reference (docs.arduino.cc) and the official Blink and
// Button examples. Tested in programModel.test.js.

// ---------------------------------------------------------------------------------------------
// Lesson 1: a program runs its lines in order. Four lines of Blink's loop(); reorder them and see
// what the LED does.

export const ORDER_LINES = {
  on: { code: 'digitalWrite(LED_BUILTIN, HIGH);', plain: 'LED on', set: 1, ms: 0 },
  wait1: { code: 'delay(1000);', plain: 'wait 1 s', ms: 1000 },
  off: { code: 'digitalWrite(LED_BUILTIN, LOW);', plain: 'LED off', set: 0, ms: 0 },
  wait2: { code: 'delay(1000);', plain: 'wait 1 s', ms: 1000 },
};
export const BLINK_ORDER = ['on', 'wait1', 'off', 'wait2'];

/** Moves item `from` to position `to` in a copy of `order`. */
export function moveLine(order, from, to) {
  const next = [...order];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, item);
  return next;
}

/**
 * Runs loop() `passes` times with the lines in `order`. The LED starts off. Writes take no visible
 * time (microseconds), waits take their milliseconds. Returns the LED level over time as segments
 * of non-zero length, the instants where the level flips and flips straight back (blips), and the
 * total time.
 */
export function runOrder(order, passes = 2) {
  let t = 0;
  let level = 0;
  const segments = [];
  const blips = [];
  let lastSetAt = null; // time of the previous write with no wait since
  for (let p = 0; p < passes; p++) {
    for (const id of order) {
      const line = ORDER_LINES[id];
      if (line.set !== undefined) {
        if (lastSetAt === t && line.set !== level) blips.push({ t, level });
        level = line.set;
        lastSetAt = t;
      }
      if (line.ms > 0) {
        const last = segments[segments.length - 1];
        if (last && last.level === level && last.t1 === t) last.t1 = t + line.ms;
        else segments.push({ t0: t, t1: t + line.ms, level });
        t += line.ms;
        lastSetAt = null;
      }
    }
  }
  return { segments, blips, totalMs: t };
}

/** What a person watching would say the LED does, judged on the second pass (steady state). */
export function looksLike(order) {
  const one = runOrder(order, 1).totalMs;
  const { segments } = runOrder(order, 2);
  let onMs = 0;
  for (const s of segments) {
    const a = Math.max(s.t0, one);
    const b = s.t1;
    if (s.level === 1 && b > a) onMs += b - a;
  }
  const offMs = one - onMs;
  if (onMs === 0) return { kind: 'off', onMs, offMs, text: 'Looks off all the time. It is on for only a few microseconds per pass, far too short to see.' };
  if (offMs === 0) return { kind: 'on', onMs, offMs, text: 'Looks on all the time. It goes off for only a few microseconds per pass, far too short to see.' };
  return { kind: 'blink', onMs, offMs, text: `Blinks: on for ${onMs / 1000} s, off for ${offMs / 1000} s.` };
}

// ---------------------------------------------------------------------------------------------
// Lesson 2: from the IDE to the board. A tiny state machine for plug in, Verify, Upload.

// The sketch shown in the pretend editor; the learner can delete the semicolon on line 6.
export const IDE_CODE = [
  'void setup() {',
  '  pinMode(LED_BUILTIN, OUTPUT);',
  '}',
  '',
  'void loop() {',
  '  digitalWrite(LED_BUILTIN, HIGH);',
  '  delay(1000);',
  '  digitalWrite(LED_BUILTIN, LOW);',
  '  delay(1000);',
  '}',
];
export const TYPO_LINE = 5; // index into IDE_CODE (line 6 as the editor numbers it)

export const IDE_START = { plugged: false, missingSemicolon: false, uploaded: false, log: 'Ready. Plug in the board, then press Verify or Upload.', tone: null };

export function ideStep(state, action) {
  const s = { ...state };
  switch (action) {
    case 'plug':
      s.plugged = true;
      s.log = 'Board found: Arduino Uno, shown in bold in the board list.';
      s.tone = 'ok';
      return s;
    case 'unplug':
      s.plugged = false;
      s.uploaded = false;
      s.log = 'Board unplugged.';
      s.tone = null;
      return s;
    case 'typo':
      s.missingSemicolon = !s.missingSemicolon;
      s.log = s.missingSemicolon ? 'You deleted a semicolon. Press Verify to see what happens.' : 'Semicolon back.';
      s.tone = null;
      return s;
    case 'verify':
      if (s.missingSemicolon) {
        s.log = "Compilation error: expected ';' before 'delay' (line 7). The missing ; is at the end of line 6.";
        s.tone = 'bad';
      } else {
        s.log = 'Compiling sketch... Done compiling. No errors.';
        s.tone = 'ok';
      }
      return s;
    case 'upload':
      if (s.missingSemicolon) {
        s.log = "Compilation error: expected ';' before 'delay' (line 7). Nothing was uploaded.";
        s.tone = 'bad';
      } else if (!s.plugged) {
        s.log = 'Upload failed: no board selected. Plug the board in first.';
        s.tone = 'bad';
      } else {
        s.uploaded = true;
        s.log = 'Compiling... Uploading... Done uploading. The board is now running Blink.';
        s.tone = 'ok';
      }
      return s;
    default:
      return s;
  }
}

// ---------------------------------------------------------------------------------------------
// Lesson 3: Blink, word by word. Each line is a list of [text, key]; key points into WORDS.

export const BLINK_TOKENS = [
  [['// runs once at power-up or reset', 'comment']],
  [['void', 'void'], [' ', null], ['setup', 'setup'], ['()', 'emptyParens'], [' ', null], ['{', 'brace']],
  [['  ', null], ['pinMode', 'pinMode'], ['(', 'callParens'], ['LED_BUILTIN', 'ledBuiltin'], [',', 'comma'], [' ', null], ['OUTPUT', 'output'], [')', 'callParens'], [';', 'semicolon']],
  [['}', 'brace']],
  [['', null]],
  [['// runs over and over, forever', 'comment']],
  [['void', 'void'], [' ', null], ['loop', 'loop'], ['()', 'emptyParens'], [' ', null], ['{', 'brace']],
  [['  ', null], ['digitalWrite', 'digitalWrite'], ['(', 'callParens'], ['LED_BUILTIN', 'ledBuiltin'], [',', 'comma'], [' ', null], ['HIGH', 'high'], [')', 'callParens'], [';', 'semicolon']],
  [['  ', null], ['delay', 'delay'], ['(', 'callParens'], ['1000', 'ms'], [')', 'callParens'], [';', 'semicolon']],
  [['  ', null], ['digitalWrite', 'digitalWrite'], ['(', 'callParens'], ['LED_BUILTIN', 'ledBuiltin'], [',', 'comma'], [' ', null], ['LOW', 'low'], [')', 'callParens'], [';', 'semicolon']],
  [['  ', null], ['delay', 'delay'], ['(', 'callParens'], ['1000', 'ms'], [')', 'callParens'], [';', 'semicolon']],
  [['}', 'brace']],
];

export const WORDS = {
  comment: { name: 'Comment', kind: 'note for people', text: 'Everything after // to the end of the line is a note for people. The computer ignores it, so it takes no space on the chip.' },
  void: { name: 'void', kind: 'keyword', text: 'void means "this function gives nothing back when it finishes". Some functions do hand back a value: digitalRead() hands back HIGH or LOW.' },
  setup: { name: 'setup', kind: 'function name', text: 'A function is a named group of steps. The board runs setup() once, after power-up or reset.' },
  loop: { name: 'loop', kind: 'function name', text: 'The board runs loop() after setup(), and when it reaches the end it starts loop() again, forever.' },
  emptyParens: { name: '( )', kind: 'parentheses', text: 'Parentheses after a name mark a function. Empty ones mean this function needs no inputs.' },
  brace: { name: '{ }', kind: 'braces', text: 'Curly braces group steps. Everything between { and its matching } belongs to the function. Every { needs a }.' },
  pinMode: { name: 'pinMode', kind: 'function call', text: 'A call: it runs a function someone already wrote. pinMode sets a pin to be an input or an output.' },
  callParens: { name: '( )', kind: 'parentheses', text: 'In a call, the parentheses hold the arguments: the values you hand to the function.' },
  ledBuiltin: { name: 'LED_BUILTIN', kind: 'argument', text: 'An argument: a value handed to the function. LED_BUILTIN is a ready-made name for the pin of the LED on the board: pin 13 on the Uno.' },
  comma: { name: ',', kind: 'separator', text: 'A comma separates two arguments.' },
  output: { name: 'OUTPUT', kind: 'argument', text: 'The second argument: make the pin an output, so the program can set its voltage.' },
  semicolon: { name: ';', kind: 'end of statement', text: 'A semicolon ends one statement (one instruction), like a full stop ends a sentence. Leave one out and the sketch will not compile.' },
  digitalWrite: { name: 'digitalWrite', kind: 'function call', text: 'A call that sets a pin HIGH or LOW.' },
  high: { name: 'HIGH', kind: 'argument', text: 'HIGH puts the pin at the board\'s supply voltage, 5 V on the Uno, so current flows through the LED and it lights.' },
  low: { name: 'LOW', kind: 'argument', text: 'LOW puts the pin at 0 V. No current flows and the LED goes out.' },
  delay: { name: 'delay', kind: 'function call', text: 'A call that waits. While it waits, the program does nothing else.' },
  ms: { name: '1000', kind: 'argument', text: 'How long delay() waits, in milliseconds (thousandths of a second). 1000 ms = 1 second.' },
};

// ---------------------------------------------------------------------------------------------
// Lesson 4: variables are named boxes. A step-through of a small sketch.

export const VAR_CODE = [
  'int count = 0;',
  'bool ledOn = false;',
  '',
  'void setup() {',
  '  pinMode(LED_BUILTIN, OUTPUT);',
  '}',
  '',
  'void loop() {',
  '  count = count + 1;',
  '  ledOn = !ledOn;',
  '  digitalWrite(LED_BUILTIN, ledOn);',
  '  delay(1000);',
  '}',
];

export const INT_MIN = -32768;
export const INT_MAX = 32767;

/** Wraps a whole number into the 16-bit int range of an Uno (-32,768 to 32,767). */
export function toInt16(n) {
  return ((((n - INT_MIN) % 65536) + 65536) % 65536) + INT_MIN;
}

const fmtInt = (n) => n.toLocaleString('en-US').replace('-', '\u2212');

/** Steps of the variables sketch: one per line run. `start` is the first value of count. */
export function varSteps(start = 0, passes = 4) {
  const steps = [];
  let count = start;
  let ledOn = false;
  let t = 0;
  steps.push({ line: 0, count, ledOn: null, led: false, t, changed: 'count', caption: `Make a box called count that holds whole numbers (int), and put ${start} in it.` });
  steps.push({ line: 1, count, ledOn, led: false, t, changed: 'ledOn', caption: 'Make a box called ledOn that holds true or false (bool), and put false in it.' });
  steps.push({ line: 4, count, ledOn, led: false, t, changed: null, caption: 'setup() runs once: make the LED pin an output.' });
  for (let p = 1; p <= passes; p++) {
    const before = count;
    const raw = count + 1;
    count = toInt16(raw);
    const overflow = raw !== count;
    steps.push({
      line: 8, count, ledOn, led: ledOn, t, pass: p, changed: 'count', overflow,
      caption: overflow
        ? `Read count (${fmtInt(before)}), add 1... but an int cannot hold ${fmtInt(raw)}. It overflows, typically rolling round to ${fmtInt(count)}.`
        : `Read count (${before}), add 1, and put the result back: count is now ${count}.`,
    });
    ledOn = !ledOn;
    steps.push({ line: 9, count, ledOn, led: !ledOn, t, pass: p, changed: 'ledOn', caption: `! means "not": ledOn flips to ${ledOn}.` });
    steps.push({ line: 10, count, ledOn, led: ledOn, t, pass: p, changed: null, caption: `Write ledOn to the pin: ${ledOn ? 'true counts as HIGH, so the LED lights' : 'false counts as LOW, so the LED goes out'}.` });
    t += 1000;
    steps.push({ line: 11, count, ledOn, led: ledOn, t, pass: p, changed: null, caption: 'Wait 1 second. Then loop() starts again from its top line.' });
  }
  return steps;
}

// ---------------------------------------------------------------------------------------------
// Lesson 5: if and else. The loop() of the official Button example, with pin numbers written in.

export const BUTTON_CODE = [
  'int buttonState = 0;',
  '',
  'void loop() {',
  '  buttonState = digitalRead(2);',
  '  if (buttonState == HIGH) {',
  '    digitalWrite(13, HIGH);',
  '  } else {',
  '    digitalWrite(13, LOW);',
  '  }',
  '}',
];

/**
 * One pass of the Button loop. With `assignBug` the condition is written `buttonState = HIGH`
 * (one equals sign): it puts HIGH into the box, and the test is then always true.
 */
export function buttonPass(pressed, assignBug = false) {
  const read = pressed ? 'HIGH' : 'LOW';
  const stateAfter = assignBug ? 'HIGH' : read;
  const condition = assignBug ? true : read === 'HIGH';
  return { read, stateAfter, condition, branch: condition ? 'if' : 'else', led: condition };
}

// ---------------------------------------------------------------------------------------------
// Lesson 6: Serial.print and the Serial Monitor. Lines the learner can comment out.

export const SERIAL_CODE = [
  'int count = 0;',
  '',
  'void setup() {',
  '  Serial.begin(9600);',
  '}',
  '',
  'void loop() {',
  '  Serial.print("count = ");',
  '  Serial.println(count);',
  '  count = count + 1;',
  '  delay(1000);',
  '}',
];
export const SERIAL_TOGGLE = [7, 8, 9, 10];
export const BAUD = 9600;
export const BITS_PER_CHAR = 10; // 8 data bits plus a start and a stop bit (the default 8N1 framing)

/** Characters one pass of loop() sends, given the commented-out lines and the count. */
export function passText(off, count) {
  let s = '';
  if (!off.has(7)) s += 'count = ';
  if (!off.has(8)) s += `${count}\r\n`;
  return s;
}

/** Time one pass takes, in ms: the delay if present, otherwise the time to send its characters. */
export function passMs(off, count) {
  if (!off.has(10)) return 1000;
  const chars = passText(off, count).length;
  return Math.max(0.001, (chars * BITS_PER_CHAR * 1000) / BAUD);
}

/**
 * What the Serial Monitor shows after `simMs` of running. Returns the number of passes started, the last
 * `keep` lines of text, and the lines printed per second at the present count.
 */
export function serialAt(off, simMs, keep = 8) {
  let t = 0;
  let count = 0;
  let passes = 0;
  let text = '';
  const cap = 20000;
  while (passes < cap) {
    if (t > simMs + 1e-9) break; // a pass prints as soon as it starts
    const dt = passMs(off, count);
    text += passText(off, count);
    if (text.length > 4000) text = text.slice(-2000);
    if (!off.has(9)) count = toInt16(count + 1);
    t += dt;
    passes++;
  }
  const lines = text.split('\r\n');
  const tail = lines.slice(-keep - 1);
  return { passes, lines: tail, perSecond: off.has(8) ? 0 : 1000 / passMs(off, count) };
}

// ---------------------------------------------------------------------------------------------
// Lesson 7: bits, bytes and hex.

export const HEX_DIGITS = '0123456789ABCDEF';

/** bits: array of 8 numbers, bits[0] is bit 7 (worth 128) ... bits[7] is bit 0 (worth 1). */
export function bitsToValue(bits) {
  return bits.reduce((v, b) => v * 2 + (b ? 1 : 0), 0);
}

export function valueToBits(v) {
  return Array.from({ length: 8 }, (_, i) => (v >> (7 - i)) & 1);
}

export function toHex2(v) {
  return `0x${HEX_DIGITS[(v >> 4) & 15]}${HEX_DIGITS[v & 15]}`;
}

export function toBin8(v) {
  return `0b${valueToBits(v).join('')}`;
}

/** If exactly one bit is set, its number n (so the value is 1 << n); otherwise null. */
export function singleBit(v) {
  if (v <= 0 || (v & (v - 1)) !== 0) return null;
  return Math.log2(v);
}

/** Place value of bit n: 2 multiplied by itself n times. */
export function placeValue(n) {
  return 1 << n;
}
