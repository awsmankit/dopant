---
title: Capacitors, inductors and RC timing
summary: How capacitors and inductors store energy, how an RC circuit charges and filters, what real capacitors and inductors do that the ideal ones do not, and where all of it appears in AI hardware.
level: foundation
minutes: 20
format: lessons
prerequisites: [series-parallel-dividers]
reviewed: 2026-11-29
sources:
  - University Physics Volume 2, section 10.5, RC circuits (OpenStax) | https://openstax.org/books/university-physics-volume-2/pages/10-5-rc-circuits
  - University Physics Volume 2, section 14.4, RL circuits (OpenStax) | https://openstax.org/books/university-physics-volume-2/pages/14-4-rl-circuits
  - University Physics Volume 2, section 8.3, energy stored in a capacitor (OpenStax) | https://openstax.org/books/university-physics-volume-2/pages/8-3-energy-stored-in-a-capacitor
  - RC circuit (transfer functions and cutoff frequency) | https://en.wikipedia.org/wiki/RC_circuit
  - GRM31CR71E475KA88 chip monolithic ceramic capacitor reference sheet, including the notice on DC voltage, AC voltage and aging (Murata, 2016) | https://pim.murata.com/asset/pim4/ceramicCapacitorSMD/GRM31CR71E475KA88-01-EN_PDF_CERAMICCAPACITORSMD
  - Aluminum Electrolytic Capacitors introduction, doc 28356 (Vishay, 2026) | https://www.vishay.com/docs/28356/alucapsintrobcc.pdf
  - Derating Tantalum Capacitors white paper (Vishay) | https://www.vishay.com/docs/40292/deratantcapsdeponcathsys.pdf
  - Solid Tantalum Capacitors Frequently Asked Questions, doc 40110 (Vishay, 2026) | https://www.vishay.com/docs/40110/faq.pdf
  - Getting Started, an Introduction to Inductor Specifications, doc 1287 (Coilcraft, 2020) | https://www.coilcraft.com/getmedia/ac56eabb-8678-4ca2-9604-c609886d68c1/doc1287_inductor_specifications.pdf
  - A Guide to Debouncing (Jack Ganssle; copy hosted by the University of Utah) | https://my.eng.utah.edu/~cs5780/debouncing.pdf
  - Dynamic random-access memory (cell structure and refresh) | https://en.wikipedia.org/wiki/Dynamic_random-access_memory
---

## Why this matters

Resistors respond only to the present. Capacitors and inductors store energy, so they give a circuit memory: timing, filtering and smoothing. A DRAM bit is charge on a tiny capacitor, and the capacitors beside an accelerator hold its supply steady while its current changes in nanoseconds.

## What you will be able to do

- Predict a capacitor's current from its voltage, and an inductor's voltage from its current.
- Work out an RC time constant and a filter's cutoff frequency.
- Choose a real capacitor, knowing what each type does badly.

## A capacitor stores charge

A capacitor is two plates with an insulator between. It holds charge Q = C × V, but current flows only while its voltage **changes**: I = C × (how fast V changes). Steady voltage, no current.

```figure
id: capacitor-current-slope
kind: interactive
what: A 10 µF capacitor drawn as two plates with + and − charges, beside two plots over 0 to 100 ms. Top, the voltage across it, set by five draggable dots at 0, 25, 50, 75 and 100 ms (starting at 0, 2.5, 5, 5 and 0 V). Below, the current into it as bars, one per stretch, equal to 10 µF times the slope (1 mA, 1 mA, 0 and −2 mA at the start). A draggable time cursor reads the voltage, current, charge Q = CV and energy ½CV² at that moment.
teaches: A capacitor's current is set by how fast its voltage changes, not by the voltage itself, and the charge it holds is C times V.
```

<details class="more"><summary>More detail: the three formulas, series and parallel, decoupling and DRAM</summary>

**Capacitance** C, in farads (F), is charge stored per volt: Q = C V. A 10 µF capacitor at 5 V holds 10 × 10<sup>−6</sup> × 5 = 50 µC.

**Energy** is E = ½ C V², stored in the electric field between the plates. A 100 µF capacitor at 5 V holds ½ × 100 × 10<sup>−6</sup> × 5² = 1.25 mJ. Doubling the voltage quadruples the energy; the same V² appears later in a digital chip's dynamic power, C V² f.

**Current** is I = C dV/dt:

- Constant voltage, no current: at steady DC a capacitor is an open circuit.
- A fast change needs a large current: a fast edge sees a capacitor as nearly a short circuit.
- Changing the voltage takes charge, which takes time at a finite current. A capacitor resists changes in voltage.

Charging 10 µF with a constant 1 mA raises it at 1 mA / 10 µF = 100 V/s, so 5 V takes 50 ms (the drawing's starting shape).

**Series and parallel combine the opposite way to resistors.** In parallel the plate areas add: 10 µF and 22 µF make 32 µF. In series 1/C<sub>total</sub> = 1/C<sub>1</sub> + 1/C<sub>2</sub>, smaller than the smallest part: 10 µF and 22 µF make 6.875 µF, and 100 nF with 10 µF makes 99 nF. In series the voltage divides **inversely** to capacitance: across 20 V, the 10 µF takes 20 × 22 / 32 = 13.75 V and the 22 µF takes 6.25 V. Stacking capacitors to raise a voltage rating works only if they are matched and balanced.

**Decoupling.** A chip's current changes in nanoseconds; its regulator and wiring cannot respond that fast, so a capacitor beside the chip supplies the charge. As an illustration, a chip drawing 0.5 A more for 20 ns from only a 100 nF capacitor droops ΔV = I Δt / C = 0.5 × 20 × 10<sup>−9</sup> / 10<sup>−7</sup> = 0.1 V. The path's inductance matters as much: a 100 A step in 100 ns through 1 nH gives L dI/dt = 10<sup>−9</sup> × 100 / 10<sup>−7</sup> = 1 V. The chapter on power supplies, regulators and decoupling develops this.

**Memory.** A DRAM cell is one transistor and one tiny capacitor (1T1C); the charge is the bit. It leaks, so rows are refreshed: manufacturers typically specify every row every 64 ms or less (JEDEC), so 8,192 rows means one row about every 64 ms / 8192 = 7.8 µs on average.

</details>

## Through a resistor, it charges on a curve

Charge a capacitor through a resistor and the voltage rises fast, then slows as it nears the supply. After one **time constant** τ = R × C it has covered 63.2 % of the way; after five, 99.3 %.

```figure
id: rc-charge-plot
kind: interactive
what: A circuit with a 5 V battery, a clickable two-way switch (charge or discharge), a resistor R and a capacitor C to ground, beside a plot of capacitor voltage against time from 0 to 6 time constants. Clicking the switch draws the charging or discharging curve live; dashed lines mark 63.2 % and 99.3 %, with 3.16 V and 1.84 V labelled at one time constant. Knobs beside R (1 kΩ to 1 MΩ) and C (1 nF to 100 µF) change τ = RC, and the time labels under the axis stretch while the curve keeps its shape. A draggable probe on the curve reads the time and the percentage.
teaches: The shape of an RC response, that one time constant is 63.2 percent, and that R and C only set the time scale.
```

<details class="more"><summary>More detail: the equation, settling time, and the software view</summary>

Kirchhoff's voltage law gives V = i R + v<sub>C</sub> and the capacitor gives i = C dv<sub>C</sub>/dt, so dv<sub>C</sub>/dt = (V − v<sub>C</sub>) / (R C): the voltage moves toward V at a rate proportional to the gap left. The solution is **v<sub>C</sub>(t) = V (1 − e<sup>−t/τ</sup>)** when charging from 0 and **v<sub>C</sub>(t) = V<sub>0</sub> e<sup>−t/τ</sup>** when discharging, with **τ = R C** (OpenStax, section 10.5). With 10 kΩ and 100 nF, τ = 10<sup>4</sup> × 10<sup>−7</sup> = 1 ms.

| Time | Charging: fraction of final value | Discharging: fraction remaining |
|---|---|---|
| 0.5 τ | 39.3 % | 60.7 % |
| 1 τ | 63.2 % | 36.8 % |
| 2 τ | 86.5 % | 13.5 % |
| 3 τ | 95.0 % | 5.0 % |
| 4 τ | 98.2 % | 1.8 % |
| 5 τ | 99.3 % | 0.67 % |

**How long to settle?** To get within a fraction ε of the final value, wait τ ln(1/ε): 1 % takes 4.6 τ, 0.1 % takes 6.9 τ. "Five time constants" is a 99.3 % rule of thumb. Settling within half a step of a 10-bit converter (1/2048) needs ln(2048) = 7.6 τ, and 12 bits needs 9.0 τ, which is why an ADC's source resistance and sampling capacitor matter. To reach a fraction x, t = −τ ln(1 − x): with τ = 1 ms, a node charging toward 5 V reaches 3 V after −1 ms × ln(0.4) = 0.92 ms.

**A software view.** Stepped in time with dt much smaller than τ, the equation is v<sub>n+1</sub> = v<sub>n</sub> + (V − v<sub>n</sub>) × dt / τ: an exponential moving average with smoothing factor dt / τ.

```python
tau = 1e-3; dt = 1e-5; v = 0.0
for n in range(100):
    v += (5.0 - v) * dt / tau
print(v)   # 3.17 V after 1 ms; the exact value is 5 * (1 - e**-1) = 3.16 V
```

The small difference is the time-stepping error, and it shrinks with dt. An RC low-pass filter is the hardware version of an exponential moving average.

</details>

## The same pair is a filter

Take the output across the capacitor and slow signals pass while fast ones shrink: a **low-pass filter**. Swap R and C for a **high-pass**. The dividing line is the cutoff, f<sub>c</sub> = 1 / (2π R C).

```figure
id: rc-filter-bode
kind: interactive
what: An RC filter schematic (1.6 kΩ and 100 nF, cutoff 995 Hz) that swaps between low-pass and high-pass when clicked, with a knob on C (10 nF to 1 µF). Beside it, gain in dB (0 to −45) against frequency on a log axis from 10 Hz to 100 kHz, with the −3 dB point at the cutoff marked and the other filter type drawn faintly. A draggable dot on the curve sets the signal frequency; below the schematic, an input sine (dashed) and the output sine, shrunk by the gain and shifted by the phase, show what the filter does at that frequency.
teaches: At the cutoff the output is 0.707 of the input (−3 dB), and far beyond it each ten times in frequency costs ten times in amplitude (20 dB per decade).
```

<details class="more"><summary>More detail: gain, decibels, worked examples and loading</summary>

The low-pass gain is 1 / √(1 + (f / f<sub>c</sub>)²). At f<sub>c</sub> it is 1/√2 = 0.707, half the power, the **−3 dB point** (decibels are 20 log<sub>10</sub> of an amplitude ratio, and 20 log<sub>10</sub>(0.707) = −3.01 dB); the phase lag there is 45°. The Wikipedia article on RC circuits gives these transfer functions.

| f / f<sub>c</sub> | Low-pass gain | In dB | Phase |
|---|---|---|---|
| 0.1 | 0.995 | −0.04 dB | −5.7° |
| 0.5 | 0.894 | −0.97 dB | −26.6° |
| 1 | 0.707 | −3.01 dB | −45° |
| 2 | 0.447 | −6.99 dB | −63.4° |
| 10 | 0.0995 | −20.04 dB | −84.3° |
| 100 | 0.0100 | −40.0 dB | −89.4° |

**Example.** To keep a 1 kHz signal and attenuate 10 kHz noise, take R = 1.6 kΩ (an E24 value) and C = 100 nF: f<sub>c</sub> = 1 / (2π × 1600 × 10<sup>−7</sup>) = 995 Hz. The noise drops to about 0.1 (−20 dB), but the 1 kHz signal is also at 0.707 (−3 dB). A first-order filter cannot cleanly separate signals only a decade apart.

**Loading changes the filter.** A load R<sub>L</sub> across the capacitor makes the filter's resistance R ∥ R<sub>L</sub> and the DC gain R<sub>L</sub> / (R + R<sub>L</sub>). With 10 kΩ on the filter above, the DC gain is 10 / 11.6 = 0.862 and the cutoff rises to 1 / (2π × 1379 × 10<sup>−7</sup>) = 1154 Hz.

**High-pass example.** A 1 µF coupling capacitor into a 10 kΩ input gives f<sub>c</sub> = 1 / (2π × 10<sup>4</sup> × 10<sup>−6</sup>) = 15.9 Hz: signals above about 16 Hz pass, and a DC offset is blocked.

</details>

## An inductor resists a change in current

An inductor is a coil. Its rule is the capacitor's with voltage and current swapped: V = L × (how fast I changes). Its current cannot jump, so it rises with τ = L / R.

```figure
id: rl-current-step
kind: interactive
what: A circuit with a 5 V battery, a clickable two-way switch (on or off), a resistor R (50 Ω) and a coil L (100 mH) to ground, with knobs on R (10 Ω to 1 kΩ) and L (1 mH to 1 H) and the line τ = L / R = 2 ms. Beside it, two plots against time in time constants: the current through the coil, creeping toward V / R with a 63 % line at one τ, and the voltage across the coil, which jumps to +5 V (or −5 V when switched off) and then decays. A button "Just cut the wire" shows a warning that the current then has nowhere to go and sparks across the gap.
teaches: An inductor's current cannot jump; its voltage jumps instead, and the current settles with the time constant L / R.
```

<details class="more"><summary>More detail: the formulas, the spike, and saturation</summary>

Current through the coil makes a magnetic field, and a changing field induces a voltage that opposes the change: **V = L dI/dt**, inductance L in henries (OpenStax, section 14.4, writes it −L dI/dt, the minus sign marking the opposition).

- Constant current, zero voltage: at steady DC an ideal inductor is a short circuit (a real one has its wire's resistance).
- A fast change of current makes a large voltage.
- Opening a switch in series with a coil makes dI/dt very large and produces a large spike. That is why relays and motors need a flyback diode, explained in the diodes chapter.

A 10 µH inductor whose current rises 1 A in 10 µs has 10 × 10<sup>−6</sup> × (1 / 10 × 10<sup>−6</sup>) = 1 V across it. The energy is **E = ½ L I²**: 10 µH at 2 A holds 20 µJ. The **RL time constant** is **τ = L / R**: 100 mH with 50 Ω gives 0.1 / 50 = 2 ms, and the current reaches 63 % of its final value in that time. Inductors in series add, and in parallel combine like resistors (if their fields do not interact).

**Saturation.** Above a certain current the core cannot take more field and the inductance falls. Coilcraft's guide explains the two current ratings: **I<sub>rms</sub>**, set by a stated temperature rise from I² × DCR heating, and **I<sub>sat</sub>**, the current at which inductance has dropped by a stated amount (typically 10 %, 20 % or 30 %; compare parts only at the same drop). A ferrite core stays nearly flat until a knee and then falls fast; powdered iron falls gradually. The usable current is the lower of the two ratings.

</details>

## Real parts are not ideal

A real capacitor also has a little resistance (**ESR**) and inductance (**ESL**) in series. Above its **self-resonant frequency** it behaves as an inductor, so a bigger capacitor is not always a better one.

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

## Worked example: debouncing a button

A button's contacts bounce for a few milliseconds. An RC on the input is too slow to follow them, so a Schmitt-trigger input (separate rising and falling thresholds) sees one press and one release.

```figure
id: debounce-waveform
kind: interactive
what: The debounce circuit (R1 = 10 kΩ from 5 V to node A, C = 1 µF from A to ground, the button with R2 = 1 kΩ from A to ground, A into a Schmitt-trigger input) beside three traces over 0 to 50 ms. Top, the button contacts, bouncing at the press (3 ms) and the release (22 ms), with a draggable handle that sets the bounce length (0.5 to 6.2 ms). Middle, the voltage at A with dashed thresholds at 3.0 V rising and 1.5 V falling. Bottom, what the input reports, green with one edge each way, red when extra edges get through. A notched knob on C sets 0.1 to 4.7 µF; read-outs give the press and release delays and the number of extra edges.
teaches: An RC filter turns a bouncing switch into one clean edge each way, the press is seen faster than the release, and too small a capacitor lets bounces through.
```

<details class="more"><summary>More detail: the measurements, and the numbers step by step</summary>

In Jack Ganssle's measurements of 18 switches, pressed 300 times each, 16 averaged 1.557 ms of bouncing with a maximum of 6.2 ms; one bounced for up to 157 ms on opening and one once took 11.3 ms to close. He suggests a debounce period of 20 to 50 ms. The thresholds below (3.0 V rising, 1.5 V falling) are assumed; a real gate's are in its datasheet.

1. **Released.** C charges through R1 toward 5 V with τ = 10 kΩ × 1 µF = 10 ms.
2. **Pressed.** A heads for 5 × 1 / (10 + 1) = 0.45 V through 10 kΩ ∥ 1 kΩ = 909 Ω, so τ = 0.909 ms. From 5 V it reaches 1.5 V after 0.909 ms × ln((5 − 0.45) / (1.5 − 0.45)) = 1.3 ms.
3. **A bounce while pressed.** If the contacts open for 1 ms just after A reaches 1.5 V, C recharges through R1 alone to 5 − (5 − 1.5) e<sup>−1/10</sup> = 1.83 V, far below 3.0 V: no change.
4. **Released.** From 0.45 V, A reaches 3.0 V after 10 ms × ln((5 − 0.45) / (5 − 3)) = 8.2 ms after the contacts last open (a little sooner if the release bounce has already lifted A).

This handles Ganssle's 6.2 ms maximum but not his conservative 20 ms, nor the outliers. 2.2 µF gives τ = 22 ms and an 18 ms release delay; a 157 ms switch needs software debouncing or a better switch. R2 stops C dumping its charge through the contacts in a spike, and Ganssle advises a Schmitt-trigger input because an ordinary one can dither while a slow voltage crosses between logic levels. The timing does not need an accurate capacitance, so X7R is fine here.

</details>

## Common mistakes

- **Trusting the label.** X7R ceramics lose capacitance with DC bias, temperature and age. Use C0G where the value matters.
- **Reversing or over-volting a polarised capacitor.** Derate tantalum to about half its rating.
- **Forgetting ESL.** Above self-resonance, a capacitor is an inductor.
- **"Five time constants" as a law.** It is 99.3 %; work out the accuracy you need.
- **Forgetting the load** on an RC filter. It moves the cutoff and the gain.
- **A slow RC node into an ordinary logic input.** Use a Schmitt trigger.
- **Cutting an inductor's current suddenly.** It makes a spike; give it a path.
- **Ignoring I<sub>sat</sub>.** Past it, inductance collapses.

## Check yourself

<details><summary>1. A 47 µF capacitor is charged by a constant 2 mA. How long does it take to rise by 3 V, and how much energy is stored in it at that point if it started at 0 V?</summary>

The rate is I / C = 2 × 10<sup>−3</sup> / 47 × 10<sup>−6</sup> = 42.6 V/s, so 3 V takes 3 / 42.6 = 70.5 ms. The energy is ½ C V² = ½ × 47 × 10<sup>−6</sup> × 9 = 211.5 µJ. The charge supplied is I t = 2 mA × 70.5 ms = 141 µC, which equals C V = 47 µF × 3 V = 141 µC.
</details>

<details><summary>2. An RC circuit has R = 47 kΩ and C = 10 nF, driven by a 3.3 V step. What is the time constant? When does the capacitor reach 2 V?</summary>

τ = 47,000 × 10 × 10<sup>−9</sup> = 0.47 ms. The fraction is x = 2 / 3.3 = 0.606, so t = −τ ln(1 − x) = −0.47 ms × ln(0.394) = 0.47 × 0.931 = 0.44 ms. That is just under one time constant, which matches the 63 % point being 2.08 V.
</details>

<details><summary>3. You want a low-pass filter with a cutoff of about 340 Hz from a 4.7 kΩ resistor. What capacitor, and which standard E12 value is closest? What is the actual cutoff with it?</summary>

C = 1 / (2π f<sub>c</sub> R) = 1 / (2π × 340 × 4700) = 99.6 nF. The nearest E12 value is 100 nF. The cutoff is then 1 / (2π × 4700 × 10<sup>−7</sup>) = 338.6 Hz. With a ±10 % capacitor the cutoff varies by about ±10 % too, and more if the part is X7R used with a DC bias.
</details>

<details><summary>4. A 10 µF, 6.3 V X7R ceramic is used on a 5 V rail. What can go wrong with the capacitance, and what would you check in the datasheet?</summary>

At 5 V the applied voltage is 79 % of the rating, where high-dielectric-constant ceramics can lose a large fraction of their capacitance (Murata's notice says the change grows with voltage even below the rated voltage, and shows one example at about half at rated voltage, though the size depends on case size and rating). Check the manufacturer's DC bias curve for the exact part number, or use a higher voltage rating or a larger case, and design with the lower capacitance.
</details>

<details><summary>5. A 10 mH coil with 20 Ω of total resistance is connected to a 12 V source. What is the time constant, the final current, and the energy stored at the end?</summary>

τ = L / R = 0.01 / 20 = 0.5 ms. The final current is V / R = 12 / 20 = 0.6 A (an ideal inductor is a short at DC, so only the resistance limits it). The energy is ½ L I² = ½ × 0.01 × 0.36 = 1.8 mJ. After 0.5 ms the current is 63 % of 0.6 A, or 0.38 A.
</details>

<details><summary>6. In the debouncer, why is the press detected in 1.3 ms while the release takes 8.2 ms? What happens if R<sub>2</sub> is raised to 10 kΩ?</summary>

On a press the capacitor discharges through R<sub>1</sub> in parallel with R<sub>2</sub> (909 Ω), so τ = 0.909 ms. On a release it charges through R<sub>1</sub> alone, with τ = 10 ms, toward a threshold that is a longer way off. With R<sub>2</sub> = 10 kΩ the pressed node settles at 5 × 10 / (10 + 10) = 2.5 V, above the 1.5 V falling threshold, so the press is never detected. The circuit values and the gate's thresholds must be chosen together.
</details>

## Go deeper

**Measure a time constant.** Drive 10 kΩ and 100 nF with a square wave, watch the capacitor on an oscilloscope, and check that 63 % takes 1 ms. Then try an X7R and an electrolytic of the same label.

**Download a DC bias curve** for an X7R part you own (Murata, TDK and Samsung publish them) and compare 0 V with 5 V.

**Read** the OpenStax sections and Ganssle's "A Guide to Debouncing" (under Sources), and the early chapters of *The Art of Electronics* by Horowitz and Hill.

**Next:** power supplies, regulators and decoupling, where capacitors become local energy stores and inductors drive switching converters.
