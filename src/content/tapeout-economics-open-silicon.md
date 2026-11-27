---
title: Tape-out, cost and open-source silicon
summary: What tape-out means, where the money goes before and after it, how shared-wafer shuttles let one person make a real chip, and a dated survey of the open programs and tools you can use today.
level: advanced
minutes: 40
prerequisites: [chip-design-flow-overview, physical-design-reading-layouts, timing-closure-signoff]
reviewed: 2026-11-27
sources:
  - Tiny Tapeout, shuttle runs page (checked 2026-11-27) | https://tinytapeout.com/runs/
  - Tiny Tapeout, FAQ (checked 2026-11-27) | https://tinytapeout.com/faq/
  - Tiny Tapeout, analog specs (checked 2026-11-27) | https://tinytapeout.com/specs/analog/
  - Tiny Tapeout, news: Efabless shuts down, Tiny Tapeout will continue (1 March 2025) | https://tinytapeout.com/news/efabless-shutsdown/
  - Tiny Tapeout, tt-support-tools, per-process tile sizes (tile_sizes.yaml) | https://github.com/TinyTapeout/tt-support-tools
  - wafer.space, pricing and slot sizes for GF180MCU Run 3 (checked 2026-11-27) | https://wafer.space/price.html
  - wafer.space, GF180MCU project template (README) | https://github.com/wafer-space/gf180mcu-project-template
  - wafer.space, GFMPW-0, the Google and Efabless GF180MCU open shuttle | https://wafer.space/google-gf180mcu-mpw0/
  - ChipFoundry, chipIgnite shuttle price and schedule (checked 2026-11-27) | https://chipfoundry.io/
  - Europractice, schedules and prices 2026 | https://europractice-ic.com/schedules-prices-2026/
  - IHP, MPW schedule and price list | https://www.ihp-microelectronics.com/services/research-and-prototyping-service/mpw-prototyping-service/schedule-price-list
  - IHP-Open-PDK repository | https://github.com/IHP-GmbH/IHP-Open-PDK
  - SkyWater SKY130 PDK repository | https://github.com/google/skywater-pdk
  - LibreLane, ASIC implementation flow (successor to OpenLane) | https://github.com/librelane/librelane
  - OpenROAD documentation | https://openroad.readthedocs.io/en/latest/
  - Tape-out (Wikipedia, for the definition) | https://en.wikipedia.org/wiki/Tape-out
  - Bailey, What will that chip cost? (Semiconductor Engineering, 30 October 2023) | https://semiengineering.com/what-will-that-chip-cost/
  - Patel, The dark side of the semiconductor design renaissance (SemiAnalysis, 24 July 2022) | https://newsletter.semianalysis.com/p/the-dark-side-of-the-semiconductor
  - Fabless manufacturing (Wikipedia, for the definitions) | https://en.wikipedia.org/wiki/Fabless_manufacturing
  - RISC-V International, about | https://riscv.org/about/
---

## Why this matters

Every number on a chip's datasheet starts as a decision made before tape-out, because after tape-out the design is fixed in masks. The cost structure also decides who can build what. A custom AI accelerator on a leading-edge process needs an organisation that can spend tens of millions of dollars before the first chip exists. The same ideas can be tried by one person for the price of a laptop, if the design is small and the process is old. Understanding both ends tells you why a chip project is run the way it is, and gives you a route to put your own design into silicon.

For an AI chip designer, the economics turn the question "should we build this?" into arithmetic. Non-recurring engineering (NRE) cost has to be spread across every unit sold, so a custom chip pays only if its volume, or its advantage per unit, is large enough. That is the same calculation behind the choice between an accelerator, a GPU and an FPGA. It is also why designers care about first-time-right silicon, about reusing blocks, and about test chips that retire risk cheaply.

This chapter assumes you know the digital flow from RTL to GDSII, how to read a layout, and what timing signoff checks. It adds the money, the programs and the open-source tools. Prices and programs change quickly. Everything about specific programs here was read from the program's own pages on **27 November 2026**, and each is marked as a dated snapshot. Check the live page before you plan around any figure.

## What you will be able to do

- Say precisely what tape-out is, what comes before it, and what happens after it.
- Split a chip's cost into non-recurring costs and per-unit costs, and compute a break-even volume.
- Explain how a multi-project wafer (MPW) shuttle shares fixed costs, and compare the shared-wafer routes that exist today.
- Read an MPW price list and slot specification, and work out what you would pay for a small design.
- Name the open-source tools and PDKs that make up a complete flow for a small design, and say what they cannot do.
- Plan a first tape-out in stages, from a simulation to silicon on your desk.

## Core ideas

### What tape-out is

**Tape-out** is the point at which the final design data, the layout of every layer of the chip, is released to the manufacturer. The name comes from the era when the data was written to magnetic tape and shipped to the factory. Today it is a file, typically GDSII or OASIS, uploaded to the foundry (the Wikipedia article on tape-out gives the definition and the history).

After the file is delivered, the foundry checks it, prepares mask data for its process (adding seal rings, test structures and resolution-enhancement corrections), makes the photomasks and runs the wafers. The first chips that come back are called **first silicon**. Most chips need further iterations, called **spins**, when errors show up in testing. Between those steps are bring-up (powering the chip and checking that it does anything at all), validation against the specification, reliability qualification, and finally a ramp to volume production. JEDEC publishes a standard, JESD47, titled stress-test-driven qualification of integrated circuits, which defines a baseline set of stress tests.

Tape-out is a commitment point because everything before it can be changed with a text editor and everything after it needs new masks. Teams therefore spend their verification effort before it. They also decide there which risks to take: a spare gate here, a mode bit that can switch a feature off, extra test access.

```figure
id: tapeout-timeline
kind: timing
what: A horizontal timeline from left to right. Phases: architecture and RTL design, verification, physical design and signoff (these three as overlapping bars), then a vertical line labelled TAPE-OUT, then mask making and wafer fabrication, packaging, first silicon, bring-up and validation, qualification, volume production. A branch arrow from first silicon back to design labelled "spin" with the note that a fix means new masks. Above the line, the cost curve is sketched: a steep rise before tape-out and a plateau of unit cost after.
teaches: That tape-out sits in the middle of the project, that most of the NRE is spent before it, and that errors found after it cost a spin.
```

### Non-recurring and per-unit cost

Chip cost splits into two kinds.

- **Non-recurring engineering (NRE)** is spent once per design: the team's salaries, EDA tool licences, third-party IP licences, verification, the mask set, test development, prototype runs, and the software that makes the chip usable.
- **Unit cost** is spent per chip: the wafer cost divided by the good dies on it, plus packaging, test and any royalties.

The break-even volume is the NRE divided by the saving per unit compared with the alternative. If a custom chip has an NRE of N dollars and saves s dollars per unit against buying an off-the-shelf part, it pays off only above N / s units. For an illustrative case, take N = $50 million and s = $200: break-even is 50,000,000 / 200 = **250,000 units**. With s = $200 and an NRE of $10 million, it is 50,000 units. These inputs are chosen for the example. They are not data about any product.

Published estimates of the NRE side are large and uncertain, and you should treat them as orders of magnitude, not quotes:

- SemiAnalysis (July 2022) says photomask sets cost "beyond $1M" at 28 nm, "beyond $10M" at 7 nm, and that sets would "push into the $40M range" past 3 nm. It reports chip startups building leading-edge chips on TSMC 7 nm for "$50M to $75M" including software, design and tape-out.
- Semiconductor Engineering (October 2023) discusses the widely quoted IBS design-cost chart, in which 28 nm fell from about $85 million to $51 million between the 2014 and 2018 editions and 5 nm was $542 million. The author calls the headline numbers inflated, says it is a matter of debate how much of the change was over-estimation, and notes that few companies publish actual costs and that scope (software, verification, emulation) is often unclear.

These sources disagree on method, scope and date. What they agree on is the shape: mask and design cost rise steeply with each node, and design cost is not only masks. The rest of the course explains why: more mask layers and multi-patterning, more verification, bigger teams and larger IP bills.

Two kinds of mitigation matter for you. The first is the **shared wafer**: split the mask and wafer cost between many designs, which is the next section. The second is **reuse**: licensed IP blocks (memory compilers, SerDes, CPU cores) replace NRE with a licence fee, which is why almost no chip starts from a blank sheet (Bailey makes the same point).

### Multi-project wafers: sharing the fixed cost

A photomask set and a wafer lot cost the same whether they carry one design or many. A **multi-project wafer (MPW)**, also called a **shuttle**, puts many designs on one reticle and one wafer run, and each customer pays for the area they use. You get back a handful of packaged chips or bare dies, not a wafer, and you wait for the shuttle's fixed schedule.

Three consequences:

1. **The cost is per area, not per chip.** A design is priced by its area in mm², with a minimum area. You pay for what you submit, which is why every area you save is money.
2. **The schedule is fixed.** Shuttles have registration, GDS and delivery dates. Miss one and you wait for the next.
3. **The overhead is real.** A harness (a standard wrapper that provides the I/O ring, a control processor and test access) takes area. On the Google and Efabless GF180MCU shuttle GFMPW-0 in 2022 to 2023, wafer.space reports that the Caravel harness used 55 % of every die, with 40 designs on the reticle.

### The programs today, as of 27 November 2026

The landscape changed sharply in 2025, so none of this should be taken from older material. Efabless, which ran the free Google-sponsored GF180MCU shuttle (as wafer.space describes it) and was a supporter Tiny Tapeout depended on, shut down in early 2025. Tiny Tapeout's announcement of 1 March 2025 said TT08 was awaiting packaging, TT09 was still in the fab, the TT10 shuttle was paused, and SKY130 shuttles were paused while it explored options. The programs below are the ones that were open or scheduled when I checked. Each row records what its own page said.

| Program | Process (open PDK) | What you submit | What the page said on 27 Nov 2026 |
|---|---|---|---|
| **Tiny Tapeout** | SKY130, IHP SG13G2, GF180MCU (shuttles named SKY, IHP and GF) | One or more **tiles** of a shared chip, hardened by a GitHub action using LibreLane | SKY and GF runs open for submission (SKY close 2026-11-30, GF close 2026-12-07), IHP run closed 2026-09-21; planned runs listed into 2028 |
| **wafer.space** | GF180MCU | A full or partial **slot** on a shared run, 1,000 dies per slot | Run 3 open; purchase deadline 9 December 2026, clean GDS due 16 December 2026, parts shipping Q2 2027 |
| **ChipFoundry chipIgnite** | SKY130 | A fixed-price project on a shuttle with a prebuilt RISC-V SoC harness | CI2612: commitment 4 Nov 2026, tape-out 7 Dec 2026, delivery 25 May 2027; further shuttles listed for 2027 |
| **Europractice** | Many, including GF180MCU (open PDK) and IHP SG13G2 | Area in mm² on a foundry MPW | 2026 price list published, with discounts for eligible academic and research customers |
| **IHP** (direct) | SG13G2 and related | Area in mm² | 2026 price list, tape-in dates published for 2027 and 2028, some marked as open-source runs with special conditions |

**Tiny Tapeout.** Its aim is the smallest possible entry point. Each design occupies tiles on a shared chip, with a fixed interface of clock, reset, 8 inputs, 8 outputs and 8 bidirectional pins in the project template. An analog design uses analog pins on top. The FAQ says you receive one chip on a breakout board with a demo board, that manufacturing takes between 6 and 9 months, and that the standard SKY130 tile for older shuttles was about 160 × 100 µm. The current per-process tile sizes in the support tools repository are in the table below. The runs page lists how many designs each chip carried: between 90 (TTGF26b) and 289 (TTSKY26a) for the runs of 2026.

| Process | 1×1 tile size (µm) | Area | Source |
|---|---|---|---|
| SKY130 (sky130A) | 161.00 × 111.52 | 0.0180 mm² | tt-support-tools, tile_sizes.yaml |
| IHP SG13G2 | 202.08 × 154.98 | 0.0313 mm² | same |
| GF180MCU (gf180mcuD) | 346.64 × 160.72 | 0.0557 mm² | same |

On 27 November 2026 the Tiny Tapeout price calculator showed, for one digital tile, a tile cost of 70 €, a development kit (PCB with demo board, the way you get the chip) of 300 €, and shipping of 15 €, a total of 385 €. For an individual, a limited-quantity reduced price took the kit to 100 € and the total to 185 €. Analog designs need two tiles in height (a minimum of 140 €) and charge for analog pins: on SKY130 the analog page lists 40 € each for the first two pins and 100 € each after that. The page warns that reduced individual pricing may run out. Dividing the tile price by the tile area gives about 3,900 €/mm² for SKY130, 2,200 €/mm² for IHP and 1,300 €/mm² for GF180MCU, but the tile price also buys a share of the fixed shuttle overhead, so the figure is only a rough comparison.

**wafer.space.** This is a commercial run on GF180MCU, a 180 nm mixed-signal process with 5 metal layers. Each slot yields 1,000 dies. The Run 3 price page lists four slot sizes:

| Slot | Die size (mm) | Die area | Usable core | Standard price | Per die |
|---|---|---|---|---|---|
| 0.5 × 0.5 | 1.94 × 2.53 | 4.9 mm² | 1.73 mm² | $3,000 | $3.00 |
| 0.5 × 1 | 1.94 × 5.12 | 9.93 mm² | 4.46 mm² | $5,000 | $5.00 |
| 1 × 0.5 | 3.93 × 2.53 | 9.94 mm² | 5.02 mm² | $5,000 | $5.00 |
| 1 × 1 | 3.93 × 5.12 | 20.12 mm² | 12.92 mm² | $8,000 | $8.00 |

The early-bird prices ($2,000, $4,000, $4,000 and $7,000) had ended. Add-ons were chip-on-board packaging at $1,500 ($1.50 per die, which needs the default pad ring) and a full undiced wafer at $2,000. The per-die figure is the slot price divided by 1,000 dies: $8,000 / 1,000 = $8. With packaging, the full slot is $9,500 for 1,000 chips, or $9.50 each. The seal ring (about 26 µm per side) and the pad ring take area, which is why the usable core is smaller than the die. In the project template, the flow is LibreLane with the open-pdks gf180mcuD PDK variant, installed through Ciel, and verification uses cocotb with Icarus Verilog.

**ChipFoundry chipIgnite.** The company's page lists a fixed price of $14,950 per tape-out, including a prebuilt RISC-V SoC harness, up to 15 mm² of die space with a standard I/O ring, 38 configurable I/Os, a choice of 100 QFN-packaged parts or bare die, and an evaluation board. The page's banner refers to SkyWater 130 nm. It lists CI2612, CI2705 (delivery 3 November 2027) and CI2709 (delivery 8 March 2028).

**Europractice and IHP.** Europractice is a European service that aggregates foundry MPWs, with a discounted price for academic and research customers in listed countries who are Europractice members and whose design is for education or publicly funded research. Its 2026 page lists, per mm²: GlobalFoundries 180 MCU (open PDK) at 913 € standard and 830 € discounted with a minimum fabrication cost equivalent to 6 mm² (so at least 913 × 6 = 5,478 € standard), and IHP SG13G2 at 7,300 € standard and 6,205 € discounted. IHP's own 2026 list agrees on 7,300 €/mm² for SG13G2, and says the default delivery is 40 diced samples. The IHP and Europractice pages both state that low-cost open-source MPW runs exist with special conditions and a signed Open Silicon MPW Program Participation Agreement, and I did not find unit-labelled prices for them, so I do not quote any.

The same Europractice page lists much larger numbers for advanced foundry processes, for example GlobalFoundries 22 nm FDSOI at 17,820 €/mm² and 12 nm LP+ at 27,500 €/mm² with a minimum of 4 mm². Those are the price of a prototype for research, not production tape-out costs.

```figure
id: shuttle-price-ladder
kind: table-visual
what: A horizontal bar chart on a log axis showing the entry price in dollars or euros (not converted) for one small design: Tiny Tapeout 1 tile SKY130 with development kit, 185 € (individual, reduced) and 385 €; wafer.space quarter slot $3,000 for 1,000 dies; wafer.space full slot $8,000; ChipFoundry chipIgnite $14,950; Europractice GF180MCU 6 mm² minimum, 5,478 €; IHP SG13G2 per mm² 7,300 €. Each bar is labelled with what you receive (one chip on a board, 1,000 dies, 100 packaged parts, and so on) and the date checked.
teaches: That shared-wafer prices span two orders of magnitude, and that price alone does not compare programs, because the quantity delivered and the die area differ.
```

### The open-source flow for a small design

A complete flow from Verilog to a layout file that a foundry accepts is available as free software. These are the pieces, each checked on 27 November 2026 as an actively developed public repository.

| Step | Tool | Role |
|---|---|---|
| Simulation and tests | Icarus Verilog, Verilator, cocotb, GTKWave | Run RTL, write Python testbenches, view waveforms |
| Synthesis | Yosys | RTL to gate-level netlist mapped to the PDK's standard cells |
| Place and route | OpenROAD | Floorplan, placement, clock-tree synthesis, routing, static timing (with OpenSTA) |
| Flow control | LibreLane | The successor to OpenLane; runs the whole sequence from one configuration file |
| Layout, DRC and viewing | KLayout, Magic | View GDS, design-rule checks, stream out |
| Layout versus schematic | Netgen | Compare the layout's extracted netlist to the design's netlist |
| PDKs | SKY130, IHP SG13G2 and SG13CMOS5L, GF180MCU | Device models, cell libraries and rules for a real process |

The LibreLane source shows what its `Classic` flow runs, in order: Verilator lint; Yosys synthesis with checks; OpenROAD floorplan, power-grid generation, global and detailed placement, clock-tree synthesis and global and detailed routing, each followed by timing analysis; antenna repair; fill insertion; parasitic extraction; Magic and KLayout stream-out; Magic and KLayout design-rule checks; Netgen LVS; and equivalence checking with Yosys. This is the same sequence you learned in the flow overview, with a named tool at every step.

OpenROAD describes itself as an RTL-to-GDSII toolchain whose project started in June 2018 within DARPA's IDEA program, led by UC San Diego.

What the PDK repositories say about their own status is worth reading before you rely on them. The SkyWater SKY130 repository calls itself an "experimental preview" and says it is not intended for production, though it should work for test chips. The IHP repository classes SG13G2 as "early access" and SG13CMOS5L as "preview only", under Apache 2.0, and its latest push was on 26 November 2026. The Google GF180MCU PDK repository is archived, with its last push in May 2023, and the wafer.space template uses the open-pdks gf180mcuD variant instead. A "preview" PDK is a reason to run every signoff check you have, not a reason to avoid it.

```figure
id: open-flow-pipeline
kind: diagram
what: A left-to-right pipeline of boxes. Verilog RTL and a cocotb testbench feed Icarus or Verilator (simulation). The RTL goes to Yosys (synthesis, with the PDK standard-cell library) producing a netlist. The netlist goes to OpenROAD (floorplan, power grid, placement, clock tree, routing, timing with OpenSTA) producing DEF and ODB. Then Magic and KLayout (stream out GDSII, DRC) and Netgen (LVS). The final output is a GDS file labelled "tape-out file". LibreLane is drawn as a frame around the synthesis-to-signoff boxes, with a PDK cylinder feeding every box.
teaches: Which free tool does each step of the flow you know, and that LibreLane orchestrates them from one configuration file.
```

**What a learner can build, and what not.** On these processes you can build a complete small digital design (a UART, a CPU core, a small memory-mapped accelerator), analog blocks (the Tiny Tapeout IHP shuttle listing includes a bandgap reference and an LDO among its projects), and a mixed-signal test chip. You cannot build a modern AI chip. Process nodes of 130 nm to 180 nm are decades behind the leading edge, the cell libraries and SRAM macros are small, and the schedules are fixed. The value is the experience of the whole loop: constraints, signoff, a physical chip, bring-up. You can also build the logic of an accelerator, such as a systolic array tile, and verify its numerics in silicon at low frequency. Whether a given array fits in a tile or a slot is something you find out by hardening it and reading the utilisation report, not by estimating. Do that before you pick a program.

### Business models, briefly

- A **fabless** company designs and sells chips and sends wafer production to outside manufacturers. A **foundry** is a specialised manufacturer that makes wafers for others. An **integrated device manufacturer (IDM)** designs and makes its own chips and owns fabs. The fabless model grew in the 1980s and gained its foundation when TSMC was founded in 1987, according to the Wikipedia article on fabless manufacturing. That article carries a warning that it needs more citations, so treat its history as background.
- **IP licensing.** A company can license a processor core or an interface block instead of designing it. Licences usually mix an upfront fee with a royalty, but terms are private and I do not quote rates. RISC-V International describes the RISC-V ISA and its ratified extensions as royalty-free and open, provided under permanent open licences. That removes the ISA licence, not the cost of building and verifying a core: RISC-V International states it does not manage or make available any open implementations, only the specifications.
- For an AI chip, this decides what you build and what you buy: the matrix engine is where the differentiation is, while memory interfaces, SerDes and the host CPU are usually licensed or reused.

## Worked example: pricing a first chip

You have a 4 mm² digital design in 180 nm. Which route, and what does it cost?

1. **Tiny Tapeout.** 4 mm² is far larger than a tile (a GF180MCU 1×1 tile is 0.0557 mm², so 4 mm² would be about 4 / 0.0557 = 72 tiles). Tiles are the wrong unit for it.
2. **wafer.space.** The 0.5 × 1 slot gives a die of 9.93 mm² and a usable core of 4.46 mm², which fits 4 mm² only if the design plus its pad ring and utilisation margin fit in the core. The price is $5,000 for 1,000 dies, or $5,000 + $1,500 = $6,500 with chip-on-board packaging. If your design fits in the quarter slot's 1.73 mm² core, it costs $3,000, and $4,500 packaged.
3. **Europractice GF180MCU.** 6 mm² minimum × 913 €/mm² = 5,478 € standard (or 4,980 € at the 830 €/mm² discounted rate if you qualify). The page does not say what you receive for it in this extract, so you would read the quote.
4. **Schedule.** For wafer.space, the purchase deadline is 9 December 2026 and shipping is in Q2 2027, so roughly three and a half to six and a half months from the GDS deadline of 16 December 2026 (Q2 is April to June). For comparison, Tiny Tapeout's TTSKY26d closes on 30 November 2026 and its estimated shipping date is 25 June 2027, which is 207 days later (about seven months), and the FAQ says 6 to 9 months.

The comparison shows what dominates: for a 4 mm² design, the price is a few thousand dollars and the wait is half a year. The cost of the team's time is not in these figures.

## How to read a shuttle page and a quote

An MPW offer is a document with a few repeated parts. Read them in this order.

1. **Process and PDK.** Which process, and is the PDK a production kit or a preview? The status line decides your risk.
2. **Deliverable.** What do you receive: how many chips, packaged or bare, on a board or not? Prices per die and total prices are not comparable otherwise.
3. **Area and slot.** Die area versus usable core after the seal ring and pad ring, and the minimum area.
4. **Price basis.** Per mm² (Europractice, IHP), per slot (wafer.space), per tile (Tiny Tapeout) or fixed (ChipFoundry). Convert to a common unit for your design.
5. **Dates.** Registration or purchase deadline, GDS deadline and delivery. Some are "estimated". The runs page for Tiny Tapeout marks shipping as estimated.
6. **Conditions.** Discounts for academic customers, membership fees, special terms for open-source designs, and whether your design must be published.
7. **Footnotes.** The Europractice price notes, for example, set the minimum billed area for each process. They change the total.

## Common mistakes

- **Using an old article.** The shuttle landscape changed in 2025 and again in 2026. Check the program's own page and the date on it.
- **Comparing price per die across programs.** A $3 die from a 1,000-die slot and a 385 € Tiny Tapeout order are priced in different units for different deliverables.
- **Forgetting the minimum area.** Europractice's 913 €/mm² is billed on at least 6 mm² for GF180MCU.
- **Estimating that it will fit.** Whether a design fits a tile or a slot depends on utilisation, congestion and macros. Harden it and read the report.
- **Treating a "preview" PDK as production.** The SKY130 and GF180MCU repositories say they are not for production use. They are good for test chips, which is what you are making.
- **Skipping signoff because the shuttle is cheap.** The foundry checks the GDS and an error means a wasted run. Run DRC, LVS and timing at every corner the PDK provides.
- **Planning no bring-up.** A chip back from the fab is the start of work. You need a board, firmware, a test plan and expected results written before it arrives.
- **Mixing up NRE and unit cost.** A $8 die says nothing about the NRE of the 5 people-months you spent on it.

## Check yourself

<details><summary>1. A custom inference chip has NRE of $30 million and saves $120 per unit compared with the GPU it replaces. What is the break-even volume? What changes if the saving per unit falls to $60?</summary>

N / s = 30,000,000 / 120 = 250,000 units. At $60, it is 30,000,000 / 60 = 500,000 units. Halving the saving doubles the break-even volume. The numbers are illustrative inputs, and the real calculation would add the cost of software and the time to market.
</details>

<details><summary>2. A wafer.space 1×1 slot costs $8,000 for 1,000 dies and has a die area of 20.12 mm². What is the price per die, and the slot price per mm² of die area? Why is the second number not what you pay for your logic?</summary>

$8,000 / 1,000 = $8.00 per die. $8,000 / 20.12 mm² = $397.6 per mm² of die area. The usable core is 12.92 mm², so your logic area is smaller than the die: the seal ring and the pad ring take area. On core area the price is $8,000 / 12.92 = $619 per mm². In both cases you are buying a slot and 1,000 dies, so a design that needs 8 mm² pays the same as one that needs 12.

</details>

<details><summary>3. Your design hardens to 3.1 mm² of core in GF180MCU. Which wafer.space slot is the smallest that can hold it, and what would the cost be with chip-on-board packaging?</summary>

The quarter slot's usable core is 1.73 mm², too small. The 0.5 × 1 slot has 4.46 mm² and the 1 × 0.5 slot has 5.02 mm². Either holds 3.1 mm² before margin, and costs $5,000 + $1,500 = $6,500 for 1,000 packaged parts, or $6.50 each. A design at 3.1 mm² in a 4.46 mm² core is at 70 % utilisation of the core, about 3.1 / 4.46 = 0.695, which leaves a margin for the tool to route. Chip-on-board packaging requires the default pad ring.
</details>

<details><summary>4. Why can a Tiny Tapeout tile cost less than a few hundred euros while Europractice's GF180MCU price is 913 €/mm² with a 6 mm² minimum?</summary>

They sell different things. A Tiny Tapeout tile is a small share (0.056 mm² on GF180MCU) of a chip whose fixed costs, test harness and packaging are shared among hundreds of designs, and the buyer receives one chip on a kit. Europractice sells area on a foundry run: you submit a complete design of at least 6 mm², and the minimum charge alone is 5,478 € standard. Per mm², the tile is more expensive (70 € / 0.0557 mm² is about 1,260 €/mm²), but the total is small because the area is small.
</details>

<details><summary>5. A teammate proposes to estimate your tape-out cost as "wafer price divided by dies per wafer". What does that leave out, and what is the upper bound on dies for a 1 cm² die on a 300 mm wafer?</summary>

It leaves out the NRE (masks, tools, IP, team), packaging, test, yield loss, and the shuttle or lot overhead. The area of a 300 mm wafer is π × 150² = 70,686 mm², so at most 70,686 / 100 = 706 dies of 1 cm² fit, before counting edge loss (partial dies at the rim cannot be used) and yield, so the real number of good dies is lower.
</details>

<details><summary>6. You find a blog post that says a free Google-sponsored shuttle is open for open-source GF180MCU designs. What do you check before you plan around it?</summary>

The date and the program's own page. The Google and Efabless GF180MCU shuttle GFMPW-0 ran from late 2022 and delivered chips in June 2023 (per wafer.space), and Efabless shut down on or before 1 March 2025. Today's route to GF180MCU silicon is through wafer.space, Tiny Tapeout and Europractice, each with its own price and deadline. Check the current page, the deadline, the deliverable and the price basis.
</details>

## Go deeper

**Do this first.** Take any small design you wrote for the FPGA chapters (a UART or a counter with a seven-segment decoder), put it in the Tiny Tapeout Verilog template, and let the GitHub action harden it with LibreLane. Read the utilisation, timing and DRC reports it produces. This costs nothing until you submit, and it teaches the whole flow. Then run the same design through the wafer.space project template locally (it uses a Nix shell and `make librelane`, per its README) and compare the area it uses with the tile and slot sizes in this chapter.

**A first-tape-out roadmap.**

1. Write the design and a cocotb or Verilog testbench that checks results automatically. Simulate it at RTL.
2. Harden it with LibreLane on the process you will use. Fix timing, DRC and LVS. Read every warning.
3. Run gate-level simulation of the final netlist and compare it with the RTL results.
4. Pick the program by area, process and deadline. Use the reading order above, and the date on the page.
5. Submit, then use the wait to build the board, firmware and test plan that will show whether the chip works.
6. When the chip arrives, run the tests and write down what matches and what does not. That write-up is your portfolio piece.

**Read.** The program pages in the sources are the primary documents. For the cost side, read the Semiconductor Engineering article by Bailey for how cost estimates are made, and then read the SemiAnalysis article for the mask-cost argument, keeping their date and method differences in mind. For the open flow, the LibreLane documentation and the OpenROAD documentation describe each step.

**Where this goes next.** The final chapter maps the roles and the learning paths that lead to this work.
