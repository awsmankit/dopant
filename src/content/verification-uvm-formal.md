---
title: "Verification: testbenches, coverage, assertions and formal"
summary: How a design is shown to match its specification: testbench architecture, constrained-random tests, coverage, assertions, UVM at concept level, formal proof, and how to check an AI accelerator against a bit-exact model.
level: advanced
minutes: 55
prerequisites: [rtl-design-for-synthesis, simulation-testbenches-waveforms]
reviewed: 2026-11-27
sources:
  - Siemens EDA Verification Horizons, Part 8 of the 2022 Wilson Research Group Functional Verification Study | https://blogs.sw.siemens.com/verificationhorizons/2022/12/12/part-8-the-2022-wilson-research-group-functional-verification-study/
  - Accellera, Universal Verification Methodology (UVM) standard downloads | https://www.accellera.org/downloads/standards/uvm
  - Accellera UVM reference implementation (uvm-core, IEEE 1800.2-2020 kit; phase and factory source) | https://github.com/accellera-official/uvm-core
  - Verilator manual, Coverage Analysis | https://verilator.org/guide/latest/simulating.html
  - Verilator manual, verilator_coverage | https://verilator.org/guide/latest/exe_verilator_coverage.html
  - Verilator manual, Language limitations (assertions, coverage, two-state simulation) | https://verilator.org/guide/latest/languages.html
  - SymbiYosys (SBY) documentation, getting started with a FIFO | https://yosyshq.readthedocs.io/projects/sby/en/latest/quickstart.html
  - SymbiYosys documentation, .sby file reference (modes) | https://yosyshq.readthedocs.io/projects/sby/en/latest/reference.html
  - SymbiYosys documentation, formal extensions to Verilog (immediate assertions, $past, $stable) | https://yosyshq.readthedocs.io/projects/sby/en/latest/verilog.html
  - SymbiYosys documentation, SystemVerilog, VHDL and SVA with the commercial Verific front end | https://yosyshq.readthedocs.io/projects/sby/en/latest/verific.html
  - EQY, equivalence checking with Yosys | https://github.com/YosysHQ/eqy
  - cocotb documentation, First Steps | https://docs.cocotb.org/en/stable/first_steps.html
  - cocotb documentation, Best Practices (matrix multiplier example) | https://docs.cocotb.org/en/stable/matrix_multiplier.html
  - cocotb documentation, Simulator Support | https://docs.cocotb.org/en/stable/simulator_support.html
  - Arm, AMBA AXI Protocol Specification (ARM IHI 0022, Issue L, 2025), section A2.3 | https://documentation-service.arm.com/static/68b03beb01ae952d9559f9eb
  - Turpin (ARM), The Dangers of Living with an X | https://documentation-service.arm.com/static/5ed106a8ca06a95ce53f8966?token=
  - LibreLane repository (source of the Yosys.EQY step) | https://github.com/librelane/librelane
---

## Why this matters

A chip cannot be patched after it is built. A software bug costs a release; a hardware bug found in silicon costs a new set of masks and months. Everything the chip does has to be checked before tape-out, on a model of the design that is slow to simulate and whose input space is far too large to test exhaustively. Verification is the discipline of deciding what to check, how to check it, and when you know enough.

It is also where much of the effort goes. The 2022 Wilson Research Group functional verification study, run for Siemens EDA, reports that design engineers spent on average 49 percent of their time on verification, and that most market segments have about one verification engineer for each design engineer at the project's peak, with 5 to 1 "not unusual" for processors. That is an industry survey, dated 2022, not a law of nature, but it is why a hardware team has as many verification engineers as designers.

For an AI accelerator the problems are specific. The arithmetic must be bit-exact against a software model, down to the rounding rule at a tie. Random layer shapes must exercise partial tiles and corner cases that real networks hit rarely. A handshake bug in one DMA channel can hang the whole chip. And the "golden" reference is a Python model that you can write yourself, so an AI engineer can contribute to verification from day one.

This chapter assumes you can write a simulation testbench and read waveforms. It covers the methodology above that level. How the RTL was written is in the previous chapter; how it becomes gates is in the next.

## What you will be able to do

- Write a verification plan that lists features, checks and coverage, and explain when verification is done.
- Lay out a testbench with a driver, monitor, scoreboard and reference model, and build one in Python with cocotb.
- Explain constrained-random stimulus and compute how long random testing takes to hit rare cases.
- Distinguish code coverage from functional coverage, and read a coverage report.
- Write assertions for a handshake, and say what formal tools can prove that simulation cannot.
- Describe UVM's main ideas, and say which verification levels (RTL, gate-level, emulation, FPGA) catch which bugs.
- Plan the verification of an AI accelerator with a bit-exact reference model.

## Core ideas

### What verification is

**Verification** checks that a design does what its specification says. It is different from testing manufactured chips (that is the chapter on design for test) and from validation, which asks whether the specification itself was the right one.

Verification cannot prove the absence of all bugs by simulation, because the input space is vast: a design with a few hundred input and state bits has more states than can ever be visited. So the practice is built on three questions.

1. **What must be checked?** A written list of features and behaviours.
2. **How is each one checked?** A checker or reference that can say pass or fail.
3. **How do we know it was exercised?** Coverage: a measure of which of the listed situations the tests actually reached.

A passing test with no check proves nothing, and a check that never fires because the case was never reached proves nothing either. Verification is complete when every item in the plan has been exercised and checked, not when the tests stop failing.

### The verification plan

The **verification plan** is a document (often a spreadsheet) with one line per feature from the specification. For each line it records how the feature will be checked (directed test, random test with a scoreboard, assertion, formal proof), what coverage will show it was hit, and who owns it. For an accelerator the lines look like: INT8 multiply-accumulate matches the model on all operand pairs; accumulator saturates at the documented limit; DMA handles a transfer that crosses an address boundary; a stalled output does not drop data; reset during a transfer leaves the block idle.

Writing the plan forces you to read the specification critically; many specification gaps are found here, before any code exists.

### Testbench architecture

A **testbench** is the code around the design under test (DUT) that drives it and checks it. The standard decomposition separates tasks so each can be reused.

- **Stimulus generator:** produces transactions (a whole operation such as "a read of 64 bytes from address X") rather than individual wire values.
- **Driver:** turns a transaction into pin-level signal activity on the DUT's interface, obeying the protocol.
- **Monitor:** watches the pins, with no influence on them, and reconstructs transactions. One monitor on the input and one on the output.
- **Reference model:** a behavioural description of what the DUT should compute. It takes the same input transactions as the DUT and predicts the output.
- **Scoreboard (checker):** compares the DUT's output transactions with the reference model's predictions, in order, and reports mismatches.

```figure
id: testbench-architecture
kind: diagram
what: Block diagram. A stimulus generator feeds a driver, which connects by an interface (clk, rst_n, valid, ready, data) to the DUT in the centre. An input monitor and an output monitor sit on the interface wires. The input monitor's transactions go to a reference model, whose predicted output goes to the scoreboard; the output monitor's transactions also go to the scoreboard. A coverage collector receives transactions from both monitors. Assertions are drawn as small marks on the interface and inside the DUT.
teaches: The reference model sees only what the input monitor saw, so it checks the DUT from the outside, and coverage and checking are separate from stimulus.
```

The cocotb project's own best-practices example, a matrix multiplier, is built exactly this way: reusable monitors and drivers for a streaming data/valid interface, a pure Python model "to compute expected results", randomized stimulus with random gaps between sends, and an in-order checker that logs every mismatch rather than stopping at the first. The documentation notes that the model is written without any cocotb features so it can be reused in software unit tests.

### Directed and constrained-random testing

A **directed test** exercises one scenario that you thought of. It is easy to write and easy to debug, and it covers only what you imagined.

**Constrained-random** testing generates stimulus randomly within rules (constraints) that keep it legal: for example, any matrix shape from 1 to 64 in each dimension, any INT8 data, a random delay between 0 and 7 cycles between transfers. A random test finds situations that you did not think of. A **seed** (the number that starts the random generator) makes a run reproducible: record it, and a failure can be replayed exactly.

Random testing needs a measure of progress, so it is paired with coverage in a loop called **coverage-driven verification**: run many seeds, merge the coverage, find the unhit items, and either tighten constraints toward them or write a directed test for them.

How long does random testing take? Suppose there are B equally likely situations and each test hits one at random. The expected number of tests to see all B is B × H<sub>B</sub> (the coupon collector result), where H<sub>B</sub> is the B-th harmonic number. Consider an accelerator with a 16 × 16 array, where the number of leftover rows (M mod 16) and leftover columns (N mod 16) of a layer decide the partial-tile behaviour.

- Remainder classes of M alone: B = 16, expected 16 × 3.38 ≈ 54 tests.
- M and N together: B = 16 × 16 = 256, H<sub>256</sub> = 6.12, so 256 × 6.12 ≈ 1,568 tests.
- Add the remainder of K: B = 4,096, H<sub>4096</sub> = 8.90, so about 36,400 tests.

The figure grows quickly with every extra dimension, and it assumes the bins are equally likely, which they rarely are. A bin with probability 1 in 1,000 per test is hit within 1,000 tests only 1 − (0.999)<sup>1000</sup> = 63.2 % of the time, within 2,000 tests 86.5 %, and within 5,000 tests 99.3 %. The lesson is that rare corner cases need a directed push (a constraint that favours them, or a dedicated test), not more of the same random tests.

### Coverage

**Coverage** is a measure of what the tests exercised. It comes in two kinds that answer different questions.

**Code coverage** is collected automatically from the RTL and asks whether the tests ran each part of the code. Verilator, the open-source simulator, documents these kinds: line coverage (each basic block), branch coverage (each side of each `if` and `case`), toggle coverage (whether each bit went both 0 → 1 and 1 → 0) and FSM coverage (states and transitions, for state machines it can recognise). Code coverage finds code that was never run, and cannot say whether the behaviour was right or whether a needed scenario is missing.

**Functional coverage** is written by the verification engineer from the plan. SystemVerilog has two constructs for it. A `covergroup` samples values at an event and counts them in **bins** (ranges of values), with **cross** coverage counting combinations, and a `cover property` counts whether a sequence of events (such as "valid and ready both high with a stall before it") occurred. Functional coverage answers the question the plan asked: did we see an INT8 minimum value times a minimum value, a stalled output with a full input, a transfer of exactly one byte?

Neither one says the design is correct. Coverage says the situation was reached; a checker has to say whether the result was right. A high coverage number with weak checking is the commonest false comfort in verification.

### Assertions

An **assertion** is a statement about the design's behaviour that a tool checks continuously. It is a checker embedded in or attached to the RTL, and it fires at the cycle and place where the problem occurs, not many cycles later when a wrong value reaches the scoreboard. Assertions work in simulation and in formal tools.

SystemVerilog has **immediate assertions** (`assert (expr)`, evaluated when the statement executes) and **concurrent assertions** (`assert property`, evaluated over clock cycles and able to express sequences in time). The valid/ready rules from the previous chapter, taken from the AMBA AXI specification, are good examples: once valid is asserted without a matching ready, valid must stay asserted and the data must stay stable.

```systemverilog
// Concurrent assertion: an offered transfer is not withdrawn or changed
a_hold: assert property (@(posedge clk) disable iff (!rst_n)
  valid && !ready |=> valid && $stable(data));

// Cover property: did we ever see a stalled transfer and then completion?
c_stall: cover property (@(posedge clk) disable iff (!rst_n)
  valid && !ready ##1 valid && ready);
```

`|=>` means "if the left side holds in this cycle, then the right side must hold in the next cycle". `$stable(data)` is true when `data` equals its value in the previous cycle. `disable iff (!rst_n)` switches the check off during reset.

Assertions in the RTL document the designer's intent (the designer who wrote the FIFO knows it should never be written when full) and catch a violation at its source. Verification engineers add assertions on interfaces (protocol checks) and the designer adds them inside blocks (internal invariants).

How much of the language your tools accept varies. Verilator's manual says it "partially supports assertions and assertion-driven functional coverage" and partially supports `covergroup`, bins and cross coverage. The open-source formal flow described below uses immediate assertions; its documentation says that support for concurrent SVA comes with a commercial front end.

### UVM at the concept level

The **Universal Verification Methodology (UVM)** is a standard library and set of conventions for building testbenches in SystemVerilog with classes. It is published by Accellera and standardised by the IEEE as 1800.2; the Accellera download page lists releases for the 2017 and 2020 editions of that standard, and the reference implementation is public (the `uvm-core` repository). Its aim, in Accellera's words, is interoperability and reuse of verification components. You do not need it to verify a small block. Most large ASIC teams use it, so you need to read it.

The ideas to know:

- **Transactions and sequences.** A *sequence item* is a transaction object. A *sequence* is code that creates a stream of items (directed or randomised under constraints). Tests are built by starting different sequences.
- **Agent.** A reusable package for one interface: a *driver* (transaction to pins), a *monitor* (pins to transactions) and a *sequencer* (arbitrates sequences for the driver). An agent can be *active* (drives) or *passive* (monitors only), so the same agent can check an interface that is driven elsewhere.
- **Environment, scoreboard, coverage.** An environment instantiates agents and a scoreboard and connects them with transaction-level ports; coverage collectors subscribe to monitors.
- **Phases.** Components are constructed, connected and run in a defined order. The source of the reference library defines: `build` (a function, called top-down so parents exist before children), `connect`, `end_of_elaboration`, `start_of_simulation`, then `run` (the one phase that consumes simulation time, a task), then `extract`, `check`, `report` and `final`. Components "raise an objection" to keep the run phase alive until they finish.
- **Factory.** Components and objects are created through a registry rather than by calling the constructor directly, so a test can swap one type for another (a driver that injects errors in place of the normal driver) without editing the environment.
- **Configuration database.** A mechanism for passing settings (virtual interfaces, parameters) down the hierarchy without long argument lists.

The cost is heavy boilerplate, a steep learning curve and a need for a simulator with the SystemVerilog class features UVM uses. The benefit is that engineers moving between projects find the same structure. Verilator's documentation lists partial support for assertions and coverage; whether it suffices for a given UVM testbench is something to check against its current manual.

### Formal verification

**Formal verification** uses mathematical analysis instead of simulation. It comes in two main forms.

**Property checking** asks a solver whether a property can ever be violated, over every possible input sequence. SymbiYosys (SBY), a front end for formal flows built on Yosys, defines modes in its documentation:

| Mode | What it does |
|---|---|
| `bmc` | Bounded model check: looks for an input sequence up to a chosen depth (number of cycles) that makes an `assert` false. A pass means no violation in that many cycles |
| `prove` | Unbounded model check: tries to prove the assertion for all time (using induction), and can return UNKNOWN when the induction step fails |
| `cover` | Finds shortest traces that reach each `cover` statement |
| `live` | Checks liveness properties (something eventually happens) |

Properties are written as `assume` (a restriction on the environment), `assert` (what must hold) and `cover` (a situation that must be reachable). A failing assertion produces a **counterexample**: a short waveform that reaches the violation. It is usually far smaller and easier to read than a failing random test.

**Equivalence checking** proves that two descriptions of a design have the same behaviour: the RTL and the synthesised netlist, or the netlist before and after a small change. It does not check the design against a specification; it checks that a transformation preserved the function. EQY is the open-source equivalence checker based on Yosys, and the LibreLane flow has an optional step that runs an RTL-versus-netlist check with it, which the flow's source calls experimental and says needs the user to provide an EQY script for reliable results.

Formal is powerful and has limits:

- **State explosion.** The solver's work grows quickly with design size. Formal is strong on control logic and small blocks (arbiters, FIFOs, handshakes, protocol adapters) and weak on a full datapath such as a wide multiplier array.
- **Bounds.** A bounded check proves nothing beyond its depth.
- **Assumptions.** A property is proved only under the assumptions given. Too many or wrong assumptions make a proof vacuous. A cover statement that shows the scenario is reachable guards against this.
- **Specification.** It checks the properties you wrote, no more.

In practice teams use formal where it is strongest: connectivity, protocol compliance, deadlock freedom in arbiters and FIFOs, and equivalence, and use simulation for the broad system behaviour.

### Other levels and the regression

RTL simulation is the main workhorse, but other levels exist because each one finds bugs that the others miss.

| Level | What runs | What it finds | Cost |
|---|---|---|---|
| RTL simulation | The RTL in a software simulator | Functional bugs, with full visibility | Slow for big designs |
| Gate-level simulation | The synthesised (and later placed) netlist, optionally with timing annotation | Reset and initialisation problems, X behaviour, differences between RTL and gates, some timing and power-up issues | Much slower than RTL |
| Emulation | The design mapped onto dedicated emulation hardware | System-level behaviour, running software and long sequences | Expensive hardware, less visibility |
| FPGA prototype | The design mapped onto FPGAs | The same, at higher speed and lower cost, for software development and long soak tests | Needs partitioning, and design changes for FPGAs |

A **regression** is the whole test suite run repeatedly (nightly, and on every change) over many seeds. Good regressions record the seed with every run, merge coverage across all runs, triage failures by their error signature so that one root cause is not filed fifty times, and track bugs in an issue tracker with the test and seed that exposed each one. Verilator's coverage tool shows the same idea at small scale: `verilator_coverage` merges data files and has a `--rank` option that ranks tests by how many coverage points each one contributes, with rank 0 meaning the test is not needed to reach the covered points.

### Open-source verification tools

The open-source ecosystem covers each of these roles. Their status was checked from the projects' own pages in November 2026.

| Tool | Role | Notes |
|---|---|---|
| Verilator | Lint, and a compiler from Verilog and SystemVerilog to a fast C++ model | "Not a traditional simulator but a compiler"; mostly two-state; partial assertion and coverage support; active |
| cocotb | Python testbenches that run in a simulator through its procedural interface | BSD licensed; supports Icarus Verilog 11.0 and newer, Verilator 5.036 and newer, and others; version 2.1.0 released August 2026 |
| Icarus Verilog | Event-driven Verilog simulator | Active; GPL-2.0 |
| SymbiYosys (SBY) | Formal property checking front end for Yosys | Open source; the commercial Tabby CAD Suite adds extensive SVA support |
| EQY | Equivalence checking with Yosys | Active |
| GTKWave, Surfer | Waveform viewers | Named in the cocotb and SBY documentation |

## Worked example 1: a cocotb test with a bit-exact reference

Take the MAC module from the previous chapter (ports `clk`, `rst_n`, `clear`, `en`, `a`, `b`, `acc`). A test drives random INT8 sequences and compares the accumulator with a Python sum.

```python
import random
import cocotb
from cocotb.clock import Clock
from cocotb.triggers import RisingEdge, Timer

@cocotb.test
async def mac_matches_model(dut):
    Clock(dut.clk, 10, "ns").start()
    dut.rst_n.value = 0
    dut.clear.value = 0
    dut.en.value = 0
    dut.a.value = 0
    dut.b.value = 0
    await RisingEdge(dut.clk)
    dut.rst_n.value = 1

    for trial in range(200):
        n = random.randint(1, 64)
        a = [random.randint(-128, 127) for _ in range(n)]
        b = [random.randint(-128, 127) for _ in range(n)]
        expected = sum(x * y for x, y in zip(a, b))      # exact integer model
        for i in range(n):
            dut.clear.value = 1 if i == 0 else 0
            dut.en.value = 1
            dut.a.value = a[i] & 0xFF                     # two's complement bits
            dut.b.value = b[i] & 0xFF
            await RisingEdge(dut.clk)
        dut.en.value = 0
        dut.clear.value = 0
        await Timer(1, "ns")                              # let the registers settle
        assert dut.acc.value.to_signed() == expected, (trial, n)
```

The structure is a test with a stimulus loop, a model and a check. Choices worth noticing. The model uses Python integers, which cannot overflow, so any wrap-around in the 26-bit accumulator shows as a mismatch rather than being repeated in the model. The data is random but the sizes are small; a real test adds directed extremes (all −128 operands, alternating signs) because random values rarely hit the corners. The check message carries the trial number and length so that a failure is reproducible. The code uses the cocotb 2.x API shown in its First Steps example; a different cocotb version may need small changes.

## Worked example 2: why the model must pick the tie rule

An accelerator narrows a 32-bit accumulator to INT8 by dividing by 4 and rounding. The RTL computes `(acc + 2) >> 2` with an arithmetic shift, which rounds halves upward. A Python reference that calls `round(acc / 4)` uses Python's rule of rounding halves to even. They agree except on ties, which occur when acc leaves remainder 2 (mod 4). A script over acc from −6 to 6 gives:

| acc | exact acc/4 | RTL `(acc+2)>>2` | Python `round` |
|---|---|---|---|
| −6 | −1.5 | −1 | −2 |
| −2 | −0.5 | 0 | 0 |
| 2 | 0.5 | 1 | 0 |
| 6 | 1.5 | 2 | 2 |

Two of the four ties differ (−6 and 2). A reference model that is "close" fails on these. A tie occurs for one accumulator value in four and half of the ties differ, so about one random accumulator value in eight mismatches. The fix is a model that reproduces the hardware's integer arithmetic exactly (add the rounding constant, shift with floor semantics, clip), so a mismatch always means a bug. The comparison to the floating-point framework result happens in a separate, tolerance-based test, because the question there is whether the quantised network is accurate enough, not whether the hardware matches its specification.

Two other corner cases from this chapter's numbers: with signed INT8, the product (−128) × (−128) = 16,384 is the largest, and a 32-bit accumulator can hold at most ⌊(2<sup>31</sup> − 1) / 16,384⌋ = 131,071 such products before it overflows, so a layer with a reduction length of 131,072 or more needs a documented behaviour, and a test for it.

## How to read a coverage report

Verilator's annotated coverage output prints each source line prefixed by a marker and a hit count. The report format, as the manual documents it, is:

- A line that starts with a space and a count: every coverage point on the line was hit at least the minimum number of times.
- `%` and a count: all points on the line fell below the minimum. The line was effectively not exercised.
- `~` and a count: some points are above the minimum and some below. Typically an `if` whose `else` was never taken.
- With `--annotate-points`, each point is listed under the line with `+` (at or above the minimum) or `-` (below).

The minimum defaults to 10 hits and is set with `--annotate-min`. Only files with low coverage are written unless `--annotate-all` is given.

```figure
id: coverage-report-annotated
kind: table-visual
what: A source listing of a small FIFO module in Verilator's annotated format. Each line is prefixed with a marker and count, for example " 100000  if (wr_en && !full)" , "~000010  if (rd_en && !empty)" with sub-lines "+000010 point: type=branch comment=if" and "-000000 point: type=branch comment=else", and "%000000  overflow_error <= 1'b1;". Below it, a covergroup table with bins for fill level (empty, 1-3, 4-7, full) and write/read activity, showing hit counts and one empty cross bin highlighted. Arrows from the markers to the legend.
teaches: How to find unexercised lines and half-covered branches in a report, and the difference between a code-coverage hole and a functional-coverage hole.
```

How to read a report in order:

1. **Look at the summary first** (`verilator_coverage --report summary`), then at the files with low coverage.
2. **Find `%` lines.** Each one is code or a corner that no test reached. Decide: is it dead code (remove it or exclude it with a documented reason), unreachable by design, or a missing test?
3. **Find `~` lines.** A half-covered branch is the most useful finding: it shows a condition that always came out one way.
4. **Check the functional coverage.** Empty bins and empty cross bins are scenarios from the plan that no test produced.
5. **Do not stop at the percentage.** A line that was hit often enough to count as covered may still never have had its result checked.

## How to read a failing assertion trace

When a formal tool or a simulator finds an assertion violation, it gives the assertion name, the cycle and a waveform. The SBY getting-started guide shows a failing FIFO check, with the tool's output ending in lines of this kind: `Assert failed in fifo: a_count_diff`, then `Writing trace to VCD file`, then `Status: failed`, and a summary line giving the path of the counterexample trace.

1. **Read the name and the property.** What does `a_count_diff` claim? The name should tell you which rule broke.
2. **Open the trace and go to the last cycle.** The violation is there; the cause is earlier. Clocked immediate assertions are checked on the edge after the event, so the offending cycle may be the one before the final one, which the SBY documentation points out is non-intuitive.
3. **Walk backward** along the signals in the property's expression, and find the first cycle where something unexpected happened. In the guide's example the cause was a read enable high on the first cycle while write enable was low, which moved the read address past the write address.
4. **Decide who is wrong:** the design, the property, or the assumptions. A counterexample that violates the specification's rules is a design bug. A counterexample that uses an input the environment cannot produce needs a new `assume`.

```figure
id: assertion-failure-waveform
kind: waveform
what: A counterexample waveform of a valid/ready pipeline stage with signals clk, rst_n, in_valid, in_ready, out_valid, out_ready, out_data over six cycles. Out_valid is high with out_data = D0 in cycle 3 and out_ready low, then in cycle 4 out_valid drops to 0 (the bug), with the assertion a_hold marked failed at the edge ending cycle 4 and a vertical marker on the cycle where the offer was withdrawn.
teaches: A counterexample is a short, readable waveform; the failure is seen at the end, and the cause is the first cycle where an assumption of the property was broken.
```

## Worked example 3: a formal check of the handshake

The one-entry stage from the previous chapter promises that once it offers data, it keeps offering it until it is taken. In SBY's open front end the check is written with immediate assertions in a clocked block and the `$past` and `$stable` functions that the SBY documentation lists as supported.

```systemverilog
`ifdef FORMAL
  reg past_valid = 1'b0;
  always @(posedge clk) past_valid <= 1'b1;

  always @(*) if (!past_valid) assume(!rst_n);   // start in reset
  always @(*) if (past_valid)  assume(rst_n);    // then leave it released

  always @(posedge clk)
    if (past_valid && $past(out_valid && !out_ready)) begin
      assert(out_valid);          // the offer was not withdrawn
      assert($stable(out_data));  // and its data did not change
    end

  always @(posedge clk) cover(past_valid && out_valid && out_ready);
`endif
```

with a task file:

```
[tasks]
bmc
prove
cover

[options]
bmc: mode bmc
bmc: depth 20
prove: mode prove
prove: depth 20
cover: mode cover

[engines]
smtbmc boolector

[script]
read -formal pipe_stage.sv
prep -top pipe_stage

[files]
pipe_stage.sv
```

`bmc` looks for a violation in the first 20 cycles; `prove` attempts an unbounded proof; `cover` confirms that a completed transfer is reachable, which shows the assumptions did not make the proof vacuous. If someone changes `in_ready` so that the stage can overwrite a held item, the `bmc` run should return a counterexample like the waveform above. The assumptions restrict reset to the first cycle; a design that must tolerate reset at any time needs a different property.

## Verifying an AI accelerator

The general method applies, with these specifics.

- **Bit-exact reference models.** Write the model in Python or C++ with integer arithmetic that reproduces the hardware, including accumulator width, rounding rule, saturation and the order of accumulation for floating-point formats (floating-point addition is not associative, so a different summation order gives different bits). Separate "matches the hardware spec" (bit-exact, in simulation) from "is accurate enough for the network" (tolerance, in a system-level test).
- **Numerics corner cases.** Most-negative values, all-equal operands, zero and one-hot data, accumulations that approach overflow, saturation at both ends, and the special values of any floating-point format the block supports.
- **Random shapes.** Random layer dimensions, including sizes of 1, sizes just above and below the array size, and sizes not divisible by the tile, with random strides, padding and data layouts. Cover the remainder classes as in the coverage example above.
- **Protocol checks everywhere.** A handshake and stability assertion on every valid/ready channel, so a stall bug is found at its source and not as a hang an hour into a regression.
- **Control paths.** Configuration registers, interrupts, error responses, reset in the middle of a transfer, back-pressure on every output, and DMA transfers that cross page or buffer boundaries.
- **Performance checks.** Compare cycle counts with the analytical model from the architecture work. A functionally correct accelerator that runs at 40 % of the planned utilisation has a bug of a different kind.
- **X and power.** Run gate-level simulation of a few key scenarios. Reset and initialisation problems can stay hidden in RTL simulation and show up in gates, for example where clock gating meets unreset datapath registers (Turpin's paper describes how a simulation that treats an unknown condition as false can hide this).

Turpin's paper also states why RTL simulation can pass where hardware fails: the `if` statement treats an X condition as false, so a bug can lie dormant. Verilator, the fast open-source simulator, is mostly two-state, and its manual says it substitutes known values for X, with an option to randomise them, so a design that depends on a particular unknown value tends to fail instead of hiding. Knowing which kind of simulator you are running tells you which class of bugs it can show.

## Common mistakes

- **Declaring victory on pass rate.** A suite of passing tests with low or unreviewed coverage means the tests did not look at much.
- **Coverage without checks.** Reaching a situation is not the same as verifying the result.
- **A reference model written from the RTL.** If the model copies the design's logic, it repeats the design's bugs. Write the model from the specification, independently.
- **"Close enough" arithmetic checks.** A tolerance in a unit-level numeric check hides single-bit errors that are real hardware bugs. Keep the bit-exact check, and do accuracy checks elsewhere.
- **Over-constraining random tests.** Constraints that make the generator never produce a legal but odd input leave exactly the gaps where bugs live.
- **Unreviewed assumptions in formal.** Each `assume` is an unproved claim. List them, and check them as assertions at the block that drives the interface.
- **No seed recorded.** A failure you cannot replay is a failure you cannot fix.
- **Waiving coverage holes without a reason.** Each excluded line needs a written justification and a reviewer.
- **Verifying only at block level.** Interface mismatches appear when blocks connect; plan integration-level tests too.

## Check yourself

<details><summary>1. A suite of 500 passing random tests reports 100 % line coverage and 62 % of the functional coverage bins. What do you conclude, and what do you do next?</summary>

Every line of RTL was executed, but 38 % of the scenarios in the plan were not produced, so the design is not verified for them. Look at the unhit bins: some may be unreachable (check the constraints and the spec), some are rare (add a constraint that favours them or a directed test). Line coverage at 100 % says nothing about those cases, because the same line can run under many different conditions.
</details>

<details><summary>2. A scenario has probability 1 in 500 per random test. About how many tests are needed to hit it with 95 % confidence?</summary>

The chance of missing it in n tests is (1 − 1/500)<sup>n</sup>. Setting that to 0.05 gives n = ln(0.05) / ln(0.998) ≈ 1,496 tests. About 3 times the mean waiting time of 500 tests. If the whole regression runs 1,000 tests, there is only a 1 − 0.998<sup>1000</sup> = 86.5 % chance that this case is hit even once.
</details>

<details><summary>3. Your reference model uses Python's round() on acc/8 to model a hardware divide-by-8 with `(acc + 4) >> 3`. For which acc values among 0 to 20 do they disagree?</summary>

Ties occur when acc mod 8 = 4: acc = 4, 12, 20. Hardware rounds halves up: 4/8 = 0.5 gives 1, 12/8 = 1.5 gives 2, 20/8 = 2.5 gives 3. Python's round gives halves to even: round(0.5) = 0, round(1.5) = 2, round(2.5) = 2. They disagree at acc = 4 (1 versus 0) and acc = 20 (3 versus 2) but agree at 12 (both 2). All other values are not ties and agree.
</details>

<details><summary>4. A formal `prove` run on a FIFO passes in a second. A colleague notices that the design was given `assume(!write_enable)` to simplify the proof. Why might the result be worthless, and how can you check?</summary>

With writes forbidden, the FIFO is never filled and none of the interesting states are reachable, so an assertion about overflow holds trivially: the proof is vacuous. Add `cover` statements for the interesting situations (FIFO becomes full, a write while full is attempted by the environment) and run in cover mode. If they cannot be reached, the assumptions are too strong. Replace the assumption with a narrower one, and check it as an assertion on whatever drives the FIFO.
</details>

<details><summary>5. Why does an agent in UVM come with a passive mode, and when would you use it?</summary>

A passive agent has a monitor but no driver or sequencer, so it observes an interface without driving it. Use it where something else already drives the interface, such as an internal interface between two blocks in a full-chip testbench, or when a block's testbench is reused at chip level. The same monitor then still feeds coverage and scoreboard checks.
</details>

<details><summary>6. An INT8 matrix multiply with reduction length K = 200,000 is accumulated in 32 bits. Can it overflow, and what should the verification plan say?</summary>

Yes. The worst case is every product equal to (−128) × (−128) = 16,384. The 32-bit signed maximum is 2<sup>31</sup> − 1 = 2,147,483,647, which allows ⌊2,147,483,647 / 16,384⌋ = 131,071 such products. At K = 200,000 the sum would be 200,000 × 16,384 = 3,276,800,000, which exceeds the limit. The plan must state the intended behaviour (saturate, wrap, or forbid by specification), include a directed test with all operands at −128, and compare against a model that reproduces that behaviour exactly.
</details>

## Go deeper

**Write the cocotb test yourself.** Install cocotb and Icarus Verilog or Verilator, and follow the First Steps tutorial. Then adapt the example above to the MAC you wrote earlier: add the directed extremes, a saturation case and a coverage count of which operand classes occurred.

**Run a formal proof.** Install the OSS CAD Suite, which bundles SBY, Yosys and solvers, and run the FIFO example from the SBY getting-started guide. Run the `nofullskip` task, open the counterexample in a waveform viewer, and find the first cycle where the buffer's count and address difference disagree.

**Read the matrix-multiplier best-practices example.** The cocotb documentation walks through a monitor, driver, model and in-order checker for a streaming matrix multiplier, with random stimulus. It is a compact model of a testbench for an accelerator block.

**Read the primary text.** The AMBA AXI specification's section on the valid-ready transport states the rules you assert. For UVM, the reference implementation's source is public in the `uvm-core` repository and the IEEE 1800.2 standard defines it. A widely used textbook on verification methodology, *Writing Testbenches Using SystemVerilog* by Janick Bergeron, covers constrained-random verification and coverage in detail.

**Where this goes next.** The next chapter shows what synthesis builds from your RTL and how the equivalence and gate-level checks relate to the netlist. The timing chapter explains the checks that simulation cannot do, and the test chapter covers testing the manufactured chip.
