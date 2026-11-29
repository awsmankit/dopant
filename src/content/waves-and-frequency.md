---
title: Waves and frequency
summary: What a changing voltage looks like and how to describe it in numbers - DC and AC, amplitude, period and frequency, sine and square waves, phase, duty cycle, average and RMS - and why a sharp edge is built from many sine waves.
level: foundation
minutes: 20
format: lessons
prerequisites: [numbers-for-electronics]
needs:
  - what a voltage is, measured in volts | voltage-current-resistance
  - that current through a resistor turns into heat | voltage-current-resistance
  - prefixes such as milli, micro, kilo and mega | numbers-for-electronics
  - reading a log axis, where each step is ten times bigger | numbers-for-electronics
reviewed: 2026-11-29
sources:
  - BIPM, The International System of Units (SI Brochure, 9th edition), the hertz | https://www.bipm.org/en/publications/si-brochure
  - Mains electricity (RMS voltages, 230 V at 50 Hz and 120 V at 60 Hz) | https://en.wikipedia.org/wiki/Mains_electricity
  - Utility frequency (who uses 50 Hz and who uses 60 Hz) | https://en.wikipedia.org/wiki/Utility_frequency
  - Arduino Uno Rev3 documentation (16 MHz ceramic resonator) | https://docs.arduino.cc/hardware/uno-rev3/
  - Audio frequency (the range of human hearing) | https://en.wikipedia.org/wiki/Audio_frequency
  - Root mean square (RMS of common waveforms) | https://en.wikipedia.org/wiki/Root_mean_square
  - Square wave (waveform) (Fourier series of an ideal square wave) | https://en.wikipedia.org/wiki/Square_wave_(waveform)
  - Tektronix, XYZs of Oscilloscopes primer (03W-8605-8) | https://download.tek.com/document/XYZs-of-Oscilloscopes_Primer_03W-8605-8.pdf
  - Keysight, Optimizing oscilloscope measurement accuracy on high-performance systems with active probes (application note 5988-5021EN) | https://prc.keysight.com/Content/PDF_Files/5988-5021EN.pdf
---

## Why this matters

Most voltages in electronics do not stay still. Power from the wall swings back and forth, and a chip's clock flips on and off millions of times a second. Before capacitors, filters or an oscilloscope make sense, you need a few words for a changing voltage: how big, how fast and what shape.

## What you will be able to do

- Tell DC from AC, and read a wave's amplitude, period and frequency.
- Turn a period into a frequency and back with f = 1 ÷ T.
- Describe a wave by its shape, phase, duty cycle, average and RMS.

## DC stays put, AC swings

**DC** (direct current) holds one voltage, so current always flows the same way. **AC** (alternating current) swings above and below zero, pushing current forwards, then backwards. Its **amplitude**, or **peak**, is how far it swings from zero.

```figure
id: dc-ac-amplitude
kind: interactive
what: Two graphs of voltage against time from 0 to 40 ms. On the left a DC voltage is a flat line (3 V to start) whose level can be dragged; on the right an AC sine wave repeating every 20 ms, whose peak (4 V to start) can be dragged to change the amplitude, with the amplitude bracketed from zero. A diamond on each time axis moves a shared time cursor; under each graph a resistor with an arrow shows which way that voltage pushes current at that moment, always forwards for positive DC, forwards then backwards for AC.
teaches: DC keeps one level and one direction of current; AC changes sign, so current reverses; the amplitude is the swing from zero.
```

<details class="more"><summary>More detail: peak to peak, and waves that ride on DC</summary>

**Peak to peak** is the distance from the lowest point to the highest: twice the peak for a wave centred on zero. A 4 V peak sine is 8 V peak to peak.

A battery gives DC. The mains socket gives AC that is "nearly sinusoidal" (Mains electricity), the smooth shape of the sine lesson below.

A wave does not have to be centred on zero. The 0 to 5 V square wave later in this chapter sits on a DC level: it never goes negative, so current never reverses. Signals inside a chip are mostly like that.

</details>

## Period and frequency

The **period** T is the time one cycle takes. The **frequency** f is how many cycles fit in one second: f = 1 ÷ T, counted in **hertz** (Hz). Predict first: one cycle lasts 0.25 s, so how many hertz? Then drag.

```figure
id: period-frequency
kind: interactive
what: A sine wave drawn over exactly one unit of time (1 s, 1 ms or 1 µs, chosen with a switch). The end of the first cycle is dragged to set the period T, from 0.05 to 1 units (0.25 to start); the full cycles that fit are shaded and numbered, and a line at the top reads f = 1 ÷ T in Hz, kHz or MHz.
teaches: Frequency is the number of cycles in one second, which is the same number as 1 ÷ period; milliseconds give kilohertz and microseconds give megahertz.
```

Two shortcuts: 1 ÷ milliseconds = kilohertz, and 1 ÷ microseconds = megahertz.

<details class="more"><summary>More detail: the unit, and the shortcuts worked through</summary>

The hertz is the SI unit of frequency: one hertz is one per second, written s⁻¹ (BIPM SI Brochure).

- 1 ÷ 20 ms = 0.05 kHz = **50 Hz**.
- 1 ÷ 4 ms = 0.25 kHz = **250 Hz**.
- 1 ÷ 4 µs = 0.25 MHz = **250 kHz**.

It works the other way too: T = 1 ÷ f. And 1 ÷ hertz gives seconds, 1 ÷ kHz gives ms, 1 ÷ MHz gives µs.

</details>

## Frequencies you will meet

Mains power is **50 Hz or 60 Hz**, depending on the country. People hear sound from about **20 Hz to 20 kHz**. An Arduino Uno, a small computer board, keeps time with a 16 MHz **clock**: a signal that ticks 16 million times a second.

```figure
id: frequency-ladder
kind: interactive
what: A vertical log scale from 1 Hz to 100 MHz, each step ten times the one below, with the matching period beside every step (1 s down to 10 ns). Marked on it: 1 Hz, mains at 50 Hz or 60 Hz, a blue bar for hearing from 20 Hz to 20 kHz, 1 MHz, and the Arduino Uno's 16 MHz clock. An orange pointer is dragged up and down the scale and snaps onto the examples; read-outs give the frequency, the period and the number of cycles each second.
teaches: Real frequencies span millions of times, and as the frequency goes up the period goes down by the same factor.
```

<details class="more"><summary>More detail: who uses which mains frequency, and one clock tick</summary>

Europe and most of Asia use 50 Hz; North America uses 60 Hz. Japan uses both: 50 Hz in the east, including Tokyo, and 60 Hz in the west (Utility frequency). Much of the world uses 230 V at 50 Hz, and North America mostly 120 V at 60 Hz (Mains electricity).

The top of the hearing range drops with age (Audio frequency).

One tick of a 16 MHz clock: 1 ÷ 16 = 0.0625, and 1 ÷ MHz gives µs, so 0.0625 µs = **62.5 ns** (nanoseconds). The Uno's 16 MHz comes from a ceramic resonator on the board (Arduino documentation).

</details>

## The sine wave, and phase

A **sine wave** is the smooth shape traced by the height of a point turning steadily round a circle. One turn is one period. **Phase** is a shift in time, counted in degrees: a whole cycle is 360°, so a wave a quarter of a cycle late is 90° behind.

```figure
id: sine-circle-phase
kind: interactive
what: A circle beside a graph of one 20 ms cycle (a 50 Hz wave). A black dot is dragged round the circle; its height is drawn as an orange bar and carried across by a dashed line to the same moment on the black sine wave. A second, blue sine wave can be dragged sideways by its peak; a bracket shows how far it lags in milliseconds and degrees (5 ms = 90° to start), and a blue dot on the circle trails the black one by the same angle.
teaches: A sine wave is circular motion seen from the side, one turn per period, and phase is the time shift between two waves expressed as a fraction of 360°.
```

<details class="more"><summary>More detail: degrees from milliseconds, and the symbols you will meet</summary>

Shift in degrees = shift ÷ period × 360. At 50 Hz the period is 20 ms, so 5 ms ÷ 20 ms × 360° = **90°**, and 10 ms is **180°**: the second wave is upside down.

Later chapters write phase with the Greek letter φ (phi), and often measure angles in **radians**, where a whole turn is 2π instead of 360°. π (pi, about 3.14) is the distance round a circle divided by the distance across it.

Mains power is close to a sine wave: its voltage is "nearly sinusoidal" (Mains electricity).

</details>

## Square waves and duty cycle

A **square wave** jumps between two levels, such as 0 V and 5 V. Its **duty cycle** is the share of each period it spends high. Its **average** (mean) is the duty cycle times the high voltage. Predict the average at 50 %, then drag.

```figure
id: duty-cycle
kind: interactive
what: A 0 to 5 V square wave with a 1 ms period (1 kHz), drawn over 3 ms, with each high part shaded. Its falling edge is dragged to set the duty cycle from 5 % to 95 % (25 % to start); brackets mark the high time and the period. A dashed blue line shows the average, duty × 5 V (1.25 V at 25 %), and a multimeter set to DC beside the graph shows the same number.
teaches: Duty cycle is the high time divided by the period, and the average of a 0 to V square wave is the duty cycle times V, which is what a meter set to DC reads.
```

<details class="more"><summary>More detail: square, pulse, and PWM</summary>

Strictly, a **square wave** has a 50 % duty cycle; a **pulse train** can have any. Chips use square waves as clocks.

High 1 ms in every 4 ms is 1 ÷ 4 = 25 %, so a 0 to 5 V wave averages 0.25 × 5 V = 1.25 V. A multimeter on DC reads this average.

Changing the duty cycle to set an average is called **pulse-width modulation** (PWM). Later chapters use it to set brightness and speed.

</details>

## Average and RMS

Mains spends as long below zero as above, so it averages 0 V, yet it heats a kettle. **RMS** (root mean square) is the steady voltage that would heat a resistor just as much. For a sine, RMS = peak ÷ √2 ≈ 0.707 × peak. (√2 ≈ 1.414 is the number that times itself makes 2.)

```figure
id: waveform-gallery
kind: interactive
what: Five small scope screens on a common time axis of two 4 µs periods: a sine (1.5 V peak, with peak, peak to peak and an RMS line at 1.06 V; its peak can be dragged), a 0 to 3.3 V square wave with its 10 % to 90 % rise time bracketed, a 0 to 3.3 V pulse train whose falling edge can be dragged to change the duty cycle (25 % to start, with mean 0.825 V and RMS 1.65 V as dashed lines), a triangle (RMS = peak / √3) and a noisy DC level.
teaches: What period, peak to peak, mean, RMS, duty cycle and rise time mean on a real waveform, and that mean and RMS separate as the duty cycle shrinks.
```

Mains voltages are quoted as RMS. So 230 V mains peaks at 230 × 1.414 = 325 V.

<details class="more"><summary>More detail: what root mean square means, and every measurement</summary>

**RMS** is three steps, read backwards: **square** every value, take the **mean** of the squares, then the square **root**. Squaring makes negative values positive, which is why AC gets a real number. It is the DC voltage that dissipates the same average power in a resistor.

- **Sine:** RMS = peak / √2, so a 1.5 V peak gives 1.5 / 1.414 = 1.06 V, and 120 V mains peaks at 120 × 1.414 = 170 V.
- **Square wave symmetric about zero:** RMS = peak.
- **Triangle:** RMS = peak / √3.
- **0 to V pulse train:** mean = duty × V and RMS = V × √duty. At 3.3 V and 25 %: mean 0.825 V, RMS 1.65 V.

A **periodic** signal repeats the same pattern; a **single-shot** signal happens once. **Noise** is random wobble with no repeating pattern, present on every real signal. The gallery's period is 4 µs, so its frequency is 1 ÷ 4 µs = 250 kHz.

</details>

## A sharp edge is many sine waves

Add sine waves at 3, 5, 7 … times a square wave's frequency, called **harmonics**, and the sum gets squarer. For a square swinging from −1 V to +1 V, harmonic n has a peak of 4 ÷ (n × π) volts, where π (pi) ≈ 3.14. Only odd ones are needed. Sharper edges need more of them.

```figure
id: square-wave-harmonics
kind: interactive
what: A scope screen showing a 1 MHz square wave being built from sine waves, beside a bar chart of the 1st, 3rd, 5th, 7th and 9th harmonic amplitudes (1.27, 0.42, 0.25, 0.18, 0.14 for the ideal square wave). The bar tops are dragged to set how much of each harmonic is added; the sum is drawn over the ideal square wave with its rise time and error read out. Buttons give the 1st only, 1st and 3rd, all five, and slow the target edge to 100 ns, which shows the high harmonics are barely needed.
teaches: A square wave is a sum of odd sine harmonics, and steeper edges need more of the high-frequency ones.
```

An edge's **rise time** is how long it takes to climb from 10 % to 90 % of the way up. Edge speed, not the repeat rate, decides how high the frequencies go.

<details class="more"><summary>More detail: the series, and the edge-speed rule</summary>

An ideal square wave of amplitude 1 and frequency f is (4/π) × [sin(2πft) + sin(2π·3ft)/3 + sin(2π·5ft)/5 + …]: only odd harmonics, each 1/n of the first one's 4/π = 1.27. So 4 ÷ (3π) = 0.42, 4 ÷ (5π) = 0.25, 4 ÷ (7π) = 0.18 and 4 ÷ (9π) = 0.14. A 1 MHz square wave sent through a circuit that only passes frequencies below about 2 MHz keeps only its first harmonic and comes out as a sine.

Keysight's application note puts it directly: for digital signals "the spectral content is determined primarily by edge speeds, not the signal's repetition rate". It gives F = 0.5 / rise time as a conservative estimate, so a 2 ns edge has significant content up to about 250 MHz, even if it repeats at 1 kHz.

The 10 % to 90 % convention for rise time is the one the Tektronix primer uses; it ignores the rounded corners.

</details>

## Common mistakes

- **Reading 230 V as the peak.** Mains voltages are RMS; the peak is 1.414 times higher.
- **Mixing up period and frequency.** A long period means a low frequency: f = 1 ÷ T.
- **Using the average to judge heating.** AC averages 0 V and still heats things; use RMS.
- **Dropping the prefix.** 1 ÷ 16 MHz is 62.5 ns, not 62.5 seconds.
- **Watching only the repeat rate.** Sharp edges carry harmonics far above it.

## Check yourself

<details><summary>1. A wave repeats every 20 ms. What is its frequency, and where would you meet it?</summary>

f = 1 ÷ 20 ms = 0.05 kHz = 50 Hz. That is mains power in Europe, India and most of Asia.
</details>

<details><summary>2. An Arduino Uno's clock runs at 16 MHz. How long does one tick last?</summary>

T = 1 ÷ 16 MHz. 1 ÷ 16 = 0.0625, and 1 ÷ MHz gives µs, so one tick is 0.0625 µs = 62.5 ns.
</details>

<details><summary>3. A 0 to 5 V square wave is high for 1 ms in every 4 ms. What are its frequency, duty cycle and average?</summary>

The period is 4 ms, so f = 1 ÷ 4 ms = 0.25 kHz = 250 Hz. Duty cycle = 1 ÷ 4 = 25 %. Average = 0.25 × 5 V = 1.25 V, which a meter set to DC would show.
</details>

<details><summary>4. North American mains is 120 V. What is its peak, its peak to peak, and its average over a whole cycle?</summary>

Mains voltages are RMS, so the peak is 120 × 1.414 ≈ 170 V. Peak to peak is twice that, about 340 V. The average over a whole cycle is 0 V, because it spends as long below zero as above. That is why RMS, not the average, tells you how much it heats.
</details>

<details><summary>5. Two 50 Hz sine waves: the second reaches its peak 5 ms after the first. What is the phase shift? What if it were 10 ms?</summary>

The period is 1 ÷ 50 Hz = 20 ms. 5 ms is a quarter of 20 ms, and a quarter of 360° is 90°. 10 ms is half a cycle, 180°: the second wave is the first one upside down.
</details>

<details><summary>6. A 1 MHz square wave swings from −1 V to +1 V. At which frequencies are its first three harmonics, how tall is the second of them, and what comes out of a circuit that only passes frequencies below 2 MHz?</summary>

Only odd harmonics: 1 MHz, 3 MHz and 5 MHz (there is nothing at 2 MHz or 4 MHz). The 3 MHz one has a peak of 4 ÷ (3 × 3.14) ≈ 0.42 V. Below 2 MHz only the 1 MHz sine gets through, so a sine wave comes out, with no sharp edges at all.
</details>

## Go deeper

**Play with the numbers.** In the harmonics drawing, slow the edge to 100 ns and see how little of the 7th and 9th harmonics it still needs.

**Read next.** The articles on RMS and on square waves (under Sources) show where √2 and 4 ÷ (nπ) come from.

**Next chapter:** capacitors and RC timing, where a voltage changes over time for a reason you can calculate. Later, the oscilloscope chapter shows how to see all of these waves on a real screen.
