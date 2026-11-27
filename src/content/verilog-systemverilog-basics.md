---
title: "Verilog and SystemVerilog: hardware as code"
summary: How to describe registers, gates and state machines in Verilog and SystemVerilog, how each construct maps to hardware, the synthesizable subset, and the classic bugs that survive simulation.
level: intermediate
minutes: 55
prerequisites: [state-machines-counters, memory-sram-dram]
reviewed: 2026-11-27
sources:
  - Synthesizing SystemVerilog: Busting the Myth that SystemVerilog is only for Verification (Sutherland and Mills, SNUG 2013) | https://sutherland-hdl.com/papers/2013-SNUG-SV_Synthesizable-SystemVerilog_paper.pdf
  - Nonblocking Assignments in Verilog Synthesis, Coding Styles That Kill! (Cummings, SNUG 2000) | https://csg.csail.mit.edu/6.375/6_375_2009_www/papers/cummings-nonblocking-snug99.pdf
  - IEEE Std 1800-2017, SystemVerilog (copy hosted by MIT; read for literals, expression widths, if and conditional rules) | https://fpga.mit.edu/6205/_static/F23/documentation/1800-2017.pdf
  - SystemVerilog (history and standards revisions) | https://en.wikipedia.org/wiki/SystemVerilog
  - Notes on Verilog support in Yosys | https://yosyshq.readthedocs.io/projects/yosys/en/stable/using_yosys/verilog.html
  - Verilator documentation, overview | https://verilator.org/guide/latest/overview.html
  - Verilator documentation, command line options | https://verilator.org/guide/latest/exe_verilator.html
  - Icarus Verilog, getting started | https://steveicarus.github.io/iverilog/usage/getting_started.html
  - Chisel | https://www.chisel-lang.org/
  - Amaranth HDL documentation | https://amaranth-lang.org/docs/amaranth/latest/intro.html
  - SpinalHDL | https://github.com/SpinalHDL/SpinalHDL
---

## Why this matters

Almost every AI chip is described, before it is a layout, as register-transfer-level (RTL) code: text that says what registers exist and what logic computes each register's next value. The multiply-accumulate unit of a systolic array, the DMA controller that fills its buffers, the SRAM wrapper around a compiled memory block and the CPU that runs the driver are all written this way, in Verilog or SystemVerilog or generated from a higher-level language. The tools you will use later, the simulators, synthesis tools, FPGA toolchains and the ASIC flow, all take it as input. A chip designer who cannot read and write RTL cannot take part in the design.

The danger is that it looks like software and is not. In C, one statement runs after another. In RTL, every `assign` and every `always` block describes a piece of hardware that exists and operates all the time, in parallel with every other piece. A line of code in the wrong style can turn a flip-flop into a latch or a design that simulates correctly into one that builds wrong. This chapter teaches the language through that lens: for each construct, what hardware it makes and what goes wrong.

It assumes the previous chapters of this part: flip-flops, clocks and timing, FSMs and counters, and memory arrays. Every example here is a design you have already drawn.

## What you will be able to do

- Write a module with ports, parameters and internal signals, and instantiate it with named connections.
- Choose between `assign`, `always_comb` and `always_ff` and say what hardware each one describes.
- Use blocking and nonblocking assignments correctly, and explain what goes wrong when they are swapped.
- Write a multiplexer, an adder, a register, a counter, an FSM and a register file, and sketch the hardware each makes.
- Predict the width and value of an expression, including overflow and truncation.
- Recognise and fix inferred latches, incomplete cases, width mismatches and X-related bugs.
- Check a design with open tools before you ever run it on hardware.

## Core ideas

### The hardware-description mindset

A hardware description language (HDL) describes **structure** (which blocks are connected to which) and **concurrent behaviour** (what each block computes whenever its inputs change). It does not describe a sequence of instructions executed by a processor. Two ideas organise everything:

- **Everything exists at once.** If a module contains three `assign` statements and two `always` blocks, that is five circuits operating simultaneously. The order in which you write them does not matter for combinational logic.
- **Time enters only through clocks.** A value is held between clock edges because it is stored in a flip-flop. If you do not describe a flip-flop, you have not described storage.

The language contains two kinds of code. The **synthesizable subset** is the part a synthesis tool can turn into gates and flip-flops. Everything else is for simulation: delays such as `#10`, `$display` and `$finish`, file input and output, random numbers and the `initial` blocks that testbenches use to apply stimulus. These work in a simulator, but a synthesis tool cannot build them. The next chapter covers the simulation-only side.

### Verilog and SystemVerilog

**Verilog** is the older language, standardised as IEEE 1364 (the last version is 1364-2005). **SystemVerilog** extends it. It began as a donation to Accellera in 2002, became IEEE 1800-2005, and in 2009 was merged with the Verilog standard, giving IEEE 1800-2009. The later revisions are 1800-2012, 1800-2017 and 1800-2023 (released in December 2023). The Wikipedia article puts it as "Verilog is a subset of SystemVerilog". The IEEE copy read for this chapter is the 2017 text.

In practice, SystemVerilog adds two things. For design, it adds `logic`, `always_comb`, `always_ff`, `enum`, `struct`, packages and interfaces, which make RTL shorter and safer. For verification, it adds classes, constrained randomisation and assertions, covered in the verification chapters. This chapter uses the design subset, and the snippets use SystemVerilog for the design features and avoid anything exotic. Tool support is uneven: Yosys, for example, accepts SystemVerilog through `read_verilog -sv` and its documentation lists which parts it supports, and the Icarus Verilog documentation says SystemVerilog support, enabled by `-g2009` or `-g2012`, "is ongoing". Always check the tool you will use.

### Modules, ports and signals

A **module** is the unit of hardware: a box with named ports, which can be instantiated inside other modules to build a hierarchy. A **port** has a direction (`input`, `output`) and a type. In SystemVerilog you declare ports and internal signals as `logic`: a four-state type that the language turns into either a net (a wire) or a variable depending on how it is driven. Sutherland and Mills recommend using `logic` for almost all declarations and avoiding the two-state types such as `bit` and `int` in RTL, because they can hide simulation and synthesis mismatches.

A **vector** is a multi-bit signal, such as `logic [7:0] data`, where bit 7 is the most significant. **Parameters** make a module reusable: `parameter int W = 8` is a constant that can be overridden when the module is instantiated.

Here is the smallest useful module, a 2-to-1 multiplexer made of one continuous assignment:

```systemverilog
module mux2 #(parameter int W = 8) (
  input  logic [W-1:0] a, b,
  input  logic         sel,
  output logic [W-1:0] y
);
  assign y = sel ? b : a;
endmodule
```

Instantiating it, with named connections so that a wrong order cannot swap signals silently, looks like this inside a parent module:

```systemverilog
mux2 #(.W(16)) u_pick (.a(x_in), .b(y_in), .sel(use_y), .y(chosen));
```

Here `u_pick` is the instance name. The `#(.W(16))` overrides the parameter. The parent must declare `x_in`, `y_in` and `chosen` as 16-bit signals and `use_y` as 1 bit. If a connected signal has the wrong width, many tools still compile it, padding or truncating silently (see the width rules below).

```figure
id: verilog-module-to-hardware
kind: diagram
what: Two columns. Left, the mux2 source text with the lines numbered. Right, the hardware it describes drawn as a box labelled "mux2" with input ports a[W-1:0], b[W-1:0], sel on the left and output y[W-1:0] on the right, the inside showing one 2:1 multiplexer symbol per bit with sel fanned out to all of them. Arrows link the "module ... endmodule" lines to the box, the port list to the pins, and the assign line to the multiplexers. A second small box shows the parent instantiating u_pick with W = 16.
teaches: That a module is a box with pins, that an assign statement is permanent wiring, and how an instantiation places a copy of the box with the parameter changed.
```

### Values, literals and operators

Simulation uses four values per bit: 0, 1, X (unknown) and Z (high impedance), as Sutherland and Mills describe. X and Z exist only in simulation: a real wire is 0 or 1 (or floating), and "X" is the simulator's way of saying "no known value", for example a flip-flop that has not been reset.

A **literal** is written `<size>'<base><digits>`: `4'b1010` is 4 bits of binary 1010 (decimal 10), `8'hA5` is 8 bits, `8'b10100101` (decimal 165), and `12'd300` is 12 bits of decimal 300. The IEEE standard says that if the digits do not fit the size, the number is "truncated from the left": `4'd18` is 4'b0010, which is 2. An unsized literal such as `5` is "at least 32" bits wide, which matters when you add it to a narrower signal. `'0` and `'1` are SystemVerilog fill literals that set every bit of whatever they are assigned to, so `q <= '0;` clears a register of any width.

| Operators | Meaning | Result width |
|---|---|---|
| `~ & \| ^` | bitwise NOT, AND, OR, XOR | operand width |
| `&x`, `\|x`, `^x` | reduction: AND, OR or XOR of all bits of x | 1 bit |
| `! && \|\|` | logical: treat each operand as true or false | 1 bit |
| `+ - *` | arithmetic on unsigned (by default) vectors | max of operand widths, then context (below) |
| `== != < <= > >=` | comparison | 1 bit |
| `<< >>` | logical shift, zero-filled | left operand width |
| `>>>` | arithmetic shift, sign-filled only if the operand is signed | left operand width |
| `{a, b}` | concatenation | sum of widths |
| `{4{b}}` | replication | 4 × width of b |
| `s ? a : b` | choose a or b | max of a and b widths |

Examples to check against the table: `{4'b1011, 4'b0110}` is `8'b10110110`; `{4{1'b1}}` is `4'b1111`; `8'hA5 >> 2` is `8'h29`; for a signed 8-bit value with the same bits (decimal −91), `>>> 2` gives −23, which is `8'hE9`.

### Expression widths: the source of many silent bugs

The width of an expression is decided by its operands **and by the left-hand side of the assignment it sits in**. The standard puts it this way: interim results "shall take the size of the largest operand (in case of an assignment, this also includes the left-hand side)". Overflow is silently lost when the context is too narrow.

The standard's own example shows the trap. With 16-bit `a`, `b` and `answer`, the statement `answer = (a + b) >> 1;` is meant to average without overflow, but `(a + b)` is computed in 16 bits, so the carry is lost before the shift. With a = 40 000 and b = 30 000 the true sum is 70 000, but 16 bits hold only 70 000 − 65 536 = 4464, and `4464 >> 1` is 2232, not 35 000. Adding an integer zero forces at least 32-bit arithmetic: `answer = (a + b + 0) >> 1;`. Two related traps: `logic [3:0] s = a + b;` with a = b = 9 gives 18 mod 16 = 2, but if `s` is 5 bits wide the result is 18. And an oversized literal is cut from the left without an error in many tools (a lint tool such as Verilator catches it).

### Continuous assignment and always blocks

There are three ways to describe logic, and each maps to a different hardware idea.

**`assign`** drives a net or `logic` signal continuously from an expression. It is purely combinational, as in the multiplexer above.

**`always_comb`** describes combinational logic with statements, such as `if` and `case`, whose result is computed whenever any input changes. It infers its own complete sensitivity list, executes once at time zero so the outputs are correct at the start of simulation, and tells tools that you intended combinational logic so they can warn if you built a latch. Sutherland and Mills recommend it over the older `always @(*)`, which in some corner cases infers different sensitivity lists in simulation and synthesis. Assignments inside use **blocking** assignment `=`.

**`always_ff @(posedge clk)`** describes flip-flops. The sensitivity list names the clock edge, and an asynchronous reset if there is one, because "tools cannot infer the clock name and clock edge from the body". Assignments inside use **nonblocking** assignment `<=`.

```figure
id: always-blocks-to-hardware
kind: schematic
what: Three small side-by-side panels. Panel 1: "assign y = a & b;" drawn as an AND gate. Panel 2: always_comb with an if/else on sel drawn as a 2:1 multiplexer with no storage. Panel 3: always_ff @(posedge clk) with "q <= d;" drawn as a D flip-flop with a clock triangle, and the variant with "if (rst) q <= '0; else if (en) q <= d;" drawn as the same flip-flop with a reset gate and an enable multiplexer in front of D.
teaches: Which hardware each of the three code forms produces, and where the reset and enable of a register come from.
```

### Blocking and nonblocking assignment

A **blocking** assignment (`=`) takes effect immediately, and the next statement sees the new value, as in software. A **nonblocking** assignment (`<=`) evaluates its right-hand side now, but updates the left-hand side later, at the end of the current simulation time step. All the right-hand sides in a clock edge are read before any left-hand side changes, which is exactly how flip-flops behave: every flip-flop samples its input at the same moment.

Cummings' rules, which are followed by most RTL style guides, are: use nonblocking assignments in sequential blocks (his guideline 1); use blocking assignments in combinational `always` blocks (guideline 3); do not mix them in the same block (guideline 5); and do not assign the same variable from more than one always block (guideline 6).

The difference is visible in a shift register. Here is the right way, with nonblocking assignments, for a 3-stage shift register:

```systemverilog
always_ff @(posedge clk) begin
  q1 <= d;
  q2 <= q1;
  q3 <= q2;
end
```

At each edge `q2` takes the old value of `q1`, so data moves one stage per clock. Now swap in blocking assignments:

```systemverilog
always_ff @(posedge clk) begin
  q1 = d;
  q2 = q1;
  q3 = q2;
end
```

Now `q1 = d` happens first, then `q2 = q1` reads the new value, which is `d`, and `q3` too. At every edge all three take `d`: this is three copies of one register, not a shift register. I traced both with a model of the two semantics for the input 1, 0, 1, 1, 0. The nonblocking version gives (q1, q2, q3) = (1,0,0), (0,1,0), (1,0,1), (1,1,0), (0,1,1). The blocking version gives (1,1,1), (0,0,0), (1,1,1), (1,1,1), (0,0,0). The same effect explains a swap: `a <= b; b <= a;` in a clocked block exchanges the two values, but `a = b; b = a;` leaves both equal to the old `b`.

```figure
id: blocking-vs-nonblocking-waveform
kind: waveform
what: Five clock cycles. Rows: clk, d with the values 1,0,1,1,0 changing just after each rising edge, then q1, q2, q3 for the nonblocking version (each a one-clock-delayed copy of the one before, showing 1,0,1,1,0 then 0,1,0,1,1 then 0,0,1,0,1) and, below, q1, q2, q3 for the blocking version (all three identical to d after each edge). A bracket marks the blocking version as "one register, three copies".
teaches: What a nonblocking shift register does at each edge versus the collapsed result of blocking assignments, using the same input.
```

### if, case and the rule for complete assignment

`if`/`else` and `case` describe selection and become multiplexers and decoders. The rule that matters in `always_comb` is: **every output must be assigned a value on every path through the block**. If a path leaves an output unassigned, the language says it keeps its previous value, and the only hardware that keeps a previous value is a latch.

Sutherland and Mills show the classic example, which makes a latch:

```systemverilog
always_comb
  if (a) c = b;
```

When `a` is 1, `c` follows `b`. When `a` is 0, `c` must hold, so synthesis builds a latch, and the paper shows Design Compiler's warning that "Netlist for always_comb block contains a latch". The fix is to give every output a default at the top of the block, then override it:

```systemverilog
always_comb begin
  c = 1'b0;
  if (a) c = b;
end
```

The same bug appears with `case` statements that do not cover every value and have no `default`, and with outputs that are assigned in some branches only. The "default value at the top" pattern removes the whole class. The `unique` and `priority` modifiers on `case` add run-time checks that a match exists, which Sutherland and Mills describe as built-in checking against these errors.

### X in simulation

An X that reaches an `if` condition does not stop anything: the standard says an `if` whose condition is x or z counts as false, so the `else` branch executes. A design can pass simulation by taking the `else` branch when it should have flagged an uninitialised signal. The conditional operator `s ? a : b` behaves differently: with an ambiguous `s`, the standard combines `a` and `b` bit by bit, giving X in every bit where they differ. So the two forms give different results for the same unknown, and you cannot assume simulation will make a missing reset obvious. Reset every state register, and watch for X on outputs in the waveform.

## Worked examples

Each example below is described, then shown as code, then mapped to hardware. None of the code was compiled for this course (no simulator was available), so each snippet was re-read as a compiler would, checking widths, port lists and assignment types. Treat them as patterns to type in and simulate yourself.

### A 4-to-1 multiplexer

```systemverilog
module mux4 #(parameter int W = 8) (
  input  logic [W-1:0] d0, d1, d2, d3,
  input  logic [1:0]   sel,
  output logic [W-1:0] y
);
  always_comb begin
    case (sel)
      2'd0:    y = d0;
      2'd1:    y = d1;
      2'd2:    y = d2;
      default: y = d3;
    endcase
  end
endmodule
```

Hardware: one 4:1 multiplexer per bit, W of them, sharing `sel`. The `default` covers `sel = 3` and also any X or Z in `sel`, so every path assigns `y` and no latch results.

### An 8-bit adder with carry

```systemverilog
module add8 (
  input  logic [7:0] a, b,
  input  logic       cin,
  output logic [7:0] sum,
  output logic       cout
);
  assign {cout, sum} = a + b + cin;
endmodule
```

The left-hand side is a 9-bit concatenation, so by the width rule the right-hand side is evaluated in 9 bits and the carry is kept. For a = 200, b = 100, cin = 0 the sum is 300, and since 300 = 256 + 44, `cout` is 1 and `sum` is 44. Hardware: an 8-bit adder, which the tool may build as a ripple or faster carry structure depending on the target. If you wrote `assign sum = a + b + cin;` and dropped the carry, the code would compile and lose it silently.

### A register with synchronous reset and enable

```systemverilog
module reg_en #(parameter int W = 8) (
  input  logic         clk, rst, en,
  input  logic [W-1:0] d,
  output logic [W-1:0] q
);
  always_ff @(posedge clk) begin
    if (rst)     q <= '0;
    else if (en) q <= d;
  end
endmodule
```

Hardware: W flip-flops. The priority is the order of the `if` chain: reset wins over enable. When neither is true `q` keeps its value, which is what a flip-flop does anyway, so no latch results (in `always_ff` the missing `else` is correct). The reset is **synchronous**, since it is checked only at the clock edge. For an **asynchronous** reset you list it in the sensitivity list, `always_ff @(posedge clk or posedge rst)`, and the reset takes effect immediately. The clocking chapter covers when each kind is appropriate.

### A modulo-N tick counter

```systemverilog
module tick_counter #(parameter int N = 12000) (
  input  logic clk, rst,
  output logic tick
);
  localparam int W = $clog2(N);
  logic [W-1:0] count;

  assign tick = (count == N - 1);

  always_ff @(posedge clk) begin
    if (rst || tick) count <= '0;
    else             count <= count + 1'b1;
  end
endmodule
```

This is the counter from the previous chapter. `$clog2(N)` is a constant function that returns the number of bits needed: for N = 12 000 it is 14, matching the earlier calculation (2<sup>13</sup> = 8192 is too small, 2<sup>14</sup> = 16 384 is enough). `tick` is high for one clock when `count` reaches N − 1 = 11 999, and the next edge wraps to 0. The code needs N ≥ 2: for N = 1, `$clog2(1)` is 0 and the vector would have zero width. Used with a 12 MHz clock, it gives a 1 ms tick. Use `tick` as an enable on other registers, not as a clock.

### A state machine: the 1011 detector

This is the Mealy detector from the previous chapter, with the same Gray-style state codes (S0 = 00, S1 = 01, S10 = 11, S101 = 10) and the same transition table.

```systemverilog
module detect1011 (
  input  logic clk, rst, x,
  output logic z
);
  typedef enum logic [1:0] {
    S0   = 2'b00,
    S1   = 2'b01,
    S10  = 2'b11,
    S101 = 2'b10
  } state_t;

  state_t state, next;

  always_ff @(posedge clk) begin
    if (rst) state <= S0;
    else     state <= next;
  end

  always_comb begin
    next = state;
    z    = 1'b0;
    case (state)
      S0:   if (x)  next = S1;
      S1:   if (!x) next = S10;
      S10:  next = x ? S101 : S0;
      S101: begin
              if (x) begin
                next = S1;
                z    = 1'b1;
              end else begin
                next = S10;
              end
            end
      default: next = S0;
    endcase
  end
endmodule
```

This is the standard two-block FSM style, the one in Cummings' FSM paper: a clocked block for the state register (nonblocking) and a combinational block for the next state and the output (blocking). The line `next = state;` and `z = 1'b0;` at the top are the defaults that prevent latches. The `enum` gives the states names and the tool a chance to check that only legal labels are assigned. The `default` branch is unreachable here because all four codes are used; in a machine with unused codes it is the recovery path. The output `z` depends on `x`, so this is a Mealy output, high in the same cycle as the last 1 of the pattern, as in the earlier trace.

```figure
id: fsm-code-to-hardware
kind: diagram
what: The detect1011 module drawn as two coloured blocks matching the code. A box "always_ff" containing the 2-bit state register (two D flip-flops with clk and synchronous rst) outputs "state" to a box "always_comb" containing the next-state and output logic (labelled with the case statement), which takes x and state and outputs "next" (fed back to the flip-flops' D inputs) and z. Dashed outlines mark the "two always blocks" and arrows are labelled with the line of code that creates each block.
teaches: How the two-block FSM coding style splits into exactly the register and the combinational logic of the FSM block diagram.
```

### A register file

```systemverilog
module regfile #(
  parameter int W     = 32,
  parameter int DEPTH = 32
) (
  input  logic                     clk, we,
  input  logic [$clog2(DEPTH)-1:0] waddr, raddr1, raddr2,
  input  logic [W-1:0]             wdata,
  output logic [W-1:0]             rdata1, rdata2
);
  logic [W-1:0] mem [0:DEPTH-1];

  always_ff @(posedge clk) begin
    if (we) mem[waddr] <= wdata;
  end

  assign rdata1 = mem[raddr1];
  assign rdata2 = mem[raddr2];
endmodule
```

Hardware: a memory with one write port (clocked) and two read ports (combinational). With the default sizes it has 32 × 32 = 1024 bits and the two read ports, which you counted in the memory chapter as 1984 two-input multiplexers if built from flip-flops. Whether a tool builds it from flip-flops, small LUT-based RAM or a block RAM depends on the target and on whether the read is combinational, as here, or clocked. The FPGA chapter returns to that choice. The array has no reset, so in simulation every word reads as X until written, a useful way to catch reads of uninitialised data.

### Replicating structure with generate

```systemverilog
module bit_reverse #(parameter int N = 8) (
  input  logic [N-1:0] a,
  output logic [N-1:0] y
);
  genvar i;
  generate
    for (i = 0; i < N; i = i + 1) begin : g_rev
      assign y[i] = a[N-1-i];
    end
  endgenerate
endmodule
```

A `generate for` loop creates N copies of the `assign` at elaboration time, which is before any simulation. It is not a runtime loop: after elaboration N wires exist, here simply reordered. For N = 4, `a = 4'b1101` gives `y = 4'b1011`.

## How to read a Verilog module

You will read far more RTL than you write. A method that works on an unfamiliar file:

1. **Read the port list and parameters first.** Directions and widths tell you what the box does at its boundary. Identify the clock, the reset (and its polarity: names like `rst_n` or `rstn` are active low) and the data interfaces.
2. **Look at the declarations**: internal `logic` signals, `typedef enum` types and arrays. An array of words is a memory. An `enum` is a state machine.
3. **Classify every statement.** `assign` is combinational wiring. `always_comb` is combinational logic. `always_ff` is a register. Each `always_ff` target is a flip-flop. Count them.
4. **Find the clock and reset of each `always_ff`.** If two blocks use different clocks, you are looking at a clock-domain crossing, which needs the care described in the clocks chapter.
5. **Check assignment types.** `<=` belongs in `always_ff`, `=` in `always_comb`. Anything else is a style bug or a simulation hazard.
6. **Follow instances.** A line `name #(...) inst (.port(signal), ...);` places a sub-module. Read ports by name, and open the sub-module only if you need to.
7. **Sketch the hardware.** One box per `always_ff` and per `always_comb`, one wire per signal. If you cannot, you do not yet understand the module.

## Classic bugs

| Bug | What happens | How to catch it |
|---|---|---|
| Inferred latch | An output is not assigned on every path of a combinational block | `always_comb` plus a lint or synthesis warning; assign defaults at the top |
| Incomplete `case` | Unlisted values hold the old output (a latch) or give X | `default` branch; `unique case` |
| Mixed assignment styles | Race conditions in simulation; results differ between simulators | Use `<=` in `always_ff` and `=` in `always_comb`, never both in one block |
| Width mismatch | Silent truncation or padding | Lint (Verilator reports width warnings), and use named port connections |
| Overflow in a narrow context | Carry lost, as in `(a + b) >> 1` | Make the left-hand side or an operand wide enough |
| Unsized literals in arithmetic | The expression silently becomes 32 bits or more | Size literals: `1'b1`, `8'd10` |
| Multiple drivers | Two blocks assign the same signal | One driver per signal (Cummings guideline 6) |
| Missing reset | State is X in simulation, random in hardware | Reset every state register, check X in the waveform |
| Typos making new nets | A misspelt signal name can become a new one-bit wire | Start files with a `default_nettype none` directive |

The directive in the last row looks like this, at the top of the file:

```systemverilog
`default_nettype none
```

It makes an undeclared name an error instead of an implicit 1-bit wire. (Some third-party code depends on implicit nets, so restore it with `` `default_nettype wire `` at the end of your file.)

## SystemVerilog additions and other languages

SystemVerilog gives RTL four things worth using now. `logic` replaces `reg` and `wire`. `always_comb` and `always_ff` document intent and let tools check it. `enum` gives states names and stronger checking, since Sutherland and Mills note that an enumerated variable can only be assigned a label from its own list. `typedef` and packed `struct` group signals, such as a bundle of a valid bit and a data field, into one name. **Interfaces** bundle a whole group of ports, such as a bus, into one connection. Yosys supports interfaces partially and requires named connections, and its documentation notes that its enums are not strongly typed. Packages hold shared types and constants.

Other languages generate or replace Verilog. **VHDL** is the other standard HDL, with a strongly typed syntax of its own. **Chisel** is a hardware construction language built on Scala that generates Verilog through the FIRRTL compiler. **SpinalHDL** is also Scala-based and "generates VHDL/Verilog files". **Amaranth** is a Python library for register-transfer-level modelling that can be simulated, synthesized through Yosys or converted to Verilog. **High-level synthesis (HLS)** tools, such as AMD's Vitis HLS, take C or C++ code and produce RTL. Each trades control for productivity, and an AI hardware team commonly mixes them. All of them end in RTL that you will have to read in the end, which is why this chapter comes first.

## The open toolchain

You can check everything in this chapter with free tools. Three matter:

- **Icarus Verilog** is a compiler and runtime: `iverilog` compiles to an intermediate format and `vvp` runs it. Its getting-started page shows the pattern: `iverilog -o hello hello.v` then `vvp hello`. Adding `-g2012` selects the 2012 standard, whose SystemVerilog support its documentation says is still being completed.
- **Verilator** "converts Verilog and SystemVerilog hardware description language designs into a C++ or SystemC model" and "is not a traditional simulator but a compiler". It can also act as a **linter**: `verilator --lint-only` "check[s] the files for lint violations only", and `-Wall` adds stylistic messages. It is two-state by default (its four-state mode is "experimental, for developer use only"), so it will not show you X.
- **Yosys** is "an open source framework for RTL synthesis". Reading a design with `read_verilog -sv`, then running `synth` and `stat`, prints how many gates, multiplexers and flip-flops it became. That is the quickest way to see what your code built, and to check how many flip-flops the counter above became (you expect 14).

Linting should be part of every edit: run it before you simulate. The simulation chapter picks up from here with testbenches and waveforms.

## Common mistakes

- **Thinking in sequence.** Statements outside an `always` block do not run in order. Statements inside an `always_comb` do, but the result is one circuit.
- **Using `=` in clocked blocks or `<=` in combinational blocks.** Follow the Cummings rules every time, even where it seems to work.
- **Leaving a branch unassigned.** Put defaults at the top of `always_comb`.
- **Trusting a clean simulation as proof of correct hardware.** Latches, width loss and X-hiding behaviour all survive simulation.
- **Using `initial` or `#delay` in design code.** These are simulation constructs and may be ignored or rejected by synthesis.
- **Using 2-state types in RTL.** `bit` and `int` hide X, which is how missing resets go unnoticed.
- **Letting the language size your constants.** Write `4'd10`, not `10`, in arithmetic that matters.
- **Positional port connections.** A swapped pair of equal-width signals compiles cleanly.
- **Assuming all tools accept all of SystemVerilog.** Check each tool's documentation.

## Check yourself

<details><summary>1. What hardware does `always_ff @(posedge clk) if (en) q <= d;` make, and why is there no latch even though `q` is not assigned when `en` is 0?</summary>

It makes a D flip-flop with an enable: a multiplexer in front of D that feeds back Q when `en` is 0, and passes `d` when `en` is 1. The flip-flop holds its value between clock edges anyway, so "not assigned" means "keep the old value", which is exactly what the flip-flop already does. In `always_comb` the same missing branch would have no storage to rely on, so the tool would have to insert a latch.
</details>

<details><summary>2. For 16-bit `a` = 50 000 and `b` = 20 000, what do `answer = (a + b) >> 1;` and `answer = (a + b + 0) >> 1;` give, if `answer` is 16 bits?</summary>

The true sum is 70 000. In the first form the addition happens in 16 bits: 70 000 − 65 536 = 4464, and 4464 >> 1 = 2232. In the second, the integer 0 makes the addition at least 32 bits wide, so the sum is 70 000 and 70 000 >> 1 = 35 000. 35 000 fits in 16 bits, so `answer` is 35 000.
</details>

<details><summary>3. What is `{2'b10, {3{1'b1}}, 1'b0}`, and what is its width?</summary>

`{3{1'b1}}` is 3'b111. Concatenating 2'b10, 3'b111 and 1'b0 gives 6'b101110, which is 6 bits (2 + 3 + 1) and has the value 46.
</details>

<details><summary>4. A teammate writes `always_comb begin case (state) A: next = B; B: next = C; endcase end` for a machine with states A, B, C and D. What is wrong, and what is the fix?</summary>

The case has no entry for C or D, and there is no default, so `next` is not assigned for those states. The block now has to remember the old value of `next`, so synthesis infers a latch (and a lint tool or an `always_comb` check will warn). The fix is a default assignment at the top, `next = state;` or a reset state, and a `default:` branch.
</details>

<details><summary>5. In a clocked block, `a <= b; b <= a;` with a = 3 and b = 7 before the clock edge. What are a and b after it, and what if the assignments are blocking?</summary>

Nonblocking: both right-hand sides are read before either update, so a becomes 7 and b becomes 3, a swap. Blocking: `a = b` makes a = 7, then `b = a` reads the new a, so b = 7. Both end up 7.
</details>

<details><summary>6. An `if (sel)` selects between two sources, and `sel` is X because of a missing reset. What does simulation do, and why can that hide the bug?</summary>

The standard treats an X condition in an `if` as false, so simulation silently takes the `else` branch. The output looks well-defined (no X appears), so the missing reset does not show in the waveform of that output. With the conditional operator `sel ? a : b` the result would have been X wherever `a` and `b` differ, which makes the problem visible.
</details>

## Go deeper

**Do it.** Install Icarus Verilog, Verilator and Yosys (all free and packaged for Linux, macOS and Windows environments). Type in the modules above, run `verilator --lint-only -Wall` on each, then run `yosys -p "read_verilog -sv file.sv; synth -top module_name; stat"` and read the cell counts. Break each module on purpose (remove the default from the mux, drop the carry from the adder, swap `<=` for `=` in the shift register) and see which tool complains. The next chapter shows how to prove the behaviour with a testbench.

**Read.** Sutherland and Mills' paper and Cummings' non-blocking paper, both in the sources, are short, practical and still the standard references for these rules. The synthesizable subset is defined by each tool's documentation (for example the Yosys page in the sources). For the language itself, the IEEE 1800 standard is the reference, but it is not a tutorial. For a textbook, Harris and Harris, *Digital Design and Computer Architecture*, teaches the same ideas in both Verilog and VHDL with hardware drawings alongside.

**Where this goes next.** Simulation and testbenches are next. After that you will put the counters and state machines onto an FPGA, and later the CPU chapter builds a full processor out of these modules.
