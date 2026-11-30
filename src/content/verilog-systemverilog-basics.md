---
title: "Verilog and SystemVerilog: hardware as code"
summary: How to describe gates, flip-flops and state machines in Verilog and SystemVerilog, how each line maps to hardware, the synthesizable subset, and the classic bugs that survive simulation.
level: intermediate
minutes: 25
format: lessons
prerequisites: [state-machines-counters, memory-sram-dram]
needs:
  - Arduino code runs one line after another, then loop() starts again | programming-from-zero
  - AND and OR gates and multiplexers compute an output from their inputs | boolean-algebra-combinational
  - a flip-flop copies D to Q only at the rising edge of the clock | latches-flip-flops
  - a latch passes D while enabled and holds its value while not | latches-flip-flops
  - a counter or state machine is a register plus logic | state-machines-counters
reviewed: 2026-11-29
sources:
  - Synthesizing SystemVerilog, Busting the Myth that SystemVerilog is only for Verification (Sutherland and Mills, SNUG 2013) | https://sutherland-hdl.com/papers/2013-SNUG-SV_Synthesizable-SystemVerilog_paper.pdf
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

Every AI chip starts as text. Engineers describe its logic and flip-flops in a **hardware description language (HDL)**, usually Verilog or SystemVerilog, and tools turn that text into gates. It looks like the C you wrote for Arduino, but it is not a list of steps. It is a circuit, written in words.

## What you will be able to do

- Read a short Verilog module and sketch the gates and flip-flops it makes.
- Choose `assign`, `always @*` or `always @(posedge clk)`, with `=` or `<=`.
- Spot an accidental latch, and code that only works in a simulator.

## Every line is a piece of hardware

Arduino C runs one line, then the next, so the order of lines matters. In Verilog each line describes a gate or a wire that exists all the time. Every part works at once, so swapping two lines changes nothing.

```figure
id: code-order-vs-hardware
kind: interactive
what: Two panels. Left, two Arduino C lines inside loop(), x = a & b; and y = x | c;, each showing the value it produced on the last pass. Right, the same two lines as Verilog assign statements, drawn underneath as an AND gate feeding an OR gate, with clickable inputs a, b, c and wires coloured by value. Clicking either line swaps the two lines in both panels. Clicking an input runs one pass of loop() in C; a Run loop() again button runs another. Readouts give y from C and from the circuit, and a panel says whether they agree.
teaches: In C the order of lines is part of the program, so swapped lines can read an old value; Verilog lines describe hardware that all works at once, so their order does not matter.
```

<details class="more"><summary>More detail: the two rules of the mindset, RTL, and where the languages come from</summary>

An HDL describes **structure** (which blocks connect to which) and **concurrent behaviour** (what each block computes whenever its inputs change). Two ideas organise everything:

- **Everything exists at once.** Three `assign` statements and two `always` blocks are five circuits working at the same time. The order you write them in does not matter.
- **Time enters only through clocks.** A value is held between clock edges because a flip-flop stores it. If you do not describe a flip-flop, you have not described storage.

Chip designers write **register-transfer level (RTL)** code: text that says which registers exist and what logic computes each register's next value. The multiply-accumulate unit of a systolic array, the DMA controller that fills its buffers, the wrapper around an SRAM block and the CPU that runs the driver are all written this way, in Verilog or SystemVerilog or generated from a higher-level language. Simulators, synthesis tools, FPGA (field-programmable gate array) toolchains and the chip flow all take it as input.

**Verilog** is the older language, standardised as IEEE 1364 (the last version is 1364-2005). **SystemVerilog** extends it. It began as a donation to Accellera in 2002, became IEEE 1800-2005, and in 2009 was merged with the Verilog standard, giving IEEE 1800-2009. Later revisions are 1800-2012, 1800-2017 and 1800-2023. The Wikipedia article puts it as "Verilog is a subset of SystemVerilog". The IEEE copy read for this chapter is the 2017 text.

For design, SystemVerilog adds `logic`, `always_comb`, `always_ff`, `enum`, `struct`, packages and interfaces. For verification it adds classes, constrained randomisation and assertions. Tool support is uneven: Yosys accepts SystemVerilog through `read_verilog -sv` and lists which parts it supports, and the Icarus Verilog documentation says its SystemVerilog support, enabled by `-g2009` or `-g2012`, "is ongoing". Always check the tool you will use.

</details>

## A module is a box with pins

A **module** is one block of hardware, from `module` to `endmodule`. Its **ports** are its pins, each an `input` or an `output`. A `wire` is a connection, and `assign` joins a wire to some logic for good: it becomes a gate.

```figure
id: verilog-module-to-hardware
kind: interactive
what: Left, the eight lines of a module and_or with inputs a, b, c, output y, an inside wire x, assign x = a & b; and assign y = x | c;. Right, the hardware as a box labelled and_or with four pins, an AND gate feeding the OR gate through x, and clickable input switches. Clicking a line outlines the part it makes (the box, the pins, the inside wire or one of the gates) and a panel explains it.
teaches: That module and endmodule draw a box, ports are its pins, wire is a connection inside it, and each assign is a gate that is always working.
```

<details class="more"><summary>More detail: buses, parameters, using a module inside another, numbers and widths</summary>

**Buses and parameters.** A **vector** is a multi-bit signal, such as `logic [7:0] data`, where bit 7 is the most significant. **Parameters** make a module reusable: `parameter int W = 8` is a constant that can be overridden when the module is used. Here is a 2-to-1 multiplexer of any width, in SystemVerilog:

```systemverilog
module mux2 #(parameter int W = 8) (
  input  logic [W-1:0] a, b,
  input  logic         sel,
  output logic [W-1:0] y
);
  assign y = sel ? b : a;
endmodule
```

Placing a copy inside a parent module (an **instance**), with named connections so that a wrong order cannot swap signals silently:

```systemverilog
mux2 #(.W(16)) u_pick (.a(x_in), .b(y_in), .sel(use_y), .y(chosen));
```

`u_pick` is the instance name and `#(.W(16))` overrides the parameter. The parent must declare `x_in`, `y_in` and `chosen` as 16-bit signals and `use_y` as 1 bit. If a connected signal has the wrong width, many tools still compile it, padding or truncating silently.

**Copies made by a loop.** A `generate for` loop creates copies of hardware before simulation starts. It is not a loop that runs over time:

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

After elaboration N wires exist, here simply reordered. For N = 4, `a = 4'b1101` gives `y = 4'b1011`.

**Numbers.** A literal is written `<size>'<base><digits>`: `4'b1010` is 4 bits of binary 1010 (decimal 10), `8'hA5` is 8 bits, `8'b10100101` (decimal 165), and `12'd300` is 12 bits of decimal 300. The IEEE standard says that if the digits do not fit the size, the number is "truncated from the left": `4'd18` is 4'b0010, which is 2. An unsized literal such as `5` is "at least 32" bits wide. `'0` and `'1` are SystemVerilog fill literals that set every bit, so `q <= '0;` clears a register of any width.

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

Examples: `{4'b1011, 4'b0110}` is `8'b10110110`; `{4{1'b1}}` is `4'b1111`; `8'hA5 >> 2` is `8'h29`; for a signed 8-bit value with the same bits (decimal −91), `>>> 2` gives −23, which is `8'hE9`.

**Widths: the source of many silent bugs.** The width of an expression depends on its operands and on the left-hand side of the assignment. The standard: interim results "shall take the size of the largest operand (in case of an assignment, this also includes the left-hand side)". With 16-bit `a`, `b` and `answer`, `answer = (a + b) >> 1;` computes `a + b` in 16 bits. With a = 40 000 and b = 30 000 the true sum is 70 000, but 16 bits hold only 70 000 − 65 536 = 4464, and `4464 >> 1` is 2232, not 35 000. Adding an integer zero forces at least 32-bit arithmetic: `answer = (a + b + 0) >> 1;`. Likewise `logic [3:0] s = a + b;` with a = b = 9 gives 18 mod 16 = 2.

The same rule keeps a carry when you ask for it:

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

The left-hand side is 9 bits, so the sum is computed in 9 bits. For a = 200, b = 100, cin = 0 the sum is 300 = 256 + 44, so `cout` is 1 and `sum` is 44. Writing `assign sum = a + b + cin;` would compile and lose the carry silently.

</details>

## always blocks: logic now, or at the clock edge

An `always` block holds lines that run when something happens. `always @*` runs whenever an input changes: plain logic, written with `=`. `always @(posedge clk)` runs only at the clock's rising edge: a flip-flop, written with `<=`. Signals set inside `always` are declared `reg`, even when they are not registers.

```figure
id: always-blocks-to-hardware
kind: interactive
what: The expression a & b written three ways, assign y1 = a & b;, always @* y2 = a & b; and always @(posedge clk) q <= a & b;, with the declarations wire y1; and reg y2, q;. The hardware is drawn beside it in three rows sharing clickable inputs a and b: an AND gate to y1, an AND gate to y2, and an AND gate feeding a D flip-flop whose clock input comes from a clickable clock pulse. Clicking a line of code outlines its row. A waveform underneath records a, b, clk, y1, y2 and q for the last ten actions.
teaches: assign and always @* both make a gate that follows its inputs at once; always @(posedge clk) makes a flip-flop whose output changes only at the rising clock edge; reg does not mean register.
```

<details class="more"><summary>More detail: wire, reg and logic, the SystemVerilog spellings, and three register patterns</summary>

**wire, reg and logic.** A `wire` is a connection that something must drive all the time: an `assign`, an instance's output or an input port. A `reg` is a variable that holds whatever an `always` (or `initial`) block last wrote into it, and an `assign` cannot drive it. The name misleads: a `reg` becomes a flip-flop only when it is written at a clock edge. Ports are wires unless declared otherwise, so an output set inside an `always` block is written `output reg y`. SystemVerilog's `logic` replaces both: a `logic` signal may be driven by one `assign` or written by procedural code, and the tool works out which. Sutherland and Mills recommend `logic` for almost all declarations, and avoiding the two-state types such as `bit` and `int` in RTL, because they can hide simulation and synthesis mismatches.

**always_comb and always_ff.** SystemVerilog adds two stricter forms. `always_comb` infers its own complete sensitivity list, runs once at time zero so outputs are right from the start, and tells tools you meant combinational logic, so they can warn if you built a latch. Sutherland and Mills recommend it over `always @*`, which in some corner cases infers different sensitivity lists in simulation and synthesis. `always_ff @(posedge clk)` marks a flip-flop block; its sensitivity list must name the clock edge, and an asynchronous reset if there is one, because "tools cannot infer the clock name and clock edge from the body".

**A register with reset and enable.**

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

W flip-flops. The order of the `if` chain sets the priority: reset wins over enable. When neither is true `q` keeps its value, which a flip-flop does anyway, so the missing `else` makes no latch here. This reset is **synchronous** (checked only at the clock edge). For an **asynchronous** reset, list it in the sensitivity list, `always_ff @(posedge clk or posedge rst)`, and it acts at once.

**A modulo-N tick counter**, the counter from the counters and state machines chapter:

```systemverilog
module tick_counter #(parameter int N = 12000) (
  input  logic clk, rst,
  output logic tick
);
  localparam int W = $clog2(N);
  logic [W-1:0] count;

  assign tick = (count == W'(N - 1));   // W'(...) sizes N - 1 to W bits, like count

  always_ff @(posedge clk) begin
    if (rst || tick) count <= '0;
    else             count <= count + 1'b1;
  end
endmodule
```

`$clog2(N)` returns the number of bits needed: for N = 12 000 it is 14 (2<sup>13</sup> = 8192 is too small, 2<sup>14</sup> = 16 384 is enough). `tick` is high for one clock when `count` reaches 11 999, and the next edge wraps to 0. With a 12 MHz clock that is a 1 ms tick. The code needs N ≥ 2: `$clog2(1)` is 0, a zero-width vector. Use `tick` as an enable on other registers, not as a clock.

**A register file**, with one clocked write port and two combinational read ports:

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

With the default sizes it holds 32 × 32 = 1024 bits; built from flip-flops, the two read ports need the 1984 two-input multiplexers counted in the memory chapter. Whether a tool builds it from flip-flops, small LUT-based RAM or a block RAM depends on the target and on whether the read is combinational, as here, or clocked. The array has no reset, so in simulation every word reads as X until written.

</details>

## In a clocked block, use non-blocking assignment

With **non-blocking** `<=`, every flip-flop reads the old values first, then all of them update together, as real flip-flops do. With **blocking** `=`, each line sees the line above already changed, and a shift register (a chain of flip-flops) collapses into three copies of one. The drawing writes `always_ff`, SystemVerilog's stricter name for `always @(posedge clk)`.

```figure
id: blocking-vs-nonblocking-waveform
kind: waveform
what: Two clocked blocks with the same three lines, q1 from d, q2 from q1 and q3 from q2, one written with <= and one with =, each drawn as the three flip-flops it builds; the <= version is a chain, the = version has all three fed from d. Below, a waveform over five clock edges with rows clk, d and the three registers of each version, and the register values printed in every cycle. The value of d before each edge is a clickable box (the chapter input is 1, 0, 1, 1, 0), and clicking a cycle shows the registers after that edge in both drawings.
teaches: What a nonblocking shift register does at each edge versus the collapsed result of blocking assignments, using the same input.
```

<details class="more"><summary>More detail: the exact rules, a swap, and a state machine in two blocks</summary>

A **blocking** assignment (`=`) takes effect immediately, and the next statement sees the new value, as in software. A **nonblocking** assignment (`<=`) evaluates its right-hand side now but updates the left-hand side at the end of the current simulation time step. So all right-hand sides at a clock edge are read before any left-hand side changes.

Cummings' rules, followed by most RTL style guides: use nonblocking assignments in sequential blocks (his guideline 1); use blocking assignments in combinational `always` blocks (guideline 3); do not mix them in one block (guideline 5); and do not assign the same variable from more than one `always` block (guideline 6).

For the input 1, 0, 1, 1, 0 the nonblocking shift register gives (q1, q2, q3) = (1,0,0), (0,1,0), (1,0,1), (1,1,0), (0,1,1). The blocking version gives (1,1,1), (0,0,0), (1,1,1), (1,1,1), (0,0,0). The same effect explains a swap: `a <= b; b <= a;` in a clocked block exchanges the two values, but `a = b; b = a;` leaves both equal to the old `b`.

**A state machine in two blocks.** This is the Mealy 1011 detector from the counters and state machines chapter, with the same state codes (S0 = 00, S1 = 01, S10 = 11, S101 = 10):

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
      S10:  if (x) next = S101; else next = S0;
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

A clocked block holds the state register (nonblocking) and a combinational block computes the next state and the output (blocking): the register and the logic of the FSM (finite state machine) block diagram, one block each. The lines `next = state;` and `z = 1'b0;` are defaults that prevent latches. The `enum` names the states, and Sutherland and Mills note that an enumerated variable can only be assigned a label from its own list. The `default` branch is unreachable here because all four codes are used; with unused codes it is the recovery path. `z` depends on `x`, so it is a Mealy output.

</details>

## A missing else builds a latch

In `always @*`, every output needs a value on every path. If `en` is 0 and no line sets `y`, then `y` must keep its old value, and the hardware that keeps a value is a **latch**: storage you did not ask for. Set every output in every branch, or give it a default first.

```figure
id: missing-else-latch
kind: interactive
what: An always @* block, if (en) y = d; else y = 1'b0;, whose two else lines can be clicked to take them out or put them back. Beside it the hardware: an AND gate of en and d with the else, a latch with D and en inputs without it, with clickable inputs d and en and the output y. A waveform underneath shows en, d, y with the else and y without the else for the same recorded inputs, starting with d to 1, en to 1, en to 0 and d to 0, where the latch keeps y at 1.
teaches: An output left unset on some path of a combinational block must hold its old value, so synthesis builds a latch; setting it on every path keeps the block plain logic.
```

<details class="more"><summary>More detail: the default-first fix, case statements, X in simulation, and the classic bugs</summary>

Sutherland and Mills show the classic example, which makes a latch, and Design Compiler's warning that "Netlist for always_comb block contains a latch":

```systemverilog
always_comb
  if (a) c = b;
```

The fix is a default at the top of the block, then an override:

```systemverilog
always_comb begin
  c = 1'b0;
  if (a) c = b;
end
```

The same bug appears with a `case` that does not cover every value and has no `default`. Here every path assigns `y`:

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

One 4:1 multiplexer per bit. The `default` covers `sel = 3` and any X or Z in `sel`. The `unique` and `priority` modifiers on `case` add run-time checks that a match exists.

In a clocked block a missing `else` is fine: `always @(posedge clk) if (en) q <= d;` is a flip-flop with an enable, because a flip-flop holds its value between edges anyway.

**X in simulation.** A simulator uses four values per bit: 0, 1, X (unknown) and Z (high impedance, nothing driving). An `if` whose condition is X counts as false, so the `else` branch runs and the unknown can vanish. The conditional operator `s ? a : b` with an unknown `s` combines `a` and `b` bit by bit, giving X wherever they differ. So a missing reset is not always visible. Reset every state register.

| Bug | What happens | How to catch it |
|---|---|---|
| Inferred latch | An output is not assigned on every path of a combinational block | `always_comb` plus a lint or synthesis warning; defaults at the top |
| Incomplete `case` | Unlisted values hold the old output (a latch) or give X | `default` branch; `unique case` |
| Mixed assignment styles | Races in simulation; results differ between simulators | `<=` in clocked blocks, `=` in combinational ones, never both in one block |
| Width mismatch | Silent truncation or padding | Lint (Verilator reports width warnings), named port connections |
| Overflow in a narrow context | Carry lost, as in `(a + b) >> 1` | Make the left-hand side or an operand wide enough |
| Unsized literals in arithmetic | The expression silently becomes 32 bits or more | Size literals: `1'b1`, `8'd10` |
| Multiple drivers | Two blocks assign the same signal | One driver per signal (Cummings guideline 6) |
| Missing reset | State is X in simulation, random in hardware | Reset every state register |
| Typos making new nets | A misspelt name becomes a new one-bit wire | Start files with `` `default_nettype none `` |

The last directive makes an undeclared name an error instead of an implicit 1-bit wire. Some third-party code depends on implicit nets, so restore it with `` `default_nettype wire `` at the end of your file.

</details>

## Design code and testbench code

Only part of Verilog can become hardware: the **synthesizable** part, which a **synthesis** tool turns into gates and flip-flops. A **testbench** is Verilog that only a simulator runs. It starts from an `initial` block, waits with `#10` and prints with `$display`. A chip can do none of these.

```figure
id: synth-vs-testbench
kind: interactive
what: Two code files. and_or.v is the design, module and_or with assign y = (a & b) | c;. and_or_tb.v is its testbench, with reg a, b, c, wire y, an instance dut of and_or, and an initial block that sets the inputs to 0, waits #10, sets a and b to 1, waits #10, prints with $display and calls $finish. Each line is a button marked ? until clicked, then chip or sim. The drawing shows a dashed outline labelled as running only in a simulator, around the design drawn as a box with its two gates, a timeline of a, b, c and y at t = 0, 10 and 20, and a simulator window printing y = 1. Clicking a line outlines where it lives, and a counter shows how many lines have been sorted.
teaches: Both files are Verilog, but only the design becomes hardware; delays, initial blocks and printing exist only in the simulator that runs the testbench.
```

<details class="more"><summary>More detail: what synthesis does with simulation code, the free tools, and how to read a module</summary>

**The synthesizable subset** is the part a synthesis tool can build. Delays such as `#10` are ignored by synthesis. `$display`, `$finish`, file input and output and random numbers exist only in a simulator. `initial` blocks are for testbenches; some FPGA tools accept one simple use, a register's power-up value (the Yosys notes call this "FPGA-style" initialisation), but a custom chip has no such thing and needs a reset. The next chapter covers testbenches in full.

**The free tools.**

- **Icarus Verilog** compiles with `iverilog` and runs with `vvp`: `iverilog -o hello hello.v` then `vvp hello`. `-g2012` selects the 2012 standard, whose SystemVerilog support is still being completed.
- **Verilator** "converts Verilog and SystemVerilog hardware description language designs into a C++ or SystemC model" and "is not a traditional simulator but a compiler". `verilator --lint-only` "check[s] the files for lint violations only", and `-Wall` adds style warnings. It is two-state by default, so it will not show you X.
- **Yosys** is "an open source framework for RTL synthesis". `read_verilog -sv`, then `synth` and `stat`, prints how many gates, multiplexers and flip-flops your code became. The tick counter above should give 14 flip-flops.

**How to read an unfamiliar module.**

1. Read the ports and parameters first. Find the clock, the reset (names like `rst_n` are active low) and the data.
2. Read the declarations. An array of words is a memory; an `enum` is a state machine.
3. Classify each statement: `assign` and `always @*` (or `always_comb`) are logic, `always @(posedge clk)` (or `always_ff`) is flip-flops.
4. Find the clock of each clocked block. Two different clocks mean a clock-domain crossing.
5. Check the assignments: `<=` in clocked blocks, `=` in combinational ones.
6. Follow instances by port name, and open a sub-module only if you need to.
7. Sketch the hardware. If you cannot, you do not yet understand the module.

**Other languages.** **VHDL** is the other standard HDL, strongly typed. **Chisel** is built on Scala and generates Verilog through the FIRRTL compiler. **SpinalHDL** is also Scala-based and "generates VHDL/Verilog files". **Amaranth** is a Python library for RTL that can be simulated, synthesized through Yosys or converted to Verilog. **High-level synthesis (HLS)** tools, such as AMD's Vitis HLS, turn C or C++ into RTL. All of them end in RTL you will have to read.

</details>

## Common mistakes

- **Reading Verilog as steps.** `assign` lines all work at once; their order on the page does not matter.
- **Mixing up `=` and `<=`.** Use `<=` in `always @(posedge clk)` and `=` in `always @*`.
- **Leaving a path unset in `always @*`.** You get a latch. Give every output a default first.
- **Thinking `reg` means register.** It means "set inside an `always` block". Only a clock edge makes a flip-flop.
- **Putting `#10` or `$display` in design code.** They only work in a simulator; a chip cannot wait or print.

## Check yourself

<details><summary>1. You swap the lines `assign x = a & b;` and `assign y = x | c;`. Does the hardware change? What would change if they were two lines of Arduino C inside loop()?</summary>

The hardware does not change: both lines describe gates that exist and work all the time, an AND gate feeding an OR gate. In C the lines run in order, so with `y = x | c;` first, y uses the x from the previous pass. After an input changes, y is wrong for one pass of loop().
</details>

<details><summary>2. What hardware does `always @(posedge clk) if (en) q <= d;` make? There is no else: why is that not a latch?</summary>

A flip-flop (with an enable): q takes d at a rising clock edge when en is 1. When en is 0 nothing sets q, so q keeps its value, which a flip-flop does anyway between edges. In `always @*` the same missing else has no flip-flop to hold the value, so the tool adds a latch.
</details>

<details><summary>3. A teammate writes `always @* if (sel) y = b;` for a multiplexer. What does it build, and how do you fix it?</summary>

When sel is 0 no line sets y, so y must keep its old value, and synthesis builds a latch. Fix it by setting y on every path: add `else y = a;`, or put a default such as `y = a;` before the `if`.
</details>

<details><summary>4. In `always @* y2 = a & b;`, y2 is declared `reg`. Is it a register?</summary>

No. `reg` only means y2 is set inside an `always` block. `always @*` runs whenever a or b changes, so y2 is a plain AND gate. Only an always block triggered by a clock edge, such as `always @(posedge clk)`, makes a flip-flop.
</details>

<details><summary>5. In a clocked block a = 3 and b = 7 before the edge. What are a and b after the edge with `a <= b; b <= a;`, and with `a = b; b = a;`?</summary>

Non-blocking: both right-hand sides are read before either changes, so a becomes 7 and b becomes 3, a swap. Blocking: `a = b` makes a 7 at once, then `b = a` reads the new a, so b is 7 too.
</details>

<details><summary>6. Someone puts `#5 y = a;` and `$display("done");` inside a design that will become a chip. What does the chip do with them?</summary>

Nothing useful. A chip cannot wait a number of simulator time units or print to a screen: synthesis ignores the delay and has no hardware for `$display`. These lines belong in a testbench, which only a simulator runs.
</details>

<details><summary>Challenge (uses More detail): 7. For 16-bit a = 50 000 and b = 20 000, what do `answer = (a + b) >> 1;` and `answer = (a + b + 0) >> 1;` give, if answer is 16 bits?</summary>

The true sum is 70 000. In the first form the addition happens in 16 bits: 70 000 − 65 536 = 4464, and `4464 >> 1` = 2232. In the second, the integer 0 makes the addition at least 32 bits wide, so the sum is 70 000 and `70000 >> 1` = 35 000, which fits in 16 bits.
</details>

<details><summary>Challenge (uses More detail): 8. What is `{2'b10, {3{1'b1}}, 1'b0}`, and how wide is it?</summary>

`{3{1'b1}}` is `3'b111`. Joining `2'b10`, `3'b111` and `1'b0` gives `6'b101110`: 6 bits (2 + 3 + 1), value 46.
</details>

## Go deeper

**Try it.** Install the free tools Icarus Verilog, Verilator and Yosys. Type in the and_or module, run `verilator --lint-only -Wall` on it, then `yosys -p "read_verilog -sv and_or.v; synth -top and_or; stat"` and count the cells. Then delete the `else` from an `always @*` block and find the latch in the count.

**Read.** Sutherland and Mills, and Cummings (both under Sources), are short and practical. Harris and Harris, *Digital Design and Computer Architecture*, teaches the same ideas with hardware drawings.

**Next chapter:** simulation, testbenches and reading waveforms.
