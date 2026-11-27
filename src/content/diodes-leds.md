---
title: "Semiconductors: diodes and LEDs"
summary: How a PN junction becomes a one-way valve, why a diode's forward voltage is not a constant 0.7 V, and how to use signal, rectifier, Schottky, Zener and LED diodes, from a rectifier to the protection diodes inside every chip.
level: foundation
minutes: 45
prerequisites: [signals-and-oscilloscope, reading-datasheets, series-parallel-dividers]
reviewed: 2026-11-27
sources:
  - Vishay 1N4148 small-signal fast switching diode datasheet (document 81857, Rev 1.6, 2024) | https://www.vishay.com/docs/81857/1n4148.pdf
  - Vishay 1N4001 to 1N4007 general-purpose rectifier datasheet (document 88503, 2020) | https://www.vishay.com/docs/88503/1n4001.pdf
  - Vishay 1N5817, 1N5818, 1N5819 Schottky rectifier datasheet | https://www.vishay.com/docs/88525/1n5817.pdf
  - Vishay 1N4728A to 1N4761A Zener diode datasheet (document 85816, Rev 2.7, 2024) | https://www.vishay.com/docs/85816/1n4728a.pdf
  - Vishay TLHR540x / TLHY540x 5 mm LED datasheet (document 83012, Rev 2.7, 2024) | https://www.vishay.com/docs/83012/tlhr540x_tlhy540x.pdf
  - Vishay TLHG540x 5 mm green LED datasheet (document 83012) | https://www.vishay.com/docs/83012/tlhg540.pdf
  - Kingbright WP7113PBC/A blue LED datasheet | https://www.kingbrightusa.com/images/catalog/SPEC/WP7113PBC-A.pdf
  - Kingbright WP7113QWC/D white LED datasheet (Rev V.6B, 2023) | https://www.kingbrightusa.com/images/catalog/SPEC/WP7113QWC-D.pdf
  - Texas Instruments SSYA010A, Electrostatic discharge (ESD) (2014) | https://www.ti.com/lit/an/ssya010a/ssya010a.pdf
  - Microchip ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (2020), Section 30.1 | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - p-n junction (depletion region, built-in potential, breakdown) | https://en.wikipedia.org/wiki/P%E2%80%93n_junction
  - Shockley diode equation (ideal diode equation and thermal voltage) | https://en.wikipedia.org/wiki/Shockley_diode_equation
  - Light-emitting diode (recombination, colour and band gap) | https://en.wikipedia.org/wiki/Light-emitting_diode
---

## Why this matters

Every transistor in an AI accelerator is built from the thing this chapter explains: a junction between two differently doped regions of silicon. The diode is that junction on its own, the simplest semiconductor device and the first one that behaves nonlinearly, so it is the right place to learn how semiconductor devices work. The transistor chapters that follow reuse the PN junction, and a MOSFET even contains a diode between its drain and its body.

Diodes also appear in the chips you will design with, not just on the boards. Each signal pin of an integrated circuit is guarded against electrostatic discharge by protection structures, and Texas Instruments' application report on ESD describes a protection scheme with clamps on every I/O pad and across every power supply, so that a static spark of thousands of volts is steered away from the transistors. That is why the ATmega328P datasheet limits the voltage on any pin to between −0.5 V and V<sub>CC</sub> + 0.5 V: beyond that, the protection structures conduct. A designer who cannot read this limit will destroy chips by exceeding it.

On the bench, diodes are what make a mains adapter work, what protect a circuit from a reversed battery, what stop a motor's inductive kick from destroying a transistor, and what make an indicator light. This chapter teaches the physics only as far as it explains these behaviours.

## What you will be able to do

- Explain in plain terms how a PN junction conducts one way, and what the depletion region is.
- Use the exponential diode equation to explain why "0.7 V" is a rule of thumb, and predict how the forward voltage changes with current and temperature.
- Choose between a signal diode, a rectifier, a Schottky diode, a Zener diode and an LED for a job, using datasheet numbers.
- Design an LED current-limiting resistor that works over the full range of the LED's datasheet tolerance.
- Analyse a rectifier, a series reverse-polarity protector, a flyback diode, a clamp and a Zener regulator, with the arithmetic.
- Read a diode's symbol, polarity marks and datasheet, and say where diodes sit inside integrated circuits.

## Core ideas

### From silicon to the PN junction

A **conductor** such as copper has electrons free to move. An **insulator** has none. A **semiconductor** such as silicon is an insulator at absolute zero that conducts a little at room temperature, and, crucially, can have its conductivity controlled by adding small amounts of other elements, a process called **doping**. Silicon's band gap, the energy an electron must gain to become free to conduct, is about 1.1 eV.

Doping with an element that donates extra electrons (such as phosphorus) makes **n-type** silicon, where the mobile charges are negative electrons. Doping with an element that leaves electron vacancies, called **holes**, makes **p-type** silicon, where the mobile charges act as positive holes. Both types are electrically neutral overall; doping adds mobile carriers, not net charge.

A **PN junction** is a p-type region touching an n-type region in one crystal. Electrons diffuse from n into p and holes from p into n, leaving behind fixed charged atoms. This creates a layer near the interface that has lost most of its mobile carriers, the **depletion region**, with an electric field across it that opposes further diffusion. The voltage across that field at equilibrium is the **built-in potential**; in the worked example on the Wikipedia page for the p-n junction, a symmetrically doped junction (10<sup>15</sup> cm<sup>-3</sup> on both sides) has a built-in potential of about 0.59 V, and its value depends on the doping.

- **Forward bias:** connect the positive terminal to the p side (the **anode**) and the negative terminal to the n side (the **cathode**). The applied voltage reduces the barrier, the depletion region narrows, and current flows freely.
- **Reverse bias:** the opposite connection widens the depletion region and only a tiny **leakage current** flows.
- **Breakdown:** at a high enough reverse voltage the junction conducts heavily by avalanche or Zener breakdown. This is destructive if the current is not limited, but reversible if it is, and Zener diodes are made to use it.

```figure
id: pn-junction-bias
kind: diagram
what: Three cross-section drawings of a PN junction. Unbiased: p region (left, with hole symbols) and n region (right, with electron symbols), with the depletion region in the middle shown shaded and its field arrow pointing from n to p. Forward bias: battery positive to the p side, depletion region narrower, arrows of electrons and holes both moving toward the junction and crossing it. Reverse bias: battery positive to the n side, depletion region wider, almost no current. The diode symbol with anode and cathode labelled beneath each.
teaches: Forward bias narrows the depletion region so carriers cross it, reverse bias widens it, and the anode is the p side.
```

### The diode equation and the forward voltage

For a junction in forward bias, the current is described well by the **Shockley ideal diode equation**:

**I = I<sub>S</sub> × (e<sup>V/(n·V<sub>T</sub>)</sup> − 1)**

where I<sub>S</sub> is the reverse saturation current (a property of the particular junction, typically tiny), V<sub>T</sub> = kT/q is the **thermal voltage** (about 25.85 mV at 300 K, per the Wikipedia article on the equation) and n is the ideality factor, typically between 1 and 2. For forward voltages of more than a few V<sub>T</sub>, the "−1" does not matter and the current rises by a factor of 10 for every n × V<sub>T</sub> × ln(10) of voltage. With n = 1 that is 25.85 mV × 2.303 = **59.5 mV per decade of current**. The curve is exponential: a small change in voltage causes a huge change in current.

Two consequences follow.

**There is no single forward voltage.** The voltage across a conducting diode depends on the current. A "silicon diode drops 0.7 V" is a rule of thumb for currents of a few milliamps to tens of milliamps in small-signal diodes. The Vishay 1N4148 datasheet only guarantees that V<sub>F</sub> is at most **1 V at I<sub>F</sub> = 10 mA** (at 25 °C). Reading the datasheet's typical curves (Fig. 1 and Fig. 2, 25 °C, so graph readings with an uncertainty of a few percent of the axis) gives approximately:

| I<sub>F</sub> | Approximate V<sub>F</sub> (1N4148, 25 °C) |
|---|---|
| 0.1 mA | 0.5 V |
| 1 mA | 0.62 V |
| 10 mA | 0.72 V |
| 100 mA | 0.88 V |

Each tenfold step in current from 1 to 10 mA adds about 0.1 V, not the 59.5 mV of the ideal equation. Matching 0.62 V at 1 mA and 0.72 V at 10 mA with the equation gives n = 0.10 V / 59.5 mV = 1.68, and I<sub>S</sub> ≈ 0.6 nA (a fit to graph readings, so approximate). The same fit predicts 0.82 V at 100 mA and the datasheet curve shows about 0.88 V; the extra 0.06 V is the voltage across the diode's own series resistance (roughly 0.6 Ω by this estimate) as the current grows. The ideal equation describes the junction; a real part also has bulk resistance, and at high current that dominates the shape of the curve.

**The forward voltage falls as the diode warms.** For a fixed current, V<sub>F</sub> decreases with temperature. The size depends on the current. Reading the slopes of the 1N4148 datasheet's Fig. 1 (graph readings again, accurate to perhaps ±0.3 mV/°C) gives about −1.2 mV/°C at 100 mA, −1.5 mV/°C at 10 mA, −1.8 mV/°C at 1 mA and −2.2 mV/°C at 0.1 mA. The commonly quoted textbook value for silicon is about −2 mV/°C, which is the right order of magnitude at low currents. At 10 mA, heating the junction from 25 °C to 75 °C lowers V<sub>F</sub> by about 1.5 mV/°C × 50 °C = 75 mV. Kingbright's white LED datasheet lists a temperature coefficient of V<sub>F</sub> of −3.0 mV/°C for that part at 20 mA (measured from −10 °C to 85 °C).

**Reverse leakage rises sharply with temperature.** The 1N4148 datasheet gives a maximum reverse current of 25 nA at 20 V and 25 °C, and 50 µA at 20 V and 150 °C, an increase of 50 µA / 25 nA = 2000 times. Leakage that is negligible at room temperature can matter in hot equipment, and in high-impedance analog circuits.

```figure
id: diode-iv-curve
kind: plot
what: Diode current versus forward voltage, on a logarithmic current axis from 1 µA to 1 A and a linear voltage axis from 0 to 1 V, for the 1N4148 at 25 °C using the approximate datasheet points (0.5 V at 0.1 mA, 0.62 V at 1 mA, 0.72 V at 10 mA, 0.88 V at 100 mA), overlaid with the ideal exponential line (n = 1.68, IS = 0.63 nA) and a second curve shifted left by 75 mV for 75 °C. A small inset shows the same curve on a linear current axis, with the sharp knee.
teaches: On a log scale the diode is almost a straight line (a fixed voltage step per decade of current), on a linear scale it looks like a switch with a knee, and the whole curve moves left as temperature rises.
```

### Diode types and what each is for

| Type | Example part | Key datasheet numbers | Used for |
|---|---|---|---|
| Signal (fast switching) | 1N4148 (Vishay) | V<sub>R</sub> 75 V, I<sub>F</sub> 300 mA continuous, V<sub>F</sub> ≤ 1 V at 10 mA, t<sub>rr</sub> ≤ 4 ns, capacitance ≤ 4 pF | Logic, clamping, small signals, protection |
| Rectifier | 1N4007 (Vishay) | V<sub>RRM</sub> 1000 V, I<sub>F(AV)</sub> 1.0 A, surge 30 A for 8.3 ms, V<sub>F</sub> ≤ 1.1 V at 1 A | Converting AC to DC, reverse-polarity protection |
| Schottky | 1N5819 (Vishay) | V<sub>RRM</sub> 40 V, I<sub>F(AV)</sub> 1.0 A, V<sub>F</sub> ≤ 0.6 V at 1 A, I<sub>R</sub> up to 1 mA at 25 °C | Low-loss rectifying, freewheeling, power OR-ing |
| Zener | 1N4733A (Vishay) | V<sub>Z</sub> 5.1 V ± 5 % at 49 mA, 1.3 W, Z<sub>ZT</sub> 7 Ω typical | Voltage references, clipping |
| LED | TLHR5400 red (Vishay) | V<sub>F</sub> 2 V typical, 3 V max at 20 mA; DC 30 mA max; V<sub>R</sub> 6 V max | Light |

The **rectifier** is a diode scaled for current and reverse voltage (the 1N4007 blocks 1000 V) at the cost of speed: a rectifier is slower to switch off than a 1N4148, which is acceptable at 50 or 60 Hz. The **Schottky diode** uses a metal-semiconductor junction instead of a PN junction, giving a lower forward voltage and very fast switching. The price is higher reverse leakage: the 1N5819 datasheet lists up to 1.0 mA at 25 °C and 10 mA at 100 °C at rated voltage, against 5 µA at 25 °C for the 1N4007. A Schottky diode is the usual choice in switching regulators, where its low drop and speed reduce loss; the TI buck-converter report in the power-supplies chapter recommends Schottky diodes to reduce losses.

A **Zener diode** is designed to operate in reverse breakdown at a well-defined voltage. In the 1N4728A series the voltage is quoted at a test current, with a standard tolerance of ±5 %. Its **dynamic resistance** Z<sub>ZT</sub> says how much the voltage changes with current: for the 1N4733A it is 7 Ω typical at 49 mA, and it is much higher at low current (the datasheet gives 550 Ω at the 1 mA knee).

A **photodiode** is a PN junction that generates a current when light falls on it, and is the receiver in optical links and light sensors. An LED is the reverse: current in, light out.

```figure
id: diode-symbols-markings
kind: diagram
what: A row of five diode symbols with labels, each with the physical part beside it. Signal/rectifier diode: triangle pointing at a bar, anode left, cathode right; the glass or plastic body with a band at the cathode end. Schottky: the bar with bent ends. Zener: the bar with bent ends in a Z shape, with the reverse-breakdown current direction arrow. LED: triangle and bar with two arrows pointing away; a 5 mm LED with a flat on the rim and a shorter lead at the cathode. Photodiode: arrows pointing toward the diode. The current direction (anode to cathode) is drawn on each.
teaches: How to recognise each diode on a schematic and which end of the real part is the cathode.
```

### LEDs

A **light-emitting diode (LED)** is a PN junction built from compound semiconductors in which electrons and holes recombine and release their energy as photons. The photon's energy, and so the colour, is set by the band gap of the material. Light energy in electronvolts is 1239.84 / wavelength in nm, so a 635 nm red photon carries about 1.95 eV and a 468 nm blue photon about 2.65 eV.

That energy is closely tied to the forward voltage: the junction has to be driven hard enough to inject carriers across a band gap of that size, so V<sub>F</sub> is at least roughly the photon energy in volts, and real parts need somewhat more. The datasheets confirm the trend (all at 20 mA and 25 °C):

| LED | Peak wavelength | V<sub>F</sub> typical | V<sub>F</sub> maximum |
|---|---|---|---|
| Vishay TLHR5400 red | 635 nm | 2.0 V | 3 V |
| Vishay TLHY5400 yellow | 585 nm | 2.4 V | 3 V |
| Vishay TLHG5400 green (GaP) | 562 to 575 nm (dominant) | 2.4 V | 3 V |
| Kingbright WP7113PBC/A blue | 468 nm | 3.2 V | 4 V |
| Kingbright WP7113QWC/D white | (phosphor, broad) | 3.3 V | 4.0 V |

Two points follow. First, the spread is large: the red LED's guaranteed maximum is 3 V even though its typical value is 2.0 V, so the forward voltage of a particular LED can differ a lot from the typical number. Second, colour sets the supply you need: a blue or white LED will not light from a 3.3 V supply through a resistor with any margin, as the first example below shows. (The previous chapter used a red LED with V<sub>F</sub> = 1.9 V as a simple model; the datasheet figure for this series is 2.0 V typical, and the method is the same.)

**LED current is what sets the brightness, and an LED needs it limited.** Past its turn-on voltage an LED's current rises exponentially with voltage, so connecting it straight to a supply lets the current run away. The simple fix is a series resistor, and R = (V<sub>supply</sub> − V<sub>F</sub>) / I<sub>F</sub> as in the first chapter. What this chapter adds is that V<sub>F</sub> is a range. Design for the datasheet's range, not the typical value.

**Polarity.** Applying reverse voltage to an LED stops it lighting, and the maximum reverse voltage is low: the Vishay datasheet lists V<sub>R</sub> = 6 V maximum. On a through-hole LED the common convention is a flat on the rim of the lens and the shorter lead at the cathode. This is a convention, not a guarantee, and trimmed leads lose the clue. A multimeter's diode-test setting lights a working LED faintly when the red probe is on the anode.

### Circuits with diodes

**Rectifier.** A diode passes current in one direction. A single diode in series with an AC source gives a **half-wave rectifier**: only the positive half-cycles reach the load. Four diodes arranged as a **bridge** pass both half-cycles in the same direction through the load (**full-wave**); at any moment current goes through two diodes in series, so the output peak is V<sub>peak</sub> − 2V<sub>F</sub>. For a transformer secondary of 12 V RMS, V<sub>peak</sub> = 12 × √2 = 16.97 V. With 1N4007 diodes assuming V<sub>F</sub> of about 1.0 V at about 1 A (the datasheet's maximum is 1.1 V), the peak at the capacitor is about 16.97 − 2 × 1.0 = **14.97 V**. With 1N5819 Schottky diodes at their maximum of 0.6 V at 1 A it would be 16.97 − 1.2 = 15.77 V. The reverse voltage each diode must block is about the peak, 17 V, far below the 1N4007's 1000 V rating. The previous chapter showed the ripple on the smoothing capacitor.

**Series reverse-polarity protection.** One diode in series with the supply conducts when the supply is connected correctly and blocks when it is reversed. The price is its forward voltage and the power it wastes. At 1 A a 1N4007 with V<sub>F</sub> up to 1.1 V wastes up to 1.1 W, and a 1N5819 with up to 0.6 V wastes up to 0.6 W. A cheaper alternative for small supplies is a diode **across** the supply after a fuse: normally it is reverse biased and does nothing; if the supply is reversed it conducts and the fuse blows.

**Flyback (freewheeling) diode.** An inductor such as a relay coil or motor winding resists changes in current: V = L × dI/dt. When a transistor suddenly stops the current, the inductor produces whatever voltage it must to keep it going. With assumed values, a 100 mH coil carrying 100 mA interrupted in 1 µs would develop 0.1 H × 0.1 A / 1 µs = 10 kV, in practice limited by whatever breaks down first, which is usually the switching transistor. A diode connected across the coil, cathode to the supply side, gives the current a path: when the switch opens, the coil voltage reverses, the diode conducts, and the voltage is clamped at about the supply plus one V<sub>F</sub>. For a 12 V relay that is roughly 12.7 V instead of kilovolts. The diode must carry the coil's full current at the instant of turn-off: a 1N4148 rated at 300 mA continuous suits a small relay, and a 1N4007 (1 A average, 30 A surge) suits larger loads. The transistor chapter shows the complete circuit.

**Clamp.** Two diodes from a signal line, one to ground and one to the supply, hold the line within about one V<sub>F</sub> beyond each rail. This is the same structure used inside chips for protection. Note the ATmega328P's absolute-maximum rating of V<sub>CC</sub> + 0.5 V on a pin: a diode to a 5 V rail conducts at about 5 V + 0.6 V, which is already past that limit, so an external clamp needs a Schottky diode (lower V<sub>F</sub>) and a series resistor to limit the current into the clamp, and is a last line of defence, not a way to read a 12 V signal.

**Zener regulator.** A Zener in reverse breakdown holds an approximately constant voltage across it. Put it in parallel with the load and feed it from a higher voltage through a resistor. Example: 12 V input, 1N4733A (5.1 V) and a 10 mA load. Choose a resistor to give about 30 mA in total: R = (12 − 5.1) / 0.030 = 230 Ω, nearest standard (E24) value 220 Ω. Then the resistor current is 6.9 V / 220 Ω = 31.4 mA, the Zener carries 31.4 − 10 = 21.4 mA, and the powers are 5.1 V × 21.4 mA = 109 mW in the Zener and 6.9² / 220 = 216 mW in the resistor (so use a 0.5 W resistor, not a 0.25 W one). If the load is removed, the Zener carries all 31.4 mA and dissipates 160 mW, well inside its 1.3 W rating. The load regulation is set by the dynamic resistance: with Z<sub>ZT</sub> = 7 Ω, a 10 mA change in load current changes the output by roughly 70 mV (it is worse at low Zener current). The efficiency is 5.1 × 0.010 / (12 × 0.0314) = 13.5 %, because the circuit draws 31.4 mA continuously. That is why Zeners are used as references and for light loads, and a regulator from the previous chapter is used for real loads.

**Diode logic and power OR-ing.** Two diodes with their cathodes joined and a resistor to ground form an OR: the output follows the higher input minus one V<sub>F</sub>. The same arrangement lets a board take power from either a USB port or a battery, with the higher source supplying the load and the diode of the other source blocking back-feeding. The voltage lost in each diode is why diodes are no longer used for logic and why power-OR-ing often uses Schottky diodes or transistor circuits.

```figure
id: diode-circuits-gallery
kind: schematic
what: Six small schematics in a grid. (1) Bridge rectifier from a 12 V RMS transformer secondary with four 1N4007 diodes and a smoothing capacitor, with peak values 16.97 V in and 14.97 V out marked. (2) Series reverse-polarity diode on a 12 V input. (3) Relay coil with a flyback diode across it, cathode to the supply, and a switch to ground, with the current path at turn-off in a different colour. (4) A signal line with a series resistor and two clamp diodes to the rails. (5) Zener regulator: 12 V, 220 Ω, 1N4733A, 10 mA load, with currents 31.4 mA, 21.4 mA and 10 mA marked. (6) Two-diode OR with a pull-down resistor.
teaches: How each common diode circuit is drawn, which way the diode points, and where the current flows in each state.
```

### Diodes inside chips

An integrated circuit contains diodes everywhere, some deliberate and some a by-product.

- **ESD protection.** Each I/O pad has protection devices that clamp the pad voltage and steer a static discharge to the ground or supply rails. TI's application report SSYA010A shows a scheme with a primary clamp at the pad, a secondary clamp isolated by a series resistor to protect the gate oxide of the input transistor, and clamps between every supply and ground. In many designs these clamps are diodes (a pair from the pad to each supply rail is a common arrangement), but the exact structure depends on the process and pin type. For you the consequence is the datasheet rule from the start of the chapter: do not drive a pin outside its absolute-maximum range, or current flows through these structures.
- **Body diodes.** A MOSFET has a PN junction between its body and its drain. It conducts when the drain is pushed below the source and in many circuits is used as a freewheeling path. The next chapters cover it.
- **Wells and junction isolation.** The PN junctions used to separate regions of a chip must stay reverse biased. If one becomes forward biased, an unwanted current flows and can set off a destructive condition called latch-up. This is a topic in the later chapters on standard cells and physical design.
- **Temperature sensors.** The voltage-temperature relation of a junction described above, with a slope of a few mV/°C, is the basis of simple on-chip temperature sensing.

## How to read a diode datasheet

Use the 1N4148 and the 1N4007 as practice.

1. **Pick the right type first.** The title and features say whether it is a signal, rectifier, Schottky or Zener part. The 1N4148's "extreme fast switches" and the 1N4007's "general purpose rectification" tell you what each is for.
2. **Absolute maximum ratings.** Reverse voltage and forward current. For the 1N4148: V<sub>R</sub> 75 V, V<sub>RRM</sub> 100 V, I<sub>F</sub> 300 mA, I<sub>F(AV)</sub> 150 mA, surge 2 A for 1 µs. Note the difference between continuous (I<sub>F</sub>), average (I<sub>F(AV)</sub>) and repetitive peak (I<sub>FRM</sub>) forward current, and which applies to your waveform.
3. **Electrical characteristics, with conditions.** V<sub>F</sub> at a stated current (1 V max at 10 mA for the 1N4148; 1.1 V max at 1.0 A for the Vishay 1N4007 and 1.0 V for the Diodes Inc. version: two makers, two numbers, so name the maker). Leakage current at a stated voltage and temperature. Capacitance (4 pF for the 1N4148 at 0 V, 1 MHz) and reverse recovery time (4 ns maximum for the 1N4148).
4. **The curves.** Find forward voltage versus current (Fig. 2 for the 1N4148, on a log current axis) and versus temperature (Fig. 1). These are typical values, not guaranteed ones.
5. **Marking.** The package drawing shows the cathode band. For the 1N4148 and the 1N4007 the band is at the cathode end.
6. **For an LED:** the forward voltage at the test current, the maximum DC current (30 mA for the TLHR5400, at ambient up to 65 °C), the maximum reverse voltage (6 V), the luminous intensity at the test current, and the viewing angle.

## Worked example: an LED resistor that works for any part

**Case A: a red LED from the 5 V supply.** Take the Vishay TLHR5400 (V<sub>F</sub> 2.0 V typical, 3 V maximum at 20 mA) and a 330 Ω resistor.

- With V<sub>F</sub> = 2.0 V: I = (5 − 2.0) / 330 = **9.1 mA**.
- With V<sub>F</sub> = 3.0 V (the maximum): I = (5 − 3.0) / 330 = **6.1 mA**.

The brightness varies by about 1.5 times between the extremes, and the LED is always within its 30 mA limit. Resistor power at 9.1 mA is 0.0091² × 330 = 27 mW, which any resistor handles. If you want 10 mA at typical V<sub>F</sub>, R = (5 − 2.0) / 0.010 = 300 Ω, and the nearest E24 value is 300 Ω.

**Case B: a blue LED from a 3.3 V supply.** Take the Kingbright WP7113PBC/A blue LED (V<sub>F</sub> 3.2 V typical, 4 V maximum at 20 mA, with ±0.1 V on the typical).

- The headroom for the resistor at typical V<sub>F</sub> is 3.3 − 3.2 = 0.1 V. For 10 mA that needs R = 0.1 / 0.010 = 10 Ω, and a 0.1 V change in V<sub>F</sub> (inside the datasheet's own ±0.1 V) swings the current from 0 to 20 mA.
- At the datasheet maximum V<sub>F</sub> of 4 V, which is more than the 3.3 V supply, there is no current at all.

So the circuit is not reliable: the LED current depends almost entirely on which part you received and on its temperature. The options are a higher supply (at 5 V, R = (5 − 3.2) / 0.010 = 180 Ω gives 10 mA at typical V<sub>F</sub> and 5.6 mA at V<sub>F</sub> = 4 V), or a constant-current LED driver that raises the voltage as needed.

**Case C: temperature.** A hot LED's V<sub>F</sub> falls. With the white LED's −3.0 mV/°C, a 50 °C rise lowers V<sub>F</sub> by 0.15 V, which, at 5 V through 180 Ω, raises the current by 0.15 / 180 = 0.83 mA. With enough resistor voltage this stays small, which is another reason to keep a few volts across the resistor.

```figure
id: led-resistor-sweep
kind: interactive
what: A slider-driven plot of LED current against the actual forward voltage of the LED, for a chosen supply voltage (3.3, 5, 9 or 12 V) and resistor value. The x axis is V_F from 1.5 V to 4.5 V, the y axis is current in mA from 0 to 40, with the datasheet's typical and maximum V_F marked for red (2.0 and 3.0 V) and blue (3.2 and 4.0 V) LEDs, a horizontal line at the 30 mA DC limit, and a readout of the current at the selected V_F. Preset buttons set the cases from the worked example (5 V and 330 Ω with the red LED, 3.3 V and 10 Ω with the blue LED, 5 V and 180 Ω with the blue LED).
teaches: The LED's current is set by the small difference between the supply and V_F, so a resistor with little voltage across it gives wildly varying current, while one with a few volts across it gives a stable one.
```

## Common mistakes

- **Treating 0.7 V as a law.** It depends on current, temperature and the diode. Use the datasheet's V<sub>F</sub> at your current, and the maximum for worst-case design.
- **No resistor with an LED.** The current is set only by the exponential I–V curve and the supply's strength, which is the way to burn out an LED or the pin that drives it.
- **Designing the LED resistor for the typical V<sub>F</sub> only.** Check the maximum V<sub>F</sub> against the supply, as in the blue LED example.
- **Reversing an LED or diode.** An LED's reverse rating is only 6 V in the Vishay datasheet, so a reversed LED on a 9 V or 12 V supply can be damaged. Check the cathode.
- **A rectifier where speed matters, or a signal diode where current matters.** A 1N4148 handles 150 mA average, not an amp; a 1N4007 is slow to switch off.
- **Forgetting that Schottky diodes leak.** The 1N5819's leakage can be up to 10 mA at 100 °C at its rated voltage. That matters at high temperature and in high-impedance circuits.
- **Using a Zener as a power supply.** It wastes current permanently and its voltage moves with the load.
- **No flyback diode on an inductive load,** or a diode that cannot carry the coil current.
- **Ignoring absolute maxima on chip pins.** Exceeding V<sub>CC</sub> + 0.5 V on an ATmega328P pin pushes current through its internal protection structures.
- **Assuming two makers' datasheets for the same part number agree.** The two 1N4007 datasheets used here differ (1.0 V and 1.1 V maximum V<sub>F</sub>, and 8 pF and 15 pF capacitance), and the Diodes Inc. datasheet marks the series as not recommended for new designs. Check the maker's sheet for the part you buy.

## Check yourself

<details><summary>1. A 1N4148 at 25 °C conducts 10 mA and drops about 0.72 V. About what will the drop be at 1 mA, and why is the change not 0.72 V / 10?</summary>

About 0.62 V, from the datasheet curve (and 0.1 V less than at 10 mA). The relationship between voltage and current is exponential: each factor of 10 in current changes the voltage by a roughly fixed step (59.5 mV per decade for an ideal junction, about 100 mV for this diode over this range), not in proportion to the current.
</details>

<details><summary>2. A green LED (V<sub>F</sub> 2.4 V typical, 3 V maximum) is driven from 5 V through 220 Ω. What range of current can you expect from the datasheet's V<sub>F</sub> values, and is it safe for a 30 mA LED?</summary>

At 2.4 V: (5 − 2.4) / 220 = 11.8 mA. At 3 V: (5 − 3) / 220 = 9.1 mA. If a part had a V<sub>F</sub> lower than typical, the current would be a bit higher, still well below 30 mA, so it is safe. The range is only about 9 to 12 mA because there are several volts across the resistor.
</details>

<details><summary>3. A diode bridge fed from a 24 V RMS transformer winding uses 1N4007 diodes. What is the peak voltage the bridge delivers to the smoothing capacitor (assume V<sub>F</sub> = 1.0 V per diode), and what reverse voltage must each diode withstand?</summary>

V<sub>peak</sub> = 24 × √2 = 33.94 V. The output peak is 33.94 − 2 × 1.0 = 31.94 V. Each diode blocks about the peak voltage, 34 V, which is far below the 1N4007's 1000 V rating.
</details>

<details><summary>4. A relay coil draws 80 mA from 12 V. You add a 1N4148 across it as a flyback diode. Is the diode adequate, and what voltage appears at the transistor's collector or drain when the relay switches off?</summary>

The coil current of 80 mA is well within the 1N4148's 300 mA continuous rating, and the flyback current starts at 80 mA at turn-off and decays, so the diode is adequate. The voltage at the switched end of the coil is clamped to the supply plus the diode's forward voltage at 80 mA, about 12 V + 0.85 V = 12.85 V (reading about 0.85 V at 80 mA from the datasheet curve, which gives 0.72 V at 10 mA and 0.88 V at 100 mA). The transistor must be rated for well above that.
</details>

<details><summary>5. Why can a Schottky diode not simply replace every 1N4007 in a mains rectifier?</summary>

Voltage rating and leakage. The 1N5819 is rated for 40 V repetitive peak reverse voltage, and mains rectification needs hundreds of volts of blocking (the 1N4007 is rated 1000 V). Schottky diodes with high voltage ratings exist but their drop and leakage advantages shrink, and the leakage of the 1N5819 (up to 1.0 mA at 25 °C) is far higher than the 1N4007's 5 µA.
</details>

<details><summary>6. You design a Zener regulator for 5.1 V from a 9 V supply with a load of 0 to 20 mA, and you want at least 5 mA left in the Zener at full load. Choose the resistor, and check the Zener's worst-case power.</summary>

The resistor must supply 20 mA + 5 mA = 25 mA at 9 V in, so R = (9 − 5.1) / 0.025 = 156 Ω, and the next lower standard value of 150 Ω gives 3.9 V / 150 Ω = 26 mA. At no load the Zener carries all 26 mA: 5.1 V × 26 mA = 133 mW, far below its 1.3 W rating. The resistor dissipates 3.9² / 150 = 101 mW. Choosing the lower value (150 Ω) keeps the Zener current at least 5 mA at full load (6 mA).
</details>

## Go deeper

**Measure the curve.** Take a 1N4148, a resistor of 1 kΩ and a variable supply, and measure the voltage across the diode at 0.1 mA, 1 mA and 10 mA (set the current by measuring the voltage across the resistor, so that I = V<sub>R</sub> / R). Plot V<sub>F</sub> against log current and compare the step per decade with the 59.5 mV ideal figure and the datasheet. Warm the diode gently with your fingers (do not overheat it) and watch V<sub>F</sub> fall, a temperature effect you can see on a multimeter.

**Build the examples.** An LED with a 330 Ω resistor from 5 V, measuring the current with a multimeter in series, then the same with two different LED colours. Then a 1N4007 bridge with a transformer you trust, or a bench AC supply, only with a certified, isolated source: do not experiment with mains.

**Read next.** The ESD overview from Texas Instruments (SSYA010A) is short and shows how chips protect their pins. Vishay's and Kingbright's LED datasheets show how manufacturers specify forward voltage, intensity and viewing angle.

**Where this goes next.** The transistor chapter builds on the PN junction: a bipolar transistor is two junctions, and a MOSFET has a built-in body diode. The logic gates chapter shows how pairs of transistors replace diode logic, and later chapters on design for silicon return to ESD protection and latch-up.

**Further reading.** *The Art of Electronics* by Horowitz and Hill covers diodes, rectifiers, Zener references and LED circuits in its early chapters.
