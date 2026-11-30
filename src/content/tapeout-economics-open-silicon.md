---
title: Tape-out, cost and open-source silicon
summary: What tape-out commits you to, where a chip's money goes and when it pays back, how shared-wafer shuttles let one person make a real chip, and the open tools and programmes you can use today (checked 30 November 2026).
level: advanced
minutes: 20
format: lessons
prerequisites: [chip-design-flow-overview, physical-design-reading-layouts, timing-closure-signoff]
needs:
  - tape-out, and NRE spread over the chips you make | big-picture
  - the flow from RTL to a GDSII layout file | chip-design-flow-overview
  - a PDK, the foundry's kit of rules, cells and models | chip-design-flow-overview
  - design-rule and layout-versus-schematic checks before tape-out | timing-closure-signoff
  - masks, reticles and wafers | manufacturing-lithography
reviewed: 2026-11-30
sources:
  - Tiny Tapeout, shuttle runs page (checked 2026-11-30) | https://tinytapeout.com/runs/
  - Tiny Tapeout, FAQ (checked 2026-11-30) | https://tinytapeout.com/faq/
  - Tiny Tapeout, price calculator (checked 2026-11-30) | https://app.tinytapeout.com/calculator
  - Tiny Tapeout, analog specs (checked 2026-11-30) | https://tinytapeout.com/specs/analog/
  - Tiny Tapeout, news, Efabless shuts down, Tiny Tapeout will continue (1 March 2025) | https://tinytapeout.com/news/efabless-shutsdown/
  - Tiny Tapeout, news, ChipFoundry Sky130 shuttle confirmed (26 June 2025) | https://tinytapeout.com/news/sky130-confirmed/
  - Tiny Tapeout, tt-support-tools, per-process tile sizes (tech/*/tile_sizes.yaml) | https://github.com/TinyTapeout/tt-support-tools
  - Tiny Tapeout, Verilog project template for the SKY130 (ChipFoundry) shuttles | https://github.com/TinyTapeout/ttsky-verilog-template
  - Venn, Review of 2025 and goals for 2026 (Zero to ASIC Course, 4 January 2026) | https://www.zerotoasiccourse.com/post/year_update_2025/
  - wafer.space, pricing and slot sizes for GF180MCU Run 3 (checked 2026-11-30) | https://wafer.space/price.html
  - wafer.space, GF180MCU project template (README) | https://github.com/wafer-space/gf180mcu-project-template
  - wafer.space, GFMPW-0, the Google and Efabless GF180MCU open shuttle | https://wafer.space/google-gf180mcu-mpw0/
  - ChipFoundry, chipIgnite shuttle price and schedule (checked 2026-11-30) | https://chipfoundry.io/
  - Europractice, schedules and prices 2026 (checked 2026-11-30) | https://europractice-ic.com/schedules-prices-2026/
  - IHP, MPW schedule and price list (checked 2026-11-30) | https://www.ihp-microelectronics.com/services/research-and-prototyping-service/mpw-prototyping-service/schedule-price-list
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

An AI chip is real only after **tape-out**, and its cost decides who can build one. A leading-edge accelerator costs tens of millions of dollars before the first chip exists. A small design on an old process can be made for a few hundred euros. This chapter is the arithmetic behind both, and your route to a first chip.

## What you will be able to do

- Split a chip's cost into once-per-design and per-chip parts, and work out a break-even volume.
- Explain how a shared-wafer shuttle makes a chip affordable, and price a small design on today's routes.
- Plan a first tape-out with free tools and an open process kit.

## Tape-out is a one-way door

**Tape-out** is sending the final layout file (GDSII: the shapes on every layer) to the foundry. Before it, the design is files you can edit. After it, a bug costs a workaround or a **spin**: new masks and another run through the factory.

```figure
id: tapeout-timeline
kind: interactive
what: Eight stage bars on a timeline with no time scale, from RTL and verification and physical design and signoff (blue, before tape-out) to mask making, wafer fabrication, dicing and packaging, first silicon and bring-up, qualification and volume production (brown, after tape-out). An orange tape-out line divides "files, editable" from "silicon, fixed". A red bug is dragged along a track at the bottom; after the line a dashed red spin arrow loops back from bring-up to the design, labelled "new masks, run the factory again". Clicking a stage shows what happens in it.
teaches: Tape-out is the point after which the design is physical, so a bug found later costs a workaround or a spin.
```

<details class="more"><summary>More detail: what happens after the file leaves</summary>

The name comes from the era when the data went to the factory on magnetic tape. Today the file (GDSII or the newer OASIS) is uploaded. The foundry checks it, prepares mask data for its process (adding seal rings, test structures and corrections that help small shapes print correctly), makes one photomask per layer and runs the wafers.

The first chips back are **first silicon**. **Bring-up** powers them and checks that they work at all, then validation compares them with the specification. **Qualification** stress-tests them for long life; JEDEC's JESD47 defines a baseline set of stress tests. Then production ramps up.

Because everything after tape-out needs new masks, teams spend their verification effort before it, and decide there which risks to hedge: a spare gate here, a mode bit that can switch a feature off, extra test access.

</details>

## Two kinds of cost

**Non-recurring engineering (NRE)** is paid once per design: the team, **EDA** (electronic design automation) tool licences, licences for bought-in **intellectual property (IP)** blocks, and the mask set. **Unit cost** is paid again for every chip: the wafer, the package and the test.

```figure
id: nre-or-unit-cost
kind: interactive
what: Nine bill cards (engineers' salaries, EDA tool licences, IP licence fee, mask set, writing the test program, wafer per good die, package, tester time per chip, IP royalty) above two bins, "Once per design (NRE)" in orange and "Every chip (unit cost)" in blue. The learner clicks a card, then a bin; placed cards turn green with a tick or red with a cross, and a panel explains each one.
teaches: Which bills are fixed per design and which grow with every chip made.
```

<details class="more"><summary>More detail: how big the NRE is, and why nobody agrees</summary>

Published estimates are orders of magnitude, not quotes:

- SemiAnalysis (July 2022) says a mask set costs "beyond $1M" at 28 nm and "beyond $10M" at 7 nm, and that past 3 nm sets would "push into the $40M range". It reports startups building leading-edge chips on TSMC 7 nm for "$50M to $75M", including software, design and tape-out.
- Semiconductor Engineering (Bailey, October 2023) discusses the widely quoted IBS design-cost chart, in which 28 nm fell from about $85 million to $51 million between its 2014 and 2018 editions and 5 nm was put at $542 million. Bailey says the headline numbers appear inflated, that what they include (software, verification) is often unclear, and that no chip starts from a blank sheet: reuse of IP lowers real costs.

What they agree on is the shape: mask and design costs rise steeply with each process generation. Two things soften it. **Shared wafers** split the mask cost between designs (the shuttle lesson below). **Reuse** replaces design work with a licence fee: memory compilers, high-speed links and CPU cores are usually bought.

The unit cost is the wafer price divided by the good dies on it, plus packaging, test and any per-chip royalty.

</details>

## Break-even: when the NRE is paid back

Each chip sold earns its price minus its unit cost. The NRE is paid back after **NRE ÷ (price − unit cost)** chips. With $50 million of NRE, a $250 price and a $50 unit cost, that is 50,000,000 ÷ 200 = **250,000 chips**.

```figure
id: tapeout-breakeven-plot
kind: interactive
what: A log-log plot of cost per chip ($1 to $100,000) against chips made (1,000 to 10 million). The orange cost-per-chip curve, NRE ÷ chips + unit cost, falls towards a dashed blue unit-cost line; a green price line crosses it at the break-even volume, with the region to the left shaded "loss" and to the right "profit". The learner drags an orange dot on the curve to change the NRE, a green handle to change the price and a blue handle to change the unit cost. Defaults $50 million, $250 and $50 give 250,000 chips; a price at or below the unit cost never breaks even.
teaches: The NRE is spread over every chip, and the break-even volume is NRE divided by the margin per chip.
```

<details class="more"><summary>More detail: build or buy, IP licences and RISC-V</summary>

The same sum decides whether to build a custom chip at all. If a custom chip with NRE N saves s dollars per unit against buying a standard part (a GPU, say), it pays only above N ÷ s units: $10 million at $200 a unit is 50,000 units. These are example inputs, not product data, and the simple model ignores the time value of money and the risk of a spin.

**Business models.** A **fabless** company designs chips and pays a **foundry** to make them; an **integrated device manufacturer (IDM)** owns its fabs. The Wikipedia article on fabless manufacturing (which asks for more citations) dates the model's foundation to TSMC's founding in 1987.

**IP licensing.** A processor core or an interface block can be licensed instead of designed. Licences usually mix an up-front fee (NRE) with a per-chip royalty (unit cost); real terms are private. RISC-V International describes the RISC-V instruction set as royalty-free and open. That removes the instruction-set licence, not the cost of building and verifying a core: RISC-V International publishes specifications, not implementations.

For an AI chip, the matrix engine is where a team differentiates; memory interfaces, high-speed links and the host CPU are usually licensed or reused.

</details>

## A shuttle shares the masks

A mask set costs the same whether it carries one design or forty. A **multi-project wafer (MPW)**, or **shuttle**, puts many designs on one mask set, and each pays for its area. A Tiny Tapeout chip in 2026 carried 90 to 289 designs.

```figure
id: shuttle-tile-share
kind: interactive
what: A shared chip drawn as a ten-by-eight grid of tiles, most in beige (other people's designs) and the learner's project in orange at the top left. Dragging the orange corner claims more tiles, snapping to the shapes the Tiny Tapeout tools support (1x1 up to 8x4). A process switch (SKY130, IHP SG13G2, GF180MCU) redraws the tiles at their real proportions; readouts give the shape, size in µm, area in mm², tile cost at 70 € a tile and the order total with a dev kit (385 €, or 185 € at the reduced individual price).
teaches: On a shuttle you buy area on a shared chip, so a tiny design costs tens of euros of silicon instead of a whole mask set.
```

<details class="more"><summary>More detail: shuttle rules, and Tiny Tapeout on 30 November 2026</summary>

Three things follow from sharing. **You pay per area**, usually with a minimum. **The schedule is fixed**: miss a deadline and you wait for the next run. **The shared parts take room**: on the Google-sponsored, Efabless-run GF180MCU shuttle GFMPW-0 (2022 to 2023), wafer.space reports that the Caravel harness took 55 % of every die, with 40 designs on the reticle.

**Tiny Tapeout** gives each design a fixed interface (clock, reset, 8 inputs, 8 outputs, 8 bidirectional pins). You receive one chip on a breakout board plus a demo board; manufacturing takes 6 to 9 months, per the FAQ. Tile sizes from tt-support-tools:

| Process | 1×1 tile (µm) | Area | 70 € per tile is about |
|---|---|---|---|
| SKY130 (SkyWater 130 nm) | 161.00 × 111.52 | 0.0180 mm² | 3,900 €/mm² |
| IHP SG13G2 (130 nm) | 202.08 × 154.98 | 0.0313 mm² | 2,200 €/mm² |
| GF180MCU (180 nm) | 346.64 × 160.72 | 0.0557 mm² | 1,300 €/mm² |

The per-mm² figure includes a share of the fixed shuttle cost, so it is only a rough comparison. Bigger shapes include the gaps between tiles, so a 2×2 is a little more than four 1×1 areas.

**Prices (calculator, read 30 November 2026):** 70 € a tile, 300 € for the dev kit (100 € at a reduced individual price that "may run out"), 15 € shipping: 385 € or 185 € for one digital tile. Analog designs need two tiles in height (from 140 €); on SKY130 analog pins cost 40 € each for the first two and 100 € each after that.

**Runs (runs page, same date):** TTSKY26d and TTSKY26e close on 30 November 2026 (estimated shipping 25 June 2027); TTGF26c closes on 7 December 2026 (shipping 9 June 2027); the last IHP run closed on 21 September 2026, and TTIHP27a is planned for March 2027.

**Why older articles are wrong.** Efabless, which ran the SKY130 shuttles Tiny Tapeout used, shut down in early 2025; Tiny Tapeout's 1 March 2025 notice paused its SKY130 shuttles. Former Efabless staff started ChipFoundry, which reopened SKY130 shuttles from September 2025 (Tiny Tapeout news, 26 June 2025; Venn, January 2026). The calculator now lists the SKY130 shuttle as "SKY130 (ChipFoundry)".

</details>

## Price a small design, as of November 2026

Each route prices a different thing: tiles, slots of 1,000 dies, a fixed package, or area with a minimum charge. Drag your design's area and compare. The prices were read from each programme's page on 30 November 2026.

```figure
id: shuttle-price-ladder
kind: interactive
what: A draggable orange square on a log scale of design area (0.01 to 20 mm²) above five horizontal bars on a log price axis, each recomputed from the programme's own rule. Tiny Tapeout on GF180MCU (tiles at 70 € plus a 300 € dev kit and 15 € shipping, up to 2.25 mm²), wafer.space GF180MCU Run 3 (the smallest slot whose core holds the design, $3,000 to $8,000 for 1,000 dies), ChipFoundry chipIgnite on SKY130 ($14,950 fixed, up to 15 mm², 100 packaged parts and a board), Europractice GF180MCU (913 € per mm², 6 mm² minimum) and Europractice IHP SG13G2 (7,300 € per mm², 0.8 mm² minimum). Euro bars are blue, dollar bars green; rows the design does not fit turn grey.
teaches: Programmes price different units for different deliverables, so compare by your design's area, and tiles win only for tiny designs.
```

<details class="more"><summary>More detail: every programme, read on 30 November 2026</summary>

| Programme | Process | What the page said on 30 Nov 2026 |
|---|---|---|
| Tiny Tapeout | SKY130, GF180MCU, IHP SG13G2 | SKY runs close 30 Nov 2026, GF 7 Dec 2026; planned runs listed into 2028 |
| wafer.space | GF180MCU (5 metal layers) | Run 3: buy by 9 Dec 2026, clean GDS by 16 Dec 2026, parts ship Q2 2027 |
| ChipFoundry chipIgnite | SKY130 | CI2612 tapes out 7 Dec 2026 (commitment closed 4 Nov); next CI2705, commitment 20 Mar 2027, delivery 3 Nov 2027 |
| Europractice | Many, including GF180MCU and IHP SG13G2 | 2026 price list, with discounts for eligible academic and research members |
| IHP (direct) | SG13G2 and others | 7,300 €/mm² for SG13G2; 40 diced samples by default; open-source runs listed for 2027 and 2028 |

**wafer.space Run 3** (standard prices; the early-bird prices ended 30 September 2026). Each slot gives 1,000 dies. "Usable" is the die minus the seal ring (about 26 µm a side), for a custom pad ring or none; "core" is inside the default pad ring, which is needed only for the chip-on-board packaging add-on ($1,500 a slot, $1.50 a die). A full 200 mm wafer is a $2,000 add-on.

| Slot | Die (mm) | Die area | Usable | Core | Price | Per die |
|---|---|---|---|---|---|---|
| 0.5 × 0.5 | 1.94 × 2.53 | 4.9 mm² | 4.67 mm² | 1.73 mm² | $3,000 | $3.00 |
| 0.5 × 1 | 1.94 × 5.12 | 9.93 mm² | 9.57 mm² | 4.46 mm² | $5,000 | $5.00 |
| 1 × 0.5 | 3.93 × 2.53 | 9.94 mm² | 9.61 mm² | 5.02 mm² | $5,000 | $5.00 |
| 1 × 1 | 3.93 × 5.12 | 20.12 mm² | 19.65 mm² | 12.92 mm² | $8,000 | $8.00 |

**ChipFoundry chipIgnite** lists $14,950 per tape-out: a prebuilt RISC-V system-on-chip, up to 15 mm² of die space with a standard I/O ring, 38 configurable I/Os, 100 packaged parts or bare dies, and a development board.

**Europractice** (2026 list, € per mm², standard and discounted): GF180MCU 913 and 830 with a 6 mm² minimum (so at least 913 × 6 = 5,478 €); IHP SG13G2 7,300 and 6,205 with a 0.8 mm² minimum. Discounts need an academic or research customer in a listed country, a paid Europractice membership and an educational or publicly funded design. IHP and Europractice also run low-cost open-source runs under a signed participation agreement; I found no unit-labelled price for them, so none is quoted. The same list prices GlobalFoundries 22 nm FDSOI at 17,820 €/mm² and 12 nm at 27,500 €/mm²: research prototypes, not production costs.

**Worked example: a 4 mm² design in 180 nm.** Tiles are the wrong unit (about 72 GF180MCU tiles, beyond the largest 4×8 shape). wafer.space's 0.5 × 1 slot (4.46 mm² core) costs $5,000 for 1,000 dies, or $6,500 packaged. Europractice bills the 6 mm² minimum: 5,478 € (4,980 € discounted). On wafer.space the wait is three and a half to six and a half months (clean GDS by 16 December 2026, parts in Q2 2027). The team's time is not in any of these prices.

**Reading any shuttle page:** check the process and the PDK's status, what you receive, die versus usable area and the minimum, the price basis, the dates (some are estimates), the conditions, and the footnotes.

</details>

## The free flow from Verilog to GDSII

Every step from RTL (register-transfer level) code to a file the foundry accepts has a free tool. **LibreLane** (the successor to OpenLane) runs them in order, using an open **PDK** (process design kit: the foundry's rules, cells and models) for SKY130, GF180MCU or IHP SG13G2.

```figure
id: open-flow-pipeline
kind: interactive
what: Nine step boxes from simulation (Icarus Verilog, Verilator, cocotb) through synthesis (Yosys), floorplan and placement, clock tree, routing and timing (OpenROAD with OpenSTA), writing the layout and design-rule checks (Magic, KLayout) to layout versus schematic (Netgen). A dashed orange frame marks the eight steps LibreLane runs. Three PDK pills below (SKY130, GF180MCU, IHP SG13G2) feed every step. Clicking a box or pressing Next shows what the step does and what it hands on; clicking a PDK shows its status.
teaches: Which free tool does each step of the flow you know, and that one PDK feeds them all.
```

<details class="more"><summary>More detail: the tools, the PDKs' status, and what you can build</summary>

LibreLane's source lists what its Classic flow runs, in order: Verilator lint; Yosys synthesis; OpenROAD floorplan, power grid, placement, clock-tree synthesis and routing, each followed by **static timing analysis (STA)**; antenna repair; fill; parasitic extraction; Magic and KLayout stream-out; **design-rule checks (DRC)** in both; **layout versus schematic (LVS)** with Netgen; and an equivalence check with Yosys. OpenROAD started in June 2018 within DARPA's IDEA programme, led by UC San Diego.

What each PDK repository says about itself (read 30 November 2026):

- **SKY130** (SkyWater): an "experimental preview", "not intended to be used for production", though it "should be usable for doing test chips".
- **IHP SG13G2**: "early access", not yet for production; its CMOS-only sibling SG13CMOS5L is "preview". Both Apache 2.0, updated the day before.
- **GF180MCU**: Google's repository is archived (last change May 2023); the wafer.space template uses the open_pdks gf180mcuD build instead.

A preview PDK is a reason to run every check, not to avoid it.

**What you can build:** a complete small digital design (a UART, a CPU core, a small accelerator tile), analog blocks (Tiny Tapeout IHP runs have carried a bandgap reference and a regulator), or a mixed-signal test chip. Not a modern AI chip: 130 to 180 nm is decades behind the leading edge, and the memories are small. The value is the whole loop. Whether a design fits a tile or slot is found by hardening it and reading the area report, not by guessing.

</details>

## Your first chip

Start free: put a design you already wrote into the Tiny Tapeout template, let its GitHub action build the layout, and read the reports. Pay only once every check passes, then use the months of manufacturing to build the bench that will test the chip.

```figure
id: first-chip-path
kind: interactive
what: A road with six numbered stops: design and test, harden it, gate-level simulation, pick a shuttle, wait and build the bench, bring it up. A dashed line after stop three divides "free" from "you pay from here". Clicking a stop shows what to do, its cost and the check that must pass; "Passed, next stop" turns the road green up to the next stop.
teaches: A first tape-out is a sequence of free, checkable steps before any money is spent, and bring-up is planned while the chip is made.
```

<details class="more"><summary>More detail: the roadmap, and the wafer.space template</summary>

1. Write the design and a testbench that checks results by itself (cocotb or Verilog). Simulate the RTL.
2. Harden it with LibreLane on the process you will use. Fix every timing, DRC and LVS error; read every warning.
3. Simulate the final gate-level netlist with the same testbench and compare.
4. Pick the programme by area, process and deadline, using the date on the page.
5. Submit, then build the board, firmware and test plan while you wait.
6. When the chip arrives, run the tests and write down what matched and what did not. That write-up is your portfolio piece.

The Tiny Tapeout Verilog template (for the SKY130 ChipFoundry shuttles) builds the layout with LibreLane in a GitHub action. The wafer.space template runs locally in a Nix shell (`make librelane`), installs the gf180mcuD PDK with Ciel, and tests with cocotb and Icarus Verilog.

</details>

## Common mistakes

- **Trusting an old article.** The programmes changed in 2025 and again in 2026. Read each programme's own page and its date.
- **Comparing price per die across routes.** A $3 die from a 1,000-die slot and a 385 € Tiny Tapeout order buy different things.
- **Forgetting the minimum area.** Europractice bills GF180MCU on at least 6 mm².
- **Guessing that a design fits.** Run it through the flow and read the area report.
- **Skipping checks because the shuttle is cheap.** A design-rule or layout-versus-schematic error wastes the run.
- **Mixing up NRE and unit cost.** An $8 die says nothing about the months of work behind it.

## Check yourself

<details><summary>1. A custom inference chip has $30 million of NRE, sells for $170 and costs $50 to make. What is the break-even volume? What if the price falls to $110?</summary>

Margin = 170 − 50 = $120, so 30,000,000 ÷ 120 = 250,000 chips. At $110 the margin is $60 and break-even doubles to 500,000 chips. If the price fell to $50 or below, the NRE would never be paid back.
</details>

<details><summary>2. Sort these into once per design or every chip: the mask set, the package, an EDA licence, tester time, an IP royalty.</summary>

Once per design (NRE): the mask set and the EDA licence. Every chip (unit cost): the package, tester time and the royalty. An IP licence often has both parts: an up-front fee and a royalty.
</details>

<details><summary>3. A mask set costs millions. How can a Tiny Tapeout tile cost 70 €?</summary>

The mask set, the wafers and the harness are shared among hundreds of designs on one chip, and each pays only for its tiles. The price buys a small area on a shared chip, not a mask set of your own.
</details>

<details><summary>4. A bug is found in first silicon. What are the options, and why are they worse than before tape-out?</summary>

Work around it (in software, or with a spare mode bit left in for that purpose) or do a spin: fix the design, make new masks and run the factory again. Before tape-out the same fix was an edit to files, costing only time.
</details>

<details><summary>Challenge (uses More detail): 5. Your design needs 3.1 mm² of core in GF180MCU and you want chip-on-board packaging. Which wafer.space slot, and what does it cost?</summary>

The quarter slot's core is 1.73 mm², too small. The 0.5 × 1 slot (4.46 mm² core) fits at about 3.1 ÷ 4.46 = 70 % of the core, leaving room to route. Cost $5,000 + $1,500 = $6,500 for 1,000 packaged dies, $6.50 each. Packaging needs the default pad ring, which is why the core area is the one that counts.
</details>

<details><summary>Challenge (uses More detail): 6. A wafer.space full slot costs $8,000 for 1,000 dies of 20.12 mm². What is the price per die and per mm² of die? Why is the second not what you pay for your logic?</summary>

$8,000 ÷ 1,000 = $8.00 per die; $8,000 ÷ 20.12 = about $398 per mm². With the default pad ring only 12.92 mm² is core, so it is about $619 per mm² of logic. And you buy a whole slot: a design needing 8 mm² pays the same as one needing 12.
</details>

<details><summary>Challenge (uses More detail): 7. A teammate estimates tape-out cost as wafer price divided by dies per wafer. What is missing, and at most how many 1 cm² dies fit on a 300 mm wafer?</summary>

It leaves out the NRE (masks, tools, IP, team), packaging, test, yield loss and any shuttle overhead. The wafer's area is π × 150² = 70,686 mm², so at most 70,686 ÷ 100 = 706 dies of 100 mm², before losing the partial dies at the edge and the faulty ones.
</details>

<details><summary>Challenge (uses More detail): 8. A blog post says a free Google-sponsored shuttle is open for GF180MCU designs. What do you check?</summary>

Its date and the programme's own page. GFMPW-0 was a 2022 shuttle that delivered chips in June 2023, and Efabless, which ran it, shut down in early 2025. Today's GF180MCU routes include wafer.space, Tiny Tapeout and Europractice, each with its own price, deadline and deliverable.
</details>

## Go deeper

**Do this first.** Put a design from the FPGA chapters (a UART, or a counter driving a seven-segment display) into the Tiny Tapeout Verilog template and let the GitHub action harden it. Read the area, timing and design-rule reports. It costs nothing until you submit.

**Read.** The programme pages under Sources are the primary documents; check their dates. For cost, read Bailey's article, then SemiAnalysis's mask-cost argument, minding their different dates and methods. For the flow, the LibreLane and OpenROAD documentation.

**Next chapter:** the roles and learning paths that lead to this work.
