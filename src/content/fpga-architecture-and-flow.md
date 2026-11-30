---
title: "FPGAs: architecture, toolchain and your design on hardware"
summary: What is inside an FPGA (look-up tables, flip-flops, routing, block RAM, DSP blocks), how a design goes from code to a bitstream, how to tell whether it fits, and which boards to start on.
level: intermediate
minutes: 20
format: lessons
prerequisites: [simulation-testbenches-waveforms, clocks-and-timing]
needs:
  - a truth table lists a circuit's output for every input pattern | boolean-algebra-combinational
  - a multiplexer passes on the one input its select lines pick | boolean-algebra-combinational
  - a flip-flop copies its input at the clock edge and holds it | latches-flip-flops
  - slack is the time a path has to spare before the clock edge | clocks-and-timing
  - SRAM forgets its contents when the power goes off | memory-sram-dram
  - Verilog describes hardware as code | verilog-systemverilog-basics
reviewed: 2026-11-29
sources:
  - 7 Series FPGAs Data Sheet, Overview (DS180 v1.17, AMD/Xilinx) | https://www.eng.auburn.edu/~nelson/courses/elec4200/FPGA/ds180_7Series_Overview.pdf
  - 7 Series FPGAs Configurable Logic Block User Guide (UG474, AMD/Xilinx) | https://www.eng.auburn.edu/~nelson/courses/elec4200/FPGA/ug474_7Series_CLB.pdf
  - nextpnr, a vendor-neutral open-source place and route tool | https://github.com/YosysHQ/nextpnr
  - Yosys documentation | https://yosyshq.readthedocs.io/projects/yosys/en/latest/
  - iCEBreaker FPGA board, hardware specification (README) | https://github.com/icebreaker-fpga/icebreaker
  - Digilent master constraints file for the Arty A7-100 | https://raw.githubusercontent.com/Digilent/digilent-xdc/master/Arty-A7-100-Master.xdc
  - Arty A7-100T listing, DigiKey | https://www.digikey.com/en/products/detail/digilent-inc/410-319-1/9445912
  - Arty A7-100T and 35T product highlight, DigiKey | https://www.digikey.com/en/product-highlight/x/xilinx/arty-a7-100t-and-35t-with-risc-v
  - Example Vivado 2020.2 timing summary report from a public firmware project | https://physics.bu.edu/~wusx/download/amc13-firmware/proj/AMC13_T1_CMS10G/AMC13_T1_CMS10G.runs/impl_1/AMC13_T1_timing_summary_routed.rpt
  - Example Vivado 2020.2 utilization report from the same project | https://physics.bu.edu/~wusx/download/amc13-firmware/proj/AMC13_T1_CMS10G/AMC13_T1_CMS10G.runs/impl_1/AMC13_T1_utilization_placed.rpt
  - Measuring the Gap Between FPGAs and ASICs (Kuon and Rose, IEEE TCAD, 2007) | https://doi.org/10.1109/TCAD.2006.884574
  - In-Datacenter Performance Analysis of a Tensor Processing Unit (Jouppi et al., 2017) | https://arxiv.org/abs/1704.04760
---

## Why this matters

An **FPGA** (field-programmable gate array) is a chip whose logic you can rewrite after it is made. It runs the Verilog from earlier chapters on real hardware, with real clocks and pins, for the price of a board. Chip teams use FPGAs to try a design before paying for a custom chip.

## What you will be able to do

- Explain how a look-up table can act as any gate.
- Name the blocks inside an FPGA and say what each does.
- Follow a design from code to a programmed board.

## An FPGA is a grid of blocks you can rewire

Most of the chip is a grid of **configurable logic blocks** (CLBs). **Programmable routing** runs between them: wires joined by switches that you set. Columns of **block RAM** (memory) and **DSP blocks** (digital signal processing: fast multipliers) sit in the grid, and **I/O blocks** (input and output) line the edge.

```figure
id: fpga-fabric-diagram
kind: interactive
what: An illustrative FPGA floorplan. Columns of CLBs with a column of block RAM and a column of DSP blocks between them, routing channels with small switch boxes at every crossing, a ring of I/O blocks grouped into banks, and clock tiles feeding a clock tree. Clicking any part highlights every part of that kind and a panel says what it is, with the counts of a real AMD XC7A100T. The CLB view zooms into one block's two slices of four LUTs and eight flip-flops each; the routing view shows that 84 % of one real path's delay is wiring.
teaches: An FPGA is a grid of logic blocks in a sea of programmable wiring, with memory and multiplier blocks mixed in, I/O around the edge and clocks reaching everywhere.
```

<details class="more"><summary>More detail: every kind of block, the configuration memory, and reading a device block diagram</summary>

Four kinds of resource matter:

- **Logic**: look-up tables (LUTs) and flip-flops, grouped into CLBs.
- **Routing**: wires of several lengths and the programmable switches (multiplexers) between them. Each CLB connects to a switch matrix that gives it access to the general routing.
- **Hard blocks**: block RAM, DSP blocks, clock managers, transceivers, PCI Express blocks and similar, built as fixed circuits because they would be slow and large if made from LUTs.
- **I/O blocks**: the pins, with their voltage standards and timing helpers.

**Configuration memory.** All the programmability is stored in memory cells. For the AMD (Xilinx) 7 series the data sheet says the FPGA stores "its customized configuration in SRAM-type internal latches", "between 17 Mb and 450 Mb, depending on device size", and that it "is volatile and must be reloaded whenever the FPGA is powered up". The file that holds these bits is the **bitstream**. On a board it normally lives in a small SPI flash chip, which the FPGA reads at power-up; you can also load it over JTAG for a temporary test.

**Block RAM** is a dedicated memory array. In the 7 series each block is 36 Kb, dual-port, and can be split into two 18 Kb blocks. The XC7A100T has 135 of them, 135 × 36 = 4,860 Kb. The iCE40UP5K (on the iCEBreaker board) has 128 Kbit of dual-port block RAM plus 1 Mbit of single-port RAM. Block RAM usually has a clocked read, so a memory described with a clocked read maps to it and one with a combinational read often cannot.

**DSP blocks** (AMD calls them DSP slices) are hard multiply-accumulate units. In the 7 series each has a pre-adder, a 25 × 18 multiplier, an adder and a 48-bit accumulator; the XC7A100T has 240. The iCE40UP5K has 8, each a 16 × 16 multiply with 32-bit accumulate. The 7 series data sheet quotes a peak of 5,335 GMAC/s for the largest Virtex-7 (based on a symmetric filter); the first TPU's matrix unit has 65,536 8-bit MACs at 700 MHz, 65,536 × 700 × 10<sup>6</sup> = 45.9 TMAC/s, about 8.6 times as many. Different years, generations and widths, so read this as an order of magnitude only.

**Clocks.** Each 7 series clock management tile has one MMCM and one PLL, which multiply, divide and phase-shift an input clock; the iCE40UP5K has a PLL too. Clock designs from these and the global clock networks, never from logic.

**I/O.** In the 7 series pins come in banks of 50, and each bank has one supply voltage that must suit the I/O standard of every pin in it (3.3 V LVCMOS, for instance). **Hard IP** includes multi-gigabit transceivers (up to 6.6 Gb/s in Artix-7) and PCI Express blocks (up to x4 Gen 2 in Artix-7).

**Reading a device block diagram.** (1) Find the resource table for your exact part: slices, LUTs, flip-flops, block RAM, DSP, clock managers, transceivers, I/O. (2) Note the columns: in the 7 series, CLB columns with block RAM and DSP columns between them, and carry chains running up the column. (3) Find the I/O banks and their supplies. (4) Find the clock-management tiles and the clock-capable input pins.

</details>

## A LUT is a tiny memory

Each logic block is built from **look-up tables** (LUTs). A 2-input LUT stores 4 bits, one for each pattern of its inputs. The inputs are the address, and the bit stored there is the output. Store a gate's truth table and the LUT becomes that gate.

```figure
id: lut2-gate-finder
kind: interactive
what: A 2-input LUT drawn as 4 clickable stored bits in rows labelled b a = 00, 01, 10, 11, read through a 4-to-1 multiplexer whose select lines are the input switches a and b; the selected row is highlighted and its bit appears at the output f. A panel names the function the 4 bits make (AND for 0, 0, 0, 1), draws its gate symbol with live inputs when there is one, states its rule and prints its INIT value (4'b1000). A shelf of six gates (AND, OR, XOR, NAND, NOR, XNOR) loads each gate's bits when clicked.
teaches: A LUT is a memory whose address is its inputs; its 4 stored bits are a truth table, so the same hardware becomes AND, XOR or any of the 16 functions of two inputs.
```

<details class="more"><summary>More detail: why exactly 16 functions</summary>

Each of the 4 bits can be 0 or 1, so there are 2<sup>4</sup> = 16 patterns, and each pattern is a different function: the six named gates, "copy of a", "copy of b", "NOT a", "NOT b", four mixed ones such as "a AND NOT b", and "always 0" and "always 1". The drawing numbers the address as a + 2b, so a is the low bit. Tools print the stored bits as an **INIT** value with the highest address on the left: AND is 4'b1000.

</details>

## More inputs, more bits

A k-input LUT stores 2<sup>k</sup> bits, one per input pattern, so it can hold any function of k inputs. A 4-input LUT stores 16 bits. AMD's 7-series chips use 6-input LUTs of 64 bits.

```figure
id: lut-as-memory
kind: interactive
what: A 4-input LUT drawn as 16 stored bits (address = a + 2b + 4c + 8d, address 0 at the top) read through a 16-to-1 multiplexer tree of 8, 4, 2 and 1 two-input multiplexers, with the path of the selected bit highlighted to the output f. The learner flips inputs a to d, clicks stored bits, or loads a truth table (f = (a·b) + (c ⊕ d) with INIT = 16'h8FF8, a 4-input AND, parity, constant 0); read-outs give the INIT value and the function's name. A toggle adds a flip-flop after the output with a clock button, and a side drawing shows a 7-series LUT6 as two LUT5s sharing five inputs.
teaches: A k-input LUT is a 2<sup>k</sup>-bit memory addressed by its inputs, so it can implement any function of those inputs, and its INIT value is just the truth table written as a number.
```

<details class="more"><summary>More detail: a worked 4-input example, and the 6-input LUT</summary>

A 4-input LUT can hold any of 2<sup>16</sup> = 65,536 functions. A 6-input LUT is a 64-bit memory, with 2<sup>64</sup> (about 1.8 × 10<sup>19</sup>) possible functions. The AMD 7 series data sheet describes its LUTs as "real 6-input" ones that work as one 6-input LUT (a 64-bit ROM) or as two 5-input LUTs (32-bit ROMs) with shared inputs.

Worked example: f = (a AND b) OR (c XOR d), with address a + 2b + 4c + 8d:

| Address | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| f | 0 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 1 |

Address 3 is a = b = 1 with c = d = 0, so the AND term gives 1. Addresses 4 to 11 have c ≠ d, so the XOR gives 1. Addresses 12 to 15 have c = d = 1, and only 15 also has a = b = 1. Reading address 15 first gives 1000 1111 1111 1000, which is 16'h8FF8, the LUT's INIT value. As checks, a 4-input AND is 16'h8000 and the 4-input XOR (parity) is 16'h6996.

</details>

## Each block pairs LUTs with flip-flops

A LUT has no memory of its own. So each LUT sits beside **flip-flops**, which store its output at the clock tick. The LUTs work out the next value all the time; the flip-flops hold the current one.

```figure
id: lut-flip-flop-counter
kind: interactive
what: Two LUTs of 4 bits each feed two flip-flops whose outputs q0 and q1 loop back as both LUTs' inputs. The LUTs hold NOT q0 and q1 XOR q0, so each click of the clock-tick button steps the stored number 0, 1, 2, 3, 0. Each LUT highlights the row its inputs select, the wire into each flip-flop shows the value waiting for the next tick, and a panel shows the stored value, the next value and the history. Clicking a stored LUT bit changes the function (the panel says it is no longer a counter); clear and restore buttons reset it. An inset shows one 7-series CLB with 8 LUTs and 16 flip-flops, the two pairs in use highlighted.
teaches: Each logic block pairs LUTs with flip-flops. The LUTs compute the next value from the current one at all times, and the flip-flops change only at the clock tick, which is how counters and state machines are built.
```

<details class="more"><summary>More detail: slices, CLBs, and counting a chip's logic</summary>

In the 7 series a **slice** has four 6-input LUTs, eight flip-flops, multiplexers and carry logic, and a **CLB** is two slices (the data sheet and the CLB user guide), so a CLB has 8 LUTs and 16 flip-flops. Some slices can also use their LUTs as small RAMs (distributed RAM, 64 bits per LUT) or as shift registers. The carry logic runs up a column, which is how wide adders and counters are made fast. Other families choose differently: the iCEBreaker's iCE40UP5K has "5280 Logic Cells (4-LUT + Carry + FF)", according to the project's specification.

A caution on counting. The XC7A100T is listed with 101,440 logic cells and 15,850 slices: 15,850 × 4 = 63,400 LUTs and 15,850 × 8 = 126,800 flip-flops, in 7,925 CLBs. The logic-cell figure is the vendor's equivalence measure: 101,440 ÷ 63,400 = 1.6 cells per 6-input LUT. Compare devices by LUTs and flip-flops, not marketing cells.

</details>

## From code to a configured chip

Tools turn your code into a **bitstream**: the file of every configuration bit. **Synthesis** turns code into LUTs and flip-flops, **place and route** chooses their blocks and wires, and programming loads the bits. A **constraint file** names each signal's pin. Open tools: **Yosys** and **nextpnr**. AMD's: **Vivado**.

```figure
id: fpga-toolflow
kind: interactive
what: Six clickable steps (Write, Synthesis, Place, Route, Bitstream, Program, each with its open and AMD tool names) applied to one small design, an LED that lights when two buttons are both pressed, updated at each clock tick. Write shows the five-line SystemVerilog module and the constraints (btn0 on pin D9, btn1 on C9, led on H5, a 10 ns clock on E3, from the Arty A7-100T's constraint file). Synthesis shows the netlist, one LUT holding 0, 0, 0, 1 (AND) and one flip-flop. Place shows a toy 4 by 3 grid of blocks with switch boxes and edge pins; the learner drags or clicks the design's block to another spot and the wire-hop count changes (3 at best). Route turns on the switch boxes each net uses. Bitstream shows the toy chip's 80 bits, coloured as LUT bits, flip-flop bits and switch bits. Program shows a board with USB, flash, the FPGA, two button switches and an LED; loading over USB, writing to flash and cycling the power show that only the flash copy survives power-off.
teaches: The order of the FPGA flow and what each step produces, that placement affects wire length, that the bitstream is just every LUT, flip-flop and switch setting, and that the configuration is lost at power-off unless stored in flash.
```

<details class="more"><summary>More detail: the tools, the constraint files, two boards, and a first project path</summary>

| Step | Takes in | Gives out |
|---|---|---|
| Synthesis | Verilog or SystemVerilog | A netlist of LUTs, flip-flops, RAMs and DSPs |
| Place | The netlist and constraints | A site on the chip for every part |
| Route | The placed design | The switches that join every connection |
| Timing analysis | The routed design and the clock constraint | Slack for every path |
| Bitstream | The routed design | A file of every configuration bit |
| Program | The bitstream | A configured FPGA (over JTAG, or written to flash) |

A timing-driven tool places and routes to meet your clock and reports where it fails; you then change the code (for example by pipelining) or the constraints and run the flow again.

**Vendor and open tools.** Each vendor supplies a complete flow for its own chips: Vivado from AMD, Quartus Prime from Altera. Free editions cover smaller devices, so check your board's chip is covered. **Yosys** is "an open source framework for RTL synthesis" and **nextpnr** is "a vendor neutral, timing driven, FOSS FPGA place and route tool". A bitstream project documents each family's configuration format: the nextpnr page lists Project IceStorm (Lattice iCE40), Project Trellis (Lattice ECP5), Project Apicula (Gowin) and, as experimental, Project X-Ray (Xilinx 7 series). Its iCE40 example is the whole open flow:

```
yosys -p 'synth_ice40 -top blinky -json blinky.json' blinky.v
nextpnr-ice40 --hx1k --json blinky.json --pcf blinky.pcf --asc blinky.asc
icepack blinky.asc blinky.bin
iceprog blinky.bin
```

Synthesis, place and route (`--hx1k` names the device; `nextpnr-ice40 --help` lists the others), pack the bitstream, load it.

**Constraints.** Pin lines from Digilent's master file for the Arty A7-100, in AMD's XDC format:

```
set_property -dict { PACKAGE_PIN E3 IOSTANDARD LVCMOS33 } [get_ports { CLK100MHZ }];
set_property -dict { PACKAGE_PIN H5 IOSTANDARD LVCMOS33 } [get_ports { led[0] }];
create_clock -add -name sys_clk_pin -period 10.00 -waveform {0 5} [get_ports { CLK100MHZ }];
```

The first puts `CLK100MHZ` on pin E3 at 3.3 V LVCMOS; the names in `get_ports` must match your top-level ports. The last line declares a 10.00 ns (100 MHz) clock, rising at 0 ns and falling at 5 ns, so the timing analyser can check every path. For the open iCE40 flow the pins go in a `.pcf` file.

**Boards** (checked on 2026-11-27; check the live page before ordering). **Arty A7-100T** (Digilent, AMD Artix-7 XC7A100T): DigiKey listed it (part 410-319-1) as active at $322.00. The FPGA has 101,440 logic cells, 15,850 slices, 135 block RAMs and 240 DSP slices; DigiKey's highlight lists 256 MB of DDR3L, 16 MB of quad-SPI flash, four Pmod connectors and USB-UART. It uses Vivado. Its smaller sibling, the Arty A7-35T, is listed as obsolete. **iCEBreaker** (iCE40UP5K): 5,280 logic cells, 128 Kbit dual-port block RAM, 1 Mbit single-port RAM, 8 DSPs, a PLL, 16 MB flash, a 12 MHz crystal, 39 I/O-capable pins and USB that works with `iceprog`. It was designed for teaching the Yosys and nextpnr flow. Its GitHub repository is archived (read-only) since 2026-05-24, with the project moved to Codeberg, so check it is still sold.

**Reading the board schematic.** Find the FPGA's sheets (large FPGAs are split into several symbols: banks, power, configuration); the power (a 7 series core runs at 1.0 V); the configuration flash, mode pins and JTAG or USB bridge; the clock source and its pin (E3 on the Arty A7-100); and the user I/O. Net names should match the constraint file; when they do not, the schematic wins.

**A first project path.** Simulate each step before programming it.

1. **Blink.** At 100 MHz, toggling every 0.5 s needs 50,000,000 clocks per half period: a 26-bit counter, since 2<sup>26</sup> = 67,108,864 is the first power of two above it. At the iCEBreaker's 12 MHz the count is 6,000,000.

```systemverilog
module blink #(parameter int HALF_PERIOD = 50_000_000) (
  input  logic clk,
  output logic led
);
  localparam int W = $clog2(HALF_PERIOD);
  logic [W-1:0] count = '0;
  logic         led_r = 1'b0;

  always_ff @(posedge clk) begin
    if (count == W'(HALF_PERIOD - 1)) begin
      count <= '0;
      led_r <= ~led_r;
    end else begin
      count <= count + 1'b1;
    end
  end

  assign led = led_r;
endmodule
```

The initial values set the registers at power-up on an FPGA, because configuration loads them; ASIC flows do not accept them, so real designs also use a reset. The blink has 26 + 1 = 27 flip-flops, so the utilisation report should show about that many.

2. **Counter and display.** Drive a binary count on four LEDs from a slow tick, and practise the pin constraints.

3. **UART transmitter.** An 8N1 frame is 10 bit times per byte: at 115,200 baud, 10 ÷ 115,200 = 86.8 µs. The divider is the clock over the baud rate: 100 MHz ÷ 115,200 = 868.06, so 868, giving 115,207 baud (+0.0064 %). With the iCE40's internal 48 MHz oscillator, 417 gives 115,108 baud (−0.08 %). A common rule of thumb is that a UART tolerates a few percent of mismatch.

</details>

## Does it fit, and is it fast enough?

After place and route, a **utilisation report** lists how much of each kind of block the design uses. Read every line: the highest percentage is your limit. A timing report then gives each path's slack against the clock.

```figure
id: fpga-utilisation-fit
kind: interactive
what: Horizontal bars for LUTs (27.05 %), flip-flops (13.25 %), block RAM (72.92 %) and DSP blocks (0.60 %) from a real Vivado 2020.2 utilisation report for a Kintex-7 XC7K325T design, each with its used and available counts, against a dashed 100 % line. A draggable handle on a design-size scale from ×1 to ×2 grows every bar in proportion; bars past 100 % turn red and a status line says what no longer fits. Block RAM crosses 100 % first, at ×1.37, while the LUTs are still under half full.
teaches: Whether a design fits is decided by its scarcest resource, which is often block RAM or DSP blocks rather than LUTs, so every line of a utilisation report matters.
```

<details class="more"><summary>More detail: a real utilisation report, a real timing path, and FPGAs against custom chips</summary>

These numbers are copied from public reports produced by Vivado 2020.2 for a firmware project on a Kintex-7 XC7K325T; the arithmetic is ours.

| Resource | Used | Available | Util % |
|---|---|---|---|
| Slice LUTs | 55,124 | 203,800 | 27.05 |
| of which LUT as distributed RAM | 10,918 | | |
| Slice registers (flip-flops) | 54,003 | 407,600 | 13.25 |
| Block RAM tiles (36 Kb) | 324.5 | 445 | 72.92 |
| DSPs | 5 | 840 | 0.60 |
| Bonded I/O pins | 136 | 500 | 27.20 |
| GTX transceiver channels | 16 | 16 | 100.00 |

At 1.5 times the size, block RAM would need 72.92 × 1.5 = 109.4 % and LUTs only 40.6 %. The 324.5 is 312 36-Kb blocks plus 25 18-Kb blocks counted as halves. The 407,600 registers are 8 per slice for the device's 50,950 slices.

**Timing summary.** The same project's report opens:

```
    WNS(ns)      TNS(ns)  TNS Failing Endpoints  TNS Total Endpoints      WHS(ns)      THS(ns) ...
      0.002        0.000                      0               209723        0.010        0.000 ...

All user specified timing constraints are met.
```

**WNS** (worst negative slack) is the smallest setup slack of any path, **TNS** the sum of all negative setup slacks, and **WHS** and **THS** the same for hold. Here setup passes by +0.002 ns over 209,723 endpoints: almost nothing to spare. And "met" covers only constrained paths: the report's `check_timing` section lists 553 register pins with no clock, 1,047 unconstrained internal endpoints, and 19 inputs and 16 outputs with no delay constraints.

The first path it lists:

| Item | Value |
|---|---|
| Clock requirement | 4.000 ns (250 MHz) |
| Source clock delay | 1.232 ns |
| Destination clock delay | 1.093 ns, so skew = 1.093 − 1.232 = −0.139 ns |
| Data path delay | 3.692 ns: logic 0.583 ns (15.8 %) + routing 3.109 ns (84.2 %) |
| Logic levels | 5 (four LUT6 and one MUXF7) |
| Clock uncertainty | 0.035 ns |
| Arrival time | 1.232 + 3.692 = 4.924 ns |
| Required time | 4.000 + 1.093 − 0.035 + 0.034 = 5.092 ns |
| Slack | 5.092 − 4.924 = **0.168 ns (met)** |

The +0.034 ns is the destination flip-flop's setup term, printed positive for this cell. A quick estimate of this path's fastest clock is the requirement minus the slack: 4.000 − 0.168 = 3.832 ns, about 261 MHz. That ignores hold, I/O and every other path, but it is how engineers judge headroom.

**FPGA or custom chip (ASIC)?** Kuon and Rose (2007) compared a 90 nm FPGA (Altera Stratix II) with 90 nm standard-cell ASICs. For LUT-and-flip-flop logic the FPGA needed on average 35 times the area; with hard blocks the gap fell to as little as 18, and they estimated it could drop below five with heavy hard-block use. Critical paths were "roughly three to four" times slower and dynamic power about 14 times higher. These are one generation's ratios, a sense of scale only. Their paper puts the benefit as "reduced non-recurring engineering and shorter time to market".

| | FPGA | ASIC |
|---|---|---|
| Up-front cost | Low: a board and tools | High: masks, tools, team, months |
| First hardware | As soon as the bitstream builds | After fabrication and packaging |
| Cost per unit | High for the area it needs | Low at volume |
| Speed and power | Slower, more power per function | Fastest, lowest |
| Changing the design | Load a new bitstream | A new chip |

**FPGAs and AI.** Teams prototype accelerators on FPGAs before tape-out and use them for low-latency inference at low volume. The first TPU paper says the project "actually began with FPGAs", dropped because they were not competitive with GPUs. It compares Microsoft's Catapult FPGAs (200 MHz, 3,926 18-bit MACs, 5 MiB on-chip memory, 11 GB/s, 25 W) with the TPU (700 MHz, 65,536 8-bit MACs, 28 MiB, 34 GB/s, about 40 W), 2015 devices: 3,926 × 200 MHz ≈ 0.79 TMAC/s against 45.9 TMAC/s, about 58 times. It also notes Catapult users wrote "long programs in the low-level hardware-design-language Verilog", while TPU users wrote short TensorFlow programs.

</details>

## Common mistakes

- **Thinking a LUT is a gate.** It is a small memory; its stored bits decide which gate it acts as.
- **Reading only the LUT line.** Block RAM or DSP blocks often run out first.
- **Expecting the design to survive power-off.** The configuration sits in SRAM. Write the bitstream to the board's flash to keep it.
- **A wrong pin in the constraint file.** The design builds and does nothing. Check every pin against the board's documentation.
- **Skipping simulation.** On the board you cannot watch every signal inside. Simulate first.

## Check yourself

<details><summary>1. How many bits does a 3-input LUT store, and why can it make any function of three inputs?</summary>

2<sup>3</sup> = 8 bits, one for each pattern of the three inputs. Whatever the function, you store its output for each pattern (its truth table), and the inputs select the right bit.
</details>

<details><summary>2. A 2-input LUT stores 0, 1, 1, 0 for the rows b a = 00, 01, 10, 11. Which gate is it, and what bits would make it an OR?</summary>

The output is 1 only when a and b differ, so it is XOR. An OR is 1 whenever either input is 1: 0, 1, 1, 1.
</details>

<details><summary>3. A LUT can compute any function of its inputs. Why does every one still sit beside flip-flops?</summary>

A LUT has no memory: its output follows its inputs at once. Anything that must remember (a counter, a state machine, a register) needs flip-flops to hold the value from one clock tick to the next, while the LUTs work out the next value.
</details>

<details><summary>4. Put these in order and say what each produces: bitstream, synthesis, programming, place and route.</summary>

Synthesis (code to a netlist of LUTs and flip-flops), place and route (a block for every part and the wires between them), bitstream (the file of every configuration bit), programming (the bits loaded into the chip, or into its flash).
</details>

<details><summary>5. A report shows LUTs 40 %, block RAM 95 % and DSP blocks 10 %. Your next version is 10 % bigger in every resource. Does it fit?</summary>

No. Block RAM would need 95 × 1.1 = 104.5 %. LUTs (44 %) and DSP blocks (11 %) would be fine. You need a chip with more block RAM, or a design that stores less on-chip.
</details>

<details><summary>Challenge (uses More detail): 6. How many LUTs does an XC7A100T have, and how many truth-table bits do they store in total?</summary>

15,850 slices × 4 = 63,400 six-input LUTs, each 2<sup>6</sup> = 64 bits: 63,400 × 64 = 4,057,600 bits, about 4.06 Mb.
</details>

<details><summary>Challenge (uses More detail): 7. A path with a 4.000 ns requirement has +0.168 ns slack. After a change it has −0.500 ns. Estimate the fastest clock for each.</summary>

Requirement minus slack: 4.000 − 0.168 = 3.832 ns, about 261 MHz; and 4.000 + 0.500 = 4.500 ns, about 222 MHz, which fails the 250 MHz requirement. Shorten the path (pipeline it, cut logic levels) or run the clock at about 222 MHz or lower, if the system allows.
</details>

<details><summary>Challenge (uses More detail): 8. With a 50 MHz clock, what divider gives 115,200 baud, and how large is the error?</summary>

50,000,000 ÷ 115,200 = 434.03, so 434. The rate is 50,000,000 ÷ 434 = 115,207 baud, +0.0064 %: well within what a UART tolerates.
</details>

## Go deeper

**Do it.** Get an Arty A7-100T, an iCEBreaker or any board whose FPGA has a free or open toolchain, and work through blink, counter and UART. On an iCE40 board, run the four open-flow commands and read what each step prints. Then find the largest utilisation percentage and the worst path in your own reports.

**Read.** The 7 series data sheet (DS180) and CLB user guide (UG474) describe a real architecture readably. Kuon and Rose explain how the FPGA-to-ASIC gap was measured.

**Next.** The CPU chapters build a processor in Verilog that runs on a board like these.
