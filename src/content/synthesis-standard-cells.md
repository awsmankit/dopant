---
title: Synthesis, standard cells and reading a netlist
summary: What logic synthesis does, how standard cells and Liberty files describe the gates it uses (with a worked table interpolation on a real SKY130 cell), how SDC constraints steer it, and how to read a gate-level netlist and synthesis reports.
level: advanced
minutes: 55
prerequisites: [chip-design-flow-overview, clocks-and-timing]
reviewed: 2026-11-27
sources:
  - Liberty User Guides and Reference Manual Suite, Version 2013.03 (Synopsys; mirror hosted by UC Berkeley) | https://people.eecs.berkeley.edu/~alanmi/publications/other/liberty13_03.pdf
  - OpenSTA repository, liberty/TableModel.cc (table lookup and interpolation in an open timing analyser) | https://github.com/The-OpenROAD-Project/OpenSTA/blob/master/liberty/TableModel.cc
  - OpenSTA command reference (create_clock, set_input_delay, set_output_delay, set_false_path, set_multicycle_path, set_clock_uncertainty) | https://github.com/The-OpenROAD-Project/OpenSTA/blob/master/doc/Commands.md
  - OpenROAD-flow-scripts, sky130hd platform (SKY130 high-density Liberty, technology LEF and cell LEF used in this chapter) | https://github.com/The-OpenROAD-Project/OpenROAD-flow-scripts/tree/master/flow/platforms/sky130hd
  - SkyWater SKY130 foundry-provided standard-cell libraries (hd, hdll, hs, ms, ls, lp, hvl) | https://skywater-pdk.readthedocs.io/en/main/contents/libraries/foundry-provided.html
  - SkyWater SKY130 high-voltage library repository (level-shifter cell names) | https://github.com/google/skywater-pdk-libs-sky130_fd_sc_hvl
  - LibreLane synthesis script (the Yosys steps its Classic flow runs) | https://github.com/librelane/librelane/blob/main/librelane/scripts/pyosys/synthesize.py
  - Yosys repository (help text of the stat, check, abc and dfflibmap passes) | https://github.com/YosysHQ/yosys
  - OpenRAM, an open-source SRAM compiler | https://github.com/VLSIDA/OpenRAM
  - LEF/DEF 5.8 Language Reference, LEF syntax | https://coriolis.lip6.fr/doc/lefdef/lefdefref/LEFSyntax.html
---

## Why this matters

Synthesis is the first point where your RTL becomes a count of physical things. A 256 × 256 array of processing elements with a 26-bit accumulator in each has 65,536 × 26 = 1,703,936 accumulator flip-flops. In the open SKY130 high-density library one such flip-flop (`dfxtp_1`) has an area of 20.0192 µm², so the accumulators alone take 1,703,936 × 20.0192 µm² = 34.1 mm², before any multiplier, wire or memory. The same arithmetic in another process gives a different answer, and a change from 26 to 24 accumulator bits saves 65,536 × 2 flip-flops. Area, speed and power are properties of cells in a library, and synthesis is the program that chooses them.

It is also where timing first becomes real. The delay numbers that decide whether your clock target is reachable come from tables in the library's Liberty file, and the constraints that tell the tools what the clock target is come from an SDC file. If you cannot read those two files and the netlist that results, you cannot tell whether a timing report is believable, and you cannot tell the synthesis tool what you want.

This chapter assumes the flow stages from the earlier chapter and the idea of setup and hold from the chapter on clocks and timing. It uses the open SKY130 library for every number, because its files are public: the Liberty, LEF and netlist examples below are read from them.

## What you will be able to do

- Describe the steps of logic synthesis and say what each decides.
- Explain what a standard cell is, why cells share a height, and what drive strength, threshold-voltage variants and special cells are for.
- Read a Liberty file: the units, the cell and pin groups, timing arcs and delay tables, and interpolate a value from a table by hand.
- Write a basic SDC file and say what each command tells the tools.
- Read a gate-level netlist and a synthesis report and check them against the library.

## Core ideas

### What logic synthesis does

**Logic synthesis** turns RTL into a netlist of cells from a particular library, which together compute the same function, meet the timing constraints if they can be met, and use as little area and power as the tool can manage. It runs in stages, and it helps to know them because each one is a place where your RTL style matters.

1. **Elaboration.** The tool reads the Verilog, builds the module hierarchy and turns each `always` block into registers, latches and multiplexers. This is where the coding rules of the RTL chapter pay off: a block that infers a latch produces a latch here. In Yosys this is the `proc` family of passes.
2. **Generic optimisation.** Technology-independent clean-up: constant propagation, removal of unused logic, merging of identical logic, recognising state machines, sharing arithmetic units and reducing widths. The LibreLane script (the open flow's synthesis step) runs sequences of Yosys passes such as `opt`, `fsm`, `wreduce`, `alumacc` and `share` here.
3. **Technology mapping of flip-flops.** Each abstract flip-flop or latch is replaced by a library cell with matching behaviour. Yosys's `dfflibmap` pass does this from the Liberty file, and its help text notes that it may add inverters where the library's flip-flops differ from what the design asked for.
4. **Technology mapping of logic.** The remaining logic, represented as a network of simple gates, is covered with library cells chosen for area or delay. Yosys calls the ABC logic-synthesis tool for this step (`abc -liberty`), and passes it the clock period as a delay target in picoseconds (`-D`) and a small constraints file.
5. **Sizing, buffering and clean-up.** Choosing between drive strengths of the same function, adding buffers on high-fanout nets, and tying constant inputs high or low with tie cells.

Two things follow from this order. Synthesis does not know where cells will sit, so it cannot know wire delay; its timing is based on cell delays and rough load estimates, and the real answer comes after placement and routing. And synthesis steers by the constraints you give: with a loose clock period it will pick small cells, with a tight one it will upsize and restructure, at a cost in area. The LibreLane flow offers named strategies for this, such as `AREA` and `DELAY` variants, each of which is a different ABC script.

### Standard cells

A **standard cell** is a pre-designed, pre-characterised layout of a small function (an inverter, a NAND gate, a flip-flop) built to a fixed template so that cells can be placed side by side in rows. The template is what makes automatic place and route possible.

The properties that matter, all of which you can read from the public SKY130 high-density (`sky130_fd_sc_hd`) files:

- **Fixed height and a placement site.** All cells in a row have the same height, and their widths are whole multiples of a **site** (the smallest placement step). In the technology LEF file the site `unithd` is 0.46 µm wide and 2.72 µm tall. The inverter `inv_1` is 1.38 µm × 2.72 µm, which is 3 sites wide (1.38 / 0.46 = 3).
- **Tracks.** Routing runs on a grid of tracks. The first metal layer, `met1`, has a pitch of 0.34 µm in the same file, so the 2.72 µm cell height equals 2.72 / 0.34 = 8 horizontal tracks. Cell height is quoted as "N tracks" for this reason.
- **Shared power rails.** In the SKY130 cell LEF, the ground pin is a `met1` rail centred on the bottom edge of the cell (y from −0.24 to 0.24 µm) and the power pin a `met1` rail centred on the top edge (y from 2.48 to 2.96 µm). Rows are normally placed alternately flipped, so that two neighbouring rows share one rail.
- **Pins.** Each cell's LEF abstract lists its pins as rectangles. In `inv_1`, input `A` is a 0.33 µm × 0.24 µm rectangle on `li1`, the local-interconnect layer below `met1`. **Pin access** means the router can reach those rectangles with a via; cells with tight, crowded pins are harder to route.
- **Area.** The area in the Liberty file equals the LEF width times height: for `inv_1`, 1.38 × 2.72 = 3.7536 µm², the value in both files.

#### Drive strengths

Most functions come in several **drive strengths**, written as a suffix (`inv_1`, `inv_2`, `inv_4`). A larger cell has wider transistors, so it presents more input capacitance and drives its output harder. Reading three SKY130 inverters from the Liberty file at the same input slew gives:

| Cell | Area (µm²) | Input capacitance (pF) | Approx. effective drive resistance (kΩ) |
|---|---|---|---|
| `inv_1` | 3.7536 | 0.002302 | 5.7 |
| `inv_2` | 3.7536 | 0.004459 | 3.1 |
| `inv_4` | 6.256 | 0.009004 | 1.9 |

The last column is the slope of the rising-delay table against load, between two points at an input slew of 0.0531 ns, so it is an estimate from the table, not a number the library states. The point is the trend: doubling the drive roughly halves the resistance, costs about double the input capacitance (so the previous stage slows down), and area does not scale in proportion; `inv_1` and `inv_2` have the same footprint here. Choosing sizes is a trade-off that sizing tools make with the table values.

#### Cell families and variants

A real process comes with several libraries or variants of the same functions. The SkyWater documentation describes seven foundry libraries for SKY130, of which `hd` (high density) is the common choice. `hdll` has the same cell height as `hd` and is described as lower leakage by a factor of 5 to 10; `hs`, `ms` and `ls` are high-, medium- and low-speed (and so high-, medium- and low-leakage) variants at a 3.33 µm height; `lp` is low power; `hvl` is a 5 V library at 4.07 µm height. Commercial libraries commonly offer the same logic in variants with different **threshold voltages** (low, standard, high): the low-threshold version is faster and leaks more. Tools can use fast cells only on critical paths and leave the rest in low-leakage cells. SKY130 does not use that naming, but the trade-off (speed against leakage, set by transistor design) is the same.

#### Sizes of real cells

A flip-flop is large compared with a gate. From the SKY130 high-density LEF (the product of each macro's width and height):

| Cell | Function | Area (µm²) | Relative to `nand2_1` |
|---|---|---|---|
| `nand2_1` | 2-input NAND | 3.7536 | 1.00 |
| `a21oi_1` | AND-OR-invert: Y = !((A1 & A2) \| B1) | 5.0048 | 1.33 |
| `xor2_1` | 2-input XOR | 8.7584 | 2.33 |
| `mux2_1` | 2:1 multiplexer | 11.2608 | 3.00 |
| `dlxtp_1` | D latch | 15.0144 | 4.00 |
| `dfxtp_1` | D flip-flop | 20.0192 | 5.33 |
| `dfrtp_1` | D flip-flop with asynchronous reset | 25.024 | 6.67 |

Two facts for the RTL chapter's rules. A flip-flop costs as much as five or six simple gates, so adding pipeline stages is not free. And the flip-flop with an asynchronous reset (`dfrtp_1`) is 25.024 / 20.0192 = 1.25 times the area of the one without, so a reset on every datapath register has a visible area cost.

#### Special cells

Besides logic and flip-flops, libraries hold cells that exist for the flow rather than the function. All of these are present in the SKY130 high-density files.

- **Clock-gate cell** (`dlclkp_1`): a latch plus an AND gate in one cell, with a `GATE` enable, a `CLK` input and a gated clock output `GCLK`. In the Liberty file it is marked `clock_gating_integrated_cell : "latch_posedge"`, and its enable pin has setup and hold constraints against the clock. Synthesis can insert one in place of an enable multiplexer on a bank of flip-flops.
- **Isolation cell** (for example `lpflow_isobufsrc_1`, function `A & !SLEEP`): forces its output to a known value when a power domain is switched off, so the powered part does not see floating signals.
- **Level shifter**: carries a signal between domains at different supply voltages. SKY130's high-voltage library has cells named `lsbufhv2lv` and `lsbuflv2hv`.
- **Tap cell** (`tapvpwrvgnd_1`, class `WELLTAP` in the LEF): ties the wells to the supplies at regular intervals, which is the usual guard against latch-up. It is placed by the floorplanner, not by synthesis.
- **Filler** (`fill_1`, class `SPACER`) and **decap** (`decap_3`) cells: fill gaps in rows so that rails and wells are continuous; the decaps also add capacitance between the supply rails. Added after placement.
- **Antenna diode** (`diode_2`, class `ANTENNACELL`): protects a gate input during manufacturing from charge collected on a long wire. Added during routing repair.
- **Tie cell** (`conb_1`): provides a constant 1 or 0 for inputs that must be tied.

#### Memories are macros

Synthesis cannot make an efficient large memory out of flip-flops and multiplexers. The LibreLane script runs Yosys's `memory_map`, which maps memories to ordinary cells; a buffer of kilobytes built that way is enormous, since a flip-flop alone (`dfxtp_1`) is 20.0192 µm² per bit. Real memories are instantiated as **hard macros**: pre-built blocks with their own LEF (size and pin positions), Liberty (timing) and layout, produced by a memory compiler or supplied in the PDK. The open-source OpenRAM project is an SRAM compiler that generates layout, netlists, timing and power models and routing models; the GF180MCU PDK repository includes an SRAM macro directory. In your RTL, the memory appears as an instance of a module whose behaviour in simulation is a model and in synthesis a black box.

### Reading a Liberty file

A **Liberty** file (`.lib`) is a text file in a nested group syntax that describes the cells of a library for synthesis and timing tools. The format is defined by the Liberty reference manual, which is the primary document. A file is organised like this.

```figure
id: liberty-structure
kind: diagram
what: A nested-box diagram of a Liberty file. Outer box "library (sky130_fd_sc_hd__tt_025C_1v80)" containing a header strip (time_unit 1ns, capacitive_load_unit 1 pF, leakage_power_unit 1 nW, voltage_unit 1 V), an operating_conditions box (1.8 V, 25 C), several lu_table_template boxes, and many cell boxes. One cell box (inv_1) is expanded: area, cell_leakage_power, pin A (capacitance, direction input), pin Y (function !A, internal_power, timing group containing related_pin A, timing_sense negative_unate, timing_type combinational, and the four tables cell_rise, cell_fall, rise_transition, fall_transition). A second expanded box shows dfxtp_1 with an ff group, pin CLK (clock true), pin D with setup_rising and hold_rising constraint tables, and pin Q with a timing arc related to CLK.
teaches: The hierarchy library, cell, pin, timing, table, and where each number a timing tool needs lives.
```

**The header.** The header sets the units for the whole file. In the SKY130 `tt_025C_1v80` library they are `time_unit : "1ns"`, `capacitive_load_unit(1.0, "pf")`, `voltage_unit : "1V"`, `leakage_power_unit : "1nW"`, and the operating conditions are 1.8 V and 25 °C (the name `tt_025C_1v80` encodes typical process, 25 °C, 1.80 V). Always read the units first: delay tables are in nanoseconds, loads in picofarads, leakage in nanowatts. Other libraries use other units, and a wrong unit is a factor-of-1,000 error.

**Table templates.** A `lu_table_template` names what the two axes of a table mean. The one called `del_1_7_7` says `variable_1 : "input_net_transition"` and `variable_2 : "total_output_net_capacitance"`, with 7 points on each axis. So a delay table is a function of two things: how slowly the input signal is changing (**slew**, also called transition time) and how much capacitance the output drives (**load**). The actual axis values are repeated in each table as `index_1` and `index_2`.

**A cell.** Each `cell` group has an `area` and a `cell_leakage_power`, and often several `leakage_power` entries with `when` conditions giving leakage per input state. For `inv_1` the library gives 0.0104575 nW for input `A` high and 0.0001958 nW for input low, with an average `cell_leakage_power` of 0.0053266820 nW. For a flip-flop, the data stored matters less, and `dfxtp_1`'s average is 0.0084386 nW.

**A pin.** Input pins have `capacitance` (for `inv_1`'s `A`, 0.002302 pF) which loads whatever drives them; the load on a net is the sum of the input capacitances of the pins on it plus the wire. Output pins have a Boolean `function` (for `inv_1`, `Y`: `(!A)`), a `max_capacitance` and `max_transition` that the tools must not exceed, and `timing` groups.

**A timing arc.** A `timing` group describes one input-to-output path through the cell (or a constraint between two pins). It names the `related_pin` (the input), a `timing_sense` and a `timing_type`.

- `timing_sense` says how the output moves when the input moves: `positive_unate` (output moves the same way, as in an AND gate), `negative_unate` (opposite, as in an inverter or NAND) or `non_unate` (depends on other inputs, as in XOR). The manual defines them that way. A timing tool uses this to know that a rising input produces a falling output for `inv_1`, so a rising-input transition pairs with `cell_fall`.
- `timing_type : combinational` is an ordinary gate path. Sequential cells use other types: `setup_rising` and `hold_rising` give the constraints that the data input must meet around the rising clock edge.

**The delay tables.** Each arc has four two-dimensional tables: `cell_rise` and `cell_fall` give the delay from the input crossing its threshold to the output crossing its threshold for a rising or falling output; `rise_transition` and `fall_transition` give the output slew. This is the **non-linear delay model (NLDM)**, which the manual describes as computed by table lookup and interpolation. Here is the `cell_rise` table for `inv_1`, input `A` to output `Y`, corner values only (units ns, rows by input slew, columns by output load):

| Input slew (ns) ↓ / load (pF) → | 0.0005 | 0.00356533 | 0.00952062 | 0.181284 |
|---|---|---|---|---|
| 0.01 | 0.0203433 | 0.0388749 | 0.0728467 | 1.0383745 |
| 0.0531329 | 0.0373555 | 0.0566328 | 0.0903158 | 1.0619717 |
| 0.122474 | 0.0547083 | 0.0847049 | 0.1211221 | 1.0860455 |
| 1.5 | 0.1833476 | 0.2904738 | 0.4311227 | 1.6968695 |

(The real table has 7 rows and 7 columns; these are four of each.) Two patterns appear in every table. Delay grows with load, steeply: the cell's output resistance charges the load capacitance. And delay grows with input slew, because a slowly rising input takes longer to switch the gate. The ratio of delay change to load change is the effective drive resistance used in the drive-strength table above.

**Sequential cells.** A flip-flop has an `ff` group naming its clock (`clocked_on : "CLK"`) and next state (`next_state : "D"`). Its `Q` output has a timing arc from `CLK` (the clock-to-output delay, in tables with the same form as above). Its `D` input has `setup_rising` and `hold_rising` timing groups whose tables are indexed by the clock slew and the data slew. In `dfxtp_1`, the `rise_constraint` of the setup group, read at the first row and column (both slews 0.01 ns), is 0.0508281 ns for rising data; the hold group's `rise_constraint` at the same point is negative, −0.0285176 ns. A negative hold time means the data may change slightly before the clock edge and still be captured correctly. These values are used in the chapter on timing closure.

**Power.** Leakage is the `leakage_power` numbers above. Switching power comes from `internal_power` tables (energy per output transition as a function of slew and load) plus the dynamic power of charging the capacitances, which tools compute from pin and wire capacitances and the switching activity.

### Worked example: interpolating a delay by hand

An inverter `inv_1` has an input slew of 0.08 ns and drives three `inv_1` input pins plus 0.002 pF of wire (an assumed value). What is the delay of its rising output, and what slew does the next stage see?

**Load.** 3 × 0.002302 pF (the pin capacitance of `A`) = 0.006906 pF, plus 0.002 pF of wire, is 0.008906 pF.

**Find the cell.** The input slew 0.08 ns lies between the axis values 0.0531329 and 0.122474 (rows 3 and 4 of the 7). The load 0.008906 pF lies between 0.00356533 and 0.00952062 (columns 3 and 4). The four surrounding table values for `cell_rise` are:

| | load 0.00356533 | load 0.00952062 |
|---|---|---|
| slew 0.0531329 | 0.0566328 | 0.0903158 |
| slew 0.122474 | 0.0847049 | 0.1211221 |

**Weights.** Position along the slew axis: (0.08 − 0.0531329) / (0.122474 − 0.0531329) = 0.38746. Position along the load axis: (0.008906 − 0.00356533) / (0.00952062 − 0.00356533) = 0.89679.

**Interpolate along the load axis in each row.**
- Row 0.0531329: 0.0566328 + 0.89679 × (0.0903158 − 0.0566328) = 0.0566328 + 0.89679 × 0.033683 = 0.086840 ns.
- Row 0.122474: 0.0847049 + 0.89679 × (0.1211221 − 0.0847049) = 0.0847049 + 0.89679 × 0.036417 = 0.117364 ns.

**Interpolate along the slew axis.** 0.086840 + 0.38746 × (0.117364 − 0.086840) = 0.086840 + 0.38746 × 0.030524 = **0.098667 ns**, about 98.7 ps. (Interpolating in the other order gives the same value, because the method is bilinear. A script gives 0.098666 ns.)

The same weights on the `rise_transition` table (corner values 0.0404175, 0.087847, 0.054273, 0.0916769) give an output slew of 0.084837 ns.

**The next stage.** Now let a second `inv_1` follow, driving the same load. Its input is the first stage's rising output, so its output falls, and the arc used is `cell_fall`, at an input slew of 0.084837 ns. This slew also lies between rows 0.0531329 and 0.122474; the slew weight is (0.084837 − 0.0531329) / 0.0693411 = 0.45722, and the load weight is as before. With the corner values 0.0410519, 0.0615784, 0.0579953 and 0.087258, the interpolation gives 0.070789 ns. The two stages together take 0.098667 + 0.070789 = **0.169456 ns**, about 169 ps.

Three points to take from it. First, the output slew of one stage is the input slew of the next, so errors and slow edges propagate along a path; this is why timing tools carry slew along with delay. Second, a rising and a falling transition of the same gate have different delays, so a tool tracks both. Third, the method is the standard one: the Liberty manual says nonlinear delays are computed by table lookup and interpolation, and OpenSTA's `TableModel.cc` performs linear interpolation with weights computed as above, and extrapolates when a point falls outside the table (as the manual says a tool may). Other tools may differ in detail, so a hand calculation will match a tool report closely, not always to the last digit.

```figure
id: nldm-interpolation
kind: plot
what: A 3D surface plot or heat map of the inv_1 cell_rise table (x axis: input slew 0.01 to 1.5 ns on a log scale, y axis: load 0.0005 to 0.181 pF on a log scale, z axis: delay in ns), with a zoomed inset showing the four surrounding table points around slew 0.08 ns and load 0.008906 pF as dots, the interpolation weights 0.38746 and 0.89679 as labelled fractions along each axis, and the interpolated value 0.098667 ns as a marker.
teaches: A delay table is a surface sampled on a grid, and the tool reads between the grid points by weighting the four nearest values.
```

### Constraints: SDC

Synthesis and timing tools need to be told the timing intent that is not in the RTL: which clock, how fast, when inputs arrive, and what the outside world needs. This goes in a **Synopsys Design Constraints (SDC)** file, a script in Tcl with a set of timing commands. The open timing analyser OpenSTA reads SDC, as do the commercial tools, and its command reference is the source for the descriptions below.

```tcl
create_clock -name clk -period 5.0 [get_ports clk]
set_clock_uncertainty 0.25 [get_clocks clk]
set_input_delay  1.0 -clock clk [get_ports {in_valid in_data[*]}]
set_output_delay 1.5 -clock clk [get_ports {out_valid out_data[*]}]
set_false_path -from [get_ports rst_n]
```

- **`create_clock`** defines a clock: a name, a period (here 5.0 time units, which a tool reads in the library's time unit, so 5.0 ns in the SKY130 file) and the port it enters on. If no waveform is given the clock rises at 0 and falls at half the period. A clock with no pin attached is a virtual clock, usable as a reference for input and output delays.
- **`set_clock_uncertainty`** takes margin off the available period for jitter and, before a clock tree exists, for skew you expect later. It is a number the designer chooses.
- **`set_input_delay`** states that an input arrives this long after the clock edge, which leaves the remaining period for the logic inside. OpenSTA's reference notes that paths from inputs with no input delay are not reported, so an unconstrained input silently goes unchecked.
- **`set_output_delay`** states how much of the period the outside world needs after the signal leaves, so the inside logic has the rest.
- **`set_false_path`** tells the tools to ignore timing along a path, for example from a static reset or configuration input. It removes checking; use it only for paths that really cannot matter and write down why.
- **`set_multicycle_path`** tells the tools a path is allowed more than one cycle between launch and capture (the default is one). A multicycle setup exception normally has to be paired with a hold exception; the chapter on timing closure works through why.

With a 5.0 ns clock, an input delay of 1.0 ns, and uncertainty of 0.25 ns, a path from an input to the first flip-flop has 5.0 − 1.0 − 0.25 = 3.75 ns, less the flip-flop's setup time, for its logic. That is the budget the synthesis tool maps against. A wrong constraint (a clock period too long, a missing input delay) gives a netlist that looks fast and fails on the real clock.

### The synthesis flow in an open tool

The open flow's synthesis step is a script that drives Yosys. The following are the passes it runs, read from LibreLane's script, and the reports it leaves.

1. Read the Verilog, build the hierarchy with the named top module, and run the process-to-gates passes.
2. Flatten the hierarchy (according to the hierarchy-mode setting), run the generic optimisations, map memories to cells, and technology-map the arithmetic and the remaining generic gates.
3. Run `dfflibmap -liberty <lib>` to map flip-flops to library flip-flops.
4. Write a small SDC for ABC containing a driving-cell and an output-load setting, and run `abc` with a generated script, the Liberty file, and the clock period in picoseconds as a delay target.
5. Tie undriven constants with tie cells (`hilomap`), optionally insert buffers, and write the netlist with `write_verilog`.

It also writes reports into a `reports` directory in the step's folder: a `check` report before synthesis (`pre_synth_chk.rpt`), `stat` area and cell-count reports at several points (`pre_techmap.rpt`, `post_dff.rpt`, and the final `stat.rpt` with a JSON version), and a final `chk.rpt`.

Yosys's help text describes what these passes report. `check` identifies combinational loops, two or more conflicting drivers on one wire, used wires with no driver, and cells of an unknown internal type. `stat` prints the number of objects in the design and, given a Liberty file, extracts cell areas from it, which gives the total area.

## How to read a gate-level netlist

A synthesised netlist is Verilog in which every instance is a library cell. Here is a small one in the style of Yosys's `write_verilog` output (written by hand for this chapter to show the structure, with real SKY130 cell and pin names, not copied from a tool run):

```verilog
module aoi_reg (clk, a, b, c, q);
  input clk, a, b, c;
  output q;
  wire _0_;
  sky130_fd_sc_hd__a21oi_1 _1_ (.A1(a), .A2(b), .B1(c), .Y(_0_));
  sky130_fd_sc_hd__dfxtp_1 _2_ (.CLK(clk), .D(_0_), .Q(q));
endmodule
```

Read it in four steps.

1. **Ports and nets first.** Four inputs, one output, one internal wire `_0_`. Names like `_0_` and `_1_` are generated; they carry no meaning, and if you need meaningful names, trace back to the RTL by the nets that connect to ports.
2. **Each instance is a cell.** `sky130_fd_sc_hd__a21oi_1` is the function `a21oi` (AND-OR-invert), drive strength 1, in the high-density library. Its pins are named by the library: `A1`, `A2`, `B1`, `Y`. Look the cell up in the Liberty file to see what `Y` computes: `(!A1&!B1) | (!A2&!B1)`, which equals !((A1 & A2) | B1).
3. **Follow the connections.** Net `_0_` is driven by `Y` of the first cell and read by `D` of the flip-flop. So the circuit computes q ← !((a & b) | c) on each clock edge. The RTL was `q <= ~((a & b) | c)`.
4. **Check cost against the library.** Area is 5.0048 + 20.0192 = 25.024 µm². The load on net `_0_` is the flip-flop's `D` pin capacitance, 0.001678 pF, plus wire after placement.

At scale you do not read a netlist line by line; you query it. Count cells by type (the `stat` report does this), check for cells you did not expect (latches, tri-state buffers, very large drive strengths), check that no unmapped generic cells remain, and follow one critical path from register to register.

```figure
id: netlist-schematic
kind: schematic
what: A schematic of the aoi_reg netlist. Inputs a, b feed an AND-OR-invert symbol labelled sky130_fd_sc_hd__a21oi_1 (instance _1_) at pins A1 and A2; input c feeds B1. Output Y drives net _0_ to the D pin of a flip-flop symbol sky130_fd_sc_hd__dfxtp_1 (instance _2_), with clk to CLK and Q to the output port q. Beside it, a table with the cell areas 5.0048 and 20.0192 µm² and the total 25.024 µm².
teaches: How a netlist's instances and nets map onto a schematic, and how to look up each cell's function and area in the library.
```

## How to read a synthesis report

Reports from `stat` with a Liberty file have the same shape: a count of cells by type, then the area. Read them for these things, in order.

1. **Did it map?** The cell list should contain only library cells. Generic cells with names beginning with a dollar sign mean something was not mapped.
2. **Cell mix.** The flip-flop count should match your RTL (compare the number of register bits you wrote). Extra flip-flops hint at duplicated logic; fewer hint at something optimised away (check it was meant to be). Latches that you did not intend are a red flag from the RTL chapter. Large numbers of buffers or very large drive strengths mean the timing target is tight.
3. **Area.** Compare the total with your estimate from cell areas. A multiplier-based design is dominated by the multiplier cells and the accumulator flip-flops; if the report says something else, find out why.
4. **Warnings in the check report.** Combinational loops, multiple drivers and undriven wires are design errors, not tool noise.
5. **Timing is not here.** The synthesis report area and cell count say nothing about whether the clock target is met on real wires. That needs placement, and a static timing report, covered in the chapters that follow.

## Common mistakes

- **Reading a delay table with the wrong units.** Delay in ns, load in pF, leakage in nW in SKY130; check the header of any other library.
- **Confusing the two axes.** In a delay table the first index is the input slew and the second is the output load. In a setup or hold table the axes are the clock slew and the data slew. The template names say which.
- **Assuming a cell's delay is one number.** It depends on input slew, load, the edge direction and which input switched. A "typical delay" of a gate in a datasheet is one point of a table.
- **Treating synthesis timing as final.** It uses no real wires. A design that just meets timing at synthesis will usually fail after routing.
- **Under-constraining.** An input without an input delay is not checked at all, and a clock defined with the wrong period gives results for a design you did not mean.
- **Over-using false paths and multicycle paths.** Each one removes checking. If the path can matter, the exception hides a real failure.
- **Describing a memory as an array in RTL and expecting an SRAM.** Synthesis builds flip-flops and multiplexers from it unless you instantiate a macro.
- **Ignoring the cost of flip-flops.** One flip-flop is about five simple gates. Adding pipeline stages and wide resets is a real area cost.
- **Reading generated net names as meaning.** `_0_` is not a signal name from your design.

## Check yourself

<details><summary>1. An `inv_1` has input slew 0.0531329 ns and drives 0.00952062 pF. What is its rising delay, and what do you need to do if the slew were 0.07 ns?</summary>

Both values are on the table's axes (row 3, column 4), so the delay is read directly: 0.0903158 ns. For a slew of 0.07 ns, which lies between rows 3 and 4, interpolate along the slew axis: weight (0.07 − 0.0531329) / (0.122474 − 0.0531329) = 0.24325, and the delay is 0.0903158 + 0.24325 × (0.1211221 − 0.0903158) = 0.0903158 + 0.24325 × 0.0308063 = 0.09781 ns.
</details>

<details><summary>2. Why do `inv_1` and `inv_2` have the same area, and what does the larger one cost you?</summary>

In the SKY130 high-density library both occupy 1.38 µm × 2.72 µm, three sites, so they have the same area of 3.7536 µm². The `inv_2` has wider transistors inside the same footprint, so it drives about 1.8 times as hard (effective drive resistance 3.1 kΩ against 5.7 kΩ) but its input capacitance is 0.004459 pF against 0.002302 pF, nearly double. Whatever drives it sees a bigger load and slows down. Area is not the cost; the load on the previous stage is.
</details>

<details><summary>3. A design has 40,000 register bits. Using the SKY130 areas, how much area do they take with plain flip-flops, and how much more if every one is an asynchronous-reset flip-flop?</summary>

Plain `dfxtp_1`: 40,000 × 20.0192 µm² = 800,768 µm², about 0.80 mm². Asynchronous-reset `dfrtp_1`: 40,000 × 25.024 µm² = 1,000,960 µm², about 1.00 mm². The difference is 200,192 µm², about 0.20 mm² or 25 %, in flip-flop area alone. This is why only control state is reset in large datapaths.
</details>

<details><summary>4. A path starts at an input with `set_input_delay 1.0` on a 5.0 ns clock with `set_clock_uncertainty 0.25` and ends at a flip-flop with a setup time of 0.05 ns. How much time is left for the logic between them?</summary>

5.0 − 1.0 − 0.25 − 0.05 = 3.70 ns. The input delay uses 1.0 ns of the period before the signal reaches the design, the uncertainty reserves 0.25 ns, and the flip-flop needs the data 0.05 ns before the edge. Wire and cell delays on the path must fit in the remaining 3.70 ns.
</details>

<details><summary>5. You read a netlist and find a cell named `sky130_fd_sc_hd__dlxtp_1` that your RTL did not describe. What is it and what do you do?</summary>

It is a D latch. The RTL has probably inferred a latch from an incomplete assignment in a combinational block. Find the signal it drives, trace back to the `always` block, and give the output a default value on every path (the previous chapter's rule). Check the synthesis `check` output and the lint warnings for the same signal.
</details>

<details><summary>6. Why can a synthesis tool not tell you whether you will meet your clock target?</summary>

It maps to cells using cell delays from the Liberty tables and rough load estimates, but it does not know where cells will be placed or how long the wires will be. Wire resistance and capacitance, congestion and clock-tree skew all come later. A design with tight margin at synthesis can fail after placement and routing, which is why timing is checked again at each later stage.
</details>

## Go deeper

**Read a real Liberty file.** Download the SKY130 high-density Liberty file from the OpenROAD-flow-scripts platform directory (about 6 MB), open `inv_1`, and reproduce the worked example with a short script. Then compare `inv_1`, `nand2_1` and `dfxtp_1`. For the file format itself, the Liberty reference manual (listed under Sources) defines every group and attribute.

**Read the LEF.** In the same directory, the technology LEF gives the site, the layers and their pitches, and the merged cell LEF gives every cell's size and pin shapes. Check the area of five cells against the Liberty `area` values.

**Run synthesis yourself.** Follow the LibreLane newcomer tutorial or run Yosys directly on a small design: read a Verilog module, run `synth -top`, then `dfflibmap -liberty` and `abc -liberty` with the SKY130 library, and `stat -liberty`. Compare the cell count and area with your estimate from the library areas. Change the clock period constraint and see which cells change size.

**Read the SDC reference.** The OpenSTA command reference lists every option of each command with examples. Write an SDC file for the MAC from the earlier chapters and decide what input and output delays are reasonable for its interfaces.

**Where this goes next.** The next chapter takes the netlist into physical design: floorplanning, placement, clock-tree synthesis and routing. Static timing analysis in depth, and the closure loop that fixes the violations it finds, come in the chapter after that.
