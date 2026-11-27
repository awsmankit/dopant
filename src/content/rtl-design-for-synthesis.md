---
title: RTL design that synthesizes well
summary: How to write Verilog and SystemVerilog whose hardware you can predict: no accidental latches, a deliberate reset strategy, pipelines and handshakes that compose, datapath width arithmetic, and the simulation-versus-synthesis traps.
level: advanced
minutes: 50
prerequisites: [chip-design-flow-overview, verilog-systemverilog-basics]
reviewed: 2026-11-27
sources:
  - Verilator documentation, "Errors and Warnings" (LATCH, COMBDLY, BLKSEQ, WIDTH, SYNCASYNCNET, MULTIDRIVEN) | https://verilator.org/guide/latest/warnings.html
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

A synthesis tool reads your RTL and builds the circuit it believes you described. If you write RTL that the tool reads the way you meant, the hardware has the registers, adders and multiplexers you expected, and its timing and area follow from the architecture you chose. If you write RTL that is legal Verilog but ambiguous as hardware, the tool picks an interpretation, and you find out in the netlist, or worse in silicon.

For an AI accelerator the stakes are concrete. A systolic array or a vector unit contains thousands of copies of the same small module: a multiply-accumulate (MAC) unit, a register stage, a handshake. A one-bit width mistake or an unnecessary 20 % of area in a processing element is repeated thousands of times. A reset style that causes timing trouble in one processing element causes it in all of them. And most of the interfaces between the blocks of an accelerator (DMA engines, SRAM buffers, host interfaces, the on-chip network) are valid/ready handshakes, where a small protocol error deadlocks the whole chip. The habits in this chapter are the ones that make a design scale from one block to a full chip.

This chapter assumes you can already write and simulate Verilog or SystemVerilog and know the flow stages. It is about the subset of the language that maps to hardware, and the structures every digital designer reuses. Later chapters on verification and on synthesis pick up where this one stops.

## What you will be able to do

- Write combinational, sequential and latch logic so that synthesis infers exactly that, and read a lint report for the signs that it will not.
- Choose and implement a reset strategy, including the reset synchronizer, and explain what a reset-release problem is.
- Trade area, throughput and clock period with pipelining, retiming, resource sharing and unrolling, using simple timing arithmetic.
- Implement and check a valid/ready handshake, explain why a skid buffer exists, and size a synchronous or asynchronous FIFO's pointers.
- Compute the bit widths of a multiply-accumulate datapath, and place rounding and saturation deliberately.
- Recognise X-optimism and other places where simulation and synthesis disagree.

## Core ideas

### The synthesizable subset and what it infers

Synthesis recognises a small set of coding patterns and maps each to a hardware element. A process (an `always` block) is one of three things.

- **Combinational logic:** the outputs depend only on the current inputs. In SystemVerilog write it as `always_comb` with blocking assignments (`=`).
- **A flip-flop (sequential logic):** the outputs change only on a clock edge. Write `always_ff @(posedge clk)` with nonblocking assignments (`<=`).
- **A latch:** an output holds its value while a level-sensitive enable is low. Write `always_latch`, and only on purpose. Chips contain latches, but they come from deliberate design and library cells, not from forgetting an `else`.

The tools check these roles for you. Verilator, the open-source Verilog and SystemVerilog lint tool and simulator, warns with LATCH when a signal is "not assigned in all control paths of a combinational always block", with COMBDLY when a delayed assignment appears in combinational logic, and with BLKSEQ when a blocking assignment appears in a clocked block (the usual convention is nonblocking there). The Yosys synthesis tool builds the same three kinds of element from processes: its `proc` pass is a sequence of passes (including `proc_dff`, `proc_arst` and `proc_dlatch`) that turn processes into registers, latches and multiplexer networks.

The rule behind the style: a flip-flop's next-state values must all be computed from the current state before any of them changes. Nonblocking assignments do that in simulation because every right-hand side is evaluated first and the left-hand sides update afterwards. Blocking assignments in a clocked block make the result depend on statement order, and simulators and synthesizers can then disagree.

### Latches that you did not mean to infer

A combinational process that does not assign its output on every path makes the output remember its old value, and remembering is what a latch does. The commonest cause is an incomplete `case` or an `if` without an `else`.

```systemverilog
// Bug: when sel == 2'b11 nothing is assigned, so y must hold, and a latch is inferred.
always_comb begin
  case (sel)
    2'b00: y = a;
    2'b01: y = b;
    2'b10: y = c;
  endcase
end

// Fix: give y a value first, then override it.
always_comb begin
  y = '0;
  case (sel)
    2'b00: y = a;
    2'b01: y = b;
    2'b10: y = c;
    default: ;
  endcase
end
```

Giving every combinational output a default value at the top of the block is the simplest rule that prevents the problem. Using `always_comb` helps because it tells the tools the block is meant to be combinational, so they can warn when it is not, and Verilator's LATCH warning exists for the same purpose. If the default is a "don't care", be careful with what you write in it: see X-optimism below.

### Reset strategy

A **reset** puts the control state of a design into a known value after power-up. You have two ways to write it.

```systemverilog
// Synchronous reset: only the clock is in the sensitivity list.
always_ff @(posedge clk)
  if (!rst_n) state <= IDLE;
  else        state <= next_state;

// Asynchronous reset: reset acts immediately, without a clock edge.
always_ff @(posedge clk or negedge rst_n)
  if (!rst_n) state <= IDLE;
  else        state <= next_state;
```

Cummings, Mills and Golson's SNUG paper summarises the trade-offs, and that summary is the basis for what follows. A synchronous reset is part of the data path logic, so it can add delay on the path into the flip-flop, but it is sampled like any other data input, so it has no separate recovery or removal check, and it ignores glitches that do not coincide with a clock edge. An asynchronous reset takes effect immediately and adds no logic on the data path, but it is an asynchronous signal: if it is released too close to a clock edge the flip-flop can go metastable, and the released state can differ between flip-flops if the reset reaches them at different times. The authors also point to extra work for scan (design for test) with an asynchronous reset.

The two checks that apply to the release of an asynchronous reset are **recovery** (the reset must be inactive for a minimum time before the clock edge, like a setup time) and **removal** (it must stay inactive for a minimum time after, like a hold time). The standard fix is the **reset synchronizer**: reset asserts asynchronously and releases synchronously.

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

When `arst_n` falls, both flip-flops clear at once. When it rises, a 1 is shifted through two flip-flops, so `srst_n` releases two clock edges later, in step with the clock. The first flip-flop may be caught near an edge and go metastable; the second gives it a cycle to settle. The paper's guideline is that every ASIC using an asynchronous reset should include one, and that the synchronizer flip-flops must be kept off the scan chain. In a design with several clocks, each clock domain needs its own synchronizer, because a reset released in step with one clock is asynchronous to another. That is the **reset-domain** problem.

```figure
id: reset-synchronizer-timing
kind: timing
what: Waveforms over about eight clock cycles for clk, arst_n, ff1 and srst_n. arst_n falls between edges, and ff1 and srst_n go low immediately without waiting for a clock edge. arst_n rises shortly before edge 3. ff1 goes high at edge 3, srst_n goes high at edge 4. A bracket marks the two-edge delay from reset release to srst_n release, and a small shaded region before edge 3 marks the recovery window.
teaches: Reset asserts at once but releases only on a clock edge, two cycles after the external release, so every flip-flop leaves reset on the same edge.
```

Practical rules that follow:

- **Reset control state; usually leave data unreset.** State machines, valid bits and counters need a known start. A data register that is only used when a valid bit says it holds real data does not. Resetting every datapath register adds reset-tree wiring and area for no function. (Simulation X values in unreset data are then expected; see X-optimism.)
- **Pick one style per design.** Verilator's SYNCASYNCNET warning flags a net used as an asynchronous reset in one flip-flop and as a synchronous reset in another, and says this is usually a mistake.
- **Know your target.** On an FPGA, the architecture decides which style the flip-flops support natively. On an ASIC, the standard-cell library provides flip-flops with and without asynchronous reset, and the physical design flow has to buffer the reset net like a clock. Follow the team's coding standard.

### Parameters, generate blocks and coding standards

Hardware is reused across widths and depths, so write it once with parameters.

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

Use `localparam` for values derived from other parameters, `$clog2` for address widths, and `generate` blocks to create arrays of instances. Keep every constant that matters (widths, depths, latencies) as a parameter with a name, so that a change appears in one place.

A **lint** tool checks code against structural and style rules without simulating it. Verilator's lint mode and Verible, a SystemVerilog parser, style linter and formatter from CHIPS Alliance, are two free ones; commercial teams use lint and CDC tools from the EDA vendors. Lint catches width mismatches (Verilator's WIDTH family covers literals and operands with the wrong width), multiple drivers (MULTIDRIVEN), latch inference and unused or undriven signals. Treat lint as a gate, like a compiler: clean, or waived with a written reason.

### Pipelining, retiming and the clock period

The clock period of a synchronous design has to cover one launch-to-capture path: the flip-flop's clock-to-output delay, the combinational logic, and the capture flip-flop's setup time (plus skew and uncertainty, which the chapters on clocks and on timing closure treat). Shorten the logic between registers and you can clock faster.

**Pipelining** inserts registers into a long path so the logic is split across cycles. The price is latency (one extra cycle per stage), extra flip-flops, and more control, because every signal that travels with the data must be delayed to match. **Retiming** moves existing registers across logic to balance the stages without changing the function. Some tools do this automatically, but the outcome depends on the tool and its settings, so on a datapath that matters, place the registers yourself.

An example with assumed numbers, for illustration only. Take a multiply followed by an add. Suppose clock-to-output is 0.30 ns, setup is 0.10 ns, the multiplier takes 1.80 ns and the adder takes 0.90 ns.

- One stage: 0.30 + 1.80 + 0.90 + 0.10 = **3.10 ns**, so 1000 / 3.10 ≈ 323 MHz.
- Register between the multiplier and the adder: stage 1 is 0.30 + 1.80 + 0.10 = 2.20 ns, stage 2 is 0.30 + 0.90 + 0.10 = 1.30 ns. The slower stage sets the period: **2.20 ns**, so 1000 / 2.20 ≈ 455 MHz. That is 3.10 / 2.20 = 1.41 times faster, for one extra cycle of latency and 16 extra flip-flops (for an 8-bit by 8-bit product).

The speed-up is below 2 because the stages are unbalanced and because every stage pays the 0.40 ns register overhead (clock-to-output plus setup). Cutting the multiplier itself into two stages would balance it better, at the cost of more registers.

```figure
id: pipeline-balance
kind: diagram
what: Two timing bars. Top bar, "one stage", a single block of 3.10 ns made of clk-to-q 0.30, multiplier 1.80, adder 0.90 and setup 0.10 in different colours. Bottom, "two stages", two blocks side by side separated by a register: stage 1 = 0.30 + 1.80 + 0.10 = 2.20 ns, stage 2 = 0.30 + 0.90 + 0.10 = 1.30 ns, with the 2.20 ns stage highlighted as the one that sets the period and the slack in stage 2 shown as 0.90 ns of unused time.
teaches: The clock period is set by the slowest stage plus register overhead, so pipelining helps only to the extent that stages are balanced.
```

Pipelining has a limit where there is a **feedback loop**. In `acc <= acc + x` the new value depends on the old one in the same cycle, so you cannot just insert a register inside the loop without changing what it computes. You can pipeline the multiplier ahead of the accumulator freely, but the accumulate add must fit in one period (or you restructure, for example with several partial accumulators added at the end).

### Resource sharing against unrolling

A dot product of 64 terms needs 64 multiplications. The extremes are:

| Structure | Multipliers | Cycles per dot product (throughput) |
|---|---|---|
| One shared MAC, reused each cycle | 1 | 64 |
| Eight MACs, each handling 8 terms | 8 | 8 |
| Fully unrolled, one per term | 64 | 1 (plus the adder tree) |

Area grows with the number of multipliers, throughput with the same factor, so the efficiency in operations per area is the same in all three; what changes is the cost of everything around them. Sharing needs multiplexers, a controller and storage for partial results. Unrolling needs wiring, an adder tree and operand bandwidth: all 64 inputs must arrive every cycle. This is the trade-off that sets the shape of an accelerator, and the architecture chapters pick the point; RTL expresses whichever point was chosen, and a parameter (the number of parallel lanes) lets one source describe all of them.

### Valid/ready handshakes

Almost every interface in a modern SoC uses the same two-wire flow control. The sender asserts **valid** when it presents data. The receiver asserts **ready** when it can accept data. A transfer happens on a clock edge where both are high. The AMBA AXI specification states the rules that make this safe, and they apply to any valid/ready interface.

- "A transmitter is not permitted to wait until READY is asserted before asserting VALID."
- "When VALID is asserted, it must remain asserted until the handshake occurs", and the data must be kept stable until the transfer.
- A receiver may wait for VALID before asserting READY, and may deassert READY before VALID is asserted.

The first rule prevents deadlock: if both sides waited for the other, neither would move. The second makes a transfer unambiguous. A sender cannot withdraw an offer, so a receiver that samples valid can rely on the data.

```figure
id: valid-ready-waveform
kind: waveform
what: Three annotated waveforms over about eight clock cycles with clk, valid, ready and data (D0 D1 D2). Case A, valid before ready: valid goes high at cycle 1 with D0 and stays high; ready rises at cycle 3; the transfer is marked at the edge ending cycle 3. Case B, ready before valid: ready already high, valid rises at cycle 5 with D1; the transfer happens at the edge ending cycle 5. Case C, both high from cycle 6 with D2: a transfer every cycle. Transfer edges are marked with a dot.
teaches: A transfer is exactly the edges where valid and ready are both high, regardless of which arrived first, and data must not change while valid is high and ready is low.
```

A one-entry pipeline stage that obeys these rules:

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

If `out_valid` is high and `out_ready` is low, `in_ready` is low and `out_valid` holds, so the stage keeps its offer. Valid is reset, data is not.

The weakness is `in_ready`, which is a combinational function of `out_ready`. Chain many such stages and the ready signal ripples back through all of them within one clock cycle. Registering the ready signal fixes timing but creates a new problem: the sender can send one more item before it sees that the receiver stalled. A **skid buffer** is the fix, described in ZipCPU's article: a small extra buffer that catches that item, so the ready path is registered and nothing is lost. It costs one data register and a valid flag per stage, and the stage gives up one cycle of reaction time. The same article notes that the buffered data must stay stable and that no data may be dropped.

Other handshake building blocks you will use:

- **Synchronous FIFO.** A memory with a write pointer and a read pointer in one clock domain. A common way to separate the two states is to make each pointer one bit wider than the address. The FIFO is empty when the pointers are equal, and full when they are equal except for the extra top bit (Cummings's FIFO paper describes this with n-bit pointers for 2<sup>n-1</sup> locations). Almost-full and almost-empty flags give the neighbours time to react.
- **Arbiter.** Chooses among several requesters. A fixed-priority arbiter is simple but can starve low-priority requesters; a round-robin arbiter rotates priority. Grants must obey the handshake rules: once a grant is given to a sender that has offered data, it holds until the transfer.
- **Asynchronous FIFO.** Passes data between two clocks. See the clock-domain crossing section below.

### Clock-domain crossing in practice

A **clock-domain crossing (CDC)** is a signal that passes from logic on one clock to logic on another clock with no fixed phase relation. A flip-flop that samples such a signal near its edge can go metastable (its output hovers between 0 and 1 for an unpredictable time). Hardware cannot eliminate this, only make failure very improbable. The tools that check this (CDC analysers) are a standard stage of the flow, as the previous chapter showed.

The usual structures:

- **A single level signal:** pass it through two flip-flops in the destination clock (a two-flop synchronizer). The first can go metastable; the second normally sees a settled value. It is the same circuit as the reset synchronizer above.
- **A multi-bit value:** do not synchronize each bit separately, because the bits can arrive on different edges and the receiver sees a value that never existed. Either send a single-bit "valid" or toggle across the boundary and hold the data stable until it is acknowledged, or use an asynchronous FIFO.
- **A counter or pointer:** use **Gray code**, in which only one bit changes between consecutive values, so a pointer sampled mid-change is either the old value or the new one, never a mixture.

The asynchronous FIFO of Cummings's paper combines these. Write and read pointers are Gray-coded counters with one extra bit; each pointer is passed through two flip-flops into the other domain, and "full" is tested in the write domain and "empty" in the read domain against the synchronized pointer of the other side. Because the other side's pointer is a few cycles old, the flags are conservative: "full" can stay asserted a little after space has appeared, but the FIFO never overflows or underflows. The FIFO's depth must absorb that delay.

## Worked example 1: widths in a MAC datapath

An INT8 accelerator multiplies signed 8-bit activations by signed 8-bit weights and sums 1,024 products into one accumulator. How wide must the accumulator be?

1. The largest product magnitude is (−128) × (−128) = 16,384 = 2<sup>14</sup>. A signed 16-bit number holds −32,768 to 32,767, so each product needs **16 bits**. In general an a-bit by b-bit signed product needs a + b bits.
2. The sum of N products has magnitude at most N × 2<sup>14</sup>. With N = 1,024 = 2<sup>10</sup> that is 2<sup>24</sup> = 16,777,216. A signed number needs the range to reach +2<sup>24</sup>, which 25 bits (maximum 2<sup>24</sup> − 1) cannot, so it needs **26 bits**. This agrees with the rule of thumb a + b + ⌈log<sub>2</sub> N⌉ = 8 + 8 + 10 = 26.
3. If a 64-input adder tree adds the products in one pass, it has ⌈log<sub>2</sub> 64⌉ = 6 levels and 63 two-input adders. Each level's adders can be one bit wider than the one before, so the first level is 17 bits and the last 22 bits (checked: the sum of 64 such products reaches 2<sup>20</sup>, which needs 22 signed bits).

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

Two details a lint tool or a reviewer should check. First, the product is evaluated at the width of the whole assignment (26 bits) and is correct only because both operands are declared `signed`; if either were unsigned, the whole expression would be treated as unsigned and the product would be zero-extended instead of sign-extended. Second, the accumulator is wide enough for 1,024 products; for a longer sum it silently wraps unless you add a bit per doubling or saturate. Deciding where to **round and saturate** (usually once, when the accumulator is narrowed to the next layer's format) is a design decision, not a default. Fixed-point scaling is the same discipline: keep track of where the binary point is in each signal and align it deliberately before adding.

## Worked example 2: full and empty in an asynchronous FIFO

A FIFO has 8 entries, so addresses are 3 bits and each pointer has n = 4 bits. Binary pointers count 0 to 15 and then wrap. Counting binary from 7 to 8 is 0111 to 1000, and all four bits change at once, which would be unsafe to sample across clocks. The Gray code, g = b XOR (b >> 1), gives 0100 to 1100 for the same step, one bit.

Suppose the write pointer is 9 (binary 1001, Gray 1101) and the read pointer is 1 (binary 0001, Gray 0001). The difference is 9 − 1 = 8 entries, so the FIFO holds 8 and is full. Binary test: the pointers differ only in the top bit. Gray test (in the write domain, against the synchronized read pointer): the Gray write pointer equals the Gray read pointer with its top two bits inverted. Here 0001 with the top two bits inverted is 1101, which equals the Gray write pointer. Empty is simpler: the two Gray pointers are equal. A script checking all 256 pointer pairs confirms the Gray full rule agrees with the binary rule, and that Gray equality coincides with binary equality.

```figure
id: async-fifo-block
kind: diagram
what: Block diagram of an asynchronous FIFO. Left, write clock domain: write-pointer Gray counter (4 bits), write address (3 bits) to a dual-port memory, and a "full" comparator. Right, read clock domain: read-pointer Gray counter, read address, "empty" comparator. Two arrows cross the dashed domain boundary: the Gray write pointer passes through two flip-flops clocked by the read clock to the empty comparator; the Gray read pointer passes through two flip-flops clocked by the write clock to the full comparator. The memory sits across the boundary, with data written by the write clock and read by the read clock.
teaches: Only Gray-coded pointers cross between the clock domains, each through a two-flop synchronizer, and each side computes its own flag from the other side's delayed pointer.
```

## How to read a lint report

A lint report is a list of findings, each with a severity, a code, a file and line, and a message. Verilator's messages begin with a percent sign, then the severity and the warning code, so the code is the first thing to read. Work through it in this order.

1. **Errors first.** The tool could not understand something, and anything after it may be a consequence.
2. **Behaviour-changing codes.** LATCH, MULTIDRIVEN, COMBDLY, SYNCASYNCNET, and the WIDTH family when a truncation (WIDTHTRUNC) drops significant bits. These point to hardware that is not what you meant.
3. **Style codes.** Naming, unused or undriven signals, blocking-versus-nonblocking style (BLKSEQ). They matter as hygiene and because they hide real problems in noise.
4. **Waivers.** Verilator allows a warning to be disabled globally, around one line with a `lint_off` comment, or from a control file. A waiver should carry a reason, and the reason belongs in the code review.

The skill is to ask for each warning what hardware it implies. A LATCH warning on a signal you meant as combinational is a real bug (the netlist will have a latch). A WIDTHEXPAND on a literal compared to a wider signal is usually harmless but may be a sign of a missed bit.

## RTL for an AI accelerator

The structures above assemble into the blocks of an accelerator. This is a description of typical organisation; actual chips differ.

- **Processing element (PE).** A MAC unit, one or more local registers for stationary operands, and registers that pass operands to neighbours. Everything in it is a pipelined datapath with a valid or enable control.
- **Buffers.** On-chip SRAM wrapped in a module that exposes a valid/ready or request/grant interface. In an ASIC the SRAM itself is a hard macro from a memory compiler or the PDK, and your RTL instantiates a wrapper with the same ports as the simulation model.
- **DMA engine.** An address generator (a set of nested counters, a loop nest in hardware), a request queue and a data FIFO, moving tiles between external memory and buffers with valid/ready interfaces on both sides.
- **Control.** State machines and configuration registers, usually small, with reset and CDC care.

**Low-power RTL.** Dynamic power is proportional to switching activity α, capacitance C, supply voltage squared and frequency (P = α × C × V² × f), so the RTL lever is α. Two techniques are standard. **Clock gating** stops the clock to registers that are not being written; a latch-based gate keeps the enable from changing while the clock is high, which would make a glitch. The simplest RTL form is a register with an enable (`if (en) q <= d;`), which synthesis tools can map to a library clock-gate cell. Use the library's cell, not a hand-built AND gate in RTL. The SKY130 high-density library, for example, contains a clock-gate cell, `sky130_fd_sc_hd__dlclkp`, with GATE, CLK and GCLK pins. **Operand isolation** forces the inputs of an idle arithmetic block (such as a multiplier) to a constant when its result is not needed, so the block does not toggle. If a 64-lane array is idle for three cycles in four, gating its clock and isolating its operands removes most of its dynamic power in those cycles, and the leakage stays.

**High-level synthesis against hand-written RTL.** High-level synthesis (HLS) tools generate RTL from a higher-level description. Examples that exist: AMD's Vitis HLS, which synthesizes C/C++; XLS from Google, which generates Verilog and SystemVerilog from its own language, and whose README says it is experimental and not an officially supported product; and Chisel, a hardware description language embedded in Scala whose generators produce Verilog. The benefit is faster exploration of parallelism, widths and schedules. The cost is less control of the exact structure, and results depend on the tool version. A practical split is HLS or generators for exploring a datapath and hand-written RTL for the parts where structure, timing and protocol must be exact.

## X-optimism and simulation-versus-synthesis mismatches

In simulation, a signal can be **X** (unknown). Synthesis has no X: every real net is 0 or 1. Turpin's paper (ARM, 2003) shows what follows. Boolean operators and the `?:` operator propagate X sensibly. The `if` statement does not: it treats an X condition as false and takes the `else` branch. This is **X-optimism**. A simulation can pass because the X was quietly turned into a plausible value, while the real hardware, whose value would be 0 or 1, takes the other branch. The opposite, **X-pessimism**, makes `a & ~a` evaluate to X in simulation though real hardware gives 0.

Practical consequences:

- An `if` on a signal that may be X hides a bug rather than exposing it. Where a `case` has a `default`, assigning a constant there can also terminate X's optimistically; propagating X in the default exposes missing cases in simulation, at the cost of more care.
- Do not use an uninitialised register's value in control logic and rely on simulation reading it as 0.
- Run gate-level simulation and equivalence checking: they find behaviour differences that RTL simulation hides.

Other classic mismatches: a signal missing from a Verilog-95 style sensitivity list (simulation does not re-evaluate, synthesis ignores the list; `always_comb` and `always @*` remove the problem), mixing blocking and nonblocking assignment to one variable, and relying on initial values (`initial` blocks are not synthesised as reset in an ASIC).

## Common mistakes

- **Incomplete assignment in combinational logic.** Always give outputs a default; treat every LATCH warning as a bug until proved otherwise.
- **Blocking assignments in clocked blocks (or nonblocking in combinational ones).** The simulation may work and the hardware not match it.
- **Mixed reset styles, or asynchronous reset with no synchronizer.** It works in simulation, and fails sporadically when released near a clock edge in silicon.
- **A reset on every register.** Adds area and routing for datapath state that no one reads before it is written.
- **Signed and unsigned operands mixed in one expression.** The whole expression becomes unsigned and the result is zero-extended, not sign-extended.
- **A valid that waits for ready.** It looks natural and it can deadlock: it breaks the first rule of the handshake.
- **Synchronizing each bit of a bus separately.** Each bit settles independently; the receiver sees combinations that were never sent.
- **Inserting a register inside a feedback loop and expecting the same function.** The loop changes meaning.
- **Treating lint warnings as noise.** Waive with a reason, never in bulk.
- **Gating a clock with a plain AND gate in RTL.** Without a latch the gated clock can glitch when the enable changes while the clock is high.

## Check yourself

<details><summary>1. A combinational block has `case (op)` covering 2'b00, 2'b01 and 2'b10 with no default and no earlier assignment. What hardware does synthesis build and what is the fix?</summary>

For op = 2'b11 the output is not assigned, so it must hold its previous value; that is a latch, enabled when op is one of the covered values. Verilator reports it as LATCH. The fix is to assign the output a default before the `case` (or add a `default` branch), so the output is defined for every input, and the block is pure combinational logic.
</details>

<details><summary>2. A design resets every register asynchronously from an external pin, with no synchronizer. It passes all simulations. Describe a failure that silicon can show and the fix.</summary>

The reset pin is asynchronous to the clock. If it is released close to a clock edge, some flip-flops see it as released on that edge and others on the next, so the state machine starts in an inconsistent state, or a flip-flop goes metastable. Simulation shows none of this because the testbench releases reset at a convenient time. The fix is a reset synchronizer in each clock domain: reset asserts asynchronously, and releases after two clock edges, in step with the clock.
</details>

<details><summary>3. An accelerator sums 4,096 products of signed 12-bit by signed 12-bit values. How wide is the accumulator?</summary>

Each product needs 12 + 12 = 24 bits. The sum of N = 4,096 = 2<sup>12</sup> products needs ⌈log<sub>2</sub> 4096⌉ = 12 more bits, so 24 + 12 = 36 bits. Check: the largest product is (−2048)<sup>2</sup> = 2<sup>22</sup>; times 2<sup>12</sup> gives 2<sup>34</sup>, which needs 36 signed bits (35 bits would top out at 2<sup>34</sup> − 1).
</details>

<details><summary>4. Clock-to-output is 0.30 ns, setup 0.10 ns. A path has 4.00 ns of logic. You split the logic into a 2.30 ns and a 1.70 ns stage. What is the new clock period and what did the split cost?</summary>

Stage 1: 0.30 + 2.30 + 0.10 = 2.70 ns. Stage 2: 0.30 + 1.70 + 0.10 = 2.10 ns. The period is the larger, 2.70 ns, against 0.30 + 4.00 + 0.10 = 4.40 ns before, so the clock can be 4.40 / 2.70 = 1.63 times faster. The cost is one cycle of latency and a register for every bit crossing the cut, plus control that has to be delayed to match. A split at 2.00 / 2.00 ns would give 2.40 ns, better balanced.
</details>

<details><summary>5. A sender raises valid only after it has seen ready high. The receiver raises ready only after it has seen valid high. What happens, and which rule is broken?</summary>

Neither side ever moves: each waits for the other, so the interface deadlocks. The rule broken is that a transmitter must not wait for READY before asserting VALID. A receiver is allowed to wait for VALID, so the sender is the one who must change.
</details>

<details><summary>6. In an asynchronous FIFO with 16 entries, why must each pointer have 5 bits, and why is the Gray code used for them?</summary>

Sixteen locations need 4 address bits. The extra bit counts wraps, so full (pointers equal apart from the top bit) can be told apart from empty (pointers equal). The pointers cross between clock domains, and a sampled binary counter can show a value from a step where several bits change, which may be a value that was never held. In Gray code only one bit changes at each step, so a sampled pointer is the old value or the new one, which only makes the flags conservative.
</details>

## Go deeper

**Lint your own code.** Install Verilator (it is open source) and run it with its lint-only mode on a design you wrote for an earlier chapter. Fix every warning or write down why it is waived. Then deliberately introduce an incomplete `case`, and check that the LATCH warning appears.

**Read the primary text on handshakes.** Section A2.3 of the Arm AMBA AXI Protocol Specification is short and states the rules precisely, with waveforms for valid-before-ready and ready-before-valid. Write a small checker for the three rules as assertions after the verification chapter.

**Read the classic papers.** Cummings, Mills and Golson's reset paper and Cummings's asynchronous FIFO paper, both listed in the sources, are free to read and still the standard explanations. Turpin's X paper is the best account of what simulation hides.

**Read the skid-buffer article.** The ZipCPU article (in the sources) builds the skid buffer step by step and shows the formal properties that make it correct. For a book on the whole subject, Stuart Sutherland's *RTL Modeling with SystemVerilog for Simulation and Synthesis* covers the coding style, including latches and combinational and sequential logic, in detail.

**Where this goes next.** The verification chapter shows how to prove that the RTL does what you meant. The synthesis chapter shows what the tool builds from it and how to read the netlist and the reports.
