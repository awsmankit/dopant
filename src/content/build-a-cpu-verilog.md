---
title: A working CPU in Verilog
summary: Build a single-cycle RV32I processor in Verilog module by module, run a program on it in simulation, debug it from a waveform, verify it, and put it on an FPGA with memory-mapped LEDs.
level: advanced
minutes: 75
prerequisites: [datapath-alu, verilog-systemverilog-basics, fpga-architecture-and-flow]
reviewed: 2026-11-27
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

You now know what the processor must do (the ISA chapter) and how the hardware is organised (the datapath chapter). This chapter turns the design into code that simulates and runs on an FPGA. Writing it is the point at which the ideas stop being diagrams: every width, every select signal and every clock edge has to be right, and you find out immediately when it is not.

For AI hardware, this is the first complete hardware design in the course, and it has the shape of every later one: a datapath, a control unit, memories, a testbench with a pass/fail check, and a program that exercises it. The processor you build here also becomes a recognisable part of larger designs. Accelerators contain small control cores like this one to sequence work, and the habit of building a reference model, a self-checking test and a waveform-debug routine is the same habit that verification engineers apply to a billion-gate chip.

## What you will be able to do

- Write the regfile, immediate generator, ALU, control unit and top level of a single-cycle RV32I-subset CPU in Verilog.
- Assemble a short program into a hex file by hand and load it into memory with `$readmemh`.
- Write a self-checking testbench, run it under a simulator, and read the waveform when it fails.
- Recognise the common CPU bugs by their symptom in a waveform.
- Say what official test suites and formal tools exist for RISC-V cores, and what each of them needs from your design.
- Wire memory-mapped output to FPGA LEDs, and explain why combinational-read memories are costly on an FPGA.

## Core ideas

### What we are building, and what we leave out

The design is the single-cycle processor from the previous chapter. It implements these RV32I instructions: all register-register and register-immediate arithmetic and logic, `lw`, `sw`, all six branches, `jal`, `jalr`, `lui` and `auipc`. It omits the byte and halfword loads and stores (`lb`, `lbu`, `lh`, `lhu`, `sb`, `sh`), `fence`, `ecall` and `ebreak`, and all extensions. So it is an RV32I subset, not a complete RV32I. It has no illegal-instruction detection: an instruction it does not support does something arbitrary. For instance, `mul` has the R-type opcode with funct7 = 0000001, and this control unit looks only at bit 30 of funct7, so a `mul` would execute as an `add`.

The structure is five small modules and two wrappers:

| Module | Job |
|---|---|
| `regfile` | 32 registers, two combinational read ports, one clocked write port, x0 hardwired to 0 |
| `imm_gen` | builds the 32-bit immediate for the I, S, B, U or J format |
| `alu` | the operations in the ALU table, plus the `zero`, `lt` and `ltu` flags |
| `control` | opcode, funct3 and bit 30 in, all control signals out |
| `cpu` | wires the above together with the PC, three adders' worth of next-address logic and the result mux |
| `soc` | the CPU with an instruction ROM, a data RAM and a memory-mapped LED register |
| `fpga_top` | clock and reset handling for a board |

Plain Verilog-2001 style (`always @*`, `always @(posedge clk)`, `reg` and `wire`) is used so the code runs on any simulator and on Yosys. The signal names are the ones from the control-signal table in the datapath chapter.

```figure
id: cpu-module-hierarchy
kind: diagram
what: A block diagram of the Verilog hierarchy. The top box is soc, containing: cpu (which contains regfile, imm_gen, alu and control), an instruction ROM array rom[0:255] and a data RAM array ram[0:63], and the LED register leds[7:0]. Arrows show the cpu ports: imem_addr to ROM, imem_data from ROM, dmem_addr, dmem_wdata and dmem_we to RAM and to the LED register, dmem_rdata back from a mux selected by dmem_addr[31]. fpga_top wraps soc with a two-flop reset synchroniser. Each arrow is labelled with its port name and width.
teaches: How the modules nest, which signals cross each boundary, and where the memory map decision (address bit 31) lives.
```

### The register file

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

Two read ports are continuous assignments, so they are combinational: change `ra1` and `rd1` changes at once. The write is in an `always @(posedge clk)` block with a non-blocking assignment, so it takes effect at the clock edge, and it ignores writes to register 0. The read ports also force a read of register 0 to return 0, so the guarantee holds even if something writes the array another way. The `initial` loop sets every register to zero so that simulation shows 0 instead of `x` (unknown) for registers the program has not written. An FPGA can set initial values when it is configured, but the flip-flops of a fabricated chip power up in an unknown state, so a real program must not assume registers start at zero.

### The immediate generator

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

These lines are the table of the ISA chapter turned into concatenations. The B-type line is where mistakes happen: `{{19{inst[31]}}, inst[31], inst[7], inst[30:25], inst[11:8], 1'b0}` is 19 copies of the sign bit, then imm[12], imm[11], imm[10:5], imm[4:1] and the implicit zero: 19 + 1 + 1 + 6 + 4 + 1 = 32 bits. Count the widths of every concatenation you write. The J-type line is 11 + 1 + 8 + 1 + 10 + 1 = 32 bits. A concatenation that is one bit short or long will be zero-extended or truncated silently by the language, and the error shows up as a wrong jump target many cycles later.

### The ALU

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

`diff` is the 33-bit result of A + ~B + 1: the low 32 bits are A − B and bit 32 is the carry out. `lt` is the sign of the difference XOR the signed overflow, and `ltu` is the inverse of the carry out, exactly as derived in the datapath chapter. `$signed(a) >>> b[4:0]` is an arithmetic right shift: the `>>>` operator shifts in the sign bit only when its left operand is signed, which is why `a` is wrapped in `$signed`. The `>>` on the line above it shifts in zeros.

### The control unit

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

The block starts by giving every output a default value, then `case` overrides what each opcode needs. Setting defaults first is how you avoid **inferred latches**: if some branch of an `always @*` block does not assign an output, the synthesis tool must hold the old value, which creates a latch. The `default: ;` arm leaves an unknown opcode with all defaults, which means no register write, no memory write and no jump.

The line to look at again is the I-type `alu_op`: `{funct7_5 & (funct3 == 3'b101), funct3}`. Bit 30 only counts when funct3 says shift right, for the reason given in the datapath chapter.

### The CPU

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

Read it top to bottom as a list of the datapath's elements. Notes:

- The CPU does not contain the memories. It exposes `imem_addr`/`imem_data` and `dmem_*` ports, so the same core can later be connected to a different memory system. The instruction memory is read combinationally: whatever `imem_addr` is, `imem_data` follows.
- `.we(reg_write & ~rst)` and `dmem_we = mem_write & ~rst` stop the first instruction at address 0 from writing registers or memory while reset is held. Without them, a program whose first instruction were `addi x1, x1, 1` would run once per reset cycle and start with the wrong value in x1.
- `take` implements the branch condition table: funct3 picks the flag, and bit 0 inverts it.
- `pc_next` is a three-way choice: the `jalr` target with bit 0 cleared (`{alu_result[31:1], 1'b0}`), the PC-relative target for `jal` or a taken branch, or PC + 4.
- Only the PC and the register file hold state. The data memory is outside this module.

### The memories and the memory-mapped LED register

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

The ROM is 256 words (1 KiB) filled from `prog.hex` at the start of simulation. The RAM is 64 words (256 bytes). Both are indexed by word: the byte address is divided by 4 by dropping its two low bits, so the ROM uses `imem_addr[9:2]` and the RAM uses `dmem_addr[7:2]`. Using the full byte address as an index is a classic bug.

Address bit 31 splits the data address space in two, a tiny **memory map**. A store to an address with bit 31 clear writes the RAM. A store to an address with bit 31 set writes the 8-bit `leds` register instead, and the pins of that register go to the outside world. This is **memory-mapped I/O**: the CPU controls a device with an ordinary store instruction, which is the same mechanism the microcontroller chapter showed with `PORTB`. The decode costs almost nothing: it is just the top address bit. Loads from the I/O address read the register back. Loads and stores in the RAM region wrap around, because only some address bits are used. A real system uses decoded address ranges and signals an error for unmapped addresses.

```figure
id: cpu-memory-map
kind: table-visual
what: A vertical memory-map diagram of the 32-bit data address space. 0x00000000 to 0x000000FF is labelled "data RAM, 64 words (addresses repeat above 0xFF because only bits 7:2 are decoded)". The upper half, addresses with bit 31 = 1, is labelled "I/O"; the single address 0x80000000 is marked "LED register, 8 bits (write: set LEDs, read: LED state)". A separate small box shows the instruction ROM at instruction addresses 0x000 to 0x3FF, using a different bus. Annotations point to address bit 31 as the select line.
teaches: That a memory map is just a decision on the address bits, and that I/O devices appear to the CPU as ordinary addresses.
```

## Worked example: running a program

The test program sums the integers 1 to 10, stores the sum in RAM word 0 and writes it to the LEDs, then loops forever. Assembly, machine code (from an assembler script cross-checked against the GNU assembler in the ISA chapter) and a comment per line:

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

The file `prog.hex` holds the ten words as hex, one per line, in the order shown (`$readmemh` reads whitespace-separated hex numbers and fills the array from index 0):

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

Check one word by hand. `bne x2, x3, loop` is at address 0x14 and `loop` is at 0x0c, so the offset is 0x0c − 0x14 = −8. In 13 bits that is 1 1111 1111 1000: imm[12] = 1, imm[11] = 1, imm[10:5] = 111111, imm[4:1] = 1100, imm[0] = 0. With rs2 = x3 = 00011, rs1 = x2 = 00010, funct3 = 001 (`bne`) and opcode 1100011, the word is 1 111111 00011 00010 001 1100 1 1100011 = 0xfe311ce3. ✓

The sum is 1 + 2 + … + 10 = 10 × 11 / 2 = 55 = 0x37, so the expected results are RAM word 0 = 55 and LEDs = 0x37 = 0011 0111. The loop runs 10 times, 3 instructions per time. The program takes 3 setup instructions, 30 loop instructions, and then the `sw`, `lui`, `sw`, so the CPU reaches the final `jal` on cycle 3 + 30 + 3 + 1 = 37, and stays there.

### A self-checking testbench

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

The testbench makes a clock (`always #5 clk = ~clk` is a 10 ns period), holds `rst` high for three rising edges, releases it just after an edge, waits 50 clock cycles (more than the 37 needed) and then checks the two results with `===`. The `===` operator compares the four-valued bits exactly, including `x` and `z`, so an unknown value counts as a mismatch. The plain `==` and `!=` return `x` when an operand contains `x`, and an `if` treats `x` as false, so a check written as `if (dut.ram[0] != 55) fail` would silently pass when the result is unknown. It prints PASS or FAIL, and `$finish` ends the run. The `$dumpfile` and `$dumpvars` calls write every signal to a VCD file for the waveform viewer.

With Icarus Verilog installed, compile and run from the directory that holds the sources and `prog.hex` (the hex file name is resolved relative to where you run `vvp`):

```sh
iverilog -g2005 -Wall -o sim regfile.v imm_gen.v alu.v control.v cpu.v soc.v tb.v
vvp sim
gtkwave cpu.vcd
```

The first command compiles, with the 2005 language generation and most warnings enabled; the second runs the compiled simulation; the third opens the waveform. The expected output is one line, `PASS: ram[0] = 55, leds = 37`.

### What was checked here, and what was not

I could not run Icarus Verilog for this chapter, so the testbench above has not been run. The design modules were checked in other ways, and you should know which:

- All the files, including the testbench, were parsed and elaborated with the slang front end with extra warnings enabled; it reported no errors or warnings.
- The CPU and SoC were converted by Yosys to a netlist, compiled to a C++ cycle simulator with Yosys's CXXRTL backend, and run on `prog.hex`. After 40 cycles the PC was 0x24, x1 was 55, RAM word 0 was 55 and the LEDs were 0x37, and the cycle-by-cycle trace matched the one in the next section.
- Four hundred randomly generated programs of arithmetic, shifts, `lui`, `auipc`, loads, stores, forward branches and jumps were run on that simulator and on an independent Python model of the datapath. The PC, all 31 registers and the first 16 RAM words matched on every program.

That is good evidence that the design is right, and it is not a replacement for running your own testbench on your own simulator.

### Reading the waveform

Open `cpu.vcd` in GTKWave (or any viewer), and add these signals from the `dut.core` hierarchy: `clk`, `rst`, `pc`, `inst`, `alu_result`, `branch`, `take`, `pc_next`, and the registers `dut.core.rf.regs[1]` and `regs[2]`. At each rising clock edge the PC takes the previous `pc_next`, and the register being written takes its new value. The values this design shows (state after the edge that ends each cycle, from the simulation above):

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

The signature of a correct run is the PC cycling 0x0c, 0x10, 0x14 ten times, with x1 growing 1, 3, 6, 10, 15, 21, 28, 36, 45, 55 and x2 counting up to 11, and then `take` staying low at cycle 33 so the PC falls through to 0x18.

```figure
id: cpu-sum-waveform
kind: waveform
what: A waveform of the first 37 cycles of the sum program. Rows from the top: clk; rst (high for the first three edges, then low); pc (hex bus values 00, 04, 08, 0c, 10, 14, 0c, 10, 14, ... 18, 1c, 20, 24, 24); inst (hex bus of the machine words); take (high on cycles 6, 9, ..., 30, low on 33); x1 (hex bus: 0, 1, 3, 6, 0a, 0f, 15, 1c, 24, 2d, 37); x2 (1 to 0b); the write pulses for sw (dmem_we high at cycles 34 and 36); leds (00 until cycle 36, then 37). Cycle numbers along the top axis; the three loop iterations 1 to 3 and the final one are annotated.
teaches: What a correct run looks like, so a wrong one can be recognised by where it deviates.
```

## How to read a failing waveform

When a test fails, the method is the same as bisecting a software bug: find the first cycle where the waveform differs from what you expect, and ask which signal went wrong first.

1. Find the **first wrong architectural value**: the first cycle in which a register or the PC has the wrong value. Everything after it is a consequence.
2. Look at the cycle **before**, and read `inst`. Decode it by hand from the bits. Does the decoded instruction match the program you meant to run? (If not, the memory contents or the PC are wrong, and the problem is earlier.)
3. Work along the datapath for that instruction: `imm`, the ALU inputs `alu_a` and `alu_b`, `alu_op`, `alu_result`, `result_sel`, the write enable and the destination. The first signal that disagrees with your hand calculation is the faulty block.
4. Check for **`x` values**. A signal that shows `x` (red in most viewers) usually means an uninitialised register or memory word, a missing default in a `case`, or a port connected wrongly. An `x` in the PC means every later cycle is meaningless.

A real example reproduced by simulation: suppose the I-type line in the control unit is written as `alu_op = {funct7_5, funct3}` (the tempting simplification). Run `addi x1, x0, 5` followed by `addi x2, x1, -1` (words 0x00500093 and 0xfff08113). The result is x1 = 5 and x2 = **6**, not 4. In the waveform, the first wrong value is x2. Decoding the instruction gives imm = −1 (0xFFF), so bit 30 of the word is 1, and `alu_op` shows 1000 (SUB) where ADD (0000) was needed: the ALU computed 5 − (−1) = 6.

## Common mistakes

- **Bit 30 treated as "subtract" for all I-type instructions.** Shown above: the symptom is that `addi` with a negative immediate computes the wrong result.
- **Wrong immediate widths.** A concatenation one bit short is zero- or sign-extended differently from what you expect. Count the bits of every concatenation.
- **Indexing memory with a byte address.** The index must be the word number (`addr[9:2]`). Using `addr[7:0]` makes `lw` and instruction fetch read the wrong words.
- **Branch offsets in the wrong units or with the wrong sign.** Branch targets are PC + imm where imm is in bytes. A taken backward branch has a negative immediate: if the sign extension is missing, the target is a huge positive address.
- **Missing defaults in `always @*`.** A control output not assigned on every path becomes a latch in synthesis, and the simulator shows stale values.
- **Reset that lets the first instruction run.** The PC resets to 0 but the instruction at 0 still decodes and its write enables are live unless gated.
- **Uninitialised state showing `x`.** An `x` in a register used as a branch operand makes the PC `x`. Initialise the register file and memories in simulation, as the code does.
- **Wrong file path for `$readmemh`.** If the file is not found the ROM stays all `x`, and the CPU fetches unknown instructions from cycle 1. Run the simulator from the directory with `prog.hex`.
- **Expecting a combinational-read memory to map onto FPGA block RAM.** It will not, as the next section explains.
- **Forgetting that the CPU does not trap.** If a program uses an unsupported instruction, such as a byte load, nothing flags it.

## Verification: how to know it is right

A program that passes is a start, not a proof. Most of the bugs above are caught by a single-test run only if the test happens to exercise them. A layered approach:

1. **Directed tests.** One short program per instruction, or per class, with the expected result written down: the sum program is one. Write the expected architectural state (registers, memory) from a model you trust, not from the waveform you are trying to check.
2. **A reference model and comparison.** Run the same program on a software model of the ISA and compare the final registers, memory and PC, or compare after every instruction. This is what the randomised test in the section above did against a Python model. For a real core, the reference is an established simulator: **Spike**, the RISC-V ISA simulator, implements a functional model of RISC-V harts and is a widely used reference, and the **sail-riscv** repository holds the formal specification of the ISA written in the Sail language, adopted by RISC-V International, from which emulators can be generated.
3. **The official test programs.** The **riscv-tests** repository has unit tests for RISC-V processors. The `rv32ui` set is the user-level, integer-only RV32 tests, with one assembly file per instruction (`add.S`, `lw.S`, `bne.S` and so on). A test signals its result by writing to a `tohost` location. To run them on your own core you need the RISC-V GNU toolchain to build them, and the start-up code of the standard test environment uses CSR instructions (for example `csrw mtvec` and `csrr mhartid`), which this CPU does not implement, so you need either to add them or to use a minimal environment. The sub-word loads and stores (`lb`, `sh` and so on) have tests too and would fail on this subset.
4. **Random instruction streams.** **RISCV-DV** is an open-source SystemVerilog and UVM instruction generator for processor verification, which can co-simulate against Spike and Sail. It is written in SystemVerilog with UVM and is aimed at full-featured cores, so it is a heavier flow than this chapter's testbench.
5. **Formal verification.** **riscv-formal** is a framework with a processor-independent formal description of the ISA and formal testbenches. Your core must expose the **RISC-V Formal Interface (RVFI)**, a trace of each retired instruction, and the checks run with the open-source SymbiYosys flow. Its README describes it as work in progress with interfaces that are likely to change. It includes example bindings for the PicoRV32 core. Formal checking searches over all possible instruction sequences, typically up to a bounded number of cycles, instead of the few that a test happened to try.

You are not expected to run all of these for the CPU in this chapter. Knowing that they exist, and what each needs from your design (a toolchain, CSRs, RVFI signals), is what lets you pick the right one for the next design.

## Putting it on an FPGA

The same sources run on an FPGA. The wrapper below synchronises a reset button into the CPU clock domain with two flip-flops, so reset is released cleanly on a clock edge (the metastability and reset-synchronisation ideas from the clocks and timing chapter):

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

This assumes an active-high reset button and active-high LEDs. Many boards use active-low buttons or LEDs, in which case invert the signals at this wrapper. The clock comes from the board's oscillator; the pin assignments for `clk_in`, `btn_rst` and the eight `led` pins are board-specific and live in a constraints file from the board's documentation (see the FPGA chapter). The program ends within 37 cycles of reset release, so the LEDs show 0011 0111 (0x37) almost at once, and stay that way until reset is pressed again.

Check the timing report before you trust the clock. The path from the PC through the instruction memory, register read, ALU, data memory and register write is the critical path of the single-cycle design, as the datapath chapter showed. If the board clock is faster than the design can meet, the timing report says so, and you can divide the clock down with a counter.

**Memories are the expensive part.** The CPU reads its memories combinationally, and FPGA block RAM generally has a clocked (synchronous) read, so synthesis cannot use it for this design. It builds the memories from lookup-table RAM or from flip-flops and multiplexers instead. I ran a generic Yosys synthesis (version 0.71, command `synth`, not targeted at any FPGA family) on the `cpu` module alone. It produced about 5,900 generic cells, of which 1,056 were flip-flops: 1,024 for the 32 × 32-bit register file and 32 for the PC. About 1,950 of the cells were 2:1 multiplexers, mostly the two 32-to-1 read ports of the register file. A data RAM built from flip-flops would add one flip-flop per bit: 64 words × 32 bits = 2,048, which is why the RAM here is only 64 words. A design with kilobytes of memory needs synchronous-read memories, which means changing the CPU so that a load takes two cycles or so that the fetch is pipelined, the problem the next chapter takes up.

To extend the project: add `lb`, `lbu`, `lh`, `lhu`, `sb` and `sh` by adding byte lanes in the data memory and a sign-extension step on loads; add a memory-mapped UART transmit register at another address with bit 31 set; then add the CSR instructions and a trap mechanism so the official tests can run.

## Check yourself

<details><summary>1. A colleague writes the check as `if (dut.ram[0] != 32'd55) $display("FAIL");` and the CPU is broken so that `ram[0]` is never written. What does the test print, and how would you change it?</summary>

`ram[0]` keeps its initial value or, if the initial loop were missing, an unknown `x`. With `x`, the expression `x != 55` evaluates to `x`, and an `if` treats `x` as false, so FAIL is never printed and the test looks like it passed. With the initial loop it holds 0, and `0 != 55` is true, so FAIL prints. The robust form is to test for the good outcome and print FAIL otherwise, using `===`: `if (dut.ram[0] === 32'd55) PASS else FAIL`, which cannot be fooled by `x`.
</details>

<details><summary>2. A student writes the B-type immediate as `{{20{inst[31]}}, inst[7], inst[30:25], inst[11:8], 1'b0}`. How many bits is it, and does it equal the chapter's version?</summary>

20 + 1 + 6 + 4 + 1 = 32 bits. The 20 copies of inst[31] fill bits 31 to 12, then inst[7] is bit 11, inst[30:25] is bits 10 to 5, inst[11:8] is bits 4 to 1 and the final 0 is bit 0. Bit 12 of the immediate must equal inst[31], and it does, because it is one of the copies. So it is identical to the chapter's line, which writes imm[12] as a separate field so that each immediate bit has a visible name. By contrast, `{{19{inst[31]}}, inst[7], ...}` is only 31 bits: Verilog would silently pad it on the left with a zero, giving a wrong immediate with no warning from many tools. The method is to label which immediate bit each field supplies and check that every bit from 31 to 0 is supplied exactly once.
</details>

<details><summary>3. In the waveform, the PC after the `bne` at 0x14 on cycle 33 is 0x18 and not 0x0c. Which signals, and which values, explain that?</summary>

At cycle 33, x2 = 11 and x3 = 11, so the ALU's subtraction gives 0 and `zero` = 1. For `bne`, funct3 = 001, so `take = ~zero` = 0. `branch` is 1, but `branch & take` is 0, `jump` and `jalr` are 0, so `pc_next` = `pc_plus4` = 0x14 + 4 = 0x18. In cycles 6, 9, … 30, x2 was 2, 3, … 10, not equal to 11, `zero` = 0, `take` = 1 and `pc_next` = `pc_target` = 0x14 + (−8) = 0x0c.
</details>

<details><summary>4. The loop in the program is changed to count from 1 to 100 (limit 101). Does the program still work, and what changes in the result and cycle count?</summary>

The sum is 100 × 101 / 2 = 5050 = 0x13BA. RAM word 0 holds 5050, and the LEDs, which take only the low 8 bits, show 0xBA, so the testbench's expected values (55 and 0x37) must change. The limit 101 fits in the 12-bit `addi` immediate (it is below 2048), so no new instructions are needed. The cycle count is 3 setup instructions + 3 × 100 loop instructions + 3 final instructions + 1 for the first execution of the final `jal` = 307 cycles, so the testbench's 50-cycle wait is too short and has to be extended past 307.
</details>

<details><summary>5. Why can this CPU not simply use the synchronous-read block RAMs of an FPGA, and what does working around it cost?</summary>

The design assumes the memory output follows the address within the same clock period: the PC and the load address (the ALU result) are both used in the cycle in which the data is needed. A block RAM with a clocked read returns the data one cycle after the address is presented, which is too late. Synthesis therefore builds the memory from LUT RAM or from flip-flops and multiplexers, one flip-flop per stored bit: a 64-word, 32-bit RAM is 64 × 32 = 2,048 flip-flops, almost twice the 1,024 of the whole register file. Memory size is then limited by logic resources. The alternatives are a design in which a fetch or load takes an extra cycle (multicycle), or one that overlaps accesses (pipelined).
</details>

## Go deeper

**Run it.** Install Icarus Verilog and GTKWave (both free), copy the files from this chapter into one directory with `prog.hex`, and run the three commands above. Then deliberately break the design, starting with the `alu_op` bug in this chapter, and find it from the waveform alone. Then write a second program that tests `jal`, `jalr` and `lw` (for example, a function call that returns a value), work out its expected result by hand, and make a second testbench check it.

**Then.** Add the byte and halfword memory instructions, run the `rv32ui` tests from riscv-tests on your core once you have added what their start-up code needs, and compare your core's retired-instruction trace with Spike's on the same program.

**Read.** For the full design flow of a small, real, open RISC-V core, read the source of PicoRV32 (a size-optimised RV32IMC core that has a riscv-formal binding) and compare its structure with yours. *Digital Design and Computer Architecture, RISC-V Edition* by Sarah L. Harris and David Harris gives complete HDL for single-cycle, multicycle and pipelined RISC-V processors. The next chapter, on pipelining and hazards, changes the design so that it overlaps instructions.
