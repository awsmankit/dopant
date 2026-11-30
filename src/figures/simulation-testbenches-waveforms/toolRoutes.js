// The three free routes for running the chapter's testbench (tool-flow figure). Commands follow the
// tools' own documentation (Icarus getting started, Verilator command line options, cocotb 2.0
// quickstart); none were run here.

export const TOOL_ROUTES = {
  icarus: {
    name: 'Icarus Verilog',
    chip: 'Icarus',
    files: 'detect1011.sv\ntb_detect1011.sv',
    sim: 'Icarus Verilog',
    simSub: 'iverilog compiles, vvp runs',
    textTitle: 'PASS / FAIL printed',
    vcd: true,
    unreset: 'X',
    unresetText: 'X (four values: 0, 1, X, Z)',
    note: 'An event-driven simulator that models all four values, so a register nobody reset shows up as X. Its documentation says SystemVerilog support is still being completed, so -g2012 asks for the 2012 language.',
    cmds: ['iverilog -g2012 -o sim tb_detect1011.sv detect1011.sv', 'vvp sim', 'gtkwave tb_detect1011.vcd'],
  },
  verilator: {
    name: 'Verilator',
    chip: 'Verilator',
    files: 'detect1011.sv\ntb_detect1011.sv',
    sim: 'Verilator',
    simSub: 'turns the design into a C++ program',
    textTitle: 'PASS / FAIL printed',
    vcd: true,
    unreset: 'random',
    unresetText: 'a random 0 or 1 (mostly two values)',
    note: 'A compiler, not a traditional simulator: it converts the design into a C++ model and builds a fast program. It is mostly two-state, so there is no X: a register nobody reset starts at a random 0 or 1. Run a four-value simulator as well to catch missing resets.',
    cmds: ['verilator --binary --trace-vcd tb_detect1011.sv detect1011.sv', 'obj_dir/Vtb_detect1011', 'gtkwave tb_detect1011.vcd'],
  },
  cocotb: {
    name: 'cocotb (Python)',
    chip: 'cocotb',
    files: 'detect1011.sv\ntest_detect1011.py',
    sim: 'Icarus Verilog + cocotb',
    simSub: 'your Python test drives the ports',
    textTitle: 'Pass / fail per Python test',
    vcd: false,
    unreset: 'X',
    unresetText: 'whatever the simulator underneath shows',
    note: 'The testbench is Python: async functions set dut.x.value, await clock edges and use plain assert, so the reference model can be NumPy or PyTorch code. cocotb drives a simulator underneath; its quickstart Makefile picks Icarus Verilog.',
    cmds: [
      '# Makefile, as in the cocotb 2.0 quickstart',
      'SIM ?= icarus',
      'TOPLEVEL_LANG ?= verilog',
      'VERILOG_SOURCES += $(PWD)/detect1011.sv',
      'COCOTB_TOPLEVEL = detect1011',
      'COCOTB_TEST_MODULES = test_detect1011',
      'include $(shell cocotb-config --makefiles)/Makefile.sim',
      '',
      '# then run',
      'make',
    ],
  },
};

export const ROUTE_ORDER = ['icarus', 'verilator', 'cocotb'];
