---
title: Instruction sets and assembly (RISC-V)
summary: What an instruction set is, the RV32I base integer ISA in full detail (registers, the six formats, immediates), how to encode and decode instructions by hand, and how to read compiler output.
level: intermediate
minutes: 55
prerequisites: [binary-arithmetic-number-formats, microcontrollers-arduino]
reviewed: 2026-11-27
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

A processor does not run C or Python. It runs a stream of numbers, each one an instruction, and the set of instructions it understands, with their exact meanings and bit patterns, is its **instruction set architecture (ISA)**. Every compiler, operating system and debugger is written against an ISA, and every processor design is judged first on whether it implements one correctly. The next four chapters build, in Verilog, a processor that runs RISC-V, so this chapter is the specification you will be implementing.

The ISA also matters for AI hardware in three concrete ways. First, accelerators contain small general-purpose cores that sequence the work. Tenstorrent's published documentation for its Wormhole B0 chip (read in 2026) says each Tensix tile contains five 32-bit in-order RISC-V cores that implement RV32IM, the base integer ISA plus integer multiply and divide, and that the chip adds one bespoke instruction extension of its own. Second, the RISC-V base encoding reserves four major opcodes, custom-0 to custom-3, for custom instruction-set extensions, so a designer can add a new instruction (a matrix multiply-accumulate, say) without breaking the standard software ecosystem. Third, the RISC-V manual itself already contains a vector extension and vector instructions for BF16 numbers, the number format you will meet again in the AI numerics chapter.

If you learn to read this ISA at the level of bit fields, you can open any accelerator's programmer's manual, a disassembly or a waveform, and know what the hardware is being asked to do.

## What you will be able to do

- Explain what an ISA is, how it differs from a microarchitecture, and what RISC and CISC mean.
- Name the 32 RV32I registers by their numbers and by their calling-convention names, and say which are preserved across a call.
- Encode any RV32I instruction into its 32-bit word by hand, and decode a word back into assembly.
- Build any 32-bit constant with `lui` plus `addi`, and avoid the sign-extension trap in doing so.
- Read the assembly a compiler produces for a small C function, including a function call with a stack frame.
- Look up an instruction in the official opcode map and instruction listing.

## Core ideas

### An ISA is a contract

The ISA is the interface between software and hardware: the registers a program can see, the instructions that operate on them, how memory is addressed, and what happens on errors. A program written for an ISA must give the same results on every processor that implements it. How a processor achieves those results is its **microarchitecture**: whether it executes one instruction at a time or many at once, how many pipeline stages it has, what caches it uses. The RISC-V manual says it should be read as "the software-visible interface to a wide variety of implementations rather than as the design of a particular hardware artifact."

Two chips can implement the same ISA with very different speed, area and power. The simplest implementation, which you will build, takes one clock cycle per instruction. A fast one fetches and executes several instructions per cycle, out of order. Both run the same binary.

### RISC and CISC, fairly

"Reduced instruction set computer" (RISC) describes a style: all instructions have a fixed size, arithmetic works only on registers, memory is touched only by explicit load and store instructions (a **load-store architecture**), and there are many registers. A "complex instruction set computer" (CISC) style allows instructions of varying length, arithmetic on memory operands and instructions that do a lot of work. Two real examples at the ends of that spectrum, both documented by their makers: every A64 (64-bit Arm) instruction is 32 bits wide, while x86 instructions vary in length with a maximum of 15 bytes.

The trade-off is that a regular encoding is cheap to decode and easy to pipeline, while a dense, variable encoding makes programs smaller. Both styles have been built into very fast processors, and the line between them is blurry in practice, so treat "RISC" and "CISC" as descriptions of ISA style, not as predictions of speed.

### Why RISC-V

RISC-V (pronounced "risk-five") was originally designed at UC Berkeley to support architecture research and education. Its published goals include a completely open ISA that is freely available to academia and industry, a small base integer ISA "usable by itself as a base for customized accelerators or for educational purposes," and optional standard extensions for general-purpose software. "Open" here means the specification is free to implement. It does not mean any particular chip is open source.

The base is small and stable, and capabilities are added by **extensions**, each named by a letter or a name starting with Z. The common ones:

| Name | What it adds |
|---|---|
| I | The base integer instructions (RV32I has 40 unique instructions in the current manual) |
| M | Integer multiply, divide and remainder |
| A | Atomic memory operations (needed for multiprocessor synchronisation) |
| F, D | Single- and double-precision floating point, with 32 floating-point registers f0 to f31 |
| C | 16-bit compressed encodings of common instructions, for smaller code |
| V | Vector instructions, with implementation-defined vector register width |
| Zicsr | Instructions that read and write control and status registers |

The manual lists all of these as ratified in the version used here. "RV32IMC" means the 32-bit base plus M and C. The combination of I, M, A, F, D, Zicsr and Zifencei is abbreviated G, a common baseline for general-purpose software.

The "32" in RV32I is XLEN, the width in bits of the integer registers. There is also an RV64I base with 64-bit registers, and an RV32E base with 16 registers for tiny embedded cores. This chapter and the next four use RV32I only.

### The programmer's model

Software sees 32 integer registers, x0 to x31, each 32 bits wide, plus the program counter (pc), which holds the address of the current instruction. **x0 is hardwired to zero**: reading it gives 0, and writing it does nothing. That one rule gives RISC-V several instructions for free, as you will see in the pseudoinstructions below.

The hardware treats x1 to x31 identically. Which register holds the stack pointer or the return address is a software convention, the **application binary interface (ABI)**. The standard RISC-V calling convention gives them names:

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

"Preserved across calls" means that a function that uses such a register must put the original value back before it returns. A caller can therefore keep a value in s1 across a call and find it unchanged. A value in t0 or a0 may be destroyed by any call.

Memory is a flat array of bytes with 32-bit addresses. A word is 4 bytes and a halfword is 2 bytes. The base ISA is defined as little-endian (the least significant byte of a word is at the lowest address), though the manual leaves the choice to the execution environment. Instructions are 32 bits and must be aligned on 4-byte boundaries unless the C extension is present.

```figure
id: riscv-register-file-abi
kind: table-visual
what: A 4-row by 8-column grid of the 32 registers x0 to x31 in numeric order (x0 to x7 in the first row and so on). Each cell shows the number and the ABI name (zero, ra, sp, gp, tp, t0 to t2, s0, s1, a0 to a7, s2 to s11, t3 to t6). Cells are coloured by group: constant (x0), link and stack (ra, sp), argument and return (a0 to a7), saved (s0 to s11), temporary (t0 to t6), special (gp, tp). A legend says saved registers are preserved across calls and the others are not.
teaches: Which register number is which name, and which registers a function may freely overwrite.
```

### The six instruction formats

Every RV32I instruction is exactly 32 bits. Its bits are split into fields, and the layout of the fields falls into six patterns, called **formats**. The first (lowest) 7 bits are always the **opcode**. For all 32-bit instructions the two lowest bits are 11. The register fields sit at the same bit positions in every format: **rd** (destination) in bits 11 to 7, **rs1** (first source) in bits 19 to 15, **rs2** (second source) in bits 24 to 20. The manual explains why: decoding register numbers is usually on the critical path, so they are never moved.

Fields from bit 31 down to bit 0, with widths in bits:

| Format | Used for | Fields |
|---|---|---|
| R | register-register arithmetic | funct7 (7), rs2 (5), rs1 (5), funct3 (3), rd (5), opcode (7) |
| I | immediate arithmetic, loads, `jalr` | imm[11:0] (12), rs1 (5), funct3 (3), rd (5), opcode (7) |
| S | stores | imm[11:5] (7), rs2 (5), rs1 (5), funct3 (3), imm[4:0] (5), opcode (7) |
| B | conditional branches | imm[12\|10:5] (7), rs2 (5), rs1 (5), funct3 (3), imm[4:1\|11] (5), opcode (7) |
| U | `lui`, `auipc` | imm[31:12] (20), rd (5), opcode (7) |
| J | `jal` | imm[20\|10:1\|11\|19:12] (20), rd (5), opcode (7) |

The **funct3** and **funct7** fields extend the opcode: instructions that share an opcode are told apart by them. For example, `add` and `sub` have the same opcode (0110011) and funct3 (000), and differ only in funct7 (0000000 for add, 0100000 for sub). The same bit, bit 30, separates `srl` from `sra` and `srli` from `srai`.

```figure
id: riscv-instruction-formats
kind: table-visual
what: Six horizontal 32-bit bars stacked vertically, labelled R, I, S, B, U, J, with bit numbers 31 down to 0 along the top. Each bar is split into coloured fields exactly as in the format table (rd, rs1, rs2 in the same columns on every bar, in the same colours; opcode in the lowest 7 bits of every bar). Immediate fields are shown in one colour with the immediate bit numbers written inside, for example imm[11:5] and imm[4:0] on S.
teaches: That the register fields and the opcode never move, and that only the immediate bits are rearranged between formats.
```

### Immediates

An **immediate** is a constant stored inside the instruction. In the base ISA every immediate is sign-extended to 32 bits, and its sign bit is always instruction bit 31, so sign extension can proceed in parallel with decoding. The immediate of each format is assembled from instruction bits as follows (the instruction bit on the right fills the immediate bit on the left):

| Format | Immediate bits, from the most significant down |
|---|---|
| I | imm[31:11] = inst[31], imm[10:5] = inst[30:25], imm[4:1] = inst[24:21], imm[0] = inst[20] |
| S | imm[31:11] = inst[31], imm[10:5] = inst[30:25], imm[4:1] = inst[11:8], imm[0] = inst[7] |
| B | imm[31:12] = inst[31], imm[11] = inst[7], imm[10:5] = inst[30:25], imm[4:1] = inst[11:8], imm[0] = 0 |
| U | imm[31:12] = inst[31:12], imm[11:0] = 0 |
| J | imm[31:20] = inst[31], imm[19:12] = inst[19:12], imm[11] = inst[20], imm[10:1] = inst[30:21], imm[0] = 0 |

Three things to notice. The I and S immediates are 12-bit signed numbers, a range of −2048 to +2047, and differ only in where the low five bits sit, because the S format needs the rs2 field where I has bits for imm[4:0]. The B and J immediates have an implicit bit 0 equal to zero, since instructions are at least 2-byte aligned: a branch stores its byte offset divided by two, so 12 stored bits give 13 bits of range, **−4096 to +4094 bytes** (the manual's "±4 KiB"), and `jal` reaches **±1 MiB**. Finally, the B immediate is the S immediate with the low bit moved to the top: the manual says that instead of shifting every bit left by one in hardware, "the middle bits (imm[10:1]) and sign bit stay in fixed positions, while the lowest bit in S format (inst[7]) encodes a high-order bit in B format." The scrambling looks odd on paper but makes the decoder's wiring cheaper, and you will see it directly in Verilog two chapters from now.

```figure
id: riscv-immediate-assembly
kind: diagram
what: Five rows, one per immediate type (I, S, B, U, J). Each row shows the 32-bit immediate as a bar numbered 31 to 0, with each segment labelled by the instruction bits that feed it (for example on B, imm[12] labelled inst[31], imm[11] labelled inst[7], imm[10:5] labelled inst[30:25], imm[4:1] labelled inst[11:8], imm[0] labelled 0). Lines in a different colour mark the segments that move between rows. The sign-extension region (bits above the top stored bit) is hatched and labelled inst[31] on every row.
teaches: Which instruction bits form each immediate, why the sign bit is always inst[31], and exactly how B and J differ from S and U.
```

### The instructions, grouped

**Register-register (R-type, opcode 0110011):** `add`, `sub`, `and`, `or`, `xor`, `sll`, `srl`, `sra`, `slt`, `sltu`. All read rs1 and rs2 and write rd. `sll`, `srl` and `sra` are shifts (left, logical right, arithmetic right, which copies the sign bit into the vacated bits) by the amount in the low 5 bits of rs2. `slt` and `sltu` write 1 if rs1 is less than rs2 (signed and unsigned respectively), else 0.

**Register-immediate (I-type, opcode 0010011):** `addi`, `andi`, `ori`, `xori`, `slti`, `sltiu`, plus the constant shifts `slli`, `srli`, `srai`, whose shift amount is a 5-bit field in the low bits of the immediate (the funct7 field distinguishes `srai` from `srli`). There is no `subi`: subtracting a constant is `addi` with a negative immediate. Overflow is ignored: the result is the low 32 bits.

**Loads and stores:** `lw` (word), `lh`/`lhu` (halfword, sign- or zero-extended), `lb`/`lbu` (byte, sign- or zero-extended), `sw`, `sh`, `sb`. The address is rs1 plus the sign-extended 12-bit offset. A load is I-type with the base in rs1; a store is S-type with the base in rs1 and the data in rs2. The offset is in bytes. Only loads and stores touch memory.

**Branches (B-type, opcode 1100011):** `beq`, `bne`, `blt`, `bge`, `bltu`, `bgeu`. They compare two registers and, if the condition holds, add the immediate to the address of the branch itself. There are no condition-code flags: the comparison and the branch are one instruction. The manual lists this as a deliberate choice, noting that x86, Arm, SPARC and PowerPC use condition codes. There is no `bgt` or `ble`: swap the operands of `blt` or `bge`.

**Jumps:** `jal rd, offset` (J-type) jumps to pc plus the offset and writes the address of the next instruction (pc + 4) into rd. `jalr rd, offset(rs1)` (I-type) jumps to rs1 plus the offset with the lowest bit cleared, and also writes pc + 4 into rd. Using x0 as rd discards the link.

**Upper immediates (U-type):** `lui rd, imm` (opcode 0110111) puts imm × 4096 into rd. `auipc rd, imm` (opcode 0010111) adds imm × 4096 to the address of the `auipc` itself, which is how position-independent code forms addresses.

The remaining RV32I instructions (`fence`, `ecall`, `ebreak`) deal with memory ordering and system calls and are covered in later chapters.

### Pseudoinstructions

Assemblers accept friendlier names that expand to real instructions, usually using x0. These are from the RISC-V assembly manual's listing:

| Pseudoinstruction | Expands to | Meaning |
|---|---|---|
| `nop` | `addi x0, x0, 0` | do nothing |
| `mv rd, rs` | `addi rd, rs, 0` | copy a register |
| `not rd, rs` | `xori rd, rs, -1` | bitwise inversion |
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

Notice how much x0 buys: copy, negate, compare with zero and unconditional jump need no dedicated instructions.

### Loading a 32-bit constant

An immediate holds 12 bits, so a full 32-bit constant takes two instructions: `lui` for the upper 20 bits, then `addi` for the lower 12. The trap is that `addi` sign-extends its immediate. If bit 11 of the constant is 1, the `addi` operand is negative and subtracts 4096 from what `lui` set, so `lui` must be loaded with the upper 20 bits plus one.

Take 0x12345678. Its low 12 bits are 0x678 = 1656, which is below 2048, so `lui t0, 0x12345` followed by `addi t0, t0, 1656` gives 0x12345000 + 0x678 = 0x12345678. Now take 0x12345FFF. The low 12 bits are 0xFFF, which as a 12-bit signed number is −1. So the sequence is `lui t0, 0x12346` then `addi t0, t0, -1`: 0x12346000 − 1 = 0x12345FFF. The assembler does this arithmetic for you when you write `li`, but when you read a disassembly you will see the adjusted `lui` value and need to know why.

### Function calls and the stack

The standard calling convention passes the first arguments in a0 to a7 and returns a value in a0 (and a1 for a 64-bit value). The caller executes `jal ra, function` (or the `call` pseudoinstruction), which puts the return address in ra. The callee returns with `ret`.

A function that itself calls another function must save ra, because the inner call overwrites it. It also saves any s-register it wants to use. These go on the **stack**, a region of memory addressed through sp. In the RISC-V ABI the stack grows downward (towards lower addresses) and sp must be aligned to 16 bytes at procedure entry. A function reserves space by subtracting from sp at the start (the **prologue**) and restores sp at the end (the **epilogue**). You will see exactly this in the compiler output below.

```figure
id: riscv-stack-frame-call
kind: diagram
what: A vertical memory diagram with addresses increasing upward. The caller's stack contents lie above; an arrow marks sp before the call. Below it, a 16-byte frame is shown for function f, with offsets sp+0 to sp+15 marked in 4-byte slots; the slot at sp+12 holds the saved ra. Two arrows show sp before (higher address) and after (16 lower) the instruction addi sp, sp, -16, and a second diagram shows the epilogue reversing it. A side panel lists the instruction sequence addi sp,sp,-16 / sw ra,12(sp) / call g / lw ra,12(sp) / addi sp,sp,16 / ret.
teaches: How a prologue and epilogue use the stack to save the return address across a call, and why sp must be restored exactly.
```

## Worked example 1: encoding instructions by hand

The recipe: pick the format from the opcode, convert each field to binary at its width, and concatenate. Every row below was produced by a script that builds the words from the field definitions, and the script was cross-checked against the GNU assembler (see the compiler example later, where the same script reproduced all twelve words that the compiler's assembler emitted).

| Instruction | Format | Fields (31 to 0) | Hex |
|---|---|---|---|
| `add x3, x1, x2` | R | 0000000 · 00010 · 00001 · 000 · 00011 · 0110011 | 0x002081b3 |
| `sub x5, x6, x7` | R | 0100000 · 00111 · 00110 · 000 · 00101 · 0110011 | 0x407302b3 |
| `addi x10, x0, 5` | I | 000000000101 · 00000 · 000 · 01010 · 0010011 | 0x00500513 |
| `addi x11, x10, -1` | I | 111111111111 · 01010 · 000 · 01011 · 0010011 | 0xfff50593 |
| `srai x5, x6, 3` | I (shift) | 0100000 · 00011 · 00110 · 101 · 00101 · 0010011 | 0x40335293 |
| `lw x5, 8(x2)` | I | 000000001000 · 00010 · 010 · 00101 · 0000011 | 0x00812283 |
| `sw x5, 12(x2)` | S | 0000000 · 00101 · 00010 · 010 · 01100 · 0100011 | 0x00512623 |
| `lui x5, 0x12345` | U | 00010010001101000101 · 00101 · 0110111 | 0x123452b7 |
| `mul x5, x6, x7` | R (M extension) | 0000001 · 00111 · 00110 · 000 · 00101 · 0110011 | 0x027302b3 |

Walk through `sw x5, 12(x2)`. A store is S-type, opcode 0100011, funct3 010 for a word. The data register rs2 is x5 = 00101, the base rs1 is x2 = 00010. The offset 12 is 000000001100 in 12 bits. It splits into imm[11:5] = 0000000 (the top seven bits) and imm[4:0] = 01100 (the low five), which sit in bits 31 to 25 and 11 to 7. Notice that rd's position (bits 11 to 7) holds half of the offset, because a store has no destination register.

Now a branch. Take `beq x10, x0, 16`: branch 16 bytes forward if a0 is zero. The offset 16 is 0 0000 0001 0000 in 13 bits (bit 12 down to bit 0). Then imm[12] = 0, imm[11] = 0, imm[10:5] = 000000, imm[4:1] = 1000 (16 ÷ 2 = 8). The word is 0000000 · 00000 · 01010 · 000 · 1000 0 · 1100011, which is **0x00050863**.

For `jal x1, 2048` (a call 2048 bytes ahead, link in ra), the offset is 2048 = 1000 0000 0000, so only imm[11] = 1. In the J format imm[11] lives in instruction bit 20, and everything else is zero, giving **0x001000ef**. A bit you would not guess, but one the table above explains.

The custom opcodes are how an accelerator adds its own instruction. As an illustration only (an invented instruction, not part of any standard), an R-type instruction in custom-0 (opcode 0001011) with funct7 = 0, funct3 = 0, rd = x5, rs1 = x6 and rs2 = x7 encodes as 0x0073028b. Standard tools would not recognise it, and the standard instruction set will never use that opcode.

## Worked example 2: decoding a word

Decode **0xfed79ae3**. In binary: 1111 1110 1101 0111 1001 1010 1110 0011.

1. The low 7 bits are 1100011. That is the BRANCH opcode, so the format is B.
2. funct3 is bits 14 to 12 = 001. For BRANCH, 001 is `bne`.
3. rs1 is bits 19 to 15 = 01111 = x15, which is a5. rs2 is bits 24 to 20 = 01101 = x13, which is a3.
4. The immediate: imm[12] = inst[31] = 1; imm[10:5] = inst[30:25] = 111111; imm[4:1] = inst[11:8] = 1010; imm[11] = inst[7] = 1; imm[0] = 0. Assembled from bit 12 down: 1 1 111111 1010 0 = 1111111110100.
5. As a 13-bit signed number, 1111111110100 is 8180 − 8192 = **−12**.

The instruction is `bne a5, a3, -12`: if a5 is not equal to a3, jump back 12 bytes (three instructions). A loop's closing branch has this shape.

## Worked example 3: reading compiler output

This is output from a real compiler, not hand-written: GCC 16.2.0 for 32-bit RISC-V on Compiler Explorer, with `-O1 -march=rv32i -mabi=ilp32`. The option `-march=rv32i` limits the output to the base ISA (no compressed instructions), and `-mabi=ilp32` selects the 32-bit integer ABI. The C function:

```c
int sum_array(const int *a, int n) {
    int s = 0;
    for (int i = 0; i < n; i++) {
        s += a[i];
    }
    return s;
}
```

and the assembly, with addresses and machine code from the same compiler's assembler:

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

Reading it: the arguments arrive in a0 (the pointer `a`) and a1 (the count `n`), and the result leaves in a0. The compiler did not keep the index `i`. It turned the array access into a pointer that steps by 4 bytes (the size of an `int`) and compares against an end pointer, so the loop body is four instructions: one load, one add, one pointer increment and one branch. The branch at address 32 is the one decoded above: −12 takes pc from 32 back to 20. The `blez a1, .L4` at address 0 is the pseudoinstruction for `bge x0, a1, .L4`, and its machine word 0x02b05463 has rs1 = x0 and rs2 = x11, as that expansion says.

The instruction count follows directly. I ran this machine code on a small script-based RV32I simulator with n = 10 and the array 1 to 10: the result in a0 is 55, and 46 instructions executed, which is 5 (before the loop) + 4 × 10 (loop body) + 1 (`ret`). In general it is 4n + 6 instructions for n ≥ 1. That "instructions per element" figure is exactly the kind of number the performance chapters build on.

Now the function-call case. For `int f(int x) { return g(x) + 1; }` the same compiler and options produce:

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

(The compiler wrote `call g@plt` and `jr ra`; they are the `auipc`/`jalr` pair and the `ret` shown.) The argument x is already in a0 and is passed straight on to g. ra is saved because the `jalr` at address 12 overwrites it with the address of the instruction at 16. Without the save, `ret` would jump back into f itself.

## How to read the instruction-set tables

The authoritative reference is Appendix A of the RISC-V manual (Volume I), "RV32/64G Instruction Set Listings". It has two things you use together.

**The opcode map (Table 66)** is a grid. The rows are instruction bits [6:5] and the columns are bits [4:2]. Bits [1:0] are 11 for every 32-bit instruction, so a major opcode is the row bits, the column bits and 11, concatenated. For example, the row 01 (STORE, OP, LUI...), column 100 gives OP: 01 · 100 · 11 = 0110011. LOAD is row 00, column 000: 0000011. BRANCH is row 11, column 000: 1100011. The cells labelled custom-0 to custom-3 are the ones reserved for your own instructions, and cells labelled reserved should not be used.

**The instruction listing** shows, for each instruction, a bar with the bit fields from 31 down to 0. Constant fields are written in binary (the funct7, funct3 and opcode), variable fields by name (rs1, rd, imm[11:0]), and the mnemonic is at the right. The format key (R, I, S, B, U, J) is at the top of each page.

Method for looking up a word: take the low 7 bits and find the major opcode in the map. That gives the instruction group and usually the format. Then read funct3 and, where the format has it, funct7 to find the row in the listing. Now the field positions are known, so you can extract the registers and the immediate. Try it on the two decoded words in this chapter.

```figure
id: riscv-opcode-map-lookup
kind: table-visual
what: The Table 66 grid (4 rows by 8 columns, rows inst[6:5] = 00, 01, 10, 11; columns inst[4:2] = 000 to 111) with the RV32I cells highlighted: LOAD, STORE, OP-IMM, OP, LUI, AUIPC, BRANCH, JALR, JAL, and the four custom cells in another colour. Beside it, three worked arrows: 0110011 resolving to OP, 1100011 resolving to BRANCH, 0001011 resolving to custom-0, with the row and column bits written out.
teaches: How a 7-bit opcode is turned into a cell in the opcode map, and where the free custom opcode space is.
```

## Common mistakes

- **Using the wrong offset unit.** A load or store offset is in bytes, so `lw x5, 8(x2)` is the word at byte address sp + 8, not the eighth word. Branch and jump offsets are also byte counts, but are always even, and in practice multiples of 4 without the C extension.
- **Forgetting the sign extension in `lui` plus `addi`.** If bit 11 of the constant is 1, the upper part must be one higher, as the 0x12345FFF example showed.
- **Expecting a `subi`, a `bgt` or flags.** There is no subtract-immediate (use `addi` with a negative value), no `bgt` (swap the operands of `blt`) and no carry or zero flag.
- **Confusing `srl` and `sra`.** `srl` fills with zeros and treats the value as unsigned. `sra` copies the sign bit. For −8 shifted right by 1, `srl` gives a huge positive number and `sra` gives −4.
- **Treating x0 as an ordinary register.** Writing to it is silently dropped. A result you wanted in x0 is lost.
- **Out-of-range branches.** A conditional branch reaches only −4096 to +4094 bytes. For a farther target, an assembler (or you) branches over a `jal` using the inverted condition.
- **Not saving ra.** A function that makes a call without saving ra returns to the wrong place. A function that uses s0 to s11 without saving and restoring them breaks its caller.
- **Mixing up signed and unsigned loads.** `lb` of the byte 0xFF gives −1 (0xFFFFFFFF), but `lbu` gives 255. Choose by the type of the C variable.
- **Believing pseudoinstructions are real.** `mv`, `li`, `j`, `ret` and `call` do not exist in the encoding tables. A disassembler may show them, but the hardware only ever sees the real instruction.

## Check yourself

<details><summary>1. Encode `addi x6, x7, -8` as a 32-bit hex word.</summary>

I-type, opcode 0010011, funct3 000, rd = x6 = 00110, rs1 = x7 = 00111. The immediate −8 in 12 bits is 111111111000. The word is 111111111000 · 00111 · 000 · 00110 · 0010011 = 1111 1111 1000 0011 1000 0011 0001 0011 = **0xff838313**.
</details>

<details><summary>2. Decode 0x00112623. What is it, and why is the offset spread across two fields?</summary>

Binary: 0000000 00001 00010 010 01100 0100011. The opcode 0100011 is STORE (S-type) and funct3 010 is a word, so this is `sw`. rs2 = 00001 = x1 (ra), rs1 = 00010 = x2 (sp). The immediate is imm[11:5] = 0000000 joined with imm[4:0] = 01100, which is 12. So it is `sw ra, 12(sp)`, the return-address save from the call example. The offset is split because a store writes memory instead of a register, so it has no rd; the bits of rd's position are reused to hold the low five bits of the offset, which keeps rs1 and rs2 where they are in every other format.
</details>

<details><summary>3. Write the instruction sequence to load 0x7FFFF800 into t0, and check it.</summary>

The low 12 bits are 0x800 = 100000000000, which as a signed 12-bit number is −2048 (bit 11 is set). So the upper part must be one more than 0x7FFFF: `lui t0, 0x80000` then `addi t0, t0, -2048`. Check: 0x80000000 − 2048 = 0x80000000 − 0x800 = 0x7FFFF800. ✓ (A script that runs the two instructions on the simulator gives 0x7ffff800.) A naive `lui t0, 0x7FFFF` with `addi t0, t0, 0x800` is not even encodable, because 2048 does not fit in a signed 12-bit field.
</details>

<details><summary>4. A loop body is 5000 bytes long and ends with `bne x5, x6, loop_start`. Can the assembler emit this as a single branch? What does it do instead?</summary>

The offset would be about −5000 bytes, outside the −4096 to +4094 range of the 13-bit B immediate, so a single `bne` cannot reach. The assembler (or linker relaxation) emits the inverted branch over an unconditional jump: `beq x5, x6, skip` then `jal x0, loop_start`, with `skip` on the instruction after the `jal`. `jal` reaches ±1 MiB, so it covers the distance. For a body of 3000 bytes, the offset fits and one `bne` is enough.
</details>

<details><summary>5. Why can RISC-V copy a register, negate a value and test for zero without having instructions named for them?</summary>

Because x0 reads as zero and discards writes, the ordinary arithmetic instructions double as those operations. `mv rd, rs` is `addi rd, rs, 0`. `neg rd, rs` is `sub rd, x0, rs`, which computes 0 − rs. `seqz rd, rs` is `sltiu rd, rs, 1`, which is 1 only when the unsigned value rs is below 1, that is when rs is 0. This keeps the instruction set small and the decoder simple, at the cost of readability in raw disassembly, which assemblers repair with pseudoinstruction names.
</details>

## Go deeper

**Do it yourself.** Open Compiler Explorer (godbolt.org), choose C, pick a RISC-V rv32 gcc compiler, and set the options `-O1 -march=rv32i -mabi=ilp32`. Write small functions (a dot product, a maximum, a function with a conditional) and decode two or three instructions from each by hand using the tables above. Then compare `-O0` with `-O1` and see which instructions disappear. For a native toolchain, the GNU or LLVM RISC-V toolchains install on most platforms, and `riscv64-unknown-elf-objdump -d` (or its equivalent for your toolchain) disassembles an object file.

**Where this goes next.** The next chapter builds the hardware that executes these instructions: the register file, the ALU and the control logic. The chapter after writes it in Verilog and runs a program on it. Extensions return later: the vector extension in the modern-CPU chapter, and BF16 and other number formats in the AI numerics chapter.

**Read.** The official manual, *The RISC-V Instruction Set Manual, Volume I: Unprivileged Architecture* (RISC-V International), is free and readable: Chapter 2 and Appendix A cover this chapter, and its shaded commentary paragraphs explain the design decisions. For a textbook treatment, *Computer Organization and Design: The Hardware/Software Interface, RISC-V Edition* by David Patterson and John Hennessy builds a RISC-V processor in the same order as this part of the course.
