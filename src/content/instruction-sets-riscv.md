---
title: Instruction sets and assembly (RISC-V)
summary: What an instruction set is, and RISC-V's base integer set at the bit level - its 32 registers, six instruction formats and immediates - with live drawings to encode and decode words and to step through a compiled loop and a function call.
level: intermediate
minutes: 25
format: lessons
prerequisites: [binary-arithmetic-number-formats, microcontrollers-arduino]
needs:
  - binary and hex, where one hex digit is four bits | programming-from-zero
  - a microcontroller's CPU runs instructions stored in its memory, one after another | microcontrollers-arduino
  - negative numbers in two's complement, where the top bit counts as negative | binary-arithmetic-number-formats
  - a register is a row of flip-flops that holds one number | latches-flip-flops
  - memory is a long row of bytes, each with its own address | memory-sram-dram
reviewed: 2026-11-30
sources:
  - The RISC-V Instruction Set Manual, Volume I (Unprivileged), document version 20261126, chapter 2 and Appendix A | https://github.com/riscv/riscv-isa-manual
  - RISC-V ELF psABI, calling convention (riscv-cc.adoc) | https://raw.githubusercontent.com/riscv-non-isa/riscv-elf-psabi-doc/master/riscv-cc.adoc
  - RISC-V Assembly Programmer's Manual, pseudoinstruction listing | https://github.com/riscv-non-isa/riscv-asm-manual
  - Tenstorrent tt-isa-documentation, Wormhole B0 "baby" RISC-V cores | https://github.com/tenstorrent/tt-isa-documentation/blob/main/WormholeB0/TensixTile/BabyRISCV/README.md
  - Compiler Explorer (godbolt.org), RISC-V rv32 gcc 16.2.0, used to generate and check the compiler output in this chapter | https://godbolt.org/
  - Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 2A (order number 253666-083US, March 2024) | https://cdrdv2-public.intel.com/819712/253666-sdm-vol-2a.pdf
  - ARMv8 Instruction Set Overview (Arm, hosted by Princeton COS 217) | https://www.cs.princeton.edu/courses/archive/fall19/cos217/reading/ArmInstructionSetOverview.pdf
---

## Why this matters

A processor runs numbers, not C. Its **instruction set architecture (ISA)** is the rulebook: which numbers mean which instructions, and what each one does. Compilers write to it, and chips are built to obey it. The next chapters build a RISC-V processor, and many AI chips use small RISC-V cores to steer their maths units.

## What you will be able to do

- Turn a RISC-V instruction into its 32 bits and hex, and back.
- Read a short compiled loop and a function call, step by step.
- Say where an AI chip adds its own instructions.

## Thirty-two registers, and x0 is always zero

**RISC-V** is an open ISA. Its 32-bit base set, **RV32I**, gives a program 32 registers, x0 to x31, plus a **program counter (pc)** that holds the address of the current instruction. x0 always reads 0. Each line in the drawing is **assembly**: one instruction written as text.

```figure
id: riscv-register-file-abi
kind: interactive
what: A five-line program above a grid of the 32 registers x0 to x31, each cell showing its number, its software name (zero, ra, sp, gp, tp, t0 to t6, s0 to s11, a0 to a7) and its value, coloured by group. Next runs one instruction and lights the register it wrote; the line add zero, a0, a1 is marked write dropped on x0. Clicking a register shows its job and whether it is kept safe across a function call.
teaches: A program sees 32 registers and a pc; the names are a software agreement, and x0 always reads zero, so writes to it vanish.
```

<details class="more"><summary>More detail: register names, memory, ISA versus chip</summary>

The hardware treats x1 to x31 identically. Which register holds the stack pointer or the return address is a software agreement, the **application binary interface (ABI)**. The standard RISC-V calling convention names them:

| Register | ABI name | Role | Preserved across calls? |
|---|---|---|---|
| x0 | zero | Constant 0 | not writable |
| x1 | ra | Return address | no |
| x2 | sp | Stack pointer | yes |
| x3 | gp | Global pointer | unallocatable |
| x4 | tp | Thread pointer | unallocatable |
| x5 to x7 | t0 to t2 | Temporaries | no |
| x8, x9 | s0, s1 | Saved registers (s0 may be a frame pointer) | yes |
| x10 to x17 | a0 to a7 | Arguments (a0, a1 also return values) | no |
| x18 to x27 | s2 to s11 | Saved registers | yes |
| x28 to x31 | t3 to t6 | Temporaries | no |

"Preserved across calls" means a function that uses such a register must put the original value back before it returns. A caller can keep a value in s1 across a call; a value in t0 or a0 may be destroyed by any call.

**Memory** is a flat row of bytes with 32-bit addresses. A word is 4 bytes and a halfword 2. The manual lets the execution environment choose little-endian or big-endian data memory, but instructions themselves are always stored little-endian; the simulator behind these drawings is little-endian. Instructions must sit on 4-byte boundaries unless the C extension is present.

**ISA versus microarchitecture.** The ISA is everything a program can see: registers, instructions, how memory is addressed. How a chip carries it out (one instruction per clock, or several at once, with or without caches) is its **microarchitecture**. The manual says it should be read as "the software-visible interface to a wide variety of implementations rather than as the design of a particular hardware artifact." A simple core and a fast one run the same binary.

The "32" in RV32I is XLEN, the register width. There is also RV64I with 64-bit registers, and RV32E with 16 registers for tiny embedded cores. This part of the course uses RV32I.

</details>

## Every instruction is 32 bits, in six formats

Each instruction is one 32-bit word cut into fields. The low 7 bits, the **opcode**, say what kind of instruction it is. The register numbers rd (destination), rs1 and rs2 (sources) never move. There are six layouts, called **formats**: R, I, S, B, U and J.

```figure
id: riscv-instruction-formats
kind: interactive
what: Six 32-bit bars labelled R, I, S, B, U and J, with bit numbers 31 down to 0 along the top and dashed guides at the field edges. Fields are coloured by kind (opcode, rd, rs1, rs2, funct3 and funct7, immediate). Clicking a bar fills it with the bits of a real instruction (add, addi, sw, beq, lui, jal); clicking a field lights up that kind of field in every format, and a panel explains it.
teaches: The opcode and the register fields stay in the same columns in every format; only the immediate bits move between formats.
```

<details class="more"><summary>More detail: the format table, funct fields, RISC and CISC</summary>

Fields from bit 31 down to bit 0, with widths in bits:

| Format | Used for | Fields |
|---|---|---|
| R | register-register arithmetic | funct7 (7), rs2 (5), rs1 (5), funct3 (3), rd (5), opcode (7) |
| I | immediate arithmetic, loads, `jalr` | imm[11:0] (12), rs1 (5), funct3 (3), rd (5), opcode (7) |
| S | stores | imm[11:5] (7), rs2 (5), rs1 (5), funct3 (3), imm[4:0] (5), opcode (7) |
| B | conditional branches | imm[12\|10:5] (7), rs2 (5), rs1 (5), funct3 (3), imm[4:1\|11] (5), opcode (7) |
| U | `lui`, `auipc` | imm[31:12] (20), rd (5), opcode (7) |
| J | `jal` | imm[20\|10:1\|11\|19:12] (20), rd (5), opcode (7) |

For every 32-bit instruction the two lowest bits are 11. The manual explains why the register fields never move: decoding register numbers is usually on the critical path, so they stay put and the immediate bits move instead.

**funct3** and **funct7** extend the opcode. `add` and `sub` share opcode 0110011 and funct3 000, and differ only in funct7 (0000000 for add, 0100000 for sub). The same bit, bit 30, separates `srl` from `sra` and `srli` from `srai`.

**RISC and CISC.** "Reduced instruction set computer" (RISC) names a style: instructions of one size, arithmetic only on registers, memory touched only by explicit loads and stores (a **load-store architecture**), and many registers. A "complex instruction set computer" (CISC) style allows instructions of varying length, arithmetic on memory and instructions that do a lot of work. Two documented ends of the spectrum: every A64 (64-bit Arm) instruction is 32 bits wide, while x86 instructions vary in length up to 15 bytes. A regular encoding is cheap to decode; a dense one makes programs smaller. Both styles have been built into very fast processors, so treat the words as descriptions of style, not predictions of speed.

</details>

## Encode and decode by hand

To encode, write each field in binary at its width and join them; every 4 bits make one hex digit. To decode, read the opcode first: it gives the format, and so where every other field sits.

```figure
id: riscv-instruction-encoder
kind: interactive
what: A row of field boxes (for example imm[11:5], rs2, rs1, funct3, imm[4:0], opcode for sw) above the instruction's 32 bit cells, coloured by field, with the 8 hex digits under groups of four bits. The learner picks a starting instruction (add, sub, addi, lw, sw, beq, lui, jal), clicks a field and steps it with plus and minus, clicks any bit to flip it, or types a hex word to decode. A panel shows the hex word and its decoded assembly, with x-numbers and software names.
teaches: An instruction is a 32-bit number whose fields are register numbers and constant bits at fixed places; encoding joins them, decoding starts from the opcode.
```

<details class="more"><summary>More detail: encoded words, and worked examples</summary>

Every word below is computed by the model behind the drawings and checked against words worked by hand; the same model reproduces all twenty words of the two compiler listings in this chapter.

| Instruction | Format | Fields (31 to 0) | Hex |
|---|---|---|---|
| `add x3, x1, x2` | R | 0000000 · 00010 · 00001 · 000 · 00011 · 0110011 | 0x002081b3 |
| `sub x5, x6, x7` | R | 0100000 · 00111 · 00110 · 000 · 00101 · 0110011 | 0x407302b3 |
| `addi x10, x0, 5` | I | 000000000101 · 00000 · 000 · 01010 · 0010011 | 0x00500513 |
| `addi x11, x10, -1` | I | 111111111111 · 01010 · 000 · 01011 · 0010011 | 0xfff50593 |
| `srai x5, x6, 3` | I (shift) | 0100000 · 00011 · 00110 · 101 · 00101 · 0010011 | 0x40335293 |
| `lw x5, 8(x2)` | I | 000000001000 · 00010 · 010 · 00101 · 0000011 | 0x00812283 |
| `sw x5, 12(x2)` | S | 0000000 · 00101 · 00010 · 010 · 01100 · 0100011 | 0x00512623 |
| `beq x10, x0, 16` | B | 0000000 · 00000 · 01010 · 000 · 10000 · 1100011 | 0x00050863 |
| `lui x5, 0x12345` | U | 00010010001101000101 · 00101 · 0110111 | 0x123452b7 |
| `jal x1, 2048` | J | 00000000000100000000 · 00001 · 1101111 | 0x001000ef |
| `mul x5, x6, x7` | R (M extension) | 0000001 · 00111 · 00110 · 000 · 00101 · 0110011 | 0x027302b3 |

**Encoding `sw x5, 12(x2)`.** A store is S format, opcode 0100011, funct3 010 for a word. The data register rs2 is x5 = 00101, the base rs1 is x2 = 00010. The offset 12 is 000000001100 in 12 bits; imm[11:5] = 0000000 goes to bits 31 to 25 and imm[4:0] = 01100 to bits 11 to 7. A store has no destination, so rd's place holds half the offset.

**Encoding `beq x10, x0, 16`.** The offset 16 in 13 bits is 0 0000 0001 0000, so imm[12] = 0, imm[11] = 0, imm[10:5] = 000000 and imm[4:1] = 1000. For `jal x1, 2048` only imm[11] is 1, and in the J format it lives in instruction bit 20, giving 0x001000ef.

**Decoding 0xfed79ae3.** In binary: 1111 1110 1101 0111 1001 1010 1110 0011.

1. The low 7 bits are 1100011: BRANCH, so the format is B.
2. funct3 (bits 14 to 12) is 001: `bne`.
3. rs1 (bits 19 to 15) = 01111 = x15 (a5); rs2 (bits 24 to 20) = 01101 = x13 (a3).
4. imm[12] = inst[31] = 1, imm[11] = inst[7] = 1, imm[10:5] = 111111, imm[4:1] = 1010, imm[0] = 0: 1111111110100.
5. As a 13-bit signed number that is 8180 − 8192 = −12.

So it is `bne a5, a3, -12`: if a5 ≠ a3, go back 12 bytes (three instructions). You will meet it again closing the compiled loop below.

</details>

## Constants inside the instruction

An **immediate** is a constant stored in the instruction. The hardware **sign-extends** it to 32 bits: it copies the top bit, always inst[31], into every higher bit, so negative numbers stay negative. Branch and jump offsets count bytes and are always even, so their bit 0 is not stored.

```figure
id: riscv-immediate-assembly
kind: interactive
what: Two rows of 32 bit cells, the instruction above and the 32-bit immediate it produces below, with a coloured line from each stored immediate bit back to its instruction bit and a dashed red link from inst[31] to the hatched sign-extension bits. Buttons pick the I, S, B, U or J format; an orange dot on a number line under the rows sets the value (−4096 to +4094 in steps of 2 for B). Clicking an immediate bit traces where it comes from.
teaches: Which instruction bits form each immediate, that the sign bit is always inst[31], and that B and J offsets are even, so bit 0 is a fixed zero.
```

<details class="more"><summary>More detail: immediate table, ranges, 32-bit constants</summary>

Which instruction bit fills each immediate bit:

| Format | Immediate bits, from the most significant down |
|---|---|
| I | imm[31:11] = inst[31], imm[10:5] = inst[30:25], imm[4:1] = inst[24:21], imm[0] = inst[20] |
| S | imm[31:11] = inst[31], imm[10:5] = inst[30:25], imm[4:1] = inst[11:8], imm[0] = inst[7] |
| B | imm[31:12] = inst[31], imm[11] = inst[7], imm[10:5] = inst[30:25], imm[4:1] = inst[11:8], imm[0] = 0 |
| U | imm[31:12] = inst[31:12], imm[11:0] = 0 |
| J | imm[31:20] = inst[31], imm[19:12] = inst[19:12], imm[11] = inst[20], imm[10:1] = inst[30:21], imm[0] = 0 |

I and S immediates are 12-bit signed numbers, −2048 to +2047. A branch stores its byte offset divided by two, so 12 stored bits give −4096 to +4094 bytes (the manual's "±4 KiB"), and `jal` reaches ±1 MiB. The B immediate is the S immediate with the low bit moved to the top. In the manual's words, "the middle bits (imm[10:1]) and sign bit stay in fixed positions, while the lowest bit in S format (inst[7]) encodes a high-order bit in B format." The scramble looks odd but saves wiring in the decoder.

**A full 32-bit constant** takes two instructions: `lui` (load upper immediate) sets the top 20 bits and clears the rest, then `addi` adds the low 12. Because `addi` sign-extends, if bit 11 of the constant is 1 the `lui` value must be one higher. For 0x12345678 the low 12 bits are 0x678 = 1656, so `lui t0, 0x12345` then `addi t0, t0, 1656`. For 0x12345FFF the low 12 bits are 0xFFF, which is −1 as a signed 12-bit number, so `lui t0, 0x12346` then `addi t0, t0, -1`: 0x12346000 − 1 = 0x12345FFF. The assembler's `li` pseudoinstruction does this for you, but a disassembly shows the adjusted value.

</details>

## Reading a compiled loop

Here is what a compiler made of a C function that adds up an array. The arguments arrive in registers a0 and a1; the result leaves in a0. A **branch** jumps only if its test holds: `bne` (branch if not equal) loops back until the pointer reaches the end.

```figure
id: riscv-sum-array-trace
kind: animation
what: The twelve-line listing of sum_array (addresses 0 to 44, machine words and assembly, with labels .L3 and .L4) beside registers a0, a1, a5, a3 and a4 and the array 1, 2, 3, 4 in memory at 0x100 to 0x10c. Next or a click on the code runs one instruction; a pc arrow walks the listing, the register just written lights up, a curved arrow shows bne jumping back to .L3, and a marker under the array shows where a5 points. A counter reaches 22 instructions with the sum 10 in a0.
teaches: How a compiled loop keeps its state in registers, steps a pointer by 4 bytes per int, and closes with a branch; the loop costs four instructions per element.
```

<details class="more"><summary>More detail: the C source, listing and instruction groups</summary>

GCC 16.2.0 for 32-bit RISC-V on Compiler Explorer, with `-O1 -march=rv32i -mabi=ilp32` (base instructions only, 32-bit integer ABI), compiled:

```c
int sum_array(const int *a, int n) {
    int s = 0;
    for (int i = 0; i < n; i++) {
        s += a[i];
    }
    return s;
}
```

into this, with addresses and machine words from the same compiler's assembler:

```text
addr  machine    assembly
  0   02b05463   blez  a1, .L4        # if n <= 0, skip to the end
  4   00050793   mv    a5, a0         # a5 = pointer, starts at a[0]
  8   00259593   slli  a1, a1, 2      # a1 = n * 4 (bytes)
 12   00b506b3   add   a3, a0, a1     # a3 = a + 4n, the end pointer
 16   00000513   li    a0, 0          # sum = 0
.L3:
 20   0007a703   lw    a4, 0(a5)      # a4 = *pointer
 24   00e50533   add   a0, a0, a4     # sum += a4
 28   00478793   addi  a5, a5, 4      # pointer += 4
 32   fed79ae3   bne   a5, a3, .L3    # loop until pointer == end
 36   00008067   ret
.L4:
 40   00000513   li    a0, 0
 44   00008067   ret
```

The compiler dropped the index `i` and steps a pointer by 4 bytes (one `int`) towards an end pointer. The branch at 32 is the word decoded earlier: −12 takes pc from 32 back to 20. With n = 10 and the array 1 to 10, the model runs 46 instructions and returns 55: 5 before the loop, 4 × 10 in it, and the `ret`. In general 4n + 6 for n ≥ 1.

**The instruction groups of RV32I** (40 instructions in the current manual):

- **Register-register (R, opcode 0110011):** `add`, `sub`, `and`, `or`, `xor`, `sll`, `srl`, `sra` (shifts by the low 5 bits of rs2; `sra` copies the sign bit in), `slt`, `sltu` (1 if rs1 < rs2, signed or unsigned).
- **Register-immediate (I, opcode 0010011):** `addi`, `andi`, `ori`, `xori`, `slti`, `sltiu`, `slli`, `srli`, `srai`. There is no `subi`: use a negative `addi`. Overflow is ignored.
- **Loads and stores:** `lw`, `lh`/`lhu`, `lb`/`lbu` (sign- or zero-extended), `sw`, `sh`, `sb`. Address = rs1 + the sign-extended offset, in bytes. Only these touch memory.
- **Branches (B, opcode 1100011):** `beq`, `bne`, `blt`, `bge`, `bltu`, `bgeu`, relative to the branch's own address. There are no condition flags: the manual calls this deliberate, noting that x86, Arm, SPARC and PowerPC use condition codes. No `bgt`: swap the operands of `blt`.
- **Jumps:** `jal rd, offset` jumps to pc + offset and writes pc + 4 into rd; `jalr rd, offset(rs1)` jumps to rs1 + offset with the lowest bit cleared.
- **Upper immediates (U):** `lui` (opcode 0110111) puts imm × 4096 into rd; `auipc` (0010111) adds imm × 4096 to its own address.
- `fence`, `ecall` and `ebreak` handle memory ordering and system calls, for later chapters.

**Pseudoinstructions** are friendlier names the assembler expands, mostly using x0 (from the RISC-V assembly manual):

| Pseudoinstruction | Expands to | Meaning |
|---|---|---|
| `nop` | `addi x0, x0, 0` | do nothing |
| `mv rd, rs` | `addi rd, rs, 0` | copy a register |
| `not rd, rs` | `xori rd, rs, -1` | invert every bit |
| `neg rd, rs` | `sub rd, x0, rs` | negate |
| `seqz rd, rs` | `sltiu rd, rs, 1` | rd = 1 if rs is zero |
| `snez rd, rs` | `sltu rd, x0, rs` | rd = 1 if rs is not zero |
| `beqz rs, off` | `beq rs, x0, off` | branch if zero |
| `bnez rs, off` | `bne rs, x0, off` | branch if not zero |
| `blez rs, off` | `bge x0, rs, off` | branch if ≤ 0 |
| `j off` | `jal x0, off` | jump |
| `jr rs` | `jalr x0, 0(rs)` | jump to register |
| `ret` | `jalr x0, 0(x1)` | return from function |
| `call sym` | `auipc ra, …` then `jalr ra, …(ra)` | call a far function |
| `li rd, imm` | one or more instructions | load a constant |

The `blez a1, .L4` at address 0 is `bge x0, a1, 40`, and its word 0x02b05463 has rs1 = x0 and rs2 = x11, as the expansion says.

</details>

## Calls and the stack

A call (`jal ra, f`) jumps to f and puts the return address in register ra. If f calls another function, that call overwrites ra, so f first saves ra on the **stack**: memory found through the **stack pointer (sp)**, which moves down to make room.

```figure
id: riscv-stack-frame-call
kind: animation
what: A listing of main, f and g (addresses 0 to 48) beside a stack drawn with addresses rising upward (0x1000 at the top, then 0xffc, 0xff8, 0xff4, 0xff0) and the registers pc, ra, sp and a0. Next runs one instruction: sp drops from 0x1000 to 0xff0 and a bracket marks f's 16-byte frame, ra = 8 is stored at 0xffc, the call to g overwrites ra with 28, ra is loaded back, sp returns to 0x1000 and f returns to main with a0 = 41.
teaches: How a function's prologue and epilogue use the stack to keep the return address safe across an inner call, and why sp must come back exactly.
```

<details class="more"><summary>More detail: calling convention, and the compiler's f</summary>

The standard convention passes the first arguments in a0 to a7 and returns a value in a0 (and a1 for a 64-bit value). The caller runs `jal ra, function` or the `call` pseudoinstruction; the callee returns with `ret`. A function that calls another must save ra, and it must save any s-register it uses. In the RISC-V ABI the stack grows downward and sp must be aligned to 16 bytes at function entry. The code that reserves space at the start is the **prologue**; the code that gives it back at the end is the **epilogue**.

For `int f(int x) { return g(x) + 1; }` GCC 16.2.0 (same options) produces:

```text
addr  machine    assembly
  0   ff010113   addi  sp, sp, -16    # reserve a 16-byte frame
  4   00112623   sw    ra, 12(sp)     # save the return address
  8   00000097   auipc ra, 0          # the call g pair; the linker fills in the offset
 12   000080e7   jalr  ra, 0(ra)
 16   00150513   addi  a0, a0, 1      # g's result is in a0; add 1
 20   00c12083   lw    ra, 12(sp)     # restore the return address
 24   01010113   addi  sp, sp, 16     # release the frame
 28   00008067   ret
```

The compiler wrote `call g@plt` and `jr ra`; they are the `auipc`/`jalr` pair and the `ret` shown. In the drawing f sits at address 12, so the linked `jalr` is `jalr ra, 24(ra)` (0x018080e7), which reaches g at 44. Without the save, `ret` would jump back into f itself.

</details>

## Extensions: where an AI chip adds instructions

The base is small; **extensions** add more, each named by a letter: M for multiply and divide, F and D for floating point, V for vectors. Four opcode slots, custom-0 to custom-3, are kept free for good, so a chip can add its own instructions without clashing.

```figure
id: riscv-opcode-map-lookup
kind: interactive
what: The seven opcode bits at the top (bits 6 and 5 pick the row, bits 4 to 2 the column, bits 1 and 0 always 11), clickable, above the manual's 4 by 8 opcode map. Cells are coloured RV32I base (LOAD, STORE, MISC-MEM, OP-IMM, OP, AUIPC, LUI, BRANCH, JALR, JAL, SYSTEM), standard extensions, custom-0 to custom-3, and reserved. Clicking a cell or a bit shows the opcode in binary, what uses that cell, and an example word.
teaches: How a 7-bit opcode picks a cell in the opcode map, how little of the map the base uses, and where the free custom space is.
```

<details class="more"><summary>More detail: extension letters, the manual's tables, a real chip</summary>

| Name | What it adds |
|---|---|
| I | The base integer instructions |
| M | Integer multiply, divide and remainder |
| A | Atomic memory operations, for multiprocessor synchronisation |
| F, D | Single- and double-precision floating point, with registers f0 to f31 |
| C | 16-bit compressed forms of common instructions, for smaller code |
| V | Vector instructions, with an implementation-defined vector register width |
| Zicsr | Instructions that read and write control and status registers |

"RV32IMC" means the 32-bit base plus M and C. I, M, A, F, D, Zicsr and Zifencei together are abbreviated G. The manual also holds vector instructions for BF16 numbers, a format the AI numerics chapter returns to.

**Reading the tables.** The opcode map in the manual's "RV32/64G Instruction Set Listings" has rows for bits [6:5] and columns for bits [4:2]; OP is row 01, column 100: 01 · 100 · 11 = 0110011. The listing beside it shows, for each instruction, the fields from 31 down to 0, with constant fields (funct7, funct3, opcode) in binary. To look up a word: find the opcode's cell, then funct3 and funct7 in the listing; now you know the format, so you can read the registers and the immediate.

**Custom instructions.** An invented example, not part of any standard: an R-format instruction in custom-0 (opcode 0001011) with rd = x5, rs1 = x6 and rs2 = x7 encodes as 0x0073028b. Standard tools would not recognise it, and no standard extension will ever use that opcode.

**A real AI chip.** Tenstorrent's documentation (read in 2026) says each Tensix tile of its Wormhole B0 chip has five small 32-bit in-order RISC-V cores implementing RV32IM, and that one bespoke instruction-set extension is implemented.

</details>

## Common mistakes

- **Counting offsets in instructions.** Branch and jump offsets count bytes, so going back one instruction is −4, not −1.
- **Forgetting sign extension.** An immediate whose top bit is 1 is negative: twelve ones mean −1, not 4095.
- **Writing a result to x0.** It is silently thrown away.
- **Calling without saving ra.** The inner call overwrites ra, so the function returns to the wrong place.
- **Leaving sp moved.** Every byte a function reserves on the stack must be given back before it returns.

## Check yourself

<details><summary>1. Encode `addi x6, x7, -8` as a 32-bit hex word. (Check it in the encoder.)</summary>

I format, opcode 0010011, funct3 000, rd = x6 = 00110, rs1 = x7 = 00111. −8 in 12 bits is 111111111000. The word is 111111111000 · 00111 · 000 · 00110 · 0010011 = 1111 1111 1000 0011 1000 0011 0001 0011 = **0xff838313**.
</details>

<details><summary>2. Decode 0x00112623. What is it, and why is its constant split into two pieces?</summary>

Binary: 0000000 00001 00010 010 01100 0100011. Opcode 0100011 is a store (S format) and funct3 010 is a word: `sw`. rs2 = x1 (ra), rs1 = x2 (sp), and the immediate 0000000 joined with 01100 is 12. So it is `sw ra, 12(sp)`, the save from the call drawing. A store writes memory, not a register, so it has no rd; the low five bits of the offset use rd's place, which keeps rs1 and rs2 where they are in every format.
</details>

<details><summary>3. Why can a branch never jump an odd number of bytes, and how far can it reach?</summary>

Instructions sit on even addresses, so every offset is even and bit 0 is not stored; the 12 stored bits are bits 12 to 1 of the offset. That gives a 13-bit signed range in steps of 2: −4096 to +4094 bytes.
</details>

<details><summary>4. RISC-V has no negate instruction. How does `neg t1, a0` work?</summary>

It is `sub t1, zero, a0`: t1 = 0 − a0. x0 always reads 0, so ordinary instructions with x0 give copy, negate and compare-with-zero for free.
</details>

<details><summary>5. In the call drawing, what would happen if f skipped `sw ra, 12(sp)` and the later `lw`?</summary>

The call to g puts the address just after that call, inside f, into ra, and nothing puts main's return address back. f's `ret` jumps to ra, so it would land inside f again instead of in main, and run the end of f over and over.
</details>

<details><summary>6. An AI chip team wants an instruction that does a small multiply-accumulate on vectors. Which opcodes should they use, and why?</summary>

custom-0 to custom-3. The manual promises future standard extensions will avoid those cells, so the new instruction never clashes with standard software. Reserved cells may be taken by future standard extensions.
</details>

<details><summary>Challenge (uses More detail): 7. Write the two instructions that load 0x7FFFF800 into t0.</summary>

The low 12 bits are 0x800, which as a signed 12-bit number is −2048 (bit 11 is set), so the upper part must be one more than 0x7FFFF: `lui t0, 0x80000` then `addi t0, t0, -2048`. Check: 0x80000000 − 0x800 = 0x7FFFF800. `addi t0, t0, 0x800` cannot be encoded, because 2048 does not fit in a signed 12-bit field.
</details>

<details><summary>Challenge (uses More detail): 8. A loop body is 5000 bytes long and ends with `bne x5, x6, loop_start`. Can that be one branch?</summary>

No: about −5000 bytes is outside −4096 to +4094. The assembler (or linker) emits the inverted branch over a jump: `beq x5, x6, skip` then `jal x0, loop_start`, with `skip` after the `jal`. `jal` reaches ±1 MiB.
</details>

## Go deeper

**Do it yourself.** On Compiler Explorer (godbolt.org) pick a RISC-V rv32 gcc compiler with `-O1 -march=rv32i -mabi=ilp32`, write a small function, and decode two of its words by hand, checking them in the encoder above.

**Read.** *The RISC-V Instruction Set Manual, Volume I: Unprivileged Architecture* is free; the RV32I chapter and the instruction listings cover this chapter, and its commentary explains each design choice. *Computer Organization and Design, RISC-V Edition* by David Patterson and John Hennessy builds a processor in the same order as this part.

**Next chapter:** the datapath and the ALU, the hardware that carries these instructions out.
