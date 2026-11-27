---
title: 'Transistors at scale: planar, FinFET and gate-all-around'
summary: What Moore's law and Dennard scaling each say, why planar transistors stopped scaling, how FinFETs and nanosheet transistors restore gate control, and why process node names are labels, not measurements.
level: advanced
minutes: 45
prerequisites: [transistors-bjt-mosfet, cmos-logic-gates, power-thermals-efficiency]
reviewed: 2026-11-27
sources:
  - IEEE IRDS, 2022 Executive Summary (node naming, ORTC roadmap table, scaling eras) | https://irds.ieee.org/images/files/pdf/2022/2022IRDS_ES.pdf
  - IEEE IRDS, 2022 More Moore chapter (devices, FinFET to GAA, backside power, SRAM, variability) | https://irds.ieee.org/images/files/pdf/2022/2022IRDS_MM.pdf
  - Dennard et al., Design of ion-implanted MOSFET's with very small physical dimensions (IEEE JSSC, 1974) | https://web.stanford.edu/class/cs114/readings/dennard.pdf
  - Moore, Cramming more components onto integrated circuits (Electronics, 1965) | https://web.stanford.edu/class/cs114/readings/moore.pdf
  - Horowitz, Computing's energy problem and what we can do about it (ISSCC 2014) | https://gwern.net/doc/cs/hardware/2014-horowitz-2.pdf
  - Intel, Intel reinvents transistors using new 3-D structure (press release, 4 May 2011) | https://www.intc.com/news-events/press-releases/detail/655/intel-reinvents-transistors-using-new-3-d-structure
  - Intel, Intel's transistor technology breakthrough, high-k and metal gate (press release, 27 January 2007) | https://www.intc.com/news-events/press-releases/detail/1065/intels-transistor-technology-breakthrough-represents
  - Samsung, Samsung begins chip production using 3nm process technology with GAA architecture (press release, June 2022) | https://news.samsung.com/global/samsung-begins-chip-production-using-3nm-process-technology-with-gaa-architecture
  - TSMC, 2nm technology (N2) | https://www.tsmc.com/english/dedicatedFoundry/technology/logic/l_2nm
  - TSMC, A16 technology | https://www.tsmc.com/english/dedicatedFoundry/technology/logic/l_A16
  - Intel Foundry, Intel 18A (RibbonFET and PowerVia) | https://www.intel.com/content/www/us/en/foundry/process/18a.html
  - NVIDIA, NVIDIA Hopper architecture in depth (technical blog) | https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/
  - Intel 4004 (transistor count and year) | https://en.wikipedia.org/wiki/Intel_4004
---

## Why this matters

Every number on an AI accelerator's datasheet starts as a property of one transistor: how fast it switches, how much charge it moves, how much it leaks when it is off. Throughput per watt, the size of the on-chip SRAM, the supply voltage and how hot the die gets all follow from what a foundry's transistor can do. A chip designer who treats "4 nm" or "2 nm" as a measurement of that transistor will misjudge what a new process offers.

Two ideas that people often merge need to be kept separate. **Moore's law** is an observation about how many components fit on a chip at the lowest cost. **Dennard scaling** is a set of rules for shrinking a transistor so that it gets faster and the power per unit area stays the same. Moore's law has slowed but continues; Dennard scaling ended around the mid-2000s, and that is why a modern chip cannot run all of its transistors at full speed in the same volume of silicon, and why accelerators are designed around power and not around transistor count.

This chapter assumes you know how a MOSFET and a CMOS gate work, and have seen dynamic power as C·V²·f and the power-limited view of chips in the power chapter. It explains how the transistor itself changed from planar to FinFET to gate-all-around to keep scaling going, what each change bought, and how to read process roadmaps without being misled by node names.

## What you will be able to do

- State what Moore's law and Dennard scaling each claim, and explain why one ended and the other did not.
- Explain the subthreshold-slope limit and why threshold voltage, and so supply voltage, stopped scaling.
- Describe the structure of planar, FinFET and gate-all-around nanosheet transistors, and why each improves control of the channel.
- Compute the effective width of a fin or a nanosheet stack and say why width is quantised.
- Explain what backside power delivery is for, and read a process roadmap table without trusting the node names.
- Read a transistor cross-section and say which direction it was cut.

## Core ideas

### Two different "laws"

**Moore's law.** In 1965 Gordon Moore noted that the complexity of an integrated circuit at the point of minimum cost per component had been rising by roughly a factor of two per year, and expected it to reach about 65,000 components on a chip by 1975 (Moore, 1965). A decade later, as the IRDS roadmap summarises it, the pace was restated as a doubling every two years. It is a statement about economics and manufacturing: the number of components per chip that minimises cost per component. It says nothing about clock speed or power.

Check it against a long span. The Intel 4004 (1971) had 2,300 transistors, and NVIDIA's H100 GPU die (2022) has 80 billion (NVIDIA, Hopper in depth). The ratio is 80 × 10⁹ / 2,300 = 3.5 × 10⁷, which is 25.1 doublings in 51 years, a doubling every 2.0 years. The long-run trend held. What has changed is the cost and speed side of the story, covered below.

**Dennard scaling.** In 1974 Robert Dennard and colleagues at IBM showed how to shrink a MOSFET so that it keeps working as designed. Scale every dimension (channel length, width, oxide thickness, junction depth) by 1/κ, scale the voltages by 1/κ, and raise the substrate doping by κ. Table I of their paper then gives the consequences for a circuit:

| Quantity | Scales by |
|---|---|
| Device dimensions | 1/κ |
| Voltage | 1/κ |
| Current | 1/κ |
| Capacitance | 1/κ |
| Delay per circuit | 1/κ |
| Power per circuit | 1/κ² |
| Area per circuit | 1/κ² |
| **Power density** | **1** |

Power density is power per circuit divided by area per circuit, and both fall as 1/κ², so it is unchanged. A shrink gave a faster circuit, more of them per chip, and no extra heat per unit area. The same paper notes that the cooling problem "is essentially unchanged" however many more circuits fit on a chip. That is the engine that made each process generation faster, denser and no hotter. Dennard also pointed out in the same paper a cost: wires scale worse than devices. A scaled wire has κ times the resistance, so its IR drop is κ times larger relative to the lower supply voltage, and its current density rises by κ, which is an electromigration concern (the signoff chapter covered both IR drop and electromigration).

### Why Dennard scaling ended

Dennard's own paper contains the warning. Reducing the voltage by κ requires reducing the transistor's threshold voltage V<sub>t</sub> by κ as well, so the switch still has the same fraction of the supply to work with. But the leakage current in the off state depends exponentially on V<sub>t</sub>. In the sub-threshold region the drain current changes by a factor of ten for every **subthreshold swing** S of gate voltage, where in an ideal MOSFET S = ln(10) × kT/q. At 300 K that is 59.5 mV per decade, and in a conventional MOSFET it cannot be lowered below that by shrinking the device, because it comes from the thermal distribution of the carriers that cross the barrier. Dennard's paper already says that "the subthreshold behavior does not scale as desired."

The consequence is arithmetic. With S = 59.5 mV per decade, lowering V<sub>t</sub> by 100 mV raises the off-state current by 10<sup>100/59.5</sup> = 48 times. With a more realistic S = 70 mV per decade it is 10<sup>100/70</sup> = 27 times. Real devices have S above the ideal, and S gets worse at the junction temperatures of a hot chip: ln(10) × kT/q is 71 mV per decade at 358 K (85 °C). Billions of transistors leaking 27 times more current each is not acceptable, so V<sub>t</sub> stopped scaling, and with it the supply voltage, because the circuit needs V<sub>dd</sub> sufficiently above V<sub>t</sub> to switch quickly.

Mark Horowitz's 2014 ISSCC paper tells the history in these terms. In the 1990s voltage fell, but slower than feature size (about as the square root of the feature-size scaling), while clock frequency rose faster than constant-field scaling predicts (about as the square of it). Power is C·V²·f, so power density rose. Then, in the early 2000s, two things stopped frequency scaling: chips reached the roughly 100 W limit of air cooling, and voltage scaling slowed because "it was no longer possible to scale the threshold voltage due to rising leakage currents." Processor makers held clock frequency down and put several cores on each die.

A small computation shows the size of the problem. Take a generation with κ = √2 ≈ 1.41 (a 0.7× linear shrink, which halves area). With ideal Dennard scaling the power per circuit halves (1/κ² = 0.5) and the area halves, so the power density is unchanged. If instead the voltage and frequency stay fixed, dynamic power per circuit goes as C, which falls only as 1/κ, while area falls as 1/κ², so the power density rises by κ = 1.41 per generation, and after five generations by 1.41⁵ = 5.7. This model counts dynamic power only and assumes the same clock; it ignores leakage, which makes it worse. Chips could not simply run all the new transistors at full speed, and designers had to turn to parallelism, lower-voltage operation, specialised hardware and power gating. For AI accelerators the lesson holds today: you can print more multiply-accumulate units than you can power at once, so the useful measure is performance per watt.

```figure
id: dennard-power-density
kind: plot
what: Two curves of relative power density against process generation (0 to 5 generations, linear scaling factor kappa = 1.41 per generation, area halving each time). The flat curve at 1.0 is ideal Dennard scaling (voltage and dimensions both scaled by 1/kappa). The rising curve, 1.41 to the power n, reaching 5.7 at generation 5, is fixed voltage and fixed frequency. A shaded band marks the air-cooling limit of roughly 100 W for a processor, with a note that it was reached in the early 2000s.
teaches: Ideal Dennard scaling keeps power density constant only if voltage scales with dimension; once the threshold and supply voltage stop scaling, each shrink makes the chip denser in power as well as in transistors.
```

### Short-channel effects in planar transistors

A **planar** MOSFET has a flat channel under a flat gate, controlled only from the top. As the channel gets short, the drain's electric field reaches across the channel and competes with the gate for control of the potential barrier at the source. The effects are called **short-channel effects**:

- The threshold voltage falls as channel length shrinks (V<sub>t</sub> roll-off).
- The drain voltage lowers the barrier as well (drain-induced barrier lowering, DIBL), so the off current grows with the drain voltage.
- The subthreshold swing gets worse, so the transistor turns off less sharply.
- Charge leaks through paths that the gate does not control well, deeper in the substrate.

Planar designs held on by heavier channel doping, thinner gate oxide and shallower junctions, which is the Dennard recipe, but each has a side effect. Thinner SiO<sub>2</sub> eventually leaked through quantum tunnelling, and heavier doping increased variability and reduced carrier mobility. Two manufacturing fixes extended the planar era. **Strain** (stretching or compressing the silicon lattice) raises carrier mobility. The **high-k metal gate** replaced the SiO<sub>2</sub> gate insulator with a thicker hafnium-based material and the polysilicon gate with metal: Intel announced it on 27 January 2007 for its 45 nm process, claiming gate leakage more than ten times lower than with silicon dioxide and source-drain leakage more than five times lower (Intel press release; these are the company's own claims). A high-k insulator gives the same gate capacitance as a thinner oxide, with a thicker film that tunnels less.

Controlling the channel from more than one side is the remaining answer, and it is the theme of the next two sections.

### FinFET: the gate wraps three sides

In a **FinFET** the channel is a thin vertical silicon fin standing on the wafer, and the gate wraps over the top and down both sides. The transistor was described in the research literature around 2000 (Hisamoto, Hu and co-authors, IEEE Transactions on Electron Devices), and Intel announced on 4 May 2011 that its 22 nm "Ivy Bridge" processors would be the first high-volume chips with this three-sided ("Tri-Gate") transistor. Intel claimed up to 37 % more performance at low voltage than its 32 nm planar transistors, or less than half the power at equal performance (company claims for that comparison).

The reason it works is geometry. A thin fin is controlled from both sides and the top, so the gate holds the potential in the whole thickness of the fin, with less influence from the drain. That keeps DIBL and subthreshold swing under control at shorter channel lengths, and allows a lightly doped channel, which improves variability and mobility. The IRDS More Moore chapter describes FinFET as giving good electrostatics through "its tall narrow channel that is controlled by a gate from three-sides."

Two design consequences are important to a circuit designer.

- **Width is quantised.** A planar transistor's width can be any value, chosen by the layout. A FinFET's effective width comes from whole fins. Each fin contributes about two fin heights plus the fin width, W<sub>eff</sub> ≈ 2H + W. For an illustrative fin of H = 40 nm and W = 6 nm (invented values, not any foundry's), W<sub>eff</sub> = 2 × 40 + 6 = 86 nm per fin. A transistor needing 170 nm of effective width gets two fins (172 nm), and you cannot buy 1.3 fins. Drive strength comes in steps, which is why standard-cell libraries list drive strengths by fin count.
- **Density versus drive.** Taller fins give more width per footprint, so a cell can use fewer fins and be smaller (the IRDS calls this fin depopulation) while keeping drive. The limit is mechanical: tall thin fins are fragile and difficult to etch uniformly.

### Gate-all-around and nanosheets

When the fin gets too narrow and the pitch too tight, the next step is to wrap the gate on all four sides. In a **gate-all-around (GAA)** transistor the channel is a set of horizontal ribbons, the **nanosheets** (or nanowires if they are narrow), stacked vertically with the gate material around each. The gate then controls the channel from every side, which improves electrostatics beyond FinFET's three sides, and the sheet width can be varied for more design freedom: wider sheets for drive, narrower for density or low power. The IRDS 2022 roadmap says FinFET can sustain scaling until about 2025 and expects a transition to lateral GAA (LGAA) devices to start after 2022, and that a further step, the **complementary FET (CFET)**, would stack the P device over the N device to put more devices in the same footprint. CFET is a research and roadmap direction, and the roadmap says nothing certain about when it ships.

Effective width for an illustrative stack of three sheets, each 20 nm wide and 5 nm thick: each sheet is wrapped on four sides, so W<sub>eff</sub> = 3 × (2 × 20 + 2 × 5) = 150 nm of channel width in one footprint. The numbers are invented to show the arithmetic, and real designs differ.

GAA has reached production. Samsung announced in June 2022 that it had started initial production of a 3 nm-class process using its GAA design, which it calls MBCFET (multi-bridge-channel FET). TSMC's N2 page states that N2 "features industry-leading first-generation nanosheet transistor technology" and "has started volume production in 4Q25 as planned." Intel Foundry describes its RibbonFET as gate-all-around, in the Intel 18A process that its page lists as in high-volume production (statements as of the sources' dates, late 2026 for the web pages).

```figure
id: transistor-structures-3d
kind: 3d
what: Three transistors drawn side by side as cut-away 3D models, each with a source, a drain and a gate. Left, planar: a flat channel under a gate sheet with the gate touching only the top. Middle, FinFET: three parallel vertical fins standing on the substrate, with the gate draped over them, touching the top and both sides of each fin; labelled fin height H, fin width W and fin pitch. Right, nanosheet GAA: a stack of three horizontal sheets between source and drain, with the gate material wrapped around each sheet on all four sides. A colour overlay marks the faces on which the gate controls the channel (1, 3 and 4 faces respectively).
teaches: How the gate-controlled area of the channel grows from planar to FinFET to GAA, and what width quantisation means in each structure.
```

### Backside power delivery

By the time a chip has billions of transistors, getting power to them is a problem of its own. In a conventional chip, power and signal wires share the same metal stack above the transistors, and the supply travels down through all the layers. The power rails take up area in the standard cells and compete with signals for routing tracks, and the long path adds resistance and IR drop, which you saw in the signoff chapter.

**Backside power delivery** moves the power network to the back of the wafer. The transistors are built on the front as usual, and the power is delivered from the other side through the silicon. Intel's version, PowerVia, "moves some metal layers and bumps to the back of the die and embeds nano-scale through-silicon vias (nano-TSVs) in every standard cell" (Intel Foundry page, company description). Intel claims up to 10 times lower worst-case dynamic voltage droop and up to 11 % block-level area compaction. TSMC's A16 page describes nanosheet transistors combined with a "backside power rail". The IRDS More Moore chapter expects the power rail to be "buried through backside rail below the device contact layer", to free area for intra-cell routing. These efficiency figures are the manufacturers' own and depend on the design.

The trade-off is process complexity: the wafer has to be thinned and bonded, and the thermal path changes, because the transistors are no longer close to a heat-conducting backside. For an AI chip, whose power density is the problem, both the IR-drop gain and the thermal change count.

```figure
id: backside-power-cross-section
kind: diagram
what: Two side-by-side vertical cross-sections of a chip. Left, conventional: silicon substrate at the bottom, transistors above, then a metal stack in which power rails (red) and signal wires (blue) share layers up to the bumps on top. Right, backside power: signal wires (blue) in the stack above the transistors, and power (red) coming from below through a thin silicon layer via nano-TSVs into the transistor level, with bumps on the back. Arrows show current paths, and each side labels where the power rail occupies standard-cell area.
teaches: Why moving power wiring to the back of the die frees front-side routing and shortens the supply path, and what new structures (nano-TSVs, back-side metal) appear.
```

### Process node names are labels, not measurements

A "7 nm" or "3 nm" process does not have a 7 nm or 3 nm feature that you can measure. The IRDS executive summary tells the history. Originally, the node was named for half the pitch of the tightest metal lines, and in the 1970s to 1990s that was about the same as the gate length, so one number described both density and speed. In the late 1990s some companies began averaging the metal half-pitch with the gate length, and later some used only the gate length, until "the technology node definition became 70% of whatever the name of the node of the previous generation was." The IRDS concludes this nomenclature "has led to a complete detachment between IC features and technology nodes' names," and that the third line of its roadmap table, the "industry labeling" of nodes, "clearly appears to be completely disconnected from reality." Using the original definition (half the metal pitch), the IRDS 2022 summary says the industry "is not in the 7 nm or 10 nm generation but barely in the 18 nm generation."

What the IRDS uses instead is the notation **G*xx*M*yy*** (with a T and number for stacked tiers): G is the contacted gate pitch (the repeat distance of transistor gates, including the contact between them) and M is the tightest metal pitch, both in nm. Table ES3 of the 2022 edition gives roadmap values (these are projections for a representative logic technology, not the measured dimensions of any one company's product):

| Year of production | G (contacted gate pitch) | M (tightest metal pitch) | Industry label | Vdd |
|---|---|---|---|---|
| 2021 | 51 nm | 29 nm | "5" | 0.75 V |
| 2022 | 48 nm | 24 nm | "3" | 0.70 V |
| 2025 | 45 nm | 20 nm | "2" | 0.65 V |
| 2028 | 42 nm | 16 nm | "1.5" | 0.65 V |

Read the table. The gate pitch, which sets how closely transistors are packed along the channel direction, goes from 51 to 42 nm in seven years, about 18 %. The label goes from "5" to "1.5". They are not proportional, and the labels are not pitches. The table also gives "digital block area scaling" relative to 2022: 1.00 in 2022, 0.74 in 2025 and 0.55 in 2028. From 2022 to 2028 that is a factor of 1/0.55 = 1.8 in logic density over six years, against the 8-fold that a doubling every two years would give. The later rows of the roadmap (2031 onward, with the T in G38M16T4) assume stacked tiers, so keeping up with a doubling of transistors per package increasingly depends on 3D integration and packaging as well as on shrinking the transistor. (Note that this row is logic block area; SRAM scales differently, as shown below.)

The names also differ between companies. NVIDIA describes the H100 as made on "the TSMC 4N process customized for NVIDIA", which tells you who made it and roughly when, but not any dimension. When you compare processes, compare contacted gate pitch, minimum metal pitch, standard-cell height, SRAM bit-cell area, and the foundry's quoted power, performance and density relative to a named previous process, and treat all of the vendor-quoted ones as claims.

### SRAM, variability and cost

**SRAM scaling has slowed more than logic.** An SRAM bit cell is six transistors in the tightest layout the process allows, and it follows device and gate pitch closely. Published bit-cell areas in two TSMC papers are 0.027 µm² for a 7 nm-class platform (IEDM 2016) and 0.021 µm² for a 5 nm-class platform (IEDM 2019), as given in the titles cited by the IRDS: a ratio of 0.021 / 0.027 = 0.78, well short of the 0.5 per generation of the historical trend. The IRDS says that "bitcell scaling is slowing down because of the slow-down of the device (e.g., fin) pitch and gate pitch," and that the slowdown "brings disintegration of last-level-cache and/or buffer memories as a stacked die on logic." At 0.021 µm² per bit, 64 MiB (536,870,912 bits) is 536,870,912 × 0.021 µm² = 11.3 mm² of bit cells alone, before the sense amplifiers, decoders and redundancy that a real SRAM macro needs. An AI accelerator with a few hundred megabytes of on-chip SRAM spends a visible share of its die on it, and the memory chapters that follow in the course rely on that fact.

**Variability.** Two transistors drawn identically are not identical: the number of dopant atoms in a tiny channel fluctuates, the edges of fins and gates are rough on the atomic scale, and film thickness varies. The result is a spread in threshold voltage. A classical rule (Pelgrom, IEEE JSSC, 1989) says the standard deviation of the threshold mismatch between two nominally identical transistors is proportional to 1/√(W·L): halving the area raises the mismatch by √2. It is an empirical fit, with a process-specific coefficient, and it holds up as a first estimate of how small devices behave. Variability limits the lowest supply voltage at which SRAM can be read and written reliably, and so limits voltage scaling. The IRDS notes that reducing variability would allow supply voltage scaling and that process variability is rising with scaling, which shortens the time to first failure. This is the physical origin of the on-chip variation and binning in the previous two chapters.

**Cost.** The IRDS More Moore chapter states its target for each node step, every two to three years: more than 10 % more frequency at scaled voltage, more than 20 % less energy per switching, more than 30 % less area, and "<30% more wafer cost – 15% less die cost for scaled die." Those are goals of the roadmap, not measurements. Whether the industry meets the cost goal at each recent node is argued by analysts, and this chapter does not quote a cost-per-transistor figure, because it cites no primary, openly published data series for one. What is not in dispute is the mechanism: more process steps, EUV tools and multiple patterning make each wafer more expensive, so area must shrink by more than wafer cost grows for cost per transistor to fall. Moore's own 1965 paper, quoted in the IRDS summary, already said that it "may prove to be more economical to build large systems out of smaller functions, which are separately packaged and interconnected", which is the argument of the packaging chapter.

**Energy per operation.** Horowitz's ISSCC 2014 paper notes that gate speed improved about 100 times since the mid-1980s while the processor's power density did not scale as planned, and concludes that once chips are power-limited, the main lever is making the application and hardware match each other, with low-energy operations and data locality. This is the technical basis of the domain-specific accelerator.

## How to read a device cross-section

A transmission electron microscope (TEM) image or a schematic cross-section of a transistor is a slice through the chip. The first question is **which way it was cut**.

1. **Along the channel (cut parallel to current flow).** You see source and drain on the left and right, the gate in the middle between insulating spacers, and the channel under the gate. The gate length is the distance between the source and drain edges under the gate. The contacted gate pitch is the centre-to-centre distance between neighbouring gates, so it includes the contact. Source and drain regions often appear as grown (epitaxial) silicon germanium or silicon blocks.
2. **Across the channel (cut perpendicular to current flow, through the gate).** In a FinFET you see several tall narrow rectangles, the fins, with the gate material draped over each one. Fin height, fin width and fin pitch are read here. In a GAA device you see a vertical stack of thin rectangles (sheets) with the gate material wrapping around each one, the number of sheets, the sheet width and the thickness.
3. **Identify the layers.** Gate dielectric (high-k, a very thin bright line), work-function metals (thin layers that set threshold voltage), the fill metal, then the contacts and the first metal layers above them.
4. **Scale bar.** The size information is in the scale bar. Measure the pitches from the image and compare with the IRDS G and M notation, not with the process name.

Reading a roadmap chart follows a similar discipline. Check the year the data refers to (year of production or of announcement), whether the rows are measured values or projections, whether a row is a single company's data or an industry-wide representative, and which quantity the "node" label is defined by. In Table ES3, the first rows are G, M and the industry label, and the label is the least informative row.

```figure
id: fin-nanosheet-cross-sections
kind: photo-annotated
what: Two schematic TEM-style cross-sections cut across the channel, each with a scale bar of 20 nm. Left, three FinFET fins (each 6 nm wide, 40 nm high, spaced by a pitch) with a thin high-k layer, work-function metal and gate metal draped over them, labelled with H, W and fin pitch. Right, a GAA stack of three horizontal nanosheets (each 20 nm wide, 5 nm thick) with the same dielectric and metal layers wrapped fully around each sheet, labelled with sheet width, sheet thickness and sheet spacing. A small inset shows the direction of the cut relative to the current flow.
teaches: How to identify a FinFET from a GAA device in a cross-section, which dimensions can be read from it, and why the cut direction matters.
```

## Worked example: what a shrink does to power, and what a threshold change costs

**Part 1: one more Dennard generation.** Start with a circuit at relative values of 1 for everything and apply κ = 1.41.

- Ideal Dennard: delay 1/1.41 = 0.71, power per circuit 1/1.41² = 0.50, area 0.50, so power density 0.50 / 0.50 = 1.0, and twice as many circuits fit in the same area. The chip is 1.41 times faster and uses the same power in the same area.
- Fixed voltage, fixed clock: capacitance falls to 1/1.41 = 0.71, so power per circuit 0.71, area 0.50, power density 0.71 / 0.50 = 1.41. Twice the circuits at 1.41 times the power density.

**Part 2: a threshold-voltage cut.** To get the speed back at a lower supply, a designer lowers V<sub>t</sub> by 100 mV. With S = 70 mV per decade the off-current of each transistor rises by 10<sup>100/70</sup> = 27 times. If the chip leaked 1 W before, it leaks 27 W now (the estimate ignores the stacking effect and the fact that only part of a design uses the lowest-V<sub>t</sub> cells). This is why foundries offer several threshold-voltage flavours, and why synthesis tools assign the low-V<sub>t</sub> cells only to the critical paths, a trade-off you saw in the standard-cell chapter.

**Part 3: supply voltage.** Dynamic energy per switching event goes as C·V², so lowering V<sub>dd</sub> from 1.0 V to 0.75 V at the same capacitance cuts it to 0.75² = 0.56 of its value. The IRDS roadmap row for 2021 gives a Vdd of 0.75 V, falling to 0.65 V by 2025. Going on to 0.65 V saves a further 1 − (0.65 / 0.75)² = 25 %, so each step down in voltage buys less, and the floor is set by the threshold voltage and by variability, which sets the lowest voltage at which the SRAM still works.

## Common mistakes

- **Using "Moore's law" for speed or for power.** It is about components per chip at minimum cost. Speed and power were the business of Dennard scaling, which ended.
- **Reading node names as sizes.** "3 nm" is not a 3 nm transistor, gate or wire. IRDS: the industry labelling is "completely disconnected from reality". Compare pitches and density figures instead.
- **Assuming FinFET or GAA is a smaller transistor.** The reason for the change is gate control and leakage at short channel length. The new structures were adopted to keep scaling electrostatics under control, not just to shrink.
- **Treating a vendor's performance and power claims as measurements.** Intel's 37 % at 22 nm, Samsung's and TSMC's claims at each node, and PowerVia's droop figure are manufacturers' statements for specific comparisons, conditions and designs.
- **Assuming density scaling and SRAM scaling are the same.** Logic density and SRAM bit-cell area have scaled at different rates, and cache area is a growing share of AI chips.
- **Thinking the voltage can drop forever.** V<sub>dd</sub> is bounded below by V<sub>t</sub>, which is bounded below by leakage, and by variability on the bit cell.
- **Forgetting that wires got worse.** Dennard noted that a scaled wire has more resistance. Wire RC, not gate delay, is increasingly what limits the critical paths.
- **Presenting CFET or backside power as settled.** Backside power is being introduced by some manufacturers, with claims that depend on the design. CFET is a roadmap direction.

## Check yourself

<details><summary>1. Under ideal Dennard scaling with κ = 2 (all dimensions and voltages halved), what happens to the delay per circuit, the power per circuit and the power density? What if the supply voltage cannot be scaled but the dimensions are, with the same clock?</summary>

Ideal: delay 1/2, power per circuit 1/4, area per circuit 1/4, so power density 1. With fixed voltage and the same clock, dynamic power per circuit scales with capacitance, which falls as 1/κ = 1/2, while the area falls as 1/4, so power density rises by 2. The first case is why shrinking was free in power terms; the second is why it stopped being free. (The model counts dynamic power only.)
</details>

<details><summary>2. A designer wants to cut V<sub>t</sub> by 60 mV to gain speed. The subthreshold swing is 65 mV per decade. By what factor does the off-state current change, and why is this a hard limit on scaling the supply voltage?</summary>

Factor = 10<sup>60/65</sup> = 10<sup>0.923</sup> = 8.4 times more leakage in each off transistor. The swing is set by thermal physics (at best 59.5 mV per decade at 300 K), so every extra millivolt of threshold reduction costs exponentially more leakage, and V<sub>dd</sub> has to stay well above V<sub>t</sub> for the transistor to switch quickly. That is why V<sub>t</sub> and V<sub>dd</sub> stopped scaling with dimensions.
</details>

<details><summary>3. A GAA stack has 4 nanosheets, each 15 nm wide and 6 nm thick. What is its effective channel width? A cell needs 200 nm of effective width: how many such stacks does it take, and what does that say about drive strength?</summary>

Each sheet is wrapped on four sides: 2 × 15 + 2 × 6 = 42 nm. Four sheets: 168 nm per stack. One stack gives 168 nm, which is short of 200 nm, so two stacks (336 nm) are needed, or the design uses wider sheets (this is the design freedom of nanosheets). Drive comes in steps of a whole stack or fin, so a cell cannot have just any drive strength. (Invented dimensions, for the arithmetic.)
</details>

<details><summary>4. A vendor slide says its new process has "3 nm" transistors and claims 1.7 times the density of the previous "5 nm" process. What would you ask for before believing a 3/5 = 0.6 linear shrink, and what could 1.7 times density mean?</summary>

Ask for the contacted gate pitch, the minimum metal pitch, the standard-cell height and the SRAM bit-cell area, for both processes, and for which block the density was measured (logic only, a mix, or a whole chip). The node name is a label and does not give a linear shrink. The IRDS 2022 table shows contacted gate pitch moving from 51 to 48 nm between its "5" and "3" labels, which is about 6 %, not 40 %. A 1.7 times density claim is usually a figure for a logic block or a mixed design, achieved with a combination of pitch scaling, taller cells and design-rule changes, and it may not apply to SRAM or analog circuits.
</details>

<details><summary>5. Why does backside power delivery help IR drop and routing, and what new problem does it add for a high-power AI chip?</summary>

The supply no longer has to travel down through the whole front-side metal stack, so its path is shorter and its resistance lower, and the power rails leave the front-side routing layers, which frees signal tracks and standard-cell area. The cost is a more complex process (wafer thinning, bonding, nano-TSVs), and a changed thermal path, since the heat has to leave through a structure that now has metal and bonding on the back. Both gains and thermal effects are design dependent, and the figures quoted by manufacturers are their own claims.
</details>

## Go deeper

**Read the primary papers.** Dennard's 1974 paper is short, readable and contains Table I. Moore's 1965 article is four pages. Both are in the Sources. Mark Horowitz's ISSCC 2014 paper, in the Sources, is a good account of the power wall. For devices in depth, *Fundamentals of Modern VLSI Devices* by Yuan Taur and Tak Ning (Cambridge University Press) and *Modern Semiconductor Devices for Integrated Circuits* by Chenming Hu (Pearson) are standard textbooks; Hu is one of the inventors of the FinFET.

**Read a roadmap.** Open the IRDS 2022 Executive Summary and More Moore chapters from the Sources and find Table ES3. Pick one row at a time (gate pitch, metal pitch, Vdd, digital block area scaling) and plot it against year. Then compare the shape with a straight line of "halving every two years". Note which rows are labelled projections.

**Try it.** Write a short script that computes the subthreshold off-current ratio for a given V<sub>t</sub> change, swing and temperature, and plot the leakage multiple against swing. Then compute W<sub>eff</sub> for fin and sheet geometries you choose and see how many fins or stacks a given drive strength needs.

**Where this goes next.** The next chapter, Manufacturing: wafers, lithography and process steps, shows how these structures are patterned, why EUV matters for the tight pitches in the IRDS table, and where the reticle limit comes from. The chapter after it, on advanced packaging and chiplets, picks up Moore's 1965 remark about building large systems from smaller functions.
