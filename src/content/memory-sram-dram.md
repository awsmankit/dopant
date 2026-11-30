---
title: "Memory cells: registers, SRAM, DRAM and ROM"
summary: How chips store bits, from the six-transistor SRAM cell to the one-transistor DRAM cell that leaks and must be refreshed, how an address picks a row and a column, and what ROM, flash and DDR4 timing numbers mean.
level: intermediate
minutes: 20
format: lessons
prerequisites: [latches-flip-flops, cmos-logic-gates]
needs:
  - a MOSFET is a switch its gate turns on | transistors-bjt-mosfet
  - a capacitor stores charge, Q = C × V | capacitors-rc-timing
  - bits and binary numbers | programming-from-zero
  - an inverter outputs the opposite of its input | cmos-logic-gates
  - a loop of gates can hold a bit | latches-flip-flops
reviewed: 2026-11-29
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

An AI model is mostly stored numbers. Where they live sets an AI chip's speed and energy as much as its multipliers do: one trip to off-chip memory costs over a hundred times the energy of a small on-chip read. That is why accelerators fill so much of their silicon with on-chip memory.

## What you will be able to do

- Say which memories forget without power, and which need refresh.
- Split an address into a row and a column, and find the cell it picks.
- Explain how SRAM holds a bit, and how DRAM stores, loses and rewrites one.

## Memory comes in kinds

**Memory** is any circuit that stores bits. Registers, **SRAM** (static random-access memory) and **DRAM** (dynamic random-access memory) are **volatile**: they lose their bits when the power goes. **ROM** (read-only memory) and **flash** keep them, but flash can only erase a whole block at a time.

```figure
id: memory-power-off
kind: interactive
what: Five cards, register, SRAM, DRAM, ROM and flash, each with a row of eight stored bits, how a bit is held, what one bit costs, whether it keeps data without power and whether it needs refresh. A power switch drawn above the cards cuts the power; the bits of the three volatile memories turn into question marks, while ROM and flash keep theirs. Clicking a bit writes it: RAM bits flip, ROM refuses, and flash turns a 1 into 0 but needs a whole-block erase to get a 1 back.
teaches: Volatile memories lose everything without power; ROM and flash keep it, and flash is erased by block, not by bit.
```

<details class="more"><summary>More detail: the whole family, ROM and flash</summary>

| Kind | How a bit is held | Volatile | Access | Typical home |
|---|---|---|---|---|
| Register (flip-flop) | Feedback loop of gates (a master-slave design uses many more transistors per bit than an SRAM cell) | Yes | Every bit is available all the time, no addressing needed | Pipeline registers, state, a few dozen to thousands of words |
| Register file | An array of flip-flops or latches plus read multiplexers | Yes | Small address, several ports | CPU and accelerator registers |
| SRAM | Two cross-coupled inverters, 6 transistors per bit | Yes, but no refresh | Row and column addressing | Caches, on-chip buffers |
| DRAM | Charge on a capacitor, 1 transistor and 1 capacitor per bit | Yes, and must be refreshed | Row then column, in bursts | Main memory, HBM, GDDR |
| ROM, mask ROM | Presence or absence of a transistor, fixed at manufacture | No | Like SRAM, read only | Boot code, fixed tables |
| NOR flash | Charge trapped on a floating gate, cells wired in parallel | No | Random reads, erased by block | Firmware stored on a chip |
| NAND flash | Same cell, wired in series chains | No | Read and written by page, erased by block | SSDs, memory cards |

The transistor counts are the heart of the density story (density is bits per unit area). A flip-flop built from gates is the largest per bit; an SRAM cell is smaller but needs sense amplifiers; a DRAM cell is smaller still. The Wikipedia DRAM article gives the typical area of modern DRAM cells as 6 to 8 F², where F is the process's smallest feature size, and says DRAM needs "only one transistor and a capacitor per bit, compared to four or six transistors in SRAM", which gives very high densities and a lower cost per bit, at the price of refresh circuitry. No single cell-area figure for SRAM is given here, because it depends on the process and the design.

**ROM.** A ROM stores a bit in the presence or absence of a transistor. In the Michigan State notes' pseudo-NMOS ROM, the address decoder selects a row, and each output line is pulled low by an NMOS wherever the data is 0 and held high by a PMOS pull-up where it is 1. Mask ROM is fixed when the chip is made. Variants can be programmed with special tools (PROM), erased by UV light (EPROM) or erased electrically (EEPROM).

**Flash.** Flash uses a transistor with a second, **floating gate** surrounded by oxide. Charge placed on the floating gate is trapped, and it changes the transistor's threshold voltage, which is how the bit is read. Erasing sets all bits in a block to 1, and programming can only clear bits to 0, so changing a 0 back to 1 means erasing the whole block. **NOR flash** wires the cells in parallel, has random access suited to running code in place, and is programmed a byte or word at a time but erased by block. **NAND flash** chains the cells in series, uses less area per cell and so costs less per bit, and reads and programs in pages but erases in blocks. Flash wears out: Wikipedia quotes NOR endurance as typically 10,000 to 100,000 erase cycles. That makes it storage, not working memory.

</details>

## An address picks a row and a column

Cells sit in a grid. The **address**, the number that picks one stored word, splits in two: its high bits choose a row, its low bits a column. A **row decoder** turns on that row's **word line**; a **column multiplexer** picks one column's **bit line**.

```figure
id: memory-array-structure
kind: interactive
what: A 4 × 4 grid of one-bit cells. Four clickable address bits sit above it, A3 A2 bracketed as the row part and A1 A0 as the column part. A row decoder on the left raises one of the word lines WL0 to WL3; bit lines run down each column to a 4-to-1 column multiplexer at the bottom, which passes one column to the data output. The chosen row, column and cell are highlighted; clicking any cell sets the address to it. Labels read "16 words × 1 bit".
teaches: An address is split into a row part and a column part; the word line is shared along a row and the bit line down a column.
```

<details class="more"><summary>More detail: address bits, capacity, register files and block diagrams</summary>

A memory is a table of **words**, each **width** bits wide, with a **depth** of N words. To pick one you need an address of ⌈log₂ N⌉ bits. A 1024 × 32 memory has 10 address bits (2<sup>10</sup> = 1024) and holds 1024 × 32 / 8 = 4096 bytes.

In the Michigan State notes, m address bits are split into x row bits and y column bits, x + y = m. A square-ish grid is preferred, because it keeps both word lines and bit lines short, and wire length sets delay and capacitance.

**Register files.** A **register file** stores several words as an array of flip-flops (or latches) with a write decoder and a read multiplexer per read port. A 32-word, 32-bit file with two read ports has 32 × 32 = 1024 storage bits. Each read port needs a 32:1 multiplexer for each of the 32 bit positions, and a 32:1 multiplexer is 31 two-input multiplexers in a tree: 31 × 32 × 2 = 1984 two-input multiplexers on top of the storage. The notes list register files among the uses of multi-port SRAM, and note that each added port adds word lines and bit lines. Large memories therefore use SRAM or DRAM arrays, and registers are kept for small, fast, many-ported storage.

**Reading a block diagram.** Look for the address inputs (often A[m-1:0]), the data bus (D or DQ, possibly two-way), and the control pins. A bar over a name, or a trailing `#`, `_n` or `n`, means active low. A typical asynchronous SRAM has chip enable (CE), write enable (WE) and output enable (OE); the Michigan State notes use WE = 1 for read and WE = 0 for write. Inside, find the row decoder, the cell array and the column circuits (precharge, multiplexer, sense amplifiers, write drivers). The path from address to data sets the access time.

</details>

## SRAM: two inverters hold each other

An SRAM cell is two inverters in a loop, each feeding the other, so the bit stays as long as power is on. Two **access transistors** link the loop to a pair of bit lines when the word line is on. That makes six transistors.

```figure
id: sram-6t-cell
kind: interactive
what: The 6T SRAM cell at transistor level. Two CMOS inverters, each a PMOS pull-up over an NMOS pull-down; the output Q of the left inverter feeds the gates of the right one, and its output Q-bar feeds the left one. Two NMOS access transistors join Q to bit line BL and Q-bar to bit line BL-bar, with both gates on the word line WL. Wires are coloured by their logic level and conducting transistors are tinted. The learner clicks the word line, the write driver at the bottom (read, write 1, write 0) and the VDD supply, and sees the stored bit flip, hold, be read, or be lost when the power goes.
teaches: Six transistors form a loop that holds a bit while powered; the word line opens it to the bit lines for a read or a write.
```

<details class="more"><summary>More detail: read, write, sizing, and why AI chips are full of SRAM</summary>

The cell has three modes, as in the lecture notes:

- **Hold**: WL = 0, the access transistors are off, and the latch keeps its state.
- **Read**: both bit lines are precharged to VDD and left floating. Then WL goes high. On the side that stores 0, the NMOS pull-down sinks current from its bit line through the access transistor, so that bit line falls slowly while the other stays high. A **sense amplifier**, a differential amplifier, compares the two bit lines and amplifies the small difference to a full 0 or 1 before either bit line has swung all the way. The bit lines connect to many cells and have large capacitance, so waiting for a full swing would be slow.
- **Write**: the write drivers force one bit line to VDD and the other to ground and raise WL. The driven bit line overpowers the cell's own pull-up through the access transistor and flips the latch.

**Sizing is a compromise.** During a read, the node storing 0 is pulled up through the access transistor against the pull-down NMOS, a small voltage divider. If that node rises past the trip point of the other inverter, the read flips the cell, a **read disturb**, so the pull-down must be stronger than the access transistor. During a write, the access transistor must pull the node storing 1 down against the pull-up PMOS, so the access transistor must be stronger than the pull-up. The ordering is pull-down > access > pull-up in strength. Real designs add margins, extra transistors for separate read and write ports, or assist circuits.

**Why AI chips are full of SRAM.** Horowitz's ISSCC 2014 plenary gives rough energy costs at 45 nm and 0.9 V: a 64-bit access to an 8 KB cache costs about 10 pJ, a 1 MB access about 100 pJ, and an off-chip DRAM access 1.3 to 2.6 nJ, which is 130 to 260 times the 8 KB figure. A 32-bit floating-point multiply in the same table is about 3.7 pJ, so one DRAM access costs about 350 to 700 multiplies' worth of energy (1300 / 3.7 and 2600 / 3.7). The numbers are dated and process-specific, but the ordering has held. In the first Google TPU (Jouppi et al., 2017), the 24 MiB Unified Buffer is "almost a third of the die" and holds intermediate results so activations stay on-chip; its 28 MiB of on-chip memory is software-managed, explicitly addressed by the program and not a hardware cache. Reading all 28 MiB from its 34 GB/s DRAM would take 28 × 1,048,576 B / 34 × 10<sup>9</sup> B/s ≈ 0.86 ms, about 600,000 cycles of a 700 MHz matrix unit.

**Memory compilers.** SRAM blocks in a chip are not drawn by hand. A **memory compiler** takes a requested width, depth and number of ports and generates the layout, netlist and timing and power models of a block that size. OpenRAM is an open-source SRAM compiler; the commercial ones come from foundries and IP vendors.

</details>

## DRAM: a bit is charge that leaks away

A DRAM cell is one transistor and one capacitor. A 1 is charge on the capacitor, and that charge slowly leaks away. So every cell must be read and rewritten, **refreshed**, before it drops too far.

```figure
id: dram-leak-refresh
kind: interactive
what: A plot of how far a stored 1 has dropped (0 to 1.4 V) against time (0 to 200 µs), using the lecture-notes example of a 50 fF cell, 1 nA of leakage and 1 V of tolerable drop, so the 1 is lost after 50 µs. A dashed line at 1 V marks where the cell no longer reads as 1. A draggable marker on the time axis sets the refresh interval and the trace becomes a sawtooth that jumps back to full at each refresh; a second handle on the first ramp sets the leakage. If the interval is longer than the hold time, the trace crosses the line and is marked lost.
teaches: Leakage drains a DRAM cell at a steady rate, so refresh must come sooner than the hold time, and more leakage means refreshing more often.
```

<details class="more"><summary>More detail: hold time and the DDR4 refresh numbers</summary>

The cell is one access NMOS and one capacitor, the "1T1C cell". A bit is the charge on the capacitor, Q = C × V. To write, turn on the word line and drive the bit line high or low; the capacitor charges or discharges. To hold, turn the word line off.

Leakage drains the capacitor, mostly through the access transistor while it is off. The Michigan State notes estimate the **hold time** with a constant leakage current: t = C × ΔV / I. With 1 nA, 50 fF and a tolerable drop of 1 V, t = 50 fF × 1 V / 1 nA = 50 µs. Real DRAM cells are made to hold their data much longer than that, but the point stands.

The Micron DDR4 datasheet (JEDEC JESD79-4) requires 8,192 refresh commands within 64 ms at case temperatures up to 85 °C, an average interval tREFI of 64 ms / 8192 = 7.8125 µs. Between 85 °C and 95 °C it is 8,192 within 32 ms, so tREFI = 3.90625 µs. Each refresh makes the device unavailable for tRFC1 = 350 ns (8 Gb and 16 Gb parts), which is 350 / 7812.5 = 4.48 % of the time at normal temperature and 350 / 3906.25 = 8.96 % when hot.

</details>

## Reading DRAM drains the cell

The cell's capacitor is tiny next to its bit line. When the word line opens, the charge spreads out and the bit line moves only tens of millivolts. A **sense amplifier** turns that into a full 0 or 1, and writes it back, because the read used up the cell's charge.

```figure
id: dram-cell-read
kind: interactive
what: One DRAM column: a storage capacitor Cs behind an NMOS access transistor, a bit line Cbit = 300 fF precharged to the midpoint, and a sense amplifier at its foot. The learner clicks the capacitor to store 1 or 0, the word line to open the cell, and the sense amplifier to sense. Four steps, precharged, charge sharing, sense and restore, and closed, each show the cell and bit-line voltages from the midpoint (+0.5 V, then +45 mV for Cs = 30 fF, then back to +0.5 V). A strip below plots both voltages across the steps. A handle on the capacitor changes Cs from 10 to 60 fF.
teaches: A DRAM read gives only a tiny signal and drains the cell, so a sense amplifier must amplify it and write the bit back.
```

<details class="more"><summary>More detail: the charge-sharing sum, and SRAM against DRAM</summary>

When the word line goes high, the cell's charge is shared with the bit line, which has a much larger capacitance. Charge conservation gives a final voltage V<sub>f</sub> = C<sub>s</sub> V<sub>s</sub> / (C<sub>s</sub> + C<sub>bit</sub>), always less than V<sub>s</sub>. DRAM bit lines are precharged to the midpoint, so the signal is the cell's departure from the midpoint scaled by C<sub>s</sub> / (C<sub>s</sub> + C<sub>bit</sub>). With *assumed* round numbers, C<sub>s</sub> = 30 fF, C<sub>bit</sub> = 300 fF and a cell 0.5 V above the midpoint, the bit line moves by 0.5 V × 30 / 330 = 45 mV. Every column needs a sensitive sense amplifier, and its output is driven back onto the bit line, which also rewrites the cell. Wikipedia gives the same picture: current flows back through the bit lines to recharge the cells, so a read also refreshes the row.

**The two compared.** SRAM is fast, needs no refresh, and uses more area per bit. DRAM is small and cheap per bit, but needs a sense amplifier per column, refresh, and a more complicated interface. The Michigan State notes put it in two lines: DRAM is smaller and less expensive per bit, SRAM is faster, and DRAM needs more peripheral circuitry. An SRAM cell actively pulls its bit line with transistors, so its signal grows steadily and the read does not destroy the cell.

</details>

## DRAM opens a whole row first

A DRAM read first copies a whole row into the sense amplifiers. Reading the row that is already open is fastest. Opening a closed row takes twice as long, and closing a different row first takes three times as long.

```figure
id: ddr4-access-timeline
kind: timing
what: Above, one DRAM bank drawn as eight rows with a row buffer (the sense amplifiers) under it showing which row is open. Clicking a row reads from it. Below, a DDR4-3200 command timeline in clock cycles (tCK = 0.625 ns) for that read. A row hit is READ then data after CL = 22 clocks (13.75 ns). A row miss is ACT, READ 22 clocks later, data at 44 clocks (27.5 ns). A row conflict is PRE at clock 0, ACT at 22, READ at 44 and the 8-transfer burst at clocks 66 to 70, 41.25 ns to first data. Brackets label tRP, tRCD and CL. A button closes the open row.
teaches: How tRP, tRCD and CL add up for a row hit, miss and conflict, and how short the data burst is next to the setup before it.
```

<details class="more"><summary>More detail: banks, DDR4 numbers, bandwidth and timing diagrams</summary>

The array is split into **banks**, each with its own row of sense amplifiers, so one bank can be opened while another is read. DDR4 x4 and x8 parts have 16 banks in 4 groups (Micron datasheet). Access has three steps:

1. **ACTIVATE** (open a row): a row address raises a word line and the sense amplifiers latch the whole row, a **page**. This takes tRCD before a read or write can follow.
2. **READ or WRITE**: a column address picks data out of the open row, delivered after the CAS latency (tAA, CL clocks) as a burst.
3. **PRECHARGE**: close the row and restore the bit lines to the midpoint, taking tRP.

**Capacity.** The Micron 16 Gb x8 part has 16 banks, a 17-bit row address (128K rows) and a 10-bit column address (1K columns): 16 × 2<sup>17</sup> × 2<sup>10</sup> × 8 = 2<sup>34</sup> bits = 16 Gb (2 GiB). Page size = 2<sup>10</sup> × 8 / 8 = 1 KB per bank.

**Timing.** DDR4-3200: tCK = 0.625 ns (1600 MHz, two transfers per clock), CL-nRCD-nRP = 22-22-22, so tAA = tRCD = tRP = 22 × 0.625 = 13.75 ns; tRAS ≥ 32 ns and tRC = tRAS + tRP.

| Case | Commands before data | Latency to first data |
|---|---|---|
| Row hit | READ | tAA = 13.75 ns |
| Row miss (bank idle) | ACTIVATE, READ | tRCD + tAA = 27.5 ns |
| Row conflict | PRECHARGE, ACTIVATE, READ | tRP + tRCD + tAA = 41.25 ns |

These are from the command to first data at the DRAM pins; the controller, the bus and cache lookups add more.

**Bandwidth is not latency.** A burst is 8 transfers (8n prefetch): 8 / 3200 MT/s = 2.5 ns. A 64-bit channel of eight x8 chips moves 8 bytes per transfer, so a burst is 64 bytes and the peak is 3200 MT/s × 8 B = 25.6 GB/s, reached only with back-to-back bursts to open rows in different banks. Worst case for one bank, every access a conflict: a new row can open only tRC = 32 + 13.75 = 45.75 ns after the last, so one bank gives 64 B / 45.75 ns = 1.40 GB/s, about 5.5 % of the peak. Controllers spread accesses over banks and keep rows open, which is why sequential sweeps run so much faster than random access. (Other limits, such as the four-activate window, also apply.)

**Reading a timing diagram.** Time runs left to right and each signal is a row. Buses are drawn as two crossing lines with the value written inside. In a DDR4 diagram the commands (ACT, READ, PRE) sit in one row against the clock, and the gaps between them are labelled tRCD, tRP and CL. Worked read-through: ACT at clock 0; the earliest READ is tRCD = 22 clocks later; data appears CL = 22 clocks after that, at clock 44, which is 44 × 0.625 = 27.5 ns, the row-miss figure. The eight beats fill 4 clocks because two transfers happen per clock.

</details>

## Common mistakes

- **Calling SRAM non-volatile because it needs no refresh.** It still loses every bit when the power goes.
- **Thinking a DRAM read leaves the cell alone.** The read drains it; the sense amplifier writes it back.
- **Forgetting refresh.** A DRAM cell that is not refreshed in time turns its 1 into a 0.
- **Taking the open-row time as the DRAM time.** Opening a closed row, or closing a different row first, takes two or three times as long.
- **Treating flash like RAM.** A 0 goes back to 1 only by erasing a whole block.

## Check yourself

<details><summary>1. In the 4 × 4 array, the address is 0110. Which row and which column does it pick?</summary>

The high two bits, 01, are the row part: row 1, so word line WL1 turns on. The low two bits, 10, are the column part: column 2, so the column multiplexer passes column 2's bit line to the output.
</details>

<details><summary>2. A laptop loses power. Which keep their data: the SRAM cache, the DRAM main memory, the flash SSD?</summary>

Only the flash SSD. SRAM and DRAM are volatile: both lose every bit without power. Flash traps its charge and keeps it.
</details>

<details><summary>3. An SRAM cell's word line is off and nobody writes to it. Why does its bit stay put, and what makes it go?</summary>

The two inverters hold each other: each one's output drives the other's input, so the loop keeps itself in place as long as it has power. Removing the power loses the bit. It does not leak away like a DRAM cell, so it needs no refresh.
</details>

<details><summary>4. Why must a DRAM cell be written back after it is read?</summary>

Reading opens the cell onto a bit line with far more capacitance, so the cell's charge spreads out and the cell is left holding only a tiny voltage. The sense amplifier amplifies the small change to a full 0 or 1 and drives it back into the cell, restoring it.
</details>

<details><summary>5. A DRAM bank has row 3 open. Is reading row 3 or row 6 faster, and roughly by how much in the DDR4-3200 example?</summary>

Row 3 is a row hit: just READ, 13.75 ns to first data. Row 6 is a row conflict: close row 3 (PRE), open row 6 (ACT), then READ, 41.25 ns, three times as long.
</details>

<details><summary>Challenge (uses More detail): 6. A scratchpad SRAM has 4096 words of 64 bits. How many address bits does it need and how many bytes does it hold? With 7 column address bits, how many rows does it have?</summary>

4096 = 2<sup>12</sup>, so 12 address bits. It holds 4096 × 64 / 8 = 32,768 bytes (32 KiB). With 7 column bits, the other 12 − 7 = 5 bits select the row: 2<sup>5</sup> = 32 rows, each holding 2<sup>7</sup> = 128 words. That is a wide, short array, so a designer would more likely use fewer column bits.
</details>

<details><summary>Challenge (uses More detail): 7. A DDR4 device does 8192 refreshes per 64 ms, each taking 350 ns. What fraction of time is it busy refreshing, and what if a hot chip must refresh twice as often?</summary>

The interval is 64 ms / 8192 = 7.8125 µs, so the busy fraction is 350 / 7812.5 = 4.48 %. Twice as often halves the interval to 3.90625 µs, and the fraction doubles to 8.96 %.
</details>

<details><summary>Challenge (uses More detail): 8. A designer widens an SRAM cell's access transistors to make writes easier. What gets worse, and why?</summary>

Read stability. During a read the access transistor fights the pull-down on the side storing 0, and the node voltage is set by the ratio of their strengths. A stronger access transistor lifts that node closer to the other inverter's trip point, so a read is more likely to flip the cell (read disturb).
</details>

<details><summary>Challenge (uses More detail): 9. An accelerator reads 16 MiB of weights from DRAM with a 25.6 GB/s peak. Find the best-case time, and the time if every 64-byte access is a row conflict in one bank.</summary>

16 MiB = 16,777,216 bytes. At 25.6 × 10<sup>9</sup> B/s that is 0.655 ms. One bank with every access a conflict gives 64 B per 45.75 ns = 1.40 GB/s, so 16,777,216 / 1.399 × 10<sup>9</sup> = 12.0 ms, about 18 times longer. Real controllers spread accesses over banks, so the real figure falls between.
</details>

## Go deeper

**Try it.** Read the Micron DDR4 datasheet (in the sources): find the speed-bin, addressing and refresh tables and redo this chapter's sums for another speed grade. For SRAM, find the access time and write setup and hold times in any asynchronous SRAM datasheet. The OpenRAM project shows a memory compiler.

**Read.** The Michigan State notes (Ch13) are a compact introduction to cells and arrays. Horowitz's 2014 ISSCC paper and the TPU paper explain the energy argument. Weste and Harris, *CMOS VLSI Design*, covers memory arrays; Jacob, Ng and Wang, *Memory Systems: Cache, DRAM, Disk*, covers DRAM in depth.

**Next:** Verilog, where a register file and a memory are written as code.
