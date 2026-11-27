---
title: Amplifiers, op-amps and analog basics
summary: How an op-amp with negative feedback becomes a precise amplifier, buffer, summer or filter, the two golden rules and when they fail, and the real limits (bandwidth, slew rate, offset, bias current, output swing) that you read from a datasheet.
level: intermediate
minutes: 55
prerequisites: [transistors-bjt-mosfet]
reviewed: 2026-11-27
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

Digital logic works with two voltage levels. The world, and a good deal of the inside of every chip, does not. A sensor produces a few millivolts that must be amplified before an analog-to-digital converter can read it. A clock must be kept steady against noise. A supply voltage must be held constant while the load changes. All of these are done with **analog** circuits, where voltages take any value and the exact value matters. The op-amp is the most useful building block in that world, and negative feedback is the idea behind it.

The idea reaches into AI hardware directly. A linear regulator, from the power-supplies chapter, is an error amplifier in a negative-feedback loop: Texas Instruments' application report SLVA072 describes a control circuit that compares the output with a reference and adjusts the pass transistor. The phase-locked loops that generate chip clocks, the serial links that move data between chips, the converters that digitise sensor signals and the voltage references and temperature sensors on a die are all feedback circuits built on the same ideas. A digital designer on an accelerator team does not usually design these blocks, but must understand what they promise and where they fail, because they limit clocking, bandwidth and power delivery. Later chapters on sensors and converters and on analog and mixed-signal blocks build directly on this one.

You will also use op-amps on the bench: to buffer a signal, amplify a sensor, build a threshold detector, or filter noise before it reaches a microcontroller's ADC.

## What you will be able to do

- Explain why high gain plus negative feedback gives a gain set by two resistors, and state the two golden rules and the conditions in which they hold.
- Derive and compute the gain of the voltage follower, the non-inverting, inverting, summing and difference amplifiers.
- Design a comparator with hysteresis, and a first-order active low-pass filter.
- Use the gain-bandwidth product, slew rate, input offset voltage and input bias current to predict whether a circuit will work with a given op-amp.
- Read an op-amp datasheet's electrical-characteristics table and choose between a general-purpose and a rail-to-rail part.
- Say what an instrumentation amplifier is for, and set its gain from the datasheet formula.

## Core ideas

### The op-amp: a very high gain difference amplifier

An **operational amplifier (op-amp)** is an integrated circuit with two inputs, the **non-inverting input (+)** and the **inverting input (−)**, one output, and power-supply pins. It amplifies the *difference* between its inputs:

**V<sub>out</sub> = A × (V<sub>+</sub> − V<sub>−</sub>)**

where A is the **open-loop gain**, the gain with no feedback. A is very large. The TI LM358B datasheet gives a typical open-loop gain of 140 V/mV (140,000, or 20 × log<sub>10</sub>(140,000) = 103 dB) with a minimum of 70 V/mV (97 dB), measured at DC with a 15 V supply. The TLV9061 specifies 104 dB minimum and 130 dB typical at 5.5 V. The output cannot exceed the supply rails, so with a gain of 140,000 and a 13 V output swing, the input difference needed is only 13 / 140,000 = 93 µV. Any larger difference pushes the output to a rail.

Used alone, with no feedback, an op-amp is therefore a **comparator**: as the Berkeley EECS 16A notes put it, any input with a slight difference between the two terminals gives an output "railed to either V<sub>DD</sub> or V<sub>SS</sub>". That is useful for deciding which of two voltages is larger, and useless for amplifying a signal in proportion. To amplify, you need feedback.

Inside, the input stage is a **differential pair** of transistors (two matched transistors sharing a current source, the BJT or MOSFET devices of the previous chapter) followed by further gain stages and an output stage. You do not need the internals to use one, but they explain the datasheet: the LM358B's inputs draw about 10 nA each (bipolar input transistors need base current), while the CMOS TLV9061 specifies 0.5 pA, a ratio of 20,000.

### Negative feedback and the two golden rules

**Negative feedback** connects part of the output back to the inverting input, so that the output acts to reduce the difference between the inputs. If the output rises too far, the fed-back signal on the (−) input rises, reducing V<sub>+</sub> − V<sub>−</sub> and pulling the output back down. With a very large A the loop reaches the output value at which the input difference is almost exactly zero.

For an ideal op-amp (infinite gain, infinite input resistance) in negative feedback, this gives two **golden rules**, as in the Berkeley notes:

1. **No current flows into either input** (I<sub>+</sub> = I<sub>−</sub> = 0). The inputs are connected to the gate or base of transistors only, and nothing closes a circuit through them. This holds with or without feedback, to the extent that the real input resistance is high and the bias current small.
2. **The two inputs are at the same voltage** (V<sub>+</sub> = V<sub>−</sub>). This holds *only* when there is negative feedback, and only while the output is not at a supply rail. It follows from A → ∞: the difference needed to produce any finite output goes to zero.

Together they let you analyse any ideal op-amp circuit with Ohm's law and KCL, as shown next. They are an approximation, and the section on real limits says when they fail.

#### Why feedback sets the gain: finite A

Take the non-inverting amplifier below, with the fed-back fraction β = R<sub>g</sub> / (R<sub>f</sub> + R<sub>g</sub>) (the divider ratio of the two feedback resistors). Then V<sub>−</sub> = β V<sub>out</sub> and V<sub>out</sub> = A (V<sub>in</sub> − β V<sub>out</sub>). Solving:

**V<sub>out</sub> / V<sub>in</sub> = A / (1 + Aβ)**

When Aβ is much larger than 1, this approaches 1/β = 1 + R<sub>f</sub>/R<sub>g</sub>, independent of A. With R<sub>f</sub> = 10 kΩ and R<sub>g</sub> = 1 kΩ, the ideal gain is 11. With A = 140,000 the exact gain is 140,000 / (1 + 140,000/11) = 10.9991, which is 0.008 % below 11, and with the datasheet's minimum A = 70,000 it is 10.9983 (0.016 % low). The gain has been transferred from the op-amp, whose A varies from part to part and with temperature, to the resistors, which can be accurate. That is the point of negative feedback.

### The core circuits

Each circuit below is derived with the golden rules. Assume an ideal op-amp, then check the limits afterwards.

**Voltage follower (buffer).** Connect the output directly to the (−) input and the signal to (+). By rule 2, V<sub>−</sub> = V<sub>+</sub> = V<sub>in</sub>, and V<sub>out</sub> = V<sub>−</sub>, so **V<sub>out</sub> = V<sub>in</sub>**. Gain is 1, but the input draws almost no current and the output can supply current. It copies a voltage from a high-impedance node to a low-impedance output, which is the solution to the loading problem of the series, parallel and dividers chapter. That chapter's divider (12 V, 15 kΩ over 10 kΩ) gave 4.8 V unloaded and 4.53 V with a 100 kΩ load. Put a follower between the divider and the load: the follower input draws nanoamps, the divider stays at 4.8 V, and the op-amp drives the load.

The divider's output resistance (the Thévenin resistance) is 15 kΩ in parallel with 10 kΩ, 6 kΩ. The LM358B's input bias current is 10 nA typical and 35 nA maximum, so the worst-case voltage error across 6 kΩ is 35 nA × 6 kΩ = 0.21 mV, negligible against 4.8 V. From a 1 MΩ source the same current would cause 35 mV of error with the LM358B, but only 0.5 pA × 1 MΩ = 0.5 µV with the TLV9061.

**Non-inverting amplifier.** The signal goes to (+). A divider of R<sub>f</sub> (output to (−)) and R<sub>g</sub> ((−) to ground) feeds back a fraction of the output. By rule 2, V<sub>−</sub> = V<sub>in</sub>. By rule 1, no current enters the (−) input, so the same current flows through R<sub>g</sub> and R<sub>f</sub>, and V<sub>in</sub> = V<sub>out</sub> × R<sub>g</sub> / (R<sub>f</sub> + R<sub>g</sub>). Hence

**G = V<sub>out</sub> / V<sub>in</sub> = 1 + R<sub>f</sub> / R<sub>g</sub>**

The gain is at least 1, the output has the same sign as the input, and the input resistance is very high. The follower is the special case R<sub>f</sub> = 0.

**Inverting amplifier.** The signal goes through R<sub>in</sub> to the (−) input, with R<sub>f</sub> from the output to (−), and (+) grounded. By rule 2, V<sub>−</sub> = 0 (a **virtual ground**: held at ground by feedback although no wire connects it there). The input current is V<sub>in</sub> / R<sub>in</sub>, none enters the op-amp (rule 1), so it all flows through R<sub>f</sub>, and V<sub>out</sub> = −R<sub>f</sub> × V<sub>in</sub> / R<sub>in</sub>:

**G = −R<sub>f</sub> / R<sub>in</sub>**

The Berkeley notes derive exactly this. The input resistance of the *circuit* is R<sub>in</sub>, because the virtual ground makes the source see R<sub>in</sub> to ground, so it loads the source, unlike the non-inverting circuit. With R<sub>in</sub> = 10 kΩ and R<sub>f</sub> = 100 kΩ, G = −10.

**Summing amplifier.** The inverting amplifier with several input resistors, all joined at the (−) node: V<sub>out</sub> = −R<sub>f</sub> × (V<sub>1</sub>/R<sub>1</sub> + V<sub>2</sub>/R<sub>2</sub> + …). The virtual ground keeps the inputs from interacting, since each current depends only on its own voltage and resistor. With R<sub>f</sub> = R<sub>1</sub> = R<sub>2</sub> = 10 kΩ it gives −(V<sub>1</sub> + V<sub>2</sub>). Choosing R<sub>2</sub> = 20 kΩ gives −(V<sub>1</sub> + 0.5 V<sub>2</sub>), a weighted sum. Binary-weighted resistors on this circuit form a simple digital-to-analog converter, which the sensors and converters chapter covers.

**Difference amplifier.** Two signals V<sub>1</sub> and V<sub>2</sub> are applied through R<sub>1</sub> to (−) and through R<sub>3</sub> to (+), with R<sub>2</sub> from the output to (−) and R<sub>4</sub> from (+) to ground. If R<sub>3</sub> = R<sub>1</sub> and R<sub>4</sub> = R<sub>2</sub>, then

**V<sub>out</sub> = (R<sub>2</sub> / R<sub>1</sub>) × (V<sub>2</sub> − V<sub>1</sub>)**

It amplifies the difference and rejects the part common to both inputs. The rejection depends on resistor matching. With all four resistors nominally 10 kΩ (gain 1) and ±1 % tolerance, the worst-case combination of resistor values gives a common-mode gain of 0.0202 (computed by trying all 16 combinations of high and low values). The **common-mode rejection ratio** is then the differential gain divided by the common-mode gain, 1 / 0.0202 = 49.5, or 20 × log<sub>10</sub>(49.5) = 33.9 dB in the worst case. A ±1 V signal common to both inputs would appear as up to 20 mV at the output.

```figure
id: opamp-core-circuits
kind: schematic
what: Five small op-amp schematics in a grid, each with the gain formula underneath and a worked value. (1) Voltage follower, output tied to the inverting input, gain 1. (2) Non-inverting amplifier with Rf 10 kΩ from output to the inverting input and Rg 1 kΩ to ground, gain 11. (3) Inverting amplifier, Rin 10 kΩ, Rf 100 kΩ, non-inverting input grounded, the inverting node labelled 'virtual ground 0 V', gain -10. (4) Summing amplifier with two inputs V1 and V2 through 10 kΩ each, Rf 10 kΩ, output -(V1+V2). (5) Difference amplifier with four 10 kΩ resistors, output V2 - V1. Triangle symbols show the inverting input (minus) on top and the non-inverting input (plus) below, the standard way, with supply pins drawn lightly.
teaches: How to recognise each circuit from its topology, which input the signal enters, and the gain formula that follows from the two golden rules.
```

### Comparators and hysteresis

A comparator compares an input with a threshold and outputs one of two levels. With a noisy or slowly changing input near the threshold, the output **chatters**: it flips back and forth with every small noise excursion. The cure is **hysteresis**, positive feedback that moves the threshold depending on the present output, so noise smaller than the hysteresis cannot flip the output back. A circuit with this property is a **Schmitt trigger**.

Example. A 5 V supply, the signal on the (−) input, and a reference of 2.5 V from a divider joined to the (+) node through R<sub>1</sub> = 10 kΩ, with R<sub>f</sub> = 100 kΩ from the output to the (+) node. The (+) node voltage is, by superposition, V<sub>+</sub> = (V<sub>ref</sub> R<sub>f</sub> + V<sub>out</sub> R<sub>1</sub>) / (R<sub>1</sub> + R<sub>f</sub>). Assume the output swings between 0 V and 5 V:

- Output high (5 V): V<sub>+</sub> = (2.5 × 100 + 5 × 10) / 110 = **2.727 V**. The output stays high until the input rises above this.
- Output low (0 V): V<sub>+</sub> = (2.5 × 100 + 0) / 110 = **2.273 V**. The output stays low until the input falls below this.

The hysteresis is 2.727 − 2.273 = 0.455 V (equal to 5 V × R<sub>1</sub>/(R<sub>1</sub> + R<sub>f</sub>)). Noise of less than about ±0.2 V around 2.5 V no longer causes chatter. Real op-amps work as comparators, but dedicated comparator chips are designed for the job. The datasheets show why: an op-amp driven into saturation takes time to recover (the LM358B lists a typical overload recovery time of 10 µs, and the TLV9061 0.2 µs), and you should check that the datasheet allows open-loop use before relying on it.

```figure
id: schmitt-trigger-hysteresis
kind: waveform
what: Top: a noisy triangle-shaped input voltage between 1.5 V and 3.5 V crossing the 2.5 V region slowly, with the two thresholds 2.273 V and 2.727 V drawn as dashed horizontal lines. Middle: the output of a plain comparator with a 2.5 V threshold, chattering several times at each crossing. Bottom: the output of the Schmitt trigger, switching once at 2.727 V on the rising edge and once at 2.273 V on the falling edge. A small schematic of the circuit (R1 10 kΩ, Rf 100 kΩ, 2.5 V reference) at the side.
teaches: How positive feedback creates two thresholds so that noise near the switching point cannot cause repeated output transitions.
```

### Real limits

The golden rules assume an op-amp with infinite gain, bandwidth and input resistance, no offsets, and an output that can swing anywhere. Every datasheet limit is a departure from that.

**Gain-bandwidth product and closed-loop bandwidth.** Open-loop gain is large only at low frequency. In a typical op-amp it falls at 20 dB per decade (gain halves each time the frequency doubles) from a very low corner frequency. Fiore writes that "the product of any break frequency and its corresponding gain is a constant", the **gain-bandwidth product (GBW)**, equal to the frequency at which the open-loop gain falls to 1 (the unity-gain frequency). The LM358B specifies a GBW of 1.2 MHz, and the TLV9061 10 MHz. In a non-inverting amplifier the closed-loop bandwidth is GBW divided by the gain (Fiore's closed-loop break frequency f<sub>2</sub> = GBW / noise gain, where for a non-inverting circuit the noise gain equals the gain). In an inverting amplifier the noise gain is one more than the gain magnitude, so a gain of −10 has bandwidth GBW / 11. This single-pole model is an approximation, and good until the phase margin issues below matter.

For the gain-of-11 circuit above: with the LM358B the bandwidth is 1.2 MHz / 11 = **109 kHz**; with the TLV9061 it is 10 MHz / 11 = **909 kHz**. A gain of 100 gives 12 kHz and 100 kHz respectively. At those frequencies the gain has fallen 3 dB, and so the amplifier is already wrong by 30 % in amplitude, so the usable bandwidth is lower still. Also, using a single-pole model, the LM358B's typical open-loop gain of 140,000 with a GBW of 1.2 MHz puts its first corner at 1.2 MHz / 140,000 = 8.6 Hz: the op-amp's "very high gain" is a DC statement.

**Slew rate.** The output cannot change faster than the **slew rate** SR, the maximum rate of change of the output in V/µs. A sine wave of peak V<sub>p</sub> and frequency f has a maximum slope of 2π f V<sub>p</sub>, so the **full-power bandwidth** is f = SR / (2π V<sub>p</sub>). With SR = 0.5 V/µs (LM358B), a 5 V-peak sine wave can be reproduced up to 0.5 × 10<sup>6</sup> / (2π × 5) = **15.9 kHz**, well below what GBW alone would suggest. For the TLV9061 (SR = 6.5 V/µs) with 2.5 V peak, the limit is 6.5 × 10<sup>6</sup> / (2π × 2.5) = 414 kHz. Beyond the limit, a sine wave is distorted into a triangle.

**Input offset voltage.** A real op-amp behaves as if a small voltage V<sub>OS</sub> were in series with one input. It is amplified by the circuit's noise gain. The LM358B specifies ±0.3 mV typical and **±3.0 mV maximum** at 25 °C; the TLV9061 ±0.3 mV typical and ±1.6 mV maximum. In a non-inverting gain of 11 the LM358B's worst-case output error is 3.0 mV × 11 = 33 mV; at a gain of 100 it is 300 mV, and at a gain of 1000, 3 V. Offset is the reason you cannot simply amplify a millivolt-level DC signal by a thousand with a cheap op-amp. It also drifts with temperature (LM358B: ±3.5 µV/°C typical).

**Input bias current.** Each input draws a small current: the LM358B 10 nA typical (35 nA maximum), the TLV9061 0.5 pA typical. It flows through the source resistance and creates an error voltage, as in the follower example above. The error shrinks when the resistances seen by the two inputs are kept low and equal.

**Output swing and rail-to-rail.** An output cannot reach the supply rails. The LM358B's positive output stays within 1.35 V typical, 1.42 V maximum of V+ at a light load (50 µA), so on a 5 V supply the top of the swing is only guaranteed to reach 5 − 1.42 = 3.58 V; its negative side reaches within 100 mV typical of V− at light load, and its input common-mode range includes V− but ends 1.5 V below V+ (25 °C). The TLV9061 is a **rail-to-rail input and output (RRIO)** part: its output swings to within 20 mV of the rails at a 10 kΩ load and its input range extends 0.1 V beyond each rail (VS = 1.8 V to 5.5 V). That matters on a 3.3 V or 5 V supply, where 1.4 V is a large fraction of the available range. At heavy load the headroom grows: the LM358B datasheet lists 1.5 V typical at 5 mA.

**Stability and capacitive loads.** Feedback can turn into positive feedback at high frequency, because the amplifier's internal delays add phase shift. The **phase margin** measures how far the loop is from that point; the LM358B specifies 56° and the TLV9061 55° at unity gain (resistive loads, small load capacitance). A capacitive load on the output interacts with the op-amp's output resistance to lose phase margin, and the LM358B datasheet lists a capacitive load drive of 100 pF; the TLV9061 datasheet says its resistive open-loop output impedance makes it "easier to stabilize with higher capacitive load". The usual fix for driving a cable or an ADC input capacitor is a small resistor in series with the output, plus the manufacturer's recommended circuit.

**Noise.** The LM358B's input voltage noise density is 40 nV/√Hz at 1 kHz, the TLV9061's 10 nV/√Hz at 10 kHz (16 nV/√Hz at 1 kHz). For white noise over a bandwidth B the RMS noise is e<sub>n</sub> × √B, so over 100 kHz the LM358B gives about 40 nV × √100,000 = 12.6 µV RMS referred to its input and the TLV9061 at 10 nV/√Hz about 3.2 µV. This is a simplification: noise rises at low frequencies, and the resistors in the circuit add their own.

```figure
id: opamp-gain-bandwidth
kind: plot
what: A Bode magnitude plot on log-log axes, frequency 1 Hz to 10 MHz horizontally and gain from 0 dB to 110 dB vertically. The open-loop gain curve of an LM358B-like amplifier: flat at 103 dB (140,000) up to a corner at 8.6 Hz, then falling at 20 dB per decade, crossing 0 dB at 1.2 MHz. Horizontal lines for closed-loop gains of 11 (20.8 dB), 101 and 1001, each meeting the open-loop curve at 109 kHz, 11.9 kHz and 1.2 kHz, with the intersection points marked. A second dashed curve for a 10 MHz GBW part (TLV9061-like), with its gain-of-11 bandwidth of 909 kHz.
teaches: Closed-loop gain is flat until it meets the falling open-loop curve, so the bandwidth available at a given gain is the gain-bandwidth product divided by that gain.
```

### Filters

A **first-order active low-pass filter** passes low frequencies and rolls off at 20 dB per decade above its cutoff. Two ways to build one:

- **Passive RC followed by a buffer:** an RC low-pass from the capacitors chapter, followed by a voltage follower so that nothing loads it. The cutoff is f<sub>c</sub> = 1 / (2π R C). With R = 10 kΩ and C = 15 nF, f<sub>c</sub> = 1 / (2π × 10 kΩ × 15 nF) = **1061 Hz**.
- **Inverting low-pass:** an inverting amplifier with a capacitor C<sub>f</sub> in parallel with R<sub>f</sub>. The DC gain is −R<sub>f</sub> / R<sub>in</sub>, and the cutoff is f<sub>c</sub> = 1 / (2π R<sub>f</sub> C<sub>f</sub>). With R<sub>f</sub> = 100 kΩ and C<sub>f</sub> = 1.59 nF, f<sub>c</sub> = 1 / (2π × 100 kΩ × 1.59 nF) = 1001 Hz. This gives gain and filtering in one stage.

A filter in front of an ADC removes frequencies above half the sampling rate that would otherwise alias, as the oscilloscope chapter showed for a sampling scope. Higher-order filters cascade or combine these stages; they are beyond this chapter.

### Instrumentation amplifiers and sensor front ends

Many sensors produce a tiny **differential** voltage on top of a large common-mode voltage. A bridge sensor, for example, may give 10 mV of signal riding on 2.5 V. A single difference amplifier with 1 % resistors rejects the common-mode voltage by only about 34 dB, as computed above. An **instrumentation amplifier** is a packaged circuit built from several op-amps with internally matched, trimmed resistors, with high input resistance on both inputs and one external resistor that sets the gain.

The TI INA126 is an example. Its datasheet gives **G = 5 + 80 kΩ / R<sub>G</sub>**, with a gain range of 5 to 10,000, a maximum input offset voltage of 250 µV, an input bias current of 25 nA maximum, and a common-mode rejection ratio of at least 80 dB (94 dB typical) for the INA126U, tested at R<sub>S</sub> = 0 Ω and V<sub>CM</sub> = ±11.25 V. Compare the 34 dB worst case of the four-resistor circuit.

**Worked example: a bridge-sensor front end.** A sensor gives 0 to 10 mV differential at its output and sits at a common-mode voltage of 2.5 V (within the amplifier's common-mode range for the supply you choose). You want 0 to 1 V at the input of an ADC.

1. The required gain is 1 V / 10 mV = 100.
2. From G = 5 + 80 kΩ / R<sub>G</sub>: R<sub>G</sub> = 80 kΩ / (G − 5) = 80 kΩ / 95 = **842 Ω**. The nearest E96 value, 845 Ω, gives G = 5 + 80,000 / 845 = 99.7, an error of 0.3 % in gain (the internal 40 kΩ and 10 kΩ resistors and the external one also have tolerances, so the datasheet's gain error applies on top).
3. The error budget. The INA126's offset of 250 µV maximum referred to the input is 0.25 mV / 10 mV = **2.5 %** of full scale. An LM358B in a difference-amplifier circuit would contribute 3.0 mV maximum, 30 % of full scale, plus the common-mode error of the resistors. This is why the cheap op-amp is not suitable here.
4. The amplifier's output (0 to 1 V) feeds an ADC, perhaps through an RC filter. The sensors and converters chapter completes the chain.

```figure
id: sensor-front-end
kind: diagram
what: A block diagram of a sensor signal chain, left to right. A bridge sensor (four resistors, 0 to 10 mV differential, 2.5 V common mode) feeds an instrumentation amplifier (INA126, RG 845 ohm, gain 99.7), then a first-order RC low-pass filter (10 kΩ, 15 nF, 1061 Hz), then a buffer, then an ADC input. Under each block, the signal level (10 mV, 1 V), the dominant error source and its size (offset 250 µV maximum = 2.5 % of full scale), and the reason for the block.
teaches: Why a sensor front end amplifies first with a low-offset, high-CMRR stage, then filters, then drives the converter, and how each block's error is budgeted.
```

### Single supply and bias

Op-amp circuits in textbooks use a supply split around ground (for instance ±15 V). Battery or USB-powered boards have one supply, and a signal that swings below the op-amp's ground cannot be handled directly. The TI application report SLOA030A explains that a single-supply design "normally requires some form of biasing": a reference voltage, often half the supply, is created with a divider and buffered, and the circuit is arranged so that the signal swings around it. The reference becomes the circuit's "ground" for the signal. It is also the reason to look at the datasheet's input common-mode range and output swing before choosing a part: the LM358B's input range includes ground, which is why it is popular for single-supply sensing near 0 V.

## How to read an op-amp datasheet

Use the LM358B and the TLV9061 as practice.

1. **Front page.** Supply range (LM358B: 3 V to 36 V; TLV9061: 1.8 V to 5.5 V), GBW (1.2 MHz; 10 MHz), whether it is rail-to-rail, and whether it is unity-gain stable. If you plan to use it as a follower, it must be unity-gain stable.
2. **Absolute maximum ratings,** then the **recommended operating conditions**: supply voltage, input voltage limits.
3. **Electrical characteristics, in groups.** Offset (V<sub>OS</sub>, drift), input bias and offset currents, input voltage range, noise, open-loop gain, frequency response (GBW, slew rate, phase margin, settling time), output (swing, current, short circuit), power (quiescent current). The header gives the supply and load conditions, such as "V<sub>S</sub> = 5 V, R<sub>L</sub> = 10 kΩ connected to V<sub>S</sub>/2", and the numbers apply only to them.
4. **Typ versus max.** Use the maximum offset and bias current for error budgets, and the minimum gain and minimum swing when checking range.
5. **Typical characteristic graphs:** gain and phase versus frequency (to see the real gain-bandwidth and phase margin), output swing versus load current, and slew rate.
6. **Application section and typical circuit.** A reference design with the recommended resistor and capacitor values. For a power or ADC-driving circuit this is where to start.

The two datasheets show the trade-offs: the LM358B is inexpensive, runs from up to 36 V and its input range includes ground, but it has a 1.2 MHz GBW, a 0.5 V/µs slew rate and an output that stops 1.4 V from the positive rail. The TLV9061 gives 10 MHz, 6.5 V/µs and rail-to-rail swing, but its supply range ends at 5.5 V.

```figure
id: opamp-datasheet-compare
kind: table-visual
what: A two-column comparison table of the LM358B (SLOS068AB) and TLV9061 (SBOS839N) with rows for supply range, GBW, slew rate, offset (typ/max), input bias current, output swing from rail, input range, open-loop gain, noise density and quiescent current, using the values quoted in this chapter. The row conditions (supply, load) are shown in small print under each value, and the cells where the two parts differ by more than 10 times are highlighted.
teaches: How to compare op-amps from datasheets, always with the test conditions beside each number, and which specifications matter for which application.
```

## Worked example: choosing an op-amp for a 20 kHz signal

You must amplify a 1 V-peak, 20 kHz sine wave by 10 using a non-inverting amplifier on a 5 V supply. Which of the two parts works?

1. **Gain and bandwidth.** The gain is 10 (R<sub>f</sub> = 9 kΩ, R<sub>g</sub> = 1 kΩ). The LM358B gives 1.2 MHz / 10 = 120 kHz of small-signal bandwidth, which is enough for 20 kHz (6 times). The TLV9061 gives 1 MHz.
2. **Output size.** The output is 10 V peak, which does not fit a 5 V supply at all, so reduce the input to 0.2 V peak: the output is 2 V peak, 4 V peak to peak, centred on 2.5 V by single-supply biasing.
3. **Output swing.** The LM358B's output only guarantees reaching 5 − 1.42 = 3.58 V on the high side, and the 4 V peak-to-peak signal centred on 2.5 V needs 4.5 V. It clips. The TLV9061 reaches within 20 mV of 5 V, so the signal fits.
4. **Slew rate.** The 2 V-peak, 20 kHz output needs 2π × 20,000 × 2 = 251 kV/s = 0.25 V/µs. The LM358B's 0.5 V/µs is enough, though only by a factor of 2, and the TLV9061 has 26 times the margin.
5. **Offset.** At gain 10 the LM358B's offset of 3 mV maximum gives 30 mV at the output, 1.5 % of the 2 V peak. Acceptable for audio-band, not for DC precision.

Conclusion: the TLV9061 works comfortably on 5 V. The LM358B would work on a larger supply (say 12 V, where 1.4 V of lost headroom is acceptable) or with a smaller output swing. The decision came from four numbers read off two datasheets, each with its conditions.

## Common mistakes

- **Applying the golden rules without negative feedback.** Rule 2 holds only if the output is connected back to the inverting input and the output is not saturated. A comparator, or an op-amp whose output has hit a rail, does not obey it.
- **Swapping the + and − inputs.** The feedback becomes positive and the output slams to a rail. A circuit that "works" for a moment and then saturates is usually wired this way. (The Berkeley notes pose exactly this as a question.)
- **Ignoring the gain-bandwidth product.** At a gain of 100 the LM358B gives 12 kHz, not the megahertz the front page suggests.
- **Forgetting slew rate.** A large, fast sine wave becomes a triangle even if GBW looks sufficient.
- **Amplifying a DC millivolt signal with a cheap op-amp.** Offset of a few millivolts times the gain swamps the signal.
- **High-value resistors with a bipolar-input op-amp.** The bias current times the resistance is an error; megaohm resistors need a CMOS-input part.
- **Using an op-amp that cannot reach the supply rails** where the signal needs to. Check the output swing and input range against the supply.
- **Driving a capacitive load directly.** A cable or filter capacitor on the output can cause ringing or oscillation. Add a series resistor and check the datasheet.
- **Loading the inverting circuit's source.** The input resistance of an inverting amplifier is R<sub>in</sub>, not "infinite".
- **Using unmatched resistors in a difference amplifier and expecting good common-mode rejection.** 1 % resistors give about 34 dB in the worst case.
- **No decoupling.** Op-amps need decoupling capacitors at the supply pins, as in the power-supplies chapter.

## Check yourself

<details><summary>1. A non-inverting amplifier uses R<sub>f</sub> = 47 kΩ and R<sub>g</sub> = 4.7 kΩ. What is its gain, and what is the maximum signal frequency it handles if the op-amp has a GBW of 3 MHz?</summary>

G = 1 + 47 / 4.7 = 11. The closed-loop bandwidth is GBW / G = 3 MHz / 11 = 273 kHz. The amplifier gain is 3 dB down at that frequency, so for an amplitude error under a few percent the usable range is well below it.
</details>

<details><summary>2. An inverting amplifier has R<sub>in</sub> = 2.2 kΩ and R<sub>f</sub> = 22 kΩ. What is the gain, the resistance the source sees, and the output for a 0.3 V input?</summary>

G = −22 / 2.2 = −10. The source sees R<sub>in</sub> = 2.2 kΩ (the virtual ground makes the input node look like ground). The output is −10 × 0.3 V = −3 V, which needs a supply of at least ±3 V plus the output headroom, so a single-supply op-amp with ground as the negative rail could not produce it.
</details>

<details><summary>3. An op-amp has an offset of 2 mV maximum and a bias current of 50 nA. It is used as a non-inverting amplifier with gain 101 (R<sub>f</sub> = 100 kΩ, R<sub>g</sub> = 1 kΩ). Estimate the worst-case DC error at the output from the offset alone, and say whether the bias current matters.</summary>

The offset is amplified by the noise gain (101): 2 mV × 101 = 202 mV at the output. The bias current flows through the resistance at the inverting input, which is R<sub>f</sub> in parallel with R<sub>g</sub>: 100 kΩ × 1 kΩ / 101 kΩ = 990 Ω. Taking the worst case of 50 nA × 990 Ω = 49.5 µV at the input (ignoring the source resistance at the (+) input), amplified by 101, gives about 5 mV. So the bias current adds a few millivolts, small next to the 202 mV from the offset.
</details>

<details><summary>4. You need to pass a 100 kHz sine wave of 3 V peak through a voltage follower. The op-amp has SR = 1 V/µs and GBW = 5 MHz. Is the slew rate sufficient?</summary>

The maximum slope of the sine wave is 2π f V<sub>p</sub> = 2π × 100,000 × 3 = 1.885 × 10<sup>6</sup> V/s = 1.9 V/µs, which exceeds the 1 V/µs slew rate, so the output is distorted into something closer to a triangle even though the 5 MHz GBW is 50 times the signal frequency. The full-power bandwidth is 1 × 10<sup>6</sup> / (2π × 3) = 53 kHz.
</details>

<details><summary>5. Design a Schmitt trigger on a 3.3 V supply with a reference of 1.65 V, R<sub>1</sub> = 10 kΩ from the reference to the (+) node and R<sub>f</sub> = 47 kΩ from the output to the (+) node. Assume the output swings between 0 V and 3.3 V. What are the two thresholds?</summary>

V<sub>+</sub> = (V<sub>ref</sub> R<sub>f</sub> + V<sub>out</sub> R<sub>1</sub>) / (R<sub>1</sub> + R<sub>f</sub>). Output high: (1.65 × 47 + 3.3 × 10) / 57 = (77.55 + 33) / 57 = 1.939 V. Output low: (1.65 × 47) / 57 = 1.361 V. The hysteresis is 0.579 V (= 3.3 × 10 / 57).
</details>

<details><summary>6. Why does the datasheet's 140 V/mV open-loop gain not mean the LM358B can amplify a 100 kHz signal by 1000?</summary>

The 140 V/mV (140,000) is a DC value. The gain falls with frequency, and with a 1.2 MHz GBW the open-loop gain at 100 kHz is only about 1.2 MHz / 100 kHz = 12 (in the single-pole model). A closed-loop gain of 1000 would need an open-loop gain well above 1000 at that frequency. The closed-loop bandwidth at gain 1000 is only 1.2 MHz / 1000 = 1.2 kHz.
</details>

## Go deeper

**Build and measure.** With a breadboard, a dual-supply or a single 9 V supply with a resistor divider as the mid-point reference, an LM358-family or TLV906x op-amp and a function generator, build the non-inverting amplifier with gains of 2, 11 and 101 and plot the output amplitude against frequency to find the −3 dB points. Compare them with GBW / G for the part you used. Then raise the amplitude of a 20 kHz sine wave until the output turns into a triangle and compute the slew rate from the slope on the oscilloscope. Finally, build the Schmitt trigger and watch the chatter disappear when you add R<sub>f</sub>.

**Read next.** The Berkeley EECS 16A Note 18 is a short, clear derivation of the golden rules and their limits. The LM358B and TLV9061 datasheets repay a full read with a pencil. The TI application report SLOA030A covers single-supply design in depth. Fiore's open textbook on op-amps (Engineering LibreTexts) covers the practical limits chapter by chapter.

**Where this goes next.** The sensors and converters chapter uses the buffer, the instrumentation amplifier and the filter in front of an ADC, and the DAC circuits built on the summing amplifier. The chapter on analog and mixed-signal blocks shows how phase-locked loops, serial-link receivers, regulators and converters on a chip are feedback circuits of the same kind, with the same limits of bandwidth, noise and stability.

**Further reading.** *The Art of Electronics* by Horowitz and Hill treats op-amps and feedback thoroughly in its early chapters. *Design of Analog CMOS Integrated Circuits* by Behzad Razavi is the standard text for how the amplifiers themselves are built on silicon.
