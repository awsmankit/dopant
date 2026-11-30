---
title: RTL design that synthesizes well
summary: How to write Verilog and SystemVerilog whose hardware you can predict - no accidental latches, registers that do not depend on line order, state machines, parameters, pipelines, resets and clock crossings - checked against what Yosys really builds.
level: advanced
minutes: 30
format: lessons
prerequisites: [chip-design-flow-overview, verilog-systemverilog-basics]
needs:
  - always_comb, always_ff, blocking and nonblocking assignment | verilog-systemverilog-basics
  - a missing else builds a latch | verilog-systemverilog-basics
  - state machines and one-hot state codes | state-machines-counters
  - pipelining a long path, and clock-to-Q and setup time | clocks-and-timing
  - metastability and the two-flip-flop synchroniser | latches-flip-flops
  - clock domains, Gray code and the asynchronous FIFO | clocks-and-timing
reviewed: 2026-11-30
sources:
  - Verilator documentation, "Errors and Warnings" (LATCH, CASEINCOMPLETE, COMBDLY, BLKSEQ, WIDTH, SYNCASYNCNET, MULTIDRIVEN) | https://verilator.org/guide/latest/warnings.html
  - Arm, AMBA AXI Protocol Specification (ARM IHI 0022, Issue L, 2025), section A2.3 Valid-Ready transport | https://documentation-service.arm.com/static/68b03beb01ae952d9559f9eb
  - Cummings, Mills and Golson, Asynchronous and Synchronous Reset Design Techniques - Part Deux (SNUG Boston 2003) | https://lcdm-eng.com/papers/snug03_reset_part_deux.pdf
  - Cummings, Simulation and Synthesis Techniques for Asynchronous FIFO Design (SNUG San Jose 2002) | https://userpages.cs.umbc.edu/tinoosh/cmpe316/tutorials/FIFO.pdf
  - Turpin (ARM), The Dangers of Living with an X (SNUG Boston 2003) | https://documentation-service.arm.com/static/5ed106a8ca06a95ce53f8966?token=
  - ZipCPU, Building a skid buffer for AXI processing | https://zipcpu.com/blog/2019/05/22/skidbuffer.html
  - Yosys documentation, the proc pass (processes to registers, latches and multiplexers) | https://yosyshq.readthedocs.io/projects/yosys/en/latest/using_yosys/synthesis/proc.html
  - Verible, SystemVerilog style linter and formatter (CHIPS Alliance) | https://github.com/chipsalliance/verible
  - SkyWater SKY130 high-density library, cell sky130_fd_sc_hd__dlclkp (clock gate) | https://skywater-pdk.readthedocs.io/en/main/contents/libraries/sky130_fd_sc_hd/cells/dlclkp/README.html
  - XLS, Accelerated HW Synthesis (Google) | https://github.com/google/xls
  - Chisel, hardware construction language (CHIPS Alliance) | https://github.com/chipsalliance/chisel
---

## Why this matters

A synthesis tool reads your RTL (register-transfer level code: registers and the logic between them) and builds the circuit it believes you described. Write it the way the tool reads it and you get exactly the registers and gates you planned. In an AI chip one small module is copied thousands of times, so one careless line is too.

## What you will be able to do

- Write logic and registers that synthesise to what you meant, with no accidental latches.
- Code state machines, resets and parameterised blocks the way tools expect.
- Pipeline a datapath and pass a value safely between two clocks.

## Every output needs a value on every path

A `case` in `always_comb` that skips a value leaves the output unset there, so it must remember its old value: a **latch**. Yosys (the open-source synthesis tool) refuses to build one from `always_comb`; from `always @*` it quietly adds one latch per bit.

```figure
id: case-latch-cells
kind: interactive
what: An always_comb block with a case on sel that sets y to a, b or c for 00, 01 and 10. Two code parts are buttons. The default arm can be taken out or put back, and the first line switches between always_comb and always @*. Beside the code, the hardware for the current version - a four-input multiplexer whose fourth input is 0, or a three-input multiplexer feeding a latch that is open unless sel is 11 - with a clickable sel input (a = 5, b = 9, c = 12) and a strip of the last eight sel values with y. A panel quotes what Yosys printed for that exact code - 43 cells and no latch; a latch warning and 52 cells including 8 latches; or an error that stops synthesis.
teaches: An output left unset on one path of a combinational block becomes a latch, one per bit; a default arm prevents it, and always_comb turns the mistake into an error instead of silent hardware.
```

<details class="more"><summary>More detail: three kinds of block, the exact tool messages, and reading a lint report</summary>

Synthesis recognises a small set of coding patterns. A process (an `always` block) is one of three things:

- **Combinational logic**, outputs depend only on current inputs: `always_comb`, with blocking `=`.
- **Flip-flops**, outputs change only at a clock edge: `always_ff @(posedge clk)`, with nonblocking `<=`.
- **A latch**, on purpose: `always_latch`. Chips do contain latches, but from deliberate design and library cells, not a forgotten branch.

Yosys's `proc` pass turns processes into exactly these: registers, latches and multiplexer networks (its sub-passes include `proc_dff`, `proc_arst` and `proc_dlatch`).

The fixed multiplexer from the drawing:

```systemverilog
module mux3 (
  input  logic [1:0] sel,
  input  logic [7:0] a, b, c,
  output logic [7:0] y
);
  always_comb begin
    case (sel)
      2'b00:   y = a;
      2'b01:   y = b;
      2'b10:   y = c;
      default: y = '0;     // sel = 2'b11: without this line, y would have to remember
    endcase
  end
endmodule
```

What Yosys 0.71 printed (`read_verilog -sv; synth -top mux3; stat`, generic gates, no cell library):

| Code | Yosys result |
|---|---|
| With the `default` arm | 43 cells: 32 `$_NAND_`, 8 `$_AND_`, 2 `$_ANDNOT_`, 1 `$_NOR_`. No latch. |
| No `default`, `always @*` | ``Warning: Latch inferred for signal `\mux3.\y' from process ...``, then 52 cells including 8 `$_DLATCH_N_`: one latch per bit of `y`, open while its enable is low |
| No `default`, `always_comb` | ``ERROR: Latch inferred for signal `\mux3.\y' from always_comb process ...``, and synthesis stops |

Giving every combinational output a value first (`y = '0;` at the top of the block) prevents the latch just as well, but Verilator still reports the `case` itself as incomplete.

**Lint.** A **lint** tool checks code against structural and style rules without simulating it. Verilator's lint mode and Verible (a SystemVerilog linter and formatter from CHIPS Alliance) are free; teams also use commercial lint and CDC tools. Verilator 5.054 on the version without a default printed two warnings: `%Warning-CASEINCOMPLETE: Case values incompletely covered (example pattern 0x3)` and `%Warning-LATCH: Latch inferred for signal 'y' (not all control paths of combinational always assign a value)`. Each message starts with a percent sign, the severity and a code, so read the code first. Work through a report in this order:

1. **Errors.** Anything after one may be a consequence.
2. **Codes that change hardware:** LATCH, MULTIDRIVEN (two blocks drive one signal), COMBDLY (a delayed assignment in combinational logic), SYNCASYNCNET (one net used as both a synchronous and an asynchronous reset), and the WIDTH family when a truncation drops significant bits.
3. **Style codes:** naming, unused signals, BLKSEQ (blocking `=` in a clocked block). They hide real problems in noise.
4. **Waivers.** Verilator can switch a warning off globally, around one line with a `lint_off` comment, or from a control file. Every waiver needs a written reason.

Treat lint as a gate, like a compiler: clean, or waived with a reason.

</details>

## Clocked blocks use nonblocking assignment

With `<=`, every register loads the value from before the clock edge, so line order does not matter. With `=`, each line sees the lines above it already changed, so reordering the lines changes the hardware: Yosys built one, two or three flip-flops from the same three lines.

```figure
id: shift-register-assignments
kind: interactive
what: A clocked block with three lines, q1 from d, q2 from q1 and q3 from q2. The lines can be dragged (or moved with the arrow keys) into any of the six orders, and clicking an operator switches all three between <= and =. Beside it the flip-flops Yosys kept, drawn as a chain from d with each box labelled by the registers it drives, and the flip-flop count Yosys printed for that exact code. Below, the values of q1, q2 and q3 after each of five clock edges for the input 1, 0, 1, 1, 0.
teaches: Nonblocking assignment gives a three-flip-flop shift register in any line order; blocking assignment makes the hardware depend on the order, from one flip-flop up to three.
```

<details class="more"><summary>More detail: the rule, and code that simulates but does not synthesise</summary>

```systemverilog
module shift3 (
  input  logic clk, d,
  output logic q1, q2, q3
);
  always_ff @(posedge clk) begin
    q1 <= d;
    q2 <= q1;
    q3 <= q2;
  end
endmodule
```

**The rule.** At a clock edge every flip-flop's next value must be computed from the values before the edge. Nonblocking assignments do that in simulation: every right-hand side is read first, and the left-hand sides change afterwards. With blocking assignments the result depends on statement order. Yosys followed the order exactly: for `q1 = d; q2 = q1; q3 = q2;` it kept one `$_DFF_P_` and wired `q2` and `q3` to it; for the reversed order it kept three. Verilator flags `=` in a clocked block as BLKSEQ (a style warning, shown with `-Wall`) and `<=` in combinational logic as COMBDLY.

**Code that simulates but does not become hardware.** A simulator runs everything; synthesis keeps only what describes hardware.

- `#` delays are ignored by synthesis. A design that only works because of a `#1` will not work in silicon.
- `$display`, `$finish` and file reads belong in testbenches.
- `initial` blocks are not a reset in an ASIC (an application-specific chip). FPGA tools can use them to set starting values, but an ASIC flip-flop powers up as 0 or 1 at random.
- An old Verilog-95 sensitivity list that misses a signal: the simulator does not re-run the block, synthesis ignores the list. `always_comb` and `always @*` remove the problem.

**X-optimism.** A simulator has a value X (unknown); real wires are always 0 or 1. Turpin's paper (ARM, 2003) shows that `if` treats an X condition as false and takes the `else` branch, hiding the unknown. That is **X-optimism**: a simulation passes because an X became a plausible value, while the real chip may take the other branch. The opposite, **X-pessimism**, makes `a & ~a` read as X though real hardware gives 0. Do not let control logic depend on a register that was never reset, and run gate-level simulation and equivalence checking, which find differences that RTL simulation hides.

</details>

## Name the states; the tool picks the bits

Write a state machine as two blocks: a state register (`always_ff`) and the next-state logic (`always_comb`, with defaults first). Name the states with an `enum` (a list of named values). Yosys recognised this controller and re-coded its 2-bit state as four one-hot flip-flops by itself.

```figure
id: fsm-encoding-cells
kind: interactive
what: A four-state controller for one tile of work, IDLE, LOAD, RUN and STORE, drawn as a ring of states with arrows labelled start, loaded, last and always. The learner clicks the three input switches and the clock button to move the highlighted state, and sees load_en, run_en and store_en light up. Below, the state register shows the current state's bits; clicking it switches between the 2-bit binary code as written and the one-hot code Yosys chose. A panel gives Yosys's count for each - 2 flip-flops and 9 gates, or 4 flip-flops and 11 gates - and notes that in one-hot load_en and run_en are flip-flop outputs.
teaches: Code a state machine with named states and two blocks; the synthesis tool may choose a different state encoding, trading flip-flops for simpler output logic.
```

<details class="more"><summary>More detail: the controller's code, and what Yosys printed</summary>

```systemverilog
module tile_ctrl (
  input  logic clk, rst_n,
  input  logic start,      // begin a tile
  input  logic loaded,     // operands are in the buffer
  input  logic last,       // final multiply-accumulate step
  output logic load_en, run_en, store_en
);
  typedef enum logic [1:0] {IDLE, LOAD, RUN, STORE} state_t;
  state_t state, next;

  // Block 1: the state register (flip-flops, nonblocking).
  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n) state <= IDLE;
    else        state <= next;

  // Block 2: next state and outputs (plain logic, blocking, defaults first).
  always_comb begin
    next     = state;
    load_en  = 1'b0;
    run_en   = 1'b0;
    store_en = 1'b0;
    unique case (state)
      IDLE:  if (start)  next = LOAD;
      LOAD:  begin load_en = 1'b1;  if (loaded) next = RUN; end
      RUN:   begin run_en = 1'b1;   if (last)   next = STORE; end
      STORE: begin store_en = 1'b1; next = IDLE; end
    endcase
  end
endmodule
```

The defaults at the top of the `always_comb` block mean every path sets every output: no latch. `unique case` tells tools that exactly one arm matches, and simulators check it at run time.

Yosys's `synth` ran its FSM passes on this module and printed `Found FSM state register tile_ctrl.state.`, then ``mapping auto encoding to `one-hot` for this FSM.`` and `Number of state bits: 4`. The result was 15 cells: 4 flip-flops (three reset to 0, the IDLE bit reset to 1) and 11 gates. With the attribute `(* fsm_encoding = "binary" *)` on `state` it kept 2 state bits: 11 cells, 2 flip-flops and 9 gates. For a machine this small the binary version is smaller; one-hot's gain is that `load_en` and `run_en` are flip-flop outputs, with no decoding logic in front of them. Other tools have their own settings for this, so check your synthesis log for what it did.

</details>

## One parameter, many sizes

A **parameter** is a constant a module is built with, such as a width. A **generate** loop, a `for` loop that runs when the design is built, stamps out copies. Drag LANES: a 64-term dot product uses 1 multiplier for 64 cycles, or 64 multipliers for one.

```figure
id: dot-product-lanes
kind: interactive
what: A stack of multiply-accumulate lanes for a 64-term dot product, with an orange handle on the edge of the stack that drags LANES through 1, 2, 4, 8, 16, 32 and 64 (or arrow keys). The lanes are drawn as boxes, each a multiplier and a 26-bit accumulator, with a box adding the lanes' sums at the end. Beside them, bars for the cycles per dot product (64 divided by LANES) and for the cells Yosys built at that size (820 for one lane to 60,269 for 64), with the flip-flop count (26 per lane) and the cells times cycles.
teaches: One parameterised source describes every point from a shared multiplier to a fully unrolled one; area grows with LANES, time shrinks by the same factor, and the area-time product stays roughly constant.
```

<details class="more"><summary>More detail: the generate loop, accumulator widths, and RTL for an accelerator</summary>

```systemverilog
module dot_lanes #(
  parameter int LANES = 8,    // multipliers built side by side
  parameter int W     = 8,    // operand width
  parameter int ACCW  = 26    // accumulator width
) (
  input  logic                    clk, clear, en,
  input  logic [LANES*W-1:0]      a, b,     // LANES operands, packed side by side
  output logic signed [ACCW-1:0]  sum
);
  logic [LANES*ACCW-1:0] part;              // one running sum per lane

  for (genvar i = 0; i < LANES; i++) begin : g_lane
    logic signed [W-1:0]    ai, bi;
    logic signed [ACCW-1:0] acc;
    assign ai = a[i*W +: W];
    assign bi = b[i*W +: W];
    always_ff @(posedge clk)
      if (clear)   acc <= '0;
      else if (en) acc <= acc + ai * bi;
    assign part[i*ACCW +: ACCW] = acc;
  end

  always_comb begin                          // add the lanes' sums at the end
    sum = '0;
    for (int i = 0; i < LANES; i++) sum = sum + $signed(part[i*ACCW +: ACCW]);
  end
endmodule
```

Use `localparam` for values derived from parameters and `$clog2` for address widths, and keep every width, depth and latency as a named parameter so a change happens in one place.

**What Yosys built** (`chparam -set LANES n`, then `synth`; generic gates):

| LANES | Cycles per 64-term dot product | Flip-flops | Cells |
|---|---|---|---|
| 1 | 64 | 26 | 820 |
| 2 | 32 | 52 | 1,775 |
| 4 | 16 | 104 | 3,657 |
| 8 | 8 | 208 | 7,450 |
| 16 | 4 | 416 | 14,994 |
| 32 | 2 | 832 | 30,086 |
| 64 | 1 | 1,664 | 60,269 |

Area grows with the number of multipliers and throughput by the same factor, so cells × cycles stays between about 52,000 and 60,000. What changes is everything around the multipliers: sharing needs control and storage for partial results; unrolling needs all 64 operand pairs to arrive every cycle, plus the adder tree. The architecture picks the point; the RTL expresses it with one parameter.

**How wide must the accumulator be?** Signed 8-bit by signed 8-bit: the largest product is (−128) × (−128) = 16,384 = 2<sup>14</sup>, which needs 16 signed bits (an a-bit by b-bit product needs a + b bits). A sum of 1,024 = 2<sup>10</sup> such products reaches 2<sup>24</sup>, and 25 signed bits stop at 2<sup>24</sup> − 1, so it needs **26 bits**: a + b + ⌈log<sub>2</sub> N⌉ = 8 + 8 + 10. A 64-input adder tree has 6 levels and 63 adders, from 17 bits wide at the first level to 22 at the last (64 products reach 2<sup>20</sup>).

```systemverilog
module mac #(parameter int AW = 8, BW = 8, ACCW = 26) (
  input  logic                    clk, rst_n,
  input  logic                    clear,   // start a new sum with this product
  input  logic                    en,
  input  logic signed [AW-1:0]    a,
  input  logic signed [BW-1:0]    b,
  output logic signed [ACCW-1:0]  acc
);
  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n)     acc <= '0;
    else if (clear) acc <= a * b;
    else if (en)    acc <= acc + a * b;
endmodule
```

The product is computed at the width of the whole assignment (26 bits) and is right only because both operands are `signed`; if either were unsigned the whole expression would be unsigned and the product zero-extended. A longer sum silently wraps unless you add a bit per doubling or saturate. Where to **round and saturate** (usually once, when the accumulator is narrowed for the next layer) is a design decision; with fixed point, track where the binary point is in each signal.

**RTL for an accelerator.** Typical organisation (real chips differ): a **processing element** is a MAC, registers for operands that stay put, and registers that pass operands to neighbours. **Buffers** are on-chip SRAM wrapped with a valid/ready interface; in an ASIC the SRAM is a hard macro from a memory compiler, and the RTL instantiates a wrapper with the same ports as its simulation model. A **DMA engine** (direct memory access: moves data without the processor) is nested address counters, a request queue and a data FIFO. **Control** is small state machines and configuration registers.

**Low-power RTL.** Dynamic power is α × C × V² × f, and the RTL lever is α, how often signals switch. A register with an enable (`if (en) q <= d;`) lets synthesis use a library **clock-gate** cell, which stops the clock to idle registers; the SKY130 library's `sky130_fd_sc_hd__dlclkp` has GATE, CLK and GCLK pins. Never gate a clock with a plain AND gate in RTL: an enable that changes while the clock is high makes a glitch, which is why the cell holds the enable in a latch. **Operand isolation** holds an idle multiplier's inputs still so it does not toggle.

**High-level synthesis.** HLS tools generate RTL from a higher-level description: AMD's Vitis HLS from C/C++, Google's XLS (its README calls it experimental, not an officially supported product), and Chisel, a hardware language in Scala whose generators emit Verilog. They speed up exploring widths and parallelism but give less control of the exact structure; a common split is generators for exploration and hand-written RTL where timing and protocol must be exact.

</details>

## Pipeline the datapath, not the loop

A register partway along a long path lets the clock run faster. In a multiply-accumulate unit you may put it anywhere in the multiplier, but not inside the accumulate loop `acc <= acc + a * b`: there it changes what the circuit computes.

```figure
id: pipeline-balance
kind: interactive
what: A multiply-accumulate datapath, input registers then a 1.80 ns multiplier then a 0.90 ns adder into the accumulator register, with the accumulator fed back into the adder. An orange pipeline register is dragged from a spare slot onto the datapath (or moved with the arrow keys). Below, timing bars for each stage - clock-to-Q 0.30 ns, logic, setup 0.10 ns - with the slower stage outlined and the clock period and frequency read out - 3.10 ns and 323 MHz with no register, 2.20 ns and 455 MHz after the multiplier. A matching register appears on the valid wire. Dropped inside the adder, the loop turns red and the panel says the accumulator now keeps two separate sums.
teaches: The slowest stage sets the clock period, a register gains most where it balances the stages, every control signal must be delayed with the data, and a register inside a feedback loop changes the function.
```

<details class="more"><summary>More detail: the timing sums, delaying control, and valid/ready handshakes</summary>

**The sums**, with assumed delays for illustration: clock-to-Q 0.30 ns, setup 0.10 ns, multiplier 1.80 ns, adder 0.90 ns.

- No pipeline register: 0.30 + 1.80 + 0.90 + 0.10 = **3.10 ns**, 1000 / 3.10 ≈ 323 MHz.
- Register after the multiplier: stage 1 is 0.30 + 1.80 + 0.10 = 2.20 ns, stage 2 is 0.30 + 0.90 + 0.10 = 1.30 ns. The slower stage sets the period, **2.20 ns**, ≈ 455 MHz: 1.41 times faster, for one cycle of latency and 16 flip-flops for the 8-bit by 8-bit product.
- The gain is below 2 because the stages are unbalanced and each pays 0.40 ns of register overhead. A cut inside the multiplier balances better (if its delay could be split at 1.35 ns, both stages would take 1.75 ns), at the cost of more flip-flops: the half-finished partial products are wider than the product.

**Retiming** moves existing registers across logic to balance stages without changing the function. Some synthesis tools do it automatically, but results depend on the tool, so on a datapath that matters, place registers yourself.

**The loop.** In `acc <= acc + a * b` the new sum depends on the old one in the same cycle. A second register inside the loop makes the accumulator alternate between two separate sums. If the add does not fit in one period, restructure: keep two or more partial accumulators and add them at the end.

**Delay the control with the data.** Every signal that travels with the data, such as its valid bit, needs the same number of registers:

```systemverilog
module delay_line #(parameter int W = 16, parameter int N = 4) (
  input  logic         clk,
  input  logic [W-1:0] din,
  output logic [W-1:0] dout
);
  logic [W-1:0] stage [N];
  always_ff @(posedge clk) begin
    stage[0] <= din;
    for (int i = 1; i < N; i++) stage[i] <= stage[i-1];
  end
  assign dout = stage[N-1];
endmodule
```

**Valid/ready handshakes.** Most on-chip interfaces use two wires of flow control: the sender raises **valid** when it offers data, the receiver raises **ready** when it can take it, and a transfer happens on each clock edge where both are high. The AMBA AXI specification states the rules: "A transmitter is not permitted to wait until READY is asserted before asserting VALID", and "When VALID is asserted, it must remain asserted until the handshake occurs", with the data held stable. A receiver may wait for valid before raising ready. The first rule prevents deadlock; the second makes an offer impossible to withdraw.

```systemverilog
module pipe_stage #(parameter int W = 16) (
  input  logic         clk, rst_n,
  input  logic         in_valid,
  output logic         in_ready,
  input  logic [W-1:0] in_data,
  output logic         out_valid,
  input  logic         out_ready,
  output logic [W-1:0] out_data
);
  assign in_ready = !out_valid || out_ready;   // empty, or being emptied this cycle

  always_ff @(posedge clk or negedge rst_n)
    if (!rst_n)        out_valid <= 1'b0;
    else if (in_ready) out_valid <= in_valid;

  always_ff @(posedge clk)
    if (in_valid && in_ready) out_data <= in_data;   // data is not reset: valid qualifies it
endmodule
```

If `out_valid` is high and `out_ready` low, `in_ready` is low and the stage keeps its offer. Its weakness is that `in_ready` is combinational from `out_ready`, so in a long chain ready ripples back through every stage in one cycle. Registering ready lets the sender send one more item before it sees the stall; a **skid buffer** (described in the ZipCPU article) is a small extra register that catches that item, so nothing is lost.

Other building blocks: a **synchronous FIFO** has read and write pointers one bit wider than the address, so equal pointers mean empty and pointers equal except for the top bit mean full. An **arbiter** chooses among requesters: fixed priority is simple but can starve the lowest, round-robin rotates. A grant given to a sender with valid high must hold until the transfer.

</details>

## Reset: assert at once, release on the clock

A **synchronous reset** acts only at a clock edge; an **asynchronous reset** acts at once. Released just before an edge, an asynchronous reset can make flip-flops leave reset on different edges, or go metastable. A **reset synchroniser**, two flip-flops, releases it in step with the clock.

```figure
id: reset-synchronizer-timing
kind: interactive
what: Waveforms over eight clock edges with the external reset arst_n, which falls between edges and clears everything at once. The learner drags its rising edge. Through the synchroniser, rows ff1 and srst_n - ff1 rises at the first edge after the release and srst_n one edge later; if the release lands in the shaded window around an edge, ff1 shows a metastable stretch that settles to 0 or 1 (click it to choose), and srst_n still rises cleanly, one edge later at most. Clicking the synchroniser in the small schematic above takes it out - then the rows are flip-flop A near the reset pin and flip-flop B at the far end of the wire, and near an edge they leave reset on different edges.
teaches: A reset synchroniser lets reset assert immediately but release only on a clock edge, so every flip-flop in the domain leaves reset on the same edge; without it, flip-flops can disagree.
```

<details class="more"><summary>More detail: the two styles in code, the synchroniser, and practical rules</summary>

```systemverilog
module dff_sync_reset (
  input  logic clk, rst_n, d,
  output logic q
);
  always_ff @(posedge clk)                  // only the clock is in the list
    if (!rst_n) q <= 1'b0;
    else        q <= d;
endmodule

module dff_async_reset (
  input  logic clk, rst_n, d,
  output logic q
);
  always_ff @(posedge clk or negedge rst_n) // reset acts without waiting for a clock edge
    if (!rst_n) q <= 1'b0;
    else        q <= d;
endmodule
```

Yosys built a `$_SDFF_PN0_` (a flip-flop with synchronous, active-low reset to 0) for the first and a `$_DFF_PN0_` (asynchronous reset) for the second.

**The trade-offs**, as summarised by Cummings, Mills and Golson. A synchronous reset is part of the data path logic, so it can add delay into the flip-flop, but it is sampled like any other input, needs no separate release check and ignores glitches between edges. An asynchronous reset acts at once and adds nothing to the data path, but its release is asynchronous: too close to a clock edge and a flip-flop can go metastable, and flip-flops that see it at different times leave reset on different edges. The authors also note extra work for scan testing with asynchronous resets.

Its release has two checks: **recovery** (reset must be inactive for a minimum time before the clock edge, like setup) and **removal** (a minimum time after, like hold). The standard fix asserts asynchronously and releases synchronously:

```systemverilog
module reset_sync (
  input  logic clk,
  input  logic arst_n,   // asynchronous reset from outside
  output logic srst_n    // reset for this clock domain
);
  logic ff1;
  always_ff @(posedge clk or negedge arst_n)
    if (!arst_n) {srst_n, ff1} <= 2'b00;
    else         {srst_n, ff1} <= {ff1, 1'b1};
endmodule
```

Yosys built two `$_DFF_PN0_`. When `arst_n` falls both clear at once; when it rises a 1 shifts through, so `srst_n` rises on the second edge, in step with the clock. The paper's guidelines: every ASIC that uses an asynchronous reset should have one, and its flip-flops stay off the scan chain. Each clock domain needs its own, because a reset released in step with one clock is asynchronous to another.

**Practical rules.**

- **Reset control state; usually leave data unreset.** State machines, valid bits and counters need a known start. A data register read only when a valid bit says it holds data does not; resetting it costs reset wiring and area. (It shows as X in simulation, which is expected.)
- **One style per design.** Verilator's SYNCASYNCNET warning flags a net used as an asynchronous reset in one place and a synchronous reset in another.
- **Know the target.** On an FPGA the flip-flops support some styles natively. In an ASIC the cell library has flip-flops with and without asynchronous reset, and the reset net is buffered like a clock. Follow the team's coding standard.

</details>

## A bus crosses clocks as one bit

One bit from another clock goes through a two-flop synchroniser. A multi-bit value must not cross bit by bit: its bits arrive at slightly different times, so the receiver can catch a mix. Hold the value still and send one **toggle** bit through the synchroniser instead.

```figure
id: cdc-bus-crossing
kind: interactive
what: A 4-bit value changing from 7 (0111) to 8 (1000) in clock domain A, each bit arriving at domain B after a different wire delay. The learner drags clock B's edges along the time axis (or uses the arrow keys). Top, bit by bit - the value B's flip-flops capture at each edge, with bits inside a metastability window marked with a question mark and values that were never sent, such as 3, 2 or 10, in red. Bottom, held value plus toggle - the toggle bit through a two-flop synchroniser, and data_b, which loads the held value two edges after the synchroniser sees the toggle and only ever shows 7, then 8.
teaches: The bits of a bus can be caught on different edges, giving values that never existed; hold the bus still and synchronise a single bit that says when to take it.
```

<details class="more"><summary>More detail: the code, the usual structures, and the asynchronous FIFO's full test</summary>

```systemverilog
module sync2 (
  input  logic clk,      // destination clock
  input  logic d,        // from another clock domain
  output logic q
);
  logic meta;
  always_ff @(posedge clk) {q, meta} <= {meta, d};
endmodule

module bus_cdc #(parameter int W = 8) (
  input  logic         clk_a, rst_a_n,
  input  logic         send,        // clk_a: take data_a (at most once every few clk_b cycles)
  input  logic [W-1:0] data_a,
  input  logic         clk_b, rst_b_n,
  output logic         new_b,       // clk_b: high for one cycle when data_b has just changed
  output logic [W-1:0] data_b
);
  logic [W-1:0] hold;               // clk_a: kept still while it crosses
  logic         tog_a;              // clk_a: flips once per value sent
  always_ff @(posedge clk_a or negedge rst_a_n)
    if (!rst_a_n)  tog_a <= 1'b0;
    else if (send) tog_a <= !tog_a;
  always_ff @(posedge clk_a)
    if (send) hold <= data_a;

  logic tog_b, tog_b_old;
  sync2 u_sync (.clk(clk_b), .d(tog_a), .q(tog_b));   // the only signal that crosses as a bit

  always_ff @(posedge clk_b or negedge rst_b_n)
    if (!rst_b_n) tog_b_old <= 1'b0;
    else          tog_b_old <= tog_b;
  always_ff @(posedge clk_b)
    if (tog_b != tog_b_old) data_b <= hold;            // hold has been still for 2+ clk_b edges
  assign new_b = (tog_b != tog_b_old);
endmodule
```

The sender must not change `hold` again until the receiver has taken it. A full **handshake** adds an acknowledge toggle sent back through another synchroniser; an asynchronous FIFO is the high-throughput version.

**The usual structures.** A **clock-domain crossing (CDC)** is a signal passing between clocks with no fixed phase relation. A single level signal crosses through two flip-flops. A multi-bit value is held stable and qualified by one synchronised bit, as above, or goes through an asynchronous FIFO. A counter or pointer crosses in **Gray code**, where one bit changes per step. Static timing cannot prove a crossing safe, so teams build crossings from these structures and check them with a CDC tool.

**Full and empty in an asynchronous FIFO.** Eight entries need 3 address bits, so each pointer has 4 (Cummings's paper uses n-bit pointers for 2<sup>n−1</sup> locations). Binary 7 to 8 is 0111 to 1000, four bits at once; in Gray, g = b XOR (b >> 1), it is 0100 to 1100, one bit. Suppose the write pointer is 9 (binary 1001, Gray 1101) and the read pointer 1 (binary 0001, Gray 0001): 9 − 1 = 8 entries, so the FIFO is full. In the write domain, against the synchronised read pointer, full means the Gray write pointer equals the Gray read pointer with its top two bits inverted: 0001 becomes 1101, a match. Empty means the two Gray pointers are equal. A script checking all 256 pointer pairs confirmed both rules against the binary ones. The other side's pointer is a few cycles old, so the flags are conservative: full can stay set briefly after space appears, but the FIFO never overflows or underflows.

</details>

## Common mistakes

- **A `case` or `if` in `always_comb` that leaves an output unset.** It builds a latch per bit. Give every output a value on every path.
- **`=` in a clocked block.** The line order then changes the hardware.
- **Trusting the state bits you wrote.** The tool may re-encode a state machine; read the synthesis log.
- **A register inside the accumulate loop.** It changes what the circuit computes.
- **An asynchronous reset with no synchroniser.** It passes simulation and fails now and then in silicon.
- **Sending a bus between clocks bit by bit.** The receiver can see values that were never sent.

## Check yourself

<details><summary>1. A combinational block written with always @* has a case on sel covering 00, 01 and 10, with no default. What does Yosys build for an 8-bit output, and what is the fix?</summary>

For sel = 11 nothing sets the output, so it must keep its old value: Yosys warns and builds 8 latches, one per bit (52 cells instead of 43). Add a `default` arm, or set the output before the `case`. Writing `always_comb` makes Yosys stop with an error instead.
</details>

<details><summary>2. A clocked block contains q1 = d; q2 = q1; q3 = q2; with blocking =. How many flip-flops does synthesis keep, and how do you get a three-stage shift register?</summary>

One. Each line sees the line above already changed, so all three registers load d, and Yosys keeps a single flip-flop driving q1, q2 and q3. Use nonblocking `<=`: then every register loads the value from before the edge, in any line order, and you get three flip-flops in a chain.
</details>

<details><summary>3. Your enum for a four-state controller is 2 bits wide, but the synthesised netlist has 4 state flip-flops. Is that a bug?</summary>

No. The synthesis tool recognised the state machine and re-encoded it as one-hot, one flip-flop per state. Yosys did exactly this for the tile controller. If you need a particular encoding, set it explicitly and check the log.
</details>

<details><summary>4. With a 1.80 ns multiplier and a 0.90 ns adder, a register right after the input registers (before the multiplier) adds a stage. Why does the clock get no faster?</summary>

The second stage still holds the whole multiplier and adder: 0.30 + 1.80 + 0.90 + 0.10 = 3.10 ns, the same period as before. A pipeline register helps only where it splits the slowest path; after the multiplier it gives 2.20 ns.
</details>

<details><summary>5. A 4-bit counter in one clock domain steps from 0111 to 1000, and another domain reads it bit by bit through four separate synchronisers. Can it read 0010? What should you do instead?</summary>

Yes. The four bits arrive at slightly different times, so an edge can catch some bits new and others old: 0010 (2), 0011 (3) or 1010 (10), none of which was sent. Hold the value still and send one toggle bit through a synchroniser, or pass the counter in Gray code, where only one bit changes per step.
</details>

<details><summary>6. A design resets every flip-flop asynchronously from an external pin, with no synchroniser. It passes every simulation. What can go wrong in silicon?</summary>

If the reset is released close to a clock edge, flip-flops near the pin and at the far end of the wire can leave reset on different edges, or one can go metastable, so the design starts in an inconsistent state. The testbench always released reset at a convenient time. Put a reset synchroniser in each clock domain.
</details>

<details><summary>Challenge (uses More detail): 7. An accelerator sums 4,096 products of signed 12-bit by signed 12-bit values. How wide is the accumulator?</summary>

Each product needs 12 + 12 = 24 bits, and N = 4,096 = 2<sup>12</sup> adds 12 more: 36 bits. Check: the largest product is (−2048)<sup>2</sup> = 2<sup>22</sup>; times 2<sup>12</sup> gives 2<sup>34</sup>, and 35 signed bits stop at 2<sup>34</sup> − 1.
</details>

<details><summary>Challenge (uses More detail): 8. A sender raises valid only after it sees ready. The receiver raises ready only after it sees valid. What happens, and which rule is broken?</summary>

Each waits for the other, so nothing ever moves: deadlock. The rule broken is that a transmitter must not wait for READY before asserting VALID. The receiver is allowed to wait, so the sender must change.
</details>

<details><summary>Challenge (uses More detail): 9. Clock-to-Q is 0.30 ns and setup 0.10 ns. A path has 4.00 ns of logic, split into 2.30 ns and 1.70 ns stages. What is the new period, and what did it cost?</summary>

Stage 1: 0.30 + 2.30 + 0.10 = 2.70 ns; stage 2: 0.30 + 1.70 + 0.10 = 2.10 ns. The period is 2.70 ns, against 4.40 ns before: 1.63 times faster. The cost is one cycle of latency, a flip-flop for every bit crossing the cut, and the same delay on every control signal. A 2.00 / 2.00 split would give 2.40 ns.
</details>

<details><summary>Challenge (uses More detail): 10. In an asynchronous FIFO with 16 entries, why does each pointer have 5 bits, and why Gray code?</summary>

Sixteen entries need 4 address bits; the extra bit counts wrap-arounds, so full (equal apart from the wrap) can be told from empty (equal). The pointers cross clock domains, and in Gray code only one bit changes per step, so a pointer caught mid-change is the old value or the new one, never a mixture.
</details>

## Go deeper

**Run the tools yourself.** Verilator (`--lint-only`) and Yosys (`synth` then `stat`) are free. Paste a block from this chapter into Yosys, delete the `default` arm or swap `<=` for `=`, and watch the cell count change.

**Read the classic papers** in the sources: Cummings, Mills and Golson on resets, Cummings on asynchronous FIFOs, Turpin on X, and the ZipCPU skid-buffer article. Section A2.3 of the AXI specification states the valid/ready rules in one page.

**Next:** verification shows how to prove the RTL does what you meant; the synthesis chapter shows how to read the netlist and its reports.
