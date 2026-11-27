---
title: "Physical design: floorplan, place, route, and reading layouts"
summary: How a netlist becomes geometry: floorplanning, placement, clock-tree synthesis, routing, power grid, antenna and design rules, the metal stack, and how to read a layout, a floorplan and an open-flow run.
level: advanced
minutes: 55
prerequisites: [synthesis-standard-cells]
reviewed: 2026-11-27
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
  - KLayout, layout viewer and editor | https://www.klayout.de/
  - Interconnect (integrated circuits), metal layer hierarchy | https://en.wikipedia.org/wiki/Interconnect_(integrated_circuits)
  - Jouppi et al., In-Datacenter Performance Analysis of a Tensor Processing Unit (ISCA 2017), Figure 2 floor plan | https://arxiv.org/abs/1704.04760
  - LibreLane newcomer tutorial (run directory, final views, reports) | https://librelane.readthedocs.io/en/latest/getting_started/newcomers/index.html
  - LibreLane repository, metrics library (names of the metrics a run reports) | https://github.com/librelane/librelane
---

## Why this matters

A synthesised netlist has no geometry. Physical design gives it some: where every cell sits, how the clock reaches every flip-flop, which wires run on which metal layer, and how power is delivered. These decisions set the clock frequency you can reach, the die area you pay for, and whether the chip can be manufactured at all.

For an AI accelerator, physical design is where the architecture meets the wire. A systolic array moves data between neighbouring processing elements every cycle; if placement keeps neighbours close, the wires are short and fast, and if it does not, the clock slows. The biggest blocks on an accelerator die are memory macros and arrays of identical MAC tiles, and how they are arranged decides the length of the longest wires. The first-generation Google TPU paper (ISCA 2017) states the result of that arrangement in its floor-plan figure: data buffers take 37 % of the die, compute 30 %, I/O 10 % and control 2 %. A designer who reads a floorplan can see at a glance where the area and the wires are.

This chapter assumes the previous chapters on the flow and on synthesis and standard cells. It teaches each physical-design stage in order, then spends equal time on reading the results: layers in a viewer, a floorplan, a congestion map and the reports of an open-source run.

## What you will be able to do

- Explain what each stage (floorplan, placement, clock tree, routing, power grid, antenna repair) does, and compute the basic floorplan geometry from a cell area and a utilisation target.
- Describe the metal stack, why lower layers are thin and upper layers thick, and use sheet resistance to compare wires on different layers.
- Say what design rules are, and what an antenna violation is.
- Open a layout in a viewer and identify the layers, cell rows, macros, I/O ring, power straps and clock tree.
- Read a floorplan of a real accelerator and identify the blocks.
- Walk through an open-flow run (LibreLane/OpenROAD) and read its metrics.

## Core ideas

### What physical design takes and gives

Physical design takes the gate-level netlist, the timing constraints (SDC), the library views (Liberty for timing, LEF for geometry) and the technology rules, and produces a layout: the position and orientation of every cell and macro, and the shapes of every wire and via. The open-source flow performs it with OpenROAD, which implements floorplanning, placement, clock-tree synthesis, routing and finishing in one application. The result is written as a DEF file or OpenROAD's database, and finally as GDSII.

The stages run in a fixed order, and each one fixes something that the next must accept.

| Stage | Decides | Needs from before |
|---|---|---|
| Floorplan | Die and core size, rows, I/O pin positions, macro positions, power grid | Netlist, LEF, utilisation target |
| Placement | Position of every standard cell | Floorplan |
| Clock-tree synthesis | The buffered network that carries the clock | Placed cells, clock definition |
| Global and detailed routing | The path of every wire | Placed and clocked design |
| Finishing | Fill cells, antenna repair, final checks, GDSII | Routed design |

Timing is analysed and repaired between these stages (buffering and resizing after placement and after clock-tree synthesis, for example). The chapter on timing closure covers that loop.

### Floorplanning

A **floorplan** defines the physical container. Two outlines matter. The **die** is the whole piece of silicon, including the area for the I/O ring and the seal. The **core** is the region inside it where standard cells and macros go. OpenROAD's `initialize_floorplan` command accepts either a **utilisation** (the percentage of the core area that cell area should occupy), with an optional aspect ratio and a core-to-die margin, or explicit die and core rectangles; the documentation warns that giving both may cause unexpected behaviour. The aspect ratio is the core height divided by its width, 1.0 by default.

The command also creates the **rows**. A row is a strip of the core one cell high, divided into sites (the unit from the LEF file). Standard cells are placed in rows only. The `make_tracks` command adds routing tracks for each metal layer, using the pitches and offsets from the technology LEF.

An example, with assumed inputs. Suppose synthesis reports 2.0 mm² of cell area and the team chooses 40 % utilisation (an assumed choice; real designs vary with congestion and the amount of timing repair expected).

- Core area = 2.0 mm² / 0.40 = **5.0 mm²**. With aspect ratio 1.0, the side is √5.0 mm = 2.236 mm = 2,236 µm.
- In the SKY130 high-density library a row is 2.72 µm high, so there are ⌊2,236.07 / 2.72⌋ = **822 rows** (822 × 2.72 = 2,235.84 µm of height).
- A site is 0.46 µm wide, so each row has ⌊2,236.07 / 0.46⌋ = **4,861 sites** (4,861 × 0.46 = 2,236.06 µm).
- Total sites = 822 × 4,861 = 3,995,742. Each site is 0.46 × 2.72 = 1.2512 µm², so the core offers 3,995,742 × 1.2512 µm² = 4.9995 mm² of cell area; 40 % of it, 2.0 mm², is what the netlist will fill.

Utilisation is a trade-off. A low value gives the router room and gives timing repair space for buffers, at a cost in die area (and so cost per chip). A high value saves area and risks unroutable congestion and failed timing repair. The right value depends on the design, and the early floorplan commonly changes it. The ORFS reference design `gcd` for SKY130, for example, sets `CORE_UTILIZATION = 38` in its configuration.

A DEF file records the floorplan. For the numbers above, with a 10 µm margin between die and core and 1,000 database units per micron, its relevant lines are (written by hand to show the syntax; the numbers follow from the calculation):

```
UNITS DISTANCE MICRONS 1000 ;
DIEAREA ( 0 0 ) ( 2256060 2255840 ) ;
ROW ROW_0 unithd 10000 10000 N  DO 4861 BY 1 STEP 460 0 ;
ROW ROW_1 unithd 10000 12720 FS DO 4861 BY 1 STEP 460 0 ;
TRACKS X 230 DO 4904 STEP 460 LAYER met2 ;
COMPONENTS 1 ;
  - _2_ sky130_fd_sc_hd__dfxtp_1 + PLACED ( 12300 12720 ) FS ;
END COMPONENTS
```

The `ROW` statement has the form: name, site, origin x and y, orientation, then `DO` the number of sites `BY` 1 `STEP` the site width and 0. Rows alternate orientation (`N` for normal, `FS` for flipped about the horizontal axis) so that adjacent rows share a power rail. The `COMPONENTS` entry places a cell at the lower-left corner given, with an orientation; 12,300 = 10,000 + 5 × 460, one whole number of sites into the row. The `TRACKS` line places 4,904 vertical `met2` tracks at the 0.46 µm pitch, starting at 0.23 µm: (2,256,060 − 230) / 460 rounds down to 4,903, plus one.

**I/O pins.** The block's ports are assigned positions on the die edge, near the logic they connect to and in an order that avoids crossing wires. In a full chip the I/O ring holds pad cells with ESD protection; in a block the pins are metal shapes on the edge.

**Macros.** Hard macros (memories, analog blocks, IP) are placed first, because they are large and fixed. Placement rules keep a **channel** or **halo** around each macro for routing and power, and orient pins toward the logic they serve. OpenROAD's macro placer is hierarchical: it clusters the design following its RTL hierarchy and data flow and places macros to minimise wirelength, with a minimum channel width you can set. Manual placement (`place_macro` at a given location and orientation) is common when an engineer knows the dataflow. Standard-cell rows are cut around the macros.

**Power-grid planning.** The core needs a grid of power and ground metal. The OpenROAD `pdn` module builds it from a few rules: rails on the lowest layer that follow the cell rows (`-followpins`, which "forms part of the stdcell rails"), wider straps on upper layers at a pitch you set, optional rings around the core or around macros, and vias at crossings between layers. The cells draw current through those rails, so the grid sets how much the supply droops at a cell, a subject for the chapter on timing closure and signoff. **Tap cells** are inserted at regular distances in a checkerboard pattern, and **endcaps** at the row ends (the `tapcell` command does both).

```figure
id: floorplan-annotated
kind: layout
what: A top-down floorplan drawing of a small accelerator block. A rectangle for the die with a thin margin and a core inside it. Horizontal standard-cell rows drawn as faint stripes, alternating orientation N and FS, with a magnified inset showing three rows and the shared rail. Four SRAM macros in the corners, each with a halo and a channel drawn around it. Input pins on the left edge and output pins on the right edge. Vertical power straps on a higher metal layer at regular pitch with via dots where they cross the horizontal rails, and a power ring around the core. Dimensions labelled with the numbers from the worked example: core 2,236 µm by 2,236 µm, 822 rows, 4,861 sites per row.
teaches: What the die, core, rows, macros, I/O pins and power grid look like in a floorplan, and how the geometry follows from utilisation.
```

### Placement

**Placement** assigns every standard cell a position in a row, with no overlaps. It has two parts. **Global placement** treats cells as movable blobs and finds positions that minimise total wirelength while spreading cells to a target density. OpenROAD's global placer is based on RePlAce, an analytic placer that solves electrostatic equations with Nesterov's method; its default target density is 0.7. The wirelength measure is usually **HPWL** (half-perimeter wirelength): for each net, the half-perimeter of the smallest box that contains its pins. The placer can be **timing-driven**, raising the weight of nets with low slack, and **routability-driven**, estimating congestion with RUDY (Rectangular Uniform wire DensitY) and inflating the area of congested regions to spread them out. **Detailed placement** (legalisation) then moves each cell to a legal site, aligned to a row, not overlapping, with the right orientation, with as little displacement as possible.

Two practical consequences. The placer cannot make a poor netlist good: a wide bus connecting two distant blocks is long however the cells are arranged. And the placer's results depend on the floorplan; moving a macro can change every wire length.

**Congestion** appears when more wires want to pass through a region than the layers there can carry. It is estimated during placement and measured by the global router. The usual remedies are lower local utilisation, moving macros to open channels, changing the RTL to reduce wide connectivity, or giving the router more layers.

### Clock-tree synthesis

A clock net reaches thousands of flip-flops and must arrive at all of them at nearly the same time. Routing it like a signal net would leave long, heavily loaded wires and large differences in arrival time. **Clock-tree synthesis (CTS)** builds a buffered tree instead.

- **Clock skew** is the difference in clock arrival time between two flip-flops. Skew between a launching and a capturing flip-flop adds to or subtracts from the time available for the logic between them.
- **Insertion delay** (also called clock latency) is the delay from the clock source to a flip-flop's clock pin through the tree.

OpenROAD's CTS (TritonCTS) builds buffered trees using buffers from a list you provide. With sink clustering enabled, it first groups flip-flops into clusters, each driven by a buffer, and builds an H-tree (a balanced, recursively branching tree) to those buffers; clock pins on macros are handled separately, with delay buffers to balance their latency against the registers. A report after the run lists the number of clock roots, buffers inserted, clock sub-nets and sinks; skew and latency are then read from the timing analysis. Before CTS the clock is treated as ideal, which is why SDC files carry a `set_clock_uncertainty` margin: it stands in for the skew you expect.

```figure
id: clock-tree-htree
kind: diagram
what: A balanced H-tree clock distribution over a square die. A clock root buffer at the centre, branching in alternating horizontal and vertical segments through three levels of buffers, to sixteen leaf buffers, each driving a cluster of flip-flops drawn as small squares. Each leaf shows an arrival time label (for example 0.52 ns, 0.53 ns, 0.51 ns) and the difference between the largest and smallest labelled "skew". A single macro in one corner has an extra delay buffer in front of its clock pin labelled "balances macro latency".
teaches: A clock tree is a balanced buffered network, and skew is the spread of arrival times at its leaves.
```

### Routing

**Routing** connects the pins of every net with wires on the metal layers and vias between them. It happens in two steps.

**Global routing** divides the die into a grid of **gcells** (rectangular tiles) and assigns each net a coarse path through them, counting how many wires use each tile boundary against its capacity. Where demand exceeds capacity, it rips up and reroutes nets, up to a set number of iterations; it is based on FastRoute in OpenROAD, and by default does not accept a result with remaining congestion. It also produces **route guides**, the regions each net should stay in.

**Detailed routing** places the actual wire segments and vias on the routing tracks within the guides, obeying the design rules. OpenROAD's detailed router (TritonRoute-based) is described by its building blocks: pin access analysis (finding legal via positions onto each cell's pins), track assignment, initial detailed routing, search and repair, and a DRC engine. It iterates, and its output includes a report of the design-rule violations that remain.

**Layers and directions.** Metal layers alternate preferred direction. In the SKY130 technology LEF, `li1` is vertical, `met1` horizontal, `met2` vertical, `met3` horizontal, `met4` vertical and `met5` horizontal. Routing against the preferred direction (a wrong-way segment) is allowed in limited amounts and costs more. Vias connect adjacent layers; they add resistance and are a common source of rule violations. A route from one cell to another typically climbs from the pin on `li1` through `mcon` to `met1`, runs along the horizontal layers or climbs to a vertical one, and returns.

### The metal stack

The wiring layers above the transistors are called the **back end of line (BEOL)**. They are not equal. The article on integrated-circuit interconnect describes the bottom layers as having "thin, narrow, tightly-packed wires, used only for local interconnect", and the top layers as the thickest, widest and most widely separated, "used for power and clock distribution networks". The SKY130 technology LEF gives the numbers (sheet resistance in ohms per square, thickness and width in micrometres):

| Layer | Direction | Pitch (µm) | Min. width (µm) | Thickness (µm) | Sheet resistance (Ω/sq) | R of 1 mm at min. width (Ω) |
|---|---|---|---|---|---|---|
| `li1` | vertical | 0.46 (x), 0.34 (y) | 0.17 | 0.1 | 12.2 | 71,765 |
| `met1` | horizontal | 0.34 | 0.14 | 0.35 | 0.125 | 893 |
| `met2` | vertical | 0.46 | 0.14 | 0.35 | 0.125 | 893 |
| `met3` | horizontal | 0.68 | 0.3 | 0.8 | 0.047 | 157 |
| `met4` | vertical | 0.92 | 0.3 | 0.8 | 0.047 | 157 |
| `met5` | horizontal | 3.4 | 1.6 | 1.2 | 0.0285 | 17.8 |

The last column is computed as sheet resistance × length / width (a wire of width W and length L is L / W squares): for `met1`, 0.125 × 1,000 / 0.14 = 892.9 Ω; for `met5`, 0.0285 × 1,000 / 1.6 = 17.8 Ω. The same millimetre of wire is 50 times more resistive on `met1` than on `met5` (892.9 / 17.8 ≈ 50). The upper layers have a pitch 10 times larger (3.4 against 0.34 µm), are 3.4 times thicker (1.2 against 0.35 µm), and carry far fewer wires per millimetre of die edge.

This explains how they are used. Short local connections go on the lower layers, where the density of wires is highest; long, timing-critical wires and the power grid go on the upper layers, where resistance is low. A resistance of 893 Ω for a millimetre of minimum-width `met1` is small next to the 5.7 kΩ effective drive resistance of an `inv_1` in the previous chapter, but a wire several millimetres long on a thin layer adds a delay that can break timing, and the router or the repair tool moves it to a thicker layer or adds buffers. A larger, more advanced process has many more layers and a more pronounced hierarchy, but the principle (thin and dense at the bottom, thick and sparse at the top) is the same. These numbers are for SKY130 and are not representative of a modern node.

```figure
id: metal-stack-cross-section
kind: 3d
what: A cross-section of the SKY130 back end of line, to scale in thickness. At the bottom the silicon with a transistor, then licon contacts up to li1 (0.1 µm thick), mcon up to met1 and via to met2 (each 0.35 µm thick), via2 to met3 and via3/via4 to met4 (0.8 µm thick), and met5 at the top (1.2 µm thick). Each layer is labelled with its direction (wire along the page, or out of the page), pitch and sheet resistance from the table. Wires on lower layers are drawn narrow and close together, upper wires wide and far apart, a long signal wire is shown climbing to met4 and back down.
teaches: Layer thickness, width and pitch all grow with height, so resistance falls and the number of wires per millimetre falls, which is why long wires and power use the top layers.
```

### Design rules

**Design rules** are the manufacturing constraints the layout must obey: minimum widths, minimum spacings, minimum areas, how far a via must be enclosed by the metal around it, and limits on metal density. They come from the foundry and are written into the technology LEF (for the router) and the DRC rule deck (for checking). The `met1` entry in the SKY130 technology LEF includes: minimum width 0.14 µm; spacing 0.14 µm, rising to 0.28 µm for wires 3 µm or wider; a minimum area of 0.083 µm²; and a maximum density of 70 % over a 700 µm window, checked in steps of 70 µm. The density rule is why designs get **metal fill**: unconnected dummy shapes added in empty areas so that the polish step of manufacturing sees an even density. A violation of any rule is a **DRC (design rule check)** error, and the routing step iterates to remove them.

### Antenna effects

During manufacturing, metal is patterned with plasma etching, and a metal wire exposed to the plasma collects charge. If that wire is connected to a transistor gate but not yet to a diffusion that can discharge it, the voltage can build until it damages the thin gate oxide. This is the **process antenna effect**. The LEF/DEF reference defines the **antenna ratio** as the metal area connected to a node divided by the gate area connected to it; foundries set a maximum, and the router checks it, with a partial model per layer or a cumulative one across layers.

The fixes are the ones the LEF/DEF reference lists. A **diode** cell next to the gate (the `diode_2` antenna cell of the previous chapter) gives the charge a path to discharge. **Layer hopping** moves the long run of a violating connection to a higher layer, because the connection to the gate is then made late in the process, after the driver's diffusion is connected. The OpenROAD antenna checker reports violating nets, and repair can insert diodes or re-route; in LibreLane's flow the steps are named `CheckAntennas` and `RepairAntennas`.

### Hierarchical design for large chips

A flat design of millions of cells makes the tools slow, makes a late change expensive, and limits parallel work. Large chips are therefore divided into **partitions** (blocks) that are floorplanned, placed, routed and timed separately, and assembled at the top level. The block is represented at the top by an abstract view (LEF for geometry, a Liberty-style timing model for timing), the same way a memory macro is.

AI accelerators suit this because they are regular. Consider the 256 × 256 array of processing elements from the synthesis chapter. Divide it into tiles of 16 × 16 PEs: (256 / 16)² = 256 identical tiles. Implement one tile as a block, once, tune its timing and power, and instantiate it 256 times; the top level places the tiles in a grid and routes only the connections between them. Abutting tiles (placing them edge to edge) lets neighbour wires be short and fixed. The cost is that the tile's boundary and pin positions have to be planned early, and that top-level timing paths across tiles are budgeted between blocks. The OpenROAD macro placer's hierarchical mode and ORFS's `OPENROAD_HIERARCHICAL` setting are open-source instances of the same idea.

## How to read a layout

A layout viewer shows the geometry: polygons on layers. The open-source viewer is **KLayout**, which, as its site describes, reads GDS2, OASIS, LEF/DEF and other formats and has a scripting environment for DRC and LVS. The OpenROAD GUI shows the design database directly, and Magic is the other open layout tool of the flow.

**Layers and colours.** Each layer in GDSII has a number and a data type, shown as "number/datatype". The SkyWater documentation lists the SKY130 numbers, and the layer-properties file that ships with OpenROAD-flow-scripts for the platform sets the display colours. Some of the main drawing layers:

| Layer | GDS number/type | Colour in that file | What it is |
|---|---|---|---|
| `nwell` | 64/20 | green | N-type well for PMOS transistors |
| `diff` | 65/20 | bright green | Active area (source and drain regions) |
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

Colours are a convention of one file and can be changed; always check the layer panel. In KLayout you can toggle layers on and off, which is the main reading technique: hide everything except `met1` to see rails and local wiring, then add `met2`, and so on.

```figure
id: klayout-cell-zoom
kind: layout
what: A zoomed KLayout-style view of the SKY130 inv_1 cell (1.38 µm wide, 2.72 µm tall) with layers coloured as in the table. A blue met1 rail along the bottom (VGND) and along the top (VPWR), each centred on the cell edge and 0.48 µm tall. A red poly gate running vertically through green diff regions, nwell around the upper half. The li1 shapes for input A (a 0.33 by 0.24 µm rectangle) and output Y, with grey mcon dots connecting li1 to met1. A scale bar and the cell boundary drawn as a dashed box.
teaches: How the layers stack in a real cell, and how its power rails, pins and transistor gates appear in the layout.
```

**What to look for, from the largest scale down.**

1. **Die and core.** The outer boundary, then the core inside it. The gap between them holds the I/O ring and seal.
2. **Macros.** Large rectangles, often with a regular internal pattern (memory arrays) or a solid fill on top layers. In a floorplan view they are labelled with the instance name. They are placed against edges and in corners, with channels between them.
3. **Standard-cell rows.** Zoomed in, the core is a stack of horizontal strips 2.72 µm tall (in this library), with a power rail between each pair. Cells are different widths, always whole numbers of sites. Empty gaps are filled by filler cells.
4. **Power grid.** Wide, regularly spaced straps on the upper layers (`met4` and `met5` in the SKY130 flow), running perpendicular to each other, joined by arrays of vias; the horizontal `met1` rails belong to the cell rows.
5. **I/O pins.** Small shapes on the edge, with labels.
6. **Clock tree.** Selecting the clock net highlights its buffers and wires, which should look like a balanced tree.
7. **Signal routing.** A dense mesh; look for horizontal wires on horizontal layers and vertical wires on vertical layers.

**Heat maps.** The OpenROAD GUI offers heat maps for pins, power, routing, placement and IR drop, and one for RUDY, a quick estimate of routing density. A hot region in the routing map is a congestion hotspot: look at what is there (a macro channel that is too narrow, or a block with heavy connectivity) and ask what the placer or the floorplan can change.

```figure
id: congestion-heatmap
kind: layout
what: A die outline with a heat-map overlay (blue = low, red = high) of routing congestion. Two macros are drawn as grey rectangles with a narrow channel between them, and a bright red hot spot fills that channel. A second milder warm region lies near the I/O pins at the left edge. Standard cell rows are drawn faintly. Arrows from the red spot to the text "channel too narrow for the wires that must cross it".
teaches: A congestion map shows where routing demand exceeds capacity, and the cause is usually something visible in the floorplan such as a narrow macro channel.
```

### Reading a real accelerator floorplan

Published floorplans are the best practice material. The Google TPU paper's Figure 2 is a floor plan of the first-generation TPU die, with its blocks shaded to match its block diagram. The paper's text and caption give these facts: the 24 MiB Unified Buffer takes "almost a third of the die", the Matrix Multiply Unit "a quarter", so the datapath is nearly two-thirds of the die; the light blue data buffers are 37 % of the die, the yellow compute 30 %, the green I/O 10 % and the red control just 2 %. The matrix unit contains 256 × 256 MACs and sits above 4 MiB of accumulators (4,096 accumulators of 256 elements of 32 bits). The paper also says that the 24 MiB buffer size was picked partly to match the pitch of the matrix unit on the die, which is a physical-design reason behind an architecture parameter (presumably so that the wires between buffer and array stay short and regular; the paper does not elaborate). Reading such a floorplan, ask the questions in this order: which blocks are big, which touch each other, which sit next to the I/O, and where the wires between the biggest blocks must run.

Identifying blocks on a die photograph works the same way. Memory macros show as regular arrays with a pattern, large uniform rectangles of logic as an array of repeated tiles, the I/O and PHY blocks as strips along the edges with a distinct, coarser structure, and control logic as a mottled, irregular region with no repetition. Vendors usually publish annotated photos; an unlabelled one is a guess, so use the labels where they exist.

## Worked example: reading an open-flow run

The LibreLane newcomer tutorial runs a small multiplier design through the open flow and leaves a run directory (described in the previous chapter). The physical-design steps appear as numbered folders. In the Classic flow's published step list, they run in this order: static timing before place and route; `Floorplan`; power connections and row cutting; `TapEndcapInsertion`; `GeneratePDN` (the power grid); I/O placement; `GlobalPlacement`; repair steps; `DetailedPlacement`; `CTS`; timing repair after CTS; `GlobalRouting`; antenna check and repair; `DetailedRouting`; `FillInsertion`; parasitic extraction (`RCX`); `STAPostPNR`; `IRDropReport`; then stream-out to GDSII and the signoff checks.

At the end, `final/metrics.json` collects the run's metrics. The names come from the LibreLane metrics library; read them in groups.

| Group | Metric names (as in the metrics library) | What to look for |
|---|---|---|
| Size | `design__die__area`, `design__core__area`, `design__instance__area`, `design__instance__count`, `design__instance__utilization` | Instance area / core area should match your utilisation target after repair added buffers |
| Timing | `timing__setup__ws`, `timing__hold__ws`, `timing__setup_vio__count`, `timing__hold_vio__count`, `clock__skew__worst_setup`, `clock__skew__worst_hold` | Worst slacks must be zero or positive and violation counts zero; skew is the clock tree's quality |
| Routing | `route__wirelength`, `route__drc_errors`, `route__antenna_violation__count`, `antenna__violating__nets` | DRC errors and antenna violations must be zero |
| Power | `ir__drop__worst`, `ir__voltage__worst`, `power__total`, `power__leakage__total` | Worst voltage drop on the grid; power split |
| Signoff | `magic__drc_error__count`, `design__lvs_error__count`, `design__xor_difference__count` | DRC and LVS clean, and the two stream-outs (Magic and KLayout) agree |

A run is acceptable when every violation count is zero and every worst slack is not negative, not when the flow merely completes. The metrics library marks each metric as higher-is-better or lower-is-better and gives it an aggregator (the minimum for worst slack, for example), so the summary reports the worst case. Then open the result in KLayout or the OpenROAD GUI (the tutorial gives the commands: a flow option to open in KLayout, and another to open in OpenROAD), and walk the checklist above from the die down to the clock tree.

## Common mistakes

- **Setting utilisation from area alone.** A value that is too high gives congestion and failed timing repair; too low wastes die area. Treat it as a variable to tune.
- **Confusing die and core.** Utilisation is relative to the core, not the die.
- **Placing macros last or by hand without thinking about the dataflow.** Macros fix the shape of everything else. Place them first, orient the pins toward the logic, and leave routing channels.
- **Expecting placement to fix connectivity.** A placer minimises wirelength for the netlist it is given. A bus between distant blocks needs an RTL or floorplan change.
- **Treating the clock as ideal after CTS.** After the tree is built, analysis must use propagated clock arrival times, not the ideal clock that the pre-CTS constraints assumed.
- **Routing power and clocks like signals.** Use the upper layers and a dedicated grid and tree.
- **Ignoring antenna and density rules until the end.** They are cheap to fix during routing and expensive to find at signoff.
- **Reading colours as law.** Colours belong to a layer-properties file; check the layer list and the layer numbers.
- **Declaring success when the flow completes.** Check the violation counts and worst slacks.
- **Using SKY130 numbers as modern-node numbers.** They teach the structure; absolute values differ greatly at advanced nodes.

## Check yourself

<details><summary>1. A block's synthesised cell area is 0.50 mm². You target 50 % utilisation and aspect ratio 1.0 in SKY130 high density. How many rows and sites per row does the core have?</summary>

Core area = 0.50 / 0.50 = 1.0 mm² = 1,000,000 µm². Side = √1,000,000 = 1,000 µm. Rows: ⌊1,000 / 2.72⌋ = 367 (367 × 2.72 = 998.24 µm). Sites per row: ⌊1,000 / 0.46⌋ = 2,173 (2,173 × 0.46 = 999.58 µm). Total site area is 367 × 2,173 × 1.2512 µm² = 997,821 µm², about 1.0 mm² as intended.
</details>

<details><summary>2. A 4 mm long signal wire is routed at minimum width on `met1`, and the same wire could be routed on `met4` at its minimum width. What are the resistances, and what does that say about where the router should put it?</summary>

On `met1`: 0.125 Ω/sq × 4,000 µm / 0.14 µm = 3,571 Ω. On `met4`: 0.047 × 4,000 / 0.3 = 627 Ω. The `met4` wire has about one sixth of the resistance (3,571 / 627 = 5.7). A long, timing-critical wire belongs on an upper layer, with the vias to reach it adding some resistance of their own, which is why very short nets stay low and only long ones climb.
</details>

<details><summary>3. A congestion map shows a red hot spot between two SRAM macros. Name two floorplan changes that might help and one RTL-level change.</summary>

Widen the channel between the macros (a larger minimum channel size), or move one macro so the wires need not cross there; also re-orient the macros so their pins face the logic they serve rather than each other. At the RTL level, reduce the number of wires that must cross the region, for example by registering and narrowing an unnecessarily wide bus between the two blocks, or by restructuring so that the two memories are accessed by logic placed beside each of them.
</details>

<details><summary>4. A run's metrics show `timing__setup__ws` = −0.12 and `route__drc_errors` = 0 in the unit of the library (ns). Is the run acceptable?</summary>

No. A negative worst slack means at least one path misses setup by 0.12 ns at the corner that reported it, so the design fails its clock target even though the layout is clean of rule violations. Look at the worst path in the timing report, then decide whether the fix is a looser clock, a constraint correction, a floorplan or RTL change, or timing repair (the next chapter).
</details>

<details><summary>5. Why does a tile-based hierarchical design of a 256 × 256 PE array need the tile pins planned early?</summary>

The top level sees each tile only as an abstract block with pins and a timing model, and the connections between neighbouring tiles must line up when they abut. If a tile's pin positions change late, the abutment and every top-level wire to the tile change with it, and 256 instances are affected at once. The tile's timing model also fixes the time budget for the paths that cross its boundary, so those budgets must be agreed before the tile is finished.
</details>

<details><summary>6. What does the antenna ratio measure, and which two repairs does the LEF/DEF reference describe?</summary>

It is the ratio of metal area connected to a node (during etching, charge collects on that metal) to the gate area connected to the same node; a high ratio means a high chance of damaging the gate oxide. The two repairs: add an antenna diode that gives the charge a discharge path, and move the connection to higher metal layers (layer hopping) so that the long metal is connected to the gate late in the process, after the driver's diffusion is already connected.
</details>

## Go deeper

**Run a design.** Follow the LibreLane newcomer tutorial (listed in the sources) on its small multiplier example. Open the result in KLayout and in the OpenROAD GUI. Switch layers on and off one at a time, find a `met1` rail and a `met4` strap, and use the heat-map menu to look at RUDY and placement density. Compare `design__instance__utilization` in `metrics.json` with the utilisation in your configuration.

**Reproduce the floorplan arithmetic.** Read the site and layer definitions from the technology LEF in the OpenROAD-flow-scripts `sky130hd` platform directory. Recompute the rows and sites for your own design, and check them against the `ROW` lines of the DEF the flow writes.

**Read primary documents.** The OpenROAD documentation pages in the sources describe each command and its options; read the floorplan, placement and CTS pages first. The LEF/DEF reference's antenna appendix explains the antenna calculation. The first-generation TPU paper's floor-plan figure is worth a long look.

**Look at published floorplans.** Hot Chips and ISSCC presentations on AI accelerators often include annotated floorplans or die photographs. For each, list the biggest blocks, their share of the die where it is stated, and what the layout implies about the dataflow.

**Where this goes next.** The next chapter covers static timing analysis in depth, the variation corners, the repair loop that closes timing, and the other signoff checks (IR drop, electromigration, DRC, LVS) that decide whether the layout can go to the foundry.
