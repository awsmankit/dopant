---
title: Synthesis, standard cells and reading a netlist
summary: What logic synthesis does to your RTL, what a standard cell is, how a Liberty table gives a cell's delay, how SDC constraints set the clock target, and how a tighter target costs area and power, all with real SKY130 cells and real Yosys output.
level: advanced
minutes: 25
format: lessons
prerequisites: [chip-design-flow-overview, clocks-and-timing]
needs:
  - RTL in Verilog, with always blocks that become flip-flops | verilog-systemverilog-basics
  - a flip-flop's setup time and clock-to-Q delay | latches-flip-flops
  - slack, and the clock period as a deadline for each path | clocks-and-timing
  - a gate gets slower as it drives more inputs (fan-out) | cmos-logic-gates
  - leakage and switching power | power-thermals-efficiency
  - the stages from RTL to layout, and what a PDK is | chip-design-flow-overview
reviewed: 2026-11-30
sources:
  - Liberty User Guides and Reference Manual Suite, Version 2013.03 (Synopsys; mirror hosted by UC Berkeley) | https://people.eecs.berkeley.edu/~alanmi/publications/other/liberty13_03.pdf
  - OpenSTA repository, liberty/TableModel.cc (table lookup and interpolation in an open timing analyser) | https://github.com/The-OpenROAD-Project/OpenSTA/blob/master/liberty/TableModel.cc
  - OpenSTA command reference (create_clock, set_input_delay, set_output_delay, set_false_path, set_multicycle_path, set_clock_uncertainty) | https://github.com/The-OpenROAD-Project/OpenSTA/blob/master/doc/Commands.md
  - OpenROAD-flow-scripts, sky130hd platform (SKY130 high-density Liberty, technology LEF and cell LEF used in this chapter) | https://github.com/The-OpenROAD-Project/OpenROAD-flow-scripts/tree/master/flow/platforms/sky130hd
  - SkyWater SKY130 foundry-provided standard-cell libraries (hd, hdll, hs, ms, ls, lp, hvl) | https://skywater-pdk.readthedocs.io/en/main/contents/libraries/foundry-provided.html
  - SkyWater SKY130 high-voltage library repository (level-shifter cell names) | https://github.com/google/skywater-pdk-libs-sky130_fd_sc_hvl
  - LibreLane synthesis script (the Yosys steps its Classic flow runs) | https://github.com/librelane/librelane/blob/main/librelane/scripts/pyosys/synthesize.py
  - LibreLane ABC script generator (the AREA and DELAY synthesis strategies) | https://github.com/librelane/librelane/blob/main/librelane/scripts/pyosys/construct_abc_script.py
  - Yosys repository (help text of the synth, stat, check, abc and dfflibmap passes) | https://github.com/YosysHQ/yosys
  - OpenRAM, an open-source SRAM compiler | https://github.com/VLSIDA/OpenRAM
  - LEF/DEF 5.8 Language Reference, LEF syntax | https://coriolis.lip6.fr/doc/lefdef/lefdefref/LEFSyntax.html
---

## Why this matters

An AI chip's matrix unit is thousands of copies of one multiply-accumulate, so every choice made for one copy is multiplied. A 256 × 256 array with 26-bit accumulators needs 1,703,936 flip-flops: 34.1 mm² of them in one open library. **Synthesis** makes those choices. This chapter shows how, and how you steer it.

## What you will be able to do

- Say what synthesis does to your RTL, and read the netlist it writes.
- Explain what a standard cell is, and when a stronger one helps.
- Read a delay from a cell's table, and write the constraints that set the clock.

## Synthesis turns code into library cells

**Synthesis** reads your RTL (register-transfer level Verilog), turns it into generic gates, simplifies them, then **maps** them onto a **standard-cell library**: the foundry's catalogue of ready-made gates. The result is a **netlist**, a list of cells and the wires between them.

```figure
id: netlist-schematic
kind: interactive
what: One small design, q <= ~((a & b) | c) on each clock edge, shown at three stages picked by clicking three tabs drawn above it (1 Elaborate, 2 Optimise, 3 Map to cells). Stage 1 shows the word-level cells after elaboration ($and, $or, $not and a $dff register). Stage 2 shows the generic gates Yosys's synth produced, an AND gate ($_AND_), a NOR gate ($_NOR_) and a flip-flop ($_DFF_P_), with no area. Stage 3 shows the two SKY130 cells, sky130_fd_sc_hd__a21oi_1 and sky130_fd_sc_hd__dfxtp_1, wired by net _0_; clicking either cell opens its library entry (function, pin capacitances, width, area). Beside the drawing, the RTL and the real Yosys command and stat lines for the current stage (4 cells, then 3, then 2 with 25.024 µm²).
teaches: Synthesis keeps the function and changes the parts: from code, to generic gates, to real cells with a size, and the netlist is just those cells and their wires.
```

<details class="more"><summary>More detail: the steps, the real Yosys run, and how to read a netlist</summary>

The design in the drawing, as RTL:

```verilog
module aoi_reg (
  input  wire clk,
  input  wire a, b, c,
  output reg  q
);
  always @(posedge clk)
    q <= ~((a & b) | c);
endmodule
```

Synthesis runs in stages, and each is a place where your RTL style matters.

1. **Elaboration.** The tool reads the Verilog, builds the module hierarchy and turns each `always` block into registers, latches and multiplexers (in Yosys, the `proc` passes). A block that infers a latch produces a latch here.
2. **Generic optimisation.** Constant propagation, removal of unused logic, merging of identical logic, state-machine recoding, sharing of arithmetic and width reduction (`opt`, `fsm`, `wreduce`, `alumacc`, `share` in the LibreLane script).
3. **Mapping flip-flops.** Each generic flip-flop or latch becomes a library cell with the same behaviour (`dfflibmap -liberty`). Its help text notes it may add inverters where the library's flip-flops differ from what the design asked for.
4. **Mapping logic.** The rest is covered with library cells chosen for area or delay. Yosys hands this to the ABC tool (`abc -liberty`), with the clock period as a delay target in picoseconds (`-D`).
5. **Sizing, buffering and clean-up.** Choosing drive strengths, buffering nets with many loads, and tying constant inputs to tie cells (`hilomap`).

Yosys 0.71 on this RTL: `synth -top aoi_reg` gives three generic cells, `$_AND_`, `$_NOR_` and `$_DFF_P_`. Adding `dfflibmap -liberty` and `abc -liberty` with the SKY130 high-density file, then `stat -liberty`, prints:

```text
        2   25.024 cells
        1    5.005   sky130_fd_sc_hd__a21oi_1
        1   20.019   sky130_fd_sc_hd__dfxtp_1
   Chip area for module '\aoi_reg': 25.024000
     of which used for sequential elements: 20.019200 (80.00%)
```

and `write_verilog -noattr` writes this netlist (port and wire declarations shortened):

```verilog
module aoi_reg(clk, a, b, c, q);
  input clk; input a; input b; input c;
  output q;
  wire _0_;
  sky130_fd_sc_hd__a21oi_1 _1_ (.A1(a), .A2(b), .B1(c), .Y(_0_));
  sky130_fd_sc_hd__dfxtp_1 _2_ (.CLK(clk), .D(_0_), .Q(q));
endmodule
```

**Reading it.** Ports and nets first: four inputs, one output, one internal wire. Names like `_0_` are generated and carry no meaning. Each instance is a cell: `a21oi` is AND-OR-invert, `_1` is drive strength 1, `hd` is the high-density library. Its Liberty entry gives `Y` as `(!A1&!B1) | (!A2&!B1)`, which equals !((A1 & A2) | B1). Follow net `_0_` from `Y` to the flip-flop's `D`, and you have the RTL back. The area is 5.0048 + 20.0192 = 25.024 µm².

At scale you query a netlist rather than read it: count cells by type, look for cells you did not expect (latches, very large drive strengths), check that no generic `$` cells remain, and follow one critical path.

Two consequences of the order. Synthesis does not know where cells will sit, so it cannot know wire delay: its timing uses cell delays and rough loads, and the real answer comes after placement and routing. And it steers by the constraints you give (the last two lessons).

</details>

## A standard cell is a tile of fixed height

A **standard cell** is one gate's finished layout, drawn to a template. Every cell is the same height, and its width is a whole number of **sites**, the smallest placement step. Cells sit side by side in rows, and their power rails join up along each row's edges.

```figure
id: cell-row-layout
kind: interactive
what: Two SKY130 high-density cell rows, 40 sites wide, drawn to scale with a 0.46 µm site grid. The lower row has ground (VGND) at the bottom and power (VPWR) at the top; the upper row is flipped so both rows share the VPWR rail in the middle. Each placed cell is a block labelled with its name and width in sites, coloured as logic, flip-flop or physical-only (tap, filler). A palette of cells (inv_1, inv_4, nand2_1, a21oi_1, xor2_1, mux2_1, dfxtp_1, dfrtp_1, tap, filler) is drawn below; clicking one adds it to the selected row, clicking a placed cell removes it. A panel gives the last cell's width, height and area, and the row's use of its sites.
teaches: All cells share one height and a site grid, so any cell fits next to any other and the rails connect by themselves; area is width × 2.72 µm, and a flip-flop is far wider than a gate.
```

<details class="more"><summary>More detail: the SKY130 grid, real cell sizes, library families and special cells</summary>

**The grid.** In the SKY130 technology LEF (the layout file that describes layers and sites), the site `unithd` is 0.46 µm wide and 2.72 µm tall. The first metal layer, `met1`, has a routing pitch of 0.34 µm, so the cell height is 2.72 / 0.34 = 8 pitches; SkyWater's documentation describes it as 9 met1 tracks. `inv_1` is 1.38 × 2.72 µm: 3 sites.

**Rails and pins.** In the cell LEF, ground (`VGND`) is a `met1` rail centred on the bottom edge (y from −0.24 to 0.24 µm) and power (`VPWR`) one centred on the top edge (y from 2.48 to 2.96 µm). Rows are placed alternately flipped so neighbours share a rail. Signal pins are small rectangles: `inv_1`'s input `A` is 0.33 × 0.24 µm on `li1`, the local-interconnect layer below `met1`. **Pin access** is whether the router can reach them; crowded pins are harder to route.

**Sizes** (LEF width × height, equal to the Liberty `area`):

| Cell | Function | Sites | Area (µm²) | Relative to `nand2_1` |
|---|---|---|---|---|
| `nand2_1` | 2-input NAND | 3 | 3.7536 | 1.00 |
| `a21oi_1` | Y = !((A1 & A2) \| B1) | 4 | 5.0048 | 1.33 |
| `xor2_1` | 2-input XOR | 7 | 8.7584 | 2.33 |
| `mux2_1` | 2:1 multiplexer | 9 | 11.2608 | 3.00 |
| `dlxtp_1` | D latch | 12 | 15.0144 | 4.00 |
| `dfxtp_1` | D flip-flop | 16 | 20.0192 | 5.33 |
| `dfrtp_1` | D flip-flop with asynchronous reset | 20 | 25.024 | 6.67 |

A flip-flop costs as much as five or six simple gates, so pipeline stages are not free, and a reset flip-flop is 25.024 / 20.0192 = 1.25 times the plain one, so resetting every datapath register has a visible cost.

**Families.** SkyWater provides seven libraries for SKY130. `hd` (high density) and `hdll` (high density, low leakage, which the documentation puts at 5 to 10 times lower leakage) use the 2.72 µm site; `hs`, `ms`, `ls` and `lp` (high, medium and low speed, and low power) use a 0.48 × 3.33 µm site; `hvl` is a 5 V library on a 0.48 × 4.07 µm site. The speed difference comes from the transistors: the documentation lists low-threshold (`lvt`) transistors in `hs`, and high-threshold (`hvt`) p-type ones in `ls`, `lp` and `hdll`. Commercial libraries offer the same trade-off as **threshold-voltage flavours** of each cell: low threshold switches faster and leaks more, so tools use it only on the slowest paths.

**Special cells**, all in the SKY130 high-density files, exist for the flow rather than the function:

- **Clock gate** (`dlclkp_1`): a latch plus an AND gate that stops a clock when `GATE` is low; marked `clock_gating_integrated_cell : "latch_posedge"` in the Liberty file.
- **Isolation cell** (`lpflow_isobufsrc_1`, function `A & !SLEEP`): holds a known value when a power domain is switched off.
- **Level shifter**: carries a signal between supply voltages (`lsbufhv2lv`, `lsbuflv2hv` in the high-voltage library).
- **Tap cell** (`tapvpwrvgnd_1`, class `WELLTAP`): ties the wells to the supplies at intervals, the usual guard against latch-up. Placed by the floorplanner.
- **Filler** (`fill_1`, class `SPACER`) and **decap** (`decap_3`): fill gaps so rails and wells continue; decaps add capacitance between the rails.
- **Antenna diode** (`diode_2`, class `ANTENNACELL`): protects a gate from charge collected on a long wire during manufacture.
- **Tie cell** (`conb_1`): a constant 1 or 0.

**Memories are macros.** Synthesis turns an RTL array into flip-flops and multiplexers (Yosys's `memory_map`), at 20.0192 µm² per bit for `dfxtp_1` alone. Real memories are **hard macros**: pre-built blocks with their own LEF, Liberty and layout, made by a memory compiler such as OpenRAM or supplied with the PDK. Your RTL instantiates them as a module that is a model in simulation and a black box in synthesis.

</details>

## Bigger cells drive harder, and weigh more

Most gates come in several **drive strengths**: `inv_1`, `inv_2`, `inv_4`. A stronger cell charges a big load faster, but its bigger input is a heavier load on the gate before it. So the fastest choice depends on how much the cell drives.

```figure
id: drive-strength-netlist
kind: interactive
what: A three-part netlist. A fixed inv_1 (U1) drives one inverter U2, which drives a column of N inv_1 inputs. Clicking U2, or its x1, x2 and x4 chips, swaps it between sky130_fd_sc_hd__inv_1, inv_2 and inv_4, and the symbol grows. Dragging an orange handle along a track beside the receivers sets N from 1 to 32. Below, three stacked bars compare the delay of U1 and U2 for all three sizes at the current N, computed from the real SKY130 Liberty tables, with the fastest marked; read-outs give U2's input capacitance and area.
teaches: Upsizing a cell speeds up its own stage but slows the stage before it, so a small cell wins on a light load and a large one on a heavy load.
```

<details class="more"><summary>More detail: what the library says about the three inverters</summary>

Read from the SKY130 high-density Liberty file:

| Cell | Area (µm²) | Input capacitance (pF) | Approx. effective drive resistance (kΩ) |
|---|---|---|---|
| `inv_1` | 3.7536 | 0.002302 | 5.7 |
| `inv_2` | 3.7536 | 0.004459 | 3.1 |
| `inv_4` | 6.256 | 0.009004 | 1.9 |

The last column is the slope of each cell's rising-delay table against load between two neighbouring points at an input slew of 0.0531329 ns: an estimate, not a number the library states. Doubling the drive roughly halves the resistance and doubles the input capacitance, and area does not scale in proportion: `inv_1` and `inv_2` share one 3-site footprint.

In the drawing, at a fan-out of 1 the plain `inv_1` is fastest (71.0 ps for both stages, against 75.8 ps for `inv_2` and 98.0 ps for `inv_4`). At 16 loads `inv_4` wins (163.1 ps against 185.2 and 267.2). Sizing tools make exactly this trade with the table values, cell by cell.

</details>

## A cell's delay is a table, not a number

Each library comes with a **Liberty** file (`.lib`) that gives every cell's delay as a table over two things: the input **slew** (how long the input edge takes) and the output **load** (the capacitance it drives). Between the table's points, tools interpolate.

```figure
id: nldm-interpolation
kind: plot
what: A heat map of the SKY130 inv_1 cell_rise table (input slew 0.01 to 1.5 ns across, load 0.0005 to 0.181 pF up, both on log scales, darker for longer delay). An orange dot can be dragged anywhere on it; the four nearest table values light up, and a panel beside it shows the two interpolation steps (along load in each row, then along slew) and the resulting delay. A button returns to the worked example at slew 0.08 ns and load 0.008906 pF, which gives 0.098667 ns.
teaches: A delay table is a surface sampled on a grid, and the tool reads between the grid points by weighting the four nearest values.
```

<details class="more"><summary>More detail: inside a Liberty file, and the interpolation by hand</summary>

A Liberty file is nested groups of text: `library`, then `cell`, then `pin`, then `timing`, then the tables. The Liberty reference manual defines the format.

```text
library ("sky130_fd_sc_hd__tt_025C_1v80") {
  time_unit : "1ns";  capacitive_load_unit(1.0, "pf");  leakage_power_unit : "1nW";
  lu_table_template ("del_1_7_7") {
    variable_1 : "input_net_transition";  variable_2 : "total_output_net_capacitance"; }
  cell ("sky130_fd_sc_hd__inv_1") {
    area : 3.7536;
    pin ("A") { direction : "input"; capacitance : 0.002302; }
    pin ("Y") { direction : "output"; function : "(!A)";
      timing () { related_pin : "A"; timing_sense : "negative_unate";
        cell_rise ("del_1_7_7") { index_1 (...); index_2 (...); values (...); }
        cell_fall ... rise_transition ... fall_transition ... } } } }
```

(An excerpt: the structure is kept, most lines are left out and numbers are shortened.)

**Units first.** This file uses ns, pF and nW. The name `tt_025C_1v80` encodes typical process, 25 °C, 1.80 V. Other libraries use other units, and a wrong unit is a factor of 1,000.

**Timing arcs.** Each `timing` group is one input-to-output path. `timing_sense` says how the output moves: `positive_unate` (the same way, as in AND), `negative_unate` (the opposite way, as in an inverter or NAND) or `non_unate` (it depends, as in XOR). So a rising input on `inv_1` pairs with `cell_fall`. `cell_rise` and `cell_fall` give delay; `rise_transition` and `fall_transition` give the output slew. This is the **non-linear delay model (NLDM)**.

**Flip-flops** have an `ff` group and `setup_rising` and `hold_rising` tables on `D`, indexed by clock slew and data slew. For `dfxtp_1` at both slews 0.01 ns, setup (rising data) is 0.0508281 ns and hold is −0.0285176 ns: the data may change slightly before the edge and still be captured.

**Power.** `cell_leakage_power` is the average leakage (0.0053266820 nW for `inv_1`; 0.0104575 nW with `A` high and 0.0001958 nW with it low). `internal_power` tables give the energy inside the cell per output transition. Tools add the power of charging pin and wire capacitance, using how often each net switches.

Four corners of `inv_1`'s 7 × 7 `cell_rise` table (ns; rows by input slew, columns by load):

| Slew (ns) ↓ / load (pF) → | 0.0005 | 0.00356533 | 0.00952062 | 0.181284 |
|---|---|---|---|---|
| 0.01 | 0.0203433 | 0.0388749 | 0.0728467 | 1.0383745 |
| 0.0531329 | 0.0373555 | 0.0566328 | 0.0903158 | 1.0619717 |
| 0.122474 | 0.0547083 | 0.0847049 | 0.1211221 | 1.0860455 |
| 1.5 | 0.1833476 | 0.2904738 | 0.4311227 | 1.6968695 |

**Worked example.** An `inv_1` with input slew 0.08 ns drives three `inv_1` inputs plus 0.002 pF of wire (an assumed value): load = 3 × 0.002302 + 0.002 = 0.008906 pF. The slew lies between 0.0531329 and 0.122474, the load between 0.00356533 and 0.00952062. Weights: (0.08 − 0.0531329) / 0.0693411 = 0.38746 and (0.008906 − 0.00356533) / 0.00595529 = 0.89679. Along load: 0.0566328 + 0.89679 × 0.033683 = 0.086840 ns, and 0.0847049 + 0.89679 × 0.0364172 = 0.117364 ns. Along slew: 0.086840 + 0.38746 × 0.030524 = **0.098667 ns**. The same weights on `rise_transition` (corners 0.0404175, 0.087847, 0.054273, 0.0916769) give an output slew of 0.084837 ns.

That slew is the next stage's input slew. A second `inv_1` with the same load falls, so it uses `cell_fall` (corners 0.0410519, 0.0615784, 0.0579953, 0.087258) at slew weight 0.45722: 0.070789 ns. Both stages: 0.169456 ns. Timing tools carry slew along a path for this reason. OpenSTA's `TableModel.cc` interpolates the same way and extrapolates outside the table, so a hand calculation matches a tool closely, though not always to the last digit.

</details>

## Constraints tell synthesis the clock

Your RTL does not say how fast the clock is. A constraints file in **SDC** (Synopsys Design Constraints) format does: the clock period, when inputs arrive after the clock edge (**input delay**) and how early the outside needs outputs (**output delay**). The rest of the period is your logic's budget.

```figure
id: sdc-budget
kind: interactive
what: A clock waveform across the top with edges at 0 and at the period (5.0 ns at the start). Two bars below it share the time axis. The input path bar: input delay (outside the chip), then the logic budget, then a 0.25 ns uncertainty margin and the flip-flop's 0.05 ns setup time. The output path bar: the flip-flop's 0.307 ns clock-to-Q delay, the logic budget, the uncertainty margin, then the output delay (outside the chip). The learner drags the second clock edge, the end of the input delay and the start of the output delay. A box beside it shows the SDC lines, whose numbers change as they drag, and each budget turns red when it goes below zero.
teaches: SDC turns a clock target and the outside world's timing into a budget for the logic inside, and every number you give takes time out of that budget.
```

<details class="more"><summary>More detail: the SDC commands, one by one</summary>

```tcl
create_clock -name clk -period 5.0 [get_ports clk]
set_clock_uncertainty 0.25 [get_clocks clk]
set_input_delay  1.0 -clock clk [get_ports {a b clear}]
set_output_delay 1.5 -clock clk [get_ports {acc[*]}]
set_false_path -from [get_ports rst_n]
```

- **`create_clock`** names a clock, its period (in the library's time unit, so ns here) and the port it enters on. With no waveform it rises at 0 and falls at half the period. A clock with no port is a **virtual clock**, used only as a reference for input and output delays.
- **`set_clock_uncertainty`** takes margin off every period for jitter and, before a clock tree exists, for the skew you expect. You choose it.
- **`set_input_delay`** says an input arrives this long after the clock edge. OpenSTA's reference notes that paths from inputs with no input delay are not reported, so an unconstrained input goes unchecked.
- **`set_output_delay`** says how much of the period the outside needs after the signal leaves.
- **`set_false_path`** tells the tools to ignore a path, for example a static reset. It removes checking; write down why.
- **`set_multicycle_path`** allows a path more than one cycle (the default is one). A setup exception normally needs a matching hold exception.

With a 5.0 ns clock, 1.0 ns input delay, 0.25 ns uncertainty and the `dfxtp_1` setup of about 0.05 ns, an input path has 5.0 − 1.0 − 0.25 − 0.05 = 3.70 ns for its logic. An output path loses the clock-to-Q delay instead: 0.307 ns for `dfxtp_1` (rising, at a clock slew of 0.0531329 ns and a 0.0034346 pF load), leaving 5.0 − 0.307 − 1.5 − 0.25 = 2.943 ns. A wrong constraint gives a netlist that looks fast and fails on the real clock.

</details>

## A faster target costs area and power

Synthesis looks for the smallest netlist that meets the target. Tighten the target and it restructures the logic and swaps in stronger cells, so area and leakage grow. Past some point no netlist is fast enough, and only a change to the RTL helps.

```figure
id: synthesis-area-delay
kind: interactive
what: A scatter plot of twelve real Yosys and ABC runs of one 4-bit multiply-accumulate (mac4): ABC's estimated logic delay (1.8 to 3.3 ns) across, total cell area (750 to 1,400 µm²) up. A vertical line marks the logic budget and is dragged left and right; runs to its right are greyed as too slow, and the smallest run to its left is ringed. A bar splits the chosen netlist's area into the twelve flip-flops (240.2 µm²) and the logic, and read-outs give its cell count, upsized cells and leakage. Below 1.91 ns no run fits, and a note says so.
teaches: Cutting delay costs area and leakage at a growing rate, flip-flop area stays fixed, and below some delay no amount of synthesis effort helps.
```

<details class="more"><summary>More detail: how the runs were made, and how to read a synthesis report</summary>

The RTL:

```verilog
module mac4 (
  input  wire        clk,
  input  wire        clear,
  input  wire [3:0]  a, b,
  output reg  [11:0] acc
);
  always @(posedge clk)
    if (clear) acc <= 12'd0;
    else       acc <= acc + a * b;
endmodule
```

Each run was Yosys 0.71 with `synth -top mac4`, `dfflibmap -liberty`, then `abc -liberty` with the SKY130 high-density file and a constraints file for ABC (inputs driven by `inv_2`, 10 fF on each output, both assumed). One run used an area script (`strash; dch -f; amap; topo; stime -p`); the others used `map -D T; buffer -p; upsize -D T; dnsize -D T` for targets T from 3,000 to 1,600 ps. Low-power and clock cells were excluded with `-dont_use`, as real flows exclude cells meant for special jobs. The delay is ABC's own estimate from the Liberty tables, with no wires; leakage is the sum of `cell_leakage_power` over the cells.

| Run | Delay (ps) | Area (µm²) | Cells | Leakage (nW) |
|---|---|---|---|---|
| area script | 3,176.51 | 807.024 | 132 | 0.354 |
| target 2,400 ps | 2,393.34 | 975.936 | 148 | 0.452 |
| target 1,800 ps | 1,960.11 | 1,103.5584 | 181 | 0.521 |
| target 1,700 ps | 1,914.59 | 1,236.1856 | 190 | 0.535 |
| target 1,600 ps | 1,959.22 | 1,356.3008 | 206 | 0.577 |

Cutting the delay by 40 % (3.18 to 1.91 ns) cost 53 % more area. Asking for 1.6 ns gave a bigger netlist that was no faster. The tool is a heuristic: some tighter targets gave slightly slower or larger results than looser ones. Leakage is only part of the power; switching power also grows with the extra cells and their larger input capacitance.

The area-script `stat -liberty` report (cell lines trimmed):

```text
      132  807.024 cells
       12   60.058   sky130_fd_sc_hd__a21oi_1
       12   240.23   sky130_fd_sc_hd__dfxtp_1
       37  138.883   sky130_fd_sc_hd__nand2_1
       27   135.13   sky130_fd_sc_hd__o21ai_1
   Chip area for module '\mac4': 807.024000
     of which used for sequential elements: 240.230400 (29.77%)
```

**Reading a report**, in order. Did it map: only library cells, no generic `$` cells? Is the flip-flop count right: 12 here, one per accumulator bit; extra ones hint at duplicated logic, fewer at logic optimised away, and an unexpected latch is a red flag. Many buffers or large drive strengths mean the target is tight. Does the area match your estimate from cell areas? Are the `check` report's combinational loops, multiple drivers and undriven wires all absent? Timing is not in this report at all.

**Strategies.** LibreLane, an open RTL-to-layout flow, offers named strategies (`AREA 0` to `AREA 3`, `DELAY 0` to `DELAY 4`), each a different ABC script, and passes the clock period to ABC with `-D`. Commercial tools have similar compile options.

</details>

## Common mistakes

- **Treating synthesis timing as final.** It has no wires yet; a design that only just meets timing here usually fails after routing.
- **Giving a gate one delay.** Its delay depends on input slew, load and which edge switched.
- **Upsizing everything.** A stronger cell loads the gate before it, and adds area and leakage.
- **Leaving an input without an input delay.** The tools then do not check that path at all.
- **Mixing units.** SKY130 tables use ns and pF; another library may use ps and fF.

## Check yourself

<details><summary>1. What three things does synthesis produce from `q <= ~((a & b) | c)` on SKY130, and how big is the result?</summary>

First generic gates (an AND, a NOR and a flip-flop), then two library cells: `a21oi_1`, an AND-OR-invert that does the whole expression in one cell, and the flip-flop `dfxtp_1`. The netlist lists those two cells and the wire between them. The area is 5.0048 + 20.0192 = 25.024 µm², 80 % of it the flip-flop.
</details>

<details><summary>2. An `inv_1` drives 16 gate inputs and its stage is slow. Would you swap in `inv_4`? What does it cost, and when would it not help?</summary>

Yes: at 16 loads the `inv_4` version takes about 163 ps for both stages against about 267 ps with `inv_1`. It costs area (6.256 against 3.7536 µm²) and nearly four times the input capacitance, which slows the gate that drives it. With one load it does not help: `inv_1` is fastest there.
</details>

<details><summary>3. A clock is 5.0 ns, an input arrives 1.0 ns after the edge, the uncertainty is 0.25 ns and the flip-flop's setup is 0.05 ns. How long may the logic between the input and the flip-flop take? What if you forget the input delay?</summary>

5.0 − 1.0 − 0.25 − 0.05 = 3.70 ns. Without `set_input_delay`, the tools do not check that path at all, so it may be far too slow and nothing reports it.
</details>

<details><summary>4. Why does a tighter clock target make the netlist bigger, and what do you do when no netlist is fast enough?</summary>

To cut delay, synthesis restructures the logic into faster but larger forms and swaps in stronger cells, which adds area and leakage. When even the biggest netlist is too slow, change the RTL: split the logic over more clock cycles (pipelining) or simplify it.
</details>

<details><summary>Challenge (uses More detail): 5. An `inv_1` has input slew 0.07 ns and drives 0.00952062 pF. What is its rising delay?</summary>

The load is on the table's axis, so only slew needs interpolating, between rows 0.0531329 and 0.122474: weight (0.07 − 0.0531329) / 0.0693411 = 0.24325. Delay = 0.0903158 + 0.24325 × (0.1211221 − 0.0903158) = 0.09781 ns.
</details>

<details><summary>Challenge (uses More detail): 6. A design has 40,000 register bits. How much area do they take as `dfxtp_1`, and how much more if every one is the reset flip-flop `dfrtp_1`?</summary>

40,000 × 20.0192 = 800,768 µm², about 0.80 mm². With `dfrtp_1`: 40,000 × 25.024 = 1,000,960 µm², about 1.00 mm². That is 0.20 mm² (25 %) more, which is why large datapaths reset only their control state.
</details>

<details><summary>Challenge (uses More detail): 7. You find `sky130_fd_sc_hd__dlxtp_1` in a netlist, though your RTL describes no latch. What happened, and what do you do?</summary>

It is a D latch, inferred from a combinational `always` block that does not assign its output on every path. Find the signal it drives, trace it to the block, and give the output a default value. Check the lint warnings and the `check` report for the same signal.
</details>

## Go deeper

**Run it yourself.** Install Yosys, download the SKY130 high-density Liberty file from the OpenROAD-flow-scripts sky130hd platform (under Sources), and repeat this chapter's runs: `synth -top`, `dfflibmap -liberty`, `abc -liberty`, `stat -liberty`. Change the delay target and watch the cells change.

**Read the files.** Open `inv_1` in the Liberty file and reproduce the worked example with a short script. Check five cells' LEF sizes against their Liberty areas.

**Write an SDC** for the multiply-accumulate unit from the AI hardware part, using the OpenSTA command reference.

**Next:** physical design, where the netlist gets a floorplan, placed cells, a clock tree and real wires.
