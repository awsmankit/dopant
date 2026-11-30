---
title: "Analog and mixed-signal blocks: PLLs, SerDes, ADCs and I/O"
summary: The analog circuits inside a digital AI chip (clock generators, serial links, converters, references, sensors and protected pins), what each one does, why they limit the chip, and why analog design is done by hand.
level: advanced
minutes: 25
format: lessons
prerequisites: [op-amps-analog-basics, sensors-adc-dac, clocks-and-timing, high-speed-signal-integrity]
needs:
  - feedback, and the op-amp | op-amps-analog-basics
  - ADC resolution and sampling | sensors-adc-dac
  - the clock period and timing paths | clocks-and-timing
  - eye diagrams and lossy board traces | high-speed-signal-integrity
  - SerDes lanes and PCIe | interconnect-and-scale-out
  - the diode and its forward voltage | diodes-leds
reviewed: 2026-11-30
sources:
  - Perrott, MIT 6.976 Lecture 15, Integer-N frequency synthesizers (OpenCourseWare, 2003) | https://ocw.mit.edu/courses/6-976-high-speed-communication-circuits-and-systems-spring-2003/d8b8c90ca9877402c1805ee4b0c5aa96_lec15.pdf
  - Perrott, High Speed Communication Circuits Lecture 17, Advanced frequency synthesizers (2004) | https://cppsim.com/CommCircuitLectures/lec17.pdf
  - Perrott, Tutorial on Digital Phase-Locked Loops (CICC 2009) | https://www.cppsim.com/PLL_Lectures/digital_pll_cicc_tutorial_perrott.pdf
  - Tektronix, PAM4 Signaling in High-Speed Serial Technology (application note) | https://download.tek.com/document/PAM4-Signaling-in-High-Speed-Serial-Technology_55W-60273.pdf
  - Zhang, PAM4 Signaling for 56G Serial Link Applications, a tutorial (DesignCon 2016) | https://www.xilinx.com/publications/events/designcon/2016/slides-pam4signalingfor56gserial-zhang-designcon.pdf
  - Das Sharma, PCI Express 6.0 with 64.0 GT/s PAM-4 signaling (IEEE SSCS talk, 2021) | https://ewh.ieee.org/r6/san_diego/sscs/events/slides/2021_08_27_PCIe6.0_IEEE_CAS_iDLP_Debendra.pdf
  - Lundberg, Analog-to-Digital Converter Testing (MIT) | https://www.mit.edu/~klund/A2Dtesting.pdf
  - Allen, CMOS Analog Circuit Design, Lecture 17, Temperature stable references (Georgia Tech) | https://aicdesign.org/wp-content/uploads/2018/08/lecture17-180515.pdf
  - Analog Devices, Active Learning Lab text, Chapter 14, Voltage references | https://wiki.analog.com/university/courses/electronics/text/chapter-14
  - Texas Instruments, SBOA173A, Optimizing remote diode temperature sensor design | https://www.ti.com/lit/an/sboa173a/sboa173a.pdf
  - Perrott, Analysis and Design of Analog Integrated Circuits, Lecture 15, Mismatch and nonlinearity | https://www.cppsim.com/CircuitLectures/Lecture15.pdf
  - Boser, UC Berkeley EE240B, Matching | https://people.eecs.berkeley.edu/~boser/courses/240B/lectures/M13%20Matching.pdf
  - EOS/ESD Association, ESD fundamentals part 5, device sensitivity and testing | https://www.esda.org/esd-overview/esd-fundamentals/part-5-device-sensitivity-and-testing/
  - Xschem, schematic capture for analog design (project page) | https://xschem.sourceforge.io/stefan/index.html
---

## Why this matters

An AI chip is mostly digital logic and memory, yet it needs analog circuits to run: a clock generator, links to memory and other chips, steady reference voltages, thermometers and protected pins. They set its bandwidth and clock limits. You may never design one, but you will budget, place and debug them.

## What you will be able to do

- Name the analog blocks on a digital die, and say where they sit and why.
- Work out a PLL's output frequency, and a link's symbol rate and frequency for NRZ and PAM4.
- Explain why analog circuits are designed by hand and do not shrink like logic.

## Analog blocks line the edge of the die

A block is **analog** when it handles something continuous: a timing, a waveform's shape, a voltage or a temperature. Most have digital control logic around them, so they are called **mixed-signal**. The ones that connect off the chip sit on the die's edge.

```figure
id: analog-die-map
kind: interactive
what: An invented floorplan of an AI accelerator die. Digital compute and SRAM fill the centre; HBM PHYs line the left and right edges facing the memory stacks, SerDes lanes and their PLL the top edge, and the PCIe PHY, a core PLL, a block of bandgap reference, regulators, ADC and eFuses, and I/O cells with ESD protection the bottom edge. Five temperature-sensor dots sit inside the compute. Clicking any block shows its job and why it cannot be plain logic.
teaches: A digital chip is mostly digital area, but every link, clock, reference, sensor and pin is an analog or mixed-signal block, and the off-chip ones crowd the edge.
```

<details class="more"><summary>More detail: every block, and how much of this you need</summary>

A digital circuit is robust because every node is pushed to one of two voltages. A block is analog when the quantity it handles is continuous.

| Block | Job | Why it cannot be plain digital logic |
|---|---|---|
| PLL (phase-locked loop) | Make a fast, clean clock from a slow reference | An oscillator is an analog circuit, and its timing accuracy is a continuous quantity |
| DLL (delay-locked loop) | Delay a clock by a precise, adjustable amount | Delay is a continuous quantity |
| SerDes | Send bits over a lossy wire at gigabits per second per lane | The wire distorts the waveform, so the receiver must recover a clock and undo the distortion |
| Memory and PCIe PHYs | The physical-layer circuits of DRAM, HBM and PCIe interfaces | Same problems as a SerDes, plus calibration of timing and drive strength |
| ADC and DAC | Convert between voltages and numbers | They interface to a continuous voltage |
| Bandgap reference | A voltage that does not change with temperature or supply | It must be set by physics, not by logic levels |
| Regulators | Turn the supply into the voltages the chip needs | They control a continuous voltage |
| Temperature sensors | Measure die temperature | The temperature is continuous |
| I/O cells and ESD protection | Drive and receive signals at the pin, and survive static discharge | The pin is connected to the outside world |
| eFuse | Store a few bits permanently, set after manufacturing | One-time programmable memory, used for trimming, repair and identification |

**PHYs and the die edge.** The **PHY** (physical layer) of an interface is the analog and mixed-signal part that drives and samples the pins; the **controller** is the digital logic behind it. A DRAM or HBM PHY is a wide parallel interface, so instead of equalising a few fast lanes it aligns many pins to a strobe, using calibration and training to cancel delay differences. PHYs take a large share of the die's edge because they connect to bump or pin arrays, so the edge length limits how much memory and link bandwidth a die can carry. The memory and interconnect chapters give the numbers.

**eFuse.** A one-time programmable bit made by permanently changing a structure with a current pulse. After test, a chip blows eFuses to trim analog blocks (a reference, an oscillator), to switch in spare memory rows in place of failed ones, and to store an identifier. A blown eFuse cannot be restored.

The analog core is small in area, but it is where much of the risk is, and after a first-silicon failure it is often where people look first. That is a general observation, not a measured statistic.

**How much do you need?** This is a judgement, not a measured fact. An architect, RTL or physical design engineer usually does not design these blocks, but needs to:

- read a PHY or PLL datasheet or integration guide and know which numbers matter: jitter, lock time, supply-noise sensitivity, area, power, reach and loss budget;
- budget supply noise, clock jitter and I/O area in the floorplan, and know why analog blocks get quiet supplies and keep-out zones;
- recognise failures that are analog in origin (a link that trains at low speed but not full speed, a clock that works at one temperature, a rail that droops) so that debug goes to the right team;
- know the words well enough to ask a mixed-signal engineer a precise question.

Becoming a mixed-signal designer is a different career, through circuits courses, SPICE practice and an apprenticeship. The career chapter says more.

</details>

## A PLL multiplies a slow clock

A **phase-locked loop (PLL)** makes a fast clock from a slow, clean reference. A **divider** counts N cycles of a fast **VCO** (voltage-controlled oscillator), a **phase detector** compares the result with the reference, and a **loop filter** steers the VCO until they match: F<sub>out</sub> = N × F<sub>ref</sub>.

```figure
id: pll-block-diagram
kind: interactive
what: A PLL loop (reference, phase detector, charge pump and loop filter, VCO, and a divide-by-N block feeding back to the phase detector) above a plot of the VCO frequency over 1.6 µs. Draggable knobs set N (10 to 1,000) and the reference (25, 50 or 100 MHz); the VCO then swings to N × Fref, overshoots a little and settles. The VCO's 10 to 20 GHz range is shaded, and a target outside it never locks. Read-outs give the target, the lock status, the reference noise gain of 20 log10 N dB and a loop bandwidth of about Fref ÷ 10.
teaches: Feedback forces the output to exactly N times the reference; a slower reference means a slower loop, and a target the VCO cannot reach never locks.
```

<details class="more"><summary>More detail: the four blocks, jitter, and how to read a PLL diagram</summary>

In Perrott's MIT 6.976 lecture the loop has four blocks. The **VCO** produces the high-frequency output, set by its input voltage. The **divider** produces one pulse for every N VCO cycles. The **phase-frequency detector (PFD)** compares the reference and divider edges and produces pulses whose width reflects the error. The **loop filter** (in analog PLLs, a charge pump into a capacitor-based filter) smooths those pulses into a control voltage. When locked, F<sub>out</sub> = N × F<sub>ref</sub>: the integer-N synthesizer. The VCO alone drifts with temperature and supply; the loop corrects it against a stable reference.

**Jitter** is the deviation of a clock edge from its ideal time; **phase noise** is the same thing in the frequency domain. It is quoted as rms (random jitter), peak-to-peak (depends on how long you watch and the target error rate), and deterministic (bounded, with a cause such as supply noise). Two rules from Perrott's lecture 17:

- **Reference noise is multiplied by N** before it reaches the output, which is N² or 20 × log<sub>10</sub>(N) dB in power, inside the loop bandwidth.
- **Loop bandwidth stays well below the reference.** It is often chosen about a factor of ten lower. A common design choice, not a law.

**Worked example** (illustrative numbers): a SerDes needs 16 GHz from a 100 MHz reference. N = 16 GHz ÷ 100 MHz = **160**. Reference noise rises by 20 × log<sub>10</sub>(160) = **44.1 dB**. The factor-of-ten rule gives a loop bandwidth of about **10 MHz**. Outside it, the VCO's own noise dominates, so a low-noise VCO and a very clean reference both matter. Perrott's own example: 1.8 GHz from 20 MHz needs N = 90, in 20 MHz steps; for 200 kHz steps you would use a 200 kHz reference and N = 9000, with much more reference noise.

**VCO types.** An **LC oscillator** (an inductor and capacitor resonating) has low phase noise but is large, mostly the inductor. A **ring oscillator** (a loop of inverters) is small and noisier. A digital block's clock can often use a ring; a multi-gigabit SerDes clock usually cannot.

**Fractional-N** PLLs dither the divide value between integers with a delta-sigma modulator, so the average ratio is fractional; the cost is modulator noise that limits the loop bandwidth. **Digital PLLs** replace the charge pump and loop-filter capacitors, which leak, mismatch and take area, with digital logic (Perrott's CICC tutorial). A **DLL** has no oscillator: it adjusts a delay line until its delay is a set fraction of the clock period, so it does not accumulate jitter. Memory interfaces use DLL-style circuits to align clocks and strobes.

**Reading a PLL diagram.** Find the input and output; find the feedback path and the ratio in it (N); label each wire's type (the PFD gives pulses, the charge pump current, the loop filter a voltage, the VCO a frequency); then ask where noise enters. Reference noise passes the loop low-pass filtered and multiplied by N; VCO noise is high-pass filtered by the loop. First check: does 16 GHz ÷ 160 equal 100 MHz? It does, so the loop is consistent.

</details>

## A wobbly clock costs an ADC its bits

On-chip **ADCs** turn voltages into numbers (DACs do the reverse): they read sensors, and some fast links digitise the incoming line. An ADC samples on clock edges, and edges that wobble in time (**jitter**) become voltage errors that grow with the signal's frequency.

```figure
id: adc-jitter-limit
kind: interactive
what: A plot of signal-to-noise ratio (20 to 100 dB) against signal frequency (10 MHz to 20 GHz, log axis), with one falling line for each rms clock jitter from 50 fs to 2 ps and dashed levels for an ideal 8-bit (49.9 dB) and 12-bit (74.0 dB) converter. A square knob picks the jitter line and a dot slides along it to set the frequency; read-outs give the jitter-limited SNR, its effective bits and what a 12-bit converter really gets.
teaches: The jitter limit falls 20 dB per decade of frequency, so at high frequencies the sampling clock, not the converter, sets the resolution.
```

<details class="more"><summary>More detail: the two limits, worked through</summary>

An ideal N-bit ADC fed a full-scale sine has **SNR = 6.02 × N + 1.76 dB**, limited only by quantization noise (Lundberg derives it as 20 × log<sub>10</sub>(2<sup>N</sup> × √1.5), assuming uncorrelated, broadband noise). 8 bits gives 49.9 dB; 12 bits gives 74.0 dB. Inverting it, ENOB = (SNR − 1.76) ÷ 6.02 gives a real converter's **effective number of bits** from its measured SNR.

A sine of frequency f changes fastest at its zero crossing, with slope 2πf × V<sub>FS</sub>. Sampling off by rms jitter t<sub>j</sub> gives an rms error of 2πf × V<sub>FS</sub> × t<sub>j</sub>, so **SNR<sub>jitter</sub> = 20 × log<sub>10</sub>(1 ÷ (2π × f × t<sub>j</sub>))**.

| Signal frequency | rms jitter | 2π × f × t<sub>j</sub> | SNR<sub>jitter</sub> | ENOB limit |
|---|---|---|---|---|
| 100 MHz | 1 ps | 6.28 × 10<sup>−4</sup> | 64.0 dB | 10.3 bits |
| 1 GHz | 1 ps | 6.28 × 10<sup>−3</sup> | 44.0 dB | 7.0 bits |
| 14 GHz (Nyquist of 28 GBd PAM4) | 100 fs | 8.80 × 10<sup>−3</sup> | 41.1 dB | 6.5 bits |

A 12-bit converter run at 1 GHz with 1 ps of jitter delivers only about 7 bits. These are single-tone, full-scale figures; real receivers handle band-limited random data, so treat them as an upper bound on what jitter alone allows. Two independent noise sources add in power, so the total is always a little worse than the worse of the two.

</details>

## A SerDes undoes a smeared wire

A **SerDes** sends each lane as one fast bit stream. The board trace smears every bit into the next ones: **inter-symbol interference (ISI)**. **Equalisers** undo the smear, and **clock and data recovery (CDR)** finds the best moment to sample from the data itself, because no clock is sent.

```figure
id: serdes-link-diagram
kind: interactive
what: A SerDes link drawn as blocks (serialiser, transmit FFE, driver, a wavy channel labelled package, board, connector, CTLE, DFE and sampler, deserialiser) with a CDR loop under the sampler. Below, the receiver's response to one 1 sent alone, a low hump with red stems where it leaks into the following bit slots, and a dashed sampling line. Clicking TX FFE, CTLE or DFE switches each equaliser on; the sampling line can be dragged or set by a CDR button. A budget bar splits the main sample into eye opening, leftover ISI and noise.
teaches: The channel spreads each bit into its neighbours; each equaliser removes some of that, the CTLE at the cost of more noise and the DFE without it, and the CDR picks the sampling moment.
```

Fast links also send **PAM4**: four voltage levels carry two bits per symbol, where **NRZ** uses two levels for one bit. The same bit rate then needs half the symbol rate and half the frequency, but each of three eyes is a third as tall: 9.5 dB less signal.

```figure
id: nrz-vs-pam4-eye
kind: interactive
what: Two eye diagrams for 56 Gb/s with the same ±1 swing. NRZ at 56 GBd with one eye, a 17.9 ps unit interval and a 28 GHz Nyquist frequency; PAM4 at 28 GBd with Gray-coded levels −1, −1/3, +1/3, +1, three stacked eyes, a 35.7 ps unit interval and a 14 GHz Nyquist frequency. A knob drags the channel loss from 0 to 8 dB at 14 GHz, and each eye's height is labelled as it closes, with the PAM4 against NRZ difference starting at −9.5 dB.
teaches: PAM4 halves the frequency the channel must pass but costs a factor of three in eye height, which is why PAM4 links need strong equalisation and error correction.
```

<details class="more"><summary>More detail: each equaliser, the PAM4 numbers, and PCIe 6.0</summary>

The channel acts as a low-pass filter. In signal order:

- **Serialiser** (digital): parallel words to one serial stream.
- **Transmit FFE** (feed-forward equaliser): a short FIR filter that pre-distorts the signal. In **de-emphasis**, the symbol after a transition is sent stronger than repeated symbols. The DesignCon slides give taps of 0.075, 0.75 and 0.175 (applied with the outer two negative) as 6 dB of de-emphasis: (0.075 + 0.75 + 0.175) ÷ (0.75 − 0.075 − 0.175) = 2, and 20 × log<sub>10</sub>(2) = 6.0 dB.
- **Receiver CTLE** (continuous-time linear equaliser): an analog filter that boosts high frequencies. "CTLE will have the same effect on noise" (DesignCon).
- **Receiver DFE** (decision-feedback equaliser): subtracts the ISI of symbols already decided. It adds no noise, but one wrong decision feeds back and can cause a burst of errors (Tektronix).
- **CDR**: a loop, like a PLL, that moves the sampling phase to the centre of the eye using the data's transitions. Baud-rate CDRs use one clock phase per symbol, 2× oversampled CDRs two, at higher power (DesignCon).
- **Deserialiser** (digital): back to parallel words.

Some receivers put a fast ADC first and do equalisation and clock recovery in DSP; Tektronix says that then "the price-power-performance equation shifts". Each lane is clocked independently, so lane-to-lane skew does not matter as it does on a parallel bus.

**The numbers.** The **symbol rate** (in baud, GBd) is the bit rate divided by bits per symbol; the **unit interval** is one symbol's time; the **Nyquist frequency** is half the symbol rate. At 56 Gb/s, NRZ is 56 GBd with a 28 GHz Nyquist frequency and a 17.9 ps unit interval; PAM4 is 28 GBd, 14 GHz and 35.7 ps (DesignCon). Tektronix writes the PAM4 levels as {−1, −1/3, 1/3, 1}, Gray coded. Eye height falls to a third: 20 × log<sub>10</sub>(1/3) = −9.5 dB; Tektronix quotes "at least 9.5 dB", and DesignCon advises budgeting more than 11 dB once non-linearity is included.

**Error correction.** Forward error correction (FEC) lets the bit error rate before correction rise from as low as 10<sup>−15</sup> to as high as 2.4 × 10<sup>−4</sup> (400GBASE-DR4 is Tektronix's example), with Reed-Solomon FEC bringing it back down.

**PCIe 6.0** runs 64 GT/s with PAM4, described in a 2021 PCI-SIG talk as "the same Nyquist as 32.0 GT/s": 64 GT/s ÷ 2 bits = 32 GBd, and 32 GBd ÷ 2 = 16 GHz, as for 32 GT/s NRZ. Targeting about 2 ns of FEC latency, it uses a light FEC with a strong CRC and retry, in 256-byte flits: 236 bytes of transaction-layer data, 6 of data-link data, 8 of CRC and 6 of FEC.

**Reading a SerDes diagram.** Data enters on the transmit side and leaves on the receive side. Anything before the channel (FFE) acts before the distortion; anything after it (CTLE, DFE) acts on the received waveform. The CDR's feedback into the sampler is what makes the receiver self-timing. Noise enters in the channel and at the receiver input, and the CTLE boosts it with the signal.

</details>

## A voltage that ignores temperature

Every analog block needs a steady voltage. A **bandgap reference** adds a diode-like junction voltage that falls as the chip warms to a scaled voltage that rises, so the slopes cancel, near 1.2 V. The rising voltage on its own is the chip's **temperature sensor**.

```figure
id: bandgap-ptat-ctat
kind: interactive
what: Voltage (0 to 1.4 V) against temperature (250 to 400 K). A blue V_BE line falls 2 mV/K through 0.65 V at 300 K; an orange K × ΔV_BE line rises from zero with a draggable gain K; their black sum turns flat and green at K = 11.2, about 1.25 V. A dashed ΔV_BE line near the bottom (53.8 mV at 300 K) is the thermometer. A marker on the temperature axis reads every voltage at that temperature.
teaches: Two temperature slopes of opposite sign, scaled to equal size, add to a flat reference voltage, and the rising one alone measures temperature.
```

<details class="more"><summary>More detail: the arithmetic, sensors and regulators</summary>

The base-emitter voltage V<sub>BE</sub> of a bipolar transistor (or a diode's voltage) falls as temperature rises: **CTAT**, complementary to absolute temperature. The Analog Devices text gives about −0.3 %/°C; near 0.65 V that is about −2 mV/K. It varies with current and device: Allen's design example uses −3 mV/°C.

The difference between the V<sub>BE</sub> of two transistors at different current densities is **PTAT**, proportional to absolute temperature: ΔV<sub>BE</sub> = (kT/q) × ln(r), with r the density ratio. At 300 K, kT/q = 25.85 mV, rising at k/q = 0.0862 mV/K. For r = 8: ΔV<sub>BE</sub> = 25.85 × 2.079 = **53.8 mV**, rising 0.179 mV/K.

For a flat sum, K × 0.179 mV/K = 2 mV/K, so **K = 11.2**, and V<sub>ref</sub> = 0.65 + 11.2 × 0.0538 = **1.25 V**. It lands near 1.2 V because a zero temperature slope forces the sum toward the silicon bandgap voltage: the Analog Devices text and Allen both give 1.205 V. This first-order model ignores the curvature of V<sub>BE</sub>(T), which real bandgaps correct, so real outputs differ (Allen's example gives 1.262 V).

**Temperature sensors.** TI's remote-diode note measures V<sub>BE</sub> at two currents with ratio r, giving ΔV<sub>BE</sub> = (ηkT/q) × ln(r), where η is the junction's non-ideality factor. Ratios of 10 to 32 are common and give tens of millivolts: for r = 10 at 300 K, 25.85 × ln(10) = 59.5 mV. Noise, series resistance and any error in η all read as temperature error. The chip uses these readings to lower its clock or raise a fan speed before it overheats, and they are read during test.

**Voltage.** An ADC measures any input relative to its reference, so with a bandgap as the reference it can also read the chip's own supply.

**Regulators.** On-chip regulators, mainly low-dropout (LDO) linear regulators, give noise-sensitive analog and clock circuits their own quiet supply, because supply ripple changes a VCO's frequency and becomes jitter.

</details>

## Every pin must survive a spark

A charged finger can carry thousands of volts. Every pin's **I/O cell** has **ESD** (electrostatic discharge) protection: diodes and a clamp that steer the spark to the supply rails before it reaches a transistor's thin gate oxide. The protection adds capacitance, which slows the fastest pins.

```figure
id: esd-io-cell
kind: interactive
what: A human-body-model tester (a 100 pF capacitor charged to a draggable 250 V to 8 kV, a 1.5 kΩ resistor and a switch labelled zap) wired to a chip pad. Inside the I/O cell, one diode goes from the pad up to VDD and one from VSS up to the pad, a rail clamp joins VDD to VSS, and a wire runs on to a core input with a thin gate oxide. Clicking zap animates the current through the upper diode, along VDD and down the clamp; clicking the diodes removes the protection, and the next zap breaks the core input. Read-outs give the peak current (1.33 A at 2 kV), the energy (200 µJ) and the HBM class.
teaches: ESD protection gives the discharge a path around the core, so the thin gate oxide never sees it.
```

<details class="more"><summary>More detail: the test models, the classes and the numbers</summary>

The EOS/ESD Association describes two standard test models:

- **Human-body model:** a 100 pF capacitor, charged, then discharged through about 1,500 Ω into the part. Its abbreviation is HBM, which has nothing to do with high-bandwidth memory.
- **Charged-device model (CDM):** the chip itself holds the charge and discharges to a conductive surface. The pulse is often under a nanosecond, but "the peak current can reach several tens of amperes", and for some devices CDM is more damaging.

Classes for the human-body model run from 0Z (under 50 V) through 1C (1,000 to under 2,000 V) and 2 (2,000 to under 4,000 V) to 3B (8,000 V or more). CDM classes run from C0A (under 125 V) to C3 (1,000 V or more).

A 2 kV human-body zap through 1,500 Ω carries at most 2,000 ÷ 1,500 = **1.33 A**, if the chip were a short circuit, and stores ½ × 100 pF × (2,000 V)² = **200 µJ**. The protection must turn on during the event, shunt the current to a rail or ground, and turn off again in normal use. It is built from diodes and clamps. On a multi-gigabit pin its capacitance loads the signal, so ESD protection and bandwidth are in direct conflict, and SerDes I/O cells are designed around that trade-off.

</details>

## Analog does not shrink like logic

Two transistors drawn alike still differ a little (**mismatch**), and the spread only falls with the square root of their area. So analog circuits are drawn as transistor schematics, simulated in **SPICE**, checked at every **corner** and in many random **Monte Carlo** runs, and laid out by hand.

```figure
id: mismatch-vs-area
kind: interactive
what: Left, the top view of one transistor of a matched pair on a 20 × 10 µm grid, with a draggable corner setting its width W and length L (starting at 10 × 2 µm, 20 µm²). Right, a histogram of the threshold-voltage difference of 1,000 Monte Carlo pairs on a ±10 mV axis, with ±3σ marked. With A_VT = 5 mV·µm the spread σ = A_VT ÷ √(W × L): 1.12 mV at 20 µm² and 0.56 mV at 80 µm².
teaches: Matching improves only with the square root of area, so four times the silicon buys half the mismatch, whatever the process node.
```

<details class="more"><summary>More detail: the analog flow, corners and the area rule</summary>

Digital design is an automated flow: synthesise RTL (register-transfer level code) into standard cells, place and route them, check timing. Analog design is mostly manual and driven by simulation:

- **Schematic and SPICE.** The designer draws a transistor-level schematic and simulates it in **SPICE**, a circuit simulator that solves every node's voltage and current over time. Open tools exist: ngspice is an open-source SPICE simulator, and Xschem an open-source schematic editor that writes SPICE netlists. Commercial tools are standard in industry.
- **Corners (PVT).** The design must work across **process** variation (fast or slow transistors), **voltage** and **temperature**. Boser's lecture shows a corner moving V<sub>TH</sub> from 0.3 V (fast) to 0.5 V (slow) and NMOS µC<sub>ox</sub> from 300 to 200 µA/V², illustrative values for a generic 180 nm-class process.
- **Monte Carlo.** Random mismatch is checked by simulating many randomly varied copies. Boser lists PVT and Monte Carlo as the two verification steps.
- **Manual layout.** Matching and parasitics depend on the shapes drawn, so analog layout is done by hand with symmetrical, interleaved structures, and the resistance and capacitance extracted from it go back into simulation.
- **Noise and non-linearity are first-class.** In digital design a noise margin is a number to check; in analog design noise sets the resolution.

**The area rule.** Perrott's lecture 15: σ(ΔV<sub>T</sub>) ≈ A<sub>VT</sub> ÷ √(W × L), after Pelgrom, Duinmaijer and Welbers (IEEE JSSC, October 1989). Boser lists A<sub>VT</sub> = 5 mV·µm for a typical 180 nm process. For W = 10 µm and L = 2 µm: σ = 5 ÷ √20 = **1.12 mV**, a 3σ offset of **3.4 mV**. Halving it needs four times the area: 80 µm² gives 0.56 mV. The larger device also brings more capacitance and needs more current for the same speed: accuracy, speed and power trade against each other. A newer process has a different A<sub>VT</sub>; take it from that process's data. Inductors, which LC oscillators need, are large too.

</details>

## Common mistakes

- **Treating the PLL's clock as perfect.** Its edges have jitter, which eats timing margin and ADC bits.
- **Forgetting that reference noise is multiplied by N.** A bigger N means a noisier output.
- **Assuming PAM4 is simply faster.** It halves the frequency the wire must carry but costs 9.5 dB of eye height.
- **Thinking an equaliser is free.** The CTLE in the drawing boosts noise with the signal, and too much equalisation closes the eye again.
- **Checking an analog block at one corner.** It must work at every corner and across the Monte Carlo spread.
- **Ignoring ESD capacitance.** The protection on a fast pin loads the signal.

## Check yourself

<details><summary>1. A chip has a 50 MHz reference and needs 12.8 GHz from an integer-N PLL. What is N? With the drawing's VCO (10 to 20 GHz), what happens if someone sets N = 500?</summary>

N = 12.8 GHz ÷ 50 MHz = **256**. With N = 500 the target is 500 × 50 MHz = 25 GHz, above the VCO's 20 GHz limit. The loop drives the VCO to the top of its range and never locks.
</details>

<details><summary>2. A lane carries 112 Gb/s. Find the symbol rate and the Nyquist frequency (half the symbol rate) for NRZ and for PAM4, and say what PAM4 gives up.</summary>

NRZ: 112 GBd, Nyquist 56 GHz. PAM4, 2 bits per symbol: 56 GBd, Nyquist 28 GHz, where the wire loses less. The cost is eye height: three eyes, each a third of the NRZ height, 9.5 dB less signal, so the link needs stronger equalisation and error correction.
</details>

<details><summary>3. Why does a bandgap reference's output stay put as the chip warms, and how can the same circuit measure the temperature?</summary>

It adds a junction voltage that falls with temperature to a scaled voltage that rises; with the right scaling (K = 11.2 in the drawing) the slopes cancel and the sum stays near 1.2 V. The rising voltage on its own is proportional to absolute temperature, so measuring it with an ADC reads the temperature.
</details>

<details><summary>4. A matched pair has a mismatch spread of 1.12 mV at 20 µm² of gate each. What area halves it, and why does a newer process not fix this for free?</summary>

The spread falls with the square root of area, so halving it takes four times the area: **80 µm²** (0.56 mV). The area is set by the precision needed, not by how small the process can draw a transistor, so precise analog circuits stay large while logic shrinks.
</details>

<details><summary>5. Why does the ESD protection on a SerDes pin matter for the link, not just for handling the chip?</summary>

The diodes and clamp add capacitance to the pin, which loads the fast signal and closes the eye. The I/O cell has to protect the core while adding as little capacitance as possible.
</details>

<details><summary>Challenge (uses More detail): 6. An ADC samples a 2 GHz tone with a clock of 200 fs rms jitter. What SNR does jitter alone allow, and how many effective bits is that?</summary>

2π × 2 × 10<sup>9</sup> × 200 × 10<sup>−15</sup> = 2.51 × 10<sup>−3</sup>, so SNR = −20 × log<sub>10</sub>(2.51 × 10<sup>−3</sup>) = **52.0 dB** and ENOB = (52.0 − 1.76) ÷ 6.02 = **8.3 bits**. A 12-bit converter (74 dB) would add a little more noise in power, so the clock, not the converter, sets the resolution.
</details>

<details><summary>Challenge (uses More detail): 7. A new PCIe 6.0 link trains at 32 GT/s but fails at 64 GT/s on a long board trace. Give two analog causes and one setting to check.</summary>

Analog: the channel loss at 16 GHz is more than the equalisers can undo, so the PAM4 eyes (a third the NRZ height) close; or jitter or supply noise on the SerDes PLL closes the eye horizontally. Setting: the transmitter FFE taps negotiated during link training. Also valid: a reflection at a via or connector, crosstalk, or a pre-correction error rate above what the light FEC can fix.
</details>

## Go deeper

**Read.** Perrott's MIT 6.976 lectures go from the PLL block diagram to phase-noise analysis. For links, the Tektronix PAM4 note and the DesignCon PAM4 tutorial; for matching, the Pelgrom, Duinmaijer and Welbers 1989 paper and Boser's matching notes.

**Textbooks.** *Design of Analog CMOS Integrated Circuits* by Behzad Razavi, and *CMOS Analog Circuit Design* by Allen and Holberg: the chapters on references, oscillators and PLLs.

**Do it.** Install ngspice and Xschem and simulate two diodes with an area ratio of 8 from −40 °C to 125 °C: check the V<sub>BE</sub> and ΔV<sub>BE</sub> slopes against this chapter, then add Monte Carlo mismatch to the resistors.

**Next:** tape-out, its cost, and open-source silicon.
