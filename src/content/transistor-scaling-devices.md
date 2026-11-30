---
title: 'Transistors at scale: planar, FinFET and gate-all-around'
summary: What Moore's law and Dennard scaling each say, why the voltage stopped falling, how FinFETs and nanosheets keep the gate in control, why node names are labels, and why SRAM and power now limit AI chips more than transistor count.
level: advanced
minutes: 25
format: lessons
prerequisites: [transistors-bjt-mosfet, cmos-logic-gates, power-thermals-efficiency]
needs:
  - a MOSFET's gate, channel, source, drain and threshold voltage | transistors-bjt-mosfet
  - dynamic power is C × V² × f, and transistors leak | power-thermals-efficiency
  - SRAM is the fast on-chip memory AI chips rely on | memory-systems-for-ai
  - standard cells come in several drive strengths | synthesis-standard-cells
  - IR drop in the on-chip power grid | timing-closure-signoff
reviewed: 2026-11-30
sources:
  - IEEE IRDS, 2022 Executive Summary (node naming, Table ES3 roadmap, scaling eras) | https://irds.ieee.org/images/files/pdf/2022/2022IRDS_ES.pdf
  - IEEE IRDS, 2022 More Moore chapter (devices, FinFET to GAA, Table MM-10 bit-cell area, backside power, variability) | https://irds.ieee.org/images/files/pdf/2022/2022IRDS_MM.pdf
  - Dennard et al., Design of ion-implanted MOSFET's with very small physical dimensions (IEEE JSSC, 1974) | https://web.stanford.edu/class/cs114/readings/dennard.pdf
  - Moore, Cramming more components onto integrated circuits (Electronics, 1965) | https://web.stanford.edu/class/cs114/readings/moore.pdf
  - Horowitz, Computing's energy problem and what we can do about it (ISSCC 2014) | https://gwern.net/doc/cs/hardware/2014-horowitz-2.pdf
  - Colinge, The new generation of SOI MOSFETs (Romanian Journal of Information Science and Technology 11(1), 2008, Table 2: natural length; the free PDF is on romjist.ro) | https://www.semanticscholar.org/paper/The-New-Generation-of-SOI-MOSFETs-Colinge/3868d13546ba279ce1925e72ac58b7c4b0171b69
  - Intel, Intel reinvents transistors using new 3-D structure (press release, 4 May 2011) | https://www.intc.com/news-events/press-releases/detail/655/intel-reinvents-transistors-using-new-3-d-structure
  - Intel, Intel's transistor technology breakthrough, high-k and metal gate (press release, 27 January 2007) | https://www.intc.com/news-events/press-releases/detail/1065/intels-transistor-technology-breakthrough-represents
  - Samsung, Samsung begins chip production using 3nm process technology with GAA architecture (press release, June 2022) | https://news.samsung.com/global/samsung-begins-chip-production-using-3nm-process-technology-with-gaa-architecture
  - TSMC, 2nm technology (N2) | https://www.tsmc.com/english/dedicatedFoundry/technology/logic/l_2nm
  - TSMC, A16 technology | https://www.tsmc.com/english/dedicatedFoundry/technology/logic/l_A16
  - Intel Foundry, Intel 18A (RibbonFET and PowerVia) | https://www.intel.com/content/www/us/en/foundry/process/18a.html
  - Wu et al. (TSMC), A 7nm CMOS platform technology featuring 4th generation FinFET transistors with a 0.027um2 high density 6-T SRAM cell (IEDM 2016) | https://ieeexplore.ieee.org/document/7838333/
  - Yeap et al. (TSMC), 5nm CMOS production technology platform featuring full-fledged EUV, and high mobility channel FinFETs with densest 0.021µm2 SRAM cells (IEDM 2019) | https://doi.org/10.1109/IEDM19573.2019.8993577
  - IEEE Spectrum, Intel, Synopsys, TSMC all unveil record memory densities (26 February 2025, on the ISSCC 2025 SRAM papers) | https://spectrum.ieee.org/sram-intel-tsmc
  - NVIDIA, NVIDIA Hopper architecture in depth (technical blog) | https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/
  - Intel 4004 (transistor count and year) | https://en.wikipedia.org/wiki/Intel_4004
---

## Why this matters

An AI chip's speed, memory and power budget all start with one transistor. For decades every new factory process gave more transistors that were also faster and no hotter. That deal has ended. You still get more transistors, but not the power to run them all at once, and on-chip memory barely shrinks.

## What you will be able to do

- Say what Moore's law and Dennard scaling claim, and why the voltage stopped falling.
- Explain why transistors went from flat, to fins, to stacked sheets.
- Read a node name, a roadmap row and an SRAM figure without being fooled.

## Moore counted transistors, Dennard kept them cool

**Moore's law** (1965) observes that the number of transistors on a chip keeps doubling, now about every two years. **Dennard scaling** (1974) is a recipe: shrink every length and the voltage together, and each transistor gets faster while the power per mm² stays flat.

```figure
id: dennard-power-density
kind: interactive
what: A plot of power per mm² (log scale, ×0.5 to ×64) against process generation 0 to 6, each generation a 0.7× shrink that doubles transistors per mm². A dotted green line stays flat at ×1 (Dennard scaling). A red flag marks the generation after which the voltage stops falling; after it, a black line (clock held) rises ×1.41 per generation and a dashed blue line (clock still rising) ×2. An orange dot drags along the generations; beside the plot an 8 × 8 chip shows, in orange, the share of its blocks that can run at once within generation 0's power per mm².
teaches: Dennard scaling kept power per mm² flat only while the voltage fell with size; once it stopped, every shrink made the chip hotter per mm², so only part of it can run at once.
```

<details class="more"><summary>More detail: the two papers, and the arithmetic</summary>

**Moore, 1965.** Gordon Moore noted that the number of components per chip at the lowest cost per component had been rising by roughly a factor of two per year, and expected about 65,000 by 1975. The IRDS (International Roadmap for Devices and Systems) describes the pace since as a doubling every two years on average. It is a statement about manufacturing and cost, not speed or power. A check over a long span: the Intel 4004 (1971) had 2,300 transistors and NVIDIA's H100 die (2022) has 80 billion. The ratio is 80 × 10⁹ ÷ 2,300 = 3.5 × 10⁷, which is 25.1 doublings in 51 years: one every 2.0 years.

**Dennard, 1974.** Scale every dimension by 1/κ, scale the voltages by 1/κ and raise the doping by κ. Table I of the paper then gives:

| Quantity | Scales by |
|---|---|
| Device dimensions, voltage, current, capacitance | 1/κ |
| Delay per circuit | 1/κ |
| Power per circuit | 1/κ² |
| Area per circuit | 1/κ² |
| **Power density** | **1** |

Power per circuit and area both fall as 1/κ², so power per mm² is unchanged; the paper notes the cooling problem "is essentially unchanged". The paper also warned that wires scale worse than transistors: a scaled wire has κ times the resistance, so its IR drop grows relative to the lower supply, and its current density rises by κ.

**The drawing's arithmetic.** κ = √2 ≈ 1.41 per generation halves the area of a circuit. If the voltage stays fixed and the clock is held, power per circuit falls only with capacitance (1/κ) while area falls as 1/κ², so power per mm² rises by 1.41 each generation: 1.41⁵ = 5.7 after five. If the clock keeps rising by κ as well, it rises by 2 each generation. This counts dynamic power only; leakage makes it worse.

</details>

## Why the voltage stopped falling

A lower supply needs a lower **threshold voltage**, the gate voltage at which the transistor turns on. But below threshold the current falls only tenfold per about 60 mV of gate voltage at room temperature, so every cut in threshold makes each switch leak more when off. In the early 2000s leakage stopped the voltage falling.

```figure
id: subthreshold-leakage
kind: interactive
what: A log-scale plot of drain current against gate voltage from 0 to 0.9 V. A dashed grey curve is a device with a 0.4 V threshold; a blue curve has a threshold the learner drags with an orange dot. Below threshold the curves fall tenfold per 59.5 mV (27 °C) or 71 mV (85 °C, chosen with a switch). At 0 V a red bar shows how many times more the new device leaks than the 0.4 V one. A dashed green line marks a 0.7 V supply.
teaches: Each 60 to 70 mV cut in threshold voltage multiplies the off-current tenfold, and the supply has to stay well above the threshold, so neither could keep shrinking.
```

<details class="more"><summary>More detail: the swing, the numbers and the history</summary>

Below threshold, the current changes tenfold for every **subthreshold swing** S of gate voltage. In an ordinary MOSFET, S cannot beat ln(10) × kT/q, because it comes from the thermal energy of the electrons crossing the barrier: 59.5 mV per decade at 300 K and 71 mV at 358 K (85 °C). Real devices are worse. Dennard's paper already noted that "the subthreshold behavior does not scale as desired".

Lowering the threshold by 100 mV multiplies the off-current by 10<sup>100/59.5</sup> = 48 at the ideal swing, or 10<sup>100/70</sup> = 27 at 70 mV per decade. A chip that leaked 1 W would leak 27 W. That is why foundries offer several threshold-voltage flavours of each cell, and synthesis uses the leaky low-threshold ones only on critical paths.

Horowitz (ISSCC 2014) tells the history: in the 1990s voltage fell more slowly than size while clocks rose faster, so power density grew. In the early 2000s processors hit the roughly 100 W limit of air cooling, and voltage scaling slowed "since it was no longer possible to scale the threshold voltage due to rising leakage currents." Clocks stopped rising and chips got more cores instead.

The supply still creeps down slowly. The IRDS 2022 roadmap (Table ES3) lists 0.75 V for 2021, 0.70 V for 2022 and 0.65 V for 2025; its notes say leaky FinFETs forced 0.75 V in 2021. Dynamic energy goes as V², so 0.75 to 0.65 V saves 1 − (0.65 ÷ 0.75)² = 25 %.

</details>

## The gate must out-pull the drain

In a short transistor, the drain's voltage reaches under the gate and helps turn the channel on, so it leaks even when it should be off. These are **short-channel effects**. A flat, **planar** transistor has its gate on one side only, so it loses this tug-of-war first.

```figure
id: gate-control-length
kind: interactive
what: Three transistors drawn along the channel, source on the left and drain on the right, each with a small cross-section icon (planar with the gate on top, a FinFET with the gate on three sides, a nanosheet stack with the gate all round). A red zone at the drain end of each channel marks the natural length, the stretch the drain controls (4.2, 2.4 and 1.9 nm). The learner drags the drain to set the gate length from 5 to 40 nm, with IRDS gate lengths for 2022 (16 nm) and 2028 (12 nm) marked; each row says whether the gate is in control (10 or more times the zone), the drain is creeping in (5 to 10 times) or the drain takes over.
teaches: The more sides the gate covers, the shorter the zone the drain controls, so the gate can be made shorter before the transistor starts to leak.
```

<details class="more"><summary>More detail: short-channel effects, and the fixes before fins</summary>

As the channel shortens, the threshold voltage falls (roll-off), the drain lowers the barrier at the source (drain-induced barrier lowering, DIBL), the swing gets worse, and current leaks through paths deep in the silicon that the gate barely reaches.

The red zone is the **natural length** λ = √(ε<sub>si</sub> ÷ (n × ε<sub>ox</sub>) × t<sub>si</sub> × t<sub>ox</sub>), where n is the number of gate sides, t<sub>si</sub> the silicon body thickness and t<sub>ox</sub> the gate insulator thickness. Colinge (2008) gives the formulas and the rule that a device is free of short-channel effects when its gate is longer than 5 to 10 λ. More sides, a thinner body and a thinner or high-k insulator all shrink λ.

Planar transistors held on with heavier doping, thinner gate oxide and two big fixes. **Strain** (stretching or squeezing the silicon crystal) speeds up the carriers. The **high-k metal gate** replaced the silicon dioxide insulator with a thicker hafnium-based one and the silicon gate with metal: Intel announced it on 27 January 2007 for its 45 nm process, claiming gate leakage more than 10 times lower and source-drain leakage more than five times lower (company claims).

</details>

## Wrap the gate around the channel

A **FinFET** stands the channel up as a thin fin, with the gate over its top and both sides. A **gate-all-around (GAA)** transistor stacks flat **nanosheets** with the gate on all four sides. Both keep the gate in charge at shorter lengths; the price is that width comes in whole fins or sheets.

```figure
id: transistor-structures-3d
kind: 3d
what: Three transistors side by side as 3D models, each with a source, a drain and a gate. Planar, a flat channel with the gate on top only; FinFET, three vertical fins 40 nm tall and 6 nm wide with the gate draped over each; nanosheet, three horizontal sheets 20 nm wide and 5 nm thick with the gate filling the gaps. Each gate has an orange grip that lifts it off to show, in gold, the channel faces it touches (1, 3 and 4 sides), and a panel gives the effective width (86 nm per fin, 150 nm for the sheet stack).
teaches: How far the gate wraps the channel in each structure, and why fin and sheet transistors get their width in whole steps.
```

Cut across the channel, as a microscope image does, and you can read the fin height and width, or the sheet count and size.

```figure
id: fin-nanosheet-cross-sections
kind: interactive
what: Two schematic cross-sections cut across the channel, with 20 nm scale bars. Left, three FinFET fins (6 nm wide, 40 nm tall) with high-k, work-function metal and gate metal draped over them, labelled with H, W and fin pitch. Right, three nanosheets (20 nm wide, 5 nm thick) with the same layers wrapped fully round each. Orange dots drag the fin height and the top sheet's width, and a small top view switches the direction of the cut.
teaches: How to tell a FinFET from a nanosheet device in a cross-section, which dimensions you can read from it, and why the direction of the cut matters.
```

<details class="more"><summary>More detail: who shipped them, the width arithmetic, and reading a cross-section</summary>

**Dates.** The FinFET was described in research papers around 2000 (Hisamoto, Hu and co-authors). Intel announced on 4 May 2011 that its 22 nm "Ivy Bridge" chips would be the first high-volume ones with three-sided "Tri-Gate" transistors, claiming up to 37 % more performance at low voltage than its 32 nm planar transistors, or less than half the power at the same performance. Samsung announced initial production of a 3 nm-class GAA process (its MBCFET) in June 2022. TSMC says its N2, its first nanosheet process, "has started volume production in 4Q25 as planned". Intel Foundry calls RibbonFET its gate-all-around transistor and lists Intel 18A as in high-volume production (pages read November 2026). The IRDS 2022 roadmap expects FinFETs to give way to lateral GAA, and later the **complementary FET (CFET)**, which stacks the p-type transistor on the n-type one; CFET is still a roadmap direction.

**Width.** A fin is gated on its top and both sides, so W<sub>eff</sub> ≈ 2H + W = 2 × 40 + 6 = 86 nm per fin (invented sizes). A transistor that needs 170 nm gets two fins (172 nm); you cannot buy 1.3 fins, which is why cell libraries list drive strengths by fin count. A sheet is gated on four sides: three sheets of 20 × 5 nm give 3 × (2 × 20 + 2 × 5) = 150 nm, and the sheet width can be drawn wider or narrower.

**Reading a cut.** First ask which way it was cut. Along the channel you see source, gate and drain side by side, and can measure the gate length and the gate pitch. Across the channel you see the fins or the sheet stack inside the gate. Then find the thin high-k layer, the work-function metals that set the threshold, and the fill metal. Take sizes from the scale bar, never from the process name.

</details>

## Power from the back of the wafer

Normally power and signal wires share the metal layers above the transistors, and the supply climbs down through all of them, losing voltage on the way. **Backside power delivery** feeds power from underneath instead, freeing the top layers for signals and shortening the supply path.

```figure
id: backside-power-cross-section
kind: interactive
what: Two cross-sections of a chip side by side. Conventional, with power (red) and signal (blue) wires sharing the metal layers above the transistors and the power bump on top; backside power, with only signals above and power coming up from back-side metal through nano-TSVs into each cell. The learner drags the VDD power bump from the top of the die to the back, and counters show the signal tracks freed and the metal layers on the supply path.
teaches: Moving the power network under the transistors frees front-side tracks for signals and shortens the supply path, at the cost of a thinned, bonded wafer.
```

<details class="more"><summary>More detail: what the foundries say, and the costs</summary>

Intel's PowerVia "embeds nano-scale through-silicon vias (nano-TSVs) in every standard cell"; Intel claims up to 10 times lower worst-case dynamic voltage droop and up to 11 % block-level area compaction in routed designs. TSMC's A16 page describes nanosheet transistors with a "backside power rail" that improves logic density. In the IRDS 2022 roadmap (Table MM-10) the power rail moves from the front side in 2022 to a buried rail from 2025. These are the companies' own claims and depend on the design.

The costs: the wafer must be thinned and bonded to a carrier, and the heat now leaves through the front-side stack instead of through bulk silicon. For a hot AI chip, both the IR-drop gain and the changed heat path matter. Backside power does not shrink the SRAM bit cell: an Intel engineer told IEEE Spectrum that using it inside the cell would make the cell about 10 % larger.

</details>

## Node names are labels, not lengths

"3 nm" is not the size of anything on the chip. Node names once matched a real length; now each new name is simply about 0.7 times the last. The IRDS roadmap uses real spacings instead: G, the gate pitch, and M, the tightest metal pitch.

```figure
id: node-label-vs-pitch
kind: interactive
what: The IRDS 2022 Table ES3 rows for 2021, 2022, 2025 and 2028 drawn to one scale. A row of gates at the contacted gate pitch (51, 48, 45, 42 nm) with their gate lengths (17, 16, 14, 12 nm) and contacts between them, a row of the tightest metal lines at their pitch (29, 24, 20, 16 nm), and the node label ("5", "3", "2", "1.5") drawn as a red bar as if it were a length. The learner drags the year along a timeline.
teaches: The label shrinks far faster than any real dimension, and is smaller than the gate itself, so compare pitches, not names.
```

<details class="more"><summary>More detail: how the names drifted, and the roadmap table</summary>

The IRDS 2022 summary explains that the node was once half the pitch of the tightest metal lines, which in the 1970s to 1990s was about the gate length too. Then some companies averaged the two, others used the gate length, until "the technology node definition became 70% of whatever the name of the node of the previous generation was". The result is "a complete detachment between IC features and technology nodes' names", and the label row of its table "clearly appears to be completely disconnected from reality". Measured by the old rule, it says, the industry is "not in the 7 nm or 10 nm generation but barely in the 18 nm generation".

| Year (projection) | G (gate pitch) | M (metal pitch) | Label | Vdd | Digital block area |
|---|---|---|---|---|---|
| 2021 | 51 nm | 29 nm | "5" | 0.75 V | 1.00 |
| 2022 | 48 nm | 24 nm | "3" | 0.70 V | 1.00 |
| 2025 | 45 nm | 20 nm | "2" | 0.65 V | 0.74 |
| 2028 | 42 nm | 16 nm | "1.5" | 0.65 V | 0.55 |

The gate pitch falls 18 % in seven years while the label falls from 5 to 1.5. Logic area falls to 0.55 from 2022 to 2028, a 1.8× density gain in six years, against the 8× that a doubling every two years would give. Later rows rely on stacked tiers of transistors.

Companies' names differ too: NVIDIA makes the H100 on "the TSMC 4N process customized for NVIDIA", which names a process, not a size. To compare processes, ask for gate pitch, metal pitch, standard-cell height and SRAM bit-cell area, and treat quoted gains as the vendor's claims.

</details>

## What a shrink gives an AI chip

A new process still fits more logic, and so more multiply-accumulate units, into each mm². But **SRAM**, the on-chip memory an accelerator lives on, shrinks much less, and power per mm² keeps rising. On a new process, memory and heat, not transistor count, usually set the limits.

```figure
id: sram-logic-scaling
kind: interactive
what: A die that starts in 2022 as half logic (orange) and half SRAM (blue), drawn inside a dashed outline of its 2022 size. The learner drags a dot along 2022, 2025 and 2028; the logic shrinks with the IRDS digital block area (1.00, 0.74, 0.55) and the SRAM with the IRDS bit-cell area (0.0184, 0.0187, 0.0121 µm²), so the SRAM share grows to 58 % in 2025. Beside it, bars of measured densest bit cells - TSMC 7 nm 0.027 µm² (IEDM 2016), TSMC 5 nm 0.021 µm² (IEDM 2019), TSMC N2 0.021 µm² (ISSCC 2025).
teaches: Logic density keeps improving while SRAM density stalls, so memory takes a growing share of an AI chip's area.
```

<details class="more"><summary>More detail: the SRAM numbers, variability and cost</summary>

**Measured bit cells.** TSMC's papers give 0.027 µm² for the high-density six-transistor cell of its 7 nm platform (IEDM 2016) and 0.021 µm² for 5 nm (IEDM 2019): 0.021 ÷ 0.027 = 0.78, far from the old halving per generation. At ISSCC 2025 both TSMC (N2) and Intel (18A) showed SRAM at 38.1 Mb per mm², still on a 0.021 µm² cell; TSMC's gain of close to 10 % came from longer bit lines and less surrounding circuitry, not a smaller cell (IEEE Spectrum, 26 February 2025).

**Roadmap.** IRDS 2022 Table MM-10 projects 0.0184 µm² in 2022, 0.0187 µm² in 2025 and 0.0121 µm² in 2028. The text says "bitcell scaling is slowing down because of the slow-down of the device (e.g., fin) pitch and gate pitch", and that this "brings disintegration of last-level-cache and/or buffer memories as a stacked die on logic".

**Size it.** 64 MiB is 536,870,912 bits; at 0.021 µm² that is 11.3 mm² of bit cells alone, before decoders, sense amplifiers and spare rows.

**Variability.** Identical drawn transistors differ: dopant atoms and the rough edges of fins and gates vary. The IRDS notes that less variability would allow a lower Vdd; it is SRAM that sets the lowest voltage a chip can use.

**Cost and power.** The IRDS target per node is more than 30 % less area for "<30% more wafer cost"; these are goals, and this chapter quotes no measured cost per transistor. The IRDS also warns that a chip held to constant power density must lower its average clock. Horowitz concludes that once chips are power-limited, the main lever is matching hardware to the application: the case for accelerators.

</details>

## Common mistakes

- **Using Moore's law for speed or power.** It counts transistors. Speed at constant power per mm² came from Dennard scaling, which ended.
- **Reading "3 nm" as a size.** It is a label; compare gate pitch and metal pitch.
- **Thinking fins and nanosheets exist to be smaller.** They keep the gate in control of a short channel, so the transistor does not leak.
- **Expecting the voltage to keep falling.** Leakage puts a floor under the threshold voltage, and so under the supply.
- **Assuming SRAM shrinks like logic.** It does not, so on-chip memory takes a growing share of an AI chip.
- **Taking a foundry's claims as measurements.**

## Check yourself

<details><summary>1. A shrink doubles the transistors per mm². Under Dennard scaling, what happens to the power per mm²? What if the voltage cannot fall and the clock is held?</summary>

Under Dennard scaling it stays the same, because voltage, current and capacitance all shrink with size. With the voltage stuck and the clock held, power per mm² rises about 1.41 times per generation (5.7 times after five), so at the old power per mm² only part of the chip can run at once.
</details>

<details><summary>2. Below threshold, current falls tenfold per 60 mV. A designer lowers the threshold voltage by 120 mV. How much more does each transistor leak when off, and why does this stop the supply voltage falling?</summary>

120 ÷ 60 = 2 decades: 10 × 10 = 100 times more off-current. The supply must stay well above the threshold for the transistor to switch fast, and the threshold cannot drop without multiplying leakage, so both stall.
</details>

<details><summary>3. Why can a nanosheet transistor have a shorter gate than a planar one before it starts to leak?</summary>

The gate covers four sides of each sheet instead of one side of a flat channel, so the drain controls a much shorter stretch of the channel (the red zone). The gate can shrink further before that zone becomes a large part of it.
</details>

<details><summary>4. A slide says a new "3 nm" process has transistors 0.6 times the size of the previous "5 nm" one. What would you ask for?</summary>

The gate pitch, the tightest metal pitch, the cell height and the SRAM bit-cell area of both processes. In the IRDS roadmap the gate pitch goes from 51 nm ("5") to 48 nm ("3"), about 6 % smaller, not 40 %.
</details>

<details><summary>5. Your accelerator design is half logic and half SRAM. You move it to a process that shrinks logic to 0.74 but not the SRAM cell. Roughly how much smaller is the die, and what share is now SRAM?</summary>

Logic 0.5 × 0.74 = 0.37, SRAM stays about 0.5: the die is about 0.87 of its old size, and SRAM is now about 0.5 ÷ 0.87 ≈ 57 % of it (58 % in the drawing, where the roadmap's cell even grows slightly).
</details>

<details><summary>Challenge (uses More detail): 6. How much area do the bit cells alone of 256 MiB of SRAM take at 0.021 µm² per bit, and why is the real macro larger?</summary>

256 MiB = 2,147,483,648 bits × 0.021 µm² = 45.1 mm². A real SRAM macro adds decoders, sense amplifiers, write circuits and spare rows, so it takes more.
</details>

<details><summary>Challenge (uses More detail): 7. A nanosheet stack has 4 sheets, each 15 nm wide and 6 nm thick. What is its effective width, and how many stacks does a 200 nm transistor need?</summary>

Each sheet: 2 × 15 + 2 × 6 = 42 nm; four sheets: 168 nm. That is short of 200 nm, so it needs two stacks (336 nm), or wider sheets. Invented sizes, for the arithmetic.
</details>

## Go deeper

**Read the originals.** Dennard's 1974 paper (find Table I) and Moore's four-page 1965 article are in the Sources, with Horowitz's ISSCC 2014 paper on the power wall. For devices in depth: *Modern Semiconductor Devices for Integrated Circuits* by Chenming Hu, one of the FinFET's inventors.

**Read a roadmap.** Open the IRDS 2022 Executive Summary, find Table ES3, and plot gate pitch, metal pitch and Vdd against year next to a "halve every two years" line.

**Next chapter:** Manufacturing: wafers, lithography and process steps, which shows how these pitches are printed.
