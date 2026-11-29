---
title: Filters, inductors and real capacitors
summary: How a resistor and a capacitor make a filter with a cut-off frequency, why an inductor resists a change in current, and what real capacitors do that perfect ones do not.
level: foundation
minutes: 15
format: lessons
prerequisites: [capacitors-rc-timing, waves-and-frequency]
needs:
  - what a capacitor is, and the time constant τ = R × C | capacitors-rc-timing
  - frequency, hertz and sine waves | waves-and-frequency
  - decibels as ratios, and reading a log axis | numbers-for-electronics
  - the voltage divider | series-parallel-dividers
reviewed: 2026-11-29
sources:
  - University Physics Volume 2, section 15.2, simple AC circuits (capacitive and inductive reactance) (OpenStax) | https://openstax.org/books/university-physics-volume-2/pages/15-2-simple-ac-circuits
  - University Physics Volume 2, section 14.4, RL circuits (OpenStax) | https://openstax.org/books/university-physics-volume-2/pages/14-4-rl-circuits
  - RC circuit (transfer functions and cutoff frequency) | https://en.wikipedia.org/wiki/RC_circuit
  - GRM31CR71E475KA88 chip monolithic ceramic capacitor reference sheet, including the notice on DC voltage, AC voltage and aging (Murata, 2016) | https://pim.murata.com/asset/pim4/ceramicCapacitorSMD/GRM31CR71E475KA88-01-EN_PDF_CERAMICCAPACITORSMD
  - Aluminum Electrolytic Capacitors introduction, doc 28356 (Vishay, 2026) | https://www.vishay.com/docs/28356/alucapsintrobcc.pdf
  - Derating Tantalum Capacitors white paper (Vishay) | https://www.vishay.com/docs/40292/deratantcapsdeponcathsys.pdf
  - Solid Tantalum Capacitors Frequently Asked Questions, doc 40110 (Vishay, 2026) | https://www.vishay.com/docs/40110/faq.pdf
  - Getting Started, an Introduction to Inductor Specifications, doc 1287 (Coilcraft, 2020) | https://www.coilcraft.com/getmedia/ac56eabb-8678-4ca2-9604-c609886d68c1/doc1287_inductor_specifications.pdf
---

## Why this matters

A capacitor needs time to charge, so a resistor and a capacitor together let slow signals through and shrink fast ones. That is a filter, the everyday way to clean noise off a signal. A coil, the inductor, does the same for current. And real capacitors are not the perfect parts of the last chapter.

## What you will be able to do

- Say what impedance is, and why a capacitor's falls as frequency rises.
- Work out an RC filter's cut-off frequency and read its plot.
- Predict an inductor's current, and choose a real capacitor knowing its flaws.

## A capacitor passes fast signals

Feed a capacitor a sine wave and its voltage keeps changing, so current keeps flowing in and out. The faster the wave, the more current. So its **impedance**, how much a part resists alternating current at a given frequency, in ohms, falls as frequency rises: **1 / (2π f C)**. Here π (pi) ≈ 3.14 and f is the frequency in hertz. Ten times the frequency, a tenth of the ohms.

```figure
id: capacitor-impedance
kind: interactive
what: Impedance (1 Ω to 10 MΩ) against frequency (10 Hz to 100 kHz), both on log axes where each grid step is ten times. A flat blue line for a 1.6 kΩ resistor and a falling straight line for a capacitor, chosen by clicking 10 nF, 100 nF or 1 µF (the other two drawn faintly). The crossing is marked in green with its frequency (995 Hz for 100 nF). A draggable dot on the capacitor's line reads its impedance; read-outs give the frequency, the impedance, the resistor's 1.6 kΩ and the share of the signal a low-pass filter of the two would pass.
teaches: A resistor's ohms do not depend on frequency, a capacitor's impedance falls ten times for every ten times in frequency, and the two are equal at the RC pair's cut-off frequency.
```

<details class="more"><summary>More detail: reactance, the inductor's version, and numbers</summary>

OpenStax (section 15.2) writes the capacitor's opposition as the **capacitive reactance** X<sub>C</sub> = 1 / (ω C) and the inductor's as the **inductive reactance** X<sub>L</sub> = ω L, where ω = 2π f is the angular frequency. Reactance is the part of impedance that comes from storing energy; a resistor's resistance is the other part, and impedance combines both (with a phase, which is why ohms of resistance and ohms of reactance do not simply add).

For 100 nF: at 100 Hz, 1 / (2π × 100 × 10<sup>−7</sup>) = 15.9 kΩ; at 1 kHz, 1,592 Ω; at 10 kHz, 159 Ω. An ideal inductor goes the other way: its impedance rises in step with frequency, so it passes slow signals and blocks fast ones.

</details>

## The RC filter

Put R first and take the output across C. Slow signals pass; fast ones shrink, because C's impedance gets small. This is a **low-pass filter**; swap R and C for a **high-pass**. The dividing line is the **cut-off frequency** f<sub>c</sub> = 1 / (2π R C), where C's impedance equals R. There the output is about 70.7 % of the input voltage, written −3 dB (decibels).

```figure
id: rc-filter-bode
kind: interactive
what: An RC filter schematic (1.6 kΩ and 100 nF, cut-off 995 Hz) that swaps between low-pass and high-pass when clicked, with a knob on C (10 nF to 1 µF). Beside it, gain in dB (0 to −45) against frequency on a log axis from 10 Hz to 100 kHz, with the −3 dB point at the cut-off marked and the other filter type drawn faintly. A draggable dot on the curve sets the signal frequency and reads the output as a percentage and in dB; below the schematic, an input sine (dashed) and the output sine, shrunk by the gain and shifted in time, show what the filter does at that frequency.
teaches: At the cut-off the output is 70.7 percent of the input (−3 dB), and far beyond it each ten times in frequency costs ten times in amplitude (20 dB per decade).
```

<details class="more"><summary>More detail: gain, decibels, worked examples and loading</summary>

The low-pass gain is 1 / √(1 + (f / f<sub>c</sub>)²). At f<sub>c</sub> it is 1/√2 = 0.707, half the power, the **−3 dB point** (decibels are 20 log<sub>10</sub> of an amplitude ratio, and 20 log<sub>10</sub>(0.707) = −3.01 dB). The output is also shifted in time: the **phase lag** there is 45°, an eighth of a cycle. The Wikipedia article on RC circuits gives these transfer functions.

| f / f<sub>c</sub> | Low-pass gain | In dB | Phase |
|---|---|---|---|
| 0.1 | 0.995 | −0.04 dB | −5.7° |
| 0.5 | 0.894 | −0.97 dB | −26.6° |
| 1 | 0.707 | −3.01 dB | −45° |
| 2 | 0.447 | −6.99 dB | −63.4° |
| 10 | 0.0995 | −20.04 dB | −84.3° |
| 100 | 0.0100 | −40.0 dB | −89.4° |

**Example.** To keep a 1 kHz signal and attenuate 10 kHz noise, take R = 1.6 kΩ (an E24 value) and C = 100 nF: f<sub>c</sub> = 1 / (2π × 1600 × 10<sup>−7</sup>) = 995 Hz. The noise drops to about 0.1 (−20 dB), but the 1 kHz signal is also at 0.707 (−3 dB). A first-order filter cannot cleanly separate signals only a decade apart.

**Choosing C for a cut-off.** Rearranged, C = 1 / (2π f<sub>c</sub> R). For about 340 Hz from 4.7 kΩ: C = 1 / (2π × 340 × 4700) = 99.6 nF; the nearest E12 value is 100 nF, giving 1 / (2π × 4700 × 10<sup>−7</sup>) = 338.6 Hz. With a ±10 % capacitor the cut-off varies by about ±10 % too, and more if the part is X7R used with a DC voltage across it.

**Loading changes the filter.** A load R<sub>L</sub> across the capacitor makes the filter's resistance R ∥ R<sub>L</sub> and the DC gain R<sub>L</sub> / (R + R<sub>L</sub>). With 10 kΩ on the filter above, the DC gain is 10 / 11.6 = 0.862 and the cut-off rises to 1 / (2π × 1379 × 10<sup>−7</sup>) = 1154 Hz.

**High-pass example.** A 1 µF coupling capacitor into a 10 kΩ input gives f<sub>c</sub> = 1 / (2π × 10<sup>4</sup> × 10<sup>−6</sup>) = 15.9 Hz: signals above about 16 Hz pass, and a DC offset is blocked.

**The time view.** The same filter, given a step instead of a sine, charges with τ = R C, as in the last chapter; f<sub>c</sub> = 1 / (2π τ). With τ = 0.16 ms (1.6 kΩ × 100 nF), f<sub>c</sub> = 995 Hz.

</details>

## Inductors resist change

An **inductor** is a coil of wire. Current through it builds a magnetic field (the push and pull a magnet has), and a changing field pushes back. Its rule is the capacitor's with voltage and current swapped: **V = L × (how fast I changes)**. L, the **inductance**, is in henries (H). So its current cannot jump: it rises toward V / R with the time constant **τ = L / R**.

```figure
id: rl-current-step
kind: interactive
what: A circuit with a 5 V battery, a clickable two-way switch (on or off), a resistor R (50 Ω) and a coil L (100 mH) to ground, with knobs on R (10 Ω to 1 kΩ) and L (1 mH to 1 H) and the line τ = L / R = 2 ms. Beside it, two plots against time in time constants: the current through the coil, creeping toward V / R with a 63 % line at one τ, and the voltage across the coil, which jumps to +5 V (or −5 V when switched off) and then decays. A button "Just cut the wire" shows a warning that the current then has nowhere to go and sparks across the gap.
teaches: An inductor's current cannot jump; its voltage jumps instead, and the current settles with the time constant L / R.
```

<details class="more"><summary>More detail: the formulas, the spike, and saturation</summary>

A changing magnetic field induces a voltage that opposes the change: **V = L dI/dt**, inductance L in henries (OpenStax, section 14.4, writes it −L dI/dt, the minus sign marking the opposition).

- Constant current, zero voltage: at steady DC an ideal inductor is a short circuit (a real one has its wire's resistance).
- A fast change of current makes a large voltage.
- Opening a switch in series with a coil makes dI/dt very large and produces a large spike. That is why relays and motors need a flyback diode, explained in the diodes chapter.

A 10 µH inductor whose current rises 1 A in 10 µs has 10 × 10<sup>−6</sup> × (1 / 10 × 10<sup>−6</sup>) = 1 V across it. The energy is **E = ½ L I²**: 10 µH at 2 A holds 20 µJ. The **RL time constant** is **τ = L / R**: 100 mH with 50 Ω gives 0.1 / 50 = 2 ms, and the current reaches 63 % of its final value in that time. Inductors in series add, and in parallel combine like resistors (if their fields do not interact).

**Even a wire has inductance.** The path that feeds a chip has some. A 100 A step in 100 ns through 1 nH gives L dI/dt = 10<sup>−9</sup> × 100 / 10<sup>−7</sup> = 1 V, which is why decoupling capacitors sit right beside the chip.

**Saturation.** Above a certain current the core cannot take more field and the inductance falls. Coilcraft's guide explains the two current ratings: **I<sub>rms</sub>**, set by a stated temperature rise from I² × DCR heating (DCR is the coil's DC resistance), and **I<sub>sat</sub>**, the current at which inductance has dropped by a stated amount (typically 10 %, 20 % or 30 %; compare parts only at the same drop). A ferrite core stays nearly flat until a knee and then falls fast; powdered iron falls gradually. The usable current is the lower of the two ratings.

</details>

## Real capacitors are not ideal

A real capacitor also has a little resistance, the **ESR** (equivalent series resistance), and a little inductance, the **ESL** (equivalent series inductance), from its leads and plates. Above its **self-resonant frequency**, where the C and the ESL cancel, the ESL wins and the part acts as an inductor, so a bigger capacitor does not help there. Common X7R ceramics also lose capacitance with a steady (DC) voltage across them.

```figure
id: real-capacitor-model
kind: interactive
what: A real capacitor drawn as C, ESR (10 mΩ) and ESL in series inside a dashed outline, with notched knobs on C (1 nF to 100 µF) and ESL (0.22 to 4.7 nH). Beside it, impedance against frequency on log-log axes from 10 kHz to 1 GHz: dashed lines for an ideal capacitor and an ideal inductor, and the real part's V-shaped curve that bottoms out at the ESR at the self-resonant frequency, marked with the capacitor side and the inductor side. A draggable dot on the curve reads the impedance and says whether the part acts as a capacitor or an inductor there.
teaches: Every real capacitor becomes inductive above its self-resonant frequency; a bigger C moves only the low-frequency side, and the ESL sets the high-frequency side.
```

<details class="more"><summary>More detail: capacitor types, DC bias, polarity and reading datasheets</summary>

**The real model.** ESR lumps the resistance of leads, plates and dielectric losses; ESL is the inductance of leads and structure (Vishay defines both as measured in an equivalent series circuit at a stated frequency). A real capacitor also **leaks** a small current at DC. The self-resonant frequency is f = 1 / (2π √(L C)): with an assumed 1 nH, 100 nF resonates at 15.9 MHz and 10 µF at 1.59 MHz. A real inductor has **DC resistance (DCR)**, a self-resonance of its own from winding capacitance (above it, it acts as a capacitor), and a saturation current.

| Type | Good for | Behaviour to watch |
|---|---|---|
| **Ceramic, C0G** (NP0) | Small values (up to nF), timing, filters | Murata's data shows a drift within ±0.2 % or ±0.05 pF over temperature, and flat aging. Small values for the size |
| **Ceramic, X7R and similar** | Decoupling, general use: large values in small packages | Capacitance changes with temperature, DC voltage and time |
| **Aluminium electrolytic** | µF to mF at low cost, bulk storage | Polarised. Wide tolerance (Vishay lists ±20 %, code M, and −10/+50 %, code T). Higher ESR, finite life |
| **Tantalum** (solid) | Compact, stable µF values | Polarised, with a catastrophic failure mode. Vishay: never at or above rated voltage; about 0.5 of rated for MnO<sub>2</sub> types, so a 10 V part on a 5 V rail |
| **Polymer** (tantalum or aluminium) | Low ESR, supply output filtering | Vishay: much lower ESR and much less derating than MnO<sub>2</sub> tantalum |

**X7R and DC bias.** "X7R" is a temperature code: Murata's 4.7 µF, 25 V, 1206 sheet gives ±15 % from −55 °C to +125 °C with no voltage applied. But capacitance "changes depending on the DC voltage applied", growing with voltage "even if the applied voltage is below the rated voltage". Murata's plotted example, a 0.1 µF, 50 V X7R, falls to roughly half at 50 V (read from a graph). The size depends strongly on case size and rating, and these types also age. Use C0G where the value matters, such as timing.

**Polarity.** On an aluminium electrolytic a strip or minus sign marks the negative terminal; on Vishay's surface-mount tantalum a bar marks the **positive** anode. Read the datasheet for the part in your hand.

**Symbols and markings.** A capacitor is two parallel plates (one curved, or a plus sign, when polarised); an inductor is a row of loops; designators C and L. A ferrite bead looks like an inductor but is a lossy part for suppressing noise. Ceramic codes: 104 is 100 nF, 475 is 4.7 µF; K is ±10 %, M is ±20 %.

**Datasheets.** For a capacitor read capacitance and tolerance, rated voltage ("the maximum voltage which may be applied continuously", Murata), dielectric, temperature range, then ESR, ripple current and leakage. For an inductor read inductance with tolerance and test frequency, DCR, I<sub>rms</sub> and I<sub>sat</sub>.

</details>

## Common mistakes

- **Trusting the label.** X7R ceramics lose capacitance with DC voltage, temperature and age. Use C0G, a stable ceramic type, where the value matters.
- **Reversing or over-volting a polarised capacitor.** Electrolytic and tantalum parts have a + and a − lead. Run tantalum at no more than about half its rated voltage.
- **Forgetting ESL.** Above self-resonance, a capacitor is an inductor.
- **Forgetting the load** on an RC filter. It moves the cut-off and the gain.
- **Cutting an inductor's current suddenly.** Its voltage spikes; give the current a path.
- **Overloading an inductor.** Above a current called its saturation current, its inductance collapses.

## Check yourself

<details><summary>1. A low-pass filter has R = 1.6 kΩ and C = 100 nF. What is its cut-off frequency? A 2 V sine at that frequency goes in: how big is the output?</summary>

f<sub>c</sub> = 1 / (2π × 1600 × 0.0000001) = 1 / 0.001005 = 995 Hz. At the cut-off the output is about 70.7 % of the input: 0.707 × 2 V = 1.41 V, which is −3 dB.
</details>

<details><summary>2. What is the impedance of a 100 nF capacitor at 1 kHz? At 10 kHz?</summary>

At 1 kHz: 1 / (2π × 1000 × 0.0000001) = 1,592 Ω, about 1.6 kΩ. At 10 kHz, ten times the frequency, it is a tenth: 159 Ω. Impedance means how much the part resists alternating current at that frequency, in ohms.
</details>

<details><summary>3. A low-pass filter uses 4.7 kΩ and 100 nF. What is its cut-off? Does a 50 Hz signal pass, and does a 10 kHz one?</summary>

f<sub>c</sub> = 1 / (2π × 4700 × 0.0000001) = 338.6 Hz. 50 Hz is well below the cut-off, so it passes almost unchanged. 10 kHz is about 30 times above it, so it is shrunk a lot (to about 3 %).
</details>

<details><summary>4. A 10 mH coil with 20 Ω of total resistance is connected to 12 V. What is the time constant, the final current, and the current after one time constant?</summary>

τ = L / R = 0.01 H / 20 Ω = 0.5 ms. The final current is V / R = 12 / 20 = 0.6 A (once the current is steady the coil drops no voltage, so only the resistance limits it). After 0.5 ms it is 63 % of 0.6 A, about 0.38 A.
</details>

<details><summary>5. A 10 µF, 6.3 V X7R ceramic capacitor is used on a 5 V supply. What can go wrong, and what should you check?</summary>

X7R ceramics lose capacitance when a steady voltage is across them, and 5 V is close to the 6.3 V rating, so the part may give much less than 10 µF. Check the maker's curve of capacitance against DC voltage for that exact part, or use a higher voltage rating or a larger case, and design with the lower value.
</details>

<details><summary>6. Why can a 10 µF capacitor be no better than a 100 nF one at 100 MHz?</summary>

At that frequency both are above their self-resonant frequency, so both act as inductors: their impedance is set by their ESL, not their capacitance. A bigger capacitor helps only below self-resonance.
</details>

## Go deeper

**See a filter.** Feed a 10 kHz square wave through 1.6 kΩ and 100 nF and watch the output on an oscilloscope: the sharp edges round off.

**Download a DC bias curve** for an X7R part you own (Murata, TDK and Samsung publish them) and compare 0 V with 5 V.

**Read** OpenStax sections 14.4 and 15.2 (under Sources), and the early chapters of *The Art of Electronics* by Horowitz and Hill.

**Next:** reading schematics, then power supplies, where capacitors become local energy stores and inductors drive switching converters.
