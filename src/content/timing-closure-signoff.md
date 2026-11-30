---
title: Timing closure, power integrity and signoff
summary: How static timing analysis proves a chip meets its clock target across corners and variation, how setup and hold violations are fixed, and what else must pass before tape-out.
level: advanced
minutes: 25
format: lessons
prerequisites: [physical-design-reading-layouts, clocks-and-timing]
needs:
  - setup, hold, slack and clock skew on one register-to-register path | clocks-and-timing
  - a gate-level netlist of standard cells, and the Liberty timing library | synthesis-standard-cells
  - the clock tree, the power grid and routed metal wires of a layout | physical-design-reading-layouts
  - the files a flow passes along (SDC constraints, SPEF wire data, GDSII) | chip-design-flow-overview
  - voltage drop in a resistor is current times resistance | voltage-current-resistance
reviewed: 2026-11-30
sources:
  - OpenSTA command reference (report_checks, set_clock_uncertainty, set_timing_derate, corner scoping) | https://raw.githubusercontent.com/The-OpenROAD-Project/OpenSTA/master/doc/Commands.md
  - OpenSTA note on crosstalk (SI) delay analysis | https://raw.githubusercontent.com/The-OpenROAD-Project/OpenSTA/master/doc/SIDelayAnalysis.md
  - Reporting timing, a worked set of OpenSTA reports (chip-tutorials, VLSIDA group) | https://vlsida.github.io/chip-tutorials/sta-reports.html
  - Static timing analysis (definition, slack, corners, false paths) | https://en.wikipedia.org/wiki/Static_timing_analysis
  - Lienig et al., Fundamentals of Electromigration-Aware Integrated Circuit Design, chapter 2 (Springer, 2025) | https://link.springer.com/book/10.1007/978-3-031-80023-8
  - EOS/ESD Association, ESD fundamentals part 6, ESD standards (JS-001 and JS-002) | https://www.esda.org/esd-overview/esd-fundamentals/part-6-esd-standards/
---

## Why this matters

Your accelerator's TOPS figure assumed a clock speed. **Signoff** is the proof, before tape-out, that every path meets that clock in every condition, and that the power wiring and layout are sound. A matrix engine is the hard case: thousands of identical multiply-add paths sit near the limit at once.

## What you will be able to do

- Compute setup and hold slack from a timing report, line by line.
- Say which corner threatens setup, which threatens hold, and why variation needs margin.
- Choose a fix for a setup failure and a different one for hold, then name the other signoff checks.

## STA times every path at once

**Static timing analysis (STA)** adds up gate and wire delays instead of running tests. A gate's output arrives at its latest input's arrival time plus its own delay, so one pass through the netlist times every path, including paths no test would ever exercise.

```figure
id: sta-graph-arrival
kind: interactive
what: A small netlist of three launch flip-flops (A, B, C), six gates (g1 to g6) with their delays in picoseconds, and two capture flip-flops (X, Y). Every gate shows the arrival time at its output, computed as its latest input plus its own delay. The worst path into the selected capture flip-flop (B, g2, g4, g6 into X at first) is drawn in orange, and each capture flip-flop shows its slack against a required time of 1,000 − 70 = 930 ps (+190 ps at X and +430 ps at Y at first). Clicking a gate makes it slower; clicking X or Y traces its worst path.
teaches: STA needs no test patterns: one forward pass gives every point its latest arrival time, which covers all paths, and the worst path is found by walking back along the latest inputs.
```

<details class="more"><summary>More detail: why signoff uses STA, and what it cannot see</summary>

STA compares each path with the clock edge that captures it. It applies no input patterns, so it does not matter whether any test exercises the path. A simulation with delays annotated (gate-level simulation) only checks the paths your test vectors happen to sensitise, and it is far too slow for a full chip. STA covers all paths and is fast enough to run inside optimisation loops (Wikipedia, "Static timing analysis"). Gate-level simulation is still run for what STA does not see: reset and initialisation, and whether the constraints describe what the design really does.

STA is only as good as its constraints, the **SDC** (Synopsys Design Constraints) file: clocks, input and output delays, and exceptions. By default it times every path in the netlist, including some no input can ever activate. Such **false paths**, and **multicycle paths** that legitimately take more than one clock period, must be declared by the engineer, and the tool trusts the declaration. A wrongly declared false path hides a real failure, which is why exception lists are reviewed like code.

Tools group paths into **path groups**, usually by capturing clock, so a hard clock domain cannot hide behind an easy one. Three summary numbers appear in every closure meeting. **WNS** (worst negative slack) is the most negative slack over all endpoints. **TNS** (total negative slack) is the sum of all negative endpoint slacks. The count of failing endpoints says whether you have one bad path or a systemic problem: WNS −5 ps with TNS −5 ps is a different job from WNS −5 ps with TNS −40 ns.

Besides setup and hold there are other timing checks of equal weight: recovery and removal on asynchronous resets (the setup and hold of a reset release), clock-gating checks, and minimum pulse width. STA does not check clock-domain crossings, functional correctness or power-up sequencing; other tools and tests cover those.

</details>

## Slack: required minus arrival

Setup slack compares the long path with the next clock edge at the capturing flip-flop; hold slack compares the shortest path with the same edge. Drag FF2's clock later: setup gains exactly what hold loses. Drag the period: only setup moves.

```figure
id: slack-timeline
kind: interactive
what: A time axis from 0 to 2,000 ps with three clock rows (the clock at its source, at FF1 after 400 ps of latency, and at FF2 after 440 ps), then two bars. The setup bar starts at FF1's edge with clock-to-Q (200 ps) and logic (680 ps), arriving at 1,280 ps; the required time 1,320 ps sits before FF2's next edge, minus 50 ps of uncertainty and a 70 ps setup time, and a bracket shows setup slack +40 ps. The hold bar is the short path (clock-to-Q plus a 30 ps buffer) arriving at 630 ps against FF2's same edge plus 20 ps hold time and 20 ps hold uncertainty (480 ps): hold slack +150 ps. Orange bars drag the end of the logic, FF2's clock edge and the clock period; two slack meters at the bottom turn red when negative.
teaches: Setup slack = required − arrival against the next edge; hold slack = arrival − required against the same edge, so the period never appears in hold; and clock skew trades setup slack for hold slack one for one.
```

<details class="more"><summary>More detail: the two equations, term by term</summary>

For a path from flip-flop FF1 to FF2 with clock period T:

**Setup** (data must settle before the next capture edge):

- arrival = launch clock latency + clock-to-Q + logic delay + wire delay
- required = T + capture clock latency − clock uncertainty − setup time of FF2 (+ the shared-clock credit of the next lesson)
- setup slack = required − arrival

**Hold** (data must not change too soon after the edge FF2 is capturing):

- arrival = launch clock latency + clock-to-Q + shortest logic delay + wire delay
- required = capture clock latency + hold time of FF2 + hold uncertainty (− the shared-clock credit)
- hold slack = arrival − required, so that positive is again good

**Clock latency** is the delay from the clock source to a flip-flop's clock pin. Once the clock tree is built ("propagated clock"), each flip-flop has its own latency, and the difference (capture minus launch) is the **skew**. **Clock uncertainty** is a margin subtracted on purpose for jitter and for skew you do not model in detail; OpenSTA's `set_clock_uncertainty` describes it as "the uncertainty or jitter in a clock", and it can be set separately for setup and for hold.

In the drawing, the nominal path gives setup: 400 + 200 + 680 = 1,280 ps against 1,000 + 440 − 50 − 70 = 1,320 ps, slack **+40 ps**. Hold: 400 + 200 + 30 = 630 ps against 440 + 20 + 20 = 480 ps, slack **+150 ps**.

**What "meeting timing" means for a frequency target.** In every signoff scenario, setup and hold worst slack are zero or better after uncertainty, variation margins and the shared-clock credit, and every exception has been reviewed. A path's fastest period is T − slack, provided the margins and skew do not change with T. The chip's frequency is set by the worst path over all scenarios. Speed grades sold to customers come from testing each part (next chapter), not from the signoff number.

</details>

## Corners and on-chip variation

Delays change with **process, voltage and temperature (PVT)**. A **corner** is one fixed mix: slow transistors at low voltage threaten setup; fast ones at high voltage threaten hold. Gates on one die also differ, so tools add **on-chip variation (OCV)** margins, then give back the margin double-counted on the clock path both flip-flops share.

```figure
id: ocv-common-path
kind: interactive
what: Two corner chips at the top (slow process, low voltage, checking setup; fast process, high voltage, checking hold). Below, a clock tree drawn to scale: a shared trunk (300 ps in the slow corner, 180 ps in the fast) ending at a draggable orange branch point, then a leaf to FF1 (100 or 60 ps) and a leaf to FF2 (140 ps), and the data path from FF1 to FF2. With margins on, each leaf and flip-flop latency shows its ×1.05 or ×0.95 factor, and a green bracket on the trunk shows the credit (trunk × 0.10). At the bottom, three clickable slack meters: nominal (+40 setup, +10 hold), with margins (−46, −24.5) and with the credit (−16, −6.5).
teaches: Setup is checked at the slow corner and hold at the fast corner; variation margins can turn a passing path into a failing one; and the shared part of the clock path earns back its double-counted margin, more so the more the two paths share.
```

<details class="more"><summary>More detail: corners, modes, variation models and the shared-clock credit</summary>

Foundries characterise the standard cells at each corner and ship a Liberty (.lib) file per corner; STA runs at each and the design must pass all of them. The usual worst case for **setup** is the slow-process corner at low voltage; for **hold**, the fast-process corner at high voltage. The worst temperature depends on the process: in some advanced processes at low supply voltage, cells are slower when cold (**temperature inversion**), so the cold corner can be the worst setup corner. Take the corner list from the foundry's signoff guidance; do not assume "hot is worst".

Corners multiply with **modes** (functional, scan shift, scan capture, low-power), each with its own clocks and constraints. Analysing every useful mode-and-corner pair (a **scenario**) is **multi-mode multi-corner (MMMC)** analysis; a large AI chip can have dozens of scenarios. In OpenSTA, only operating-point constraints (derates, input and output delays, uncertainty, clock latency) can be scoped to a corner; clocks and exceptions belong to the mode.

**On-chip variation.** The simplest model is a flat **derate**: for setup, launch clock and data delays × a factor above 1 (late), capture clock × a factor below 1 (early); hold is the reverse. OpenSTA's `set_timing_derate -late` and `-early` do this, for clock or data paths, cells or nets. Flat derates assume every cell is worst at once, which is pessimistic on long paths, so statistical models replace them: **AOCV** (advanced OCV) uses derate tables indexed by logic depth, and **POCV** (parametric OCV) gives each cell delay a mean and a standard deviation from the library. The choice comes with the process.

**Common path pessimism removal (CPPR)**, also called CRPR (clock reconvergence pessimism removal), fixes a contradiction: a buffer in the shared trunk cannot be late for the launch and early for the capture of the same edge. The credit is the shared delay times (late − early derate) and appears in reports as "clock reconvergence pessimism". Forget it and a mostly shared clock shows hundreds of picoseconds of false violation.

**Worked setup check, slow corner** (constructed numbers, not from any real process). T = 1,000 ps; trunk 300 ps, leaf to FF1 100 ps, leaf to FF2 140 ps; derates × 1.05 late, × 0.95 early; uncertainty 50 ps; setup 70 ps.

1. Launch clock: 400 × 1.05 = **420 ps**. Clock-to-Q: 200 × 1.05 = **210 ps**.
2. Logic, nominal 100, 140, 160, 80, 200 ps: derated 105, 147, 168, 84, 210, sum **714 ps**. Each stage delay includes its wire.
3. **Arrival** = 420 + 210 + 714 = **1,344 ps**.
4. Capture clock: 440 × 0.95 = 418 ps. Credit: 300 × (1.05 − 0.95) = **30 ps**.
5. **Required** = 1,000 + 418 − 50 + 30 − 70 = **1,328 ps**. **Slack = −16 ps**; without the credit, −46 ps.

**Worked hold check, fast corner.** Trunk 180 ps, leaf to FF1 60 ps, leaf to FF2 140 ps; hold derates × 0.95 on launch and data, × 1.05 on capture; one 30 ps buffer; clock-to-Q 100 ps; hold 20 ps; hold uncertainty 20 ps.

1. **Arrival** = 240 × 0.95 + 100 × 0.95 + 30 × 0.95 = 228 + 95 + 28.5 = **351.5 ps**.
2. Capture clock: 320 × 1.05 = 336 ps. Credit: 180 × 0.10 = 18 ps.
3. **Required** = 336 + 20 + 20 − 18 = **358 ps**. **Hold slack = −6.5 ps**, and the period appears nowhere.

**Crosstalk.** Neighbouring wires are coupled by capacitance. The OpenSTA note on signal-integrity delay states the signoff rule: for max (setup) analysis, aggressor wires switch opposite to the victim, slowing it; for min (hold), they switch the same way, speeding it up. This is why a route that met timing in the layout tool can fail signoff STA with extracted coupling, and why routers space or shield sensitive nets.

</details>

## Read a timing report line by line

A timing report prints one path as the equation, one term per line. The launch half sums to the **data arrival time**, the capture half to the **data required time**, and the last line is the slack. Click each line.

```figure
id: timing-report-annotated
kind: interactive
what: The worked setup path as an OpenSTA-style report_checks listing in picoseconds, with Delay, Time and Description columns: clock network delay (propagated) 420.0, FF1/Q 210.0 to 630.0, five cells (105.0, 147.0, 168.0, 84.0, 210.0) to data arrival time 1344.0; then the capture clock edge 1000.0, clock network delay 418.0, clock uncertainty −50.0, clock reconvergence pessimism 30.0, library setup time −70.0, data required time 1328.0 and slack (VIOLATED) −16.0. Blue and orange bars mark the launch and capture halves. Clicking a line explains it and lights up its term in the slack equation; a switch shows the fast-corner hold report (path type min, slack −6.5).
teaches: How to read a timing report from top to bottom, and which line is which term of the setup and hold equations.
```

<details class="more"><summary>More detail: the order to read a report in</summary>

This layout is OpenSTA's `report_checks`; commercial tools print the same sections in a similar order.

1. **The header.** Startpoint and endpoint, the clock for each, the path group and the path type: `max` is setup, `min` is hold.
2. **The launch half.** "Clock network delay (propagated)" is the launch latency. Then one line per cell output, with that stage's delay (Delay) and the running total (Time); `^` and `v` mark a rising or falling transition. By default each cell line includes the wire into that cell; `-fields input_pin` adds lines for the cell inputs as well. The half ends at "data arrival time".
3. **The capture half.** The capture edge (at T for setup, at 0 for hold), the capture network delay, "clock uncertainty", "clock reconvergence pessimism" and the "library setup time" (negative, because it shortens the time available). It ends at "data required time".
4. **The last line.** `slack (MET)` or `slack (VIOLATED)`.

Work through a report in a fixed order: the largest single delay lines first (a cell with a large fanout or a long wire), then the skew between launch and capture latency, then the uncertainty and credit lines. If a hold report shows a launch latency much smaller than the capture latency, the cause is skew, not logic, and hold buffers only patch the clock tree's problem. `report_checks -format full_clock` expands the clock path cell by cell, so you can see where launch and capture diverge.

</details>

## Fix setup and hold differently

**Timing closure** is the loop of finding violations, changing the design and re-checking. Setup needs a faster long path, fewer cells per cycle or a slower clock. Hold needs more delay on the short path; no clock period can fix it.

```figure
id: closure-loop
kind: interactive
what: A loop of three boxes (extract wire delays, STA at every corner, fix as an engineering change order) above two slack meters for the worked path, setup at the slow corner (−16 ps) and hold at the fast corner (−6.5 ps). Five clickable fix cards, each with its cost: upsize the slowest cell (setup +5), add a pipeline register (setup +278), delay FF2's clock by 20 ps (setup +3, hold −27.5), slow the clock to 1,016 ps (setup 0, hold unchanged), add a 20 ps delay cell on the short path (hold +12.5). A panel says whether both checks pass.
teaches: Setup and hold need different fixes; useful skew trades one for the other; slowing the clock cannot fix hold; every fix is another trip round the loop.
```

<details class="more"><summary>More detail: the fix list, engineering change orders and the hold asymmetry</summary>

Late changes are made as **engineering change orders (ECOs)**: small edits to the placed and routed design (swap a cell, insert a buffer) that leave almost everything else untouched, so verified work stays valid. Each ECO changes the wires, so the design is re-extracted (wire resistance and capacitance, written as **SPEF**, the Standard Parasitic Exchange Format) and re-timed.

| Setup fix | What it does | Cost |
|---|---|---|
| Upsize, or swap to a lower-threshold-voltage cell | Stronger drive or faster transistors | Area, and leakage if the threshold is lowered |
| Buffering or restructuring | Splits a long or heavily loaded wire, removes logic levels | Area, power |
| Better placement or routing | Shorter wires, a wider or higher-layer route | Routing resources |
| Useful skew | Delay the capture clock or advance the launch clock | Takes slack from hold and from the next stage |
| Change the RTL (register-transfer level code) | Move a register, add a pipeline stage | Latency, area, and re-verification |

In the worked example, upsizing the 200 ps stage to 180 ps nominal (189 ps derated, 21 ps less) brings arrival to 1,323 ps and slack to **+5 ps**. The failing path could also run at T − slack = 1,016 ps, which is 984 MHz.

Hold fixes make the shortest path slower: delay cells or buffers, placed close to the capture flip-flop so as not to disturb other paths. One 20 ps delay cell adds 20 × 0.95 = 19 ps at the fast corner: −6.5 + 19 = **+12.5 ps**. Then re-check that path's setup at the slow corner, where the cell is slower still; a hold buffer on a path with only a few picoseconds of setup slack just moves the violation.

**The asymmetry.** A setup failure can always be cured by a slower clock, because T is in the setup equation, and such a chip can be sold at a lower speed grade. A hold failure cannot: T is not in the hold equation, and since hold depends on the fast corner, it can fail in one part from a wafer and not another. Hold fixing must be finished before tape-out.

</details>

## IR drop and electromigration

The power wiring is a resistor network. Current through it loses voltage (**IR drop**, current × resistance), and lower voltage makes gates slower. Current also slowly pushes metal atoms along a wire (**electromigration**, EM) until it breaks, years later.

```figure
id: ir-drop-em
kind: interactive
what: Left, a supply bump at 0.75 V, the grid and package resistance (6 mΩ, clickable to double the power straps and halve it), and a matrix-engine block whose current is dragged along a 0 to 8 A scale. Read-outs give the drop (24 mV, 3.2 % at 4 A), the voltage the cells see (0.726 V) and a 700 ps path bar that grows by the extra delay (about 28 ps, 3.9 %). Right, a copper wire with electrons drawn on it, a temperature scale (85 to 125 °C) and a current-density scale (0.5 to 2 times) to drag, and a log bar of expected life relative to 105 °C and 1 times: 0.49 at 115 °C, 0.44 at twice the current.
teaches: IR drop takes voltage from the cells and so takes timing slack; electromigration life falls faster than current rises and roughly halves for each 10 °C here; both are checked at signoff.
```

<details class="more"><summary>More detail: static and dynamic drop, the delay model and Black's equation</summary>

- **Static IR drop** uses average current. It finds weak spots in the grid: too few straps or vias, or cells far from a supply bump.
- **Dynamic IR drop** uses current over time from a particular workload. It adds fast current changes through inductance, and the on-die capacitance that supplies charge (decoupling cells and the logic itself). A chip that is fine on average can droop badly in the few cycles when a matrix engine switches on.

A simple model of the slowdown is the alpha-power law (Sakurai and Newton, 1990): gate delay ∝ V / (V − V<sub>t</sub>)<sup>α</sup>, with V<sub>t</sub> the threshold voltage and α a fitted exponent. It is a model, not a law, and these parameters are illustrative: V = 0.75 V, V<sub>t</sub> = 0.30 V, α = 1.3. A block drawing 4 A through 6 mΩ loses 4 × 0.006 = 24 mV (3.2 %); cells at 0.726 V are about 3.9 % slower, about 28 ps on a 700 ps path, more than the 16 ps the worked path was short. A 50 mV drop costs about 8.8 %, about 61 ps on the same path. This is why signoff either times with voltage-drop-aware delays or reserves a margin. Fixes are physical: more or wider straps, more vias, more bumps near hot spots, decoupling cells, and spreading cells that switch together.

**Black's equation**, an empirical model from J. R. Black's 1969 papers, gives the median time to failure of a simple wire: MTF = A / j<sup>n</sup> × exp(E<sub>a</sub> / kT), with j the current density, E<sub>a</sub> the activation energy, k Boltzmann's constant (8.617 × 10⁻⁵ eV/K) and T the absolute temperature. Black's exponent was 2. Lienig et al. (chapter 2) report n near 1 where void growth limits life and near 2 where void nucleation does, and for copper E<sub>a</sub> around 0.9 eV with n between 1.1 and 1.3; A and E<sub>a</sub> are specific to a technology, and the equation does not apply directly to whole routed nets.

With E<sub>a</sub> = 0.9 eV, 105 °C to 115 °C shortens life by exp[(0.9 / 8.617×10⁻⁵) × (1/378.15 − 1/388.15)] = 2.04 times; keeping the same life needs the current density cut to about 0.55 if n = 1.2. Doubling current density with n = 1.2 leaves 2<sup>−1.2</sup> = 0.44 of the life.

Foundries turn this into rules: a maximum current per wire width, per layer and per temperature, for a lifetime target. Signoff EM tools compute average, RMS and peak currents in every segment and check them. Very short wires tolerate more (the **Blech product**: current density times length has a threshold below which a wire is effectively immune), and alternating current partly heals damage, so signal and clock wires have different limits from supply wires.

</details>

## The other signoff checks

The final layout must also pass checks on its shapes (**DRC**, design rule check), its connections (**LVS**, layout versus schematic), electrical rules (**ERC**), logic (**LEC**, logic equivalence check) and static-discharge protection (**ESD**). Each catches different mistakes, so passing one says nothing about the others.

```figure
id: signoff-checklist
kind: interactive
what: A row of nine mistakes to plant (wires too close, a missing via, a long antenna wire, a floating input, an ECO that changed the logic, a fast-corner hold failure, a busy block far from the bumps, an overloaded supply strap, an unprotected pad) and a grid of eight check tiles: STA, IR drop, EM, DRC (design rule check), LVS (layout versus schematic), ERC (electrical rule check), LEC (logic equivalence check) and ESD (electrostatic discharge). Planting a mistake turns the checks that catch it red and leaves the rest green; clicking a tile shows the question that check answers.
teaches: Each signoff check asks a different question, so a design must pass all of them: clean DRC does not mean correct wiring, and correct wiring does not mean correct logic.
```

<details class="more"><summary>More detail: what each check asks</summary>

Each check runs on the final layout and must be clean, or carry a waiver a person has justified in writing.

| Check | Question it answers |
|---|---|
| **DRC** (design rule check) | Does every shape obey the foundry's rules: width, spacing, enclosure, density, antenna? |
| **LVS** (layout versus schematic) | Does the circuit extracted from the layout match the netlist: same devices, same connections? |
| **ERC** (electrical rule check) | Floating gates, shorted power rails, missing well ties, nets driven by two outputs |
| **Density** | Is metal and polysilicon density within the foundry's window everywhere? Chemical-mechanical polishing needs it |
| **LEC** (logic equivalence check) | Is the final netlist, after ECOs and optimisation, the same logic as the signed-off RTL or previous netlist? |
| **Reliability and ESD** | Do I/O cells and protection structures meet electrostatic-discharge targets, and is latch-up prevented? |

DRC and LVS answer different questions: a layout can be geometrically legal and connect the wrong things (clean DRC, failing LVS), or wire exactly the right circuit with a shape that breaks a spacing rule. **Antenna rules** limit how much metal can connect to a transistor gate with no path to the substrate during manufacture, because plasma etching charges long wires and can damage the gate oxide. ESD protection is tested on finished parts to published standards: the human body model (JS-001) and charged device model (JS-002), joint standards of the ESD Association and JEDEC.

</details>

## Common mistakes

- **Slowing the clock to fix hold.** The period is not in the hold check. Add delay to the short path, or reduce the skew.
- **Signing off at one corner.** A path can pass setup at the slow corner and fail hold at the fast one.
- **Moving FF2's clock later to fix setup** without re-checking hold at that flip-flop and setup of the next stage.
- **Treating IR drop and timing as separate.** Voltage drop slows gates, so a path that met timing with an ideal supply may fail on the real grid.
- **Trusting a clean DRC.** Legal shapes can still make the wrong circuit; you also need LVS and LEC.

## Check yourself

<details><summary>1. A setup path has launch clock latency 300 ps, clock-to-Q 180 ps, logic and wires 1,020 ps, capture clock latency 340 ps, T = 1,250 ps, uncertainty 40 ps, setup time 60 ps and a 20 ps credit for the shared clock trunk. What is the slack, and what is it without the credit?</summary>

Arrival = 300 + 180 + 1,020 = 1,500 ps. Required = 1,250 + 340 − 40 + 20 − 60 = 1,510 ps. Slack = **+10 ps**. Without the credit the required time is 1,490 ps and the slack is **−10 ps**: the credit decides pass or fail here.
</details>

<details><summary>2. A hold report shows launch latency 200 ps, clock-to-Q 120 ps, logic 40 ps, capture latency 350 ps, hold time 30 ps and hold uncertainty 20 ps. What is the hold slack? A colleague suggests halving the clock frequency. Will it help, and what would?</summary>

Arrival = 200 + 120 + 40 = 360 ps. Required = 350 + 30 + 20 = 400 ps. Hold slack = 360 − 400 = **−40 ps**. Halving the frequency changes nothing: the period is not in either term. Add at least 40 ps of delay to the short path (a delay cell near the capturing flip-flop), or cut the 150 ps of skew; then re-check that path's setup at the slow corner.
</details>

<details><summary>3. Why is setup checked at the slow corner and hold at the fast one?</summary>

Setup fails when data is too slow, so you check where cells are slowest: slow process, low voltage. Hold fails when data is too fast, so you check where they are fastest: fast process, high voltage. A design must pass both, at every corner on the foundry's list.
</details>

<details><summary>4. A 0.80 V block draws 2 A on average through 10 mΩ of grid resistance. What is the IR drop, as a share of the supply? What does it do to the block's timing?</summary>

Drop = 2 × 0.010 = 20 mV, which is 20 / 800 = 2.5 % of the supply. The cells see 0.78 V, so they are slower and setup slack shrinks. This is an average: short bursts of current can droop the supply further.
</details>

<details><summary>5. A layout passes DRC, but LVS reports that net VDD_CORE has 2 pins in the layout and 3 in the netlist. Which check found the problem, and what is it likely to be?</summary>

LVS. The layout has fewer connections on that net than the netlist: probably an open, such as a missing via, or a pin never connected. DRC only checks shapes against rules, and every shape present is legal, so it cannot know the intended connections.
</details>

<details><summary>Challenge (uses More detail): 6. A copper wire's current density rises 1.5 times with no change in temperature. Using Black's equation, what happens to its median life with n = 2, and with n = 1.2?</summary>

Life ∝ j<sup>−n</sup>. For n = 2 it falls to 1.5<sup>−2</sup> = 0.444 of its value; for n = 1.2, to 1.5<sup>−1.2</sup> = 0.615. Life falls faster than current rises. Signoff uses the foundry's current-density rules, not this calculation.
</details>

## Go deeper

**Try it with open tools.** OpenSTA (part of OpenROAD) reads Verilog netlists, Liberty, SDC and SPEF. Run `report_checks` on a small design from an open flow, change `set_clock_uncertainty` and `set_timing_derate`, and watch the lines move; add `-path_delay min` for a hold report. Compare with the VLSIDA tutorial in Sources.

**Read.** *Static Timing Analysis for Nanometer Designs* by J. Bhasker and Rakesh Chadha (Springer, 2009). *The Art of Timing Closure* by Khosrow Golshan (Springer, 2020). Lienig et al., chapter 2, for electromigration.

**Next:** design for test, yield and binning, where speed grades come from.
