---
title: "Memory cells: registers, SRAM, DRAM and ROM"
summary: How bits are stored, from flip-flops to the 6T SRAM cell, the 1T1C DRAM cell and flash, how cells form arrays, and what DDR4 timing numbers mean for latency and bandwidth.
level: intermediate
minutes: 45
prerequisites: [latches-flip-flops, cmos-logic-gates]
reviewed: 2026-11-27
sources:
  - ECE 410 Lecture Notes 13, Memory Basics (A. Mason, Michigan State University) | https://www.egr.msu.edu/classes/ece410/mason/files/Ch13.pdf
  - 16Gb x4/x8/x16 DDR4 SDRAM datasheet, Micron, Rev. H 8/2021 | https://media.digikey.com/pdf/Data%20Sheets/Micron%20Technology%20Inc%20PDFs/MT40A4G4_2G8_1G16_RevH_Aug2021.pdf
  - The 6T SRAM cell (read, write and sizing) | https://chipverify.com/digital-fundamentals/the-6t-sram-cell
  - Dynamic random-access memory | https://en.wikipedia.org/wiki/Dynamic_random-access_memory
  - Flash memory | https://en.wikipedia.org/wiki/Flash_memory
  - Computing's energy problem (and what we can do about it), Horowitz, ISSCC 2014 | https://gwern.net/doc/cs/hardware/2014-horowitz-2.pdf
  - In-Datacenter Performance Analysis of a Tensor Processing Unit, Jouppi et al., 2017 | https://arxiv.org/abs/1704.04760
  - OpenRAM, an open-source SRAM compiler | https://github.com/VLSIDA/OpenRAM
---

## Why this matters

A neural network is mostly stored numbers. The weights, the activations and the KV cache all have to live somewhere, and the speed and energy of an AI chip are set as much by where they live as by how fast it multiplies. Horowitz's ISSCC 2014 plenary gives rough energy costs at 45 nm and 0.9 V: a 64-bit access to an 8 KB cache costs about 10 pJ, a 1 MB access about 100 pJ, and an off-chip DRAM access 1.3 to 2.6 nJ, which is 130 to 260 times the 8 KB figure. Those numbers are dated and process-specific, but the ordering has held ever since, and it is why accelerator designers spend so much of the die on SRAM. In the first Google TPU (Jouppi et al., 2017), the 24 MiB Unified Buffer is "almost a third of the die", the matrix unit is a quarter, and the weights come from off-chip DDR3 at 34 GB/s.

To argue about any of this you need to know what the cells are. This chapter takes you from the flip-flop you already know, to the six-transistor SRAM cell, to the one-transistor DRAM cell and why it must be refreshed, to ROM and flash. It then shows how cells are tiled into arrays, and reads real DDR4 timing numbers from a datasheet. The caches chapter and the AI memory-systems chapter later in the course both build on it.

It assumes you know the CMOS inverter and gates (the CMOS chapter) and the D flip-flop (the flip-flops chapter). It uses no Verilog.

## What you will be able to do

- Place any storage technology in the taxonomy: registers, SRAM, DRAM, ROM, NOR and NAND flash.
- Draw the 6T SRAM cell, explain a read and a write, and say why the transistor sizes are a compromise.
- Explain how a 1T1C DRAM cell stores a bit, why reading is destructive, and why refresh is needed, with the datasheet numbers.
- Work out the address bits, the capacity and the page size of a memory from its row, column, bank and width.
- Compute row-hit, row-miss and row-conflict latency and peak bandwidth from DDR4 timing parameters, and see why peak bandwidth is rarely achieved.
- Read a memory block diagram and a read or write timing diagram.

## Core ideas

### A taxonomy of memory

Every technology answers the same question: how do you keep a bit stable, and how do you get it in and out? The answers differ in volatility (does it keep data without power), speed, density (bits per unit area) and cost.

| Kind | How a bit is held | Volatile | Access | Typical home |
|---|---|---|---|---|
| Register (flip-flop) | Feedback loop of gates (a master-slave design uses many more transistors per bit than an SRAM cell) | Yes | Every bit is available all the time, no addressing needed | Pipeline registers, state, a few dozen to thousands of words |
| Register file | An array of flip-flops or latches plus read multiplexers | Yes | Small address, several ports | CPU and accelerator registers |
| SRAM | Two cross-coupled inverters, 6 transistors per bit | Yes, but no refresh | Row and column addressing | Caches, on-chip buffers |
| DRAM | Charge on a capacitor, 1 transistor and 1 capacitor per bit | Yes, and must be refreshed | Row then column, in bursts | Main memory, HBM, GDDR |
| ROM, mask ROM | Presence or absence of a transistor, fixed at manufacture | No | Like SRAM, read only | Boot code, fixed tables |
| NOR flash | Charge trapped on a floating gate, cells wired in parallel | No | Random reads, erased by block | Firmware stored on a chip |
| NAND flash | Same cell, wired in series chains | No | Read and written by page, erased by block | SSDs, memory cards |

The transistor counts are the heart of the density story. A flip-flop built from gates is the largest per bit and needs no special circuitry; an SRAM cell is smaller but needs sense amplifiers; a DRAM cell is smaller still. The Wikipedia DRAM article says the typical area of modern DRAM cells is 6 to 8 F², where F is the process's smallest feature size. It states that DRAM needs "only one transistor and a capacitor per bit, compared to four or six transistors in SRAM", which gives very high densities and a lower cost per bit, at the price of refresh circuitry. No single cell-area figure for SRAM is given here, because it depends on the process and the design.

### Words, addresses and arrays

A memory is a table of **words**, each **width** bits wide, with a **depth** of N words. To pick one you supply an **address** of ⌈log₂ N⌉ bits. A 1024 × 32 memory has 10 address bits (2<sup>10</sup> = 1024) and holds 1024 × 32 / 8 = 4096 bytes.

The physical memory is not a long thin column. Cells are tiled in a grid. Each row shares a **word line**, a wire that turns on every cell in the row, and each column shares a pair of **bit lines**, the wires that carry data to and from the cells. Part of the address goes to a **row decoder**, which raises exactly one word line. The rest goes to a **column multiplexer**, which picks which columns' bit lines reach the output. This is the structure in the lecture notes from Michigan State: m address bits are split into x row bits and y column bits, x + y = m. A square-ish grid is preferred, because it keeps both word lines and bit lines short, and wire length sets delay and capacitance.

```figure
id: memory-array-structure
kind: diagram
what: A grid of small boxes (cells), 4 rows by 4 columns. A row decoder on the left takes address bits A3 A2 and raises one of four horizontal word lines WL0 to WL3 (WL2 highlighted). Vertical bit lines run down each column to a row of sense amplifiers and a 4:1 column multiplexer at the bottom, selected by address bits A1 A0, whose output is one data bit. Labels show the 4 address bits split into 2 row bits and 2 column bits, and a note "16 words x 1 bit".
teaches: How an address is split into row and column, and which wires are shared along rows and along columns.
```

### Registers and register files

The cheapest way to store a bit is the flip-flop you already know: it needs no special circuit, it is read by simply looking at its output, and it can be read and written every cycle. The cost is area. A **register file** stores several words as an array of flip-flops (or latches) with a write decoder and a read multiplexer per read port. Take a 32-word, 32-bit file with two read ports. It has 32 × 32 = 1024 storage bits. Each read port needs a 32:1 multiplexer for each of the 32 bit positions, and a 32:1 multiplexer is 31 two-input multiplexers in a tree. That is 31 × 32 × 2 = 1984 two-input multiplexers in the read ports, on top of the storage. The Michigan State notes list register files among the uses of multi-port SRAM, and note that each added port adds word lines and bit lines, so the layout grows with the number of ports. Large memories therefore use SRAM or DRAM arrays, and registers are reserved for the small, fast, many-ported storage.

### The 6T SRAM cell

An **SRAM** (static random-access memory) cell holds a bit in two cross-coupled inverters: four transistors, two PMOS pull-ups and two NMOS pull-downs. Two more NMOS **access transistors** connect the two storage nodes to a pair of bit lines (BL and its complement) and are switched by the word line. That is six transistors, the "6T cell". One storage node is high and the other low, and the loop holds that state for as long as power is applied, with no refresh. That is why it is called static.

```figure
id: sram-6t-cell
kind: schematic
what: The 6T SRAM cell. Two CMOS inverters (PMOS above, NMOS below) cross-coupled: the output node Q of inverter 1 feeds the input of inverter 2, and the output node QB of inverter 2 feeds the input of inverter 1. Two NMOS access transistors connect Q to bit line BL and QB to bit line BLB, with both gates tied to the word line WL. VDD at the top and ground at the bottom. The six transistors are numbered, and the pull-up, pull-down and access roles labelled.
teaches: How six transistors form a bistable latch with two access gates, and which transistors are which.
```

The cell has three modes, as in the lecture notes:

- **Hold**: WL = 0, the access transistors are off, and the latch keeps its state.
- **Read**: both bit lines are precharged to VDD and left floating. Then WL goes high. On the side that stores 0, the NMOS pull-down sinks current from its bit line through the access transistor, so that bit line falls slowly while the other stays high. A **sense amplifier**, a differential amplifier, compares the two bit lines and amplifies the small difference to a full 0 or 1, before either bit line has swung all the way. The bit lines connect to many cells and have large capacitance, so waiting for a full swing would be slow.
- **Write**: the write drivers force one bit line to VDD and the other to ground, hard, and raise WL. The driven bit line overpowers the cell's own pull-up through the access transistor and flips the latch.

The transistor sizing is a compromise, and it is the central design problem of the cell. During a read, the node storing 0 is pulled up through the access transistor against the pull-down NMOS, a small voltage divider. If that node rises past the trip point of the other inverter, the read flips the cell, a **read disturb**, so the pull-down must be stronger than the access transistor. During a write, the access transistor must pull the node storing 1 down against the pull-up PMOS, so the access transistor must be stronger than the pull-up. The ordering is pull-down > access > pull-up in strength, and making access transistors wider to help writes or read speed eats into read stability. Real designs add margins, extra transistors for separate read and write ports, or assist circuits, and these details change with every process generation.

### The 1T1C DRAM cell

A **DRAM** (dynamic random-access memory) cell is one access NMOS and one capacitor, the "1T1C cell". A bit is the charge on the capacitor: Q = C × V (from the capacitors chapter). To write, turn on the word line and drive the bit line high or low; the capacitor charges or discharges. To hold, turn the word line off and the charge stays.

It does not stay forever. Leakage currents drain the capacitor, so a 1 decays towards a 0. The notes give an illustrative figure: with a leakage of 1 nA, a capacitance of 50 fF and a tolerable droop of 1 V, the hold time is C × ΔV / I = 50 fF × 1 V / 1 nA = 50 µs. Real DRAM cells are made to hold their data for much longer than that, but the point stands: the data must be periodically read and rewritten. That is **refresh**. The standard figure is in the Micron DDR4 datasheet (JEDEC JESD79-4): 8,192 refresh commands within 64 ms at case temperatures up to 85 °C, which gives an average refresh interval tREFI of 64 ms / 8192 = 7.8125 µs. Above 85 °C and up to 95 °C the requirement is 8,192 refreshes within 32 ms, so tREFI is 3.90625 µs.

Reading is **destructive**. When the word line goes high, the cell's charge is shared with the bit line, which has a much larger capacitance. Charge conservation gives a final voltage V<sub>f</sub> = C<sub>s</sub> V<sub>s</sub> / (C<sub>s</sub> + C<sub>bit</sub>), always less than V<sub>s</sub>. DRAM bit lines are precharged to the midpoint, so the signal the sense amplifier sees is the departure from the midpoint, scaled by C<sub>s</sub> / (C<sub>s</sub> + C<sub>bit</sub>). With *assumed* round numbers, C<sub>s</sub> = 30 fF, C<sub>bit</sub> = 300 fF and a cell at 0.5 V above the midpoint, the bit line moves by 0.5 V × 30 / 330 = 45 mV. That is a small signal, so every column needs a sensitive sense amplifier, and the amplifier's output is driven back onto the bit line, which also rewrites the cell. The Wikipedia article gives the same picture: the sense amplifiers amplify the small difference, and current flows back through the bit lines to recharge the cells, so a read also refreshes the row.

```figure
id: dram-cell-read
kind: diagram
what: Three panels left to right for one DRAM column. Panel 1, precharge: a bit line (capacitance Cbit) at VDD/2, a cell with an NMOS access transistor and a storage capacitor Cs holding a 1 (above VDD/2), word line low. Panel 2, charge sharing: word line high, the bit line moves up by a small amount labelled "tens of mV" (with the 45 mV example for Cs = 30 fF, Cbit = 300 fF). Panel 3, sense and restore: the sense amplifier pushes the bit line to full VDD, rewriting the cell. A small voltage-versus-time plot of the bit line runs underneath all three.
teaches: Why a DRAM read produces only a tiny signal, why it needs a sense amplifier, and how the read restores the cell.
```

The two cells compared: SRAM is fast, needs no refresh, and uses more area per bit. DRAM is small and cheap per bit, but needs a sense amplifier per column, refresh, and a more complicated interface. The Michigan State notes say it in two lines: DRAM is smaller and less expensive per bit, SRAM is faster, and DRAM needs more peripheral circuitry.

### ROM and flash

A **ROM** stores a bit in the presence or absence of a transistor. In the notes' pseudo-NMOS ROM, a row is selected by the address decoder and each output line is pulled low by an NMOS wherever the data is 0, and held high by a PMOS pull-up where the data is 1. Mask ROM is fixed when the chip is made. Variants can be programmed with special tools (PROM), erased by UV light (EPROM) or erased electrically (EEPROM).

Flash uses a transistor with a second, floating gate surrounded by oxide. Charge placed on the floating gate is trapped, and it changes the transistor's threshold voltage, which is how the bit is read. Wikipedia's account of the asymmetry is worth remembering: erasing sets all bits in a block to 1, and programming can only clear bits to 0, so changing a 0 back to 1 means erasing the whole block. **NOR flash** wires the cells in parallel, has random access suited to executing code in place, and is programmed byte or word at a time but erased by block. **NAND flash** chains the cells in series, uses less area per cell and so has a lower cost per bit, and reads and programs in pages but erases in blocks. Flash wears out: it endures a limited number of erase cycles, which Wikipedia quotes for NOR as typically 10,000 to 100,000. That makes it storage, not working memory.

### DRAM organisation and a worked access

Real DRAM adds a few layers to the grid. The array is split into **banks**, each with its own row of sense amplifiers, so one bank can be opened while another is being read. DDR4 groups banks, 16 internal banks in 4 groups for the x4 and x8 parts, according to the Micron datasheet. Access is in three steps:

1. **ACTIVATE** (open a row): a row address raises a word line and the sense amplifiers latch the whole row, a whole **page**. This takes tRCD before a read or write can follow.
2. **READ or WRITE** (column access): a column address picks data out of the open row, delivered after the CAS latency, here tAA, and as a burst.
3. **PRECHARGE**: close the row and restore the bit lines to the midpoint, taking tRP, before a different row in that bank can be activated.

The sense amplifiers therefore act as a one-row cache. A read to the already-open row is a **row hit**. A read to a bank with no open row is a **row miss** (activate, then read). A read to a bank with a different row open is a **row conflict** (precharge, activate, then read).

**Capacity from the addressing.** The Micron 16 Gb part in the x8 configuration is listed as 2048 Meg × 8, with 4 bank groups of 4 banks, a 17-bit row address (128K rows) and a 10-bit column address (1K columns). The bits are 16 banks × 2<sup>17</sup> rows × 2<sup>10</sup> columns × 8 bits = 2<sup>4</sup> × 2<sup>17</sup> × 2<sup>10</sup> × 2<sup>3</sup> = 2<sup>34</sup> bits, which is 16 Gb (2 GiB). The datasheet gives the page size as 2<sup>COLBITS</sup> × ORG / 8 = 1024 × 8 / 8 = 1 KB per bank for the x8 part.

**Timing from the datasheet.** For the DDR4-3200 speed grade the datasheet lists a clock period of 0.625 ns (a 1600 MHz clock, two transfers per clock, so 3200 MT/s), and CL-nRCD-nRP = 22-22-22. The key analog timings are tAA = tRCD = tRP = 13.75 ns, tRAS ≥ 32 ns, and tRC = tRAS + tRP. Check: 22 × 0.625 ns = 13.75 ns. The three access cases follow:

| Case | Commands before data | Latency to first data |
|---|---|---|
| Row hit | READ | tAA = 13.75 ns |
| Row miss (bank idle) | ACTIVATE, READ | tRCD + tAA = 27.5 ns |
| Row conflict | PRECHARGE, ACTIVATE, READ | tRP + tRCD + tAA = 41.25 ns |

(Latency here is from the command to first data at the DRAM pins. It leaves out the memory controller, the bus to the chip and the cache lookups, which all add to what software sees.)

**Bandwidth is not latency.** Data comes in bursts of 8 transfers (burst length 8, from the 8n-bit prefetch architecture the datasheet lists). Eight transfers at 3200 MT/s take 8 / 3200 MT/s = 2.5 ns. A 64-bit channel made of eight x8 chips moves 8 bytes per transfer, so a burst is 64 bytes, a typical cache line, and the peak is 3200 MT/s × 8 B = 25.6 GB/s. That peak is reached only if the bursts are back-to-back, and that means almost always hitting open rows in different banks. Now take the worst case for one bank: random rows, every access a conflict. A new row can be activated only tRC = 32 ns + 13.75 ns = 45.75 ns after the last activation, so a single bank delivers 64 B / 45.75 ns = 1.40 GB/s, about 5.5 % of the peak. Controllers recover bandwidth by spreading accesses over banks and by keeping rows open, which is why access patterns that sweep a row sequentially run so much faster than random ones. (Other limits, such as the four-activate window, also apply and are not covered here.)

**Refresh costs time.** A refresh command makes the device unavailable: the datasheet figure shows "DRAM must be idle" around each one. For an 8 Gb or 16 Gb part, tRFC1 is 350 ns. One refresh every 7.8125 µs therefore occupies 350 / 7812.5 = 4.48 % of the time at normal temperature, and 350 / 3906.25 = 8.96 % when the interval halves above 85 °C.

```figure
id: ddr4-access-timeline
kind: timing
what: A command timeline in clock cycles for DDR4-3200 (tCK = 0.625 ns) for a row conflict followed by a burst. Top row: commands PRE at clock 0, ACT at clock 22 (after tRP = 22 clocks, 13.75 ns), READ at clock 44 (after tRCD = 22 clocks), and below it the DQ data bus idle until clock 66 (after CL = 22 clocks), when a burst of 8 transfers occupies 4 clocks (2.5 ns). Brackets label tRP, tRCD, tAA and the total 41.25 ns from PRE to first data. A second, lower copy of the same axis shows a row hit: READ at clock 0 and data at clock 22.
teaches: How tRP, tRCD and CL add up for each access case and how short the data burst is compared with the setup before it.
```

### Why on-chip SRAM is valuable for AI

Moving a bit off-chip costs far more energy than moving it a few millimetres, as the Horowitz table above shows. A 32-bit floating-point multiply in the same table is about 3.7 pJ, so a DRAM access of 1.3 to 2.6 nJ costs about 350 to 700 multiplies' worth of energy (1300 / 3.7 and 2600 / 3.7). An accelerator that keeps a working set in SRAM and reuses it pays the DRAM cost once. The TPU paper is an example: its 28 MiB of on-chip memory is software-managed, meaning explicitly addressed by the program and not a hardware cache, and the 24 MiB Unified Buffer holds intermediate results so activations stay on-chip. Reading all 28 MiB from the 34 GB/s DRAM would take 28 × 1,048,576 B / 34 × 10<sup>9</sup> B/s ≈ 0.86 ms, during which a 700 MHz matrix unit could have done about 600 000 cycles of work. The later chapters on caches, roofline analysis and memory systems use these numbers.

SRAM blocks in a chip are not drawn by hand. They are produced by a **memory compiler**, which takes a requested width, depth and number of ports and generates the layout, netlist and timing and power models of a block of that size. OpenRAM is an open-source SRAM compiler, described as a Python framework that creates the layout, netlists, timing and power models. The commercial equivalents come from the foundry or IP vendors. The synthesis and physical-design chapters treat these blocks as macros.

## How to read a memory block diagram and timing diagram

**Block diagrams.** Look for the address inputs (often written A[m-1:0]), the data bus (D or DQ, possibly bidirectional), and the control pins. By convention, a bar over a name, or a trailing `#`, `_n` or `n`, means active low. A typical asynchronous SRAM has chip enable (CE), write enable (WE) and output enable (OE); the Michigan State notes use WE = 1 for read and WE = 0 for write, and an active-low block enable. Inside, find the row decoder, the cell array, and the column circuits (precharge, multiplexer, sense amplifiers, write drivers). The path from address to data tells you the access time.

**Timing diagrams.** Time runs left to right. Each signal is a row. Buses are drawn as two crossing lines, a "bus valid" band with the value written inside. Read the labelled intervals: for an SRAM read, the **access time** is from a stable address to valid data; for a write, there are setup and hold times around the write strobe. In a synchronous DRAM diagram such as the DDR4 datasheet's, the commands (ACT, READ, PRE) sit in one row against the clock, and the intervals between them are labelled with the parameters tRCD, tRP and CL.

**Worked read-through.** Take the DDR4-3200 timeline in the figure above. At clock 0 the controller issues ACT. The earliest READ is tRCD = 22 clocks later, at clock 22. The first data appears CL = 22 clocks after the READ, at clock 44, which is 44 × 0.625 ns = 27.5 ns after the ACT, matching the row-miss figure in the table. The eight data beats fill 4 clocks (clocks 44 to 48) because two bits are transferred per clock. If a different row had been open, PRE would have been issued first and tRP (22 clocks) added in front, giving 66 clocks = 41.25 ns.

## Common mistakes

- **Treating "RAM" as meaning one thing.** SRAM and DRAM differ in cell, speed, density, refresh, interface and where they live. "Memory" figures in a spec need the type.
- **Believing DRAM latency equals CL.** CL is the best case. A row miss costs tRCD more, and a row conflict tRP + tRCD more.
- **Quoting peak bandwidth as achieved bandwidth.** 25.6 GB/s needs back-to-back bursts to open rows. A pattern that leaves every access a row conflict in one bank gets about 1.4 GB/s from the same chip.
- **Assuming a DRAM read leaves the cell alone.** It is destructive, and the restore is part of the access time.
- **Forgetting refresh.** It costs a few percent of time at normal temperature and more when hot.
- **Calling SRAM "non-volatile" because it needs no refresh.** It loses data without power. Static means no refresh, not no power.
- **Using flash as working memory.** Writes are by page, erases by block, and endurance is finite.
- **Mixing units.** Gb (gigabits) and GB (gigabytes) differ by a factor of 8. The 16 Gb part is 2 GiB.
- **Using the Horowitz numbers as current ones.** They are 45 nm figures from 2014. Use them for the ratios between levels, and fetch current numbers for any real chip.

## Check yourself

<details><summary>1. A scratchpad SRAM has 4096 words of 64 bits. How many address bits does it need, and how many bytes does it hold? If it is organised with 7 column address bits, how many rows does it have?</summary>

4096 = 2<sup>12</sup>, so 12 address bits. It holds 4096 × 64 / 8 = 32 768 bytes (32 KiB). If 7 bits select the column, the other 12 − 7 = 5 bits select the row, which is 2<sup>5</sup> = 32 rows, each holding 2<sup>7</sup> = 128 words. That is a grid of 32 word lines by 128 × 64 bit-line pairs, which is a rather wide, short array, so a designer would more likely choose fewer column bits.
</details>

<details><summary>2. In the DDR4-3200 example, how long does a row conflict take compared with a row hit, and how many times longer is it?</summary>

A row hit is tAA = 13.75 ns. A row conflict is tRP + tRCD + tAA = 13.75 × 3 = 41.25 ns. That is 41.25 / 13.75 = 3 times as long (command to first data, at the DRAM pins only).
</details>

<details><summary>3. Why does DRAM need a sense amplifier on every column but a 6T SRAM cell can drive its bit line itself, at least partly?</summary>

A DRAM cell is a tiny capacitor that shares its charge with a bit line of much larger capacitance, so it moves the bit line by only tens of millivolts (45 mV in the assumed example), and the sense amplifier must amplify that and also restore the cell. An SRAM cell has transistors that actively pull the bit line, which gives a signal that grows steadily. It still uses a sense amplifier, so the bit line need not swing fully, but its signal is not a one-time charge share from a capacitor and the cell is not destroyed by the read.
</details>

<details><summary>4. A DDR4 device meets its refresh requirement with 8192 refreshes per 64 ms, and each takes tRFC = 350 ns. If a hot chip has to refresh twice as often, what fraction of time is it unavailable?</summary>

The normal interval is 64 ms / 8192 = 7.8125 µs, so the unavailable fraction is 350 ns / 7812.5 ns = 4.48 %. At twice the rate the interval is 3.90625 µs, and the fraction is 350 / 3906.25 = 8.96 %.
</details>

<details><summary>5. An accelerator needs to read 16 MiB of weights from a DRAM system with a 25.6 GB/s peak. Find the best-case time. Then find the time if the access pattern is random and each 64-byte access is a row conflict in a single bank.</summary>

16 MiB = 16 × 1,048,576 = 16,777,216 bytes. At 25.6 × 10<sup>9</sup> B/s the best-case time is 16,777,216 / 25.6 × 10<sup>9</sup> = 0.655 ms. In the one-bank random case the rate is 64 B per 45.75 ns = 1.40 GB/s, and the time is 16,777,216 / 1.399 × 10<sup>9</sup> = 12.0 ms, about 18 times longer. Real controllers spread accesses over banks, so the real figure falls in between.
</details>

<details><summary>6. A 6T SRAM designer widens the access transistors to make writes easier. What gets worse, and why?</summary>

Read stability. During a read the access transistor fights the pull-down transistor on the side storing 0, and the node voltage is set by the ratio of their strengths. A stronger access transistor lifts that node higher, closer to the trip point of the other inverter, so a read is more likely to flip the cell (read disturb).
</details>

## Go deeper

**Try it.** Read a real memory datasheet end to end. The Micron DDR4 datasheet used here is public: find the speed-bin table, the addressing table and the refresh table, and redo the calculations in this chapter for a different speed grade. For SRAM, look at any asynchronous SRAM datasheet and find the access time and the write-cycle setup and hold times. If you want to see a memory compiler, the OpenRAM project is open source.

**Read.** The Michigan State lecture notes (Ch13) in the sources are a compact introduction to cells and arrays. For the energy argument, read Horowitz's 2014 ISSCC paper (a few pages) and the TPU paper's discussion of why a large software-managed buffer is used. For a textbook treatment of memory circuits, Weste and Harris, *CMOS VLSI Design*, covers memory arrays (SRAM, DRAM and ROM), and Jacob, Ng and Wang, *Memory Systems: Cache, DRAM, Disk*, covers DRAM operation and controllers in depth.

**Where this goes next.** The Verilog chapters show how a small register file and a memory are described in code. The caches chapter builds on SRAM and DRAM timing to explain the memory hierarchy. The AI memory-systems chapter extends the DRAM model to DDR, LPDDR, GDDR and HBM.
