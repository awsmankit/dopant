---
title: Capacitors and RC timing
summary: What a capacitor stores, why current flows into it only while its voltage changes, how it charges through a resistor with the time constant τ = R × C, and how that cleans up a bouncing button.
level: foundation
minutes: 15
format: lessons
prerequisites: [series-parallel-dividers, numbers-for-electronics]
needs:
  - what voltage, current and resistance are, and Ohm's law | voltage-current-resistance
  - unit prefixes such as k, m, µ and n | numbers-for-electronics
  - the rule that each step closes 63 % of a gap | numbers-for-electronics
  - a resistor in series with another part | series-parallel-dividers
reviewed: 2026-11-29
sources:
  - University Physics Volume 2, section 8.1, capacitors and capacitance (OpenStax) | https://openstax.org/books/university-physics-volume-2/pages/8-1-capacitors-and-capacitance
  - University Physics Volume 2, section 8.3, energy stored in a capacitor (OpenStax) | https://openstax.org/books/university-physics-volume-2/pages/8-3-energy-stored-in-a-capacitor
  - University Physics Volume 2, section 10.5, RC circuits (OpenStax) | https://openstax.org/books/university-physics-volume-2/pages/10-5-rc-circuits
  - RC circuit (charging, discharging and the time constant) | https://en.wikipedia.org/wiki/RC_circuit
  - A Guide to Debouncing (Jack Ganssle; copy hosted by the University of Utah) | https://my.eng.utah.edu/~cs5780/debouncing.pdf
  - Dynamic random-access memory (cell structure and refresh) | https://en.wikipedia.org/wiki/Dynamic_random-access_memory
---

## Why this matters

A resistor reacts only to the present moment. A capacitor stores electric charge, so it remembers a little of the past. That lets a circuit make delays, smooth out sudden jumps and ignore a jittery button. Your computer's main memory stores every 0 and 1 as charge on a tiny capacitor.

## What you will be able to do

- Work out how much charge a capacitor holds at a given voltage.
- Predict when current flows into a capacitor, and how much.
- Use the time constant R × C to say how long charging takes.

## What a capacitor is

A **capacitor** is two metal plates with an insulator between them, a material that carries no current. Put a voltage across it and electric **charge** piles up: + on one plate, an equal − on the other. The charge is **Q = C × V**. The **capacitance** C is the charge held per volt, measured in farads (F). Predict what 10 µF holds at 3 V, then drag to check: 30 µC (microcoulombs; the coulomb is the unit of charge).

```figure
id: capacitor-stores-charge
kind: interactive
what: A capacitor drawn as two plates with a shaded insulator between, + signs on the top plate and − signs on the bottom, one pair for every 5 µC. Clicking it cycles 1 µF, 4.7 µF and 10 µF, drawn with wider plates for more capacitance. Beside it, charge (0 to 50 µC) against voltage (0 to 5 V) as three straight lines from zero, one per size, with the chosen one highlighted; a draggable dot on it sets the voltage in 0.25 V steps and reads Q = C × V.
teaches: The charge on a capacitor is proportional to the voltage across it, and capacitance is the charge held per volt.
```

<details class="more"><summary>More detail: units, energy, series and parallel, and two big uses</summary>

**Units.** One coulomb is the charge that one ampere carries past a point in one second. One farad holds one coulomb per volt, 1 F = 1 C / 1 V (OpenStax, section 8.1). A farad is huge, so real parts are in microfarads (µF, 10<sup>−6</sup> F), nanofarads (nF, 10<sup>−9</sup> F) and picofarads (pF, 10<sup>−12</sup> F). Careful: the letter C names the capacitance in formulas, and the coulomb's unit symbol is also C. A 10 µF capacitor at 5 V holds 10 × 10<sup>−6</sup> × 5 = 50 µC.

**Energy** is E = ½ C V², stored in the electric field between the plates (OpenStax, section 8.3). A 100 µF capacitor at 5 V holds ½ × 100 × 10<sup>−6</sup> × 5² = 1.25 mJ. Doubling the voltage quadruples the energy; the same V² appears later in a digital chip's power, C V² f.

**Series and parallel combine the opposite way to resistors.** In parallel the plate areas add: 10 µF and 22 µF make 32 µF. In series 1/C<sub>total</sub> = 1/C<sub>1</sub> + 1/C<sub>2</sub>, smaller than the smallest part: 10 µF and 22 µF make 6.875 µF, and 100 nF with 10 µF makes 99 nF. In series the voltage divides **inversely** to capacitance: across 20 V, the 10 µF takes 20 × 22 / 32 = 13.75 V and the 22 µF takes 6.25 V. Stacking capacitors to raise a voltage rating works only if they are matched and balanced.

**Decoupling.** A chip's current changes in nanoseconds; its regulator and wiring cannot respond that fast, so a capacitor beside the chip supplies the charge. As an illustration, a chip drawing 0.5 A more for 20 ns from only a 100 nF capacitor droops ΔV = I Δt / C = 0.5 × 20 × 10<sup>−9</sup> / 10<sup>−7</sup> = 0.1 V. The chapter on power supplies, regulators and decoupling develops this.

**Memory.** A DRAM (dynamic random-access memory) cell is one transistor and one tiny capacitor (1T1C); the charge is the bit. It leaks, so rows are refreshed: manufacturers typically specify every row every 64 ms or less (JEDEC), so 8,192 rows means one row about every 64 ms / 8192 = 7.8 µs on average.

</details>

## Current needs a changing voltage

To raise a capacitor's voltage, charge must flow in. So current flows only while the voltage is **changing**: current = C × (how fast V changes). How fast V changes is the **slope** of the voltage line, in volts per second. A steady voltage, even 5 V, means no current. Shortcut: microfarads × volts per millisecond = milliamps.

```figure
id: capacitor-current-slope
kind: interactive
what: A 10 µF capacitor drawn as two plates with + and − charges, beside two plots over 0 to 100 ms. Top, the voltage across it, set by five draggable dots at 0, 25, 50, 75 and 100 ms (starting at 0, 2.5, 5, 5 and 0 V). Below, the current into it as bars, one per stretch, equal to 10 µF times the slope (1 mA, 1 mA, 0 and −2 mA at the start). A draggable time cursor reads the voltage, the current and the charge Q = C × V at that moment.
teaches: A capacitor's current is set by how fast its voltage changes, not by the voltage itself, and the charge it holds is C times V.
```

<details class="more"><summary>More detail: the formula, and two examples in numbers</summary>

Written with calculus, the rule is **I = C dV/dt**, where dV/dt means "how fast V changes", the slope.

- Constant voltage, no current: at a steady voltage a capacitor is an open circuit.
- A fast change needs a large current: a sudden edge sees a capacitor as nearly a short circuit.
- Changing the voltage takes charge, which takes time at a limited current. A capacitor resists changes in voltage.

**The drawing's starting shape.** Charging 10 µF with a steady 1 mA raises it at 1 mA / 10 µF = 100 V/s (0.1 V per ms), so 5 V takes 50 ms. Dropping 5 V in 25 ms is 0.2 V per ms, and 10 µF × 0.2 V/ms = 2 mA flowing out.

**A harder example.** A 47 µF capacitor is charged by a steady 2 mA. The rate is I / C = 2 × 10<sup>−3</sup> / 47 × 10<sup>−6</sup> = 42.6 V/s, so rising 3 V takes 3 / 42.6 = 70.5 ms. The charge supplied is I t = 2 mA × 70.5 ms = 141 µC, which equals C V = 47 µF × 3 V = 141 µC, and the energy then stored is ½ C V² = ½ × 47 × 10<sup>−6</sup> × 9 = 211.5 µJ.

</details>

## Charging through a resistor

Now charge it from 5 V through a resistor. The voltage across the resistor is the **gap** between the supply and the capacitor, and by Ohm's law it sets the current. As the capacitor fills, the gap shrinks, so the current and the rise both slow down. The capacitor creeps toward 5 V.

```figure
id: rc-gap-current
kind: interactive
what: A 5 V supply, a 10 kΩ resistor and a 100 nF capacitor to ground, with the gap across the resistor bracketed and the current arrow labelled. Below, the capacitor's voltage against time from 0 to 5 ms (one time constant is 1 ms) with a dashed line at 5 V, faint bars showing the gap left at each millisecond (100, 37, 14, 5, 2 and 0.7 %), and a draggable dot on the curve. At the dot a bold bar shows the gap; read-outs give the gap, the current (gap ÷ 10 kΩ) and how fast the capacitor is rising in volts per millisecond.
teaches: The gap across the resistor drives the current and so the speed of charging, which is why the curve starts steep and flattens out, losing the same fraction of the gap every time constant.
```

## The time constant

How quickly is set by the **time constant**, written τ (the Greek letter tau): **τ = R × C**, in seconds. In each τ the capacitor closes 63.2 % of the gap that is left. After 5 τ it is at 99.3 %: call it done. Shortcut: kilohms × microfarads = milliseconds, so 10 kΩ and 0.1 µF give 1 ms. Discharging works the same way, toward 0 V.

```figure
id: rc-charge-plot
kind: interactive
what: A circuit with a 5 V battery, a clickable two-way switch (charge or discharge), a resistor R and a capacitor C to ground, beside a plot of capacitor voltage against time from 0 to 6 time constants. Clicking the switch draws the charging or discharging curve live; dashed lines mark 63.2 % and 99.3 %, with 3.16 V and 1.84 V labelled at one time constant. Knobs beside R (1 kΩ to 1 MΩ) and C (1 nF to 100 µF) change τ = RC, and the time labels under the axis stretch while the curve keeps its shape. A draggable probe on the curve reads the time and the percentage.
teaches: The shape of an RC response, that one time constant is 63.2 percent, and that R and C only set the time scale.
```

<details class="more"><summary>More detail: the equation, the table, settling time and the software view</summary>

Kirchhoff's voltage law gives V = i R + v<sub>C</sub> and the capacitor gives i = C dv<sub>C</sub>/dt, so dv<sub>C</sub>/dt = (V − v<sub>C</sub>) / (R C): the voltage moves toward V at a rate proportional to the gap left. The solution is **v<sub>C</sub>(t) = V (1 − e<sup>−t/τ</sup>)** when charging from 0 and **v<sub>C</sub>(t) = V<sub>0</sub> e<sup>−t/τ</sup>** when discharging, with **τ = R C** (OpenStax, section 10.5). Here e ≈ 2.718 is the base of natural logarithms; e<sup>−1</sup> = 0.368 is the 36.8 % of the gap left after one τ, and 1 − e<sup>−1</sup> = 63.2 % is the part closed. With 10 kΩ and 100 nF, τ = 10<sup>4</sup> × 10<sup>−7</sup> = 1 ms.

| Time | Charging: fraction of final value | Discharging: fraction remaining |
|---|---|---|
| 0.5 τ | 39.3 % | 60.7 % |
| 1 τ | 63.2 % | 36.8 % |
| 2 τ | 86.5 % | 13.5 % |
| 3 τ | 95.0 % | 5.0 % |
| 4 τ | 98.2 % | 1.8 % |
| 5 τ | 99.3 % | 0.67 % |

**How long to settle?** To get within a fraction ε of the final value, wait τ ln(1/ε): 1 % takes 4.6 τ, 0.1 % takes 6.9 τ. "Five time constants" is a 99.3 % rule of thumb. Settling within half a step of a 10-bit converter (1/2048) needs ln(2048) = 7.6 τ, and 12 bits needs 9.0 τ, which is why an ADC's source resistance and sampling capacitor matter. To reach a fraction x, t = −τ ln(1 − x): with τ = 1 ms, a node charging toward 5 V reaches 3 V after −1 ms × ln(0.4) = 0.92 ms.

**A worked example.** R = 47 kΩ and C = 10 nF, driven by a 3.3 V step: τ = 47,000 × 10 × 10<sup>−9</sup> = 0.47 ms. To reach 2 V, x = 2 / 3.3 = 0.606, so t = −0.47 ms × ln(0.394) = 0.44 ms, just under one τ, which matches the 63 % point being 2.08 V.

**A software view.** Stepped in time with dt much smaller than τ, the equation is v<sub>n+1</sub> = v<sub>n</sub> + (V − v<sub>n</sub>) × dt / τ: an exponential moving average with smoothing factor dt / τ.

```python
tau = 1e-3; dt = 1e-5; v = 0.0
for n in range(100):
    v += (5.0 - v) * dt / tau
print(v)   # 3.17 V after 1 ms; the exact value is 5 * (1 - e**-1) = 3.16 V
```

The small difference is the time-stepping error, and it shrinks with dt. An RC low-pass filter, in the next chapter, is the hardware version of an exponential moving average.

</details>

## Debouncing a button

A push-button's metal contacts **bounce**: they open and close several times in the first few milliseconds. A chip reading the button would count many presses. An RC on the input changes too slowly to follow the bounces. A chip input reads a voltage as **high** (near the supply) or **low** (near 0 V). A **Schmitt-trigger** input switches to low only below 1.5 V and back to high only above 3.0 V, so it sees one press and one release.

```figure
id: debounce-waveform
kind: interactive
what: The debounce circuit (R1 = 10 kΩ from 5 V to node A, C = 1 µF from A to ground, the button with R2 = 1 kΩ from A to ground, A into a Schmitt-trigger input) beside three traces over 0 to 50 ms. Top, the button contacts, bouncing at the press (3 ms) and the release (22 ms), with a draggable handle that sets the bounce length (0.5 to 6.2 ms). Middle, the voltage at A with dashed thresholds at 3.0 V rising and 1.5 V falling. Bottom, what the input reports, green with one edge each way, red when extra edges get through. A notched knob on C sets 0.1 to 4.7 µF; read-outs give the press and release delays and the number of extra edges.
teaches: An RC filter turns a bouncing switch into one clean edge each way, the press is seen faster than the release, and too small a capacitor lets bounces through.
```

<details class="more"><summary>More detail: the measurements, and the numbers step by step</summary>

In Jack Ganssle's measurements of 18 switches, pressed 300 times each, 16 averaged 1.557 ms of bouncing with a maximum of 6.2 ms; one bounced for up to 157 ms on opening and one once took 11.3 ms to close. He suggests a debounce period of 20 to 50 ms. The thresholds here (3.0 V rising, 1.5 V falling) are assumed; a real gate's are in its datasheet.

1. **Released.** C charges through R1 toward 5 V with τ = 10 kΩ × 1 µF = 10 ms.
2. **Pressed.** A heads for 5 × 1 / (10 + 1) = 0.45 V through 10 kΩ ∥ 1 kΩ = 909 Ω, so τ = 0.909 ms. From 5 V it reaches 1.5 V after 0.909 ms × ln((5 − 0.45) / (1.5 − 0.45)) = 1.3 ms.
3. **A bounce while pressed.** If the contacts open for 1 ms just after A reaches 1.5 V, C recharges through R1 alone to 5 − (5 − 1.5) e<sup>−1/10</sup> = 1.83 V, far below 3.0 V: no change.
4. **Released.** From 0.45 V, A reaches 3.0 V after 10 ms × ln((5 − 0.45) / (5 − 3)) = 8.2 ms after the contacts last open (a little sooner if the release bounce has already lifted A).

This handles Ganssle's 6.2 ms maximum but not his conservative 20 ms, nor the outliers. 2.2 µF gives τ = 22 ms and an 18 ms release delay; a 157 ms switch needs software debouncing or a better switch. R2 stops C dumping its charge through the contacts in a spike, and Ganssle advises a Schmitt-trigger input because an ordinary one can dither while a slow voltage crosses between logic levels. The timing does not need an accurate capacitance, so a cheap ceramic part is fine here.

**Why the press is quicker than the release.** On a press C discharges through R1 and R2 in parallel (909 Ω), so τ = 0.909 ms. On a release it charges through R1 alone, with τ = 10 ms, toward a threshold that is a longer way off. If R2 were raised to 10 kΩ, the pressed node would settle at 5 × 10 / (10 + 10) = 2.5 V, above the 1.5 V threshold, so the press would never be seen: the resistors and the gate's thresholds must be chosen together.

</details>

## Common mistakes

- **Expecting current at a steady voltage.** A capacitor at a steady voltage passes none, whatever that voltage is.
- **Expecting it to arrive in one τ.** One time constant is 63.2 % of the way; allow about 5 τ, and more if you need high accuracy.
- **Dropping the prefixes.** Ohms × farads gives seconds; kilohms × microfarads gives milliseconds.
- **Too small a debounce capacitor.** The voltage then follows the bounces, and extra presses get through.
- **A slow RC voltage into an ordinary chip input.** With one switching level, its reading can flicker between high and low while the voltage crosses; use a Schmitt-trigger input.

## Check yourself

<details><summary>1. How much charge does a 4.7 µF capacitor hold at 2 V?</summary>

Q = C × V = 4.7 µF × 2 V = 9.4 µC (microcoulombs).
</details>

<details><summary>2. A 10 µF capacitor sits at a steady 5 V. What current flows into it? Then its voltage starts rising by 1 V every 10 ms. What current now?</summary>

At a steady 5 V, no current: the voltage is not changing. Rising 1 V per 10 ms is 0.1 V per millisecond, so by the shortcut the current is 10 µF × 0.1 V/ms = 1 mA.
</details>

<details><summary>3. A 10 kΩ resistor charges a 100 nF capacitor from 0 V toward 5 V. What is the time constant? Roughly what is the capacitor's voltage after one time constant, and after five?</summary>

τ = R × C = 10 kΩ × 0.1 µF = 1 ms. After 1 ms it has closed 63.2 % of the 5 V gap: about 3.16 V. After 5 ms it is at 99.3 %: about 4.97 V, as good as done.
</details>

<details><summary>4. A capacitor is already at 1 V and charges toward 5 V. Where is it after one time constant?</summary>

The gap is 5 − 1 = 4 V. One time constant closes 63.2 % of it: 0.632 × 4 = 2.53 V. So the capacitor is at 1 + 2.53 = 3.53 V. The rule works on the gap, not on the supply voltage.
</details>

<details><summary>5. In the button circuit, why does the RC stop the bounces, and what happens if the capacitor is made much smaller?</summary>

The capacitor's voltage changes too slowly to follow the quick bounces, so it does not cross the Schmitt input's thresholds again until the button has settled. With a much smaller capacitor the time constant is shorter, the voltage follows the bounces, and extra presses get through.
</details>

## Go deeper

**Measure a time constant.** Drive 10 kΩ and 100 nF with a square wave, watch the capacitor on an oscilloscope, and check that 63 % takes 1 ms.

**Read** OpenStax sections 8.1 and 10.5 and Ganssle's "A Guide to Debouncing" (under Sources), and the early chapters of *The Art of Electronics* by Horowitz and Hill.

**Next:** filters, inductors and real capacitors. The same R and C, fed a wave instead of a step, let slow signals through and shrink fast ones.
