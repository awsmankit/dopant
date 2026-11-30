---
title: "Physical design: floorplan, place, route, and reading layouts"
summary: How a netlist becomes geometry: floorplanning, placement, clock-tree synthesis, routing on the metal stack, power grid, design rules, DRC and LVS, and how to read a layout, a floorplan and an open-flow run.
level: advanced
minutes: 30
format: lessons
prerequisites: [synthesis-standard-cells]
needs:
  - standard cells and the gate-level netlist | synthesis-standard-cells
  - the flow from RTL to a GDSII file, and what a PDK holds | chip-design-flow-overview
  - clock skew and slack | clocks-and-timing
  - place and route on an FPGA | fpga-architecture-and-flow
  - resistance grows with length and shrinks with width | voltage-current-resistance
reviewed: 2026-11-30
sources:
  - OpenROAD documentation, floorplan module (initialize_floorplan, make_tracks) | https://openroad.readthedocs.io/en/latest/main/openroad/ifp/README.html
  - OpenROAD documentation, global placement (RePlAce-based gpl) | https://openroad.readthedocs.io/en/latest/main/openroad/gpl/README.html
  - OpenROAD documentation, clock tree synthesis (TritonCTS) | https://openroad.readthedocs.io/en/latest/main/openroad/cts/README.html
  - OpenROAD documentation, global routing (FastRoute) | https://openroad.readthedocs.io/en/latest/main/openroad/grt/README.html
  - OpenROAD documentation, detailed routing (TritonRoute) | https://openroad.readthedocs.io/en/latest/main/openroad/drt/README.html
  - OpenROAD documentation, power grid generation (pdn) | https://openroad.readthedocs.io/en/latest/main/openroad/pdn/README.html
  - OpenROAD documentation, tap cells and endcaps | https://openroad.readthedocs.io/en/latest/main/openroad/tap/README.html
  - OpenROAD documentation, macro placement | https://openroad.readthedocs.io/en/latest/main/openroad/mpl/README.html
  - OpenROAD documentation, antenna checker | https://openroad.readthedocs.io/en/latest/main/openroad/ant/README.html
  - OpenROAD documentation, GUI and heat maps | https://openroad.readthedocs.io/en/latest/main/openroad/gui/README.html
  - OpenROAD-flow-scripts, sky130hd platform (technology LEF, cell LEF, KLayout layer-properties file) | https://github.com/The-OpenROAD-Project/OpenROAD-flow-scripts/tree/master/flow/platforms/sky130hd
  - LEF/DEF 5.8 Language Reference, Process antenna effect | https://coriolis.lip6.fr/doc/lefdef/lefdefref/PAE.html
  - LEF/DEF 5.8 Language Reference, DEF syntax | https://coriolis.lip6.fr/doc/lefdef/lefdefref/DEFSyntax.html
  - SkyWater SKY130 PDK documentation, layers and GDS layer numbers | https://skywater-pdk.readthedocs.io/en/main/rules/layers.html
  - SkyWater SKY130 PDK documentation, periphery design rules (m1.1, m1.2, m1.6, li.1, m5.1) | https://skywater-pdk.readthedocs.io/en/main/rules/periphery.html
  - SkyWater SKY130 PDK documentation, rule assumptions (metal thicknesses used for antenna ratios) | https://skywater-pdk.readthedocs.io/en/main/rules/assumptions.html
  - SkyWater SKY130 PDK documentation, foundry-provided standard-cell libraries (0.46 × 2.72 µm site) | https://skywater-pdk.readthedocs.io/en/main/contents/libraries/foundry-provided.html
  - KLayout, layout viewer and editor | https://www.klayout.de/
  - KLayout manual, LVS introduction | https://www.klayout.de/doc/manual/lvs_intro.html
  - Interconnect (integrated circuits), metal layer hierarchy | https://en.wikipedia.org/wiki/Interconnect_(integrated_circuits)
  - Jouppi et al., In-Datacenter Performance Analysis of a Tensor Processing Unit (ISCA 2017), Figure 2 floor plan | https://arxiv.org/abs/1704.04760
  - LibreLane newcomer tutorial (run directory, final views, reports) | https://librelane.readthedocs.io/en/latest/getting_started/newcomers/index.html
  - LibreLane repository, metrics library (names of the metrics a run reports) | https://github.com/librelane/librelane
---

## Why this matters

Synthesis gave you a list of cells and the wires between them, but no positions. Physical design draws them: where each cell sits, how the clock reaches every flip-flop, and which metal carries each wire. On an AI chip, where the big memories sit beside the multiply array decides the longest wires, and so the clock speed.

## What you will be able to do

- Say what floorplanning, placement, the clock tree and routing each decide.
- Read a layout: die, core, rows, macros, power grid, metal layers and one cell from SkyWater's open SKY130 process.
- Say what the design-rule check (DRC) and layout-versus-schematic check (LVS) catch, and why wires get congested.

## Five stages turn a netlist into shapes

**Physical design** (place and route) turns the netlist into a **layout**: the exact shape of every transistor, wire and contact. Five stages run in a fixed order, and each fixes something the next must accept.

```figure
id: pd-flow-stages
kind: interactive
what: One small die built up stage by stage, with five stage buttons above it (floorplan, placement, clock tree, routing, finish). The floorplan shows the die, the core, alternately shaded cell rows, two SRAM macros, I/O pins on the edges, a purple power ring with vertical straps and blue power rails between the rows. Placement fills the rows with blue-grey cells; the clock tree draws a two-level yellow H-tree from a root buffer at the centre to leaf buffers across the rows; routing adds horizontal met1 wires, vertical met2 wires and vias at the bends; finish fills the gaps with filler cells and shows that DRC and LVS pass and the GDSII file is written. A panel says what each stage decides and needs, and what each colour is.
teaches: Physical design is a fixed sequence of stages, each adding one kind of shape to the die and depending on the one before.
```

<details class="more"><summary>More detail: what goes in, what comes out, and the open tools</summary>

Physical design takes the gate-level netlist, the timing constraints (an **SDC** file, Synopsys Design Constraints), the library views (**Liberty** for timing, **LEF**, Library Exchange Format, for each cell's outline and pins) and the technology rules from the **PDK** (process design kit). It produces the position and orientation of every cell and macro, and the shapes of every wire and via. The open-source flow does this with OpenROAD, which implements floorplanning, placement, clock-tree synthesis, routing and finishing in one application. The result is written as a **DEF** file (Design Exchange Format) or OpenROAD's database, and finally as **GDSII**, the file of shapes the factory uses.

| Stage | Decides | Needs from before |
|---|---|---|
| Floorplan | Die and core size, rows, I/O pin positions, macro positions, power grid | Netlist, LEF, utilisation target |
| Placement | Position of every standard cell | Floorplan |
| Clock-tree synthesis | The buffered network that carries the clock | Placed cells, clock definition |
| Global and detailed routing | The path of every wire | Placed and clocked design |
| Finishing | Fill cells, antenna repair, final checks, GDSII | Routed design |

Timing is analysed and repaired between these stages (buffering and resizing after placement and after clock-tree synthesis, for example). The chapter on timing closure covers that loop.

</details>

## The floorplan sets the box

The **die** is the whole piece of silicon; the **core** is the area inside it where cells go. **Utilisation** is the share of the core the cells fill. Cells sit in **rows**, fed by a **power grid**: a **ring** round the core, **straps** across it and **rails** along every row.

```figure
id: floorplan-annotated
kind: 3d
what: A 3D floorplan of a small block lying flat. A die with a margin around a square core; horizontal standard-cell rows; four SRAM macros in the corners, each with a halo; input pins on the left edge and output pins on the right; a power ring around the core and vertical straps with vias where they cross the row rails. Dragging an orange ball at the core's corner changes utilisation, and the core, rows and sites are recomputed from 2.0 mm² of cells (40 % gives a 2,236 µm core with 822 rows of 4,861 sites). Each block can be clicked or picked from a list to name it, and a top view shows it as a layout.
teaches: What the die, core, rows, macros, I/O pins and power grid look like in a floorplan, and how the core size follows from the cell area and the utilisation.
```

<details class="more"><summary>More detail: the floorplan arithmetic, the DEF file, pins and the power grid</summary>

OpenROAD's `initialize_floorplan` command accepts either a utilisation (with an optional aspect ratio, the core height divided by its width, 1.0 by default, and a core-to-die margin) or explicit die and core rectangles; the documentation warns that giving both may cause unexpected behaviour. It also creates the rows. A row is a strip of the core one cell high, divided into **sites**, the unit cell width. The `make_tracks` command adds routing tracks for each metal layer, using the pitches from the technology LEF.

**Worked example, with assumed inputs.** Synthesis reports 2.0 mm² of cell area and the team chooses 40 % utilisation (an assumed choice; real designs vary with congestion and the amount of timing repair expected).

- Core area = 2.0 mm² ÷ 0.40 = **5.0 mm²**. With aspect ratio 1.0 the side is √5.0 mm = 2.236 mm = 2,236 µm.
- The SKY130 high-density library uses a 0.46 × 2.72 µm site (SkyWater: "equivalent to 9 met1 tracks"). So there are ⌊2,236.07 ÷ 2.72⌋ = **822 rows** (822 × 2.72 = 2,235.84 µm).
- Each row has ⌊2,236.07 ÷ 0.46⌋ = **4,861 sites** (4,861 × 0.46 = 2,236.06 µm).
- Total sites = 822 × 4,861 = 3,995,742. Each site is 0.46 × 2.72 = 1.2512 µm², so the core offers 3,995,742 × 1.2512 µm² = 4.9995 mm²; 40 % of it, 2.0 mm², is what the netlist fills.

Utilisation is a trade-off. A low value gives the router room and timing repair space for buffers, at a cost in die area. A high value saves area and risks congestion and failed timing repair. The OpenROAD-flow-scripts reference design `gcd` for SKY130, for example, sets `CORE_UTILIZATION = 38`.

A DEF file records the floorplan. For the numbers above, with a 10 µm margin between die and core and 1,000 database units per micron, the relevant lines are (written by hand to show the syntax):

```text
UNITS DISTANCE MICRONS 1000 ;
DIEAREA ( 0 0 ) ( 2256060 2255840 ) ;
ROW ROW_0 unithd 10000 10000 N  DO 4861 BY 1 STEP 460 0 ;
ROW ROW_1 unithd 10000 12720 FS DO 4861 BY 1 STEP 460 0 ;
TRACKS X 230 DO 4904 STEP 460 LAYER met2 ;
COMPONENTS 1 ;
  - _2_ sky130_fd_sc_hd__dfxtp_1 + PLACED ( 12300 12720 ) FS ;
END COMPONENTS
```

A `ROW` gives a name, the site, the origin, the orientation, then `DO` the number of sites `BY` 1 `STEP` the site width. Rows alternate orientation (`N` normal, `FS` flipped about the horizontal axis) so that neighbouring rows share a power rail. The component sits 12,300 = 10,000 + 5 × 460, a whole number of sites into the row. The `TRACKS` line places 4,904 vertical `met2` tracks at the 0.46 µm pitch starting at 0.23 µm: (2,256,060 − 230) ÷ 460 rounds down to 4,903, plus one.

**I/O pins.** The block's ports are placed on the die edge, near the logic they connect to and in an order that avoids crossing wires. In a full chip the I/O ring holds pad cells with protection against static discharge; in a block the pins are metal shapes on the edge.

**Power grid.** OpenROAD's `pdn` module builds it from a few rules: rails on the lowest layer that follow the cell rows (`-followpins`), wider straps on upper layers at a pitch you set, optional rings around the core or around macros, and vias where layers cross. The cells draw current through the rails, so the grid sets how far the supply droops at each cell (the subject of the timing-closure chapter). **Tap cells** (which tie the wells to the supplies) are inserted at regular distances in a checkerboard pattern, and **endcaps** at the row ends; the `tapcell` command does both.

</details>

## Big blocks first, then the cells

**Macros** are large ready-made blocks such as SRAM memories. They go down first, beside the logic they feed. **Placement** then puts every small cell in a row, keeping wires short. When more wires want to cross an area than it has tracks, that area is **congested**.

```figure
id: congestion-heatmap
kind: interactive
what: A core drawn as a 16 by 12 grid of routing tiles, each coloured from cream to orange by how many of its tracks are used and red with a "!" when over capacity. Three grey blocks (an activation SRAM, a weight SRAM and a MAC array) can be dragged anywhere in the core or moved with the arrow keys. Input pins sit on the left edge and output pins on the right. Four buses (data in to the activation SRAM, each SRAM to the MAC array, the MAC array to the outputs) are routed live as coloured lines around the blocks. Read-outs give the total bus wire length in mm, the busiest tile's share of its tracks and the number of tiles over capacity; one button shows a good plan and another restores the poor start.
teaches: Macro placement decides the long wires: putting each memory beside the block it feeds shortens them, and squeezing buses past corners or through narrow gaps creates congestion hot spots.
```

<details class="more"><summary>More detail: how placers and macro placers work, and hierarchical design</summary>

**Macros.** Placement rules keep a **halo** (a keep-out ring free of cells) or a **channel** around each macro for routing and power, and orient its pins toward the logic it serves. OpenROAD's macro placer clusters the design by its RTL hierarchy and dataflow and places macros to minimise wirelength, with a minimum channel width you can set. Manual placement (`place_macro`) is common when an engineer knows the dataflow. Rows are cut around the macros.

**Global placement** treats cells as movable blobs and finds positions that minimise total wirelength while spreading cells to a target density. OpenROAD's global placer is based on RePlAce, which solves electrostatic equations with Nesterov's method; its default target density is 0.7. Wirelength is usually measured as **HPWL** (half-perimeter wirelength): for each net, half the perimeter of the smallest box that contains its pins. The placer can be timing-driven (weighting nets with little slack) and routability-driven (estimating congestion with RUDY, Rectangular Uniform wire DensitY, and spreading congested regions). **Detailed placement** (legalisation) then moves each cell to a legal site: in a row, not overlapping, with as little movement as possible.

The placer cannot make a poor netlist good: a wide bus between two distant blocks is long however the cells are arranged. Remedies for congestion are lower local utilisation, moving macros to open channels, changing the RTL to cut wide connections, or more routing layers.

**Hierarchical design.** A flat design of millions of cells makes the tools slow and late changes expensive, so large chips are split into **partitions** that are placed, routed and timed separately, each seen at the top level as an abstract (LEF outline plus a timing model), like a macro. AI accelerators suit this because they are regular. Split the 256 × 256 array of processing elements from the synthesis chapter into 16 × 16 tiles: (256 ÷ 16)² = 256 identical tiles. Build one tile once and place it 256 times, edge to edge, so neighbour wires are short and fixed. The cost: the tile's outline and pin positions must be planned early, and paths that cross tiles are given time budgets in advance. The macro placer's hierarchical mode and the `OPENROAD_HIERARCHICAL` setting in OpenROAD-flow-scripts are open-source instances of the idea.

</details>

## The clock tree delivers one edge everywhere

**Clock-tree synthesis (CTS)** builds a tree of buffers so one clock reaches thousands of flip-flops at nearly the same moment. **Insertion delay** is the time from the clock source to a flip-flop; **skew** is the spread between them. An **H-tree** gives every leaf the same path.

```figure
id: clock-tree-htree
kind: interactive
what: A balanced H-tree over a square block: a clock root buffer at the centre, three levels of buffers branching alternately horizontally and vertically, and sixteen leaf buffers, each driving a cluster of flip-flops with its arrival time (0.51 to 0.53 ns). Leaf clusters can be dragged away from their branch ends, which adds wire and delay to that leaf and grows the skew read-out. An SRAM macro is fed through a delay buffer that balances its latency; clicking the buffer removes it.
teaches: A clock tree is a balanced buffered network, and skew is the spread of arrival times at its leaves.
```

<details class="more"><summary>More detail: how OpenROAD builds the tree</summary>

Routed like an ordinary signal, the clock would be one long, heavily loaded wire with large differences in arrival time. OpenROAD's CTS (TritonCTS) builds buffered trees from a list of buffers you provide. With sink clustering on, it first groups flip-flops into clusters, each driven by a buffer, then builds an H-tree (a balanced, recursively branching tree) to those buffers; clock pins on macros get delay buffers to balance their latency against the registers. Its report lists the clock roots, buffers inserted, clock sub-nets and sinks; skew and latency are read from timing analysis.

Before CTS the clock is treated as **ideal** (arriving everywhere at once), which is why SDC files carry a `set_clock_uncertainty` margin standing in for the skew to come. After CTS, timing must use the real (propagated) arrival times.

</details>

## Routing climbs a stack of metal layers

Wires run on stacked metal layers. Each layer has a **preferred direction**, at right angles to the one below, and **vias** join neighbouring layers. Low layers are thin and dense for short hops; high layers are thick and sparse for long wires and power.

```figure
id: metal-stack-cross-section
kind: 3d
what: A 3D patch of the SKY130 metal stack above the transistors, thicknesses to scale. From the bottom, li1 (0.1 µm thick), met1 and met2 (0.35 µm), met3 and met4 (0.8 µm) and met5 (1.2 µm), each running at right angles to the one below, joined by vias. Lower layers have narrow, closely packed wires; upper layers wide, sparse ones. An orange signal wire climbs through vias from li1 to met4 and back down. Each layer can be dragged up to pull the stack apart and clicked to show its direction, pitch, sheet resistance and the resistance of 1 mm of wire.
teaches: Layer thickness, width and pitch all grow with height, so resistance falls and the number of wires per millimetre falls, which is why long wires and power use the top layers.
```

<details class="more"><summary>More detail: the SKY130 layer numbers, and how the router works</summary>

The SKY130 technology LEF (in OpenROAD-flow-scripts) gives these values. The thicknesses match the ones SkyWater lists for antenna-ratio calculations.

| Layer | Direction | Pitch (µm) | Min. width (µm) | Thickness (µm) | Sheet resistance (Ω/sq) | R of 1 mm at min. width (Ω) |
|---|---|---|---|---|---|---|
| `li1` | vertical | 0.46 (x), 0.34 (y) | 0.17 | 0.1 | 12.2 | 71,765 |
| `met1` | horizontal | 0.34 | 0.14 | 0.35 | 0.125 | 893 |
| `met2` | vertical | 0.46 | 0.14 | 0.35 | 0.125 | 893 |
| `met3` | horizontal | 0.68 | 0.3 | 0.8 | 0.047 | 157 |
| `met4` | vertical | 0.92 | 0.3 | 0.8 | 0.047 | 157 |
| `met5` | horizontal | 3.4 | 1.6 | 1.2 | 0.0285 | 17.8 |

A wire of width W and length L is L ÷ W squares, so its resistance is the sheet resistance × L ÷ W: for `met1`, 0.125 × 1,000 ÷ 0.14 = 892.9 Ω; for `met5`, 0.0285 × 1,000 ÷ 1.6 = 17.8 Ω, about 50 times less. But `met5` has a pitch ten times larger (3.4 against 0.34 µm), so it carries ten times fewer wires per millimetre. SKY130 is an older process; a modern node has many more layers, but the same shape (thin and dense at the bottom, thick and sparse at the top).

**Global routing** divides the die into a grid of **gcells** (tiles) and gives each net a coarse path through them, counting wires against each tile's capacity. Where demand exceeds capacity it rips up and reroutes nets; OpenROAD's global router is based on FastRoute, and by default does not accept a result with congestion left. It also writes **route guides**, the regions each net should stay in. **Detailed routing** then draws the real wire segments and vias on the routing tracks inside the guides, obeying the design rules. OpenROAD's detailed router (TritonRoute-based) does pin access analysis (finding legal via spots on each cell's pins), track assignment, initial routing and search-and-repair, and reports any rule violations left.

Routing against a layer's preferred direction (a **wrong-way** segment) is allowed in small amounts and costs more. Vias add resistance and are a common source of rule violations. A typical route climbs from a cell pin on `li1` through an `mcon` contact to `met1`, runs along `met1` or climbs to a vertical layer, and comes back down.

</details>

## Reading a layout, layer by layer

A layout viewer such as KLayout shows flat shapes on numbered layers, one colour each. Read a SKY130 cell from the bottom: red **poly** (the gate material) crossing green **diffusion** makes a transistor, and blue **met1** (first metal) rails carry power along the row edges.

```figure
id: klayout-cell-zoom
kind: 3d
what: The SKY130 inv_1 standard cell (1.38 µm wide, 2.72 µm tall) as coloured layout layers: nwell (green) over the upper half, two diff regions (bright green), a vertical red poly gate crossing both, pale-orange li1 shapes for input A and output Y, grey mcon contacts, and blue met1 rails (VGND along the bottom, VPWR along the top, each centred on the cell edge). Any layer can be dragged up to peel the cell apart, layers can be switched off, clicking a layer names it with its GDS number, and a top view shows it as KLayout would.
teaches: How the layers stack in a real cell, and how its power rails, pins and transistor gates appear in the layout.
```

<details class="more"><summary>More detail: layer numbers, what to look for, heat maps and real floorplans</summary>

Each GDSII layer has a number and a data type. SkyWater lists them; the colours come from the KLayout layer-properties file in the OpenROAD-flow-scripts SKY130 platform, and can be changed, so always check the layer panel.

| Layer | GDS number/type | Colour in that file | What it is |
|---|---|---|---|
| `nwell` | 64/20 | green | N-type well for PMOS transistors |
| `diff` | 65/20 | bright green | Active area (source and drain) |
| `tap` | 65/44 | yellow-brown | Well and substrate contact |
| `poly` | 66/20 | red | Transistor gates |
| `li1` | 67/20 | pale orange | Local interconnect |
| `mcon` | 67/44 | grey | Contact from `li1` to `met1` |
| `met1` | 68/20 | blue | First metal |
| `via` | 68/44 | purple | `met1` to `met2` |
| `met2` | 69/20 | magenta | Second metal |
| `met3` | 70/20 | cyan | Third metal |
| `met4` | 71/20 | purple | Fourth metal |
| `met5` | 72/20 | yellow-brown | Fifth (top) metal |

**What to look for, from the largest scale down.** (1) The die boundary, then the core inside it; the gap holds the I/O ring and seal. (2) Macros: large rectangles, often with a regular internal pattern. (3) Standard-cell rows: strips 2.72 µm tall in this library, cells a whole number of sites wide, gaps closed by filler cells. (4) The power grid: wide, regular straps on the top layers (`met4` and `met5` in the SKY130 flow) joined by via arrays; the horizontal `met1` rails belong to the rows. (5) I/O pins: small labelled shapes on the edge. (6) The clock tree: select the clock net and it should look like a balanced tree. (7) Signal routing: horizontal wires on horizontal layers, vertical on vertical. Toggling layers on and off one at a time is the main reading technique.

**Heat maps.** The OpenROAD GUI has heat maps for placement density, routing, power, IR drop and RUDY. A hot spot in the routing map is congestion: look at what is there (a narrow macro channel, a block with heavy connectivity) and ask what the floorplan can change.

**A real accelerator floorplan.** Figure 2 of the first Google TPU paper (ISCA 2017) is its die floor plan. The 24 MiB Unified Buffer takes "almost a third of the die" and the Matrix Multiply Unit ({{num:tpuv1.macs}} MACs) "a quarter"; the data buffers are 37 % of the die, compute 30 %, I/O 10 % and control just 2 %. The paper says the buffer size was picked partly to match the pitch of the matrix unit on the die: a physical-design reason behind an architecture number. Ask, in order: which blocks are big, which touch, which sit by the I/O, and where the wires between the biggest blocks run. On a die photo, memories look like regular arrays, compute arrays like repeated tiles, I/O and PHY blocks like strips along the edges, and control logic like an irregular, mottled area. Use vendor labels where they exist; an unlabelled photo is a guess.

</details>

## DRC and LVS before the factory

**Design rules** are the factory's limits, such as a minimum wire width and spacing. A **design-rule check (DRC)** finds every shape that breaks one. **Layout versus schematic (LVS)** extracts the circuit from the shapes and compares it with the netlist.

```figure
id: drc-lvs-check
kind: interactive
what: Two horizontal met1 wires drawn to scale on a 0.1 µm grid, net A below with contacts A1 and A2, net Y above with contacts Y1 and Y2. Handles drag wire Y up and down (the gap), wire A's bottom edge (its width) and wire A's right end. A gap under 0.14 µm draws a red DRC m1.2 marker, a width under 0.14 µm a DRC m1.1 marker; touching wires show an LVS short, and pulling wire A off A2 an LVS open. Two panels list the DRC errors and compare the schematic nets with the nets extracted from the layout.
teaches: DRC checks shapes against the factory's rules, LVS checks the connections against the circuit, and a layout can pass one and fail the other.
```

<details class="more"><summary>More detail: more rules, the antenna effect, and fill</summary>

The SkyWater periphery rules for `met1` include m1.1 (width at least 0.140 µm), m1.2 (spacing at least 0.140 µm) and m1.6 (area at least 0.083 µm²); `li1` needs 0.170 µm for both width and spacing, and `met5` 1.600 µm. Rules also cover how far metal must enclose a via and the density of metal over an area: the SKY130 technology LEF raises the `met1` spacing to 0.28 µm for wires 3 µm or wider, and sets a maximum `met1` density of 70 % over a 700 µm window, checked in steps of 70 µm. Density rules are why designs get **metal fill**: unconnected dummy shapes added in empty areas so the polishing step sees an even surface. The rules live in the PDK's technology LEF (for the router) and the DRC rule deck (for checking).

**The antenna effect.** Metal is patterned with plasma etching, and a long wire exposed to the plasma collects charge. If it connects to a transistor gate but not yet to any diffusion that can drain the charge, the voltage can damage the thin gate oxide. The LEF/DEF reference defines the **antenna ratio** as the metal area connected to a node divided by the gate area connected to it; foundries set a maximum. Two fixes: a **diode** cell beside the gate (the `diode_2` cell from the synthesis chapter) gives the charge a path out, and **layer hopping** moves the long run to a higher layer so it joins the gate late in the process, after the driver's diffusion is connected. LibreLane's steps for this are `CheckAntennas` and `RepairAntennas`.

**LVS** extracts a netlist of devices and connections from the layout and compares it with the reference netlist (KLayout's LVS introduction walks through an inverter). The usual failures are **shorts** (two nets touching) and **opens** (a net broken in two), plus devices of the wrong size or type.

</details>

## Common mistakes

- **Confusing die and core.** Utilisation is measured against the core, not the die.
- **Placing macros without the dataflow.** A memory far from the block it feeds makes long buses and congestion.
- **Expecting placement to fix a wide bus between distant blocks.** Change the floorplan or the RTL.
- **Running long wires on thin low layers.** They are far more resistive; long wires and power belong on the top layers.
- **Trusting a DRC-clean layout.** Touching wires pass DRC; only LVS finds the short.
- **Reading colours as law.** They come from a settings file; check the layer list.

## Check yourself

<details><summary>1. A block's cells take 0.50 mm². You target 50 % utilisation and a square core. What is the core area, and how long is its side?</summary>

Core area = cell area ÷ utilisation = 0.50 ÷ 0.50 = 1.0 mm² = 1,000,000 µm². The side is √1,000,000 = 1,000 µm (1 mm). The die is larger again: the core plus the margin that holds the I/O.
</details>

<details><summary>2. A congestion map shows a red hot spot in a narrow gap between two SRAM macros. Name two floorplan changes that might help and one RTL change.</summary>

Widen the gap, or move one macro so the wires need not pass there; also turn the macros so their pins face the logic they serve rather than each other. In the RTL, cut the number of wires that must cross the gap, for example by narrowing an unnecessarily wide bus, or arrange the logic so each memory is used by the logic placed beside it.
</details>

<details><summary>3. After CTS, two flip-flops receive the clock 0.52 ns and 0.53 ns after the source. What are their insertion delays, and what is the skew between them?</summary>

The insertion delays are 0.52 ns and 0.53 ns (the time from the clock source to each flip-flop). The skew is the difference, 0.53 − 0.52 = 0.01 ns, 10 ps.
</details>

<details><summary>4. A layout passes DRC, but LVS reports a short between nets A and Y. How can both be true?</summary>

DRC checks only shapes against rules. If wire Y was moved until it touched wire A, the two become one merged shape, which breaks no width or spacing rule. LVS compares connections: the layout now has one net where the schematic has two, so it reports a short.
</details>

<details><summary>5. Why do the power grid and long buses use the top metal layers, while short connections stay low?</summary>

The top layers are thicker and wider, so a millimetre of wire has much less resistance, but they are spaced far apart and carry few wires. The low layers are thin and dense: they fit many short hops, but a long wire on them is resistive and slow.
</details>

<details><summary>Challenge (uses More detail): 6. A 4 mm signal wire could run at minimum width on met1 or on met4. What are the two resistances, and where should the router put it?</summary>

On `met1`: 0.125 Ω/sq × 4,000 µm ÷ 0.14 µm = 3,571 Ω. On `met4`: 0.047 × 4,000 ÷ 0.3 = 627 Ω, about one sixth (3,571 ÷ 627 = 5.7). A long, timing-critical wire belongs on an upper layer; the vias to reach it add some resistance of their own, which is why very short nets stay low.
</details>

<details><summary>Challenge (uses More detail): 7. What does the antenna ratio measure, and what are the two repairs?</summary>

It is the metal area connected to a node divided by the gate area connected to it; during etching, charge collects on that metal, and a high ratio risks damaging the gate oxide. The repairs: add a diode cell that gives the charge a path out, or move the long run to a higher layer (layer hopping) so it joins the gate late in the process, after the driver's diffusion is connected.
</details>

<details><summary>Challenge (uses More detail): 8. A run's metrics show timing__setup__ws = −0.12 (ns) and route__drc_errors = 0. Is the run acceptable?</summary>

No. A negative worst setup slack means at least one path misses its clock by 0.12 ns, so the design fails its frequency target even though the layout is free of rule violations. Read the worst path in the timing report, then decide between a slower clock, a constraint fix, a floorplan or RTL change, or timing repair (the next chapter).
</details>

## Go deeper

**Run a design.** Follow the LibreLane newcomer tutorial (in the sources). Open the result in KLayout and the OpenROAD GUI, switch layers on one at a time, find a `met1` rail and a `met4` strap, and look at the routing heat map.

**Read primary documents.** The OpenROAD pages in the sources describe each stage; start with floorplan, placement and CTS. Look hard at Figure 2 of the first TPU paper.

**Next chapter:** timing closure and sign-off.

<details class="more"><summary>More detail: reading an open-flow run</summary>

The LibreLane tutorial runs a small multiplier through the open flow and leaves a run directory with one numbered folder per step. In the Classic flow the physical-design steps run in this order: static timing before place and route; `Floorplan`; power connections and row cutting; `TapEndcapInsertion`; `GeneratePDN` (the power grid); I/O placement; `GlobalPlacement`; repair steps; `DetailedPlacement`; `CTS`; timing repair after CTS; `GlobalRouting`; antenna check and repair; `DetailedRouting`; `FillInsertion`; parasitic extraction (`RCX`); `STAPostPNR`; `IRDropReport`; then stream-out to GDSII and the signoff checks.

`final/metrics.json` collects the metrics. Read them in groups:

| Group | Metric names | What to look for |
|---|---|---|
| Size | `design__die__area`, `design__core__area`, `design__instance__area`, `design__instance__count`, `design__instance__utilization` | Utilisation near your target, plus the buffers repair added |
| Timing | `timing__setup__ws`, `timing__hold__ws`, `timing__setup_vio__count`, `timing__hold_vio__count`, `clock__skew__worst_setup`, `clock__skew__worst_hold` | Worst slacks zero or positive, violation counts zero |
| Routing | `route__wirelength`, `route__drc_errors`, `route__antenna_violation__count`, `antenna__violating__nets` | DRC errors and antenna violations zero |
| Power | `ir__drop__worst`, `ir__voltage__worst`, `power__total`, `power__leakage__total` | Worst supply droop; the power split |
| Signoff | `magic__drc_error__count`, `design__lvs_error__count`, `design__xor_difference__count` | DRC and LVS clean, and the Magic and KLayout stream-outs agree |

A run is acceptable when every violation count is zero and no worst slack is negative, not when the flow merely finishes. The metrics library marks each metric as higher- or lower-is-better and gives it an aggregator (the minimum for worst slack), so the summary reports the worst case.

</details>
