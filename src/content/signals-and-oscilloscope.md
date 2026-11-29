---
title: Signals, frequency and the oscilloscope
summary: How to describe a signal by period, amplitude, RMS and rise time, why a fast edge carries high frequencies, and how to set up an oscilloscope, probe a circuit and read the screen without fooling yourself.
level: foundation
minutes: 25
format: lessons
prerequisites: [capacitors-inductors-rc]
reviewed: 2026-11-29
sources:
  - Tektronix, XYZs of Oscilloscopes primer (03W-8605-8) | https://download.tek.com/document/XYZs-of-Oscilloscopes_Primer_03W-8605-8.pdf
  - Keysight, Optimizing oscilloscope measurement accuracy on high-performance systems with active probes (application note 5988-5021EN) | https://prc.keysight.com/Content/PDF_Files/5988-5021EN.pdf
  - Microchip ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (2020), Table 30-1 | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Square wave (waveform) (Fourier series of an ideal square wave) | https://en.wikipedia.org/wiki/Square_wave_(waveform)
  - Root mean square (RMS of common waveforms) | https://en.wikipedia.org/wiki/Root_mean_square
---

## Why this matters

A schematic shows what is connected. An oscilloscope shows what the voltages actually do, moment by moment. Memory buses and chip-to-chip links are judged on a scope, and a careless setup can make a good signal look broken, or a broken one look fine.

## What you will be able to do

- Describe a signal by its period, amplitude, mean, RMS, duty cycle and rise time.
- Set up a scope and probe so the screen shows the real signal.
- Read a scope screen and say whether a logic signal is safe.

## Describe a wave in numbers

**Period** is the time for one repeat; frequency is 1 / period. **Mean** is the average level, and **RMS** is the steady voltage that would heat a resistor the same. They differ whenever the signal is not constant.

```figure
id: waveform-gallery
kind: interactive
what: Five small scope screens on a common time axis of two 4 µs periods: a sine (1.5 V peak, with peak, peak to peak and an RMS line at 1.06 V; its peak can be dragged), a 0 to 3.3 V square wave with its 10 % to 90 % rise time bracketed, a 0 to 3.3 V pulse train whose falling edge can be dragged to change the duty cycle (25 % to start, with mean 0.825 V and RMS 1.65 V as dashed lines), a triangle (RMS = peak / √3) and a noisy DC level.
teaches: What period, peak to peak, mean, RMS, duty cycle and rise time mean on a real waveform, and that mean and RMS separate as the duty cycle shrinks.
```

<details class="more"><summary>More detail: every measurement, with the formulas</summary>

A **periodic** signal repeats the same pattern; a **single-shot** (transient) signal happens once.

- **Period T** is the time for one full repetition. **Frequency f** = 1 / T, in hertz. An ATmega328P board with a 16 MHz crystal has a clock period of 1 / 16 MHz = 62.5 ns.
- **Peak** is the largest distance from zero; **peak to peak (V<sub>pp</sub>)** is maximum minus minimum. A sine with 1.5 V peak has V<sub>pp</sub> = 3.0 V.
- **Mean (DC value)** is the average over a period.
- **RMS (root mean square)** is the square root of the mean of the squared voltage: the DC voltage that dissipates the same average power in a resistor. For a sine, RMS = peak / √2, so 1.5 / 1.414 = 1.06 V. A square wave symmetric about zero has RMS = peak; a triangle has peak / √3.
- **Duty cycle** is the fraction of each period the signal is high: 1 µs high in every 4 µs is 25 %. For a 0 to V logic signal, mean = duty × V and RMS = V × √duty. At 3.3 V and 25 %: mean 0.825 V, RMS 1.65 V. A multimeter on DC reads the mean.
- **Rise time** is the time from 10 % to 90 % of the step; fall time is the same going down. The Tektronix primer uses this convention, which ignores the rounded corners.

A **square wave** has a 50 % duty cycle; a **pulse** train can have any. **Noise** is random fluctuation with no repeating pattern, present at some level on every real signal.

</details>

## A sharp edge is many sine waves

A square wave is a sum of sine waves at odd multiples of its frequency. Its edges are only as sharp as the highest one it keeps, so edge speed, not clock rate, sets the frequencies a wire must carry.

```figure
id: square-wave-harmonics
kind: interactive
what: A scope screen showing a 1 MHz square wave being built from sine waves, beside a bar chart of the 1st, 3rd, 5th, 7th and 9th harmonic amplitudes (1.27, 0.42, 0.25, 0.18, 0.14 for the ideal square wave). The bar tops are dragged to set how much of each harmonic is added; the sum is drawn over the ideal square wave with its rise time and error read out. Buttons give the 1st only, 1st and 3rd, all five, and slow the target edge to 100 ns, which shows the high harmonics are barely needed.
teaches: A square wave is a sum of odd sine harmonics, and steeper edges need more of the high-frequency ones.
```

<details class="more"><summary>More detail: the series, and the rise time and bandwidth rule</summary>

An ideal square wave of amplitude 1 and frequency f is (4/π) × [sin(2πft) + sin(2π·3ft)/3 + sin(2π·5ft)/5 + …]: only odd harmonics, each 1/n of the fundamental's 4/π = 1.27. A 1 MHz square wave sent through a circuit that only passes frequencies below about 2 MHz keeps only its fundamental and comes out as a sine.

Keysight's application note puts it directly: for digital signals "the spectral content is determined primarily by edge speeds, not the signal's repetition rate". It gives F = 0.5 / rise time as a conservative estimate, so a 2 ns edge has significant content up to about 250 MHz, even if it repeats at 1 kHz.

The same rule runs the other way. A system with −3 dB bandwidth B (where a sine's measured amplitude has fallen to 70.7 %) has a minimum rise time of about **t<sub>r</sub> ≈ 0.35 / B** (Keysight). Tektronix writes B = K / t<sub>r</sub>, with K = 0.35 typical below 1 GHz and 0.40 to 0.45 above. It assumes a smooth, roughly Gaussian roll-off.

</details>

## The scope draws volts against time

Each grid square is worth the volts and seconds printed under the screen. The **trigger** starts every sweep where the wave crosses a chosen level, which is what makes a repeating signal hold still.

```figure
id: scope-controls-trigger
kind: interactive
what: A 10 by 8 division scope screen showing a 1 MHz, 0 to 3.3 V square wave, with a volts/div knob (0.5, 1, 2 V) and a time/div knob (100 ns to 2 µs) beside it, and an orange trigger-level arrow on the right edge. With the level inside the wave the trace is stable and one period is bracketed in divisions; above or below the wave the screen shows several sweeps that do not line up and a "not triggered" warning. Switches set DC or AC coupling (AC moves the wave to ±1.65 V) and the trigger slope; at 0.5 V/div the DC wave runs off the top of the screen.
teaches: Volts/div and time/div give the screen its units, the trigger level must sit on the wave for a stable picture, and AC coupling removes the DC level.
```

<details class="more"><summary>More detail: coupling, trigger modes, sample rate and aliasing</summary>

**Vertical.** With 8 divisions at 5 V/div the screen spans 40 V; at 0.5 V/div, 4 V (Tektronix's example). **DC coupling** shows the whole signal; **AC coupling** blocks the DC part with a capacitor, useful for a small ripple on a large DC level; **ground** shows where 0 V is. A **bandwidth limit** switch cuts noise, and, the primer warns, real high-frequency content too.

**Horizontal.** The screen shows time/div × 10 divisions: 500 ns/div shows 5 µs.

**Trigger.** Tektronix describes the edge trigger as a comparator: a level and a slope. The trigger source need not be the displayed channel, so check you are not triggering on channel 1 while looking at channel 2. A digital scope samples continuously, so it can show time **before** the trigger: trigger on a fault and look at what led to it. **Normal** mode draws only when the trigger fires; **auto** mode draws anyway.

**Sample rate.** The record length is fixed, so a slower time base forces a lower sample rate: with 1 million points over 10 divisions, 100 µs/div gives 1 GS/s and 10 ms/div only 10 MS/s. Sampled at less than twice its frequency, a signal **aliases**: a 1 MHz sine at 1.2 MS/s looks like 0.2 MHz. Tektronix recommends at least 2.5 times the highest frequency with sin(x)/x interpolation, and 10 times with linear interpolation.

</details>

## A slow scope shows a slow edge

Every scope has its own rise time, about 0.35 / bandwidth, and it adds to the signal's. To read an edge within about 2 %, the scope must be five times faster than the edge.

```figure
id: scope-bandwidth-edge
kind: interactive
what: A 0 to 3.3 V step drawn as the true edge (dashed, 2 ns rise time to start, draggable to make it faster or slower) and as seen through scopes of 100 MHz, 350 MHz and 875 MHz, on a 0 to 12 ns axis with the 10 % and 90 % levels marked. Brackets underneath show each displayed 10-90 % rise time (4.03, 2.24 and 2.04 ns for a 2 ns edge) and read-outs give the error of each.
teaches: Limited oscilloscope bandwidth slows the displayed edge, and the error follows from the rise time of the instrument, not just its marketing bandwidth.
```

<details class="more"><summary>More detail: the 5× rule, the table, and a worked check</summary>

Tektronix's "5 times rule": scope bandwidth ≥ 5 × the signal's highest frequency gives under ±2 % amplitude error; in rise-time form, scope rise time ≤ signal rise time / 5. For a 2 ns edge that is 0.4 ns, or 0.35 / 0.4 ns = 875 MHz.

Rise times combine approximately as √(t<sub>true</sub>² + t<sub>instrument</sub>²), the Gaussian approximation Keysight uses for scope and probe. For a true 2 ns edge:

| Scope bandwidth | Scope rise time | Displayed rise time | Error |
|---|---|---|---|
| 100 MHz | 3.5 ns | √(4 + 12.25) = 4.03 ns | +102 % |
| 350 MHz | 1.0 ns | √(4 + 1) = 2.24 ns | +12 % |
| 875 MHz | 0.4 ns | √(4 + 0.16) = 2.04 ns | +2 % |

**Can this scope see a 1.5 ns edge?** A 350 MHz scope (1.0 ns) and a 500 MHz probe (0.7 ns) give a system rise time of √(1.0² + 0.7²) = 1.22 ns, about 287 MHz. A true 1.5 ns edge displays as √(1.5² + 1.22²) = 1.93 ns, 29 % slow. The 5× rule wants 0.3 ns, or 1.17 GHz. Working back, √(1.93² − 1.22²) ≈ 1.5 ns, but only if the response is close to Gaussian; verify with a faster instrument if the margin matters.

</details>

## The probe is part of the circuit

A long ground clip is an inductor and the probe tip is a capacitor. A fast edge makes them ring, so ringing on the screen may come from the probe, not the circuit.

```figure
id: probe-ground-lead
kind: interactive
what: A 10× probe touching a test point on a circuit board, its ground lead looping to a clip on a ground strip; the clip is dragged along the board to set the lead from 1 to 6 inches (25 to 150 nH at 25 nH per inch). Beside it a scope screen (1 V/div, 5 ns/div) shows the same clean 0 to 3.3 V, 1 ns edge (dashed) as the probe displays it through the lead and a 10 pF tip: about 130 MHz ringing peaking near 4.9 V for 6 inches, about 318 MHz with little overshoot for 1 inch. One ring period is bracketed.
teaches: Ground-lead inductance and tip capacitance form a resonant circuit, so a shorter ground connection rings faster, dies out sooner and shows the signal more truthfully.
```

<details class="more"><summary>More detail: 10× probes, compensation, and the numbers</summary>

A **passive 10× probe** divides the signal by 10 and loads the circuit much less than a plain 1× wire (Tektronix). Signals below about 10 mV peak to peak become hard to see. Set the scope's probe setting to match, or every reading is off by 10.

**Compensation.** The probe has a trimmer capacitor so that its divider attenuates all frequencies equally (R<sub>1</sub>C<sub>1</sub> = R<sub>2</sub>C<sub>2</sub>). Before use, probe the scope's square-wave calibration output and adjust until the corners are square; Tektronix advises doing it every setup. Over-compensated shows overshoot; under-compensated shows rounded edges.

**Ground lead.** Keysight attributes the ringing to the probe's capacitance and the ground lead's inductance, and says extension wires can add as much as 25 nH per inch. With an assumed 10 pF tip, 6 inches (150 nH) rings at 1 / (2π√(150 nH × 10 pF)) = 130 MHz, and 1 inch (25 nH) at 318 MHz. Use the short spring ground tip for fast edges.

**Loading.** The probe adds capacitance and resistance, which matters more at high frequencies and on high-impedance nodes. Active probes, with an amplifier at the tip, load less.

</details>

## Digital signals are analog

A logic input reads a voltage. The datasheet guarantees a 0 below one level and a 1 above another, with a gap between. **Noise margin** is how much ringing a signal can take.

```figure
id: logic-levels-noise-margin
kind: interactive
what: Voltage bars for an ATmega328P input at VCC = 5 V (guaranteed low below 1.5 V, undefined 1.5 to 3.0 V, guaranteed high above 3.0 V) and for the driver's outputs (VOL at most 0.9 V, VOH at least 4.2 V at 20 mA), with the 0.6 V and 1.2 V noise margins bracketed. Beside them a scope screen shows a pulse whose overshoot peak can be dragged up to add ringing; a strip shows which zone the receiver sees over time, and the 5.5 V absolute maximum is marked.
teaches: A logic level is a range of voltages with guaranteed zones, and noise margin is the distance between what a driver guarantees and what a receiver needs.
```

<details class="more"><summary>More detail: the ATmega328P numbers, what goes wrong, and logic analyzers</summary>

For the ATmega328P at V<sub>CC</sub> = 5 V (Table 30-1): input low up to V<sub>IL</sub> = 0.3 V<sub>CC</sub> = 1.5 V, high above V<sub>IH</sub> = 0.6 V<sub>CC</sub> = 3.0 V. Driving 20 mA at 85 °C, outputs are below V<sub>OL</sub> = 0.9 V and above V<sub>OH</sub> = 4.2 V. High margin = 4.2 − 3.0 = 1.2 V; low margin = 1.5 − 0.9 = 0.6 V. Lightly loaded outputs swing closer to the rails, so real margins are larger.

On a scope, look for **overshoot and ringing** (ringing through 1.5 to 3.0 V can read as extra edges), **slow edges** that linger in the undefined band, **runt pulses** that never reach a valid level, and **supply noise** that shows up on signal lines.

Tektronix's rule of thumb: a six inch board trace behaves as a transmission line when driven with edges faster than four to six nanoseconds, whatever the clock rate.

A **logic analyzer** records many channels as just high or low against a threshold, and decodes buses such as UART, I²C and SPI. It cannot show ringing or amplitude. A **mixed-signal oscilloscope** combines both; Tektronix describes it as a digital scope with the basic functions of a 16-channel logic analyzer.

</details>

## Read a scope screen

Read the settings first, then find zero and the trigger. Count squares and multiply. Last, check the answer against what the part can take, and against what your setup could have added.

```figure
id: scope-screenshot-reading
kind: interactive
what: A scope screen at CH1 1 V/div, DC, 10× probe, 500 ns/div, triggered on a rising edge at 2.5 V at the centre, showing a 0 to 5 V pulse train with rising edges 4 divisions apart, 1 division high, and 0.6 V of overshoot after each rising edge. Two blue time cursors and a green voltage cursor are dragged onto the wave; read-outs give the spacing in divisions and time and 1 / Δt, and a panel recognises one period (2 µs, 500 kHz) and the high time (25 % duty, mean 1.25 V, RMS 2.5 V). A dashed red line marks the pin's 5.5 V absolute maximum, which the 5.6 V overshoot crosses.
teaches: How to turn a scope screen into numbers: read the settings, find zero and the trigger, count divisions, and sanity-check against the part's limits and the measurement setup.
```

<details class="more"><summary>More detail: the reading order, worked through</summary>

1. **Setup text:** volts/div per channel, time/div, trigger source, slope and level, probe attenuation.
2. **Zero:** the marker on the left edge for each channel.
3. **Trigger point:** the marker on the time axis; time before it is on the left.
4. **Scale:** voltage = divisions × volts/div; time = divisions × time/div.
5. **Instrument limits:** is the edge slower than five times the scope's rise time? AC or DC coupling? Is the trace clipped?
6. **What the screen cannot say:** whether the probe was compensated, and where the ground clip was.

On the screen above: amplitude 5 div × 1 V = 5 V. Period 4 div × 500 ns = 2 µs, so 500 kHz. High time 1 div = 500 ns, so 25 % duty, mean 1.25 V and RMS 2.5 V. Overshoot 0.6 div puts the peak at 5.6 V, above the ATmega328P's absolute maximum of V<sub>CC</sub> + 0.5 V = 5.5 V (Section 30.1). But a long ground clip would produce exactly this picture: remeasure with the shortest ground connection before you worry.

</details>

## Common mistakes

- **Trusting the displayed rise time.** It includes the scope's and the probe's own.
- **A long ground clip on a fast edge.** The ringing may be the probe.
- **A 10× probe on a scope set to 1×.** Every voltage reads 10 times too small.
- **AC coupling by accident.** A 0 to 3.3 V square wave shows as ±1.65 V.

<details class="more"><summary>More detail: six more mistakes</summary>

- **Not compensating the probe.** It takes seconds on the calibration output.
- **A slow time base.** The sample rate drops, and fast glitches vanish or alias.
- **Triggering on the wrong source or level.** An unstable or empty screen is often the trigger: put the level mid-edge, on the channel you are looking at.
- **Confusing mean and RMS.** A 3.3 V, 25 % duty signal has a mean of 0.825 V and an RMS of 1.65 V; a DC meter shows the mean.
- **Taking a logic-analyzer capture as proof of signal quality.** It shows only highs and lows.
- **Forgetting the probe loads the circuit.** On a high-impedance node, touching it changes it.

</details>

## Check yourself

<details><summary>1. A signal is a 0 to 3.3 V pulse train with a period of 8 µs and a 1 µs high time. What are its frequency, duty cycle, mean value and RMS value?</summary>

f = 1 / 8 µs = 125 kHz. Duty cycle = 1 / 8 = 12.5 %. Mean = 0.125 × 3.3 = 0.4125 V. RMS = 3.3 × √0.125 = 3.3 × 0.3536 = 1.17 V. The RMS value is much larger than the mean because the signal spends little time high but is at full voltage when it is.
</details>

<details><summary>2. You must measure a 5 ns rise-time edge to within about 2 %. What scope rise time and bandwidth do you need, and what will a 200 MHz scope display?</summary>

The 5× rule asks for a scope rise time of 5 ns / 5 = 1 ns, so a bandwidth of about 0.35 / 1 ns = 350 MHz. A 200 MHz scope has a rise time of 0.35 / 200 MHz = 1.75 ns and displays √(5² + 1.75²) = √(25 + 3.06) = 5.30 ns, which is 6 % slow. It is not good enough for a 2 % measurement but is usable for a rough one.
</details>

<details><summary>3. A 5 MHz sine wave is sampled by an acquisition system at 6 MS/s. At what frequency does the sampled data appear to oscillate, and why?</summary>

At |5 − 6| = 1 MHz. The sample rate is below twice the signal frequency (it would need to exceed 10 MS/s), so the signal aliases: the samples are consistent with a 1 MHz sine wave as well as the real 5 MHz one. Increasing the sample rate or lowering the signal's frequency removes the problem. In practice a scope needs even more than twice the signal frequency: Tektronix recommends at least 2.5 times with sin(x)/x interpolation.
</details>

<details><summary>4. Why does a probe's long ground lead make a fast edge ring, and roughly at what frequency for 100 nH and 8 pF?</summary>

The ground lead is an inductor and the probe tip has capacitance, so they form an LC circuit that is excited by the edge and oscillates at its resonant frequency, f = 1 / (2π√(LC)). With 100 nH and 8 pF: √(100e-9 × 8e-12) = √(8e-19) = 8.94e-10 s, so f = 1 / (2π × 8.94e-10) = 178 MHz. A shorter lead lowers L and moves the ring to a higher frequency, outside the instrument's bandwidth.
</details>

<details><summary>5. A logic input has V<sub>IH</sub> = 0.6 V<sub>CC</sub> and V<sub>IL</sub> = 0.3 V<sub>CC</sub>. At V<sub>CC</sub> = 3.3 V, a driver guarantees V<sub>OH</sub> ≥ 2.9 V and V<sub>OL</sub> ≤ 0.4 V. Find the noise margins and say which is smaller.</summary>

V<sub>IH</sub> = 0.6 × 3.3 = 1.98 V and V<sub>IL</sub> = 0.3 × 3.3 = 0.99 V. High-level margin = 2.9 − 1.98 = 0.92 V. Low-level margin = 0.99 − 0.4 = 0.59 V. The low-level margin is smaller, so ringing or ground bounce of about 0.6 V toward the high side is the first thing that can cause a false read of a low. (The driver values here are made up for the exercise, not from a datasheet.)
</details>

<details><summary>6. Why does a scope with a 1 GHz bandwidth not simply let you measure any edge slower than 0.35 ns?</summary>

The relationship rise time = 0.35 / bandwidth is the minimum rise time the instrument can pass, and the instrument's rise time adds to the signal's (approximately as the square root of the sum of squares). A 0.35 ns instrument viewing a 0.35 ns edge displays about √(0.35² + 0.35²) = 0.49 ns, 41 % too slow. Tektronix's 5× rule would need a rise time of 0.07 ns. Also, for scopes above 1 GHz the constant K is 0.40 to 0.45, not 0.35, so the true rise time of such scopes is somewhat larger than 0.35 / B.
</details>

<details><summary>7. A screen at 2 V/div and 200 ns/div shows a clock whose rising edges are 5 divisions apart and whose high level is 1.65 divisions above the zero marker. What are its period, frequency and high voltage?</summary>

Period = 5 × 200 ns = 1 µs, so f = 1 / 1 µs = 1 MHz. High level = 1.65 × 2 V = 3.3 V. Before trusting the levels, check the probe setting matches the probe, and that the coupling is DC: with AC coupling the zero marker would sit at the signal's average, not at 0 V.
</details>

## Go deeper

**Try it on a bench.** With a basic two-channel scope and a 10× probe, compensate the probe on the calibration output, then deliberately over- and under-compensate it. Probe a PWM pin on a 16 MHz board: measure period, duty cycle and rise time, then compare a long ground clip with a short spring.

**Read next.** Tektronix's *XYZs of Oscilloscopes* primer and Keysight's probing note (under Sources). Horowitz and Hill's *The Art of Electronics* covers scopes and probes; Johnson and Graham's *High-Speed Digital Design* is the classic on edge rates.

**Next:** the diodes and transistors chapters use the scope on switching waveforms, and the serial-bus chapter decodes captures with a logic analyzer.
