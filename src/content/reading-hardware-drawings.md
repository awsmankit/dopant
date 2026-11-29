---
title: A field guide to reading hardware drawings and documents
summary: One method for reading any hardware drawing, the marks that repeat across all of them, a map of the document types, and how to question a vendor's headline number.
level: foundation
minutes: 20
format: lessons
prerequisites: [microcontrollers-arduino, reading-schematics]
needs:
  - pins and registers on a microcontroller | microcontrollers-arduino
  - reading a schematic | reading-schematics
  - unit prefixes | numbers-for-electronics
  - bits, bytes, hex and 1 << n | programming-from-zero
  - what a peak TOPS figure is | big-picture
reviewed: 2026-11-29
sources:
  - In-Datacenter Performance Analysis of a Tensor Processing Unit (Jouppi et al., ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Understanding and Interpreting Standard-Logic Data Sheets (Texas Instruments application report SZZA036C) | https://www.ti.com/lit/an/szza036c/szza036c.pdf
  - ATmega48A/PA/88A/PA/168A/PA/328/P data sheet DS40002061B (Microchip, 2020) | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - NVIDIA H100 Tensor Core GPU product page (specifications table) | https://www.nvidia.com/en-us/data-center/h100/
  - Reference designator | https://en.wikipedia.org/wiki/Reference_designator
  - Active-low signalling conventions | https://en.wikipedia.org/wiki/Active_low
  - Electronic symbol (standards overview) | https://en.wikipedia.org/wiki/Electronic_symbol
  - The Gerber format (Ucamco) | https://www.ucamco.com/en/gerber
  - GDSII | https://en.wikipedia.org/wiki/GDSII
---

## Why this matters

Hardware lives in documents: datasheets, schematics, block diagrams, register maps and spec tables. If you cannot read them, you can only repeat what other people say about the hardware. This chapter is the field guide you come back to whenever a new kind of drawing appears.

## What you will be able to do

- Read a drawing you have never seen in four steps.
- Decode active-low names, buses, net names, part letters and units at a glance.
- Pick the right document for a question, and question a vendor's headline number.

## Read any drawing in four steps

Title and legend first, then inputs and outputs, then the main flow, then the exceptions. Most bugs, and most of the cleverness, live in step four.

```figure
id: reading-method-annotated
kind: interactive
what: A made-up accelerator block diagram with a title block and legend, a host interface on the left, a weight buffer and an activation buffer, a matrix unit, an accumulator, an activation unit and the output back to the host, plus a control block, RESET_n and CLK drawn as thin lines. Numbered circles 1 to 4 on the drawing light up, in turn, the title and legend, the input and output edges, the thick main data path, and the thin control, reset and clock lines.
teaches: The order in which to read a drawing, and what each step looks at.
```

<details class="more"><summary>More detail: the four steps, and the TPU read with them</summary>

1. **Title and legend first.** What does the drawing claim to show, and which version is it? A block diagram, a schematic and a floorplan can all have boxes and lines, and only the title tells you what a box means. Look for a legend, a revision, a date and any notes.
2. **Inputs and outputs.** Find where signals, data or power enter and leave. In most drawings these are on the edges: connectors, pins, pads, ports, the host interface.
3. **The main flow.** Follow the thick path from input to output, usually left to right (top to bottom for power and for the software stack). Name each stage as you pass it.
4. **The exceptions.** Control signals, resets, clocks, feedback loops, optional paths, test and debug connections.

Then check the numbers. Every label with a unit is a fact you can test against the rest of the page. If two numbers disagree, you have misread something or the drawing has an error.

**The first Google TPU, read the same way** (Jouppi et al., 2017). Instructions and data arrive from the host over a PCIe Gen3 x16 bus, and results go back the same way. A separate off-chip 8 GiB DRAM, "Weight Memory", holds the weights. Weights stream through the Weight FIFO into the matrix unit of 256 × 256 = 65,536 MACs; input activations come from the 24 MiB Unified Buffer. Results go to the 4 MiB Accumulators (4096 × 256 elements × 4 bytes = 4 MiB), then through the Activation unit back to the Unified Buffer. The exceptions are the instruction buffer, the DMA controller and the synchronisation; the paper says control is "just 2 %" of the die.

The paper's floorplan draws the same design as area: data buffers 37 % of the die, compute 30 %, I/O 10 %, control 2 %. A block diagram shows what connects to what; a floorplan shows how much area each block costs.

</details>

## A mark on the name means active low

An active-low pin does its job at 0 V. A bar over the name, a slash, an `n`, `_n`, `_B` or `#` says so. Check the polarity every time.

```figure
id: active-low-pin
kind: interactive
what: A switch SW1 ties the chip-select pin of a memory chip U2 to either 3V3 or ground (0 V); the wire is drawn orange at 3.3 V and blue at 0 V. The pin name inside the chip can be clicked to cycle through CS with a bar over it, /CS, nCS, CS_n, CS_B, CS# and plain CS. The chip shows "Selected, listens to the bus" or "Not selected, ignores the bus", and read-outs give the pin voltage, the polarity the name implies and the chip state.
teaches: Every active-low mark means the same thing, asserted at 0 V, and only a plain name is asserted at the supply voltage.
```

<details class="more"><summary>More detail: the marks, and why polarity matters</summary>

A signal is **active low** when it does its job at the low voltage, so "asserted" means low. Wikipedia lists the common marks: an overbar, a leading slash (`/CS`), a lower-case `n` prefix or suffix (`nRESET`, `RESET_n`), a `_B` or `_L` suffix, and a trailing `#` (`CS#`).

A chip-select input marked active low selects the chip when you pull it to 0 V, and leaves it deaf at the supply voltage. The ATmega328P datasheet, for example, says a low level on its reset pin for longer than the minimum pulse length generates a reset. Mistaking the polarity is one of the commonest wiring errors.

</details>

## Names connect, letters identify

On a schematic, two labels with the same name are connected, even with no wire between them. `D[7:0]` is eight wires drawn as one. An address bus of n wires (the wires that pick a memory location) can pick one of 2<sup>n</sup> locations. The letter in `R12` or `U3` says what kind of part it is.

```figure
id: schematic-labels
kind: interactive
what: A small made-up schematic: microcontroller U1 and memory U2 joined by a thick bus D[7:0] with a slash and "8", a tap D[3] down to test point TP1, a WE_n net label at each chip with no wire between them, a pull-up R1 from WE_n to 3V3, a decoupling capacitor C1 between 3V3 and GND, and 3V3 and GND symbols at every part. Clicking a net label or power symbol lights up every label of that net; clicking the bus fans it out into eight wires D7 to D0; clicking a part decodes its designator letter.
teaches: Names carry connections (same name, same net; a bus is many named wires) and designator letters say what each part is.
```

<details class="more"><summary>More detail: buses, nets, designators and symbols</summary>

**Buses.** A **bus** is a group of related signals. `D[7:0]` means eight signals numbered 7 down to 0, with bit 7 usually the most significant. `A[11:0]` is a 12-bit address and can select 2<sup>12</sup> = 4096 locations. `D[3]` is one bit of the bus. In Verilog the same range syntax appears in declarations. Depending on the tool you will see `[7:0]`, `<7:0>` or `7..0`.

**Net names.** A **net** is a set of connected points, the same thing as a node. Names such as `VCC`, `3V3`, `GND`, `SCL`, `SDA` and `MISO` tell you the function. Auto-generated names such as `Net-(U1-Pad3)` tell you only that someone did not name it.

**Reference designators.** Every part gets a letter and a number. Wikipedia lists the common letters, with the caveat that practice does not always follow the standards (it names IEEE 315 and ASME Y14.44):

| Letter | Part | Letter | Part |
|---|---|---|---|
| R | Resistor | J | Connector (jack side) |
| C | Capacitor | P | Connector (plug side) |
| L | Inductor | SW or S | Switch or button |
| D | Diode, including LED | F | Fuse |
| Q | Transistor | TP | Test point |
| U | Integrated circuit | X or Y | Crystal or oscillator (varies by company) |

`C7` next to `U3` is probably its decoupling capacitor. Treat the letters as strong hints, and confirm from the symbol and the value.

**Signal flow and symbols.** By default inputs are on the left, outputs on the right, power at the top and ground at the bottom; many real drawings break this to save space. Symbols follow more than one standard: Wikipedia lists IEC 60617 as the current international standard and notes that IEEE 315 (ANSI Y32.2-1975) was inactivated without replacement in 2019. A resistor is a zig-zag in one style and a rectangle in the other.

</details>

## Read every letter of a unit

`m` and `M` are a billion times apart, `b` and `B` eight times, `MiB` and `MB` about 5 %. Read each letter before you compare two numbers.

```figure
id: unit-letters-compare
kind: interactive
what: A prefix ladder from p (10^-12) to T (10^12), then two sizes, A = 24 MiB and B = 25 MB, each written as clickable letters (prefix, binary i, and B for byte or b for bit). Two bars on one linear scale show each size in bytes, with the exact byte counts and how much larger one is. Clicking a small-prefix rung explains m against M.
teaches: Each letter of a unit changes the number: prefixes step by a thousand, a bit is an eighth of a byte, and binary prefixes are a few per cent larger than decimal ones.
```

<details class="more"><summary>More detail: the prefixes, bits and binary sizes</summary>

The prefixes are definitions: p = 10<sup>−12</sup>, n = 10<sup>−9</sup>, µ = 10<sup>−6</sup>, m = 10<sup>−3</sup>, k = 10<sup>3</sup>, M = 10<sup>6</sup>, G = 10<sup>9</sup>, T = 10<sup>12</sup>. 1 mV is a thousandth of a volt, and 1 MV is a million volts.

For data, lower-case `b` is a bit and upper-case `B` is a byte, so 8 Mb/s is 1 MB/s. A bandwidth in GB/s is bytes; a link in Gb/s is bits. Memory sizes are often binary: 1 MiB = 2<sup>20</sup> = 1,048,576 bytes, whereas 1 MB is 1,000,000 bytes. The TPU paper uses MiB, and its 28 MiB is 29.36 million bytes, 4.9 % more than 28 MB. When a document says "KB" or "GB" without saying which, check.

</details>

## Every document has a home

Each document is made at one stage of a chip's life and read at another. The datasheet is the one that crosses from the chip maker to the people who build with the chip.

```figure
id: document-map
kind: interactive
what: Nine numbered stages in order (requirements, architecture, RTL, synthesis, layout, fabrication, package, board, system), tinted as chip maker or chip user, each listing the documents it produces: block and microarchitecture diagrams at architecture, register map and waveforms at RTL, floorplan and GDS at layout, package drawing and pinout at package, schematic, PCB layout, Gerber and BOM at board, topology and power tree at system. A datasheet bar at the top crosses from maker to user, with the parts it carries listed below. Clicking a stage or document shows what it is, how to read it in ten seconds and which chapter teaches it.
teaches: Where each document comes from in the life of a chip, who produces it and who reads it.
```

<details class="more"><summary>More detail: every document, its ten-second read, and where it is taught</summary>

**System and architecture documents**

| Document | What it shows and who uses it | Ten-second read | Taught in |
|---|---|---|---|
| Block diagram | Major functions as boxes and the paths between them. Everyone, from marketing to design | Find the input and output boxes, follow the arrows, note which boxes are memory | This chapter; each part's chapters use one |
| Microarchitecture block diagram | The units, pipeline stages, buses (often with widths) and memories inside a processor or accelerator. Architects and RTL designers | Find the memory, the compute units and the bus between them, then read the widths | Modern CPUs: superscalar, out-of-order, branch prediction, SIMD; GPUs: thousands of threads, one instruction |
| Datapath diagram | The registers, multiplexers, ALU and control lines of a processor, as wires and buses | Find the program counter, follow an instruction through, note which control lines select each multiplexer | The datapath and the ALU |
| Memory map | Which address range holds RAM, ROM and each peripheral. Firmware and driver engineers | Read the base address and size of each region, and look for gaps | Virtual memory, interrupts, I/O and on-chip buses |
| Register map | The address, name and bit fields of every control and status register | Find the register by name, then the bit by position and its reset value | Virtual memory, interrupts, I/O and on-chip buses |
| Power tree | Source, converters, rails and the loads on each, with voltages and currents. Power and board engineers | Start at the input, follow each converter to its rail, add the loads and compare to the converter's rating | Power supplies, regulators and decoupling |
| Clock tree | The oscillator or PLL, the dividers and the blocks each clock feeds | Find the source and the frequency at each branch | Clocks and timing: setup, hold and the critical path |
| System topology diagram | Chips, nodes and links in a server or cluster, with bandwidths. Systems architects | Find the biggest unit (chip, board, rack), then the links between units and their speeds | Chip-to-chip links and scaling out |

**Circuit and datasheet documents**

| Document | What it shows and who uses it | Ten-second read | Taught in |
|---|---|---|---|
| Schematic | The electrical connections of a circuit, with parts, values and net names. Designers, debuggers, anyone repairing a board | Find power and ground, then inputs and outputs, then the main IC | Reading schematics |
| Datasheet (whole) | A part's pinout, limits, characteristics, timing and application advice. Everyone who uses the part | Features list, pinout, absolute maximum ratings, recommended conditions | Reading datasheets and part markings |
| Pinout | Which pin has which function, and where pin 1 is | Find pin 1, count around the package | Reading datasheets and part markings |
| Absolute maximum ratings | Stress limits that must never be exceeded | Compare your worst case to each row | Reading datasheets and part markings |
| Electrical characteristics | Guaranteed minimum, typical and maximum values, with their test conditions | Read the conditions column before the numbers | Reading datasheets and part markings |
| Timing diagram | When each signal changes relative to others, with minimum and maximum times | Find the reference edge, then read each time as a distance from it | Clocks and timing: setup, hold and the critical path |
| Typical application circuit | A recommended circuit around the part | Find the part's pins, and note the support components | Reading datasheets and part markings |
| Package drawing and land pattern | The package's dimensions, and the copper pattern a board must have for it | Check pitch, pad size and pin 1 marking against your board | Printed circuit boards: reading and designing them |

**Board documents**

| Document | What it shows and who uses it | Ten-second read | Taught in |
|---|---|---|---|
| PCB layout | The copper, vias, pads and outlines of each layer of a board. Layout and debugging engineers | Find the connectors, the main chip and the power section, then follow one trace | Printed circuit boards: reading and designing them |
| Assembly drawing | Where each part sits on the board, with its reference designator and orientation. Assemblers, test engineers | Find a designator from the schematic, then the part on the board | Printed circuit boards: reading and designing them |
| Gerber files | The manufacturing data of a board: one image per layer. Ucamco calls Gerber "the de facto standard" and says the files represent copper layers, solder mask, legend, and drill and route data. Board fabricators | Open in a viewer, switch layers on and off, and check the outline | Printed circuit boards: reading and designing them |
| Bill of materials (BOM) | The list of parts: designators, values, part numbers, quantities. Buyers and assemblers | Find the part number for a designator | Printed circuit boards: reading and designing them |

**Behaviour documents**

| Document | What it shows and who uses it | Ten-second read | Taught in |
|---|---|---|---|
| Waveform | Signal values over time, from a simulator or an instrument | Find the clock, then read each signal at each clock edge | Simulation, testbenches and reading waveforms |
| State diagram | States as circles and transitions as arrows labelled with their conditions. Control logic designers | Find the reset state, then follow arrows for one input sequence | Counters and state machines |

**Chip physical documents**

| Document | What it shows and who uses it | Ten-second read | Taught in |
|---|---|---|---|
| Floorplan | Where each major block of a chip goes, with areas. Physical designers and architects | Find the biggest blocks, the memories and the I/O ring | Physical design: floorplan, place, route, and reading layouts |
| GDS layout | The final geometry of every layer, in a file the foundry reads. Wikipedia describes GDSII as the de facto industry standard for exchanging layout data, and says the deadline for IC designers is still called tape-out because of its magnetic-tape past | Open in a viewer, then zoom from the whole die to a single cell | The chip design flow, from RTL to GDSII |
| Die photograph | A picture of the finished chip's metal layers, showing the block layout | Compare it with a published floorplan and find the repeated array (memory) | Physical design: floorplan, place, route, and reading layouts |
| Process cross-section | A side view of the layers, from transistors up through the metal stack | Find the transistors at the bottom, then the metal layers growing thicker upwards | Transistors at scale: planar, FinFET and gate-all-around |
| Package cross-section | A side view of die, substrate, interposer and solder balls | Find the die, the path to the board and the path for heat | Advanced packaging and chiplets |
</details>

## Start from the question

Never read a datasheet from page 1. Ask "which pin?" of the pinout and "which bit?" of the register map, then find the row.

```figure
id: pinout-register-read
kind: interactive
what: Left, the ATmega328P 28-pin DIP pinout seen from above, with pin 1 (PC6/RESET) beside the notch and VCC (7), GND (8), XTAL1 (9), XTAL2 (10), AVCC (20), AREF (21) and GND (22) coloured by job. Right, the DDRB or PORTB register as eight clickable bit boxes; each set bit lights the port B pin it controls, and read-outs give the mask in hex and binary and the I/O and data-space addresses.
teaches: How to go from a question to the right table, then to the right row and bit.
```

<details class="more"><summary>More detail: the ATmega328P pinout and register summary</summary>

Both reads come from the ATmega328P datasheet (Microchip DS40002061B), the chip on the Arduino Uno.

**The pinout.** Figure 1-1 shows the chip in several packages. In the 28-pin dual in-line package, pin 1 is PC6, which also carries the reset function, so the figure labels it `(PCINT14/RESET) PC6`: alternate functions in brackets, the port name last. Pins 7 and 8 are VCC and GND, 9 and 10 are XTAL1 and XTAL2, and 20, 21 and 22 are AVCC, AREF and GND. Read power pins first, then clock, then reset, then the I/O. The figure labels this package "28 SPDIP", and the ordering section decodes 28P3 as the 28-lead, 0.300 inch wide, skinny plastic dual inline package.

**The register map.** The Register Summary lists each register with its address and one box per bit. PORTB is at I/O address 0x05, with data-space address 0x25 in brackets; DDRB is at 0x04 (0x24). The bracketed value is the I/O address plus 0x20. Port pin PB5 is bit 5, so to make PB5 an output you set bit 5 of DDRB: the mask is 1 << 5 = 0x20 (binary 0010 0000). Bits 5 and 3 together are 0x20 + 0x08 = 0x28. This is what the Arduino function `pinMode` ends up doing.

</details>

## A headline number is a peak

A peak is units × operations per unit per tick × clock. In AI chips the unit is a **MAC** (multiply-accumulate), counted as 2 operations. Real work can reach a small fraction of the peak, so ask how each number was made before you compare chips.

```figure
id: tpu-peak-vs-measured
kind: interactive
what: A bar chart of the TOPS measured on the first Google TPU for its six production workloads (MLP0 12.3, MLP1 9.7, LSTM0 3.7, LSTM1 2.8, CNN0 86.0, CNN1 14.1) and their mean (21.4), under a dashed red headline line at 92 TOPS = 65,536 MACs × 2 × 700 MHz. Bars are coloured by what the paper blames: memory bandwidth, an underused matrix unit, or nothing (near peak). Clicking a bar shows its share of the headline and the reason.
teaches: A headline peak is arithmetic, not a measurement, and real workloads can run far below it.
```

<details class="more"><summary>More detail: seven questions to ask of every vendor number</summary>

1. **Peak or measured?** The TPU paper lists a peak of 92 TOPS and, from performance counters, six workloads at 12.3, 9.7, 3.7, 2.8, 86.0 and 14.1 TOPS, a mean of 21.4: 21.4 / 92 = 23 % of peak. The best reached 86 / 92 = 93.5 %, the worst 2.8 / 92 = 3.0 %. The paper puts most of the gap down to memory bandwidth (the first four) and to an underused matrix unit (CNN1).
2. **Which precision?** An accelerator rated at 3,958 teraFLOPS at FP8 and 1,979 at FP16 is quoting different modes, and neither compares with another chip's FP32 figure.
3. **Dense or sparse?** On NVIDIA's H100 product page the FP16, BF16, FP8 and INT8 Tensor Core rows carry the footnote "With sparsity", and give no dense figure. Checked 2026-11-27, the SXM version lists 3,958 teraFLOPS at FP8. Real models only get the sparse figure if they were pruned in the pattern the hardware can skip.
4. **Per die, per card or per server?** The TPU paper notes that the K80 card has two dies, and normalises its results per die.
5. **TDP or measured power?** The paper lists the TPU's thermal design power as 75 W and measures 40 W when busy.
6. **Bits or bytes, binary or decimal?** See the units lesson above.
7. **Under what conditions?** A 7 ms 99th-percentile latency limit held the GPU and CPU to 37 % and 42 % of their best throughput.

A document that answers none of these is marketing. One that answers all of them, with conditions and a footnote on each row, is a datasheet.

</details>

## Common mistakes

- **Reading a schematic as a map of the board.** Where a part sits on a schematic says nothing about where it sits on the board. The connections are the information.
- **Missing the polarity.** Read `RESET_n` as "high to reset" and the board resets forever, or never.
- **Confusing m and M, b and B.** Off by a billion or by eight, and still plausible.
- **Trusting box size.** In a block diagram, box size is a drawing decision. Only a floorplan (where blocks sit on a chip) or a board layout draws area to scale.
- **Believing the first number.** The headline is the most flattering one. Find the table with the conditions and footnotes.

## Check yourself

<details><summary>1. A chip's datasheet lists a pin as `WE_n` and says a write happens when the pin is asserted. You hold the pin at 3.3 V on a 3.3 V system. Does a write happen? What about at 0 V?</summary>

The suffix `_n` marks an active-low signal, so asserted means low, at about 0 V. At 3.3 V the pin is de-asserted and no write happens. At 0 V the write is enabled (and takes place subject to the timing requirements for the other signals).
</details>

<details><summary>2. An address bus (the wires that pick a memory location) is drawn as `A[15:0]` and a data bus as `D[31:0]`. How many locations can be addressed, and how many bytes per location is the data bus?</summary>

The range [15:0] is 16 signals, so 2<sup>16</sup> = 65,536 locations. The data bus is 32 bits wide, which is 32 / 8 = 4 bytes per transfer. The address bus alone does not say whether a location is a byte or a 32-bit word (4 bytes); that is in the memory map, the document listing what sits at each address.
</details>

<details><summary>3. A vendor says its accelerator has a 128 × 128 array of MACs at 1 GHz and claims 32.8 TOPS, and a customer measures 8.2 TOPS on a real network. What was the vendor's calculation, and what is the utilisation?</summary>

The peak is 128 × 128 × 2 operations per MAC × 10<sup>9</sup> per second = 32.768 × 10<sup>12</sup>, about 32.8 TOPS. The measured figure is 8.2 / 32.768 = 25.0 % of peak. The same arithmetic gives the TPU's 91.75 TOPS from 65,536 MACs at 700 MHz. The gap between peak and measured is where architects and compiler engineers work.
</details>

<details><summary>4. A spec says "24 MiB" of on-chip buffer, and a competitor's says "25 MB". Which is larger?</summary>

24 MiB = 24 × 2<sup>20</sup> = 25,165,824 bytes. 25 MB = 25,000,000 bytes, so the 24 MiB buffer is larger by about 0.7 %. They look different, and are almost the same.
</details>

<details><summary>5. You want to set bits 6 and 2 of a register at address 0x2A to 1, leaving the others alone. What mask do you write, and which document tells you the register's bit names?</summary>

The mask is (1 << 6) + (1 << 2) = 64 + 4 = 68 = 0x44 (binary 0100 0100), and you combine it with the existing value using OR (`|=` in code), which turns on the mask's 1 bits and leaves every other bit as it was. The register map (the Register Summary in a microcontroller datasheet) gives each bit's name and position.
</details>

<details><summary>6. For each question, name the document you would open first: (a) Will my 3.3 V regulator's rating be exceeded by the loads? (b) Will this chip fit the footprint I drew? (c) Which wires connect the sensor to the microcontroller? (d) Is this signal sampled on the rising or falling clock edge?</summary>

(a) The power tree, with the regulator's datasheet to check its current rating. (b) The package drawing and land pattern in the datasheet, compared with the footprint. (c) The schematic. (d) The timing diagram in the datasheet, which shows the reference edge for each signal.
</details>

## Go deeper

**Practise on a real datasheet.** Open the ATmega328P datasheet (under Sources) and find, in under five minutes each: the serial transmit pin, the supply voltage range, and the absolute maximum current per I/O pin. The TI application report walks through each section of a datasheet in order.

**Read a paper's figures first.** In the TPU paper, read only the block diagram, floorplan and roofline plot, guess what the chip does, then check against the text.

**Free tools.** KiCad opens schematics and board layouts; KLayout opens chip layouts (GDS).

**Next:** sensors and converters, where the microcontroller meets the analog world.
