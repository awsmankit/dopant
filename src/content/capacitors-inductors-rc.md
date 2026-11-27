---
title: Capacitors, inductors and RC timing
summary: How capacitors and inductors store energy, how an RC circuit charges and filters, what real capacitors and inductors do that the ideal ones do not, and where all of it appears in AI hardware.
level: foundation
minutes: 45
prerequisites: [series-parallel-dividers]
reviewed: 2026-11-27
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

Resistors only turn electrical energy into heat, and the result at any instant depends only on the instant. Capacitors and inductors are different: they store energy and so give a circuit a memory, which makes timing, filtering, smoothing and oscillation possible. Almost every clock, power supply and sensor interface uses them.

The links to AI hardware are direct. A DRAM cell is one transistor and one tiny capacitor, and the data is the charge on that capacitor, which leaks and has to be refreshed. The supply of a modern accelerator draws large currents that change within nanoseconds, and the capacitors placed beside the chip are what hold the supply voltage steady while the regulator catches up. Wires on a chip have resistance and capacitance, so signals take time to travel along them. In each case the arithmetic is the one in this chapter: charge, current and a time constant.

The chapter also sets up two later ideas. Decoupling, covered in full in the chapter on power supplies, regulators and decoupling, is this chapter's capacitor used as a local energy store. The filter and time-constant arguments return in the chapters on signals, on amplifiers and on analog-to-digital conversion.

## What you will be able to do

- Relate charge, voltage, current and energy in a capacitor and in an inductor.
- Combine capacitors in series and parallel, and say how that differs from resistors.
- Compute an RC time constant, the voltage at any time, and the number of time constants to settle to a given accuracy.
- Compute the cutoff frequency of an RC low-pass or high-pass filter and its gain at any frequency.
- Choose a capacitor type and know what it does badly: ceramic (C0G and X7R), electrolytic and tantalum.
- Explain ESR, ESL, tolerance, leakage, voltage rating and saturation, and read a capacitor or inductor datasheet.
- Design a simple switch debouncer.

## Core ideas

### The capacitor: it stores charge and resists a change in voltage

A **capacitor** is two conductors separated by an insulator. Put a voltage across it and charge collects on the plates, positive on one and negative on the other. Its **capacitance** C, in farads (F), says how much charge it stores per volt. This is a definition: C = Q / V, or Q = C V. A 10 µF capacitor at 5 V holds Q = 10 × 10<sup>−6</sup> × 5 = 50 µC.

The energy stored is **E = ½ C V²**. This is an energy and not a power, and it is stored in the electric field between the plates. A 100 µF capacitor charged to 5 V holds ½ × 100 × 10<sup>−6</sup> × 5² = 1.25 mJ. The V² means that doubling the voltage quadruples the energy. The same V² appears later in the dynamic power of a digital chip, as C V² f.

**Current in a capacitor follows from how fast the voltage changes.** Current is charge per second, so differentiating Q = C V gives **I = C dV/dt**. Read it as follows before reading it as calculus:

- If the voltage is constant, no current flows. At steady DC a capacitor is an open circuit.
- If the voltage changes quickly, a large current flows. A fast edge sees a capacitor as nearly a short circuit.
- To change the voltage across a capacitor you must supply or remove charge, which takes time at a finite current. A capacitor resists changes in voltage.

For example, charging a 10 µF capacitor with a constant 1 mA raises its voltage at 1 mA / 10 µF = 100 V/s, so reaching 5 V takes 5 V / 100 V/s = 50 ms. That "voltage rises at I / C" rule is the whole behaviour of a capacitor driven by a constant-current source.

### Capacitors in parallel and in series

Capacitors combine in the opposite way to resistors.

- **Parallel:** the plate areas add, so **C<sub>total</sub> = C<sub>1</sub> + C<sub>2</sub> + …** Ten µF in parallel with 22 µF is 32 µF.
- **Series:** the same charge flows through each, and the voltages add. Since V = Q / C for each, 1/C<sub>total</sub> = 1/C<sub>1</sub> + 1/C<sub>2</sub> + … The total is smaller than the smallest part: 10 µF in series with 22 µF is 6.875 µF, and 100 nF in series with 10 µF is 99 nF.

In series, the voltage divides **inversely** to the capacitance. Two capacitors of 10 µF and 22 µF in series across 20 V share the voltage as 20 × 22 / 32 = 13.75 V across the smaller one and 20 × 10 / 32 = 6.25 V across the larger one. The smaller capacitor takes the larger voltage, so putting capacitors in series to raise the voltage rating works only when they are matched and balanced, and a mismatch can overstress one of them.

### The RC circuit: charging and discharging

Connect a resistor R in series with a capacitor C and a source V. Kirchhoff's voltage law gives V = i R + v<sub>C</sub>, and the capacitor gives i = C dv<sub>C</sub>/dt. Combining them:

dv<sub>C</sub>/dt = (V − v<sub>C</sub>) / (R C).

This is a statement that the voltage moves toward V at a rate proportional to the remaining gap. The solution is an exponential:

**v<sub>C</sub>(t) = V (1 − e<sup>−t/τ</sup>)** when charging from 0, and **v<sub>C</sub>(t) = V<sub>0</sub> e<sup>−t/τ</sup>** when discharging from V<sub>0</sub> to 0, with the **time constant τ = R C** (OpenStax, section 10.5).

The time constant has units of seconds (ohms times farads). With R = 10 kΩ and C = 100 nF, τ = 10<sup>4</sup> × 10<sup>−7</sup> = 1 ms. After one time constant, the capacitor has covered 1 − e<sup>−1</sup> = 63.2 % of the gap, and 36.8 % remains. Every further time constant removes the same fraction of what is left:

| Time | Charging: fraction of final value | Discharging: fraction remaining |
|---|---|---|
| 0.5 τ | 39.3 % | 60.7 % |
| 1 τ | 63.2 % | 36.8 % |
| 2 τ | 86.5 % | 13.5 % |
| 3 τ | 95.0 % | 5.0 % |
| 4 τ | 98.2 % | 1.8 % |
| 5 τ | 99.3 % | 0.67 % |

**How many time constants to settle?** To get within a fraction ε of the final value, wait t = τ ln(1/ε). Within 1 % takes ln(100) = 4.6 τ, and within 0.1 % takes ln(1000) = 6.9 τ. "Five time constants" is a rule of thumb for "close enough", at 99.3 %. When accuracy matters the number is different. To settle within half a least-significant bit of a 10-bit converter, the error must be below 1/2048 of the step, which needs ln(2048) = 7.6 τ. For 12 bits it is ln(8192) = 9.0 τ. This is why the source resistance and the sampling capacitor of an ADC matter, as the chapter on sensors and the analog world shows.

To find the time to reach a given fraction x of the final value, use t = −τ ln(1 − x). With τ = 1 ms, a node charging toward 5 V reaches 3 V (x = 0.6) after −1 ms × ln(0.4) = 0.92 ms.

**A software view.** The differential equation above, stepped in time, is an exponential moving average. With a time step dt much smaller than τ, v<sub>n+1</sub> = v<sub>n</sub> + (V − v<sub>n</sub>) × dt / τ, which is the update of an exponential moving average with smoothing factor dt / τ. A minimal check in Python, with τ = 1 ms stepped in 10 µs:

```python
tau = 1e-3; dt = 1e-5; v = 0.0
for n in range(100):
    v += (5.0 - v) * dt / tau
print(v)   # 3.17 V after 1 ms; the exact value is 5 * (1 - e**-1) = 3.16 V
```

The small difference is the error of the time-stepping, and it shrinks as dt shrinks. So an RC low-pass filter is the hardware version of an exponential moving average, and the reverse holds for software filters.

```figure
id: rc-charge-plot
kind: interactive
what: A plot of capacitor voltage against time for a 5 V step through R into C. The x axis is time in units of tau (0 to 6), the y axis is voltage from 0 to 5 V. Curves for charging (rising to 5 V) and discharging (falling from 5 V), with markers at 1 tau (3.16 V on the charging curve, 1.84 V on the discharging curve), 2, 3 and 5 tau and dashed horizontal lines at 63.2 percent and 99.3 percent. Sliders set R (1 kOhm to 1 MOhm) and C (1 nF to 100 uF), the plot's time axis rescales in seconds, and a readout shows tau = RC and the time to reach a chosen percentage.
teaches: The shape of an RC response, that one time constant is 63.2 percent, and how R and C set the time scale.
```

### The inductor: it stores energy in a magnetic field and resists a change in current

An **inductor** is a coil of wire, often around a core of magnetic material. Current through the coil makes a magnetic field, and a changing field induces a voltage in the coil that opposes the change. Its **inductance** L, in henries (H), relates the voltage to the rate of change of current: **V = L dI/dt** (OpenStax, section 14.4, which writes the induced voltage as −L dI/dt, the minus sign marking the opposition).

It is the exact dual of a capacitor:

- If the current is constant, the voltage across an ideal inductor is zero. At steady DC an inductor is a short circuit (a real one has the resistance of its wire).
- If the current changes quickly, a large voltage appears. An inductor resists a change in current.
- Forcing the current to stop suddenly, for example by opening a switch in series with a coil, makes dI/dt very large and produces a large voltage spike. That is the reason relays and motors need a flyback diode, which a later chapter explains.

A 10 µH inductor whose current rises 1 A in 10 µs has V = 10 × 10<sup>−6</sup> × (1 / 10 × 10<sup>−6</sup>) = 1 V across it. The energy stored is **E = ½ L I²**: for 10 µH at 2 A, ½ × 10 × 10<sup>−6</sup> × 4 = 20 µJ.

The **RL time constant** is **τ = L / R**. A 100 mH coil with a total series resistance of 50 Ω has τ = 0.1 / 50 = 2 ms, and its current rises to 63 % of its final value in that time (OpenStax, section 14.4). Inductors in series add, and in parallel combine like resistors (if their magnetic fields do not interact).

### Real components are not ideal

A real capacitor behaves like an ideal one in series with two extra elements. The **equivalent series resistance (ESR)** is the lumped resistance of the leads, plates and dielectric losses, and the **equivalent series inductance (ESL)** is the inductance of the leads and internal structure. Vishay's capacitor guide defines both as measured in an equivalent series circuit at a stated frequency. A real capacitor also **leaks**: a small current flows through the dielectric even at steady DC.

ESL has a consequence at high frequency. The capacitance and ESL resonate at f = 1 / (2π √(L C)), the **self-resonant frequency**. Below it the part acts as a capacitor and above it as an inductor. As an illustration with an assumed ESL of 1 nH (real values depend on the part and how it is mounted, so read the datasheet): a 100 nF capacitor resonates at 1 / (2π √(10<sup>−9</sup> × 10<sup>−7</sup>)) = 15.9 MHz, and a 10 µF capacitor at 1.59 MHz. A bigger capacitor is not a better one at high frequency.

A real inductor has **DC resistance (DCR)** in its winding, a self-resonant frequency of its own (the coil's winding capacitance resonates with its inductance, and Coilcraft notes the apparent inductance rises to a peak and falls to zero at that frequency), and a **saturation current**.

```figure
id: real-capacitor-model
kind: schematic
what: Two schematics side by side. Left: a real capacitor model, the ideal capacitor C in series with a resistor ESR and an inductor ESL, with a resistor Rleak in parallel across the C. Right: a real inductor model, the ideal inductor L in series with a resistor DCR, with a capacitor Cwinding in parallel across the whole series pair. Below each, a small impedance-versus-frequency curve on log axes: for the capacitor a V shape (falling, minimum at the self-resonant frequency, then rising); for the inductor a rising line peaking at its own self-resonant frequency and falling after it.
teaches: That every real capacitor becomes inductive above its self-resonant frequency and every real inductor becomes capacitive above its own.
```

### Capacitor types and what each does badly

| Type | Good for | Behaviour to watch |
|---|---|---|
| **Ceramic, C0G** (also written NP0) | Small values (up to nF), timing, filters, resonators where stability matters | Murata's data shows C0G with a drift within ±0.2 % or ±0.05 pF over temperature (whichever is larger), and it stays flat in the aging chart. Values are small for the size |
| **Ceramic, X7R and similar** | Decoupling, bulk bypass, general use: large values in small packages | The capacitance changes with temperature, DC voltage and time (below) |
| **Aluminium electrolytic** | Large values (µF to mF) at low cost, bulk energy storage and filtering | Polarised. Wide tolerance: Vishay lists ±20 % (code M) as a preferred value and −10/+50 % (code T) as another, and the tolerance depends on the series. Higher ESR and a finite life. A reverse voltage can damage it |
| **Tantalum** (solid) | Compact, stable values in the µF range | Polarised, and with a catastrophic failure mode. Vishay says solid tantalum capacitors should never be operated at or above rated voltage, and recommends a working voltage of about 0.5 of rated for MnO<sub>2</sub> types. On a 5 V rail, that means a 10 V part |
| **Polymer** (tantalum or aluminium) | Low ESR, power-supply output filtering | Vishay says polymer tantalum capacitors have much lower ESR and need much less voltage derating than the MnO<sub>2</sub> type |

**Ceramic X7R and DC bias.** "X7R" is a temperature code. Murata's reference sheet for a 4.7 µF, 25 V, 1206 part with the R7 temperature code says its capacitance stays within ±15 % from −55 °C to +125 °C with no applied voltage. That is only part of the story. A high-dielectric-constant ceramic also loses capacitance as DC voltage is applied. Murata's notice states that the capacitance "changes depending on the DC voltage applied" and that the rate of change grows with voltage "even if the applied voltage is below the rated voltage". The example plotted in the notice is a 0.1 µF, 50 V X7R part, which falls to roughly half of its zero-bias capacitance at its rated 50 V (a value read from the graph, accurate to a few percent of the axis). The size of the effect depends strongly on the case size and rated voltage, so this is one example and not a general rule. Capacitance also falls over time (aging) for these types, and Murata cautions that for a circuit needing a tight capacitance tolerance, such as a time-constant circuit, the voltage, temperature and aging behaviour must all be considered. The consequence for design: an X7R capacitor used near its rated voltage may deliver far less than its label, and a timing circuit that must be accurate should use C0G.

**Polarity.** Electrolytic and tantalum capacitors must be connected the right way round, and the marking conventions are opposite. Vishay's electrolytic guide says polarity is shown by a strip, a band or a minus sign for the negative terminal, and/or a plus sign for the positive one. Vishay's surface-mount tantalum parts carry a white bar that marks the **anode**, the positive terminal. A stripe on an aluminium can usually means negative, and a bar on a tantalum chip means positive, so read the datasheet for the part in your hand.

```figure
id: dc-bias-plot
kind: plot
what: A plot of capacitance change in percent (y axis, +20 to -100) against applied DC voltage (x axis, 0 to 50 V) for one ceramic, redrawn from the Murata notice example of a 0.1 uF, 50 V rated X7R (R7) capacitor: a curve starting near zero change at 0 V, bending down gently, and reaching roughly minus 50 percent at 50 V. A dashed vertical line marks the rated voltage, and a second faint curve shows a hypothetical C0G part as a flat line at zero. A note says "one example part, values read from a graph, +/-5 points".
teaches: That a ceramic capacitor's real capacitance depends on the voltage across it, so the label value is only its value at zero bias.
```

### RC filters

Connect the RC circuit as a signal path and it becomes a filter. Take the output across the capacitor and you have a **low-pass filter**: slow signals pass and fast ones are attenuated. Take it across the resistor and you have a **high-pass filter**: fast signals pass and slow (including DC) ones are blocked.

The **cutoff frequency** is **f<sub>c</sub> = 1 / (2π R C)**, which equals 1 / (2π τ). The gain magnitude of the low-pass filter is 1 / √(1 + (f / f<sub>c</sub>)²), so at f<sub>c</sub> it is 1/√2 = 0.707 of the input amplitude. That corresponds to half the power, and is called the **−3 dB point** (decibels are 20 log<sub>10</sub> of an amplitude ratio, and 20 log<sub>10</sub>(0.707) = −3.01 dB). The phase lag there is 45°. The Wikipedia article on RC circuits gives these transfer functions.

| f / f<sub>c</sub> | Low-pass gain | In dB | Phase |
|---|---|---|---|
| 0.1 | 0.995 | −0.04 dB | −5.7° |
| 0.5 | 0.894 | −0.97 dB | −26.6° |
| 1 | 0.707 | −3.01 dB | −45° |
| 2 | 0.447 | −6.99 dB | −63.4° |
| 10 | 0.0995 | −20.04 dB | −84.3° |
| 100 | 0.0100 | −40.0 dB | −89.4° |

Well above f<sub>c</sub> the gain falls by a factor of 10 for each factor of 10 in frequency, which is −20 dB per decade. A first-order filter is gentle: it never makes a sharp cut.

**Example.** To keep a 1 kHz signal and attenuate noise at 10 kHz, take R = 1.6 kΩ (a standard E24 value) and C = 100 nF. Then f<sub>c</sub> = 1 / (2π × 1600 × 10<sup>−7</sup>) = 995 Hz. At 10 kHz, f / f<sub>c</sub> ≈ 10, so the noise is reduced to about 0.1 of its amplitude, 20 dB down. The signal at 1 kHz is at 0.707, 3 dB down, which shows the limit: a first-order filter cannot separate signals that are only a decade apart without hurting the wanted one.

**Loading changes the filter.** The previous chapter's lesson applies. A load R<sub>L</sub> across the capacitor is in parallel with it, so the filter's resistance is R in parallel with R<sub>L</sub> for the time constant, and the DC gain falls to R<sub>L</sub> / (R + R<sub>L</sub>). With a 10 kΩ load on the filter above, DC gain = 10 / 11.6 = 0.862, and the cutoff rises to 1 / (2π × 1379 × 10<sup>−7</sup>) = 1154 Hz, with 1379 Ω the parallel resistance of 1.6 kΩ and 10 kΩ.

**High-pass example.** A coupling capacitor of 1 µF into a 10 kΩ input resistance gives a high-pass cutoff of 1 / (2π × 10<sup>4</sup> × 10<sup>−6</sup>) = 15.9 Hz. Signals above about 16 Hz pass and a DC offset is blocked.

```figure
id: rc-filter-bode
kind: plot
what: A Bode-style plot with frequency on a log x axis (0.01 to 100 times fc) and gain in dB on the y axis (+3 to -40). A low-pass curve flat at 0 dB then bending down through -3 dB at fc and falling at 20 dB per decade, and a high-pass curve rising at 20 dB per decade, passing -3 dB at fc and flattening at 0 dB. Asymptote lines are dashed. Markers at 0.1 fc, fc, 10 fc and 100 fc show -0.04, -3.01, -20.04 and -40 dB. A small phase plot below shows 0 to -90 degrees for the low-pass with -45 at fc.
teaches: What a first-order filter does at each frequency, and where the -3 dB point and the 20 dB per decade slope come from.
```

### Capacitors and inductors as energy stores

A capacitor is a local energy store, and this is the idea behind **decoupling**. A chip's current demand changes in nanoseconds, and the regulator that supplies it, and the wiring from it, cannot respond that fast. A capacitor next to the chip supplies the extra charge. For an illustration, suppose a chip suddenly draws 0.5 A more for 20 ns and the only local source is a 100 nF capacitor. The voltage droop is ΔV = I Δt / C = 0.5 × 20 × 10<sup>−9</sup> / 10<sup>−7</sup> = 0.1 V. The inductance of the path matters as much: through a 1 nH loop, a current step of 100 A in 100 ns produces L dI/dt = 10<sup>−9</sup> × 100 / 10<sup>−7</sup> = 1 V. These are illustrative numbers, but they show why a high-power chip needs capacitors close to the die and supply loops with very low inductance. The chapter on power supplies, regulators and decoupling develops this.

A capacitor is also memory. In a DRAM cell, a single transistor connects a tiny capacitor to a bit line, and the stored charge represents the bit (the one-transistor, one-capacitor cell, or 1T1C). The charge leaks away, so each row has to be refreshed. The Wikipedia article on DRAM says manufacturers typically specify a refresh of each row every 64 ms or less, as defined by the JEDEC standard, so a memory with 8,192 rows refreshes one row about every 7.8 µs on average (64 ms / 8192 = 7.8 µs). The chapter on memory cells covers the design of this cell.

## Worked example: debouncing a push-button

A mechanical switch does not close cleanly. Its contacts bounce for a while, so a microcontroller sees a burst of presses. In Jack Ganssle's measurements of 18 switches, pressed 300 times each, two were exceptions, one that bounced for up to 157 ms on opening and one that took 11.3 ms once to close. The other 16 averaged 1.557 ms of bouncing, with a maximum of 6.2 ms. He found most switches bounced well under 10 ms and suggests a debounce period of 20 to 50 ms.

A debouncer uses an RC filter to hide the bounce. In this circuit, the node A is the input to a Schmitt-trigger gate (one with hysteresis, with separate rising and falling thresholds). The parts: R<sub>1</sub> = 10 kΩ pull-up from 5 V to node A, a capacitor C = 1 µF from node A to ground, and the switch in series with R<sub>2</sub> = 1 kΩ from node A to ground. For the thresholds, assume 3.0 V rising and 1.5 V falling (assumed values, the real ones are in the gate's datasheet).

1. **Released.** The capacitor charges through R<sub>1</sub> toward 5 V with τ = 10 kΩ × 1 µF = 10 ms.
2. **Pressed.** The switch connects R<sub>2</sub> to ground. The node would settle at 5 × 1 / (10 + 1) = 0.45 V, through the parallel resistance 10 kΩ ∥ 1 kΩ = 909 Ω, so τ = 0.909 ms. Starting from 5 V, it falls to 1.5 V after 0.909 ms × ln((5 − 0.45) / (1.5 − 0.45)) = 1.3 ms. The gate sees "pressed" 1.3 ms after the first contact.
3. **A bounce while pressed.** Suppose the contacts open for 1 ms just after the node reaches 1.5 V. The capacitor recharges through R<sub>1</sub> alone: v = 5 − (5 − 1.5) e<sup>−1/10</sup> = 1.83 V, far below the 3.0 V rising threshold, so the gate's output does not change.
4. **Released.** From 0.45 V, the node reaches 3.0 V after 10 ms × ln((5 − 0.45) / (5 − 3)) = 8.2 ms. So release is reported 8.2 ms after the last time the contacts opened.

This design handles the typical 1.6 ms average and the 6.2 ms maximum from Ganssle's data. It does not reach his conservative 20 ms recommendation, and it would not handle the two outliers. A capacitor of 2.2 µF gives τ = 22 ms and a release delay of 18 ms, and an outlier like the 157 ms switch needs software debouncing or a better switch. Two points follow from the circuit. R<sub>2</sub> keeps the capacitor from dumping its charge through the contacts in a spike, and Ganssle also explains that a slowly changing voltage like this must go to a Schmitt-trigger input, since an ordinary input can dither in the region between its logic levels. He advises never running the capacitor directly to a microprocessor input. And since the switch's timing does not need an accurate capacitance, an X7R capacitor is adequate.

```figure
id: debounce-waveform
kind: waveform
what: Two stacked panels sharing a time axis in milliseconds (0 to 25). Top: the raw switch contact voltage with a noisy burst of opens and closes between 2 ms and 5 ms at the press and between 15 ms and 17 ms at the release. Bottom: the node A voltage on a 0 to 5 V axis with horizontal dashed lines at the assumed Schmitt thresholds 3.0 V and 1.5 V. It falls from 5 V to 1.5 V in 1.3 ms after the first contact (with small ripples that stay below 1.83 V), sits near 0.45 V, then after the release rises slowly with the 10 ms time constant to cross 3.0 V 8.2 ms after the last open. A third trace shows the gate output, a single clean high-to-low edge near 3 ms and a single low-to-high edge near 25 ms. A small schematic inset shows R1, R2, C, the switch and the Schmitt gate.
teaches: How an RC filter turns a bursty switch signal into one clean edge, and why the press and release delays differ.
```

## Reading capacitor and inductor symbols, markings and tables

**Symbols.** A capacitor is two short parallel lines (a plate symbol), with a plus mark, or one curved plate, when it is polarised. An inductor is a row of loops or a filled bar. The reference designators are C and L. A ferrite bead is often drawn like an inductor but is a different part, a lossy component for suppressing high-frequency noise. The previous chapter on reading schematics shows these symbols.

**Markings.** Ceramic capacitors have a three-digit code, such as 104 for 100 nF and 475 for 4.7 µF, and a tolerance letter (K is ±10 %, M is ±20 %), as the chapter on datasheets and part markings explains. Electrolytics print the value, the voltage rating and a polarity mark on the can. Inductor marking codes vary between makers, so check the datasheet.

**Datasheet tables.** For a capacitor, read in this order: capacitance and tolerance, rated voltage, the dielectric or temperature characteristic, the temperature range, and then ESR, ripple current and leakage if listed. Murata's reference sheet, for example, defines the rated voltage as "the maximum voltage which may be applied continuously to the capacitor" and lists the capacitance change over temperature under no bias and, for some temperature codes, under 50 % of the rated voltage. For an inductor, read inductance and its tolerance and test frequency, DCR, and two current ratings. Coilcraft's guide explains them: **I<sub>rms</sub>** is based on a stated temperature rise from the power I² × DCR dissipated in the winding, and **I<sub>sat</sub>** is a performance limit. At currents above I<sub>sat</sub> the inductance falls, and datasheets typically give the current at which it has dropped 10 %, 20 % or 30 % from its low-current value. Definitions differ between makers, so compare I<sub>sat</sub> values only if they use the same drop. A ferrite-core inductor has an almost flat inductance until a knee and then falls rapidly, while a powdered-iron one saturates gradually. The usable current is limited by whichever rating is lower.

```figure
id: inductor-saturation-plot
kind: plot
what: Inductance in microhenries (y axis, 0 to 1.2) against DC current in amperes (x axis, 0 to 12) for two inductors in the style of the Coilcraft guide: a ferrite part with a nearly flat curve until a knee near 6 A and then falling steeply, and a powdered-iron part falling smoothly from the start. A horizontal dashed line marks 80 percent of the initial inductance (a 20 percent drop), and vertical markers show where each curve crosses it, labelled Isat (20 percent). A callout says "Isat definitions differ: compare at the same percentage drop".
teaches: What saturation is, why datasheets quote a current for a given inductance drop, and how core material changes the shape.
```

## Common mistakes

- **Treating the capacitor label as the value in the circuit.** X7R and other high-dielectric-constant ceramics lose capacitance with DC bias, temperature and age. Use C0G where the value matters.
- **Reversing a polarised capacitor.** Electrolytics and tantalums have polarity, and the markings differ between types.
- **Running a tantalum or an electrolytic at its rated voltage.** Derate. Vishay's rule of about 0.5 for MnO<sub>2</sub> tantalum means a 10 V part on a 5 V rail.
- **Forgetting ESR and ESL.** A big capacitor stops being a capacitor above its self-resonant frequency.
- **"Five time constants" as a law.** It is a 99.3 % rule of thumb. Work out the settling for the accuracy you need.
- **Forgetting that an RC filter is loaded.** The load changes the cutoff and the gain.
- **Connecting a slow RC node to an ordinary logic input.** A slowly changing voltage lingers between the logic levels. Use a Schmitt-trigger input.
- **Believing an inductor is a short for any signal.** It is a short at steady DC only. For fast changes it can produce large voltages.
- **Ignoring I<sub>sat</sub>.** Beyond the saturation current the inductance collapses, and current can then rise much faster than expected.
- **Treating series capacitors as sharing the voltage equally.** The smaller one takes more.

## Check yourself

<details><summary>1. A 47 µF capacitor is charged by a constant 2 mA. How long does it take to rise by 3 V, and how much energy is stored in it at that point if it started at 0 V?</summary>

The rate is I / C = 2 × 10<sup>−3</sup> / 47 × 10<sup>−6</sup> = 42.6 V/s, so 3 V takes 3 / 42.6 = 70.5 ms. The energy is ½ C V² = ½ × 47 × 10<sup>−6</sup> × 9 = 211.5 µJ. The charge supplied is I t = 2 mA × 70.5 ms = 141 µC, which equals C V = 47 µF × 3 V = 141 µC. ✓
</details>

<details><summary>2. An RC circuit has R = 47 kΩ and C = 10 nF, driven by a 3.3 V step. What is the time constant? When does the capacitor reach 2 V?</summary>

τ = 47,000 × 10 × 10<sup>−9</sup> = 0.47 ms. The fraction is x = 2 / 3.3 = 0.606, so t = −τ ln(1 − x) = −0.47 ms × ln(0.394) = 0.47 × 0.931 = 0.44 ms. At that time the capacitor has just under one time constant, which matches the 63 % point being 2.08 V.
</details>

<details><summary>3. You want a low-pass filter with a cutoff of about 340 Hz from a 4.7 kΩ resistor. What capacitor, and which standard E12 value is closest? What is the actual cutoff with it?</summary>

C = 1 / (2π f<sub>c</sub> R) = 1 / (2π × 340 × 4700) = 99.6 nF. The nearest E12 value is 100 nF. The cutoff is then 1 / (2π × 4700 × 10<sup>−7</sup>) = 338.6 Hz. With a ±10 % capacitor (E12 pairing) the cutoff varies by about ±10 % too, and more if the part is X7R used with a DC bias.
</details>

<details><summary>4. A 10 µF, 6.3 V X7R ceramic is used on a 5 V rail. What can go wrong with the capacitance, and what would you check in the datasheet?</summary>

At 5 V the applied voltage is 79 % of the rating, where high-dielectric-constant ceramics can lose a large fraction of their capacitance (Murata's notice says the change grows with voltage even below the rated voltage, and shows one example at about half at rated voltage, though the size depends on case size and rating). The 10 µF label may deliver much less. Check the manufacturer's DC bias curve for the exact part number, or use a higher voltage rating or a larger case size, and design with the lower capacitance.
</details>

<details><summary>5. A 10 mH coil with 20 Ω of total resistance is connected to a 12 V source. What is the time constant, the final current, and the energy stored at the end?</summary>

τ = L / R = 0.01 / 20 = 0.5 ms. The final current is V / R = 12 / 20 = 0.6 A (an ideal inductor is a short at DC, so only the resistance limits it). The energy is ½ L I² = ½ × 0.01 × 0.36 = 1.8 mJ. After 0.5 ms the current is 63 % of 0.6 A, or 0.38 A.
</details>

<details><summary>6. In the debouncer worked example, why is the press detected in 1.3 ms while the release takes 8.2 ms? What happens if R<sub>2</sub> is raised to 10 kΩ?</summary>

On a press the capacitor discharges through R<sub>1</sub> in parallel with R<sub>2</sub> (909 Ω), so τ = 0.909 ms, and the 1.5 V falling threshold is reached quickly. On a release it charges through R<sub>1</sub> alone, with τ = 10 ms, toward a rising threshold of 3.0 V that is a longer way off. With R<sub>2</sub> = 10 kΩ the pressed node would settle at 5 × 10 / (10 + 10) = 2.5 V, which is above the assumed 1.5 V falling threshold, so the press would never be detected. R<sub>2</sub> has to be small enough that the pressed level falls below the falling threshold, so the values of the circuit and the thresholds of the gate that follows must be chosen together.
</details>

## Go deeper

**Measure a time constant.** Build the 10 kΩ and 100 nF circuit on a breadboard, drive it with a square wave from a function generator or a microcontroller pin, and watch the capacitor voltage on an oscilloscope. Measure the time to reach 63 % and compare it with 1 ms. Then swap in a 100 nF X7R ceramic and an electrolytic of similar value, and see how much the result differs from the label. The chapter on signals and the oscilloscope shows how to read the screen.

**Look at your own capacitors.** Download a DC bias curve for an X7R capacitor in a part you have (Murata, TDK, Samsung and others publish them) and compare the 0 V value with the value at 5 V.

**Read the primary text.** The OpenStax University Physics Volume 2 sections linked under Sources derive the RC and RL equations step by step with worked examples. For circuits, *The Art of Electronics* by Horowitz and Hill covers capacitors, inductors, RC filters and the real-component behaviour in its early chapters.

**Read Ganssle.** "A Guide to Debouncing" by Jack Ganssle (linked under Sources) is a good model of how to measure first and then design.

**Where this goes next.** The next chapter, on power supplies, regulators and decoupling, uses capacitors as local energy stores and inductors as the heart of switching converters. The signals and oscilloscope chapter uses the RC time constant to explain rise time and probe loading, and the diodes chapter uses the inductor's voltage spike to explain the flyback diode.
