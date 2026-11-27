---
title: The datapath and the ALU
summary: The parts of a processor (program counter, register file, ALU, immediate generator, memories, control), a complete single-cycle RV32I datapath built one instruction type at a time, and why its clock period is set by the slowest instruction.
level: intermediate
minutes: 50
prerequisites: [instruction-sets-riscv, binary-arithmetic-number-formats, state-machines-counters]
reviewed: 2026-11-27
sources:
  - The RISC-V Instruction Set Manual, Volume I (Unprivileged), document version 20261126, chapter 2 and Appendix A | https://github.com/riscv/riscv-isa-manual
  - Harris and Harris, Digital Design and Computer Architecture, RISC-V Edition, Chapter 7 lecture slides (single-cycle datapath, control table, performance example) | https://pages.hmc.edu/harris/class/e85/old/fall21/Chapter_7_Lecture_Slides.pdf
  - CSE 564 Lecture 08, RISC-V single-cycle implementation (Oakland University, adapted from UC Berkeley CS152) | https://passlab.github.io/CSE564/notes/lecture08_RISCV_Impl.pdf
---

## Why this matters

The previous chapter defined what a RISC-V processor must do. This chapter shows the hardware that does it, and the hardware is small: a register, three adders, a block of 32 registers, a few multiplexers and a lookup table that decides what to switch. Every processor, from a microcontroller to a data-centre CPU core, is an elaboration of this structure.

It matters for AI hardware because the same pieces recur in accelerators, stripped of the instruction machinery. A processing element in a systolic array is a register, a multiplier and an adder with a couple of multiplexers, which is a datapath without fetch and decode. In the textbook timing model used later in this chapter, fetching and decoding an instruction takes about a third of the clock period, while the ALU takes about one seventh. That ratio is the reason accelerators amortise instruction overhead across thousands of arithmetic operations. You cannot judge that trade-off until you can say exactly what a datapath is made of and where its time goes.

The chapter also gives you the specification for the Verilog processor in the next chapter. Every signal name and table here is reused there.

## What you will be able to do

- Name the components of a single-cycle processor and say what each one does in one clock cycle.
- Explain how an ALU computes subtraction, signed comparison and unsigned comparison from one adder.
- Fill in the control signals for any RV32I instruction in the supported subset.
- Trace `add`, `lw`, `sw` and `beq` through the datapath with real machine-code words and register values.
- Compute the clock period of a single-cycle design from component delays and say why it is slow.
- Read a datapath diagram: follow data buses, mux selects and control lines.

## Core ideas

### Two kinds of element

Everything in a datapath is one of two kinds. **Combinational** elements (adders, multiplexers, the ALU, the immediate generator, the control logic) have outputs that depend only on their current inputs. **State** elements (the program counter, the register file, the data memory) hold values between clock edges. State changes only when the clock rises; between edges, new values ripple through the combinational logic and must settle before the next edge. This is the synchronous design discipline from the clocks and timing chapter: the clock period must be long enough for the slowest chain of combinational logic between two state elements.

In the single-cycle design built here, one instruction executes per clock period. At each rising edge the PC takes the address of the next instruction, and in the period that follows the whole instruction runs. At the next edge, the results are written to the registers or memory, and the PC moves on.

### The components

**Program counter (PC).** A 32-bit register holding the address of the current instruction. Its next value is one of three things: PC + 4, a branch or jump target PC + immediate, or the register-plus-immediate target of `jalr`. It resets to a known start address.

**Instruction memory.** Given the PC, it outputs the 32-bit instruction word. In this design it is read combinationally (no clock) and never written by the program.

**Register file.** The 32 registers of the ISA, 32 bits each: 1024 bits of storage. It has two read ports and one write port. A read port takes a 5-bit register number and outputs the 32-bit value, and is built as a 32-to-1 multiplexer on each of the 32 bits. Reads are combinational, so the two source registers rs1 and rs2 are read at once. The write port takes a register number, a value and a **write enable**, and updates the register at the rising clock edge. Register x0 always reads as zero: the usual way is to ignore writes whose destination is x0.

**Immediate generator.** Takes the instruction and a control signal that says which format to use (I, S, B, U or J), and rebuilds the 32-bit sign-extended immediate by wiring instruction bits to the positions listed in the previous chapter. It is just wires and a multiplexer: no arithmetic.

**ALU (arithmetic logic unit).** Combinational logic that takes two 32-bit operands A and B and an operation code, and produces a 32-bit result. The next sections cover its design.

**Data memory.** Takes an address and, if the write enable is set, a value to store. A load reads it combinationally in this model; a store writes at the clock edge.

**Control unit.** A block of combinational logic that reads the opcode, funct3 and one bit of funct7 and produces the control signals that steer the multiplexers and enables. In the single-cycle design it has no state of its own, so it is just a lookup table from instruction bits to control signals. The state-machine techniques from the earlier chapter are not needed until a design splits an instruction over several clock cycles.

**Multiplexers.** A **multiplexer** (mux) selects one of several inputs by a select signal. The datapath is held together by them: they pick whether an ALU input is a register or an immediate, and whether the value written back is an ALU result, a loaded value or PC + 4.

There are three adders in total: one for PC + 4, one for the branch target PC + immediate, and the one inside the ALU. Using separate adders for the PC is what lets the ALU compare two registers for a branch at the same time as the target address is computed.

### Designing the ALU

The ALU must perform the operations of the R-type and I-type instructions. Use **alu_op**, a 4-bit code that is the instruction's own bits: funct3 in the low three bits and, for the two pairs of operations that differ by instruction bit 30, that bit on top:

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

This encoding is a design choice, not part of the ISA, but it is a convenient one: for an R-type instruction the control unit can wire {instruction bit 30, funct3} straight to the ALU.

**Addition and subtraction share one adder.** In two's complement, A − B = A + (~B) + 1, where ~B is the bitwise inverse. So the ALU feeds the adder either B (for ADD) or ~B with a carry-in of 1 (for SUB). The extra hardware is 32 XOR gates and a carry-in. This idea comes from the binary arithmetic chapter.

**Comparison reuses the subtractor.** Compute D = A + ~B + 1 as a 33-bit sum, so you have the 32-bit difference D and the carry out C of the top bit. Then:

- **Zero:** A equals B exactly when D is all zeros.
- **Unsigned A < B:** the subtraction borrows when A < B, and a borrow is the absence of a carry out. So A < B (unsigned) is **NOT C**.
- **Signed A < B:** let N be the sign bit D[31] and V the signed overflow of the subtraction: V = (A[31] ⊕ B[31]) AND (A[31] ⊕ D[31]), which is true when A and B have different signs and the difference has the sign of B. Then A < B (signed) is **N ⊕ V**. If there was no overflow, the sign of the difference gives the answer. If there was overflow, the sign bit is wrong and the true sign is its inverse.

Example: A = 0x7FFFFFFF (the largest signed number) and B = 0xFFFFFFFF (−1). D = A + ~B + 1 = 0x7FFFFFFF + 0 + 1 = 0x80000000, which has no carry out (C = 0). N = 1. A and B have different signs and D's sign matches B's, so V = 1. Signed: N ⊕ V = 0, so A is not less than B, which is correct because 2147483647 > −1. Unsigned: NOT C = 1, so A < B, which is correct because 0x7FFFFFFF < 0xFFFFFFFF. The same subtraction yields both answers. A script confirmed these three formulas exhaustively for all 65,536 pairs of 8-bit values and on 200,000 random and edge-case 32-bit pairs.

**Shifts.** A shift by an arbitrary amount in one cycle is done with a **barrel shifter**, which is five stages of 2:1 multiplexers. Stage k shifts the value by 2<sup>k</sup> positions if bit k of the shift amount is set, and passes it through otherwise. Five stages cover shifts of 0 to 31, and with 32 bits per stage that is 5 × 32 = 160 two-input multiplexers for one direction. The right shift fills with zeros for `srl` and with the sign bit for `sra`. Designs commonly share one shifter for both directions by reversing the bits before and after it.

The logic operations are one gate per bit. The ALU result is chosen from all of these by a final multiplexer driven by alu_op.

```figure
id: alu-block-schematic
kind: schematic
what: The ALU drawn as a block with inputs A[31:0] and B[31:0] and alu_op[3:0] and outputs result[31:0], zero, lt, ltu. Inside: an XOR bank on B controlled by the SUB bit (alu_op[3]) feeding a 32-bit adder with carry-in equal to the SUB bit, producing the 32-bit sum, the carry out C and the sign bit N; a small logic cluster computing overflow V from A[31], B[31] and the sum's top bit, then lt = N xor V and ltu = NOT C; a bank of AND, OR and XOR gates; a 5-stage barrel shifter; a final result multiplexer selected by alu_op. The path for the example A = 0x7FFFFFFF, B = 0xFFFFFFFF is annotated with D = 0x80000000, C = 0, N = 1, V = 1, lt = 0, ltu = 1.
teaches: That subtraction, signed compare and unsigned compare all come from one adder, and which bits become flags.
```

### Branch decisions

A branch instruction compares rs1 with rs2. The control unit tells the ALU to subtract (SUB), A = rs1 and B = rs2, and the flags come out of the same adder. A small block then chooses the right flag using funct3 from the instruction:

| funct3 | Instruction | Branch taken when |
|---|---|---|
| 000 | `beq` | zero |
| 001 | `bne` | NOT zero |
| 100 | `blt` | lt |
| 101 | `bge` | NOT lt |
| 110 | `bltu` | ltu |
| 111 | `bgeu` | NOT ltu |

The pattern is regular: funct3 bit 0 inverts the condition, and bits 2 and 1 choose which flag (bit 2 = 0 selects zero; bit 2 = 1 selects lt, or ltu if bit 1 is also 1). The next PC is the branch target if `branch` is set and the condition is true. The target is computed by the separate PC + immediate adder.

### The control signals

The control unit decodes the opcode and produces these signals. I use the names that the Verilog in the next chapter uses.

| Signal | Meaning |
|---|---|
| reg_write | write the result to register rd at the clock edge |
| a_sel | ALU input A: rs1, the PC, or zero |
| b_sel | ALU input B: rs2 or the immediate |
| imm_sel | immediate format: I, S, B, U or J |
| alu_op | the 4-bit code above |
| mem_write | write rs2 to data memory at the clock edge |
| result_sel | the value written to rd: ALU result, loaded data, or PC + 4 |
| branch | this is a conditional branch |
| jump | this is `jal` |
| jalr | this is `jalr` |

and the next PC is chosen by

- `jalr`: the ALU result (rs1 + immediate) with bit 0 cleared;
- else if `jump` or (`branch` and the condition is true): PC + immediate;
- otherwise: PC + 4.

The table for the instructions supported by the CPU in this part of the course (all of RV32I except the byte and halfword loads and stores, `fence`, `ecall` and `ebreak`):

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

Two details in the table matter. First, `lui` is a plain ADD of zero and the upper immediate, and `auipc` is an ADD of the PC and the upper immediate, so neither needs new ALU hardware, only the `a_sel` multiplexer. Second, the I-type row says the "bit 30" part of alu_op is used only when funct3 is 101 (the right shifts, where bit 30 chooses `srai` over `srli`). Bit 30 of an I-type instruction is the sign bit of the 12-bit immediate for everything else. `addi x11, x10, -1` is the word 0xfff50593, whose immediate field is all ones, so bit 30 is 1. If the control unit passed bit 30 through, this `addi` would execute as a subtract.

I checked this table, and the ALU and branch logic above, by writing the datapath as a Python model and running 3,000 random programs of arithmetic, shift, load, store, `lui`, `auipc` and branch instructions on it. Its register and memory results matched those of an independent instruction-level simulator on every program. That gives you a tested specification, but it is not a hardware simulation.

```figure
id: control-signal-table
kind: table-visual
what: The control-signal table as a heat-map grid: one row per instruction class (R, I-arith, lw, sw, branch, jal, jalr, lui, auipc), one column per control signal, with each cell coloured by its value (1 or 0 for single-bit signals, a distinct colour per option for multi-valued signals such as a_sel, b_sel, result_sel, imm_sel), and "not used" cells hatched.
teaches: That the control unit is a lookup from opcode to a handful of select signals, and that rows differ in only a few columns.
```

### The complete datapath

Putting it together, in the order a signal flows:

1. The **PC** addresses the instruction memory, which outputs the instruction.
2. Bits 19 to 15 and 24 to 20 address the **register file**, which outputs rs1 and rs2 values. The **immediate generator** builds the immediate. The **control unit** decodes the opcode.
3. Muxes `a_sel` and `b_sel` choose the ALU inputs. The **ALU** computes its result and flags.
4. The **data memory** is addressed by the ALU result. A load reads it; a store writes rs2 to it at the clock edge.
5. The `result_sel` mux chooses the value to write to rd (ALU, memory or PC + 4), and the register file writes it at the clock edge if `reg_write` is set.
6. The next-PC logic picks PC + 4, the branch or jump target, or the `jalr` target, and the PC takes it at the clock edge.

The signals are all computed in the same period. The steps above are the order in which the values settle, not separate clock cycles.

```figure
id: single-cycle-datapath
kind: diagram
what: A full single-cycle RV32I datapath in the textbook style, left to right: PC register feeding instruction memory and a +4 adder; the instruction word split into rs1 [19:15], rs2 [24:20], rd [11:7], funct3, funct7[5] (bit 30), opcode; register file with two read ports and one write port; immediate generator with imm_sel; a_sel mux (rs1, PC, 0) and b_sel mux (rs2, imm) into the ALU; ALU outputs result and zero/lt/ltu going to branch logic; data memory with address = ALU result, write data = rs2, mem_write; result_sel mux (ALU, memory, PC+4) into register file write data; a PC+imm adder; and a next-PC mux with jalr (ALU result with bit 0 cleared), branch/jump taken, or PC+4. Data buses are thick black lines with bit widths; control signals from the control unit are thin blue lines, each labelled with its name from the control table.
teaches: How all components connect, which wires carry data and which carry control, and how every instruction type uses a subset of the same hardware.
```

## Worked example: tracing four instructions

The processor state before each trace: x1 = 5, x4 = 9, x2 = 0x00002000, x10 = 0, and data memory holds the word 42 at address 0x00002008. The machine-code words below were generated by an assembler script that was cross-checked against the GNU assembler's output in the previous chapter.

### `add x3, x1, x4` at PC = 0x100

Word **0x004081b3** = 0000000 00100 00001 000 00011 0110011.

- Opcode 0110011 is R-type. rs2 = 00100 (x4), rs1 = 00001 (x1), funct3 = 000, bit 30 = 0, rd = 00011 (x3).
- Control: reg_write = 1, a_sel = rs1, b_sel = rs2, alu_op = {0, 000} = ADD, mem_write = 0, result_sel = ALU.
- The register file outputs 5 (rs1) and 9 (rs2). The ALU adds: 5 + 9 = 14.
- At the clock edge, x3 becomes 14. The PC becomes 0x100 + 4 = 0x104.

### `lw x5, 8(x2)` at PC = 0x104

Word **0x00812283** = 000000001000 00010 010 00101 0000011.

- Opcode 0000011 is a load, I-type. The immediate is 8, rs1 = x2, funct3 = 010 (word), rd = x5.
- Control: reg_write = 1, a_sel = rs1, b_sel = imm, imm_sel = I, alu_op = ADD, mem_write = 0, result_sel = memory.
- The ALU adds rs1 and the immediate: 0x2000 + 8 = 0x2008. That is the address into the data memory, which returns the word stored there, 42.
- x5 becomes 42, and the PC becomes 0x108.

### `sw x5, 12(x2)` at PC = 0x108

Word **0x00512623** = 0000000 00101 00010 010 01100 0100011.

- Opcode 0100011 is a store, S-type. The immediate is the two fields joined: imm[11:5] = 0000000 and imm[4:0] = 01100, giving 12. rs2 = x5 (the data), rs1 = x2 (the base).
- Control: reg_write = 0, a_sel = rs1, b_sel = imm, imm_sel = S, alu_op = ADD, mem_write = 1.
- The ALU computes 0x2000 + 12 = 0x200C. The data memory writes the value of rs2, which is 42 (x5 was just loaded), at that address at the clock edge. No register changes. The PC becomes 0x10C.

### `beq x10, x0, 16` at PC = 0x10C

Word **0x00050863** = 0000000 00000 01010 000 10000 1100011, which is imm[12] = 0, imm[10:5] = 000000, imm[4:1] = 1000, imm[11] = 0, so the immediate is 16.

- Opcode 1100011 is a branch. rs1 = x10, rs2 = x0, funct3 = 000 (`beq`).
- Control: reg_write = 0, a_sel = rs1, b_sel = rs2, imm_sel = B, alu_op = SUB, branch = 1.
- The ALU computes 0 − 0 = 0, so zero = 1. For `beq` the condition is zero, so the branch is taken. The PC + immediate adder gives 0x10C + 16 = **0x11C**, and that becomes the next PC.
- If x10 had been 3, the ALU computes 3 − 0 = 3, zero = 0, the branch is not taken, and the PC becomes 0x110.

For a jump, the same datapath gives: `jal x1, 2048` at PC = 0x100 has word 0x001000ef, writes x1 = 0x104 (PC + 4, through `result_sel`), and sets the PC to 0x100 + 2048 = 0x900. A `jalr x0, 0(x1)` with x1 = 0x105 has the ALU compute 0x105 and clears bit 0, giving PC = 0x104.

## How to read a datapath diagram

Datapath diagrams in textbooks (Patterson and Hennessy; Harris and Harris) follow a common set of conventions. Learn them once and every processor diagram becomes readable.

1. **Find the state elements first.** The PC, register file, and data memory (and later, pipeline registers) are drawn as boxes with a small clock-edge triangle on them. Everything between them is combinational. This tells you where a clock period starts and ends.
2. **Separate data from control.** Data buses (32 bits wide) are drawn as thick lines, often labelled with a bit range, like 19:15 for the rs1 field of the instruction. Control signals are thin lines, usually in a different colour, coming from the control unit. A line labelled with a signal name (`mem_write`, `reg_write`) goes to an enable, and a line that goes to a mux is its select.
3. **Read multiplexers as trapezoids.** A mux is drawn as a trapezoid, with the inputs on the long side and the output on the short side. Each input is labelled 0, 1, 2 (or by name) and the select line enters the side. The select value picks which input passes.
4. **Follow one instruction at a time.** Pick the `lw` instruction, say, and trace the path: PC to instruction memory, bits 19:15 to the register read, the register value and the immediate to the ALU, the ALU result to the data memory address, memory output through the result mux to the register write port. Then ask which control values make that path active: that is the `lw` row of the control table.
5. **Check what is unused.** In a `sw`, the result mux and register write are inactive (reg_write = 0). A field not used by the instruction type is still wired, but its value is ignored.

The datapath diagram shows structure. For timing, find the longest path through combinational elements between two state elements, as the next section does.

## Why the single-cycle design is slow

The clock period must be at least the time for the slowest instruction to settle, because the clock is the same for all instructions. Which one is slowest? `lw` uses every element: instruction fetch, decode, register read, ALU address computation, data memory read, result mux, register write. An R-type instruction skips the data memory. A store skips the register write. A branch skips both.

The numbers below are the illustrative element delays from Harris and Harris's RISC-V edition (Chapter 7 slides), for a hypothetical technology, not a measurement of any real chip: register clock-to-Q 40 ps, multiplexer 25 ps, ALU 120 ps, control decoder 70 ps, memory read 200 ps, register file read 100 ps, register file setup 60 ps. The `lw` path in their model has two memory reads and two multiplexers:

T<sub>lw</sub> = 40 + 2 × 200 + 70 + 100 + 120 + 2 × 25 + 60 = **840 ps**

so the clock could run at about 1 / 840 ps = 1.19 GHz at best. An R-type instruction does not use the data memory, so its path is

T<sub>R</sub> = 40 + 200 + 70 + 100 + 120 + 2 × 25 + 60 = **640 ps**.

R-type instructions finish 200 ps early and wait, because the clock cannot change per instruction. Of the 840 ps, the fetch and decode (200 + 70) take 270 ps (32 %), and the ALU takes 120 ps (14 %). The execution time of a program of 100 billion instructions on this design is 100 × 10<sup>9</sup> × 1 cycle × 840 ps = 84 s.

There is a second cost: this design needs separate instruction and data memories, because `lw` reads data in the same period in which its instruction was fetched, and a single-ported memory cannot do both. The pipelining chapter splits the instruction into shorter steps so that each step takes only a part of the 840 ps and several instructions overlap.

```figure
id: single-cycle-critical-path
kind: timing
what: A horizontal bar chart of time in picoseconds. Two stacked bars on the same 0 to 840 ps axis: lw (clock-to-Q 40, instruction memory 200, decode 70, register read 100, ALU-input mux 25, ALU 120, data memory 200, result mux 25, register setup 60, total 840) and R-type (the same segments without the 200 ps data memory, total 640). A vertical line at 840 ps is labelled "clock period" and the gap after the R-type bar is shaded and labelled "200 ps idle".
teaches: That the slowest instruction sets the period for all instructions, and where the time goes in a single-cycle design.
```

## Common mistakes

- **Letting instruction bit 30 select `sub` for an `addi`.** Bit 30 is part of the immediate for most I-type instructions. Only use it for `sra` and `srai`, and for `sub` in R-type.
- **Using the ALU for both a branch comparison and the target address.** The ALU is busy comparing rs1 and rs2. The target PC + immediate needs its own adder.
- **Forgetting to protect x0.** If the register file stores values written to x0, a later read gives a nonzero value. The rule is that reads of x0 give 0 whatever has been written.
- **Wrong signed comparison.** The sign bit of the subtraction is not A < B when the subtraction overflows. Use N ⊕ V. A common wrong shortcut, "A < B is bit 31 of A − B", fails for the 0x7FFFFFFF versus −1 case above.
- **Mixing up `lt` and `ltu`.** Branches `bltu` and `bgeu` and the `sltu` instruction use the unsigned flag, which comes from the carry out, not from the sign.
- **Forgetting the `jalr` low bit.** The target of `jalr` is the sum with bit 0 cleared.
- **Reading the data memory with a clocked address.** In this model, a load's data is read combinationally from the address the ALU just computed. Real FPGA block RAMs have a clocked read, which changes the design. The next chapter deals with it.
- **Thinking the control unit needs state.** In a single-cycle design every instruction is one step, so the control signals are a pure function of the instruction.

## Check yourself

<details><summary>1. For A = 0x80000000 and B = 0x00000001, compute the subtraction flags and say what `slt` and `sltu` return.</summary>

D = A + ~B + 1 = 0x80000000 + 0xFFFFFFFE + 1 = 0x1_7FFFFFFF, so the 32-bit difference is D = 0x7FFFFFFF and the carry out is C = 1. N = D[31] = 0. A and B have different signs (A[31] = 1, B[31] = 0) and D's sign (0) differs from A's (1), so V = 1. Signed: lt = N ⊕ V = 1, correct since −2<sup>31</sup> < 1. Unsigned: ltu = NOT C = 0, correct since 0x80000000 is larger than 1 as an unsigned number. So `slt` returns 1 and `sltu` returns 0.
</details>

<details><summary>2. What are the control signals for `addi x11, x10, -1` (word 0xfff50593), and why must alu_op be 0000 and not 1000?</summary>

Opcode 0010011 is I-type arithmetic: reg_write = 1, a_sel = rs1, b_sel = imm, imm_sel = I, mem_write = 0, result_sel = ALU, and no branch or jump. funct3 = 000. The immediate field is 0xFFF, so instruction bit 30 is 1, but for an I-type instruction that bit is part of the immediate, not a "subtract" flag. The control unit only copies bit 30 into alu_op[3] when funct3 = 101 (a right shift). Here it is not, so alu_op = {0, 000} = ADD, and the ALU computes x10 + (−1). If it copied bit 30, alu_op would be 1000 (SUB) and the result would be x10 − (−1) = x10 + 1, which is wrong.
</details>

<details><summary>3. Using the delays in the chapter, which gives the larger speed-up for the single-cycle `lw` path: making both memories 20 % faster, or making the ALU 20 % faster? By how much?</summary>

Both memory reads are in the `lw` path: 2 × 200 = 400 ps, and 20 % of that is 80 ps, so T<sub>lw</sub> becomes 840 − 80 = 760 ps (a 9.5 % shorter period). The ALU is 120 ps once, so 20 % is 24 ps, giving 816 ps (2.9 % shorter). The memory improvement is more than three times as valuable (80 / 24 = 3.3) because the memory is both a larger delay and is traversed twice. In a single-cycle design, speeding up the units in the slowest instruction's path is what matters.
</details>

<details><summary>4. Trace `jal x1, 2048` at PC = 0x100 (word 0x001000ef). Which control signals are set, what is written to x1 and what is the next PC?</summary>

Opcode 1101111 is `jal` (J-type). Control: reg_write = 1, imm_sel = J, mem_write = 0, result_sel = PC + 4, jump = 1. The J immediate is 2048 (only imm[11], stored in instruction bit 20, is set). The result mux selects PC + 4 = 0x104, so x1 = 0x104 (the return address). The PC + immediate adder gives 0x100 + 0x800 = 0x900, and because `jump` is set the next PC is 0x900. The ALU is not needed for the result or the target, so alu_op is a don't-care.
</details>

<details><summary>5. Why does the single-cycle design need separate instruction and data memories, and what would go wrong with one single-ported memory?</summary>

A `lw` instruction needs the memory twice in one clock period: once to fetch the instruction word at the PC, and once to read the data at the address computed by the ALU, and the second access depends on the result of the first. A single-ported memory serves one address per cycle, so the processor would have to split the instruction over two cycles. With two memories, both accesses happen in the same period. In a pipelined processor, the same conflict (fetch in one stage, data access in another) is a structural hazard.
</details>

## Go deeper

**Do it on paper, then in a simulator.** Draw the datapath from memory without looking at this chapter, then compare. Write down the control signals for `bne`, `auipc` and `srai` and trace each with a real word from the previous chapter's encodings. Free browser-based visual simulators of RISC-V single-cycle datapaths exist (Ripes is a well-known one); use one to step an instruction at a time and see the same signals this chapter lists. Check the simulator's version and ISA subset before relying on it.

**Where this goes next.** The next chapter writes each of these blocks in Verilog and wires them into a CPU that runs a program on your computer's simulator and on an FPGA. After that, the pipelining chapter fixes the single-cycle period problem.

**Read.** *Digital Design and Computer Architecture, RISC-V Edition* by Sarah L. Harris and David Harris builds this processor from gates up, and its Chapter 7 is the source of the performance example used here. *Computer Organization and Design, RISC-V Edition* by Patterson and Hennessy covers the same ground, with its own set of control signals.
