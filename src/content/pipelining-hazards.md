---
title: Pipelining and hazards
summary: How a five-stage pipeline raises throughput, why dependent instructions, loads and branches break the ideal speedup, how forwarding, stalls and flushes repair it, and how to count cycles and CPI with stalls.
level: intermediate
minutes: 25
format: lessons
prerequisites: [build-a-cpu-verilog]
needs:
  - instructions such as add, lw (load word) and beq | instruction-sets-riscv
  - the single-cycle datapath and its 840 ps clock | datapath-alu
  - the CPU you wrote in Verilog, with its register file and control unit | build-a-cpu-verilog
  - the slowest path between flip-flops sets the clock | clocks-and-timing
reviewed: 2026-11-30
sources:
  - Berkeley CS152 Spring 2026, Lab 1 directed questions (the Sodor 5-stage processor, bypassing and load-use stalls) | https://inst.eecs.berkeley.edu/~cs152/sp26/lab/lab1/directed/
  - Berkeley CS61C Fall 2026, Discussion 9 precheck, RISC-V pipelining and hazards | https://cs61c.org/fa26/pdfs/discussions/disc09/disc09-pre.pdf
  - Tenstorrent tt-isa-documentation, Wormhole B0 "baby" RISC-V cores (pipeline, forwarding, load latency, branch bubble) | https://github.com/tenstorrent/tt-isa-documentation/blob/main/WormholeB0/TensixTile/BabyRISCV/README.md
  - Harris and Harris, Digital Design and Computer Architecture, RISC-V Edition, Chapter 7 slides (illustrative element delays) | https://pages.hmc.edu/harris/class/e85/old/fall21/Chapter_7_Lecture_Slides.pdf
  - The RISC-V Instruction Set Manual, Volume I (Unprivileged), document version 20261126, section 2.1.5 (no delay slots; branch layout advice) | https://github.com/riscv/riscv-isa-manual
---

## Why this matters

The single-cycle CPU from the last chapter finishes one instruction per 840 ps clock while most of its hardware sits idle. **Pipelining** overlaps instructions like an assembly line. AI chips rely on it: a multiply-accumulate unit in a matrix engine is typically a pipeline of a few stages, so it can start a new multiply every cycle.

## What you will be able to do

- Explain why a pipeline raises throughput but makes each instruction slower.
- Find the hazards in a short program and say whether forwarding, a stall or a flush handles each.
- Count the cycles a program takes, and work out its CPI.

## An assembly line for instructions

Split each instruction into five steps and start a new instruction every cycle. **Latency**, the time one instruction takes, gets worse. **Throughput**, the number of instructions finished per second, gets much better.

```figure
id: pipeline-throughput
kind: interactive
what: Two timelines on one time axis from 0 to 5,040 ps. Top lane, one at a time: six 840 ps bars in a row. Bottom lane, pipelined: six staggered rows of five 290 ps stage blocks (IF, ID, EX, MEM, WB, one colour each), each row starting one cycle after the one above. Brackets mark the latency of the first instruction in each lane (840 ps and 1,450 ps). The learner drags an orange time line along the axis; finished bars turn solid and the read-outs count how many instructions each lane has finished.
teaches: Pipelining makes each instruction take longer but finishes one every cycle once full, so six instructions take 2,900 ps instead of 5,040 ps.
```

<details class="more"><summary>More detail: the numbers, and why it is not five times faster</summary>

With the element delays used in the datapath chapter, the pipeline's clock period is 290 ps (worked out in the next lesson). That is 840 / 290 = **2.90 times** faster than the single-cycle clock, not 5 times. Two things eat the difference:

- The stages are uneven. The slowest takes 200 ps, but the average of the five stage delays is (200 + 100 + 170 + 200 + 25) / 5 = 139 ps.
- Every stage pays a 90 ps register overhead.

Latency gets worse: one instruction now takes 5 × 290 = 1,450 ps from fetch to write-back, against 840 ps, because each of its five cycles is as long as the slowest stage.

With no hazards, N instructions take N + 4 cycles: 4 cycles to fill the pipeline, then one finishes every cycle. For 10 instructions that is 14 × 290 = 4,060 ps against 10 × 840 = 8,400 ps, a speedup of 2.07. For 1,000 instructions it is 2.89, close to the clock ratio of 2.90, because the fill cost is spread out.

</details>

## Five stages, with registers between them

The stages are fetch (IF), decode (ID), execute (EX), memory (MEM) and write back (WB). A **pipeline register** between stages holds each instruction's values and control signals. One clock drives every stage, so the slowest stage sets it.

```figure
id: pipeline-datapath
kind: interactive
what: Five stage boxes left to right, IF, ID, EX, MEM, WB, separated by the PC and the IF/ID, ID/EX, EX/MEM and MEM/WB pipeline registers, with a dashed write-back wire from WB to the register file in ID. Each box shows the instruction it holds; clicking the clock moves every instruction one stage on. Below, a bar for each stage shows its delay (200, 100, 170, 200, 25 ps) plus a hatched 90 ps register overhead, against a line at the 290 ps clock period; shorter stages are marked as waiting. Clicking a stage shows its work, its delay and the control signals it uses.
teaches: Five instructions are in flight at once, one per stage, and the slowest stage plus the register overhead sets the clock for every stage.
```

<details class="more"><summary>More detail: what each stage does, and the 290 ps clock</summary>

| Stage | Work | Delay in this model |
|---|---|---|
| IF, instruction fetch | read the instruction at the PC (program counter); compute PC + 4 | 200 ps (instruction memory) |
| ID, instruction decode | decode, read rs1 and rs2, build the immediate | 100 ps (register read; the 70 ps decoder runs alongside) |
| EX, execute | ALU (arithmetic logic unit) operation, address calculation, branch compare | 170 ps (forwarding mux 25 + ALU-input mux 25 + ALU 120) |
| MEM, memory | load or store | 200 ps (data memory) |
| WB, write back | write the result to the register file | 25 ps (result mux), then the register write |

The delays are Harris and Harris's illustrative element delays (clock-to-Q 40 ps, setup 50 ps, multiplexer 25 ps, ALU 120 ps, decoder 70 ps, memory read 200 ps, register-file read 100 ps), the same ones behind the 840 ps single-cycle clock. How they are split into stages is this chapter's model, not a measurement. The clock period must cover the slowest stage plus the register overhead:

T<sub>c</sub> = 40 + 200 + 50 = **290 ps**.

Each pipeline register carries everything the later stages need: data (register values, the immediate, the ALU result), the destination register number, and the control signals. The control unit decodes in ID, but the memory write enable is used in MEM, two stages later, so it rides along in the registers until then. In the figure, `alu_op` and `b_sel` are used in EX, `mem_write` in MEM, and `reg_write` and `result_sel` in WB.

</details>

## Hazards, and forwarding

A **hazard** stops the next instruction from safely going on. The usual one: an instruction needs a register that one just ahead has computed but not yet written back. **Forwarding** sends that result straight from a pipeline register to the ALU.

```figure
id: forwarding-paths
kind: interactive
what: The EX stage. Two 3-input multiplexers feed the ALU; input 0 is the register value from ID/EX, input 1 the EX/MEM result (one instruction ahead), input 2 the MEM/WB value (two instructions ahead), drawn as wires looping back from those registers. A forwarding-unit box above shows its comparisons and drives the selects fwd_a and fwd_b. Three instruction cards, for the instructions in EX, MEM and WB, have clickable opcodes and register numbers; the wires in use light up and real values flow to the ALU, next to what the ALU would see without forwarding. A load one ahead raises a warning that forwarding cannot help.
teaches: Where the forwarding paths come from and go to, which comparisons pick them, and that the newer result wins and x0 is never forwarded.
```

<details class="more"><summary>More detail: the three kinds of hazard, and the forwarding unit</summary>

**Structural hazards** are two instructions needing the same hardware in the same cycle. This pipeline avoids both possible ones by design: separate instruction and data memories, and a register file with separate read and write ports. Adding hardware always removes a structural hazard.

**Data hazards** come from a dependence between instructions. The common one is **read after write (RAW)**. In `add x1, x2, x3` then `sub x4, x1, x5`, the `sub` reads x1 in ID in cycle 3, but the `add` writes it in WB in cycle 5. Two other kinds, **write after read (WAR)** and **write after write (WAW)**, cannot happen here: registers are always read early (ID) and written late (WB), in program order. They appear only when instructions can finish out of order.

**Control hazards** come from branches: the next address is not known until the branch is decided.

The value `sub` needs exists at the end of the `add`'s EX. Two paths cover the cases: from **EX/MEM** (one instruction ahead) and from **MEM/WB** (two ahead). The instruction three ahead is covered by a **write-through** register file: a read of the register being written in the same cycle returns the new value. In the CS61C course's terms, without forwarding and without write-through, a dependent instruction right behind needs 3 stall cycles; with write-through only, 2.

The forwarding unit is a few comparators. The newer producer (EX/MEM) must win when both match. An instruction that writes x0 (such as `add x0, x1, x2`) has `reg_write` set, but x0 must read as zero, so its result is never forwarded.

```verilog
module fwd_unit (
    input  wire       mem_reg_write, wb_reg_write,
    input  wire [4:0] mem_rd, wb_rd,    // destinations one and two instructions ahead
    input  wire [4:0] ex_rs1, ex_rs2,   // sources of the instruction in EX
    output reg  [1:0] fwd_a, fwd_b      // 0: register file, 1: EX/MEM, 2: MEM/WB
);
    always @* begin
        fwd_a = 2'd0;
        if (mem_reg_write && mem_rd != 5'd0 && mem_rd == ex_rs1)    fwd_a = 2'd1;
        else if (wb_reg_write && wb_rd != 5'd0 && wb_rd == ex_rs1)  fwd_a = 2'd2;
        fwd_b = 2'd0;
        if (mem_reg_write && mem_rd != 5'd0 && mem_rd == ex_rs2)    fwd_b = 2'd1;
        else if (wb_reg_write && wb_rd != 5'd0 && wb_rd == ex_rs2)  fwd_b = 2'd2;
    end
endmodule
```

The selects drive the two multiplexers in front of the ALU. `mem_alu` is the EX/MEM result, `wb_value` the value being written back, and `ex_rs1v` the value read in ID. `fb` is also the data a store writes, so `addi x1, ...` followed by `sw x1, ...` stores the new value.

```verilog
    wire [31:0] fa = (fwd_a == 2'd1) ? mem_alu : (fwd_a == 2'd2) ? wb_value : ex_rs1v;
    wire [31:0] fb = (fwd_b == 2'd1) ? mem_alu : (fwd_b == 2'd2) ? wb_value : ex_rs2v;
```

The register file's read ports bypass its write port:

```verilog
    // write-through: a read of the register being written this cycle sees the new value
    assign rd1 = (ra1 == 5'd0) ? 32'd0 : (we && (wa == ra1)) ? wd : regs[ra1];
    assign rd2 = (ra2 == 5'd0) ? 32'd0 : (we && (wa == ra2)) ? wd : regs[ra2];
```

With forwarding, `add x1, x2, x3` followed by `sub x4, x1, x5`, `and x6, x1, x7` and `or x8, x1, x9` runs with no stall: `sub` gets x1 from EX/MEM in cycle 4, `and` from MEM/WB in cycle 5, and `or` through the register file in cycle 5.

| Instruction | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| `add x1, x2, x3` | IF | ID | EX | MEM | WB |  |  |  |
| `sub x4, x1, x5` |  | IF | ID | EX | MEM | WB |  |  |
| `and x6, x1, x7` |  |  | IF | ID | EX | MEM | WB |  |
| `or x8, x1, x9` |  |  |  | IF | ID | EX | MEM | WB |

</details>

## A load still costs one cycle

A load's data leaves memory at the end of MEM, too late for the next instruction's EX. That instruction waits a cycle in ID (a **stall**) while an empty slot (a **bubble**) moves on. One independent instruction in between hides it.

```figure
id: pipeline-diagram-annotated
kind: interactive
what: A pipeline chart, one row per instruction (lw x1, 0(x2); add x3, x1, x4; sub x5, x3, x1; or x6, x7, x8) and one column per cycle, 1 to 12, cells coloured by stage. Held cells (ID*, IF*) are hatched, and each stall adds a bubble row whose grey pill passes through EX, MEM and WB. Arrows in a cycle column show where each operand comes from: forwarded from EX/MEM or MEM/WB, read through the register file, or crossed out as not ready. The learner drags instructions to reorder them and clicks a forwarding switch drawn on the chart; a cursor column explains any cycle, a count line reads, for example, 4 instructions + 4 fill + 1 stall = 9 cycles, and orders that break a dependence are flagged as wrong.
teaches: With forwarding only a load followed at once by its use stalls, one independent instruction in between removes the stall, and without forwarding close dependences cost up to two cycles each.
```

<details class="more"><summary>More detail: how to read a pipeline chart, and the hazard detection unit</summary>

1. **Rows are instructions in program order; columns are cycles.** A column shows what the hardware does in one cycle, with at most one instruction per stage.
2. **A diagonal staircase means no hazards.** Anything that breaks it is a stall or a flush.
3. **A repeated stage in a row** (`ID`, `ID*`) is a stall: each repeat is one lost cycle, and the rows below shift right by the same amount.
4. **A gap in a column** is a bubble.
5. **To find hazards,** check each source register against the nearest older instruction that writes it. One or two ahead and not a load: forwarding. A load right ahead: one stall. Three ahead: the register file.
6. **To count cycles,** find the last cell of the last instruction.

The load-use chart with forwarding (a `*` marks a held cycle):

| Instruction | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| `lw x1, 0(x2)` | IF | ID | EX | MEM | WB |  |  |  |  |
| `add x3, x1, x4` |  | IF | ID | ID* | EX | MEM | WB |  |  |
| `sub x5, x3, x1` |  |  | IF | IF* | ID | EX | MEM | WB |  |
| `or x6, x7, x8` |  |  |  |  | IF | ID | EX | MEM | WB |

In cycle 5, `add` is in EX and `lw` in WB, so x1 is forwarded from MEM/WB. Four instructions finish in 9 cycles instead of 8. Moving the `or` to right after the `lw` gives 8 cycles and the same result. Without forwarding the same program takes 12 cycles.

The **hazard detection unit** stalls when the instruction in EX is a load whose destination is a source of the instruction in ID. It holds the PC and IF/ID, and clears ID/EX to a bubble with all write enables off. `uses_rs1` and `uses_rs2` say which register fields the instruction really reads (for `lui`, `auipc` and `jal` the rs1 bits are not a register, and for immediate instructions the rs2 bits are part of the immediate), so they cause no pointless stalls. `ex_is_load` comes from the load's control bits in ID/EX.

```verilog
module load_use_hazard (
    input  wire       ex_is_load,       // the instruction in EX is a load
    input  wire [4:0] ex_rd,
    input  wire [6:0] id_opcode,        // the instruction in ID
    input  wire [4:0] id_rs1, id_rs2,
    output wire       stall
);
    // which register fields does the instruction in ID really read?
    wire uses_rs1 = (id_opcode != 7'b0110111) && (id_opcode != 7'b0010111) && (id_opcode != 7'b1101111);
    wire uses_rs2 = (id_opcode == 7'b0110011) || (id_opcode == 7'b0100011) || (id_opcode == 7'b1100011);
    assign stall = ex_is_load && (ex_rd != 5'd0) &&
                   ((uses_rs1 && ex_rd == id_rs1) || (uses_rs2 && ex_rd == id_rs2));
endmodule
```

Real designs work this way: the Berkeley CS152 Sodor 5-stage processor offers a "full-bypassed (but must still stall for load-use hazards)" configuration. Tenstorrent documents the small RISC-V cores in its Wormhole B0 chip as having a minimum load latency of two cycles, and says N − 1 independent instructions must follow a load of latency N to hide it. A compiler that knows this moves independent work between a load and its use; a GPU does the same by switching between many threads.

</details>

## A taken branch costs two cycles

This pipeline decides a branch in EX, and meanwhile keeps fetching in order, guessing "not taken". If the branch is taken, the two instructions fetched behind it are **flushed** (thrown away): two cycles lost.

```figure
id: branch-flush
kind: interactive
what: A pipeline chart for beq x5, x6, skip, then addi x3, x0, 1 and addi x4, x0, 2, then skip: or x7, x8, x9, over cycles 1 to 9, with the branch's EX column (cycle 3) highlighted. A switch drawn on the chart makes the branch taken or not taken. Taken, the two addi rows are faded, struck through and marked flushed after cycle 3, an arrow runs from the branch's EX cell to the or's fetch in cycle 4, and dashed outlines in cycles 2 and 3 with a 2 cycles lost marker show where it would otherwise have started. Read-outs give the cycles, the useful instructions out of those fetched, and the cycles lost.
teaches: The pipeline fetches two instructions before a branch is decided in EX, so a taken branch flushes them and costs two cycles, while a branch that is not taken costs nothing.
```

<details class="more"><summary>More detail: branch policies, jumps, and the RISC-V rules</summary>

A branch fetched in cycle 1 is compared in EX in cycle 3, so the instructions fetched in cycles 2 and 3 are the ones after it in memory. Three ways to handle that:

1. **Stall** every branch until it is decided: always 2 cycles lost, taken or not.
2. **Predict not taken** (this design): nothing is lost if the branch is not taken; a taken one costs 2 cycles.
3. **Predict taken, or use a better predictor**: this needs the target address early and a table of guesses. The modern-CPU chapter covers it.

`jal` and `jalr` always redirect, so they always cost 2 cycles here. A design can work out `jal`'s target one stage earlier, in ID, with a second adder, to make it cost 1. Tenstorrent's documentation gives a similar cost for its small cores: a mispredicted branch causes a two-cycle pipeline bubble.

RISC-V has no branch delay slots: the manual says control-transfer instructions "do not have architecturally visible delay slots". MIPS, by contrast, always ran the instruction after a branch, exposing the penalty to software. The manual advises laying out code so the common path falls straight through, and assuming "backward branches will be predicted taken and forward branches as not taken, at least the first time they are encountered". Loop-closing branches are backward and usually taken: exactly what predict-not-taken gets wrong.

On a redirect the PC takes the target and IF/ID is cleared to a NOP (`addi x0, x0, 0`); on a stall both hold. ID/EX is cleared to a bubble on either.

```verilog
    always @(posedge clk) begin
        if (rst)           pc <= 32'd0;
        else if (redirect) pc <= redirect_pc;
        else if (!stall)   pc <= pc + 32'd4;
    end

    // ---------------------------------------------------- IF/ID register
    reg [31:0] id_pc, id_inst;
    always @(posedge clk) begin
        if (rst || redirect) begin
            id_pc   <= 32'd0;
            id_inst <= NOP;
        end else if (!stall) begin
            id_pc   <= pc;
            id_inst <= imem_data;
        end
    end
```

```verilog
    assign redirect    = ex_jump | ex_jalr | (ex_branch & take);
    assign redirect_pc = ex_jalr ? {alu_result[31:1], 1'b0} : (ex_pc + ex_imm);
```

| Instruction | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| `beq x0, x0, target` | IF | ID | EX | MEM | WB |  |  |  |
| (wrong path) `addi x3, x0, 1` |  | IF | ID | flushed |  |  |  |  |
| (wrong path) `addi x4, x0, 2` |  |  | IF | flushed |  |  |  |  |
| `or x5, x6, x7` |  |  |  | IF | ID | EX | MEM | WB |

</details>

## Counting cycles: CPI

With no hazards, N instructions take N + 4 cycles; each stall adds one and each taken branch two. **CPI** (cycles per instruction) is 1 plus the lost cycles per instruction. Time per instruction is CPI × clock period.

```figure
id: cpi-stack
kind: interactive
what: A horizontal stacked bar of CPI on a 0 to 1.7 axis, made of the ideal 1, a blue load-use segment and an orange branch segment, with the total written at its end (1.32 by default). The learner drags the blue handle to set the share of loads followed at once by their use and the orange handle to set the share of branches taken, and clicks a switch drawn on the figure to turn off the not-taken guess, so every branch waits 2 cycles. The live sum is written out below, and two bars compare the time per instruction, CPI × 290 ps (383 ps by default), with the single-cycle 840 ps.
teaches: CPI is 1 plus each kind of lost cycle weighted by how often it happens, and time per instruction is CPI times the clock period, so stalls eat into the clock speedup.
```

<details class="more"><summary>More detail: a worked CPI example, and a real loop</summary>

This example uses an **assumed** mix, not measured from any program: 20 % loads, 10 % stores, 50 % arithmetic, 20 % branches (jumps counted as branches); 40 % of loads are followed at once by a dependent instruction, and 60 % of branches are taken.

- Load-use: 0.20 × 0.40 × 1 = 0.08 cycles per instruction.
- Taken branches: 0.20 × 0.60 × 2 = 0.24.
- CPI = 1 + 0.08 + 0.24 = **1.32**.

Stalling on every branch instead gives a branch term of 0.20 × 2 = 0.40 and CPI = 1.48. At 290 ps, 1.32 cycles is 383 ps per instruction, against 840 ps: a speedup of 2.19, less than the 2.90 clock ratio. Real values depend on the program and compiler; the performance-analysis chapter measures them.

**A real loop.** The sum-of-1-to-10 program from the previous chapter runs 36 instructions before its final store to the LEDs. It has 9 taken branches (the `bne` is taken for i = 1 to 9 and not for i = 10) and no load-use stalls. The final store reaches MEM in cycle 36 + 3 + 2 × 9 = **57**, against 36 cycles on the single-cycle CPU. In time, 57 × 290 = 16,530 ps against 36 × 840 = 30,240 ps: a speedup of only 1.83, because the program is short and nine taken branches cost a lot. Deciding branches one stage earlier (penalty 1) would make it 48 cycles. This chapter's pipeline model reproduces the 57.

**What goes wrong without the fixes.** Remove forwarding, and `addi x1, x0, 5` then `addi x2, x1, 1` leaves x2 = 1 instead of 6: the second reads the old x1 (zero). Remove the load-use stall, and `addi x1, x0, 9`, `sw x1, 0(x0)`, `lw x2, 0(x0)`, `addi x3, x2, 1` gives x3 = 1 instead of 10: the last `addi` gets the load's address (0) from EX/MEM instead of its data.

</details>

## Deeper is not always faster

More, shorter stages give a faster clock. But every stage adds the same 90 ps of register overhead, and a branch decided further down throws away more work. Past some depth, it gets slower.

```figure
id: pipeline-depth
kind: interactive
what: A plot against the number of stages, 1 to 30, of the clock period (blue dashed, falling towards a dotted 90 ps register-overhead floor) and the time per instruction (orange), with the gap between them shaded as time lost to branches. The best depth, 9 stages at 248 ps, is marked. The learner drags an orange dot along the time-per-instruction curve; read-outs give the clock period, the taken-branch penalty, the CPI and the time per instruction (5 stages, 285 ps by default).
teaches: Deeper pipelines raise the clock, but the fixed register overhead and the growing branch penalty mean the time per instruction falls, flattens and then rises.
```

<details class="more"><summary>More detail: the toy model behind the curve</summary>

The logic of one instruction totals 700 ps, split perfectly evenly over n stages, plus 90 ps overhead: T<sub>c</sub> = 700 / n + 90. The branch is decided about 60 % of the way down, so a taken branch loses round(0.6 n) − 1 cycles. The mix is 20 % branches, 60 % taken; load-use stalls are ignored.

| Stages n | T<sub>c</sub> (ps) | Branch penalty (cycles) | CPI | Time per instruction (ps) |
|---|---|---|---|---|
| 1 | 790 | 0 | 1.00 | 790 |
| 5 | 230 | 2 | 1.24 | 285 |
| 10 | 160 | 5 | 1.60 | 256 |
| 20 | 125 | 11 | 2.32 | 290 |

This is an assumption-driven model, not data about any real processor. It shows the pattern: big speedups from the first few stages, a flat region, then a loss. Better branch prediction moves the best point deeper, which is one reason fast CPUs spend so much hardware on prediction.

</details>

## Common mistakes

- **Thinking pipelining makes each instruction faster.** Here each takes 1,450 ps instead of 840 ps; only throughput rises.
- **Expecting five stages to give five times the speed.** Uneven stages, register overhead, stalls and flushes all cut it.
- **Forwarding a load's result from EX/MEM.** That register holds the load's address; the data needs one stall.
- **Forwarding a write to x0.** x0 must always read as zero.
- **Counting flushed instructions as work done.** They used cycles but are not part of the program.

## Check yourself

<details><summary>1. How many cycles does the pipeline need for 7 instructions with no hazards? What if one load-use stall and one taken branch happen among them?</summary>

7 + 4 = 11 cycles: 4 to fill the pipeline, then one finishes per cycle. The load-use stall adds 1 cycle and the taken branch 2, so 11 + 1 + 2 = 14 cycles.
</details>

<details><summary>2. Count the cycles for lw x5, 0(x10), then addi x6, x5, 1, then sw x6, 4(x10), and name the hazards.</summary>

`addi` uses x5 from the load right ahead of it: a load-use hazard, so 1 stall. `sw` stores x6, made by the `addi` right ahead: an ordinary RAW hazard, forwarded from EX/MEM with no stall. Total 3 + 4 + 1 = 8 cycles; the `sw` finishes WB in cycle 8.
</details>

<details><summary>3. Why can forwarding not save the instruction right after a load, when it saves the instruction right after an add?</summary>

An add's result exists at the end of its EX, in time to be forwarded to the next instruction's EX in the following cycle. A load's data only exists at the end of MEM, which is the same cycle in which the next instruction would need it in EX. The value does not exist yet, so that instruction must wait one cycle and take it from MEM/WB.
</details>

<details><summary>4. Another workload: 25 % loads, half of them followed at once by their use, and 15 % branches, half taken. What is the CPI, and the time per instruction at 290 ps?</summary>

Load-use: 0.25 × 0.50 × 1 = 0.125. Taken branches: 0.15 × 0.50 × 2 = 0.15. CPI = 1 + 0.125 + 0.15 = 1.275. Time per instruction = 1.275 × 290 = 370 ps.
</details>

<details><summary>Challenge (uses More detail): 5. Someone splits IF and MEM each into two 100 ps stages, making 7 stages. Branches still resolve in EX, so they cost 3 cycles, and a load-use stall now costs 2. With 20 % loads (40 % used at once) and 20 % branches (60 % taken), does it pay?</summary>

The slowest stage is now EX at 170 ps, so T<sub>c</sub> = 90 + 170 = 260 ps (against 290). CPI = 1 + 0.20 × 0.40 × 2 + 0.20 × 0.60 × 3 = 1 + 0.16 + 0.36 = 1.52. Time per instruction = 1.52 × 260 = 395 ps, against 1.32 × 290 = 383 ps for five stages. It is about 3 % slower: the 10 % faster clock is more than cancelled by the higher CPI.
</details>

<details><summary>Challenge (uses More detail): 6. Why can WAR and WAW hazards not happen in this pipeline?</summary>

Registers are read only in ID and written only in WB, and instructions pass through the stages in order. An older instruction reads its sources in ID before any younger instruction reaches WB, so no younger write can get in first (WAR). And the younger instruction's WB always comes after the older one's, so writes land in program order (WAW). These hazards appear only when instructions can finish out of order.
</details>

## Go deeper

**Try it.** Turn your single-cycle CPU into this pipeline by adding the four pipeline registers one at a time, rerunning the sum program each time. Remove forwarding, then the load-use stall, and find each fault in the waveform. Count cycles in the testbench and compare with 57.

**Read.** The Berkeley CS152 labs use the open Sodor cores, including a 5-stage RISC-V pipeline. *Computer Organization and Design, RISC-V Edition* (Patterson and Hennessy) and *Digital Design and Computer Architecture, RISC-V Edition* (Harris and Harris) draw the full pipelined processor.

**Next:** caches, because real memory is neither small nor fast.
