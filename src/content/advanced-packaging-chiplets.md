---
title: Advanced packaging and chiplets
summary: How packages connect dies to boards and to each other, from wire bonds to silicon interposers and hybrid bonding, why large AI chips are split into chiplets, what UCIe and HBM standardise, and what breaks mechanically and thermally.
level: advanced
minutes: 50
prerequisites: [manufacturing-lithography, high-speed-signal-integrity, dft-test-yield]
reviewed: 2026-11-27
sources:
  - Das Sharma, Universal Chiplet Interconnect Express (UCIe), an open standard for a chiplet ecosystem (IEEE EPS article; Table 1 of UCIe 1.0 key metrics) | https://eps.ieee.org/wp-content/uploads/2026/03/TC-article-Universal-Chiplet-Interconnect-Express-UCIe.pdf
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

The package is where an AI accelerator stops being a piece of silicon and becomes a product. A modern accelerator is not one die in a plastic case. NVIDIA's H100 SXM5 module, for example, carries a GPU die of 814 mm² next to five stacks of HBM3 memory with a combined 5,120-bit interface, and is specified at up to 700 W (NVIDIA Hopper blog and H100 page). The bandwidth to that memory is possible only because the dies are joined through a structure with far finer wiring than any circuit board can offer. The power has to be delivered, and the heat removed, through the same package.

Packaging has also become a design decision, not just a manufacturing step. The previous chapters gave two reasons. The reticle limit caps a die at about 858 mm², and the yield of a big die falls exponentially with its area. Splitting a design into several smaller dies (**chiplets**) and joining them in a package answers both, at a price in interconnect energy, latency, test effort and mechanical risk. An AI chip architect has to decide where the cuts go, which of the dies need the newest process, and how much bandwidth the cuts must carry, so the chapter ends with a computed cost comparison you can reuse.

This chapter assumes the lithography and reticle-limit material from the manufacturing chapter, the signal-integrity ideas from the high-speed boards chapter (channels, loss, impedance, power integrity), and the yield, binning and known-good-die ideas from the design for test chapter. It builds on the site's 3D preview, Inside a chip package, which shows a flip-chip BGA package layer by layer; here the same stack gains an interposer or bridge and several dies.

## What you will be able to do

- Name the package types (wire-bond, flip-chip BGA, fan-out, 2.5D interposer or bridge, 3D stacked) and say what each is used for and what limits it.
- Compute interconnect density from bump pitch, and bandwidth and energy from lane count, data rate and picojoules per bit.
- State what UCIe and HBM each standardise and what they do not.
- Compare one big die against several chiplets with a yield and area model that includes the overheads.
- Explain warpage, CTE mismatch, underfill and heat flow through a package, with numbers.
- Read a package cross-section and an interposer floorplan.

## Core ideas

### What a package does

A package does four jobs. It **connects**: the die has thousands of tiny connections at a pitch of tens of micrometres, the board has connections hundreds of micrometres apart, and the package translates between them. It **powers**: it carries current from the board to the die through many parallel paths. It **cools**: it conducts heat from the die to a heat sink. And it **protects** the die mechanically and chemically. The site's Inside a chip package preview shows these roles in a flip-chip BGA: solder balls, an organic substrate, die bumps with underfill, the die, a thermal interface material and a lid.

The IEEE EPS article on substrates in the Sources gives a compact history. Packages moved from ceramic to organic substrates, and from wire-bonded lead frames to grid arrays (pin grid and ball grid arrays). Flip-chip attach, where the die is mounted face down and joined by solder bumps, allowed more connections. Organic substrates with build-up film gave finer wiring, with I/O pitches on the order of hundreds of micrometres. Silicon interposers and bridges (2.5D) arrived in the 2010s and brought the pitch to tens of micrometres. 3D stacking with hybrid bonding emerged commercially in the late 2010s and early 2020s, with pitches below 10 µm. The same article notes that package bodies have grown to 100 mm × 100 mm and beyond.

### Package types

| Type | How the die connects | Connection pitch (order of magnitude) | Typical use |
|---|---|---|---|
| **Wire-bond** | Thin bond wires from the die edge pads to the substrate or lead frame | Pads along the edge only | Low-cost, low-pin-count parts, microcontrollers |
| **Flip-chip BGA** | Solder bumps over the whole face of the die, die mounted face down, balls on the underside to the board | Bumps about 100 µm or more apart; board balls about a millimetre | CPUs, GPUs, ASICs |
| **Fan-out** | Die embedded in a moulded body and wired out with redistribution layers (RDL) | Fine RDL lines, a few micrometres | Mobile chips, some multi-die modules |
| **2.5D** | Several dies side by side on a silicon interposer or joined by embedded bridges | Micro-bumps about 25 to 55 µm (UCIe-A range) | AI accelerators with HBM |
| **3D** | Dies stacked and connected through the silicon (TSVs) or by hybrid bonding | Micro-bumps, or bond pads of 10 µm and below | HBM stacks, cache-on-logic |

**Wire-bonding** limits connections to the die perimeter, so it cannot reach the number of connections an accelerator needs. **Flip-chip** puts the connections over the whole face, which is why area, not perimeter, sets the count. A **ball grid array (BGA)** is the grid of solder balls on the underside that attaches the package to the board.

A grid of connections at pitch p has 1 / p² connections per unit area. Computed: 130 µm pitch gives 59 per mm², 100 µm gives 100 per mm², 55 µm gives 331, 45 µm gives 494, 25 µm gives 1,600, 10 µm gives 10,000, and 1 µm gives 1,000,000. Each halving of the pitch quadruples the density, which is why the pitch is the number to ask about in any packaging claim.

```figure
id: bump-pitch-density
kind: plot
what: Log-log plot of connection density (connections per mm2, 10 to 1,000,000) against pitch (1 um to 1,000 um), a straight line of slope -2 given by 1,000,000 / p squared. Labelled bands mark board BGA balls (about 1,000 um), flip-chip bumps on organic substrate (100 to 130 um, 59 to 100 per mm2), 2.5D micro-bumps (25 to 55 um, 331 to 1,600 per mm2), hybrid bonding (10 um and below, 10,000 per mm2 and up). A callout shows that halving the pitch quadruples the density.
teaches: Interconnect density scales as the inverse square of pitch, so each step from board to substrate to interposer to hybrid bond buys orders of magnitude of connections.
```

### 2.5D: interposers and bridges

In a **2.5D** package, dies sit side by side and are joined by a layer that has wiring much finer than the organic substrate. There are three main forms.

- A **silicon interposer** is a slab of silicon with several metal layers and through-silicon vias (TSVs), built with wafer-fab processes, that sits between the dies and the substrate. The EPS substrate article records that silicon interposers were introduced in 2011, when Xilinx split a large, low-yield FPGA into smaller dies on an interposer. It also notes the downside: silicon interposers face cost challenges and limit the total area because of yield. Intel's packaging page lists a silicon-interposer option (Foveros-S, described as a silicon interposer of "4x reticle").
- An **RDL interposer** replaces silicon with layers of polymer and copper wiring (redistribution layers). It is cheaper and more compliant mechanically, with coarser wiring. Intel lists an RDL option as Foveros-R.
- An **embedded bridge** is a small piece of silicon placed in the organic substrate only where two dies need dense links between them. Intel's EMIB (embedded multi-die interconnect bridge) is described on its page as a "silicon bridge embedded in package substrate for shoreline-to-shoreline connection." The EPS article notes that silicon bridges give a higher I/O density between chiplets at lower cost than silicon interposers, and that small embedded silicon improves the yield. TSMC sells a family of interposer-based platforms under the name CoWoS, with variants that use silicon, RDL, or RDL with silicon bridges; check TSMC's current documentation for exact definitions, since this chapter did not verify them against the primary page.

The reticle matters here too. A silicon interposer is itself made by lithography, so its size is bounded by the same exposure field of 26 mm × 33 mm (858 mm², from the ASML page in the Sources) unless fields are stitched. Intel's "4x reticle" for Foveros-S and the larger interposers in the industry imply stitching. An interposer is often much larger than any die on it, which is why the packaging yield and cost problem is separate from the die yield problem.

### 3D: TSVs and hybrid bonding

In **3D stacking**, dies sit on top of each other. A **through-silicon via (TSV)** is a vertical copper-filled hole through a thinned die that carries signals and power from one face to the other. **Micro-bumps** are small solder bumps that join stacked dies. **Hybrid bonding** is a bump-free method: the face of each die has copper pads set in a flat dielectric, the two faces are pressed together, the dielectrics bond to each other and the copper pads bond to each other. Intel's page describes its Foveros Direct as a "Cu-to-Cu hybrid bonding interface", and the UCIe 2.0 specification supports 3D packaging with hybrid bonding at bump pitches from "10-25 microns" down to "1 micron or less."

The first widespread 3D stack in AI is **HBM (high bandwidth memory)**: a stack of DRAM dies connected by TSVs, placed next to the processor on an interposer. The JEDEC HBM3 standard (JESD238, January 2022) defines "4-high, 8-high and 12-high TSV stacks with provision for a future extension to a 16-high TSV stack," with up to 6.4 Gb/s per pin, "equivalent to 819 GB/s per device." The HBM4 standard (JESD270-4, April 2025) defines a 2048-bit interface at up to 8 Gb/s, "up to 2 TB/s" per stack, with 4-, 8-, 12- and 16-high stacks.

Check both against arithmetic. HBM3: 1,024 data pins (16 channels of 64 bits) × 6.4 Gb/s ÷ 8 = 819 GB/s per stack. HBM4: 2,048 × 8 ÷ 8 = 2,048 GB/s. The width is why HBM needs an interposer: about a thousand or two thousand wires per stack, at a few Gb/s each, is far more than a board or an organic substrate can route, but easy on a silicon interposer. The design is wide and relatively slow per pin.

For the H100 SXM5, NVIDIA's blog lists five HBM3 stacks and ten 512-bit memory controllers (the full GH100 die has six stacks and twelve controllers), 80 GB, and the product page lists 3.35 TB/s. Divide: 80 GB ÷ 5 = 16 GB per stack; 5 × 1,024 = 5,120 bits; 3.35 × 10¹² B/s ÷ (5,120 / 8 B per transfer) = 5.2 × 10⁹ transfers per second per pin. That implied rate of 5.2 Gb/s is below the 6.4 Gb/s the standard allows, which is consistent with a product running below the maximum of the standard (an inference from published numbers).

```figure
id: package-cross-section
kind: diagram
what: A vertical cross-section of a 2.5D AI accelerator package, drawn in layers from the bottom up. Solder balls (BGA) on an organic package substrate; C4 bumps (about 100 to 130 um pitch) with underfill; a silicon interposer with TSVs and fine wiring layers; micro-bumps (about 25 to 55 um) with underfill; on top, a logic die in the centre and two HBM stacks on either side, each stack drawn as 8 DRAM dies joined by TSVs on a base die; a thermal interface material layer over all dies; a metal lid. Arrows show three paths: signal from GPU to HBM through interposer wiring, power from board through substrate and TSVs to the dies, and heat from the dies up through the TIM to the lid.
teaches: How the layers of a chiplet package stack, which connections are at which pitch, and the three paths (signal, power, heat) that every layer must serve.
```

### Chiplets: why split a design

A **chiplet** is a die designed to be one part of a larger system in a package. The reasons, taken together:

- **Yield.** From the yield chapter, the Poisson model gives Y = e^(−A·D₀). Smaller dies yield better, and a defective small die wastes less silicon.
- **Reticle limit.** A system larger than the 858 mm² field cannot be one die at all (stitching and wafer-scale designs are exceptions requiring special support, as the Cerebras Hot Chips slides describe, with wires "across scribe line in partnership with TSMC").
- **Mixed process nodes.** Compute logic can use the newest and most expensive process while I/O, analogue and memory controllers use an older, cheaper one. The UCIe chair's article makes this point: cores in an advanced node, memory and I/O reused from an established node, and that smaller dies yield better and reduce IP porting costs.
- **Reuse and variants.** One chiplet design can be combined in different numbers to make different products.
- **Memory.** HBM is itself a chiplet technology: the DRAM is made in a DRAM process and joined to a logic process die in a package.

The costs are as real:

- **Interconnect energy and latency.** A die-to-die link costs energy per bit and a few nanoseconds that an on-die wire does not.
- **Area for the interface.** Each chiplet spends area on die-to-die PHYs and ESD protection.
- **Test.** Each die has to be tested before assembly (known good die), and the assembled package tested again.
- **Assembly yield.** Each attach step can fail, and a failed assembly wastes every good die in it.
- **Mechanical and thermal complexity**, the subject of later sections.
- **Software and architecture.** Bandwidth between chiplets is lower than on-die, so partitioning must follow the communication pattern of the workload.

### UCIe: what it standardises

**UCIe (Universal Chiplet Interconnect Express)** is an open industry standard for the die-to-die link between chiplets in a package, defined by a consortium. It covers the interface between two chiplets. It does not cover the memory interface to HBM (that is JEDEC's), the network-on-chip inside a die, the board-level links between packages, or anything about which chiplets you put in a package or how. UCIe is not the only die-to-die link in use: companies also have proprietary interconnects, and which chiplet products use which is a product-by-product question.

UCIe is layered. From the UCIe 1.0 description in the IEEE EPS article: the **physical layer** handles electrical signalling, clocking, link training and a sideband; the **die-to-die adapter** handles link state and parameter negotiation and optionally guarantees reliable delivery with a CRC and link-level retry; the **protocol layer** above it maps PCIe and CXL natively, plus a "streaming protocol" for others. UCIe 1.0 defines two package classes:

| Property (UCIe 1.0 key metrics) | Standard package (UCIe-S) | Advanced package (UCIe-A) |
|---|---|---|
| Data rates | 4, 8, 12, 16, 24, 32 GT/s | 4, 8, 12, 16, 24, 32 GT/s |
| Data lanes per cluster | 16 | 64 |
| Bump pitch | 100 to 130 µm | 25 to 55 µm |
| Channel reach | up to 25 mm | up to 2 mm |
| Bandwidth per mm of die edge (shoreline) | 28 to 224 GB/s/mm | 165 to 1,317 GB/s/mm |
| Energy target | 0.5 pJ/bit | 0.25 pJ/bit |
| Latency target (Tx + Rx) | under 2 ns | under 2 ns |

These are the specification's key-metric targets for version 1.0, not measurements of silicon, and the bandwidth figures assume a 45 µm pitch for advanced and 110 µm for standard packages, conservatively. Later versions raised the rates: the Consortium's page records that version 2.0 added 3D packaging, manageability and a DFx architecture, version 3.0 added 48 and 64 GT/s, and version 4.0 (listed on the page as of this writing) adds standardised on-package memory connectivity. Check the Consortium's current page before quoting a version.

Work the arithmetic. One advanced-package cluster has 64 lanes. At 32 GT/s each lane carries 32 Gb/s, so a cluster moves 64 × 32 = 2,048 Gb/s = 256 GB/s in each direction. A standard-package cluster has 16 lanes: 16 × 32 / 8 = 64 GB/s per direction. Now ask how much die edge it takes to carry the 3.35 TB/s that the H100's memory system moves. At the top advanced figure of 1,317 GB/s/mm: 3,350 / 1,317 = 2.5 mm. At the bottom (4 GT/s) of 165 GB/s/mm: 20 mm. For the standard package, 224 GB/s/mm needs 15 mm and 28 GB/s/mm needs 120 mm, more than a die edge has. So the package class, and the pitch, decide whether a link is practical.

Energy: moving 3.35 TB/s is 26.8 Tb/s. At 0.25 pJ/bit that is 26.8 × 10¹² × 0.25 × 10⁻¹² = 6.7 W. At 0.5 pJ/bit it is 13.4 W. The IEEE EPS article quotes about 10 pJ/bit for a PCIe SerDes PHY of that period, which would be 268 W for the same traffic. The short, wide, slow links on a package are what makes a chiplet system feasible in a power budget at all. These targets are the standard's goals, and real products can differ.

### Known good die, test and assembly yield

Because a bad die poisons the package that holds it, chiplet products rely on **known good die (KGD)**: testing each die thoroughly at wafer sort, as in the design for test chapter, before it is assembled. Dies that are part of a 2.5D package cannot be probed through the fine-pitch bumps easily, so the test access (scan, BIST, JTAG, and the die-to-die link's own loopback and test features) has to be planned at design time. UCIe 2.0 added a "DFx architecture" for this purpose.

A simple model shows the stakes. Suppose a package has 4 compute chiplets and 6 HBM stacks, so 10 dies. If each die has a 99 % chance of being truly good after test (the rest being test escapes), and each of the 10 attach steps succeeds with probability 99.5 %, then package yield = 0.99¹⁰ × 0.995¹⁰ = 0.904 × 0.951 = **0.86**: 14 % of finished packages are scrap, each carrying many expensive good dies. With 99.9 % test confidence per die the result is 0.999¹⁰ × 0.995¹⁰ = 0.942. The numbers are invented to show the sensitivity; the point is that test escapes and assembly yield multiply across every die, so they matter more as the die count rises. (For scale, eight dies that are each 90 % likely to be good give 0.9⁸ = 0.43.)

### One big die against four chiplets, with the overheads

Take the numbers from the yield chapter: defect density D₀ = 0.1 per cm², Poisson yield, an 814 mm² design. As one die: yield e^(−8.14 × 0.1) = 0.443, and the wafer area per good die is 814 / 0.443 = 1,837 mm². As four chiplets of 203.5 mm² each, with perfect test: yield e^(−2.035 × 0.1) = 0.816 and silicon per good set of four = 4 × 203.5 / 0.816 = 998 mm², 54 % of the big die.

Now add the overhead of splitting. Say each chiplet needs 5 % more area for die-to-die interfaces (an assumption). Each chiplet is 203.5 × 1.05 = 213.7 mm², yield e^(−2.137 × 0.1) = 0.808, and silicon per good set is 4 × 213.7 / 0.808 = 1,058 mm². With 10 % overhead, it is 1,120 mm². The silicon saving falls from 46 % to 42 % and 39 %. Then add the cost of the interposer or bridges, assembly, extra test, and the 0.86 package yield of the previous section, and the real comparison depends on process costs that this chapter does not quote. The structure of the trade-off is what to take away: yield favours splitting, and overheads and assembly risks push the other way, so the balance depends on die size, defect density and package cost. At 100 mm² the yield gain is tiny and splitting rarely pays; at 800 mm² it is large.

```figure
id: chiplet-cost-interactive
kind: interactive
what: A calculator with sliders for total design area (100 to 858 mm2), defect density D0 (0.05 to 0.3 per cm2), number of chiplets (1, 2, 4, 8), die-to-die area overhead per chiplet (0 to 15 percent), per-die test confidence (98 to 100 percent, so the chapter's perfect-test example can be reproduced) and per-attach yield (98 to 100 percent). Outputs: silicon area per good package for monolithic and chiplet cases, package yield, and the ratio, with a bar chart. A default preset reproduces the worked numbers: 814 mm2, D0 0.1, 4 chiplets, 5 percent overhead, giving 1,837 versus 1,058 mm2.
teaches: How die yield, interface overhead and assembly yield trade against each other, and where splitting a design starts to pay.
```

## Mechanical and thermal issues

### Warpage, CTE mismatch and underfill

Silicon and organic substrate expand by different amounts when heated. The **coefficient of thermal expansion (CTE)** is the fractional length change per kelvin. The Mackie article in the Sources gives about 3 ppm/K for silicon and about 20 ppm/K or higher for the organic materials used in packaging. When a package goes from room temperature through solder reflow and back, the substrate and the die shrink by different amounts, and the package bends, which is **warpage**. The same article notes that reflow temperatures are much higher than those seen in system use, and that large packages are made harder by the increase in die area; the EPS substrate article states that package warpage grows as "silicon content is increasing dramatically".

Compute the scale. Over a distance L from the centre of a die, the differential expansion is (α<sub>organic</sub> − α<sub>Si</sub>) × ΔT × L. For L = 20 mm and ΔT = 100 K: (20 − 3) × 10⁻⁶ × 100 × 20 mm = 0.034 mm = **34 µm**. For ΔT = 200 K it is 68 µm. A micro-bump at 55 µm pitch is smaller than that, so the joints at the edge would be sheared apart if nothing took up the strain. (Ignores that the materials are bonded, so the real result is stress and bending, not free sliding.) The remedies:

- **Underfill**, an epoxy filling the gap around the bumps, bonds die and substrate so the strain is shared by all bumps and not concentrated in the outermost ones (the site's package preview describes this).
- **Lower-CTE substrate cores**, and substrates with more silicon-like materials (the EPS article lists silicon, glass and ceramic options and notes that glass CTE can be tuned to match silicon).
- **A silicon interposer**, which matches the dies. The EPS article says its main benefit is the CTE match that suppresses global warpage; the mismatch then moves to the interface between the interposer and the organic substrate, a challenge for large bodies.
- **Stiffeners and lids** that hold the package flat.

Warpage also limits manufacturing: a bowed substrate hurts chip attach and board assembly yields (EPS article).

### Heat removal

The path of heat from the die is silicon, then a **thermal interface material (TIM)**, then the lid or heat spreader, then a second TIM and the heat sink. The Mackie article gives the thermal impedance of one interface layer as θ = BLT / k, with BLT the bond-line thickness and k the TIM's bulk thermal conductivity, plus contact resistances at each surface. It states that gap-filler TIMs typically have k of about 1 to 3 W/m·K and warns that supplier datasheet conductivity often overestimates real performance.

Take the H100's 700 W over its 814 mm² die: 700 / 8.14 cm² = 86 W/cm². With a TIM of k = 3 W/m·K and BLT = 100 µm: θ = 100 × 10⁻⁶ / 3 = 3.3 × 10⁻⁵ m²·K/W = 0.33 K·cm²/W, so the temperature drop across the TIM alone is 86 × 0.33 = **29 K**. At 50 µm it is 14 K; at 25 µm, 7 K; with k = 1 W/m·K and 50 µm it is 43 K. This ignores contact resistance and the spreading in the lid, so real drops are larger. It shows why the thickness and conductivity of the TIM are first-order design variables, and why metal TIMs (solders and liquid metals, which the article describes for the layer next to the die) are used for the hottest parts.

Stacks add a problem. In a 3D stack, heat from the lower dies must pass through the upper dies, and each bonded interface and thinned die adds resistance. The Mackie article adds that increased total die area and the fragility of thinned DRAM and logic dies have cut the allowable pressure when a TIM is applied from 30 to 45 psi to 5 to 10 psi. Hot spots, local power density far above the average, are a separate matter from the average figure.

## Power delivery to the package

An accelerator at 700 W has to be fed at a core voltage below 1 V. Current is P / V: at 0.8 V it is 700 / 0.8 = 875 A, at 0.7 V it is 1,000 A (the core voltage here is an assumption for illustration; NVIDIA does not give one in the sources used). Pushing that through the board, the package substrate, bumps and the die's power grid means every milliohm costs: 875 A through 0.1 mΩ is 87.5 mV, over 10 % of the supply. This is the same I × R problem as on-die IR drop in the signoff chapter, moved up a level.

Hence the trend described in the IEEE Heterogeneous Integration Roadmap, chapter 10: the way forward is PCB-mounted converters that step the system bus voltage down to an intermediate voltage, then **integrated voltage regulators (IVRs)** close to the load, because "printed circuit board (PCB) mounted voltage regulators cannot supply accurate voltages for fine-grain power management due to their high PDN impedance." The roadmap describes integrated power components placed immediately under the load die to give **vertical** current flow from the board through the package to the die, minimising lateral current and its parasitics, with current densities of 10 to 20 A/mm² and switching frequencies of 5 to 50 MHz stated as targets. It claims that fine-grain power management can improve energy efficiency by up to 73 % (a roadmap claim from its cited work). Backside power delivery on the die, from the transistors chapter, has the same motive. The package-level design also includes decoupling capacitors, either on the die, in the interposer or on the substrate, which set the impedance seen by fast current transients.

## How to read a package cross-section and an interposer floorplan

**A package cross-section** is a vertical slice, with the board at the bottom and the heat sink at the top. Read it in this order.

1. **Find the board and the solder balls.** These are the coarsest features, about a millimetre apart. They tell you the scale.
2. **Follow the substrate.** Its layers fan the connections out. Find the larger C4 bumps (about 100 µm class) between substrate and the next layer.
3. **Identify the interposer or bridge.** A silicon interposer is a thin horizontal slab with vertical TSVs through it, between C4 bumps below and micro-bumps above. A bridge is a small piece of silicon embedded in the substrate under the gap between two dies.
4. **Find the dies and their stacks.** HBM stacks show as a column of thin dies on a base die. Note where each die's active face points: down in flip-chip.
5. **Locate the underfill, the TIM and the lid.** Underfill shows as a fillet around bump layers; the TIM as a thin layer on top of the dies; the lid above.
6. **Trace three paths:** signal (die to die through interposer wiring), power (board to substrate to TSVs to die) and heat (die to TIM to lid).

**An interposer floorplan** is a top view. Read it by scale and adjacency: find the compute die (the largest rectangle), the HBM stacks (smaller rectangles adjacent to its edges, because bandwidth is per mm of edge), the die-to-die PHY regions along the facing edges, and any empty sites. For the H100, NVIDIA's blog says the full die supports six HBM stacks and the SXM5 product five, so a floorplan of that part has six HBM sites of which five are used. Count the stacks and multiply: five stacks × 1,024 bits = 5,120 bits, as above. The reticle size sets the outer limit: the whole assembly of dies on a silicon interposer has to fit the interposer, which is itself limited to a multiple of the reticle field.

## Worked example: sizing a die-to-die link for a chiplet accelerator

You split an accelerator into two compute chiplets. Profiling says that the traffic between them is at most 2 TB/s in each direction. Which UCIe class and how much die edge?

1. **Advanced package, 32 GT/s.** One cluster is 64 lanes × 32 Gb/s = 2,048 Gb/s = 256 GB/s per direction. For 2 TB/s = 2,000 GB/s per direction you need 2,000 / 256 = 7.8, so **8 clusters**.
2. **Die edge.** The shoreline figures in the table run from 165 GB/s/mm (4 GT/s) to 1,317 GB/s/mm (32 GT/s). Taking the top figure at face value, 2,000 GB/s needs about 2,000 / 1,317 = 1.5 mm of die edge. Whether the specification's figure counts one direction or both is a detail to check in the document before sizing a real design, so treat 1.5 mm as an estimate, and add margin for the sideband and spare lanes.
3. **Standard package.** One cluster is 16 × 32 / 8 = 64 GB/s, so 2,000 / 64 = 31.25, which rounds up to 32 clusters. At the top standard figure of 224 GB/s/mm the edge is about 2,000 / 224 = 8.9 mm, with the same caveat. That is about six times the edge of the advanced package, because of the coarser bump pitch.
4. **Energy.** 2 TB/s is 16 Tb/s. At 0.25 pJ/bit (advanced) that is 4 W; at 0.5 pJ/bit (standard) 8 W, per direction at full load, and about double if both directions run flat out. Compare it with the 700 W of the whole package and you see the share the links take.
5. **Latency.** The target is under 2 ns for the transmit and receive sides together. A pipeline stage at 1 GHz is 1 ns, so the link costs about two clock cycles of latency, which the architecture must hide.

Two cautions. The numbers are the specification's targets, and the actual products' energy and bandwidth must be checked against their own documents. And a link that works on paper still needs a package that can route 8 clusters × (64 data lanes + valid, clock, track and sideband lines) of fine-pitch wiring in the available layers, which is what the interposer or bridge supplies.

## Common mistakes

- **Treating 2.5D and 3D as the same.** 2.5D puts dies side by side on a wiring layer; 3D stacks dies on top of each other. They differ in pitch, heat path and test access.
- **Believing a chiplet link is as good as an on-die wire.** It has energy per bit and latency (targets of 0.25 to 0.5 pJ/bit and under 2 ns for UCIe 1.0). The architecture has to be partitioned around that.
- **Saying UCIe is the HBM interface, or the only chiplet link.** UCIe is a die-to-die standard. HBM is a JEDEC memory interface. Other links exist.
- **Quoting interconnect bandwidth without pitch, data rate and edge length.** A GB/s figure means little without them.
- **Counting only die yield.** Package yield includes test escapes and every attach step.
- **Forgetting that interposers have a size limit too.** They are made by lithography and bounded by the exposure field unless stitched.
- **Ignoring CTE.** Mismatch of 17 ppm/K over 20 mm at 100 K is 34 µm, comparable to the bump pitch.
- **Using datasheet TIM conductivity as the real thermal performance.** Bondline thickness and contact resistance dominate, and the Mackie article warns that datasheet figures often overpredict.
- **Forgetting power delivery.** Hundreds of amps at about a volt turn milliohms into tens of millivolts.
- **Assuming the TSMC or Intel marketing names define a standard.** CoWoS, EMIB and Foveros are company platforms. Their details change, so read the current vendor documents.

## Check yourself

<details><summary>1. A 2.5D package uses micro-bumps at 45 µm pitch. Another uses hybrid bonding at 9 µm pitch. How many more connections per mm² does the second have, and why is this the key number?</summary>

Density = 10⁶ / p². At 45 µm: 10⁶ / 2,025 = 494 per mm². At 9 µm: 10⁶ / 81 = 12,346 per mm². The ratio is (45 / 9)² = 25. Density grows as the square of the pitch reduction, so a modest-sounding reduction in pitch is a large increase in connections, and therefore in bandwidth for the same area at the same signalling rate.
</details>

<details><summary>2. An HBM3 stack has a 1,024-bit interface at 6.4 Gb/s per pin. An accelerator wants 4 TB/s of memory bandwidth from HBM3 at this rate. How many stacks does it need? How many with HBM4 at 2,048 bits and 8 Gb/s?</summary>

HBM3: 1,024 × 6.4 / 8 = 819.2 GB/s per stack. 4,000 / 819.2 = 4.9, so 5 stacks (a bit under 4.1 TB/s). HBM4: 2,048 × 8 / 8 = 2,048 GB/s per stack. 4,000 / 2,048 = 1.95, so 2 stacks. Fewer stacks means less shoreline used on the die edge and fewer interposer sites, which is why newer generations raise the width and data rate at the same time.
</details>

<details><summary>3. An advanced-package UCIe link uses 64 lanes at 16 GT/s. What is the bandwidth in each direction, and how much power does it use at 0.25 pJ/bit while running flat out in one direction?</summary>

64 × 16 = 1,024 Gb/s = 128 GB/s. Power = 1,024 × 10⁹ b/s × 0.25 × 10⁻¹² J/b = 0.256 W. This is a target figure from the standard. The point is the scale: a link that carries 128 GB/s costs a fraction of a watt, which a long-reach SerDes at about 10 pJ/bit would spend 10 W on (1,024 × 10⁹ × 10 × 10⁻¹² = 10.2 W).
</details>

<details><summary>4. A package has 6 dies. Each die has a 99.5 % chance of being good after test, and each of the 6 attach steps yields 99.8 %. What is the package yield, and which factor dominates?</summary>

0.995⁶ = 0.9704. 0.998⁶ = 0.9881. The product is 0.9704 × 0.9881 = 0.959, so 4.1 % scrap. Test confidence (loss 3.0 %) dominates the attach yield (loss 1.2 %). Improving test coverage on each die is worth more than improving the attach step, here. The loss is also expensive because each scrapped package carries good dies.
</details>

<details><summary>5. A silicon die is mounted on an organic substrate with CTE 18 ppm/K, the die's CTE being 3 ppm/K. The die is 24 mm wide and the temperature changes by 150 K. How large is the differential expansion between the centre and an edge of the die, and why does underfill help?</summary>

Distance from centre to edge = 12 mm. Differential = (18 − 3) × 10⁻⁶ × 150 × 12 mm = 0.027 mm = 27 µm. This is as large as a typical micro-bump. Underfill bonds the die to the substrate across its whole face, so the differential strain is shared between all the bumps and the underfill, and not concentrated in the outermost bumps, which would otherwise take the whole displacement and fatigue first.
</details>

<details><summary>6. A 700 W package runs at 0.75 V. What current does it draw, and what voltage is lost in a path of 0.05 mΩ? Why does this favour regulators close to the die?</summary>

I = 700 / 0.75 = 933 A. The drop is 933 × 0.05 × 10⁻³ = 0.0467 V = 47 mV, which is 6.2 % of 0.75 V. The loss scales with the resistance of the path, so shortening the path from the board's regulators to the die (integrated regulators and vertical delivery under the die) lowers resistance and parasitic inductance, and the converter can run at a higher voltage over the long part of the path, where current is smaller.
</details>

## Go deeper

**Try it.** Build the chiplet cost model yourself: write a script with die area, D₀, number of chiplets, interface overhead, test confidence and attach yield as inputs, and compute silicon per good package. Reproduce the numbers in this chapter (1,837 mm² against 998, 1,058 and 1,120 mm²), then find the die area below which splitting stops paying for your assumed overheads. Then open Inside a chip package on this site and add, in your head, the interposer and the HBM stacks to its layer list.

**Read.** The IEEE Heterogeneous Integration Roadmap (chapters on single-chip and multi-chip integration, thermal, and power) is the industry's own technology assessment and is free from the IEEE Electronics Packaging Society. The UCIe Consortium publishes its specifications on request, and the 1.0 key-metrics article by its chair is in the Sources. For HBM, the JEDEC standards JESD238 (HBM3) and JESD270-4 (HBM4) are the primary documents, and the press releases in the Sources summarise them. For thermal design, read the Mackie article, and for chip-package co-design the textbook *Fundamentals of Microsystems Packaging* edited by Rao Tummala (McGraw-Hill, 2001) is a classic reference, though it predates 2.5D and 3D.

**Where this goes next.** The next chapter, Analog and mixed-signal blocks, covers the PLLs and SerDes whose power and jitter determine how fast the links in this chapter can run. After that, the chapter on tape-out and cost shows how package and test costs enter a product's budget.
