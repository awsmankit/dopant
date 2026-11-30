---
title: Logic gates built from transistors (CMOS)
summary: How one P-MOSFET and one N-MOSFET make an inverter, how switches in series and parallel make NAND and NOR, why NAND alone can build any logic, and what each switch of a gate costs in energy and time.
level: foundation
minutes: 25
format: lessons
prerequisites: [transistors-bjt-mosfet]
needs:
  - a MOSFET is a switch turned on by its gate voltage | transistors-bjt-mosfet
  - logic levels and noise margin | signals-and-oscilloscope
  - bits, 0 and 1 | programming-from-zero
  - a capacitor stores energy, ½ C V² | capacitors-rc-timing
  - charging through a resistor, τ = R × C | capacitors-rc-timing
reviewed: 2026-11-29
sources:
  - CMOS Inverter DC Analysis, ECE 410 lecture notes 7.1 to 7.32 (A. Mason, Michigan State University) | https://www.egr.msu.edu/classes/ece410/mason/files/Ch7.pdf
  - SN74HC00 quadruple 2-input NAND gate datasheet, SCLS181H (Texas Instruments, 2021) | https://www.ti.com/lit/ds/symlink/sn74hc00.pdf
  - CMOS Power Consumption and Cpd Calculation, application report SCAA035B (Texas Instruments, 1997) | https://www.ti.com/lit/an/scaa035b/scaa035b.pdf
  - CMOS (overview, history, and why it displaced NMOS and TTL; Wikipedia) | https://en.wikipedia.org/wiki/CMOS
  - 1963, Complementary MOS circuit configuration is invented (Computer History Museum) | https://www.computerhistory.org/siliconengine/complementary-mos-circuit-configuration-is-invented/
---

## Why this matters

Every processor and AI chip is billions of tiny circuits called **logic gates**, each made of a few transistors. Chip designers count speed, power and area in gates: how many, how fast each one switches, and how much energy each switch costs. This chapter builds gates from the MOSFET switches you already know.

## What you will be able to do

- Read the truth tables of NOT, AND, OR, NAND, NOR and XOR.
- Explain how MOSFETs in series and in parallel make an inverter, a NAND and a NOR.
- Build any function from NAND gates, and estimate a gate's switching energy and delay.

## A gate is a rule from bits to a bit

A **logic gate** takes input bits (0 = low voltage, 1 = high) and gives one output bit by a fixed rule. A **truth table** lists the output for every combination of inputs: with two inputs, four rows.

```figure
id: logic-gate-gallery
kind: interactive
what: Two clickable input switches, A and B, wired by two vertical lines to the standard symbols of six gates (NOT, AND, OR, NAND, NOR, XOR), each with its output shown as a coloured 0 or 1. Beside them, a truth table with rows AB = 00, 01, 10, 11 and one column per gate; the current row is highlighted and clicking a row sets A and B. Clicking a gate highlights its column and a panel states its rule in words.
teaches: What each basic gate does, how to read a truth table, and that NAND and NOR are AND and OR with the output flipped.
```

<details class="more"><summary>More detail: gate symbols, names and how to read a logic diagram</summary>

| Gate | Output is 1 when | A B = 00 | 01 | 10 | 11 |
|---|---|---|---|---|---|
| NOT A | A is 0 | 1 | 1 | 0 | 0 |
| AND | both inputs are 1 | 0 | 0 | 0 | 1 |
| OR | at least one input is 1 | 0 | 1 | 1 | 1 |
| NAND | not both inputs are 1 | 1 | 1 | 1 | 0 |
| NOR | both inputs are 0 | 1 | 0 | 0 | 0 |
| XOR | the inputs differ | 0 | 1 | 1 | 0 |

**Symbols** (ANSI/IEEE distinctive shapes). AND has a flat back and a round front. OR has a curved back and a pointed front. XOR is an OR with an extra curved line at the back. A triangle is a buffer (output = input). A small circle, the **bubble**, means inversion: a triangle with a bubble is NOT, an AND with a bubble is NAND, an OR with a bubble is NOR.

**Notation** used in the next chapter: ¬A or A with a bar is NOT A, A·B is A AND B, A + B is A OR B.

**Reading a gate-level diagram.** Signals flow left to right by convention. Lines that cross without a dot are not connected; a dot marks a junction. To read a diagram, pick an input pattern, follow it through each gate while writing the value on each wire, and compare the result with the truth table.

</details>

## The inverter: one switch up, one switch down

**CMOS** (complementary metal-oxide-semiconductor) logic uses both MOSFET types. An **inverter** (NOT gate) is one **P-MOSFET** (p-channel) from the supply to the output and one **N-MOSFET** (n-channel) from the output to ground. Input 0 turns the P-MOSFET on: output 1. Input 1 turns the N-MOSFET on: output 0. In each steady state exactly one conducts, so no current flows from supply to ground.

```figure
id: inverter-vtc
kind: interactive
what: The output voltage against the input voltage (0 to 3 V) of a CMOS inverter with VDD = 3 V, with a draggable dot on the curve. The curve is flat at 3 V, drops steeply at the switching threshold VM, and is flat at 0 V; VIL, VIH and the noise margins are marked, and a band below names the transistor regions. A second curve shows the supply current, which is zero at both ends and peaks at VM. A small schematic beside the plot shows the P-MOSFET (PMOS) and N-MOSFET (NMOS) on or off and the logic value read at input and output. A toggle makes the PMOS 2.33 times wider than the NMOS (VM = 1.5 V) or equal in width (VM = 1.33 V).
teaches: In each steady state one transistor is off and no current flows; only while the input passes through the middle do both conduct, and the steep middle restores clean 0s and 1s.
```

<details class="more"><summary>More detail: the transfer curve, noise margins and transistor sizing</summary>

**PMOS** and **NMOS** are the usual short names for P-MOSFET and N-MOSFET. An NMOS conducts when its gate is high; a PMOS conducts when its gate is low. With the input at 0 V the output is pulled all the way to V<sub>DD</sub>, and with the input at V<sub>DD</sub> it is pulled to 0 V: the output swings the full supply (the Michigan State ECE 410 notes and TI report SCAA035B).

**The voltage transfer characteristic (VTC)** is V<sub>out</sub> against V<sub>in</sub>. The Michigan State notes give five regions:

1. V<sub>in</sub> < V<sub>tn</sub> (the NMOS threshold): NMOS off, PMOS on (triode). Output at V<sub>DD</sub>.
2. V<sub>in</sub> slightly above V<sub>tn</sub>: NMOS saturated, PMOS triode. The output starts to fall.
3. V<sub>in</sub> ≈ V<sub>out</sub>: both saturated, both conduct, and the supply current peaks. The gain is much larger than 1.
4. V<sub>in</sub> higher: NMOS triode, PMOS saturated.
5. V<sub>in</sub> > V<sub>DD</sub> − |V<sub>tp</sub>|: PMOS off, NMOS triode. Output at 0 V.

The steep middle makes the inverter a restoring element: a slightly wrong input gives a clean output, so noise does not build up along a chain of gates. In these notes V<sub>IL</sub> and V<sub>IH</sub> are the points where the slope is −1, and the **switching threshold** V<sub>M</sub> is where V<sub>out</sub> = V<sub>in</sub>.

**Noise margins** are the gaps between what an output guarantees and what an input needs: NM<sub>H</sub> = V<sub>OH</sub> − V<sub>IH</sub>, NM<sub>L</sub> = V<sub>IL</sub> − V<sub>OL</sub>. For the SN74HC00 at V<sub>CC</sub> = 4.5 V the datasheet guarantees V<sub>IH</sub> ≥ 3.15 V, V<sub>IL</sub> ≤ 1.35 V, V<sub>OH</sub> ≥ 4.4 V and V<sub>OL</sub> ≤ 0.1 V (at 20 µA), so NM<sub>H</sub> = 4.4 − 3.15 = **1.25 V** and NM<sub>L</sub> = 1.35 − 0.1 = **1.25 V**. These are worst-case values; a real part has more. Margins shrink as the supply voltage drops. An input left in the forbidden zone near V<sub>M</sub> draws extra current and gives a slow, ambiguous output, which is why the datasheet says unused inputs must be tied to V<sub>CC</sub> or ground.

**Sizing.** Electrons are more mobile than holes, so an NMOS carries more current than a PMOS of the same size; the notes give the ratio as about 2 to 3, a process-dependent rule of thumb. To centre V<sub>M</sub> the PMOS is made wider by about that factor. With the notes' example (k′<sub>n</sub> = 140 µA/V², k′<sub>p</sub> = 60 µA/V², V<sub>tn</sub> = 0.7 V, V<sub>tp</sub> = −0.7 V, V<sub>DD</sub> = 3 V), W<sub>p</sub>/W<sub>n</sub> = 140/60 = 2.33 gives V<sub>M</sub> = 1.5 V. With equal widths, V<sub>M</sub> = (3 − 0.7 + 0.7 × √2.33) / (1 + √2.33) = 1.33 V.

</details>

## NAND and NOR: switches in series and in parallel

Switches in **series** (one after another) pass current only if all are on, like AND. Switches in **parallel** (side by side) pass it if any one is on, like OR. A **NAND** puts two N-MOSFETs in series to ground and two P-MOSFETs in parallel to the supply: 4 transistors. A **NOR** swaps them. Choose NAND2 or NOR2 under the drawing.

```figure
id: switch-level-gate-explorer
kind: interactive
what: A transistor-level gate chosen from NOT, NAND2, NOR2, AOI21, OAI21 and AOI22, drawn with the PMOS pull-up network between the VDD rail and the output Y and the NMOS pull-down network between Y and ground. Inputs are clicked on switches at the left or on the letter at any transistor's gate; each transistor is drawn solid when on and faded when off, and the path that connects Y to VDD or to ground lights up. A truth table with pull-up and pull-down columns sits beside it, with clickable rows. A second toggle replaces the mirrored pull-up with a broken copy of the pull-down, and a count shows how many input patterns then short the supply or leave Y floating.
teaches: For every input exactly one network connects the output to a supply rail; series transistors must all be on, parallel ones need only one, and the pull-up must be the mirror (series and parallel swapped) of the pull-down.
```

<details class="more"><summary>More detail: the mirror rule, bigger gates, and why NAND is preferred</summary>

Every static CMOS gate has a **pull-down network** of NMOS transistors between the output and ground, and a **pull-up network** of PMOS transistors between V<sub>DD</sub> and the output. The two are **duals**: where one has transistors in series, the other has them in parallel. For every input pattern exactly one network conducts. If neither did, the output would float (connect to nothing); if both did, current would flow straight from supply to ground.

**NAND2**, Y = ¬(A·B): low only when both inputs are high, so two NMOS in series; the PMOS are in parallel. **NOR2**, Y = ¬(A + B): two NMOS in parallel, two PMOS in series. In the pull-down network series means AND and parallel means OR, and the gate's output is the complement of what that network expresses.

**Complex gates.** The rule extends to any depth. An **AND-OR-INVERT (AOI)** gate computes the complement of a sum of products in one stage: AOI21 is Y = ¬(A·B + C), with A and B in series, that pair in parallel with C; the pull-up is A and B in parallel, in series with C. Six transistors, against 6 + 6 = 12 and two stages for a separate AND2 and OR2. **OR-AND-INVERT (OAI)** is the other way round: OAI21 is Y = ¬((A + B)·C).

Worked example, AOI22, Y = ¬(A·B + C·D): the pull-down is two series pairs (A-B and C-D) in parallel; the pull-up is two parallel pairs in series. 4 NMOS + 4 PMOS = 8 transistors. Check A = 1, B = 0, C = 0, D = 1: neither series pair conducts, so the pull-down is off; in the pull-up, PMOS B (input low) and PMOS C (input low) are on, one in each parallel pair, so Y = 1. The formula agrees: A·B + C·D = 0, so Y = 1.

**Why NAND beats NOR.** A stack of N transistors in series acts like one transistor with N times the channel length, so it drives about 1/N as much current (the Michigan State notes: two series NMOS give β<sub>n</sub> → ½β<sub>n</sub>). NAND puts its stack on the NMOS side, the stronger type; NOR puts it on the weaker PMOS side, so a NOR rises more slowly or needs bigger PMOS transistors. This is a design preference, not a strict rule. For the same reason wide gates get slow, and designers build wide functions from trees of 2- and 3-input gates.

**Reading a transistor-level schematic.** Find the output node. Transistors between it and the supply are the pull-up (PMOS, drawn with a bubble or an outward arrow on the gate); between it and ground, the pull-down. Read the pull-down as a condition (series = AND, parallel = OR): the output is low when it is true. Check that the pull-up is its dual; if not, the circuit is something special or has a bug.

**Other output styles.** A **pass transistor** is one MOSFET used as a switch between two signals; a single NMOS passes a low well but stops about one threshold voltage short of V<sub>DD</sub>. A **transmission gate** puts an NMOS and a PMOS in parallel, driven by opposite control signals, so it passes the full range; multiplexers and latches use it. A **tri-state** output can also turn both its pull-up and pull-down off, a third state called high-impedance (Hi-Z), so several drivers can share one wire (a **bus**) as long as only one drives at a time. Two ordinary outputs driving one wire to opposite levels make a large current flow through both; the SN74HC00 datasheet says such outputs "should never be connected directly together". An **open-drain** output has only the pull-down, and a resistor pulls the shared line high: the line is high only if every output releases it, a wired AND. I²C uses this.

</details>

## NAND can build anything

One CMOS stage can only invert: a rising input turns on an N-MOSFET, which can only pull the output down. So **AND** is a NAND followed by a NOT: 4 + 2 = 6 transistors. Yet NAND alone can build any logic function. Build AND, OR and XOR from NANDs.

```figure
id: nand-only-builder
kind: interactive
what: A breadboard of four NAND gates (g1 to g4). Signal lines run across the top: inputs A and B (clickable switches) and the output line of each gate. Each gate input is a wire whose top end, an orange dot, is dragged onto A, B or an earlier gate's line; the output Y's wire is dragged onto one of the gate lines. Unused gates fade. A truth table compares Y with a chosen target (NOT A, A AND B, A OR B, A XOR B) row by row with ticks and crosses, and read-outs count the rows right and the NAND gates and transistors used. Buttons show a working recipe or start again from a single NAND.
teaches: AND is a NAND followed by an inverter, OR and XOR follow from three and four NANDs, and so NAND alone can build any logic function.
```

<details class="more"><summary>More detail: the recipes, NOR, and standard cells</summary>

- NOT a = NAND(a, a)
- AND(a, b) = NOT(NAND(a, b)) = NAND(NAND(a, b), NAND(a, b))
- OR(a, b) = NAND(NOT a, NOT b), by De Morgan's law (next chapter)
- XOR(a, b) = NAND(NAND(a, m), NAND(b, m)) where m = NAND(a, b)

The figure's model checks each recipe against its truth table. NOR is universal too. In practice a library builds AND as a NAND plus an inverter (6 transistors) and has its own XOR cell, cheaper than chaining four NANDs (16 transistors, three gate delays on the longest path). Universality still matters: a chip library needs few kinds of gate, and a synthesis tool can map any logic onto them.

In an **ASIC** (application-specific integrated circuit) gates are not drawn one by one. A **standard cell** is a ready-made layout of one gate (an inverter, a NAND2, an AOI21, a flip-flop) of a fixed height, so rows of cells line up and share power rails. A library offers each function in several drive strengths. The chapters on synthesis and physical design cover this.

</details>

## Holding is free, switching costs C·V²

A gate's output drives a **load capacitance**: the wires and gate inputs it connects to. While the output holds, no path joins supply to ground, so almost no power is used. Each charge and discharge of the load costs about **C·V²** of energy, all turned into heat. Click the input; drag the supply.

```figure
id: gate-switching-energy
kind: interactive
what: A CMOS inverter (P-MOSFET to VDD, N-MOSFET to ground) driving a 1 fF load capacitor, with a clickable input switch and a draggable supply knob (0.4 to 1.2 V). Moving dashes show the charging current from VDD through the P-MOSFET into the capacitor when the output rises, and the discharge through the N-MOSFET when it falls; while it holds, the drawing says no current flows. A panel counts the energy taken from the supply, the heat in each transistor and the energy stored on C. Read-outs give C·V² (0.64 fJ at 0.8 V) and the power of a billion such gates at activity 0.1 and 2 GHz (128 W at 0.8 V).
teaches: Holding a value costs almost nothing, each charge-and-discharge cycle costs C·V² whatever the speed, and the cost falls with the square of the supply voltage.
```

<details class="more"><summary>More detail: dynamic power, the other two kinds of power, and why CMOS won</summary>

**Dynamic (switching) power.** Charging C from 0 to V<sub>DD</sub> takes a charge Q = C·V<sub>DD</sub> from the supply, an energy of C·V<sub>DD</sub>². Half is stored on the capacitor and half is lost as heat in the pull-up; when the output falls, the stored half is lost in the pull-down. Each full cycle costs C·V<sub>DD</sub>², however fast the transistors are. If the output makes a full cycle on a fraction α of clock cycles (the **activity factor**), the average power is **P = α · C · V<sub>DD</sub>² · f**, with f the clock frequency (SCAA035B and the Michigan State notes).

With invented round numbers (C = 1 fF, V<sub>DD</sub> = 0.8 V, f = 2 GHz, α = 0.1): 0.1 × 10<sup>−15</sup> × 0.64 × 2 × 10<sup>9</sup> = 0.128 µW per gate, and 128 W for a billion gates. This is not a real chip, but it shows why the capacitance switched, not just the transistor count, sets the power, and why designers stop clocks to idle blocks. Lowering the supply from 0.8 V to 0.64 V multiplies the energy by (0.64/0.8)² = 0.64, but also slows the gates.

From a datasheet: the SN74HC00 lists a power-dissipation capacitance C<sub>pd</sub> of 20 pF per gate. One gate at 4.5 V toggling at 1 MHz into 50 pF uses (20 + 50) pF × 4.5² × 10<sup>6</sup> Hz = **1.42 mW**, by the report's P<sub>D</sub> = (C<sub>pd</sub> + C<sub>L</sub>) · V<sub>CC</sub>² · f.

**Short-circuit power.** During an input transition both transistors conduct for a moment. Slow input edges make this worse, so the SN74HC00 limits input rise and fall times (500 ns at 4.5 V).

**Leakage (static) power.** A small current flows even when nothing switches. The 1997 report says most CMOS datasheets then gave a maximum supply current of 10 to 40 µA. In modern processes the transistors are never fully off, and leakage is a large part of the total.

**Why CMOS won.** In **TTL** (transistor-transistor logic), bipolar gates draw a standing current in at least one state, so they use power even when nothing changes. The 1963 work of Frank Wanlass and Chih-Tang Sah at Fairchild paired p- and n-channel MOS transistors that, as the Computer History Museum puts it, "drew close to zero power in standby mode". As chips grew to millions of gates, power per gate set the limit, and CMOS replaced the older families for large chips in the 1980s. The 74HC datasheet still advertises "Significant power reduction compared to LSTTL".

</details>

## Delay: charging the load through a resistor

A switched-on transistor acts roughly like a resistor R, so the output charges its load like an RC circuit. The **propagation delay**, from the input change to the output crossing halfway, is about 0.69 × R × C. Each extra gate input it drives (its **fan-out**) adds capacitance and delay.

```figure
id: gate-delay-fanout
kind: interactive
what: A driving inverter (on-resistance 5 kΩ) wired to between 1 and 8 gate inputs, each adding 20 fF; a draggable fan-out knob sets how many. Beside it, the driver's output voltage against time (0 to 1000 ps) after its input rises at t = 0, falling exponentially, with a dashed line at half of VDD and an orange marker at the delay (69 ps for one load, 277 ps for four), and a faint curve for one load to compare. Read-outs give the load capacitance, τ = R × C and the delay 0.69 τ.
teaches: A gate's delay is set by how fast it can charge or discharge what it drives, so every extra input and every longer wire makes it slower.
```

<details class="more"><summary>More detail: rise time, real numbers, and the trade-offs</summary>

The Michigan State notes model the switching transistor as a resistor R charging the output capacitance C<sub>out</sub> (the gate's own drain capacitance plus the load), with time constant τ = R·C<sub>out</sub>. **Rise and fall time** (10 % to 90 %) is 2.2τ; the 50 % **propagation delay** is ln 2 × τ = 0.69τ for an ideal step input. With round numbers, not a real process, R = 5 kΩ and C<sub>out</sub> = 20 fF give τ = 100 ps, a fall time of 220 ps and a delay of 69 ps; four times the load gives 277 ps.

Trade-offs from the same model: transistors in series raise R, so NAND and NOR are slower than an inverter of the same sizes. Wider transistors lower R but load the previous stage more. Lowering V<sub>DD</sub> raises R, so a lower supply slows the gate. Real timing tools use measured, table-based delay models; the RC model is a first estimate.

On a datasheet: the SN74HC00 lists t<sub>pd</sub> as 9 ns typical and 18 ns maximum at 25 °C and V<sub>CC</sub> = 4.5 V, and an input capacitance C<sub>i</sub> of 3 pF typical. A general-purpose part like this is far slower than the gates inside a modern chip, but the physics is the same.

</details>

## Common mistakes

- **Thinking a gate uses no power.** Holding costs almost nothing, but every charge and discharge of the load costs C·V², and billions of gates switching add up.
- **Expecting AND in one stage.** One CMOS stage inverts. AND is a NAND plus a NOT: 6 transistors, two stages.
- **Swapping series and parallel.** In a NAND the N-MOSFETs are in series and the P-MOSFETs in parallel; a NOR is the other way round.
- **Leaving an input unconnected.** It drifts to a voltage that is neither 0 nor 1. Tie unused inputs to the supply or to ground.
- **Ignoring fan-out.** Each extra gate input adds capacitance, so the driving gate gets slower.

## Check yourself

<details><summary>1. In a CMOS inverter the input is 1. Which transistor is on, what is the output, and why does no current flow from the supply to ground once it settles?</summary>

The N-MOSFET is on and pulls the output to ground, so the output is 0. The P-MOSFET is off. With one of the two switches always open in a steady state, there is no path from supply to ground.
</details>

<details><summary>2. A two-input NAND has A = 1 and B = 0. Which of its four transistors are on, and what is the output?</summary>

The N-MOSFET for A is on and the one for B is off; they are in series, so the path to ground is broken. The P-MOSFET for B is on (its input is low) and the one for A is off; they are in parallel, so one is enough to connect the output to the supply. The output is 1, as the NAND truth table says.
</details>

<details><summary>3. Which gate gives 1 only when both inputs are 0? Which gives 1 only when the inputs differ?</summary>

NOR gives 1 only for A = B = 0. XOR gives 1 for 01 and 10, when the inputs differ.
</details>

<details><summary>4. How many transistors does a CMOS AND gate use, and why not 4 like a NAND?</summary>

Six. One CMOS stage can only invert, because a rising input turns on an N-MOSFET that can only pull the output down. So AND is a NAND (4 transistors) followed by an inverter (2).
</details>

<details><summary>5. A gate's output drives 2 fF at a supply of 0.8 V. How much energy does one charge-and-discharge cycle cost? What if the supply is raised to 1.2 V?</summary>

C·V² = 2 × 10<sup>−15</sup> × 0.8² = 1.28 × 10<sup>−15</sup> J, 1.28 fJ. At 1.2 V: 2 × 10<sup>−15</sup> × 1.44 = 2.88 fJ, (1.2/0.8)² = 2.25 times more.
</details>

<details><summary>6. A gate with an on-resistance of 5 kΩ drives three gate inputs of 20 fF each. Estimate its delay.</summary>

C = 3 × 20 fF = 60 fF. τ = R × C = 5000 × 60 × 10<sup>−15</sup> = 300 ps. Delay ≈ 0.69 × 300 = 207 ps.
</details>

<details><summary>Challenge (uses More detail): 7. A gate with C<sub>out</sub> = 30 fF makes a full rise and fall every clock cycle at 1 GHz with V<sub>DD</sub> = 0.9 V. What is its dynamic power, and what happens at 0.72 V?</summary>

P = α·C·V²·f with α = 1: 30 × 10<sup>−15</sup> × 0.81 × 10<sup>9</sup> = 24.3 µW. At 0.72 V: 30 × 10<sup>−15</sup> × 0.5184 × 10<sup>9</sup> = 15.6 µW, a ratio of (0.72/0.9)² = 0.64. The gates also get slower at the lower voltage, so 1 GHz may no longer be reachable.
</details>

<details><summary>Challenge (uses More detail): 8. Design the pull-down and pull-up networks of Y = ¬(A + B·C) and count the transistors.</summary>

Pull-down: NMOS A in parallel with the series pair B, C. Pull-up (the dual): PMOS A in series with the parallel pair B, C. 3 NMOS + 3 PMOS = 6 transistors. Check A = 0, B = 1, C = 0: the pull-down is off; in the pull-up PMOS A and PMOS C are on, so Y = 1, and ¬(0 + 0) = 1.
</details>

<details><summary>Challenge (uses More detail): 9. A 74HC gate at 4.5 V guarantees V<sub>OL</sub> ≤ 0.1 V, and the next gate reads a low up to V<sub>IL</sub> = 1.35 V. Is a 1.0 V noise spike on a low signal safe? A 1.5 V spike?</summary>

NM<sub>L</sub> = 1.35 − 0.1 = 1.25 V. With 1.0 V of noise the input reaches at most 1.1 V, below 1.35 V: safe. With 1.5 V it can reach 1.6 V, above V<sub>IL</sub>, so it is no longer guaranteed to read as low.
</details>

<details><summary>Challenge (uses More detail): 10. Three open-drain outputs share a line with a pull-up resistor. Two pull low and one has let go. What is the line, and what would happen with ordinary outputs?</summary>

Low: any output pulling low wins, and the line is high only when all let go (a wired AND). With ordinary push-pull outputs, one driving high against two driving low lets a large current flow from V<sub>DD</sub> through its PMOS and their NMOS; the line sits somewhere in between and the parts can be damaged.
</details>

## Go deeper

**Try it.** Tie both inputs of one 74HC00 gate to a potentiometer and find its switching threshold with a multimeter or oscilloscope. Then wire NAND-only NOT, AND and OR and check them against the truth tables. A free simulator such as Logisim Evolution or Digital (by H. Neemann) works too.

**Read.** *CMOS VLSI Design* by Neil Weste and David Harris, for sizing and power; *Digital Integrated Circuits* by Rabaey, Chandrakasan and Nikolić, for the inverter, delay and power.

**Next chapter:** Boolean algebra, which turns these gates into algebra you can simplify.
