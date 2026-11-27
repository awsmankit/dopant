---
title: "Sensors and the analog world: ADCs and DACs"
summary: How sensors turn the physical world into voltages, how an ADC turns a voltage into a number (and what limits it), how a DAC goes back, and how quantisation here relates to quantising a neural network.
level: intermediate
minutes: 55
prerequisites: [microcontrollers-arduino, op-amps-analog-basics]
reviewed: 2026-11-27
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

Every number a computer knows about the physical world arrives through an analog-to-digital converter (ADC). Temperature, pressure, light, a microphone, a battery voltage: the sensor produces a voltage or a resistance, and a converter turns it into an integer. How good that integer is depends on decisions made in analog circuitry before the ADC, and a software engineer who treats `analogRead()` as a perfect function will misread their own data.

The link to AI hardware is more direct than it looks. A converter is a *quantiser*: it maps a continuous range onto 2<sup>N</sup> evenly spaced levels and throws away the rest. Quantising a neural network's weights and activations to 8-bit integers is the same operation, with a scale and an offset that you will meet again in the numerics chapter. The error analysis (step size, rounding error, the six-decibels-per-bit rule) transfers, and so do the limits of that analogy, which this chapter marks. Converters also appear inside AI systems: high-speed links, on-die temperature sensors that drive thermal throttling, and proposed analog compute arrays all sit at an analog-digital boundary, and the later chapter on analog and mixed-signal blocks builds on what you learn here.

## What you will be able to do

- Turn a thermistor, light sensor, potentiometer or thermocouple signal into a voltage a microcontroller can read, and say what each one needs in front of the ADC.
- Compute the LSB size, full-scale code and quantisation error of an ADC for a given reference voltage.
- Explain successive-approximation conversion and step through one by hand.
- Decide a sample rate, spot aliasing, and size an anti-alias filter and a source impedance.
- Separate resolution from accuracy, and say why the last bits of a 10-bit reading are noise.
- Build a DAC from a resistor ladder or from PWM plus an RC filter, and predict its ripple and settling time.
- Read an ADC specification table and a sensor's transfer-function table.

## Core ideas

### Sensors are transducers

A **transducer** converts one kind of energy or quantity into another. A sensor is a transducer whose output is electrical. Most sensors give one of three kinds of output, and each needs different circuitry before the ADC:

| Output | Examples | What you do |
|---|---|---|
| A resistance that changes | Thermistor, light-dependent resistor, potentiometer | Put it in a voltage divider and measure the divider's output |
| A small voltage | Thermocouple | Amplify (and compensate), or use a converter built for it |
| A digital word | Digital temperature ICs | Read it over a bus, with no ADC on your side |

**Resistive sensors in a divider.** You already know that two resistors in series across a supply give an output of V × R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>). Replace one resistor with a sensor and the divider output becomes a voltage that depends on the quantity being measured. The divider's own resistance is the source impedance that the ADC sees, which matters later in this chapter.

A **potentiometer** is the simplest case: a resistor with a sliding contact, which is a divider whose ratio you set with your hand. If you power it from the same supply that the ADC uses as its reference, the reading depends only on the position, because the supply voltage cancels. Such a measurement is **ratiometric**: the code is 1024 × (V<sub>supply</sub> × x) / V<sub>REF</sub> and V<sub>REF</sub> equals V<sub>supply</sub>, so the code is 1024 × x whatever the supply is.

A **light-dependent resistor** (LDR, or photoresistor) has a resistance that falls as light on it increases. The resistance spans a very wide range between dark and bright and differs a lot from part to part, so a design needs calibration against the actual part's datasheet, and it is best for rough "is it light or dark" decisions.

**Thermistors** are resistors whose resistance depends strongly on temperature. An NTC (negative temperature coefficient) thermistor's resistance falls as it warms. The Vishay NTCLE100E3 datasheet (revision of May 2025) gives a 10 kΩ part with a tolerance on its resistance at 25 °C (R<sub>25</sub>) of ±2, ±3 or ±5 % depending on the grade, and a tabulated resistance at each temperature. Some values from that table, for the 10 kΩ part:

| Temperature | Resistance |
|---|---|
| 0 °C | 32 554 Ω |
| 25 °C | 10 000 Ω |
| 50 °C | 3605 Ω |
| 85 °C | 1070 Ω |
| 100 °C | 677.3 Ω |

The resistance drops by a factor of about 48 across that 100 °C. The datasheet's last column gives the slope: at 25 °C the resistance changes by −4.38 % per kelvin. The relationship is exponential, not linear, which is why datasheets give tables and equations. The common one-parameter approximation is the **beta equation**: R(T) = R<sub>0</sub> × exp[B × (1/T − 1/T<sub>0</sub>)], with temperatures in kelvin. The datasheet defines B<sub>25/85</sub> = 3977 K for this part, meaning the equation is fitted to be exact at 25 °C and 85 °C. Check it: at 85 °C (358.15 K) the equation gives 10 000 × exp[3977 × (1/358.15 − 1/298.15)] = 1070.3 Ω, matching the table. Away from those two points it drifts: at 0 °C it gives 33 900 Ω against the table's 32 554 Ω (4 % off), and at 50 °C it gives 3563 Ω against 3605 Ω (1.2 % off). The datasheet itself gives a longer polynomial form of the Steinhart-Hart type with fitted constants, and states that its two forms (resistance from temperature, and temperature from resistance) agree to within 0.005 °C from 25 °C to 125 °C. For a hobby-grade reading the beta equation is usually adequate near 25 °C. For anything better, use the datasheet table or the longer equation.

A thermistor passes current, and the current heats it a little, which changes the thing you are measuring. In the divider below at 25 °C the thermistor dissipates (2.5 V)² / 10 kΩ = 0.625 mW. The datasheet lists a dissipation factor (the power for one kelvin of self-heating) of the order of 7 to 8.5 mW/K, so the error is under 0.1 K here. It gets worse with a smaller series resistor.

**Thermocouples.** A thermocouple is two wires of different metals joined at one end. A temperature difference between the joined end and the other end produces a small voltage, the Seebeck effect. The TI application note SBAA274A tabulates the type K (chromel and alumel) sensitivity as 39.48 µV/°C at 0 °C, with an output of −6.458 mV to 54.886 mV over −270 °C to 1370 °C. That is tens of microvolts per kelvin. One LSB of the Uno's ADC at 5 V is 4.88 mV, which corresponds to 4.88 mV / 0.03948 mV/K ≈ 124 K per count at the coefficient above (the sensitivity varies with temperature, so this is an estimate). A thermocouple therefore needs an amplifier with gain in the hundreds, or a converter designed for it. There is a second problem: the voltage depends on the temperature *difference* between the hot junction and the point where the wires meet your circuit, the cold junction. **Cold-junction compensation** means measuring the temperature of that connection (with a thermistor, diode or RTD), converting it to the voltage the thermocouple would give for that temperature, adding it, and only then converting the sum to a temperature. The note stresses that because the response is non-linear you cannot simply add the two temperatures.

**Digital sensors** do the conversion inside the part. The TI TMP117 temperature sensor, for example, returns a 16-bit two's-complement temperature word over an I²C-compatible interface. The datasheet states a resolution of 7.8125 m°C per LSB (which is 1/128 °C) and an accuracy of ±0.1 °C maximum from −20 °C to 50 °C, widening to ±0.3 °C maximum at the extremes of −55 °C to 150 °C. So a raw reading of 3200 means 3200 × 0.0078125 = 25.0 °C, and 10 880 (0x2A80) means 85.0 °C. Notice the difference between 7.8125 m°C resolution and ±0.1 °C accuracy: the sensor reports differences far smaller than it can claim to be right about. That distinction is the main subject of the next section.

```figure
id: thermistor-divider-schematic
kind: schematic
what: A 5 V supply at the top, a fixed 10 kΩ resistor, then a Vishay-style 10 kΩ NTC thermistor to ground, with the junction wired to Arduino pin A0 and labelled Vout. A table beside it lists Vout and ADC code at 0 °C (3.83 V, code 783), 25 °C (2.50 V, code 512), 50 °C (1.32 V, code 271), 85 °C (0.48 V, code 99). A dashed box shows the Thevenin source resistance of 10 kΩ in parallel with the thermistor.
teaches: How a resistive sensor becomes a voltage with a divider, what the output and ADC codes are across the temperature range, and that the divider output has a source resistance the ADC must tolerate.
```

### From voltage to number: what an ADC does

An **analog-to-digital converter** produces an integer that represents a voltage. The ATmega328P's ADC is a 10-bit converter, so its output is a **code** from 0 to 2<sup>10</sup> − 1 = 1023. Three ideas fix what the code means.

1. **Reference voltage.** The ADC measures the input *relative to* a reference V<sub>REF</sub>. The datasheet formula is code = V<sub>IN</sub> × 1024 / V<sub>REF</sub>: code 0 is ground, and code 1023 is "the selected reference voltage minus one LSB". On the Uno the default reference is AVCC, the chip's analog supply, which is about 5 V (as the Arduino reference says, DEFAULT is the 5 V supply on 5 V boards). `analogReference(INTERNAL)` selects an on-chip reference of 1.1 V instead; the datasheet gives the internal reference as 1.0 V min, 1.1 V typical, 1.2 V max, so its absolute value is only known to about ±9 %.
2. **LSB.** The step between adjacent codes, one **least significant bit**, is V<sub>REF</sub> / 2<sup>N</sup>. For 5 V and 10 bits: 5 / 1024 = 4.883 mV. For the 1.1 V reference: 1.1 / 1024 = 1.074 mV. Full-scale input is one LSB less than V<sub>REF</sub> (5 × 1023 / 1024 = 4.995 V).
3. **Quantisation error.** Every input in a one-LSB-wide range gives the same code, so the converter cannot say where within that range the input was. The datasheet states this error is always ±0.5 LSB for the ideal converter, which is ±2.44 mV here. Treated as random and uniform over the step, its rms value is LSB / √12 = 1.41 mV here.

A 3-bit converter makes the idea visible. With V<sub>REF</sub> = 5 V, there are 8 codes and one LSB is 5 / 8 = 0.625 V. An input of 2.0 V falls in the range for code 3 (1.875 V to 2.5 V). The staircase of codes against input voltage, and the sawtooth error under it, are the same for 10 bits with finer steps.

```figure
id: adc-transfer-staircase
kind: plot
what: Two stacked plots for an ideal 3-bit ADC with VREF = 5 V. Top, input voltage 0 to 5 V on the x axis and output code 0 to 7 on the y axis, showing a staircase with steps 0.625 V wide, plus the straight line of the ideal analog value. Bottom, the quantisation error (code value minus input, in LSB) as a sawtooth between -0.5 and +0.5 LSB. One step is labelled "1 LSB = 5 V / 8 = 0.625 V". An inset notes that for the Uno's 10-bit ADC the LSB is 4.883 mV.
teaches: What the quantisation staircase is, why error is bounded by half an LSB, and how LSB is VREF divided by 2^N.
```

**How the ADC finds the code: successive approximation.** The ATmega328P ADC is a **successive-approximation register** (SAR) design, which works like a binary search. Three parts do the work: a sample-and-hold circuit that captures the input and holds it steady for the whole conversion, a comparator, and an internal DAC. The logic proposes a code, the DAC converts it back to a voltage, and the comparator says whether that voltage is above or below the held input. The most significant bit is decided first. Each decision halves the remaining range, so an N-bit conversion takes N comparisons.

Take an input of 2.93 V with a 5 V reference. The expected code is 2.93 × 1024 / 5 = 600.06, so 600. Each row below is one comparison:

| Bit | Trial code | Trial voltage | Result |
|---|---|---|---|
| 9 | 512 (1000000000) | 2.500 V | below input, keep 1 |
| 8 | 768 (1100000000) | 3.750 V | above, clear |
| 7 | 640 (1010000000) | 3.125 V | above, clear |
| 6 | 576 (1001000000) | 2.8125 V | below, keep |
| 5 | 608 (1001100000) | 2.969 V | above, clear |
| 4 | 592 (1001010000) | 2.891 V | below, keep |
| 3 | 600 (1001011000) | 2.930 V | at or below, keep |
| 2 | 604 | 2.949 V | above, clear |
| 1 | 602 | 2.939 V | above, clear |
| 0 | 601 | 2.935 V | above, clear |

The result is 1001011000 in binary, which is 600. (This is a model of the algorithm. A real converter has its own offset and an ideal transition point of 0.5 LSB, as the datasheet's accuracy definitions say.) The key property for chip design is that SAR conversion needs one comparator and one DAC, run N times, so it is small and low power, at the cost of conversion time of N or more clock cycles. Other architectures such as flash and delta-sigma trade differently; the mixed-signal chapter returns to them.

```figure
id: sar-step-through
kind: interactive
what: A step-through of the 10-bit successive-approximation conversion for Vin = 2.93 V and VREF = 5 V. A slider sets Vin; a "step" button advances one bit. The display shows the 10 result bits being decided from MSB to LSB, the trial DAC voltage as a horizontal line on a vertical voltage axis against Vin, the comparator output, and the final code.
teaches: That SAR conversion is a binary search: ten comparisons, each halving the remaining range.
```

**Conversion time and rate on the Uno.** The ADC needs a clock between 50 kHz and 200 kHz for full 10-bit resolution, and a normal conversion takes 13 ADC clock cycles (the first conversion after enabling takes 25). The Arduino core sets the prescaler to 128, giving 16 MHz / 128 = 125 kHz. One conversion takes 13 / 125 kHz = 104 µs, so at most 1 / 104 µs = 9615 samples per second. The Arduino reference rounds this to "about 100 microseconds" and "about 10,000 times a second". The datasheet's top figure is 15 kSPS at full resolution (200 kHz / 13 = 15.4 kS/s).

### Sampling, Nyquist and aliasing

An ADC samples a signal at discrete moments, the **sampling rate** f<sub>s</sub>. The **Nyquist theorem** says that a signal containing no frequencies above f<sub>s</sub> / 2 can be reconstructed exactly from its samples. At 9615 samples per second, the Nyquist frequency is 4808 Hz.

A signal that *does* contain energy above f<sub>s</sub> / 2 is not just lost. It **aliases**: it appears in the samples as a false signal at a lower frequency. A tone at frequency f appears at the distance from f to the nearest multiple of f<sub>s</sub>. A 10 kHz interference tone sampled at 9615 Hz appears at |10 000 − 9615| = 385 Hz, and a 6 kHz tone appears at |6000 − 9615| = 3615 Hz, inside your band and indistinguishable from a real signal. Once the samples exist, no software can tell. The only fix is to remove the high frequencies *before* sampling, with an **anti-alias filter**, an analog low-pass filter. The datasheet says this directly: signal components above the Nyquist frequency should not be present, and the user is advised to remove them with a low-pass filter before the ADC.

The simplest filter is the RC low-pass from the capacitors chapter, with cutoff f<sub>c</sub> = 1 / (2πRC). A 4.7 kΩ resistor and 100 nF capacitor give f<sub>c</sub> = 1 / (2π × 4700 × 100 × 10<sup>−9</sup>) = 339 Hz. At 10 kHz the single-pole filter's gain is 1 / √(1 + (10 000 / 339)²) = 0.034, that is −29 dB. Is that enough? A full-scale interferer needs to be attenuated below 1 LSB, i.e. by 1/1024, or 20 log<sub>10</sub>(1024) = 60 dB, so one pole is not enough for a large interferer, but it is plenty for a small one. Filter order, cutoff and sample rate are chosen together. The capacitor has a second job: the converter's sampling capacitor (14 pF in the datasheet's input model) is connected to the pin at the start of each conversion and pulls a little charge from the source. A 100 nF capacitor is 7000 times larger, so a worst-case step of 14 pF / (100 nF + 14 pF) × 5 V = 0.7 mV, about 0.14 LSB, is all it can take from it.

```figure
id: aliasing-waveform
kind: waveform
what: Time axis 0 to 4 ms. A 10 kHz sine (blue) is sampled by an ADC at 9615 Hz (sample instants marked as dots, 104 microseconds apart). The dots, joined by a smooth red curve, trace a sine of 385 Hz. A second panel shows the frequency axis from 0 to 10 kHz with the true 10 kHz line, the Nyquist frequency at 4808 Hz marked, and the alias line at 385 Hz.
teaches: That sampling below twice the signal frequency produces a false lower-frequency signal, and where the alias lands.
```

### Source impedance, the input model and the reference

The datasheet models the analog input as a pin with a series resistance (the figure shows "1..100 kΩ") feeding a sample-and-hold capacitor of 14 pF. During sampling, the source must charge that capacitor through its own resistance and the series resistance. The datasheet's advice is explicit: the ADC "is optimized for analog signals with an output impedance of approximately 10 kΩ or less", with a negligible sampling time in that case, and higher-impedance sources should be used only with slowly varying signals.

Here is why. Suppose the capacitor must charge within about 1.5 ADC clock cycles (12 µs at 125 kHz; the datasheet puts the sampling instant 1.5 cycles after the conversion starts). The time constant is τ = R<sub>source</sub> × 14 pF, ignoring the internal resistance, so this estimate is optimistic:

| Source resistance | τ | 12 µs expressed in τ | Fraction of the step still unsettled |
|---|---|---|---|
| 10 kΩ | 0.14 µs | 86 | effectively zero |
| 100 kΩ | 1.4 µs | 8.6 | 0.019 % (0.19 LSB of a full-scale step) |
| 1 MΩ | 14 µs | 0.86 | 42 % |

A 1 MΩ source cannot settle at all. Even 100 kΩ leaves a fraction of an LSB error in this simplified model, and the datasheet's more cautious 10 kΩ allows for effects the model leaves out. The remedies, from the op-amp chapter: put a **voltage follower** (buffer) between the sensor and the ADC, which presents a low output impedance, or add a capacitor at the pin as described above (which also filters). The 10 kΩ thermistor divider has a source resistance of 10 kΩ in parallel with the thermistor, which is between about 0.6 kΩ and 7.7 kΩ across 0 to 100 °C and within the guideline.

The reference matters as much as the input. With the default reference the ADC reads a ratio to the Uno's 5 V rail, and a USB-powered 5 V rail is not a precision reference. If you convert a code to volts by multiplying by 5/1024, a rail that is really 4.8 V makes every voltage read 4 % high. Ratiometric sensors avoid the problem: in the thermistor divider the code is 1024 × R<sub>NTC</sub> / (R<sub>fixed</sub> + R<sub>NTC</sub>), the reference does not appear, and the supply error cancels. When the measurement is of an absolute voltage, use a stable reference: the internal 1.1 V reference (known only to ±9 %, so calibrate it) or an external one. The Arduino reference warns that if you apply an external voltage to the AREF pin you must first call `analogReference(EXTERNAL)`, otherwise the internal reference and your source are shorted together, possibly damaging the chip. The datasheet's recommended noise practice is to feed AVCC from VCC through an LC network (the figure shows 10 µH with 100 nF), keep analog tracks short and over an analog ground plane, away from fast digital tracks, and not to switch digital outputs on the ADC pins during a conversion.

### Resolution is not accuracy: noise, errors and effective bits

A 10-bit converter has 1024 *codes*. It does not follow that every code is meaningful. The datasheet's Table 29-15 lists, at the test condition of V<sub>REF</sub> = 4 V, V<sub>CC</sub> = 4 V and an ADC clock of 200 kHz, typical figures of:

| Parameter | Typical value | In volts at 4 V reference (LSB = 3.91 mV) |
|---|---|---|
| Integral non-linearity (INL) | 0.5 LSB | 2 mV |
| Differential non-linearity (DNL) | 0.25 LSB | 1 mV |
| Gain error | 2 LSB | 7.8 mV |
| Offset error | 2 LSB | 7.8 mV |
| Absolute accuracy (all errors combined) | 2 LSB | 7.8 mV |

At a 1 MHz ADC clock the typical absolute accuracy is 4.5 LSB. These are "typical" values, not guaranteed limits, and the test condition is not the Uno's own 5 V, but they say the right thing about the size of the effect: the absolute error is a few LSB, so the bottom one or two bits of an Uno reading are not reliable *as an absolute measurement*. Definitions: **offset** is the shift of the whole transfer function, **gain error** is the error in its slope, **INL** is how far the actual transition points sit from a straight line, and **DNL** is how far each code's width differs from exactly 1 LSB. A DNL below −1 LSB would mean a missing code.

**Noise** is separate. Noise from the supply, from digital switching and from the sensor makes repeated readings of a constant input scatter by an LSB or more. Averaging helps with random noise. Averaging N independent readings reduces the noise by √N, so 4 readings halve it (one extra bit of effective resolution, if noise is what limits you) and 16 readings quarter it (two extra bits). The tutorial by Walt Kester at Analog Devices states the general form as a process gain of 10 log<sub>10</sub>(f<sub>s</sub> / 2BW) dB, that is 3 dB (half a bit) per doubling of the sample rate for a fixed bandwidth. The trick has conditions. The noise must be roughly random and about 1 LSB in size; a perfectly quiet input gives the same code every time and averaging gains nothing. And it fixes only random noise: it does not fix offset, gain error or INL, which stay.

To summarise a converter's real performance, datasheets use **SNR** (signal to noise ratio), **SINAD** (signal to noise and distortion) and **ENOB** (effective number of bits). For an ideal N-bit converter with a full-scale sine wave input, Kester gives SNR = 6.02N + 1.76 dB, which is 61.96 dB for 10 bits. ENOB inverts the formula: ENOB = (SINAD − 1.76) / 6.02. If a particular converter measured 54 dB SINAD (a made-up figure for illustration), ENOB = (54 − 1.76) / 6.02 = 8.68 bits, however many bits it nominally has. The formula assumes a full-scale sine, so for other signals the numbers shift. The ATmega328P datasheet does not give an ENOB. It gives the error terms in the table above.

### Digital-to-analog conversion

A **digital-to-analog converter** (DAC) does the reverse: a code in, a voltage out, with V<sub>out</sub> = V<sub>REF</sub> × code / 2<sup>N</sup>. The ATmega328P has no DAC, which is why this section shows two ways to make one.

**R-2R ladder.** A ladder uses just two resistor values, R and 2R. Each bit switches its leg between V<sub>REF</sub> (bit = 1) and ground (bit = 0). The structure halves each bit's contribution at every node toward the output, so the bits end up weighted 1/2, 1/4, 1/8 and so on, and with no load the output is V<sub>REF</sub> × code / 2<sup>N</sup>. I checked this by solving the 4-bit network for all 16 codes; for code 1010 (10) and a 5 V reference the output is 5 × 10 / 16 = 3.125 V. The output resistance is R whatever the code, so the output needs a high-impedance load or a buffer. The catch is resistor matching. A mismatch in the MSB leg changes the size of the step at the major carry (0111…1 to 1000…0). To keep that step within one LSB, the MSB's contribution (half of full scale) must be right to within V<sub>REF</sub> / 2<sup>N</sup>, that is a relative error of 2 / 2<sup>N</sup>, which is 0.78 % for 8 bits and 0.2 % for 10 bits. This is a first-order estimate, but it explains why 1 % resistors are not a safe basis for an 8-bit ladder and why DAC chips use matched on-chip resistors.

```figure
id: r2r-ladder-schematic
kind: schematic
what: A 4-bit R-2R ladder. Horizontal rungs of R (10 kΩ) connect four nodes in series from the LSB end to the output node (MSB end). From each node a 2R (20 kΩ) resistor goes to a switch labelled b0 (LSB) to b3 (MSB) that selects 0 V or Vref = 5 V. At the LSB end an extra 2R resistor goes to ground. The output node is labelled Vout. A table lists the code 1010 giving 3.125 V and code 1000 giving 2.5 V.
teaches: How a ladder with only two resistor values weights bits in powers of two, and that the output is Vref x code / 16.
```

**PWM plus a low-pass filter.** A PWM signal's average voltage is V<sub>CC</sub> × duty, and an RC filter extracts the average. The PWM output of the Uno is only 8 bits (the duty cycle steps are 1/255, so the voltage steps are 5 / 255 = 19.6 mV), and the filter leaves a ripple at the PWM frequency. For a duty cycle D, an RC time constant much longer than the PWM period T = 1/f, a first-order estimate of the peak-to-peak ripple is V<sub>CC</sub> × D × (1 − D) / (f × R × C), which is V<sub>CC</sub> / (4 f R C) at D = 0.5. This is an approximation derived from the capacitor's charge and discharge currents, and it is largest at 50 % duty. Take R = 10 kΩ and C = 1 µF, so RC = 10 ms:

| PWM frequency | Source | Ripple at D = 0.5 |
|---|---|---|
| 490.2 Hz | Default, pin 9 (timer 1, phase-correct) | 5 / (4 × 490.2 × 0.01) = 255 mV |
| 976.6 Hz | Default, pins 5 and 6 (timer 0) | 128 mV |
| 31 373 Hz | Pin 9 with timer 1 prescaler set to 1: 16 MHz / (1 × 510) | 4.0 mV |

The first two ripples are 13 and 6.5 PWM steps (of 19.6 mV) in size, so those outputs are useless as a precise DAC. Raising the PWM frequency by a factor of 64 shrinks the ripple to 4.0 mV, below one LSB of the ADC. The price is time: an RC filter settles to within 1 % of the final value after ln(100) = 4.6 time constants, which is 46 ms here, so this DAC is slow. A filter also cannot drive a load: its output resistance is 10 kΩ, so a 10 kΩ load halves the voltage. Put a voltage follower after it. Timer 1 is the one to change because Arduino uses timer 0 for `millis()`.

```figure
id: pwm-rc-dac-waveform
kind: waveform
what: Three aligned traces over 4 ms. Top, a 5 V PWM square wave at 31.4 kHz and 50 % duty (drawn schematically, many cycles). Middle, the RC-filtered output for R = 10 kΩ and C = 1 µF, rising exponentially to 2.5 V with a time constant of 10 ms (plotted over a longer 60 ms axis in an inset), with the 4 mV peak-to-peak ripple magnified in a second inset. Bottom, the same filter driven at 490 Hz, with a visible 255 mV peak-to-peak ripple.
teaches: How a PWM and RC filter turn a duty cycle into a voltage, why ripple falls with PWM frequency, and that settling takes several time constants.
```

### Quantisation in ADCs and in neural networks

Converting an analog voltage to an N-bit code and converting a weight in a neural network to an 8-bit integer are both quantisation, and the mathematics overlaps. Jacob et al. (2017) define integer-only neural-network quantisation by r = S (q − Z): a real number r equals a scale S times the quantised integer q minus a zero-point Z. The ADC has the same form, with S = V<sub>REF</sub> / 1024 volts per code and Z = 0 (ground is code 0). A neural-network quantiser chooses S and Z to fit the range of values it needs to represent, just as choosing a smaller V<sub>REF</sub> gives finer steps at a smaller range.

What transfers directly:

- The step size is range divided by number of levels. Halve the step by adding one bit.
- Rounding to the nearest level gives an error of at most half a step, and for a signal that is busy compared with the step the error is roughly uniform with rms step / √12.
- Each extra bit lowers the quantisation noise power by a factor of 4, that is 6.02 dB. Kester's 6.02N + 1.76 dB is this rule for a full-scale sine wave.
- Range matters as much as resolution. Too small a range clips large values (in an ADC, the code saturates at 0 or 1023); too large a range wastes bits on values that never occur.

What does not transfer:

- An ADC samples a *signal that changes over time*, so sampling and aliasing apply. A network's weights are a fixed set of numbers: there is no sampling-rate problem for them, though activations have their own dynamic-range issues.
- The uniform-noise model fails for weights. A tensor has a particular distribution and a few values that are far larger than the rest (outliers), and the tolerable error is set by how much accuracy the *model* loses, not by an SNR.
- Errors in a network propagate and combine through matrix multiplications, accumulations and non-linear layers. An ADC reading is the end of the line.
- Network quantisation can be tuned after the fact: you can pick scales per tensor or per channel and retrain with the quantisation in the loop, which has no counterpart in a fixed converter.

Use the analogy for step size, range and the 6 dB rule, and be wary of it beyond that. The numerics chapter treats network quantisation in its own right.

## Worked example: a thermistor thermometer on the Uno

The task: measure room temperature with the 10 kΩ NTC thermistor above, a 10 kΩ fixed resistor and A0.

**Circuit.** 5 V to the fixed 10 kΩ resistor, then the thermistor to ground, with the junction to A0. At 25 °C the thermistor is 10 kΩ, so the junction is at 2.5 V and the ADC code is 512. At 0 °C: 5 × 32 554 / (10 000 + 32 554) = 3.825 V, code 783. At 50 °C: 1.325 V, code 271. At 85 °C: 0.483 V, code 99. The source resistance is the divider's Thévenin resistance, at most 10 kΩ, within the datasheet guideline.

**Code to resistance.** The code is 1024 × R / (10 000 + R), where R is the thermistor resistance. Solve for R: R = 10 000 × code / (1024 − code). The reference voltage has dropped out. For a reading of 600:

R = 10 000 × 600 / (1024 − 600) = 14 151 Ω.

**Resistance to temperature.** The beta equation rearranged: 1/T = 1/298.15 + ln(R / 10 000) / 3977. With R = 14 151: ln(1.4151) = 0.3471, so 1/T = 0.0033540 + 0.0000873 = 0.0034413 and T = 290.58 K = 17.4 °C. The datasheet's table brackets this between 15 °C (15 698 Ω) and 20 °C (12 488 Ω), and linear interpolation gives 17.4 °C, consistent with the beta estimate.

**Resolution.** Near 25 °C the divider output changes by about 5 V × 10 000 × (−0.0438 × 10 000) / (20 000)² = −54.75 mV per kelvin (from the divider slope of 1.25 × 10<sup>−4</sup> V/Ω and the thermistor slope of −438 Ω/K). One ADC step is 4.883 mV, so one count is 4.883 / 54.75 = 0.089 K. The reading *resolves* about 0.09 K.

**Accuracy.** That is far finer than the measurement can justify. A 5 % thermistor has a resistance error of up to 5 %, which at −4.38 %/K means up to about 5 / 4.38 = 1.1 K at 25 °C, before counting the divider's fixed resistor tolerance (a 1 % resistor adds more) and the ADC's few LSB of error (a few LSB at 0.09 K each is a few tenths of a kelvin). The practical accuracy is about a kelvin unless you calibrate against a reference. Calibrating a single point at the temperature you care about removes the largest term. The lesson is the one in the TMP117 datasheet: resolution is what the converter can distinguish, accuracy is what the whole chain guarantees, and the second is usually larger.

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
  if (code > 0 && code < 1023) {                     // avoid divide-by-zero at the rails
    float r = R_FIXED * code / (1024.0 - code);      // thermistor resistance
    float tK = 1.0 / (1.0 / T0 + log(r / R0) / BETA);
    Serial.println(tK - 273.15);                     // degrees C
  }
  delay(500);
}
```

To reduce noise, read 16 samples, add them as `long`, and shift right by 2. This gives a 12-bit-scaled number (0 to 4092) in which the extra two bits carry information only if the noise was random and about 1 LSB:

```cpp
long sum = 0;
for (int i = 0; i < 16; i++) {
  sum += analogRead(A0);
}
int code12 = sum >> 2;     // 16 samples = 4^2, so 2 extra bits
```

And for the PWM DAC, to move timer 1 to no prescaling (pins 9 and 10), with the output then filtered as above:

```cpp
void setup() {
  pinMode(9, OUTPUT);
  TCCR1B = (TCCR1B & 0b11111000) | 0b001;   // clock select = clk/1, PWM about 31.4 kHz
}

void loop() {
  analogWrite(9, 128);                      // about 2.5 V after the RC filter
}
```

## How to read an ADC specification and a sensor datasheet

**ADC specification.** Read the table in this order, and ask the question after each item.

1. **Resolution and reference range.** Number of bits and the allowed V<sub>REF</sub>. What is the LSB at your reference? (Table 29-15 allows V<sub>REF</sub> from 1.0 V to AVCC.)
2. **Test conditions.** Supply, reference, ADC clock and temperature. The accuracy figures for the ATmega328P are given for a 4 V reference and a 200 kHz clock, and the typical figure at 1 MHz is more than twice as large. If your conditions differ, the number is an estimate.
3. **Min, typ, max.** Which columns are filled in? Here the accuracy rows have only a "typ" value, which is not a guarantee.
4. **Static errors.** Offset, gain, INL, DNL, absolute accuracy, in LSB. Convert them to volts.
5. **Dynamic and speed limits.** Conversion time (13 to 260 µs), clock range (50 to 1000 kHz), input bandwidth (38.5 kHz typical). Check that your signal bandwidth and filter fit.
6. **Input model.** Analog input resistance (100 MΩ in the table) and the driving-source guidance (10 kΩ). The series resistance and sampling capacitor decide what the source must do.
7. **Noise.** SNR, SINAD, ENOB if given. If they are not, plan to measure.

**Sensor transfer function.** Sensors are specified either by a table (the Vishay thermistor's R against T) or a graph, with a slope. Look for the *sensitivity* (change in output per unit input, such as −4.38 %/K or 39.48 µV/°C), the *range*, the *tolerance on the sensor itself* (R<sub>25</sub> ±2 to ±5 %), and the *non-linearity* (exponential for a thermistor, mild for type K). Combine sensitivity with the ADC's LSB to find how many counts correspond to the smallest change you care about.

## Common mistakes

- **Equating resolution with accuracy.** A 10-bit converter has 1024 codes; its absolute accuracy is a few LSB at best, and the sensor is usually worse.
- **Using 5 V as the reference.** If the rail is not exactly 5 V, every computed voltage is off by the same percentage. Use ratiometric sensing or a known reference, and calibrate.
- **Dividing by 1023 instead of 1024.** The datasheet formula is code = V<sub>IN</sub> × 1024 / V<sub>REF</sub>, and full scale is V<sub>REF</sub> minus one LSB.
- **Driving the ADC from a high-impedance source.** More than about 10 kΩ gives errors that depend on the previous channel and on sample timing. Buffer the signal, or add a capacitor and slow down.
- **Ignoring aliasing.** Interference above half the sample rate shows up as a false low-frequency signal that no software can remove. Filter before the ADC.
- **Forgetting cold-junction compensation** on a thermocouple, or adding temperatures instead of converting through voltages.
- **Self-heating** a thermistor by running too much current through it.
- **Applying a voltage to AREF without selecting the external reference** (a possible short between two references).
- **Averaging to fix everything.** It reduces random noise only, and needs noise of about 1 LSB to work. Offset, gain error and non-linearity remain.
- **Treating `analogWrite` as a DAC.** It is a PWM signal and needs a filter, and its speed and ripple follow from the PWM frequency.

## Check yourself

<details><summary>1. An Uno uses the internal 1.1 V reference to measure a sensor that outputs 0 to 1 V. What is one LSB, what code does 0.50 V give, and why does the datasheet's 1.0 V to 1.2 V reference spread matter?</summary>

LSB = 1.1 V / 1024 = 1.074 mV. Code for 0.50 V = 0.50 × 1024 / 1.1 = 465.5, so 465 or 466. The reference is 1.1 V only typically, and may be anywhere from 1.0 V to 1.2 V, so the actual LSB could be 0.977 mV to 1.172 mV, a ±9 % spread in every conversion from code to volts. Unless the sensor is ratiometric to the same reference, you need to calibrate the reference on the actual chip. Also note a 1 V input is below the 1.1 V full range, so the sensor uses only 1.0 / 1.1 = 91 % of the codes and about 9 % are never used.
</details>

<details><summary>2. You sample a vibration sensor at 9615 samples per second. A pump 8 kHz away from the sensor couples in an 8 kHz tone. At what frequency does it appear in your data, and what would you do about it?</summary>

It aliases to |8000 − 9615| = 1615 Hz, which is below the Nyquist frequency of 4808 Hz and so looks like a genuine signal. No software can separate it from a real 1615 Hz component. Fix it before the ADC: an analog low-pass filter with a cutoff well below 4808 Hz that attenuates 8 kHz enough (60 dB if it is full-scale), screening and layout to stop the pickup, or a higher sample rate with digital filtering afterwards (which moves the alias problem further out, to where the filter is easier to build).
</details>

<details><summary>3. A 1 MΩ potentiometer is wired directly to A0, and the readings change when you switch from another analog channel. Explain it with numbers and suggest two fixes.</summary>

With the wiper in the middle, the source resistance is the two halves in parallel: 500 kΩ || 500 kΩ = 250 kΩ, far above the datasheet's 10 kΩ guideline. In the simple model the sampling capacitor gives τ = 250 kΩ × 14 pF = 3.5 µs, and in the roughly 12 µs available e<sup>−12/3.5</sup> = 3.2 % of a step is still unsettled when the sample is taken, which on a full-scale step is about 3.2 % × 1024 = 33 LSB of error, so the reading depends on what the capacitor held from the previous channel. (The real input has extra series resistance, so reality is worse.) Fixes: use a lower-value potentiometer such as 10 kΩ; add a 100 nF capacitor from the wiper to ground, which supplies the sampling charge and also filters noise; or put a voltage follower after the wiper.
</details>

<details><summary>4. A type K thermocouple reads 2.00 mV at the connector, and a thermistor shows the connector is at 25 °C. Why can you not just convert 2.00 mV to a temperature and add 25 °C?</summary>

The voltage reflects the temperature difference between the hot junction and the connector (the cold junction), and the voltage-temperature curve is not a straight line. The correct procedure from TI's note is: convert 25 °C to the thermocouple voltage it would produce relative to 0 °C (about 25 × 39.5 µV = 1 mV for type K near 25 °C), add it to the measured 2.00 mV, and convert the sum to temperature using the NIST table or polynomial. Adding temperatures instead of voltages is wrong because the curve's slope differs across the range.
</details>

<details><summary>5. A PWM DAC uses R = 4.7 kΩ and C = 2.2 µF with a 490.2 Hz PWM at 50 % duty and a 5 V swing. Estimate the peak-to-peak ripple and the time to settle to within 1 %.</summary>

RC = 4700 × 2.2 × 10<sup>−6</sup> = 10.34 ms, which is much longer than the 2.04 ms PWM period, so the ripple estimate applies: 5 / (4 × 490.2 × 0.01034) = 0.247 V peak to peak. Settling to within 1 % of the final value takes ln(100) = 4.6 time constants = 47.6 ms. The ripple (247 mV, about 13 PWM steps) is too large for anything precise, so raise the PWM frequency or add a second filter stage.
</details>

<details><summary>6. You quantise a neural-network weight tensor to 8 bits with scale S and zero-point Z, and a colleague says "that adds 6 dB of signal-to-noise for every bit, just like an ADC". When is that right, and when is it misleading?</summary>

The rule is right for the rounding error of a uniform quantiser: each extra bit halves the step, which cuts the quantisation noise power by 4, or 6.02 dB, provided the values spread across the range so that the error is roughly uniform, and the scale is chosen so that the range is well used. It is misleading when the tensor has outliers: a few large values force a large S, so most values use only a few of the levels and the effective noise is much worse than the formula says. It also misleads in that a network's accuracy loss depends on how errors propagate through later layers and on which weights matter, which is not an SNR question.
</details>

## Go deeper

**Build it.** With an Uno, a 10 kΩ NTC thermistor and a 10 kΩ resistor, build the thermometer above. Measure the reading against a good thermometer at room temperature and in a glass of ice water, then fit a one-point calibration. Print raw codes over a minute with no averaging, and look at the scatter in LSB. Then try the 16-sample average and see what happens to it. As a second experiment, build the PWM plus RC DAC with R = 10 kΩ and C = 1 µF, drive it at the default and at 31.4 kHz, and compare the ripple on an oscilloscope with the numbers above.

**Read the real documents.** Read section 24 of the ATmega328P datasheet from the overview to "ADC Accuracy Definitions", then Table 29-15. Read the "Thermocouple Overview" part of the TI note SBAA274A, and the electrical characteristics and register sections of the TMP117 datasheet. Walt Kester's Analog Devices tutorial MT-001 (listed in the sources) covers quantisation noise and oversampling in a few pages; the Analog Devices data-conversion tutorial series continues from there.

**Where this goes next.** The next chapter shows how digital sensors like the TMP117 deliver their numbers (I²C) and how chips exchange data in general. The mixed-signal chapter in the silicon part covers how SAR, flash and delta-sigma converters, DACs, PLLs and SerDes are built inside chips. In the numerics chapter, scale-and-zero-point quantisation of neural networks returns with the formulas in full.
