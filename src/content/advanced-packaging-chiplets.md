---
title: Advanced packaging and chiplets
summary: How a package joins dies to the board and to each other, from flip-chip bumps to silicon interposers and hybrid bonding, why big AI chips are split into chiplets, what UCIe links cost per millimetre of edge, and what heat does to it all.
level: advanced
minutes: 25
format: lessons
prerequisites: [manufacturing-lithography, high-speed-signal-integrity, dft-test-yield]
reviewed: 2026-11-30
needs:
  - yield falls as a die gets bigger | dft-test-yield
  - testing every die on the wafer before it is cut out (wafer sort) | dft-test-yield
  - one exposure of the lithography machine limits how big a die can be | manufacturing-lithography
  - HBM stacks and their very wide buses | memory-systems-for-ai
  - energy per bit, and SerDes links between chips | interconnect-and-scale-out
  - heat flow and thermal resistance | power-thermals-efficiency
sources:
  - Das Sharma, Universal Chiplet Interconnect Express (UCIe), an open standard for a chiplet ecosystem (IEEE EPS article; Table 1 of UCIe 1.0 key metrics) | https://eps.ieee.org/wp-content/uploads/2026/03/TC-article-Universal-Chiplet-Interconnect-Express-UCIe.pdf
  - Das Sharma, Pasdast, Qian and Aygün, UCIe, an open industry standard for innovations with chiplets at package level (IEEE Trans. CPMT 12(9), 2022; module widths and per-mm bandwidth; read in a University of Illinois course copy) | https://doi.org/10.1109/TCPMT.2022.3207195
  - UCIe Consortium, specifications page (versions 1.0 to 4.0 and what each adds) | https://www.uciexpress.org/specifications
  - JEDEC press release, JESD238 HBM3 standard (reproduced by Design and Reuse) | https://www.design-reuse.com/news/51330/jedec-hbm3-standard.html
  - JEDEC press release, JESD270-4 HBM4 standard (reproduced by Design and Reuse) | https://design-reuse.com/news/57708/jedec-hbm4.html
  - van Eisden, Khurana, Sundaram and Sukumaran, Next generation advanced substrate technologies for heterogeneous integration (IEEE EPS, 2026) | https://eps.ieee.org/wp-content/uploads/2026/08/Next-Generation-Advanced-Substrate-Technologies-for-Heterogeneous-Integration-Article-July26-Substrates-ET.pdf
  - Mackie, Thermal interface materials in advanced electronics (IEEE EPS, Indium Corporation) | https://eps.ieee.org/wp-content/uploads/2025/11/ThMech_TC_article_Thermal_Interface_Materials_-_Mackie_-_IEEE_EPS_Final_Copy.pdf
  - IEEE Heterogeneous Integration Roadmap 2023, chapter 10, Integrated power electronics | https://eps.ieee.org/wp-content/uploads/2025/11/ch10_power.pdf
  - Intel Foundry, advanced packaging (EMIB, Foveros, hybrid bonding) | https://www.intel.com/content/www/us/en/foundry/packaging.html
  - NVIDIA, NVIDIA Hopper architecture in depth (technical blog) | https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/
  - NVIDIA, H100 Tensor Core GPU (product page) | https://www.nvidia.com/en-us/data-center/h100/
  - Cerebras, Wafer-scale deep learning (Hot Chips 31, 2019) | https://old.hotchips.org/hc31/HC31_1.13_Cerebras.SeanLie.v02.pdf
  - ASML, TWINSCAN NXE:3600D EUV lithography system (maximum exposure field) | https://www.asml.com/en/products/euv-lithography-systems/twinscan-nxe-3600d
---

## Why this matters

An AI chip is not one die in a box. NVIDIA's H100 puts an 814 mm² GPU die beside five stacks of HBM memory on one slab of silicon wiring. The package decides how much memory bandwidth the chip gets, how big it can grow, and how its 700 W of heat gets out.

## What you will be able to do

- Read a 2.5D package from the board up, and say what each layer does.
- Explain why big AI chips are split into chiplets, and what splitting costs.
- Size a die-to-die link from its bandwidth per millimetre of edge and its energy per bit.

## A package joins, powers and cools the die

A package carries thousands of signals and hundreds of amps between die and board, and carries the heat away. An AI package adds an **interposer**: a slab of silicon with fine wiring that joins the processor to its HBM stacks. Pull it apart.

```figure
id: package-cross-section
kind: 3d
what: A 3D model of a 2.5D AI accelerator package cut in half so the front face is the cross-section. From the bottom up, solder balls (about 1 mm pitch), the organic package substrate, C4 bumps with underfill (100 to 130 um pitch), a silicon interposer with wiring layers and through-silicon vias, micro-bumps with underfill (25 to 55 um), a processor die in the centre with an HBM stack on each side (8 DRAM dies on a base die), a thermal interface layer and a metal lid. Dragging a layer up pulls the stack apart; clicking a part names it and gives its job and pitch; buttons trace the signal, power and heat paths.
teaches: How the layers of a chiplet package stack, which joints are at which pitch, and the three paths (signal, power, heat) every layer must serve.
```

<details class="more"><summary>More detail: the four jobs, HBM numbers, and how to read a cross-section</summary>

A package does four jobs. It **connects**: the die's connections are tens of micrometres apart, the board's hundreds, and the package translates between them. It **powers**: current arrives through many parallel paths. It **cools**: heat flows from the die to a heat sink. It **protects** the die mechanically and chemically.

**HBM (high-bandwidth memory)** is a stack of DRAM dies joined by **through-silicon vias (TSVs)**, copper-filled holes through each thinned die. The JEDEC HBM3 standard (JESD238, January 2022) defines "4-high, 8-high and 12-high TSV stacks with provision for a future extension to a 16-high TSV stack," at up to 6.4 Gb/s per pin, "equivalent to 819 GB/s per device." HBM4 (JESD270-4, April 2025) has a 2,048-bit interface at up to 8 Gb/s, "up to 2 TB/s" per stack. Check: 1,024 × 6.4 ÷ 8 = 819 GB/s, and 2,048 × 8 ÷ 8 = 2,048 GB/s. A thousand or two thousand wires per stack is far more than a board or organic substrate can route, which is why HBM sits on an interposer.

For the H100 SXM5, NVIDIA's blog lists five HBM3 stacks (the full die has six sites) and 80 GB; the product page lists {{num:h100.memBandwidth}}. So 5 × 1,024 = 5,120 bits, and 3.35 × 10¹² ÷ (5,120 ÷ 8) = 5.2 × 10⁹ transfers per second per pin, below the 6.4 Gb/s the standard allows (our inference from the published numbers).

**Reading a cross-section**, board at the bottom: find the solder balls (about 1 mm apart, they give the scale); follow the substrate and its larger C4 bumps; find the interposer (a thin slab with vertical TSVs) or a bridge (a small piece of silicon buried in the substrate under a gap between dies); find the dies, HBM showing as a column of thin dies on a base die; find the underfill, the thermal interface material and the lid; then trace signal, power and heat. A top view of the interposer (its floorplan) shows the HBM stacks hugging the processor's edges, because bandwidth is bought per millimetre of edge.

</details>

## Finer pitch, far more wires

**Flip-chip** mounting turns the die face down onto a grid of solder **bumps** over its whole face. **Pitch** is the spacing between bumps. A grid holds 1 ÷ pitch² of them per mm², so halving the pitch gives four times the wires.

```figure
id: bump-pitch-density
kind: interactive
what: Log-log plot of connection density (1 to 1,000,000 per mm2) against pitch (1 um to 1,000 um), a straight line of slope -2 given by 1,000,000 / p squared. Bands mark board BGA balls (about 1,000 um), flip-chip bumps on organic substrate (100 to 130 um, 59 to 100 per mm2), 2.5D micro-bumps (25 to 55 um, 331 to 1,600 per mm2) and hybrid bonding (10 um and below, 10,000 per mm2 and up). The learner drags a dot along the line and a square beside the plot fills with connections; buttons halve or double the pitch.
teaches: Interconnect density scales as the inverse square of pitch, so each step from board to substrate to interposer to hybrid bond buys orders of magnitude of connections.
```

<details class="more"><summary>More detail: the package types, and the density table</summary>

| Type | How the die connects | Pitch (order of magnitude) | Typical use |
|---|---|---|---|
| **Wire-bond** | Thin wires from pads along the die edge | Edge pads only | Low-cost, low-pin-count parts |
| **Flip-chip BGA** | Bumps over the whole face; a **ball grid array (BGA)** of solder balls joins the package to the board | Bumps about 100 µm or more; balls about 1 mm | CPUs, GPUs, ASICs |
| **Fan-out** | Die set in a moulded body, wired out with redistribution layers (RDL) | Lines a few micrometres wide | Mobile chips, some multi-die modules |
| **2.5D** | Dies side by side on an interposer or bridges | Micro-bumps about 25 to 55 µm | AI accelerators with HBM |
| **3D** | Dies stacked, joined by TSVs and micro-bumps or hybrid bonding | 10 µm and below | HBM stacks, cache on logic |

Wire-bonding limits connections to the die's perimeter; flip-chip uses its whole area. From 1 ÷ p²: 130 µm gives 59 per mm², 100 µm gives 100, 55 µm gives 331, 45 µm gives 494, 25 µm gives 1,600, 10 µm gives 10,000 and 1 µm gives 1,000,000.

The IEEE EPS substrate article gives the history: ceramic to organic substrates, wire-bonded lead frames to grid arrays, then flip-chip; silicon interposers and bridges (2.5D) in the 2010s with pitches of tens of micrometres; hybrid-bonded 3D stacks from the late 2010s with pitches below 10 µm; and package bodies of 100 mm × 100 mm and beyond.

</details>

## Side by side or stacked

In **2.5D**, dies sit side by side on fine silicon wiring: a whole interposer, or a small **bridge** buried in the substrate under their facing edges. In **3D**, one die is bonded onto another. **Hybrid bonding** presses copper pads straight onto copper pads, with no solder.

```figure
id: die-joining-styles
kind: interactive
what: A cross-section of two dies (A and B) on an organic package substrate. In the interposer view both dies sit on micro-bumps on a grey silicon interposer with fine copper wires between them and TSVs down to C4 bumps. Clicking the interposer swaps it for a small silicon bridge buried in the substrate under the gap, with micro-bumps only over the bridge. Dragging die B onto die A stacks it there with a copper-to-copper bond line and TSVs through die A. A panel gives each style's joint, pitch, connections per mm2 (from 1 / p squared) and distance between the dies.
teaches: The three ways to join dies, and that stacking shrinks the wire between them from millimetres to micrometres while raising the connection density about a hundred times.
```

<details class="more"><summary>More detail: interposers, bridges, hybrid bonding and vendor names</summary>

- A **silicon interposer** is built with wafer-fab processes: several metal layers on top, TSVs through it. The EPS substrate article records its introduction in 2011, when Xilinx split a large, low-yield FPGA into smaller dies on an interposer, and notes that silicon interposers are costly and their yield limits their size.
- An **RDL interposer** uses polymer and copper redistribution layers: cheaper, more compliant, coarser.
- An **embedded bridge** is a small piece of silicon in the organic substrate only where two dies meet. Intel describes its EMIB as a "silicon bridge embedded in package substrate for shoreline-to-shoreline connection"; the EPS article notes bridges give dense links between chiplets at lower cost than a full interposer.
- TSMC sells interposer platforms under the name CoWoS, in silicon, RDL and RDL-with-bridge variants. We could not open TSMC's own pages, so read its current documents for exact definitions.

An interposer is itself made by lithography, so it is limited to the 26 mm × 33 mm exposure field unless several fields are stitched together. Intel lists a silicon interposer of "4x reticle" (Foveros-S), which implies stitching.

In 3D stacks, **micro-bumps** (small solder bumps) or hybrid bonds join the dies, and TSVs carry signals and power through the lower die. Intel calls Foveros Direct a "Cu-to-Cu hybrid bonding interface". The UCIe Consortium's page says UCIe 2.0's 3D mode works for bump pitches from "10-25 microns" down to "1 micron or less". The cost: heat from the lower die must pass through the upper one, and every bonded interface adds thermal resistance.

</details>

## Why split a big chip into chiplets

One exposure of the lithography machine covers at most 26 × 33 mm, so an ordinary die cannot exceed 858 mm²: the **reticle limit** (ASML). Big dies also catch more defects. Cutting a design into smaller dies, called **chiplets**, wastes less silicon and lets each part use the process that suits it.

```figure
id: chiplet-cost-interactive
kind: interactive
what: A big die drawn to scale beside the chiplets it becomes, with the die-to-die interface strip shaded on each chiplet. The learner drags the corner of the big die to set the design area (100 to 858 mm2) and picks 1, 2, 4 or 8 chiplets; gauges set defect density, interface area, test confidence and attach yield. Stacked bars compare the wafer area spent per good package, split into silicon used, silicon lost to bad dies, and losses to test escapes and failed attach. The chapter's example (814 mm2, 0.1 per cm2, 4 chiplets, 5 percent interface area) gives 1,837 against 1,058 mm2 per good set of dies.
teaches: How die yield, interface overhead and assembly yield trade against each other, and where splitting a design starts to pay.
```

<details class="more"><summary>More detail: the yield arithmetic, and what splitting costs</summary>

With Poisson yield Y = e^(−A·D₀) and an assumed defect density D₀ = 0.1 per cm² (an illustrative value, as in the yield chapter): one 814 mm² die yields e^(−0.814) = 0.443, so it spends 814 ÷ 0.443 = 1,837 mm² of wafer per good die. Four chiplets of 203.5 mm² yield 0.816 each: 4 × 203.5 ÷ 0.816 = 998 mm² per good set. With 5 % extra area each for die-to-die interfaces (an assumption), each is 213.7 mm², yields 0.808, and the set costs 1,058 mm²; with 10 %, 1,120 mm². Then add the interposer, assembly and test, which this chapter does not price. At 100 mm² the yield gain is tiny and splitting rarely pays; near the reticle limit it is large.

Other reasons to split, from the UCIe chair's article: compute cores can use the newest process while memory and I/O controllers are reused from an older, cheaper one, which also avoids porting their designs; one chiplet can be combined in different numbers for different products; and HBM itself is DRAM made in a DRAM process joined to a logic die. A design bigger than the reticle needs chiplets, or special stitching across the scribe lines between fields, as Cerebras did "in partnership with TSMC" for its wafer-scale chip.

The costs: each link costs energy per bit and a few nanoseconds; each chiplet spends area on link circuits and protection; every die must be tested before assembly and the package tested again; every attach step can fail; and the design must be cut where little data crosses.

</details>

## Die-to-die links are bought by the millimetre

Chiplets talk through links along the edges they share, the **shoreline**. **UCIe (Universal Chiplet Interconnect Express)** is the open standard for such links. On a fine-pitch advanced package it carries about 1.3 TB/s per mm of edge at 32 GT/s, counting both directions, for a target of 0.25 pJ per bit.

```figure
id: ucie-shoreline
kind: interactive
what: Two chiplets seen from above facing each other along a 26 mm shared edge. UCIe modules line the edge, each with a send (TX) block and a receive (RX) block on both dies. The learner drags an orange handle along the edge to add modules; buttons switch between an advanced package (388.8 um modules, 64 lanes each way, 0.25 pJ/bit) and a standard one (stacked pairs of 16-lane modules, 1,143 um, 0.5 pJ/bit) and set the data rate from 4 to 32 GT/s. A green bracket marks the edge needed for 2 TB/s each way (3.1 mm advanced, 18.3 mm standard, at 32 GT/s); read-outs give edge used, bandwidth each way and both ways, and power.
teaches: Die edge is the budget for chiplet bandwidth; a fine-pitch package carries about six times more per millimetre; and the spec's GB/s per mm counts both directions together.
```

<details class="more"><summary>More detail: what UCIe covers, its key numbers, and a worked link</summary>

UCIe covers the link between two chiplets in a package. It does not cover the HBM memory interface (a JEDEC standard), the wiring inside a die, links between packages, or which chiplets you combine. Companies also use their own links. UCIe has three layers (IEEE EPS article): a **physical layer** for signalling, clocking, link training and a sideband; a **die-to-die adapter** that can guarantee delivery with a CRC check and retry; and a **protocol layer** that carries PCIe, CXL or a "streaming protocol".

| UCIe 1.0 key metrics | Standard package | Advanced package |
|---|---|---|
| Data rates | 4 to 32 GT/s | 4 to 32 GT/s |
| Data lanes per module, each way | 16 | 64 |
| Bump pitch | 100 to 130 µm | 25 to 55 µm |
| Reach | up to 25 mm | up to 2 mm |
| Bandwidth per mm of edge | 28 to 224 GB/s | 165 to 1,317 GB/s |
| Energy target | 0.5 pJ/bit | 0.25 pJ/bit |
| Latency target (send + receive) | under 2 ns | under 2 ns |

**One way or both?** Both. An advanced module is 388.8 µm wide and holds 64 send and 64 receive lanes (Das Sharma et al., 2022). At 32 GT/s that is 256 GB/s each way, and 2 × 256 ÷ 0.3888 = 1,317 GB/s per mm only if both directions are counted; the same paper's 658 GB/s/mm at 16 GT/s checks the same way. The standard figure, 224, matches two stacked 16-lane modules per 1,143 µm. So per direction, halve the table.

**Sizing a link** for 2 TB/s each way between two chiplets at 32 GT/s: 2,000 ÷ 256 = 7.8, so 8 advanced modules, 8 × 0.3888 = 3.1 mm of edge. A standard package needs 2,000 ÷ 128 = 16 stacked pairs, 18.3 mm, about six times more. Power: 16.4 Tb/s each way × 0.25 pJ/bit = 4.1 W per direction, 8.2 W with both busy. Under 2 ns of link delay is two cycles at 1 GHz, which the architecture must hide. These are the standard's targets, not product measurements.

**Why it matters for power:** {{num:h100.memBandwidth}} is 26.8 Tb/s. At 0.25 pJ/bit that is 6.7 W; at the roughly 10 pJ/bit the EPS article quotes for a PCIe SerDes it would be 268 W.

Later versions (Consortium page, read November 2026): 2.0 added 3D packaging, manageability and a test-and-debug (DFx) architecture; 3.0 added 48 and 64 GT/s; 4.0 adds standard on-package memory connections.

</details>

## Test every die before it goes in

A package works only if every die in it works and every attach step succeeds, so the chances multiply. Chiplet makers therefore test each die at wafer sort and assemble only **known good dies (KGD)**: one bad die would scrap every good die beside it.

```figure
id: known-good-die
kind: interactive
what: A wafer on a probe station (click it to switch wafer-sort testing on or off), an arrow to a package with eight chiplet sites (click a site to fill the package up to it, 1 to 8 chiplets), and a grid of 100 finished packages coloured green (working) and red (scrap). Each chiplet is the chapter's 213.7 mm2 die at 0.1 defects per cm2 (yield 0.808); each attach step works 99.5 percent of the time; a choice sets test confidence at 99 or 99.9 percent. With four chiplets, package yield is 94 percent with sorting and 42 percent without.
teaches: Package yield is the product over every die and every attach, so dies must be tested before assembly, and test quality matters more as the die count rises.
```

<details class="more"><summary>More detail: test access, and a ten-die package</summary>

Fine-pitch bumps are hard to probe, so a chiplet's test access (scan chains, built-in self-test, JTAG, and the die-to-die link's own loopback tests) must be planned at design time. UCIe 2.0 added a DFx architecture for testing and debugging chiplets "from sort to management in the field".

A package with 4 compute chiplets and 6 HBM stacks has 10 dies. If each is truly good with probability 99 % after test, and each attach works 99.5 % of the time, package yield is 0.99¹⁰ × 0.995¹⁰ = 0.86: 14 % of finished packages are scrap, each full of expensive good dies. At 99.9 % test confidence it is 0.94. These numbers are invented to show the sensitivity. For scale, eight dies that are each 90 % likely to be good give 0.9⁸ = 0.43.

</details>

## Heat and stress at the edges

Organic substrate expands about 20 ppm per kelvin, silicon about 3. Heat the package and the substrate outgrows the silicon, bending the package (**warpage**) and dragging the outer bumps sideways. **Underfill**, an epoxy filling the gap around the bumps, shares that strain across the whole face.

```figure
id: cte-mismatch
kind: interactive
what: A cross-section of silicon on an organic substrate with a row of bumps between them. Dragging a thermometer from 0 to 200 K makes the substrate grow more than the silicon; the bumps lean sideways, not at all at the centre and most at the edges, with the outer bumps highlighted. Dragging the silicon's right edge sets its width (10 to 40 mm). A toggle fills the gap with underfill. The label computes the edge shift, for example 17 ppm/K × 100 K × 20 mm = 34 um, against micro-bumps 25 to 55 um apart.
teaches: Thermal expansion mismatch grows with temperature change and with size, reaches tens of micrometres at the edges of large silicon, and is why packages need underfill and stiff, low-expansion materials.
```

<details class="more"><summary>More detail: fixing warpage, removing heat, and delivering power</summary>

The **coefficient of thermal expansion (CTE)** is the fractional length change per kelvin; the values above are from the Mackie article. Over L = 20 mm from the centre and 100 K: (20 − 3) × 10⁻⁶ × 100 × 20 mm = 34 µm; at 200 K, 68 µm. Solder reflow is much hotter than normal use. Remedies (EPS substrate article): underfill; lower-CTE substrate cores, including glass, whose CTE can be tuned to match silicon; a silicon interposer, which matches the dies and moves the mismatch to the interposer-to-substrate joint; and stiffeners and lids. A bowed substrate also lowers assembly yield.

**Heat** flows from the die through a **thermal interface material (TIM)** into the lid, then through a second TIM into the heat sink. One TIM layer resists heat by θ = BLT ÷ k (bond-line thickness over conductivity), plus contact resistances. Mackie gives k of about 1 to 3 W/m·K for gap fillers, and warns datasheet values often overstate it. For 700 W over 814 mm² (86 W/cm²) through 100 µm at k = 3: θ = 0.33 K·cm²/W, a 29 K drop; 14 K at 50 µm, 7 K at 25 µm, 43 K at 50 µm with k = 1. So the hottest layers use metal TIMs. In stacks, heat crosses every die above, and fragile thinned dies cut the allowable TIM clamping pressure from 30 to 45 psi to 5 to 10 psi.

**Power:** 700 W at an assumed 0.8 V core supply is 875 A, so 0.1 mΩ of path loses 87.5 mV, over 10 % of the supply. The Heterogeneous Integration Roadmap (chapter 10) therefore moves regulation close to the die with **integrated voltage regulators (IVRs)**, fed from a higher intermediate voltage, with current flowing vertically up through the package, at targets of 10 to 20 A/mm² and 5 to 50 MHz switching.

</details>

## Common mistakes

- **Treating 2.5D and 3D as the same.** 2.5D sets dies side by side on fine wiring; 3D bonds one onto another, with a finer pitch and a harder heat path.
- **Thinking a chiplet link is free.** It costs energy per bit and adds delay, so cut the design where little data crosses.
- **Quoting GB/s per mm without the direction.** UCIe's figures count both directions together.
- **Counting only die yield.** Every die and every attach step multiplies into the package yield.
- **Calling UCIe the HBM interface.** HBM has its own memory standard; UCIe joins chiplets.

## Check yourself

<details><summary>1. A 2.5D package uses micro-bumps 45 µm apart; a 3D stack uses hybrid bonds 9 µm apart. How many times more connections per mm² does the stack get?</summary>

Density is 1 ÷ pitch², so the ratio is (45 ÷ 9)² = 5² = 25. In numbers: 10⁶ ÷ 45² = 494 per mm² against 10⁶ ÷ 9² = 12,346 per mm². A modest-looking cut in pitch buys a large gain in wires.
</details>

<details><summary>2. An architect wants one 1,000 mm² die. Why can an ordinary process not make it, and what can they do instead?</summary>

One lithography exposure covers at most 26 × 33 mm = 858 mm², the reticle limit. Split the design into chiplets joined in a package; each smaller die also yields better. (A few wafer-scale designs instead stitch wiring across several exposure fields, which needs special support from the foundry.)
</details>

<details><summary>3. Two chiplets must swap 2 TB/s in each direction over UCIe on an advanced package at 32 GT/s, about 1.3 TB/s per mm counting both directions. About how much shared edge do they need?</summary>

Both directions together are 4 TB/s. 4 ÷ 1.317 ≈ 3.0 mm, which rounds up to 8 whole modules, 3.1 mm. Dividing 2 TB/s by the quoted figure (1.5 mm) would be the mistake of ignoring the direction.
</details>

<details><summary>4. A package holds 6 dies. Each is good with probability 99.5 % after test, and each attach works 99.8 % of the time. What is the package yield, and which loss is bigger?</summary>

0.995⁶ × 0.998⁶ = 0.970 × 0.988 = 0.959, so about 4 % of packages are scrap. Test escapes cost 3.0 % and attach 1.2 %, so better die testing pays more here.
</details>

<details><summary>5. A 24 mm wide die sits on a substrate of 18 ppm/K and warms by 150 K. How far does the substrate move against the die's edge, and why does underfill help?</summary>

Centre to edge is 12 mm: (18 − 3) × 10⁻⁶ × 150 × 12 mm = 0.027 mm = 27 µm, as large as a fine micro-bump pitch. Underfill bonds the whole face, so all bumps and the epoxy share the strain instead of the outermost bumps taking it alone.
</details>

<details><summary>Challenge (uses More detail): 6. An advanced UCIe module runs 64 lanes at 16 GT/s. What does it carry each way, and what power does one busy direction take at 0.25 pJ/bit? What would a 10 pJ/bit SerDes take?</summary>

64 × 16 = 1,024 Gb/s = 128 GB/s each way. Power = 1,024 × 10⁹ × 0.25 × 10⁻¹² = 0.26 W. At 10 pJ/bit it would be 10.2 W, forty times more.
</details>

<details><summary>Challenge (uses More detail): 7. A 700 W package runs at 0.75 V. What current does it draw, and what is lost in 0.05 mΩ of path? Why does this favour regulators near the die?</summary>

I = 700 ÷ 0.75 = 933 A; the drop is 933 × 0.05 × 10⁻³ = 47 mV, 6.2 % of the supply. Regulating close to the die keeps the long part of the path at a higher voltage and lower current, so less is lost.
</details>

<details><summary>Challenge (uses More detail): 8. How many HBM3 stacks at 6.4 Gb/s per pin give 4 TB/s? How many HBM4 stacks at 8 Gb/s?</summary>

HBM3: 1,024 × 6.4 ÷ 8 = 819 GB/s per stack, 4,000 ÷ 819 = 4.9, so 5 stacks. HBM4: 2,048 × 8 ÷ 8 = 2,048 GB/s, so 2 stacks. Fewer stacks use less of the processor's edge.
</details>

## Go deeper

**Try it.** Write the chiplet model as a script (area, defect density, chiplet count, interface area, test confidence, attach yield) and find the die size below which splitting stops paying.

**Read.** Das Sharma and colleagues' UCIe paper (IEEE Transactions on Components, Packaging and Manufacturing Technology, 2022), the IEEE Heterogeneous Integration Roadmap, the JEDEC HBM3 and HBM4 standards, and the Mackie article on thermal interface materials.

**Next.** Analog and mixed-signal blocks: the PLLs and SerDes that set how fast these links run.
