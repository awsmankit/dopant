---
title: "High-speed boards: signal integrity, impedance and power integrity"
summary: When traces become transmission lines, how impedance, reflections, loss, crosstalk and jitter shape a link, how to read an eye diagram, and how a power delivery network is specified from a target impedance.
level: advanced
minutes: 35
format: lessons
prerequisites: [pcb-design-and-reading, signals-and-oscilloscope]
needs:
  - rise time and bandwidth | signals-and-oscilloscope
  - impedance | capacitors-inductors-rc
  - layers and traces of a board | pcb-design-and-reading
reviewed: 2026-11-29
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

An HBM3 memory pin runs at up to 6.4 Gb/s and a PCIe 5.0 lane at 32 GT/s, so one bit lasts 31 to 156 ps, under an inch of travel on a board. The accelerator behind those links draws hundreds of amperes at about a volt. Signal integrity keeps the bits readable; power integrity keeps the supply steady.

## What you will be able to do

- Tell when a trace is a transmission line, and terminate it.
- Explain how trace shape, return path and loss decide whether a fast link works, and read an eye diagram.
- Compute a supply's target impedance, and see why it takes hundreds of capacitors.

## A fast edge turns a trace into a line

A signal takes about 170 ps per inch of board, so a fast edge is spread along the copper. When the trace's delay is a fair part of the rise time, its two ends disagree: it is a **transmission line**.

```figure
id: trace-edge-vs-delay
kind: interactive
what: A plot of voltage along a matched trace at the moment the driver finishes switching, on a 0 to 12 inch scale, above a driver, a copper trace and a receiver. The rising edge is drawn as a ramp whose foot sits one edge length from the driver (rise time ÷ 170 ps per inch, 5.9 inches for a 1 ns edge); the learner drags the foot to set the rise time (50 ps to 2 ns) and drags the receiver to set the trace length (0.2 to 12 inches). A bracket marks how far the two ends of the trace differ, as a percentage of the swing. Under the trace, bands mark the rule of thumb: wire below 1/6 of the rise time, grey zone up to 1/2, transmission line beyond. Readouts give the delay, delay ÷ rise time and the verdict; buttons set 1 ns and 100 ps edges.
teaches: A fast edge is physically shorter than many traces; once the trace delay is a sizeable fraction of the rise time, the two ends are at different voltages at the same instant and the trace must be treated as a transmission line.
```

<details class="more"><summary>More detail: delay, rise time and the rule of thumb</summary>

A signal moves at c / √ε<sub>r</sub>, where ε<sub>r</sub> is the relative permittivity of the material around the trace and c = 299.8 mm/ns (definitional). The data sheet of one FR-4 laminate (Isola 370HR) lists ε<sub>r</sub> = 4.17 at 1 GHz and 4.04 at 2 GHz, both at 50 % resin. For a trace completely surrounded by that material, a **stripline**, the delay per unit length is √ε<sub>r</sub> / c: with ε<sub>r</sub> = 4.04, 6.70 ps/mm or 170 ps per inch. A **microstrip**, a trace on the outer layer with air above it, is faster, because part of its field is in air. Wakerly's notes give 1.5 to 2 ns per foot for wire, the same thing in round numbers.

A 10 % to 90 % **rise time** t<sub>r</sub> and the bandwidth of a first-order system are related by BW ≈ 0.35 / t<sub>r</sub>: a 1 ns edge has about 350 MHz of bandwidth, a 100 ps edge about 3.5 GHz.

If the delay is short compared with the rise time, the whole trace changes voltage almost together and a lumped model (a wire) works. If not, the trace is a **transmission line**: the signal trace and its return path carry a wave and must be analysed as such. Wakerly puts it this way: the significant changes occur during about 2T after an output switches, where T is the one-way delay, and they matter once 2T is not much shorter than the transition time.

A common rule of thumb starts treating a trace as a line when its one-way delay exceeds a fraction of the rise time, with fractions from one half down to one sixth quoted, depending on how much distortion you accept. It is a guide, not a law. At 170 ps/in, a 1 ns edge makes any trace longer than about 1 inch (at one sixth) to 3 inches (at one half) a transmission line; a 100 ps edge, any trace over a tenth of that. A slow clock with a fast driver still has fast edges.

</details>

## Every impedance change sends an echo

A line has a **characteristic impedance** Z<sub>0</sub>, set by its shape, not its length. Where the wave meets a different impedance Z<sub>L</sub>, the fraction **Γ = (Z<sub>L</sub> − Z<sub>0</sub>) / (Z<sub>L</sub> + Z<sub>0</sub>)** comes back. A resistor equal to Z<sub>0</sub> absorbs the whole wave.

```figure
id: load-termination-reflection
kind: interactive
what: A 3.3 V step source with a 50 Ω source resistor drives a 50 Ω line (one-way delay T) that ends in a load resistor RL to ground. The learner drags RL along a scale that is linear in Γ, from a short (Γ = −1) through 10, 25, 50, 100 and 250 Ω to open (Γ = +1). An arrow on the line shows the 1.65 V incident wave and a second arrow the reflected wave, Γ × 1.65 V, orange when positive, blue when negative, and "no reflection" at 50 Ω. Two small plots over 0 to 4T show the voltage at the load (a step at T to 1.65 × (1 + Γ) V) and at the source (1.65 V, then the same final value from 2T, which is what a TDR shows). Readouts give Γ, the reflected wave and the steady current in RL; buttons set short, matched and open.
teaches: The reflection coefficient Γ = (ZL − Z0)/(ZL + Z0) sets the size and sign of the echo; an open end doubles the wave, a short cancels it, and a resistor equal to Z0 absorbs it.
```

<details class="more"><summary>More detail: Z0, the three cases, TDR and end termination</summary>

For a lossless line Z<sub>0</sub> = √(L/C), with L and C the inductance and capacitance per unit length (Tektronix TDR primer). It is the ratio of voltage to current of a travelling wave, not a resistance you can measure with a meter: a 1 cm and a 1 m trace of the same cross-section have the same Z<sub>0</sub>. A wave launched by a source with resistance R<sub>s</sub> is a voltage divider, V<sub>src</sub> × Z<sub>0</sub> / (R<sub>s</sub> + Z<sub>0</sub>) (Wakerly).

Wakerly writes the reflection coefficient as ρ; this course uses Γ. The three cases, all in Wakerly: a matched load (Z<sub>L</sub> = Z<sub>0</sub>) gives Γ = 0, no reflection; a short gives Γ = −1, an equal and inverted reflection; an open gives Γ = +1, a reflection of the same sign. The source end has its own Γ<sub>s</sub> = (R<sub>s</sub> − Z<sub>0</sub>) / (R<sub>s</sub> + Z<sub>0</sub>) for waves coming back. The voltage at any point is the sum of all waves that have passed it so far.

**Time-domain reflectometry (TDR)** reverses the formula: Z = Z<sub>0</sub> (1 + Γ) / (1 − Γ), and the timing of the reflection locates the discontinuity (Tektronix primer). Send a fast step into the line and the reflections map impedance along it.

**Parallel (end) termination** puts a resistor equal to Z<sub>0</sub> at the receiver, to ground or to a bias voltage. The wave is absorbed in full; the price is a steady current while the line is high or low. With a near-zero-ohm driver, 3.3 V across 50 Ω is 66 mA; in the drawing the 50 Ω source halves that to 33 mA. That is why it is rare for CMOS and standard for current-mode links such as LVDS. Wakerly also covers Thévenin terminations, a resistor pair that sets the termination voltage.

</details>

## Or match the driver, so the echo dies there

A fast driver's low resistance reflects the echo again, so the receiver rings. Add a series resistor so the driver totals Z<sub>0</sub> and the echo dies at the source.

```figure
id: bounce-diagram-lattice
kind: waveform
what: A lattice (bounce) diagram and the matching receiver waveform for a 3.3 V driver, a 50 Ω line and an open receiver. The learner drags the source resistance Rs along a scale (5 to 150 Ω, buttons for 20, 50 and 100 Ω). The lattice has the source at the left, the receiver at the right, time running downward in units of T, and zig-zag arrows labelled with wave amplitudes (for 20 Ω, 2.357 V launched, 2.357 V reflected at the receiver, −1.010 V reflected at the source, and so on). The receiver plot steps through 4.714, 2.694, 3.560, 3.189 and 3.348 V for Rs = 20 Ω, with the series-terminated case (Rs = 50 Ω, a single clean step to 3.3 V at time T) dashed for comparison.
teaches: How reflections accumulate, why a mismatched source rings, and how matching the source resistance to Z0 gives a clean edge.
```

<details class="more"><summary>More detail: the worked bounce, and what series termination costs</summary>

**A 20 Ω driver, a 50 Ω line and an open receiver** (Γ<sub>L</sub> ≈ +1), one-way delay T:

- Launched wave: 3.3 × 50 / (20 + 50) = 2.357 V.
- Source reflection: Γ<sub>s</sub> = (20 − 50) / (20 + 50) = −0.429.
- At T the incident wave and its full reflection add: 2 × 2.357 = 4.714 V, 43 % above the 3.3 V supply. That overshoot would forward-bias the receiver's input protection diodes.
- The reflected 2.357 V returns to the source at 2T and is reflected as −1.010 V. At 3T it reaches the receiver and doubles: 4.714 − 2.020 = 2.694 V, below 3.3 V (undershoot).
- At T, 3T, 5T, 7T and 9T the receiver reads 4.714, 2.694, 3.560, 3.189 and 3.348 V: ringing with period 4T, converging on 3.3 V.

**Series (source) termination.** With a total of 50 Ω (driver plus added resistor) the launched wave is 1.65 V; the open receiver doubles it to 3.3 V at T; the reflection returns at 2T and, with Γ<sub>s</sub> = 0, is absorbed. The cost: a receiver part-way along the line sees a 1.65 V plateau until the reflection passes, so series termination suits point-to-point links.

**Too much resistance.** With R<sub>s</sub> = 100 Ω the launched wave is 1.1 V and Γ<sub>s</sub> = +0.333. The receiver climbs 2.2, 2.93, 3.18, 3.26, 3.29 V towards 3.3 V: no overshoot, but a slow staircase.

</details>

## The shape of the trace sets its impedance

Z<sub>0</sub> comes from the trace width, its height above the plane and the board material. Fast boards are ordered with **controlled impedance**, for example 50 Ω per trace and 100 Ω per differential pair.

```figure
id: microstrip-stripline-cross-section
kind: diagram
what: Two cross-sections drawn to scale. Left, a microstrip pair - two copper traces of width W and thickness T = 0.035 mm, spaced S apart on a dielectric of height H above a ground plane, with air above and sketched field lines. Right, the same trace as a stripline between two planes. The learner drags orange dots on the trace edge (W), the second trace (S) and the dielectric top (H). Readouts give each trace's impedance, the pair's differential impedance and the stripline impedance from the TI LVDS manual formulas, with buttons for the worked 100 Ω pair (W = 0.12 mm, S = 0.15 mm, H = 0.1 mm), a 50 Ω single trace and 50 Ω on a 0.2 mm dielectric.
teaches: What microstrip and stripline are, which dimensions set the impedance, and why a differential pair's spacing matters.
```

<details class="more"><summary>More detail: the formulas, a worked stack-up and differential pairs</summary>

The TI LVDS Owner's Manual gives the standard approximate formulas. They are curve fits; a fabricator's field solver gives the real numbers for a real stack-up.

- Microstrip: Z<sub>0</sub> = 87 / √(ε<sub>r</sub> + 1.41) × ln [5.98 H / (0.8 W + T)]
- Edge-coupled differential microstrip: Z<sub>diff</sub> = 2 × Z<sub>0</sub> × [1 − 0.48 × e<sup>−0.96 S/H</sup>]

H is the dielectric height to the plane, W the trace width, T the copper thickness, S the gap between the two traces, all in the same units. The manual also gives a stripline formula.

**Worked stack-up.** 1 oz outer copper (T = 0.035 mm), ε<sub>r</sub> = 4.2 (near Isola's 1 GHz value; use your fabricator's number), H = 0.1 mm:

- 50 Ω single-ended: W = 0.148 mm (ln[5.98 × 0.1 / (0.8 × 0.148 + 0.035)] = ln 3.89 = 1.36, and 87 / √5.61 = 36.7, giving 50 Ω). With H = 0.2 mm, W = 0.34 mm; with H = 0.3 mm, W = 0.53 mm. The stack-up sets the width.
- 100 Ω differential: W = 0.12 mm and S = 0.15 mm give Z<sub>0</sub> = 55.8 Ω and Z<sub>diff</sub> = 2 × 55.8 × [1 − 0.48 × e<sup>−0.96 × 1.5</sup>] = 98.9 Ω. The 0.12 mm trace and 0.15 mm gap are above the 0.09 to 0.10 mm minimums from the PCB chapter, but with little margin.

A fabricator offering **impedance control** adjusts widths to the requested impedance and verifies with test coupons. Each signal layer needs an adjacent solid reference plane, and width and spacing must stay uniform along the length: a change in geometry is a change in impedance.

**Differential signalling** sends each bit as the difference between two wires with equal and opposite signals, so noise common to both cancels at the receiver. TI's manual lists the benefits: an always-on current source avoids switching spikes, the adjacent lines pick up the same noise, and opposite currents minimise emission. An **LVDS** (TIA/EIA-644) driver has a nominal 3.5 mA current source; across the 100 Ω termination that gives 350 mV. The receiver threshold is 100 mV or less, over a common-mode range of 0 V to 2.4 V. PCIe, DDR clocks and strobes and accelerator links use their own differential standards on the same principle. Keep a pair's lengths equal (skew inside a pair converts differential to common mode) and its geometry symmetric; follow each standard's own skew rules.

</details>

## The return current runs under the trace

Signal current returns through the plane right under the trace, where the loop is smallest. Cut the plane, or change layers with no ground via nearby, and the return detours: a bigger loop, an impedance bump, more radiation.

```figure
id: via-stub-and-return-path
kind: diagram
what: Left, a cross-section of a 1.6 mm, 6-layer board. A signal enters on layer 1, goes down a plated via and leaves on layer 3; the unused barrel below is the via stub. The learner drags a back-drill up from the bottom to cut the stub away and clicks the two ground vias beside the signal via to add or remove them; the loop between signal and return is shaded green when a ground via is near and red when not. Right, a top view of a clock trace over a ground plane with a 2 × 24 mm slot; the learner drags the trace across the slot and the return current (dashed) detours around the slot end, with the extra length and loop area read out.
teaches: The return current follows the signal in the plane beneath it; a slot or a missing ground via forces a detour and a larger loop, and a via stub is unused metal that back-drilling removes.
```

<details class="more"><summary>More detail: vias, stubs, crosstalk and EMI</summary>

**Return paths.** At high frequency the return current flows in the plane directly under the trace, because that path has the least inductance. Around a **plane gap** it must go round: the loop grows, the impedance the signal sees changes and radiation rises. When a signal changes layers through a via, its return current must change reference planes too; a ground via next to the signal via gives it a short path. Between planes at different voltages, the return crosses through the capacitance between the planes or through decoupling capacitors.

**Vias and other discontinuities.** The TI manual notes that a via barrel behaves like an inductor and its pads and anti-pads like capacitors. The unused barrel below the exit layer is a **via stub**: extra capacitance and less bandwidth. It is removed by **back-drilling** (the manual says counter-boring) or avoided with buried vias. The manual calls long, large vias (about 26 mil) in a 0.15 to 0.2 inch, 10 to 20 layer backplane a notorious source of bandwidth loss and crosstalk, and says crosstalk usually limits a backplane's data rate. Connectors, package pins, AC-coupling capacitors and pads add similar bumps: use few transitions, keep each small and simulate the important ones.

**Crosstalk** is coupling from an aggressor to a victim through mutual capacitance and inductance, seen at the victim's near end (NEXT) or far end (FEXT). It falls as spacing grows relative to the height above the plane, and grows with parallel length and faster edges. "Space traces at least three times the width" is a first-pass rule of thumb, not a law; fast channels are checked by simulation.

**EMI and EMC.** A fast current loop is a transmitter. **EMI** is unwanted emission or susceptibility; **EMC** is making a product neither disturb others nor be disturbed. Products are tested against regulatory emission limits before sale. The usual sources are large loops, clock harmonics and **common-mode currents** on cables. The countermeasures follow from this chapter: small loops over unbroken planes, tightly coupled differential pairs, edges no faster than needed, filtered and decoupled supplies, ferrites on cables, shielding and spread-spectrum clocking. Pre-compliance scans during development catch problems while they are cheap.

</details>

## Loss smears the bits, and the eye shows it

A board absorbs high frequencies more than low ones, so each bit smears into the next. An **eye diagram** overlays every bit: its opening is your margin. Equalisation reopens it.

```figure
id: eye-diagram-annotated
kind: waveform
what: An eye diagram of a 10 Gb/s NRZ signal (unit interval 100 ps, ±100 mV) two unit intervals wide, with eye height, eye width at the 0 V threshold, the jitter spread at the crossings and a hexagonal mask marked. The learner drags the receiver further along a trace (0 to 30 inches, loss 0.57 dB per inch at the 5 GHz Nyquist frequency, dielectric only) and the eye shrinks and fails the mask; a toggle adds de-emphasis at the transmitter, which reopens it. Readouts give eye height, eye width and crossing spread.
teaches: How to read an eye - height for voltage margin, width for timing margin, spread at the crossings for jitter - and how loss closes it and equalisation reopens it.
```

<details class="more"><summary>More detail: loss, equalisation, jitter and how to read an eye</summary>

**Two kinds of loss** (TI manual). The **skin effect** pushes high-frequency current to the conductor surface, so resistance rises with √f. Copper's skin depth δ = √(ρ / (π f μ<sub>0</sub>)), with ρ = 1.68 × 10<sup>−8</sup> Ω·m, is 65 µm at 1 MHz, 2.06 µm at 1 GHz and 0.52 µm at 16 GHz, a small fraction of 35 µm copper. **Dielectric loss**, the insulator absorbing energy, is proportional to f. The manual says skin loss dominates below roughly 1 GHz and dielectric loss above, and that dielectric loss matters more in PCB traces, skin loss in cables.

The textbook TEM-line estimate of dielectric loss is α = π f √ε<sub>r</sub> tan δ / c nepers per metre, where tan δ is the loss tangent ("Df"); it ignores conductor loss and dispersion. With Isola 370HR at 5 GHz (ε<sub>r</sub> = 3.92, Df = 0.025): 2.59 Np/m = 22.5 dB/m = 0.57 dB per inch, about 1.14 dB per inch at 10 GHz. The same data sheet shows Df rising from 0.0161 at 1 GHz to 0.0250 at 5 GHz while ε<sub>r</sub> falls from 4.17 to 3.92, so one "FR-4" number is not enough. A 10-inch trace at 10 GHz loses about 11 dB from the dielectric alone, an estimate; vendors give measured loss for their stack-ups.

**Inter-symbol interference (ISI)** is that smearing of each bit into the next. **Pre-emphasis** (or de-emphasis) boosts transitions at the transmitter, expressed as 20 log<sub>10</sub>(A/B) with A the peak-to-peak amplitude on a transition and B the settled amplitude; **receiver equalisation** applies frequency-dependent gain. Modern links adapt their equalisers; the analog and mixed-signal chapter shows how. A lower-Df laminate also helps, at a price.

**Nyquist frequency.** For NRZ (two levels) the fastest pattern 1010… is a square wave at half the bit rate: 5 GHz for 10 Gb/s, 16 GHz for a 32 GT/s PCIe 5.0 lane. PCIe 6.0 reaches 64 GT/s with **PAM4** (four levels, two bits per symbol), keeping 32 Gbaud and a 16 GHz Nyquist frequency at the cost of three stacked, smaller eyes.

**Jitter** is an edge's deviation from its ideal time. TI splits it into bounded **deterministic jitter** (ISI, crosstalk, supply noise) and Gaussian, unbounded **random jitter**, quoted as rms or at a stated bit error rate (BER). A **unit interval** (UI) is one bit: 100 ps at 10 Gb/s, 156 ps for an HBM3 pin at 6.4 Gb/s, 31.25 ps for a PCIe 5.0 lane. Jitter budgets are fractions of a UI.

**How to read an eye.**

1. **Know the setup:** bit rate, data pattern (PRBS-7, PRBS-31 or the standard's compliance pattern), bits captured, probe point and scope bandwidth.
2. **Find the opening:** eye height at the sampling point is the voltage margin; eye width at the threshold is the timing margin.
3. **Read the crossings:** their width in ps divided by the UI is the jitter as a fraction of a UI.
4. **Read the shape:** rounded edges mean loss; distinct levels on the flat parts mean ISI; ripples and overshoot mean reflections; a thick top and bottom means noise.
5. **Compare with the mask,** the standard's no-go polygon; the eye passes if no samples land inside.
6. **Capture enough bits.** PRBS-31 repeats every 2<sup>31</sup> bits, 0.687 s at 3.125 Gb/s, so a quick eye misses its worst runs; in TI's measurements PRBS-31 closed the eye by 60 mV and 83 ps more than the K28.5 pattern. A **bathtub curve** (BER against sampling time) shows rare events.

**In AI systems.** An HBM3 stack has 1024 data pins at up to 6.4 Gb/s, 6.4 × 1024 / 8 = 819 GB/s, over millimetre links on a silicon interposer. A 16-lane PCIe 5.0 link is 32 × 16 / 8 = 64 GB/s per direction before encoding, consistent with the 128 GB/s the H100 page lists for PCIe Gen5 if that counts both directions. DDR needs length matching and termination. Figures as read on 2026-11-27; specifications change.

</details>

## The supply must stay low impedance at every frequency

A current step ΔI through a supply of impedance Z makes a dip of Z × ΔI. So the supply network must stay below a **target impedance**, allowed ripple ÷ current step, at every frequency. Each capacitor value helps only near its resonance.

```figure
id: pdn-impedance-profile
kind: plot
what: A log-log plot of power delivery network impedance (10 µΩ to 10 Ω) against frequency (1 kHz to 1 GHz) with a flat target line at 91 µΩ. The curve combines a regulator and two capacitor groups (10 µF and 100 nF, each with 1 nH mounted inductance); it dips at their self-resonant frequencies (1.6 MHz and 15.9 MHz), peaks where the groups hand over, and rises as 2πfL at high frequency. The learner drags each dip down to add more capacitors of that value. The band where the curve stays above the target at the top is labelled as needing package and die decoupling.
teaches: How the decoupling hierarchy shapes the PDN impedance, where antiresonance peaks come from, and why capacitors on the board alone cannot reach the target at high frequency.
```

<details class="more"><summary>More detail: target impedance worked through, decoupling and ground bounce</summary>

The **power delivery network** (PDN) runs from the regulator through bulk capacitors, board planes, decoupling capacitors and the package to the on-die grid. A load step ΔI through impedance Z gives ΔV = Z × ΔI, so |Z| must stay below a target at every frequency at which the load draws current. In its simplest form Z<sub>target</sub> = V<sub>rail</sub> × ripple fraction / ΔI. TI's note SWPA222A writes V × %ripple / (0.5 × I<sub>max,transient</sub>), taking the step as half the maximum transient current, up to a frequency F<sub>MAX</sub> beyond which plane spreading and package inductance dominate. The flat target is a convention: real profiles have antiresonance peaks that can cross it.

**A 700 W accelerator (illustrative).** NVIDIA's H100 page lists up to 700 W TDP for the SXM version. Assume, for the exercise only, a 0.8 V core rail and 5 % ripple (neither is published there):

1. Current: 700 W / 0.8 V = 875 A.
2. Target with TI's half step: 0.8 × 0.05 / (0.5 × 875) = 91 µΩ; with the full 875 A step, 46 µΩ.
3. DC: 40 mV / 875 A = 46 µΩ from regulator to die. At 0.48 mΩ per square for 1 oz copper that is 0.095 squares of one layer, so the path must be very wide and short with many layers in parallel. That is why regulators sit close to the package.
4. Inductance: a capacitor with 1 nH of mounted loop inductance has |Z| = 2πfL, 0.63 Ω at 100 MHz. A 10 µF part with 1 nH resonates at 1/(2π√(LC)) = 1.6 MHz, a 100 nF part at 15.9 MHz. Holding 91 µΩ at 10 MHz needs 91 µΩ / (2π × 10 MHz) = 1.46 pH, about 690 such capacitors in parallel, ignoring plane and package inductance. Above some tens of MHz, the capacitance must be on the package and the die.

**Decoupling hierarchy:** bulk capacitors for the low frequencies above the regulator's bandwidth, mid-value ceramics on the board, small ceramics by the package, then package and on-die capacitance. Each covers a band; the handovers are the peaks to watch. Short loops and vias next to pads reduce the inductance. A DC-only budget is not enough: the transient drops through inductance as well as resistance.

**Ground bounce.** Outputs switching together drive a fast current change through shared package inductance: V = L di/dt. Eight outputs each switching 10 mA in 2 ns through a shared 3 nH (assumed values): 80 mA / 2 ns = 4 × 10<sup>7</sup> A/s, and 3 nH × 4 × 10<sup>7</sup> A/s = 0.12 V on the local ground. Remedies: more supply and ground pins, lower-inductance connections, slower edges where speed is not needed, staggered switching and local decoupling.

</details>

## Common mistakes

- **Judging by clock frequency.** A 10 MHz signal with a 500 ps edge is a transmission-line problem.
- **Terminating in the wrong place.** A resistor away from the end, or after a stub, leaves reflections.
- **Routing over a plane gap,** or changing layers with no ground via nearby.
- **Using one ε<sub>r</sub> for all frequencies.** FR-4's ε<sub>r</sub> and Df change with frequency.
- **Judging decoupling by capacitance.** Loop inductance, set by placement and vias, matters more.
- **Treating these formulas as exact.** Final numbers come from the fabricator's stack-up and a field solver.

## Check yourself

<details><summary>1. A 5 V logic driver with 30 Ω output resistance drives a 75 Ω line ending in an open (high-impedance) input. What are the launched wave, the source reflection coefficient and the first voltage the receiver sees?</summary>

Launched wave: 5 × 75 / (30 + 75) = 3.571 V. The source reflection coefficient is Γ<sub>s</sub> = (30 − 75) / (30 + 75) = −0.429. The open end reflects with Γ = +1, so the receiver first sees 2 × 3.571 = 7.14 V, 43 % above the 5 V supply, which would turn on the input protection diode. At 3T the wave reflected from the source, −0.429 × 3.571 = −1.531 V, doubles at the receiver and pulls it to 7.14 − 3.06 = 4.08 V, below the 5 V final value, so the line rings.
</details>

<details><summary>2. A signal has a 200 ps rise time on FR-4 stripline (170 ps per inch). Taking the transmission-line threshold as one-way delay equal to one sixth of the rise time, how long can an unterminated trace be before you must treat it as a transmission line?</summary>

One sixth of 200 ps is 33.3 ps. At 170 ps per inch that is 33.3 / 170 = 0.196 inch, about 5 mm. It is a conservative rule of thumb, but it shows that with 200 ps edges nearly every trace on a board needs the transmission-line view.
</details>

<details><summary>3. A 50 Ω line, driven by a 3.3 V step through a 50 Ω source, ends in a 100 Ω resistor. What is Γ, and what does a TDR at the source show?</summary>

Γ = (100 − 50) / (100 + 50) = +0.333. The source launches 3.3 × 50 / 100 = 1.65 V, so the source end reads 1.65 V until the echo returns at 2T. The echo is 0.333 × 1.65 = 0.55 V, so from 2T it reads 2.2 V. That matches the DC divider, 3.3 × 100 / 150 = 2.2 V. The step up tells you the end is above 50 Ω, and Z = 50 × (1 + 0.333) / (1 − 0.333) = 100 Ω recovers its value.
</details>

<details><summary>4. A designer needs a 50 Ω microstrip on a board whose top dielectric is 0.2 mm thick (ε<sub>r</sub> = 4.2, 1 oz copper). Using the TI formula, estimate the width. Why is it wider than for a 0.1 mm dielectric?</summary>

Solving 87 / √5.61 × ln[5.98 × 0.2 / (0.8 W + 0.035)] = 50 gives W ≈ 0.34 mm (0.148 mm for H = 0.1 mm). The impedance depends on the capacitance per unit length between trace and plane, set roughly by W/H. A thicker dielectric lowers the capacitance per unit width, so the trace must be wider to restore it. The fabricator's solver should confirm the number.
</details>

<details><summary>5. A 10 Gb/s link on FR-4 has an eye that is fully open at the transmitter and nearly closed after 15 inches, with slow, rounded edges. What is the likely cause, what would reflections look like instead, and what are two fixes?</summary>

Slow, rounded edges and an eye that closes with length point to frequency-dependent loss causing ISI. At the 5 GHz Nyquist frequency, about 0.57 dB per inch from the dielectric alone (Isola numbers) means roughly 8.6 dB over 15 inches, before conductor, via and connector losses. Reflections instead show as overshoot, undershoot and ripples on the flat parts, and do not grow steadily with length. Fixes: pre-emphasis at the transmitter or equalisation at the receiver, a shorter trace, or a lower-loss laminate.
</details>

<details><summary>6. A fast clock trace crosses a 2 mm slot in the ground plane beneath it. Nothing about the trace itself changed. Why can the signal and the board's emissions get worse?</summary>

The return current wants to flow in the plane directly under the trace. At the slot it must detour around the slot end, so the loop between signal and return grows. A bigger loop has more inductance, so the signal sees an impedance bump at the slot (a reflection), and a bigger loop radiates more. Fix it by routing around the slot or closing the gap, so the plane under the trace is unbroken.
</details>

<details><summary>7. A processor rail is 1.0 V with a 3 % ripple budget and a load step of 40 A. What is the target impedance, and how many 1 nH capacitors in parallel are needed to hold it at 20 MHz, ignoring everything else?</summary>

Z<sub>target</sub> = 1.0 × 0.03 / 40 = 0.75 mΩ. At 20 MHz one 1 nH loop has |Z| = 2π × 20 × 10<sup>6</sup> × 10<sup>−9</sup> = 0.126 Ω. To reach 0.75 mΩ you need 0.126 / 0.00075 = 168 in parallel. That is a lower bound: plane and package inductance add to the loop.
</details>

## Go deeper

**Measure it.** With a scope of 1 GHz or more, send a fast edge down 10 cm and 1 m coax cables, with and without a 50 Ω end termination. The Tektronix primer explains TDR on a test coupon.

**Simulate it.** ngspice has lossless transmission-line elements; KiCad has an impedance calculator.

**Read.** TI's LVDS Owner's Manual (SNLA187) and Wakerly's notes. Books: Johnson and Graham, *High-Speed Digital Design: A Handbook of Black Magic*; Bogatin, *Signal and Power Integrity — Simplified*. For PDN design, L. D. Smith et al. (IEEE Transactions on Advanced Packaging, 1999) introduced the target-impedance method.

**Next:** debugging and bring-up uses scopes and TDR to find these faults on a real board.
