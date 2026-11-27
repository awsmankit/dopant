---
title: The chip design flow, from RTL to GDSII
summary: The digital ASIC flow stage by stage, what each stage reads and writes, what a PDK holds, the file formats that connect the stages, and how to read a flow diagram and a flow's log output.
level: intermediate
minutes: 40
prerequisites: [fpga-architecture-and-flow, clocks-and-timing, designing-an-ai-accelerator]
reviewed: 2026-11-27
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
---

## Why this matters

An AI accelerator is a few hundred lines of architecture ideas, then millions of lines of RTL, then billions of transistors. The flow is the machine that turns the second thing into the third, and it decides what you can ask of your design. A 128 × 128 systolic array is an architecture decision, but whether its multipliers run at the clock rate you promised depends on synthesis, placement and routing. As an AI-chip designer you will write RTL whose quality is judged by what the later stages make of it, and you will read the reports those stages produce.

The flow also explains the organisation of a chip company. Architects, RTL designers, verification engineers, physical designers and signoff engineers each own a few stages, and the files passed between them are the interfaces of the team. If you know what each stage reads and writes, you know who to ask, what a failure in a report means, and why a late RTL change is expensive.

This chapter is a map. Later chapters in this part (RTL for synthesis, verification, synthesis and standard cells, physical design, timing closure, test) each zoom in on a region of it.

## What you will be able to do

- Name the stages of the digital ASIC flow in order, and say what each one takes in and puts out.
- Separate front end from back end, and say which loops of the flow repeat and why.
- List what a process design kit (PDK) contains, and tell the open PDKs apart and how mature each is.
- Recognise the file formats of the flow (.v, .sdc, .lib, .lef, .def, .spef, .gds) and say what each one holds.
- Read a flow diagram and the output directory and logs of an open-source run, and find where a failure happened.

## Core ideas

### The flow in one sentence

You describe behaviour in RTL; tools map it to gates from a **standard-cell library**, place those gates on a floorplan, connect them with wires on several metal layers, check that timing, power and manufacturing rules are met, and write the geometry to a file called **GDSII** (or its newer sibling OASIS). That file is what goes to the foundry. This is the **digital ASIC flow** (ASIC means application-specific integrated circuit: a chip made for one purpose, as opposed to a programmable FPGA).

Analog blocks such as PLLs and SerDes are not made this way. They are designed by hand at the transistor level and dropped into the digital design as pre-built blocks. They get their own chapter.

### The stages

```figure
id: asic-flow-diagram
kind: diagram
what: A left-to-right flow diagram with two swim lanes labelled "front end" (specification, RTL, lint and CDC checks, simulation and formal verification, logic synthesis, DFT insertion, pre-layout timing) and "back end" (floorplan, power grid, placement, clock-tree synthesis, routing, parasitic extraction, static timing, power and IR-drop analysis, DRC, LVS, signoff, GDSII tape-out). Boxes carry the file each hands to the next (RTL .v, gate netlist .v, .sdc, .def/.odb, .spef, .gds). Dashed arrows run backwards: from static timing to RTL or constraints, from static timing to placement and routing, from DRC to routing, from verification to RTL.
teaches: The flow is mostly a pipeline of file hand-offs, but the backward arrows (iteration) are where the schedule goes.
```

Each stage below names its input, its output and the question it answers.

| Stage | Reads | Writes | Question it answers |
|---|---|---|---|
| Specification and architecture | Requirements, workload analysis | Architecture document, block list, interface definitions | What are we building, and what are its targets for speed, power and area? |
| RTL design | Architecture | RTL (Verilog or SystemVerilog) | What does each clock cycle do? |
| Lint and clock-domain-crossing (CDC) checks | RTL | Warnings and waivers | Is the RTL free of coding errors that will break simulation, synthesis or timing? Do signals that cross between asynchronous clocks do so safely? |
| Verification | RTL, testbenches, assertions | Pass/fail results, coverage | Does the RTL do what the specification says? |
| Logic synthesis | RTL, Liberty library, SDC constraints | Gate-level netlist | Which library cells implement this logic, and does the estimate meet timing? |
| DFT insertion | Netlist | Netlist with scan chains and test logic | Can the manufactured chip be tested? |
| Floorplanning | Netlist, LEF, constraints | Die and core size, macro and I/O positions, power grid | Where does each block go, and how is power delivered? |
| Placement | Floorplan, netlist | Position for every cell | Where does each cell sit so that wires are short and timing holds? |
| Clock-tree synthesis (CTS) | Placed design, clock definition | Buffered clock network | Does the clock reach every flip-flop at nearly the same time? |
| Routing | Placed design | Wires and vias on every metal layer | Are all nets connected without violating the design rules? |
| Parasitic extraction | Routed layout | SPEF | How much resistance and capacitance do the real wires add? |
| Static timing analysis (STA) | Netlist, SPEF, Liberty, SDC | Timing reports | Does every path meet setup and hold at every corner? |
| Power and IR-drop analysis | Layout, activity | Power and voltage-drop reports | Is the supply good enough at every cell? |
| Physical verification | GDSII or layout database, PDK rule decks | DRC and LVS reports | Does the layout obey the manufacturing rules (DRC), and does it match the netlist (LVS)? |
| Signoff and tape-out | All of the above | Final GDSII or OASIS | Is every check clean, so that masks may be made? |

After tape-out come steps that belong to the manufacturer and the test house, not the design team: mask making, wafer fabrication, wafer test, packaging and final test. They have their own chapters later in this part. Durations depend on the project and the process and vary widely, so no figure is given here.

Several of these are done together or in a different order in practice. Floorplanning, placement, CTS and routing are often run as one back-end sequence in a single tool; timing analysis is not one stage but a check that runs after synthesis, after placement, after CTS and after routing, with growing accuracy as the real wires become known; verification starts as soon as there is RTL and does not stop until tape-out.

### Front end and back end

The **front end** is everything that works with logic: architecture, RTL, verification, synthesis and the netlist it produces. The **back end** (also called physical design) is everything that works with geometry: floorplan, placement, clock tree, routing, extraction and the physical checks. The boundary is the gate-level netlist, and where DFT insertion falls varies between teams.

The distinction matters because the cost of a change grows as you move right. An RTL edit before synthesis costs a re-run of the flow. An edit after routing forces placement and routing to be repeated or patched with an **engineering change order (ECO)**, a small, targeted netlist change that keeps most of the layout as it was. Each of the loops below is where projects lose time.

- **Timing loop.** Synthesis uses estimates of wire delay. After placement and routing, real wires are known, and some paths fail. The fix may be in constraints, in RTL (add a pipeline stage), in floorplan (move a block), or in sizing and buffering. The chapter on timing closure and signoff covers it in detail.
- **Verification loop.** A bug found late must be fixed in RTL, which sends the design back through synthesis.
- **Physical-rule loop.** DRC or antenna violations send the design back to routing.
- **Congestion loop.** If routing cannot finish because too many wires want the same region, you lower utilisation, move blocks or change the RTL structure.

### The PDK

A **process design kit (PDK)** is the package the foundry gives you to design for one manufacturing process. It is the contract: everything you may draw and how it will behave. A PDK typically contains the following. The list follows the usual description of PDK contents; specific kits differ in what they include.

| Item | What it is | Used by |
|---|---|---|
| Device models | Simulation models (SPICE or derivatives) for transistors, resistors, capacitors | Analog and library design, signoff simulation |
| Design rules and rule decks | Minimum widths, spacings, enclosures per layer, and the DRC, LVS and antenna decks that check them | Physical verification, routers |
| Technology files | Layer definitions, display colours, layer stack data, parasitic extraction data | Layout viewers, extraction, place and route |
| Standard-cell libraries | Logic cells as Liberty timing models (.lib), abstract layout (LEF), full layout (GDSII) and netlists | Synthesis, place and route, STA, LVS |
| I/O cells and memory | Pads, ESD cells, SRAM compilers or macros | Floorplan, full chip |
| Parameterised cells and symbols | Generators for devices | Analog layout tools |

The foundry makes the PDK for its process, and customers may adapt it. Standard-cell libraries may come from the foundry, a library vendor or an in-house team. For a leading-edge process, the PDK is normally available only under a signed agreement with the foundry. That is why open PDKs matter for learning: you can read the actual files.

The open PDKs you are most likely to meet, as described by their own repositories in November 2026:

| PDK | Process | Status according to its project |
|---|---|---|
| SkyWater SKY130 (google/skywater-pdk) | SkyWater's 130 nm node, described as a hybrid 180 nm to 130 nm technology originally from Cypress, 1.8 V core with 5 V I/O, one local-interconnect level and five metal layers | Repository is not archived and is Apache-2.0. Its README still labels the release an experimental preview for test chips, not for production, and says Google gives no external support |
| GlobalFoundries GF180MCU | 180 nm bulk MCU process, 3.3 V and 6 V options | The google/gf180mcu-pdk repository is archived and read-only. A later repository for its gf180mcuD variant says all changes have been upstreamed to the open_pdks project |
| IHP Open PDK (SG13G2) | IHP's 130 nm BiCMOS (SiGe bipolar plus CMOS), 1.2 V thin-oxide and 3.3 V thick-oxide transistors, 5 thin and 2 thick metal layers | Repository is active. IHP classes SG13G2 as early access and a CMOS-only variant, SG13CMOS5L, as preview, neither intended for production use yet |

All three are mature, old-generation processes, far from the nodes used for AI accelerators. They teach the flow, the file formats and the reports, and the files you read in them are in the same formats as those of an advanced node.

### The tools

The flow is made of tools from two ecosystems. **EDA** (electronic design automation) vendors sell the commercial tools; Synopsys, Cadence and Siemens EDA are the large names. In the commercial flow, synthesis is done with tools such as Synopsys Design Compiler or Cadence Genus, place and route with Cadence Innovus or Synopsys IC Compiler II, and timing signoff with Synopsys PrimeTime or Cadence Tempus. The tools are licensed per seat and used under the foundry's PDK terms.

The open ecosystem has a tool for each stage, and you can run it all on a laptop.

| Tool | What it does | Status checked from the project page |
|---|---|---|
| Yosys | RTL synthesis framework: reads Verilog, maps to cell libraries, also does formal and equivalence checking | Active (commits in November 2026), ISC licence |
| OpenROAD | Floorplan, placement, clock-tree synthesis, routing and finishing in one application, with Tcl and Python interfaces; includes a GUI | Active, BSD-3-Clause licence |
| OpenSTA | Static timing analyser, embedded in OpenROAD; reads Verilog, Liberty, SDC, SPEF | Single-vendor project, GPLv3 with commercial option |
| Magic | VLSI layout tool, used in the open flow for DRC, GDSII output and extraction | Active |
| KLayout | Layout viewer and editor, used for viewing, DRC scripts and XOR comparison of layouts | Active, GPL-3.0 |
| Netgen | Compares netlists (LVS) | Used in the OpenLane and LibreLane flows |
| Verilator | Verilog and SystemVerilog lint and simulator | Active |
| OpenLane 2 and LibreLane | Flow infrastructure that chains the tools above from one configuration file | OpenLane 2's repository banner says development moved to LibreLane, described as the successor to OpenLane. LibreLane is Apache-2.0; its most recent release on GitHub at the time of writing is dated October 2026 |

Wording to keep straight: OpenLane and LibreLane do not do any design step themselves. They are the scripts and configuration system that call Yosys, OpenROAD, Magic, KLayout and Netgen in order, take snapshots of the design state after each step, and put the results in a directory.

### The files that connect the stages

Every hand-off in the flow is a file. Knowing the format tells you what information it can carry and which tool consumes it.

| Extension | Name | What it holds | Written by | Read by |
|---|---|---|---|---|
| .v, .sv | Verilog, SystemVerilog | RTL, or after synthesis a gate-level netlist (instances of library cells and their connections) | Designers; synthesis | Everything |
| .sdc | Synopsys Design Constraints | Timing intent in Tcl: clock definitions, input and output delays, false and multicycle paths | Designers | Synthesis, place and route, STA |
| .lib | Liberty | Per-cell timing, power and function: delay tables, setup and hold, leakage, pin capacitances, area | Library vendor | Synthesis, STA, optimisation in place and route |
| .lef | Library Exchange Format | Technology LEF: layers, vias, spacing rules, placement sites. Cell LEF: each macro's size and pin shapes, with obstructions (an abstract view, not the full geometry) | PDK | Place and route |
| .def | Design Exchange Format | Design-specific data at any point in the layout: die area, rows, component locations, pins, nets and their routing | Place and route | Place and route, viewers |
| .spef | Standard Parasitic Exchange Format | Extracted resistance and capacitance of every net, in ASCII, no inductance | Extraction | STA, power analysis |
| .gds, .oas | GDSII, OASIS | The final geometry: polygons on numbered layers, in a hierarchy of cells | Layout tools | Physical verification, mask making |

Two notes. First, LEF and DEF are complementary: LEF describes the library (what a cell looks like), DEF describes the design (where each instance of it is). The LEF/DEF reference says to read the technology LEF first. Second, GDSII is a binary hierarchical format in which geometry is tagged with a layer number and a data type; OASIS (the SEMI P39 standard) was designed as a successor to cut file size, and published comparisons report it smaller by a factor that varies by design, commonly several times and sometimes over ten. GDSII remains the default in open-source flows and for IP delivery, and some tools also use their own databases (OpenROAD's .odb is one) for speed.

```figure
id: file-format-chain
kind: table-visual
what: A horizontal chain of file icons with arrows between tool boxes. RTL (.v) and constraints (.sdc) and library (.lib) enter "synthesis" which outputs a netlist (.v). The netlist plus tech LEF and cell LEF plus .sdc enter "place and route" which outputs layout (.def or .odb). Extraction takes the layout and outputs .spef; STA takes netlist, .lib, .sdc and .spef and outputs timing reports. Layout streams out to .gds, which goes with the PDK rule decks into DRC and LVS.
teaches: Which file goes into which tool, and that the Liberty and LEF files come from the PDK while RTL and SDC come from the designer.
```

### IP reuse, scripting and version control

Almost no chip is built entirely from scratch. **IP blocks** (intellectual property: pre-designed, pre-verified blocks such as CPU cores, memory interfaces, PCIe and SerDes) are licensed or reused from previous chips. They arrive in different views for different stages: RTL or a hard macro with its own LEF, Liberty and GDSII views. The floorplan has to place hard macros first, because the rest is built around them.

The flow is run by scripts, not by clicking. Constraints, tool settings and design parameters live in text files (Tcl, Python, JSON), which are put under version control like software. A regression runs the flow on every change, often in a continuous-integration server, and reports whether timing, DRC and LVS are still clean. The LibreLane documentation describes the same idea for its flow: configure the whole flow in one file, and capture each step's inputs and outputs, so that the same tools, flow and configuration give the same result.

## How to read a flow diagram

A flow diagram is a graph of stages and hand-offs. Reading one takes four passes.

1. **Find the start and end.** The start is usually the architecture or RTL. The end is a file given to the foundry. Everything between is a transformation.
2. **Read the arrows as files.** Label every arrow with the file it carries. If an arrow has no file name, ask what is actually passed; "the design" is not an answer.
3. **Find the checks.** Boxes that produce only reports (lint, STA, DRC, LVS, equivalence) do not change the design. They decide whether the flow can continue.
4. **Find the loops.** Backward arrows show where work repeats. Each one tells you which failure sends the design to which stage.

A good flow diagram also separates the one-time setup (PDK, libraries, constraints) from the per-run data. As an example of reading one, take the step list of the Classic flow in OpenLane 2, as its documentation gives it. It starts with `Verilator.Lint` and its checker steps. Then `Yosys.Synthesis`, then OpenROAD checks of the SDC file and macros and a first timing analysis (`OpenROAD.STAPrePNR`: static timing before place and route). Then `OpenROAD.Floorplan`, tap-cell insertion, `OpenROAD.GeneratePDN` (power distribution network), I/O placement, `OpenROAD.GlobalPlacement` and `OpenROAD.DetailedPlacement`, `OpenROAD.CTS`, `OpenROAD.GlobalRouting` and `OpenROAD.DetailedRouting`, with repair and timing-optimisation steps in between, antenna checks and repair, fill insertion, `OpenROAD.RCX` (extraction) and `OpenROAD.STAPostPNR`. The last group streams out the layout from both Magic and KLayout, compares the two with `KLayout.XOR`, runs `Magic.DRC` and `KLayout.DRC`, runs `Netgen.LVS`, and optionally runs equivalence checking with `Yosys.EQY`.

Notice what is not there. The documented step list contains no scan insertion and no CDC analysis, and equivalence checking is off by default. An open flow is a way to learn and to build small designs, not a copy of a commercial signoff flow.

## How to read a flow's output

An open-source run leaves behind a directory you can read. The following is how the LibreLane newcomer tutorial describes it; the layout may differ in other versions, so check the documentation for yours.

- A **run directory** under `runs/`, named by date and time or by a tag you choose.
- Inside it, one **numbered directory per step**, named after the step (the tutorial shows `18-openroad-tapendcapinsertion` as an example). Each holds that step's logs, its configuration, `state_in.json` and `state_out.json`, and the design files after that step (`.def`, `.odb`, `.sdc`, netlists).
- At the top: `error.log`, `warning.log`, `info.log` and `resolved.json` (the fully resolved configuration).
- A `final/` directory with the finished views in subfolders (`gds/`, `lef/`, `def/`, `odb/`, `nl/` and others), plus `metrics.csv` and `metrics.json`.
- Signoff reports inside the relevant step directories: DRC reports from Magic and KLayout, a Netgen LVS log whose success line is "Circuits match uniquely.", and a post-layout timing summary with one folder per timing corner.

Read it in this order:

1. **Did the flow finish?** Look at the last numbered step and at `error.log`. A flow stops at the first failing step; everything after it is missing.
2. **Open the failing step's directory.** Its log has the tool's own messages. The `state_in.json` shows what it started from, so you can tell whether the step failed or the step before it handed over a bad design.
3. **If it finished, look at signoff first.** DRC count, LVS result, antenna violations, then timing: worst setup slack and worst hold slack at each corner. Do this before looking at area or power, because a design that fails these is not a design yet.
4. **Then look at the metrics.** Cell count, utilisation, wire length and power say how efficient the result is.
5. **Look at the layout.** The tutorial opens it in KLayout or in the OpenROAD GUI. The chapter on physical design teaches how.

```figure
id: run-directory-annotated
kind: diagram
what: A tree view of a run directory. Top level: runs/RUN_<date>/ containing error.log, warning.log, info.log, resolved.json, final/, and numbered step folders (01-verilator-lint, then yosys, openroad floorplan, placement, cts, routing, extraction, sta, magic and klayout stream-out, drc, netgen lvs). Each step folder expanded to show logs, state_in.json, state_out.json and design files. Arrows annotate the reading order 1 to 5 from the text.
teaches: Where to look first when a run fails, and where the signoff results live when it passes.
```

## Worked example: where does each failure go?

You run a small design through the flow and find three problems. For each, decide the stage where the fix belongs.

1. **A path from a flip-flop through a multiplier to another flip-flop fails setup after routing, by a margin that the post-synthesis report did not show.** Synthesis used estimated wire delay; routing added real wire delay. Options in order of cost: change the constraints if they were wrong, resize or buffer in the timing-optimisation step, move the blocks closer in the floorplan, or put a pipeline stage in the RTL. Only the last one changes behaviour, so it needs the verification suite to run again, and it changes the latency the rest of the design sees.
2. **LVS reports that the layout has one more net than the netlist.** LVS compares the circuit extracted from the layout to the netlist. A net-count mismatch usually comes from a short in the layout (fewer nets than the netlist) or an open (more nets), or from a cell instance or pin that the netlist does not contain. This is a back-end problem: look at the Netgen log and the layout, not at the RTL.
3. **A random simulation test, which passed on RTL, fails on the gate-level netlist.** If synthesis did the right thing the two should agree. The common causes are RTL that behaves differently in simulation than synthesis assumes (for example, uninitialised values, or a signal in the wrong sensitivity list) or a timing check violated in a simulation with delays. The fix is in the RTL or the testbench, and an equivalence check of RTL against the netlist helps decide which side is wrong.

The pattern is the same each time. Find which stage first sees the failure, then find the earliest stage that can fix it at lowest cost.

## Common mistakes

- **Treating the flow as one linear pass.** It is a pipeline with feedback. Plan for the iteration.
- **Confusing "synthesises" with "closes timing".** A netlist from synthesis meets timing only on estimated wires. Timing is not closed until it holds after routing and extraction.
- **Thinking OpenLane or LibreLane is a synthesis or routing tool.** They orchestrate other tools. A message from `OpenROAD.GlobalRouting` is a message from OpenROAD.
- **Using the wrong file for the question.** Cell sizes and pin shapes are in LEF; delay and power are in Liberty; instance positions are in DEF or the ODB database; actual polygons are in GDSII. No single file has all of it.
- **Assuming open PDK means production-ready.** Check the status each project states. Of the three above, one repository is archived and two are labelled early access, preview or experimental by their own maintainers.
- **Skipping the checks that the open flow does not include.** Scan insertion, CDC analysis and a commercial-grade signoff are not in the documented Classic step list. If you build something that matters, find tools or procedures for them.
- **Reading only the last line of a log.** The first error is the one that matters; later messages are usually its consequences.

## Check yourself

<details><summary>1. A colleague says "we have the DEF, so we do not need the LEF". Is that right?</summary>

No. DEF describes the design: die area, rows, the location of each component and the routing of each net. It refers to cells by name only. LEF holds the library: the layers, vias and placement sites in the technology LEF, and each cell's size and pin shapes in the cell LEF. A tool that reads the DEF without the LEF does not know what a "component" looks like or what layers its wires are on. The LEF/DEF reference says to read the technology LEF first.
</details>

<details><summary>2. After routing, a timing report shows a setup violation that synthesis did not show. Name the likely reason and two places the fix could go, with the price of each.</summary>

Synthesis used estimated wire delay and no routing. After routing, extracted resistance and capacitance (SPEF) add real delay. The fix could be in physical design: resize or buffer cells, or change the floorplan so the endpoints sit closer. This does not change behaviour, so verification is not repeated, though the layout is. Or it could be in RTL: add a pipeline stage. That changes cycle behaviour and latency, so verification and synthesis re-run and every consumer of the signal must be updated. The physical fix is cheaper if it is enough.
</details>

<details><summary>3. For each file, say whether it is written by the designer, the library or PDK, or a tool: a Liberty file, an SDC file, a SPEF file, a gate-level netlist.</summary>

Liberty: the library vendor or the PDK, as it is characterised from the cell circuits. SDC: the designer, because it states the timing intent for this design (clock period, input and output delays, exceptions). SPEF: a tool, because extraction computes it from the routed layout. Gate-level netlist: a tool, synthesis, from the designer's RTL and the library.
</details>

<details><summary>4. You are shown a run directory in which the last step directory is the global-routing step and `error.log` is not empty. Is the design ready for DRC? What do you look at first?</summary>

No. Detailed routing, fill, extraction, final timing, stream-out, DRC and LVS come after global routing, and the flow stopped there. Start with `error.log` and the global-routing step's own log, which should show the tool's message (for example, that it could not route some nets because of congestion). Then look at `state_in.json` for that step to see what the placement and CTS steps handed over, to decide whether the cause is in routing or earlier.
</details>

<details><summary>5. Your design will be built in SKY130 for a learning project. Which two statements from its repository would you check before relying on it, and why?</summary>

The status statement and the support statement. The README describes the release as an experimental preview not intended for production, usable for test chips, and says Google provides no external support. Both affect how much you can rely on it for anything other than a test chip, and where you go for help (community channels, or SkyWater's support partners). Also check which standard-cell library you use; the PDK ships several with different cell heights and trade-offs, covered in the chapter on synthesis and standard cells.
</details>

<details><summary>6. Why does the physical-verification step take the layout (GDSII) and the netlist, not the RTL?</summary>

DRC checks the geometry against the foundry's manufacturing rules, which only the layout contains. LVS extracts a circuit from the layout and compares it to the netlist, to check the layout implements the design. RTL has no polygons and no cells, so neither check can start from it. Equivalence of RTL and netlist is a separate check done before layout.
</details>

## Go deeper

**Run a design end to end.** Follow the LibreLane newcomer tutorial on the `pm32` example (a 32-bit signed parallel multiplier). Install by the Nix path or Docker as the documentation describes. When the run finishes, read the run directory in the order given above, open the layout in KLayout, and find the DRC and LVS results and the worst slack in each corner.

**Read the primary documents.** The LEF/DEF 5.8 Language Reference (Cadence, distributed by Si2) is the source for both formats; skim the introductions and the example files. The Liberty reference manual is the source for .lib, and the next chapters use it.

**Read a PDK.** Clone the SKY130 or IHP repository and look at how the standard-cell libraries, models and rule decks are laid out. The IHP documentation site describes installation and the device and layout rules.

**Where this goes next.** The next chapters take one region of the flow each: RTL that synthesises well, verification, synthesis and standard cells, and physical design. Timing closure and signoff come after them, and design for test after that. The chapter on tape-out and open silicon returns to what a learner can actually fabricate.
