---
title: Timing closure, power integrity and signoff
summary: How static timing analysis proves a chip meets its clock target across corners and variation, how setup and hold violations are fixed, and what else must pass before tape-out.
level: advanced
minutes: 50
prerequisites: [physical-design-reading-layouts, clocks-and-timing]
reviewed: 2026-11-27
sources:
  - OpenSTA command reference (report_checks, set_clock_uncertainty, set_timing_derate, corner scoping) | https://raw.githubusercontent.com/The-OpenROAD-Project/OpenSTA/master/doc/Commands.md
  - OpenSTA note on crosstalk (SI) delay analysis | https://raw.githubusercontent.com/The-OpenROAD-Project/OpenSTA/master/doc/SIDelayAnalysis.md
  - Reporting timing, a worked set of OpenSTA reports (chip-tutorials, VLSIDA group) | https://vlsida.github.io/chip-tutorials/sta-reports.html
  - Static timing analysis (definition, slack, corners, false paths) | https://en.wikipedia.org/wiki/Static_timing_analysis
  - Lienig et al., Fundamentals of Electromigration-Aware Integrated Circuit Design, chapter 2 (Springer, 2025) | https://link.springer.com/book/10.1007/978-3-031-80023-8
  - EOS/ESD Association, ESD fundamentals part 6, ESD standards (JS-001 and JS-002) | https://www.esda.org/esd-overview/esd-fundamentals/part-6-esd-standards/
---

## Why this matters

A chip with a 1 GHz target is not "a 1 GHz chip" until someone proves that every one of its millions of register-to-register paths settles within the clock period, in every operating condition the part will meet in the field. That proof is signoff. It is the last gate before the design goes to mask making, and a mistake found after it costs a respin, not an edit.

For AI chips this work is unusually heavy. A matrix engine is a huge array of identical multiply-accumulate units fed by wide buses, so thousands of near-identical paths all sit close to the critical limit at the same time, and fixing one often exposes the next. The array also draws large currents in bursts, so the power-delivery network is under the same stress as the logic: voltage droop slows gates, and sustained current density in thin wires wears them out. The frequency your architecture assumed, and therefore the TOPS figure in the product brief, is decided here.

This chapter assumes you have read about setup, hold and the critical path in the clocks and timing chapter, and about floorplanning, routing and metal layers in the physical design chapter. It extends the same arithmetic to a whole chip with variation, then covers the checks that are not about timing.

## What you will be able to do

- Define arrival time, required time and slack, and compute setup and hold slack from the numbers in a timing report.
- Explain why signoff uses static timing analysis (STA) instead of simulating the netlist, and what STA cannot tell you.
- Say what a process-voltage-temperature (PVT) corner, on-chip variation and common path pessimism removal are, and which corner is the usual worst case for setup and for hold.
- Choose a fix for a setup violation and a different fix for a hold violation, and say why only one of them can be cured by a slower clock.
- Estimate how supply droop and wire temperature affect timing and lifetime, using the models in this chapter and stating where they stop being valid.
- Go through a signoff checklist covering timing, IR drop, electromigration, DRC, LVS, ERC, density, equivalence and ESD.

## Core ideas

### Static timing analysis: checking every path without a testbench

Static timing analysis (STA) computes the delay of every path through a synchronous design from the gate delays and wire parasitics, and compares each path with the clock edge that captures it. It does not apply input patterns, so it does not matter whether any test ever exercises the path. That is the reason signoff uses it. A simulation with delays annotated (gate-level simulation) only checks the paths your test vectors happen to sensitise, and it is far too slow to cover a full chip. STA covers all paths without needing any input patterns, and is fast enough to run inside optimisation loops, where full circuit simulation would be too slow (Wikipedia, "Static timing analysis"). Gate-level simulation is still run, to check things STA does not see: reset and initialisation, and that the constraints describe what the design really does.

STA has a price. It is only as good as the constraints (the SDC file: clocks, input and output delays, exceptions), and by default it times every topological path, including some that no input can ever activate. Those false paths, and multicycle paths that legitimately have more than one clock period, must be declared by the engineer. The tool trusts the declaration. A wrongly declared false path hides a real failure, which is why exception lists are reviewed like code.

### Arrival time, required time and slack

Every timing check compares two times at the capture point.

- The **arrival time** is when the data actually gets there.
- The **required time** is the latest (for setup) or earliest (for hold) time the capturing flip-flop can tolerate.
- The **slack** is the margin. For a setup check, **slack = required time − arrival time**. For hold, the sign is flipped, so that positive is again good: **hold slack = arrival time − required time**. Positive slack means the check passes. Zero or negative means it fails or has no margin.

For a path from flip-flop FF1 to flip-flop FF2 with clock period T, the pieces are these.

Setup (data must settle before the next capture edge):

- arrival = launch clock latency + clock-to-Q delay + combinational path delay
- required = T + capture clock latency − clock uncertainty − setup time of FF2 + clock reconvergence credit (explained below)

Hold (data must not change too soon after the same edge that FF2 is capturing):

- arrival = launch clock latency + clock-to-Q delay + shortest combinational path delay
- required = capture clock latency + hold time of FF2 + hold uncertainty − clock reconvergence credit

Two things about these equations matter more than the algebra. First, **clock latency** is the delay from the clock source to each flip-flop's clock pin. Once the clock tree is built (the design is in the "propagated clock" state), the two flip-flops have different latencies, and the difference is the skew. Second, **hold does not contain T**. A hold check compares two events caused by the same clock edge, so no change of clock frequency can fix it.

**Clock uncertainty** is a margin you subtract on purpose. It covers clock jitter (edge-to-edge variation of the clock source) and any skew or modelling error you do not want to analyse in detail. OpenSTA's `set_clock_uncertainty` describes it as "the uncertainty or jitter in a clock", and it can be given separately for setup and for hold.

Three summary numbers appear in every closure meeting. **WNS** (worst negative slack) is the most negative slack over all endpoints. **TNS** (total negative slack) is the sum of all negative endpoint slacks, so it measures how much of the design is failing. The number of failing endpoints says whether you have one bad path or a systemic problem. A design with WNS of −5 ps and TNS of −5 ps is a different job from one with WNS of −5 ps and TNS of −40 ns.

A related point: tools group paths into **path groups**, usually by capturing clock, so that a hard clock domain cannot hide behind an easy one. Besides setup and hold there are other timing checks at the same level of importance: recovery and removal on asynchronous resets (the setup and hold of a reset release), clock-gating checks, and minimum pulse width.

```figure
id: slack-timeline
kind: timing
what: Two clock waveforms, launch clock and capture clock, drawn for the worked example (period 1000 ps, launch latency 420 ps, capture latency 418 ps after the early derate). Below them a data-arrival bar starting at 420 ps, adding clock-to-Q 210 ps and the five logic stages (105, 147, 168, 84, 210 ps), ending at 1344 ps. A vertical line marks the required time 1328 ps, with the 16 ps gap labelled slack = -16 ps. The setup time, the 50 ps uncertainty and the 30 ps CRPR credit are shown as small steps between the capture edge and the required time.
teaches: Where each term of the setup equation sits on a time axis, and that slack is the gap between where the data arrives and the latest point the capture flop allows.
```

### Corners: one design, many chips and many conditions

Delays are not fixed numbers. They depend on how the transistors were made (process), the supply voltage at the cell, and the temperature. A **corner** is one fixed combination of these, for example "slow process, low voltage, high temperature". Foundries characterise the standard cells at each corner and ship a Liberty (.lib) file per corner. STA is then run at each corner and the design must pass at all of them.

The reasoning is directional. For a **setup** check you want the slowest data and the earliest capture clock, so the usual worst case is the slow-process corner at low voltage. For a **hold** check you want the fastest data, so the worst case is the fast-process corner at high voltage. The temperature that is worst depends on the process: in some advanced processes at low supply voltage, cells are slower when cold than when hot (called temperature inversion), so the cold corner can be the worst setup corner. A signoff engineer takes the corner list from the foundry's signoff guidance and does not assume that "hot is worst".

Corners multiply with **modes**. A mode is a way the chip is used, with its own clocks and constraints: functional, scan shift, scan capture, low-power. Analysing every useful mode-and-corner combination (a "scenario") at once is **multi-mode multi-corner (MMMC)** analysis. A large AI SoC can have dozens of scenarios, and each needs its own run or its own slice of one. Only constraints that describe an operating point (derates, input and output delays, uncertainty, clock latency) can be scoped to a corner. Clocks and exceptions belong to the mode (this scoping rule is from the OpenSTA documentation, and commercial tools use the same idea).

### On-chip variation and common path pessimism removal

A corner treats the whole die as one chip. Real chips are not uniform: two identical gates a few millimetres apart differ in speed because of local process variation, local voltage drop and local temperature. This **on-chip variation (OCV)** matters most where launch and capture clocks take different branches of the tree.

The simplest model is a flat derate. For setup, launch-clock and data paths are multiplied by a factor above 1 (late) and the capture-clock path by a factor below 1 (early). OpenSTA's `set_timing_derate -late` and `-early` do exactly this, and can be restricted to clock or data paths, cells or nets. Flat derates are pessimistic, because they assume every cell on a path is worst at the same time. A long path averages over many cells, so statistical models replace the flat factor: **AOCV** (advanced OCV) uses derate tables indexed by logic depth, and **POCV** (parametric OCV) models each cell delay as a mean and a standard deviation, taken from the library, and combines them along the path. Which one a project uses is a signoff-methodology decision that comes with the process; the course does not need you to choose.

Derating creates a logical problem. The launch and capture clock paths usually share a stretch of tree from the clock root to a branch point. A buffer in that stretch cannot be both slow and fast for the same edge, but the late and early derates have just treated it that way. **Common path pessimism removal (CPPR)**, also called CRPR (clock reconvergence pessimism removal), adds the unjustified difference back: the common delay times the difference between the late and early derates. It appears as its own line in timing reports ("clock reconvergence pessimism"). If you use flat derates and forget CRPR, you will see hundreds of picoseconds of false violation on a clock that is largely shared.

Note the direction of the two checks again. Setup derates data and launch clock late and capture clock early. Hold does the reverse: launch clock and data early, capture clock late.

```figure
id: ocv-common-path
kind: diagram
what: A clock tree drawn from a root buffer. A shared trunk of delay 300 ps ends at a branch buffer; one leaf branch (nominal 100 ps) goes to FF1's clock pin and another (nominal 140 ps) to FF2's clock pin. Two copies of the trunk are annotated for the setup check: x1.05 on the launch side (315 ps) and x0.95 on the capture side (285 ps), with a bracket showing the 30 ps difference labelled CRPR credit. FF1 and FF2 are joined by a data path box.
teaches: Why the shared part of the clock path cannot be both late and early, and how the CRPR credit is computed as common delay times (late derate minus early derate).
```

### Crosstalk-induced delay

Neighbouring wires are coupled by capacitance. When a net switches while its neighbour (the aggressor) switches at the same time, the coupling capacitor changes the net's effective delay. The OpenSTA note on SI delay analysis states the rule used for signoff: for max (setup) analysis, aggressors switch in the opposite direction to the victim, which slows the victim's edge; for min (hold) analysis, they switch in the same direction, which speeds it up. Delay calculation first treats coupling as capacitance to ground, then a second pass adds the extra delay for each victim from the aggressors that can plausibly switch in the same time window. This is why a route that met timing in the layout tool can fail in signoff STA with extracted coupling data, and why routers are told to space or shield sensitive nets.

### The closure loop: fixing setup and hold

**Timing closure** is the iterative process of making all slacks non-negative. Signoff STA finds violations; the engineer and the tools change the netlist or layout; the design is re-extracted and re-timed. Late changes are made as **engineering change orders (ECOs)**: small edits to the placed and routed design (swap a cell, insert a buffer) that leave almost everything else untouched, so the work already verified stays valid.

Setup fixes make the failing path faster, or give it more time:

| Fix | What it does | Cost |
|---|---|---|
| Upsize or swap to a lower-threshold-voltage cell | Stronger drive or faster transistors | Area, and leakage if threshold is lowered |
| Buffering or restructuring | Splits a long or heavily loaded net, removes logic levels | Area, power |
| Better placement or routing | Shorter wires, less resistance, a wider or higher-layer route | Routing resources |
| Useful skew | Delay the capture clock or advance the launch clock a little | Takes slack from the next stage, so it needs checking |
| Change the RTL | Move a register, add a pipeline stage | Latency, area, and a redo of verification |

Hold fixes make the shortest path slower. The usual one is inserting delay cells or buffers on the failing path, close to the capture flip-flop so as not to disturb setup elsewhere. The cost is area and power for the extra cells, and a new setup check on that same path. A hold buffer on a path whose setup slack is only a few picoseconds simply moves the violation to setup.

The key asymmetry is this. A setup violation can always be cured, in the last resort, by lowering the clock frequency, because T is in the setup equation. A hold violation cannot, because T is not in the hold equation. A chip with a setup failure can be sold at a lower speed grade. A chip with a hold failure may not work at any speed, and since it depends on the fast corner it can fail in one part from the wafer and not another. Hold fixing therefore has to be finished before tape-out, and the hold corners are checked as strictly as the setup ones.

```figure
id: closure-loop
kind: diagram
what: A loop diagram: place and route output feeds parasitic extraction (SPEF), then MMMC signoff STA, which produces a report of violations. From there two arrows lead to fix actions: setup fixes (upsize, buffer, restructure, useful skew) and hold fixes (insert delay buffers), both entering an ECO step, which feeds back into extraction. A decision diamond "WNS and hold slack >= 0 in every scenario?" exits the loop to signoff when the answer is yes.
teaches: Timing closure is a loop that ends only when every scenario passes; each ECO changes parasitics, so the analysis is re-run on the changed design.
```

### Power integrity: IR drop

The logic assumes the supply it was characterised at. The real supply at a cell is the supply pin voltage minus the drop across the power network, which is a resistor mesh (package, bumps, thick top metal, thin lower-metal straps and rails) carrying current. **IR drop** is that voltage loss, I × R.

- **Static IR drop** uses average current. It exposes weak spots in the grid: not enough straps or vias, or a cell cluster far from a bump.
- **Dynamic IR drop** uses current as a function of time, from switching activity in a particular vector or workload. It adds the effect of fast current changes through inductance and the on-die capacitance that supplies charge (decoupling cells and the capacitance of the logic itself). A chip that is fine on average can droop badly in the few cycles when a matrix engine switches on.

A voltage lower at the cell makes the cell slower, which feeds directly into the setup analysis. A simple model for the effect is the alpha-power law (Sakurai and Newton, 1990): gate delay ∝ V / (V − V<sub>t</sub>)<sup>α</sup>, where V<sub>t</sub> is the threshold voltage and α is a fitted exponent. This is a model, not a law, and the parameters here are illustrative, not from any process. Take V = 0.75 V, V<sub>t</sub> = 0.30 V, α = 1.3. If a block draws 4 A through an effective grid-plus-package resistance of 6 mΩ, the drop is 4 × 0.006 = 24 mV, or 3.2 % of the supply. The cell sees 0.726 V, and the model gives a delay increase of about 3.9 %. A 50 mV drop under the same assumptions would cost about 8.8 %. On a 700 ps path that is about 27 ps, more than the 16 ps violation in the worked example below. This is why signoff either timing-analyses with voltage-drop-aware delays or reserves a margin for it, and why IR drop signoff and timing signoff are linked.

Fixes are physical: more or wider straps, more vias, more bumps near hot spots, decoupling-capacitor cells where dynamic drop is worst, and spreading the cells that switch together.

```figure
id: ir-drop-map
kind: layout
what: A top-view colour map of a 10 mm x 10 mm die, supply bumps shown as dots on a regular grid, with a heat-map overlay of voltage drop from 0 mV (blue) to 40 mV (red). The drop is highest in a rectangle in the middle labelled "matrix engine, 4 A", far from bumps, and lower near the die edge. A legend gives the colour scale in mV and the 3.2 % budget line at 24 mV.
teaches: How to read an IR drop map: hot spots appear where high current density meets a long path to the nearest bump, and the fix is wherever the map is red.
```

### Electromigration

**Electromigration (EM)** is the slow movement of metal atoms in a wire pushed by the electron flow, which eventually opens a void (open circuit) or builds a hillock (short). It is a wear-out mechanism: the chip passes every test on day one and fails after years. Black's equation, an empirical model from J. R. Black's 1969 papers, gives the median time to failure of a simple single-segment wire:

MTF = A / jⁿ × exp(E<sub>a</sub> / kT)

with j the current density, E<sub>a</sub> the activation energy, k Boltzmann's constant (8.617 × 10⁻⁵ eV/K) and T the absolute temperature. Black's original exponent was 2. The Lienig et al. text (chapter 2) reports that later work uses n close to 1 where growth of a void limits life and close to 2 where nucleation does, and gives for copper an activation energy around 0.9 eV with n between 1.1 and 1.3, noting that A and E<sub>a</sub> are specific to a technology and that the equation was built for simple wires and does not apply directly to complete routed nets.

Even so, it shows the shape of the risk. With E<sub>a</sub> = 0.9 eV, raising a wire from 105 °C to 115 °C shortens its expected life by exp[(0.9 / 8.617×10⁻⁵) × (1/378.15 − 1/388.15)] = 2.04 times. Keeping the same life at 115 °C needs the current density cut to about 0.55 of its value if n = 1.2. Doubling the current density with n = 1.2 cuts life to 2<sup>−1.2</sup> = 0.44 of its value. Wire width, current and temperature are therefore linked, and the hot spots from the IR drop map are often the same places.

Foundries turn this into design rules: a maximum current per wire width, per layer and per temperature, with a lifetime target at a stated junction temperature. Signoff EM tools compute the actual average, RMS and peak currents in every segment from the activity data and check them against those limits. Two refinements matter in practice. Very short wires tolerate more current density, described by the Blech product (current density times length has a threshold below which the wire is effectively immune). And alternating current partly heals the damage, which is why clock and signal wires have different limits from supply wires, which carry current in one direction.

### Physical and logical checks

Timing and power are not the whole signoff. Each of these checks is run on the final layout and must be clean, or have a waiver that a person has justified in writing.

| Check | Question it answers |
|---|---|
| **DRC** (design rule check) | Does every shape in the layout obey the foundry's geometric rules (width, spacing, enclosure, density, antenna rules)? |
| **LVS** (layout versus schematic) | Does the circuit extracted from the layout match the netlist: same devices, same connections? |
| **ERC** (electrical rule check) | Floating gates, shorted power rails, missing well ties, nets driven by two outputs |
| **Density** | Is metal and poly density within the foundry's window everywhere? Planarisation during manufacture needs it |
| **Logic equivalence (LEC)** | Is the final netlist, after ECOs and optimisations, logically the same function as the signed-off RTL or the previous netlist? |
| **Reliability and ESD** | Do I/O cells and protection structures meet the electrostatic-discharge targets, and is latch-up prevented? |

DRC and LVS answer different questions. A layout can be geometrically legal and yet connect the wrong things (clean DRC, failing LVS), or wire up exactly the right circuit with a shape that breaks a spacing rule (clean LVS, failing DRC). **Antenna rules** limit how much metal is connected to a transistor gate without a path to the substrate during manufacture, because plasma etching can charge long wires and damage the gate oxide. ESD protection is tested on the finished parts to published standards: component-level human body model (JS-001) and charged device model (JS-002), joint standards of the ESD Association and JEDEC.

### What "meeting timing" means for a frequency target

A frequency target is met when, in every signoff scenario, setup WNS and hold WNS are zero or better after clock uncertainty, derating and CRPR are applied, and the exceptions have been reviewed. The achievable frequency for a path is the period at which its slack is zero: T<sub>min</sub> = T − slack, provided that the uncertainty, derates and skew do not change with T. The frequency of the chip is set by the worst path across all scenarios. Speed grades sold to customers are a separate matter, covered in the next chapter, Design for test, yield and binning: they come from testing each part, not from the signoff number.

## Worked example: slack with derates and CRPR

All numbers below are constructed for this chapter to show the arithmetic. They are not from any real process. The check is a flop-to-flop path in a slow, low-voltage corner, clock period T = 1000 ps (1 GHz).

**Clock tree.** The two clock paths share a 300 ps trunk. The leaf branch to FF1 is 100 ps nominal, so the launch latency is 400 ps, and the leaf to FF2 is 140 ps, a capture latency of 440 ps. Derates for setup: launch clock and data × 1.05, capture clock × 0.95. Clock uncertainty (setup) is 50 ps. FF2's setup time is 70 ps.

1. Launch clock arrival: 400 × 1.05 = **420 ps**.
2. Clock-to-Q of FF1: 200 × 1.05 = **210 ps**.
3. Logic, nominal stage delays 100, 140, 160, 80 and 200 ps (sum 680). Derated: 105, 147, 168, 84 and 210 ps, sum **714 ps**.
4. **Data arrival** = 420 + 210 + 714 = **1344 ps**.
5. Capture clock: 440 × 0.95 = 418 ps.
6. CRPR credit: the trunk is 300 ps. Late, 300 × 1.05 = 315 ps. Early, 300 × 0.95 = 285 ps. Credit = 315 − 285 = **30 ps**.
7. **Required** = 1000 + 418 − 50 (uncertainty) + 30 (CRPR) − 70 (setup) = **1328 ps**.
8. **Slack** = 1328 − 1344 = **−16 ps**. The path fails. Without the CRPR credit it would be −46 ps, which shows how much pessimism the credit removes.

The failing path can only run at T − slack = 1000 + 16 = 1016 ps, which is 984 MHz. To fix it, upsize the 200 ps stage so that its nominal delay drops to 180 ps, which is 189 ps derated, 21 ps less. New arrival = 1323 ps and the slack becomes 1328 − 1323 = **+5 ps**. If you had instead moved the clock tree to give FF2 more latency, you would have created risk for the hold check between the same two flops.

**Hold at the fast corner.** The same two flops, now at the fast, high-voltage corner with smaller delays. The shared trunk is 180 ps, FF1's leaf is 60 ps and FF2's leaf is 140 ps (more skew than before). Derates for hold: launch clock and data × 0.95, capture clock × 1.05. The shortest logic is one buffer of 30 ps, clock-to-Q is 100 ps, FF2's hold time is 20 ps and the hold uncertainty is 20 ps.

1. Launch clock: (180 + 60) × 0.95 = 228 ps. Clock-to-Q: 100 × 0.95 = 95 ps. Buffer: 30 × 0.95 = 28.5 ps. **Arrival** = 228 + 95 + 28.5 = **351.5 ps**.
2. Capture clock: (180 + 140) × 1.05 = 336 ps. CRPR credit: 180 × (1.05 − 0.95) = 18 ps.
3. **Required** = 336 + 20 + 20 − 18 = **358 ps**.
4. **Hold slack** = 351.5 − 358 = **−6.5 ps**. It fails, and the clock period appears nowhere in the calculation.

Insert one delay cell of nominal 20 ps on the path: 20 × 0.95 = 19 ps of extra min delay, so the slack becomes −6.5 + 19 = **+12.5 ps**. Then re-check this path's setup slack at the slow corner, because the same cell adds delay there too (at the slow corner the cell is slower, so the added delay is larger).

## How to read a timing report

A report from an STA tool (this layout is OpenSTA's `report_checks`, and commercial tools print the same sections in a similar order) is a table of one path. Read it in this order.

1. **The header.** Startpoint and endpoint, the clock for each, the path group, and the path type: `max` is setup and `min` is hold.
2. **The launch half.** A "clock network delay (propagated)" line gives the launch latency. Then the cells, one per line, each with the delay of that stage (Delay) and the cumulative time (Time). The `^` and `v` marks mark a rising or falling transition. The last line is "data arrival time".
3. **The capture half.** The capture clock edge (the next edge, at T, for setup), the capture network delay, "clock uncertainty" (negative for setup), and "clock reconvergence pessimism" (positive credit). For a flop, a "library setup time" line, which is negative because it reduces the available time. The total is "data required time".
4. **The last line.** `slack (MET)` or `slack (VIOLATED)`. The slack is the required time minus the arrival time for setup.

A fixed way to work through a report is to look at the largest single delay lines first (a cell with a large fanout or a long wire), then the skew between the launch and capture latency, then the uncertainty and CRPR lines. If a hold report has a launch latency much smaller than the capture latency, the cause is skew and not the logic, so hold buffers will be a patch while the clock tree remains the real problem. If you run OpenSTA, the `-format full_clock` option in `report_checks` expands the clock path cell by cell so you can see where launch and capture diverge.

```figure
id: timing-report-annotated
kind: table-visual
what: A setup timing report laid out as the worked example, one line per row with columns Delay, Time and a description: clock network delay (propagated) 420.0, FF1/CK, FF1/Q 210.0 -> 630.0, five logic cells with delays 105.0, 147.0, 168.0, 84.0, 210.0 ending at data arrival time 1344.0; then capture clock edge 1000.0, clock network delay 418.0, clock uncertainty -50.0, clock reconvergence pessimism +30.0, library setup time -70.0, data required time 1328.0, and a final slack (VIOLATED) -16.0. Coloured brackets mark launch half, capture half and the slack line.
teaches: How to read a timing report from top to bottom and where each term of the setup equation appears as a line.
```

## Common mistakes

- **Tightening the clock to fix hold.** Hold slack does not depend on the period. Only changing delays (the path or the clock arrival at the capture flop) helps.
- **Signing off at one corner.** A design that passes setup at the slow corner can fail hold at the fast corner. Both sides, in every scenario, are required.
- **Trusting an exception you did not check.** A false path or multicycle path declared in the SDC is an assertion that turns off a check. Review each against what the design really does.
- **Forgetting CRPR, or applying it to the wrong path.** The credit applies to the shared clock segment only. Missing it makes the design look worse than it is. Applying it with the wrong derate direction makes it look better than it is.
- **Fixing setup with a hold-breaking clock skew.** Delaying the capture clock to gain setup slack takes slack from hold at the same flop, and from the next stage's setup.
- **Treating IR drop and timing as separate problems.** Voltage drop slows gates, so a path that met timing with an ideal supply may not in the real grid.
- **Treating Black's equation as an accurate lifetime predictor.** It is an empirical model for simple wires, with technology-specific constants. Signoff uses the foundry's current-density rules, not your own calculation.
- **Confusing a clean DRC with a correct design.** DRC says the shapes are legal. LVS says they make the intended circuit. You need both, and LEC to show the logic still matches.
- **Believing STA found every problem.** STA checks synchronous timing paths under its constraints. It does not check clock-domain-crossing behaviour, functional correctness or power-up sequencing, which other tools and tests cover.

## Check yourself

<details><summary>1. A path has launch clock latency 300 ps, clock-to-Q 180 ps, combinational delay 1020 ps, capture clock latency 340 ps, T = 1250 ps, setup uncertainty 40 ps, setup time 60 ps and a CRPR credit of 20 ps. What is the setup slack, and what is it if the tool did not apply the credit?</summary>

Arrival = 300 + 180 + 1020 = 1500 ps. Required = 1250 + 340 − 40 + 20 − 60 = 1510 ps. Slack = 1510 − 1500 = **+10 ps**. Without the credit the required time is 1490 ps and the slack is **−10 ps**, so the path would appear to fail. The 20 ps of credit is the difference between passing and failing here.
</details>

<details><summary>2. After synthesis a team finds a hold violation of −30 ps at the fast corner on a path between two flops. A colleague proposes dropping the clock from 1 GHz to 500 MHz. Why will this not work, and what would?</summary>

Hold slack = arrival − required, and neither term contains the clock period: both come from the same clock edge. Halving the frequency changes nothing. What works is slowing the minimum-delay data path by at least 30 ps plus margin (insert delay cells near FF2), or reducing the capture-clock latency relative to the launch-clock latency (skew). After either, re-check the setup slack of that path at the slow corner, because the delay cells slow the max path too.
</details>

<details><summary>3. A copper wire's current density rises by a factor of 1.5 because a block's activity has grown, with no change in temperature. Using Black's equation with n = 2, what happens to the median time to failure? What if n = 1.2?</summary>

MTF ∝ j<sup>−n</sup>. For n = 2 it falls by 1.5<sup>−2</sup> = 0.444, so the life is less than half. For n = 1.2 it falls by 1.5<sup>−1.2</sup> = 0.615. The exponent depends on the failure mode and technology, so a signoff tool uses the foundry's rule and not this calculation. The point of the exercise is that life falls faster than the current rises.
</details>

<details><summary>4. A 0.80 V block draws 2 A on average through a net grid resistance of 10 mΩ. What is the static IR drop and what fraction of the supply is that? Does the number say anything about the worst droop?</summary>

Drop = 2 × 0.010 = 20 mV, which is 20 / 800 = 2.5 % of the supply. It is a static (average) figure. Dynamic droop depends on how fast the current changes and on the inductance and decoupling in the path, so it can be larger in short bursts. The average cannot give the worst droop.
</details>

<details><summary>5. A layout passes DRC with no violations, but LVS reports "net VDD_CORE has 2 pins in the layout and 3 in the schematic". Which of the two checks is telling you about a problem, and what does the message suggest?</summary>

LVS is reporting the problem. It means the extracted layout has fewer connections on that net than the netlist: probably an open, or a pin that was never connected, which a geometric check cannot see because every shape present is legal. DRC only checks shapes against rules; it cannot know the intended connectivity.
</details>

<details><summary>6. Why is setup usually checked at the slow corner and hold at the fast one, and why is "hot is worst" not a safe rule for setup in modern processes?</summary>

Setup fails when data is too slow or the capture clock too early, so you test with slow cells (slow process, low voltage). Hold fails when data is too fast, so you test with fast cells (fast process, high voltage). In some advanced processes at low supply voltage, delay is larger at low temperature (temperature inversion), so the cold corner can be the worst setup corner. The foundry's signoff guidance lists the corners to use and you should follow it.
</details>

## Go deeper

**Try it with open tools.** OpenSTA is open source (the OpenROAD project) and reads Verilog netlists, Liberty files, SDC and SPEF. Run `report_checks` on a small design from an open flow, change `set_clock_uncertainty` and `set_timing_derate`, and watch the "clock uncertainty" and "clock network delay" lines change. Then run with `-path_delay min` to see a hold report. The VLSIDA chip-tutorials page in the Sources shows real outputs to compare against.

**Read the primary texts.** *Static Timing Analysis for Nanometer Designs: A Practical Approach* by J. Bhasker and Rakesh Chadha (Springer, 2009) is a book-length treatment of exactly this chapter. *The Art of Timing Closure: Advanced ASIC Design Implementation* by Khosrow Golshan (Springer, 2020) covers the closure loop. For electromigration, chapter 2 of Lienig et al., *Fundamentals of Electromigration-Aware Integrated Circuit Design* (Springer, 2025), is the source for Black's equation here. The alpha-power law is from T. Sakurai and R. Newton, IEEE Journal of Solid-State Circuits, 1990.

**Where this goes next.** The next chapter, Design for test, yield and binning, covers how the finished silicon is tested and why parts of the same wafer end up in different speed grades. Later, the chapter on tape-out and cost shows where signoff sits in the schedule.
