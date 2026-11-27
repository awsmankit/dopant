---
title: Pipelining and hazards
summary: How a five-stage pipeline raises throughput, why dependent instructions, loads and branches break the ideal speedup, how forwarding, stalls and flushes repair it, and how to compute CPI with stalls and read pipeline diagrams.
level: intermediate
minutes: 60
prerequisites: [build-a-cpu-verilog]
reviewed: 2026-11-27
sources:
  - Berkeley CS152 Spring 2026, Lab 1 directed questions (the Sodor 5-stage processor, bypassing and load-use stalls) | https://inst.eecs.berkeley.edu/~cs152/sp26/lab/lab1/directed/
  - Berkeley CS61C Fall 2026, Discussion 9 precheck, RISC-V pipelining and hazards | https://cs61c.org/fa26/pdfs/discussions/disc09/disc09-pre.pdf
  - Tenstorrent tt-isa-documentation, Wormhole B0 "baby" RISC-V cores (pipeline, forwarding, load latency, branch bubble) | https://github.com/tenstorrent/tt-isa-documentation/blob/main/WormholeB0/TensixTile/BabyRISCV/README.md
  - Harris and Harris, Digital Design and Computer Architecture, RISC-V Edition, Chapter 7 slides (illustrative element delays) | https://pages.hmc.edu/harris/class/e85/old/fall21/Chapter_7_Lecture_Slides.pdf
  - The RISC-V Instruction Set Manual, Volume I (Unprivileged), document version 20261126, section 2.1.5 (no delay slots; branch layout advice) | https://github.com/riscv/riscv-isa-manual
---

## Why this matters

The single-cycle processor from the previous chapters has a clock period set by the longest instruction. In the textbook timing model used in the datapath chapter, that is 840 ps, and most of the hardware sits idle most of the time: while the ALU computes, the instruction memory and the register file wait. **Pipelining** puts registers between the stages of the instruction and works on several instructions at once, one per stage, so every part of the datapath is busy in every cycle.

This is the most important performance idea in hardware, and AI chips use it everywhere. A multiplier-accumulator in a matrix engine is typically a pipeline of a few stages, so that it can start a new multiply every cycle at a high clock rate. A systolic array is a two-dimensional pipeline through which operands flow. A GPU streaming multiprocessor keeps its arithmetic pipelines full by interleaving many threads, to avoid exactly the dependent-instruction stalls you will see in this chapter. The vocabulary here (latency, throughput, fill and drain, bubbles, stalls, forwarding) is the working language of anyone who reads an accelerator's microarchitecture document.

Real small cores show these features too. Tenstorrent's published documentation for the "baby" RISC-V cores inside its Wormhole B0 chip describes 32-bit in-order single-issue cores with a forwarding path that lets the result of an integer instruction be used by the very next instruction, a minimum load latency of two cycles, and a two-cycle pipeline bubble on a mispredicted branch. By the end of this chapter you will be able to say why each of those three numbers is what it is.

## What you will be able to do

- Explain latency versus throughput, and compute the clock period and speedup of a pipeline from stage delays.
- Name the five stages and what each one does, and say what the pipeline registers carry.
- Identify structural, data and control hazards in an instruction sequence, and say which are resolved by forwarding, which by a stall and which by a flush.
- Explain why WAR and WAW hazards do not occur in a simple in-order pipeline.
- Draw and read a multi-cycle pipeline diagram, and count cycles from it.
- Compute CPI with stalls from an instruction mix, and judge whether a deeper pipeline pays.

## Core ideas

### Pipelining for throughput

Split the single-cycle datapath into five stages and put a register after each:

| Stage | Name | Work | Single-cycle component |
|---|---|---|---|
| IF | Instruction fetch | read the instruction at the PC; compute PC + 4 | PC, instruction memory |
| ID | Instruction decode | decode, read rs1 and rs2, build the immediate | control unit, register file, immediate generator |
| EX | Execute | ALU operation, address calculation, branch compare | ALU, branch logic |
| MEM | Memory | load or store | data memory |
| WB | Write back | write the result to the register file | result mux, register file write port |

The registers between stages, written IF/ID, ID/EX, EX/MEM and MEM/WB, are **pipeline registers**. Each holds everything the later stages need for the instruction it contains: data (register values, immediate, ALU result) and also control signals and the destination register number. The control signals travel along with the instruction: the control unit decodes in ID, but the memory write enable is used two stages later, so it is carried forward in registers until then.

Now one instruction takes five cycles, but a new one enters every cycle. Two quantities describe this:

- **Latency** is the time from the start of one instruction to its completion.
- **Throughput** is how many instructions complete per unit time.

Pipelining improves throughput and does not improve latency. To see how, use the element delays from the datapath chapter (illustrative values from Harris and Harris: clock-to-Q 40 ps, setup 50 ps, multiplexer 25 ps, ALU 120 ps, decoder 70 ps, memory read 200 ps, register-file read 100 ps, register-file setup 60 ps). Assign them to stages, and I add one multiplexer to EX for the forwarding paths below. These stage assignments are this chapter's model, not a measurement:

| Stage | Logic delay |
|---|---|
| IF | 200 ps (instruction memory) |
| ID | 100 ps (register read; the decoder's 70 ps runs in parallel) |
| EX | 170 ps (forwarding mux 25 + ALU-input mux 25 + ALU 120) |
| MEM | 200 ps (data memory) |
| WB | 25 ps (result mux), then the register-file write |

The clock period must cover the slowest stage plus the register overhead of 40 + 50 = 90 ps:

T<sub>c</sub> = 40 + 200 + 50 = **290 ps**.

Compared with 840 ps for the single-cycle design, the clock is 840 / 290 = **2.90×** faster, not 5× faster. Two things eat the difference. The stages are unbalanced: the slowest is 200 ps, while the average of the five stage delays is (200 + 100 + 170 + 200 + 25) / 5 = 139 ps. And every stage pays the 90 ps register overhead. Latency has got worse: an instruction now takes 5 × 290 = 1,450 ps from fetch to write-back, against 840 ps, a factor of 1.73 longer, because each of its five cycles has the length of the slowest stage.

With no hazards, N instructions take N + 4 cycles: 4 cycles to fill the pipeline before the first instruction completes, then one completion per cycle. For 10 instructions that is 14 cycles, or 14 × 290 = 4,060 ps against 10 × 840 = 8,400 ps for the single-cycle design: a speedup of 2.07. For 1,000 instructions it is 2.89, approaching the clock-speed ratio of 2.90 as the fill cost is spread out. A script computed these numbers.

```figure
id: pipeline-datapath
kind: diagram
what: The five-stage datapath drawn left to right: IF (PC, +4 adder, instruction memory), IF/ID register, ID (register file, immediate generator, control unit), ID/EX register, EX (forwarding muxes in front of the two ALU inputs, ALU, branch comparator, PC+imm adder), EX/MEM register, MEM (data memory), MEM/WB register, WB (result mux) with a wire from WB back to the register file write port. Pipeline registers are tall rectangles spanning the datapath height. Control signals leave the control unit in ID and are shown passing through ID/EX, EX/MEM and MEM/WB, dropping off at the stage where each is used (alu_op and b_sel at EX, mem_write at MEM, reg_write and result_sel at WB). Stage delays 200, 100, 170, 200, 25 ps are written under the stages.
teaches: What each pipeline register holds, how control travels with the instruction, and why the clock is set by the slowest stage.
```

### Hazards

A **hazard** is a situation in which the next instruction cannot execute in the next cycle without giving a wrong result. There are three kinds.

**Structural hazards** are conflicts over hardware. Two instructions need the same resource in the same cycle. In this pipeline there are two possible conflicts, both avoided by design: instruction fetch and data access would collide in a single memory, so there are separate instruction and data memories; and the register file is read in ID while an older instruction writes it in WB, so it has separate read and write ports. A structural hazard can always be removed by adding hardware.

**Data hazards** come from a dependence between instructions. The common one is **read after write (RAW)**: an instruction needs a register value that an older instruction has not yet written back. Consider

```text
add x1, x2, x3
sub x4, x1, x5
```

`sub` reads x1 in its ID stage, in cycle 3. `add` writes x1 in its WB stage, in cycle 5. Without help, `sub` would read the old value of x1.

Two other kinds of register dependence exist in principle: **write after read (WAR)**, where a younger instruction writes a register before an older one has read it, and **write after write (WAW)**, where two writes to the same register complete in the wrong order. Neither can happen in this pipeline. Registers are always read in ID, which is early and in order, and always written in WB, which is late and in order, so an older instruction has read its sources (in ID) before any younger instruction can reach WB, and writes land in program order. WAR and WAW become real problems only when instructions can finish out of order or take different times, as in the out-of-order processors of a later chapter.

**Control hazards** come from branches and jumps. The next instruction's address is not known until the branch is resolved, but the pipeline has to fetch something every cycle.

### Forwarding

The value that `sub` needs exists long before `add` writes it back: at the end of EX in cycle 3, the ALU result is sitting in the EX/MEM register in cycle 4. **Forwarding** (or **bypassing**) sends results straight from later pipeline registers back to the ALU inputs, instead of waiting for write-back. Two paths cover the cases:

- from **EX/MEM** (the instruction one ahead) to the ALU inputs in EX;
- from **MEM/WB** (the instruction two ahead) to the ALU inputs in EX.

A third case, the instruction three ahead, is covered by making the register file **write-through**: a read of a register in the same cycle in which it is being written returns the new value. (Some designs instead write in the first half of the clock cycle and read in the second.) In the CS61C course's terms, without forwarding and without this write-then-read behaviour, a dependent instruction right behind needs 3 stall cycles, and with it, 2.

The forwarding unit is a few comparators. For the first ALU operand:

- if the instruction in MEM will write a register (reg_write), that register is not x0, and it equals rs1 of the instruction in EX, take the value from EX/MEM;
- otherwise, if the instruction in WB will write a register that is not x0 and equals rs1, take the value from MEM/WB;
- otherwise use the value read in ID.

The order matters: the more recent producer (MEM) wins if both match, because it holds the newer value. The check for register 0 matters too: an instruction that writes x0 (such as `add x0, x1, x2`) has reg_write set, but x0 must still read as zero, so its result must never be forwarded. The same logic applies to rs2.

```verilog
    reg [1:0] fwd_a, fwd_b;                      // 0: register file, 1: EX/MEM, 2: MEM/WB
    always @* begin
        fwd_a = 2'd0;
        if (mem_reg_write && (mem_rd != 5'd0) && (mem_rd == ex_rs1))        fwd_a = 2'd1;
        else if (wb_reg_write && (wb_rd != 5'd0) && (wb_rd == ex_rs1))      fwd_a = 2'd2;
        fwd_b = 2'd0;
        if (mem_reg_write && (mem_rd != 5'd0) && (mem_rd == ex_rs2))        fwd_b = 2'd1;
        else if (wb_reg_write && (wb_rd != 5'd0) && (wb_rd == ex_rs2))      fwd_b = 2'd2;
    end

    wire [31:0] fa = (fwd_a == 2'd1) ? mem_alu : (fwd_a == 2'd2) ? wb_value : ex_rs1v;
    wire [31:0] fb = (fwd_b == 2'd1) ? mem_alu : (fwd_b == 2'd2) ? wb_value : ex_rs2v;
```

`mem_alu` is the EX/MEM register's result and `wb_value` is the value being written back (the loaded data or the ALU result). `ex_rs1v` is the value read in ID. The signal `fa` replaces the plain register value as the first ALU operand, and `fb` as the second (and as the data of a store).

```figure
id: forwarding-paths
kind: schematic
what: The EX stage drawn in detail. Two 3-input multiplexers, one on each ALU input, with inputs labelled 0 "register value from ID/EX", 1 "EX/MEM result (one instruction ahead)", 2 "MEM/WB result (two instructions ahead)". The select lines fwd_a and fwd_b come from a forwarding-unit box that receives ex_rs1, ex_rs2, mem_rd, mem_reg_write, wb_rd and wb_reg_write. The EX/MEM and MEM/WB result buses are drawn as wires looping back from those registers to the muxes. A small annotation shows the comparison mem_rd == ex_rs1 && mem_rd != 0.
teaches: Where the forwarding paths come from and go to, and which comparisons control them.
```

### The load-use hazard

Forwarding cannot fix every RAW hazard. A load's data comes out of the data memory at the end of MEM, but the instruction right behind it needs the value at the beginning of its EX stage, which is the same cycle in which the load is in MEM. The value does not exist yet:

```text
lw  x1, 0(x2)
add x3, x1, x4
```

The `add` has to wait one cycle, so that the load is in WB when `add` is in EX and the value can be forwarded from MEM/WB. The hardware does this with a **stall**: the pipeline holds the `add` in ID (and the instruction behind it in IF) for one cycle, and sends an empty instruction, a **bubble**, down the pipeline in the EX slot. The hazard detection unit is one comparator: if the instruction in EX is a load, and its destination is a source of the instruction in ID, stall. This is why a real fully-forwarded 5-stage design still stalls for load-use hazards, as the Berkeley CS152 Sodor lab says: its 5-stage processor supports a "full-bypassed (but must still stall for load-use hazards)" configuration. It is also why the Tenstorrent core's documentation puts the minimum load latency at two cycles and says N − 1 independent instructions are needed to hide a load of latency N: with latency 2, one instruction between the load and its use hides it completely.

```verilog
    // which source registers does this instruction really read?
    wire uses_rs1 = (id_opcode != 7'b0110111) && (id_opcode != 7'b0010111) && (id_opcode != 7'b1101111);
    wire uses_rs2 = (id_opcode == 7'b0110011) || (id_opcode == 7'b0100011) || (id_opcode == 7'b1100011);

    // load-use hazard: the instruction in EX is a load whose rd we need now
    reg        ex_reg_write;
    reg [1:0]  ex_result_sel;
    reg [4:0]  ex_rd, ex_rs1, ex_rs2;
    wire ex_is_load = ex_reg_write && (ex_result_sel == 2'd1);
    assign stall = ex_is_load && (ex_rd != 5'd0) &&
                   ((uses_rs1 && (ex_rd == id_rs1)) || (uses_rs2 && (ex_rd == id_rs2)));
```

The `uses_rs1` and `uses_rs2` signals say which of the two register fields the instruction in ID really uses, so that instructions like `lui` and `jal` and immediate-format instructions (whose bits in the rs2 position are part of an immediate) do not cause pointless stalls. A compiler can often avoid the stall by scheduling an independent instruction between the load and its use. That is a software fix to a hardware hazard, and one reason compilers need to know the pipeline.

### Control hazards: branches and jumps

In this pipeline a branch is resolved in EX, because that is where the comparison happens. A branch fetched in cycle 1 is decoded in cycle 2 and compared in cycle 3, so the correct next PC is known only at the end of cycle 3, and the instructions fetched in cycles 2 and 3 are the ones sequentially after the branch. There are three ways to handle that.

1. **Stall** every branch until it resolves. The two cycles are always lost, taken or not.
2. **Predict not taken.** Keep fetching sequentially. If the branch turns out not to be taken, nothing was lost. If it is taken, the two fetched instructions are wrong, and the pipeline **flushes** them, replacing them by bubbles, and redirects the PC. A taken branch costs 2 cycles.
3. **Predict taken or use a better predictor.** This needs the target early, and a guess table; the modern-CPU chapter covers dynamic branch prediction.

This design uses option 2. The same applies to `jal` and `jalr`, which always redirect, so they always cost 2 cycles here. (A design can resolve `jal` one stage earlier, in ID, with a second adder, to make it cost 1.) The Tenstorrent documentation quotes a similar cost for its core, which predicts control flow: a mispredicted branch causes a two-cycle bubble.

RISC-V has no branch delay slots: the manual says control-transfer instructions in RV32I "do not have architecturally visible delay slots", unlike MIPS, which exposed the pipeline's branch penalty to software as an instruction that always executes after the branch. RISC-V leaves the penalty to the hardware. The manual also advises software to lay out code so that the sequential path is the common one, and to assume that "backward branches will be predicted taken and forward branches as not taken, at least the first time they are encountered". Loop-closing branches are backward and usually taken, which is exactly the case that predict-not-taken gets wrong.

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

The PC takes the redirect target if a branch or jump in EX redirects, holds if there is a stall, and otherwise advances. The IF/ID register is cleared to a NOP (`addi x0, x0, 0`) on a redirect and holds on a stall. The EX stage computes the redirect:

```verilog
    assign redirect    = ex_jump | ex_jalr | (ex_branch & take);
    assign redirect_pc = ex_jalr ? {alu_result[31:1], 1'b0} : (ex_pc + ex_imm);
```

The ID/EX register is also cleared, to a bubble with all write enables off, when `stall` or `redirect` is set. One more change to the code from the previous chapter is in the register file: the two read ports now bypass the write port.

```verilog
    // write-through: a read of the register being written this cycle sees the new value
    assign rd1 = (ra1 == 5'd0)            ? 32'd0
               : (we && (wa == ra1))      ? wd
               :                            regs[ra1];
    assign rd2 = (ra2 == 5'd0)            ? 32'd0
               : (we && (wa == ra2))      ? wd
               :                            regs[ra2];
```

### Computing CPI with stalls

**CPI** (cycles per instruction) is the average number of clock cycles per instruction. An ideal pipeline has a CPI of 1, and every stall or flush cycle adds to it:

CPI = 1 + (stall and flush cycles) / (instructions)

Execution time is instructions × CPI × T<sub>c</sub>. The following example uses an **assumed** instruction mix (not measured from any program): 20 % loads, 10 % stores, 50 % arithmetic and 20 % branches (with jumps counted as branches). It also assumes that 40 % of loads are followed immediately by a dependent instruction, and 60 % of branches are taken. Each load-use stall costs 1 cycle and each taken branch 2.

- Load-use: 0.20 × 0.40 × 1 = 0.08 cycles per instruction.
- Taken branches: 0.20 × 0.60 × 2 = 0.24.
- CPI = 1 + 0.08 + 0.24 = **1.32**.

If the design stalled on every branch instead of predicting not taken, the branch term would be 0.20 × 2 = 0.40 and CPI = 1.48. The time per instruction on the 290 ps pipeline is 1.32 × 290 = 383 ps, against 840 ps for the single-cycle design: a speedup of 2.19, which is less than the 2.90 clock ratio because of the stalls and flushes. The mix is assumed. Real values depend on the program and compiler, and the way to get them is to measure them, as the performance-analysis chapter does.

### Frequency versus pipeline depth

Making the pipeline deeper shortens the stages and so raises the clock, but costs in three ways. Each stage adds the register overhead (here 90 ps), which does not shrink. Branch and load-use penalties grow with the number of stages between fetch and the point where the outcome is known. And balancing the stages is harder.

A toy model makes the shape of the trade-off visible. Suppose the logic of one instruction totals 700 ps, split perfectly evenly over n stages, plus 90 ps overhead: T<sub>c</sub> = 700 / n + 90. Suppose the branch resolves about 60 % of the way down the pipeline, so a taken branch loses round(0.6 n) − 1 cycles, and use the same mix as above (20 % branches, 60 % taken, load-use ignored). Then:

| Stages n | T<sub>c</sub> (ps) | Branch penalty (cycles) | CPI | Time per instruction (ps) |
|---|---|---|---|---|
| 1 | 790 | 0 | 1.00 | 790 |
| 5 | 230 | 2 | 1.24 | 285 |
| 10 | 160 | 5 | 1.60 | 256 |
| 20 | 125 | 11 | 2.32 | 290 |

This is an assumption-driven model, not data about any real processor. It shows the pattern: speedup from the first few stages is large, flattens around some optimum, and then reverses, because the fixed overhead stops the clock from shrinking while the branch penalty keeps growing. Better branch prediction shifts the optimum to deeper pipelines, which is one reason high-performance cores put so much hardware into prediction.

## Worked example: reading pipeline diagrams

A **pipeline diagram** has one row per instruction and one column per clock cycle, and each cell shows the stage the instruction occupies in that cycle. These four diagrams were generated by a script that models the pipeline of this chapter; the model's cycle counts were checked against the Verilog design (see below).

**1. No hazards.** Five independent instructions complete in 5 + 4 = 9 cycles:

| Instruction | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| `add x1, x2, x3` | IF | ID | EX | MEM | WB |  |  |  |  |
| `sub x4, x5, x6` |  | IF | ID | EX | MEM | WB |  |  |  |
| `and x7, x8, x9` |  |  | IF | ID | EX | MEM | WB |  |  |
| `or x10, x11, x12` |  |  |  | IF | ID | EX | MEM | WB |  |
| `xor x13, x14, x15` |  |  |  |  | IF | ID | EX | MEM | WB |

**2. RAW dependences resolved by forwarding.** `sub` and `and` and `or` all read x1, written by `add`. Nothing stalls, and the instruction timing is exactly that of the ideal diagram:

| Instruction | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| `add x1, x2, x3` | IF | ID | EX | MEM | WB |  |  |  |
| `sub x4, x1, x5` |  | IF | ID | EX | MEM | WB |  |  |
| `and x6, x1, x7` |  |  | IF | ID | EX | MEM | WB |  |
| `or x8, x1, x9` |  |  |  | IF | ID | EX | MEM | WB |

`sub` is in EX in cycle 4, when `add` is in MEM: x1 comes from EX/MEM. `and` is in EX in cycle 5, when `add` is in WB: x1 comes from MEM/WB. `or` is in ID in cycle 5, the same cycle in which `add` writes x1 back: the write-through register file gives it the new value. The first two are the forwarding paths, and the third is the register file bypass.

**3. A load-use hazard.** `add` needs x1 from the `lw` right ahead of it. A `*` marks a cycle in which the instruction was held by a stall:

| Instruction | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| `lw x1, 0(x2)` | IF | ID | EX | MEM | WB |  |  |  |  |
| `add x3, x1, x4` |  | IF | ID | ID* | EX | MEM | WB |  |  |
| `sub x5, x3, x1` |  |  | IF | IF* | ID | EX | MEM | WB |  |
| `or x6, x7, x8` |  |  |  |  | IF | ID | EX | MEM | WB |

`add` waits in ID for cycle 4 (marked `ID*`), and `sub` waits in IF (`IF*`). In cycle 5, `add` is in EX and `lw` is in WB, so x1 is forwarded from MEM/WB. The bubble that was inserted into EX in cycle 4 shows as the gap in the diagram: no instruction is in EX in cycle 4. The cost is 1 cycle: four instructions finish in 9 cycles instead of 8. The `sub` after `add` reads x3 from EX/MEM and x1 from the register file's write-through, and needs no further stall.

**4. A taken branch.** `beq x0, x0, target` is always taken, so the two instructions after it are fetched and then flushed:

| Instruction | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| `beq x0, x0, target` | IF | ID | EX | MEM | WB |  |  |  |
| (wrong path) `addi x3, x0, 1` |  | IF | ID | flushed |  |  |  |  |
| (wrong path) `addi x4, x0, 2` |  |  | IF | flushed |  |  |  |  |
| `or x5, x6, x7` |  |  |  | IF | ID | EX | MEM | WB |

The branch is in EX in cycle 3. During that cycle the instructions behind it are in IF and ID. At the end of cycle 3 they are discarded (rows marked wrong path) and the PC is redirected, so `or` is fetched in cycle 4. Compared with a straight line, `or` is two cycles late, and those two cycles are the branch penalty.

**Counting.** For any sequence, completion time is the number of instructions + 4 (fill) + load-use stalls + 2 × (taken branches and jumps). A real run: the program from the previous chapter, which sums 1 to 10 in a loop, executes 36 instructions before it writes the LEDs. It has 9 taken branches (the `bne` is taken for i = 1 to 9 and not taken for i = 10) and no load-use stalls, because every dependent pair is covered by forwarding. The final store reaches MEM in cycle 36 + 3 + 2 × 9 = **57**. I ran the pipelined Verilog design of this chapter in a cycle-accurate simulation, and the LED register changes in cycle 57; the single-cycle CPU does the same work in 36 cycles. On the 290 ps pipeline, that is 57 × 290 = 16,530 ps against 36 × 840 = 30,240 ps: a speedup of 1.83, lower than the 2.90 clock ratio because the program is short, so the fill and the nine taken backward branches take a large share. If the branch could be resolved one stage earlier (penalty 1), the count would be 36 + 3 + 9 = 48 cycles.

## How to read a pipeline diagram

1. **Rows are instructions in program order. Columns are cycles.** Read down a column to see what the hardware is doing in one cycle: it should show at most one instruction per stage, so no stage name appears twice in a column (apart from a stalled instruction holding its stage).
2. **A diagonal staircase means no hazards.** Every instruction is one cycle after the previous one, and the stages line up down-and-right. Anything that breaks the staircase is a stall or a flush.
3. **A repeated stage name in a row** (`ID`, `ID*`) is a stall: that instruction was held. Count each repeated cell as 1 lost cycle. The rows below it shift right by the same amount.
4. **A gap in a column** is a bubble: nothing is in that stage in that cycle. Bubbles follow a stall (an empty EX slot) and a flush.
5. **Rows marked as discarded** are wrong-path instructions: fetched, but never completed. They do not count as instructions executed, but they used fetch bandwidth.
6. **To find the hazards, check each producer-consumer pair.** For each instruction, find its source registers and the nearest older instructions that write them. If the producer is 1 or 2 instructions ahead and not a load, forwarding handles it. If it is a load immediately ahead, expect one stall. If it is 3 ahead, the register file handles it.
7. **To count cycles,** find the last cell of the last instruction. That column number is the total.

```figure
id: pipeline-diagram-annotated
kind: table-visual
what: The load-use diagram from the worked example (lw, add, sub, or) as a grid of 9 columns, with the cells coloured by stage (one colour per stage). The held cells ID* and IF* are hatched. The empty EX slot in cycle 4 is drawn as a grey bubble. Two arrows are drawn: one from the lw's MEM cell in cycle 4 to nowhere (a crossed-out arrow labelled "data not ready"), and one from the lw's WB cell in cycle 5 into the add's EX cell labelled "forward from MEM/WB". Below the grid, a count line reads "4 instructions + 4 fill + 1 stall = 9 cycles".
teaches: How to find stalls and bubbles in a pipeline diagram and how forwarding arrows relate to the cells.
```

## What was checked here

The pipelined design (the fragments above plus the same register file, immediate generator, ALU and control modules as the single-cycle CPU) was elaborated with the slang front end and run in a cycle-accurate simulator built with Yosys's CXXRTL backend. I could not run Icarus Verilog. Three checks were made:

- 400 random programs full of hazards (dependent chains on seven registers, loads and stores, forward branches and jumps) gave the same final registers and memory as the Python model of the single-cycle datapath.
- A cycle-count model of the pipeline (the one that generated the diagrams) was compared with the Verilog on 300 random programs: the cycle in which a final marker store reaches MEM matched every time.
- Directed tests: a `jalr` through a register computed by `auipc`, and the load-use sequence `sw`, `lw`, `add`, `add`, gave the expected results.

Then two faults were injected to see their symptoms. With the forwarding multiplexers removed, `addi x1, x0, 5` followed by `addi x2, x1, 1` leaves x2 = 1 instead of 6, because the second instruction reads the old x1 (zero). With the load-use stall disabled, `addi x1, x0, 9`, `sw x1, 0(x0)`, `lw x2, 0(x0)`, `addi x3, x2, 1` gives x3 = 1 instead of 10: the `addi` used the load's *address* (0), which was in the EX/MEM register, instead of its data.

## Common mistakes

- **Forgetting the x0 check in forwarding.** An instruction that writes x0 must not forward its result, or a later read of x0 sees a nonzero value.
- **Giving priority to the older producer.** If both EX/MEM and MEM/WB match, EX/MEM holds the newer value and must win.
- **Forwarding load data from EX/MEM.** The loaded data is not available until MEM ends. A load followed by its use needs a stall, and forwarding the ALU result (the address) is wrong.
- **Stalling the wrong stages.** A load-use stall must hold the PC, IF/ID, and insert a bubble into ID/EX. If the PC advances while IF/ID holds, an instruction is lost.
- **Not flushing on a taken branch,** or flushing only one of the two wrong-path instructions.
- **Forgetting to forward the store data.** A store's data (rs2) goes to memory, and the ALU's second input holds the immediate instead. Take the store data from the forwarded value (`fb` above), not from the raw register read, or `addi x1, ...` followed by `sw x1, ...` stores a stale value.
- **Treating pipelining as faster instructions.** It raises throughput. Each instruction still takes at least five cycles, and in the model above takes longer in time (1,450 ps against 840 ps).
- **Assuming the speedup equals the number of stages.** Stage imbalance, register overhead, stalls and flushes all reduce it.
- **Counting wrong-path instructions as work done.** Flushed instructions use cycles but are not part of the program's instruction count.

## Check yourself

<details><summary>1. How many cycles does the ideal five-stage pipeline need for 7 instructions? What if one load-use stall and one taken branch happen among them?</summary>

Ideal: 7 + 4 = 11 cycles (4 cycles to fill, then one completion per cycle). The load-use stall adds 1 cycle, and the taken branch adds 2 flush cycles, so 11 + 1 + 2 = 14 cycles.
</details>

<details><summary>2. Count the cycles for `lw x5, 0(x10)`, `addi x6, x5, 1`, `sw x6, 4(x10)`, and say which hazards occur.</summary>

`addi` uses x5 from the `lw` immediately ahead: a load-use hazard, so 1 stall. `sw` uses x6 (its data operand) from the `addi` immediately ahead: an ordinary RAW hazard, resolved by forwarding from EX/MEM, with no stall. Total: 3 + 4 + 1 = 8 cycles, and the `sw` finishes WB in cycle 8 (the pipeline model gives the same).
</details>

<details><summary>3. Why can WAR and WAW hazards not happen in this pipeline?</summary>

Registers are read only in ID and written only in WB, and instructions pass through the stages in order. For WAR, a younger instruction would have to write a register before an older one has read it; but the older instruction reads in ID, which comes before the younger one's WB, so the read always happens first. For WAW, the younger instruction's WB is always later than the older one's, so the writes happen in program order. These hazards appear when instructions can finish out of order, for example with variable-latency units or out-of-order execution.
</details>

<details><summary>4. A different workload: 25 % loads, of which 50 % have an immediate dependent instruction, and 15 % branches, of which 50 % are taken. What is the CPI on this chapter's pipeline, and what is the time per instruction at 290 ps?</summary>

Load-use: 0.25 × 0.50 × 1 = 0.125. Taken branches: 0.15 × 0.50 × 2 = 0.15. CPI = 1 + 0.125 + 0.15 = 1.275. Time per instruction = 1.275 × 290 ps = 370 ps.
</details>

<details><summary>5. Someone proposes splitting IF and MEM each into two 100 ps stages, giving a 7-stage pipeline. Using the mix and assumptions in the chapter (20 % loads, 40 % of loads with an immediate dependent instruction, 20 % branches, 60 % taken) does it pay? Assume branches still resolve in EX, so they cost 3 cycles, and a load-use stall costs 2 cycles.</summary>

New stage delays: IF 100 + 100, ID 100, EX 170, MEM 100 + 100, WB 25. The slowest is EX at 170 ps, so T<sub>c</sub> = 90 + 170 = 260 ps (against 290). CPI = 1 + 0.20 × 0.40 × 2 + 0.20 × 0.60 × 3 = 1 + 0.16 + 0.36 = 1.52. Time per instruction = 260 × 1.52 = 395 ps, compared with 290 × 1.32 = 383 ps for the 5-stage design. It is about 3 % slower: the 10 % clock gain is more than cancelled by the larger CPI. It would pay only with better branch handling.
</details>

<details><summary>6. Why must the forwarding unit check that the destination register is not x0? Give an instruction sequence where omitting the check gives a wrong answer.</summary>

`add x0, x1, x2` has reg_write set, with rd = x0, because the control unit does not special-case it. Following it with `sub x3, x0, x4` makes rs1 of the `sub` equal the rd of the `add`, so without the check the forwarding unit would pass the sum x1 + x2 into `sub`. But x0 must always read as zero, so the correct result is 0 − x4. The check `mem_rd != 0` (and `wb_rd != 0`) prevents this.
</details>

## Go deeper

**Try it.** Take the single-cycle CPU from the previous chapter and build the pipelined version by adding the four pipeline registers one at a time, running the sum program after each step. Then run the two fault experiments above (remove forwarding, remove the load-use stall) and find each fault in the waveform: which stage holds the wrong operand, and in which cycle. Add a cycle counter to the testbench and print the cycle count for the sum program, and compare it with 57.

**Where this goes next.** The next chapter adds the memory hierarchy: the instruction and data memories here are one-cycle ideals, and real memory is neither small nor fast, so cache misses add stalls of the same kind as the ones in this chapter. Superscalar issue, out-of-order execution and dynamic branch prediction, which attack the CPI terms you computed, are in the modern-CPU chapter. Measuring CPI of real programs is in the performance-analysis chapter.

**Read.** The Berkeley CS152 labs use the open Sodor cores, including a 5-stage RISC-V pipeline with configurable bypassing, so you can read a real implementation of what this chapter described. *Computer Organization and Design, RISC-V Edition* by Patterson and Hennessy, and *Digital Design and Computer Architecture, RISC-V Edition* by Harris and Harris, both have a full treatment of the pipelined processor with diagrams. Hennessy and Patterson's *Computer Architecture: A Quantitative Approach* covers pipelining and hazards in more depth.
