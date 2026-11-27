---
title: Power supplies, regulators and decoupling
summary: Where a circuit's power comes from, why a linear regulator turns the voltage drop into heat, how a buck converter avoids that, and why every chip needs capacitors right beside its power pins.
level: foundation
minutes: 45
prerequisites: [capacitors-inductors-rc, reading-datasheets]
reviewed: 2026-11-27
sources:
  - TI SLVA072, Technical review of low dropout voltage regulator operation and performance (Bang S. Lee, 1999) | https://www.ti.com/lit/pdf/slva072
  - TI LM1117 800-mA low-dropout linear regulator datasheet (SNOS412Q, 2023) | https://www.ti.com/lit/ds/symlink/lm1117.pdf
  - TI SLVA477C, Basic calculation of a buck converter's power stage | https://www.ti.com/lit/an/slva477b/slva477b.pdf
  - TI TPS62130 3-A step-down converter datasheet (SLVSAG7F, 2021) | https://www.ti.com/lit/ds/symlink/tps62130.pdf
  - Microchip AN5603, Power supply decoupling and layout considerations (2024) | https://ww1.microchip.com/downloads/aemDocuments/documents/TCG/ApplicationNotes/ApplicationNotes/AN5603-Power-Supply-Decoupling-and-Layout-Considerations-DS00005603.pdf
  - Battery University BU-205, Types of lithium-ion batteries | https://batteryuniversity.com/article/bu-205-types-of-lithium-ion
  - USB Implementers Forum, USB Power Delivery | https://www.usb.org/usb-charger-pd
  - Power Electronics News, Discrete vertical power delivery solutions for high-current AI loads (May 2026) | https://www.powerelectronicsnews.com/discrete-vertical-power-delivery-solutions-for-high-current-ai-loads/
  - eeNews Europe, Designing AI accelerator cards with currents over 1000A (October 2020) | https://www.eenewseurope.com/en/designing-ai-accelerator-cards-with-currents-over-1000a/
  - NVIDIA H100 Tensor Core GPU product page (specifications table) | https://www.nvidia.com/en-us/data-center/h100/
  - Boost converter (ideal transfer function) | https://en.wikipedia.org/wiki/Boost_converter
  - Buck-boost converter (ideal inverting transfer function) | https://en.wikipedia.org/wiki/Buck%E2%80%93boost_converter
  - Ripple (electrical) (capacitor-input filter ripple) | https://en.wikipedia.org/wiki/Ripple_(electrical)
---

## Why this matters

Every circuit you have met so far had a perfect battery in the corner of the drawing. Real products have a battery, a USB port or a wall adapter, and between that source and the chips there is a power supply: a set of circuits that turn whatever voltage is available into the several clean, steady voltages the parts need. A board usually has more than one, for example 5 V for a motor driver and 3.3 V for the microcontroller. When a new board does nothing at all on its first power-up, the cause is more often a supply problem than a design error elsewhere.

Power is also where AI hardware meets physics most directly. NVIDIA's product page lists a maximum thermal design power of up to 700 W (configurable) for the H100 SXM module. The processor's core logic runs below 1 V, and a power-delivery article from May 2026 describes AI processors at sub-1 V core voltage absorbing several hundred amperes, with peaks that approach or exceed 1 kA. Power is voltage times current, so low voltage and high power mean enormous current, and current flowing through even a tiny resistance wastes power as heat. Much of what limits an accelerator is how well it is fed, not just what its transistors can do.

This chapter gives you the three tools you need: the linear regulator, which is simple and quiet but turns excess voltage into heat; the switching regulator, which uses an inductor to avoid that waste; and decoupling capacitors, which supply the sudden current demands that no regulator can answer fast enough. It ends with how to read a regulator datasheet, because you will pick regulators by reading datasheets.

## What you will be able to do

- Say where a circuit's power can come from, and predict how a battery's voltage sags under load.
- Calculate the heat a linear regulator dissipates, and decide whether it can survive a given job.
- Explain how a buck converter works, calculate its duty cycle and inductor ripple current, and choose between linear and switching regulators.
- Explain why every IC needs local capacitors, which capacitors to use and where to put them.
- Read a power tree, including enable and power-good signals, and a regulator's typical-application schematic.
- Explain why accelerator power delivery is mostly a current and resistance problem.

## Core ideas

### Where power comes from

**Batteries.** A battery is not a perfect voltage source. A simple and useful model is an ideal voltage (the open-circuit voltage) in series with a small internal resistance r. When the load draws current I, the terminal voltage is V<sub>terminal</sub> = V<sub>open</sub> − I × r. This is the same loading effect as the divider in the previous chapter on dividers: the internal resistance and the load form a divider. As an illustration with an assumed internal resistance (real values vary with chemistry, size, temperature and age), a cell with 3.7 V open-circuit voltage and r = 0.1 Ω delivering 1 A has a terminal voltage of 3.7 − 1 × 0.1 = 3.6 V, and 1² × 0.1 = 0.1 W is wasted as heat inside the cell.

A battery's voltage also depends on its state of charge. According to Battery University, the common lithium-ion chemistries (cobalt, manganese, nickel-manganese-cobalt, nickel-cobalt-aluminium) have a nominal voltage of 3.6 to 3.7 V and charge to 4.20 V, with a discharge cut-off typically at 2.50 V (3.00 V for NCA). Lithium iron phosphate is different: 3.20 to 3.30 V nominal, charged to 3.65 V. A "3.7 V" battery is therefore a battery that runs from about 4.2 V down to about 3 V in use. Whatever regulator follows it has to cope with that range, a point that matters in the linear-regulator example below.

**USB.** A USB port supplies 5 V. The USB-C Power Delivery specification, revision 3.1, can deliver up to 240 W over a full-featured Type-C cable and connector, using fixed voltages of 28 V, 36 V and 48 V for 140 W, 180 W and 240 W (that is, 5 A at each voltage: 28 × 5 = 140, 36 × 5 = 180, 48 × 5 = 240). Before that revision, Power Delivery was limited to 100 W at 20 V. The charger and the device negotiate the voltage, so a device must be designed for whatever voltage it requests, not for "5 V from USB".

**Wall adapters and the AC-to-DC chain.** A wall adapter turns mains AC into DC in stages. A transformer (or, in modern adapters, a switching converter) changes the voltage; a rectifier made of diodes (the next chapters cover diodes) flips the negative half-cycles so the voltage is always positive; and a large capacitor smooths the result. The smoothing is imperfect. For a full-wave rectifier followed by a capacitor, the peak-to-peak ripple is approximately V<sub>pp</sub> ≈ I / (2fC), where f is the mains frequency and C the capacitance. This treats the capacitor as discharging at constant current for the whole interval between peaks, so it is a rough estimate. With 0.5 A drawn from a 1000 µF capacitor, the ripple at 50 Hz is 0.5 / (2 × 50 × 0.001) = 5 V, and at 60 Hz it is 4.17 V. Several volts of ripple is why the output of a rectifier is never connected directly to a chip: a regulator follows it and removes the ripple. Mains voltage can kill, and this course does not teach building mains-powered circuits. Buy certified adapters.

### Linear regulators: simple, quiet and hot

A **linear regulator** holds its output at a fixed voltage lower than its input by acting as a variable resistance in series with the load. An internal control circuit compares the output with a reference and adjusts a pass transistor, so that whatever voltage is not needed is dropped across the transistor.

Two things follow directly. First, the current through the regulator is the load current (plus a small amount for the regulator's own circuitry), and the voltage across the pass transistor is V<sub>in</sub> − V<sub>out</sub>, so the power dissipated as heat is

**P<sub>heat</sub> ≈ (V<sub>in</sub> − V<sub>out</sub>) × I<sub>load</sub>**

and the efficiency is approximately V<sub>out</sub> / V<sub>in</sub> when the regulator's own current is small. A 12 V input regulated to 3.3 V can be at most 3.3 / 12 = 27.5 % efficient. Second, the regulator needs headroom. The **dropout voltage** is the input-to-output difference below which the regulator can no longer hold the output; as TI's application report SLVA072 puts it, it is the differential at which the circuit "ceases to regulate against further reductions in input voltage". A **low-dropout (LDO)** regulator is designed for a small dropout. The same report notes that a regulator built on an NPN Darlington pass element needs at least 1.6 V of dropout, while a typical LDO works with less than 500 mV.

The regulator's own supply current is the **quiescent current** (or ground current), I<sub>q</sub> = I<sub>in</sub> − I<sub>out</sub>. SLVA072 gives the efficiency with it included as η = I<sub>out</sub> V<sub>out</sub> / ((I<sub>out</sub> + I<sub>q</sub>) V<sub>in</sub>). For a regulator that powers a battery device that sleeps most of the time, I<sub>q</sub> can matter more than the dropout.

#### A computed example from a real datasheet

The TI LM1117 is an older but widely used 800 mA LDO. Its datasheet (2023 revision) gives the following for the 3.3 V version:

| Item | Value | Condition |
|---|---|---|
| Dropout voltage | 1.2 V typical, 1.3 V maximum | I<sub>out</sub> = 800 mA, over temperature |
| Quiescent current | 5 mA typical, 10 mA maximum | V<sub>in</sub> ≤ 15 V |
| Junction-to-ambient thermal resistance, θ<sub>JA</sub> | 61.6 °C/W (SOT-223), 23.8 °C/W (TO-220) | package soldered to a PCB |
| Operating junction temperature | 0 to 125 °C | LM1117 (not the "I" version) |

**Case 1: 5 V in, 3.3 V out, 500 mA.** The headroom is 5 − 3.3 = 1.7 V, which is more than the maximum dropout, so the regulator works. Using the datasheet's own power formula P = (V<sub>in</sub> − V<sub>out</sub>) × I<sub>L</sub> + V<sub>in</sub> × I<sub>G</sub>, with the typical ground current I<sub>G</sub> = 5 mA:

P = 1.7 × 0.5 + 5 × 0.005 = 0.85 + 0.025 = **0.875 W**

The junction temperature rise is P × θ<sub>JA</sub> = 0.875 × 61.6 = 53.9 °C in the SOT-223 package, so on a 25 °C bench the chip reaches about 79 °C, which is within its 125 °C limit. The efficiency is 3.3 × 0.5 / (5 × 0.505) = 65 %.

**Case 2: 12 V in, 3.3 V out, 500 mA.** Now P = 8.7 × 0.5 + 12 × 0.005 = **4.41 W**. In the SOT-223 package the rise would be 4.41 × 61.6 = 272 °C, which is impossible; the regulator would hit thermal shutdown. Even the TO-220 package with its much lower θ<sub>JA</sub> of 23.8 °C/W gives a rise of 105 °C, so a junction at 130 °C on a 25 °C bench, over the 125 °C limit, and that is without a heatsink or a warm enclosure. The efficiency is 3.3 × 0.5 / (12 × 0.505) = 27 %. The remedy is either to cut the input voltage first or, in most cases, to use a switching regulator.

**Case 3: a single lithium-ion cell in, 3.3 V out.** The cell runs from 4.2 V down to a few volts lower. At 800 mA the LM1117-3.3 needs V<sub>in</sub> ≥ 3.3 + 1.3 = 4.6 V, which a single cell never reaches. The cell must feed a regulator that can raise the voltage or one with a much lower dropout.

Where is a linear regulator the right choice? When the drop is small (so little power is wasted), the current is small, the output must be quiet, or there is no room for an inductor. Wikipedia's article on the linear regulator also notes that, compared with switching designs, linear regulators avoid magnetic components and cause less electromagnetic interference.

```figure
id: linear-regulator-heat
kind: schematic
what: A linear regulator block (input 12 V on the left, output 3.3 V on the right, ground at the bottom) drawn as a variable resistor in series with the load, with a control block comparing a divider tap on the output with a reference. Annotations: 8.7 V across the pass element, 0.5 A through it, 4.35 W as a flame or thermometer symbol, 1.65 W delivered to the load.
teaches: A linear regulator is a series variable resistor, so the dropped voltage times the current is turned into heat, and the efficiency is Vout divided by Vin.
```

### Switching regulators: moving energy in packets

A **switching regulator** avoids the waste by never leaving a transistor half on. A switch turns fully on or fully off, many thousands to millions of times per second, and an inductor and capacitor smooth the result. A switch that is fully off carries no current, and a fully on switch has almost no voltage across it, so little power is lost in it. The energy is moved in small packets, using the inductor's property from the capacitors-and-inductors chapter: an inductor resists changes in current, so its current ramps up while the switch is on and keeps flowing, ramping down, while the switch is off.

**The buck converter** produces an output lower than its input. A switch connects the input to the inductor for a fraction of each period, called the **duty cycle** D; during the rest of the period the inductor current continues through a diode or, in a **synchronous** converter, a second switch. In steady state, with the inductor current never dropping to zero (**continuous conduction mode**), the ideal output is V<sub>out</sub> = D × V<sub>in</sub>. TI's application report SLVA477C includes an efficiency η in the duty cycle to account for losses: D = V<sub>out</sub> / (V<sub>in</sub> × η), and suggests 90 % as an estimate for a buck converter's worst-case efficiency.

The inductor current ripples up and down by

**ΔI<sub>L</sub> = V<sub>out</sub> × (1 − V<sub>out</sub>/V<sub>in</sub>) / (L × f<sub>sw</sub>)**

(this is TI's form in the TPS62130 datasheet, equation 8; SLVA477C's equation 2 is the same relation written with the duty cycle). The peak inductor current is I<sub>out</sub> + ΔI<sub>L</sub> / 2, and the inductor must be rated for at least this current without saturating (its inductance collapsing as its core saturates).

```figure
id: buck-converter-waveforms
kind: waveform
what: Buck converter in continuous conduction at 12 V in, 3.3 V out, D = 0.275. Top trace: switch node voltage, a rectangle between 0 V and 12 V with 27.5 % of each period high. Middle trace: inductor current as a triangle wave ramping up while the switch node is high and down while low, with its average (the output current) marked and a ripple of 0.435 A peak-to-peak. Bottom trace: output voltage as a nearly flat line with a few millivolts of ripple. Schematic of the power stage (switch, inductor, diode or lower switch, output capacitor) at left.
teaches: How the switch's duty cycle sets the average output voltage, and how the inductor current and output ripple follow from it.
```

**Computed example, taken from the TPS62130 datasheet's operating point.** The TI TPS62130 is a synchronous buck converter for 3 V to 17 V in and up to 3 A out, switching at typically 2.5 MHz. Its typical-application example uses a 2.2 µH inductor and 12 V in, 3.3 V out, 3 A.

- The ideal duty cycle is D = 3.3 / 12 = 0.275.
- The ripple is ΔI<sub>L</sub> = 3.3 × (1 − 3.3/12) / (2.2 µH × 2.5 MHz) = 3.3 × 0.725 / 5.5 = **0.435 A** peak-to-peak. The datasheet says the actual switching frequency is "approximately" 2.5 MHz and depends on V<sub>in</sub>, V<sub>out</sub> and the inductance, so this is an estimate, not a guarantee.
- At 3 A load the peak inductor current is 3 + 0.435/2 = 3.22 A. The datasheet recommends adding about 20 % margin, giving 3.86 A as the minimum saturation current to look for.
- For output ripple, SLVA477C's equation 12 gives the capacitance needed for a target ripple (ignoring the capacitor's ESR): C<sub>out(min)</sub> = ΔI<sub>L</sub> / (8 × f<sub>sw</sub> × ΔV<sub>out</sub>). For 10 mV of ripple, 0.435 / (8 × 2.5 MHz × 0.010) = 2.2 µF. The datasheet recommends 22 µF, ten times that. A capacitor's ESR adds ripple ESR × ΔI<sub>L</sub> (equation 13): an assumed 5 mΩ gives 5 mΩ × 0.435 A = 2.2 mV.

Now compare with the 12 V to 3.3 V, 500 mA linear case above. The load power is 3.3 × 0.5 = 1.65 W. Assuming 90 % efficiency (a planning estimate, not the TPS62130's measured value), the converter draws 1.65 / 0.9 = 1.83 W from the input, so it wastes 0.18 W, compared with 4.41 W for the LM1117. The input current is 1.83 / 12 = 0.153 A, where the linear regulator draws 0.505 A. At 500 mA the load current is above half the ripple current (0.2175 A), so the converter stays in continuous conduction; below that the TPS62130 enters its power-save mode, per its datasheet.

**The price of switching.** A switching regulator produces a ripple at its switching frequency and sharp current edges that radiate and couple into other circuits, so the layout matters (the current loop through the switch, diode and input capacitor must be small). It needs an inductor, and it takes more design effort. Its advantages are efficiency that stays high across a wide ratio of V<sub>in</sub> to V<sub>out</sub>, and the ability to step the voltage up.

**Boost and buck-boost.** A **boost converter** produces an output higher than its input: the switch connects the inductor to ground, so the inductor's current ramps up; when the switch opens, the inductor's resistance to a change in current pushes the energy through a diode into the output at a higher voltage. The ideal transfer function in continuous conduction is V<sub>out</sub> / V<sub>in</sub> = 1 / (1 − D). Raising a 3.7 V cell to 5 V needs D = 1 − 3.7/5 = 0.26. The simple **buck-boost** converter inverts the polarity, with V<sub>out</sub> = −V<sub>in</sub> × D / (1 − D). A non-inverting version, built with four switches (the "four-switch buck-boost"), can step up or down from the same input; this is what a battery-powered device needs when the cell voltage falls below the voltage it must supply.

| | Linear (LDO) | Buck | Boost / buck-boost |
|---|---|---|---|
| Output vs input | Lower only | Lower only | Higher (boost), either (buck-boost) |
| Efficiency | ≈ V<sub>out</sub>/V<sub>in</sub> | Typically high; load and design dependent | Typically high; load and design dependent |
| Noise | Very low | Ripple and switching spikes | Ripple and switching spikes |
| Parts | Two capacitors | Inductor, capacitors | Inductor, capacitors |
| Good for | Small drops, small currents, quiet analog | Large drops, big currents | Battery below the needed voltage |

A common arrangement uses both: a buck converter brings 12 V down to a rail slightly above what the sensitive circuit needs, and a linear regulator then cleans and trims the last step.

### Decoupling: the local reservoir

A voltage regulator's control loop needs a finite time to respond to a change in load, while a digital chip can change its current demand within nanoseconds, every time its transistors switch. The wires between regulator and chip have inductance, and an inductor opposes a rapid change in current: V = L × dI/dt. As an illustration with assumed numbers, if output drivers on a chip suddenly draw an extra 20 mA within 1 ns through 10 nH of lead and trace inductance, the supply voltage at the chip dips by 10 nH × 20 mA / 1 ns = 0.2 V. That is 0.2 V of a 3.3 V supply, and larger swings happen when many outputs switch at once.

A **decoupling capacitor** (also called a **bypass capacitor**; the two terms are used almost interchangeably) is a small local reservoir placed beside the chip's power pin. When the chip suddenly needs current, it comes from the capacitor, a few millimetres away, instead of through the long path from the regulator, and the voltage dip is ΔV = I × Δt / C. A 100 nF capacitor supplying 100 mA for 10 ns drops by only 0.1 × 10 ns / 100 nF = 10 mV. The capacitor is then recharged slowly by the regulator. In the language of the capacitors chapter, it makes the supply look like a low-impedance source at high frequency.

Real capacitors are not ideal. Each has series resistance (ESR) and series inductance (ESL), so above some frequency it stops behaving as a capacitor and behaves as an inductor. Microchip's application note AN5603 shows the effect: at low frequency the capacitive reactance dominates, at high frequency the inductive reactance dominates, and the dip in between is where the impedance is just the ESR; the smaller the capacitance, the higher the frequency of that dip. The frequency where capacitance and ESL cancel is the self-resonant frequency, 1 / (2π√(LC)). With an assumed ESL of 2 nH, a 100 nF capacitor resonates at 1 / (2π√(2 nH × 100 nF)) = 11.3 MHz, and a 10 µF capacitor with the same ESL at 1.13 MHz. This is why one capacitor does not suffice.

**The standard recipe, from AN5603:** a set of capacitors, in general three: a large one (the note's example is 10 µF, which "could range from 4.7 µF to 47 µF") as a charge reservoir for low-frequency noise and large droops, a 1 µF capacitor for higher frequencies, and a 0.01 µF capacitor "as close as possible to the power pin", for the highest frequencies. For a typical microcontroller board, the common practice is one 100 nF ceramic capacitor per power pin plus a larger bulk capacitor per rail, but the right values come from the chip's datasheet, which usually has a recommended decoupling circuit. A ferrite bead (a component that looks resistive at high frequency) can be added in series to isolate a noisy chip from the rail.

**Placement matters as much as value.** AN5603 says the capacitors should be as close as possible to the power pin, one inch or closer, and connected to the power planes through vias and very short traces, because the connection's inductance adds to the capacitor's own. The smallest capacitor goes closest. The loop that matters is the one from the pin, through the capacitor and back through ground to the chip: keep that loop small. A 100 nF capacitor placed 5 cm away on a thin trace helps much less than the same capacitor 2 mm from the pin.

```figure
id: decoupling-placement
kind: diagram
what: Top view of a small IC with eight pins on a PCB. Pin 8 is VDD and pin 4 is GND. A 100 nF capacitor sits 2 mm from pin 8 with short, wide traces to VDD and GND, the loop area shaded in green. Next to it, a bad version in red: the same capacitor 5 cm away connected with long thin traces, with its loop area shaded in red. A 10 µF bulk capacitor sits near the regulator output at the edge of the board.
teaches: Decoupling works only if the loop from the chip's power pin through the capacitor and back to its ground pin is small, so placement and trace length matter as much as capacitance.
```

### Power trees, sequencing and protection

A **power tree** is the diagram of how power flows from the input connector through each regulator to every chip. A typical small board looks like: 12 V in, a fuse, reverse-polarity protection, a buck converter to 5 V, and from that a buck converter or LDO to 3.3 V and a separate LDO for a sensitive analog supply. A real AI accelerator board has a tree several levels deep, from a 48 V or 12 V rack feed down to a sub-1 V core rail.

Two signals coordinate regulators. **Enable (EN)** is an input that switches the regulator on or off. **Power good (PG)** is an output that tells other circuits that the rail is within range. On the TPS62130, EN high turns the device on, and PG is an open-drain output that is high when the output is ready. The datasheet notes that power sequencing, bringing rails up in a required order, is possible by connecting one regulator's power-good signal to the next regulator's enable input. Many chips with several supplies (a core rail and an I/O rail, for instance) specify the order in which rails may be applied, and a processor that sees them out of order can latch up or draw excess current.

**Soft start** limits the inrush current at start-up by ramping the output slowly (the TPS62130's soft-start pin controls the slope), so the output capacitors do not draw a surge. A fuse is a deliberately weak link that melts above a rated current, protecting wiring and sources from a short circuit. **Reverse-polarity protection** stops damage when the supply is connected backwards; the simplest form is a series diode, which costs its forward voltage drop (the 1N4007's datasheet bounds it at about 1 V at 1 A, so up to about 1 W is lost at 1 A), and a transistor-based circuit (covered in the transistors chapter) can drop far less voltage. A **TVS** (transient voltage suppressor) is a diode-like part that clamps voltage spikes, for example from a long cable, before they reach the regulator.

```figure
id: power-tree-example
kind: diagram
what: A power tree for a small board, drawn left to right. 12 V adapter connector, fuse, reverse-polarity protection and TVS across the input, then a buck converter to 5 V (efficiency about 90 percent assumed). From the 5 V rail, a second buck converter to 3.3 V and an LDO to 1.8 V. The 3.3 V converter's power-good output (PG) is drawn as an arrow to the enable (EN) pin of the 1.8 V LDO. Current labels on each rail and the loss in each stage.
teaches: How power flows through a board, which regulator feeds which, and how power-good and enable signals force the order in which rails start.
```

### Why this is hard for AI accelerators

Take a processor with a 700 W power limit. If all that power flowed through a core rail at 0.8 V (an assumed value for illustration; the H100 datasheet does not state its rail voltages, and not all of a chip's power goes through one rail), the current would be 700 / 0.8 = 875 A. Now consider the resistance of the copper between the regulator and the chip. The losses are I²R: with an assumed 100 µΩ, 875² × 100 µΩ = 77 W, 11 % of the chip's own power, wasted in the board. And the voltage drop is I × R = 875 × 100 µΩ = 88 mV, which is a significant fraction of the voltage the transistors need.

The published numbers show the same scale. In the eeNews article, a Vicor executive says that delivering 500 A through a server board's resistance of about 400 µΩ burns 100 W in the board (500² × 400 µΩ = 100 W, which checks), and that a vertical power-delivery design reaches about 5 µΩ of board loss at 1000 A (1000² × 5 µΩ = 5 W). These are vendor statements from 2020, quoted to show the scale, not benchmarks.

Two strategies follow from I²R. The first is to move the final voltage conversion closer to the processor, even directly beneath it, so the high current travels centimetres or millimetres rather than across the board (**vertical power delivery**). The second is to carry power at higher voltage for most of the distance. For 1000 W, the current at 12 V is 83 A and at 48 V is 21 A; since loss goes as the square of current, quadrupling the voltage cuts the loss in the same resistance by 4² = 16 times. Multi-phase buck converters split the load current between many parallel buck stages, whose switching is staggered in time, so the ripple partly cancels and each stage carries only a fraction of the current. Beyond the board, the chip's own supply network (a mesh of metal on the die) and its on-die and in-package capacitors do the same decoupling job at a smaller scale, which later chapters on power integrity pick up.

## How to read a regulator datasheet

Work through the datasheet in this order. LM1117 and TPS62130 are good practice.

1. **Front page.** Output type (fixed or adjustable), input voltage range, maximum output current, and what kind of regulator it is. For the LM1117: "dropout of 1.2 V at 800 mA of load current".
2. **Absolute maximum ratings.** Never exceed. For the LM1117, 20 V maximum on the input. Design with margin, including voltage spikes.
3. **Electrical characteristics.** Read each row with its conditions. The LM1117's dropout depends on current and temperature, so "1.2 V" at 800 mA is typical and 1.3 V is the maximum; design with the maximum.
4. **Minimum load and quiescent current.** Some regulators need a minimum load to stay in regulation; the adjustable LM1117 lists 1.7 mA typical.
5. **Thermal data.** θ<sub>JA</sub> depends on the package and the board, so treat it as an estimate. Compute the dissipated power and the junction-temperature rise, as in the example above.
6. **Capacitor requirements.** The LM1117 needs at least 10 µF of tantalum capacitance at its output for stability, with ESR between 0.3 Ω and 22 Ω. Some regulators are unstable with very low-ESR ceramic capacitors. Read this before using whatever capacitor is in your drawer.
7. **Typical application schematic.** The drawing with the recommended external parts. For the TPS62130: input capacitor C1 (10 µF), 0.1 µF capacitor C7, an inductor L1 (2.2 µH), output capacitor C3 (22 µF), a feedback divider R1 and R2 setting V<sub>out</sub> = 0.8 V × (1 + R1/R2), pull-up resistor R3 (100 kΩ) on the power-good pin, and a soft-start capacitor C5 (3300 pF). Trace the power path first (input capacitor, switch node SW, inductor, output capacitor, load), then the control pins.
8. **Layout section.** For switching regulators, follow it.

```figure
id: tps62130-typical-application
kind: schematic
what: The TPS62130 typical application circuit from its datasheet redrawn: PVIN and AVIN connected to the 3 V to 17 V input with C1 10 µF and C7 0.1 µF to ground, SW connected through L1 2.2 µH to the output node with C3 22 µF to ground, R1 and R2 feedback divider from output to the FB pin and ground, EN, PG with a pull-up resistor R3 of 100 kΩ, SS/TR with C5 3.3 nF, and the FSW and DEF pins strapped. The power path from input to load is highlighted in a different colour from the control pins.
teaches: How to read the typical-application drawing of a switching regulator by following the power path first and the control pins second.
```

## Worked example: choosing a supply for a 3.3 V sensor board

You are building a board that must run from a 12 V adapter, with a 3.3 V microcontroller that draws 100 mA, a 3.3 V sensor that draws 25 mA, and a motor driver on the 12 V rail. The 3.3 V load is 125 mA. A single regulator supplies both 3.3 V devices.

1. **Linear option.** P = (12 − 3.3) × 0.125 = 1.09 W, plus quiescent loss 12 V × 5 mA = 0.06 W (assuming the LM1117's typical 5 mA), a total of 1.15 W. In the SOT-223 package the rise is 1.15 × 61.6 = 71 °C, giving 96 °C on a 25 °C bench. That is under the 125 °C limit, but a hot enclosure at 50 °C ambient would leave a margin of only 125 − 50 − 71 = 4 °C. The efficiency is 3.3 × 0.125 / (12 × 0.130) = 26 %. It works, but runs hot.
2. **Switching option.** At 90 % assumed efficiency, the loss is 3.3 × 0.125 × (1/0.9 − 1) = 0.046 W, which is about 25 times less than the 1.15 W above. The cost is an inductor, a larger board area and ripple on the rail.
3. **Combined option.** Use a buck converter to bring 12 V to 5 V, then an LDO to 3.3 V. The LDO drops 1.7 V × 0.125 A = 0.21 W (plus quiescent), which is a fine amount of heat, and its output is quieter than the buck's. If the sensor is a precision analog sensor, this is the better choice.
4. **Decoupling.** A 100 nF ceramic capacitor at each supply pin of the microcontroller and sensor, a 10 µF capacitor at each regulator output, and a bulk capacitor at the input connector.

The decision follows the numbers: the linear regulator's heat is the criterion, and noise sensitivity is the reason to keep a linear stage at the end.

## Common mistakes

- **Choosing a linear regulator for a large voltage drop.** Calculate (V<sub>in</sub> − V<sub>out</sub>) × I first. Several watts needs a heatsink or a different regulator.
- **Forgetting dropout.** A "3.3 V regulator" does not output 3.3 V from a 3.3 V input. Check V<sub>in</sub> against V<sub>out</sub> plus the maximum dropout over the whole battery range.
- **Reading a typical value as a guarantee.** Use the maximum dropout, the maximum quiescent current and the minimum current limit.
- **Using whatever capacitor is at hand on a regulator.** The output capacitor is part of the regulator's control loop. Check the datasheet for capacitance and ESR requirements.
- **A single decoupling capacitor, placed far away.** The capacitor must be close to the pin, with a short, low-inductance connection. A well-chosen value in the wrong place does little.
- **Ignoring DC-bias loss in ceramic capacitors.** The effective capacitance of high-permittivity ceramics falls when voltage is applied (see the capacitors chapter), so a 10 µF 6.3 V part on a 5 V rail may deliver much less.
- **Assuming the input source is stiff.** A battery's voltage sags under load, and a long wire to the supply adds resistance and inductance. Measure the input at the regulator pins.
- **Probing a switching rail with a long ground clip.** The spikes you see may be the probe's own loop; the oscilloscope chapter covers proper probing.
- **Mains wiring.** Do not build your own mains-powered supply. Use certified adapters.

## Check yourself

<details><summary>1. A 5 V rail feeds an LDO with 1.3 V maximum dropout that must produce 3.3 V at 600 mA, with a quiescent current of 5 mA. Does it regulate, and how much power does it dissipate?</summary>

The headroom is 5 − 3.3 = 1.7 V, which exceeds the 1.3 V dropout, so it regulates (with 0.4 V of margin). The power is (5 − 3.3) × 0.6 + 5 × 0.005 = 1.02 + 0.025 = 1.045 W. With θ<sub>JA</sub> = 61.6 °C/W, the junction rises 1.045 × 61.6 = 64 °C.
</details>

<details><summary>2. A buck converter turns 12 V into 5 V at 2 A using a 4.7 µH inductor at 1 MHz. What are the ideal duty cycle, the ripple current and the peak inductor current?</summary>

D = 5 / 12 = 0.417. ΔI<sub>L</sub> = 5 × (1 − 5/12) / (4.7 µH × 1 MHz) = 5 × 0.5833 / 4.7 = 0.620 A. The peak is 2 + 0.620 / 2 = 2.31 A, so the inductor must be rated well above that (the TPS62130 datasheet suggests about 20 % margin, about 2.8 A).
</details>

<details><summary>3. A boost converter must produce 12 V from a 5 V input. What duty cycle does the ideal formula give, and what happens to the input current compared with the output current?</summary>

From V<sub>out</sub> / V<sub>in</sub> = 1 / (1 − D): 12 / 5 = 2.4 = 1 / (1 − D), so 1 − D = 0.4167 and D = 0.583. Neglecting losses, the input power equals the output power, so the input current is 2.4 times the output current. A boost converter that delivers 1 A at 12 V draws at least 2.4 A from a 5 V source, and more once losses are included.
</details>

<details><summary>4. Why does a 10 µF capacitor next to a chip's power pin not make a 100 nF capacitor unnecessary?</summary>

Every real capacitor has series inductance (ESL), and above its self-resonant frequency it behaves as an inductor. For the same ESL, a larger capacitance resonates at a lower frequency (the chapter's example: 1.13 MHz for 10 µF against 11.3 MHz for 100 nF with an assumed 2 nH ESL), so above that frequency the large capacitor is an inductor and no longer helps. The two are complementary: the large one supplies the slow, large demands, and the small one the faster ones. The small capacitor must also sit closest to the pin.
</details>

<details><summary>5. A 1000 W load is fed at 12 V through a path of 0.2 mΩ, and the designer moves to 48 V through the same path. Compare the losses.</summary>

At 12 V the current is 1000 / 12 = 83.3 A, and the loss is 83.3² × 0.0002 = 1.39 W. At 48 V the current is 20.8 A, and the loss is 20.8² × 0.0002 = 0.087 W. The loss falls by 16 times, because the current falls by 4 times and loss goes as the square of current.
</details>

<details><summary>6. A 3.7 V (nominal) lithium-ion cell powers a 3.3 V, 300 mA load through an LDO with 0.3 V dropout. At what cell voltage does the output start to sag, and what does the cell's voltage range imply about this design?</summary>

The LDO needs V<sub>in</sub> ≥ 3.3 + 0.3 = 3.6 V. A typical cell runs from 4.2 V down to a cut-off near 2.5 to 3.0 V, so the output holds only while the cell is above 3.6 V, which wastes a part of the cell's capacity below that voltage. A buck-boost converter would keep the output up until the cell is nearly empty, at the cost of an inductor and switching noise.
</details>

## Go deeper

**Measure it.** Build a 5 V to 3.3 V linear regulator on a breadboard with a module based on an LDO, a 100 Ω to 10 Ω load, and a multimeter. Measure the input and output currents and voltages, then calculate the efficiency and check it against V<sub>out</sub>/V<sub>in</sub>. Touch the regulator after a minute (carefully; it may be hot) and compare with the temperature rise you calculated. Next, put a buck module in the same circuit and measure the efficiency again. An oscilloscope will show the switching ripple once you have read the signals and oscilloscope chapter.

**Read next.** The TPS62130 datasheet's sections on inductor and capacitor selection and on layout are short and a good example of how a manufacturer documents a regulator. SLVA072 is an older but clear explanation of LDO behaviour, and SLVA477C is a short derivation of the buck power-stage equations.

**Where this goes next.** The next chapters cover signals and the oscilloscope, which you will use to see ripple and noise on a rail, and then diodes and transistors, the parts the regulators here are built from. Later chapters on printed circuit boards and high-speed boards return to decoupling and to power integrity, and the chapter on power, heat and performance per watt connects supply efficiency to accelerator design.

**Further reading.** *The Art of Electronics* by Horowitz and Hill covers regulators and switching converters in its power-supply chapters. For power delivery in AI hardware, read the May 2026 Power Electronics News article listed under Sources, treating the claims of any single vendor as one view.
