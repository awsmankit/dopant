---
title: Simulation, testbenches and reading waveforms
summary: How an event-driven simulator runs your RTL, how to build a self-checking testbench with a reference model, how to read a waveform and debug a failure from it, and where gate-level and timing simulation fit.
level: intermediate
minutes: 50
prerequisites: [verilog-systemverilog-basics]
reviewed: 2026-11-27
sources:
  - IEEE Std 1800-2017, SystemVerilog (event scheduling, VCD tasks, if and conditional rules; copy hosted by MIT) | https://fpga.mit.edu/6205/_static/F23/documentation/1800-2017.pdf
  - Nonblocking Assignments in Verilog Synthesis, Coding Styles That Kill! (Cummings, SNUG 2000) | https://csg.csail.mit.edu/6.375/6_375_2009_www/papers/cummings-nonblocking-snug99.pdf
  - Verilator documentation, overview | https://verilator.org/guide/latest/overview.html
  - Verilator documentation, command line options | https://verilator.org/guide/latest/exe_verilator.html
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

Writing RTL is the smaller half of chip design. Verification, which means showing that the design does what the specification says, is widely reported to take the largest share of a project's effort, and it starts with simulation: running your RTL on a computer, driving it with test inputs and comparing its outputs with what they should be. A mistake found in simulation costs minutes. The same mistake found in silicon, after a tape-out, can cost a respin.

For an AI chip the pattern is concrete. A multiply-accumulate unit or a systolic array is simulated against a bit-exact reference model, often written in Python with the same integer or floating-point formats, and any mismatch in a single output element is a bug. That reference model is the test oracle, and you will write many of them. Tools that let a Python testbench drive an RTL simulator, such as cocotb, exist to make that easy.

The skill has two halves. You have to build tests that check results automatically, because a human cannot compare a million cycles by eye. And you have to read waveforms, the plots of signals over time, because that is how you find why a failing test failed. This chapter teaches both, using the detector from the earlier chapters.

It assumes the Verilog chapter: modules, `always_ff`, `always_comb`, blocking and nonblocking assignment.

## What you will be able to do

- Explain how an event-driven simulator advances time, what a delta cycle is and where races come from.
- Write a testbench with clock and reset generation, stimulus, a reference model and an automatic pass/fail check.
- Use `$display`, `$monitor`, `$finish` and the dump tasks, and know what each prints or records.
- Read a waveform: find the clock edge, read buses in hex, recognise X and Z, and walk back from a failing output to its cause.
- Explain why a design that looks right in a waveform is not verified.
- Say what randomised stimulus, assertions and coverage add, and where cocotb fits.
- Distinguish RTL, gate-level and timing simulation and say what each can and cannot catch.

## Core ideas

### How an event-driven simulator works

A simulator does not run your code like a program. It models a system of concurrent **processes**: `always` blocks, continuous assignments, primitives and `initial` blocks. The IEEE standard defines this as discrete event simulation: every change in a net or variable is an **update event**, and processes sensitive to that signal are then scheduled for an **evaluation event**, "in an arbitrary order". That last phrase is the origin of every simulation race.

Time moves in **time slots**. All the events at one simulation time are processed before the simulator moves to the next time that has events, so it never goes backwards. Inside a time slot, the standard divides the work into ordered regions. Four matter for RTL:

| Region | What runs there |
|---|---|
| Active | Most events: blocking assignments, continuous assignments, evaluating the right-hand side of nonblocking assignments, `$display` |
| Inactive | Events that were delayed by `#0` |
| NBA (nonblocking assignment update) | The left-hand-side updates of nonblocking assignments |
| Postponed | `$monitor` and `$strobe` output, after all value changes in the slot are finished |

The simulator runs the Active events until none are left, then the NBA events. An NBA update changes a signal, which wakes more processes, which run in a new pass of the Active region. This loop repeats until a time slot has no events left, and only then does time advance. Each pass is informally called a **delta cycle** (the term comes from VHDL; the standard describes the iterations without naming them). No simulation time passes between deltas: they all have the same timestamp.

Follow one clock edge of the 1011 detector. At 55 ns the clock rises, and the state register holds S10 while the input is 1.

1. **Active, first pass.** The `always_ff` block wakes on `posedge clk`. It evaluates the right-hand side of `state <= next`, where `next` is currently S101, and schedules an update.
2. **NBA.** `state` becomes S101. That is an update event.
3. **Active, second pass.** The `always_comb` block is sensitive to `state`, so it re-runs: `next` becomes S1 (for x = 1) and `z` becomes 1.
4. **Nothing is left.** Time advances to the next event.

All of this happens at 55 ns, but in two delta cycles. A waveform viewer shows only the final values at that time. This is exactly why nonblocking assignments model flip-flops: every right-hand side is read in the Active region, before any left-hand side changes in the NBA region, so all flip-flops see the values from before the edge, as in hardware. It is also why a testbench that drives an input with a blocking assignment on the same clock edge as the design samples it is a race. The design's `always_ff` and the testbench's driver both wake on `posedge clk`, in an arbitrary order, and the design may see the old or the new input. Cummings' guidelines address this class of problem, and the standard fix in simple testbenches is to drive stimulus on the opposite clock edge, as the example below does, or to use nonblocking assignments.

```figure
id: simulator-event-regions
kind: diagram
what: A vertical flow for one time slot at t = 55 ns of the 1011 detector. A box "Active" lists "clk rises; always_ff evaluates state <= next (RHS = S101), schedules update". An arrow down to "NBA: state := S101". An arrow labelled "update event wakes always_comb" back up to a second "Active" box listing "next := S1, z := 1". An arrow down to "no events left: advance time to 65 ns". A bracket on the right labelled "2 delta cycles, all at 55 ns" and a note "waveform shows only the final values".
teaches: How Active and NBA regions alternate within one timestamp and why a nonblocking register update lets all flip-flops see pre-edge values.
```

Two other ways of simulating exist. A **compiled, two-state** simulator such as Verilator does not run an event queue in the traditional sense: the Verilator documentation says it "converts Verilog and SystemVerilog hardware description language designs into a C++ or SystemC model" and that it "is not a traditional simulator but a compiler". It is two-state by default (its four-state mode is documented as experimental), so it cannot represent X: a missing reset shows as a 0 or 1 and not as an unknown. That makes it fast and less informative about initialisation, and it is the reason to run a four-state simulator as well. The other route is a **commercial** event-driven simulator, such as Synopsys VCS, Cadence Xcelium or Siemens Questa, used for large projects; the open tools below are enough to learn everything in this chapter.

### Anatomy of a testbench

A **testbench** is a module with no ports that contains the **device under test (DUT)** and everything needed to exercise it. Its parts:

1. **Instantiate the DUT**, with named connections.
2. **Generate a clock.** `initial clk = 0; always #5 clk = ~clk;` toggles every 5 time units, giving a period of 10. A `` `timescale 1ns/1ps `` directive at the top says one unit is 1 ns, so this is a 100 MHz clock.
3. **Apply reset**, then release it, away from the sampling edge.
4. **Generate stimulus**: the inputs, from a directed list or a random source.
5. **Check outputs automatically**, against a reference model or expected values.
6. **Report and stop**: print PASS or FAIL and call `$finish`, with a watchdog timeout so a hung test does not run forever.
7. **Record waveforms** for debugging.

The system tasks you need are in the standard:

| Task | What it does |
|---|---|
| `$display("x=%b", x)` | Prints once, at the moment it executes (Active region) |
| `$monitor(...)` | Prints whenever one of its arguments changes, at the end of the time slot |
| `$strobe(...)` | Prints once at the end of the current time slot, after nonblocking updates |
| `$time` | The current simulation time in the module's time unit |
| `$finish` | Ends the simulation |
| `$dumpfile("f.vcd")`, `$dumpvars(0, top)` | Create a value-change-dump file and choose what to record |

A subtle point: `$display` runs in the Active region, so a `$display` placed right after a nonblocking assignment shows the **old** value. `$strobe` and `$monitor` run in the Postponed region and show the final value. When your printed value disagrees with the waveform, this is a common cause. The VCD file is described in the standard as an ASCII file with "header information, variable definitions, and the value changes" for the variables you chose, which is why viewers can open it: it is a list of "at this time, this signal changed to this value".

```figure
id: testbench-structure
kind: diagram
what: A block diagram of a testbench module. In the centre a box "DUT detect1011". On the left, boxes "clock generator" (always #5 clk = ~clk), "reset sequence" and "stimulus: directed pattern then random bits" feeding clk, rst and x. Below the DUT, a box "reference model: 3-bit history, z_exp = ({hist, x} == 4'b1011)". On the right, a "checker" box that takes z from the DUT and z_exp from the model, sampled at posedge clk, and updates counters "checks, matches, errors". Top right, an arrow from the checker to "PASS/FAIL then $finish", and a dashed arrow from the DUT signals to "waveform dump (VCD)".
teaches: What the parts of a self-checking testbench are and how the reference model and the DUT see the same stimulus.
```

### Self-checking tests and the reference model

A test that prints values for a person to read does not scale and does not protect you later. Instead, the testbench contains a **reference model**: an independent description of what the output should be, usually simpler and written in a different style than the design. The checker compares the DUT with the model every cycle and counts errors. After that, the test is a regression: you can rerun it after every change and see PASS or FAIL.

Three rules make this reliable:

- **The model must not share the DUT's structure.** If you copy the same FSM into the testbench, a misunderstanding of the specification is copied too. For the 1011 detector, the model here is a three-bit history of the last inputs and a comparison. It cannot make the same state-table mistake.
- **A test must be able to fail.** A checker that never fires proves nothing. Count how many times the interesting event happened (here, matches) and fail the test if it is zero. A test where the stimulus never produces a 1011 pattern would otherwise pass trivially.
- **Compare with `!==`, not `!=`.** The case-inequality operator treats X as a value, so an output stuck at X is flagged as a mismatch. With `!=`, the comparison returns X, which an `if` treats as false, so the error would be missed. This follows from the standard's rule that an `if` condition that evaluates to x or z counts as false.

This is why you do not trust a design you have only looked at in a waveform. A waveform shows what happened for the inputs you thought to apply, and you read it with the expectations you already hold. A person tends to see what they expect. A reference-model checker has no expectations beyond the model, applies the same check to every cycle, and tells you when a thousand random inputs disagree with it.

### Directed and random stimulus

A **directed test** applies specific inputs you chose, such as the pattern 0 1 0 1 1 0 1 1 1 0 1 1, which exercises two overlapping matches. It is good for corner cases you know about. **Random stimulus** applies pseudo-random inputs, which reaches combinations you did not think of. `$random` is a Verilog system function that returns a 32-bit pseudo-random number, and SystemVerilog adds `$urandom` (which the standard defines in 18.13.1) and constrained-random features in classes, covered in the verification chapter. Random tests are reproducible when the seed is fixed: log the seed so a failure can be replayed.

### Assertions and coverage

An **assertion** is a statement of a property that must always hold, checked by the simulator at run time. A simple **immediate** assertion is `assert (z === z_exp) else $error("mismatch");`. A **concurrent** assertion states a property over clock cycles. For the detector, "the output can only be 1 when the current input is 1" is

```systemverilog
a_z_needs_x: assert property (@(posedge clk) disable iff (rst) z |-> x);
```

where `|->` means "if the left side holds, the right side must hold in the same cycle", and `disable iff (rst)` switches the check off during reset. Assertions placed inside the design document its assumptions and catch bugs at the point they occur, not hundreds of cycles later at an output. Verilator supports assertions, and its documentation notes that since version 5.038 they are enabled by default. The verification chapter treats them in depth.

**Coverage** measures how much of the design your tests exercised. *Code coverage* records which lines, branches and toggles ran (Verilator's `--coverage` enables line, branch, toggle and other forms). *Functional coverage* records whether the situations you care about occurred, such as "an overlapping match happened". Tests that pass with low coverage have passed a small exam.

### cocotb: Python testbenches

**cocotb** is a "coroutine-based cosimulation testbench environment" that lets you write testbenches in Python instead of SystemVerilog. The DUT is the top level in the simulator, and Python code drives its signals and reads them back, using `async` functions and awaiting triggers such as a timer or a clock edge. A cocotb 2.0 test from its quickstart uses `@cocotb.test()`, `async def my_first_test(dut)`, `await Timer(1, unit="ns")`, `dut.clk.value = 0` and plain Python `assert`. Its default simulator in the quickstart is Icarus Verilog.

For an AI engineer the appeal is direct: the reference model can be NumPy or PyTorch code, the random stimulus uses Python's libraries, and failures read as Python assertion errors. The cocotb API has changed between major versions (version 2.0 uses `unit` where earlier versions used `units`), so match any example to your installed version.

## Worked example: a self-checking testbench for the detector

The DUT is `detect1011` from the Verilog chapter. The testbench follows. As with the earlier code, it could not be compiled here: it was re-read for widths, declarations and the assignment types, and every expected value below was computed with a script that models the same timing.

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
  int unsigned matches = 0;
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
      if (z_exp) matches++;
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
      x = $random & 1;
      @(negedge clk);
    end

    if (errors == 0 && matches > 0)
      $display("PASS: %0d checks, %0d matches", checks, matches);
    else
      $display("FAIL: %0d errors, %0d matches in %0d checks", errors, matches, checks);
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

Notes on the choices. The reference model, `z_exp`, uses the history of the previous three inputs plus the current `x`, so it is independent of the DUT's state table. Inputs change on the falling edge and are sampled by both the DUT and the checker on the rising edge, which avoids the race described earlier. Reset is applied for two falling edges, released on the second, so the first rising edge with `rst` low is at 25 ns. There are 12 directed and 1000 random bits, one per rising edge, so a passing run reports 1012 checks. The number of matches depends on the random sequence, but the directed part alone gives three, since the pattern contains three overlapping matches. A typical way to run it is

```
iverilog -g2012 -o sim tb_detect1011.sv detect1011.sv
vvp sim
```

following the Icarus getting-started pattern (`iverilog` compiles, `vvp` runs); the `-g2012` flag selects the 2012 standard, and Icarus's documentation says that SystemVerilog support is still being completed, so a version that rejects a construct needs the code adjusted or a different tool. With Verilator, `verilator --binary` builds an executable simulator ("an alias for --main --exe --build --timing", per its options page; the testbench uses `#` delays, so timing support is needed).

### Reading the waveform

The dump file can be opened in GTKWave ("a fully featured wave viewer", which reads VCD and other dump formats) or in Surfer, an open-source waveform viewer that also runs in a browser. In the viewer, add `clk`, `rst`, `x`, `dut.state` and `z`, and set the state to hexadecimal. Reading the run as a list of value changes gives:

| Time (ns) | Event |
|---|---|
| 0 | `state` and `z` are X: nothing has been reset yet. `rst` = 1, `x` = 0 |
| 5 | First rising edge, `rst` is 1, so `state` becomes S0 (hex 0) and `z` becomes 0 |
| 20 | `rst` falls. `x` is 0, which is the first pattern bit |
| 30 | `x` rises to 1 (second bit). 35: the edge moves `state` to S1 (hex 1) |
| 40 | `x` falls to 0. 45: `state` to S10 (hex 3) |
| 50 | `x` rises to 1. 55: `state` to S101 (hex 2) and `z` rises to 1 |
| 65 | `state` to S1 and `z` falls to 0; at this edge the checker sampled z = 1 and expected 1 |
| 85 to 95 | The second pulse of `z`: overlapping match on the pattern's 8th bit |
| 125 to 135 | The third pulse |

Two features need explaining. The pulse on `z` starts at 55 ns, although the input bit that the check at 65 ns belongs to only arrives at 60 ns. In this testbench the inputs change on the falling edge, so between a rising edge and the next falling edge, a Mealy output combines the **new** state with the **old** input. Nobody samples it there, and it is not a bug, but it is why a Mealy output's meaningful value is the one just before the sampling edge. In a real system the input would also change just after the rising edge. Second, X appears at the start only, as expected, and once `rst` has been applied it never reappears: a persistent X later is a sign of a missing reset or an unconnected input.

```figure
id: detector-waveform
kind: waveform
what: The first 140 ns of the testbench run for detect1011, time axis in ns with gridlines every 10 ns. Rows from top: clk (period 10 ns, rising edges at 5, 15, 25 ...), rst (high until 20 ns), x (0,1,0,1,1,0,1,1,1,0,1,1 starting at 20 ns and changing at each falling edge), state shown as a hex bus (X until 5, then 0, 0, 1, 3, 2, 1, 3, 2, 1 ...) changing at rising edges 5, 35, 45, 55, 65, 75, 85, 95..., and z (X until 5 ns, low, then high pulses at 55-65, 85-95 and 125-135). The three z pulses are highlighted and the X region at the start is shaded red. A callout at 55 ns says "2 delta cycles: state updates, then z".
teaches: How to read buses in hex, where X appears and disappears, and how a Mealy output relates to the state and input around each clock edge.
```

### Debugging from a failing waveform

Suppose a colleague wrote the S101 case so that the machine restarts at S0 after a match instead of falling back to S1: `S101: if (x) begin next = S0; z = 1'b1; end`. This ignores overlapping patterns. The directed pattern catches it. I modelled this bug with a script: the first match at bit 5 still gives z = 1, so that check passes. The state after it is wrong (S0 instead of S1), and at the eighth bit, where the overlapping match should occur, the buggy machine is in S1 instead of S101 and outputs 0. The testbench prints, on the edge at 95 ns:

```
MISMATCH at 95 ns: x=1 z=0 expected 1
```

The directed part produces exactly this one mismatch, the random bits will add more, and the final line reports FAIL with the count. The method for finding the cause from the waveform:

1. **Go to the first mismatch, not the last.** Later errors are usually consequences. Put the cursor at 95 ns.
2. **Read the failing output's inputs.** `z` depends on `state` and `x`. `x` is 1, as the pattern says. `state` is S1 (hex 1) but should be S101 (hex 2) for an overlap.
3. **Walk back to where the state first differed.** Compare the state with what the specification predicts, edge by edge. At 75 ns it is S0 where the good design would be S10, and at 65 ns it is S0 where the good design would be S1. It matches until the 65 ns edge, right after the first match.
4. **Read the code for that transition.** The state before 65 ns was S101 with x = 1 and `z` correctly 1. The next-state line sends it to S0, not S1. That is the bug.
5. **Fix, rerun, and keep the test.** The directed pattern is now a regression test for the overlap case.

```figure
id: debug-waveform-overlap-bug
kind: waveform
what: Two aligned waveform panels for 50 to 100 ns of the detector. Top, the correct design: x, state as hex (2 at 55, 1 at 65, 3 at 75, 2 at 85, 1 at 95) and z pulse at 55-65 and 85-95. Bottom, the buggy design: x identical, state hex (2 at 55, 0 at 65, 0 at 75 ... 1 at 85, 1 at 95) and z pulse only at 55-65. A vertical cursor at 95 ns is labelled "first mismatch: expected z = 1, got 0", and an arrow at 65 ns is labelled "first state difference: S0 instead of S1".
teaches: The debug method of starting at the first failing check and walking back along the signals to the first place the state differs from the expectation.
```

### How to read a waveform

A viewer shows each signal as a row against a shared time axis. What to look at, in order:

1. **The clock.** Find the rising edges that matter and the edge at which each register changes. Registered signals change just after a rising edge, in a waveform just to the right of it.
2. **Buses.** A multi-bit signal is shown as a band with a value written in it. Set the radix (hex for data and addresses, decimal for counters, binary for control fields) or the labels mean little. For enumerated states, many viewers can show the names.
3. **Colours and shapes.** Tools mark X (unknown) and Z (high impedance) distinctly, commonly in red and orange or with a special pattern, and a bus with a mix of known and unknown bits is shown as unknown. Treat X anywhere after reset as a lead.
4. **Zoom and hierarchy.** Expand the hierarchy to find internal signals, and group related ones (inputs, state, outputs). Put the signals in dataflow order so you can read left to right.
5. **Glitches.** A narrow pulse in a combinational signal, or two changes at the same timestamp, suggests delta-cycle behaviour or a real hazard. Remember that in zero-delay RTL simulation, all deltas share one timestamp, and the viewer shows only the settled value.
6. **Cursors and search.** Use cursors to measure the time between events and "next edge" search to jump to changes in a signal.

## RTL, gate-level and timing simulation

The same design can be simulated at several levels, and each answers a different question.

| Simulation | What is simulated | What it can catch | What it cannot |
|---|---|---|---|
| RTL | Your source code, in zero time except for testbench delays | Functional bugs: wrong logic, wrong state transitions, protocol errors | Timing failures such as setup and hold, or whether synthesis built what you meant |
| Gate-level, zero or unit delay | The synthesized netlist of real library cells | Synthesis or reset and initialisation problems (a test that passes at RTL and fails here points at synthesis or X handling) | Genuine timing violations, since unit delay is not a timing check |
| Gate-level with SDF (timing) | The netlist with real cell and wire delays annotated from the back-end | Setup and hold violations and glitches, when run at the appropriate corners | It is the slowest, so it is usually run on a subset of tests |

The delay information is carried in a Standard Delay Format (SDF) file, and applying it to the netlist is called back-annotation. According to the VLSI Trainers explanation, zero-delay gate-level simulation can produce false races that vanish with any nonzero delay, unit delay "is not a timing verification tool", and only SDF-annotated simulation can catch genuine timing violations. In a modern flow, static timing analysis does the bulk of timing checking without needing any test vectors, and gate-level simulation remains for things such as reset behaviour, X handling and scan logic. Later chapters on synthesis, timing closure and design for test cover these flows. For now, the point is that RTL simulation proves only function.

## Common mistakes

- **Trusting a waveform you inspected by eye.** Build a checker. Humans see what they expect.
- **A test that cannot fail.** Make sure the stimulus produces the events you check, and fail the test if it does not.
- **Driving and sampling on the same edge.** The order is arbitrary, so the result is a race. Drive on the opposite edge or use nonblocking assignments.
- **Using `!=` or `==` to detect X.** They return X, which `if` treats as false. Use `!==` and `===` in checkers.
- **Reading `$display` after a nonblocking assignment and expecting the new value.** Use `$strobe`, `$monitor` or the waveform.
- **Starting at the last error.** Debug from the first failing check.
- **Forgetting the end of the test.** Without `$finish` and a watchdog, a clock generator runs forever.
- **Ignoring X after reset.** It usually means a missing reset or an undriven input.
- **Using only a two-state simulator.** Run at least one four-state simulator as well, because a two-state one hides uninitialised values.
- **Passing RTL tests and calling it done.** RTL simulation says nothing about timing or about what synthesis built.

## Check yourself

<details><summary>1. At a clock edge, a design has `q1 <= d; q2 <= q1;`. Before the edge, d = 1, q1 = 0, q2 = 0. What are q1 and q2 after the edge, and which simulator regions produce that result?</summary>

q1 = 1 and q2 = 0. In the Active region both right-hand sides are evaluated using the values from before the edge (d = 1 and q1 = 0), and the updates are scheduled. In the NBA region both left-hand sides are updated. q2 therefore receives the old q1, not the new one.
</details>

<details><summary>2. A testbench drives `x` with a blocking assignment inside `always @(posedge clk)`, and the DUT samples `x` on the same edge. Why is the result unreliable, and how would you fix it?</summary>

Both processes wake on the same rising edge, and the standard says the processes sensitive to an event are evaluated in an arbitrary order. The DUT may see the old value of `x` or the new one, and a different simulator or version may differ. Fix it by changing `x` on the opposite (falling) edge, or with a nonblocking assignment so the new value takes effect after the DUT's right-hand side has been evaluated.
</details>

<details><summary>3. The checker uses `if (z != z_exp)`. The DUT output is stuck at X for the whole test, and the test prints PASS. Why?</summary>

`z != z_exp` evaluates to X when `z` is X, and the standard treats an `if` condition of x or z as false, so the error branch never runs. With `z !== z_exp` the X is compared as a value, the comparison is true, and the mismatch is reported. The second protection is a check that the test saw some matches: a stuck output would also produce none.
</details>

<details><summary>4. In the 1011 testbench, how many checks does a passing run report, and how many matches does the directed pattern alone give?</summary>

The testbench applies 12 directed bits and 1000 random bits, one per rising edge after reset is released, so there are 12 + 1000 = 1012 checks. The directed pattern 010110111011 contains the sequence 1011 ending at bits 5, 8 and 12, so three matches, two of which overlap.
</details>

<details><summary>5. You see z high from 55 ns to 65 ns, but the checker sampled it at 65 ns and expected 1. A colleague says the 55 to 60 ns part of the pulse is a bug. Is it?</summary>

No. The inputs change at falling edges (60 ns), and the state changes at the rising edge (55 ns). Between 55 and 60 ns the Mealy output combines the new state S101 with the old input x = 1, so it can show a value that is only valid by coincidence. The checker samples at the rising edge, where state and input are consistent. In the real system, the input would change just after the rising edge and the output would settle before the next edge. What matters is the value just before the sampling edge.
</details>

<details><summary>6. Why is running only RTL simulation not enough to sign off a chip design? Name two things a later simulation or analysis step catches.</summary>

RTL simulation runs in zero time and uses your source, not the synthesized netlist. Gate-level simulation of the netlist checks that synthesis preserved the function and catches reset and X-handling problems, and SDF-annotated gate-level simulation, run at slow and fast corners, can catch setup and hold violations. Static timing analysis checks every path for timing without test vectors.
</details>

## Go deeper

**Do it.** Install Icarus Verilog and GTKWave (or Surfer). Type in the detector and the testbench, run it, and open the VCD. Then plant the overlap bug from the debugging section, find it from the waveform, and fix it. Next, rewrite the checker in cocotb with a Python reference model, driving the same stimulus: set `x` on the falling edge, wait a nanosecond, and compare `dut.z.value` with the model, as in the quickstart pattern.

**Read.** The scheduling clause of the IEEE 1800 standard (clause 4) is the authoritative description of regions and races. Cummings' paper on nonblocking assignments explains the race conditions that come up in testbenches. The Verilator and cocotb documentation, in the sources, will tell you how to run these tests quickly and from Python.

**Where this goes next.** The FPGA chapter takes the same RTL to hardware and shows how reports and board tests complement simulation. The verification chapter extends this one with constrained-random testing, UVM-style structure, coverage closure and formal methods.
