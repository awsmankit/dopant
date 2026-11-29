---
title: "Semiconductors: diodes and LEDs"
summary: How a PN junction becomes a one-way valve, why a diode's forward voltage is not a constant 0.7 V, and how to use signal, rectifier, Schottky, Zener and LED diodes, from a rectifier to the protection diodes inside every chip.
level: foundation
minutes: 25
format: lessons
prerequisites: [signals-and-oscilloscope, reading-datasheets, series-parallel-dividers]
needs:
  - why an LED needs a resistor | voltage-current-resistance
  - exponential growth and log axes | numbers-for-electronics
  - RMS and peak voltage | waves-and-frequency
  - reading a datasheet graph | reading-datasheets
  - an inductor resists a change in current | capacitors-inductors-rc
reviewed: 2026-11-29
sources:
  - Vishay 1N4148 small-signal fast switching diode datasheet (document 81857, Rev 1.6, 2024) | https://www.vishay.com/docs/81857/1n4148.pdf
  - Vishay 1N4001 to 1N4007 general-purpose rectifier datasheet (document 88503, 2020) | https://www.vishay.com/docs/88503/1n4001.pdf
  - Diodes Incorporated 1N4001 to 1N4007 datasheet (DS28002 Rev 11-3, 2024) | https://www.diodes.com/assets/Datasheets/ds28002.pdf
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

Every transistor in an AI accelerator is built from PN junctions, and every chip pin is guarded by protection diodes. On the bench, diodes turn AC into DC, block a reversed battery and light indicators. A diode is one junction on its own.

## What you will be able to do

- Explain why a diode conducts one way, and why "0.7 V" is only a rule of thumb.
- Size an LED's resistor for the worst-case part, not the typical one.
- Recognise each diode type, find its cathode, and say what it is for.

## A one-way valve made of silicon

Silicon is a **semiconductor**: it barely conducts until a few other atoms are mixed in. Add one kind and it is **n-type**, with spare electrons; add another and it is **p-type**, with gaps that act as positive charges. A diode joins p-type silicon (the **anode**) to n-type silicon (the **cathode**). Electrons and gaps are both **carriers** of current. Put + on the anode and the barrier between them (the **depletion region**) shrinks, so current flows. Turn the battery round and the barrier widens: almost nothing flows.

```figure
id: pn-junction-bias
kind: interactive
what: A cross-section of a PN junction, p side (anode, with hole symbols) on the left and n side (cathode, with electron symbols) on the right, with the shaded depletion region and its field arrow between them, a diode symbol beneath and a battery in the loop. A knob on a track sets the battery from 5 V reverse to 0.5 V forward; the depletion width, the barrier, the carriers crossing and the current of a 1N4148 at that voltage update as it moves.
teaches: Forward bias narrows the depletion region so carriers cross it, reverse bias widens it, and the anode is the p side.
```

<details class="more"><summary>More detail: doping and breakdown</summary>

A **conductor** such as copper has electrons free to move; an **insulator** has none. A **semiconductor** such as silicon conducts a little at room temperature, and its conductivity can be controlled by adding small amounts of other elements, called **doping**. Silicon's band gap, the energy an electron must gain to become free to conduct, is about 1.1 eV.

Doping with an element that donates extra electrons (such as phosphorus) makes **n-type** silicon, where the mobile charges are electrons. Doping with an element that leaves vacancies, called **holes**, makes **p-type** silicon, where the mobile charges act as positive holes. Both stay electrically neutral overall: doping adds mobile carriers, not net charge.

Where p meets n, electrons diffuse into p and holes into n, leaving fixed charged atoms behind. That layer, emptied of mobile carriers, is the **depletion region**, and its field opposes further diffusion. The voltage across it at equilibrium is the **built-in potential**; for the symmetric junction on the Wikipedia p-n junction page (10<sup>15</sup> cm<sup>-3</sup> on both sides) it is about 0.59 V, and it depends on the doping.

- **Forward bias** (+ on the anode) lowers the barrier; the region narrows and current flows freely.
- **Reverse bias** widens the region; only a tiny **leakage current** flows.
- **Breakdown:** at a high enough reverse voltage the junction conducts heavily by avalanche or Zener breakdown. It is destructive if the current is not limited and reversible if it is; Zener diodes are made to use it.

</details>

## There is no single forward voltage

A diode's current grows exponentially with voltage: for the 1N4148, each tenfold rise in current costs only about 0.1 V more. So its voltage depends on the current, and on temperature.

```figure
id: diode-iv-curve
kind: interactive
what: Forward current of a 1N4148 on a log axis from 1 µA to 1 A against forward voltage from 0 to 1 V, with the datasheet readings (0.5 V at 0.1 mA, 0.62 V at 1 mA, 0.72 V at 10 mA, 0.88 V at 100 mA) as open circles, the fitted curve, the ideal exponential line without series resistance, and a 75 °C curve 75 mV to the left. A draggable dot on the curve shows the voltage and current and draws the step to ten times that current; an inset shows the same curve on a linear current axis.
teaches: On a log scale the diode is almost a straight line (a fixed voltage step per decade of current), on a linear scale it looks like a switch with a knee, and the whole curve moves left as temperature rises.
```

<details class="more"><summary>More detail: the diode equation and temperature</summary>

The **Shockley ideal diode equation** describes a junction in forward bias:

**I = I<sub>S</sub> × (e<sup>V/(n·V<sub>T</sub>)</sup> − 1)**

I<sub>S</sub> is the reverse saturation current (tiny, and a property of the junction), V<sub>T</sub> = kT/q is the **thermal voltage** (about 25.85 mV at 300 K) and n is the ideality factor, typically 1 to 2. Above a few V<sub>T</sub> the current rises tenfold for every n × V<sub>T</sub> × ln(10) of voltage: with n = 1, 25.85 mV × 2.303 = **59.5 mV per decade**.

"A silicon diode drops 0.7 V" is a rule of thumb for small-signal diodes at a few to tens of milliamps. The Vishay 1N4148 datasheet only guarantees V<sub>F</sub> ≤ **1 V at 10 mA** (25 °C). Its typical curves (graph readings, a few percent uncertain) give:

| I<sub>F</sub> | Approximate V<sub>F</sub> (1N4148, 25 °C) |
|---|---|
| 0.1 mA | 0.5 V |
| 1 mA | 0.62 V |
| 10 mA | 0.72 V |
| 100 mA | 0.88 V |

Fitting 0.62 V at 1 mA and 0.72 V at 10 mA gives n = 0.10 V / 59.5 mV = 1.68 and I<sub>S</sub> ≈ 0.6 nA. That fit predicts 0.82 V at 100 mA; the extra 0.06 V on the datasheet curve is the diode's own series resistance (roughly 0.6 Ω by this estimate), which dominates at high current.

**Hotter means lower V<sub>F</sub>.** The slopes of the 1N4148's Fig. 1 give about −1.2 mV/°C at 100 mA, −1.5 mV/°C at 10 mA, −1.8 mV/°C at 1 mA and −2.2 mV/°C at 0.1 mA (±0.3 mV/°C or so). The textbook −2 mV/°C for silicon is the right order at low current. At 10 mA, heating from 25 °C to 75 °C lowers V<sub>F</sub> by about 1.5 × 50 = 75 mV. Kingbright's white LED datasheet lists −3.0 mV/°C at 20 mA.

**Leakage rises sharply with temperature.** The 1N4148's maximum reverse current at 20 V is 25 nA at 25 °C and 50 µA at 150 °C: 2000 times more.

</details>

## Colour sets the forward voltage

Light comes in tiny packets called photons. Bluer light carries more energy per photon, so a bluer LED needs more voltage. Each LED also varies from part to part, up to its datasheet maximum.

```figure
id: led-colour-vf
kind: interactive
what: Five rows (red, yellow, green, blue, white LED) on one voltage axis from 1.5 to 6 V. Each row marks the photon energy as a diamond (none for white), the typical forward voltage as a dot and a bar up to the datasheet maximum, all at 20 mA. An orange supply line is dragged across the rows; each row says how much voltage is left for the series resistor, for the typical and the worst-case part, and turns red where the supply falls short.
teaches: Forward voltage rises with photon energy (bluer light needs more), the maximum can be well above the typical value, and a 3.3 V supply leaves blue and white LEDs no reliable room for a resistor.
```

<details class="more"><summary>More detail: photon energy and datasheets</summary>

A **light-emitting diode (LED)** is a PN junction of compound semiconductors in which electrons and holes recombine and release their energy as photons. The band gap of the material sets the photon energy, and so the colour. Photon energy in electronvolts is 1239.84 / wavelength in nm: a 635 nm red photon carries about 1.95 eV and a 468 nm blue one about 2.65 eV. The junction must be driven hard enough to push carriers across a band gap that size, so V<sub>F</sub> is at least roughly the photon energy in volts, and real parts need somewhat more.

| LED (20 mA, 25 °C) | Peak wavelength | V<sub>F</sub> typical | V<sub>F</sub> maximum |
|---|---|---|---|
| Vishay TLHR5400 red | 635 nm | 2.0 V | 3 V |
| Vishay TLHY5400 yellow | 585 nm | 2.4 V | 3 V |
| Vishay TLHG5400 green (GaP) | 562 to 575 nm (dominant) | 2.4 V | 3 V |
| Kingbright WP7113PBC/A blue | 468 nm | 3.2 V | 4 V |
| Kingbright WP7113QWC/D white | (phosphor, broad) | 3.3 V | 4.0 V |

The spread is large: the red LED's guaranteed maximum is 3 V although its typical value is 2.0 V.

**Polarity.** A reversed LED does not light, and its reverse rating is low: the Vishay datasheet gives V<sub>R</sub> = 6 V maximum. A multimeter's diode-test setting lights a working LED faintly when the red probe is on the anode.

</details>

## Give the resistor a few volts

An LED's current is limited by a series resistor: I = (V<sub>supply</sub> − V<sub>F</sub>) / R. If only a little voltage is left for the resistor, the part-to-part spread of V<sub>F</sub> swings the current wildly.

```figure
id: led-resistor-sweep
kind: interactive
what: An LED circuit (supply, resistor R, LED) beside a plot of LED current against the LED's actual forward voltage from 1.5 to 4.5 V. Knobs on the circuit drag the supply and the resistor; a dot on the load line is dragged to try LEDs with different forward voltages. Shaded bands mark the typical-to-maximum range for red (2.0 to 3.0 V) and blue (3.2 to 4.0 V) LEDs, with a 30 mA limit line. Presets set the worked cases: red at 5 V with 330 Ω, blue at 3.3 V with 10 Ω, and blue at 5 V with 180 Ω.
teaches: The LED's current is set by the small difference between the supply and V_F, so a resistor with little voltage across it gives wildly varying current, while one with a few volts across it gives a stable one.
```

<details class="more"><summary>More detail: three worked cases</summary>

**Red LED from 5 V.** Vishay TLHR5400 (V<sub>F</sub> 2.0 V typical, 3 V maximum at 20 mA) with 330 Ω: (5 − 2.0) / 330 = **9.1 mA** for a typical part and (5 − 3.0) / 330 = **6.1 mA** for a worst-case part. Brightness varies about 1.5 times, always within the 30 mA limit, and the resistor dissipates 0.0091² × 330 = 27 mW. For 10 mA at typical V<sub>F</sub>, R = (5 − 2.0) / 0.010 = 300 Ω, an E24 value.

**Blue LED from 3.3 V.** Kingbright WP7113PBC/A (3.2 V typical, 4 V maximum, ±0.1 V on the typical). Only 3.3 − 3.2 = 0.1 V is left; 10 mA needs R = 0.1 / 0.010 = 10 Ω, and a 0.1 V change in V<sub>F</sub> swings the current from 0 to 20 mA. A 4 V part, above the supply, gets no current at all. Fix it with a higher supply (at 5 V, 180 Ω gives (5 − 3.2) / 180 = 10 mA typical and 5.6 mA at 4 V) or a constant-current LED driver.

**Temperature.** A hot LED's V<sub>F</sub> falls: at −3.0 mV/°C, a 50 °C rise lowers it by 0.15 V, which at 5 V through 180 Ω raises the current by 0.15 / 180 = 0.83 mA. A few volts across the resistor keeps that small.

</details>

## Pick the right diode, and find its cathode

Every diode symbol is an arrow pointing at a bar: current flows the way the arrow points, and the bar is the cathode. On the part, a band marks the cathode; on an LED, the flat and the short leg.

```figure
id: diode-symbols-markings
kind: interactive
what: Six clickable tiles with the symbols of a signal diode, rectifier, Schottky (bar with hooked ends), Zener (bar with bent ends), LED (arrows out) and photodiode (arrows in). The chosen type is shown large with anode, cathode and current direction labelled, above a drawing of the real part (glass or black body with a band, or a 5 mm LED with a flat rim and a short leg), some drawn flipped. The learner clicks the end they think is the cathode and is told whether it is right; a panel gives the part's key datasheet numbers and its use.
teaches: How to recognise each diode on a schematic, which end of the real part is the cathode, and what each type is for.
```

<details class="more"><summary>More detail: the types, and reading a datasheet</summary>

| Type | Example part | Key datasheet numbers | Used for |
|---|---|---|---|
| Signal (fast switching) | 1N4148 (Vishay) | V<sub>R</sub> 75 V, I<sub>F</sub> 300 mA continuous, V<sub>F</sub> ≤ 1 V at 10 mA, t<sub>rr</sub> ≤ 4 ns, capacitance ≤ 4 pF | Logic, clamping, small signals, protection |
| Rectifier | 1N4007 (Vishay) | V<sub>RRM</sub> 1000 V, I<sub>F(AV)</sub> 1.0 A, surge 30 A for 8.3 ms, V<sub>F</sub> ≤ 1.1 V at 1 A | Converting AC to DC, reverse-polarity protection |
| Schottky | 1N5819 (Vishay) | V<sub>RRM</sub> 40 V, I<sub>F(AV)</sub> 1.0 A, V<sub>F</sub> ≤ 0.6 V at 1 A, I<sub>R</sub> up to 1 mA at 25 °C | Low-loss rectifying, freewheeling, power OR-ing |
| Zener | 1N4733A (Vishay) | V<sub>Z</sub> 5.1 V ± 5 % at 49 mA, 1.3 W, Z<sub>ZT</sub> 7 Ω typical | Voltage references, clipping |
| LED | TLHR5400 red (Vishay) | V<sub>F</sub> 2 V typical, 3 V max at 20 mA; DC 30 mA max; V<sub>R</sub> 6 V max | Light |

A **rectifier** is scaled for current and reverse voltage at the cost of speed: slower to switch off than a 1N4148, which is fine at 50 or 60 Hz. A **Schottky diode** uses a metal-semiconductor junction for a lower forward voltage and very fast switching; the price is leakage (the 1N5819 lists up to 1.0 mA at 25 °C and 10 mA at 100 °C at rated voltage, against 5 µA at 25 °C for the 1N4007). It is the usual choice in switching regulators. A **Zener diode** works in reverse breakdown at a defined voltage, ±5 % in the 1N4728A series; its **dynamic resistance** says how much the voltage moves with current (7 Ω typical at 49 mA for the 1N4733A, 550 Ω at the 1 mA knee). A **photodiode** is a junction that makes a current when light falls on it: the receiver in optical links and light sensors.

**Reading a datasheet** (try the 1N4148 and 1N4007):

1. **Type first.** "Extreme fast switches" (1N4148) or "general purpose rectification" (1N4007).
2. **Absolute maximum ratings.** For the 1N4148: V<sub>R</sub> 75 V, V<sub>RRM</sub> 100 V, I<sub>F</sub> 300 mA, I<sub>F(AV)</sub> 150 mA, surge 2 A for 1 µs. Continuous, average and repetitive-peak current are different limits.
3. **Characteristics, with conditions.** V<sub>F</sub> at a stated current: 1.1 V max at 1.0 A for the Vishay 1N4007, 1.0 V for the Diodes Inc. version. Two makers, two numbers, so name the maker. Then leakage, capacitance and reverse recovery time.
4. **Curves.** V<sub>F</sub> against current and temperature: typical, not guaranteed.
5. **Marking.** The package drawing shows the cathode band.
6. **For an LED:** V<sub>F</sub> at the test current, maximum DC current (30 mA for the TLHR5400, ambient up to 65 °C), maximum reverse voltage, intensity and viewing angle.

</details>

## A bridge turns AC into DC

Four diodes steer both halves of an AC wave through the load in the same direction. Two diodes conduct at a time, so the output peaks two diode drops below the input. Each diode that is off must block about the input's peak voltage.

```figure
id: bridge-rectifier
kind: interactive
what: A plot of one cycle of a 12 V RMS input (peak 16.97 V, dashed) and the bridge output (solid, peak 14.97 V with 1N4007 diodes or 15.77 V with 1N5819), beside a bridge schematic of four diodes D1 to D4 in two columns with the AC source between them and the load on the right. A dot is dragged along the input wave; the two conducting diodes light up, the input terminals show + and −, and moving dashes show the current always going down through the load. A switch chooses 1N4007 or 1N5819 diodes.
teaches: A bridge sends both half-cycles through the load the same way, two diodes conduct at a time, and the output loses two forward voltages.
```

<details class="more"><summary>More detail: other diode circuits</summary>

**Rectifier.** One diode in series with an AC source is a **half-wave rectifier**: only the positive half-cycles reach the load. A **bridge** is **full-wave**. For 12 V RMS, V<sub>peak</sub> = 12 × √2 = 16.97 V. With 1N4007s at about 1.0 V each (datasheet maximum 1.1 V at 1 A) the peak at the capacitor is 16.97 − 2 × 1.0 = **14.97 V**; with 1N5819 Schottky diodes at their 0.6 V maximum, 16.97 − 1.2 = 15.77 V. Each diode blocks about the peak, 17 V, far below the 1N4007's 1000 V. Smoothing the bumps with a capacitor is covered in the power-supplies chapter.

**Reverse-polarity protection.** A diode in series with the supply blocks a reversed battery, at the price of its drop: at 1 A a 1N4007 wastes up to 1.1 W and a 1N5819 up to 0.6 W. For small supplies, a diode **across** the supply after a fuse costs nothing in normal use; reversed, it conducts and the fuse blows.

**Zener regulator.** A Zener in reverse breakdown, fed through a resistor, holds a roughly constant voltage. From 12 V with a 1N4733A (5.1 V) and a 10 mA load, aim for about 30 mA: R = (12 − 5.1) / 0.030 = 230 Ω, nearest E24 220 Ω. The resistor carries 6.9 / 220 = 31.4 mA, the Zener 21.4 mA (109 mW) and the resistor dissipates 6.9² / 220 = 216 mW, so use a 0.5 W part. With no load the Zener takes 160 mW, inside its 1.3 W. With Z<sub>ZT</sub> = 7 Ω a 10 mA load change moves the output about 70 mV. Efficiency is 5.1 × 0.010 / (12 × 0.0314) = 13.5 %: fine for a reference, not for a real load.

**Diode OR.** Two diodes with joined cathodes and a resistor to ground output the higher input minus one V<sub>F</sub>. The same idea lets a board run from USB or a battery without back-feeding; the lost voltage is why power OR-ing often uses Schottky diodes or transistor circuits.

</details>

## Diodes guard every chip pin

Each chip pin has clamp diodes to the supply and to ground. Push the pin one diode drop past a rail and a clamp conducts, but by then the pin is already past its rated limit.

```figure
id: pin-clamp-diodes
kind: interactive
what: A voltage source driving a chip pin through a 10 kΩ resistor; inside a dashed chip outline, one diode runs from the pin up to the 5 V supply and one from ground up to the pin, then on to the input circuit. A voltage ruler from −3 to 12 V shows the pin's safe range (−0.5 to 5.5 V, the ATmega328P's absolute maximum); its orange dot sets the driven voltage, and a marker shows where the pin actually sits. Past about 5.6 V or below −0.6 V the matching clamp lights and the clamp current is shown.
teaches: Clamp diodes hold a pin about one diode drop beyond a rail and carry the excess current into the rail, so they protect against sparks but are not a way to connect a higher voltage.
```

<details class="more"><summary>More detail: ESD, latch-up and flyback diodes</summary>

- **ESD protection.** TI's report SSYA010A shows a scheme with a primary clamp at the pad, a secondary clamp behind a series resistor to protect the input transistor's gate oxide, and clamps between every supply and ground. Many designs use diodes (a pair from the pad to each rail is common), but the structure depends on the process and pin type. The ATmega328P datasheet limits any pin to −0.5 V to V<sub>CC</sub> + 0.5 V. A diode to a 5 V rail conducts at about 5.6 V, already past that limit, so an external clamp needs a Schottky diode and a series resistor, and is a last line of defence.
- **Body diodes.** A MOSFET has a PN junction between its body and drain that conducts when the drain is pushed below the source.
- **Wells and junction isolation.** The junctions that separate regions of a chip must stay reverse biased; forward-biasing one can set off a destructive **latch-up**.
- **Temperature sensors.** A junction's few-mV/°C slope is the basis of simple on-chip temperature sensing.

**Flyback diode.** The same trick protects a transistor that switches a coil. An inductor resists changes in current (V = L × dI/dt): a 100 mH coil carrying 100 mA, cut off in 1 µs, would develop 0.1 × 0.1 / 10<sup>−6</sup> = 10 kV, in practice limited by whatever breaks down first, usually the transistor. A diode across the coil, cathode to the supply, clamps the switched end at about the supply plus one V<sub>F</sub>: roughly 12.7 V for a 12 V relay. It must carry the coil's full current at turn-off: a 1N4148 (300 mA continuous) suits a small relay, a 1N4007 (1 A average, 30 A surge) larger loads.

</details>

## Common mistakes

- **Treating 0.7 V as a law.** Use the datasheet V<sub>F</sub> at your current; the maximum for worst case.
- **Sizing an LED resistor for typical V<sub>F</sub> only,** or leaving it out.
- **A 1N4148 where amps flow,** or a slow 1N4007 rectifier where speed matters.
- **Forgetting Schottky leakage.** This low-drop diode leaks: up to 10 mA at 100 °C for the 1N5819.
- **No diode across a coil.** A motor or relay (a switch worked by an electromagnet) is a coil, which kicks a high voltage when switched off; a diode across it, a **flyback diode**, gives the current a path.
- **Driving a chip pin past its absolute maximum.**
- **Trusting one maker's sheet for another's part:** the two 1N4007 sheets differ.

## Check yourself

<details><summary>1. A 1N4148 at 25 °C conducts 10 mA and drops about 0.72 V. About what will the drop be at 1 mA, and why is the change not 0.72 V / 10?</summary>

About 0.62 V, from the datasheet curve. Current grows exponentially with voltage: each factor of 10 in current changes the voltage by a roughly fixed step (59.5 mV per decade for an ideal junction, about 100 mV for this diode here), not in proportion to the current.
</details>

<details><summary>2. A green LED (V<sub>F</sub> 2.4 V typical, 3 V maximum) is driven from 5 V through 220 Ω. What range of current can you expect, and is it safe for a 30 mA LED?</summary>

At 2.4 V: (5 − 2.4) / 220 = 11.8 mA. At 3 V: (5 − 3) / 220 = 9.1 mA. A part below typical would draw a little more, still far below 30 mA, so it is safe. The range is narrow because several volts sit across the resistor.
</details>

<details><summary>3. A diode bridge is fed with 24 V RMS AC and uses 1N4007 diodes. What peak reaches the load (assume V<sub>F</sub> = 1.0 V), and what reverse voltage must each diode withstand?</summary>

V<sub>peak</sub> = 24 × √2 = 33.94 V. Two diodes conduct at a time, so the output peak is 33.94 − 2 × 1.0 = 31.94 V. Each diode blocks about the peak, 34 V, far below the 1N4007's 1000 V rating.
</details>

<details><summary>Challenge (uses More detail): 4. A relay coil (the electromagnet that works a relay's switch) draws 80 mA from 12 V. You add a 1N4148 across it as a flyback diode. Is the diode adequate, and what voltage appears at the transistor when the relay switches off?</summary>

Yes: 80 mA is well within the 1N4148's 300 mA continuous rating, and the flyback current starts at 80 mA and decays. The switched end is clamped at the supply plus the diode's V<sub>F</sub> at 80 mA, about 12 V + 0.85 V = 12.85 V (reading between 0.72 V at 10 mA and 0.88 V at 100 mA). The transistor must be rated well above that.
</details>

<details><summary>Challenge (uses More detail): 5. Why can a Schottky diode not simply replace every 1N4007 in a mains rectifier?</summary>

Voltage rating and leakage. The 1N5819 is rated for 40 V reverse, and mains rectification needs hundreds of volts (the 1N4007 is rated 1000 V). High-voltage Schottky diodes exist, but their advantages shrink, and the 1N5819's leakage (up to 1.0 mA at 25 °C) is far above the 1N4007's 5 µA.
</details>

<details><summary>Challenge (uses More detail): 6. You design a Zener regulator for 5.1 V from 9 V with a 0 to 20 mA load, keeping at least 5 mA in the Zener at full load. Choose the resistor and check the Zener's worst-case power.</summary>

The resistor must supply 25 mA: R = (9 − 5.1) / 0.025 = 156 Ω; the next lower standard value, 150 Ω, gives 3.9 / 150 = 26 mA (6 mA left at full load). At no load the Zener carries all 26 mA: 5.1 × 0.026 = 133 mW, far below 1.3 W. The resistor dissipates 3.9² / 150 = 101 mW.
</details>

<details><summary>7. A sensor outputs 12 V and you connect it to a 5 V chip pin through 10 kΩ. What does the pin sit at, and is that acceptable?</summary>

The upper clamp conducts and holds the pin near 5 V + 0.6 V = 5.6 V, with (12 − 5.6) / 10 kΩ = 0.64 mA flowing into the 5 V rail. That is past the 5.5 V absolute maximum, so it is not acceptable: scale the signal down with a divider or use a level shifter instead.
</details>

## Go deeper

**Measure the curve.** Drive a 1N4148 through 1 kΩ from a variable supply, set 0.1, 1 and 10 mA (I = V<sub>R</sub> / R), and plot V<sub>F</sub> against log current. Warm it with your fingers and watch V<sub>F</sub> fall.

**Build the LED examples** with two colours and a meter in series. For rectifiers, use only a certified, isolated low-voltage source: never experiment with mains.

**Read** TI's short ESD report SSYA010A, and *The Art of Electronics* (Horowitz and Hill), early chapters.

**Next:** the transistor chapter, which builds on the PN junction.
