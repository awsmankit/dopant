---
title: Logic gates built from transistors (CMOS)
summary: How a pair of complementary transistors becomes an inverter, how NAND, NOR and complex gates follow from it, and what sets a gate's delay and power.
level: foundation
minutes: 45
prerequisites: [transistors-bjt-mosfet]
reviewed: 2026-11-27
sources:
  - CMOS Inverter DC Analysis, ECE 410 lecture notes 7.1 to 7.32 (A. Mason, Michigan State University) | https://www.egr.msu.edu/classes/ece410/mason/files/Ch7.pdf
  - SN74HC00 quadruple 2-input NAND gate datasheet, SCLS181H (Texas Instruments, 2021) | https://www.ti.com/lit/ds/symlink/sn74hc00.pdf
  - CMOS Power Consumption and Cpd Calculation, application report SCAA035B (Texas Instruments, 1997) | https://www.ti.com/lit/an/scaa035b/scaa035b.pdf
  - CMOS (overview, history, and why it displaced NMOS and TTL; Wikipedia) | https://en.wikipedia.org/wiki/CMOS
  - 1963, Complementary MOS circuit configuration is invented (Computer History Museum) | https://www.computerhistory.org/siliconengine/complementary-mos-circuit-configuration-is-invented/
---

## Why this matters

Every processor, GPU and AI accelerator is, at the bottom, a very large number of the circuits in this chapter. A logic gate is a few transistors wired as a pull-up network and a pull-down network, and a chip is billions of them connected by wire. When a chip designer talks about timing, power or area, the unit of account is the gate: how many, how slow, how much capacitance each one charges and discharges.

Two results from this chapter come back in nearly every later one. First, a gate's delay is set by how fast it can charge or discharge the capacitance of whatever it drives, which is why wire length and fan-out matter. Second, a CMOS gate burns almost no power while it holds a value and burns power whenever an output changes, in proportion to capacitance × voltage² × switching rate. That relationship is the reason lowering the supply voltage is the strongest lever on the power of an AI chip, and the reason "how often does this wire toggle" is a question hardware engineers ask about every multiplier.

The chapter also gives you the first two reading skills of the digital part of the course: reading a transistor-level gate schematic, and reading a gate-level logic diagram.

## What you will be able to do

- Explain how a digital signal tolerates noise, and compute noise margins from a datasheet.
- Say how a CMOS inverter works in each region of its voltage transfer curve, and why it draws almost no current while holding a value.
- Draw the transistor circuit of any NAND, NOR, AOI or OAI gate by building the pull-down network and taking its dual.
- Explain why single-stage CMOS gates are inverting, and why NAND is preferred over NOR.
- Estimate a gate's delay with an RC model and its power with α·C·V²·f.
- Build AND, OR, NOT and XOR from NAND gates alone.
- Choose between a push-pull, tri-state and open-drain output, and say what goes wrong when you mix them up.

## Core ideas

### The digital abstraction: two voltage ranges, one forbidden zone

A digital signal is a voltage that is interpreted as one of two values. Every gate input has two thresholds. An input below **V<sub>IL</sub>** (the highest voltage guaranteed to be read as low) is a logic 0. An input above **V<sub>IH</sub>** (the lowest voltage guaranteed to be read as high) is a logic 1. Between them the gate's behaviour is not specified.

The gate's own output is held to a tighter range than its inputs accept. **V<sub>OL</sub>** is the highest voltage a low output can have, and **V<sub>OH</sub>** is the lowest voltage a high output can have. The gaps between the output range and the input range are the **noise margins**:

- High noise margin: NM<sub>H</sub> = V<sub>OH</sub> − V<sub>IH</sub>
- Low noise margin: NM<sub>L</sub> = V<sub>IL</sub> − V<sub>OL</sub>

A noise margin is the amount of unwanted voltage that can be added to a signal on the wire between two gates before the receiver misreads it. Take the SN74HC00 datasheet (Texas Instruments, 2021), supply V<sub>CC</sub> = 4.5 V. The guaranteed levels are V<sub>IH</sub> ≥ 3.15 V, V<sub>IL</sub> ≤ 1.35 V, V<sub>OH</sub> ≥ 4.4 V and V<sub>OL</sub> ≤ 0.1 V (both at 20 µA of output current):

- NM<sub>H</sub> = 4.4 − 3.15 = **1.25 V**
- NM<sub>L</sub> = 1.35 − 0.1 = **1.25 V**

These are worst-case guaranteed values, so they are conservative: a real part has more margin.

This is why digital is robust. Each gate regenerates the signal: whatever slightly degraded level arrives, the output is driven to a clean level close to a supply rail. Noise and small errors do not accumulate along a chain of gates, as they do in an analog circuit, as long as each stage's noise stays inside the margins. It is also why a digital design can be described by Boolean algebra (next chapter) and not by differential equations.

Two cautions. Margins shrink as supply voltage drops, which is one cost of the low voltages modern chips use. And a voltage in the forbidden zone is not "undefined" in a harmless way: a gate whose input sits near its switching threshold draws extra current and may produce a slow, ambiguous output. Inputs must always be driven to a defined level. The SN74HC00 datasheet says it directly: unused inputs must be tied to V<sub>CC</sub> or ground.

### The CMOS inverter

CMOS stands for complementary metal-oxide-semiconductor. "Complementary" means every gate uses both kinds of MOSFET: p-channel transistors (PMOS) connecting the output up to the supply V<sub>DD</sub>, and n-channel transistors (NMOS) connecting the output down to ground. You met the two transistor types in the previous chapter. The rule is simple: an NMOS conducts when its gate is high, and a PMOS conducts when its gate is low.

The **inverter** has one of each. Both gates are tied to the input, and both drains are tied to the output.

- Input low (0 V): the NMOS is off and the PMOS is on. The PMOS pulls the output up to V<sub>DD</sub>. So V<sub>OH</sub> = V<sub>DD</sub>.
- Input high (V<sub>DD</sub>): the PMOS is off and the NMOS is on. The NMOS pulls the output down to ground. So V<sub>OL</sub> = 0 V.

In both steady states one transistor is off, so there is no path from V<sub>DD</sub> to ground and no steady current flows (apart from small leakage, covered below). The output swings the full supply: from 0 V to V<sub>DD</sub>. Both facts are in the university notes cited above and in the Texas Instruments application report SCAA035B.

```figure
id: cmos-inverter-schematic
kind: schematic
what: A CMOS inverter drawn in the standard way. A PMOS transistor (gate drawn with an inversion bubble, source at top) between the VDD rail and the output node, an NMOS transistor between the output node and the ground symbol, both gates joined to the input "A", output labelled "Y" with a small capacitor CL to ground. Two small copies below show the two states, with the off transistor greyed out and the on transistor highlighted.
teaches: Which transistor conducts for each input, and why there is never a DC path from supply to ground.
```

#### The voltage transfer curve

The **voltage transfer characteristic (VTC)** is a plot of V<sub>out</sub> as a function of V<sub>in</sub>, with V<sub>in</sub> swept from 0 to V<sub>DD</sub>. Following the Michigan State notes (ECE 410, A. Mason), it has five regions:

1. V<sub>in</sub> < V<sub>tn</sub> (the NMOS threshold): NMOS off (cutoff), PMOS on (triode). Output at V<sub>DD</sub>.
2. V<sub>in</sub> slightly above V<sub>tn</sub>: NMOS on in saturation, PMOS in triode. The output starts to fall.
3. V<sub>in</sub> ≈ V<sub>out</sub>, near the middle: both transistors are in saturation, both conduct, and the supply current is at its maximum. The output moves very fast with the input here, with a gain much larger than 1.
4. V<sub>in</sub> higher: NMOS in triode, PMOS in saturation.
5. V<sub>in</sub> > V<sub>DD</sub> − |V<sub>tp</sub>|: PMOS off, NMOS in triode. Output at 0 V.

The steep middle section is what makes the inverter a good restoring element: a small input change near the threshold produces a large output change, so inputs are pushed away from the middle toward the rails. In these notes, V<sub>IL</sub> and V<sub>IH</sub> are defined as the two points on the VTC where the slope is −1. The **switching threshold** V<sub>M</sub> is the point where V<sub>out</sub> = V<sub>in</sub>. For a symmetric inverter it sits at V<sub>DD</sub>/2.

Because electrons are more mobile than holes, an NMOS conducts more current than a PMOS of the same size. The notes give the mobility ratio as about 2 to 3. To centre V<sub>M</sub> a designer makes the PMOS wider than the NMOS by about that factor. This is a rule of thumb that depends on the process, not a law. As a check, the notes' example (k′<sub>n</sub> = 140 µA/V², k′<sub>p</sub> = 60 µA/V², V<sub>tn</sub> = 0.7 V, V<sub>tp</sub> = −0.7 V, V<sub>DD</sub> = 3 V) needs W<sub>p</sub>/W<sub>n</sub> = 140/60 = 2.33 for V<sub>M</sub> = 1.5 V. With equal widths, V<sub>M</sub> = (3 − 0.7 + 0.7 × √2.33) / (1 + √2.33) = 1.33 V, a little low.

```figure
id: inverter-vtc
kind: plot
what: Vout (y axis, 0 to VDD) against Vin (x axis, 0 to VDD) for a symmetric CMOS inverter. The curve sits flat at VDD, drops steeply through the middle where it crosses the dashed Vout = Vin line at VM = VDD/2, then flattens at 0. Mark VIL and VIH where the slope is -1, VOH and VOL at the rails, and shade the noise margins NMH and NML. Below the x axis, a band showing the region labels (NMOS off, NMOS saturated, both saturated, PMOS saturated, PMOS off). A second thin curve beneath shows supply current rising to a single peak at VM.
teaches: How the inverter regenerates a signal, where the logic thresholds come from, and that current flows only while the input is in the middle region.
```

### NAND and NOR: series and parallel

Every static CMOS gate has two networks. The **pull-down network (PDN)** is made of NMOS transistors between the output and ground. The **pull-up network (PUN)** is made of PMOS transistors between V<sub>DD</sub> and the output. The design rule is that the two networks are **duals**: where one has transistors in series, the other has them in parallel. For every input combination exactly one network must conduct. If neither did, the output would float. If both did, current would flow from supply to ground.

**NAND2**, Y = ¬(A·B): the output must be low only when both inputs are high. So the PDN is two NMOS in **series**, because both must be on. The PUN is two PMOS in **parallel**, because either being on (input low) should pull the output up. Four transistors.

**NOR2**, Y = ¬(A + B): the output is low when either input is high. The PDN is two NMOS in **parallel**, and the PUN is two PMOS in **series**. Four transistors.

A simple rule to remember: in the PDN, series means AND and parallel means OR, and the gate's output is the complement of what the PDN expresses. The PUN works the same way with active-low inputs.

```figure
id: nand2-nor2-schematic
kind: schematic
what: Two transistor-level schematics side by side. NAND2: two PMOS in parallel from VDD to Y, two NMOS in series from Y to ground, inputs A and B each driving one PMOS and one NMOS gate. NOR2: two PMOS in series from VDD to Y, two NMOS in parallel from Y to ground. Under each, its 4-row truth table, with the conducting transistors highlighted for the row 1,1 in NAND and the row 0,0 in NOR.
teaches: How series and parallel connections in the pull-down network become the dual in the pull-up network, and which transistors conduct in the corner cases.
```

I checked these structures by exhaustive simulation: a short script that models each transistor as a switch, builds the dual PUN automatically from a given PDN, and confirms for all input combinations that exactly one network conducts and that the output equals the intended function. It passes for the inverter, NAND2, NOR2, NAND3, AOI21, OAI21 and AOI22.

### Why single-stage gates are inverting, and why NAND beats NOR

An NMOS conducts when its input rises, and that can only pull the output down. A PMOS conducts when its input falls, and that can only pull the output up. Raising any input therefore can never make the output rise. A single-stage CMOS gate can only implement a function that goes down when an input goes up: NOT, NAND, NOR and their relatives. A non-inverting function such as AND needs two stages (NAND followed by an inverter), which is 4 + 2 = 6 transistors where NAND is 4.

Between NAND and NOR, NAND is the preferred workhorse. A series stack of N transistors acts like one transistor with N times the channel length, so its effective drive strength falls to 1/N (the MSU notes show this: two series NMOS give β<sub>n</sub> → ½β<sub>n</sub>). NAND puts the series stack in the NMOS side, which is the stronger transistor type. NOR puts it in the PMOS side, the weaker type, so a NOR rises more slowly and needs larger PMOS transistors to compensate. This is a general design preference and not a strict rule; library designers size every cell to balance rise and fall.

For the same reason, wide gates get slow quickly. A 4-input NAND has four NMOS in series; adding inputs adds resistance in the discharge path, and designers prefer building wide functions from trees of 2- and 3-input gates.

### Complex gates: AOI and OAI

The series/parallel rule extends to any depth. An **AND-OR-INVERT (AOI)** gate implements the complement of a sum of products in a single stage. AOI21 computes Y = ¬(A·B + C): its PDN is A in series with B, and that pair in parallel with C. The dual PUN is A in parallel with B, and that pair in series with C. Six transistors in all. An **OR-AND-INVERT (OAI)** gate is the other way round: OAI21 is Y = ¬((A + B)·C).

Building the same function from separate gates costs more: AB + C from an AND2 and an OR2 is 6 + 6 = 12 transistors and two stages of delay, against the 6 transistors and one stage of AOI21 (plus an inverter, 8 in total, if you need the non-inverted output). Chip libraries therefore contain many AOI and OAI gates, and synthesis tools (a later chapter) pick them automatically.

```figure
id: aoi21-networks
kind: schematic
what: A transistor-level AOI21 (Y = not (A AND B OR C)). The PDN: NMOS A and NMOS B in series, in parallel with NMOS C. The PUN: PMOS A and PMOS B in parallel, in series with PMOS C. Next to it, the same circuit as a "switch network" sketch showing the PDN conduction path highlighted for inputs 1,1,0 and the PUN path highlighted for inputs 0,0,0, and the gate-level symbol for AOI21.
teaches: How to derive the pull-up network from the pull-down network by swapping series and parallel, and how to read the function from either network.
```

### Pass transistors, transmission gates, tri-state and open-drain outputs

Not every useful circuit is a pull-up/pull-down pair.

A **pass transistor** is a single MOSFET used as a switch between two signal nodes, with its gate as the control. It uses fewer transistors, but a single NMOS passes a low well and a high poorly. It cannot pull its output all the way up to V<sub>DD</sub>: with its gate at V<sub>DD</sub>, the output stops about one threshold voltage lower, a loss called threshold drop. The MSU notes show the consequence for speed: the rise through an NMOS pass transistor is much slower than its fall.

A **transmission gate** puts an NMOS and a PMOS in parallel, with opposite-polarity gate signals. The NMOS handles the low voltages and the PMOS the high ones, so the pair passes the full range. It has no connection to either rail; the signal on the input must supply the current. It appears in multiplexers and in latches, which the later chapters cover.

A **tri-state output** has three states: 0, 1 and **high-impedance (Hi-Z)**, in which the driver disconnects from the line. An enable input turns both the pull-up and the pull-down off. Tri-state outputs let many drivers share a wire, a **bus**, provided only one drives it at a time. If two push-pull outputs drive a shared wire to opposite levels, a large current flows from the supply through both output stages, and the line level is undefined. The SN74HC00 datasheet warns that push-pull outputs that could be in opposite states "should never be connected directly together".

An **open-drain** output has only the pull-down transistor. It can pull the line low or release it. An external pull-up resistor pulls the line high when nobody is pulling low. Several open-drain outputs can share a line safely: the line is high only if all release it, so it computes a wired AND. The I²C bus (see "How chips talk: UART, I²C and SPI") uses this arrangement, and it also makes level shifting easy, because the pull-up can go to a different supply from the chip's own.

### Delay: charging a capacitor through a resistor

The inputs of the gates a gate drives, plus the wire to them, form a load capacitance C<sub>L</sub>. **Fan-out** is the number of gate inputs the output drives. Each input is a MOSFET gate, which draws no DC current but has to be charged. The datasheet gives C<sub>i</sub> (input capacitance) of 3 pF typical for the SN74HC00.

The MSU notes model the switching transistor as a resistor R charging or discharging the total output capacitance C<sub>out</sub> (the gate's own drain capacitance plus the load). The output follows an exponential with time constant τ = R·C<sub>out</sub>:

- **Rise and fall time** t<sub>r</sub>, t<sub>f</sub>: the time to go between 10 % and 90 % of V<sub>DD</sub>, which is 2.2τ.
- **Propagation delay** t<sub>p</sub>: the time from the input crossing 50 % to the output crossing 50 %, which is ln(2)·τ = 0.69τ for an ideal step input.

Take round numbers chosen for the arithmetic, not a real process: a pull-down resistance of 5 kΩ and C<sub>out</sub> = 20 fF. Then τ = 5000 × 20×10<sup>−15</sup> = 100 ps, the fall time is 2.2 × 100 = 220 ps, and the 50 % delay is 69 ps. If the gate drives four times the load, the delay becomes 277 ps. Delay is proportional to load capacitance, and inversely related to drive strength (a wider transistor has a smaller R but a larger drain capacitance).

The same model gives the design trade-offs. Stacking transistors in series raises R (NAND and NOR are slower than an inverter of the same transistor sizes). Wider transistors lower R, but increase both the gate's own area and the load it presents to the previous stage. And lowering V<sub>DD</sub> lowers (V<sub>DD</sub> − V<sub>t</sub>), which raises R, so a lower supply slows the gate.

A datasheet delay is the same quantity measured on a real part: the SN74HC00 lists t<sub>pd</sub> as 9 ns typical and 18 ns maximum at 25 °C, V<sub>CC</sub> = 4.5 V. A general-purpose logic part like this one is far slower than the gates inside a modern chip, where delays are tens of picoseconds, but the physics is the same.

### Power: dynamic, short-circuit and leakage

CMOS power has three components (SCAA035B and the MSU notes):

- **Dynamic (switching) power:** the energy used to charge and discharge capacitance. Charging C<sub>out</sub> from 0 to V<sub>DD</sub> takes a charge Q = C·V<sub>DD</sub> from the supply, which is an energy of C·V<sub>DD</sub>². Half is stored in the capacitor, and half is lost as heat in the pull-up transistors. When the output falls, the stored half is lost as heat in the pull-down transistors. So each full cycle (one rise and one fall) costs C·V<sub>DD</sub>², independent of how fast the transistors are. If the output completes a rise-fall cycle on a fraction α of clock cycles (the **activity factor**), the average power is

  **P<sub>dyn</sub> = α · C · V<sub>DD</sub>² · f**

  with f the clock frequency. The notes write the same thing with an activity coefficient *a* for multi-input gates.
- **Short-circuit (through) power:** during an input transition both transistors conduct for a moment, and current flows straight from supply to ground. It grows with slow input edges, which is why the datasheet requires fast input transitions (the SN74HC00 limits input rise and fall time to 500 ns at 4.5 V and warns that slow transitions cause extra power consumption).
- **Leakage (static) power:** a small current flows even when nothing switches. The application report attributes it to reverse-biased junctions and notes that most CMOS data sheets of its time (1997) specified a maximum I<sub>CC</sub> in the 10 to 40 µA range. In modern deep-submicron processes, leakage through the transistors themselves, which are never fully off, is a major part of the total, and designers manage it with transistor choices and power gating.

Worked numbers from the datasheet: the SN74HC00 lists a power-dissipation capacitance C<sub>pd</sub> of 20 pF per gate. One gate at V<sub>CC</sub> = 4.5 V toggling at 1 MHz into a 50 pF load dissipates (20 pF + 50 pF) × 4.5² × 10<sup>6</sup> Hz = 70×10<sup>−12</sup> × 20.25 × 10<sup>6</sup> = **1.42 mW**, following the report's equation P<sub>D</sub> = (C<sub>pd</sub> + C<sub>L</sub>) · V<sub>CC</sub>² · f. Because of the squared term, lowering the supply from 0.8 V to 0.64 V multiplies dynamic power by (0.64/0.8)² = 0.64 and also slows the gates. Frequency and voltage have to be chosen together, which returns in the chapters on power and efficiency.

For scale, with invented round numbers (C = 1 fF per gate, V<sub>DD</sub> = 0.8 V, f = 2 GHz, α = 0.1): per gate, 0.1 × 10<sup>−15</sup> × 0.64 × 2×10<sup>9</sup> = 0.128 µW. A billion such gates would dissipate 128 W. This is not any real chip, but it shows why total capacitance switched, not just transistor count, sets the power budget, and why clock gating and low-activity design matter.

### Universality: everything from NAND

NAND is **universal**: any Boolean function can be built from NAND gates alone. NOR is universal too. The constructions are short:

- NOT a = NAND(a, a)
- AND(a, b) = NOT(NAND(a, b)) = NAND(NAND(a, b), NAND(a, b))
- OR(a, b) = NAND(NOT a, NOT b), by De Morgan's law (next chapter)
- XOR(a, b) = NAND(NAND(a, m), NAND(b, m)) where m = NAND(a, b)

The XOR takes four NAND gates. I checked all four constructions against the truth tables with a script. In practice a library cell for AND or XOR is built more cheaply than by chaining NANDs, but the universality result matters: a chip library needs very few kinds of gate, and a synthesis tool can map any logic onto it.

### Standard cells

In an ASIC (application-specific integrated circuit), a gate is not drawn from scratch. A **standard cell** is a pre-designed layout of one gate (an inverter, a NAND2, an AOI21, a flip-flop), made to a fixed height so that rows of cells line up and share power rails. A library has each function in several drive strengths (wider transistors drive more load). Synthesis picks cells, and placement and routing arrange them. The chapters "Synthesis, standard cells and reading a netlist" and "Physical design" cover this. What carries over from this chapter is that each cell has a delay that depends on its load, and a switching energy that depends on its capacitance.

### Logic families: why CMOS won

Early integrated logic used bipolar transistors. In **TTL** (transistor-transistor logic), gates use bipolar transistors that conduct a standing current in at least one logic state, so power is dissipated even when nothing changes. CMOS gates conduct essentially only during switching. The 1963 paper by Frank Wanlass and Chih-Tang Sah at Fairchild showed MOS logic pairing p-channel and n-channel transistors that "drew close to zero power in standby mode" (as the Computer History Museum summarises it). RCA commercialised the idea. As chips grew to hold millions of gates, the power per gate was what set the limit, and CMOS replaced the older technologies for large-scale integration in the 1980s.

The 74HC family on your bench is CMOS. Its datasheet lists "Significant power reduction compared to LSTTL" and "supports fanout up to 10 LSTTL loads", showing that CMOS parts were designed to coexist with TTL parts for years. Today almost all digital chips, including every AI accelerator, are built in CMOS processes.

## Worked example: derive a gate and read its function

**Part 1: derive a gate.** You need Y = ¬(A·B + C·D), an AOI22.

1. The PDN conducts when the output should be low, which is when A·B + C·D is true. A·B is two NMOS in series, C·D is two NMOS in series, and the "+" puts the two pairs in parallel.
2. The PUN is the dual: swap series and parallel. A and B in parallel, C and D in parallel, and the two pairs in series.
3. Count: 4 NMOS + 4 PMOS = **8 transistors**.
4. Check one case. A = B = 1, C = D = 0: the first PDN branch conducts, so Y = 0. The PUN needs a path through (A or B on) and (C or D on); A and B are high so their PMOS are off, so there is no path. ✓. Now A = 1, B = 0, C = 0, D = 1: neither PDN branch has both transistors on, so the PDN is off. The PUN has A-or-B (B is low, so PMOS B is on) in series with C-or-D (C is low, so PMOS C is on), so it conducts and Y = 1. ✓ Check against the formula: A·B + C·D = 0 + 0 = 0, so Y = 1. ✓

My exhaustive script confirmed this for all 16 input combinations: Y is 0 exactly when AB = 1 or CD = 1.

**Part 2: load and delay.** The AOI22 output drives two NAND2 inputs, and the metal wire adds its own capacitance. If C<sub>out</sub> doubles because of the wire, the 50 % propagation delay doubles (t<sub>p</sub> = 0.69·R·C<sub>out</sub>) when R is unchanged. A designer's two remedies are to shorten the wire or to widen the transistors.

## How to read transistor-level gate schematics and logic diagrams

**Transistor-level schematics.** Read from the output node outward.

1. Find the output node. Look up from it: the transistors between it and the supply rail are the PUN. Look down: the transistors between it and ground are the PDN. PMOS symbols have a bubble (or an arrow pointing in) on the gate and sit toward V<sub>DD</sub>; NMOS sit toward ground.
2. Read the PDN as a conduction condition. Transistors in series are AND. Transistors in parallel are OR. The output is low when that expression is true, so the gate function is its complement.
3. Check the PUN is the dual of the PDN. If it is not, the circuit is either a special-purpose design (pass transistors, a latch) or it has a bug.
4. Look for features that break the pattern: a gate with a pass transistor between two signals, a bubble on an enable pin (tri-state), or an output with only a pull-down device (open-drain).

**Gate-level logic diagrams.** Each gate has a standard symbol (AND has a flat back and round front, OR has a curved back and pointed front, a triangle is a buffer or, with a bubble, an inverter). A small circle on an input or output means inversion. A NAND is an AND shape with a bubble on its output. Lines that cross without a dot are not connected; a dot marks a junction. Signals flow left to right by convention. To read a diagram, pick one input, follow it through each gate while writing the intermediate value above each wire, and compare the end result with the truth table.

```figure
id: gate-symbols-guide
kind: diagram
what: A reference chart of the standard (ANSI/IEEE distinctive-shape) symbols for NOT, buffer, AND, NAND, OR, NOR, XOR, XNOR, drawn large, each with its Boolean expression and 2-input truth table. Beside each, the matching CMOS transistor count of its static implementation (NOT 2, NAND2 4, NOR2 4, AND2 6, OR2 6) and a note on the bubble meaning inversion.
teaches: How to recognise each gate symbol and the meaning of the inversion bubble, and that inverting gates are the cheap ones in CMOS.
```

```figure
id: switch-level-gate-explorer
kind: interactive
what: A switch-level gate explorer. The learner chooses a gate (NOT, NAND2, NOR2, AOI21, OAI21, AOI22) and toggles input switches A, B, C, D. The transistor schematic is drawn with each transistor shown on (solid) or off (greyed), the conducting path from VDD or ground to the output highlighted, the output level shown, and a counter turning red if both or neither network conduct, which can only happen if the learner edits the circuit into a broken design.
teaches: How each input pattern selects a conducting pull-up or pull-down path, building intuition for series as AND and parallel as OR.
```

The site's gate-level logic simulator, which later interactive versions of this chapter will use, can run the same constructions as exact truth tables.

## Common mistakes

- **Thinking a CMOS gate uses no power.** It uses almost none while holding a value and C·V²·f while switching; with enough gates at a high enough rate the total is large.
- **Leaving an input unconnected.** A floating CMOS input drifts to an arbitrary voltage, sits in the forbidden zone and can oscillate or draw extra current. Tie unused inputs to a rail. (SN74HC00 datasheet.)
- **Assuming noise margins are equal across families.** Thresholds are specified per family and supply voltage. Check the datasheet before connecting parts at different supplies.
- **Drawing a pull-up that is not the dual.** A PUN that is not the dual of the PDN makes the output float for some inputs or short the supply for others. Check all input combinations.
- **Expecting AND or OR to be a single stage.** A single-stage CMOS gate inverts. AND is NAND plus an inverter and costs two stages.
- **Connecting two push-pull outputs.** Use a tri-state or open-drain output, with a control signal, for anything shared.
- **Treating the delay formula as exact.** The RC model is a first-order estimate with an idealised step input and a constant resistance. Real tools use measured, table-based delay models, which the timing chapters cover.
- **Believing CMOS static power is exactly zero.** It is small compared to TTL, but in modern processes leakage is a significant part of the budget.

## Check yourself

<details><summary>1. A 74HC-style gate at V<sub>CC</sub> = 4.5 V has V<sub>OH</sub> = 4.4 V, V<sub>OL</sub> = 0.1 V, V<sub>IH</sub> = 3.15 V and V<sub>IL</sub> = 1.35 V. A noisy wire adds a worst-case 1.0 V spike to a logic-low signal. Is the receiver safe? What about 1.5 V?</summary>

NM<sub>L</sub> = 1.35 − 0.1 = 1.25 V. A low output sits at no more than 0.1 V, so the input reaches 0.1 + 1.0 = 1.1 V, below V<sub>IL</sub> = 1.35 V, which is safe. With 1.5 V the input reaches 1.6 V, which is above V<sub>IL</sub> and not guaranteed to read as low. Any spike above the 1.25 V margin could be misread.
</details>

<details><summary>2. Design the pull-down and pull-up networks of Y = ¬(A + B·C) and count the transistors.</summary>

The PDN conducts when A + B·C is true: NMOS A in parallel with the series pair B, C. The dual PUN: PMOS A in series with the parallel pair (B, C). That is 3 NMOS + 3 PMOS = 6 transistors (an AOI21 with the inputs renamed). Check input A = 0, B = 1, C = 0: PDN is off (A low, B·C false). PUN: A's PMOS is on, C's PMOS is on in the parallel pair, so a path to V<sub>DD</sub> exists and Y = 1. Formula: ¬(0 + 0) = 1. ✓
</details>

<details><summary>3. A gate with C<sub>out</sub> = 30 fF switches its output once per clock at 1 GHz (a full rise and fall each cycle) with V<sub>DD</sub> = 0.9 V. What is its dynamic power, and what happens if V<sub>DD</sub> drops to 0.72 V with the same frequency?</summary>

P = α·C·V²·f with α = 1: 30×10<sup>−15</sup> × 0.81 × 10<sup>9</sup> = 24.3 µW. At 0.72 V: 30×10<sup>−15</sup> × 0.5184 × 10<sup>9</sup> = 15.6 µW, a ratio of (0.72/0.9)² = 0.64. The gates would also be slower at the lower voltage, so 1 GHz might not still be reachable; power and speed trade against each other.
</details>

<details><summary>4. Why is a 4-input NOR slower to rise than a 4-input NAND of the same transistor sizes?</summary>

In NOR4 the four PMOS transistors are in series between V<sub>DD</sub> and the output. A rising output is charged through all four, so the effective resistance is about four times that of one PMOS, and PMOS is already the weaker device type. In NAND4 the rising output is charged through one PMOS from the parallel group (any single low input), and the series stack is in the NMOS, which are stronger. The series stack slows the discharge, but with stronger devices.
</details>

<details><summary>5. Build XOR from NAND gates only, and count transistors if each NAND2 uses 4 transistors. Then say why a library would not do it that way.</summary>

m = NAND(a, b); p = NAND(a, m); q = NAND(b, m); Y = NAND(p, q). Check a = 1, b = 0: m = 1, p = NAND(1,1) = 0, q = NAND(0,1) = 1, Y = NAND(0,1) = 1. ✓ a = b = 1: m = 0, p = 1, q = 1, Y = 0. ✓ Four NAND2 gates are 16 transistors and three gate delays on the longest path. A dedicated XOR cell exists in standard libraries with fewer transistors and delay, so tools use it.
</details>

<details><summary>6. Three open-drain outputs share a line with a pull-up resistor. Two are pulling low and one has released. What is the line voltage, and what would happen with push-pull outputs?</summary>

With open-drain, any device pulling low wins: the line is low (near 0 V, at the on-resistance of the pull-downs times the pull-up current). The line is high only if all three release it, which is the wired-AND function. With push-pull outputs, the one driving high would fight the two driving low: a large current flows from V<sub>DD</sub> through its PMOS and their NMOS, the line voltage settles somewhere in between and may be unreadable, and the parts can be damaged.
</details>

## Go deeper

**Experiments.**
- On a breadboard, build an inverter and a NAND from discrete MOSFETs: use a 2N7000 as the NMOS and a BS250 as the PMOS (check both datasheets for the threshold voltages first, and do not assume they work at 3.3 V). Measure the output against a slowly rising input with a multimeter and plot your own VTC.
- Buy a 74HC00 or 74HC04 and tie the input of one gate to a potentiometer. Watch the output with an oscilloscope and find the switching threshold. Then connect a second 74HC00 gate's inputs together as an inverter, add a 1 nF capacitor on the output, and see the delay change.
- Use a free logic simulator such as Logisim Evolution or Digital (by H. Neemann) to build NOT, AND, OR and XOR from NAND-only recipes above and check them against truth tables.

**Reading.**
- The full Michigan State notes and the Texas Instruments application report SCAA035B, both in the sources, which show the formulas and the measurement method behind C<sub>pd</sub>.
- *CMOS VLSI Design: A Circuits and Systems Perspective* by Neil Weste and David Harris, for the complete treatment of gate sizing, logical effort and power.
- *Digital Integrated Circuits: A Design Perspective* by Rabaey, Chandrakasan and Nikolić, for the inverter VTC, delay and power chapters.

**Where this goes next.** The next chapter turns these gates into algebra: how to simplify a logic function, and how to build multiplexers, decoders and comparators from gates. The chapters on state elements and on clocks and timing then use delay and capacitance in exactly the sense used here.
