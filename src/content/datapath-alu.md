---
title: The datapath and the ALU
summary: The parts of a processor (program counter, register file, ALU, immediate generator, memories, control), a single-cycle RV32I datapath that runs add, lw, sw and beq, and why the slowest instruction sets its clock.
level: intermediate
minutes: 30
format: lessons
prerequisites: [instruction-sets-riscv, binary-arithmetic-number-formats, state-machines-counters]
needs:
  - registers that load a new value at a clock edge | latches-flip-flops
  - multiplexers | boolean-algebra-combinational
  - two's complement, and the carry and overflow flags | binary-arithmetic-number-formats
  - the critical path sets the clock period | clocks-and-timing
  - RISC-V formats - opcode, funct3, rs1, rs2, rd and immediates | instruction-sets-riscv
reviewed: 2026-11-30
sources:
  - The RISC-V Instruction Set Manual, Volume I (Unprivileged), document version 20261126, chapter 2 and Appendix A | https://github.com/riscv/riscv-isa-manual
  - Harris and Harris, Digital Design and Computer Architecture, RISC-V Edition, Chapter 7 lecture slides (single-cycle datapath, control table, performance example) | https://pages.hmc.edu/harris/class/e85/old/fall21/Chapter_7_Lecture_Slides.pdf
  - CSE 564 Lecture 08, RISC-V single-cycle implementation (Oakland University, adapted from UC Berkeley CS152) | https://passlab.github.io/CSE564/notes/lecture08_RISCV_Impl.pdf
---

## Why this matters

The previous chapter defined what a RISC-V processor must do. This one builds the **datapath** that does it: the registers, memories, adders and multiplexers that values flow through, steered by a small lookup table. An AI accelerator's arithmetic units are the same kind of datapath, with the instruction machinery stripped away.

## What you will be able to do

- Name the parts of a single-cycle processor and what each does in one clock cycle.
- Work out an ALU result, its flags and the control signals for an instruction.
- Trace `add`, `lw`, `sw` and `beq` through the datapath and find its clock period.

## The PC fetches the program

The **program counter (PC)** is a 32-bit register holding the address of the current instruction. The instruction memory turns it into the instruction word, and an adder makes PC + 4. In this **single-cycle** design one whole instruction runs between two clock edges.

```figure
id: pc-fetch-loop
kind: interactive
what: The PC register (with a clock-edge mark) feeding an instruction memory that lists the chapter's four instructions at 0x100 to 0x10C with their words, and a +4 adder whose output loops back to the PC input. A clock-edge button loads PC + 4; the wires after the PC then settle in two steps, and the memory row and instruction word update. State and combinational parts are coloured differently.
teaches: The PC is the only part here that holds a value; the memory and adder follow it, so the next address is ready before the clock edge.
```

<details class="more"><summary>More detail: two kinds of element, and what the PC can load</summary>

Everything in a datapath is one of two kinds. **Combinational** elements (adders, multiplexers, the ALU, the immediate generator, the control logic) have outputs that depend only on their current inputs. **State** elements (the PC, the register file, the data memory) hold values between clock edges. Between edges, new values ripple through the combinational logic and must settle before the next edge: the synchronous design rule from the clocks and timing chapter.

The PC's next value is one of three things: PC + 4, a branch or jump target PC + immediate, or the register-plus-immediate target of `jalr`. It resets to a known start address. In this design the instruction memory is read combinationally (no clock) and is never written by the program.

</details>

## The register file: two reads, one write

The **register file** holds the 32 registers, x0 to x31. Two read ports output the values of rs1 and rs2 at once, with no clock. One write port stores a value into rd at the clock edge, only when the control signal **reg_write** is 1. Writes to x0 are ignored, so x0 always reads 0.

```figure
id: register-file-ports
kind: interactive
what: A register file drawn as a grid of the 32 registers with their values (x1 = 5, x2 = 0x2000, x4 = 9 at the start). Blue rs1, green rs2 and orange rd tags can be dragged onto any register; read port 1 and read port 2 show RD1 and RD2 at once. The write port shows rd and the write data RD1 + RD2, a reg_write switch and a clock-edge button; writing to x0 or with reg_write = 0 changes nothing.
teaches: Reads are immediate and need no clock; the single write happens at the edge, needs reg_write, and never changes x0.
```

<details class="more"><summary>More detail: how a register file is built</summary>

32 registers of 32 bits are 1024 bits of storage. A read port takes a 5-bit register number and outputs a 32-bit value: it is a 32-to-1 multiplexer on each of the 32 bits. Because reads are combinational, rs1 and rs2 are read at the same time. The write port takes a register number, a value and a **write enable** (reg_write), and updates that register at the rising clock edge. The usual way to keep x0 at zero is to ignore writes whose destination is x0.

</details>

## The ALU: one adder adds, subtracts and compares

The **ALU (arithmetic logic unit)** takes two 32-bit numbers, A and B, and a 4-bit operation code, **alu_op**. Subtraction reuses the adder: A − B = A + ~B + 1. Comparisons come from that subtraction's flags: unsigned A < B is NOT C (no carry out), and signed A < B is N XOR V (sign bit XOR overflow).

```figure
id: alu-block-schematic
kind: interactive
what: An ALU with clickable values for A and B (0, 1, 5, 9, −1, 0x7FFFFFFF, 0x80000000) on two buses. Under them, a B inverter feeding a 32-bit adder with its carry-in, a flags block (C, N, V, zero, lt = N XOR V, ltu = NOT C), an AND/OR/XOR block and a barrel shifter, all feeding a result multiplexer whose ten inputs (ADD to SRA) are clicked to choose the operation; alu_op is shown in bits. Presets load 0x7FFFFFFF − (−1), 0x7FFFFFFF + 1, −1 + 1 and slt 5, 9.
teaches: Subtract and both comparisons come from one adder; the carry answers unsigned questions and the overflow answers signed ones, and the two can disagree for the same bits.
```

<details class="more"><summary>More detail: the operation codes, the comparison rules and the shifter</summary>

Here alu_op is built from the instruction's own bits: funct3 in the low three bits and, for the two pairs of operations that differ by instruction bit 30, that bit on top. The encoding is a design choice, not part of the ISA, but it lets the control unit wire {bit 30, funct3} of an R-type instruction straight to the ALU.

| alu_op | Operation | R-type instruction | Result |
|---|---|---|---|
| 0000 | ADD | `add` | A + B |
| 1000 | SUB | `sub` | A − B |
| 0001 | SLL | `sll` | A shifted left by B[4:0] |
| 0010 | SLT | `slt` | 1 if A < B signed, else 0 |
| 0011 | SLTU | `sltu` | 1 if A < B unsigned, else 0 |
| 0100 | XOR | `xor` | A ^ B |
| 0101 | SRL | `srl` | A shifted right by B[4:0], zeros in |
| 1101 | SRA | `sra` | A shifted right by B[4:0], sign bit copied in |
| 0110 | OR | `or` | A \| B |
| 0111 | AND | `and` | A & B |

**Subtract.** In two's complement, A − B = A + ~B + 1. The ALU feeds the adder either B (for ADD) or ~B with a carry-in of 1 (for SUB): 32 XOR gates and a carry-in.

**Compare.** Compute D = A + ~B + 1 as a 33-bit sum: the 32-bit difference D and the carry out C.

- **zero:** A equals B exactly when D is all zeros.
- **ltu (unsigned A < B):** the subtraction borrows when A < B, and a borrow is the absence of a carry out, so ltu = NOT C.
- **lt (signed A < B):** N is the sign bit D[31] and V the signed overflow, V = (A[31] ⊕ B[31]) AND (A[31] ⊕ D[31]): A and B have different signs and the difference has the sign of B. Then lt = N ⊕ V. Without overflow the sign of the difference is the answer; with overflow it is wrong, and the true sign is its inverse.

Example: A = 0x7FFFFFFF (the largest signed number) and B = 0xFFFFFFFF (−1). D = 0x7FFFFFFF + 0 + 1 = 0x80000000 with C = 0, N = 1 and V = 1. Signed: lt = N ⊕ V = 0, correct since 2147483647 > −1. Unsigned: ltu = NOT C = 1, correct since 0x7FFFFFFF < 0xFFFFFFFF. The figure's model checks these rules against direct comparison on hundreds of 32-bit pairs, including the edge cases.

**Shift.** A shift by any amount in one cycle uses a **barrel shifter**: five stages of 2:1 multiplexers, where stage k shifts by 2<sup>k</sup> positions if bit k of the shift amount is set. Five stages cover 0 to 31; with 32 bits per stage that is 5 × 32 = 160 two-input multiplexers for one direction. `srl` fills with zeros, `sra` with the sign bit. Designs often share one shifter for both directions by reversing the bits before and after it.

The logic operations are one gate per bit. A final multiplexer, driven by alu_op, picks the result.

</details>

## Control: a lookup table sets the switches

The **control unit** reads the instruction's opcode, funct3 and bit 30, and sets a handful of **control signals**: which input each multiplexer passes, what the ALU does, and whether a register or the memory is written. It holds no state, so it is just a lookup table.

```figure
id: control-signal-table
kind: interactive
what: The control table as a coloured grid, one row per instruction class (R-type, I-type arithmetic, lw, sw, branch, jal, jalr, lui, auipc) and one column per signal (reg_write, a_sel, b_sel, imm_sel, alu_op, mem_write, result_sel, branch, jump, jalr). 1s are orange, each option of a multi-valued signal has its own colour, and unused signals are hatched dashes. Clicking two rows outlines the cells where they differ; a panel shows the selected row's example word in binary with the opcode, funct3 and bit 30 marked.
teaches: The control unit is a lookup from opcode to a few select signals, and rows differ in only a few columns.
```

<details class="more"><summary>More detail: every signal, the full table and the bit 30 trap</summary>

| Signal | Meaning |
|---|---|
| reg_write | write the result to register rd at the clock edge |
| a_sel | ALU input A: rs1, the PC, or zero |
| b_sel | ALU input B: rs2 or the immediate |
| imm_sel | immediate format: I, S, B, U or J |
| alu_op | the 4-bit ALU operation code |
| mem_write | write rs2 to data memory at the clock edge |
| result_sel | the value written to rd: ALU result, loaded data, or PC + 4 |
| branch | this is a conditional branch |
| jump | this is `jal` |
| jalr | this is `jalr` |

The next PC is: for `jalr`, the ALU result (rs1 + immediate) with bit 0 cleared; else, if `jump` is set or `branch` is set and the condition is true, PC + immediate; otherwise PC + 4.

The table covers all of RV32I except the byte and halfword loads and stores, `fence`, `ecall` and `ebreak`:

| Instruction class (opcode) | reg_write | a_sel | b_sel | imm_sel | alu_op | mem_write | result_sel | control flow |
|---|---|---|---|---|---|---|---|---|
| R-type arithmetic (0110011) | 1 | rs1 | rs2 | none | {bit 30, funct3} | 0 | ALU | none |
| I-type arithmetic (0010011) | 1 | rs1 | imm | I | {bit 30 only if funct3 = 101, funct3} | 0 | ALU | none |
| `lw` (0000011) | 1 | rs1 | imm | I | ADD | 0 | memory | none |
| `sw` (0100011) | 0 | rs1 | imm | S | ADD | 1 | not used | none |
| branches (1100011) | 0 | rs1 | rs2 | B | SUB | 0 | not used | branch |
| `jal` (1101111) | 1 | not used | not used | J | not used | 0 | PC + 4 | jump |
| `jalr` (1100111) | 1 | rs1 | imm | I | ADD | 0 | PC + 4 | jalr |
| `lui` (0110111) | 1 | zero | imm | U | ADD | 0 | ALU | none |
| `auipc` (0010111) | 1 | PC | imm | U | ADD | 0 | ALU | none |

`lui` is an ADD of zero and the upper immediate, and `auipc` an ADD of the PC and the upper immediate, so neither needs new ALU hardware, only the a_sel multiplexer.

**The bit 30 trap.** For I-type arithmetic, bit 30 goes into alu_op only when funct3 is 101 (the right shifts, where it picks `srai` over `srli`). For every other I-type instruction it is a bit of the 12-bit immediate. `addi x11, x10, -1` is the word 0xfff50593, whose immediate field is all ones, so bit 30 is 1: if the control unit passed it through, this `addi` would subtract.

**Branches.** The ALU subtracts rs1 − rs2 and a small block picks a flag using funct3. Bit 0 of funct3 inverts the condition; bit 2 = 0 picks zero, otherwise bit 1 picks ltu (1) or lt (0).

| funct3 | Instruction | Branch taken when |
|---|---|---|
| 000 | `beq` | zero |
| 001 | `bne` | NOT zero |
| 100 | `blt` | lt |
| 101 | `bge` | NOT lt |
| 110 | `bltu` | ltu |
| 111 | `bgeu` | NOT ltu |

</details>

## Follow one instruction through

Put the parts together and every instruction uses a subset of the same wires. Three multiplexers do the steering: **b_sel** picks the ALU's second input, **result_sel** picks what is written to rd, and the next-PC multiplexer picks PC + 4 or a branch target from a second adder.

```figure
id: single-cycle-datapath
kind: interactive
what: A single-cycle RV32I datapath, left to right: next-PC mux, PC, instruction memory, the instruction bus with fields [19:15], [24:20], [11:7] and [31:7], the register file, immediate generator, b_sel mux, ALU with a zero flag into branch logic, data memory and the result_sel mux, plus the PC + 4 and PC + immediate adders and the write-back wire. Clicking add, lw, sw or beq in a program list turns the wires that instruction uses orange with their values, sets each mux's selected input and shows the control signals; x10 can be set to 3 to see beq not taken.
teaches: How the components connect, and how each instruction uses a subset of the same hardware, chosen by a few control signals.
```

<details class="more"><summary>More detail: the four traces with machine code, jumps, and how to read a datapath diagram</summary>

The state before the first instruction: x1 = 5, x4 = 9, x2 = 0x00002000, x10 = 0, and data memory holds 42 at address 0x00002008. Every word below is checked against its fields in this chapter's figure model.

**`add x3, x1, x4` at PC = 0x100**, word 0x004081b3 = 0000000 00100 00001 000 00011 0110011. Opcode 0110011 is R-type; rs2 = x4, rs1 = x1, funct3 = 000, bit 30 = 0, rd = x3. Control: reg_write = 1, b_sel = rs2, alu_op = ADD, result_sel = ALU. The ALU adds 5 + 9 = 14. At the clock edge x3 becomes 14 and the PC 0x104.

**`lw x5, 8(x2)` at PC = 0x104**, word 0x00812283 = 000000001000 00010 010 00101 0000011. The immediate is 8. Control: reg_write = 1, b_sel = imm, imm_sel = I, alu_op = ADD, result_sel = memory. The ALU computes 0x2000 + 8 = 0x2008, the data memory returns 42, x5 becomes 42 and the PC 0x108.

**`sw x5, 12(x2)` at PC = 0x108**, word 0x00512623 = 0000000 00101 00010 010 01100 0100011. The immediate joins imm[11:5] = 0000000 and imm[4:0] = 01100: 12. Control: reg_write = 0, b_sel = imm, imm_sel = S, alu_op = ADD, mem_write = 1. The ALU computes 0x200C; at the clock edge the memory stores rs2 = 42 there. No register changes; the PC becomes 0x10C.

**`beq x10, x0, 16` at PC = 0x10C**, word 0x00050863 = 0000000 00000 01010 000 10000 1100011: imm[12] = 0, imm[10:5] = 000000, imm[4:1] = 1000, imm[11] = 0, so the immediate is 16. Control: reg_write = 0, b_sel = rs2, imm_sel = B, alu_op = SUB, branch = 1. The ALU computes 0 − 0 = 0, so zero = 1 and the branch is taken: the next PC is 0x10C + 16 = 0x11C. With x10 = 3, zero = 0 and the PC becomes 0x110.

**Jumps.** `jal x1, 2048` at PC = 0x100 has word 0x001000ef; it writes x1 = 0x104 (PC + 4, through result_sel) and sets the PC to 0x100 + 2048 = 0x900. `jalr x0, 0(x1)` with x1 = 0x105 has the ALU compute 0x105 and clears bit 0, giving PC = 0x104.

**Three adders.** One makes PC + 4, one PC + immediate, and one is inside the ALU. The separate PC adders let the ALU compare two registers for a branch while the target is computed.

**Reading a datapath diagram** (the Patterson and Hennessy and Harris and Harris style):

1. Find the state elements first: boxes with a small clock-edge triangle (PC, register file, data memory). Everything between them is combinational, so a clock period starts and ends at them.
2. Separate data from control. Data buses are thick lines, often labelled with a bit range such as 19:15. Control signals are thin lines in another colour from the control unit; a signal into a mux is its select.
3. A multiplexer is a trapezoid: inputs on the long side, labelled 0, 1, 2; the output on the short side.
4. Follow one instruction at a time, then ask which control values make that path active: that is its row of the control table.
5. Unused fields are still wired; their values are just ignored.

</details>

## The slowest instruction sets the clock

Every instruction gets the same clock period, so it must fit the slowest: `lw`, which reads both memories, at 840 ps with textbook delays. An R-type instruction finishes after 640 ps and waits. Fetch and decode take a third of the period, which is why AI accelerators spread one instruction over thousands of operations.

```figure
id: single-cycle-critical-path
kind: interactive
what: Two stacked delay bars on a 0 to 1200 ps axis. lw: clock-to-Q 40, instruction memory 200, decode 70, register read 100, ALU-input mux 25, ALU 120, data memory 200, result mux 25, register setup 60, total 840. R-type: the same without the data memory, total 640, with the 200 ps gap to the clock-period line hatched as idle. Handles at the end of the instruction memory (both memories change), register read and ALU segments can be dragged; the clock-period line, frequency and idle time follow.
teaches: The slowest instruction sets the period for all of them, and speeding up a part on that path twice counts twice.
```

<details class="more"><summary>More detail: the sums, the run time, and why the memories are separate</summary>

The element delays are illustrative values from the Harris and Harris RISC-V edition (Chapter 7 slides) for a hypothetical technology, not a measurement of any real chip: register clock-to-Q 40 ps, multiplexer 25 ps, ALU 120 ps, control decoder 70 ps, memory read 200 ps, register file read 100 ps, register file setup 60 ps. Their `lw` path has two memory reads and two multiplexers:

T<sub>lw</sub> = 40 + 2 × 200 + 70 + 100 + 120 + 2 × 25 + 60 = **840 ps**

so the clock can run at about 1 / 840 ps = 1.19 GHz at best. An R-type instruction skips the data memory:

T<sub>R</sub> = 40 + 200 + 70 + 100 + 120 + 2 × 25 + 60 = **640 ps**.

Of the 840 ps, fetch and decode (200 + 70) take 270 ps (32 %) and the ALU 120 ps (14 %). A program of 100 billion instructions takes 100 × 10<sup>9</sup> × 1 cycle × 840 ps = 84 s.

This design needs separate instruction and data memories, because `lw` reads data in the same period in which its instruction is fetched, and a single-ported memory serves one address at a time. The pipelining chapter splits each instruction into shorter steps so that several instructions overlap.

</details>

## Common mistakes

- **Using the sign of A − B as signed A < B.** It is wrong when the subtraction overflows; use N XOR V.
- **Mixing up carry and overflow.** C answers unsigned questions, V signed ones.
- **Letting bit 30 turn `addi` into a subtract.** For most I-type instructions bit 30 is part of the immediate.
- **Using the ALU for the branch target.** The ALU is busy comparing; the target needs its own adder.
- **Letting writes change x0.** x0 must always read 0.
- **Thinking the steps take separate cycles.** They all settle within one clock period; only the writes wait for the edge.

## Check yourself

<details><summary>1. For add x3, x1, x4 with x1 = 5 and x4 = 9, which register-file ports are used, what do they carry, and when does x3 change?</summary>

Read port 1 reads x1 and outputs 5; read port 2 reads x4 and outputs 9, both at once with no clock. The ALU adds them to 14. The write port, with rd = x3 and reg_write = 1, stores 14 into x3 at the next clock edge, not before.
</details>

<details><summary>2. For A = 0x80000000 and B = 0x00000001, the ALU subtracts. Work out C, N and V, and say what slt and sltu return.</summary>

D = A + ~B + 1 = 0x80000000 + 0xFFFFFFFE + 1 = 0x1_7FFFFFFF, so the 32-bit difference is 0x7FFFFFFF and the carry out C = 1. N = D[31] = 0. A is negative, B positive, and the result is positive though it should be negative, so V = 1. Signed: N XOR V = 1, so `slt` returns 1 (−2<sup>31</sup> < 1). Unsigned: NOT C = 0, so `sltu` returns 0 (0x80000000 is larger than 1 unsigned).
</details>

<details><summary>3. Which control signals make sw different from lw, and what does sw write?</summary>

reg_write is 0 instead of 1, imm_sel is S instead of I, mem_write is 1 instead of 0, and result_sel is unused instead of memory. Both compute the address the same way (rs1 + immediate). sw writes the value of rs2 into the data memory at the clock edge; no register changes.
</details>

<details><summary>4. Using the timing drawing, which shortens the clock more: 20 % faster memories or a 20 % faster ALU?</summary>

20 % of the 200 ps memory read is 40 ps, and `lw` reads memory twice, so the period falls by 80 ps to 760 ps. 20 % of the 120 ps ALU is 24 ps, giving 816 ps. The memory change is worth more than three times as much (80 / 24 ≈ 3.3), because it is a bigger delay and it is on the path twice.
</details>

<details><summary>Challenge (uses More detail): 5. What alu_op does the control unit give addi x11, x10, -1 (word 0xfff50593), and why not 1000?</summary>

It is I-type arithmetic with funct3 = 000. Its immediate field is 0xFFF, so instruction bit 30 is 1, but for an I-type instruction that bit belongs to the immediate. The control unit copies bit 30 into alu_op only when funct3 = 101 (a right shift), so alu_op = 0000 (ADD) and the ALU computes x10 + (−1). With 1000 (SUB) it would compute x10 − (−1) = x10 + 1.
</details>

<details><summary>Challenge (uses More detail): 6. Trace jal x1, 2048 at PC = 0x100 (word 0x001000ef). What is written to x1, and what is the next PC?</summary>

Opcode 1101111 is `jal`: reg_write = 1, imm_sel = J, result_sel = PC + 4, jump = 1. The J immediate is 2048 (only imm[11], in instruction bit 20, is set). The result multiplexer passes PC + 4 = 0x104 into x1, the return address. The PC + immediate adder gives 0x100 + 0x800 = 0x900, which becomes the next PC because jump is set. The ALU is not needed.
</details>

<details><summary>Challenge (uses More detail): 7. Why does the single-cycle design need separate instruction and data memories?</summary>

An `lw` needs memory twice in one clock period: to fetch the instruction at the PC, then to read the data at the address the ALU computes from it. A single-ported memory serves one address per cycle, so with one memory the instruction would need two cycles. In a pipelined processor the same conflict is called a structural hazard.
</details>

## Go deeper

**Practise.** Draw the datapath from memory, then trace `bne`, `auipc` and `srai` through it. Ripes, a free visual RISC-V simulator, steps a single-cycle datapath one instruction at a time.

**Next:** the next chapter builds this CPU in Verilog.

**Read:** Harris and Harris, *Digital Design and Computer Architecture, RISC-V Edition*, Chapter 7; Patterson and Hennessy, *Computer Organization and Design, RISC-V Edition*.
