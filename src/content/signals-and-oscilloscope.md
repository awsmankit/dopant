---
title: Signals, frequency and the oscilloscope
summary: How to describe a signal by period, amplitude, RMS and rise time, why a fast edge carries high frequencies, and how to set up an oscilloscope, probe a circuit and read the screen without fooling yourself.
level: foundation
minutes: 40
prerequisites: [capacitors-inductors-rc]
reviewed: 2026-11-27
sources:
  - Tektronix, XYZs of Oscilloscopes primer (03W-8605-8) | https://download.tek.com/document/XYZs-of-Oscilloscopes_Primer_03W-8605-8.pdf
  - Keysight, Optimizing oscilloscope measurement accuracy on high-performance systems with active probes (application note 5988-5021EN) | https://prc.keysight.com/Content/PDF_Files/5988-5021EN.pdf
  - Microchip ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (2020), Table 30-1 | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Square wave (waveform) (Fourier series of an ideal square wave) | https://en.wikipedia.org/wiki/Square_wave_(waveform)
  - Root mean square (RMS of common waveforms) | https://en.wikipedia.org/wiki/Root_mean_square
---

## Why this matters

A circuit diagram shows what is connected to what. It does not show what the voltages are doing. The oscilloscope does: it draws voltage against time, so you can see a clock, a ripple on a supply rail, or the edge of a signal that arrives later than it should. It is the main instrument for the first hours of working with any new board, and a software engineer's equivalent is a debugger that can step through time.

Digital signals are the reason this matters for chip design. A "1" and a "0" are voltages, and moving between them takes time. The Tektronix primer makes the point that the edge speed of a digital signal can carry much higher frequency components than its repetition rate implies. The speed of the edges, not the clock frequency, decides whether a trace on a board behaves like a plain wire. Memory interfaces, chip-to-chip links and the clocks inside an AI accelerator all live in this regime, and the difference between a design that works and one that fails intermittently is often visible only when you measure the analog shape of a nominally digital signal. Later chapters on high-speed boards and debugging build directly on what you learn here.

The chapter also has a second purpose: to teach you not to trust a measurement. An oscilloscope with too little bandwidth makes fast edges look slow. A long ground clip makes a clean signal look ringing. A wrong trigger makes a stable signal look random. You will see each of these with numbers.

## What you will be able to do

- Describe a periodic signal by its period, frequency, amplitude, peak-to-peak value, RMS value, duty cycle and rise time, and convert between them.
- Explain why a square wave contains odd harmonics, and estimate the bandwidth a fast edge needs.
- Set up an oscilloscope: scale, coupling, trigger and time base, and know what each control does to what you see.
- Choose an oscilloscope bandwidth and sample rate for a signal, and calculate how much error the instrument adds to an edge measurement.
- Probe a circuit correctly (10× probe, compensation, short ground) and recognise a bad measurement setup.
- Read a scope screenshot, including the settings printed on it, and say what a digital logic signal looks like as an analog waveform.

## Core ideas

### Describing a signal

A **signal** is a quantity, here a voltage, that varies with time. A **periodic** signal repeats the same pattern, and a **single-shot** (or transient) signal happens once. The standard measurements are:

- **Period T** is the time for one full repetition, in seconds. **Frequency f** = 1/T, in hertz (Hz, cycles per second). An ATmega328P board with a 16 MHz crystal has a clock period of 1 / 16 MHz = 62.5 ns.
- **Amplitude** is the size of the signal, which needs a reference. **Peak** is the maximum distance from zero, and **peak-to-peak (V<sub>pp</sub>)** is the maximum minus the minimum. For a sine wave with 1.5 V peak, V<sub>pp</sub> = 3.0 V.
- **Mean (DC) value** is the average over a period. A signal that swings between 0 V and 5 V equally above and below its mean has a mean of 2.5 V.
- **RMS (root mean square)** is the square root of the mean of the squares of the voltage. It is defined so that a signal's RMS value dissipates the same average power in a resistor as a DC voltage of that value. For a sine wave RMS = peak / √2, so the 1.5 V-peak sine has an RMS value of 1.5 / 1.414 = 1.06 V. For a square wave swinging symmetrically about zero, the RMS value equals the peak, and for a triangle wave it is peak / √3.
- **Duty cycle** is the fraction of each period the signal is high. A pulse train that is high for 1 µs in every 4 µs has a 25 % duty cycle. For a logic signal that goes between 0 and V, the mean is duty × V and the RMS value is V × √duty. For a 3.3 V signal at 25 % duty, mean = 3.3 × 0.25 = 0.825 V and RMS = 3.3 × √0.25 = 1.65 V. Note that the mean and RMS differ whenever the signal is not constant: which one you want depends on whether you care about average level or heating.
- **Rise time** is the time an edge takes to go from 10 % to 90 % of its final value; fall time is the same going down. The 10 % to 90 % convention is what the Tektronix primer gives for the standard pulse measurement, and it avoids the rounded corners at the start and end of the edge.

A **sine wave** is the shape produced by a rotating system and the building block of every other waveform. A **square wave** alternates between two levels with a duty cycle of 50 %, and a **pulse** is the general case with any duty cycle. A **triangle** or **sawtooth** wave ramps linearly. **Noise** is a random fluctuation with no repeating pattern, always present at some level on a real signal.

```figure
id: waveform-gallery
kind: waveform
what: Five stacked waveforms on a common time axis of two periods: a sine wave (1.5 V peak, with the peak, peak-to-peak and RMS of 1.06 V marked), a 0 to 3.3 V square wave with 50 % duty, a 0 to 3.3 V pulse train with 25 % duty (mean 0.825 V and RMS 1.65 V as dashed lines), a triangle wave, and a noisy DC level. The period T is marked on the sine, and the 10 % to 90 % rise time on one pulse edge.
teaches: What each measurement (period, peak-to-peak, mean, RMS, duty cycle, rise time) means on a real waveform, and that mean and RMS differ.
```

### Fast edges contain high frequencies

Any periodic signal can be written as a sum of sine waves: a fundamental at the signal's frequency plus **harmonics** at integer multiples of it. This is a mathematical fact (Fourier analysis) and the basis of how engineers think about circuits at speed. An ideal square wave of amplitude 1 and frequency f is the sum

(4/π) × [sin(2πft) + sin(2π·3ft)/3 + sin(2π·5ft)/5 + …]

with only odd harmonics, each smaller than the last by 1/n (the Wikipedia article on the square wave gives this series). The fundamental has amplitude 4/π = 1.27, the third harmonic 1.27/3 = 0.42, the fifth 0.25, the seventh 0.18 and the ninth 0.14. Adding more harmonics makes the edges steeper and the top flatter.

Two consequences matter to engineers:

1. **Sharp edges need many harmonics.** An ideal square wave would need infinite bandwidth; any real circuit with finite bandwidth gives edges with a finite rise time. If a system cannot pass the high harmonics, the edges become slow and rounded. A 1 MHz square wave passed through a circuit that only lets through frequencies below about 2 MHz keeps only its fundamental, and comes out as a sine wave.
2. **The spectrum depends on the edge speed, not the repetition rate.** Keysight's application note puts it directly: for digital signals "the spectral content is determined primarily by edge speeds, not the signal's repetition rate", and gives F = 0.5 / (rise time) as a conservative estimate of the edge frequency. A signal with a 2 ns rise time therefore has significant content up to about 0.5 / 2 ns = 250 MHz, even if it repeats at 1 kHz.

The same logic works in the other direction for an instrument. A system with a −3 dB bandwidth B (the frequency at which a sine wave's measured amplitude has fallen to 70.7 % of the true value) has a minimum rise time of about

**t<sub>r</sub> ≈ 0.35 / B**

Keysight gives 0.35/B for the 10 % to 90 % rise time. Tektronix writes it as B = K / t<sub>r</sub> with K between 0.35 and 0.45 depending on the shape of the frequency response; scopes with a bandwidth under 1 GHz typically have K = 0.35, and faster ones between 0.40 and 0.45. This is an approximation that assumes a smooth, roughly Gaussian roll-off. A 100 MHz oscilloscope therefore cannot show an edge faster than 0.35 / 100 MHz = 3.5 ns, and a 350 MHz oscilloscope cannot show one faster than 1 ns.

```figure
id: square-wave-harmonics
kind: plot
what: Three panels for a 1 MHz square wave, 0 to 1 amplitude. Panel A: the sum of the 1st harmonic only (a sine), 1st and 3rd, and 1st, 3rd, 5th, 7th and 9th, overlaid on the ideal square wave. Panel B: a bar chart of harmonic amplitudes (1.27, 0.42, 0.25, 0.18, 0.14 for 1, 3, 5, 7, 9 MHz). Panel C: the same wave with its edges slowed to a 100 ns rise time, showing the high harmonics shrinking.
teaches: A square wave is a sum of odd sine harmonics, and steeper edges need more of the high-frequency ones.
```

### The oscilloscope

An **oscilloscope** measures voltage against time and draws the result on a grid. A modern **digital oscilloscope** samples the input voltage with an analog-to-digital converter, stores the samples in memory, and draws them. The screen has a grid of **divisions**: vertical divisions show volts, horizontal divisions show time. You set the scale of each.

**Vertical: volts per division and coupling.** The volts/div control sets how many volts each vertical division represents. With 8 vertical divisions at 5 V/div, the screen spans 40 V; at 0.5 V/div it spans 4 V (Tektronix's example). **Input coupling** sets how the signal is connected: **DC** shows the whole signal, **AC** blocks the DC component with a capacitor so you see the signal centred around zero (useful for a small ripple on a large DC level), and **ground** disconnects the input and shows where zero volts is. A **bandwidth limit** switch reduces noise on the display by cutting high frequencies, and the Tektronix primer warns that it can also remove real high-frequency signal content.

**Horizontal: time per division.** The time/div control sets the time represented by each horizontal division. The **record** shown is the time/div multiplied by the number of horizontal divisions, so at 500 ns/div with 10 divisions you see 5 µs.

**Trigger: making the picture hold still.** A repeating signal appears stable only if each sweep starts at the same point on the wave. The **trigger** does that: it starts the capture when the signal meets a condition. Tektronix describes the edge trigger as a comparator: you pick a **level** (voltage) and a **slope** (rising or falling), and the scope triggers when the trigger source crosses that level in that direction. The trigger source does not have to be the displayed channel, and the Tektronix primer warns that you should take care not to trigger on channel 1 while displaying channel 2 without meaning to. A digital oscilloscope keeps sampling continuously, so it can also show what happened **before** the trigger (pre-trigger viewing), which is how you find the cause of an intermittent fault: trigger on the fault and look at the time before it. In **normal** trigger mode the scope draws only when a trigger occurs; in **auto** mode it draws anyway, so you see a baseline even with no signal.

**Acquisition: sample rate and aliasing.** The **sample rate** (samples per second, S/s) is how often the scope records a voltage. The record length in samples is fixed by the memory, so a slower time base forces a lower sample rate: sample rate = record length / (time/div × number of divisions). With a 1 million-point record and 10 divisions, 100 µs/div gives 1,000,000 / 1 ms = 1 GS/s, and 10 ms/div gives 1,000,000 / 100 ms = 10 MS/s. The Nyquist theorem says a signal must be sampled at more than twice its highest frequency to be reconstructed. If it is not, the signal **aliases**: a 1 MHz sine sampled at 1.2 MS/s shows up as a false sine wave at |1.0 − 1.2| = 0.2 MHz. Tektronix notes that the theorem assumes an infinitely long, continuous signal, so sampling at only twice the highest frequency is usually insufficient for a real scope; they recommend a sample rate at least 2.5 times the highest frequency component with sin(x)/x interpolation, and at least 10 times with linear interpolation. Keep time/div low enough that the sample rate is high enough for the edges you care about, and watch for slow time bases silently reducing it.

**Bandwidth: choose it by the edges.** The Tektronix "5 times rule" says: oscilloscope bandwidth ≥ 5 × the highest frequency component of the signal, which gives less than ±2 % amplitude error. The rise-time form is oscilloscope rise time ≤ signal rise time / 5. For a 2 ns edge, that is a scope rise time of 0.4 ns, or a bandwidth of 0.35 / 0.4 ns = 875 MHz.

What happens when you do not follow the rule? Combining the signal's own rise time and the instrument's, in the same Gaussian approximation Keysight uses for scope and probe (system rise time = √(t<sub>r,scope</sub>² + t<sub>r,probe</sub>²)), the displayed rise time is approximately √(t<sub>true</sub>² + t<sub>instrument</sub>²). For a true 2 ns edge:

| Scope bandwidth | Scope rise time (0.35 / B) | Displayed rise time | Error |
|---|---|---|---|
| 100 MHz | 3.5 ns | √(4 + 12.25) = 4.03 ns | +102 % |
| 350 MHz | 1.0 ns | √(4 + 1) = 2.24 ns | +12 % |
| 875 MHz | 0.4 ns | √(4 + 0.16) = 2.04 ns | +2 % |

The 5× rule shows up in the last row as the 2 % figure. A 100 MHz scope shows this edge as twice as slow as it is, and a designer who believed it would conclude the signal had no timing problem.

```figure
id: scope-bandwidth-edge
kind: waveform
what: A 2 ns rise-time step (0 to 3.3 V) drawn ideally and then as it would appear through scopes of 100 MHz (displayed 10-90 % rise time 4.03 ns), 350 MHz (2.24 ns) and 875 MHz (2.04 ns). Time axis 0 to 12 ns, with the 10 % and 90 % levels marked and each rise time measured as a bracket.
teaches: Limited oscilloscope bandwidth slows the displayed edge, and the error follows from the rise time of the instrument, not just its marketing bandwidth.
```

### Probing

A **probe** connects the circuit to the scope. A **passive 10× probe** attenuates the signal by a factor of 10 and presents a much lighter load to the circuit than a plain wire (a "1×" probe), as the Tektronix primer explains. This makes it the usual general-purpose choice, at the cost of a 10 times smaller signal at the scope input, which makes signals below about 10 mV peak-to-peak difficult to see. If the probe has a 1×/10× switch, set it to match the scope's probe setting, or all voltage readings are wrong by a factor of 10.

**Compensation.** A 10× probe is a voltage divider, but the cable and the scope input add capacitance that would turn a purely resistive divider into a low-pass filter. The probe has an adjustable capacitor in parallel with its tip resistor so that the divider attenuates all frequencies equally (the condition is R<sub>1</sub>C<sub>1</sub> = R<sub>2</sub>C<sub>2</sub>, the compensated divider). The balance depends on the particular scope, so before you use a 10× probe, connect it to the scope's square-wave calibration output and adjust the probe until the corners of the displayed square wave are square. Tektronix advises compensating every time you set up. An over-compensated probe shows overshoot on edges, and an under-compensated probe shows rounded edges.

**Ground lead.** The probe has a long ground clip. It has inductance, and the probe tip has capacitance, so together they form a resonant circuit that **rings** when it is hit by a fast edge. Keysight says the source of ringing is the LC circuit made of the probe's internal capacitance and the inductance of the ground lead and probe tip, and that the extension wires can add as much as 25 nH per inch. As an illustration, take an assumed 10 pF of tip capacitance. A 6 inch ground lead of 6 × 25 nH = 150 nH rings at 1 / (2π√(150 nH × 10 pF)) = 130 MHz. A 1 inch connection of 25 nH rings at 318 MHz. The shorter lead pushes the ringing to a higher frequency, outside the bandwidth of the system, which is why Keysight advises the shortest possible ground lead. The practical rule is to use the spring-style ground tip that comes with most probes when looking at fast edges, and to connect the ground as close to the measurement point as possible.

**The probe is part of the circuit.** It adds capacitance and resistance to what it touches. For a high-impedance node or a very fast signal, the loading is significant, and the Tektronix primer notes that loading is more pronounced at higher frequencies and with higher-impedance sources. Active probes, which have an amplifier at the tip, load less.

```figure
id: probe-ground-lead
kind: diagram
what: Two photographs-style drawings side by side of a 10x probe tip on a circuit board test point. Left: the long alligator ground clip (labelled 6 inch, 150 nH), with a scope trace of a clean 1 ns edge showing a ring at about 130 MHz. Right: the short spring ground tip touching a nearby ground pad (labelled 1 inch, 25 nH), with the trace showing a clean edge. Below, the equivalent circuit: probe capacitance 10 pF in series with the ground-lead inductance, driven by the signal source.
teaches: A long ground lead adds inductance that rings with the probe capacitance, so the same signal looks different depending on how the probe is grounded.
```

### Digital signals are analog

A digital input does not see "1" and "0". It sees a voltage, and a datasheet defines which voltages count. For the ATmega328P at V<sub>CC</sub> = 5 V, Microchip's datasheet (Table 30-1) guarantees the pin reads **low** for an input up to V<sub>IL</sub> = 0.3 V<sub>CC</sub> = 1.5 V, and **high** for an input above V<sub>IH</sub> = 0.6 V<sub>CC</sub> = 3.0 V. Between 1.5 V and 3.0 V the result is not guaranteed. The outputs are specified too: an output driving 20 mA at 5 V and 85 °C is guaranteed to be below V<sub>OL</sub> = 0.9 V when low, and above V<sub>OH</sub> = 4.2 V when high.

The **noise margin** is how much interference a signal can pick up and still be read correctly. High-level noise margin = V<sub>OH</sub> − V<sub>IH</sub> = 4.2 − 3.0 = 1.2 V; low-level noise margin = V<sub>IL</sub> − V<sub>OL</sub> = 1.5 − 0.9 = 0.6 V (at that heavy 20 mA load; lightly loaded outputs go closer to the rails, so the real margin is larger). These are worst cases under the datasheet's conditions, and are the amount of ringing, ground bounce or crosstalk that will not cause a wrong reading.

On a scope this looks like:

- **Overshoot and undershoot**, when the edge goes past the final level, and **ringing**, oscillation after the edge. These are caused by inductance and capacitance in the wire and the driver (and sometimes by the probe, as shown above). A signal that rings across the 1.5 V to 3.0 V band can be read as several edges, and a signal that overshoots far above the supply can stress the receiving input.
- **Slow edges** from too much capacitance on a node, so the signal spends a long time in the undefined band.
- **Runt pulses**, which never reach a valid level.
- **Noise and ripple on the supply**, which show up on the signal lines as well.

Tektronix gives a rule for when to care: when edge speeds are more than four to six times faster than the signal path delay, the simple lumped model (a wire is just a node) no longer applies, and a six inch circuit board trace becomes a transmission line when driven with edge rates below four to six nanoseconds, irrespective of the clock rate. This is their rule of thumb, not a law, but it shows the principle: the edge rate, not the clock rate, decides how a wire behaves. The high-speed boards chapter treats this in depth.

```figure
id: logic-levels-noise-margin
kind: diagram
what: A voltage axis from 0 V to 5 V for an ATmega328P-style input at VCC = 5 V. Shaded zones: guaranteed low below 1.5 V (0.3 VCC), undefined between 1.5 V and 3.0 V, guaranteed high above 3.0 V (0.6 VCC). Next to it the output levels: VOL 0.9 V maximum and VOH 4.2 V minimum at 20 mA. Brackets mark the noise margins of 0.6 V (low) and 1.2 V (high). A ringing edge is overlaid, crossing into the undefined zone.
teaches: A logic level is a range of voltages with guaranteed zones, and noise margin is the distance between what a driver guarantees and what a receiver needs.
```

### Oscilloscope or logic analyzer?

A **logic analyzer** records many signals (tens of channels is common) and shows each only as high or low, compared with a threshold voltage. It is built for many-channel digital problems: which signal changed first, what value was on a parallel bus, and decoding a serial protocol such as UART, I²C or SPI into bytes. It does not show ringing, slow edges or amplitude. An oscilloscope has fewer channels (commonly two or four) but shows the analog shape. A **mixed-signal oscilloscope** (MSO) combines both: the Tektronix primer describes it as a digital oscilloscope with the basic functions of a 16-channel logic analyzer, with a threshold voltage that decides high or low on the digital channels. The serial-bus chapter uses a logic analyzer's decoded capture. Use the scope when the question is "what does this voltage look like", and the logic analyzer when it is "what did these twelve signals do together".

## How to read a scope screenshot

Read the screen in this order, because every number on it depends on the settings:

1. **The setup text.** Find the volts/div for each channel, the time/div, the trigger line (source, slope, level) and the probe attenuation. Without these, the waveform is a picture without units.
2. **Zero.** Find the marker for 0 V of each channel (often a small arrow on the left edge). All voltages are measured from it.
3. **The trigger point**, shown by a marker on the time axis. Time before it is on the left.
4. **Scale the waveform**: count divisions and multiply. Voltage = divisions × volts/div; time = divisions × time/div.
5. **Check the instrument limits**: is the edge you are measuring slower than five times the scope's rise time? Is the coupling AC or DC? Is the vertical scale clipping the signal?
6. **Look for what the screen cannot tell you**: whether the probe was compensated, where the ground clip was.

**A worked read-through.** Suppose a screenshot shows channel 1 at 1 V/div (10× probe, scope set to 10×), time base 500 ns/div, DC coupling, triggered on the rising edge of channel 1 at 2.5 V. The signal is a rectangular pulse train. It rises from the zero marker to 5 divisions above it, stays there for 1 division and falls back, with 4 divisions between consecutive rising edges. A small overshoot rises about 0.6 divisions above the top just after each rising edge, with two to three ripples.

- Amplitude: 5 divisions × 1 V/div = **5 V** (0 to 5 V).
- Period: 4 divisions × 500 ns = **2 µs**, so f = 1 / 2 µs = **500 kHz**.
- High time: 1 division × 500 ns = 500 ns, so the duty cycle is 500 ns / 2 µs = **25 %**.
- Mean = 0.25 × 5 V = **1.25 V**; RMS = 5 V × √0.25 = **2.5 V**.
- Overshoot: 0.6 divisions × 1 V = 0.6 V above the 5 V level, so the peak is 5.6 V. The ATmega328P datasheet's absolute maximum for the voltage on a pin is V<sub>CC</sub> + 0.5 V (Section 30.1), which is 5.5 V here, so a real 5.6 V peak would exceed it. Before worrying, ask whether the overshoot is real: a long ground clip would produce exactly this picture. Remeasure with the shortest ground connection and see whether it shrinks.

The last step is the one that matters. A reading you cannot explain with the instrument's own limits is a reading you should repeat with a better setup.

```figure
id: scope-screenshot-reading
kind: photo-annotated
what: A digital oscilloscope screen, 10 horizontal by 8 vertical divisions. Channel 1 shows a 0 to 5 V pulse train, 25 % duty, 2 µs period, with overshoot of 0.6 divisions and ripples after each rising edge. Annotations: setup line (CH1 1 V/div, 500 ns/div, DC coupling, 10x probe, trigger CH1 rising 2.5 V), the 0 V marker, the trigger marker at the centre, brackets for period (4 divisions) and high time (1 division), and callouts for each derived number (500 kHz, 25 %, 1.25 V mean, 2.5 V RMS, 5.6 V peak).
teaches: How to turn a scope screen into numbers: read the settings, find zero and the trigger, count divisions, and sanity-check against the instrument's limits.
```

## Worked example: can this scope see this edge?

You want to verify that a memory-interface signal has an edge of about 1.5 ns, and you have a 350 MHz scope with a probe whose own bandwidth is 500 MHz.

1. **The instrument's rise times.** Scope: 0.35 / 350 MHz = 1.0 ns. Probe: 0.35 / 500 MHz = 0.7 ns.
2. **System rise time:** √(1.0² + 0.7²) = √1.49 = 1.22 ns, so the system bandwidth is 0.35 / 1.22 ns = 287 MHz.
3. **Displayed rise time for a true 1.5 ns edge:** √(1.5² + 1.22²) = √(2.25 + 1.49) = 1.93 ns. That is 29 % too slow.
4. **What the rule asks for.** The 5× rule needs an instrument rise time of 1.5 / 5 = 0.3 ns, a system bandwidth of 0.35 / 0.3 ns = 1.17 GHz. Neither your scope nor your probe does.
5. **What you can say.** The real edge is faster than the screen shows. If the screen shows 1.93 ns, the true edge is approximately √(1.93² − 1.22²) = 1.5 ns. This correction is valid only if the response is close to Gaussian and the measurement is clean; use it as an estimate and verify with a faster instrument if the margin matters.
6. **The signal's frequency content.** F = 0.5 / 1.5 ns = 333 MHz. The scope's 350 MHz is already marginal for the signal's content, let alone 5 times.

This example is the reason scope vendors sell instruments with bandwidths of several GHz: a chip interface designer has to see edges and eyes that are much faster than the 1.5 ns here.

## Common mistakes

- **Trusting the displayed rise time.** The edge you see includes the scope's and the probe's own rise time. Compare it with 0.35 / bandwidth before you believe it.
- **Not compensating the probe.** Square corners on the calibration output cost a few seconds and remove a source of error. Do it whenever you change scope or channel.
- **A long ground clip on fast signals.** The ringing may be the probe, not the circuit. Remeasure with the shortest ground connection.
- **Reading volts without checking the probe setting.** A 10× probe on a scope set to 1× gives readings 10 times too small.
- **AC coupling by accident.** The DC level of a signal vanishes, and a 0 to 3.3 V square wave with 50 % duty looks like ±1.65 V about zero, and the logic levels no longer read as 0 V and 3.3 V.
- **Triggering on the wrong source or level.** A trace that is not stable, or shows nothing, is often a trigger problem. Set the level in the middle of the edge and the source to the signal you are looking at.
- **Too little sample rate for the time base.** At a slow time/div the scope lowers its sample rate, and fast glitches disappear or alias. Check the displayed sample rate.
- **Confusing the mean and RMS value of a pulse train.** For a 3.3 V, 25 % duty signal the mean is 0.825 V and the RMS value is 1.65 V. A multimeter in DC mode reports the mean.
- **Treating a logic-analyzer capture as proof of signal quality.** It shows only highs and lows against a threshold, not ringing, slow edges or reduced amplitude.
- **Forgetting that the probe loads the circuit.** On a high-impedance node, connecting the probe can change the behaviour you are trying to measure.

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

## Go deeper

**Try it on a bench.** Buy or borrow a basic two-channel oscilloscope (inexpensive digital models are available from several makers) and a 10× probe. Probe the scope's calibration output and adjust the compensation until the corners are square, then deliberately under- and over-compensate to see what each looks like. Then connect the probe to a 16 MHz-clocked board's digital pin running a blink or a PWM output, measure the period, duty cycle and rise time, and repeat with a long ground clip and a short ground spring to see the ringing change. Check how the rise time you read compares with 0.35 divided by the scope's bandwidth.

**Read next.** The Tektronix *XYZs of Oscilloscopes* primer is free, readable, and covers everything here in more depth, including trigger types and the measurement controls. Keysight's application note on active probes (listed in Sources) is a clear treatment of probe loading, rise-time arithmetic and ground-lead effects.

**Where this goes next.** The diodes chapter and the transistors chapter use the scope to look at switching waveforms. The serial-bus chapter uses a logic analyzer to decode UART, I²C and SPI. Later, the chapters on printed circuit boards and high-speed boards return to edge rates, ringing and noise margin, and the debugging chapter uses the oscilloscope as the first tool for bring-up.

**Further reading.** *The Art of Electronics* by Horowitz and Hill covers oscilloscopes and probes, and Howard Johnson and Martin Graham's *High-Speed Digital Design: A Handbook of Black Magic* is the classic treatment of how edge rates decide board behaviour.
