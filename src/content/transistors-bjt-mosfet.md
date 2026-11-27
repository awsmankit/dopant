---
title: "Transistors: BJTs, MOSFETs and the switch"
summary: How a BJT and a MOSFET let a small signal control a large current, how to design a transistor switch from real datasheet values, and how a pair of MOSFETs forms the CMOS inverter, the atom of every digital chip.
level: intermediate
minutes: 55
prerequisites: [diodes-leds, power-supplies-regulators]
reviewed: 2026-11-27
sources:
  - onsemi 2N3903/2N3904 general-purpose NPN transistor datasheet (publication 2N3903/D, Rev 9, 2021) | https://www.onsemi.com/pdf/datasheet/2n3903-d.pdf
  - Infineon (International Rectifier) IRLZ44NPbF HEXFET power MOSFET datasheet (PD-94831, 11/11/03) | https://www.infineon.com/assets/row/public/documents/24/49/infineon-irlz44n-datasheet-en.pdf
  - onsemi 2N7000 N-channel MOSFET datasheet (Rev 8, 2011) | https://www.onsemi.com/download/data-sheet/pdf/2n7000-d.pdf
  - Mason, A. (Michigan State University), ECE 410 lecture notes 7.1 to 7.30, CMOS inverter DC analysis | https://www.egr.msu.edu/classes/ece410/mason/files/Ch7.pdf
  - Microchip ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (2020), Table 30-1 | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Bipolar junction transistor (operation, modes, current gain) | https://en.wikipedia.org/wiki/Bipolar_junction_transistor
  - MOSFET (structure, regions of operation, drain-current equations) | https://en.wikipedia.org/wiki/MOSFET
---

## Why this matters

A transistor is a switch that is operated by an electrical signal instead of a hand. That one idea is the foundation of digital computing: a signal that controls whether a current flows can control other signals, and chains of them compute. An AI accelerator is billions of MOSFETs arranged in pairs, switching on and off billions of times per second. Almost everything about such a chip, its speed, its power, its heat and its cost, is traced back to how a single transistor switches and how much charge it takes to do so.

The same device has a second life on the board. A microcontroller pin can supply tens of milliamps, and a relay, a motor, a fan or a string of LEDs needs far more. A transistor is the bridge: the pin controls it and it controls the load. Designing that bridge teaches the two skills you need for everything later: reading a transistor datasheet, where the numbers depend on conditions that are easy to overlook, and thinking about a transistor as a switch with a resistance, a leakage and a cost to turn it on.

By the end of the chapter you will have built the CMOS inverter in your head. It is two transistors, and it is the starting point for the logic gates chapter and for the arguments about power and efficiency in the later AI-hardware chapters.

## What you will be able to do

- Describe how a BJT and a MOSFET control current, and name their three terminals and operating regions.
- Design a BJT switch with a base resistor from datasheet values, and explain why you use a forced gain of about 10 instead of the transistor's current gain.
- Pick a MOSFET for a switch, check that it is truly turned on at your gate voltage, and estimate its conduction loss and the charge needed to switch it.
- Choose low-side or high-side switching, and add the flyback diode for an inductive load.
- Explain how a CMOS inverter works, why it draws almost no current when not switching, and why switching energy goes as C V².
- Read transistor symbols, pinouts and the key tables of a transistor datasheet.

## Core ideas

### The transistor as a controlled valve

A transistor has three terminals. Two of them carry the main current, and the third controls how much current that is. In water-pipe terms (an analogy that stops working where electrons are concerned, because charge has no pressure vessel and a transistor's control terminal can itself draw current), the control terminal is the valve handle and the main terminals are the two ends of the pipe.

There are two families. The **bipolar junction transistor (BJT)** is controlled by a small *current* into its control terminal, the base. The **MOSFET** (metal-oxide-semiconductor field-effect transistor) is controlled by a *voltage* on its control terminal, the gate, which is insulated from the rest of the device and draws no steady current. BJTs are common as discrete parts and in analog circuits; MOSFETs are the building block of digital chips. Both can be used as a **switch** (fully on or fully off) or as an **amplifier** (partly on, with the output proportional to the input), and this chapter focuses on the switch. The next chapter covers amplifiers.

### The BJT

A BJT is built from three layers of doped silicon, either **NPN** (a thin p-type base between two n-type regions) or **PNP**. The terminals are the **base (B)**, **collector (C)** and **emitter (E)**. In an NPN transistor, current flows from collector to emitter when the base is driven positive relative to the emitter.

In **forward-active** operation the base–emitter junction is forward biased and the base–collector junction is reverse biased. A small base current then controls a much larger collector current, which is approximately proportional to it: **I<sub>C</sub> ≈ β × I<sub>B</sub>**, where β (also written h<sub>FE</sub>) is the current gain. Wikipedia's article notes that β is "typically greater than 50 for small-signal transistors". The relation is only an approximation, and β varies a lot between parts and with current, as the 2N3904 shows.

The three regions of operation are:

- **Cutoff:** both junctions reverse biased. Almost no current flows. The switch is off.
- **Forward-active:** as above. Used for amplifiers.
- **Saturation:** both junctions forward biased. The transistor is fully on, the collector–emitter voltage V<sub>CE(sat)</sub> is small, and the collector current is set by the external circuit, not by β × I<sub>B</sub>.

Because the base–emitter junction is a diode, the base voltage barely changes with current (roughly 0.65 to 0.85 V for the 2N3904; "0.7 V" is the usual rule of thumb, with the same caveats as for any diode). So you do not drive a base with a voltage, you drive it with a **base resistor**, which sets the base current, the same way an LED's resistor sets its current.

#### Real numbers: the 2N3904

The 2N3904 is a standard small NPN transistor. From the onsemi datasheet (Rev 9, 2021), at 25 °C:

| Item | Value | Condition |
|---|---|---|
| Current gain h<sub>FE</sub> | 100 minimum, 300 maximum | I<sub>C</sub> = 10 mA, V<sub>CE</sub> = 1 V |
| | 30 minimum (no maximum) | I<sub>C</sub> = 100 mA, V<sub>CE</sub> = 1 V |
| V<sub>CE(sat)</sub> | 0.2 V maximum | I<sub>C</sub> = 10 mA, I<sub>B</sub> = 1 mA |
| | 0.3 V maximum | I<sub>C</sub> = 50 mA, I<sub>B</sub> = 5 mA |
| V<sub>BE(sat)</sub> | 0.65 to 0.85 V | I<sub>C</sub> = 10 mA, I<sub>B</sub> = 1 mA |
| | 0.95 V maximum | I<sub>C</sub> = 50 mA, I<sub>B</sub> = 5 mA |
| Continuous collector current | 200 mA | |
| V<sub>CEO</sub> (collector–emitter voltage) | 40 V | |
| Switching times | t<sub>s</sub> 200 ns, t<sub>f</sub> 50 ns (maximum) | V<sub>CC</sub> = 3 V, I<sub>C</sub> = 10 mA, I<sub>B1</sub> = I<sub>B2</sub> = 1 mA |

Note three things. The gain has a 3-to-1 spread at 10 mA (100 to 300) and drops at higher current. V<sub>CE(sat)</sub> is specified at a *ratio* of collector to base current of 10, called the **forced gain** or forced beta. And V<sub>BE</sub> is a range, not a constant.

#### Designing a BJT switch

Use the forced gain. Instead of trusting β (which could be anywhere from 100 to 300), supply a base current of about one tenth of the collector current. At that ratio the datasheet guarantees saturation and V<sub>CE(sat)</sub> of 0.2 V or 0.3 V at most. Any real β above 10 means the transistor could carry more than you ask, so it is firmly saturated.

**Example.** Switch a 12 V relay coil that draws 50 mA (240 Ω) from an ATmega328P output pin at 5 V.

1. I<sub>C</sub> = 50 mA, so the base current for forced gain 10 is I<sub>B</sub> = 50 / 10 = **5 mA**.
2. The ATmega328P guarantees an output high of at least V<sub>OH</sub> = 4.2 V when sourcing 20 mA at 5 V (85 °C) (Table 30-1), so at 5 mA a pin gives at least 4.2 V. Use the datasheet's maximum V<sub>BE(sat)</sub> of 0.95 V at 50 mA. R<sub>B</sub> ≤ (4.2 − 0.95) / 5 mA = **650 Ω**.
3. Choose the standard E24 value below: **560 Ω**. The worst-case base current is (4.2 − 0.95) / 560 = 5.8 mA (so the forced gain is at most 50 / 5.8 = 8.6, saturated). With a perfect 5 V pin and V<sub>BE</sub> = 0.65 V, I<sub>B</sub> = (5 − 0.65) / 560 = 7.8 mA, well below the 20 mA the pin can supply.
4. The transistor dissipates 0.3 V × 50 mA = 15 mW in the worst case, and the base resistor 4.35² / 560 = 34 mW. Both are small.
5. The load sees (12 − 0.3) / 240 = 48.8 mA, not 50 mA, because V<sub>CE(sat)</sub> takes a little voltage.
6. A **flyback diode** goes across the relay coil, as in the diodes chapter, because the coil is an inductor.
7. A **pull-down resistor** (10 kΩ is typical) from base to ground keeps the transistor off when the pin is floating, for example while the microcontroller is resetting.

If you had instead used the transistor's gain, with β = 100 and an I<sub>B</sub> of 0.5 mA, the transistor might still saturate, or it might sit in the active region with 1 V or more across it, dissipating tens of milliwatts and delivering less current to the load, depending on which individual part you got. The forced-gain method removes the dependence on β.

**PNP transistors** are the mirror image: emitter at the more positive end, current flows from emitter to collector when the base is pulled below the emitter. On symbols, the arrow is on the emitter. A common mnemonic is that the arrow of an NPN points *out* ("not pointing in"), and in a PNP it points *in*, toward the base.

```figure
id: bjt-switch-schematic
kind: schematic
what: The relay-driver circuit of the worked example. A 5 V logic pin (ATmega328P) connects through a 560 Ω resistor RB to the base of a 2N3904 NPN transistor (emitter to ground, collector to the bottom of the relay coil). A 10 kΩ pull-down resistor from base to ground. A 1N4007 diode across the coil, cathode to the +12 V rail. The coil's top connects to +12 V. Labels: IB = 5.8 to 7.8 mA, IC = 48.8 mA, VCE(sat) at most 0.3 V, VBE(sat) at most 0.95 V, coil 240 Ω. The pin at the left is marked 'VOH at least 4.2 V'.
teaches: How a small pin current switches a larger load, where each resistor and the flyback diode go, and which numbers come from the datasheet.
```

```figure
id: bjt-output-characteristics
kind: plot
what: Collector current IC (y axis, 0 to 60 mA) against collector-emitter voltage VCE (x axis, 0 to 12 V) for a small NPN transistor, as a family of curves at base currents from 50 to 300 µA (with a gain of roughly 100 to 300, larger base currents would push the curves far off a 60 mA axis). The three regions are labelled: saturation (the steep rising part at VCE below about 0.3 V), active (nearly flat, IC about equal to beta times IB), and cutoff (IB = 0, IC near zero). A load line for a 240 ohm load from 12 V (from 12 V on the x axis to 50 mA on the y axis) is drawn, with two operating points: the saturated point near 49 mA and the active point where IC is set by beta.
teaches: Where cutoff, active and saturation sit on the output curves, and how a load line shows that a switch must be driven hard enough to reach the saturation corner.
```

### The MOSFET

A MOSFET has four terminals, usually reduced to three: **gate (G)**, **source (S)**, **drain (D)** and the body (usually connected to the source). The gate is a metal or polysilicon plate separated from the silicon by a thin layer of insulating oxide. A voltage on the gate creates an electric field that attracts charge into the silicon below it. This is the **field effect**.

In an **n-channel enhancement-mode** MOSFET (the most common type), the source and drain are n-type regions in a p-type body. With the gate at the same voltage as the source, there are two back-to-back junctions between drain and source, and no current flows. When the gate-to-source voltage V<sub>GS</sub> rises above a **threshold voltage V<sub>th</sub>**, electrons are drawn to the surface under the gate and form a conducting **channel** between source and drain. "Enhancement mode" means that gate voltage enhances the conductivity; with no gate voltage the device is off. A **p-channel** MOSFET is the complement: p-type source and drain in an n-type body, which turns on when the gate is sufficiently *below* the source (negative V<sub>GS</sub>).

The regions of operation of an n-channel device (the equations are those given in the Wikipedia article on the MOSFET, the square-law model, a simplification that ignores many effects of short channels):

- **Cutoff:** V<sub>GS</sub> < V<sub>th</sub>. No channel, only leakage.
- **Triode (linear):** V<sub>GS</sub> > V<sub>th</sub> and V<sub>DS</sub> < V<sub>GS</sub> − V<sub>th</sub>. The channel acts like a voltage-controlled resistor: I<sub>D</sub> = μC<sub>ox</sub>(W/L) × [(V<sub>GS</sub> − V<sub>th</sub>) V<sub>DS</sub> − V<sub>DS</sub>²/2]. For small V<sub>DS</sub> this is a resistance R<sub>DS(on)</sub>, which falls as V<sub>GS</sub> rises. This is where a switch operates when on.
- **Saturation:** V<sub>GS</sub> > V<sub>th</sub> and V<sub>DS</sub> ≥ V<sub>GS</sub> − V<sub>th</sub>. The channel is pinched off at the drain end and the current levels out: I<sub>D</sub> = (μC<sub>ox</sub>/2)(W/L) × (V<sub>GS</sub> − V<sub>th</sub>)². This is where an amplifier operates. Be careful with the names: "saturation" means different things for a BJT (fully on) and a MOSFET (current source, not fully on). A MOSFET switch operates in the triode region.

The ratio W/L (channel width to length) is a design parameter and the reason chip designers can make transistors stronger or weaker by drawing them wider.

**Why use a MOSFET as a switch?** Its gate draws no steady current (only a leakage in the nanoamps: the IRLZ44N datasheet gives 100 nA maximum gate leakage), and its on-resistance can be milliohms, giving little voltage loss and heat at several amps. A BJT would need a continuous base current of around a tenth of the load current, and has a floor on its voltage drop (V<sub>CE(sat)</sub>) of tenths of a volt.

**The body diode.** In a discrete power MOSFET the body is joined to the source, which leaves a PN junction between source and drain that conducts when the drain is more than a diode drop *below* the source. The IRLZ44N datasheet specifies this body diode: 1.3 V maximum forward voltage at 25 A. It provides a freewheeling path in some circuits and is a nuisance in others (it means a MOSFET alone does not block current in the reverse direction).

#### Threshold is not turn-on: logic-level MOSFETs

The datasheet **gate threshold voltage** V<sub>GS(th)</sub> is measured at a tiny drain current, 250 µA for the IRLZ44N and 1 mA for the 2N7000. It tells you where the transistor just starts to conduct, not where it is on. To have a low resistance, the gate must be well above the threshold. The datasheet tells you the gate voltage at which R<sub>DS(on)</sub> is guaranteed.

| Part | V<sub>GS(th)</sub> | R<sub>DS(on)</sub> (maximum) | Notes |
|---|---|---|---|
| IRLZ44N (Infineon, "logic level") | 1.0 to 2.0 V at 250 µA | 0.022 Ω at V<sub>GS</sub> = 10 V, 25 A; 0.025 Ω at 5 V, 25 A; 0.035 Ω at 4 V, 21 A | 55 V, 47 A at 25 °C case (V<sub>GS</sub> = 10 V), V<sub>GS</sub> ±16 V |
| 2N7000 (onsemi) | 0.8 to 3.0 V at 1 mA | 5 Ω at 10 V, 0.5 A; 6 Ω at 4.5 V, 75 mA | 60 V, 200 mA continuous |

Two traps follow, as the research notes for this course record. The headline "R<sub>DS(on)</sub> = 0.022 Ω" for the IRLZ44N is the value at V<sub>GS</sub> = 10 V; at 5 V it is 0.025 Ω and at 4 V 0.035 Ω, and nothing is guaranteed below 4 V, so it is not specified for a 3.3 V logic signal. The 2N7000 is often called logic-level, but its threshold can be as high as 3.0 V and its resistance is only guaranteed (6 Ω) at 4.5 V for a small 75 mA load. At 4.5 V and 75 mA it can drop up to 6 × 0.075 = 0.45 V, and at 3.3 V the datasheet guarantees nothing. When the gate voltage is below the lowest V<sub>GS</sub> at which the datasheet gives R<sub>DS(on)</sub>, you do not know the resistance, and the part may not turn on fully.

#### A worked MOSFET switch

Switch a 12 V, 5 A load (2.4 Ω) with an IRLZ44N whose gate is driven from a 5 V logic output.

1. At V<sub>GS</sub> = 5 V, R<sub>DS(on)</sub> ≤ 0.025 Ω (at 25 A and 25 °C; resistance rises as the junction warms).
2. Voltage across the switch: 5 A × 0.025 Ω = **0.125 V**, so the load gets almost all 12 V.
3. Conduction loss: P = I² R = 5² × 0.025 = **0.625 W**.
4. The junction-to-ambient thermal resistance is 62 °C/W, so with no heatsink the rise is 0.625 × 62 = **38.8 °C**. It works without a heatsink at 25 °C ambient, but the hot resistance is higher than the 25 °C maximum, so check it if the part will run in a warm enclosure.
5. Add a 10 kΩ resistor from gate to source so the gate cannot float. At 5 V it draws 0.5 mA when the pin is high, which a pin can supply.

For comparison, a BJT carrying 5 A would need about 0.5 A of base current at forced gain 10, and no small signal pin can supply that. The MOSFET's advantage is that its input is a capacitor.

```figure
id: mosfet-cross-section
kind: 3d
what: A cutaway of an n-channel enhancement-mode MOSFET. A p-type silicon body, two n+ regions (source on the left, drain on the right) at the top surface, a thin gate oxide layer over the region between them, a polysilicon gate on top, and metal contacts on source, drain and gate. Three states shown with a slider for VGS: 0 V (depletion region only, no channel), below threshold (still none), and above threshold (a thin electron channel under the oxide joining source to drain, with arrows for current from drain to source). Channel length L and width W are marked.
teaches: How a gate voltage on an insulated plate pulls electrons to the surface and forms a channel between source and drain, and what L and W are.
```

#### The gate is a capacitor

Because the gate is insulated, it behaves as a capacitor to the source and drain, and charging it takes charge. For the IRLZ44N the datasheet gives an input capacitance C<sub>iss</sub> of 1700 pF (typical, at V<sub>GS</sub> = 0 V, V<sub>DS</sub> = 25 V) and a total gate charge Q<sub>g</sub> of 48 nC (the maximum value, at V<sub>GS</sub> = 5 V, I<sub>D</sub> = 25 A, V<sub>DS</sub> = 44 V). The gate charge is the more useful number: the time to switch is roughly the charge divided by the current the driver supplies. A driver that supplies a steady 20 mA, the ATmega328P's recommended per-pin current, would take 48 nC / 20 mA = **2.4 µs** to deliver that charge. To switch in 100 ns, the driver must supply 48 nC / 100 ns = **0.48 A**, far more than a microcontroller pin can supply. That is why power MOSFETs are driven by dedicated gate-driver chips when switching fast (as in the switching regulators in the power-supplies chapter). A large part of the total (25 nC of the 48 nC for this part) is the "Miller" charge Q<sub>gd</sub>, which comes from the drain-to-gate capacitance and is spent while the drain voltage moves. This Q<sub>g</sub> figure was measured at a high V<sub>DS</sub> and a high current, so it is a worst case for a lightly loaded switch.

So a MOSFET gate draws no *steady* current, but each transition needs a pulse of charge. The average current is Q<sub>g</sub> × f, and in a chip with billions of gates that product is a major source of power.

### Using transistors

**Low-side and high-side switching.** A **low-side switch** sits between the load and ground: the load connects to the supply and the transistor pulls its other end to ground. An n-channel MOSFET (or NPN) is the natural choice, because the gate or base is driven relative to ground, which is how a microcontroller pin works. A **high-side switch** sits between the supply and the load, so the load stays at ground when off. A p-channel MOSFET (or PNP) does this easily: its source goes to the supply, and the gate is pulled to the supply to turn it off or pulled below the supply to turn it on. The drawback is that the gate pin must be able to reach the supply voltage, so a 3.3 V pin cannot turn a P-channel switch fully off on a 12 V supply without a level-shifting transistor. An n-channel high-side switch needs a gate voltage *above* the supply, which is why dedicated driver chips exist for it.

**Loads that need a diode.** A relay coil, a motor or a solenoid is an inductor, and when the transistor turns off the inductor current has to go somewhere. A flyback diode across the load (cathode to the supply) provides the path, as in the diodes chapter. Without it, the voltage across the transistor rises until something breaks down.

**Driving LEDs.** A transistor between a pin and an LED lets a pin control LEDs that need more current than the pin should supply. Keep the LED's series resistor; the transistor does not limit the current.

```figure
id: low-high-side-switching
kind: schematic
what: Two small schematics side by side. Left: low-side switching, a load connected from +12 V to the drain of an n-channel MOSFET whose source is at ground, with the gate driven by a 5 V logic signal and a flyback diode across the load; the current path in the on state is highlighted. Right: high-side switching with a p-channel MOSFET whose source is at +12 V and drain to the load whose other end is at ground, the gate pulled up to +12 V through a resistor and pulled low through a small NPN level-shifting transistor driven by the 3.3 V logic pin.
teaches: Which side of the load the transistor sits on, which transistor type suits each side, and why a high-side p-channel switch needs a level shifter when the logic voltage is lower than the supply.
```

### The CMOS inverter

The most important circuit in digital electronics is built from two MOSFETs of opposite type. **CMOS** stands for complementary metal-oxide-semiconductor: complementary because it uses both n-channel and p-channel devices. The **inverter** has a p-channel MOSFET (the pull-up) with its source at the supply V<sub>DD</sub> and an n-channel MOSFET (the pull-down) with its source at ground. Their gates are joined to the input, and their drains are joined to the output.

- **Input low (0 V):** the n-channel device is off (V<sub>GS</sub> = 0 < V<sub>th</sub>) and the p-channel device is on (its gate is V<sub>DD</sub> below its source). The p-channel device pulls the output up to V<sub>DD</sub>. The output is high.
- **Input high (V<sub>DD</sub>):** the n-channel device is on and the p-channel device is off. The output is pulled to 0 V.

So the output is the inverse of the input, and in either steady state **one transistor is off, so there is no path from supply to ground**. The Michigan State lecture notes put it this way: ideally the supply current is zero in CMOS, with current only during switching, and leakage currents give a small quiescent current I<sub>DDQ</sub>. A CMOS gate therefore burns little power while it holds a value, and the logic gates chapter compares this with older logic families.

The **voltage transfer characteristic (VTC)** is the plot of output voltage against input voltage. In the Michigan State notes (Lecture Notes 7.1 to 7.5) the regions are: for V<sub>in</sub> below V<sub>tn</sub> the n-channel device is in cutoff and the p-channel device in the triode region, so the output is V<sub>DD</sub>; at the midpoint V<sub>in</sub> = V<sub>out</sub> (near V<sub>DD</sub>/2) both are in saturation and the current is at its maximum; and for V<sub>in</sub> above V<sub>DD</sub> − |V<sub>tp</sub>| the n-channel device is in the triode region and the p-channel device is cut off, so the output is 0 V. The transition is steep, so a small change in input near the middle gives a large change in output, which is gain. That gain regenerates the signal at every stage and restores clean levels, which is why digital logic tolerates noise.

The notes define the **noise margins** from the input voltages V<sub>IL</sub> and V<sub>IH</sub> at which the VTC slope is −1: V<sub>NMH</sub> = V<sub>OH</sub> − V<sub>IH</sub> and V<sub>NML</sub> = V<sub>IL</sub> − V<sub>OL</sub>. They also give the **switching threshold** V<sub>M</sub>, where V<sub>out</sub> = V<sub>in</sub>. If the two transistors are matched in strength (β<sub>n</sub> = β<sub>p</sub>) and the thresholds are symmetric, V<sub>M</sub> = V<sub>DD</sub>/2. Electrons move faster in silicon than holes, so a p-channel device of the same size is weaker; the notes give the mobility ratio as about 2 to 3 (a process-dependent rule of thumb), so the p-channel device is drawn wider, by about that factor, to balance the inverter.

```figure
id: cmos-inverter
kind: interactive
what: Left: the CMOS inverter schematic, PMOS on top (source at VDD, drain to output) and NMOS at the bottom (source at ground), gates tied to Vin, with the output node loaded by a capacitor CL to ground. Right: the voltage transfer characteristic Vout against Vin, 0 to VDD on both axes, with the five regions labelled (NMOS off; NMOS saturated and PMOS triode; both saturated at the midpoint; NMOS triode and PMOS saturated; PMOS off). A slider for Vin moves a dot along the curve and shades which transistor is on, and a second slider changes the PMOS-to-NMOS width ratio, shifting the switching threshold VM. A third panel plots the supply current against Vin, with a sharp peak at VM and near zero at both ends.
teaches: Why only one transistor conducts in each stable state, how the steep transition gives gain and noise margin, and how transistor sizing sets the switching threshold.
```

### Switching energy: why billions of switches cost power

When the output of the inverter rises, the p-channel transistor charges the load capacitance C from the supply, drawing a charge Q = C × V<sub>DD</sub> from it. When the output falls, the n-channel transistor discharges the capacitor to ground. Following the Michigan State notes: the average power is P = V<sub>DD</sub> × Q × f = C V<sub>DD</sub>² f if the output switches once per clock cycle, and for a gate that switches less often P<sub>dyn</sub> = α C V<sub>DD</sub>² f, where α is an activity factor. Per cycle, the supply provides C V<sub>DD</sub>² of energy; half is stored on the capacitor, and half is lost as heat in the pull-up transistor. On discharge, the stored half is lost as heat in the pull-down transistor. Either way, essentially all of the energy ends as heat, and none is returned to the supply.

Two things are worth noticing. **The energy per transition does not depend on how fast the transistor is.** It depends on the capacitance and the supply voltage squared. And the **voltage dependence is quadratic**: lowering V<sub>DD</sub> from 0.8 V to 0.6 V reduces the switching energy to (0.6 / 0.8)² = 0.5625, a 44 % cut. This is the reason chip supply voltages have fallen over the years and why the current is so large (the power-supplies chapter).

An illustration with assumed values: a node of 1 fF at 0.8 V uses C V² = 1e-15 × 0.64 = 0.64 fJ per cycle. A design with 10⁹ such nodes switching at 1 GHz with an activity factor of 0.1 would draw P = 0.1 × 10⁹ × 0.64e-15 J × 10⁹ Hz = **64 W**. These numbers are made up to show the scale and are not figures for any real chip, but the structure of the calculation, α C V² f summed over all nodes, is exactly how designers estimate dynamic power. The chapters on logic gates and on power, heat and performance per watt use it.

## How to read transistor symbols, pinouts and datasheets

**Symbols.** The BJT symbol has a vertical line (the base region) with the base lead from the left, and the collector and emitter drawn as two diagonal lines. The emitter has an arrow: out of the symbol for NPN, into it for PNP. The MOSFET symbol has a gate line separated by a gap from a channel line (the gap is the insulator), with the source and drain leads at the ends. An arrow on the body or source lead points *in* toward the channel for an n-channel device, and *out* for a p-channel device. In a CMOS circuit drawn compactly, the p-channel device has a small circle (a bubble) at its gate. Many schematics include the body diode as a small diode symbol across the drain and source.

**Pinouts.** Pinouts differ between parts and makers, so always check the datasheet. For the onsemi 2N3904 in the TO-92 package (case 29, style 1), pin 1 is the emitter, pin 2 the base and pin 3 the collector; other TO-92 transistors use other styles, with base first or collector first, so a part that looks the same can be wired differently. The IRLZ44N is in a TO-220 package with a metal tab connected to the drain. By convention pin 1 is on the left when you look at the flat face (TO-92) or the printed face (TO-220) with the leads pointing down, and the TO-220 datasheet drawing lists lead 1 as gate, 2 as drain, 3 as source and the tab (4) as drain.

**The tables to read first.**

1. **Absolute maximum ratings:** collector or drain voltage (V<sub>CEO</sub> 40 V and V<sub>DSS</sub> 55 V in the examples), continuous current (200 mA; 47 A at a 25 °C case temperature), gate voltage limits (±16 V for the IRLZ44N, so do not apply 20 V to its gate), and power dissipation.
2. **Conditions on every number.** h<sub>FE</sub> at a stated current and V<sub>CE</sub>. V<sub>CE(sat)</sub> at a stated I<sub>C</sub>/I<sub>B</sub>. R<sub>DS(on)</sub> at a stated V<sub>GS</sub> and I<sub>D</sub>. V<sub>GS(th)</sub> at a tiny stated drain current.
3. **Min, typical and max.** Use the worst case on the side that matters: maximum V<sub>CE(sat)</sub> and R<sub>DS(on)</sub> for losses, minimum h<sub>FE</sub> for drive.
4. **Dynamic characteristics:** capacitances, gate charge and switching times, which set how fast and how hard to drive the part.
5. **Body diode** specifications for MOSFETs: forward voltage and reverse recovery.

```figure
id: transistor-symbols-pinouts
kind: diagram
what: A reference chart. Row 1: NPN and PNP BJT symbols with B, C, E labelled and the emitter arrow direction, next to a TO-92 front view (flat face towards the viewer, leads down) showing pins 1, 2, 3 as E, B, C for the 2N3904 (style 1) and B, E, C for a style-2 part. Row 2: N-channel and P-channel enhancement MOSFET symbols with G, D, S and the body arrow, with and without the body diode, next to a TO-220 front view showing the pins G, D, S and the drain tab for the IRLZ44N. Row 3: the CMOS inverter drawn with a bubble on the PMOS gate.
teaches: How to identify each terminal from the symbol and the package, and that package pinouts differ between parts.
```

## Worked example: can this MOSFET run from 3.3 V logic?

You want to switch a 1 A, 12 V load from a 3.3 V microcontroller using an IRLZ44N, because the part is sold as logic-level.

1. The datasheet gives R<sub>DS(on)</sub> maximum values at V<sub>GS</sub> = 10 V, 5 V and 4 V. The lowest is 4 V (0.035 Ω at 21 A). Your gate gets 3.3 V, below any guaranteed condition.
2. The threshold range is 1.0 to 2.0 V at 250 µA, so at 3.3 V the transistor is certainly above threshold, and probably conducts well. But "probably" is not a guarantee, and the datasheet says nothing about the resistance at 3.3 V.
3. If the part's resistance at 3.3 V were, say, 0.1 Ω (an assumed value, not from the datasheet), the loss at 1 A would be 1² × 0.1 = 0.1 W, harmless. But if it were 1 Ω the loss would be 1 W and the load would lose 1 V. The point is that you have no basis for choosing between them.
4. The right fix is to choose a part whose datasheet specifies R<sub>DS(on)</sub> at V<sub>GS</sub> = 2.5 V or 3.3 V (many small-signal and power MOSFETs do), or to drive the gate from a higher voltage through a driver or level shifter.

The method matters more than the answer: find the **lowest V<sub>GS</sub> at which R<sub>DS(on)</sub> is specified**, compare it with the gate voltage you will really have in the worst case (a supply at its minimum, an output at its minimum V<sub>OH</sub>), and refuse to design in an unspecified region.

## Common mistakes

- **Using β instead of a forced gain.** Gain varies by 3 to 1 at one current and falls at higher current. Design for I<sub>C</sub>/I<sub>B</sub> of about 10.
- **No base resistor.** The base–emitter junction is a diode. Connecting a pin straight to it draws as much current as the pin can give, and burns the junction or the pin.
- **Confusing "threshold" with "on".** V<sub>GS(th)</sub> is measured at 250 µA or 1 mA. Use the R<sub>DS(on)</sub> table at the gate voltage you will have.
- **Calling a part logic-level without checking.** The 2N7000's threshold can reach 3.0 V and its resistance is guaranteed only at 4.5 V and 75 mA. The IRLZ44N is specified down to 4 V, not 3.3 V.
- **Floating gate or base.** A gate has no pull-down by itself, so it can pick up charge and turn the transistor partly on. Add a pull-down resistor.
- **Exceeding V<sub>GS</sub> maximum.** The gate oxide is thin. 20 V on the gate of an IRLZ44N (maximum ±16 V) can destroy it.
- **No flyback diode on an inductive load.**
- **Wrong pinout.** The TO-92 pin order depends on the part. Check the datasheet's package drawing.
- **Ignoring the gate charge when driving a MOSFET fast.** A microcontroller pin cannot supply the current for a 100 ns transition of a power MOSFET.
- **Using the wrong "saturation".** For a BJT, saturation is fully on. For a MOSFET, saturation is the current-source region, and a switch lives in the triode region.
- **Assuming a MOSFET alone blocks both directions.** The body diode conducts when the drain falls below the source.

## Check yourself

<details><summary>1. A 2N3904 must switch 20 mA for an LED string from a 3.3 V pin that can drive 3 mA. Is a single 2N3904 workable, and what base resistor would you choose?</summary>

Forced gain 10 needs I<sub>B</sub> = 20 / 10 = 2 mA, which is within the 3 mA. The datasheet gives V<sub>BE(sat)</sub> of 0.65 to 0.85 V at 10 mA (1 mA base), so take about 0.85 V as worst case: R<sub>B</sub> ≤ (3.3 − 0.85) / 2 mA = 1.2 kΩ, and the E24 value 1.1 kΩ gives (3.3 − 0.85) / 1.1k = 2.2 mA. It works. The 3.3 V is the minimum you can count on only if the pin's guaranteed output-high voltage is that high, so check the pin's datasheet at 2 mA.
</details>

<details><summary>2. Why is a 2N3904 with h<sub>FE</sub> = 200 given I<sub>B</sub> = 1 mA not guaranteed to carry 200 mA?</summary>

The datasheet guarantees h<sub>FE</sub> only as a minimum of 30 at 100 mA, falling at higher current, and the typical figure of 200 is not a guarantee for any particular part. The 2N3904's continuous collector current limit is 200 mA, and at that current the gain is lower than at 10 mA. Also, h<sub>FE</sub> is the active-region ratio. In a circuit with a load that limits the current, the collector current is set by the load, and the transistor is saturated, with I<sub>C</sub> less than β × I<sub>B</sub>.
</details>

<details><summary>3. An n-channel MOSFET has R<sub>DS(on)</sub> = 25 mΩ at the gate voltage you use and carries 8 A. Find the conduction loss and the temperature rise with θ<sub>JA</sub> = 62 °C/W.</summary>

P = I² R = 8² × 0.025 = 1.6 W. The rise is 1.6 × 62 = 99 °C, so at 25 °C ambient the junction would be at 124 °C, below the IRLZ44N's 175 °C limit but hot enough that the resistance (which rises with temperature) and reliability matter. A heatsink, or a lower-resistance part, is called for.
</details>

<details><summary>4. A driver can supply 50 mA to a MOSFET gate whose total gate charge is 30 nC. How long does the gate take to charge, and how much current is needed to switch in 20 ns?</summary>

t = Q / I = 30 nC / 50 mA = 600 ns. For 20 ns, I = 30 nC / 20 ns = 1.5 A. These are rough, since the current falls as the gate voltage rises, but they show why fast power switching needs a gate driver.
</details>

<details><summary>5. A CMOS gate node has C = 2 fF and V<sub>DD</sub> = 0.9 V, and toggles with activity 0.2 at 2 GHz. What is the dynamic power of that one node, and what happens to it if V<sub>DD</sub> is cut to 0.7 V at the same frequency?</summary>

P = α C V² f = 0.2 × 2e-15 × 0.81 × 2e9 = 0.648 µW. At 0.7 V: 0.2 × 2e-15 × 0.49 × 2e9 = 0.392 µW, a ratio of (0.7 / 0.9)² = 0.605, so about 40 % less. (In real chips a lower voltage also slows the transistors, so the frequency usually falls too.)
</details>

<details><summary>6. In a CMOS inverter with the input held at V<sub>DD</sub>, why is the supply current almost zero, and when is it not?</summary>

With the input high the p-channel transistor is off and the n-channel transistor is on, so the output sits at 0 V and there is no conducting path from V<sub>DD</sub> to ground, only a small leakage current. The supply current is not zero while the input is in transition: near the middle of the transition both transistors conduct (at V<sub>in</sub> = V<sub>out</sub> the current is at its maximum, per the Michigan State notes), and current also flows to charge the output capacitance when the output rises.
</details>

## Go deeper

**Build the switch.** With a 2N3904, a 560 Ω resistor, a 10 kΩ pull-down, a 12 V relay (or a 12 V lamp of about 50 mA) and a 1N4007 flyback diode, build the circuit of the worked example. Measure V<sub>CE</sub> across the transistor when on (it should be a few tenths of a volt at most), the base current (voltage across R<sub>B</sub>, divided by 560 Ω), and the base voltage. Then replace R<sub>B</sub> with 22 kΩ and watch V<sub>CE</sub> rise as the transistor leaves saturation. Then repeat with a logic-level MOSFET and a 100 Ω gate resistor, and look at the gate waveform with the oscilloscope.

**Read next.** The Michigan State ECE 410 lecture notes on the CMOS inverter (Sources) are a clear derivation of the VTC and the switching threshold. The IRLZ44N and 2N3904 datasheets are worth reading in full once, with a pencil, looking for the conditions on every number.

**Where this goes next.** The amplifiers chapter uses transistors and op-amps in their active region. The logic gates chapter builds NAND and NOR gates from the inverter. The chapters on power, heat and performance per watt and on transistor scaling return to switching energy, leakage and the structures that replaced the planar MOSFET.

**Further reading.** *The Art of Electronics* by Horowitz and Hill has detailed chapters on bipolar and field-effect transistors. *CMOS VLSI Design* by Weste and Harris is the standard text for the digital side of this chapter.
