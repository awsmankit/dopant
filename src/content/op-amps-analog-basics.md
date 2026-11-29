---
title: Amplifiers, op-amps and analog basics
summary: How an op-amp with negative feedback becomes a precise amplifier, buffer, summer or filter, the two golden rules and when they fail, and the real limits (bandwidth, slew rate, offset, bias current, output swing) that you read from a datasheet.
level: intermediate
minutes: 30
format: lessons
prerequisites: [transistors-bjt-mosfet]
needs:
  - decibels and log axes | numbers-for-electronics
  - frequency and sine waves | waves-and-frequency
  - the voltage divider | series-parallel-dividers
  - the RC filter | capacitors-inductors-rc
reviewed: 2026-11-29
sources:
  - TI LM358B / LM2904B family datasheet, SLOS068AB (revised October 2024) | https://www.ti.com/lit/ds/symlink/lm358.pdf
  - TI TLV9061, TLV9062, TLV9064 10-MHz RRIO CMOS op amps datasheet, SBOS839N (revised July 2026) | https://www.ti.com/lit/ds/symlink/tlv9061.pdf
  - TI INA126, INA2126 micropower instrumentation amplifiers datasheet, SBOS062D (revised December 2025) | https://www.ti.com/lit/ds/symlink/ina126.pdf
  - UC Berkeley EECS 16A, Note 18, Op-amps in negative feedback (Fall 2023) | https://eecs16a.org/lecture/Note18.pdf
  - Fiore, J. M., Operational Amplifiers and Linear Integrated Circuits, section 5.3 Gain-bandwidth product (Engineering LibreTexts) | https://eng.libretexts.org/Bookshelves/Electrical_Engineering/Electronics/Operational_Amplifiers_and_Linear_Integrated_Circuits_-_Theory_and_Application_(Fiore)/05:_Practical_Limitations_of_Op_Amp_Circuits/5.03:_Gain-Bandwidth_Product
  - TI SLOA030A, Single-supply op amp design techniques (Mancini, 2001) | https://www.ti.com/lit/an/sloa030a/sloa030a.pdf
  - TI SLVA072, Technical review of low dropout voltage regulator operation and performance | https://www.ti.com/lit/pdf/slva072
---

## Why this matters

Sensors give millivolts, supplies must hold steady, and clocks must ignore noise. All of that is **analog**: voltages that take any value. The op-amp, with negative feedback, is the main building block, and the same feedback idea sits inside the regulators, clock circuits and converters of every AI chip.

## What you will be able to do

- Set an amplifier's gain with two resistors, and say when the output clips.
- Recognise five core op-amp circuits and a comparator with hysteresis.
- Check a part against a job using its datasheet: bandwidth, slew rate, swing and offset.

## An op-amp alone only compares

An **op-amp** (operational amplifier) is a chip with two inputs, + and −, and one output. It multiplies the difference between its inputs by about 140,000. A tenth of a millivolt already pushes the output to its limit. Used alone, it is a **comparator**: its output only says which input is higher.

```figure
id: opamp-open-loop
kind: interactive
what: A plot of output voltage (−15 V to +15 V) against the input difference V+ − V− (−300 µV to +300 µV) for an op-amp with gain 140,000 and no feedback. The curve is flat at −13 V, rises steeply through a shaded window of ±93 µV, then is flat at +13 V. A draggable dot on the curve sets the input difference; an inset schematic shows the op-amp with V− grounded, the V+ value and the output value, and the readout says whether it is amplifying or stuck at a limit.
teaches: With no feedback the output sits at one limit or the other for almost any input, so an op-amp alone is a comparator, not an amplifier.
```

<details class="more"><summary>More detail: what is inside, and the datasheet numbers</summary>

An **operational amplifier (op-amp)** has two inputs, the **non-inverting input (+)** and the **inverting input (−)**, one output and power pins. It amplifies the difference: **V<sub>out</sub> = A × (V<sub>+</sub> − V<sub>−</sub>)**, where A is the **open-loop gain**, the gain with no feedback.

The TI LM358B datasheet gives a typical open-loop gain of 140 V/mV (140,000, or 20 × log<sub>10</sub>(140,000) = 103 dB), with a minimum of 70 V/mV (97 dB), measured at DC with a 15 V supply. The TLV9061 specifies 104 dB minimum and 130 dB typical at 5.5 V. With a gain of 140,000 and a 13 V output swing, the input difference needed is only 13 / 140,000 = 93 µV.

Used like this, as the Berkeley EECS 16A notes put it, any slight difference between the inputs gives an output "railed to either V<sub>DD</sub> or V<sub>SS</sub>". That is useful for deciding which of two voltages is larger, and useless for amplifying in proportion.

Inside, the input stage is a **differential pair**: two matched transistors sharing a current source, followed by more gain stages and an output stage. The internals explain the datasheet: the LM358B's bipolar inputs draw about 10 nA each, while the CMOS TLV9061 specifies 0.5 pA, a ratio of 20,000.

</details>

## Feedback sets the gain

Feed part of the output back to the (−) input and the op-amp settles where its inputs are equal. The gain then depends only on two resistors: **1 + Rf/Rg**. The output still cannot pass the supply.

```figure
id: opamp-noninverting-waveform
kind: interactive
what: Left, a non-inverting amplifier schematic with Rf from the output to the (−) input and Rg from (−) to ground, each with a draggable value knob (E12 values). Right, two time plots over two cycles. The top strip shows the input sine V+ (blue) with a draggable crest setting its amplitude, and V− as a dashed orange trace on top of it. The bottom strip shows the output with dashed ±12 V supply rails. When the gain times the input exceeds 12 V the output flattens at the rails, and the dashed V− trace leaves the input at the peaks.
teaches: Two resistors set the gain (1 + Rf/Rg); the output clips at the supply, and while it is clipped the inputs are no longer equal.
```

<details class="more"><summary>More detail: the two golden rules, and why the op-amp's own gain drops out</summary>

**Negative feedback** connects part of the output to the inverting input, so the output acts to reduce the difference between the inputs. For an ideal op-amp in negative feedback, the Berkeley notes give two **golden rules**:

1. **No current flows into either input.** The inputs connect only to transistor gates or bases. This holds with or without feedback, as far as the real bias current is small.
2. **The two inputs are at the same voltage.** This holds *only* with negative feedback, and only while the output is not at a limit.

**Why A drops out.** With the fed-back fraction β = R<sub>g</sub> / (R<sub>f</sub> + R<sub>g</sub>), V<sub>−</sub> = β V<sub>out</sub> and V<sub>out</sub> = A (V<sub>in</sub> − β V<sub>out</sub>), so **V<sub>out</sub> / V<sub>in</sub> = A / (1 + Aβ)**. When Aβ is much larger than 1 this approaches 1/β = 1 + R<sub>f</sub>/R<sub>g</sub>. With R<sub>f</sub> = 10 kΩ and R<sub>g</sub> = 1 kΩ the ideal gain is 11. With A = 140,000 the exact gain is 10.9991 (0.008 % low), and with the minimum A = 70,000 it is 10.9983 (0.016 % low). The gain has moved from the op-amp, whose A varies from part to part and with temperature, to the resistors, which can be accurate.

**Derivation.** By rule 2, V<sub>−</sub> = V<sub>in</sub>. By rule 1, the same current flows through R<sub>g</sub> and R<sub>f</sub>, so V<sub>in</sub> = V<sub>out</sub> × R<sub>g</sub> / (R<sub>f</sub> + R<sub>g</sub>), which gives **G = 1 + R<sub>f</sub> / R<sub>g</sub>**. The gain is at least 1, the output has the same sign as the input, and the input resistance is very high.

</details>

## Five circuits, two rules

With feedback, two rules hold: **no current flows into either input**, and **the output adjusts until both inputs are at the same voltage**. With them, Ohm's law works out every common op-amp circuit. In the inverting circuit (+) is grounded, so the rules hold (−) at 0 V too, a **virtual ground**, and the gain is −R<sub>f</sub>/R<sub>in</sub>. Pick one and drag the inputs: V− stays equal to V+ until the output hits the supply.

```figure
id: opamp-core-circuits
kind: interactive
what: One schematic at a time, chosen from five: voltage follower, non-inverting (Rf 10 kΩ, Rg 1 kΩ, gain 11), inverting (Rin 10 kΩ, Rf 100 kΩ, gain −10), summing (three 10 kΩ, output −(V1 + V2)) and difference (four 10 kΩ, output V2 − V1). The inverting input is on top. Each input has a draggable voltage knob (−2 V to +2 V). Tags show V− and V+ (green when equal, red when not), an arrow shows the current through the feedback resistor, "virtual ground" marks the (−) node of the inverting and summing circuits, and the gain formula is written underneath. The output is limited to ±12 V.
teaches: How to recognise each circuit, where the signal enters, and the gain that follows from the two golden rules; and that the rules fail when the output is at a limit.
```

<details class="more"><summary>More detail: each circuit derived, loading, and resistor matching</summary>

**Voltage follower (buffer).** Output tied to (−), signal to (+): **V<sub>out</sub> = V<sub>in</sub>**. The input draws almost no current and the output can supply current, which solves the loading problem from the dividers chapter. That divider (12 V, 15 kΩ over 10 kΩ) gave 4.8 V unloaded and 4.53 V with a 100 kΩ load; with a follower between them the divider stays at 4.8 V. Its Thévenin resistance is 15 kΩ ∥ 10 kΩ = 6 kΩ; the LM358B's bias current (10 nA typical, 35 nA maximum) gives at worst 35 nA × 6 kΩ = 0.21 mV of error. From a 1 MΩ source the same current gives 35 mV, but the TLV9061's 0.5 pA gives only 0.5 µV.

**Inverting amplifier.** Signal through R<sub>in</sub> to (−), R<sub>f</sub> from output to (−), (+) grounded. Rule 2 holds (−) at 0 V, a **virtual ground**. The current V<sub>in</sub>/R<sub>in</sub> all flows through R<sub>f</sub>, so **G = −R<sub>f</sub> / R<sub>in</sub>**. The source sees R<sub>in</sub> to ground, so this circuit loads it. With 10 kΩ and 100 kΩ, G = −10.

**Summing amplifier.** Several input resistors into the virtual ground: V<sub>out</sub> = −R<sub>f</sub> (V<sub>1</sub>/R<sub>1</sub> + V<sub>2</sub>/R<sub>2</sub> + …). The inputs do not interact. R<sub>2</sub> = 20 kΩ gives −(V<sub>1</sub> + 0.5 V<sub>2</sub>); binary-weighted resistors make a simple digital-to-analog converter.

**Difference amplifier.** V<sub>1</sub> through R<sub>1</sub> to (−), V<sub>2</sub> through R<sub>3</sub> to (+), R<sub>2</sub> from output to (−), R<sub>4</sub> from (+) to ground. With R<sub>3</sub> = R<sub>1</sub> and R<sub>4</sub> = R<sub>2</sub>, **V<sub>out</sub> = (R<sub>2</sub>/R<sub>1</sub>)(V<sub>2</sub> − V<sub>1</sub>)**. Its rejection of the common part depends on matching: with four 10 kΩ resistors at ±1 %, the worst of the 16 high/low combinations gives a common-mode gain of 0.0202, a **common-mode rejection ratio** of 49.5 (33.9 dB). A 1 V common signal can appear as 20 mV at the output.

</details>

## Hysteresis stops the chatter

A comparator with one threshold flips on every wobble of noise near it. A resistor from the output back to (+) gives two thresholds, a **Schmitt trigger**; noise smaller than the gap cannot flip it back.

```figure
id: schmitt-trigger-hysteresis
kind: interactive
what: Top, a noisy input ramping slowly from 1.5 V to 3.5 V and back, with the plain 2.5 V threshold dotted and the Schmitt trigger's two thresholds dashed (2.727 V and 2.273 V with Rf 100 kΩ, R1 10 kΩ, 2.5 V reference, 5 V supply). A dot on the upper threshold is dragged to open or close the gap, which picks Rf; a knob on the right sets the noise (0 to ±0.3 V). Below, two output strips: the plain comparator and the Schmitt trigger, each with its count of switches.
teaches: Positive feedback creates two thresholds so that noise near the switching point cannot cause repeated output changes; too wide a gap and the signal never switches it.
```

<details class="more"><summary>More detail: computing the two thresholds</summary>

The circuit: 5 V supply, signal on (−), a 2.5 V reference joined to the (+) node through R<sub>1</sub> = 10 kΩ, and R<sub>f</sub> = 100 kΩ from the output to (+). By superposition, V<sub>+</sub> = (V<sub>ref</sub> R<sub>f</sub> + V<sub>out</sub> R<sub>1</sub>) / (R<sub>1</sub> + R<sub>f</sub>). With the output swinging between 0 V and 5 V:

- Output high (5 V): V<sub>+</sub> = (2.5 × 100 + 5 × 10) / 110 = **2.727 V**. It stays high until the input rises above this.
- Output low (0 V): V<sub>+</sub> = 2.5 × 100 / 110 = **2.273 V**. It stays low until the input falls below this.

The gap is 0.455 V (= 5 V × R<sub>1</sub>/(R<sub>1</sub> + R<sub>f</sub>)), so noise of less than about ±0.2 V around 2.5 V no longer causes chatter.

Op-amps work as comparators, but dedicated comparator chips are designed for it. An op-amp driven into its limit takes time to recover: the LM358B lists a typical overload recovery of 10 µs, the TLV9061 0.2 µs. Check that the datasheet allows open-loop use first.

</details>

## More gain, less bandwidth

The op-amp's own gain is huge only at low frequency; it falls tenfold per decade. Your amplifier's gain stays flat until it meets that line, so its bandwidth is the **gain-bandwidth product** divided by the gain.

```figure
id: opamp-gain-bandwidth
kind: interactive
what: A gain-against-frequency plot, 1 Hz to 100 MHz and −20 dB to 140 dB, with the single-pole open-loop curves of the LM358B (103 dB flat to 8.6 Hz, reaching 0 dB at 1.2 MHz) and the TLV9061 (130 dB, reaching 0 dB at 10 MHz, dashed blue). A draggable dot sets the closed-loop gain (1 to 10,000); its flat line bends down where it meets each open-loop curve, and the two meeting points are marked with their frequencies (109 kHz and 909 kHz at gain 11).
teaches: Closed-loop gain is flat until it meets the falling open-loop curve, so the bandwidth at a given gain is GBW divided by that gain.
```

<details class="more"><summary>More detail: the numbers, and the inverting case</summary>

Fiore writes that "the product of any break frequency and its corresponding gain is a constant": the **gain-bandwidth product (GBW)**, equal to the frequency where the open-loop gain falls to 1. The LM358B specifies 1.2 MHz, the TLV9061 10 MHz.

Closed-loop bandwidth is GBW divided by the **noise gain**. For a non-inverting amplifier the noise gain equals the gain; for an inverting one it is one more than the gain's size, so gain −10 has bandwidth GBW / 11.

For gain 11: LM358B 1.2 MHz / 11 = **109 kHz**, TLV9061 **909 kHz**. Gain 101 gives 11.9 kHz with the LM358B, gain 1001 gives 1.2 kHz. At those frequencies the gain is already 3 dB (about 30 %) low, so usable bandwidth is lower still. The LM358B's 140,000 at DC with a 1.2 MHz GBW puts its first corner at 1.2 MHz / 140,000 = 8.6 Hz: "very high gain" is a DC statement.

This single-pole model is an approximation, good until stability (phase margin) matters.

</details>

## Four numbers decide if a part works

Amplify by 10 on a 5 V supply. Four datasheet numbers decide whether the result looks like the input: **output swing** (how close to the supply the output can get), **slew rate** (the fastest the output can change), bandwidth, and **offset** (a small built-in input error, multiplied by the gain).

```figure
id: opamp-datasheet-compare
kind: interactive
what: A 0 to 5 V time plot of two cycles of a gain-10 amplifier's output centred on 2.5 V. The dashed wave is the wanted output, with a draggable crest setting its peak (0.1 to 2.5 V); the solid wave is what the chosen part delivers, computed with its bandwidth, slew rate and output limits. Red bands mark the voltages the part cannot reach (above 3.58 V for the LM358B, within 20 mV of the rails for the TLV9061). A knob under the plot sets the frequency (1 kHz to 500 kHz) and a switch picks the LM358B or TLV9061. Read-outs give each check: swing, slew rate, bandwidth (GBW ÷ 10) and worst-case offset.
teaches: How to check an op-amp against a job from four datasheet numbers, with the 20 kHz worked example: the LM358B clips on 5 V, the TLV9061 fits.
```

<details class="more"><summary>More detail: the worked example, the other limits, and how to read the datasheet</summary>

**The job:** a 0.2 V-peak, 20 kHz sine, gain 10 (R<sub>f</sub> = 9 kΩ, R<sub>g</sub> = 1 kΩ), 5 V supply.

1. **Bandwidth.** LM358B: 1.2 MHz / 10 = 120 kHz, six times 20 kHz. TLV9061: 1 MHz.
2. **Output size.** 2 V peak, 4 V peak to peak, centred on 2.5 V by single-supply biasing.
3. **Swing.** The LM358B is only guaranteed to reach 5 − 1.42 = 3.58 V; the signal needs 4.5 V, so it clips. The TLV9061 reaches within 20 mV of 5 V.
4. **Slew rate.** The output needs 2π × 20,000 × 2 = 0.25 V/µs. The LM358B's 0.5 V/µs is enough by a factor of 2; the TLV9061's 6.5 V/µs gives 26 times.
5. **Offset.** 3 mV maximum × 10 = 30 mV at the output, 1.5 % of 2 V. Fine for audio, not for DC precision.

**Slew rate** is the fastest the output can change. A sine of peak V<sub>p</sub> needs 2π f V<sub>p</sub>, so the **full-power bandwidth** is SR / (2π V<sub>p</sub>): 15.9 kHz for the LM358B at 5 V peak, 414 kHz for the TLV9061 at 2.5 V peak. Beyond it a sine becomes a triangle.

**Offset** (LM358B ±3.0 mV max, TLV9061 ±1.6 mV max, at 25 °C) is multiplied by the noise gain: at gain 1000 the LM358B's could reach 3 V. It drifts too (LM358B ±3.5 µV/°C typical). **Bias current** (LM358B 10 nA typical, 35 nA max; TLV9061 0.5 pA) times the source resistance is another error; keep the resistances at the two inputs low and equal.

**Swing and input range.** The LM358B's negative side reaches within 100 mV of V− and its input range includes V− but ends 1.5 V below V+, which suits single-supply sensing near 0 V. The **rail-to-rail (RRIO)** TLV9061 swings within 20 mV at 10 kΩ and its input range extends 0.1 V past each rail. Heavier loads cost headroom: 1.5 V typical for the LM358B at 5 mA.

**Single supply.** SLOA030A explains that a single-supply design "normally requires some form of biasing": a buffered reference, often half the supply, becomes the signal's ground.

**Stability and noise.** Phase margin is 56° (LM358B) and 55° (TLV9061) at unity gain. A capacitive load eats it; the LM358B lists 100 pF of capacitive load drive, and the usual fix is a small series resistor at the output. Noise density is 40 nV/√Hz at 1 kHz (LM358B) and 10 nV/√Hz at 10 kHz (TLV9061); over 100 kHz that is about 12.6 µV and 3.2 µV RMS at the input, a simplification since noise rises at low frequency.

**Reading the datasheet.** Front page (supply range: 3 V to 36 V; 1.8 V to 5.5 V), absolute maximum and recommended conditions, then the electrical-characteristics groups: offset, bias current, input range, noise, open-loop gain, frequency response, output, supply current. Every number applies only to the conditions in its header, such as "V<sub>S</sub> = 5 V, R<sub>L</sub> = 10 kΩ connected to V<sub>S</sub>/2". Use maximum offset and bias current, and minimum gain and swing, for budgets. Check that the part is unity-gain stable before using it as a follower.

| | LM358B | TLV9061 |
|---|---|---|
| Supply | 3 V to 36 V | 1.8 V to 5.5 V |
| GBW | 1.2 MHz | 10 MHz |
| Slew rate | 0.5 V/µs | 6.5 V/µs |
| Offset (typ / max) | 0.3 / 3.0 mV | 0.3 / 1.6 mV |
| Input bias current | 10 nA typ, 35 nA max | 0.5 pA typ |
| Output, top | within 1.42 V of V+ (max, 50 µA) | within 20 mV (10 kΩ) |
| Open-loop gain | 140 V/mV typ (15 V) | 130 dB typ (5.5 V) |
| Noise | 40 nV/√Hz at 1 kHz | 10 nV/√Hz at 10 kHz |

</details>

## From a sensor to an ADC

A bridge sensor (two dividers, read across their midpoints) gives a few millivolts riding on 2.5 V. An **instrumentation amplifier**, a ready-made precise difference amplifier chip, amplifies just that difference; one resistor sets its gain. Then a filter and a **buffer** (a gain-of-1 follower that copies a voltage without loading it) feed the converter.

```figure
id: sensor-front-end
kind: interactive
what: A left-to-right signal chain of blocks: a bridge sensor (0 to 10 mV on 2.5 V), an INA126 instrumentation amplifier with its gain resistor RG, an RC low-pass filter (10 kΩ, 15 nF, 1061 Hz), a buffer and an ADC with a 0 to 1 V range drawn as a fill bar. Knobs on the drawing set the sensor signal and RG (E96 values 169 Ω to 16.9 kΩ; 845 Ω gives gain 99.7). Below, two bars compare the worst-case offset at the ADC as a share of the 1 V range: INA126 (250 µV × gain, 2.5 %) and an LM358B stage (3 mV × gain, 30 %).
teaches: Why a sensor front end amplifies first with a low-offset, high-rejection stage, then filters and buffers, and how the first stage's offset is multiplied by the gain.
```

<details class="more"><summary>More detail: the INA126 example, filters, and analog inside AI chips</summary>

An instrumentation amplifier is a packaged circuit of several op-amps with matched, trimmed resistors, high input resistance on both inputs, and one external gain resistor. The TI INA126 gives **G = 5 + 80 kΩ / R<sub>G</sub>** (5 to 10,000), 250 µV maximum offset, 25 nA maximum bias current, and a common-mode rejection of at least 80 dB (94 dB typical) for the INA126U, tested at R<sub>S</sub> = 0 Ω and V<sub>CM</sub> = ±11.25 V. Compare 34 dB for four 1 % resistors.

**Worked example.** 0 to 10 mV in, 0 to 1 V wanted at the ADC:

1. Gain 1 V / 10 mV = 100.
2. R<sub>G</sub> = 80 kΩ / 95 = 842 Ω; the nearest E96 value, 845 Ω, gives 99.7 (0.3 % low, before the datasheet's own gain error).
3. Offset: 0.25 mV / 10 mV = **2.5 %** of full scale. An LM358B difference amplifier could contribute 3.0 mV, **30 %**, plus the resistors' common-mode error.
4. The output feeds the ADC through an RC filter; the sensors and converters chapter completes the chain.

**First-order low-pass filters.** An RC followed by a follower: f<sub>c</sub> = 1 / (2πRC); 10 kΩ and 15 nF give **1061 Hz**. Or an inverting amplifier with C<sub>f</sub> across R<sub>f</sub>: gain −R<sub>f</sub>/R<sub>in</sub> and f<sub>c</sub> = 1 / (2πR<sub>f</sub>C<sub>f</sub>); 100 kΩ and 1.59 nF give 1001 Hz. In front of an ADC the filter removes frequencies above half the sample rate that would otherwise alias. Both roll off at 20 dB per decade.

**Inside AI chips.** A linear regulator is an error amplifier in a feedback loop: TI's SLVA072 describes a control circuit that compares the output with a reference and adjusts the pass transistor. Clock PLLs, serial-link receivers, converters, references and temperature sensors are feedback circuits too, with the same limits of bandwidth, noise and stability.

</details>

## Common mistakes

- **Using V− = V+ without feedback**, or with the output at its limit.
- **Swapping + and −.** The output slams to a supply limit.
- **Ignoring the gain-bandwidth product.** At gain 100 the LM358B gives 12 kHz.
- **Forgetting slew rate.** A large, fast sine becomes a triangle.
- **Amplifying DC millivolts with a cheap op-amp.** Offset times gain swamps the signal.
- **Assuming the output reaches the supply voltages.**
- **Skipping decoupling capacitors**, or driving a cable or capacitor directly from the output.

<details class="more"><summary>More detail: three more traps</summary>

Megaohm resistors with a bipolar-input op-amp: the bias current times the resistance is an error, so use a CMOS-input part. The inverting amplifier's input resistance is R<sub>in</sub>, not "infinite", so it loads the source. A difference amplifier built from 1 % resistors gives only about 34 dB of common-mode rejection in the worst case.

</details>

## Check yourself

<details><summary>1. A non-inverting amplifier uses R<sub>f</sub> = 47 kΩ and R<sub>g</sub> = 4.7 kΩ. What is its gain, and what is the maximum signal frequency it handles if the op-amp has a GBW of 3 MHz?</summary>

G = 1 + 47 / 4.7 = 11. The closed-loop bandwidth is GBW / G = 3 MHz / 11 = 273 kHz. The gain is 3 dB down at that frequency, so for an amplitude error under a few percent the usable range is well below it.
</details>

<details><summary>2. An inverting amplifier has R<sub>in</sub> = 2.2 kΩ and R<sub>f</sub> = 22 kΩ. What is the gain, the resistance the source sees, and the output for a 0.3 V input?</summary>

G = −22 / 2.2 = −10. The source sees R<sub>in</sub> = 2.2 kΩ (the virtual ground makes the input node look like ground). The output is −10 × 0.3 V = −3 V, which needs a supply of at least ±3 V plus the output headroom, so a single-supply op-amp with ground as the negative rail could not produce it.
</details>

<details><summary>Challenge (uses More detail): 3. An op-amp has an offset of 2 mV maximum and a bias current of 50 nA. It is used as a non-inverting amplifier with gain 101 (R<sub>f</sub> = 100 kΩ, R<sub>g</sub> = 1 kΩ). Estimate the worst-case DC error at the output from the offset alone, and say whether the bias current matters.</summary>

The offset is amplified by the noise gain (101): 2 mV × 101 = 202 mV at the output. The bias current flows through the resistance at the inverting input, R<sub>f</sub> in parallel with R<sub>g</sub>: 100 kΩ × 1 kΩ / 101 kΩ = 990 Ω. 50 nA × 990 Ω = 49.5 µV at the input (ignoring the source resistance at the (+) input), amplified by 101, gives about 5 mV: small next to the 202 mV from the offset.
</details>

<details><summary>Challenge (uses More detail): 4. You need to pass a 100 kHz sine wave of 3 V peak through a voltage follower. The op-amp has SR = 1 V/µs and GBW = 5 MHz. Is the slew rate sufficient?</summary>

The maximum slope is 2π f V<sub>p</sub> = 2π × 100,000 × 3 = 1.9 V/µs, which exceeds 1 V/µs, so the output is distorted towards a triangle even though the GBW is 50 times the signal frequency. The full-power bandwidth is 1 × 10<sup>6</sup> / (2π × 3) = 53 kHz.
</details>

<details><summary>Challenge (uses More detail): 5. Design a Schmitt trigger on a 3.3 V supply with a reference of 1.65 V, R<sub>1</sub> = 10 kΩ from the reference to the (+) node and R<sub>f</sub> = 47 kΩ from the output to the (+) node. Assume the output swings between 0 V and 3.3 V. What are the two thresholds?</summary>

V<sub>+</sub> = (V<sub>ref</sub> R<sub>f</sub> + V<sub>out</sub> R<sub>1</sub>) / (R<sub>1</sub> + R<sub>f</sub>). Output high: (1.65 × 47 + 3.3 × 10) / 57 = 1.939 V. Output low: (1.65 × 47) / 57 = 1.361 V. The hysteresis is 0.579 V (= 3.3 × 10 / 57).
</details>

<details><summary>6. Why does the datasheet's 140 V/mV open-loop gain not mean the LM358B can amplify a 100 kHz signal by 1000?</summary>

The 140,000 is a DC value. With a 1.2 MHz GBW the open-loop gain at 100 kHz is only about 1.2 MHz / 100 kHz = 12 (single-pole model). A closed-loop gain of 1000 needs an open-loop gain well above 1000 at that frequency; at gain 1000 the bandwidth is only 1.2 kHz.
</details>

## Go deeper

**Build and measure.** Build the non-inverting amplifier with gains of 2, 11 and 101, find each −3 dB point and compare with GBW / G. Raise a 20 kHz sine until it becomes a triangle and read the slew rate off the oscilloscope. Build the Schmitt trigger and watch the chatter vanish.

**Read next.** Berkeley EECS 16A Note 18 for the golden rules; the LM358B and TLV9061 datasheets with a pencil; TI SLOA030A for single-supply design; Fiore's open textbook for practical limits; *The Art of Electronics* (Horowitz and Hill); Razavi's *Design of Analog CMOS Integrated Circuits* for how op-amps are built on silicon.

**Next:** sensors and converters, then analog and mixed-signal blocks on chips.
