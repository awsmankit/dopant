// Pure models for the figures of "Verilog and SystemVerilog: hardware as code". The figures only draw
// what these functions return; hdlModel.test.js checks them against hand-worked values.
//
// Every circuit here is tiny, so it is evaluated directly with & and | on 0/1 values.

// ---------------------------------------------------------------------------------------------
// 1. Code runs in order, hardware runs at once (code-order-vs-hardware)
// ---------------------------------------------------------------------------------------------

/** The two statements, as Arduino C and as Verilog. Same maths, different meaning. */
export const ORDER_LINES = {
  x: { c: 'x = a & b;', v: 'assign x = a & b;', plain: 'x is a AND b' },
  y: { c: 'y = x | c;', v: 'assign y = x | c;', plain: 'y is x OR c' },
};
export const START_ORDER = ['x', 'y'];

/** The circuit both Verilog orders describe: an AND gate feeding an OR gate. */
export function andOr({ a, b, c }) {
  const x = a & b;
  return { x, y: x | c };
}

/**
 * One pass of Arduino's loop() with the two C lines in `order`. Variables keep their values from the
 * previous pass (`prev`), as global variables do. Returns the values after each line and at the end.
 */
export function runCPass(order, inp, prev) {
  let { x, y } = prev;
  const steps = [];
  for (const id of order) {
    if (id === 'x') x = inp.a & inp.b;
    else y = x | inp.c;
    steps.push({ id, x, y });
  }
  return { x, y, steps };
}

/** The swapped order is just the other one; with two lines, any click swaps them. */
export const swapOrder = (order) => [order[1], order[0]];

// ---------------------------------------------------------------------------------------------
// 2. A module is a box with pins (verilog-module-to-hardware)
// ---------------------------------------------------------------------------------------------

/** Each line of the and_or module and the part of the drawing it creates. */
export const MODULE_LINES = [
  { code: 'module and_or (', part: 'box', title: 'module … starts the box', text: 'module starts one block of hardware and gives it a name, and_or. Everything up to endmodule is inside the box.' },
  { code: '  input  wire a, b, c,', part: 'inputs', title: 'Three input pins', text: 'Ports are the pins of the box. These three are inputs: signals come in from outside.' },
  { code: '  output wire y', part: 'output', title: 'One output pin', text: 'An output pin: the box drives this signal for whatever is connected outside.' },
  { code: ');', part: 'box', title: 'End of the pin list', text: 'The pin list ends here. These four pins are the only way into or out of the box.' },
  { code: '  wire x;', part: 'x', title: 'An inside wire', text: 'wire x declares a connection inside the box. It joins the AND gate to the OR gate and has no pin.' },
  { code: '  assign x = a & b;', part: 'and', title: 'An AND gate', text: 'assign connects x to the output of a & b for good. That is an AND gate, working all the time.' },
  { code: '  assign y = x | c;', part: 'or', title: 'An OR gate', text: 'A second gate: y is x OR c. It runs at the same time as the first; the order of the two lines does not matter.' },
  { code: 'endmodule', part: 'box', title: 'endmodule closes the box', text: 'The end of the block. This module made two gates, four pins and one inside wire.' },
];
export const MODULE_PARTS = ['box', 'inputs', 'output', 'x', 'and', 'or'];

// ---------------------------------------------------------------------------------------------
// 3. Logic now, or at the clock edge (always-blocks-to-hardware)
// ---------------------------------------------------------------------------------------------

export const ALWAYS_START = { a: 0, b: 0, clk: 0, q: 0 };

/** The code of the figure, and which drawn rows (1 = y1, 2 = y2, 3 = q) each line makes. */
export const ALWAYS_LINES = [
  { code: 'wire y1;', rows: [1], title: 'wire: a connection', text: 'y1 is driven by an assign, so it is declared as a wire.' },
  { code: 'reg  y2, q;', rows: [2, 3], title: 'reg does not mean register', text: 'reg is Verilog\'s word for a signal set inside an always block. y2 is a reg but becomes a plain gate; only q becomes a flip-flop, because of its clock edge.' },
  { code: 'assign y1 = a & b;', rows: [1], title: 'assign: a gate', text: 'An AND gate. y1 follows a and b at once.' },
  { code: 'always @* y2 = a & b;', rows: [2], title: 'always @*: logic again', text: 'The * means: run again whenever any input changes. With = inside, this is the same AND gate as the assign line.' },
  { code: 'always @(posedge clk) q <= a & b;', rows: [3], title: 'always @(posedge clk): a flip-flop', text: 'Act only at the rising edge of clk. This is an AND gate feeding a flip-flop: q takes the value of a & b at each edge and holds it until the next one.' },
];

/** Apply one learner action: 'a' or 'b' flips that input, 'edge' is one rising clock edge. */
export function alwaysStep(s, ev) {
  if (ev === 'a') return { ...s, a: 1 - s.a };
  if (ev === 'b') return { ...s, b: 1 - s.b };
  if (ev === 'edge') return { ...s, q: s.a & s.b }; // q <= a & b, only here
  throw new Error(`unknown event ${ev}`);
}

/** The three outputs: assign y1 = a & b; always @* y2 = a & b; always @(posedge clk) q <= a & b; */
export const alwaysOutputs = (s) => ({ y1: s.a & s.b, y2: s.a & s.b, q: s.q });

/**
 * Waveforms for a list of actions, each action taking STEP time units. A clock edge is drawn as a
 * pulse: clk rises at the start of its slot and falls halfway through. Returns { waves, end, states },
 * with waves in the { time, value } format of src/sim/logic.js.
 */
export const STEP = 2;
export function alwaysTrace(events, start = ALWAYS_START) {
  const names = ['a', 'b', 'clk', 'y1', 'y2', 'q'];
  const waves = Object.fromEntries(names.map((n) => [n, []]));
  const put = (t, vals) => {
    for (const n of names) {
      const w = waves[n];
      if (w.length === 0 || w[w.length - 1].value !== vals[n]) w.push({ time: t, value: vals[n] });
    }
  };
  let s = start;
  put(0, { ...s, clk: 0, ...alwaysOutputs(s) });
  const states = [s];
  events.forEach((ev, i) => {
    const t = STEP * (i + 1);
    s = alwaysStep(s, ev);
    states.push(s);
    put(t, { ...s, clk: ev === 'edge' ? 1 : 0, ...alwaysOutputs(s) });
    if (ev === 'edge') put(t + STEP / 2, { ...s, clk: 0, ...alwaysOutputs(s) });
  });
  return { waves, end: STEP * (events.length + 1), states };
}

// ---------------------------------------------------------------------------------------------
// 4. A missing else builds a latch (missing-else-latch)
// ---------------------------------------------------------------------------------------------

export const LATCH_START = { d: 0, en: 0 };
/** The input history the figure opens with: d to 1, en to 1, en back to 0, d back to 0. */
export const LATCH_EVENTS = ['d', 'en', 'en', 'd'];

/**
 * y for both versions of   always @* begin if (en) y = d; else y = 1'b0; end
 *  - withElse: y = en ? d : 0, which is an AND gate.
 *  - noElse: y = d while en is 1, and keeps its last value while en is 0: a latch.
 * `prevLatch` is the latch's value before this moment.
 */
export function latchOutputs({ d, en }, prevLatch) {
  return { withElse: en & d, noElse: en ? d : prevLatch };
}

/** Values after each action ('d' or 'en' flips that input), and waveforms as in alwaysTrace. */
export function latchTrace(events, start = LATCH_START, latchInit = 0) {
  const names = ['en', 'd', 'withElse', 'noElse'];
  const waves = Object.fromEntries(names.map((n) => [n, []]));
  let s = start;
  let held = latchOutputs(s, latchInit).noElse;
  const rows = [{ ...s, ...latchOutputs(s, latchInit) }];
  const put = (t, row) => {
    for (const n of names) {
      const w = waves[n];
      if (w.length === 0 || w[w.length - 1].value !== row[n]) w.push({ time: t, value: row[n] });
    }
  };
  put(0, rows[0]);
  events.forEach((ev, i) => {
    s = ev === 'd' ? { ...s, d: 1 - s.d } : { ...s, en: 1 - s.en };
    const out = latchOutputs(s, held);
    held = out.noElse;
    const row = { ...s, ...out };
    rows.push(row);
    put(STEP * (i + 1), row);
  });
  return { waves, end: STEP * (events.length + 1), rows };
}

// ---------------------------------------------------------------------------------------------
// 5. Design code and testbench code (synth-vs-testbench)
// ---------------------------------------------------------------------------------------------

// kind: 'hw' becomes hardware; 'sim' exists only in the simulator; 'place' puts the design in the test.
export const DESIGN_FILE = 'and_or.v';
export const TB_FILE = 'and_or_tb.v';
export const SYNTH_LINES = [
  { file: DESIGN_FILE, code: 'module and_or (', kind: 'hw', target: 'chip', text: 'Starts the design: this box becomes real hardware.' },
  { file: DESIGN_FILE, code: '  input  wire a, b, c,', kind: 'hw', target: 'chip', text: 'Three input pins of the chip.' },
  { file: DESIGN_FILE, code: '  output wire y', kind: 'hw', target: 'chip', text: 'The output pin.' },
  { file: DESIGN_FILE, code: ');', kind: 'hw', target: 'chip', text: 'End of the pin list.' },
  { file: DESIGN_FILE, code: '  assign y = (a & b) | c;', kind: 'hw', target: 'gates', text: 'The same circuit as before in one line: an AND gate and an OR gate. Synthesis builds them.' },
  { file: DESIGN_FILE, code: 'endmodule', kind: 'hw', target: 'chip', text: 'End of the design.' },
  { file: TB_FILE, code: 'module and_or_tb;', kind: 'sim', target: 'sim', text: 'A module with no pins at all. Nothing outside can connect to it: it exists only to test and_or in a simulator.' },
  { file: TB_FILE, code: '  reg a, b, c;', kind: 'sim', target: 'wave', text: 'Variables the testbench sets by hand, to drive the inputs of the design.' },
  { file: TB_FILE, code: '  wire y;', kind: 'sim', target: 'wave', text: 'A wire to watch the output of the design.' },
  { file: TB_FILE, code: '  and_or dut (.a(a), .b(b), .c(c), .y(y));', kind: 'place', target: 'chip', text: 'Places one copy of the design (the "device under test", dut) inside the testbench and connects its pins by name.' },
  { file: TB_FILE, code: '  initial begin', kind: 'sim', target: 'wave', text: 'initial runs its lines once, starting at time 0, like a short program. Hardware has no "start of time", so this is for the simulator.' },
  { file: TB_FILE, code: '    a = 0; b = 0; c = 0;', kind: 'sim', target: 'wave', text: 'At time 0, set all three inputs to 0.' },
  { file: TB_FILE, code: '    #10 a = 1; b = 1;', kind: 'sim', target: 'wave', text: '#10 waits 10 time units of the simulator, then sets a and b to 1. A circuit cannot wait like this; synthesis ignores delays.' },
  { file: TB_FILE, code: '    #10 $display("y = %b", y);', kind: 'sim', target: 'console', text: 'Waits 10 more units, then prints y in binary to the simulator window. A chip has no screen to print to.' },
  { file: TB_FILE, code: '    $finish;', kind: 'sim', target: 'console', text: 'Stops the simulation.' },
  { file: TB_FILE, code: '  end', kind: 'sim', target: 'wave', text: 'End of the initial block.' },
  { file: TB_FILE, code: 'endmodule', kind: 'sim', target: 'sim', text: 'End of the testbench.' },
];

/** The testbench above, run: the input and output values at t = 0, 10 and 20, and what it prints. */
export function runTestbench() {
  const at = (t, a, b, c) => ({ t, a, b, c, y: andOr({ a, b, c }).y });
  const timeline = [at(0, 0, 0, 0), at(10, 1, 1, 0)];
  const last = timeline[timeline.length - 1];
  return { timeline, end: 20, printed: `y = ${last.y}`, printedAt: 20 };
}
