---
title: "Verification: testbenches, coverage, assertions and formal"
summary: How a design is shown to match its specification: testbench parts, constrained-random tests, coverage, UVM, assertions, formal proof, and how to check an AI accelerator against a bit-exact model.
level: advanced
minutes: 30
format: lessons
prerequisites: [rtl-design-for-synthesis, simulation-testbenches-waveforms]
needs:
  - a self-checking testbench compares the design with a reference model | simulation-testbenches-waveforms
  - a valid/ready handshake, where an offer must stay, with stable data, until it is taken | rtl-design-for-synthesis
  - tape-out, after which a bug costs new masks | big-picture
  - int8 values, and an accumulator that adds their products | numerics-for-ai
  - round to nearest, ties to even | binary-arithmetic-number-formats
reviewed: 2026-11-30
sources:
  - Siemens EDA, 2024 Wilson Research Group IC/ASIC functional verification trend report (white paper) | https://static.sw.cdn.siemens.com/siemens-disw-assets/public/1NyfMZJ3nuPhMGQCGFDITG/en-US/ic-asic-functional-verification-trend-report-wp-86424-d3.pdf
  - Siemens EDA Verification Horizons, Part 8 of the 2022 Wilson Research Group Functional Verification Study | https://blogs.sw.siemens.com/verificationhorizons/2022/12/12/part-8-the-2022-wilson-research-group-functional-verification-study/
  - Siemens EDA Verification Horizons, The 2026 Functional Verification Study (September 2026) | https://blogs.sw.siemens.com/verificationhorizons/2026/09/08/the-2026-functional-verification-study/
  - Verification Academy, 2026 Functional Verification Study, executive findings | https://verificationacademy.com/topics/planning-measurement-and-analysis/wrg-industry-data-and-trends/2026-functional-verification-study-executive-findings-paper/
  - Accellera, UVM 1.2 User's Guide (2015), section 1.1, typical UVM testbench architecture | https://www.accellera.org/images/downloads/standards/uvm/uvm_users_guide_1.2.pdf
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

A chip cannot be patched once it is made, so every behaviour must be checked before tape-out. That checking, called **verification**, is about half the work of a chip team. For an AI accelerator it means showing that the hardware's arithmetic matches a software model bit for bit, and that no handshake can hang the chip.

## What you will be able to do

- Lay out a testbench with a driver, monitors, a reference model and a scoreboard.
- Use random tests, coverage and assertions, and read their reports.
- Say what UVM is, and what formal verification proves that simulation cannot.

## Checking is half the work

**Verification** shows that a design does what its specification says. You cannot simulate every case: each extra bit of input or stored state doubles them. In the 2024 Wilson Research Group study, design engineers spent 49 % of their time verifying.

```figure
id: state-space-explosion
kind: interactive
what: Two tracks. On the top track, bits of input and state from 1 to 256, with a draggable orange handle and clickable marks at 8 (an 8-bit counter), 64 (the two inputs of a 32-bit adder) and 128. The bottom track is a log time axis from a nanosecond to past a million years, with marks at 1 s, 1 day, 1 year, 1,000 years and 1 million years; a dot shows how long trying every combination once would take at a billion per second (64 bits, 1.8 × 10^19 cases, about 585 years). A strip below shows a design engineer's time in the 2024 study, 51 % design and 49 % verification.
teaches: Each extra bit doubles the cases, so no design of real size can be tested exhaustively; verification is about choosing what to check, which is why it takes so much of a project.
```

<details class="more"><summary>More detail: the industry numbers, and what verification is not</summary>

The Wilson Research Group surveys for Siemens EDA are the most-cited source on verification effort. They are surveys of project teams, not laws, and their numbers move from study to study.

| Study | Finding |
|---|---|
| 2022 | Design engineers spent on average 49 % of their time on verification. On average, about one verification engineer per design engineer at the project's peak |
| 2024 | Design engineers again spent 49 % of their time on verification. In some segments, such as processors, "a 5-to-1 ratio of verification to design engineers is not unusual". Only 14 % of IC/ASIC projects got working first silicon, the lowest in twenty years, and 75 % were behind schedule |
| 2026 | Verification "consumes roughly half of project time". 5 % of IC/ASIC respondents reported first-silicon success, against 14.4 % in 2024 |

The 2026 study documents a change in how participants were recruited after the 2022 study, so compare numbers across that change with care.

**What verification is not.** It is different from testing manufactured chips for defects (the design-for-test chapter) and from **validation**, which asks whether the specification itself was the right one.

**The verification plan.** Because you cannot check everything, a team writes a **verification plan**: a list, often a spreadsheet, with one line per feature from the specification. Each line answers three questions. What must be checked? How is it checked (directed test, random test with a scoreboard, assertion, formal proof)? How will we know it was exercised (which coverage)? For an accelerator, lines look like: INT8 multiply-accumulate matches the model on all operand pairs; the accumulator saturates at the documented limit; the DMA (direct memory access engine) handles a transfer that crosses an address boundary; a stalled output does not drop data; reset during a transfer leaves the block idle. Writing the plan finds gaps in the specification before any code exists. Verification is done when every line has been exercised and checked, not when the tests stop failing.

</details>

## A testbench drives, watches and compares

The **driver** turns transactions (whole operations, such as one read) into activity on the pins of the **design under test (DUT)**. **Monitors** watch the pins and turn them back into transactions. A **reference model** predicts each output, and the **scoreboard** compares prediction with result.

```figure
id: testbench-architecture
kind: interactive
what: Block diagram. Stimulus feeds a driver, which drives the pins of the DUT, a unit that divides an accumulator by 4 and rounds ((acc + 2) >>> 2). An input monitor taps the input pins and feeds a reference model; an output monitor watches the output pins. The model's expected values and the output monitor's actual values meet in a scoreboard; both monitors also feed a coverage box. A switch in the DUT plants a bug (acc >>> 2, forgetting the + 2); a switch in the model swaps exact integer maths for Python's round(acc / 4). A table lists eight inputs (9, −6, 2, 14, −3, 6, 21, −2) with expected, actual and a tick or cross, and a verdict. Clicking a box explains its job.
teaches: Each part has one job; the scoreboard catches a DUT bug, and a reference model that is only close (Python's ties-to-even round) also fails, so the model must be bit-exact.
```

<details class="more"><summary>More detail: bit-exact models for an accelerator, and a cocotb test</summary>

**Why the model must pick the tie rule.** The RTL computes `(acc + 2) >> 2` with an arithmetic shift, which rounds halves upward. Python's `round(acc / 4)` rounds halves to even. They agree except on ties, where acc leaves remainder 2 when divided by 4:

| acc | exact acc/4 | RTL `(acc+2)>>2` | Python `round` |
|---|---|---|---|
| −6 | −1.5 | −1 | −2 |
| −2 | −0.5 | 0 | 0 |
| 2 | 0.5 | 1 | 0 |
| 6 | 1.5 | 2 | 2 |

Two of the four ties differ, so about one random accumulator value in eight mismatches. The fix is a model that reproduces the hardware's integer maths exactly (add the rounding constant, shift with floor semantics, clip), so a mismatch always means a bug. Whether the quantised network is accurate enough is a separate test, with a tolerance, against the floating-point framework.

**Overflow.** With signed INT8, (−128) × (−128) = 16,384 is the largest product. A 32-bit accumulator holds at most ⌊(2<sup>31</sup> − 1) / 16,384⌋ = 131,071 such products, so a reduction of 131,072 or more needs a documented behaviour and a test.

**Verifying an accelerator also means:**

- **Numerics corner cases:** most-negative values, zero and one-hot data, sums near overflow, saturation at both ends, and the special values of any floating-point format. Floating-point addition is not associative, so the model must add in the hardware's order.
- **Random shapes:** sizes of 1, just above and below the array size, and not divisible by the tile.
- **Control paths:** configuration registers, interrupts, error responses, reset mid-transfer, back-pressure on every output.
- **Performance:** compare cycle counts with the architecture's model. A correct accelerator at 40 % of planned utilisation still has a bug.
- **Gate-level runs:** a few simulations of the synthesised netlist. Turpin's paper explains how an `if` treats an unknown (X) condition as false in RTL simulation, so a reset bug can hide until gates or silicon.

**A cocotb test.** cocotb runs Python testbenches inside a simulator. This test drives random INT8 vectors into the MAC from the RTL chapter (ports `clk`, `rst_n`, `clear`, `en`, `a`, `b`, `acc`) and compares the sum with Python integers, which cannot overflow, so any wrap-around in the hardware shows up. It uses the cocotb 2.x calls from the First Steps page.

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

A real test adds directed extremes (all −128, alternating signs). cocotb's own best-practices example, a matrix multiplier, has the same parts: reusable drivers and monitors for a valid/data interface, a pure Python model, random gaps between sends, and an in-order checker that logs every mismatch.

</details>

## Random tests find what you did not imagine

A **directed test** checks one case you thought of. A **constrained-random** test draws inputs at random within legal rules; its **seed** makes the run repeatable. **Coverage** counts which situations happened: random tests fill most of it fast, and directed tests fill the last holes.

```figure
id: coverage-fill-map
kind: interactive
what: A 16 × 16 grid of coverage bins, one per pair of leftover rows (M mod 16) and leftover columns (N mod 16) of a layer, for a 16 × 16 array. Buttons run 1, 100 or 1,000 constrained-random tests (M and N each from 1 to 64) and colour the bins they hit; clicking an empty bin runs a directed test that fills it. A plot beside the grid shows bins hit against tests run, with the dashed average curve for random tests and a line at about 1,568 tests, the average needed to hit all 256. Read-outs give tests run, bins hit, holes left and the seed; Replay seed reruns the same tests.
teaches: Random tests cover most bins quickly and the last few slowly; a seed makes a run reproducible; directed tests close the holes random testing keeps missing.
```

<details class="more"><summary>More detail: how long random testing takes, and regressions</summary>

If there are B equally likely bins and each test hits one at random, the expected number of tests to see all of them is B × H<sub>B</sub>, where H<sub>B</sub> = 1 + 1/2 + … + 1/B (the coupon collector result).

- Leftover rows alone: B = 16, so 16 × 3.38 ≈ 54 tests.
- Rows and columns: B = 256, H<sub>256</sub> = 6.12, so about 1,568 tests.
- Add the leftover of the third dimension K: B = 4,096, H<sub>4096</sub> = 8.90, so about 36,400 tests.

Real bins are rarely equally likely. A bin with a 1-in-1,000 chance per test is hit within 1,000 tests only 1 − 0.999<sup>1000</sup> = 63.2 % of the time, within 2,000 tests 86.5 %, and within 5,000 tests 99.3 %. Rare cases need a push: a constraint that favours them, or a directed test. This loop (run many seeds, merge coverage, find holes, steer toward them) is called **coverage-driven verification**.

A **regression** is the whole suite run nightly and on every change, over many seeds. A good one records the seed of every run, merges coverage across runs, groups failures by error message so one cause is not filed fifty times, and links each bug to the test and seed that found it. Verilator's `verilator_coverage` merges coverage files, and its `--rank` option lists how much each test adds; rank 0 means a test is not needed to reach the covered points.

</details>

## Coverage says what ran, not what was right

**Code coverage** is counted automatically: which lines and branches of the RTL ran. **Functional coverage** is written from the plan: which situations occurred. Neither checks a result. That is the scoreboard's job.

```figure
id: coverage-report-annotated
kind: interactive
what: A FIFO's write and read logic in Verilator's annotated coverage format, each line prefixed by a marker and a six-digit count. The write and read lines start with a space (covered); the underflow check starts with ~ (one side hit only 3 times); the overflow line starts with % and 000000. Clicking a line opens its points (+ above the minimum of 10, − below). Below, a functional coverage table crosses write, read, and write + read with FIFO fill levels empty, 1 to 3, 4 to 7 and full; three cells are 0. Clicking a line or cell explains it. Read-outs: 8 of 12 code points (67 %), 9 of 12 functional bins (75 %).
teaches: How to read a coverage report, and that code coverage finds code that never ran while functional coverage finds planned situations that never happened, even where every line ran.
```

<details class="more"><summary>More detail: the kinds of coverage, and reading a report in order</summary>

Verilator, the open-source simulator, documents four kinds of code coverage: **line** (each block of code), **branch** (each side of each `if` and `case`), **toggle** (each bit went both 0 → 1 and 1 → 0) and **FSM** (states and transitions of state machines it recognises).

Functional coverage uses two SystemVerilog constructs. A `covergroup` samples values at an event and counts them in **bins** (ranges of values), with **cross** coverage counting combinations, as in the table. A `cover property` counts whether a sequence of events, such as a stall followed by a transfer, occurred. Verilator's manual says it partially supports assertions, `covergroup`, bins and cross coverage.

The markers in an annotated report (`verilator_coverage --annotate`): a space means every point on the line reached the minimum; `%` means all fell below it; `~` means some did and some did not. With `--annotate-points`, each point is listed with `+` (at or above) or `−` (below). The minimum defaults to 10 hits (`--annotate-min`), and only files with low coverage are written unless `--annotate-all` is given.

Read a report in this order:

1. The summary (`verilator_coverage --report summary`), then the files with low coverage.
2. Each `%` line: dead code (remove it, or exclude it with a written reason), impossible by design, or a missing test?
3. Each `~` line: a condition that almost always came out one way. Often the most useful find.
4. Empty functional bins and crosses: planned situations no test produced.
5. Not the percentage alone: a covered line may never have had its result checked.

</details>

## UVM packs the testbench into standard parts

The **Universal Verification Methodology (UVM)** is a SystemVerilog class library from Accellera, standardised as IEEE 1800.2. It puts the same parts in fixed boxes: an **agent** per interface (sequencer, driver, monitor), a scoreboard and coverage, inside an **environment** that a **test** builds and configures.

```figure
id: uvm-testbench-structure
kind: interactive
what: Nested boxes after the Accellera UVM 1.2 User's Guide. A top-level testbench module holds the DUT and a test. The test holds sequences (dashed: objects, not components) and an environment. The environment holds an input agent (sequencer, driver, monitor) and an output agent, a scoreboard (reference model plus compare) and a coverage collector. Drivers and monitors connect to the DUT through an interface bus; dashed blue analysis ports carry monitor transactions to the scoreboard and coverage. Each agent has an active / passive switch; passive greys out its sequencer and driver. Clicking any box shows the guide's definition in plain words.
teaches: UVM's parts and how they nest, that they match the plain testbench's parts, and that a passive agent only watches an interface something else drives.
```

<details class="more"><summary>More detail: sequences, phases, the factory, and the cost</summary>

These definitions follow section 1.1 of Accellera's UVM 1.2 User's Guide. The reference implementation is public as the `uvm-core` repository, and Accellera's download page lists releases for the 2017 and 2020 editions of IEEE 1800.2.

- **Sequence items and sequences.** A sequence item is one transaction. A sequence is an object that generates a stream of them, directed or randomised under constraints. Tests differ mainly in which sequences they start.
- **Sequencer.** An arbiter that controls the flow of sequence items from one or more sequences to the driver.
- **Agent.** Active, it drives; passive, it only monitors. A passive agent lets a block's testbench be reused at chip level, where another block drives the interface.
- **Scoreboard.** Receives transactions from the monitors' analysis ports, runs the inputs through a reference model (the guide also calls it the predictor), and compares.
- **Phases.** Components are built, connected and run in a fixed order: `build` (top-down, so parents exist before children), `connect`, `end_of_elaboration`, `start_of_simulation`, then `run` (the only phase that takes simulation time), then `extract`, `check`, `report` and `final`. Components "raise an objection" to keep the run phase going until they finish.
- **Factory.** Objects are created through a registry instead of directly, so a test can swap one class for another (an error-injecting driver for the normal one) without editing the environment.
- **Configuration database.** Passes settings, such as which interface to drive, down the hierarchy.

The cost is a lot of boilerplate, a steep learning curve, and a simulator with full SystemVerilog class support. The benefit is that engineers moving between projects find the same structure. You do not need UVM for a small block, but most large chip teams use it, so you need to read it.

</details>

## Assertions catch a bug where it happens

An **assertion** is a rule about the design that the simulator checks at every clock edge. **SystemVerilog Assertions (SVA)** can describe rules over time, such as the valid/ready rule: an offer that was not taken must stay, with the same data.

```figure
id: assertion-failure-waveform
kind: interactive
what: An editable waveform over eight clock edges with rows clk, out_valid, out_ready and out_data (D0, D1, D2) and an assertion row for a_hold (out_valid && !out_ready |=> out_valid && $stable(out_data)). At first out_valid offers D0 at edges 2 and 3 with out_ready low, then drops at edge 4: a red cross marks a_hold failing at edge 4, and a dashed ring marks edge 3, where the waiting offer began. Clicking cells flips out_valid or out_ready or changes the data; the assertion row updates with ticks, crosses or dots (nothing to check), and a panel gives the verdict and how often the cover property c_stall (a stall, then a transfer) was hit.
teaches: An assertion is checked at every edge and fails at the exact cycle the rule breaks, so the cause is found one edge earlier instead of many cycles later at the scoreboard.
```

<details class="more"><summary>More detail: the assertion in code, and reading a failing trace</summary>

SystemVerilog has **immediate assertions** (`assert (expr)`, checked when the statement runs) and **concurrent assertions** (`assert property`, checked over clock cycles). This fragment goes inside the pipeline stage module; Verilator accepts it, while Icarus Verilog and Yosys's built-in reader do not parse concurrent assertions.

```systemverilog
// Concurrent assertion: an offered transfer is not withdrawn or changed
a_hold: assert property (@(posedge clk) disable iff (!rst_n)
  out_valid && !out_ready |=> out_valid && $stable(out_data));

// Cover property: did we ever see a stalled transfer and then completion?
c_stall: cover property (@(posedge clk) disable iff (!rst_n)
  out_valid && !out_ready ##1 out_valid && out_ready);
```

`|=>` means "if the left side holds at this edge, the right side must hold at the next". `$stable(out_data)` is true when `out_data` equals its value at the previous edge. `disable iff (!rst_n)` switches the check off during reset. The rule itself comes from the AMBA AXI specification: once VALID is asserted it must stay asserted until the handshake, with the data stable.

The designer adds assertions inside blocks (a FIFO is never written when full); verification engineers add them on interfaces (protocol checks). They work in simulation and in formal tools.

**Reading a failing assertion.** The tool gives the assertion's name, the time and a waveform.

1. Read the name and the property: which rule broke?
2. Go to the failing edge. The cause is earlier.
3. Walk back along the signals in the property to the first cycle where something unexpected happened.
4. Decide who is wrong: the design, the property, or an assumption about the inputs.

</details>

## Formal verification checks every input

**Formal verification** uses a solver instead of test inputs. A **bounded model check** considers every input sequence up to a chosen number of cycles. If the rule can break, it returns a **counterexample**: the shortest waveform that breaks it.

```figure
id: formal-counterexample-trace
kind: interactive
what: A cycle axis from 1 to 10 with a draggable depth handle, above rows rst_n, in_valid, in_data, out_ready, out_valid and out_data, for the one-entry pipeline stage and its rule a_hold. A switch selects the buggy design (in_ready = 1, always accepts) or the fixed one (in_ready = !out_valid || out_ready). For the buggy design at depths 1 to 3 the checked region says all input sequences pass (8 to the power depth − 2); at depth 4 the counterexample appears: reset, in_valid with value 1, then out_ready low while value 2 arrives, and out_data changes to 2 at cycle 4, where a_hold fails. For the fixed design, depth 5 turns the result into a proof: no new state is reachable (5 states).
teaches: A bounded check covers every input up to its depth, proves nothing beyond it, and returns the shortest counterexample; when no new state can be reached it becomes a proof for all depths.
```

<details class="more"><summary>More detail: proving the stage, equivalence checking, and the limits</summary>

The open-source formal tool **SymbiYosys (SBY)**, built on Yosys, has these modes:

| Mode | What it does |
|---|---|
| `bmc` | Bounded model check: looks for inputs, up to a chosen depth, that make an `assert` false |
| `prove` | Tries to prove the assertion for all time (by induction); can return UNKNOWN |
| `cover` | Finds the shortest traces that reach each `cover` statement |
| `live` | Checks that something eventually happens |

Properties are written as `assume` (a rule the inputs follow), `assert` (what must hold) and `cover` (a situation that must be reachable). SBY's open front end reads immediate assertions with `$past` and `$stable`; full SVA needs a commercial front end. Here is the stage with its check:

```systemverilog
// A one-entry pipeline stage with valid/ready handshakes on both sides.
module pipe_stage (
  input  logic       clk,
  input  logic       rst_n,
  input  logic       in_valid,
  output logic       in_ready,
  input  logic [7:0] in_data,
  output logic       out_valid,
  input  logic       out_ready,
  output logic [7:0] out_data
);
  // Room for a new item when empty, or when the held item leaves this cycle.
  assign in_ready = !out_valid || out_ready;

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      out_valid <= 1'b0;
      out_data  <= 8'd0;
    end else if (in_ready) begin
      out_valid <= in_valid;
      if (in_valid) out_data <= in_data;
    end
  end

`ifdef FORMAL
  logic past_valid = 1'b0;
  always_ff @(posedge clk) past_valid <= 1'b1;

  always_comb if (!past_valid) assume (!rst_n);   // start in reset
  always_comb if (past_valid)  assume (rst_n);    // then leave it released

  always_ff @(posedge clk)
    if (past_valid && $past(out_valid && !out_ready)) begin
      assert (out_valid);          // the offer was not withdrawn
      assert ($stable(out_data));  // and its data did not change
    end

  always_ff @(posedge clk) cover (past_valid && out_valid && out_ready);
`endif
endmodule
```

with an SBY task file:

```text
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

The `cover` task shows a completed transfer is reachable, so the assumptions did not make the proof empty. For this chapter, Yosys's built-in solver proved the assertions by induction, and with `in_ready` tied to 1 it found the 4-cycle counterexample in the drawing.

**Equivalence checking** proves two descriptions behave the same: RTL against the synthesised netlist, or a netlist before and after a small change. It checks that a transformation kept the function, not that the design meets its specification. EQY is the open-source equivalence checker on Yosys; the LibreLane flow has an optional, experimental RTL-versus-netlist step that uses it.

**Limits.** The solver's work grows quickly with design size, so formal is strong on control logic (arbiters, FIFOs, handshakes) and weak on a wide multiplier array. A bounded check proves nothing past its depth. A property holds only under its assumptions: too strong, and the proof is empty. It checks only the properties you wrote.

**Other levels.** Each finds bugs the others miss:

| Level | What runs | What it finds |
|---|---|---|
| RTL simulation | The RTL in a simulator | Functional bugs, with full visibility |
| Gate-level simulation | The synthesised netlist | Reset and X problems, RTL-to-gates differences |
| Emulation | The design on dedicated emulation hardware | System behaviour, running real software |
| FPGA prototype | The design on FPGAs | The same, faster and cheaper, after changes for FPGAs |

**Open-source tools** (checked November 2026): Verilator (lint, and a compiler to a fast C++ model; mostly two-state), Icarus Verilog (event-driven simulator), cocotb (Python testbenches; supports Icarus 11.0 and newer and Verilator 5.036 and newer), SBY (formal), EQY (equivalence), GTKWave and Surfer (waveform viewers).

</details>

## Common mistakes

- **Trusting the pass rate.** Passing tests with low coverage looked at little.
- **Coverage without checks.** Reaching a situation is not checking its result.
- **A model copied from the RTL.** It repeats the RTL's bugs. Write it from the specification.
- **A model that is only close.** It fails on ties, or hides one-bit errors behind a tolerance. Match the hardware's integer maths exactly.
- **No seed recorded.** A failure you cannot replay is one you cannot fix.
- **Trusting a short bounded check.** It proves nothing past its depth.

## Check yourself

<details><summary>1. A suite of 500 passing random tests reports 100 % line coverage and 62 % of the functional coverage bins. What do you conclude, and what do you do next?</summary>

Every line ran, but 38 % of the situations in the plan never happened, so the design is not verified for them. Look at the empty bins: some may be impossible (check the constraints and the specification), and some are rare (steer the random tests toward them, or write directed tests). Line coverage says nothing about them, because one line can run under many conditions.
</details>

<details><summary>2. Why can you not simply simulate every input of a 32-bit adder, and what do teams do instead?</summary>

Its two inputs are 64 bits, so there are 2<sup>64</sup> ≈ 1.8 × 10<sup>19</sup> cases. Even at a billion a second that is about 585 years. Teams choose what to check: a plan, directed tests for corners, constrained-random tests measured by coverage, assertions, and formal checks for control logic.
</details>

<details><summary>3. The scoreboard reports mismatches only for inputs that sit exactly halfway, such as acc = 2 and −6. The reference model uses Python's round(). Is the DUT wrong?</summary>

Probably not. Python rounds halves to even, while the hardware's (acc + 2) >> 2 rounds them up, so the two disagree on half of the ties. Fix the model to use the hardware's exact integer maths; then any mismatch means a real bug.
</details>

<details><summary>4. Why does a UVM agent have a passive mode, and when would you use it?</summary>

A passive agent keeps only its monitor, so it watches an interface without driving it. Use it where something else drives the interface, such as a link between two blocks in a full-chip testbench. Its monitor still feeds the scoreboard and coverage.
</details>

<details><summary>5. A bounded model check to depth 20 passes. What does that prove, and what does it not?</summary>

No input sequence of up to 20 cycles breaks the property: all of them, not a sample. It says nothing about cycle 21 or later. To cover every depth you need an unbounded proof, such as induction, or a check that no new state can be reached.
</details>

<details><summary>Challenge (uses More detail): 6. A situation has a 1-in-500 chance per random test. About how many tests give a 95 % chance of hitting it?</summary>

The chance of missing it in n tests is (1 − 1/500)<sup>n</sup>. Setting that to 0.05 gives n = ln(0.05) / ln(0.998) ≈ 1,496 tests, about three times the average wait of 500. A regression of 1,000 tests hits it only 1 − 0.998<sup>1000</sup> = 86.5 % of the time.
</details>

<details><summary>Challenge (uses More detail): 7. A formal prove run on a FIFO passes in a second, but the design was given assume(!write_enable). Why might the result be worthless, and how do you check?</summary>

With writes forbidden, the FIFO never fills, so a property about overflow holds trivially: the proof is empty. Add `cover` statements for the interesting situations (the FIFO becomes full; a write is attempted while full) and run cover mode. If they cannot be reached, the assumption is too strong. Narrow it, and check it as an assertion on whatever drives the FIFO.
</details>

<details><summary>Challenge (uses More detail): 8. An INT8 matrix multiply with a reduction length of 200,000 is accumulated in 32 bits. Can it overflow, and what should the plan say?</summary>

Yes. The worst product is (−128) × (−128) = 16,384, and 2<sup>31</sup> − 1 = 2,147,483,647 allows only 131,071 of them. 200,000 × 16,384 = 3,276,800,000 exceeds the limit. The plan must state the behaviour (saturate, wrap, or forbid), include a directed test with all operands at −128, and use a model that reproduces that behaviour exactly.
</details>

<details><summary>Challenge (uses More detail): 9. The hardware divides by 8 with (acc + 4) >> 3, and the model uses Python's round(acc / 8). For which acc from 0 to 20 do they disagree?</summary>

Ties occur when acc leaves remainder 4 after dividing by 8: acc = 4, 12, 20. The hardware rounds halves up (1, 2, 3); Python rounds them to even (0, 2, 2). They disagree at 4 and 20 and agree at 12. All other values are not ties and agree.
</details>

## Go deeper

**Write a cocotb test.** Install cocotb with Icarus Verilog or Verilator, follow the First Steps tutorial, then adapt the test above to your own MAC, adding the directed extremes.

**Run a formal proof.** Install the OSS CAD Suite (SBY, Yosys and solvers), run the FIFO example from the SBY getting-started guide, and read its counterexample.

**Read the sources.** Accellera's UVM 1.2 User's Guide, section 1.1, describes every UVM part in two pages. The 2024 Wilson Research Group report shows the industry's numbers. *Writing Testbenches Using SystemVerilog* by Janick Bergeron covers constrained-random verification and coverage in depth.
