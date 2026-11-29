---
title: Power supplies, regulators and decoupling
summary: Where a circuit's power comes from, why a linear regulator turns the voltage drop into heat, how a buck converter avoids that, and why every chip needs capacitors right beside its power pins.
level: foundation
minutes: 20
format: lessons
prerequisites: [capacitors-inductors-rc, reading-datasheets]
needs:
  - what a capacitor stores | capacitors-rc-timing
  - that an inductor resists a change in current | capacitors-inductors-rc
  - power = volts × amps, and that it becomes heat | voltage-current-resistance
  - finding a limit in a datasheet | reading-datasheets
reviewed: 2026-11-29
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
  - Linear regulator | https://en.wikipedia.org/wiki/Linear_regulator
  - Diodes Incorporated 1N4001 to 1N4007 rectifier datasheet (DS28002, 2024) | https://www.diodes.com/assets/Datasheets/ds28002.pdf
  - Boost converter (ideal transfer function) | https://en.wikipedia.org/wiki/Boost_converter
  - Buck-boost converter (ideal inverting transfer function) | https://en.wikipedia.org/wiki/Buck%E2%80%93boost_converter
  - Ripple (electrical) (capacitor-input filter ripple) | https://en.wikipedia.org/wiki/Ripple_(electrical)
---

## Why this matters

Every chip needs a few clean, steady voltages, made from whatever the battery, USB port or adapter supplies. An AI accelerator needs hundreds of amperes at under 1 V, so how well it is fed limits what it can do.

## What you will be able to do

- Work out the heat a regulator wastes, and choose linear or switching.
- Place decoupling capacitors where they actually help.
- Read a power tree, and say why accelerators are fed at high voltage.

## A battery is not a fixed voltage

A battery acts like a perfect voltage with a small resistor inside. Its voltage falls as it empties, and again whenever you draw current.

```figure
id: battery-sag
kind: interactive
what: A lithium-ion cell drawn as an ideal source and a 0.1 Ω internal resistance inside a dashed box, feeding a load. A knob beside the source sets the charge (3.0 V empty to 4.2 V full) and a knob beside the load sets the current (0 to 3 A). A gauge shows the voltage at the terminals, the part lost inside as I × r, and a 3.6 V line that a 3.3 V regulator with 0.3 V dropout needs.
teaches: A battery's voltage depends on its charge and on the current drawn, so whatever follows it must work over the whole range.
```

<details class="more"><summary>More detail: batteries, USB and wall adapters</summary>

**Batteries.** Model a cell as an open-circuit voltage in series with an internal resistance r: V<sub>terminal</sub> = V<sub>open</sub> − I × r. This is the loading effect from the dividers chapter. With an assumed r = 0.1 Ω (real values vary with chemistry, size, temperature and age), a 3.7 V cell delivering 1 A shows 3.7 − 1 × 0.1 = 3.6 V, and 1² × 0.1 = 0.1 W heats the cell.

According to Battery University, the common lithium-ion chemistries have a nominal 3.6 to 3.7 V, charge to 4.20 V, and are typically cut off at 2.50 V (3.00 V for NCA). Lithium iron phosphate is 3.20 to 3.30 V nominal, charged to 3.65 V. A "3.7 V" battery therefore runs from about 4.2 V down to about 3 V in use.

**USB.** A USB port supplies 5 V. USB Power Delivery revision 3.1 can deliver up to 240 W over a full-featured Type-C cable, using 28 V, 36 V and 48 V for 140 W, 180 W and 240 W (5 A each). Before that it was limited to 100 W at 20 V. The charger and device negotiate the voltage, so design for the voltage the device requests.

**Wall adapters.** A transformer or switching converter changes the voltage, diodes rectify it, and a capacitor smooths it. For a full-wave rectifier the ripple is roughly V<sub>pp</sub> ≈ I / (2fC), a rough estimate that assumes constant discharge. At 0.5 A from 1000 µF it is 0.5 / (2 × 50 × 0.001) = 5 V at 50 Hz, and 4.17 V at 60 Hz, so a regulator always follows. Mains voltage can kill: this course does not teach building mains-powered circuits. Buy certified adapters.

</details>

## A linear regulator burns the difference

A linear regulator is a resistor that adjusts itself to hold the output steady. The voltage it drops, times the current, becomes heat. It needs a minimum gap between input and output, its **dropout voltage**; an **LDO** (low-dropout regulator) is built for a small gap. It also uses a little current for itself, its **quiescent current**.

```figure
id: linear-regulator-heat
kind: interactive
what: An LM1117-3.3 drawn as a variable resistor in series with the load, with a control amplifier comparing a divider tap on the output with a 1.25 V reference. Knobs beside the source and the load set the input voltage and the load current. Labels show the volts across the pass element and the watts it burns, a thermometer shows the junction temperature against the 125 °C limit for a SOT-223 or TO-220 package, and a bar splits the input power into load and heat.
teaches: A linear regulator is a series variable resistor, so the dropped voltage times the current is turned into heat, and the efficiency is about Vout divided by Vin.
```

<details class="more"><summary>More detail: dropout, quiescent current, and reading a regulator datasheet</summary>

An internal control circuit compares the output with a reference and adjusts a pass transistor, so the unneeded voltage is dropped across it. The heat is **P ≈ (V<sub>in</sub> − V<sub>out</sub>) × I<sub>load</sub>** and the efficiency is about V<sub>out</sub> / V<sub>in</sub>: 12 V to 3.3 V can be at most 3.3 / 12 = 27.5 % efficient.

The **dropout voltage** is the input-to-output difference at which the regulator "ceases to regulate against further reductions in input voltage" (TI SLVA072). A **low-dropout (LDO)** regulator is designed for a small one: SLVA072 says an NPN Darlington pass element needs at least 1.6 V, a typical LDO less than 500 mV. The regulator's own supply current is the **quiescent current**, I<sub>q</sub> = I<sub>in</sub> − I<sub>out</sub>, and the efficiency including it is η = I<sub>out</sub> V<sub>out</sub> / ((I<sub>out</sub> + I<sub>q</sub>) V<sub>in</sub>). For a battery device that sleeps most of the time, I<sub>q</sub> can matter more than dropout.

| LM1117-3.3 (datasheet, 2023) | Value | Condition |
|---|---|---|
| Dropout voltage | 1.2 V typical, 1.3 V maximum | 800 mA, over temperature |
| Quiescent current | 5 mA typical, 10 mA maximum | V<sub>in</sub> ≤ 15 V |
| θ<sub>JA</sub> | 61.6 °C/W (SOT-223), 23.8 °C/W (TO-220) | soldered to a PCB |
| Junction temperature | 0 to 125 °C | LM1117 (not the "I" version) |

With the datasheet's formula P = (V<sub>in</sub> − V<sub>out</sub>) × I<sub>L</sub> + V<sub>in</sub> × I<sub>G</sub>:

- **5 V in, 500 mA:** 1.7 × 0.5 + 5 × 0.005 = **0.875 W**; rise 0.875 × 61.6 = 53.9 °C, so about 79 °C on a 25 °C bench. Efficiency 3.3 × 0.5 / (5 × 0.505) = 65 %.
- **12 V in, 500 mA:** 8.7 × 0.5 + 12 × 0.005 = **4.41 W**; a 272 °C rise in SOT-223 (thermal shutdown), 105 °C in TO-220, so 130 °C, still over the limit. Efficiency 27 %.
- **One lithium-ion cell:** at 800 mA it needs at least 3.3 + 1.3 = 4.6 V, which a single cell never reaches.

Linear regulators suit small drops, small currents and quiet analog supplies. They need no inductor and cause less electromagnetic interference than switchers (Wikipedia, Linear regulator).

**Reading a regulator datasheet, in order:** the front page (type, input range, current); absolute maximum ratings (20 V input for the LM1117; never exceed them); electrical characteristics with their conditions (design with the maximum dropout, not the typical); minimum load (1.7 mA typical for the adjustable LM1117); thermal data (θ<sub>JA</sub> depends on the board, so treat it as an estimate); capacitor requirements (the LM1117 needs at least 10 µF of tantalum at its output, with ESR between 0.3 Ω and 22 Ω, for stability); the typical-application schematic; and, for switchers, the layout section.

</details>

## A buck converter switches instead

A buck converter switches its input fully on and off, millions of times a second. An inductor and capacitor smooth the pulses to their average: the output is the duty cycle times the input.

```figure
id: buck-converter-waveforms
kind: interactive
what: A buck converter's power stage (switch, inductor, low-side switch, 22 µF output capacitor, load) beside three traces for two cycles at 2.5 MHz from 12 V. The switch-node pulse has a draggable switch-off edge that sets the duty cycle, with its average marked as the output; below it the inductor current ramps up and down around the load current; at the bottom is the magnified output ripple. Knobs set the inductance and the load current; the default is the TPS62130 example, D = 0.275, 0.435 A ripple.
teaches: How the switch's duty cycle sets the average output voltage, and how the inductor current and output ripple follow from it.
```

<details class="more"><summary>More detail: ripple, the TPS62130 numbers and its schematic</summary>

A switch that is fully off carries no current and one fully on has almost no voltage across it, so little power is lost in it. While the switch is on, the inductor's current ramps up; while it is off, the current keeps flowing through a diode or, in a **synchronous** converter, a second switch. If the inductor current never reaches zero (**continuous conduction**), the ideal output is V<sub>out</sub> = D × V<sub>in</sub>. TI's SLVA477C adds the efficiency: D = V<sub>out</sub> / (V<sub>in</sub> × η), and suggests 90 % as a worst-case planning estimate.

The inductor ripple is **ΔI<sub>L</sub> = V<sub>out</sub> × (1 − V<sub>out</sub>/V<sub>in</sub>) / (L × f<sub>sw</sub>)** (TPS62130 datasheet, equation 8). The peak current, I<sub>out</sub> + ΔI<sub>L</sub>/2, must stay below the inductor's saturation current.

The TPS62130 runs from 3 V to 17 V, up to 3 A, at typically 2.5 MHz. Its example: 12 V to 3.3 V at 3 A with 2.2 µH.

- D = 3.3 / 12 = 0.275.
- ΔI<sub>L</sub> = 3.3 × 0.725 / (2.2 µH × 2.5 MHz) = **0.435 A** peak to peak; an estimate, since the datasheet calls the frequency "approximately" 2.5 MHz.
- Peak 3 + 0.435/2 = 3.22 A; with the datasheet's suggested 20 % margin, look for at least 3.86 A saturation current.
- For 10 mV of ripple, C<sub>out(min)</sub> = ΔI<sub>L</sub> / (8 × f<sub>sw</sub> × ΔV<sub>out</sub>) = 2.2 µF (SLVA477C, equation 12); the datasheet recommends 22 µF. An assumed 5 mΩ ESR adds 5 mΩ × 0.435 A = 2.2 mV.

**Its typical-application schematic:** input capacitors C1 (10 µF) and C7 (0.1 µF), inductor L1 (2.2 µH) from the switch node SW, output capacitor C3 (22 µF), a feedback divider R1 and R2 setting V<sub>out</sub> = 0.8 V × (1 + R1/R2), pull-up R3 (100 kΩ) on power good, and soft-start capacitor C5 (3300 pF). Trace the power path first (input capacitor, SW, inductor, output capacitor, load), then the control pins.

**The price:** ripple at the switching frequency, sharp current edges that radiate (keep the switch, diode and input-capacitor loop small), an inductor, and more design effort.

</details>

## Linear or switching: let the heat decide

A linear regulator's waste grows with every volt it drops; a switcher's hardly changes. Below the output voltage, only a converter that steps up, a boost or buck-boost, can work.

```figure
id: regulator-choice
kind: interactive
what: A plot of heat wasted against input voltage (2.5 to 15 V) for a 3.3 V output. A red line for the LM1117 starts at 4.6 V and rises steeply; a flat green line is a buck converter at an assumed 90 % efficiency. Below 3.3 V a blue band says a step-up converter is needed, and between 3.3 V and 4.6 V a grey band marks the LDO's dropout. Brackets mark a lithium-ion cell (3.0 to 4.2 V), USB (5 V) and a 12 V adapter. The input voltage is dragged along the axis; buttons pick the load current (125 mA, 500 mA, 800 mA) and a panel gives the verdict.
teaches: The bigger the voltage drop, the stronger the case for a switching regulator, and an input that falls below the output needs a converter that can step up.
```

<details class="more"><summary>More detail: boost, buck-boost, and a worked choice</summary>

At 12 V to 3.3 V and 500 mA, the load gets 3.3 × 0.5 = 1.65 W. At an assumed 90 %, a buck draws 1.65 / 0.9 = 1.83 W and wastes 0.18 W, against 4.41 W for the LM1117; its input current is 0.153 A against 0.505 A. At 500 mA the load is above half the ripple current (0.2175 A), so it stays in continuous conduction; below that the TPS62130 enters power-save mode.

A **boost converter** connects the inductor to ground, lets its current build, then releases it through a diode into the output at a higher voltage: ideally V<sub>out</sub> / V<sub>in</sub> = 1 / (1 − D). A 3.7 V cell to 5 V needs D = 1 − 3.7/5 = 0.26. The simple **buck-boost** inverts: V<sub>out</sub> = −V<sub>in</sub> × D / (1 − D). A four-switch buck-boost steps up or down without inverting, which a battery device needs when the cell falls below its output.

| | Linear (LDO) | Buck | Boost / buck-boost |
|---|---|---|---|
| Output vs input | Lower only | Lower only | Higher, or either |
| Efficiency | ≈ V<sub>out</sub>/V<sub>in</sub> | Typically high | Typically high |
| Noise | Very low | Ripple and spikes | Ripple and spikes |
| Good for | Small drops, quiet analog | Large drops, big currents | Battery below the needed voltage |

**Worked choice: a 3.3 V sensor board on a 12 V adapter**, with a 100 mA microcontroller and a 25 mA sensor (125 mA).

1. **Linear:** (12 − 3.3) × 0.125 + 12 × 0.005 = 1.15 W. In SOT-223 that is a 71 °C rise, 96 °C on a 25 °C bench, but only 4 °C of margin in a 50 °C enclosure. Efficiency 26 %.
2. **Buck at 90 %:** 3.3 × 0.125 × (1/0.9 − 1) = 0.046 W, about 25 times less, at the cost of an inductor, board area and ripple.
3. **Buck to 5 V, then an LDO to 3.3 V:** the LDO drops 1.7 V × 0.125 A = 0.21 W and cleans the buck's ripple. Best for a precision analog sensor.
4. **Decoupling:** 100 nF at each supply pin, 10 µF at each regulator output, a bulk capacitor at the input.

</details>

## Put a small capacitor at every power pin

A chip's current jumps in nanoseconds, far faster than a regulator can respond. A capacitor beside the pin supplies the jump, but only if the loop through it is short.

```figure
id: decoupling-placement
kind: interactive
what: Top view of a regulator and a chip joined by a supply trace and a ground trace, with a 100 nF capacitor that can be dragged along the traces from the chip's VDD pin to the regulator. The loop from the pin through the capacitor and back to the ground pin is shaded green when short and red when long. Below, the supply at the chip's pin against time (0 to 12 ns) shows the dip when the chip draws 20 mA more in 1 ns, against the 200 mV dip with no capacitor.
teaches: Decoupling works only if the loop from the chip's power pin through the capacitor and back to its ground pin is small, so placement matters as much as capacitance.
```

<details class="more"><summary>More detail: why one capacitor is not enough, and the standard recipe</summary>

Supply wires have inductance, and V = L × dI/dt. With assumed numbers, an extra 20 mA within 1 ns through 10 nH dips the supply by 10 nH × 20 mA / 1 ns = 0.2 V. A local capacitor supplies the current instead, sagging by ΔV = I × Δt / C: 100 mA for 10 ns from 100 nF is 0.1 × 10 ns / 100 nF = 10 mV. The regulator then recharges it slowly.

Real capacitors have series resistance (ESR) and inductance (ESL), so above their self-resonant frequency, 1 / (2π√(LC)), they act as inductors. With an assumed 2 nH ESL, 100 nF resonates at 11.3 MHz and 10 µF at 1.13 MHz. One capacitor is not enough.

Microchip's AN5603 recommends, in general, three: a large one (its example is 10 µF, which "could range from 4.7 µF to 47 µF"), a 1 µF, and a 0.01 µF "as close as possible to the power pin". Common practice on microcontroller boards is 100 nF per power pin plus bulk per rail, but follow the chip's datasheet. A ferrite bead in series can isolate a noisy chip.

AN5603 also says to place them one inch or closer, connected through vias and very short traces, because the connection's inductance adds to the capacitor's own. The smallest goes closest: 100 nF 5 cm away on a thin trace helps much less than at 2 mm.

</details>

## A power tree starts in order

A power tree shows which regulator feeds which. Each supply line, or rail, has its own regulator. Wiring each regulator's power-good output ("my output is ready") to the next one's enable pin (its on switch) makes the rails start in a safe order.

```figure
id: power-tree-example
kind: interactive
what: A power tree drawn left to right: 12 V connector, fuse, reverse-polarity protection and a TVS across the input, a buck converter to 5 V, and from 5 V a buck to 3.3 V and an LDO to 1.8 V. Dashed lines run from the 5 V buck's power-good (PG) to the 3.3 V buck's enable (EN), and from the 3.3 V PG to the LDO's EN. Below, the start-up voltage of each rail against time, with a draggable time marker that colours each block as it starts and reaches power good. A switch ties every EN to the input instead, and clicking a block explains it.
teaches: How power flows through a board, which regulator feeds which, and how power-good and enable signals force the order in which rails start.
```

<details class="more"><summary>More detail: enable, power good, soft start and protection</summary>

A real AI accelerator board has a tree several levels deep, from a 48 V or 12 V rack feed down to a sub-1 V core rail.

**Enable (EN)** switches a regulator on or off. **Power good (PG)** tells other circuits the rail is in range. On the TPS62130, EN high turns the device on and PG is an open-drain output that is high when the output is ready; its datasheet notes that connecting one PG to the next EN sequences the rails. Many chips with several supplies specify the order they may be applied, and one that sees them out of order can latch up or draw excess current.

**Soft start** ramps the output slowly so the output capacitors do not draw a surge (the TPS62130's SS/TR pin sets the slope). A **fuse** melts above a rated current. **Reverse-polarity protection** stops damage from a backwards supply; a series diode costs its forward drop (the 1N4007 is specified at 1.0 V maximum at 1 A, so up to about 1 W at 1 A), and a transistor circuit drops far less. A **TVS** clamps voltage spikes, for example from a long cable.

</details>

## Accelerators are fed at high voltage

An accelerator draws hundreds of watts at under 1 V: hundreds of amperes. Copper wastes I² R, so power travels at 12 V or 48 V and is converted right beside the chip.

```figure
id: accelerator-power-delivery
kind: interactive
what: A log-log plot of the power lost in the copper against the voltage at which 700 W travels (0.8 to 60 V), with the 0.8 V core, 12 V and 48 V marked. A dot dragged along the curve shows the current and the loss; a blue dot on a scale at the right sets the path resistance from 5 µΩ to 400 µΩ. Read-outs give the current, the loss as a share of 700 W and the voltage drop.
teaches: Loss in the delivery path goes as the square of the current, so the same power at a higher voltage wastes far less, which is why accelerators convert to their core voltage as close to the chip as possible.
```

<details class="more"><summary>More detail: the numbers, and vertical power delivery</summary>

NVIDIA's product page lists a maximum thermal design power of up to 700 W (configurable) for the H100 SXM. A May 2026 Power Electronics News article describes AI processors at sub-1 V core voltage absorbing several hundred amperes, with peaks that approach or exceed 1 kA.

If all 700 W went through one core rail at an assumed 0.8 V (the H100's rail voltages are not published, and its power is not all on one rail), the current would be 700 / 0.8 = 875 A. Through an assumed 100 µΩ, the loss is 875² × 100 µΩ = 77 W, 11 % of the chip's power, and the drop is 875 × 100 µΩ = 88 mV.

In eeNews Europe (2020), a Vicor executive says 500 A through a server board's 400 µΩ burns 100 W (500² × 400 µΩ = 100 W, which checks), and that a vertical design reaches about 5 µΩ at 1000 A (5 W). These are vendor statements, quoted for scale.

Two strategies follow. **Vertical power delivery** puts the last conversion beside or under the processor, so the big current travels millimetres. **Higher distribution voltage:** 1000 W is 83 A at 12 V and 21 A at 48 V, so the loss in the same copper falls 4² = 16 times. **Multi-phase** buck converters split the current between several staggered stages, so each carries a fraction and the ripple partly cancels. On the die, a metal mesh and on-die and in-package capacitors do the same jobs at a smaller scale.

</details>

## Common mistakes

- **A linear regulator for a big drop.** Work out (V<sub>in</sub> − V<sub>out</sub>) × I first.
- **Forgetting dropout.** Check the lowest input, a flat battery included, against V<sub>out</sub> plus the maximum dropout.
- **Typical values as guarantees.** Design with the maximum dropout and quiescent current.
- **Any output capacitor.** The regulator needs the right one to stay steady; check the required ESR.
- **One decoupling capacitor, far away.** Put a small one at each power pin.
- **Ceramics shrink under voltage.** A 10 µF 6.3 V ceramic on a 5 V rail may give much less than 10 µF.
- **Measuring a switching rail with a long ground lead.** The spikes may come from the lead's own loop.
- **Building mains supplies.** Use certified adapters.

## Check yourself

<details><summary>1. A 5 V rail feeds an LDO with 1.3 V maximum dropout that must produce 3.3 V at 600 mA, with a quiescent current of 5 mA. Does it regulate, and how much power does it dissipate?</summary>

The headroom is 5 − 3.3 = 1.7 V, which exceeds the 1.3 V dropout, so it regulates (with 0.4 V of margin). The power is (5 − 3.3) × 0.6 + 5 × 0.005 = 1.02 + 0.025 = 1.045 W. With θ<sub>JA</sub> = 61.6 °C/W, the junction rises 1.045 × 61.6 = 64 °C.
</details>

<details><summary>2. A buck converter turns 12 V into 5 V at 2 A using a 4.7 µH inductor at 1 MHz. What are the ideal duty cycle, the ripple current ΔI<sub>L</sub> = V<sub>out</sub> × (1 − V<sub>out</sub>/V<sub>in</sub>) / (L × f), and the peak inductor current, which is the load current plus half the ripple?</summary>

D = 5 / 12 = 0.417. ΔI<sub>L</sub> = 5 × (1 − 5/12) / (4.7 µH × 1 MHz) = 5 × 0.5833 / 4.7 = 0.620 A. The peak is 2 + 0.620 / 2 = 2.31 A, so the inductor must be rated well above that (the TPS62130 datasheet suggests about 20 % margin, about 2.8 A).
</details>

<details><summary>3. A boost converter must produce 12 V from a 5 V input. Its ideal formula is V<sub>out</sub> / V<sub>in</sub> = 1 / (1 − D), where D is the duty cycle. What duty cycle does it give, and what happens to the input current compared with the output current?</summary>

From V<sub>out</sub> / V<sub>in</sub> = 1 / (1 − D): 12 / 5 = 2.4 = 1 / (1 − D), so 1 − D = 0.4167 and D = 0.583. Neglecting losses, the input power equals the output power, so the input current is 2.4 times the output current. A boost converter that delivers 1 A at 12 V draws at least 2.4 A from a 5 V source, and more once losses are included.
</details>

<details><summary>4. Why does a 10 µF capacitor next to a chip's power pin not make a 100 nF capacitor unnecessary?</summary>

Every real capacitor has series inductance (ESL), and above its self-resonant frequency it behaves as an inductor. For the same ESL, a larger capacitance resonates at a lower frequency (1.13 MHz for 10 µF against 11.3 MHz for 100 nF with an assumed 2 nH ESL), so above that frequency the large capacitor is an inductor and no longer helps. The two are complementary: the large one supplies the slow, large demands, and the small one the faster ones. The small capacitor must also sit closest to the pin.
</details>

<details><summary>5. A 1000 W load is fed at 12 V through a path of 0.2 mΩ, and the designer moves to 48 V through the same path. Compare the losses.</summary>

At 12 V the current is 1000 / 12 = 83.3 A, and the loss is 83.3² × 0.0002 = 1.39 W. At 48 V the current is 20.8 A, and the loss is 20.8² × 0.0002 = 0.087 W. The loss falls by 16 times, because the current falls by 4 times and loss goes as the square of current.
</details>

<details><summary>6. A 3.7 V (nominal) lithium-ion cell powers a 3.3 V, 300 mA load through an LDO with 0.3 V dropout. At what cell voltage does the output start to sag, and what does the cell's voltage range imply about this design?</summary>

The LDO needs V<sub>in</sub> ≥ 3.3 + 0.3 = 3.6 V. A typical cell runs from 4.2 V down to a cut-off near 2.5 to 3.0 V, so the output holds only while the cell is above 3.6 V, which wastes a part of the cell's capacity below that voltage. Under load the cell's internal resistance pulls its terminals lower still. A buck-boost converter would keep the output up until the cell is nearly empty, at the cost of an inductor and switching noise.
</details>

## Go deeper

**Measure it.** Feed a 5 V to 3.3 V LDO module a 100 Ω to 10 Ω load. Measure input and output, compare the efficiency with V<sub>out</sub>/V<sub>in</sub>, and carefully feel the heat. Then try a buck module.

**Read.** The TPS62130 datasheet's inductor, capacitor and layout sections; SLVA072 on LDOs; SLVA477C on the buck equations. *The Art of Electronics* (Horowitz and Hill) covers regulators and switchers.

**Next chapter:** signals and the oscilloscope, to see ripple and noise on a rail.
