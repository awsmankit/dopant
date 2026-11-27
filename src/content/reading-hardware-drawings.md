---
title: A field guide to reading hardware drawings and documents
summary: One method for reading any hardware drawing, the conventions that repeat across all of them, a map of every document type you will meet, and how to read vendor spec tables critically.
level: foundation
minutes: 35
prerequisites: [big-picture]
reviewed: 2026-11-27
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

Hardware knowledge lives in documents. A chip is described by a datasheet, a block diagram and a register map. A board is described by a schematic and a layout. The design of a chip is described by timing reports, floorplans and layout files. If you cannot read them, you can only repeat what other people tell you about the hardware.

The same skill pays off in AI-hardware work every day. When a vendor publishes a specification table for an accelerator, you need to know which precision a number refers to, whether it is a peak or a measured figure, and whether it counts one die or two. When you open a paper, the architecture is in a block diagram and the performance is in a roofline plot. When a chip comes back from the fab, bring-up is done from waveforms and register maps.

This chapter is a field guide and not a deep dive. It gives you one reading method that works for almost every drawing, the conventions that repeat across all of them, and a map of the document types with the chapter that teaches each one in depth. You will return to it when a new kind of drawing appears.

## What you will be able to do

- Apply a four-step method to a drawing you have never seen before.
- Read active-low names, bus ranges such as `[7:0]`, net names, reference designators and unit prefixes without stopping.
- Say what each common document type shows, who uses it, and what to look at first.
- Find which later chapter teaches each document type in depth.
- Read a vendor specification table critically: peak versus measured, precision, sparsity, per-die versus per-package, and bits versus bytes.

## Core ideas

### A four-step method for any drawing

Every hardware drawing is a picture of something connected to something else, so one method works for nearly all of them.

1. **Title and legend first.** What does the drawing claim to show, and which version is it? A block diagram, a schematic and a floorplan can all have boxes and lines, and only the title tells you what a box means. Look for a legend, a revision, a date and any notes. Without them you do not know what kind of line a line is.
2. **Inputs and outputs.** Find where signals, data or power enter and leave. In most drawings these are on the edges: connectors, pins, pads, ports, the host interface.
3. **The main flow.** Follow the thick path from input to output. Most diagrams are drawn so that the main flow runs left to right, or top to bottom for power and for the software stack. Name each stage as you pass it.
4. **The exceptions.** Now read what is left: control signals, resets, clocks, feedback loops, optional paths, test and debug connections. Most bugs live here, and so does most of the cleverness.

After the four steps, check the numbers. Every label with a unit (a voltage, a width, a frequency, a size) is a fact you can test against the rest of the page. If two numbers disagree, you have misread something or the drawing has an error, and finding which is a useful exercise in itself.

```figure
id: reading-method-annotated
kind: diagram
what: A simplified accelerator block diagram (host interface on the left, a weight buffer and an activation buffer, a matrix unit, an accumulator, an activation unit, output to the host) with four numbered overlays. Overlay 1 circles the title and legend, overlay 2 circles the input and output edges, overlay 3 traces the main data path with a thick arrow, overlay 4 circles the control and reset lines drawn thin.
teaches: The order in which to read a drawing, and what each step looks at.
```

### Conventions that repeat everywhere

**Signal flow.** Inputs on the left, outputs on the right, power at the top, ground at the bottom. Many real drawings break this to save space, so treat it as a default and not a rule.

**Active-low names.** A signal is **active low** when it does its job at the low voltage, so "asserted" means low. The name carries a mark. Wikipedia lists the common ones: an overbar (a line drawn above the name), a leading slash (`/CS`), a lower-case `n` prefix or suffix (`nRESET`, `RESET_n`), a `_B` or `_L` suffix, and a trailing `#` (`CS#`). The ATmega328P datasheet, for example, says a low level on its reset pin for longer than the minimum pulse length generates a reset. A chip-select input marked active low selects the chip when you pull it to 0 V, and leaves it deaf at the supply voltage. Mistaking the polarity is one of the commonest wiring errors, so check it every time.

**Bus notation.** A **bus** is a group of related signals. `D[7:0]` means eight signals numbered 7 down to 0, with bit 7 usually the most significant. `A[11:0]` is a 12-bit address and can select 2<sup>12</sup> = 4096 locations. `D[3]` is one bit of the bus. In a schematic a bus is drawn as a thicker line with a label; in Verilog the same range syntax appears in declarations. You will see the range written `[7:0]`, `<7:0>` or `7..0` depending on the tool.

**Net names.** A **net** is a set of connected points, which is the same thing as a node, and a net name is a label for it. Two nets with the same name are connected, even if no wire joins them on the drawing. Names such as `VCC`, `3V3`, `GND`, `SCL`, `SDA` and `MISO` tell you the function. Auto-generated names such as `Net-(U1-Pad3)` tell you only that someone did not name it.

**Reference designators.** Every part on a schematic and board gets a short label made of a letter and a number so that people and tools can refer to it. Wikipedia lists the commonly used letters, with the caveat that practice does not always follow the standards (IEEE 315 and ASME Y14.44 are the ones it names):

| Letter | Part | Letter | Part |
|---|---|---|---|
| R | Resistor | J | Connector (jack side) |
| C | Capacitor | P | Connector (plug side) |
| L | Inductor | SW or S | Switch or button |
| D | Diode, including LED | F | Fuse |
| Q | Transistor | TP | Test point |
| U | Integrated circuit | X or Y | Crystal or oscillator (varies by company) |

So `R12` is the twelfth resistor, `U3` is the third IC, and `C7` next to `U3` is probably its decoupling capacitor. Treat the letters as strong hints, and confirm from the symbol and the value.

**Units and prefixes.** The prefixes are definitions: p = 10<sup>−12</sup>, n = 10<sup>−9</sup>, µ = 10<sup>−6</sup>, m = 10<sup>−3</sup>, k = 10<sup>3</sup>, M = 10<sup>6</sup>, G = 10<sup>9</sup>, T = 10<sup>12</sup>. Capital and small letters matter: 1 mV is a thousandth of a volt, and 1 MV is a million volts. For data, lower-case `b` is a bit and upper-case `B` is a byte, so 8 Mb/s is 1 MB/s. Memory sizes are often binary: 1 MiB = 2<sup>20</sup> bytes = 1,048,576 bytes, whereas 1 MB is 1,000,000 bytes. The TPU paper uses MiB, and 28 MiB is 29.36 million bytes, 4.9 % more than 28 MB. When a document says "KB" or "GB" without saying which, check.

**Symbols.** Schematic symbols are standardised, but not by one standard. Wikipedia lists IEC 60617 as the current international standard and notes that IEEE 315 (also known as ANSI Y32.2-1975) was inactivated without replacement in 2019. Drawings made under either are still in use, and a resistor appears as a zig-zag in one style and as a rectangle in the other. The legend, or the part's value next to it, settles any doubt.

```figure
id: conventions-cheat-sheet
kind: table-visual
what: A one-page cheat sheet with four panels. Panel 1: the same signal written as an overbar CS, /CS, CS_n, CS# and CS_B with an arrow to "active low: asserted at 0 V". Panel 2: a bus D[7:0] drawn as a thick line with a slash and "8", with the tap D[3] branching off. Panel 3: the reference designator table (R, C, L, D, Q, U, J, SW, F, TP, X/Y) with a small symbol for each. Panel 4: the prefix ladder from p to T with powers of ten, and "b = bit, B = byte, MiB = 2^20 bytes".
teaches: The shared shorthand of hardware drawings, so each mark can be decoded at a glance.
```

### The map of document types

Each table gives the document, what it shows and who uses it, how to read it in about ten seconds, and the chapter that teaches it properly. The chapter names are those in the course.

#### System and architecture documents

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

#### Circuit and datasheet documents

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

#### Board documents

| Document | What it shows and who uses it | Ten-second read | Taught in |
|---|---|---|---|
| PCB layout | The copper, vias, pads and outlines of each layer of a board. Layout and debugging engineers | Find the connectors, the main chip and the power section, then follow one trace | Printed circuit boards: reading and designing them |
| Assembly drawing | Where each part sits on the board, with its reference designator and orientation. Assemblers, test engineers | Find a designator from the schematic, then the part on the board | Printed circuit boards: reading and designing them |
| Gerber files | The manufacturing data of a board: one image per layer. Ucamco calls Gerber "the de facto standard" and says the files represent copper layers, solder mask, legend, and drill and route data. Board fabricators | Open in a viewer, switch layers on and off, and check the outline | Printed circuit boards: reading and designing them |
| Bill of materials (BOM) | The list of parts: designators, values, part numbers, quantities. Buyers and assemblers | Find the part number for a designator | Printed circuit boards: reading and designing them |

#### Behaviour documents

| Document | What it shows and who uses it | Ten-second read | Taught in |
|---|---|---|---|
| Waveform | Signal values over time, from a simulator or an instrument | Find the clock, then read each signal at each clock edge | Simulation, testbenches and reading waveforms |
| State diagram | States as circles and transitions as arrows labelled with their conditions. Control logic designers | Find the reset state, then follow arrows for one input sequence | Counters and state machines |

#### Chip physical documents

| Document | What it shows and who uses it | Ten-second read | Taught in |
|---|---|---|---|
| Floorplan | Where each major block of a chip goes, with areas. Physical designers and architects | Find the biggest blocks, the memories and the I/O ring | Physical design: floorplan, place, route, and reading layouts |
| GDS layout | The final geometry of every layer, in a file the foundry reads. Wikipedia describes GDSII as the de facto industry standard for exchanging layout data, and says the deadline for IC designers is still called tape-out because of its magnetic-tape past | Open in a viewer, then zoom from the whole die to a single cell | The chip design flow, from RTL to GDSII |
| Die photograph | A picture of the finished chip's metal layers, showing the block layout | Compare it with a published floorplan and find the repeated array (memory) | Physical design: floorplan, place, route, and reading layouts |
| Process cross-section | A side view of the layers, from transistors up through the metal stack | Find the transistors at the bottom, then the metal layers growing thicker upwards | Transistors at scale: planar, FinFET and gate-all-around |
| Package cross-section | A side view of die, substrate, interposer and solder balls | Find the die, the path to the board and the path for heat | Advanced packaging and chiplets |

```figure
id: document-map
kind: diagram
what: A horizontal pipeline of the stages from big-picture (requirements, architecture, RTL, synthesis, layout, fabrication, package, board, system) with each stage labelled underneath by the documents produced there. Architecture gets block diagrams and microarchitecture diagrams; RTL gets register map and waveforms; layout gets floorplan and GDS; package gets package drawing; board gets schematic, PCB layout, Gerber, BOM; system gets topology and power tree. Datasheets sit above the whole pipeline as the document that crosses the boundary between a chip maker and a user.
teaches: Where each document comes from in the life of a chip, who produces it and who reads it.
```

### Reading the TPU block diagram and floorplan

The TPU paper has both a block diagram and a floorplan, which makes it a good place to practise. Read the block diagram with the four steps (the text of the paper describes it, so you can follow without the figure).

1. **Title and legend.** Block diagram of the Google TPU (Jouppi et al., 2017). The shading follows the colours in the floorplan.
2. **Inputs and outputs.** Instructions and data arrive from the host over a PCIe Gen3 x16 bus, and results go back the same way. A separate off-chip 8 GiB DRAM, "Weight Memory", holds the weights.
3. **Main flow.** Weights stream from Weight Memory through the Weight FIFO into the matrix unit. Input activations come from the 24 MiB Unified Buffer. The matrix unit, with 256 × 256 = 65,536 MACs, writes results to the 4 MiB Accumulators (4096 accumulators of 256 elements × 32 bits: 4096 × 256 × 4 bytes = 4 MiB). The Activation unit applies the nonlinear function and writes back into the Unified Buffer.
4. **Exceptions.** The paper says control is "just 2 %" of the die. The instruction buffer, the DMA controller to host memory and the synchronisation are the non-flow items.

The floorplan is the same design drawn as area on silicon. Per the paper, the data buffers are 37 % of the die, compute is 30 %, I/O is 10 % and control is 2 %. That tells you something a block diagram cannot: this chip is mostly memory and arithmetic, and the part that makes a CPU hard to design is nearly absent. A block diagram shows which units exist and how they connect. A floorplan shows how much area each one costs.

```figure
id: tpu-diagram-and-floorplan
kind: diagram
what: Two views of one chip side by side, using only numbers from the TPU paper. Left, the block diagram: Host over PCIe Gen3 x16 to an instruction buffer and a DMA controller; Weight Memory (8 GiB DRAM) to Weight FIFO to the Matrix Multiply Unit (256 x 256 MACs, 65,536) with the Unified Buffer (24 MiB) feeding it from the left and the Accumulators (4 MiB) below it, then the Activation unit back to the Unified Buffer. Right, a floorplan rectangle shaded in the same colours, with the data buffers at 37 percent, compute at 30 percent, I/O at 10 percent and control at 2 percent labelled.
teaches: The difference between a block diagram (what connects to what) and a floorplan (how much area each block takes), and that the two use the same colour code.
```

## Worked example: reading a register map and a pinout

Two small reads from the ATmega328P datasheet (Microchip DS40002061B), the chip on the Arduino Uno.

**The pinout.** Figure 1-1 of the datasheet shows the chip in several packages. In the 28-pin dual in-line package the pins are numbered 1 to 28. Pin 1 is PC6, which also carries the reset function, so the figure labels it `(PCINT14/RESET) PC6`: the alternate functions in brackets, the port name last. Pins 7 and 8 are VCC and GND, pin 9 is XTAL1 and pin 10 is XTAL2, and pin 20 is AVCC, pin 21 AREF and pin 22 GND. Read it like a schematic symbol: power pins first (VCC, GND, AVCC), then the clock pins (XTAL1 and XTAL2), then the reset, then the I/O. The figure labels this package "28 SPDIP", and the ordering section decodes the code 28P3 as the 28-lead, 0.300 inch wide, skinny plastic dual inline package.

**The register map.** The Register Summary lists each register with its address and one box per bit. For PORTB it gives I/O address 0x05, with data-space address 0x25 in brackets, and the bits PORTB7 down to PORTB0. DDRB is at 0x04 (0x24). The bracketed value is the I/O address plus 0x20: 0x05 + 0x20 = 0x25. Port pin PB5 is bit 5, so to make PB5 an output you set bit 5 of DDRB. As a mask that is 1 << 5 = 0x20 (binary 0010 0000). To set bits 5 and 3 together, 0x20 + 0x08 = 0x28. This is what the Arduino function `pinMode` ends up doing, and a microcontroller chapter shows the code.

This example shows the habit: find the document that answers your question (pinout for "which pin", register map for "which bit"), find the name, then read the position or value. You never read a datasheet from page 1 to page 800.

```figure
id: pinout-register-read
kind: photo-annotated
what: Two panels. Left, the ATmega328P 28-pin DIP pinout with pin 1 (PC6/RESET) marked by the notch convention, the pins named in the text highlighted: VCC (7), GND (8), XTAL1 (9), XTAL2 (10), AVCC (20), AREF (21) and GND (22). Right, the DDRB register drawn as a row of 8 boxes labelled DDB7 to DDB0 with bit 5 filled, the mask 0x20 below it, and the addresses 0x04 (I/O) and 0x24 (data space) beside it.
teaches: How to go from a question to the right table, then to the right row and bit.
```

## Reading vendor figures critically

Vendors publish figures because buyers compare them. The figures are usually true for the stated conditions, and the conditions are where the differences hide. Ask these questions of every number.

1. **Peak or measured?** A peak is the clock rate times the number of units. The TPU paper lists a peak of 92 TOPS and, in a table of measured performance counters, six production workloads running at 12.3, 9.7, 3.7, 2.8, 86.0 and 14.1 TOPS, with a mean of 21.4. The mean is 21.4 / 92 = 23 % of peak. The best workload reached 86 / 92 = 93.5 % and the worst 2.8 / 92 = 3.0 %. The paper attributes most of the gaps to memory bandwidth (the first four workloads) and to idle cycles in the matrix unit (CNN1).
2. **Which precision?** An accelerator rated at 3,958 teraFLOPS at FP8 and 1,979 at FP16 is quoting different modes. The numbers cannot be compared with another chip's FP32 figure.
3. **Dense or sparse?** On NVIDIA's H100 product page the FP16, BF16, FP8 and INT8 Tensor Core rows carry a footnote that reads "With sparsity", and the page gives no dense figure for them. A sparse figure assumes the weights have a structure the hardware can skip, and real models only get it if they were pruned in that pattern. Checked 2026-11-27, the SXM version lists 3,958 teraFLOPS at FP8.
4. **Per die, per card or per server?** The TPU paper's Table 2 notes that the K80 card has two dies, and normalises its results per die. A per-card figure is twice a per-die figure for the same silicon.
5. **TDP or measured power?** The paper lists the TPU's thermal design power as 75 W and measures 40 W when busy. They are different numbers for different purposes, and efficiency figures built from one or the other differ accordingly.
6. **Bits or bytes, binary or decimal?** A bandwidth in GB/s is bytes. A link in Gb/s is bits. A memory in GiB is binary.
7. **Under what conditions?** The paper's latency limit (a 99th-percentile response time of 7 ms for one workload) held the GPU and CPU to 37 % and 42 % of their best throughput. A figure measured without the latency limit would be higher and less relevant.

A document that answers none of these questions is marketing. A document that answers all of them, such as a measured table with conditions and a footnote on each row, is a datasheet.

## Common mistakes

- **Reading a schematic as a layout.** The position of a part on a schematic says nothing about where it is on the board. Connections are the information.
- **Missing the polarity.** A name with a bar, slash, `n` or `#` is active low. Reading `RESET_n` as "high to reset" gives a board that resets forever or never.
- **Confusing m and M, b and B.** Off by a factor of a thousand, or of eight, and still plausible-looking.
- **Trusting box size.** In a block diagram, box size is a drawing decision. Only in a floorplan or a layout is area meaningful.
- **Reading a spec table without its footnotes and conditions.** The number is the answer to a question, and the footnote is the question.
- **Believing the first number.** The headline figure on the front page is usually the most flattering one. Look for the table with the conditions.
- **Reading a 800-page datasheet from the start.** Start from the question and find the table.

## Check yourself

<details><summary>1. A chip's datasheet lists a pin as `WE_n` and says a write happens when the pin is asserted. You hold the pin at 3.3 V on a 3.3 V system. Does a write happen? What about at 0 V?</summary>

The suffix `_n` marks an active-low signal, so asserted means low, at about 0 V. At 3.3 V the pin is de-asserted and no write happens. At 0 V the write is enabled (and takes place subject to the timing requirements for the other signals).
</details>

<details><summary>2. An address bus is drawn as `A[15:0]` and a data bus as `D[31:0]`. How many locations can be addressed, and how many bytes per location is the data bus?</summary>

The range [15:0] is 16 signals, so 2<sup>16</sup> = 65,536 locations. The data bus is 32 bits wide, which is 32 / 8 = 4 bytes per transfer. The address bus alone does not say whether a location is a byte or a 32-bit word; that is in the memory map.
</details>

<details><summary>3. A vendor says its accelerator has a 128 × 128 array of MACs at 1 GHz and claims 32.8 TOPS, and a customer measures 8.2 TOPS on a real network. What was the vendor's calculation, and what is the utilisation?</summary>

The peak is 128 × 128 × 2 operations per MAC × 10<sup>9</sup> per second = 32.768 × 10<sup>12</sup>, about 32.8 TOPS. The measured figure is 8.2 / 32.768 = 25.0 % of peak. The same arithmetic gives the TPU's 91.75 TOPS from 65,536 MACs at 700 MHz. The gap between peak and measured is where architects and compiler engineers work.
</details>

<details><summary>4. A spec says "24 MiB" of on-chip buffer, and a competitor's says "25 MB". Which is larger?</summary>

24 MiB = 24 × 2<sup>20</sup> = 25,165,824 bytes. 25 MB = 25,000,000 bytes, so the 24 MiB buffer is larger by about 0.7 %. They look different, and are almost the same.
</details>

<details><summary>5. You want to set bits 6 and 2 of a register at address 0x2A to 1, leaving the others alone. What mask do you write, and which document tells you the register's bit names?</summary>

The mask is (1 << 6) + (1 << 2) = 64 + 4 = 68 = 0x44 (binary 0100 0100), and you combine it with the existing value using OR so other bits stay as they are. The register map (the Register Summary in a microcontroller datasheet) gives each bit's name and position.
</details>

<details><summary>6. For each question, name the document you would open first: (a) Will my 3.3 V regulator's rating be exceeded by the loads? (b) Will this chip fit the footprint I drew? (c) Which wires connect the sensor to the microcontroller? (d) Is this signal sampled on the rising or falling clock edge?</summary>

(a) The power tree, with the regulator's datasheet to check its current rating. (b) The package drawing and land pattern in the datasheet, compared with the footprint. (c) The schematic. (d) The timing diagram in the datasheet, which shows the reference edge for each signal.
</details>

## Go deeper

**Practise on real documents.** Download the ATmega328P datasheet (linked under Sources) and, without reading ahead, answer three questions in under five minutes each: which pin is the serial transmit output, what is the supply voltage range, and what is the absolute maximum current per I/O pin. Then do the same on the TI standard-logic application report, which walks through each section of a datasheet in order and says what it means.

**Read a paper's figures first.** Open the TPU paper and read only the figures and their captions: the block diagram, the floorplan and the roofline plot. Write down what you think the chip does, then read the text and see how close you came.

**Free tools.** KiCad (free, open source) opens real schematics and layouts, and a Gerber viewer lets you inspect a board's files. A GDS viewer such as KLayout does the same for chip layouts. You will use these tools in later chapters.

**Where this goes next.** Reading schematics is the next chapter after the electronics basics, followed by reading datasheets and part markings. The other documents in the map are taught where they first appear, and this chapter is the place to return to for the shared conventions.
