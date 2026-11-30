---
title: A working CPU in Verilog
summary: Build a single-cycle RV32I processor in Verilog module by module, run a program on it in simulation, check it with a testbench, debug it from a waveform, and put it on an FPGA with memory-mapped LEDs.
level: advanced
minutes: 35
format: lessons
prerequisites: [datapath-alu, verilog-systemverilog-basics, fpga-architecture-and-flow]
needs:
  - the RV32I instruction formats, immediates and machine words | instruction-sets-riscv
  - the single-cycle datapath, its muxes and control signals such as reg_write and alu_op | datapath-alu
  - modules, always blocks and non-blocking assignment | verilog-systemverilog-basics
  - testbenches, waveforms, and why != can hide an X | simulation-testbenches-waveforms
  - block RAM, LUTs and constraints files | fpga-architecture-and-flow
reviewed: 2026-11-30
sources:
  - The RISC-V Instruction Set Manual, Volume I (Unprivileged), document version 20261126, chapter 2 and Appendix A | https://github.com/riscv/riscv-isa-manual
  - Icarus Verilog documentation, getting started and command-line flags | https://steveicarus.github.io/iverilog/usage/getting_started.html
  - riscv-tests, unit tests for RISC-V processors (README) | https://github.com/riscv-software-src/riscv-tests
  - riscv-test-env, the p environment header (riscv_test.h) used by riscv-tests: start-up CSR code and the tohost result write | https://raw.githubusercontent.com/riscv/riscv-test-env/master/p/riscv_test.h
  - riscv-formal, formal verification framework for RISC-V processors (README) | https://github.com/YosysHQ/riscv-formal
  - Spike, the RISC-V ISA simulator (README) | https://github.com/riscv-software-src/riscv-isa-sim
  - RISCV-DV, instruction generator for RISC-V processor verification (README) | https://github.com/chipsalliance/riscv-dv
  - sail-riscv, the formal specification of the RISC-V ISA in Sail (README) | https://github.com/riscv/sail-riscv
---

## Why this matters

This is the course's first complete hardware design: the last chapter's datapath as Verilog modules, running a real program in simulation and on an FPGA. Accelerators contain small control cores like this one to sequence their work, and every chip is tested the way you test this one.

## What you will be able to do

- Say what each module of a small RISC-V CPU does.
- Test a program on it and debug a failure from the waveform.
- Light FPGA LEDs with a store, and say why memory is the hard part.

## Seven small modules make a CPU

The CPU is seven Verilog modules nested inside each other. `cpu` holds the **program counter** (PC, the address of the current instruction) and wires four blocks together, including the `alu` (arithmetic logic unit). `soc` adds the memories and the LEDs.

```figure
id: cpu-module-hierarchy
kind: interactive
what: Nested boxes for the Verilog hierarchy. fpga_top contains soc, which contains cpu (holding control, imm_gen, regfile and alu), an instruction ROM rom[0:255], a data RAM ram[0:63] and the LED register leds[7:0]. Arrows between cpu and the memories carry imem_addr, imem_data, dmem_addr, dmem_wdata, dmem_we and dmem_rdata, with a mux on dmem_addr[31] choosing RAM or LEDs. Clicking a module lists its ports with direction and width, exactly as declared in the chapter's code, and says its job in one line.
teaches: How the modules nest, which signals cross each boundary, and that the memories sit outside the CPU.
```

<details class="more"><summary>More detail: what the CPU runs, the register file and the ALU</summary>

**What we build.** The single-cycle processor from the datapath chapter. It runs these RV32I instructions (the 32-bit base integer instructions of RISC-V): all register-register and register-immediate arithmetic and logic, `lw`, `sw`, all six branches, `jal`, `jalr`, `lui` and `auipc`. It omits the byte and halfword loads and stores (`lb`, `lbu`, `lh`, `lhu`, `sb`, `sh`), `fence`, `ecall` and `ebreak`, and all extensions, so it is an RV32I subset. It has no illegal-instruction detection: an unsupported instruction does something arbitrary. For instance, `mul` has the R-type opcode with funct7 = 0000001, and this control unit looks only at bit 30 of funct7, so a `mul` would execute as an `add`.

| Module | Job |
|---|---|
| `regfile` | 32 registers, two combinational read ports, one clocked write port, x0 hardwired to 0 |
| `imm_gen` | builds the 32-bit immediate for the I, S, B, U or J format |
| `alu` | the operations in the ALU table, plus the `zero`, `lt` and `ltu` flags |
| `control` | opcode, funct3 and bit 30 in, all control signals out |
| `cpu` | wires the above together with the PC, the next-address logic and the result mux |
| `soc` | the CPU with an instruction ROM, a data RAM and a memory-mapped LED register |
| `fpga_top` | clock and reset handling for a board |

The code is plain Verilog-2001 style (`always @*`, `always @(posedge clk)`, `reg` and `wire`), so it runs on any simulator and on Yosys. Signal names match the control-signal table in the datapath chapter.

```verilog
module regfile (
    input         clk,
    input         we,
    input  [4:0]  ra1,
    input  [4:0]  ra2,
    input  [4:0]  wa,
    input  [31:0] wd,
    output [31:0] rd1,
    output [31:0] rd2
);
    reg [31:0] regs [0:31];
    integer i;

    initial begin
        for (i = 0; i < 32; i = i + 1) regs[i] = 32'd0;
    end

    assign rd1 = (ra1 == 5'd0) ? 32'd0 : regs[ra1];
    assign rd2 = (ra2 == 5'd0) ? 32'd0 : regs[ra2];

    always @(posedge clk) begin
        if (we && (wa != 5'd0)) regs[wa] <= wd;
    end
endmodule
```

The two read ports are continuous assignments, so they are combinational: change `ra1` and `rd1` changes at once. The write happens at the clock edge (non-blocking assignment) and ignores register 0. The read ports also force a read of register 0 to return 0, so the guarantee holds even if something writes the array another way. The `initial` loop sets every register to zero so that simulation shows 0 instead of `x` (unknown). An FPGA can set initial values when it is configured, but the flip-flops of a fabricated chip power up in an unknown state, so a real program must not assume registers start at zero.

```verilog
module alu (
    input      [31:0] a,
    input      [31:0] b,
    input      [3:0]  alu_op,
    output reg [31:0] result,
    output            zero,
    output            lt,
    output            ltu
);
    // a - b computed as a + ~b + 1 in 33 bits; bit 32 is the carry out
    wire [32:0] diff = {1'b0, a} + {1'b0, ~b} + 33'd1;
    wire        ovf  = (a[31] ^ b[31]) & (a[31] ^ diff[31]);

    assign zero = (diff[31:0] == 32'd0);
    assign lt   = diff[31] ^ ovf;
    assign ltu  = ~diff[32];

    always @* begin
        case (alu_op)
            4'b0000: result = a + b;
            4'b1000: result = diff[31:0];
            4'b0001: result = a << b[4:0];
            4'b0010: result = {31'd0, lt};
            4'b0011: result = {31'd0, ltu};
            4'b0100: result = a ^ b;
            4'b0101: result = a >> b[4:0];
            4'b1101: result = $signed(a) >>> b[4:0];
            4'b0110: result = a | b;
            4'b0111: result = a & b;
            default: result = 32'd0;
        endcase
    end
endmodule
```

`diff` is the 33-bit result of A + ~B + 1: the low 32 bits are A − B and bit 32 is the carry out. `lt` is the sign of the difference XOR the signed overflow, and `ltu` is the inverse of the carry out, as derived in the datapath chapter. `$signed(a) >>> b[4:0]` is an arithmetic right shift: `>>>` shifts in the sign bit only when its left operand is signed, which is why `a` is wrapped in `$signed`. The `>>` on the line above it shifts in zeros.

</details>

## The immediate is a bit puzzle

An instruction carries its constant, the **immediate**, in scattered pieces. `imm_gen` glues them back into 32 bits and copies bit 31 into the top (sign extension). Get one width wrong and a jump lands somewhere else.

```figure
id: cpu-imm-gen-bits
kind: interactive
what: The 32 bits of one instruction from the sum program, coloured by field (imm pieces, rs1, rs2, funct3, rd, opcode), above the 32 bits of the immediate imm_gen builds from it, with a line from every immediate bit back to the instruction bit it copies; the sign copies of bit 31 and the constant zeros are marked. Five chips pick an instruction of each format (I, S, B, U, J). Clicking an instruction bit flips it, and the immediate's value, its hex and the width sum of the concatenation (for B: 19 + 1 + 1 + 6 + 4 + 1 = 32) update.
teaches: Each format scatters the immediate differently, the top bits are copies of bit 31, branch and jump offsets end in a free zero, and every concatenation must add up to 32 bits.
```

<details class="more"><summary>More detail: the imm_gen module, and counting widths</summary>

```verilog
module imm_gen (
    input      [31:0] inst,
    input      [2:0]  imm_sel,
    output reg [31:0] imm
);
    localparam IMM_I = 3'd0;
    localparam IMM_S = 3'd1;
    localparam IMM_B = 3'd2;
    localparam IMM_U = 3'd3;
    localparam IMM_J = 3'd4;

    always @* begin
        case (imm_sel)
            IMM_I:   imm = {{20{inst[31]}}, inst[31:20]};
            IMM_S:   imm = {{20{inst[31]}}, inst[31:25], inst[11:7]};
            IMM_B:   imm = {{19{inst[31]}}, inst[31], inst[7], inst[30:25], inst[11:8], 1'b0};
            IMM_U:   imm = {inst[31:12], 12'd0};
            IMM_J:   imm = {{11{inst[31]}}, inst[31], inst[19:12], inst[20], inst[30:21], 1'b0};
            default: imm = 32'd0;
        endcase
    end
endmodule
```

These lines are the immediate table of the instruction-set chapter turned into concatenations. The B-type line is where mistakes happen: `{{19{inst[31]}}, inst[31], inst[7], inst[30:25], inst[11:8], 1'b0}` is 19 copies of the sign bit, then imm[12], imm[11], imm[10:5], imm[4:1] and the implicit zero: 19 + 1 + 1 + 6 + 4 + 1 = 32 bits. The J-type line is 11 + 1 + 8 + 1 + 10 + 1 = 32 bits. A concatenation one bit short or long is zero-extended or truncated silently, and the error shows up as a wrong jump target many cycles later.

</details>

## One instruction per clock tick

The test program adds 1 to 10 in a loop. Each cycle the control unit decodes one instruction and steers the datapath; at the rising clock edge, a register is written and the PC moves on.

```figure
id: cpu-sum-step
kind: interactive
what: The ten-line sum program (address, machine word, assembly) with the instruction at the PC highlighted, beside the registers x1 (sum), x2 (i), x3 (limit) and x4 (LED address), RAM word 0 and eight LEDs. For the current cycle a panel shows the control signals (reg_write, b_sel, mem_write, branch and take, result_sel), what the ALU computes with the real numbers, and what changes at the clock edge (for example x1 becomes 3, PC becomes 0x10). Clicking the clock symbol or Next ticks one cycle; clicking a program line runs to the next time that line executes. All values come from a model of the chapter's Verilog.
teaches: A single-cycle CPU finishes one instruction per clock cycle: the PC and one register change at each edge, and a taken branch is just a different next PC.
```

<details class="more"><summary>More detail: the program, the control unit and the cpu module</summary>

The program sums 1 to 10, stores the sum in RAM word 0 and writes it to the LEDs, then loops forever:

| Address | Machine code | Assembly | Comment |
|---|---|---|---|
| 0x00 | 0x00000093 | `addi x1, x0, 0` | sum = 0 |
| 0x04 | 0x00100113 | `addi x2, x0, 1` | i = 1 |
| 0x08 | 0x00b00193 | `addi x3, x0, 11` | limit = 11 |
| 0x0c | 0x002080b3 | `loop: add x1, x1, x2` | sum += i |
| 0x10 | 0x00110113 | `addi x2, x2, 1` | i += 1 |
| 0x14 | 0xfe311ce3 | `bne x2, x3, loop` | repeat while i is not 11 |
| 0x18 | 0x00102023 | `sw x1, 0(x0)` | RAM word 0 = sum |
| 0x1c | 0x80000237 | `lui x4, 0x80000` | x4 = 0x80000000, the LED address |
| 0x20 | 0x00122023 | `sw x1, 0(x4)` | LEDs = low 8 bits of the sum |
| 0x24 | 0x0000006f | `done: jal x0, done` | stop: jump to itself |

`prog.hex` holds the ten words, one per line, in this order; `$readmemh` fills the ROM from index 0:

```text
00000093
00100113
00b00193
002080b3
00110113
fe311ce3
00102023
80000237
00122023
0000006f
```

Check one word by hand. `bne x2, x3, loop` is at 0x14 and `loop` is at 0x0c, so the offset is 0x0c − 0x14 = −8. In 13 bits that is 1 1111 1111 1000: imm[12] = 1, imm[11] = 1, imm[10:5] = 111111, imm[4:1] = 1100. With rs2 = x3 = 00011, rs1 = x2 = 00010, funct3 = 001 (`bne`) and opcode 1100011, the word is 1 111111 00011 00010 001 1100 1 1100011 = 0xfe311ce3.

The sum is 1 + 2 + … + 10 = 10 × 11 / 2 = 55 = 0x37. The loop runs 10 times, 3 instructions each: 3 setup instructions, 30 loop instructions, then `sw`, `lui`, `sw`, so the CPU reaches the final `jal` on cycle 3 + 30 + 3 + 1 = 37 and stays there.

```verilog
module control (
    input      [6:0] opcode,
    input      [2:0] funct3,
    input            funct7_5,
    output reg       reg_write,
    output reg [1:0] a_sel,       // 0: rs1, 1: pc, 2: zero
    output reg       b_sel,       // 0: rs2, 1: immediate
    output reg [2:0] imm_sel,     // 0: I, 1: S, 2: B, 3: U, 4: J
    output reg [3:0] alu_op,
    output reg       mem_write,
    output reg [1:0] result_sel,  // 0: ALU, 1: data memory, 2: pc + 4
    output reg       branch,
    output reg       jump,
    output reg       jalr
);
    always @* begin
        reg_write  = 1'b0;
        a_sel      = 2'd0;
        b_sel      = 1'b0;
        imm_sel    = 3'd0;
        alu_op     = 4'b0000;
        mem_write  = 1'b0;
        result_sel = 2'd0;
        branch     = 1'b0;
        jump       = 1'b0;
        jalr       = 1'b0;

        case (opcode)
            7'b0110011: begin                    // R-type
                reg_write = 1'b1;
                alu_op    = {funct7_5, funct3};
            end
            7'b0010011: begin                    // I-type arithmetic
                reg_write = 1'b1;
                b_sel     = 1'b1;
                imm_sel   = 3'd0;
                alu_op    = {funct7_5 & (funct3 == 3'b101), funct3};
            end
            7'b0000011: begin                    // lw
                reg_write  = 1'b1;
                b_sel      = 1'b1;
                imm_sel    = 3'd0;
                result_sel = 2'd1;
            end
            7'b0100011: begin                    // sw
                b_sel     = 1'b1;
                imm_sel   = 3'd1;
                mem_write = 1'b1;
            end
            7'b1100011: begin                    // branches
                imm_sel = 3'd2;
                alu_op  = 4'b1000;
                branch  = 1'b1;
            end
            7'b1101111: begin                    // jal
                reg_write  = 1'b1;
                imm_sel    = 3'd4;
                result_sel = 2'd2;
                jump       = 1'b1;
            end
            7'b1100111: begin                    // jalr
                reg_write  = 1'b1;
                b_sel      = 1'b1;
                imm_sel    = 3'd0;
                result_sel = 2'd2;
                jalr       = 1'b1;
            end
            7'b0110111: begin                    // lui
                reg_write = 1'b1;
                a_sel     = 2'd2;
                b_sel     = 1'b1;
                imm_sel   = 3'd3;
            end
            7'b0010111: begin                    // auipc
                reg_write = 1'b1;
                a_sel     = 2'd1;
                b_sel     = 1'b1;
                imm_sel   = 3'd3;
            end
            default: ;                           // unknown opcode: do nothing
        endcase
    end
endmodule
```

Every output gets a default value first, then `case` overrides what each opcode needs. That avoids **inferred latches**: if a path through an `always @*` block leaves an output unassigned, synthesis must hold the old value, which builds a latch. The `default: ;` arm leaves an unknown opcode with all defaults: no register write, no memory write, no jump. Look again at the I-type `alu_op`: `{funct7_5 & (funct3 == 3'b101), funct3}`. Bit 30 only counts when funct3 says shift right, because for every other I-type instruction bit 30 is part of the immediate.

```verilog
module cpu (
    input         clk,
    input         rst,
    output [31:0] imem_addr,
    input  [31:0] imem_data,
    output [31:0] dmem_addr,
    output [31:0] dmem_wdata,
    output        dmem_we,
    input  [31:0] dmem_rdata
);
    reg  [31:0] pc;
    wire [31:0] inst = imem_data;
    assign imem_addr = pc;

    wire [6:0] opcode = inst[6:0];
    wire [4:0] rd     = inst[11:7];
    wire [2:0] funct3 = inst[14:12];
    wire [4:0] rs1    = inst[19:15];
    wire [4:0] rs2    = inst[24:20];

    wire       reg_write, b_sel, mem_write, branch, jump, jalr;
    wire [1:0] a_sel, result_sel;
    wire [2:0] imm_sel;
    wire [3:0] alu_op;

    control ctl (
        .opcode(opcode), .funct3(funct3), .funct7_5(inst[30]),
        .reg_write(reg_write), .a_sel(a_sel), .b_sel(b_sel), .imm_sel(imm_sel),
        .alu_op(alu_op), .mem_write(mem_write), .result_sel(result_sel),
        .branch(branch), .jump(jump), .jalr(jalr)
    );

    wire [31:0] imm;
    imm_gen ig (.inst(inst), .imm_sel(imm_sel), .imm(imm));

    wire [31:0] rd1, rd2;
    reg  [31:0] result;
    regfile rf (
        .clk(clk), .we(reg_write & ~rst),
        .ra1(rs1), .ra2(rs2), .wa(rd), .wd(result),
        .rd1(rd1), .rd2(rd2)
    );

    wire [31:0] alu_a = (a_sel == 2'd0) ? rd1 : (a_sel == 2'd1) ? pc : 32'd0;
    wire [31:0] alu_b = b_sel ? imm : rd2;
    wire [31:0] alu_result;
    wire        zero, lt, ltu;
    alu u_alu (
        .a(alu_a), .b(alu_b), .alu_op(alu_op),
        .result(alu_result), .zero(zero), .lt(lt), .ltu(ltu)
    );

    assign dmem_addr  = alu_result;
    assign dmem_wdata = rd2;
    assign dmem_we    = mem_write & ~rst;

    wire [31:0] pc_plus4  = pc + 32'd4;
    wire [31:0] pc_target = pc + imm;

    always @* begin
        case (result_sel)
            2'd0:    result = alu_result;
            2'd1:    result = dmem_rdata;
            default: result = pc_plus4;
        endcase
    end

    reg take;
    always @* begin
        case (funct3)
            3'b000:  take = zero;
            3'b001:  take = ~zero;
            3'b100:  take = lt;
            3'b101:  take = ~lt;
            3'b110:  take = ltu;
            3'b111:  take = ~ltu;
            default: take = 1'b0;
        endcase
    end

    wire [31:0] pc_next = jalr ? {alu_result[31:1], 1'b0}
                        : (jump | (branch & take)) ? pc_target
                        : pc_plus4;

    always @(posedge clk) begin
        if (rst) pc <= 32'd0;
        else     pc <= pc_next;
    end
endmodule
```

Notes on `cpu`:

- It does not contain the memories. It exposes `imem_*` and `dmem_*` ports, so the same core can be connected to a different memory system. Instruction memory is read combinationally: `imem_data` follows `imem_addr` at once.
- `.we(reg_write & ~rst)` and `dmem_we = mem_write & ~rst` stop the instruction at address 0 from writing registers or memory while reset is held. Without them, a first instruction such as `addi x1, x1, 1` would run once per reset cycle.
- `take` implements the branch condition table: funct3 picks the flag, and bit 0 inverts it.
- `pc_next` is a three-way choice: the `jalr` target with bit 0 cleared, the PC-relative target for `jal` or a taken branch, or PC + 4.
- Only the PC and the register file hold state; the data memory is outside this module.

</details>

## Address bit 31 picks RAM or LEDs

`soc` decodes a data address with very few bits. Bit 31 = 0 selects the 64-word RAM, and bits 7:2 pick the word; bit 31 = 1 selects an 8-bit LED register. Driving a device with an ordinary store is **memory-mapped I/O** (input/output).

```figure
id: cpu-memory-map
kind: interactive
what: A 32-bit data address drawn as clickable bits, with bit 31 marked "RAM or I/O", bits 7:2 marked "RAM word" and every other bit greyed as ignored. Beside it the memory map: the data RAM as an 8 by 8 grid of 64 words and the LED register as eight LEDs, with the word or register the address reaches highlighted. Preset chips load the program's two store addresses (0x00000000 and 0x80000000) and two surprising ones (0x00000100 reaches RAM word 0 again; 0x80001234 still reaches the LEDs). A note shows that the instruction ROM is on its own bus.
teaches: A memory map is just a decision on a few address bits, so an I/O device looks like an ordinary address, and undecoded bits make addresses repeat.
```

<details class="more"><summary>More detail: the soc module, and word addressing</summary>

```verilog
module soc (
    input            clk,
    input            rst,
    output reg [7:0] leds
);
    reg [31:0] rom [0:255];
    reg [31:0] ram [0:63];
    integer i;

    initial begin
        $readmemh("prog.hex", rom);
        for (i = 0; i < 64; i = i + 1) ram[i] = 32'd0;
        leds = 8'd0;
    end

    wire [31:0] imem_addr, imem_data;
    wire [31:0] dmem_addr, dmem_wdata, dmem_rdata;
    wire        dmem_we;

    cpu core (
        .clk(clk), .rst(rst),
        .imem_addr(imem_addr), .imem_data(imem_data),
        .dmem_addr(dmem_addr), .dmem_wdata(dmem_wdata),
        .dmem_we(dmem_we), .dmem_rdata(dmem_rdata)
    );

    assign imem_data = rom[imem_addr[9:2]];

    wire is_io = dmem_addr[31];
    assign dmem_rdata = is_io ? {24'd0, leds} : ram[dmem_addr[7:2]];

    always @(posedge clk) begin
        if (dmem_we) begin
            if (is_io) leds <= dmem_wdata[7:0];
            else       ram[dmem_addr[7:2]] <= dmem_wdata;
        end
    end
endmodule
```

The ROM is 256 words (1 KiB) filled from `prog.hex` at the start of simulation; the RAM is 64 words (256 bytes). Both are indexed by **word**: the byte address is divided by 4 by dropping its two low bits, so the ROM uses `imem_addr[9:2]` and the RAM uses `dmem_addr[7:2]`. Using the full byte address as an index is a classic bug.

A store with address bit 31 set writes the 8-bit `leds` register, whose pins go to the outside world, the same mechanism the microcontroller chapter showed with `PORTB`. Loads from the I/O address read the register back. Loads and stores in the RAM region wrap around, because only bits 7:2 are used. A real system decodes address ranges and signals an error for unmapped addresses.

</details>

## Test it, then read the waveform

The testbench waits 50 cycles and prints PASS only if RAM word 0 holds 55 and the LEDs show 0x37. When it fails, find the first cycle where the waveform differs from a correct run. A pass proves only what the program exercised.

```figure
id: cpu-sum-waveform
kind: interactive
what: A waveform of the first 38 cycles after reset of the sum program. Rows: clk; rst (high for the first three edges); pc (00, 04, 08, then 0c, 10, 14 ten times, then 18, 1c, 20, 24, 24); inst (the instruction's name); branch and take (high on cycles 6, 9, ... 30, low on 33); dmem_we (high on cycles 34 and 36); x1 (0, 1, 3, 6, 0a, 0f, 15, 1c, 24, 2d, 37); x2 (counting to 0b); leds (00 until after cycle 36, then 37). Loop iterations 1 to 3 and 10 are marked. A cursor dragged along the waveform reads out every value and decodes the instruction. Chips pick the correct CPU or one of two planted bugs; the testbench verdict line shows what the testbench would print, and the first differing cycle is marked in red.
teaches: What a correct run looks like, how to find the first cycle where a broken one deviates, and that a passing test can still hide a bug.
```

<details class="more"><summary>More detail: the testbench, running it, the debug method and verification tools</summary>

```verilog
`timescale 1ns/1ps
module tb;
    reg clk = 1'b0;
    reg rst = 1'b1;
    wire [7:0] leds;

    soc dut (.clk(clk), .rst(rst), .leds(leds));

    always #5 clk = ~clk;

    initial begin
        $dumpfile("cpu.vcd");
        $dumpvars(0, tb);
        repeat (3) @(posedge clk);
        #1 rst = 1'b0;
        repeat (50) @(posedge clk);
        #1;
        if (dut.ram[0] === 32'd55 && leds === 8'h37)
            $display("PASS: ram[0] = %0d, leds = %h", dut.ram[0], leds);
        else
            $display("FAIL: ram[0] = %0d, leds = %h", dut.ram[0], leds);
        $finish;
    end
endmodule
```

The testbench makes a 10 ns clock, holds `rst` high for three rising edges, releases it just after an edge, waits 50 cycles (more than the 37 needed) and checks the two results with `===`, which counts `x` as a mismatch. A check written as `if (dut.ram[0] != 55) fail` would silently pass when the result is `x`. `$dumpfile` and `$dumpvars` write every signal to a VCD file for the waveform viewer.

Run it from the directory that holds the sources and `prog.hex` (the hex file name is resolved relative to where you run `vvp`):

```sh
iverilog -g2005 -Wall -o sim regfile.v imm_gen.v alu.v control.v cpu.v soc.v tb.v
vvp sim
gtkwave cpu.vcd
```

The first command compiles with most warnings on, the second runs the simulation and the third opens the waveform. With Icarus Verilog 13.0 the run prints `PASS: ram[0] = 55, leds = 37`. It also warns that the design modules have no timescale (only the testbench sets one) and that `prog.hex` has fewer words than the 256-word ROM; both are harmless here, and the unfilled ROM words read as `x`.

**Reading the run.** Add `pc`, `inst`, `alu_result`, `branch`, `take`, `pc_next` and `dut.core.rf.regs[1]` and `regs[2]` from `dut.core`. At each rising edge the PC takes the previous `pc_next` and the register being written takes its new value:

| Cycle | PC before | Instruction | x1 after | x2 after | PC after |
|---|---|---|---|---|---|
| 1 | 0x00 | `addi x1, x0, 0` | 0 | 0 | 0x04 |
| 2 | 0x04 | `addi x2, x0, 1` | 0 | 1 | 0x08 |
| 3 | 0x08 | `addi x3, x0, 11` | 0 | 1 | 0x0c |
| 4 | 0x0c | `add x1, x1, x2` | 1 | 1 | 0x10 |
| 5 | 0x10 | `addi x2, x2, 1` | 1 | 2 | 0x14 |
| 6 | 0x14 | `bne x2, x3, loop` (taken) | 1 | 2 | 0x0c |
| 7 | 0x0c | `add x1, x1, x2` | 3 | 2 | 0x10 |
| 31 | 0x0c | `add x1, x1, x2` | 55 | 10 | 0x10 |
| 32 | 0x10 | `addi x2, x2, 1` | 55 | 11 | 0x14 |
| 33 | 0x14 | `bne x2, x3, loop` (not taken) | 55 | 11 | 0x18 |
| 34 | 0x18 | `sw x1, 0(x0)` | 55 | 11 | 0x1c |
| 36 | 0x20 | `sw x1, 0(x4)` | 55 | 11 | 0x24 |
| 37 | 0x24 | `jal x0, done` | 55 | 11 | 0x24 |

**Debugging a failure** works like bisecting a software bug:

1. Find the **first wrong architectural value**: the first cycle in which a register or the PC is wrong. Everything after it is a consequence.
2. Read `inst` in that cycle and decode it by hand. If it is not the instruction you meant, the memory contents or the PC are wrong, and the problem is earlier.
3. Walk the datapath for that instruction: `imm`, `alu_a`, `alu_b`, `alu_op`, `alu_result`, `result_sel`, the write enable and the destination. The first signal that disagrees with your hand calculation is in the faulty block.
4. Look for `x` (red in most viewers): an uninitialised register or memory word, a missing `case` default, or a wrongly connected port. An `x` in the PC makes every later cycle meaningless.

A real example, reproduced in Icarus: write the I-type line of `control` as `alu_op = {funct7_5, funct3}`, and run `addi x1, x0, 5` then `addi x2, x1, -1` (words 0x00500093 and 0xfff08113). The result is x2 = **6**, not 4. The immediate −1 is 0xFFF, so bit 30 is 1, `alu_op` shows 1000 (SUB) instead of 0000 (ADD), and the ALU computed 5 − (−1). The sum program never runs an `addi` with bit 30 set, so it passes with this bug.

**How to know it is right.** A passing program is a start, not a proof. The layers, from cheapest:

1. **Directed tests.** One short program per instruction or class, with the expected state written down from a model you trust, not from the waveform you are checking.
2. **A reference model.** Run the same program on a software model of the ISA (instruction set architecture) and compare registers, memory and PC after every instruction. This chapter's figures use such a model, a JavaScript copy of the design checked cycle by cycle against the Icarus run. For a real core the reference is an established simulator: **Spike**, the RISC-V ISA simulator, or **sail-riscv**, the formal specification of the ISA written in the Sail language and adopted by RISC-V International.
3. **The official tests.** **riscv-tests** has unit tests for RISC-V processors; the `rv32ui` set has one assembly file per user-level integer instruction (`add.S`, `lw.S`, `bne.S` …). A test signals its result by writing to a `tohost` location. You need the RISC-V GNU toolchain to build them, and the standard start-up code uses CSR (control and status register) instructions (such as `csrw mtvec` and `csrr mhartid`) that this CPU lacks, so add them or use a minimal environment. The byte and halfword tests would fail on this subset.
4. **Random instruction streams.** **RISCV-DV** is an open-source SystemVerilog and UVM (Universal Verification Methodology) instruction generator that can co-simulate against Spike and Sail; it is aimed at full-featured cores.
5. **Formal verification.** **riscv-formal** checks a core against a formal description of the ISA, over all instruction sequences up to a bounded number of cycles. The core must expose the **RISC-V Formal Interface (RVFI)**, a trace of each retired instruction, and the checks run with SymbiYosys. Its README calls it work in progress, and it includes example bindings for the PicoRV32 core.

**What was checked for this chapter.** Every Verilog block compiles with Icarus Verilog and lints clean with Verilator, and Yosys synthesises the `cpu` module. The testbench above was run with Icarus Verilog 13.0 and printed PASS, and the two planted bugs in the figure were run the same way (the branch bug prints `FAIL: ram[0] = 1, leds = 01`; the bit-30 bug prints PASS).

</details>

## On an FPGA, memory must answer at once

`fpga_top` adds a reset synchroniser, and the board's LEDs show 0011 0111 within 37 cycles. The CPU expects each memory to answer in the same cycle. FPGA block RAM answers at the next clock edge, so dropping it in breaks the CPU.

```figure
id: cpu-fetch-timing
kind: interactive
what: A timing diagram of the first 12 cycles after reset: clk, pc, and the instruction the CPU executes, for the chapter's ROM (read at once) and for a ROM that registers its address at the clock edge (read on the clock, like FPGA block RAM). Clicking the ROM symbol, or its chip, switches between the two. With the clocked ROM the instruction row lags the PC by one cycle; the first wrong cycle (cycle 2) is marked, the bne at PC 0x18 jumps to 0x10 instead of 0x0c, and the store writes 1 to RAM word 0 in cycle 8. Values come from the model, checked against an Icarus run of the changed ROM.
teaches: A clocked-read memory hands back last cycle's word, so a single-cycle CPU must keep combinational memories or be changed to wait for the data.
```

<details class="more"><summary>More detail: the board wrapper, timing, and what the memories cost</summary>

```verilog
module fpga_top (
    input        clk_in,
    input        btn_rst,
    output [7:0] led
);
    reg [1:0] rst_sync = 2'b11;
    always @(posedge clk_in) rst_sync <= {rst_sync[0], btn_rst};

    soc u_soc (.clk(clk_in), .rst(rst_sync[1]), .leds(led));
endmodule
```

The wrapper synchronises a reset button into the clock domain with two flip-flops, so reset is released cleanly on a clock edge (the reset-synchronisation idea from the clocks and timing chapter). It assumes an active-high button and LEDs; many boards use active-low ones, in which case invert the signals here. The pin assignments for `clk_in`, `btn_rst` and the eight `led` pins are board-specific and live in a constraints file from the board's documentation.

Check the timing report before trusting the clock. The path from the PC through the instruction memory, register read, ALU, data memory and register write is the critical path of the single-cycle design. If the board clock is faster than the design can meet, divide it down with a counter.

**Memories are the expensive part.** Because block RAM has a clocked read, synthesis cannot use it for this CPU and builds the memories from LUT RAM or from flip-flops and multiplexers instead. A generic Yosys synthesis (version 0.71, `synth -flatten -top cpu`, not targeted at any FPGA family) of the `cpu` module alone gives about 5,900 generic cells, of which 1,056 are flip-flops (1,024 for the 32 × 32-bit register file, 32 for the PC) and about 1,950 are 2:1 multiplexers, mostly the register file's two read ports. A data RAM built from flip-flops adds one per bit: 64 words × 32 bits = 2,048, twice the register file, which is why the RAM here is only 64 words. Kilobytes of memory need synchronous-read memories, which means changing the CPU so that a load takes two cycles or the fetch is pipelined: the problem the next chapter takes up.

**To extend the project:** add `lb`, `lbu`, `lh`, `lhu`, `sb` and `sh` with byte lanes in the data memory and sign extension on loads; add a memory-mapped UART transmit register at another address with bit 31 set; then add the CSR instructions and a trap mechanism so the official tests can run.

</details>

## Common mistakes

- **Bit 30 as "subtract" for every I-type instruction.** A negative `addi` then subtracts, and the sum program cannot tell.
- **Concatenations of the wrong width.** Count every immediate's pieces to 32 bits.
- **Indexing memory with the byte address.** Drop the two low bits to get the word.
- **Trusting one passing test.** It catches only what its program exercises.
- **Swapping in block RAM unchanged.** Each instruction then runs a cycle late.

## Check yourself

<details><summary>1. In cycle 33 the PC after the `bne` at 0x14 is 0x18, not 0x0c. Which values explain that?</summary>

In cycle 33, x2 = 11 and x3 = 11, so the ALU's subtraction gives 0 and `zero` = 1. For `bne`, `take = ~zero` = 0, so `branch & take` is 0 and the next PC is PC + 4 = 0x18. In cycles 6, 9 … 30, x2 was 2, 3 … 10, the difference was not zero, the branch was taken and the next PC was 0x14 + (−8) = 0x0c.
</details>

<details><summary>2. A program stores to address 0x80000010, then to 0x00000104. Where does each store go in this design?</summary>

0x80000010 has bit 31 set, so it writes the LED register; the other bits are ignored. 0x00000104 has bit 31 clear, and bits 7:2 are 000001, so it writes RAM word 1, the same word as address 0x004. Only bit 31 and bits 7:2 are decoded.
</details>

<details><summary>3. The bit-30 bug passes the testbench. Why, and what one-instruction change to the test would catch it?</summary>

The bug only matters for an I-type instruction whose bit 30 is 1, which for `addi` means a negative immediate. The sum program's `addi` immediates are 0, 1 and 11, all with bit 30 = 0, so it runs exactly as before. Add an instruction such as `addi x2, x1, -1` and check its result: with the bug it subtracts and gives x1 + 1 instead of x1 − 1.
</details>

<details><summary>4. The loop is changed to sum 1 to 100 (limit 101). What do RAM word 0 and the LEDs hold, and is the testbench's 50-cycle wait still enough?</summary>

The sum is 100 × 101 / 2 = 5050 = 0x13BA. RAM word 0 holds 5050, and the LEDs keep only the low 8 bits, 0xBA, so the expected values must change. The run takes 3 setup + 3 × 100 loop + 3 final instructions, reaching the `jal` on cycle 307, so 50 cycles is far too short. 101 still fits the 12-bit `addi` immediate.
</details>

<details><summary>5. Why can this CPU not simply use an FPGA's block RAM for its instruction memory?</summary>

Block RAM registers the address at the clock edge and returns the word one cycle later. The CPU needs the instruction for the current PC in the same cycle, so with block RAM it executes the previous address's instruction while the PC already points one ahead: in the drawing the `bne` runs at PC 0x18, jumps to 0x10, and the program goes wrong from cycle 2.
</details>

<details><summary>Challenge (uses More detail): 6. A student writes the B-type immediate as `{{20{inst[31]}}, inst[7], inst[30:25], inst[11:8], 1'b0}`. Is it 32 bits, and does it equal the chapter's version?</summary>

20 + 1 + 6 + 4 + 1 = 32 bits. The 20 copies of inst[31] fill bits 31 to 12, so bit 12 is inst[31], exactly as required, and the rest line up. It is identical to the chapter's line, which writes imm[12] as its own field so that each immediate bit has a visible name. `{{19{inst[31]}}, inst[7], ...}` would be only 31 bits, and Verilog would silently pad it with a zero.
</details>

## Go deeper

**Run it.** Install Icarus Verilog and GTKWave (both free), copy the modules and `prog.hex` into one folder and run the three commands. Plant the bit-30 bug and find it from the waveform alone, then test `jal`, `jalr` and `lw` with a second program.

**Then.** Add byte and halfword loads and stores, and run the `rv32ui` tests from riscv-tests.

**Read.** PicoRV32, a small open RISC-V core. *Digital Design and Computer Architecture, RISC-V Edition* by Sarah L. Harris and David Harris builds single-cycle, multicycle and pipelined RISC-V processors in HDL. The next chapter pipelines this CPU.
