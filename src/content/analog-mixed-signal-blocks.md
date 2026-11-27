---
title: Analog and mixed-signal blocks: PLLs, SerDes, ADCs and I/O
summary: The analog circuits inside a digital AI chip (clock generators, serial links, references, sensors and I/O cells), what each one does, why they limit the chip, and how analog design differs from digital.
level: advanced
minutes: 45
prerequisites: [op-amps-analog-basics, sensors-adc-dac, clocks-and-timing, high-speed-signal-integrity]
reviewed: 2026-11-27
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

An AI accelerator is mostly digital logic and memory, but it cannot run without circuits that are not digital at all. A clock generator turns a slow crystal-derived reference into a multi-gigahertz clock for the whole chip. The links that connect it to HBM, to other accelerators and to the host are analog circuits that recover a clock and a bit stream from a distorted waveform. Voltage references, temperature sensors and regulators tell the chip what supply and temperature it is running at. Every pin has an I/O cell that survives a static discharge.

These blocks set limits that no amount of digital cleverness removes. The achievable chip-to-chip bandwidth is set by the SerDes (serializer/deserializer) and its channel. The achievable clock frequency depends on clock jitter, the random timing variation of clock edges. Both are properties of analog design. When a datasheet says a link runs at 64 GT/s, or a chip hits a clock target only with a certain supply voltage, an analog block sets that figure. An AI chip designer who does not design these circuits still needs to read their specifications, budget their area and power, and understand what a failure in them looks like.

This chapter assumes you know feedback and op-amp basics, ADC resolution and sampling, clock timing and jitter at the level of the earlier chapters, and transmission lines and eye diagrams from the high-speed chapter. It teaches what each block does and how to read it, not how to design one.

## What you will be able to do

- List the analog and mixed-signal blocks in a modern digital chip and say what each one is for.
- Read a PLL block diagram, compute its output frequency, and explain how reference noise and loop bandwidth affect output jitter.
- Read a SerDes link diagram, explain what each equalizer does, and compare NRZ with PAM4 using numbers.
- Compute the jitter limit on a sampled signal and the ideal resolution limit of an ADC.
- Explain how a bandgap reference and an on-chip temperature sensor work, with the temperature coefficients that make them possible.
- Explain how analog design differs from digital: corners, Monte Carlo and matching, with the area-versus-mismatch rule.
- Decide how much analog knowledge a digital AI chip designer needs.

## Core ideas

### The blocks, and why each is analog

A digital circuit is robust because every node is pushed to one of two voltages. A block is analog when it has to deal with a quantity that is continuous: a phase, a waveform shape, a voltage level or a temperature.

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

Each of these blocks has a digital part around it (calibration state machines, control registers, counters, DSP), so the term mixed-signal is more accurate than analog. The analog core is small in area compared with the digital logic, but it is where the risk is, and in a first-silicon failure it is often the place people look first. That statement is a general observation, not a measured statistic.

### PLLs: a clock from a reference

A PLL is a feedback loop that forces a controlled oscillator to run at a chosen multiple of a reference frequency. The loop in Perrott's MIT 6.976 lecture has four blocks:

1. The **voltage-controlled oscillator (VCO)** produces the high-frequency output. Its frequency depends on its input voltage.
2. The **divider** counts VCO cycles and produces one output pulse for every N of them.
3. The **phase-frequency detector (PFD)** compares the phase of the reference with the phase of the divider output and produces pulses whose width reflects the error.
4. The **loop filter** (in analog PLLs, a charge pump followed by a capacitor-based filter) smooths those pulses into a control voltage for the VCO.

When the loop is locked, the divider output and the reference have the same frequency, so **F<sub>out</sub> = N × F<sub>ref</sub>**. This is the integer-N synthesizer. The feedback is what makes the output accurate: the VCO alone drifts with temperature and supply, but the loop corrects it against a stable reference.

```figure
id: pll-block-diagram
kind: schematic
what: A charge-pump PLL drawn as a left-to-right loop. A reference clock (100 MHz) enters a phase-frequency detector (PFD). The PFD output drives a charge pump, then a loop filter (resistor in series with a capacitor to ground), then a VCO whose output is labelled Fout = 16 GHz. A feedback path from the VCO output goes through a divide-by-N block (N = 160) back to the second PFD input. Beside the loop, a note says Fout = N × Fref, and each block is labelled with its signal type (digital pulses, current, voltage, frequency).
teaches: How a PLL is a feedback loop, which blocks are digital and which analog, and that the divider ratio sets the output frequency.
```

Two VCO structures are common. In an **LC oscillator**, an inductor and capacitor resonate, which gives low phase noise but takes a large area, mostly for the inductor. A **ring oscillator**, a loop of inverters, is small and easy to integrate and has higher phase noise. Perrott's lecture states this trade-off directly. Which one a designer picks depends on the jitter budget of the consumer: a clock for a digital block can often tolerate a ring oscillator, while the clock of a multi-gigabit SerDes usually cannot.

**Fractional-N.** With an integer divider, the output frequency steps in units of F<sub>ref</sub>. To get finer steps, you can lower F<sub>ref</sub>, but a lower reference needs a larger N and forces a narrower loop bandwidth (Perrott, lecture 17). A fractional-N PLL instead dithers the divide value between integers with a delta-sigma modulator, so the average ratio is fractional and the loop filter smooths the variation. The cost, again from Perrott's digital PLL tutorial, is quantization noise from the modulator that limits the loop bandwidth.

**Digital PLLs.** The same tutorial explains why the all-digital variant is attractive on a mostly digital chip: analog building blocks such as the charge pump (output resistance, mismatch) and the loop-filter capacitors (leakage current, large area) are hard to design and verify on a digital process. A digital PLL replaces the analog loop filter with digital logic.

**DLLs.** A delay-locked loop has no oscillator. It passes the clock through a delay line whose delay is adjusted by a feedback loop until it equals a chosen fraction of the clock period. Memory interfaces use DLL-style circuits to align clocks and data strobes. A DLL does not accumulate jitter the way an oscillator does, which is why it is used where precise phase alignment matters more than frequency multiplication. This paragraph describes the general principle and is not tied to a particular chip.

### Jitter and why N matters

**Jitter** is the deviation of a clock edge from its ideal position in time. **Phase noise** is the same thing described in the frequency domain. A clock with rms jitter of 1 ps has edges whose timing error has a standard deviation of 1 ps. You will see jitter quoted as rms (a statistical measure of random jitter), as peak-to-peak (which depends on how long you watch and the target bit error rate), and as deterministic jitter, which is bounded and has a cause such as supply noise or data-dependent effects.

Two relationships tell you how a PLL behaves:

- **Noise from the reference is multiplied.** Perrott's lecture 17 shows that reference-side (PFD) noise is multiplied by N before it appears at the output, so high divide values give high phase noise at low frequencies. In power terms the factor is N², which is 20 × log<sub>10</sub>(N) dB. This is why you cannot simply lower the reference frequency to get a finer step without paying in noise.
- **Loop bandwidth must stay well below the reference frequency.** The loop filter has to remove the PFD's pulses at the reference rate while passing the average. Perrott notes that the closed-loop bandwidth is often chosen about a factor of ten below the reference frequency. That is a common design choice, not a law.

### Worked example: a PLL for a SerDes clock

A SerDes needs a 16 GHz clock, and the chip has a 100 MHz reference clock. (Both numbers are illustrative.)

1. The divide ratio is N = 16 GHz / 100 MHz = **160**.
2. Reference noise reaches the output multiplied by N in amplitude, so by 20 × log<sub>10</sub>(160) = **44.1 dB** in power spectral density, inside the loop bandwidth.
3. With the factor-of-ten rule of thumb, the loop bandwidth is about 100 MHz / 10 = **10 MHz**.
4. Outside that bandwidth, the VCO's own noise dominates the output. This is why a low-noise LC VCO matters at 16 GHz, and why the reference clock must be very clean.

Compare this with Perrott's own example in lecture 17: a 1.8 GHz output from a 20 MHz reference has N = 90 or 91, with a frequency resolution of 20 MHz. To get 200 kHz resolution you would lower the reference to 200 kHz and use N = 9000, which raises the PFD noise at the output. Fractional-N breaks that link between resolution and reference frequency at the cost of modulator noise.

### SerDes: gigabits over a lossy wire

A **SerDes** converts wide parallel data from the chip's logic into one fast serial stream per lane and back. The channel (package, board trace, connector, cable) acts as a low-pass filter, so a sharp transmitted edge arrives smeared into the following symbols. This smearing is **inter-symbol interference (ISI)**. The receiver must also recover the clock from the data itself, because sending a separate clock for each lane would cost wires and skew (the Tektronix note makes this point: each lane is independently clocked, so inter-lane skew is not a concern as it is on a parallel bus).

A modern link, in the order the signal flows:

- **Serializer** (digital): converts parallel words to a serial stream.
- **Transmitter FFE** (feed-forward equalizer): a short FIR filter, which pre-distorts the signal. A common form is **de-emphasis**, where the symbol after a transition is boosted relative to repeated symbols, so the high-frequency content that the channel will attenuate is already stronger. The DesignCon slides give an example of three taps (0.075, 0.75, 0.175) that amount to 6 dB of de-emphasis.
- **Driver** and the **channel**.
- **Receiver CTLE** (continuous-time linear equalizer): an analog filter that boosts high frequencies to reverse the channel's low-pass response. It amplifies noise by the same amount, because it cannot tell noise from signal (DesignCon slides: "CTLE will have the same effect on noise").
- **Receiver DFE** (decision-feedback equalizer): subtracts the estimated ISI of previously decided symbols from the current input. It removes post-cursor ISI without boosting noise, but one wrong decision feeds back and can create a burst of errors (Tektronix note).
- **Clock and data recovery (CDR)**: a loop, like a PLL, that adjusts the sampling phase to the centre of the eye using the transitions in the data. Baud-rate CDRs use one clock phase per symbol, and 2× oversampled CDRs use two, at higher power (DesignCon slides).
- **Deserializer** (digital): converts the recovered bit stream back to parallel words.

Some receivers use a high-speed ADC in front and do the equalization and clock recovery in digital signal processing. The Tektronix note says that once an ADC is introduced to the receiver "the price-power-performance equation shifts", because DSP can combine CDR, CTLE, FFE and DFE in one decoding algorithm.

```figure
id: serdes-link-diagram
kind: diagram
what: A SerDes link drawn left to right. Transmit chip: parallel data (wide bus) into a serializer, then a transmitter FFE block, then a driver. A channel box labelled package, board trace, connector with a low-pass frequency response sketch beneath it (loss rising with frequency). Receive chip: CTLE, then DFE and sampler, then deserializer into a wide parallel bus. A clock-and-data-recovery block takes the sampled data and feeds a sampling-phase clock back to the sampler. A PLL on each chip supplies the transmit clock and the CDR's clock phases.
teaches: The order of blocks in a serial link, which are digital and which analog, and where each form of equalization and the clock recovery sit.
```

### NRZ versus PAM4

**NRZ** (non-return-to-zero, formally PAM2) sends one bit per symbol using two voltage levels. **PAM4** (4-level pulse-amplitude modulation) sends two bits per symbol using four levels, which the Tektronix note writes as {−1, −1/3, 1/3, 1}. Tektronix also states that the levels do not step in binary order, because bits are Gray coded.

The trade-off follows from three numbers:

- **Bandwidth is halved for a given bit rate.** At 56 Gb/s, NRZ has a symbol rate of 56 GBd and a Nyquist frequency of 28 GHz. PAM4 has 28 GBd and a Nyquist frequency of 14 GHz (DesignCon slides). The channel loses less signal at 14 GHz than at 28 GHz, and the unit interval doubles from 17.9 ps to 35.7 ps.
- **Eye height falls to one third.** Four levels in the same voltage swing means each of the three eyes has one third of the NRZ height. The signal-to-noise loss is 20 × log<sub>10</sub>(1/3) = **−9.5 dB**. Tektronix quotes "at least 9.5 dB" for electrical signalling, and the DesignCon slides say that with non-linearity one should budget more than 11 dB.
- **Errors become common, so forward error correction (FEC) is added.** Tektronix notes that FEC lets the allowed pre-FEC bit error rate rise from as low as 10<sup>−15</sup> to as high as 2.4 × 10<sup>−4</sup> (400GBASE-DR4 is one example), with Reed-Solomon FEC bringing the post-FEC rate back down.

PCI Express 6.0 is the standard AI accelerators meet most often. In a 2021 talk, a PCI-SIG board director described it as 64 GT/s using PAM4, with "the same Nyquist as 32.0 GT/s": 64 GT/s at two bits per symbol is 32 GBd, with a Nyquist frequency of 32 GBd / 2 = 16 GHz, the same as 32 GT/s NRZ. The design target was FEC latency of about 2 ns, so PCIe 6.0 uses a deliberately light FEC with a strong CRC and retry, in fixed 256-byte flits (236 bytes of transaction-layer data, 6 of data-link data, 8 of CRC and 6 of FEC, which add to 256).

```figure
id: nrz-vs-pam4-eye
kind: diagram
what: Two eye diagrams side by side with the same vertical swing and a horizontal axis of one unit interval. Left, NRZ at 56 Gb/s, one eye, unit interval 17.9 ps, labelled Nyquist 28 GHz. Right, PAM4 at 56 Gb/s, 28 GBd, four levels labelled −1, −1/3, +1/3, +1 and three stacked eyes each one third the height of the NRZ eye, unit interval 35.7 ps, labelled Nyquist 14 GHz. An arrow labelled −9.5 dB points to the eye-height difference.
teaches: PAM4 halves the bandwidth the channel must pass but costs a factor of three in eye height, which is why PAM4 links need stronger equalization and FEC.
```

### Memory and PCIe PHYs

The **PHY** (physical layer) of an interface is the analog and mixed-signal part that drives and samples the pins, and the **controller** is the digital logic behind it. The PCIe PHY is a SerDes, as above. A DRAM or HBM PHY is a wide parallel interface, so instead of equalizing a few fast lanes it must align many pins to a strobe, and it uses calibration and training to compensate for delay differences. These blocks occupy a large share of the edge of a chip, because they connect to physical bump or pin arrays. The edge length of the die therefore limits how much memory and link bandwidth it can carry. The detailed numbers for HBM and links are the subject of the memory and interconnect chapters.

### ADCs and sampling: two limits

An ideal N-bit ADC fed with a full-scale sine wave has a signal-to-noise ratio limited only by quantization noise of **SNR = 6.02 × N + 1.76 dB**. Lundberg's notes derive this from the sine's rms value divided by the rms quantization noise, assuming the noise is uncorrelated and broadband: 20 × log<sub>10</sub>(2<sup>N</sup> × √1.5). An 8-bit converter is limited to 6.02 × 8 + 1.76 = 49.9 dB, and a 12-bit converter to 74.0 dB. Inverting it gives the effective number of bits (ENOB) of a real converter from its measured SNR.

Timing error sets a second limit. A sine of frequency f changes fastest at its zero crossing, with slope 2πf × V<sub>FS</sub>. Sampling at the wrong instant by an rms jitter t<sub>j</sub> gives an rms voltage error of 2πf × V<sub>FS</sub> × t<sub>j</sub>, so the jitter-limited ratio is

**SNR<sub>jitter</sub> = 20 × log<sub>10</sub>(1 / (2π × f × t<sub>j</sub>))**

in Lundberg's notes. The limit tightens with signal frequency, which is why the sampling clock of a fast ADC needs a very clean PLL.

**Worked example.** Compute the jitter-limited SNR in three cases.

| Signal frequency | rms clock jitter | 2π × f × t<sub>j</sub> | SNR<sub>jitter</sub> | ENOB limit = (SNR − 1.76) / 6.02 |
|---|---|---|---|---|
| 100 MHz | 1 ps | 6.28 × 10<sup>−4</sup> | 64.0 dB | 10.3 bits |
| 1 GHz | 1 ps | 6.28 × 10<sup>−3</sup> | 44.0 dB | 7.0 bits |
| 14 GHz (the Nyquist frequency of a 28 GBd PAM4 signal) | 100 fs | 8.80 × 10<sup>−3</sup> | 41.1 dB | 6.5 bits |

A 12-bit converter that you hoped to run at 1 GHz with 1 ps of jitter delivers only about 7 bits at that frequency. A receiver for a 28 GBd signal that samples with a clock having 100 fs of jitter is also limited to about 6.5 bits of resolution at the highest frequency of interest. For PAM4 with only four levels this may be acceptable, but the example shows why the clock, not the converter, often sets the limit. The "bit" count here is the single-tone full-scale case. Real receivers handle band-limited, random data, so treat this as an upper bound on what jitter alone allows.

### References, regulators and temperature sensors

Every analog block needs a voltage and a current that do not change with temperature or supply. The standard solution is the **bandgap reference**, which adds two voltages with opposite temperature coefficients.

- The base-emitter voltage V<sub>BE</sub> of a bipolar transistor (or the voltage across a diode) falls as temperature rises. It is called **CTAT** (complementary to absolute temperature). The Analog Devices text gives a strong coefficient of about −0.3 %/°C. For V<sub>BE</sub> near 0.65 V that is about −2 mV/K. (This is a rule of thumb, since it varies with current and device. A Georgia Tech design example in Allen's lecture uses −3 mV/°C.)
- The difference between the V<sub>BE</sub> of two transistors run at different current densities is **PTAT** (proportional to absolute temperature): ΔV<sub>BE</sub> = (kT/q) × ln(r), where r is the current-density ratio. The saturation-current term cancels, which is why the result depends only on temperature and the ratio.

At 300 K, kT/q is 25.85 mV, with a temperature coefficient of k/q = 0.0862 mV/K. For r = 8, ΔV<sub>BE</sub> = 25.85 mV × ln(8) = 25.85 × 2.079 = **53.8 mV**, rising at 0.0862 × 2.079 = 0.179 mV/K.

The two are summed so the slopes cancel. You need a gain K applied to the PTAT term so that K × 0.179 mV/K = 2 mV/K, which gives K = 11.2. The output is then V<sub>BE</sub> + K × ΔV<sub>BE</sub> = 0.65 + 11.2 × 0.0538 = **1.25 V**. It lands near 1.2 V because the zero-temperature-coefficient condition forces the sum toward the silicon bandgap voltage: the Analog Devices text says the temperature coefficient is a minimum when the summed output equals 1.205 V, and Allen's lecture gives the same 1.205 V for silicon. This is a first-order model. It ignores the curvature of V<sub>BE</sub>(T), which is why real bandgap circuits add correction, and the exact output of a real design differs from 1.25 V.

```figure
id: bandgap-ptat-ctat
kind: plot
what: Voltage (y axis, 0 to 1.4 V) against temperature (x axis, 250 K to 400 K). A falling line labelled V_BE (CTAT), from about 0.72 V at 250 K to about 0.52 V at 350 K (slope about −2 mV/K), and a rising line labelled K × ΔV_BE (PTAT) with K = 11.2, 0.6 V at 300 K rising at 2 mV/K. A thick almost flat line labelled V_ref ≈ 1.25 V is the sum. Each line is marked with its slope.
teaches: How a bandgap reference works: two temperature coefficients of opposite sign and nearly equal size add to a flat output.
```

The same two voltages make a **temperature sensor**. A PTAT voltage is a thermometer. TI's application note on remote-diode sensors gives the two-current method: measure V<sub>BE</sub> at two currents with ratio r, so the difference is ΔV<sub>BE</sub> = (ηkT/q) × ln(r), where η is the non-ideality factor of the junction. It notes that ratios of 10× to 32× are common and give a signal of tens of millivolts. For r = 10 at 300 K that is 25.85 × ln(10) = 59.5 mV. A signal this small is easily disturbed by noise and series resistance, and any deviation of η from the assumed value is read as a temperature error. These sensors let the chip throttle its clock or raise a fan speed before it overheats (the power chapter covers why), and they are also read during test.

**Regulators.** A chip often receives a higher supply than its cores need and has on-chip regulators, mainly low-dropout (LDO) linear regulators for noise-sensitive analog and clock circuits, since a PLL's VCO is sensitive to supply noise. The principles are those of the power-supply chapter. Power-delivery noise couples into jitter: supply ripple modulates the VCO frequency.

### I/O cells, ESD and eFuse

Every pad connects to an **I/O cell** that contains the output driver, the input receiver and the circuits that protect them. The most important protection is against **electrostatic discharge (ESD)**, a sudden transfer of charge from a charged body into the chip. The EOS/ESD Association describes two standard test models:

- **Human body model (HBM):** a 100 pF capacitor charged to a voltage, then discharged through a series resistance of about 1,500 Ω.
- **Charged device model (CDM):** the chip itself holds the charge and discharges to a conductive surface. The pulse is very short, but "the peak current can reach several tens of amperes", and for some devices CDM is more damaging than HBM.

The EOS/ESD Association classifies HBM from class 0Z (under 50 V) up to 3B (8,000 V or more) and CDM from C0A (under 125 V) up to C3 (1,000 V or more).

A rough size of the HBM event: a 2 kV discharge through 1,500 Ω would carry at most 2,000 V / 1,500 Ω = 1.33 A if the chip were a short circuit, with a stored energy of ½ × 100 pF × (2,000 V)² = 200 µJ. The real current is lower because the protection circuit has its own resistance. The protection circuit's job is to turn on during the event and shunt the current to a supply rail or ground before it can reach the thin gate oxide of a transistor, then turn off again during normal operation. It is typically built from diodes and clamps, using the junctions you met in the diode chapter. For high-speed pins this protection adds capacitance to the pin, which loads the signal: ESD protection and bandwidth are in direct conflict, and the I/O cell of a multi-gigabit SerDes is designed with this trade-off in mind.

An **eFuse** is a one-time programmable bit made by permanently changing a structure on the chip with a current pulse. After manufacturing and test, a chip can blow eFuses to trim analog blocks (such as a reference or an oscillator), to activate redundant memory rows in place of failed ones, and to store a chip identifier. This is how analog calibration and yield repair survive power cycles. A blown eFuse cannot be restored.

### How analog design differs from digital

Digital design is an automated flow: synthesize RTL to standard cells, place and route, check timing. Analog design is mostly manual and driven by simulation. The key differences:

- **SPICE simulation, not just logic simulation.** The designer draws a transistor-level schematic and simulates it in a SPICE-class simulator. Open tools exist for this (ngspice is an open-source SPICE simulator, and Xschem is an open-source schematic capture tool that generates SPICE netlists), and commercial tools are standard in industry.
- **Corners (PVT).** A design must work across **process** variation (wafer-to-wafer: fast or slow transistors), **voltage** and **temperature**. Boser's lecture shows an example in which a corner changes V<sub>TH</sub> from 0.3 V (fast) to 0.5 V (slow) and NMOS µC<sub>ox</sub> from 300 to 200 µA/V² (these are illustrative values for a generic 180 nm-class process). Verification repeats for every combination, on the extracted netlist.
- **Random mismatch and Monte Carlo.** Two transistors drawn identically do not behave identically. Boser lists PVT and Monte Carlo analysis as the two verification steps.
- **Manual layout.** Matching and parasitics depend on the shapes drawn, so analog blocks are laid out by hand with symmetrical, interleaved structures. Parasitic capacitance and resistance extracted from the layout are added back into the simulation.
- **Noise and non-linearity are first-class.** In digital design a noise margin is a number you check. In analog design noise sets the resolution.

**Matching.** Perrott's lecture 15 states the area rule for random mismatch: the standard deviation of the threshold-voltage difference of two nearby identical transistors is

**σ(ΔV<sub>T</sub>) ≈ A<sub>VT</sub> / √(W × L)**

where A<sub>VT</sub> is a process constant. The rule goes back to Pelgrom, Duinmaijer and Welbers (IEEE JSSC, October 1989). Boser's lecture lists A<sub>VT</sub> = 5 mV·µm for a typical 180 nm CMOS process.

**Worked example.** A differential pair is built from transistors of W = 10 µm and L = 2 µm, so W × L = 20 µm².

1. σ(ΔV<sub>T</sub>) = 5 mV·µm / √(20 µm²) = 5 / 4.47 = **1.12 mV**.
2. A 3σ spread is 3 × 1.12 = **3.4 mV** of input-referred offset.
3. To halve the offset you need four times the area: W × L = 80 µm² gives 5 / √80 = 0.56 mV.

Better matching costs area quadratically, and the larger device brings more parasitic capacitance and more current for the same speed. That conflict between accuracy, speed and power is the central trade-off of analog design. For a smaller, newer process the value of A<sub>VT</sub> differs, and you must take it from that process's data.

```figure
id: mismatch-vs-area
kind: plot
what: Standard deviation of threshold-voltage mismatch (y axis, 0 to 5 mV) against gate area W × L in µm² (x axis, 1 to 100, log scale) for A_VT = 5 mV·µm. Points marked at 1 µm² (5.0 mV), 20 µm² (1.12 mV) and 80 µm² (0.56 mV). A second labelled axis shows that quadrupling the area halves the mismatch.
teaches: Matching improves only with the square root of area, so better precision is paid for with a lot of silicon.
```

### How much analog does an AI chip designer need?

This is a judgement, not a measured fact. A digital AI chip designer (architect, RTL or physical design engineer) does not usually design these blocks, but needs to:

- read a PHY or PLL datasheet or integration guide, and know which numbers matter: jitter, lock time, supply noise sensitivity, area, power, reach and loss budget;
- budget supply noise, clock jitter and I/O area in the floorplan, and know why analog macros are given quiet supplies and keep-out zones;
- understand which failures are analog in origin (a link that trains at low speed but not at full speed, a clock that works at one temperature, a rail that droops) so that bring-up and debug point to the right team;
- know the vocabulary well enough to ask a mixed-signal engineer a precise question.

Becoming a mixed-signal designer is a different career, with its own path through circuits courses, SPICE practice and an apprenticeship under experienced designers. The career chapter at the end of the course says more about the roles.

## How to read a PLL or SerDes diagram

A block diagram of an analog subsystem is a map of signal flow, with the nature of each signal being the key information.

1. **Find the input and the output.** For a PLL the reference clock enters on the left and the output clock leaves on the right. For a SerDes, the data enters on the transmit side and leaves on the receive side.
2. **Find the feedback path.** A loop drawn back from the output to a comparator (the PFD in a PLL, the phase detector in a CDR) is the part that makes the block self-correcting. The ratio in the feedback path (N in a PLL) usually sets the main specification.
3. **Label every wire's type.** Digital pulses, current, voltage and frequency are all drawn with the same lines. In the PLL, the PFD output is digital pulses, the charge pump turns them into current, the loop filter turns current into a voltage, and the VCO turns voltage into frequency.
4. **Ask where noise enters and how it is filtered.** In the PLL, reference noise passes the loop with a low-pass response (multiplied by N), and VCO noise is high-pass filtered by the loop. In the SerDes, noise enters in the channel and at the receiver input, and the CTLE boosts it along with the signal.
5. **Read the equalizer by its position.** Anything before the channel (FFE) acts on the signal before it is distorted. Anything after (CTLE, DFE) acts on the received waveform.

Reading the PLL of the worked example: 100 MHz reference to the PFD, VCO at 16 GHz, divider by 160 in the feedback path. The first thing you check is whether 16 GHz / 160 equals 100 MHz. It does, so the loop is consistent. Then you ask what limits jitter: the reference (multiplied by 160 in amplitude inside the loop bandwidth) and the VCO (outside it).

## Common mistakes

- **Treating the PLL output as ideal.** A clock has jitter, and the jitter appears in timing budgets and in the SNR of sampling circuits. It is not zero.
- **Forgetting that reference noise is multiplied by N.** A larger divide ratio means more phase noise at the output within the loop bandwidth.
- **Assuming PAM4 is simply faster.** It halves the bandwidth needed but costs at least 9.5 dB of SNR, so it needs FEC, and it moves bit error rates from "essentially never" to "corrected constantly".
- **Thinking an equalizer is free gain.** A CTLE boosts noise together with the signal. A DFE avoids that but can propagate errors.
- **Using the ideal ADC formula for a real system.** 6.02 × N + 1.76 dB is an upper bound for a full-scale sine with quantization noise only. Jitter, thermal noise and distortion all lower the real value.
- **Using the bandgap output as a law of nature.** The result of about 1.2 V is a consequence of cancelling two slopes. The exact output depends on the circuit and its curvature correction.
- **Relying on a single corner or a single Monte Carlo sample.** Analog designs must work across all combinations of process, voltage and temperature, and across the random spread.
- **Ignoring ESD capacitance.** The protection circuit on a high-speed pin is not free. It loads the signal.

## Check yourself

<details><summary>1. A chip has a 50 MHz reference and needs a 12.8 GHz clock from an integer-N PLL. What is N? By how many dB does reference noise rise at the output inside the loop bandwidth, and what loop bandwidth does the factor-of-ten rule of thumb suggest?</summary>

N = 12.8 GHz / 50 MHz = 256. The noise power factor is N², or 20 × log<sub>10</sub>(256) = 48.2 dB. The rule of thumb in Perrott's lecture (bandwidth about one tenth of the reference) gives 50 MHz / 10 = 5 MHz. It is a common design choice, not a requirement.
</details>

<details><summary>2. A designer says "we will run the link as PAM4 so the channel loss is lower". Using 112 Gb/s as the lane rate, find the symbol rate and the Nyquist frequency for NRZ and PAM4, and explain what the designer gives up.</summary>

NRZ: 112 GBd, Nyquist 56 GHz. PAM4: 2 bits per symbol, so 56 GBd, Nyquist 28 GHz. The channel is a low-pass filter, so loss is lower at 28 GHz than at 56 GHz. The cost is eye height: each of three eyes is one third of the NRZ height, a loss of 20 × log<sub>10</sub>(1/3) = 9.5 dB of SNR, plus more for non-linearity. The link then needs stronger equalization and FEC, with the latency and bandwidth overhead they bring.
</details>

<details><summary>3. An ADC samples a 2 GHz tone. The clock has 200 fs rms jitter. What SNR does jitter alone permit, and how many effective bits is that?</summary>

2π × 2 × 10<sup>9</sup> × 200 × 10<sup>−15</sup> = 2.51 × 10<sup>−3</sup>. SNR = −20 × log<sub>10</sub>(2.51 × 10<sup>−3</sup>) = 52.0 dB. ENOB = (52.0 − 1.76) / 6.02 = 8.3 bits. Adding quantization noise of a 12-bit ADC (74 dB) in power would give slightly less than 52 dB, so the clock, not the converter, sets the resolution.
</details>

<details><summary>4. Why does a bandgap reference come out near 1.2 V, and why does it not come out at exactly 1.200 V?</summary>

It sums V<sub>BE</sub> (about 0.65 V, falling about 2 mV/K) and a PTAT voltage scaled so that its rising slope equals 2 mV/K. The zero-slope sum is close to the extrapolated silicon bandgap voltage, which Allen and the Analog Devices text both give as 1.205 V. It is not exactly 1.200 V because V<sub>BE</sub> is not perfectly linear in temperature (curvature), because the real V<sub>BE</sub> depends on the bias current, and because the designer sets the gain to flatten the response at a chosen temperature, which gives values such as the 1.25 V of the worked example or the 1.262 V of Allen's example.
</details>

<details><summary>5. You need the offset of a differential pair to be below 0.5 mV (1σ) in a process with A<sub>VT</sub> = 5 mV·µm. What gate area do you need, and what happens to it if the spec tightens to 0.25 mV?</summary>

σ = A<sub>VT</sub> / √(WL), so √(WL) = 5 / 0.5 = 10 µm and WL = 100 µm². For 0.25 mV, √(WL) = 20 µm, so WL = 400 µm². Halving the mismatch quadruples the area, with a corresponding increase in parasitic capacitance. The mismatch from threshold voltage only is considered here, and the real offset adds the mismatch in current factor.
</details>

<details><summary>6. A new PCIe 6.0 link trains at 32 GT/s but fails at 64 GT/s on a long board trace. List two analog causes and one digital knob you would check.</summary>

Analog: higher channel loss at 16 GHz than the equalizer can undo, so the PAM4 eyes close (eye height is one third of NRZ, so the margin is thinner); and clock jitter or supply noise on the SerDes PLL, which closes the eye horizontally. Digital or configuration: the equalization settings that the link negotiates during training (the transmitter FFE taps requested by the receiver). Other valid answers include a bad via or connector reflection, crosstalk, and a too-high pre-FEC error rate that exceeds what the light FEC can correct.
</details>

## Go deeper

**Read.** For the PLL, Perrott's MIT 6.976 lecture series (listed in the sources, and also available from the CppSim site) goes from the block diagram to phase-noise analysis. For matching, start with the Pelgrom, Duinmaijer and Welbers 1989 paper and the Berkeley EE240B matching notes. For links, the Tektronix note and the DesignCon PAM4 tutorial are the readable starting points.

**Textbooks.** *Design of Analog CMOS Integrated Circuits* by Behzad Razavi is a standard graduate text, and *CMOS Analog Circuit Design* by Allen and Holberg is the book behind the bandgap lecture above. Both are real, widely used books. Choose the chapters on references, oscillators and PLLs.

**Do it.** Install ngspice and Xschem, and simulate a bandgap-style circuit: two diodes with area ratio 8, sweep the temperature from −40 °C to 125 °C and watch the V<sub>BE</sub> and ΔV<sub>BE</sub> slopes match the numbers in this chapter. Then repeat with a Monte Carlo mismatch on the resistors. This is the kind of work an analog designer does every day, and it takes an afternoon.

**Where this goes next.** The next chapter is about tape-out cost and open-source silicon, and the final chapter maps the career roles.
