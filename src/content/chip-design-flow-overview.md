---
title: The chip design flow, from RTL to GDSII
summary: The digital ASIC flow step by step, from specification to bring-up, what each step reads and writes, where failures send the work back, how it differs from the FPGA flow, and where the time and money go.
level: intermediate
minutes: 25
format: lessons
prerequisites: [fpga-architecture-and-flow, clocks-and-timing, designing-an-ai-accelerator]
needs:
  - synthesis turns RTL into gates, and place and route puts them on a chip and wires them | fpga-architecture-and-flow
  - setup time, slack and the critical path between flip-flops | clocks-and-timing
  - RTL written in Verilog, and testbenches that check it | simulation-testbenches-waveforms
  - tape-out, foundries, masks and the cost of a spin | big-picture
  - targets for speed, power and area worked out from a workload | designing-an-ai-accelerator
reviewed: 2026-11-30
sources:
  - LibreLane documentation (successor to OpenLane 2; the Classic flow and the newcomer tutorial with its run-directory layout) | https://librelane.readthedocs.io/en/latest/getting_started/newcomers/index.html
  - OpenLane 2 repository (README: tools used, "Classic" RTL-to-GDSII flow, development moved to LibreLane) | https://github.com/chipfoundry/openlane2
  - OpenROAD project repository (RTL-to-GDS stages, license) | https://github.com/The-OpenROAD-Project/OpenROAD
  - LEF/DEF 5.8 Language Reference, LEF syntax (Cadence, distributed by Si2) | https://coriolis.lip6.fr/doc/lefdef/lefdefref/LEFSyntax.html
  - LEF/DEF 5.8 Language Reference, DEF syntax | https://coriolis.lip6.fr/doc/lefdef/lefdefref/DEFSyntax.html
  - Process design kit (what a PDK contains) | https://en.wikipedia.org/wiki/Process_design_kit
  - SPEF (Standard Parasitic Exchange Format, IEEE 1481) | https://en.wikipedia.org/wiki/Standard_Parasitic_Exchange_Format
  - GDSII (layout stream format) | https://en.wikipedia.org/wiki/GDSII
  - OpenSTA repository (formats read by an open static timing analyser: Liberty, SDC, SPEF, Verilog) | https://github.com/The-OpenROAD-Project/OpenSTA
  - SkyWater SKY130 open PDK repository | https://github.com/google/skywater-pdk
  - IHP Open Source PDK repository (SG13G2) | https://github.com/IHP-GmbH/IHP-Open-PDK
  - GF180MCU open PDK repository (archived) | https://github.com/google/gf180mcu-pdk
  - 2024 Wilson Research Group IC/ASIC functional verification trend report (Siemens EDA white paper, H. Foster) | https://static.sw.cdn.siemens.com/siemens-disw-assets/public/1NyfMZJ3nuPhMGQCGFDITG/en-US/ic-asic-functional-verification-trend-report-wp-86424-d3.pdf
  - Strengthening the Global Semiconductor Value Chain (SIA and BCG, April 2021) | https://www.semiconductors.org/wp-content/uploads/2021/05/BCG-x-SIA-Strengthening-the-Global-Semiconductor-Value-Chain-April-2021_1.pdf
  - In-Datacenter Performance Analysis of a Tensor Processing Unit (Jouppi et al., ISCA 2017) | https://arxiv.org/abs/1704.04760
---

## Why this matters

You can write RTL and size an accelerator. This chapter is the map of what comes next: how tools turn your RTL into a file a factory can print, what each step hands to the next, and why a bug costs more the later it is found. The next chapters each zoom into one part of this map.

## What you will be able to do

- Name the steps from specification to bring-up, and the file each one hands on.
- Say where a failure sends the work back, and why late bugs cost most.
- Tell the ASIC flow from the FPGA flow, and read the output of an open-source run.

## From RTL to a chip, step by step

An **ASIC** (application-specific integrated circuit) is a chip built for one job. Its flow is a chain of steps: **synthesis** turns your RTL into a **netlist** of **standard cells** (ready-made gates from the foundry), the back end places and wires them, and **sign-off** checks prove the layout is right before tape-out.

```figure
id: asic-flow-diagram
kind: interactive
what: The digital ASIC flow as one column of eighteen clickable steps in four groups, front end (specification, architecture, RTL design, verification, synthesis, test insertion), back end (floorplan, placement, clock tree, routing), sign-off (timing, power and IR drop, DRC and LVS, tape-out) and after tape-out (masks and fabrication, wafer test and packaging, final test, bring-up), with a dashed tape-out line. Clicking a step, or Next and Back, shows what it reads, what it writes, the question it answers and the chapter that teaches it.
teaches: The flow is a chain of file hand-offs, each step answering one question, and tape-out divides changing files from making chips.
```

<details class="more"><summary>More detail: every step, what it reads and writes, and how the steps overlap</summary>

| Step | Reads | Writes | Question it answers |
|---|---|---|---|
| Specification and architecture | Requirements, workload analysis | Architecture document, block list, interface definitions | What are we building, and what are its targets for speed, power and area? |
| RTL design | Architecture | RTL (Verilog or SystemVerilog) | What does each clock cycle do? |
| Lint and clock-domain-crossing (CDC) checks | RTL | Warnings and waivers | Is the RTL free of coding errors that will break simulation, synthesis or timing? Do signals that cross between unrelated clocks do so safely? |
| Verification | RTL, testbenches, assertions | Pass/fail results, coverage | Does the RTL do what the specification says? |
| Logic synthesis | RTL, Liberty library, SDC constraints | Gate-level netlist | Which library cells implement this logic, and does the estimate meet timing? |
| DFT insertion (design for test) | Netlist | Netlist with scan chains and test logic | Can the manufactured chip be tested for defects? |
| Floorplanning | Netlist, LEF, constraints | Die and core size, macro and I/O positions, power grid | Where does each block go, and how is power delivered? |
| Placement | Floorplan, netlist | Position for every cell | Where does each cell sit so that wires are short and timing holds? |
| Clock-tree synthesis (CTS) | Placed design, clock definition | Buffered clock network | Does the clock reach every flip-flop at nearly the same time? |
| Routing | Placed design | Wires and vias on every metal layer | Are all nets connected without breaking the design rules? |
| Parasitic extraction | Routed layout | SPEF | How much resistance and capacitance do the real wires add? |
| Static timing analysis (STA) | Netlist, SPEF, Liberty, SDC | Timing reports | Does every path meet setup and hold at every corner? |
| Power and IR-drop analysis | Layout, activity | Power and voltage-drop reports | Is the supply good enough at every cell? |
| Physical verification | GDSII or layout database, PDK rule decks | DRC and LVS reports | Does the layout obey the manufacturing rules (DRC), and does it match the netlist (LVS)? |
| Sign-off and tape-out | All of the above | Final GDSII or OASIS | Is every check clean, so that masks may be made? |
| Masks and fabrication | GDSII | Masks, then wafers | The foundry prints every layer |
| Wafer test, dicing and packaging | Wafers, test patterns | Packaged chips | Which dies work, and how do they reach a board? |
| Final test | Packaged chips | Tested, sorted parts | Did packaging break anything? |
| Bring-up | First chips on a board, software | A working system or a bug list | Does the real chip behave like the simulations? |

The steps after tape-out belong to the foundry and the test and packaging houses, not the design team. They have their own chapters later in this part.

**Front end and back end.** The front end works with logic: architecture, RTL, verification, synthesis and the netlist. The back end (physical design) works with geometry: floorplan, placement, clock tree, routing, extraction and the physical checks. The boundary is the gate-level netlist; where DFT insertion falls varies between teams.

**Overlap.** Floorplanning, placement, CTS and routing are often run as one sequence in a single tool. Timing analysis is not one step but a check that runs after synthesis, placement, CTS and routing, getting more accurate as the real wires become known. Verification starts as soon as there is RTL and runs until tape-out.

**Analog blocks** such as PLLs and SerDes are not made this way. They are designed by hand at the transistor level and dropped in as pre-built blocks, and have their own chapter.

</details>

## Every hand-off is a file

You write the RTL and the **SDC** file (Synopsys Design Constraints: the clock period and input and output delays). The foundry's **PDK** (process design kit) supplies cell timing in **Liberty** files and cell shapes in **LEF** files. Tools write the rest, ending in **GDSII**: the polygons of every layer.

```figure
id: file-format-chain
kind: interactive
what: Nine file boxes on the left, coloured by who makes them (RTL and SDC from you; Liberty, LEF and the rule decks from the PDK; gate netlist, DEF, SPEF and GDSII from tools), and six tool boxes on the right (synthesis, place and route, extraction, timing and power, DRC and LVS, the foundry's mask shop). Faint lines join every file to the tools that read it (solid) or write it (dashed). Clicking a file highlights its writer and readers and says what it holds; clicking a tool shows its inputs and outputs.
teaches: Which file goes into which tool, that Liberty and LEF come from the PDK while RTL and SDC come from the designer, and that no single file holds the whole design.
```

<details class="more"><summary>More detail: the file formats, a short SDC file, and what a PDK holds</summary>

| Extension | Name | What it holds | Written by | Read by |
|---|---|---|---|---|
| .v, .sv | Verilog, SystemVerilog | RTL, or after synthesis a gate-level netlist (instances of library cells and their connections) | Designers; synthesis | Everything |
| .sdc | Synopsys Design Constraints | Timing intent in Tcl: clock definitions, input and output delays, false and multicycle paths | Designers | Synthesis, place and route, STA |
| .lib | Liberty | Per-cell timing, power and function: delay tables, setup and hold, leakage, pin capacitances, area | Library vendor | Synthesis, STA, optimisation in place and route |
| .lef | Library Exchange Format | Technology LEF: layers, vias, spacing rules, placement sites. Cell LEF: each cell's size and pin shapes, with obstructions (an abstract view, not the full geometry) | PDK | Place and route |
| .def | Design Exchange Format | Design data at any point in the layout: die area, rows, component locations, pins, nets and their routing | Place and route | Place and route, viewers |
| .spef | Standard Parasitic Exchange Format | Extracted resistance and capacitance of every net, in ASCII, no inductance | Extraction | STA, power analysis |
| .gds, .oas | GDSII, OASIS | The final geometry: polygons on numbered layers, in a hierarchy of cells | Layout tools | Physical verification, mask making |

LEF and DEF are complementary: LEF describes the library (what a cell looks like), DEF the design (where each instance sits). The LEF/DEF reference says to read the technology LEF first. GDSII is a binary hierarchical format in which geometry is tagged with a layer number and a data type; OASIS (the SEMI P39 standard) was designed as a smaller successor, by a factor that varies by design. GDSII remains the default in open-source flows and for IP delivery, and some tools keep their own databases (OpenROAD's .odb is one) for speed.

A minimal SDC file for a design with one clock, in the library's time unit (usually nanoseconds, so 2.0 is a 500 MHz clock):

```tcl
create_clock -name clk -period 2.0 [get_ports clk]
set_input_delay -clock clk 0.5 [get_ports data_in]
set_output_delay -clock clk 0.5 [get_ports data_out]
```

**The PDK** is the foundry's package for designing in one manufacturing process: everything you may draw and how it will behave. Specific kits differ, but a PDK typically holds:

| Item | What it is | Used by |
|---|---|---|
| Device models | SPICE-style simulation models for transistors, resistors, capacitors | Analog and library design, sign-off simulation |
| Design rules and rule decks | Minimum widths, spacings and enclosures per layer, and the DRC, LVS and antenna decks that check them | Physical verification, routers |
| Technology files | Layer definitions, display colours, layer stack, extraction data | Layout viewers, extraction, place and route |
| Standard-cell libraries | Logic cells as Liberty (.lib), LEF, GDSII and netlists | Synthesis, place and route, STA, LVS |
| I/O cells and memory | Pads, ESD cells, SRAM compilers or macros | Floorplan, full chip |

For a leading-edge process the PDK is normally available only under a signed agreement with the foundry, which is why open PDKs matter for learning. As described by their own repositories in November 2026: **SkyWater SKY130** (130 nm, five metal layers plus a local-interconnect layer, 1.8 V core and 5 V I/O) is Apache-2.0, but its README still calls the release an experimental preview for test chips, without external support from Google. The **GF180MCU** repository (180 nm) is archived and read-only; a later repository for its gf180mcuD variant says its changes went upstream to the open_pdks project. **IHP SG13G2** (130 nm BiCMOS, 5 thin and 2 thick metal layers) is active, and IHP classes it as early access, not yet for production. All three are old processes, far from AI-accelerator nodes, but their files use the same formats.

</details>

## Checks send work backwards

Some steps only check. **STA** (static timing analysis) computes the slack of every path without simulating. **DRC** (design-rule check) tests the layout against the factory's rules. **LVS** (layout versus schematic) tests that the layout matches the netlist. A failure sends work back, and every step from the fix onward runs again.

```figure
id: flow-failure-loops
kind: interactive
what: The same eighteen-step column. Red exclamation marks sit on the steps that notice five failures, a setup violation after routing (at timing), routing that cannot finish (at routing), a DRC spacing error and an LVS net mismatch (at DRC and LVS), and a gate-level test that fails (at synthesis). Clicking one draws green arrows back to the steps where it can be fixed, numbered cheapest first; clicking a number highlights the steps that must run again and explains the fix.
teaches: A check never changes the design; it sends the work back to the earliest step that can fix it, and the fix closest to the check is the cheapest that works.
```

<details class="more"><summary>More detail: the four loops, engineering change orders, and three failures worked through</summary>

- **Timing loop.** Synthesis uses estimates of wire delay. After placement and routing, real wires are known and some paths fail. The fix may be in the constraints, in sizing and buffering, in the floorplan, or in the RTL (a pipeline stage). The chapter on timing closure covers it.
- **Verification loop.** A bug found late is fixed in the RTL, which sends the design back through synthesis.
- **Physical-rule loop.** DRC or antenna violations send the design back to routing.
- **Congestion loop.** If routing cannot finish because too many wires want the same region, you lower the utilisation, move blocks or change the RTL structure.

A change after routing does not always re-run everything. An **engineering change order (ECO)** is a small, targeted netlist change patched into the existing layout, keeping most of it as it was.

**Three failures, and where each fix belongs:**

1. *A path through a multiplier fails setup after routing, by a margin the post-synthesis report did not show.* Synthesis used estimated wire delay; routing added the real delay. In order of cost: correct the constraints if they were wrong, resize or buffer in the timing-repair steps, move the blocks closer in the floorplan, or add a pipeline stage to the RTL. Only the last changes behaviour, so it needs verification again and changes the latency the rest of the design sees.
2. *LVS reports that the layout has one more net than the netlist.* LVS compares the circuit extracted from the layout with the netlist. More nets usually means an open (a broken connection); fewer means a short. It can also be a cell or pin the netlist does not contain. Look at the LVS log and the layout, not the RTL.
3. *A random test that passed on the RTL fails on the gate-level netlist.* If synthesis worked, the two should agree. Common causes are RTL that simulates differently from what synthesis builds (an uninitialised value, an incomplete sensitivity list) or a timing check violated in a simulation with delays. The fix is in the RTL or the testbench; an equivalence check of RTL against netlist shows which side is wrong.

The pattern: find the step that first sees the failure, then the earliest step that can fix it at the lowest cost.

</details>

## A bug costs more the later it is found

A logic bug lives in the RTL, so fixing it re-runs every step from the RTL to wherever the project has got to. After tape-out that adds new **masks** (the stencils each layer is printed through) and another trip through the fab: about 12 weeks, or 14 to 20 for advanced processes.

```figure
id: late-bug-cost
kind: interactive
what: The eighteen-step column with "bug written here" on the RTL step and a red bug on a track beside the column. Dragging the bug (or using the arrow keys) moves it from verification down to bring-up, the point where the bug is noticed. Every step from RTL design to that point is shaded, and a bracket counts them (2 at verification, 8 at routing, 12 at tape-out, 16 at bring-up). Past the tape-out line the panel turns red and adds new masks and about 12 weeks in the fab, or 14 to 20 weeks for advanced processes.
teaches: The rework for a logic bug grows with every step the project has passed, and after tape-out it adds masks and months, not just re-runs.
```

<details class="more"><summary>More detail: where the fab times come from, and the options after tape-out</summary>

The SIA and BCG report (2021) gives the wafer fabrication **cycle time** as "about 12 weeks, but it can take up to 14-20 weeks to complete for advanced processes", across 400 to 1,400 process steps depending on the product. Mask making comes before that, and packaging and test after it.

A bug found after tape-out leaves three choices: make new masks (a **respin**), work around the bug in software or firmware, or ship with the feature disabled. Which one is chosen depends on how bad the bug is and what the schedule allows. The drawing counts steps, not money or days, because those vary too much between projects to give one sourced number.

</details>

## FPGA and ASIC flows share a front end

You met the FPGA flow: synthesis, place and route, bitstream. An ASIC flow starts the same way, but no chip exists yet. You choose its size, build its clock network and power wiring, prove the layout can be made, then wait for the factory.

```figure
id: fpga-vs-asic-flow
kind: interactive
what: Two lanes, FPGA and ASIC, in nine clickable rows, RTL and verification (one shared box), synthesis maps to, placement, clock network, routing, final checks, output, making it, and a bug found later. A dashed tape-out line crosses only the ASIC lane, before the rows for making the chip and fixing a later bug, which are shaded red on the ASIC side. Clicking a row shows both flows' full descriptions side by side.
teaches: The two flows share their front end, but an FPGA already exists, so its flow ends in a file you load, while an ASIC flow builds the chip itself and ends behind tape-out.
```

<details class="more"><summary>More detail: why ASIC teams use FPGAs anyway</summary>

The same RTL can run on an FPGA long before the ASIC exists. Teams use FPGA prototypes to run real software at speeds simulation cannot reach, and to start the compiler and driver work early.

A prototype proves the logic, not the chip. It runs at the FPGA's clock rate, with the FPGA's timing, power and memories, so it says nothing about whether the ASIC meets timing at its target clock, fits its power budget, or passes DRC and LVS. Those come only from the ASIC flow's own sign-off.

When does each win? The chapter on FPGAs and the big-picture chapter compare cost: an FPGA has no one-time mask and design cost of its own but costs more per unit and runs slower; an ASIC pays a large one-time cost and wins at volume.

</details>

## Where the time and the money go

Most of the effort is checking. In a 2024 survey of 597 chip projects, design engineers spent 49 % of their time on verification, 75 % of projects finished late, and only 14 % worked at first silicon. One design costs tens of millions of dollars; a flagship, over a billion.

```figure
id: asic-project-outcomes
kind: interactive
what: A grid of one hundred dots under three clickable tabs. First silicon colours 14 dots green (worked at first silicon) and 86 as needing another spin; Schedule colours 75 as behind schedule; Designers' time turns the dots into squares, 49 for verifying and 51 for designing. Below, a log axis from $10 million to $10 billion with two clickable bands, $20 million to $200 million for a derivative or simpler chip and over $1 billion for a flagship phone system-on-chip. A panel gives each number's source.
teaches: Checking takes about half of a designer's time, yet most projects still need a respin and finish late, and one design costs tens of millions to over a billion dollars.
```

<details class="more"><summary>More detail: the survey and the cost report</summary>

**The survey** is the 2024 Siemens EDA and Wilson Research Group functional verification study (597 eligible participants). Siemens designed and analysed it. Its findings for IC and ASIC projects: 14 % reached first-silicon success, the lowest in the twenty years tracked; "logic or functional flaws" remain the leading cause of respins; 75 % of projects were behind schedule, against a historical figure of about 66 %; and design engineers spent 49 % of their time on verification and 51 % on design. Verification engineers spent more time debugging than on any other task. These are survey answers, not measurements.

**The costs** come from the SIA and BCG report (2021). A state-of-the-art system-on-chip for a flagship phone "could well exceed $1 billion" to develop; derivatives that reuse much of a prior design, or simpler chips on mature processes, "would cost just $20 million to $200 million". Developing a complex SoC "requires several years of effort by a large team of hundreds of engineers". Fast is possible for a narrow, urgent chip: Google's first TPU was "designed, verified, built, and deployed in datacenters in just 15 months" (Jouppi et al., 2017).

</details>

## Run the flow on your laptop

Open-source tools run the whole flow on small designs: **Yosys** synthesises, **OpenROAD** places, routes and checks timing, **Magic** and **KLayout** check the layout, and **LibreLane** runs them in order. Each run leaves a folder, and engineers read it in a fixed order.

```figure
id: run-directory-annotated
kind: interactive
what: The folder tree of one LibreLane run, runs/RUN_2023-12-27_16-59-15/ holding error.log, warning.log and info.log, resolved.json, numbered step folders (18-openroad-tapendcapinsertion with its state_in.json and state_out.json, 52-magic-drc, a Netgen LVS folder, a post-route timing folder) and final/ with metrics.csv, metrics.json and the gds, def, lef, odb and spef views. Numbered badges 1 to 5 mark the reading order; clicking any line explains it and highlights its place in the five-step reading list.
teaches: Where to look first when a run fails, and where the sign-off results live when it passes.
```

<details class="more"><summary>More detail: the open tools, the Classic step list, and reading a run</summary>

| Tool | What it does |
|---|---|
| Yosys | RTL synthesis: reads Verilog, maps to cell libraries; also formal and equivalence checks |
| OpenROAD | Floorplan, placement, clock-tree synthesis, routing and finishing in one application, with a GUI |
| OpenSTA | Static timing analyser inside OpenROAD; reads Verilog, Liberty, SDC and SPEF |
| Magic | Layout tool, used for DRC, GDSII output and extraction |
| KLayout | Layout viewer and editor, used for viewing, DRC scripts and XOR comparison of layouts |
| Netgen | Compares netlists (LVS) |
| Verilator | Verilog and SystemVerilog lint and simulation |
| OpenLane 2 and LibreLane | Scripts and configuration that chain the tools above; OpenLane 2's repository says development moved to LibreLane, its successor |

LibreLane does no design step itself: it calls the tools, snapshots the design after each step, and writes the results to a folder. Commercial flows use tools from the large EDA (electronic design automation) vendors, such as Synopsys Design Compiler or Cadence Genus for synthesis, Cadence Innovus or Synopsys IC Compiler II for place and route, and Synopsys PrimeTime or Cadence Tempus for timing sign-off.

**The Classic flow** in OpenLane 2's documentation runs, in order: `Verilator.Lint` and its checkers; `Yosys.Synthesis`; SDC and macro checks and `OpenROAD.STAPrePNR` (timing before place and route); `OpenROAD.Floorplan`, tap cells, `OpenROAD.GeneratePDN` (the power grid), I/O placement, `OpenROAD.GlobalPlacement` and `OpenROAD.DetailedPlacement`, `OpenROAD.CTS`, `OpenROAD.GlobalRouting` and `OpenROAD.DetailedRouting`, with repair steps between; antenna repair, fill, `OpenROAD.RCX` (extraction) and `OpenROAD.STAPostPNR`; then stream-out from Magic and KLayout, `KLayout.XOR`, `Magic.DRC`, `KLayout.DRC`, `Netgen.LVS`, and optionally `Yosys.EQY` equivalence checking. It has no scan insertion and no CDC analysis: an open flow is for learning and small designs, not a copy of a commercial sign-off flow.

**Reading a run** (from the LibreLane newcomer tutorial; check the documentation for your version):

1. **Did it finish?** Read `error.log` and find the last numbered step. A flow stops at the first failing step.
2. **Open the failing step's folder.** Its log has the tool's own messages; `state_in.json` shows what it started from, so you can tell whether the step failed or was handed a bad design.
3. **If it finished, sign-off first:** the DRC reports from Magic and KLayout, the Netgen LVS log (success ends with "Circuits match uniquely."), and the post-route timing `summary.rpt`, with worst setup and hold slack for each corner.
4. **Then the metrics** in `final/metrics.csv`: cell count, utilisation, wire length, power.
5. **Then the layout**, in KLayout or the OpenROAD GUI.

</details>

## Common mistakes

- **Treating the flow as one pass.** Checks send work back; plan for the loops.
- **Confusing synthesises with meets timing.** Synthesis estimates the wires. Timing holds only after routing.
- **Looking for everything in one file.** Timing is in Liberty, cell shapes in LEF, positions in DEF, polygons in GDSII.
- **Trusting an FPGA prototype for the ASIC.** It proves the logic, not the chip's timing, power or layout.
- **Reading only the last line of a log.** The first error matters; later ones usually follow from it.

## Check yourself

<details><summary>1. A path meets timing after synthesis but fails setup after routing. Why, and what is the cheapest fix to try first?</summary>

Synthesis only estimates wire delays; after routing the real wires are known and this path turned out slower. The cheapest fix is the one closest to the timing check: resize cells or add buffers in place and route, which changes no behaviour. Moving blocks in the floorplan costs more, and adding a pipeline stage to the RTL costs most, because it changes the latency and the whole flow from RTL, including verification, runs again.
</details>

<details><summary>2. For each file, say whether you, the PDK or a tool makes it: the Liberty file, the SDC file, the gate-level netlist, the SPEF file.</summary>

Liberty comes from the PDK (the cell library). SDC is yours: it states the timing you want. The netlist is written by synthesis. SPEF is written by the extraction tool from the routed layout.
</details>

<details><summary>3. A logic bug is noticed during verification on one project and during bring-up on another. What must each project redo?</summary>

In verification: fix the RTL and verify again, two steps, and only files change. In bring-up: fix the RTL and run every step again to tape-out and beyond (16 steps in the drawing), plus new masks and another trip through the fab of about 12 weeks, or 14 to 20 for an advanced process. The alternative is a software workaround.
</details>

<details><summary>4. Why does LVS take the GDSII and the netlist, not the RTL?</summary>

LVS checks that the layout matches the circuit it is meant to be. It reads the circuit back out of the layout's polygons and compares it with the netlist of cells and nets. RTL has no cells and no polygons, so there is nothing to compare it with. Whether the netlist matches the RTL is a separate check, done before layout.
</details>

<details><summary>5. Your accelerator runs correctly on an FPGA prototype at 100 MHz. What does that prove about the ASIC, and what does it not?</summary>

It proves the logic works with real software. It does not prove the ASIC meets timing at its own clock, stays within its power budget, or passes DRC and LVS: the FPGA has its own prebuilt clock network, wiring and timing. Those come only from the ASIC flow's sign-off.
</details>

<details><summary>Challenge (uses More detail): 6. In a LibreLane run, the last step folder is global routing and error.log is not empty. Is the design ready for DRC? Where do you look first?</summary>

No. Detailed routing, extraction, post-route timing, stream-out, DRC and LVS all come after global routing, and the flow stopped before them. Read `error.log` and the global-routing step's own log (for example, nets that could not be routed because of congestion). Then check that step's `state_in.json` to see what placement and the clock tree handed over, to decide whether the cause is in routing or earlier.
</details>

## Go deeper

**Run a design end to end.** Follow the LibreLane newcomer tutorial on its `pm32` example (a 32-bit parallel multiplier). Then read the run folder in the order above and open the layout in KLayout.

**Read the evidence.** The 2024 Wilson Research Group report (under Sources) is short and has the respin and schedule charts.

**Next chapter:** RTL design that synthesises well, the first step of this map in depth.
