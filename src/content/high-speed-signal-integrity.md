---
title: "High-speed boards: signal integrity, impedance and power integrity"
summary: When traces become transmission lines, how impedance, reflections, loss, crosstalk and jitter shape a link, how to read an eye diagram, and how a power delivery network is specified from a target impedance.
level: advanced
minutes: 70
prerequisites: [pcb-design-and-reading, signals-and-oscilloscope]
reviewed: 2026-11-27
sources:
  - Wakerly, Transmission Lines, Reflections, and Termination (supplement to Digital Design Principles and Practices, 4th ed.) | https://web.cecs.pdx.edu/~greenwd/xmsnLine_notes.pdf
  - Texas Instruments, LVDS Owner's Manual (SNLA187, 4th edition) | https://www.ti.com/lit/ug/snla187/snla187.pdf
  - Tektronix, Understanding and Applying Time Domain Reflectometry (TDR) Using Real-time Oscilloscopes, primer | https://download.tek.com/document/Understanding-Applying-TDR-Primer_48W-74128-0.pdf
  - Isola 370HR laminate and prepreg data sheet (Dk and Df versus frequency) | https://www.jarnistech.com/wp-content/uploads/2023/10/isola-370hr-datasheet.pdf
  - Texas Instruments application note SWPA222A, Power Delivery Network Analysis (2012), target impedance | https://www.ti.com/lit/an/swpa222a/swpa222a.pdf
  - Skin effect (skin depth of copper versus frequency) | https://en.wikipedia.org/wiki/Skin_effect
  - Rise time (rise time and bandwidth) | https://en.wikipedia.org/wiki/Rise_time
  - PCI Express (per-lane rates by generation) | https://en.wikipedia.org/wiki/PCI_Express
  - High Bandwidth Memory (HBM3 rate and width) | https://en.wikipedia.org/wiki/High_Bandwidth_Memory
  - NVIDIA H100 Tensor Core GPU product page (TDP, memory bandwidth, PCIe), as read 2026-11-27 | https://www.nvidia.com/en-us/data-center/h100/
---

## Why this matters

The slow buses of the previous chapters could be wired with almost any copper. Modern AI hardware cannot. A single HBM3 memory stack, as described by its standard, runs each of 1024 data pins at up to 6.4 Gb/s, which is 6.4 × 1024 / 8 = 819 GB/s per stack. A PCIe 5.0 lane carries 32 GT/s. At these rates a bit lasts 31 to 156 picoseconds, a trace is longer than the bit is wide, and every bend, via and connector reshapes the signal. At the same time the processor behind the links is supplied with hundreds of amperes at about a volt (a part with a 700 W TDP, such as the H100 SXM product page lists, draws 875 A if its core rail is at an assumed 0.8 V), and the supply must stay inside a few percent while the load changes in nanoseconds.

Signal integrity (SI) is the study of whether a signal arrives intact, and power integrity (PI) of whether the supply stays clean. Together they decide whether a board works, how many layers it needs and what the package pins look like. Chip designers meet the same issues inside the chip: long on-die wires, the on-die power grid, and the I/O circuits (PHYs) that drive these board links and have equalisation built into them.

This chapter assumes you can use an oscilloscope, understand rise time and bandwidth, and can read a board layout. It teaches only formulas that come from the sources listed or are standard textbook results (and says which), marks rules of thumb as such, and says where a field solver or a vendor's guidelines must replace the formulas.

## What you will be able to do

- Decide whether a trace must be treated as a transmission line, and compute its delay.
- Compute a reflection coefficient and draw the bounce diagram for a source, a line and a load.
- Choose a termination, and estimate the trace width for a target impedance from a stack-up.
- Explain differential signalling, return paths and why vias, stubs and plane gaps matter.
- Describe skin and dielectric loss, equalisation, crosstalk and jitter, and read an eye diagram.
- Compute a PDN target impedance and a first decoupling plan, and judge IR drop and ground bounce.
- Name the EMI risks at an introductory level and the countermeasures.

## Core ideas

### When a wire is not just a wire

A signal on a wire moves at a finite speed, a fraction of the speed of light. In the dielectric of a printed circuit board it travels at c / √ε<sub>r</sub>, where ε<sub>r</sub> is the relative permittivity of the material around the trace and c = 299.8 mm/ns (definitional). The data sheet of one FR-4 laminate (Isola 370HR) lists ε<sub>r</sub> = 4.17 at 1 GHz and 4.04 at 2 GHz, both at 50 % resin. For a trace completely surrounded by that material, a **stripline**, the delay per unit length is √ε<sub>r</sub> / c: with ε<sub>r</sub> = 4.04, 6.70 ps/mm or 170 ps per inch. A **microstrip**, a trace on the outer layer with air above it, is faster, because part of its field is in air. Wakerly's notes say the same thing in round numbers, 1.5 to 2 ns per foot for wire.

A signal edge has a **rise time** t<sub>r</sub>. A 10 % to 90 % rise time and the bandwidth of a first-order system are related by BW ≈ 0.35 / t<sub>r</sub>, so a 1 ns edge has about 350 MHz of bandwidth and a 100 ps edge about 3.5 GHz. If the delay of the trace is short compared with the rise time, the whole trace changes voltage almost together, and a lumped model (a wire) works. If the delay is comparable, the trace is a **transmission line**: a pair of conductors, the signal trace and its return path, that carry a wave and must be analysed as such. Wakerly describes the effect this way: the significant changes occur during about 2T after an output switches, where T is the one-way delay, and they matter once 2T is not much shorter than the transition time. A common rule of thumb says to start treating a trace as a transmission line when its one-way delay exceeds a fraction of the rise time, with fractions from one half down to one sixth quoted, depending on how much distortion you accept. It is a guide, not a law. With 170 ps/in, a 1 ns edge makes any trace longer than about 1 inch (at one sixth) to 3 inches (at one half) a transmission line, and a 100 ps edge makes it any trace over a tenth of that. Note that what matters is the *edge rate* and not the clock frequency: a slow clock with a fast driver still has fast edges.

### Characteristic impedance and reflections

A transmission line has a **characteristic impedance** Z<sub>0</sub>, the ratio of voltage to current of a wave travelling on it. For a lossless line it is √(L/C) in terms of the inductance and capacitance per unit length (the Tektronix TDR primer gives this). It is not a resistance you can measure with a meter and it is not a property of the length: a 1 cm trace and a 1 m trace of the same cross-section have the same Z<sub>0</sub>. A wave launched into the line sees Z<sub>0</sub> as if it were a resistor. When the source has output resistance R<sub>s</sub>, the launched voltage is V<sub>src</sub> × Z<sub>0</sub> / (R<sub>s</sub> + Z<sub>0</sub>), a voltage divider, as in Wakerly.

When the wave reaches a change of impedance, such as the end of the line with a load Z<sub>L</sub>, part of it is reflected. The **reflection coefficient** is

ρ = (Z<sub>L</sub> − Z<sub>0</sub>) / (Z<sub>L</sub> + Z<sub>0</sub>)

so that the reflected wave has amplitude ρ times the incident wave. Three cases follow, all of them in Wakerly: a matched load (Z<sub>L</sub> = Z<sub>0</sub>) gives ρ = 0, with no reflection; a short circuit gives ρ = −1, with a reflection of equal size and opposite sign; an open circuit gives ρ = +1, with a reflection of the same sign. The source end has its own reflection coefficient ρ<sub>s</sub> = (R<sub>s</sub> − Z<sub>0</sub>) / (R<sub>s</sub> + Z<sub>0</sub>) for waves coming back to it. The voltage at any point is the sum of all waves that have passed it so far (superposition).

The Tektronix primer reverses the formula to measure impedance: Z = Z<sub>0</sub> (1 + ρ) / (1 − ρ), and uses the timing of the reflection to locate the discontinuity. That is **time-domain reflectometry** (TDR): send a fast step into the line, and the reflections show impedance changes along it and where they are.

**Worked example 1: a driver, a 50 Ω line and an open receiver.** A 3.3 V driver with a total output resistance of 20 Ω drives a 50 Ω line with a high-impedance receiver (ρ<sub>L</sub> ≈ +1). One-way delay is T.

- Launched wave: 3.3 × 50 / (20 + 50) = 2.357 V.
- Source reflection coefficient: ρ<sub>s</sub> = (20 − 50) / (20 + 50) = −0.429. Load: ρ<sub>L</sub> = +1.
- At the receiver at time T, the incident wave and its full reflection add: 2 × 2.357 = 4.714 V, 43 % above the 3.3 V supply. That is overshoot, and it would forward-bias the receiver's input protection diodes.
- The reflected wave of 2.357 V returns to the source at 2T and is reflected with ρ<sub>s</sub>: −1.010 V. At 3T that wave reaches the receiver and doubles: the receiver voltage falls to 4.714 − 2.020 = 2.694 V, below the 3.3 V final value (undershoot).
- The receiver voltages at T, 3T, 5T, 7T and 9T are 4.714, 2.694, 3.560, 3.189 and 3.348 V, converging on 3.3 V. This is ringing, a damped oscillation with period 4T.

Now compare a series-terminated driver whose total output resistance (driver plus an added resistor) is 50 Ω, equal to Z<sub>0</sub>. The launched wave is 1.65 V. The receiver doubles it to 3.3 V at time T. The reflection returns to the source at 2T and, because ρ<sub>s</sub> = 0, is absorbed. The receiver sees one clean edge, with no ringing. The cost: a receiver mid-line sees a 1.65 V plateau for a time T before the reflection arrives, which is why series termination suits point-to-point links.

With R<sub>s</sub> = 100 Ω the launched wave is 1.1 V, ρ<sub>s</sub> = +0.333, and the receiver climbs 2.2, 2.93, 3.18, 3.26, 3.29 V towards 3.3 V in a staircase, slowly, but without overshoot. The edge is slowed.

```figure
id: bounce-diagram-lattice
kind: waveform
what: A lattice (bounce) diagram and the matching voltage waveforms for Worked example 1. Left, a diagram with the source at the left, the receiver at the right, time running downward in units of T, and zig-zag arrows labelled with wave amplitudes (2.357 V launched, 2.357 V reflected at the receiver, -1.010 V reflected at the source, -1.010 V again at the receiver, and so on). Right, two voltage-versus-time plots on a shared time axis - receiver voltage steps through 4.714, 2.694, 3.560, 3.189, 3.348 V converging on 3.3 V (for Rs = 20 ohms), and the series-terminated case (Rs = 50 ohms) with a single clean step to 3.3 V at time T.
teaches: How reflections accumulate, why a mismatched source rings, and how matching the source resistance to Z0 gives a clean edge.
```

**Termination.** The cure for reflections is to absorb the wave at one end. **Series (source) termination** adds a resistor at the driver so that driver resistance plus resistor equals Z<sub>0</sub>, as above. **Parallel (end) termination** puts a resistor equal to Z<sub>0</sub> at the receiver, to ground or to a bias voltage: the wave is absorbed in full, and the price is a continuous DC current when the line is high or low (with 3.3 V across 50 Ω, 66 mA), which is why it is rare for CMOS and is the standard for current-mode links such as LVDS. Wakerly's notes discuss both, and also Thévenin terminations (a resistor pair that sets the termination voltage).

### Controlled impedance and stack-up

On a board, Z<sub>0</sub> is set by the trace geometry and the dielectric. The two main structures are the **microstrip** (a trace on an outer layer above one reference plane) and the **stripline** (a trace on an inner layer between two planes). The TI LVDS Owner's Manual gives the standard approximate formulas (they are curve fits; every board shop and field solver gives better numbers for a real stack-up):

- Microstrip: Z<sub>0</sub> = 87 / √(ε<sub>r</sub> + 1.41) × ln [5.98 H / (0.8 W + T)]
- Differential microstrip (edge-coupled): Z<sub>diff</sub> = 2 × Z<sub>0</sub> × [1 − 0.48 × e<sup>−0.96 S/H</sup>]

where H is the dielectric height between the trace and the plane, W the trace width, T the copper thickness and S the spacing between the two traces of a pair, with ε<sub>r</sub> the permittivity, and all lengths in the same units. The manual also gives a stripline formula and states that the sum of the odd-mode impedances of the two lines is the differential impedance.

**Worked example 2: widths for 50 Ω and 100 Ω.** Take a 1 oz outer layer (T = 0.035 mm), ε<sub>r</sub> = 4.2 (near Isola's 1 GHz value; use your fabricator's number) and a dielectric height H = 0.1 mm to the reference plane.

- Single-ended 50 Ω: solving the microstrip formula gives W = 0.148 mm (check: ln[5.98 × 0.1 / (0.8 × 0.148 + 0.035)] = ln(3.89) = 1.36, and 87 / √5.61 = 36.7, giving 50.0 Ω).
- With H = 0.2 mm the same formula gives W = 0.34 mm, and with H = 0.3 mm, W = 0.53 mm. The width for a given impedance scales with the height above the plane, so the stack-up sets the trace width.
- Differential 100 Ω with H = 0.1 mm: try W = 0.12 mm and S = 0.15 mm. Z<sub>0</sub> = 55.8 Ω, so Z<sub>diff</sub> = 2 × 55.8 × [1 − 0.48 × e<sup>−0.96 × 1.5</sup>] = 98.9 Ω. Close to the target.
- Compare with the fabricator limits from the PCB chapter: the 0.12 mm trace and 0.15 mm spacing are above the 0.09 to 0.10 mm minimums, so they are feasible, but there is little margin. A thicker dielectric allows wider, more manufacturable traces.

A fabricator that offers **impedance control** adjusts widths to a requested impedance with a typical tolerance and verifies with coupons, using its own field solver and its measured dielectric constant; you provide the stack-up and the target (for example "50 Ω single-ended, 90 or 100 Ω differential"). The key lessons: the stack-up must be chosen before routing, each signal layer needs an adjacent solid reference plane, and the geometry must be kept uniform along the length, since a change in width or spacing is a change in impedance.

```figure
id: microstrip-stripline-cross-section
kind: diagram
what: Two cross-sections side by side. Left, a microstrip - a copper trace of width W and thickness T on a dielectric of height H above a ground plane, with air above and field lines drawn partly in air and partly in the dielectric. Right, a stripline - a trace inside the dielectric between two ground planes at distance H above and below, field lines entirely in dielectric. Below each, the formula from the TI LVDS manual. An inset shows an edge-coupled differential pair with spacing S and the 2 x Z0 x (1 - 0.48 exp(-0.96 S/H)) formula, with the worked numbers W = 0.12 mm, S = 0.15 mm, H = 0.1 mm, T = 0.035 mm.
teaches: What microstrip and stripline are, which dimensions set the impedance, and why a differential pair's spacing matters.
```

### Differential signalling and return paths

**Differential signalling** sends each bit as the difference between two wires of a pair, which carry equal and opposite signals. The receiver responds to the difference, so noise that appears equally on both wires (common-mode noise) cancels. TI's manual lists the benefits: the always-on current source avoids switching spikes, the two adjacent lines pick up the same noise, and because the equal currents flow in opposite directions the emitted EMI is minimised. As a concrete case, an **LVDS** (low-voltage differential signalling, TIA/EIA-644) driver has a nominal 3.5 mA current source, and the entire current flows through the 100 Ω termination at the receiver, giving a nominal 350 mV (3.5 mA × 100 Ω) across the receiver inputs. The receiver threshold is 100 mV or less, and works over a common-mode range from 0 V to 2.4 V. PCIe, the DDR family's clocks and strobes, and the high-speed links of an AI accelerator use their own differential electrical standards, but the principle is the same.

Practical consequences for layout: keep the two traces of a pair the same length (TI's manual notes, for twisted-pair cables, that skew within a pair converts between differential and common mode and increases loss at high frequency, and the same reasoning applies to board pairs), keep the width and spacing uniform, and keep the pair symmetric. A tightly coupled pair (S less than 2W in the manual's terms) has its impedance set partly by the coupling between the traces.

**Return paths.** Every signal current needs a return current. For a trace over a plane at high frequency the return current flows in the plane directly under the trace, because that path has the least inductance. This is why a **plane gap** under a fast trace is harmful: the return current must go around the gap, the loop area grows, the impedance seen by the signal changes, and the radiation rises. The same logic applies when a signal changes layers through a via: its return current must also change reference planes, and a ground via placed next to the signal via gives the return current a short path. Where two reference planes are at different voltages, the return current jumps via the capacitance between planes or via decoupling capacitors.

### Vias, connectors and other discontinuities

Anything that changes the geometry changes the impedance, and each discontinuity reflects a little. The TI manual notes that the barrel of a via behaves like an inductor and its pads and anti-pads like capacitors. For a signal that enters on the top layer and leaves on an inner layer, the unused part of the barrel below is a **via stub**, which adds parasitic capacitance and reduces bandwidth. Stubs are removed by **back-drilling** (the manual calls it counter-boring: precisely drilling out the unused portion) or avoided by using buried vias. In a backplane the manual describes long vias with large holes (about 26 mil diameter) in a board 0.15 to 0.2 inch thick with 10 to 20 layers as a notorious contributor to bandwidth loss and crosstalk, and states that crosstalk is usually the factor that limits the maximum data rate of a backplane. Connectors, package pins, AC-coupling capacitors and pads add similar bumps. The design rule is to minimise the number of transitions, keep each one electrically small, and simulate the important ones.

```figure
id: via-stub-and-return-path
kind: diagram
what: A cross-section of a 6-layer board with a signal entering on the top layer, passing through a plated via to layer 3, and continuing as a stripline. The unused barrel below layer 3 is shaded as the via stub, with the back-drill removing it in a second copy of the drawing. Two ground vias beside the signal via carry return current between reference planes, shown as dashed arrows. A top-view inset shows a clock trace crossing a slot in the ground plane, with the return current (dashed) detouring around the slot.
teaches: What a via stub is and how back-drilling removes it, why return current needs a path next to the signal via, and why plane gaps break return paths.
```

### Loss: skin effect, dielectric loss and equalisation

A trace attenuates the signal, and the attenuation grows with frequency. The two mechanisms, as the TI manual describes them, are **skin loss** and **dielectric loss**. The skin effect pushes high-frequency current to the surface of the conductor, so the effective resistance rises with the square root of frequency. The skin depth of copper is δ = √(ρ / (π f μ<sub>0</sub>)); with ρ = 1.68 × 10<sup>−8</sup> Ω·m it is 65 µm at 1 MHz and 2.06 µm at 1 GHz (the Wikipedia table gives 65.2 µm and 2.06 µm), and by 16 GHz it is 0.52 µm, a small fraction of the 35 µm copper thickness. Dielectric loss comes from the insulator absorbing energy, and it is proportional to frequency. The manual says that below roughly 1 GHz skin loss dominates and above that dielectric loss dominates, and that dielectric loss is more important in PCB traces while skin loss dominates in cables.

A standard approximation for dielectric loss is α = π f √ε<sub>r</sub> tan δ / c nepers per metre, where tan δ is the loss tangent ("Df" on data sheets). It is the textbook TEM-line formula and it ignores conductor loss and dispersion. With the Isola 370HR figures at 5 GHz (ε<sub>r</sub> = 3.92, Df = 0.025), this gives 2.59 Np/m, or 22.5 dB/m, which is 0.57 dB per inch. At 10 GHz it doubles to 1.14 dB per inch. Note that the same data sheet shows that Df is not constant: it rises from 0.0161 at 1 GHz to 0.0250 at 5 GHz, and ε<sub>r</sub> falls from 4.17 to 3.92, so a single number for "FR-4" is not enough. A 10-inch trace at 10 GHz would then lose about 11 dB from the dielectric alone, before conductor, via and connector losses (this is an estimate; vendors give measured loss for their stack-ups).

Why does this matter for the *shape* of a bit? A bit is a pulse with high-frequency content. If the channel attenuates high frequencies more than low ones, the edges slow, and the energy of a bit spreads into the following bits: **inter-symbol interference** (ISI). The remedy is to compensate for the loss with **equalisation**. The TI manual describes two techniques. **Pre-emphasis** (or de-emphasis) is applied at the transmitter, boosting the transitions (the high-frequency content) relative to the settled level, expressed as 20 log<sub>10</sub>(A/B), where A is the peak-to-peak amplitude on a transition and B the settled amplitude. **Receiver equalisation** applies a frequency-dependent gain at the receiver. Together they flatten the channel's response so that the eye at the receiver opens. Modern serial links also run adaptive equalisers; the analog and mixed-signal chapter shows how a SerDes does this. The other tool is a better board material with a lower Df, which costs more.

**Symbol rate and Nyquist frequency.** For a stream of NRZ bits (two levels), the fastest pattern 1010… is a square wave at half the bit rate, the Nyquist frequency (definitional): a 10 Gb/s link has its fundamental at 5 GHz, a 32 GT/s PCIe 5.0 lane at 16 GHz. PCIe 6.0 reaches 64 GT/s with **PAM4** signalling (four levels, two bits per symbol), which keeps the symbol rate at 32 Gbaud and the Nyquist frequency at 16 GHz, at the cost of three smaller eyes stacked vertically and thus much less voltage margin.

### Crosstalk

**Crosstalk** is unwanted coupling from one signal (the aggressor) to its neighbour (the victim) through mutual capacitance and mutual inductance. It appears as **near-end crosstalk** (NEXT), seen at the end of the victim nearest the aggressor's driver, and **far-end crosstalk** (FEXT), seen at the far end. TI's manual lists it among the contributors to periodic jitter. Qualitatively: coupling falls as the spacing between traces grows relative to the height above the reference plane (the field stays tight to the plane), it grows with the length over which the traces run in parallel and with faster edges, and a continuous reference plane helps. Rules of thumb such as "space traces at least three times the trace width" are used for first-pass layout and are not laws; high-speed channels are checked with simulation.

### Jitter and eye diagrams

The receiver samples each bit at a clock edge. **Jitter** is the deviation of an edge from its ideal time. TI's manual splits it into **deterministic jitter** (DJ), which is bounded and comes from systematic sources such as ISI, crosstalk and supply noise, and **random jitter** (RJ), which comes from thermal and shot noise, has a Gaussian distribution and is therefore unbounded; its peak-to-peak value grows with the number of bits observed, so it is quoted in rms or at a stated bit error rate (BER). **Total jitter** at a given BER is the sum of the two parts in the sense of the manual's histogram.

The **unit interval** (UI) is the duration of one bit: 100 ps at 10 Gb/s, 156 ps for an HBM3 pin at 6.4 Gb/s and 31.25 ps for a PCIe 5.0 lane. A jitter budget is expressed as a fraction of a UI.

An **eye diagram** overlays many bit periods of a waveform, with the oscilloscope triggered on the bit clock and the time axis two bits wide, so that every possible transition is drawn on the same screen. The result looks like an eye.

```figure
id: eye-diagram-annotated
kind: waveform
what: A single annotated eye diagram at 10 Gb/s (unit interval 100 ps) on a time axis of two UIs wide (-100 to +100 ps) and a voltage axis of -200 to +200 mV. The eye is bounded above and below by the traces for consecutive 1s and consecutive 0s and crossed by the rising and falling edges, which meet at two crossing points. Labels - eye height (200 mV at the centre), eye width (60 ps at the decision threshold), the crossing points showing jitter spread (20 ps wide, DJ), the rise time, overshoot and ringing on the flat parts, and a hexagonal eye mask (a no-go region) in the centre. A second panel shows the same eye after 10 inches of lossy trace - smaller and closed to 100 mV height and 40 ps width - and a third after equalisation, reopened.
teaches: How to read an eye - height for voltage margin, width for timing margin, spread at the crossings for jitter - and how loss closes it and equalisation reopens it.
```

## How to read an eye diagram

1. **Know the setup.** Check the bit rate (hence the UI), the data pattern (PRBS-7, PRBS-31 or the standard's compliance pattern), the number of bits captured, the probe point (transmitter pins, the far end, after a fixture) and the bandwidth of the scope. A different pattern gives a different eye.
2. **Find the opening.** The open area in the middle is where the receiver can sample correctly. **Eye height** is the vertical opening at the sampling point, which is the voltage margin, and **eye width** is the horizontal opening at the decision threshold, which is the timing margin. A bigger opening means more margin.
3. **Read the crossings.** The two points where rising and falling edges cross show the timing spread. Thick, smeared crossings mean high jitter; their width, in ps, divided by the UI is the jitter as a fraction of a UI.
4. **Read the shape.** Slow edges and a rounded eye mean loss or limited bandwidth. Several distinct levels on the flat parts mean ISI. Ripples and overshoot on the flat parts mean reflections or ringing. A thick top and bottom means noise.
5. **Compare with the mask.** Standards such as InfiniBand and PCIe define an **eye mask**, a polygon in voltage and time. TI's manual describes it as a window which, placed in the eye, shows whether there is enough voltage and timing margin. The eye passes if no samples land inside the polygon.
6. **Be careful about the pattern and sample count.** TI's manual points out that the worst-case run lengths in long patterns appear rarely: a PRBS-31 pattern repeats only every 2<sup>31</sup> bits, which at 3.125 Gb/s is 320 ps × 2<sup>31</sup> = 0.687 s, so a quick eye misses its worst case. In the manual's measurements a PRBS-31 pattern closed the eye by an additional 60 mV vertically and 83 ps horizontally compared with the K28.5 pattern of 8b/10b coding. For rare events the **bathtub curve** (BER against the sampling time across the eye) is the statistical alternative to a picture.

### Power integrity

A supply that is perfect at DC is not perfect at 100 MHz. The **power delivery network** (PDN) runs from the regulator through bulk capacitors, board planes, decoupling capacitors, package and finally the on-die grid to the transistors. A load that draws a step of current ΔI through a network of impedance Z produces a voltage disturbance ΔV = Z × ΔI. The PDN design problem is therefore to keep |Z| below a target at every frequency at which the load draws current.

The **target impedance**, in its simplest form, is Z<sub>target</sub> = (allowed ripple voltage) / (transient current step) = V<sub>rail</sub> × ripple fraction / ΔI. TI's PDN application note SWPA222A writes it as V × %ripple / (0.5 × I<sub>max,transient</sub>), taking the step to be half the maximum transient current, and keeps the impedance below that value from DC to a frequency F<sub>MAX</sub>, beyond which adding more capacitors does not help because planar spreading inductance and package inductance dominate. The flat target is a convention. Real impedance profiles have peaks (antiresonances between capacitor groups), and a peak can exceed the target at some frequency even when the average is below it.

**Worked example 3: the PDN of a 700 W accelerator (illustrative numbers).** NVIDIA's H100 page lists a TDP of up to 700 W for the SXM version. Assume, for the exercise only, that the core rail is 0.8 V and the allowed ripple is 5 % (neither is published here):

1. Current: 700 W / 0.8 V = 875 A.
2. Target impedance using TI's step of half the current: 0.8 × 0.05 / (0.5 × 875) = 91 µΩ. If the whole 875 A could step, it would be 46 µΩ.
3. DC budget: 5 % of 0.8 V is 40 mV, so the total resistance from regulator to die must be below 40 mV / 875 A = 46 µΩ. With 1 oz copper at 0.48 mΩ per square (from the PCB chapter), that is only 0.095 squares of a single layer: the path must be extremely wide and short, with many layers in parallel, which is why such processors are fed by regulators placed close to the package, and why power delivery sets so much of the package and board design.
4. Capacitor inductance: above its self-resonant frequency a capacitor looks like an inductor. A capacitor with 1 nH of mounted loop inductance has |Z| = 2πf L, which is 0.63 Ω at 100 MHz. A 10 µF capacitor with 1 nH resonates at 1/(2π√(LC)) = 1.6 MHz, and a 100 nF capacitor with 1 nH at 15.9 MHz. To reach 91 µΩ at 10 MHz you would need a total inductance of 91 µΩ / (2π × 10 MHz) = 1.46 pH, and so about 1 nH / 1.46 pH ≈ 690 such capacitors in parallel (ignoring plane inductance and package inductance, which matter as much). That is why accelerator boards are covered in hundreds of capacitors, and why above some tens of MHz the capacitance must be on the package and on the die.

This leads to the **decoupling hierarchy**: bulk capacitors (large values, slow, handling the low frequencies from the regulator's bandwidth upward), mid-value ceramics on the board (hundreds of nF to µF), small ceramics close to the package (tens of nF), then package capacitance and finally on-die capacitance and the intrinsic capacitance of the circuits. Each level covers a band of frequencies and the next level takes over; the resonances where levels hand over are the peaks to watch. Your placement rules from the PCB chapter (short loops, vias adjacent to pads, plane pairs close together) are the means of reducing the inductance.

**Ground bounce and simultaneous switching noise.** When many outputs switch together, their combined current changes fast through the shared inductance of the package pins and ground return, producing V = L di/dt. For eight outputs each switching 10 mA in 2 ns through a shared 3 nH (assumed, illustrative values): di/dt = 80 mA / 2 ns = 4 × 10<sup>7</sup> A/s, and V = 3 nH × 4 × 10<sup>7</sup> A/s = 0.12 V of bounce on the local ground, which a quiet output sees as noise. Remedies: more supply and ground pins, lower inductance connections, slower edges where speed is not needed, staggered switching and local decoupling.

```figure
id: pdn-impedance-profile
kind: plot
what: A log-log plot of PDN impedance magnitude (y axis, 10 microhm to 10 ohm) against frequency (x axis, 1 kHz to 1 GHz). A flat horizontal line marks the target impedance (91 microhm). The measured-style curve starts low at the regulator's resistance, rises where the regulator's loop gives way, dips at the self-resonant frequency of the bulk capacitors (about 1.6 MHz for 10 microfarad with 1 nH), has an antiresonance peak where the bulk and ceramic groups meet, dips again near 16 MHz for the 100 nF group, and rises as an inductance (2 pi f L) at high frequency. The band where the curve is below the target is shaded green and the band above it, to the right, is labelled "package and die decoupling must cover this".
teaches: How the decoupling hierarchy shapes the PDN impedance, where antiresonance peaks come from, and why capacitors on the board alone cannot reach the target at high frequency.
```

### EMI and EMC at an introduction level

A circuit that carries fast current loops is a transmitter. **EMI** (electromagnetic interference) is unwanted emission or susceptibility; **EMC** (electromagnetic compatibility) is the discipline of making a product neither disturb others nor be disturbed by them. Products are tested against regulatory emission limits before sale, so it is a gate on shipping, not an option. The usual sources are current loops with large area, clock harmonics (a fast edge contains energy at many multiples of the clock frequency) and **common-mode currents** on cables, which are the equal-direction currents that radiate efficiently. The countermeasures follow from the rest of this chapter: small loops over unbroken reference planes, differential signalling with tight coupling (TI notes that equal and opposite currents minimise emission), slowing edges to what is needed, filtering and decoupling the supplies, controlling the common-mode current on cables with ferrite or filters, shielding, and techniques like spread-spectrum clocking that spread a clock's energy over a band. Pre-compliance scans during development catch problems when they are cheap to fix.

## Where this shows up in AI systems

- **HBM.** Each stack presents 1024 data pins at up to 6.4 Gb/s (HBM3), so 819 GB/s per stack. The stack sits next to the processor on a silicon interposer: the links are only millimetres long and the many wires are why a package substrate or interposer, not a PCB, carries them. The same ideas (impedance, loss, crosstalk between thousands of neighbouring wires) apply at much smaller dimensions.
- **PCIe and chip-to-chip links.** PCIe 5.0 is 32 GT/s per lane and PCIe 6.0 is 64 GT/s with PAM4 (per the PCI Express article); a 16-lane PCIe 5.0 link is 32 × 16 / 8 = 64 GB/s per direction before encoding overhead, consistent with the 128 GB/s listed for PCIe Gen5 on the H100 page if that figure counts both directions. These run over the board traces, connectors and cables treated above, with equalisation in the transceivers.
- **DDR memory** (parallel buses with strobes at several gigabits per second per pin) needs length matching and termination.
- **Power delivery.** The 875 A example above is a design driver for the whole board and package, and the chapter on power, heat and efficiency continues from it.
- **On-die and in-package.** The same equations hold inside chips and packages at smaller scales, and the PDN extends down onto the die.

Numbers in this section are published as stated in the cited sources on the read date (2026-11-27), and product specifications change.

## Common mistakes

- **Judging by clock frequency.** The edge rate matters. A 10 MHz signal with a 500 ps edge is a transmission-line problem.
- **Assuming that a resistor termination always cures ringing.** Wrong value, wrong place (far from the end), or a stub ahead of the termination all leave reflections.
- **Routing over a plane gap or changing reference planes** without a nearby return via.
- **Leaving long via stubs on fast links** and then wondering why the eye closes.
- **Using one dielectric constant for all frequencies.** ε<sub>r</sub> and Df of FR-4 vary with frequency and with resin content, as the data sheet table shows.
- **Matching the lengths of a pair to the wrong reference.** Skew inside a pair matters more than the length difference between pairs for some links, and the reverse for others. Follow the standard's rules.
- **Reading an eye with the wrong pattern, or too few samples,** so that the worst case never appears.
- **Equating decoupling capacitor value with effectiveness.** A larger capacitor in the same package has higher inductance or the same; what matters is the loop inductance, set by placement and vias.
- **Setting a PDN target on DC resistance only.** The transient current causes drops through inductance as well as resistance.
- **Treating the formulas here as exact.** They are approximations that are good for planning. Final numbers come from the fabricator's stack-up and a field solver.

## Check yourself

<details><summary>1. A 5 V logic driver with 30 Ω output resistance drives a 75 Ω line ending in an open (high-impedance) input. What are the launched wave, the source reflection coefficient and the first voltage the receiver sees?</summary>

Launched wave: 5 × 75 / (30 + 75) = 3.571 V. The source reflection coefficient is (30 − 75) / (30 + 75) = −0.429. The open end reflects with ρ = +1, so the receiver first sees 2 × 3.571 = 7.14 V, which is 43 % above the 5 V supply, and would turn on the input protection diode. At time 3T the reflected wave, −0.429 × 3.571 = −1.531 V, doubles at the receiver and pulls it to 7.14 − 3.06 = 4.08 V, below the 5 V final value, so the line rings.
</details>

<details><summary>2. A signal has a 200 ps rise time on FR-4 stripline (170 ps per inch). Taking the transmission-line threshold as one-way delay equal to one sixth of the rise time, how long can an unterminated trace be before you must treat it as a transmission line?</summary>

One sixth of 200 ps is 33.3 ps. At 170 ps per inch that is 33.3 / 170 = 0.196 inch, or about 5 mm. That is short. It is a conservative rule of thumb (the threshold factor is not a law), but it shows that with 200 ps edges nearly every trace on a board needs the transmission-line view.
</details>

<details><summary>3. A designer needs a 50 Ω microstrip on a board whose top dielectric is 0.2 mm thick (ε<sub>r</sub> = 4.2, 1 oz copper). Using the TI formula, estimate the width. Why is the answer a larger number than for the 0.1 mm dielectric?</summary>

With H = 0.2 mm and T = 0.035 mm, the solution of 87 / √5.61 × ln[5.98 × 0.2 / (0.8 W + 0.035)] = 50 is W ≈ 0.34 mm (the worked example gives 0.148 mm for H = 0.1 mm). The impedance depends on the capacitance per unit length between trace and plane, which is set roughly by W/H. Raising the dielectric height reduces the capacitance per unit width, so the trace must be wider to restore it to the capacitance that gives 50 Ω. The result is only approximate; the fabricator's solver should confirm it.
</details>

<details><summary>4. A 10 Gb/s link on FR-4 has an eye that is fully open at the transmitter and nearly closed after 15 inches, with the edges looking slow and rounded. What is the likely cause, what extra symptom would you expect from reflections instead, and what are two fixes?</summary>

Slow, rounded edges and a closed eye that gets worse with length point to frequency-dependent loss (skin and dielectric loss) producing ISI. At the 5 GHz Nyquist frequency, loss of about 0.57 dB per inch from the dielectric alone (the Isola numbers at 5 GHz) means 15 inches lose roughly 8.6 dB before conductor, via and connector losses. Reflections instead show as overshoot, undershoot and ripples on the flat parts, and as distortion that does not grow steadily with length. Fixes: add pre-emphasis at the transmitter or equalisation at the receiver, shorten the trace, or use a lower-loss laminate (smaller Df).
</details>

<details><summary>5. A processor rail is 1.0 V with a 3 % ripple budget and a load step of 40 A. What is the target impedance, and how many 1 nH capacitors in parallel are needed to hold it at 20 MHz, ignoring everything else?</summary>

Z<sub>target</sub> = 1.0 × 0.03 / 40 = 0.75 mΩ. At 20 MHz one 1 nH loop has |Z| = 2π × 20 × 10<sup>6</sup> × 10<sup>−9</sup> = 0.126 Ω. To get 0.75 mΩ you need 0.126 / 0.00075 = 168 in parallel. This is a lower bound, since the plane and package inductance add to the loop and make the count larger.
</details>

<details><summary>6. You capture an eye diagram on a 3.125 Gb/s link with a pattern generator in a few seconds and it looks fine. Why might the link still fail in service, and what would you do?</summary>

The eye holds only the bit sequences that occurred. A long pseudo-random pattern like PRBS-31 has its longest runs rarely, once per 2<sup>31</sup> bits, which at 3.125 Gb/s is 0.687 s, so a short capture misses the worst case for ISI. TI's measurements show PRBS-31 closing the eye by an additional 60 mV and 83 ps relative to K28.5. Also, a BER of 10<sup>−12</sup> concerns random jitter in the far tails of its Gaussian distribution, which a short capture does not reach. Capture long enough, use the compliance pattern and mask for the standard, and use a bathtub curve or BERT scan for the statistical margin.
</details>

## Go deeper

**Measure it.** If you have access to a scope with 1 GHz or more of bandwidth, put a 10 cm and a 1 m coax cable of the same type in turn on a fast edge from a function generator, once with a 50 Ω termination at the far end and once without. Compare the ringing against the bounce diagram in the worked example. A TDR measurement on a PCB test coupon with a step source (the Tektronix primer explains the method) shows the impedance of your traces directly.

**Simulate it.** Free tools such as KiCad's built-in calculator and the SPICE-based ngspice with lossless transmission-line elements let you reproduce Worked example 1. For stack-ups, use your fabricator's impedance calculator or a free 2D field solver, and compare with the formulas here.

**Read the sources.** The TI LVDS Owner's Manual (SNLA187) is long but readable, and its chapters on PCB layout, jitter and signal conditioning go with this chapter. Wakerly's transmission-line notes are the shortest rigorous introduction to reflections. Books in this field are the standard references: Howard Johnson and Martin Graham, *High-Speed Digital Design: A Handbook of Black Magic*, and Eric Bogatin, *Signal and Power Integrity — Simplified*. For PDN design, the classic paper is L. D. Smith et al., "Power distribution system design methodology and capacitor selection for modern CMOS technology" (IEEE Transactions on Advanced Packaging, 1999), which introduced the target-impedance method.

**Where this goes next.** The chapter on debugging and bring-up uses scopes and TDR to find these faults on a real board. The chapter on analog and mixed-signal blocks covers SerDes, equalisers and PLLs that live behind these channels. The advanced-packaging chapter returns to these issues for interposers and die-to-die links, and the chapters on memory systems and on interconnect cover HBM and chip-to-chip links as system components.
