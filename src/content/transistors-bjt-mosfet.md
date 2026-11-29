---
title: "Transistors: BJTs, MOSFETs and the switch"
summary: How a BJT and a MOSFET let a small signal control a large current, how to design a transistor switch from real datasheet values, and how a pair of MOSFETs forms the CMOS inverter, the atom of every digital chip.
level: intermediate
minutes: 30
format: lessons
prerequisites: [diodes-leds, power-supplies-regulators]
needs:
  - p-type and n-type silicon | diodes-leds
  - a capacitor stores charge, Q = C × V | capacitors-rc-timing
  - power turns into heat | voltage-current-resistance
  - a diode and its forward voltage | diodes-leds
  - an inductor's voltage spike | capacitors-inductors-rc
  - guaranteed and typical values | reading-datasheets
reviewed: 2026-11-29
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

An AI accelerator is billions of MOSFETs switching billions of times a second. Its speed, power and heat start with how one transistor switches. On a board, the same part lets a microcontroller pin drive a relay (a switch worked by an electromagnet), a motor or a fan.

## What you will be able to do

- Design a transistor switch from datasheet numbers.
- Put the switch on the right side of the load, with a flyback diode for coils.
- Explain the CMOS inverter and why each switch costs C V² of energy.

## A small current steers a big one

A BJT has three legs: base, collector and emitter. A small base current lets a collector current about β times larger flow. β (beta) is the **current gain**; datasheets call the same number h<sub>FE</sub>. Push more base current than the load can use and the transistor **saturates**: it becomes a closed switch.

```figure
id: bjt-output-characteristics
kind: interactive
what: A 2N3904 switching a 12 V, 240 Ω relay coil, with a base-current knob on the schematic, beside the transistor's output curves (collector current 0 to 60 mA against collector-emitter voltage 0 to 12 V, for base currents of 50 to 300 µA). The cutoff, active and saturation regions are shaded, the coil's load line runs from 12 V to 50 mA, and a draggable dot on the load line shows the operating point, its region and the heat in the transistor.
teaches: Where cutoff, active and saturation sit on the output curves, and that a switch must be driven hard enough to reach the saturation corner.
```

<details class="more"><summary>More detail: the BJT, its regions and the 2N3904's numbers</summary>

A BJT is three layers of doped silicon, **NPN** (a thin p-type base between two n-type regions) or **PNP**. In an NPN transistor, current flows from collector to emitter when the base is driven positive relative to the emitter.

In **forward-active** operation the base–emitter junction is forward biased and the base–collector junction reverse biased, and **I<sub>C</sub> ≈ β × I<sub>B</sub>**, where β (also h<sub>FE</sub>) is the current gain. Wikipedia notes β is "typically greater than 50 for small-signal transistors".

- **Cutoff:** both junctions reverse biased; almost no current; the switch is off.
- **Forward-active:** used for amplifiers.
- **Saturation:** both junctions forward biased; V<sub>CE(sat)</sub> is small and the load, not β × I<sub>B</sub>, sets the current.

The base–emitter junction is a diode, so its voltage barely changes with current (0.65 to 0.85 V for the 2N3904 at 10 mA; "0.7 V" is a rule of thumb). You drive a base through a **base resistor**, as you drive an LED.

From the onsemi 2N3904 datasheet (Rev 9, 2021), at 25 °C:

| Item | Value | Condition |
|---|---|---|
| Current gain h<sub>FE</sub> | 100 minimum, 300 maximum | I<sub>C</sub> = 10 mA, V<sub>CE</sub> = 1 V |
| | 30 minimum (no maximum) | I<sub>C</sub> = 100 mA, V<sub>CE</sub> = 1 V |
| V<sub>CE(sat)</sub> | 0.2 V maximum | I<sub>C</sub> = 10 mA, I<sub>B</sub> = 1 mA |
| | 0.3 V maximum | I<sub>C</sub> = 50 mA, I<sub>B</sub> = 5 mA |
| V<sub>BE(sat)</sub> | 0.65 to 0.85 V | I<sub>C</sub> = 10 mA, I<sub>B</sub> = 1 mA |
| | 0.95 V maximum | I<sub>C</sub> = 50 mA, I<sub>B</sub> = 5 mA |
| Continuous collector current | 200 mA | |
| V<sub>CEO</sub> | 40 V | |
| Switching times | t<sub>s</sub> 200 ns, t<sub>f</sub> 50 ns (maximum) | V<sub>CC</sub> = 3 V, I<sub>C</sub> = 10 mA, I<sub>B1</sub> = I<sub>B2</sub> = 1 mA |

**PNP** is the mirror image: emitter at the more positive end, on when the base is pulled below the emitter. On the symbol the arrow is on the emitter, pointing out for NPN and in for PNP. Pinouts differ: the 2N3904 in TO-92 (case 29, style 1) is emitter, base, collector, but other TO-92 parts use other orders, so check the package drawing.

</details>

## Drive the base ten times harder than you need

β differs from part to part (100 to 300 at 10 mA for the 2N3904), so do not design with it. Give the base a tenth of the load current, a **forced gain** of 10, and every part saturates.

```figure
id: bjt-switch-schematic
kind: interactive
what: The relay driver. A 5 V microcontroller pin (4.2 to 5 V) drives a 2N3904 through a base resistor RB, with a 10 kΩ pull-down from base to ground; the collector switches a 12 V, 240 Ω relay coil with a 1N4007 flyback diode across it. A knob under RB drags it through standard values from 100 Ω to 22 kΩ. A bar shows the range of base current RB gives (weakest pin and highest VBE to perfect pin and lowest VBE) against a green window from 5 mA (forced gain 10) to the pin's 20 mA. A panel says whether saturation is guaranteed.
teaches: How to size a base resistor from worst-case datasheet values, and why the base current must be a tenth of the load current, not the load current divided by β.
```

<details class="more"><summary>More detail: the worked relay driver</summary>

Switch a 12 V relay coil of 240 Ω (50 mA) from an ATmega328P pin at 5 V.

1. I<sub>C</sub> = 50 mA, so for forced gain 10, I<sub>B</sub> = 50 / 10 = **5 mA**.
2. The ATmega328P guarantees V<sub>OH</sub> ≥ 4.2 V when sourcing 20 mA at 5 V and 85 °C (Table 30-1). With the 2N3904's maximum V<sub>BE(sat)</sub> of 0.95 V: R<sub>B</sub> ≤ (4.2 − 0.95) / 5 mA = **650 Ω**.
3. Take the E12 value below: **560 Ω**. Worst case I<sub>B</sub> = (4.2 − 0.95) / 560 = 5.8 mA (forced gain 50 / 5.8 = 8.6). Best case (5 − 0.65) / 560 = 7.8 mA, well under the pin's 20 mA.
4. The transistor dissipates at most 0.3 V × 50 mA = 15 mW; the resistor 4.35² / 560 = 34 mW.
5. The coil gets (12 − 0.3) / 240 = 48.8 mA, because V<sub>CE(sat)</sub> takes a little voltage.
6. A **flyback diode** across the coil, because the coil is an inductor.
7. A **pull-down** (10 kΩ is typical) from base to ground keeps the transistor off while the pin floats, for example during reset.

With β = 100 and I<sub>B</sub> = 0.5 mA instead, one part might saturate while another sits in the active region with 1 V or more across it, heating up and starving the coil. The forced gain removes the dependence on β.

</details>

## A voltage on the gate makes a channel

A MOSFET's gate is a plate insulated by a thin oxide. Above the **threshold voltage** it pulls electrons into a channel that joins source to drain. The gate draws no steady current.

```figure
id: mosfet-cross-section
kind: 3d
what: A cutaway of an n-channel enhancement-mode MOSFET. A p-type silicon body, two n+ regions (source on the left, drain on the right) at the top surface, a thin gate oxide layer over the region between them, a polysilicon gate on top, and metal contacts on source, drain and gate. A draggable knob on the gate sets VGS: below threshold there is only a depletion region and no channel; above threshold a thin electron channel under the oxide joins source to drain, with current from drain to source. Channel length L and width W are marked.
teaches: How a gate voltage on an insulated plate pulls electrons to the surface and forms a channel between source and drain, and what L and W are.
```

<details class="more"><summary>More detail: n and p channels, the regions, and the body diode</summary>

A MOSFET has a **gate (G)**, **source (S)**, **drain (D)** and a body, usually joined to the source. In an **n-channel enhancement-mode** device, n-type source and drain sit in a p-type body; with V<sub>GS</sub> = 0 there is no channel ("enhancement": the gate voltage enhances conduction). A **p-channel** device is the complement and turns on when the gate is well *below* the source.

Regions of an n-channel device in the square-law model (Wikipedia's MOSFET article; a simplification that ignores short-channel effects):

- **Cutoff:** V<sub>GS</sub> < V<sub>th</sub>. Only leakage.
- **Triode (linear):** V<sub>DS</sub> < V<sub>GS</sub> − V<sub>th</sub>. I<sub>D</sub> = μC<sub>ox</sub>(W/L) × [(V<sub>GS</sub> − V<sub>th</sub>) V<sub>DS</sub> − V<sub>DS</sub>²/2]. For small V<sub>DS</sub> this is a resistance, R<sub>DS(on)</sub>, which falls as V<sub>GS</sub> rises. A switch lives here.
- **Saturation:** V<sub>DS</sub> ≥ V<sub>GS</sub> − V<sub>th</sub>. I<sub>D</sub> = (μC<sub>ox</sub>/2)(W/L)(V<sub>GS</sub> − V<sub>th</sub>)². Amplifiers live here. "Saturation" means fully on for a BJT but current-source for a MOSFET.

W/L is a design choice: chip designers make a transistor stronger by drawing it wider.

**The body diode.** With the body joined to the source, a PN junction sits between source and drain and conducts when the drain falls a diode drop below the source (IRLZ44N: 1.3 V maximum at 25 A). So a MOSFET alone does not block reverse current.

**Symbols.** The gate line is drawn apart from the channel line (the gap is the oxide). The arrow points in for n-channel and out for p-channel; compact CMOS drawings mark the p-channel gate with a bubble.

</details>

## Past the threshold is not fully on

The threshold is where the channel just starts, at a tiny test current. The on-resistance R<sub>DS(on)</sub> is only promised at the gate voltages the datasheet lists. For the IRLZ44N the lowest is 4 V, so a 3.3 V pin is a gamble.

```figure
id: mosfet-gate-drive
kind: interactive
what: An IRLZ44N switching a 12 V, 2.4 Ω (5 A) load on the low side, with a gate-voltage knob on the schematic, beside a plot of the maximum on-resistance the datasheet guarantees against gate voltage (0 to 12 V). The threshold band (1 to 2 V) and a "no promise" band (2 to 4 V) are shaded; steps mark 35 mΩ at 4 V, 25 mΩ at 5 V and 22 mΩ at 10 V. A draggable line on the plot shares the gate voltage; read-outs give the guaranteed resistance, the heat at 5 A and the temperature rise without a heatsink.
teaches: That crossing the threshold is not the same as being on, how to read R<sub>DS(on)</sub> at your real gate voltage, and what the conduction loss and heating are.
```

<details class="more"><summary>More detail: logic-level parts and a worked 5 A switch</summary>

| Part | V<sub>GS(th)</sub> | R<sub>DS(on)</sub> (maximum) | Notes |
|---|---|---|---|
| IRLZ44N (Infineon, "logic level") | 1.0 to 2.0 V at 250 µA | 0.022 Ω at 10 V, 25 A; 0.025 Ω at 5 V, 25 A; 0.035 Ω at 4 V, 21 A | 55 V, 47 A at 25 °C case (V<sub>GS</sub> = 10 V), V<sub>GS</sub> ±16 V |
| 2N7000 (onsemi) | 0.8 to 3.0 V at 1 mA | 5 Ω at 10 V, 0.5 A; 6 Ω at 4.5 V, 75 mA | 60 V, 200 mA continuous |

The IRLZ44N's headline "0.022 Ω" is at 10 V. The 2N7000 is often called logic-level, but its threshold can reach 3.0 V and its resistance is only guaranteed (6 Ω) at 4.5 V and 75 mA; at 3.3 V nothing is guaranteed.

**A 12 V, 5 A load (2.4 Ω) from a 5 V gate:** R<sub>DS(on)</sub> ≤ 0.025 Ω at 25 °C. Drop 5 × 0.025 = **0.125 V**. Loss 5² × 0.025 = **0.625 W**. With 62 °C/W junction to ambient, the rise is **38.8 °C** without a heatsink; resistance rises as the part warms, so check it in a warm enclosure. Add 10 kΩ from gate to source so the gate cannot float. A BJT would need about 0.5 A of base current for 5 A.

**From 3.3 V?** The threshold (at most 2.0 V) is passed, so the part probably conducts well, but the datasheet says nothing about the resistance. If it were 0.1 Ω (an assumed value) a 1 A load would lose 0.1 W; at 1 Ω it would lose 1 W. Choose a part specified at 2.5 or 3.3 V, or drive the gate higher.

The method: find the **lowest V<sub>GS</sub> at which R<sub>DS(on)</sub> is specified**, compare it with your worst-case gate voltage, and do not design in an unspecified region.

</details>

## The gate needs charge, not current

The gate is a capacitor. Once charged it draws nothing, but each switch must push the gate charge Q<sub>g</sub> into it. The switching time is roughly Q<sub>g</sub> divided by the driver's current.

```figure
id: gate-charge-time
kind: interactive
what: A driver feeding an IRLZ44N gate, drawn with the gate as a capacitor (Qg = 48 nC), and a knob on the gate wire for the driver current (1 mA to 2 A). Below, a log time axis from 10 ns to 100 µs with a bar to the switching time Qg ÷ current; its end can be dragged to ask for a time instead. Markers show a 20 mA microcontroller pin (2.4 µs) and a 0.48 A gate driver (100 ns).
teaches: That a MOSFET gate draws no steady current but needs a pulse of charge each switch, and why fast power switching needs a gate-driver chip.
```

<details class="more"><summary>More detail: gate charge, Miller charge and average current</summary>

For the IRLZ44N the datasheet gives C<sub>iss</sub> = 1700 pF (typical, V<sub>GS</sub> = 0 V, V<sub>DS</sub> = 25 V) and Q<sub>g</sub> = 48 nC (maximum, V<sub>GS</sub> = 5 V, I<sub>D</sub> = 25 A, V<sub>DS</sub> = 44 V). From the ATmega328P's recommended 20 mA per pin: 48 nC / 20 mA = **2.4 µs**. In 100 ns: 48 nC / 100 ns = **0.48 A**, which is why power MOSFETs switched fast get gate-driver chips. About 25 nC of it is the "Miller" charge Q<sub>gd</sub>, spent while the drain voltage moves. Measured at high V<sub>DS</sub> and current, 48 nC is a worst case for a light load.

Gate leakage is tiny (100 nA maximum for the IRLZ44N), but the average gate current is Q<sub>g</sub> × f. Summed over billions of gates in a chip, that charge is a major source of power.

</details>

## Which side of the load, and the flyback diode

A **low-side** n-channel switch sits between load and ground, so a pin drives it directly. A **high-side** p-channel switch turns off only when its gate reaches the supply. A coil, such as a relay or motor, needs a **flyback diode** across it to carry its current at switch-off.

```figure
id: low-high-side-switching
kind: interactive
what: A 12 V, 240 Ω relay coil switched from a 5 V pin, drawn as either a low-side switch (n-channel MOSFET from the coil to ground, 10 kΩ gate pull-down) or a high-side switch (p-channel MOSFET from +12 V to the coil, gate pull-up to +12 V, and a small NPN level shifter driven by the pin). The pin and the flyback diode across the coil are clickable; a toggle removes the level shifter so the pin drives the p-channel gate directly. Moving dashes show the current, including the coil current circulating through the diode at turn-off; without the diode a voltage spike is marked.
teaches: Which transistor type suits each side, why a high-side p-channel switch needs a level shifter when the logic voltage is below the supply, and what the flyback diode does.
```

<details class="more"><summary>More detail: high-side drive, LEDs and coils</summary>

On the low side the load connects to the supply and the transistor pulls its other end to ground; an n-channel MOSFET or NPN suits, because a pin drives it relative to ground. On the high side the load stays at ground when off. A p-channel MOSFET (or PNP) has its source at the supply, so its gate must be pulled to the supply to turn off: a 5 V or 3.3 V pin cannot do that on 12 V without a level-shifting transistor. An n-channel high-side switch needs a gate *above* the supply, which dedicated driver chips provide.

A relay, motor or solenoid is an inductor. When the switch opens, its current must go somewhere: the diode across it (cathode to the more positive end) gives the path. Without it, the voltage across the transistor rises until something breaks down.

To drive LEDs that need more current than a pin should give, put a transistor in series and keep each LED's resistor: the transistor does not limit current.

</details>

## Two MOSFETs make a logic gate

A p-channel pull-up and an n-channel pull-down with joined gates make the **CMOS inverter**, the simplest logic gate: its output is the opposite of its input (high in, low out). In either steady state one of them is off, so almost no current flows from supply to ground.

```figure
id: cmos-inverter
kind: interactive
what: The CMOS inverter schematic (PMOS on top with source at VDD, NMOS below with source at ground, gates tied to Vin, output loaded by CL) beside its voltage transfer characteristic (Vout against Vin, 0 to VDD) with the five regions numbered, and the supply current against Vin below it, peaking at the switching threshold VM. A dot dragged along the transfer curve sets Vin and shades which transistor conducts; a knob on the schematic sets the PMOS-to-NMOS width ratio and moves VM.
teaches: Why only one transistor conducts in each stable state, how the steep transition gives gain and noise margin, and how transistor sizing sets the switching threshold.
```

Each rise and fall of the output turns C V<sub>DD</sub>² of supply energy into heat. Lower the voltage and the cost falls with its square.

```figure
id: switching-energy
kind: interactive
what: An inverter driving a 1 fF load capacitor, with a clickable input and a knob for the supply voltage (0.4 to 1.2 V), beside a plot of energy per cycle C V² against supply voltage with a draggable dot and a dashed reference at 0.8 V (0.64 fJ). A panel shows where the energy of the last transition went (from the supply, stored on the capacitor, heat in the PMOS or NMOS); read-outs give the energy per cycle, the ratio to 0.8 V and the power of 10⁹ such nodes at activity 0.1 and 1 GHz (64 W at 0.8 V).
teaches: That each cycle costs C V² regardless of speed, that all of it ends as heat, and that the cost falls with the square of the supply voltage.
```

<details class="more"><summary>More detail: the transfer curve, noise margins and the power formula</summary>

In the Michigan State notes (7.1 to 7.5), for V<sub>in</sub> below V<sub>tn</sub> the NMOS is cut off and the PMOS in triode, so the output is V<sub>DD</sub>; at the midpoint both are saturated and the current peaks; above V<sub>DD</sub> − |V<sub>tp</sub>| the PMOS is off and the output is 0 V. Leakage leaves a small quiescent current I<sub>DDQ</sub>. The steep middle is gain, which restores clean levels at every stage.

Noise margins come from V<sub>IL</sub> and V<sub>IH</sub>, where the slope is −1: V<sub>NMH</sub> = V<sub>OH</sub> − V<sub>IH</sub>, V<sub>NML</sub> = V<sub>IL</sub> − V<sub>OL</sub>. The switching threshold V<sub>M</sub> (V<sub>out</sub> = V<sub>in</sub>) is V<sub>DD</sub>/2 for matched devices. Holes are slower than electrons (a mobility ratio of about 2 to 3, process-dependent), so the PMOS is drawn wider by about that factor.

Charging C<sub>L</sub> draws Q = C V<sub>DD</sub> from the supply, energy C V<sub>DD</sub>². Half heats the PMOS, half is stored and later heats the NMOS. So P = α C V<sub>DD</sub>² f, with α the activity factor. The energy does not depend on speed. From 0.8 V to 0.6 V: (0.6 / 0.8)² = 0.5625, a 44 % cut.

With assumed values: 1 fF at 0.8 V is 0.64 fJ per cycle; 10⁹ nodes at 1 GHz with α = 0.1 give 0.1 × 10⁹ × 0.64 × 10<sup>−15</sup> × 10⁹ = **64 W**. Not a real chip, but exactly how dynamic power is estimated.

</details>

## Common mistakes

- **Designing with β.** It varies 3 to 1. Use a forced gain of 10.
- **No base resistor.** The base is a diode; wired straight to a pin it burns.
- **Threshold taken as "on".** Read R<sub>DS(on)</sub> at your real gate voltage.
- **A floating gate or base.** Add a pull-down.
- **No flyback diode on a coil.**
- **Mixing up "saturation".** For a BJT it means fully on. For a MOSFET it means acting as a current source; a fully-on MOSFET switch is in another region, called triode.

<details class="more"><summary>More detail: four more traps</summary>

- **Exceeding V<sub>GS</sub> maximum.** 20 V on an IRLZ44N gate (±16 V maximum) can destroy the oxide.
- **Wrong pinout.** TO-92 pin order depends on the part.
- **Ignoring gate charge.** A pin cannot switch a power MOSFET in 100 ns.
- **Expecting a MOSFET to block both ways.** Its body diode conducts when the drain falls below the source.

</details>

## Check yourself

<details><summary>1. A 2N3904 must switch 20 mA for an LED string from a 3.3 V pin that can drive 3 mA. Take its base-emitter drop as at most 0.85 V. Is a single 2N3904 workable, and what base resistor would you choose?</summary>

Forced gain 10 needs I<sub>B</sub> = 20 / 10 = 2 mA, which is within the 3 mA. The resistor takes the pin voltage minus the base-emitter drop (the datasheet gives 0.65 to 0.85 V at 10 mA with 1 mA of base current, so 0.85 V is the worst case): R<sub>B</sub> ≤ (3.3 − 0.85) / 2 mA = 1.2 kΩ, and the E24 value 1.1 kΩ gives (3.3 − 0.85) / 1.1k = 2.2 mA. It works. The 3.3 V is the minimum you can count on only if the pin's guaranteed output-high voltage is that high, so check the pin's datasheet at 2 mA.
</details>

<details><summary>2. Why is a 2N3904 with h<sub>FE</sub> = 200 given I<sub>B</sub> = 1 mA not guaranteed to carry 200 mA?</summary>

The datasheet guarantees h<sub>FE</sub> only as a minimum of 30 at 100 mA, falling at higher current, and a typical figure of 200 is not a guarantee for any particular part. The 2N3904's continuous collector current limit is 200 mA, and at that current the gain is lower than at 10 mA. Also, h<sub>FE</sub> is the active-region ratio. In a circuit with a load that limits the current, the collector current is set by the load, and the transistor is saturated, with I<sub>C</sub> less than β × I<sub>B</sub>.
</details>

<details><summary>3. An n-channel MOSFET has R<sub>DS(on)</sub> = 25 mΩ at the gate voltage you use and carries 8 A. Find the conduction loss and the temperature rise with θ<sub>JA</sub> = 62 °C/W.</summary>

P = I² R = 8² × 0.025 = 1.6 W. The rise is 1.6 × 62 = 99 °C, so at 25 °C ambient the junction would be at 124 °C, below the IRLZ44N's 175 °C limit but hot enough that the resistance (which rises with temperature) and reliability matter. A heatsink, or a lower-resistance part, is called for.
</details>

<details><summary>4. A driver can supply 50 mA to a MOSFET gate whose total gate charge is 30 nC. How long does the gate take to charge, and how much current is needed to switch in 20 ns?</summary>

t = Q / I = 30 nC / 50 mA = 600 ns. For 20 ns, I = 30 nC / 20 ns = 1.5 A. These are rough, since the current falls as the gate voltage rises, but they show why fast power switching needs a gate driver.
</details>

<details><summary>Challenge (uses More detail): 5. A CMOS gate node has C = 2 fF (2 × 10<sup>−15</sup> F) and V<sub>DD</sub> = 0.9 V, and toggles with activity 0.2 (it switches on 20 % of clock cycles) at 2 GHz. What is the dynamic power of that one node, and what happens to it if V<sub>DD</sub> is cut to 0.7 V at the same frequency?</summary>

The power is P = α C V² f, where α (alpha) is the activity. P = 0.2 × 2 × 10<sup>−15</sup> × 0.81 × 2 × 10<sup>9</sup> = 0.648 µW. At 0.7 V: 0.2 × 2 × 10<sup>−15</sup> × 0.49 × 2 × 10<sup>9</sup> = 0.392 µW, a ratio of (0.7 / 0.9)² = 0.605, so about 40 % less. (In real chips a lower voltage also slows the transistors, so the frequency usually falls too.)
</details>

<details><summary>6. In a CMOS inverter with the input held at V<sub>DD</sub>, why is the supply current almost zero, and when is it not?</summary>

With the input high the p-channel transistor is off and the n-channel transistor is on, so the output sits at 0 V and there is no conducting path from V<sub>DD</sub> to ground, only a small leakage current. The supply current is not zero while the input is in transition: near the middle both transistors conduct (at V<sub>in</sub> = V<sub>out</sub> the current is at its maximum, per the Michigan State notes), and current also flows to charge the output capacitance when the output rises.
</details>

## Go deeper

**Build the switch.** A 2N3904, 560 Ω, a 10 kΩ pull-down, a 12 V relay and a 1N4007. Measure V<sub>CE</sub> when on (a few tenths of a volt), then swap R<sub>B</sub> for 22 kΩ and watch V<sub>CE</sub> rise. Repeat with a logic-level MOSFET and scope the gate.

**Read** the Michigan State notes on the CMOS inverter, and the IRLZ44N and 2N3904 datasheets with a pencil (Sources). *The Art of Electronics* (Horowitz and Hill) and *CMOS VLSI Design* (Weste and Harris) go further.

**Next:** amplifiers use transistors in their active region; the logic gates chapter builds NAND and NOR from the inverter.
