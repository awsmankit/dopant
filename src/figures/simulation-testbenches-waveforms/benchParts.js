// The parts of the chapter's testbench (tb_detect1011) for the testbench-structure figure. The code
// lines are copied from the chapter's testbench listing.

export const PARTS = {
  clock: {
    name: 'Clock generator',
    short: 'always #5 clk = ~clk',
    shortNarrow: '#5 → flip clk',
    what: 'Flips clk every 5 ns, so one period is 10 ns (100 MHz). It never stops by itself, which is why the test must end with $finish.',
    code: 'initial clk = 1\'b0;\nalways #5 clk = ~clk;',
  },
  reset: {
    name: 'Reset',
    short: 'rst = 1, then 0',
    shortNarrow: 'rst 1, then 0',
    what: 'Holds rst at 1 for two falling clock edges so the design starts from a known state, then releases it.',
    code: 'rst = 1\'b1;\nrepeat (2) @(negedge clk);\nrst = 1\'b0;',
  },
  stim: {
    name: 'Stimulus',
    nameShort: 'Stimulus',
    short: 'x = 0 1 0 1 1 0 1 1 1 0 1 1',
    shortNarrow: 'bits on x',
    what: 'Applies the inputs: a hand-picked pattern with three matches (two of them overlapping), then random bits. It changes x on the falling edge, away from the rising edge where the design reads it.',
    code: 'for (int i = 11; i >= 0; i--) begin\n  x = PAT[i];\n  @(negedge clk);\nend',
  },
  dut: {
    name: 'DUT: detect1011',
    nameShort: 'DUT',
    short: 'the design under test',
    shortNarrow: 'detect1011',
    what: 'The design under test (DUT): the only part that becomes hardware. The testbench connects to its ports and nothing else.',
    code: 'detect1011 dut (.clk(clk), .rst(rst), .x(x), .z(z));',
  },
  model: {
    name: 'Reference model',
    nameShort: 'Model',
    short: 'z_exp from the last 4 bits',
    shortNarrow: 'z_exp',
    what: 'An independent, simpler description of the right answer: remember the last three inputs, and expect z = 1 when they and x spell 1011. It shares no code with the design.',
    code: 'assign z_exp = !rst && ({hist, x} == 4\'b1011);',
  },
  checker: {
    name: 'Checker',
    short: 'z !== z_exp ?',
    shortNarrow: 'z !== z_exp ?',
    what: 'At every rising edge after reset it compares the DUT\'s z with the model\'s z_exp, and counts checks, matches and errors.',
    code: 'if (z !== z_exp) begin\n  errors++;\n  $display("MISMATCH at %0d ns", $time);\nend',
  },
  result: {
    name: 'PASS / FAIL',
    short: 'then $finish',
    what: 'Prints one verdict a script can read, then stops the simulation. A test with no matches at all also fails: it could not have caught a broken detector.',
    code: 'if (errors == 0 && hits > 0) $display("PASS");\nelse $display("FAIL");\n$finish;',
  },
  waves: {
    name: 'Waveform file',
    nameShort: 'Waves (VCD)',
    short: 'every change, for a viewer',
    shortNarrow: 'for a viewer',
    what: 'Records every value change to a file (VCD, value change dump) so you can open it in a waveform viewer when a check fails.',
    code: '$dumpfile("tb_detect1011.vcd");\n$dumpvars(0, tb_detect1011);',
  },
};

export const PART_ORDER = ['clock', 'reset', 'stim', 'dut', 'model', 'checker', 'result', 'waves'];

export const LINKS = [
  { from: 'clock', to: 'dut', label: 'clk' },
  { from: 'reset', to: 'dut', label: 'rst' },
  { from: 'stim', to: 'dut', label: 'x', narrow: 212 },
  { from: 'stim', to: 'model' },
  { from: 'dut', to: 'checker', label: 'z' },
  { from: 'model', to: 'checker', label: 'z_exp' },
  { from: 'checker', to: 'result' },
  { from: 'dut', to: 'waves', dashed: true, narrow: 40 },
];
