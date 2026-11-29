---
title: "Sensors and the analog world: ADCs and DACs"
summary: How sensors turn the physical world into voltages, how an ADC turns a voltage into a number (and what limits it), how a DAC goes back, and how quantisation here relates to quantising a neural network.
level: intermediate
minutes: 25
format: lessons
prerequisites: [microcontrollers-arduino, op-amps-analog-basics]
needs:
  - the voltage divider | series-parallel-dividers
  - an op-amp's gain | op-amps-analog-basics
  - binary numbers and bits | programming-from-zero
  - frequency and period | waves-and-frequency
  - the RC time constant | capacitors-rc-timing
  - a low-pass filter | capacitors-inductors-rc
  - PWM, a fast on-off signal | microcontrollers-arduino
reviewed: 2026-11-29
sources:
  - ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (Microchip, 2020), section 24 and Table 29-15 | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Vishay NTCLE100E3 NTC thermistor datasheet, document 29049, revision 07-May-2025 | https://www.vishay.com/docs/29049/ntcle100.pdf
  - Texas Instruments TMP117 digital temperature sensor datasheet | https://www.ti.com/lit/ds/symlink/tmp117.pdf
  - Texas Instruments application note SBAA274A, A Basic Guide to Thermocouple Measurements (2023) | https://www.ti.com/lit/an/sbaa274/sbaa274.pdf
  - W. Kester, Analog Devices tutorial MT-001, SNR = 6.02N + 1.76 dB (mirror copy) | https://docslib.org/doc/5074058/mt-001-tutorial
  - Jacob et al., Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference (2017) | https://arxiv.org/abs/1712.05877
  - Successive-approximation ADC | https://en.wikipedia.org/wiki/Successive-approximation_ADC
  - Resistor ladder (R-2R DAC) | https://en.wikipedia.org/wiki/Resistor_ladder
  - Effective number of bits | https://en.wikipedia.org/wiki/Effective_number_of_bits
  - Arduino reference, analogRead | https://raw.githubusercontent.com/arduino/reference-en/master/Language/Functions/Analog%20IO/analogRead.adoc
  - Arduino reference, analogReference | https://raw.githubusercontent.com/arduino/reference-en/master/Language/Functions/Analog%20IO/analogReference.adoc
---

## Why this matters

Every number a computer knows about the physical world arrives through an **analog-to-digital converter (ADC)**. How good that number is gets decided by the analog parts in front of it. And an ADC is a quantiser: the same operation as squeezing a neural network's weights (the numbers an AI model has learned) into 8-bit integers.

## What you will be able to do

- Turn a sensor's output into a voltage that fills an ADC's input range.
- Work out an ADC's step size, its rounding error and the sample rate a signal needs.
- Avoid the classic traps: aliasing, a high source resistance, and resolution mistaken for accuracy.

## A sensor turns heat into a voltage

A **thermistor**'s resistance falls as it warms. In a divider that becomes a voltage, the ADC makes the voltage a code, and software turns the code back into a temperature.

```figure
id: thermistor-divider-schematic
kind: interactive
what: Left, a schematic: +5 V, a fixed 10 kΩ resistor, the node Vout wired to an ADC box labelled A0 that shows the code, then a 10 kΩ NTC thermistor (live resistance) to ground, with a draggable thermometer beside it (0 to 100 °C). Under the ADC box, the source resistance it sees (10 kΩ in parallel with the thermistor). Right, a plot of the divider voltage (0 to 5 V, with the code 0 to 1023 on the right axis) against temperature, with the Vishay table points as hollow dots and a draggable dot on the curve. Below, a chain of read-outs: temperature, resistance, voltage, code, the temperature software works out with the beta equation, and how many kelvin one code is worth (0.09 K at 25 °C, where the code is 512).
teaches: How a resistive sensor becomes a voltage and then a code, that the curve is not a straight line, and that the reading resolves a tenth of a kelvin while the conversion back to temperature can be wrong by most of a kelvin.
```

<details class="more"><summary>More detail: sensor types, the thermistor numbers, and a worked thermometer</summary>

A **transducer** turns one quantity into another; a sensor is one with an electrical output. Most sensors give one of three kinds of output:

| Output | Examples | What you do |
|---|---|---|
| A resistance that changes | Thermistor, light-dependent resistor, potentiometer | Put it in a voltage divider and measure the output |
| A small voltage | Thermocouple | Amplify (and compensate), or use a converter built for it |
| A digital word | Digital temperature ICs | Read it over a bus, with no ADC on your side |

A **potentiometer** is a divider whose ratio you set by hand. Powered from the ADC's own reference, its code is 1024 × x whatever the supply is: the measurement is **ratiometric**. A **light-dependent resistor** spans a very wide range and varies a lot between parts, so it suits rough light-or-dark decisions.

**The thermistor.** The Vishay NTCLE100E3 datasheet (May 2025) gives the 10 kΩ part a tolerance at 25 °C of ±2, ±3 or ±5 % and tabulates its resistance:

| Temperature | Resistance | Divider output | Code |
|---|---|---|---|
| 0 °C | 32 554 Ω | 3.825 V | 783 |
| 25 °C | 10 000 Ω | 2.500 V | 512 |
| 50 °C | 3605 Ω | 1.325 V | 271 |
| 85 °C | 1070 Ω | 0.483 V | 99 |
| 100 °C | 677.3 Ω | 0.317 V | 65 |

At 25 °C the resistance changes by −4.38 % per kelvin. The common approximation is the **beta equation**, R(T) = R<sub>0</sub> × exp[B × (1/T − 1/T<sub>0</sub>)] with T in kelvin and B<sub>25/85</sub> = 3977 K. It is exact at 25 °C and 85 °C (1070.3 Ω), but gives 33 900 Ω at 0 °C (4 % high) and 3563 Ω at 50 °C (1.2 % low). The datasheet also gives a longer Steinhart-Hart-type equation that agrees with its table to 0.005 °C from 25 °C to 125 °C.

**Self-heating.** At 25 °C the thermistor dissipates (2.5 V)² / 10 kΩ = 0.625 mW. The datasheet's dissipation factor is about 7 to 8.5 mW/K, so the error is under 0.1 K. A smaller series resistor makes it worse.

**Digital sensors** convert inside the part. The TI TMP117 returns a 16-bit word over an I²C-compatible bus, at 7.8125 m°C per LSB (1/128 °C), with an accuracy of ±0.1 °C maximum from −20 °C to 50 °C (±0.3 °C from −55 °C to 150 °C). A raw 3200 is 3200 × 0.0078125 = 25.0 °C. It reports far finer steps than it can promise to be right about.

**Worked thermometer.** The code is 1024 × R / (10 000 + R), so R = 10 000 × code / (1024 − code), and the reference voltage drops out. A reading of 600 gives R = 10 000 × 600 / 424 = 14 151 Ω. The beta equation turned round, 1/T = 1/298.15 + ln(R / 10 000) / 3977, gives 1/T = 0.0033540 + 0.0000873 = 0.0034413, so T = 290.58 K = 17.4 °C. The table brackets this between 15 °C (15 698 Ω) and 20 °C (12 488 Ω), and interpolation agrees.

**Resolution against accuracy.** Near 25 °C the divider moves 5 V × 10 000 × 438 Ω/K / (20 000 Ω)² = 54.75 mV per kelvin, so one 4.883 mV step is 0.089 K. A 5 % thermistor alone can be 5 / 4.38 = 1.1 K off at 25 °C, before the fixed resistor's tolerance and the ADC's own error. Calibrating one point at the temperature you care about removes the biggest term.

```cpp
const float R_FIXED = 10000.0;     // fixed divider resistor, ohms
const float R0      = 10000.0;     // thermistor resistance at 25 C, ohms
const float T0      = 298.15;      // 25 C in kelvin
const float BETA    = 3977.0;      // B25/85 from the thermistor datasheet, kelvin

void setup() {
  Serial.begin(9600);
}

void loop() {
  int code = analogRead(A0);                         // 0..1023
  if (code > 0 && code < 1023) {                     // skip the rails
    float r = R_FIXED * code / (1024.0 - code);      // thermistor resistance
    float tK = 1.0 / (1.0 / T0 + log(r / R0) / BETA);
    Serial.println(tK - 273.15);                     // degrees C
  }
  delay(500);
}
```

</details>

## Scale the signal to fill the ADC

One Uno ADC step is 4.883 mV, but a thermocouple gives about 40 µV per kelvin (a kelvin step is the same size as 1 °C). Amplify until the sensor's full range just fills 0 to 5 V: too little gain wastes codes, too much clips.

```figure
id: sensor-scale-to-adc-range
kind: interactive
what: Left, a type K thermocouple (two different wires joined at a hot end, cold end at 0 °C, 0 to 54.9 mV) feeding an amplifier marked with its gain, then an ADC box with a 0 to 5 V bar that fills. A notched knob under the amplifier sets the gain (1, 2, 5, 10, 20, 50, 91, 200, 500, 1000). Right, a plot of ADC code (0 to 1023) against thermocouple output (0 to 54.9 mV, 0 °C to 1370 °C): at gain 1 a staircase of 12 big steps, at gain 91 a fine ramp to 1023, and above that a ramp that hits 1023 early and stays there, drawn in red.
teaches: A sensor's output must be scaled into the ADC's input range: unamplified it uses a handful of codes (about 124 K each), a gain of 91 fills the range, and more gain clips the top of it.
```

<details class="more"><summary>More detail: thermocouples, and choosing the reference voltage</summary>

A **thermocouple** is two wires of different metals joined at one end; a temperature difference along them makes a small voltage (the Seebeck effect). TI's note SBAA274A gives type K as 39.48 µV/°C at 0 °C, and −6.458 mV to 54.886 mV over −270 °C to 1370 °C. One Uno step is 4.883 mV / 0.03948 mV/K ≈ 124 K at that slope, so a thermocouple needs a gain of about a hundred or more (5 V / 54.886 mV = 91 for the full range, more for a narrower one), or a converter built for it.

The voltage depends on the difference between the hot end and the **cold junction**, where the wires meet your circuit. **Cold-junction compensation** measures that point's temperature, converts it to the thermocouple voltage it would give, adds it to the measured voltage, and only then converts the sum to a temperature. Because the curve is not straight, you cannot just add temperatures.

**The reference sets the range.** The ADC measures relative to V<sub>REF</sub>: code = V<sub>IN</sub> × 1024 / V<sub>REF</sub>. On the Uno the default is the 5 V supply; `analogReference(INTERNAL)` selects 1.1 V, which gives 1.1 / 1024 = 1.074 mV steps, but the datasheet allows 1.0 V to 1.2 V, so its value is only known to about ±9 %. A USB rail that is really 4.8 V makes every voltage computed with 5/1024 read 4 % high. Ratiometric sensors such as the thermistor divider cancel this. If you feed a voltage into AREF, call `analogReference(EXTERNAL)` first, or the internal reference and your source are shorted together.

</details>

## A voltage becomes one of 1024 steps

An N-bit ADC has 2<sup>N</sup> codes, and one step, the **LSB**, is V<sub>REF</sub> / 2<sup>N</sup>, where V<sub>REF</sub> is the reference voltage that sets the top of the range: 5 V / 1024 = 4.883 mV on the Uno. Every input inside a step gives the same code, so the rounding error is up to ±½ LSB.

```figure
id: adc-transfer-staircase
kind: interactive
what: Two stacked plots for an ideal ADC with VREF = 5 V and a choice of 2, 3 or 4 bits (3 bits by default, 0.625 V steps). Top, the staircase of output code against input voltage, with the straight ideal line and a draggable input dot; the current step is shaded and the code shown as bits. Bottom, the quantisation error as a sawtooth between −0.5 and +0.5 LSB (or 0 and −1 LSB when a code is taken to stand for the bottom of its step). An inset gives the Uno's 10-bit LSB, 5 V / 1024 = 4.883 mV.
teaches: What the quantisation staircase is, why the error is bounded by half an LSB, and that LSB = VREF / 2^N.
```

<details class="more"><summary>More detail: resolution is not accuracy, and the link to quantised neural networks</summary>

Codes run from 0 to 1023; code 1023 is "the reference minus one LSB", 5 × 1023 / 1024 = 4.995 V. The ±0.5 LSB quantisation error is ±2.44 mV here, and treated as random its rms value is LSB / √12 = 1.41 mV. A 3-bit ADC at 5 V has 8 codes of 0.625 V: 2.0 V falls in code 3 (1.875 V to 2.5 V).

**Accuracy.** Table 29-15 of the ATmega328P datasheet gives typical values (at V<sub>REF</sub> = 4 V, 200 kHz ADC clock, LSB = 3.91 mV):

| Parameter | Typical | In volts |
|---|---|---|
| Integral non-linearity (INL) | 0.5 LSB | 2 mV |
| Differential non-linearity (DNL) | 0.25 LSB | 1 mV |
| Gain error | 2 LSB | 7.8 mV |
| Offset error | 2 LSB | 7.8 mV |
| Absolute accuracy | 2 LSB | 7.8 mV |

At a 1 MHz clock the absolute accuracy is 4.5 LSB. These are typical, not guaranteed. **Offset** shifts the whole staircase, **gain error** tilts it, **INL** is how far the steps sit from a straight line, and **DNL** is how far each step's width is from 1 LSB.

**Noise** makes repeated readings scatter. Averaging N readings cuts random noise by √N: 4 readings give about one extra bit, 16 give two, but only if the noise is random and about 1 LSB. It does nothing for offset, gain or INL. For an ideal N-bit converter and a full-scale sine, SNR = 6.02N + 1.76 dB (Kester), 61.96 dB for 10 bits; **ENOB** = (SINAD − 1.76) / 6.02 turns a measured SINAD back into effective bits.

**Neural networks.** Jacob et al. (2017) write integer quantisation as r = S (q − Z). The ADC is the same form with S = V<sub>REF</sub> / 1024 and Z = 0. What carries over: step = range / levels, error up to half a step, 6 dB per extra bit, and a range that clips if too small and wastes bits if too large. What does not: weights are not sampled in time, so aliasing does not apply; weight tensors have outliers, so the uniform-error model fails; errors propagate through layers; and network scales can be tuned or retrained, which a fixed converter cannot do.

</details>

## The ADC finds the code by binary search

The ADC holds the input still, then decides one bit at a time from the top: is the input above this trial voltage? Ten comparisons give ten bits.

```figure
id: sar-step-through
kind: animation
what: A step-through of the 10-bit successive-approximation conversion of 2.93 V with VREF = 5 V. Two vertical voltage axes (full scale and a zoom on the range still in play) show the held input as a draggable orange level and the trial DAC voltage for the current bit; a row of ten bit boxes fills from MSB to LSB, and a table lists each trial code, trial voltage and keep-or-clear decision, ending at code 600.
teaches: That SAR conversion is a binary search: ten comparisons, each halving the remaining range.
```

<details class="more"><summary>More detail: the ten comparisons, and how long they take</summary>

A **successive-approximation register (SAR)** ADC has a sample-and-hold, a comparator and an internal DAC. For 2.93 V the expected code is 2.93 × 1024 / 5 = 600.06:

| Bit | Trial code | Trial voltage | Result |
|---|---|---|---|
| 9 | 512 | 2.500 V | below input, keep |
| 8 | 768 | 3.750 V | above, clear |
| 7 | 640 | 3.125 V | above, clear |
| 6 | 576 | 2.8125 V | below, keep |
| 5 | 608 | 2.969 V | above, clear |
| 4 | 592 | 2.891 V | below, keep |
| 3 | 600 | 2.930 V | at or below, keep |
| 2 | 604 | 2.949 V | above, clear |
| 1 | 602 | 2.939 V | above, clear |
| 0 | 601 | 2.935 V | above, clear |

The result is 1001011000 = 600. One comparator and one DAC used N times make SAR small and low-power; flash and delta-sigma converters trade differently.

**Speed on the Uno.** The ADC needs a 50 to 200 kHz clock for full resolution, and a conversion takes 13 ADC clocks (25 for the first). The Arduino core divides 16 MHz by 128 to 125 kHz, so one conversion takes 104 µs: at most 9615 samples per second ("about 10,000" in the Arduino reference). The datasheet's top figure is 15 kSPS.

</details>

## Sample more than twice as fast as the signal

At 9615 samples per second the Uno follows tones only below 4808 Hz, the **Nyquist frequency**. A faster tone turns into a false slow one at its distance from the nearest multiple of the sample rate: 10 kHz shows up at 10 000 − 9615 = 385 Hz. Filter it out before the ADC.

```figure
id: aliasing-waveform
kind: interactive
what: An oscilloscope-style plot over about 4 ms of a 10 kHz sine (blue) sampled at 9615 Hz (dots); a red curve through the dots traces a 385 Hz sine. The orange sample dot is dragged to change the sample rate. Below, a frequency axis from 0 to 30 kHz shows the sample rate, the Nyquist frequency at half of it, the shaded region above Nyquist, the signal line and the alias line. Buttons load a 10 kHz tone, a 6 kHz tone, or sampling at 25 kHz.
teaches: That sampling below twice the signal frequency produces a false lower-frequency signal, and where the alias lands.
```

<details class="more"><summary>More detail: where the alias lands, and sizing the filter</summary>

A tone at f appears at its distance from the nearest multiple of the sample rate f<sub>s</sub>. A 10 kHz tone sampled at 9615 Hz appears at |10 000 − 9615| = 385 Hz; a 6 kHz tone at |6000 − 9615| = 3615 Hz. Once sampled, no software can tell it from a real signal. The datasheet says the same: remove components above Nyquist with a low-pass filter before the ADC.

An RC low-pass of 4.7 kΩ and 100 nF has f<sub>c</sub> = 1 / (2π × 4700 × 100 nF) = 339 Hz. At 10 kHz its gain is 1 / √(1 + (10 000 / 339)²) = 0.034, −29 dB. Pushing a full-scale interferer below 1 LSB needs 20 log<sub>10</sub>(1024) = 60 dB, so one pole is not enough for a large interferer. Filter order, cutoff and sample rate are chosen together.

</details>

## The source must charge the ADC in time

Each conversion connects a 14 pF capacitor to the pin, and the source has about 12 µs to charge it. Keep the source under 10 kΩ, or buffer it.

```figure
id: adc-source-impedance-settling
kind: interactive
what: Left, a schematic: a 5 V sensor behind a source resistor (draggable knob, 1 kΩ to 1 MΩ, E12 values) to pin A0, an optional 100 nF capacitor at the pin that is clicked in or out, and inside a dashed chip outline a switch and the 14 pF sample-and-hold capacitor. Right, two plots over 0 to 15 µs: the capacitor's voltage charging from 0 V towards 5 V, and the error left in LSB on a log scale (0.01 to 1024) with a dashed half-LSB line. A marker at 12 µs, where the sample is taken, shows the error: effectively zero at 10 kΩ, 0.19 LSB at 100 kΩ, 435 LSB (42 %) at 1 MΩ, and 0.14 LSB with the 100 nF capacitor.
teaches: Why an ADC needs a low source resistance, how the RC time constant with the sampling capacitor sets the error, and that a buffer or a capacitor at the pin fixes it.
```

<details class="more"><summary>More detail: the input model, the numbers, and the fixes</summary>

The datasheet models the input as a series resistance ("1..100 kΩ") into a 14 pF sample-and-hold capacitor, and says the ADC "is optimized for analog signals with an output impedance of approximately 10 kΩ or less". The sample is taken 1.5 ADC clocks after the start, 12 µs at 125 kHz. Ignoring the internal resistance (so this is optimistic), τ = R × 14 pF:

| Source | τ | 12 µs in τ | Unsettled |
|---|---|---|---|
| 10 kΩ | 0.14 µs | 86 | effectively zero |
| 100 kΩ | 1.4 µs | 8.6 | 0.019 % (0.19 LSB of a full-scale step) |
| 1 MΩ | 14 µs | 0.86 | 42 % |

**Fixes.** A voltage follower (from the op-amp chapter) gives a low source resistance. Or a capacitor at the pin supplies the charge: with 100 nF the worst step is 14 pF / (100 nF + 14 pF) × 5 V = 0.7 mV, 0.14 LSB, for a signal that changes slowly; it also filters. The thermistor divider's source resistance is 10 kΩ in parallel with the thermistor, 0.6 kΩ to 7.7 kΩ over 0 to 100 °C, inside the guideline.

For low noise the datasheet recommends feeding AVCC from VCC through an LC filter (10 µH and 100 nF in its figure), short analog tracks over an analog ground plane, and no switching of digital outputs on ADC pins during a conversion.

</details>

## A DAC turns a number back into a voltage

A DAC outputs V<sub>REF</sub> × code / 2<sup>N</sup>. The Uno has none, but a PWM pin and an RC filter make a slow one, with a ripple that shrinks as the PWM frequency rises.

```figure
id: pwm-rc-dac-waveform
kind: interactive
what: Three stacked oscilloscope traces for R = 10 kΩ and C = 1 µF. Top, the 5 V PWM pin (490 Hz by default, 31.4 kHz selectable) with a draggable falling edge that sets the duty cycle and its average marked. Middle, the filter output rising from switch-on over 60 ms with τ = 10 ms and the 1 % settling time (46 ms) marked. Bottom, the settled ripple magnified, 255 mV peak to peak at 490 Hz and 50 % duty, about 4 mV at 31.4 kHz.
teaches: How a PWM and RC filter turn a duty cycle into a voltage, why ripple falls with PWM frequency, and that settling takes several time constants.
```

<details class="more"><summary>More detail: the R-2R ladder, and the PWM numbers</summary>

**R-2R ladder.** Only two resistor values, R and 2R. Each bit switches its 2R leg between V<sub>REF</sub> and ground, and the ladder halves each bit's weight toward the output, so the unloaded output is V<sub>REF</sub> × code / 2<sup>N</sup>: code 1010 on a 4-bit, 5 V ladder gives 5 × 10 / 16 = 3.125 V. The output resistance is R whatever the code, so buffer it. To keep the step at the major carry (0111… to 1000…) within one LSB, the MSB leg must be right to about 2 / 2<sup>N</sup>: 0.78 % for 8 bits, 0.2 % for 10. That is why 1 % resistors are not safe for an 8-bit ladder, and DAC chips use matched on-chip resistors.

**PWM.** `analogWrite` has 8-bit duty steps of 1/255, so 5 / 255 = 19.6 mV. For an RC much longer than the PWM period, the peak-to-peak ripple is about V<sub>CC</sub> × D × (1 − D) / (f R C), largest at 50 % duty. With 10 kΩ and 1 µF (RC = 10 ms):

| PWM frequency | Source | Ripple at 50 % |
|---|---|---|
| 490.2 Hz | Default, pin 9 (timer 1) | 5 / (4 × 490.2 × 0.01) = 255 mV |
| 976.6 Hz | Default, pins 5 and 6 (timer 0) | 128 mV |
| 31 373 Hz | Pin 9, timer 1 prescaler 1: 16 MHz / 510 | 4.0 mV |

Settling to 1 % takes ln(100) = 4.6 τ = 46 ms. The filter's output resistance is 10 kΩ, so a 10 kΩ load halves it; add a follower. Change timer 1, not timer 0, which Arduino uses for `millis()`:

```cpp
void setup() {
  pinMode(9, OUTPUT);
  TCCR1B = (TCCR1B & 0b11111000) | 0b001;   // clock select = clk/1, PWM about 31.4 kHz
}

void loop() {
  analogWrite(9, 128);                      // about 2.5 V after the RC filter
}
```

</details>

## Common mistakes

- **Resolution taken as accuracy.** 1024 codes, but a few LSB of error, and the sensor is usually worse.
- **Trusting the 5 V supply as a reference.** It may be 4.8 V. Power the sensor from the same reference so the error cancels, or use a known reference.
- **Dividing by 1023.** The formula is V<sub>IN</sub> × 1024 / V<sub>REF</sub>.
- **A high-impedance source.** Above about 10 kΩ, buffer it or add a capacitor.
- **No filter before the ADC.** Aliases cannot be removed afterwards.
- **Adding temperatures for a thermocouple.** To correct for the end at your circuit, add voltages, not temperatures.
- **Averaging to fix everything.** It only reduces random noise.
- **Treating `analogWrite` as a DAC.** It is PWM until you filter it.

## Check yourself

<details><summary>1. An Uno uses the internal 1.1 V reference to measure a sensor that outputs 0 to 1 V. What is one LSB, what code does 0.50 V give, and why does the datasheet's 1.0 V to 1.2 V reference spread matter?</summary>

LSB = 1.1 V / 1024 = 1.074 mV. Code for 0.50 V = 0.50 × 1024 / 1.1 = 465.45, so 465. The reference may be anywhere from 1.0 V to 1.2 V, so the actual LSB could be 0.977 mV to 1.172 mV, a ±9 % spread in every conversion from code to volts: calibrate the reference on the actual chip. Also, a 1 V sensor uses only 1.0 / 1.1 = 91 % of the codes.
</details>

<details><summary>2. You sample a vibration sensor at 9615 samples per second. A pump couples in an 8 kHz tone. At what frequency does it appear in your data, and what would you do about it?</summary>

It aliases to |8000 − 9615| = 1615 Hz, below the 4808 Hz Nyquist frequency, so it looks like a real signal. Fix it before the ADC: an analog low-pass filter well below 4808 Hz that attenuates 8 kHz enough (60 dB if it is full-scale), screening against the pickup, or a higher sample rate followed by digital filtering.
</details>

<details><summary>3. A 1 MΩ potentiometer (a resistor with a sliding tap, the wiper) is wired directly to A0, and the readings change when you switch from another analog channel. With the wiper in the middle the ADC sees a 250 kΩ source. Why do the readings change, and what are two fixes?</summary>

The wiper in the middle gives 500 kΩ in parallel with 500 kΩ, 250 kΩ, far above the 10 kΩ guideline, so the 14 pF capacitor cannot charge in the 12 µs it gets. In numbers, in the simple model τ = 250 kΩ × 14 pF = 3.5 µs, and after about 12 µs e<sup>−12/3.5</sup> = 3.2 % of a step is still unsettled: about 33 LSB on a full-scale step, so the reading depends on what the capacitor held from the previous channel. Fixes: a 10 kΩ potentiometer, a 100 nF capacitor from the wiper to ground, or a voltage follower.
</details>

<details><summary>Challenge (uses More detail): 4. A type K thermocouple reads 2.00 mV at the connector, and a thermistor shows the connector is at 25 °C. Why can you not just convert 2.00 mV to a temperature and add 25 °C?</summary>

The voltage reflects the difference between the hot junction and the connector, and the voltage-temperature curve is not straight. Convert 25 °C to the voltage the thermocouple would give relative to 0 °C (about 25 × 39.5 µV ≈ 1 mV near 25 °C), add it to the 2.00 mV, and convert the sum with the NIST table or polynomial.
</details>

<details><summary>Challenge (uses More detail): 5. A PWM DAC uses R = 4.7 kΩ and C = 2.2 µF with a 490.2 Hz PWM at 50 % duty and a 5 V swing. Estimate the peak-to-peak ripple and the time to settle to within 1 %.</summary>

RC = 4700 × 2.2 µF = 10.34 ms, much longer than the 2.04 ms period, so ripple ≈ 5 / (4 × 490.2 × 0.01034) = 0.247 V peak to peak. Settling to 1 % takes 4.6 τ = 47.6 ms. A 247 mV ripple (about 13 PWM steps) is too large for anything precise: raise the PWM frequency or add a second filter stage.
</details>

<details><summary>Challenge (uses More detail): 6. A colleague says quantising a weight tensor to 8 bits "adds 6 dB of signal-to-noise for every bit, just like an ADC". When is that right, and when is it misleading?</summary>

It is right for the rounding error of a uniform quantiser whose range is well used: each extra bit halves the step and cuts the noise power by 4 (6.02 dB). It misleads when the tensor has outliers, which force a large scale so that most values use few levels, and because a network's accuracy loss depends on how errors propagate through later layers, which is not an SNR question.
</details>

## Go deeper

**Build it.** An Uno, a 10 kΩ NTC thermistor and a 10 kΩ resistor make the thermometer above. Check it against a good thermometer in room air and ice water, fit a one-point calibration, then print raw codes for a minute and look at the scatter in LSB.

**Read the real documents.** Section 24 and Table 29-15 of the ATmega328P datasheet, TI's thermocouple note SBAA274A, and Walt Kester's MT-001 on quantisation noise (all in the sources).

**Next chapter:** how digital sensors like the TMP117 deliver their numbers over I²C.
