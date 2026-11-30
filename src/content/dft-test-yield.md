---
title: Design for test, yield and binning
summary: Why every chip must be built to be tested, how scan, ATPG, memory self-test and JTAG boundary scan work, how defect density turns die area into yield, and how harvesting and binning turn imperfect dies into products.
level: advanced
minutes: 30
format: lessons
prerequisites: [timing-closure-signoff]
needs:
  - flip-flops, and how they load on a clock edge | latches-flip-flops
  - AND, OR and NOT gates and their truth tables | boolean-algebra-combinational
  - on-chip SRAM as a grid of one-bit cells | memory-sram-dram
  - the JTAG debug port on a board | debugging-and-bring-up
  - tape-out, and the die that comes back from the factory | chip-design-flow-overview
  - setup and hold checks at signoff | timing-closure-signoff
reviewed: 2026-11-30
sources:
  - Leachman, Yield modeling and analysis (UC Berkeley IEOR 130 notes, 2014) | https://fog.misty.com/perry/cod/references/yield_models.pdf
  - Ababei, Testing and design for testability (Marquette University COEN 4730, lecture 13) | https://dejazzer.com/coen4730/doc/lecture13_testing.pdf
  - XJTAG, a technical guide to JTAG (IEEE 1149.1 boundary scan) | https://www.xjtag.com/about-jtag/jtag-a-technical-overview/
  - JTAG (name, IEEE 1149.1, boundary scan) | https://en.wikipedia.org/wiki/JTAG
  - Parvathi, Modified March C− with concurrency in testing for embedded memory applications (VLSICS vol. 3 no. 5, 2012), March C− notation and 10n length | https://www.aircconline.com/vlsics/V3N5/3512vlsics04.pdf
  - Sartori, Pant, Kumar and Gupta, Variation-aware speed binning of multi-core processors (ISQED 2010) | https://passat.crhc.illinois.edu/isqed_10_cam.pdf
  - NVIDIA, NVIDIA Hopper architecture in depth (technical blog) | https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/
  - Cerebras, Wafer-scale deep learning (Hot Chips 31, 2019) | https://old.hotchips.org/hc31/HC31_1.13_Cerebras.SeanLie.v02.pdf
  - Cerebras, 100x defect tolerance: how Cerebras solved the yield problem (blog, January 2025) | https://www.cerebras.ai/blog/100x-defect-tolerance-how-cerebras-solved-the-yield-problem
  - ASML, TWINSCAN NXE:3600D EUV lithography system (maximum exposure field) | https://www.asml.com/en/products/euv-lithography-systems/twinscan-nxe-3600d
---

## Why this matters

Any chip from the factory may carry a speck of dust that broke one wire. **Design for test (DFT)** is the extra hardware that lets a tester find those chips in seconds. And the bigger the die, as AI chips are, the more of them are bad, which drives their price, their product tiers and the move to chiplets.

## What you will be able to do

- Find a test that catches a broken wire, and explain how scan chains reach every flip-flop.
- Say what memory self-test and boundary scan check.
- Estimate die yield and cost from die area, and explain harvesting and binning.

## Testing finds factory defects, not design bugs

Verification checked the design once. Testing checks every chip made, for **defects**: a particle or void that breaks a wire. Tools model each one as a **stuck-at fault**, a wire stuck at 0 or 1. A test must drive that wire the other way and let the difference reach an output.

```figure
id: stuck-at-fault-finder
kind: interactive
what: The circuit y = (a AND b) OR c with an internal net n1 between the gates. Inputs a, b and c are clickable switches, and a circle on each of the five wires makes it stuck at 0, then stuck at 1, then mended. A box shows y for a good chip and for this chip and says caught or not caught; a panel explains whether the fault was activated and whether it reached y. Vectors can be added to a test set, and a strip of the ten stuck-at faults lights up as the set catches them, with the fault coverage.
teaches: A test vector must activate a fault (drive the wire to the opposite value) and propagate it to an output; four vectors catch all ten single stuck-at faults of this circuit.
```

<details class="more"><summary>More detail: fault models, and the full fault table</summary>

Three words are kept apart in test engineering (as in the Marquette lecture under Sources). A **defect** is the physical flaw: a short between two wires, an open via, a thin oxide. A **fault** is the model of it that tools use, such as "this net is stuck at 0". An **error** is the wrong output a faulty chip produces when some input exercises the fault. The same lecture states the "rule of 10x": finding a bad part costs about ten times more at each higher level of assembly (chip, board, system, field). It is a rule of thumb, not a law, but it is why chips are tested before they are packaged.

The **single stuck-at model** assumes exactly one line is permanently 0 or 1. Each fault site (a gate input or output, including each branch of a wire that fans out) has two faults, so this circuit, with five sites and no fan-out, has ten. The model is crude, but decades of experience show that tests catching all stuck-at faults also catch most real defects: an empirical result, not a guarantee. Many defects only slow a signal, so the **transition fault** model tests at full speed: one clock edge launches a change and the next captures it. Bridging faults, path-delay faults and quiescent-current (IDDQ) tests are further models.

Running all 8 vectors against all 10 faults:

| Fault | Vectors (a b c) that detect it |
|---|---|
| a s-a-0, b s-a-0, n1 s-a-0 | 110 |
| a s-a-1 | 010 |
| b s-a-1 | 100 |
| c s-a-0 | 001, 011, 101 |
| c s-a-1, n1 s-a-1, y s-a-1 | 000, 010, 100 |
| y s-a-0 | 001, 011, 101, 110, 111 |

Four vectors are enough: 001, 010, 100 and 110. Fewer is impossible, because "a s-a-0" needs 110, "a s-a-1" needs 010, "b s-a-1" needs 100, and "c s-a-0" needs one of 001, 011 or 101, none of which is any of the other three. Faults with the same tests, like the three stuck-at-0 faults around the AND gate, are merged by **fault collapsing**.

</details>

## Scan chains reach every flip-flop

The state inside a chip's flip-flops is hidden. **Scan** puts a two-way switch (a multiplexer) in front of each one. In test mode they join into one long shift register: the tester shifts a pattern in, lets the logic run for one clock (capture), and shifts the answer out.

```figure
id: scan-chain-mechanics
kind: interactive
what: Four flip-flops F1 to F4, each with a 2:1 multiplexer in front that picks the logic (scan enable = 0) or the previous flip-flop (scan enable = 1), and a logic cloud above with four small equations feeding the multiplexers. Scan enable and scan in are clickable switches, and a Clock button applies one clock edge; the active path is drawn in orange. Values move along the chain on each shift, capture loads the logic's answer, and four more shifts read it out at scan out and compare it with what a good chip gives. A toggle puts a stuck-at-0 defect in one logic output so the read-out shows a mismatch.
teaches: The same flip-flops work as a normal register and as a shift register; one scan test is shift in, capture with scan enable at 0, and shift out.
```

<details class="more"><summary>More detail: what scan costs, test time and compression</summary>

Scan has costs. Each scan flip-flop is larger, and its multiplexer adds delay to the normal data path, which shows up in setup slack. The chain wiring takes routing space. Shift paths run flip-flop to flip-flop with no logic between them, so they are hold-critical: tools insert hold buffers, and a chain that crosses between two clock domains usually gets a lock-up latch. Scan also brings a test clock and test-mode pins that need timing constraints, analysed as a separate mode at signoff. Scan mode switches far more nodes at once than normal use, so it is a power problem too.

**Test time** follows from the chain length L (the longest chain), the capture cycles c and the shift clock rate: time ≈ patterns × (L + c) ÷ f<sub>shift</sub>, because unloading one pattern overlaps loading the next. For 10 million flip-flops in 1,000 balanced chains, L = 10,000. With 5,000 patterns (an invented but plausible number), one capture cycle and a 100 MHz shift clock: 5,000 × 10,001 ÷ 100 MHz = 0.5 s per die.

More chains would be faster, but each needs tester pins. **Test compression** puts a decompressor between a few pins and many short internal chains, and a compactor that merges their outputs. Splitting the same flip-flops into 10,000 chains of 1,000 gives 5,000 × 1,001 ÷ 100 MHz = 0.05 s from the same pins. Unknown values (X, for example from uninitialised memory) can corrupt the compacted result, so designs must be made X-free or masked, and the compactor can hide some faults (aliasing). How far compression goes depends on how many bits of each pattern actually matter.

</details>

## Fault coverage, and the bad chips that escape

**Automatic test pattern generation (ATPG)** software does what you did by hand, for every fault in the chip. The share of faults its patterns catch is the **fault coverage**. Even 99 % lets thousands of bad chips per million through when many dies are bad.

```figure
id: defect-level-coverage
kind: interactive
what: Bad chips shipped per million (log scale, 10 to 300,000) against fault coverage from 80 % to 99.95 %, spaced so 90 %, 99 % and 99.9 % are equally far apart. Two curves from the Williams-Brown model, for a die yield of 44 % (red) and 90 % (blue). An orange coverage line is dragged along the axis, and dots on both curves read out the bad chips per million and "1 in N".
teaches: Fault coverage and the share of bad chips shipped are different things; at 99 % coverage a 44 % yield still ships about 8,200 bad chips per million, and lower yield needs higher coverage.
```

<details class="more"><summary>More detail: the Williams-Brown model, and coverage targets</summary>

Williams and Brown (IEEE Transactions on Computers, 1981) link the share of shipped parts that are bad, the **defect level** DL, to the die yield Y and the fault coverage T: **DL = 1 − Y<sup>(1 − T)</sup>**. The model assumes defects fall at random (the Poisson picture of the yield lesson) and that fault coverage stands for defect coverage.

At Y = 0.44 (a low yield for a very large die): T = 0.95 gives 1 − 0.44<sup>0.05</sup> = 4.0 %, about 40,200 bad parts per million; T = 0.99 gives about 8,200 per million; T = 0.999 about 820. At Y = 0.90 the same coverages give about 5,250, 1,050 and 105 per million.

A real design has faults no vector can detect (redundant logic, or logic blocked by test-mode constraints), so tools report coverage in a few forms. Over 99 % for stuck-at faults is a common industry target, not a computed result. AI chips go into data centres where one faulty part can corrupt a long training run, which is why buyers ask for low defect levels, and why at-speed tests, burn-in and system-level tests are added on top.

</details>

## Memories test themselves

On-chip SRAM holds millions of tiny cells, too many for scan. **Memory built-in self-test (MBIST)** adds a small on-chip controller that writes and reads every word in a fixed order, a **march test**, and reports pass or fail.

```figure
id: march-test-mbist
kind: animation
what: An 8-word, one-bit memory drawn as a column of cells, with the six March C− elements in a row above (⇕ w0, ⇑ r0,w1, ⇑ r1,w0, ⇓ r0,w1, ⇓ r1,w0, ⇕ r0). Clicking a word gives it a fault: stuck at 0, stuck at 1, or flipped when its neighbour is written from 0 to 1. Play, step or scrub through all 80 operations; an arrow marks the word being accessed, a panel shows the operation, the expected and read values and FAIL in red, and a progress bar marks the first failing read.
teaches: A march test writes and reads every word up and down the addresses, 10 operations per word for March C−, and catches stuck cells and cells disturbed by a neighbour.
```

<details class="more"><summary>More detail: March C−, memory repair and logic BIST</summary>

**Built-in self-test (BIST)** puts the pattern generator and the checker on the chip, so the tester only starts it and reads a pass or fail flag. The Marquette lecture lists the reasons (tester cost, testers lagging chip speed, test data volume) and the drawbacks (extra area and pins, some performance impact, design effort).

**March C−** is written {⇕(w0); ⇑(r0,w1); ⇑(r1,w0); ⇓(r0,w1); ⇓(r1,w0); ⇕(r0)}: 6 elements and 10 operations per word, so its time grows linearly with the number of words n ("10n"). Going both up and down the addresses lets it find address-decoder faults as well as stuck-at and coupling faults (Parvathi, 2012, citing van de Goor's work). For AI chips this matters because on-chip SRAM takes much of the die.

**Memory repair.** When MBIST finds a failing row or column, spare rows and columns built into the memory replace it, with the mapping stored in fuses or non-volatile storage. It is the cheapest form of redundancy, applied to the densest and most numerous structure on the die.

**Logic BIST (LBIST).** A pseudo-random generator built from a linear-feedback shift register drives the scan chains, and a signature register compresses the responses into one value to compare. It needs no external test data, which suits power-on self-test (for example in cars), but random patterns reach lower coverage than ATPG, so LBIST usually needs extra test points or top-up patterns.

</details>

## Boundary scan tests the board

**JTAG** (named after the Joint Test Action Group; standard IEEE 1149.1) puts a **boundary-scan cell** between each pin and the chip's logic, all chained together. One chip's pins drive a pattern onto the board, and the next chip captures what arrives, so hidden solder joints are tested without a probe.

```figure
id: boundary-scan-extest
kind: interactive
what: A circuit board with two chips, U1 and U2, joined by four traces (nets 1 to 4). Each pin has a boundary-scan cell, and a dashed chain runs from TDI through U1's cells and U2's cells to TDO. U1's cells are clicked to set the bits they drive; each trace is clicked to make it an open joint or a short to the next net. U2's cells show what they capture, marked in red where it differs from what was sent, with buttons for the patterns 1010, 0101 and all 0 and a panel that names the faulty net or says the pattern hid the fault.
teaches: Boundary scan tests the connections between chips by driving known values from one chip's pins and capturing them at another's; several patterns are needed because one pattern can hide a fault.
```

<details class="more"><summary>More detail: JTAG pins and instructions, and the test flow</summary>

IEEE 1149.1 defines a test access port with four required pins: TCK (test clock), TMS (test mode select, which steps a small state machine), TDI (data in) and TDO (data out), plus an optional reset, TRST. The XJTAG guide lists the mandatory instructions: BYPASS (a one-bit register, so other chips in the chain are skipped), EXTEST (drive and read the pins through the boundary register) and SAMPLE/PRELOAD (watch the pins while the chip runs normally). IDCODE, which reads a device identifier, is common but optional. In the drawing, EXTEST runs as: shift the pattern in, update (drive it onto the pins), capture at the far chip, shift the result out.

On the same four pins, chips also reach their internal scan chains, BIST controllers and debug logic, so on a modern chip the JTAG port is the front door to every test feature in this chapter. That makes it a security surface too, which is why products often lock it after manufacturing.

**The test flow.** (1) **Wafer sort** (wafer probe): before the wafer is cut, a probe card touches each die's pads or bumps while automatic test equipment (ATE) runs the patterns; the result is a wafer map with a bin for every die, so known-bad dies are never packaged. (2) **Final test** of the packaged part, because assembly adds its own defects and some tests need the real package and cooling, often at more than one temperature. (3) **Burn-in** for parts that need it: running at high temperature and voltage so weak parts fail early (infant mortality) instead of in a data centre. Tester time is charged by the second, which is why compression, testing several dies at once and BIST are worth their area. In a multi-die package one bad die loses the whole package, so testing dies at wafer sort matters even more.

</details>

## Yield falls fast as dies grow

Random defects land at an average density D<sub>0</sub> per unit area. The share of dies of area A with none is about **Y = e<sup>−A·D<sub>0</sub></sup>** (the Poisson model). Bigger dies also fit fewer per wafer, so each good one costs far more.

```figure
id: yield-vs-area-plot
kind: interactive
what: Two stacked plots against die area from 0 to 860 mm² at D0 = 0.1 per cm² on 300 mm wafers. Top, die yield for four models (Poisson, Murphy, negative binomial with alpha = 5, Seeds) with markers at 100, 200, 400 and 814 mm² labelled 0.905, 0.819, 0.670 and 0.443. Bottom, the cost of a good die relative to a 100 mm² die (Poisson), rising through 2.3, 6.0 and 20.6, with a dashed line for cost that grew only with area. An orange vertical line is dragged across both plots and reads out area and cost ratios.
teaches: Yield falls exponentially with area and dies per wafer fall about inversely with area, so cost per good die rises much faster than area; the models agree for small dies and spread apart for large ones.
```

<details class="more"><summary>More detail: four yield models, compared</summary>

Poisson assumes defects fall evenly. Real defects cluster, so some dies collect several and others none, which raises large-die yield above the Poisson value. With λ = A·D<sub>0</sub> (expected defects per die), the Leachman notes give:

- **Murphy** (B. T. Murphy, 1964, a triangular spread of density): Y = ((1 − e<sup>−λ</sup>) / λ)²
- **Seeds** (an exponential spread): Y = 1 / (1 + λ)
- **Negative binomial** with cluster parameter α: Y = (1 + λ / α)<sup>−α</sup>. For α of about 10 or more it is essentially Poisson, α = 5 is close to Murphy, and α = 1 is exactly Seeds.

Leachman says Poisson is accurate for small dies (about 0.25 cm² or less) or A·D<sub>0</sub> below 1; for large dies the negative binomial is the most flexible, and Murphy is often used when there is no data to fit α.

At D<sub>0</sub> = 0.1 per cm², an **illustrative** value (real densities are foundry secrets and change as a process matures; Cerebras's 2025 blog quotes a reported ~0.001 per mm², the same number, for TSMC's 5 nm process):

| Die area | Poisson | Murphy | Negative binomial (α = 5) | Seeds |
|---|---|---|---|---|
| 100 mm² | 0.905 | 0.906 | 0.906 | 0.909 |
| 200 mm² | 0.819 | 0.821 | 0.822 | 0.833 |
| 400 mm² | 0.670 | 0.679 | 0.681 | 0.714 |
| 814 mm² | 0.443 | 0.468 | 0.470 | 0.551 |

For small dies the models agree; for large ones the spread (44 % to 55 %) is the uncertainty a planner faces before a new die has been measured.

</details>

<details class="more"><summary>More detail: dies per wafer, the reticle limit, and chiplets</summary>

A common approximation for whole dies per wafer is DPW = π(d/2)² / A − π·d / √(2A), with d the wafer diameter; the second term counts partial dies lost at the edge, and scribe lanes are ignored. For d = 300 mm: 100 mm² gives 640, 200 mm² gives 306, 400 mm² gives 143 and 814 mm² gives 63. Times the Poisson yield, that is 579, 251, 96 and 28.1 good dies. A wafer costs the same whatever is printed on it, so the 814 mm² die costs 579 ÷ 28.1 = **20.6 times** as much per good die, for 8.14 times the area. (Counting square dies that fit wholly on the wafer, centred on a grid with no scribe lanes, gives 648, 308, 148 and 68: close to the formula, which is only an edge-loss estimate.)

The **reticle limit** is the largest pattern a lithography scanner prints in one shot: ASML lists a 26 mm × 33 mm field (858 mm²) for its NXE:3600D EUV (extreme ultraviolet) scanner. NVIDIA gives 814 mm² for the full GH100 die of the H100 (2022), about 95 % of it.

**One 814 mm² die:** π × 150² / 814 − π × 300 / √1628 = 86.8 − 23.4 = 63.5 dies; yield e<sup>−0.814</sup> = 0.443; wafer area per good die 814 / 0.443 = 1,837 mm². **Four dies of 203.5 mm²** in one package: yield e<sup>−0.2035</sup> = 0.816 each; area per good set of four, if only tested-good dies are assembled, 4 × 203.5 / 0.816 = 998 mm², about 54 % of the big die. That overstates the gain: the split pays for packaging, die-to-die interface area, extra test steps, and bandwidth and latency between dies. Yield is a strong reason to split large designs; the chapter on advanced packaging and chiplets weighs the costs.

</details>

## Harvesting and binning turn bad dies into products

A die built from many identical units can switch off a broken one and still be sold as a lower product tier: **harvesting**. Tests also sort working dies by speed and power into **bins**. A wafer map colours each die by its bin, and the pattern hints at the cause.

```figure
id: wafer-bin-map
kind: interactive
what: A simulated 300 mm wafer with a notch at the bottom, covered in square dies coloured by bin (green bin 1, full speed with all 144 units; yellow bin 2, 132 units enabled; orange bin 3, lower frequency; red fail), with the random defects drawn as dots, a dashed rim ring and a marked particle cluster. Dragging the orange corner of a die resizes every die, and a knob sets the defect density from 0.05 to 0.30 per cm². A legend counts each bin, read-outs give dies on the wafer, the passing share and the defect-free share against the Poisson model, and clicking a die shows a close-up of its 144 units and its shared logic with the defects marked.
teaches: How to read a bin map (legend first, then rim effects, clusters and other patterns), that the same defects kill a larger share of big dies, and that harvesting saves dies whose defects fall in units that can be switched off.
```

<details class="more"><summary>More detail: a harvesting model, and real examples</summary>

Suppose (an **illustrative** split, invented to show the effect) an 814 mm² die holds 144 identical units of 3 mm² each, 432 mm² in total, and 382 mm² of shared logic that must be perfect. At D<sub>0</sub> = 0.1 per cm², a unit is defect-free with probability e<sup>−0.003</sup> = 0.997, and the shared logic with e<sup>−0.382</sup> = 0.682.

- Need all 144 units: 0.682 × 0.997<sup>144</sup> = 0.682 × 0.649 = **0.443**, the whole-die Poisson figure, as it must be.
- Accept any die with at least 132 good units: that is almost certain, so the yield is about **0.682**.

Harvesting lifts the usable share from 44 % to about 68 %, and never above 68 %, because a defect in the shared logic cannot be switched off. That is why designers keep that share small. The model leaves out dies that work but miss speed or power targets, and clustered defects that hit several units at once.

NVIDIA's Hopper documentation lists 144 SMs in the full GH100 die, 132 in the H100 SXM5 and 114 in the H100 PCIe. It does not say why; this is what harvesting looks like from outside, but some disabled units may be good ones switched off to fill a product tier. Cerebras's Hot Chips 31 slides describe uniform small cores with redundant cores and links, so a defective core is replaced and the mesh restored; its 2025 blog says WSE-3 has about 970,000 physical cores of which 900,000 are active (a vendor statement).

</details>

<details class="more"><summary>More detail: speed binning, and how to read a wafer bin map</summary>

Process variation gives each working die its own maximum frequency, leakage and minimum voltage. **Binning** sorts dies by these into product grades. Sartori and co-authors (ISQED 2010) call speed binning common practice for graded pricing, and note that on multi-core chips the maximum frequency varies between cores on one die. Signoff guarantees a frequency at worst-case corners; binning places each die at the speed it actually reaches, and a datasheet number is a promise about the worst part in its bin.

Reading a bin map:

1. **Legend and counts.** What each bin means (a company convention) and the share in each.
2. **Edge.** A ring of failures at the rim usually comes from process non-uniformity near the wafer edge; Leachman found edge loss the most common pattern in a benchmarking study, worse for large dies.
3. **Clusters and scratches.** A clump or streak points to a particle event or a scratch, unlike the even sprinkle the Poisson model assumes.
4. **Radial or zonal patterns.** A centre-to-edge gradient in speed bins suggests a process gradient, not defects.
5. **Repeating patterns.** The same position failing in every exposure field points to the mask or the optics, because every field is printed from the same mask.
6. **Fail type.** Failures in one particular block or memory point to the design or layout.

</details>

## Common mistakes

- **Treating test as verification.** Verification checks the design once; testing checks every chip made.
- **Reading 99 % coverage as 1 % bad chips.** Escapes depend on yield too: at 44 % yield, 99 % coverage still ships about 8,200 bad chips per million.
- **Forgetting what scan costs.** The multiplexer slows the normal path, and shift paths are hold-time risks.
- **Treating a yield model as a measurement.** Defect density comes from the factory and changes over time.
- **Believing harvesting saves any die.** A defect in logic that cannot be switched off still kills it.

## Check yourself

<details><summary>1. For the circuit y = (a OR b) AND c, which vector catches the internal wire n = a OR b stuck at 1? Explain each step.</summary>

Activate: a good chip must have n = 0, so a = 0 and b = 0. Propagate: the AND gate passes n only if c = 1. With (a, b, c) = (0, 0, 1) a good chip gives y = 0 and the broken one (n forced to 1) gives y = 1. With c = 0, y would be 0 in both and nothing would be caught.
</details>

<details><summary>2. A chip has a million flip-flops but only a few test pins. How can a tester set and read every flip-flop?</summary>

Scan turns the flip-flops into shift registers in test mode. The tester shifts a pattern in one bit per clock through a scan-in pin, clocks once with scan enable at 0 so every flip-flop captures the logic's answer, and shifts the answers out through a scan-out pin. Each flip-flop becomes a point the tester can both set and read.
</details>

<details><summary>3. A 300 mm² die is made at 0.2 defects per cm². What does the Poisson model give for its yield?</summary>

A = 3.0 cm², so A·D<sub>0</sub> = 0.6 and Y = e<sup>−0.6</sup> = 0.549, about 55 %. Almost half the dies have at least one defect.
</details>

<details><summary>4. In the boundary-scan drawing, why can driving all ones miss an open solder joint, and what pattern finds it?</summary>

An open input pin floats, and here it reads 1 (as if pulled up). If the driver also sends 1, the far chip captures the expected value and the break stays hidden. Driving a 0 on that net exposes it, which is why testers use several patterns, such as 1010 and 0101.
</details>

<details><summary>Challenge (uses More detail): 5. The same 300 mm² die at 0.2 per cm²: what does the Murphy model give, and which model would you trust more?</summary>

Murphy: ((1 − e<sup>−0.6</sup>) / 0.6)² = (0.4512 / 0.6)² = 0.565, under 2 points above Poisson. The die is larger than 0.25 cm² but A·D<sub>0</sub> is below 1, so both are reasonable. A negative binomial fitted to cluster data would be best; Murphy is the usual fallback without it.
</details>

<details><summary>Challenge (uses More detail): 6. A block has 2 million scan flip-flops in 200 balanced chains, needs 3,000 patterns and shifts at 50 MHz. How long does the scan test take, and with compression to 4,000 internal chains?</summary>

L = 2,000,000 / 200 = 10,000, so 3,000 × 10,001 ÷ 50 MHz = 0.60 s. With 4,000 chains, L = 500 and 3,000 × 501 ÷ 50 MHz = 0.030 s, 20 times less from the same pins. The limit is how many bits each pattern really needs and how many unknown values the compactor must handle.
</details>

<details><summary>Challenge (uses More detail): 7. Fault coverage is 98 % and die yield is 70 %. Estimate the defect level. Is it acceptable for a data-centre part?</summary>

DL = 1 − 0.70<sup>0.02</sup> = 1 − 0.99289 = 0.0071, about 7,100 bad parts per million. That is far too many for a data centre: you would raise coverage, add at-speed tests, burn-in or a system-level test. The model assumes random defects, so treat the number as a scale.
</details>

<details><summary>Challenge (uses More detail): 8. An 814 mm² die has 382 mm² of logic that cannot be switched off. At 0.1 defects per cm², what is the best yield harvesting can reach?</summary>

The chance the shared logic is defect-free: e<sup>−3.82 × 0.1</sup> = e<sup>−0.382</sup> = 0.682. However many units you can switch off, yield cannot exceed that, so shrinking the logic that must be perfect is what raises it.
</details>

<details><summary>Challenge (uses More detail): 9. A wafer map shows the same die position failing in every exposure field. A colleague blames random particles. Why is that unlikely?</summary>

Random particles do not line up with the exposure grid. A flaw repeated in every field comes from something used for every field: the mask (reticle), or a feature of the layout at that spot printed the same way each time. Inspect the mask, or the layout at that location.
</details>

## Go deeper

**Try it.** Script the four yield models and the dies-per-wafer formula, plot good dies per wafer against area, and halve and double D<sub>0</sub>. Then write y = (a AND b) OR c in Verilog and check that the four vectors catch each fault you force in.

**Read.** *VLSI Test Principles and Architectures* by Wang, Wu and Wen (Morgan Kaufmann, 2006) and *Essentials of Electronic Testing* by Bushnell and Agrawal (Springer, 2000) cover scan, ATPG and BIST. Leachman's notes (Sources) are a short guide to yield.

**Next:** Transistors at scale, then manufacturing, then advanced packaging and chiplets.
