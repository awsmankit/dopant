---
title: Simulation, testbenches and reading waveforms
summary: How a simulator runs your design through time, how a testbench drives it and checks it against a reference model, and how to read a waveform to find the line that broke it.
level: intermediate
minutes: 25
format: lessons
prerequisites: [verilog-systemverilog-basics]
needs:
  - modules, always_ff, always_comb and nonblocking assignment | verilog-systemverilog-basics
  - the 1011 detector, a Mealy state machine with states S0, S1, S10 and S101 | state-machines-counters
  - a flip-flop changes only at a rising clock edge | latches-flip-flops
  - period and frequency of a clock | waves-and-frequency
  - hexadecimal numbers | programming-from-zero
reviewed: 2026-11-29
sources:
  - IEEE Std 1800-2017, SystemVerilog (event scheduling, VCD tasks, if and conditional rules; copy hosted by MIT) | https://fpga.mit.edu/6205/_static/F23/documentation/1800-2017.pdf
  - Nonblocking Assignments in Verilog Synthesis, Coding Styles That Kill! (Cummings, SNUG 2000) | https://csg.csail.mit.edu/6.375/6_375_2009_www/papers/cummings-nonblocking-snug99.pdf
  - Verilator documentation, overview | https://verilator.org/guide/latest/overview.html
  - Verilator documentation, command line options | https://verilator.org/guide/latest/exe_verilator.html
  - Verilator documentation, language support (unknown states) | https://verilator.org/guide/latest/languages.html
  - Icarus Verilog, getting started | https://steveicarus.github.io/iverilog/usage/getting_started.html
  - Icarus Verilog, command line flags | https://steveicarus.github.io/iverilog/usage/command_line_flags.html
  - cocotb 2.0.0 quickstart guide | https://docs.cocotb.org/en/v2.0.0/quickstart.html
  - cocotb documentation | https://docs.cocotb.org/en/stable/
  - GTKWave | https://gtkwave.github.io/gtkwave/
  - Surfer waveform viewer | https://surfer-project.org/
  - Zero delay, unit delay and SDF simulation explained (VLSI Trainers) | https://vlsitrainers.com/gls-simulation-modes-delay-models/
  - Synopsys VCS | https://www.synopsys.com/verification/simulation/vcs.html
---

## Why this matters

Before a chip is built, its design runs as a program on a computer: a **simulation**. A bug found there costs minutes. The same bug found after tape-out costs new masks. Chip teams spend a large share of every project testing designs this way, and the tests must check themselves, because nobody can read a million clock cycles by eye.

## What you will be able to do

- Write a testbench that makes a clock, drives inputs and checks outputs.
- Explain how a simulator moves through time.
- Read a waveform and trace a failure back to one line of code.

## A testbench is a test, not hardware

A **testbench** is Verilog that wraps your design, the **device under test (DUT)**. It makes the clock and the inputs, checks the outputs, and stops with `$finish`. It runs only in the **simulator**, the program that runs Verilog on your computer. It is never built into a chip.

```figure
id: testbench-structure
kind: interactive
what: A block diagram of the testbench tb_detect1011, drawn inside a dashed box labelled as running only in the simulator. A clock generator (always #5 clk = ~clk), a reset (rst = 1, then 0) and a stimulus (x = 0 1 0 1 1 0 1 1 1 0 1 1) feed clk, rst and x into the DUT, detect1011. The stimulus also feeds a reference model that works out z_exp. A checker compares z with z_exp and leads to PASS / FAIL, then $finish; a dashed arrow from the DUT goes to a waveform file (VCD). Clicking a box shows what it does and its code; a switch fades everything except the DUT.
teaches: What the parts of a self-checking testbench are, and that only the design under test becomes hardware.
```

<details class="more"><summary>More detail: the whole testbench, and the print tasks</summary>

The DUT is `detect1011` from the Verilog chapter. This testbench could not be compiled here: it was re-read for widths, declarations and assignment types, and the values in this chapter's drawings come from a script that replays the same timing.

```systemverilog
`timescale 1ns/1ps

module tb_detect1011;
  logic        clk;
  logic        rst;
  logic        x;
  logic        z;

  logic [2:0]  hist;     // the three inputs before the current one
  logic        z_exp;    // expected output for the current input
  int unsigned checks  = 0;
  int unsigned hits    = 0;   // times the pattern was seen (`matches` is a reserved word)
  int unsigned errors  = 0;

  localparam logic [11:0] PAT = 12'b010110111011;

  detect1011 dut (.clk(clk), .rst(rst), .x(x), .z(z));

  // 100 MHz clock: rising edges at 5, 15, 25 ... ns
  initial clk = 1'b0;
  always #5 clk = ~clk;

  // Reference model: remember the last inputs and compare
  assign z_exp = !rst && ({hist, x} == 4'b1011);

  always @(posedge clk) begin
    if (rst) hist <= 3'b000;
    else     hist <= {hist[1:0], x};
  end

  // Checker, sampled just before each rising edge takes effect
  always @(posedge clk) begin
    if (!rst) begin
      checks++;
      if (z_exp) hits++;
      if (z !== z_exp) begin
        errors++;
        $display("MISMATCH at %0d ns: x=%b z=%b expected %b", $time, x, z, z_exp);
      end
    end
  end

  // Stimulus: change inputs on the falling edge, away from the sampling edge
  initial begin
    $dumpfile("tb_detect1011.vcd");
    $dumpvars(0, tb_detect1011);

    rst = 1'b1;
    x   = 1'b0;
    repeat (2) @(negedge clk);
    rst = 1'b0;

    for (int i = 11; i >= 0; i--) begin   // directed pattern, first bit first
      x = PAT[i];
      @(negedge clk);
    end

    repeat (1000) begin                   // then 1000 random bits
      x = 1'($random);                  // a random bit: keep the lowest bit
      @(negedge clk);
    end

    if (errors == 0 && hits > 0)
      $display("PASS: %0d checks, %0d hits", checks, hits);
    else
      $display("FAIL: %0d errors, %0d hits in %0d checks", errors, hits, checks);
    $finish;
  end

  // Watchdog
  initial begin
    #200000;
    $display("FAIL: timeout");
    $finish;
  end
endmodule
```

Reset is held for two falling edges, so the first rising edge with `rst` low is at 25 ns. There are 12 directed and 1000 random bits, one per rising edge, so a passing run reports 1012 checks. The directed part alone gives three matches. The watchdog stops a test that hangs.

| Task | What it does |
|---|---|
| `$display(...)` | Prints once, at the moment it runs |
| `$monitor(...)` | Prints whenever one of its arguments changes, at the end of the time step |
| `$strobe(...)` | Prints once at the end of the current time step, after nonblocking updates |
| `$time` | The current simulation time in the module's time unit |
| `$finish` | Ends the simulation |
| `$dumpfile`, `$dumpvars` | Create a value change dump (VCD) file and choose what to record |

`$display` runs before nonblocking updates, so a `$display` right after `q <= d` shows the **old** value; `$strobe` and `$monitor` show the final one. The standard describes the VCD file as an ASCII file with "header information, variable definitions, and the value changes": a list of "at this time, this signal changed to this value".

</details>

## Time is a number, and # waits

Simulated time is just a counter. `#5` means wait 5 time units, and `` `timescale 1ns/1ps `` makes one unit 1 ns. So `always #5 clk = ~clk;` flips the clock every 5 ns: a 10 ns period, 100 MHz. The testbench changes inputs on the falling edge, away from the rising edge where the design reads them.

```figure
id: clock-from-delays
kind: interactive
what: Three lines of code (`timescale 1ns/1ps, initial clk = 0, always #5 clk = ~clk) above a 0 to 80 ns timeline with rows for clk and rst. An orange handle on the first rising edge is dragged to change the delay from #2 to #15; the code, a #N bracket, a period bracket and read-outs of period and frequency follow (#5 gives 10 ns and 100 MHz). Clicking the timescale switches the unit to 1 µs (100 kHz). rst falls at the second falling edge. A row of dots marks every time at which the simulator has work.
teaches: A # delay waits a number of time units, the timescale sets the unit, a clock is two delays per period, and simulated time jumps between events.
```

## The simulator jumps from event to event

An **event** is a signal changing value. The simulator keeps a list of times with events and jumps from one to the next. At each time it runs only the blocks that listen to what changed, in rounds, until nothing changes. A waveform shows only the final values.

```figure
id: simulator-event-regions
kind: animation
what: A step-through of 50 to 55 ns of the detector. Across the top, the simulator's list of times with work (50, 55, 60, 65 ns) with the current one highlighted. Two boxes, "Run the blocks that woke up" and "Apply every <= update together", joined by arrows "then" and "a change wakes more blocks", and an exit box "Nothing left: jump to the next time". A table shows clk, x, state, next and z, marking what just changed. At 55 ns: round 1, always_ff schedules state <= S101; update, state becomes S101; round 2, always_comb sets next = S1 and z = 1; then nothing is left.
teaches: An event-driven simulator jumps between times with events, and at one time runs rounds of blocks and nonblocking updates, so all flip-flops see the values from before the edge.
```

<details class="more"><summary>More detail: regions, delta cycles and races</summary>

The IEEE standard defines discrete event simulation: every change in a net or variable is an **update event**, and processes sensitive to it are scheduled for an **evaluation event**, "in an arbitrary order". All events at one time are processed before time moves on. Inside one time slot the work is split into ordered regions; four matter here:

| Region | What runs there |
|---|---|
| Active | Blocking assignments, continuous assignments, evaluating the right-hand side of nonblocking assignments, `$display` |
| Inactive | Events delayed by `#0` |
| NBA (nonblocking assignment update) | The left-hand-side updates of nonblocking assignments |
| Postponed | `$monitor` and `$strobe` output |

Each Active-then-NBA pass is informally called a **delta cycle** (a VHDL term; the standard describes the passes without naming them). No time passes between them.

This is why nonblocking assignments model flip-flops: every right-hand side is read before any left-hand side changes. It is also why a testbench that drives an input with a blocking assignment on the same edge the design samples it is a **race**: both processes wake on that edge, in an arbitrary order, and the design may see the old or the new value. Cummings' paper covers this class of problem. The fix in simple testbenches is to drive on the opposite edge, as this one does, or to use nonblocking assignments.

Verilator works differently: its documentation says it "converts Verilog and SystemVerilog hardware description language designs into a C++ or SystemC model" and "is not a traditional simulator but a compiler". Large projects use commercial event-driven simulators such as Synopsys VCS, Cadence Xcelium or Siemens Questa.

</details>

## Check against a reference model

A **reference model** is a second, simpler description of the right answer. At every rising edge the checker compares the DUT with it, then prints PASS or FAIL. Compare with `!==`: it treats **X** (unknown) as a value, so an output stuck at X counts as an error.

```figure
id: self-checking-bug-catch
kind: interactive
what: Stimulus, design (detect1011), reference model and checker as boxes joined by x, z and z_exp arrows. Clicking the design cycles through no bug, a bug that restarts after a match, and an output that is never set (X); clicking the stimulus swaps the 010110111011 pattern for all zeros; clicking the checker swaps if (z !== z_exp) for if (z != z_exp). A table lists, for each of the 12 rising edges from 25 to 135 ns, x, z_exp, z and a tick or cross, and a verdict panel explains PASS or FAIL (the restart bug fails once at 95 ns; X with != passes wrongly; all zeros fails for having no matches).
teaches: A self-checking testbench compares the design with an independent reference model every cycle, must be able to fail, and must compare with !== so X is caught.
```

<details class="more"><summary>More detail: three rules, random inputs, assertions and coverage</summary>

- **The model must not share the DUT's structure.** Copy the same state machine into the testbench and a misreading of the specification is copied too. Here the model is a three-bit history and a comparison.
- **A test must be able to fail.** Count how often the interesting event happened (here, `hits`) and fail if it never did.
- **Compare with `!==`, not `!=`.** With `!=` an X gives X, and the standard runs an `if` branch only for "a nonzero known value", so the error is missed. Counting matches does not save you: the count comes from the model, not from the DUT.

A **directed test** applies inputs you chose, such as the pattern with two overlapping matches. **Random stimulus** reaches cases you did not think of: `$random` returns a 32-bit pseudo-random number, and SystemVerilog adds `$urandom` and constrained-random features. Fix and log the seed so a failure can be replayed.

An **assertion** states a property the simulator checks while it runs. For the detector, "z can only be 1 when x is 1":

```systemverilog
a_z_needs_x: assert property (@(posedge clk) disable iff (rst) z |-> x);
```

`|->` means "if the left side holds, the right side must hold in the same cycle". **Coverage** measures how much of the design your tests exercised: code coverage (lines, branches, toggles; Verilator's `--coverage`) and functional coverage (did an overlapping match happen?). The verification chapter treats these in depth.

</details>

## Read a waveform viewer

A **waveform viewer** draws every signal against one time axis. A one-bit signal is a line. A **bus** (several bits) is a band with its value written in it. X means unknown; **Z** means nothing drives the wire. A **cursor** is a line you drag to read every value at one time.

```figure
id: detector-waveform
kind: interactive
what: A viewer showing 0 to 140 ns of the testbench run: clk (10 ns period, rising edges at 5, 15, 25 ns), rst (high until 20 ns), x (0,1,0,1,1,0,1,1,1,0,1,1 from 20 ns, changing at falling edges), dut.state as a hex bus (X shaded red until 5 ns, then 0, 1 at 35, 3 at 45, 2 at 55, 1 at 65, 3 at 75, 2 at 85, 1 at 95, 3 at 115, 2 at 125, 1 at 135) and z (0, with pulses 55 to 65, 85 to 95 and 125 to 135 ns). A left column shows each value at the orange cursor, which is dragged or set by clicking the waves; a blue second cursor measures time between. Clicking the state name switches hex, binary and state names. A legend shows how 1, 0, X and Z are drawn, and a panel explains the values at the cursor and counts the z pulses found.
teaches: How to read a waveform viewer: signals against time, buses as numbers, X before reset, and cursors to read values and measure time.
```

<details class="more"><summary>More detail: the run as a list of changes, and a reading order</summary>

| Time (ns) | Event |
|---|---|
| 0 | `state` is X: nothing has reset it yet. `z` is already 0, because `always_comb` runs once at time 0 and its first line sets `z = 0`. `rst` = 1, `x` = 0 |
| 5 | First rising edge with `rst` = 1: `state` becomes S0 (hex 0) |
| 20 | `rst` falls; `x` is 0, the first pattern bit |
| 35, 45 | `state` to S1 (hex 1), then S10 (hex 3) |
| 55 | `state` to S101 (hex 2) and `z` rises |
| 65 | `state` to S1, `z` falls; the checker sampled z = 1 and expected 1 |
| 85 to 95, 125 to 135 | The second (overlapping) and third pulses |

The pulse starts at 55 ns, though the bit it belongs to arrives at 60 ns. Between a rising edge and the next falling edge, this Mealy output combines the **new** state with the **old** input. Nobody samples it there: what counts is the value just before the sampling edge.

A reading order: find the clock edges; set each bus's radix (hex for data, names for states); treat any X after reset as a lead (a missing reset or an unconnected input); group signals in dataflow order; remember that in zero-delay simulation all rounds share one timestamp; use cursors and "next edge" search to move between events.

</details>

## Debug from the first mismatch

When a check fails, start at the first mismatch, not the last. Look at what the wrong output depends on, then walk back edge by edge to where the state first differs from what the specification predicts. That edge points at one line of code.

```figure
id: debug-waveform-overlap-bug
kind: interactive
what: A viewer of 20 to 140 ns for a detector with a planted bug (S101 with x = 1 goes to S0 instead of S1). Rows: x, dut.state in hex (2 at 55, 0 at 65, 1 at 85, 3 at 115, 2 at 125, 0 at 135), the state the specification predicts as a dashed green bus (1 at 65, 3 at 75, 2 at 85, 1 at 95), z, z_exp (dashed) and a checker row of ticks with one red cross at 95 ns. The cursor starts just before 95 ns; dragging it left, a panel says whether the state agrees with the prediction, and at 65 to 75 ns announces the first difference and the line to fix.
teaches: Debug from the first failing check by walking back along the signals to the first clock edge where the state differs from the expectation.
```

<details class="more"><summary>More detail: the walk back, step by step</summary>

The bug: `S101: if (x) begin next = S0; z = 1'b1; end`, which ignores overlapping patterns. The testbench prints `MISMATCH at 95 ns: x=1 z=0 expected 1`; the random bits add more and the final line says FAIL.

1. **Go to the first mismatch.** Later errors are usually knock-on effects.
2. **Read the failing output's inputs.** `z` depends on `state` and `x`. `x` is 1, as the pattern says. `state` is S1 (hex 1) but should be S101 (hex 2).
3. **Walk back.** At 75 ns the state is S0 where the specification predicts S10; at 65 ns it is S0 where it predicts S1. Before 65 ns everything agrees.
4. **Read the code for that transition.** Before 65 ns the machine was in S101 with x = 1. The next-state line sends it to S0, not S1.
5. **Fix, rerun, and keep the test.** The directed pattern is now a regression test for overlaps.

</details>

## Free tools to run it

**Icarus Verilog** and **Verilator** are free simulators; **GTKWave** and **Surfer** are free waveform viewers. Verilator is fast but has no X, so also run Icarus to catch missing resets. **cocotb** lets you write the testbench in Python.

```figure
id: simulation-tool-flow
kind: interactive
what: A pipeline of boxes, your files into a simulator, which prints PASS or FAIL and writes tb_detect1011.vcd, which GTKWave or Surfer opens. Three clickable routes at the top: Icarus Verilog (iverilog -g2012 then vvp; an unreset register shows as X), Verilator (verilator --binary --trace-vcd then obj_dir/Vtb_detect1011; mostly two-state, so an unreset register starts at a random 0 or 1) and cocotb (a Python test file and the quickstart Makefile with SIM ?= icarus, run with make). A panel shows each route's commands.
teaches: Which free tools do what, how a run goes from source files to a verdict and a waveform, and why a four-value simulator is still needed next to a fast two-value one.
```

<details class="more"><summary>More detail: the tools, and RTL, gate-level and timing simulation</summary>

**Icarus:** `iverilog` compiles and `vvp` runs; its documentation says SystemVerilog support is still being completed, so a construct it rejects needs adjusting. **Verilator:** `--binary` is "an alias for --main --exe --build --timing"; `--trace-vcd` adds waveform output. Its language page says it is "mostly a two-state simulator" and that state variables typically start at random values. **cocotb** is a "coroutine-based cosimulation testbench environment": a 2.0 test uses `@cocotb.test()`, `async def`, `await Timer(1, unit="ns")`, `dut.clk.value = 0` and plain `assert`. Version 2.0 uses `unit` where earlier versions used `units`. For an AI engineer the appeal is that the reference model can be NumPy or PyTorch code.

| Simulation | What is simulated | Catches | Misses |
|---|---|---|---|
| RTL | Your source, in zero time except testbench delays | Wrong logic, wrong state transitions | Timing; whether synthesis built what you meant |
| Gate-level, zero or unit delay | The synthesized netlist of library cells | Synthesis, reset and X-handling problems | Real timing violations |
| Gate-level with SDF | The netlist with real cell and wire delays | Setup and hold violations, at the right corners | It is slow, so it runs on a subset of tests |

SDF is the Standard Delay Format; applying it is called back-annotation. According to VLSI Trainers, unit delay "is not a timing verification tool". Static timing analysis does most timing checks without test vectors.

</details>

## Common mistakes

- **Trusting a waveform you only looked at.** Use a checker and a reference model.
- **A test that cannot fail.** If the stimulus never makes the event you check, the test proves nothing.
- **Comparing with `!=`.** An output stuck at X slips through. Use `!==`.
- **Starting at the last error.** Start at the first mismatch and walk back.
- **Changing inputs on the rising edge where the design reads them.** Change them on the falling edge.
- **No end to the test.** The clock never stops by itself; finish with `$finish`.
- **Running only Verilator.** It has no X, so a missing reset hides. Also run Icarus.

## Check yourself

<details><summary>1. A testbench has `` `timescale 1ns/1ps `` and `always #4 clk = ~clk;`. What are the clock's period and frequency?</summary>

Each `#4` waits 4 ns and the clock flips after each wait, so a period is two waits: 8 ns. Frequency = 1 ÷ 8 ns = 125 MHz.
</details>

<details><summary>2. The checker uses `if (z != z_exp)`. The design's output is stuck at X for the whole test, and the test prints PASS. Why, and what is the fix?</summary>

`z != z_exp` gives X when `z` is X, and an `if` runs its branch only for a known nonzero value, so no error is counted. The `hits` counter does not help, because it counts the model's matches, not the design's. Use `z !== z_exp`, which compares X as a value and reports every check.
</details>

<details><summary>3. A colleague's stimulus is all zeros. Every check passes. Should you trust the detector?</summary>

No. The stimulus never contains 1011, so the expected output is always 0, and a detector that never outputs 1 would pass too. A test must be able to fail: use a pattern with matches (including overlapping ones) and fail the test if it saw no matches.
</details>

<details><summary>4. A test reports mismatches at 95 ns, 310 ns and 520 ns. Where do you start, and how do you find the cause?</summary>

At 95 ns, the first one; later ones are usually knock-on effects. Read what the wrong output depends on (here `state` and `x`), then move back edge by edge until the state first differs from what the specification predicts. The transition at that edge points at the line of code to fix.
</details>

<details><summary>5. In the detector's waveform, `state` is X from 0 to 5 ns. Is that a bug? What would it mean if X appeared at 300 ns?</summary>

Not a bug: nothing has reset the register before the first rising edge, at 5 ns. An X long after reset is a lead: usually a missing reset or an input nobody drives.
</details>

<details><summary>Challenge (uses More detail): 6. At a clock edge, a design has `q1 <= d; q2 <= q1;`. Before the edge, d = 1, q1 = 0, q2 = 0. What are q1 and q2 after the edge, and why?</summary>

q1 = 1 and q2 = 0. In the Active region both right-hand sides are read using the values from before the edge (d = 1, q1 = 0). In the NBA region both left-hand sides are updated together, so q2 receives the old q1.
</details>

<details><summary>Challenge (uses More detail): 7. Why is passing RTL simulation not enough to sign off a chip? Name two later checks.</summary>

RTL simulation runs your source in zero time, not the synthesized netlist. Gate-level simulation checks that synthesis kept the function and catches reset and X-handling problems; SDF-annotated gate-level simulation can catch setup and hold violations; static timing analysis checks every path without test vectors.
</details>

## Go deeper

**Do it.** Install Icarus Verilog and GTKWave (or Surfer). Type in the detector and the testbench from the first fold, run it and open the VCD. Plant the overlap bug, find it from the waveform and fix it. Then rewrite the checker in cocotb with a Python reference model.

**Read.** Clause 4 of the IEEE 1800 standard on scheduling, and Cummings' paper on nonblocking assignments and races (both in Sources).

**Next.** The FPGA chapter takes the same design to real hardware. The verification chapter adds constrained-random tests, coverage and formal methods.
