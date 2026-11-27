---
title: "FPGAs: architecture, toolchain and your design on hardware"
summary: What is inside an FPGA (LUTs, flip-flops, routing, block RAM, DSP slices), how a design goes from RTL to a bitstream, how to read utilisation and timing reports, and how to start on a real board.
level: intermediate
minutes: 55
prerequisites: [simulation-testbenches-waveforms, clocks-and-timing]
reviewed: 2026-11-27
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

An FPGA (field-programmable gate array) is a chip whose logic you can rewrite after it is manufactured. For an aspiring AI chip designer that makes it the bridge between simulation and silicon: you can run the RTL from the previous chapters on real hardware, with real clocks and real I/O, for the price of a development board. You will use FPGAs to prototype designs, to test them against real software and devices before tape-out, and in some products as the final implementation.

FPGAs also have a place in AI history. The first-generation Google TPU paper (Jouppi et al., 2017) says the TPU project "actually began with FPGAs", which the team abandoned because the FPGAs of that time were not competitive with GPUs on performance. The same paper describes Microsoft's Catapult, which deployed 28 nm FPGAs in data centres in 2015 and chose FPGAs over GPUs to reduce power and because latency-sensitive applications might not map well to GPUs. The trade-offs behind those decisions are what this chapter explains: what an FPGA's fabric costs compared with a custom chip, and what you get in return.

The chapter also teaches the toolchain every digital engineer uses, in the same order the tools run: synthesis, placement and routing, timing analysis, bitstream. You will learn to read the two reports that matter, utilisation and timing, using real reports from a public project. The next part of the course builds a CPU in Verilog that you will run on a board like the ones named here.

It assumes the previous chapters on Verilog, simulation, clocks and timing and memory.

## What you will be able to do

- Describe what a LUT, a slice, a block RAM and a DSP slice are, and why a 4-input LUT is a 16-bit memory.
- Compute the contents of a LUT for a given logic function.
- List the stages of an FPGA toolflow and what each takes in and produces.
- Write the two kinds of constraints a design needs: pin assignments and a clock.
- Read a utilisation report and a timing summary, find the limiting resource, and estimate a path's maximum clock.
- Compare an FPGA with an ASIC using published numbers, and explain where each wins.
- Choose a first board and follow a first project path from blink to UART.

## Core ideas

### What is inside an FPGA

An FPGA is an array of small programmable logic elements joined by programmable wiring, with specialised blocks, such as memories and multipliers, built in. Four kinds of resource matter:

- **Logic**: look-up tables (LUTs) and flip-flops.
- **Routing**: the wires and programmable switches between them.
- **Hard blocks**: block RAM, DSP slices, clock managers, transceivers, PCIe blocks and similar, built as fixed circuits for efficiency.
- **I/O blocks**: the pins, with their voltage standards and timing helpers.

All of the programmability is stored in memory cells. In the AMD (Xilinx) 7 series, the data sheet says the FPGA stores "its customized configuration in SRAM-type internal latches", the amount is "between 17 Mb and 450 Mb, depending on device size", and the storage "is volatile and must be reloaded whenever the FPGA is powered up". The file that holds these configuration bits is the **bitstream**. On a development board it normally lives in a small SPI flash chip, and the FPGA reads it into its own memory at power-up. You can also load it directly over JTAG for a temporary test.

```figure
id: fpga-fabric-diagram
kind: diagram
what: A floorplan of a small FPGA drawn as a grid. Vertical columns of CLBs (logic) are interleaved with a column of block RAM and a column of DSP slices. Horizontal and vertical routing channels run between all blocks, with small switch boxes at crossings. A ring of I/O blocks surrounds the grid, grouped into labelled banks. In the top corners and centre are clock management tiles (MMCM/PLL), with a clock tree drawn as lines to all columns. A callout zooms into one CLB showing two slices, each with 4 LUTs and 8 flip-flops, and a carry chain running up the column.
teaches: The overall layout of an FPGA: columns of different block types in a sea of programmable routing, I/O around the edge, and clocks distributed everywhere.
```

### The look-up table: a truth table stored in memory

A **k-input LUT** is a 2<sup>k</sup>-bit memory addressed by its inputs. The k logic inputs form the address, and the stored bit at that address is the output. Whatever function of k inputs you need, you store its truth table, so a LUT can implement any function of its inputs. A 4-input LUT is a 16-bit memory and can implement any of 2<sup>16</sup> = 65 536 functions. A 6-input LUT is a 64-bit memory, and the AMD 7 series data sheet describes its LUTs as "real 6-input" ones configurable as one 6-input LUT (a 64-bit ROM) or as two 5-input LUTs (32-bit ROMs) with shared inputs. The function count for 6 inputs is 2<sup>64</sup>, about 1.8 × 10<sup>19</sup>.

A worked example. Implement f = (a AND b) OR (c XOR d) in a 4-input LUT. Number the address as a + 2b + 4c + 8d, with a the least significant. The truth table has 16 rows, and the output bit at each address is:

| Address | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| f | 0 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | 0 | 1 |

Address 3 is a = b = 1 (c = d = 0), so the AND term gives 1. Addresses 4 to 11 have c ≠ d, so the XOR gives 1. Addresses 12 to 14 have c = d = 1, which gives XOR 0, and only address 15 has a = b = 1 as well, so it is 1 again. Reading the bits with address 15 on the left gives 1000 1111 1111 1000, which is 16'h8FF8, the LUT's **INIT** value. I computed it with a script. Vendors' primitives take exactly this value as an attribute, and the bitstream carries these 16 bits for that LUT. As a check, a 4-input AND has INIT 16'h8000, and the 4-input XOR (parity) has 16'h6996.

```figure
id: lut-as-memory
kind: diagram
what: A 4-input LUT drawn as a 16-entry table (addresses 0 to 15, stored bits 0,0,0,1,1,1,1,1,1,1,1,1,0,0,0,1) on the left, with inputs a, b, c, d forming a 4-bit address that selects one entry through a 16:1 multiplexer, and the output f on the right. Below it, the same LUT shown as a block with an optional flip-flop on the output and the label INIT = 16'h8FF8. A second small panel shows a LUT6 as two LUT5s sharing inputs.
teaches: That a LUT is a small memory whose contents are the truth table, and where the INIT value comes from.
```

A LUT alone can only do combinational logic. Next to each LUT sits a flip-flop that can register its output, which is why FPGAs are well matched to the register-transfer designs you have been writing. In the 7 series, a **slice** has four LUTs, eight flip-flops, multiplexers and dedicated carry logic, and a **CLB** (configurable logic block) is two slices (the data sheet and the CLB user guide). So a CLB has 8 LUTs and 16 flip-flops. Some slices can also use their LUTs as small RAMs ("distributed RAM", 64 bits per LUT) or as shift registers. Carry logic runs vertically up a column, which is how wide adders and counters are made fast. Other families make different choices: the iCEBreaker board's iCE40UP5K has "5280 Logic Cells (4-LUT + Carry + FF)" according to the project's specification.

A caution on counting. The XC7A100T is listed with 101,440 logic cells and 15,850 slices. Four LUTs per slice give 15,850 × 4 = 63,400 LUTs, and eight flip-flops per slice give 126,800 flip-flops. The logic-cell figure is the vendor's equivalence measure: 101,440 / 63,400 = 1.6 logic cells per 6-input LUT. When you compare devices or read reports, count LUTs and flip-flops, not marketing cells.

### Routing, and why FPGAs are slower than ASICs

The logic elements are connected by programmable routing: wires of various lengths, joined by switches (multiplexers) that are controlled by configuration bits. Each CLB connects to a switch matrix that gives it access to the general routing. The flexibility is the point and also the cost: a signal passes through many switches and long wires between flip-flops. In a real timing path later in this chapter, 84 % of the delay is routing and 16 % is logic. This is a large part of why FPGA designs are slower than custom chips (Kuon and Rose, below, measured critical paths three to four times longer), and why timing analysis and the placement tool's choices matter so much.

### Block RAM, DSP slices and clocking

**Block RAM** is a dedicated memory array. In the 7 series each block is 36 Kb, dual-port, and can be split into two independent 18 Kb blocks. The XC7A100T has 135 of them, 4,860 Kb in total (135 × 36 = 4,860). The iCE40UP5K has 128 Kbit of dual-port block RAM plus 1 Mbit of single-port RAM. Compared with distributed RAM, block RAM has much more capacity per resource and typically a registered (clocked) read, which is why a memory described with a clocked read maps to it and one described with a combinational read often cannot.

**DSP slices** are hard multiply-accumulate units. In the 7 series each has a pre-adder, a 25 × 18 multiplier, an adder and a 48-bit accumulator, and the XC7A100T has 240 of them. The iCE40UP5K has 8, each 16 × 16 multiply with a 32-bit accumulate. These are the FPGA's tools for AI arithmetic. They are also a measure of its limits: the 7 series data sheet quotes a peak of 5,335 GMAC/s for the largest Virtex-7 (a figure based on a symmetric filter implementation), while the first-generation TPU's matrix unit has 65,536 8-bit MACs at 700 MHz, which is 65,536 × 700 × 10<sup>6</sup> = 45.9 TMAC/s, about 8.6 times as many. These numbers come from different years, device generations and MAC widths and are not a like-for-like benchmark, but they show the order of magnitude of what a purpose-built array gives.

**Clock management**: each 7 series clock management tile has one MMCM and one PLL, which multiply, divide and phase-shift an input clock; the iCE40UP5K has a PLL too. FPGA designs should use these and the global clock networks, not logic-generated clocks, as the clocking chapter explained.

**I/O blocks** connect pins to the fabric. In the 7 series, pins are organised in banks of 50, and each bank has one common supply voltage that must match the I/O standard of the pins in it (3.3 V LVCMOS, for instance). **Hard IP** includes multi-gigabit transceivers (up to 6.6 Gb/s in Artix-7) and PCI Express blocks (up to x4 Gen 2 in Artix-7), which are not practical to build in the fabric.

## The toolflow

An FPGA toolflow turns RTL into a bitstream in a fixed sequence. Each stage has a different input and output:

| Stage | Input | Output | What it does |
|---|---|---|---|
| Synthesis | RTL (Verilog or SystemVerilog) | Netlist of LUTs, flip-flops, RAMs and DSPs | Converts the description to logic and maps it onto the target's primitives |
| Place | The netlist, the constraints | Each cell assigned to a physical site | Chooses where each LUT, flip-flop, RAM and DSP sits, trying to keep connected cells close |
| Route | The placed design | The switches that connect each net | Chooses wires and switches for every connection |
| Static timing analysis | The routed design, the clock constraints | Slack for every path | Checks the setup and hold rules without simulating |
| Bitstream generation | The routed design | A bitstream file | Writes every configuration bit |
| Programming | The bitstream | A configured FPGA | Loads it over JTAG or writes it to flash |

Timing analysis feeds back into place and route: a timing-driven tool places and routes to meet your clock constraint and reports where it failed. A failing design is changed by editing the RTL (for example pipelining) or the constraints, and the flow is repeated. Simulation, which you did in the previous chapter, checks behaviour. The flow's timing analysis checks speed on the actual device.

```figure
id: fpga-toolflow
kind: diagram
what: A left-to-right flow of boxes. RTL (.sv) and Constraints (pins, clock) feed "Synthesis", which outputs "Netlist (LUTs, FFs, BRAM, DSP)"; then "Place", then "Route", then "Static timing analysis" with a feedback arrow back to Place/Route labelled "slack too low: re-run or change RTL"; then "Bitstream generation" producing "design.bit"; then "Program" over JTAG or into SPI flash to the board. Below the line, two parallel toolchains: "Vendor: Vivado (AMD), Quartus Prime (Altera)" and "Open: Yosys + nextpnr + bitstream project (IceStorm, Trellis, Apicula)".
teaches: The order and data passed between the stages of an FPGA flow, and that open and vendor toolchains fill the same boxes.
```

### Vendor tools and open tools

Each vendor supplies a complete flow for its own devices: Vivado from AMD for Xilinx devices, Quartus Prime from Altera (formerly part of Intel) for Altera devices. The tools are large, and their device support, licences and versions change. Vendors offer free editions that cover smaller devices, so check that your board's chip is covered before you buy it.

An open alternative exists for several families. **Yosys** is "an open source framework for RTL synthesis", and **nextpnr** is "a vendor neutral, timing driven, FOSS FPGA place and route tool". Between them and the chip sits a **bitstream project** that documents the device's configuration format. The nextpnr page lists, for example, Project IceStorm for Lattice iCE40, Project Trellis for Lattice ECP5, Project Apicula for Gowin devices and Project X-Ray for the Xilinx 7 series, the last as experimental. The page's iCE40 example is the whole open flow in four commands:

```
yosys -p 'synth_ice40 -top blinky -json blinky.json' blinky.v
nextpnr-ice40 --hx1k --json blinky.json --pcf blinky.pcf --asc blinky.asc
icepack blinky.asc blinky.bin
iceprog blinky.bin
```

The first command synthesizes, the second places and routes (the `--hx1k` option names the device, which you replace with your own; `nextpnr-ice40 --help` lists the choices), the third packs the bitstream and the fourth loads it. The open flow runs in seconds for small designs and lets you read how each stage works. The vendor flows are the practical choice for large devices and for families without open support.

### Constraints: pins and clocks

A design also needs **constraints**, information the RTL cannot contain. There are two basic kinds.

**Pin assignments** say which package pin each top-level port connects to, and with what electrical standard. In AMD's constraints format (XDC), Digilent's master file for the Arty A7-100 has lines such as:

```
set_property -dict { PACKAGE_PIN E3 IOSTANDARD LVCMOS33 } [get_ports { CLK100MHZ }];
set_property -dict { PACKAGE_PIN H5 IOSTANDARD LVCMOS33 } [get_ports { led[0] }];
```

The first line connects the port `CLK100MHZ` to pin E3 at 3.3 V LVCMOS, and the second connects `led[0]` to pin H5. The names in `get_ports` must match your top-level port names. For the open iCE40 flow the same information goes in a `.pcf` file passed with `--pcf`.

**Clock constraints** tell the timing analyser the clock's period, so it can check every path. In the same file:

```
create_clock -add -name sys_clk_pin -period 10.00 -waveform {0 5} [get_ports { CLK100MHZ }];
```

This defines a 10.00 ns period (100 MHz) with the rising edge at 0 ns and the falling edge at 5 ns. Without it the tool cannot judge your timing: the real report below lists 553 register pins that have no clock, and says nothing about their paths. A constraint file with the wrong pin or the wrong voltage standard is the commonest reason a design that simulates and builds does nothing on the board.

## Reading the reports

After implementation two reports tell you whether the design fits and whether it is fast enough. The examples below are from public reports produced by Vivado 2020.2 for a firmware project on a Kintex-7 XC7K325T device. They were not made for this course, so they show what real reports look like. The figures in the tables are copied from them, and the arithmetic around them is mine.

### Utilisation

The utilisation report lists each resource type, how many are used, how many exist, and the percentage. For this design:

| Resource | Used | Available | Util % |
|---|---|---|---|
| Slice LUTs | 55,124 | 203,800 | 27.05 |
| of which LUT as distributed RAM | 10,918 | | |
| Slice registers (flip-flops) | 54,003 | 407,600 | 13.25 |
| Block RAM tiles (36 Kb) | 324.5 | 445 | 72.92 |
| DSPs | 5 | 840 | 0.60 |
| Bonded I/O pins | 136 | 500 | 27.20 |
| GTX transceiver channels | 16 | 16 | 100.00 |

The method: scan the percentage column for the **largest values**, as those limit the design. Here the block RAM is at 72.92 % and the transceivers are at 100 %, while the LUTs are at 27 %. The design is memory-bound, not logic-bound. If you scaled the design by 1.5× the block RAM would need 72.92 × 1.5 = 109 %, which does not fit, while the LUTs would need 40.6 %, which does. The 324.5 is 312 36-Kb blocks plus 25 18-Kb blocks counted as halves (312 + 12.5). The available registers, 407,600, are 8 per slice for the device's 50,950 slices (8 × 50,950 = 407,600), as in the slice structure above.

### Timing

The timing summary opens with a table of worst slacks. The same report starts with:

```
    WNS(ns)      TNS(ns)  TNS Failing Endpoints  TNS Total Endpoints      WHS(ns)      THS(ns) ...
      0.002        0.000                      0               209723        0.010        0.000 ...

All user specified timing constraints are met.
```

**WNS** (worst negative slack) is the smallest setup slack of any path, **TNS** is the sum of all negative setup slacks, and **WHS** and **THS** are the same for hold. Positive means timing is met. In this report the setup slack is +0.002 ns over 209,723 endpoints: it passes with almost nothing to spare. Two warnings come with it. The message "all user specified constraints are met" covers only paths the constraints reach: the same report's `check_timing` section lists 553 pins with no clock, 1,047 unconstrained internal endpoints, and 19 inputs and 16 outputs with no delay constraints. And a slack of 0.002 ns leaves no margin for any change.

Then the report lists the worst paths. Here is the first, with its numbers:

| Item | Value |
|---|---|
| Clock requirement | 4.000 ns (a 250 MHz clock) |
| Source clock delay (SCD) | 1.232 ns |
| Destination clock delay (DCD) | 1.093 ns, so clock skew = 1.093 − 1.232 = −0.139 ns |
| Data path delay | 3.692 ns: logic 0.583 ns (15.8 %) + route 3.109 ns (84.2 %) |
| Logic levels | 5 (four LUT6 and one MUXF7) |
| Clock uncertainty | 0.035 ns |
| Arrival time | 1.232 + 3.692 = 4.924 ns |
| Required time | 4.000 + 1.093 − 0.035 + 0.034 = 5.092 ns |
| Slack | 5.092 − 4.924 = **0.168 ns (MET)** |

The terms are the ones from the clocks chapter. The data leaves the source flip-flop (clock-to-Q 0.223 ns, included in the 3.692), passes through four LUTs and a multiplexer with long routing between them, and must arrive before the next clock edge, adjusted for skew, uncertainty and the destination flip-flop's setup (the +0.034 ns term, which is printed as positive for this cell). Whatever is left over is slack. For a quick estimate of how fast this path could run, the minimum period is the requirement minus the slack: 4.000 − 0.168 = 3.832 ns, about 261 MHz. This is a rule of thumb for one path in one corner and ignores hold, I/O and the other paths, but it is how engineers judge how much headroom they have.

```figure
id: timing-path-annotated
kind: table-visual
what: The setup path from the example report drawn as a timeline from 0 to 5.1 ns. A source flip-flop box at 1.232 ns (clock arrival), then a bar showing clk-to-Q 0.223 ns and then a chain of 4 LUT6 / 1 MUXF7 boxes separated by long thin route segments labelled 1.438, 0.875, 0.524, 0.272 ns, ending at the destination flip-flop D pin at 4.924 ns (arrival). Above, the destination clock edge at 4.000 + 1.093 = 5.093 ns, with markers for uncertainty -0.035 and setup term +0.034 giving required time 5.092 ns. The gap between 4.924 and 5.092 is shaded and labelled "slack = 0.168 ns". A pie or bar shows 84 % route and 16 % logic.
teaches: Where each number in a timing path report comes from, how slack is the difference between required and arrival time, and how much of the delay is routing.
```

## FPGA versus ASIC

The two implement the same RTL with different trade-offs. Kuon and Rose (2007) measured the gap between a 90 nm FPGA (an Altera Stratix II) and 90 nm standard-cell ASICs. For circuits made only of LUT logic and flip-flops, the silicon area of the FPGA was on average 35 times larger; with hard blocks such as multipliers and memories the average gap fell to as little as 18 on their benchmarks, and they estimated that extensive use of hard blocks might bring it below five. The ratio of critical-path delay from FPGA to ASIC was "roughly three to four", and dynamic power was approximately 14 times higher. These are measurements for one process generation and one FPGA family, from 2007, so use them for the sense of scale and not as current figures.

| | FPGA | ASIC |
|---|---|---|
| Up-front cost (NRE) | Low: no masks, a board and tools | High: masks, tools, team and months of work |
| Time to first working hardware | As soon as the tools finish building a bitstream | Long: fabrication and packaging come after tape-out |
| Cost per unit | High for the silicon area it needs | Low at volume |
| Speed | Several times slower critical paths (Kuon and Rose: 3 to 4 times, 90 nm) | Fastest |
| Power | Higher per function (about 14 times for dynamic power, 90 nm) | Lowest |
| Changing the design | Reload a bitstream | A new chip |

The intro to Kuon and Rose states the benefit side briefly: FPGAs "offer many advantages including reduced non-recurring engineering and shorter time to market", at the cost of area, speed and power. So an FPGA wins when volumes are low, the design will change, or time matters most. An ASIC wins when volume is high enough that the one-time cost is spread thin, or the performance and power requirements cannot be met by programmable fabric.

**FPGAs in AI work** follow from this. Teams use FPGAs to prototype an accelerator's RTL on real hardware before tape-out (the verification chapter returns to emulation and FPGA prototyping) and to run low-latency inference when volumes are small or the algorithm is still moving. The TPU paper gives a dated example of the limit. Catapult's FPGAs had a 200 MHz clock, 3,926 18-bit MACs, 5 MiB of on-chip memory and 11 GB/s of memory bandwidth at 25 W, against the TPU's 700 MHz, 65,536 8-bit MACs, 28 MiB and 34 GB/s at about 40 W (2015 devices). The MAC counts alone give 3,926 × 200 MHz ≈ 0.79 TMAC/s against 45.9 TMAC/s, about 58 times. The TPU paper also notes that to get the best performance on Catapult, users had to write "long programs in the low-level hardware-design-language Verilog", whereas TPU users write short TensorFlow programs. Programmability is a cost as well as a benefit.

## Boards a learner can buy

Board stock, prices and even whether a board is still made change quickly. The details below were checked on the date this chapter was reviewed (2026-11-27), but check the live product page before you order.

**Arty A7-100T (Digilent, AMD Artix-7 XC7A100T).** DigiKey lists the board (manufacturer part 410-319-1) as active, at $322.00 with 505 in stock on the day the page was read. The FPGA has 101,440 logic cells, 15,850 slices, 135 36-Kb block RAMs (4,860 Kb) and 240 DSP slices per the data sheet. DigiKey's product highlight lists 256 MB of DDR3L, 16 MB of quad-SPI flash, four Pmod connectors and USB-UART, and the vendor's master constraints file gives the 100 MHz clock pin (E3) and its LEDs. It uses AMD's Vivado tools. It is large enough for a CPU with memory and a serial console, but it is not cheap. The smaller sibling, the Arty A7-35T (410-319), is listed by DigiKey as obsolete, so do not plan around it.

**iCEBreaker (iCE40UP5K).** The project's specification gives an iCE40UP5K with 5,280 logic cells, 128 Kbit dual-port block RAM, 1 Mbit single-port RAM, 8 DSPs and a PLL, a 16 MB flash, a 12 MHz crystal, 39 I/O-capable pins and a USB interface that works with the open `iceprog` tool. It was designed for teaching the Yosys and nextpnr flow, which makes it a good match for this chapter. I could not open a retailer or the maker's shop page to confirm stock or price. The repository on GitHub is marked archived (read-only) since 2026-05-24, with the project moved to Codeberg, so check whether the board is currently being sold, and read the up-to-date documentation at the new location.

Both boards can run everything in the first-project path below. If you pick another board, check that its FPGA family is supported by a flow you are willing to use, and that its documentation includes a constraints file or pin list.

## How to read an FPGA block diagram and a board schematic

An FPGA datasheet and a board schematic both look intimidating, but they follow a pattern.

**The device block diagram** (and the data sheet's resource table):

1. Find the **resource table** for your exact part: logic cells or slices, LUTs, flip-flops, block RAM, DSP, clock managers, transceivers, I/O. Work out LUTs and flip-flops yourself, as above.
2. Note the **columns**. In the 7 series the CLBs are arranged in columns, with block RAM and DSP columns between them, and carry chains run vertically. Wide counters and adders follow the column.
3. Find the **I/O banks** and their voltage supplies. Each bank has one supply that must match every pin's standard in that bank.
4. Find the **clock resources**: the clock-management tiles and the clock-capable input pins.

**The board schematic**:

1. Find the **FPGA sheets**. Large FPGAs are split into several symbols by function (banks, power, configuration), which is the multi-unit part convention from the schematics chapter.
2. Follow the **power**: the core voltage (1.0 V for a 7 series core, per the data sheet), the I/O bank voltages, the regulators and their enable and power-good signals.
3. Find the **configuration**: the SPI flash that holds the bitstream, the mode-select pins, and the JTAG or USB bridge used to program it.
4. Find the **clock source**: the oscillator or crystal and the pin it drives (E3 for the 100 MHz clock on the Arty A7-100, in the constraints file).
5. Find the **user I/O**: LEDs, buttons, switches, and connectors such as Pmod. The net names in the schematic should match the names in the constraints file. When they do not, the schematic wins.

## A first project path

Do these in order, and simulate each one before programming it.

1. **Blink.** A counter that toggles an LED. At 100 MHz, toggling every 0.5 s needs a count of 50,000,000 clocks per half period, which is 26 bits (2<sup>26</sup> = 67,108,864 is the first power of two above it). At the iCEBreaker's 12 MHz the count is 6,000,000.

```systemverilog
module blink #(parameter int HALF_PERIOD = 50_000_000) (
  input  logic clk,
  output logic led
);
  localparam int W = $clog2(HALF_PERIOD);
  logic [W-1:0] count = '0;
  logic         led_r = 1'b0;

  always_ff @(posedge clk) begin
    if (count == HALF_PERIOD - 1) begin
      count <= '0;
      led_r <= ~led_r;
    end else begin
      count <= count + 1'b1;
    end
  end

  assign led = led_r;
endmodule
```

   The initial values on the declarations set the registers at power-up on an FPGA, since the configuration loads them, and FPGA tools commonly accept them. Standard-cell ASIC flows do not, so real designs also use a reset. Check your tool's documentation. The blink has 26 + 1 = 27 flip-flops, so the utilisation report should show about that many registers, which makes it a good first test of whether you can read one.

2. **Counter and display.** Reuse the modulo-N tick counter from the Verilog chapter to make a slow tick and drive a binary counter on four LEDs or a seven-segment display. Practise the pin constraints.

3. **UART transmitter.** A UART frame at 8N1 is one start bit, eight data bits and one stop bit, 10 bit times per byte. At 115,200 baud that is 10 / 115,200 = 86.8 µs per byte. The clock divider is the clock frequency over the baud rate: 100 MHz / 115,200 = 868.06, so use 868, which gives 115,207 baud, an error of +0.0064 %. With the iCE40's internal 48 MHz oscillator, 48 MHz / 115,200 = 416.67, so 417 gives 115,108 baud, an error of −0.08 %. Both are small errors; a common rule of thumb is that a UART tolerates a few percent of baud-rate mismatch. Write a state machine with a bit counter, test it in simulation against the expected frame, then connect it to the board's USB-UART and print characters in a terminal.

At each step, read the utilisation and timing reports and compare them to what you expected.

## Common mistakes

- **No clock constraint.** The tool builds a bitstream, but timing is unchecked. Always create the clock, and read the `check_timing` section for unconstrained paths.
- **Trusting "constraints met".** It covers only constrained paths. The example report says it with 553 clockless register pins.
- **Wrong pin or standard.** The design builds and does nothing, or damages a pin. Check every pin against the schematic or manual, and the bank voltage.
- **Counting logic cells as LUTs.** The vendor's cell count overstates the LUTs (1.6 per 6-input LUT for the XC7A100T). Compare LUTs and flip-flops.
- **Reading only the LUT percentage.** Block RAM, DSP or transceivers may be what limits you, as in the example (72.92 % block RAM against 27 % LUTs).
- **Forgetting the bitstream is volatile.** A design loaded over JTAG vanishes at power-off. To keep it, write it to the configuration flash.
- **Making clocks from logic.** Use the clock managers and global clock networks.
- **Skipping simulation.** Debugging on hardware has no waveform of every internal signal. Simulate first.
- **Treating the FPGA as a free ASIC.** The 2007 measurements show the cost in area, speed and power, and the TPU comparison shows the cost in throughput.

## Check yourself

<details><summary>1. How many truth-table bits are stored in the LUT6s of an XC7A100T, and how many different functions can one 5-input LUT implement?</summary>

15,850 slices × 4 LUTs = 63,400 LUT6s, each 2<sup>6</sup> = 64 bits, so 63,400 × 64 = 4,057,600 bits (about 4.06 Mb) of truth tables. A 5-input LUT is 2<sup>5</sup> = 32 bits, so it can implement 2<sup>32</sup> = 4,294,967,296 different functions.
</details>

<details><summary>2. A path has a 4.000 ns clock requirement and a worst setup slack of +0.168 ns. A later change leaves the same path with a slack of −0.500 ns. What does the minimum-period estimate give for each, and what must you do about the second?</summary>

The minimum period is the requirement minus the slack. For +0.168 ns it is 4.000 − 0.168 = 3.832 ns, about 261 MHz. For −0.500 ns it is 4.000 + 0.500 = 4.500 ns, about 222 MHz, so the path fails the 250 MHz requirement. You must shorten the path (pipeline it, reduce logic levels, or restructure the RTL), or relax the constraint to a clock of about 222 MHz or lower, if the system allows.
</details>

<details><summary>3. A design uses 72.92 % of the block RAM and 27.05 % of the LUTs on a device. You want to fit a version that needs 1.5 times as much of both. Does it fit, and what would you do?</summary>

Block RAM would need 72.92 × 1.5 = 109.4 %, which does not fit, while LUTs would need 40.6 %, which does. Block RAM is the limit. Options are a device with at least 1.5 times the block RAM, moving some memory into distributed (LUT) RAM or reducing its size, or restructuring the design to store less on-chip.
</details>

<details><summary>4. Why must an SRAM-based FPGA be reconfigured at every power-up, and how does a board deal with it?</summary>

The configuration lives in volatile SRAM-type memory cells, which lose their contents when power is removed. Boards therefore include a non-volatile flash chip (SPI flash on both boards named here) that holds the bitstream, and the FPGA reads it into its configuration memory at power-up. Loading a bitstream over JTAG writes only the volatile memory, so it vanishes at power-off.
</details>

<details><summary>5. You have a 50 MHz clock and want a 115,200 baud UART. Find the divisor and the baud-rate error.</summary>

50,000,000 / 115,200 = 434.03, so the integer divisor is 434. The actual rate is 50,000,000 / 434 = 115,207 baud, an error of (115,207 / 115,200) − 1 = +0.0064 %, well within the tolerance of a UART with 10-bit frames.
</details>

<details><summary>6. An ASIC version of a block has a 3.5 ns critical path. Using the 2007 Kuon and Rose delay ratio of 3 to 4, what clock would you expect on an FPGA, and what other costs come with it?</summary>

The FPGA path would be about 3.5 × 3 = 10.5 ns to 3.5 × 4 = 14 ns, which is roughly 71 to 95 MHz. The same study found about 35 times the area for LUT and flip-flop logic (less with hard blocks) and about 14 times the dynamic power, at 90 nm. These are old, process-specific ratios, so treat the answer as a sense of scale, and check against a real timing report for the real device.
</details>

## Go deeper

**Do it.** Buy or borrow one of the boards above, or any board whose FPGA has an open or free toolchain, and do the blink, counter and UART steps. For the open flow on an iCE40 board, run the four-command flow from the nextpnr page and look at what each step prints. Then reproduce the reading exercises on your own design: find the largest utilisation percentage, find the worst setup path, and work out the slack by hand from the arrival and required times.

**Read.** The 7 series data sheet (DS180) and CLB user guide (UG474) in the sources describe a real architecture in readable detail. Kuon and Rose's paper explains how the FPGA to ASIC gap was measured. The TPU paper discusses why a fixed-function matrix unit beat FPGAs and GPUs at the time. The Yosys and nextpnr documentation shows how the open flows work, and the bitstream projects they rely on document how the devices are configured.

**Where this goes next.** The CPU chapters build a processor in Verilog that you will run on a board like this. The chip design flow chapter later in the course shows how the same stages (synthesis, place, route, timing) look in an ASIC flow, where the target is a standard-cell library and a layout, not LUTs and a bitstream.
