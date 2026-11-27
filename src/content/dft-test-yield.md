---
title: Design for test, yield and binning
summary: Why every chip must be built to be tested, how scan, ATPG, BIST and JTAG work, how defect density turns die area into yield, and how binning and harvesting turn imperfect dies into products.
level: advanced
minutes: 50
prerequisites: [timing-closure-signoff]
reviewed: 2026-11-27
sources:
  - Leachman, Yield modeling and analysis (UC Berkeley IEOR 130 notes, 2014) | https://fog.misty.com/perry/cod/references/yield_models.pdf
  - Ababei, Testing and design for testability (Marquette University COEN 4730, lecture 13) | https://dejazzer.com/coen4730/doc/lecture13_testing.pdf
  - XJTAG, a technical guide to JTAG (IEEE 1149.1 boundary scan) | https://www.xjtag.com/about-jtag/jtag-a-technical-overview/
  - Sartori, Pant, Kumar and Gupta, Variation-aware speed binning of multi-core processors (ISQED 2010) | https://passat.crhc.illinois.edu/isqed_10_cam.pdf
  - NVIDIA, NVIDIA Hopper architecture in depth (technical blog) | https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/
  - Cerebras, Wafer-scale deep learning (Hot Chips 31, 2019) | https://old.hotchips.org/hc31/HC31_1.13_Cerebras.SeanLie.v02.pdf
  - Cerebras, 100x defect tolerance: how Cerebras solved the yield problem (blog, January 2025) | https://www.cerebras.ai/blog/100x-defect-tolerance-how-cerebras-solved-the-yield-problem
  - ASML, TWINSCAN NXE:3600D EUV lithography system (maximum exposure field) | https://www.asml.com/en/products/euv-lithography-systems/twinscan-nxe-3600d
---

## Why this matters

Manufacturing is imperfect. A modern die has billions of transistors and tens of kilometres of wire, and a single particle, void or misprint can break one of them. Nobody can look inside a packaged chip, so the only way to separate good parts from bad ones is to test them electrically, and the only way to make that test affordable and thorough is to design the chip for it. Design for test (DFT) is the part of the chip that is there only so the chip can be checked.

For AI chips the link to economics is direct. An accelerator die is often one of the largest a foundry will print, close to the size limit of the lithography machine, and the chance that a die is defect-free falls steeply with area. Two decisions follow from this and both are made at design time: how much of the die can be disabled and the chip still sold (redundancy and harvesting), and whether to split the design into several smaller dies (the chiplet approach, covered in the chapter on advanced packaging and chiplets). The numbers behind both are computed in this chapter.

DFT is also a power and timing problem. Scan mode switches far more nodes at once than normal operation, and scan paths have no logic between flops, which makes them the classic hold-time trouble spots. You have just seen the signoff methods in the previous chapter, so this is where they are put under test-mode stress.

## What you will be able to do

- Explain the difference between a defect, a fault and an error, and generate a test vector for a stuck-at fault by hand.
- Describe how scan insertion, ATPG, test compression, logic BIST, memory BIST and JTAG boundary scan work and what each costs.
- Estimate scan test time from the number of flip-flops, chains and patterns.
- Compute die yield with the Poisson, Murphy, Seeds and negative-binomial models, and say when each is a reasonable choice.
- Show with numbers why a big die costs more than its area suggests, and what redundancy and harvesting recover.
- Read a wafer bin map and say whether a failure pattern points to random defects, an edge effect or a systematic problem.

## Core ideas

### Testing is not verification

**Verification** asks whether the design, as described, is right. **Testing** asks whether this physical copy of the chip was manufactured correctly. A design can be perfect and still be built wrongly, because the manufacturing process is statistical. Test is applied to every single chip that is shipped. Verification happens once, before tape-out.

Three terms need to be kept apart (definitions as in standard test-engineering teaching, for example the Marquette lecture in the Sources):

- A **defect** is the actual physical imperfection: a short between two wires, an open via, a thin oxide.
- A **fault** is the model of that defect that test tools work with, for example "this net is stuck at 0".
- An **error** is a wrong output produced by a faulty chip when some input exercises the fault.

A test is a set of input patterns with the expected responses. A chip passes when it gives the expected response to every pattern. The art is to make the set small, because tester time costs money, while covering as many faults as possible.

A long-standing rule of thumb in test engineering says that finding a faulty part costs about ten times more at each higher level of assembly: chip, then board, then system, then the field. It is a rule of thumb and not a law, but it explains why chip makers test aggressively before the die is packaged, and especially before it goes into an expensive package with several dies in it.

### Fault models: the stuck-at model and the transition model

The **single stuck-at fault model** assumes that exactly one net in the circuit is permanently tied to 0 or 1, regardless of what drives it. A circuit with n nets has at most 2n such faults (stuck-at-0 and stuck-at-1 on each net). The model sounds crude, but decades of experience show that a test set which detects all stuck-at faults also detects most real defects, and it is simple enough to compute on a billion-gate design. Standard textbooks and lecture notes report this empirical result; it is not a mathematical guarantee.

Many real defects slow a signal down without breaking it permanently, and a stuck-at test, applied slowly, misses them. The **transition fault model** (or "delay fault") assumes a node is slow to rise or slow to fall, and tests it at speed: the tester launches a transition with one clock edge and captures the result one functional clock period later. This catches small resistive defects that only show up at the target frequency. Bridging faults (two nets shorted), path-delay faults (a specific path is too slow) and quiescent-current (IDDQ) tests are further models that vary in cost and use. A signoff team chooses the set according to the quality target and the test budget.

### A fault you can compute by hand

Take the circuit y = (a AND b) OR c, where the internal net n1 = a AND b. The five nets (a, b, c, n1, y) give 10 stuck-at faults. To detect a fault, a vector must do two things: **activate** it (drive the net to the opposite of the stuck value) and **propagate** the difference to an output you can observe.

Try n1 stuck-at-0. Activate: set n1 = 1, which needs a = 1 and b = 1. Propagate: n1 feeds an OR gate with c, and the OR passes n1 only if c = 0. So the vector (a, b, c) = (1, 1, 0) gives y = 1 in a good chip and y = 0 in a chip with the fault. That is one test vector for one fault. This is what an automatic test pattern generation (ATPG) tool does, with algorithms that search for such vectors for every fault in the list at once.

Running all 8 input vectors against all 10 faults (computed by a script) shows these detections:

| Fault | Vectors (a b c) that detect it |
|---|---|
| a s-a-0, b s-a-0, n1 s-a-0 | 110 |
| a s-a-1 | 010 |
| b s-a-1 | 100 |
| c s-a-0 | 001, 011, 101 |
| c s-a-1, n1 s-a-1, y s-a-1 | 000, 010, 100 |
| y s-a-0 | 001, 011, 101, 110, 111 |

Four vectors are enough to detect all ten faults: 001, 010, 100 and 110. Fewer is not possible, because four faults each have a different set of detecting vectors with no overlap: only 110 detects "a s-a-0", only 010 detects "a s-a-1", only 100 detects "b s-a-1", and "c s-a-0" needs one of 001, 011 or 101, none of which is any of the other three. Notice that several faults share a test: the three stuck-at-0 faults on the AND gate's inputs and output are detected by the same vector. Tools exploit this by **fault collapsing**, keeping one representative per group.

**Fault coverage** is the fraction of modelled faults the pattern set detects. A real design has some faults that no vector can detect (redundant logic, or faults that are blocked by constraints), so tools report coverage in a few forms, and a target such as "over 99 %" is typical for stuck-at in the industry, as a target and not a result of a calculation.

### Why coverage matters: defect level

Test is imperfect, so some bad parts get through. A classic model by Williams and Brown (IEEE Transactions on Computers, 1981) links the fraction of shipped parts that are bad, the **defect level** DL, to the process yield Y and the fault coverage T:

**DL = 1 − Y<sup>(1 − T)</sup>**

The model assumes defects follow the Poisson statistics of the next section and that fault coverage represents defect coverage. Take Y = 0.44, a low yield for a very large die. With T = 0.95, DL = 1 − 0.44<sup>0.05</sup> = 4.0 %, which is 40,200 bad parts per million shipped. With T = 0.99 it is 0.82 %, or about 8,200 per million. With T = 0.999 it is about 820 per million. At Y = 0.90 the same coverage values give 5,250, 1,050 and 105 per million. Two lessons: coverage has to be very high to ship a low defect rate, and the lower the yield, the higher the coverage you need. AI chips go into data centres where one faulty part can corrupt a long training run, so customers ask for low defect levels.

### Scan: turning flip-flops into a shift register

Testing a sequential circuit through its normal inputs is hard, because the state inside is hidden. **Scan design** fixes this by replacing each flip-flop with a **scan flip-flop**: a flip-flop with a multiplexer in front of its D input, which chooses between the normal data and a scan-in input, under control of a **scan enable** signal. The scan flip-flops are connected in chains, the scan-in of one to the Q of the previous, so that in test mode the whole chain is a shift register (as drawn in the Marquette lecture).

A test then has three steps. **Shift in** the pattern, one bit per clock, through the chain into all flip-flops. **Capture**: switch scan enable off and pulse the functional clock once, so that the flip-flops load the response of the combinational logic to that state. **Shift out** the captured values, while the next pattern shifts in. This turns every flip-flop into a point where the tester can control and observe, which makes the problem purely combinational, and that is what ATPG tools can solve at scale.

The costs are real. Each scan flip-flop is larger and its input mux adds delay to the functional D path, which you will see in the setup slack. The scan wiring takes routing resources. And the shift paths are flop to flop with nothing in between, so they are hold-critical: the physical-design tools insert hold buffers, and if a chain crosses between two clock domains, a lock-up latch is usually added to prevent hold failure. Scan also adds a test clock and test-mode pins that need constraints in the SDC, as seen in the multi-mode analysis of the signoff chapter.

**Test time** follows from the structure. Each pattern needs about L shift cycles, where L is the length of the longest chain, plus a few capture cycles, and unloading one pattern overlaps loading the next. So:

time ≈ patterns × (L + c) / f<sub>shift</sub>

where c is the number of capture cycles and f<sub>shift</sub> is the shift clock rate. For 10 million flip-flops in 1,000 balanced chains, L = 10,000. With 5,000 patterns (an invented but plausible size), one capture cycle and a 100 MHz shift clock, that is 5,000 × 10,001 / 100 MHz = 0.5 s per die. Ten times as many chains would give a tenth of the time. But chains need tester pins, and there are not thousands of pins to spare.

### Test compression

**Test compression** gets around the pin limit by adding a decompressor between a few tester pins and many short internal chains, and a compactor at the output end that merges the many chain outputs into a few. The tester delivers a small amount of data that the decompressor expands into the full scan load; the compactor summarises the responses. In the example above, expanding the 1,000 chains into 10,000 internal chains of 1,000 flip-flops each gives L = 1,000 and 5,000 × 1,001 / 100 MHz = 0.05 s, with the same pin count. Compression has limits: X values (unknown states, for example from uninitialised memory) can corrupt the compacted signature, so the design must be made X-free or masked, and the compactor can hide some faults ("aliasing"). The achievable ratio depends on how many bits of each pattern actually need to be specified, which is design dependent.

### Built-in self-test

**Built-in self-test (BIST)** puts the pattern generator and the response checker on the chip, so that the chip tests itself and the tester needs only to start it and read a pass or fail flag. The Marquette lecture lists the motivation (tester cost, tester speed lagging the chip, and test data volume) and the drawbacks (extra area and pins, some performance impact, extra design effort).

- **Memory BIST (MBIST).** Embedded SRAMs are too dense and too large for scan to test them. A small state machine runs **march tests** through each memory: sequences of reads and writes in ascending and descending address order that are designed to find stuck cells, coupling between neighbouring cells and address-decoder faults. The standard March C− test performs 10 operations per address, so its time grows linearly with the number of words, n. For AI chips this matters a great deal because on-chip SRAM holds much of the die area.
- **Logic BIST (LBIST).** A pseudo-random pattern generator, built from a linear-feedback shift register, drives the scan chains, and a multiple-input signature register compresses the responses into a single signature compared with the expected one. It needs no external test data, which makes it useful for in-system and power-on self-test (for example in automotive parts). Random patterns reach lower coverage than ATPG patterns, so LBIST usually needs extra test points or top-up patterns.
- **Memory repair.** When MBIST finds a failing row or column, spare rows and columns built into the memory can be switched in to replace it, with the mapping stored in fuses or non-volatile storage. This is built-in repair, and it is the cheapest form of redundancy, which is why it applies to the most defect-prone and most numerous structure on the die.

### Boundary scan and JTAG

The IEEE 1149.1 standard, known as JTAG, defines a test access port with four required pins: TCK (test clock), TMS (test mode select, which steps a state machine), TDI (data in) and TDO (data out), and one optional reset, TRST. A **boundary-scan register** is a chain of cells sitting between the core logic and each I/O pin, so a tester or debugger can set and read pin values without touching the board. The XJTAG technical guide summarises the mandatory instructions: BYPASS (a one-bit register, so other chips in the chain are skipped), EXTEST (drive and read the pins through the boundary register) and SAMPLE/PRELOAD (observe pins while the chip runs normally). IDCODE reads a device identifier.

Boundary scan was designed to test the connections between chips on a board, where solder joints under a BGA package cannot be probed. On the same four pins, chips also carry access to internal test controllers (scan, BIST) and to debug logic, so on a modern SoC the JTAG port is the front door to all the test features in this chapter. That also makes it a security surface, which is why products often lock it after manufacturing.

```figure
id: scan-chain-mechanics
kind: schematic
what: Two views of the same block. Top: a muxed-D scan flip-flop (a 2:1 multiplexer in front of D, selecting D_func when scan_enable = 0 and SI when scan_enable = 1), with the clock. Bottom: four such flip-flops chained, SI of each connected to Q of the previous one, with scan_in on the left and scan_out on the right, and a cloud of combinational logic between the flip-flop outputs and the D_func inputs. A three-row table underneath names the steps: shift in (scan_enable = 1, N clocks), capture (scan_enable = 0, one clock), shift out (scan_enable = 1).
teaches: How the same flip-flops serve as a normal register and as a shift register, and the three phases of one scan test pattern.
```

### The test flow: wafer sort, final test, burn-in

The test flow runs at several points because the cost of testing and the cost of a failure differ at each.

1. **Wafer sort** (also called wafer probe). Before the wafer is cut, a **prober** steps across it and a **probe card** touches the pads or bumps of each die, while automatic test equipment (ATE) applies the test patterns and records a result per die. The output is a **wafer map** with a bin code for every die. The point is to avoid paying for packaging dies that are already known to be bad, and, for multi-die products, to supply **known good dies**.
2. **Packaging**, which uses the map to pick only the dies that passed.
3. **Final test.** The packaged part is tested again, at its pins, because assembly adds its own defects (bad wire bonds or solder joints, cracked dies) and because some tests need the real package and cooling. Parts are often tested at more than one temperature.
4. **Burn-in** (for parts that need it). Parts are run at high temperature and voltage for a period, to make weak devices fail now rather than in a customer's data centre. Failures that happen early in life are called infant mortality. Burn-in costs time and oven capacity, so it is used selectively, and some products are screened with a short, stressed test instead.

Test cost is a real part of the product cost. Tester time is charged by the second. This is why scan compression, parallel testing of several dies at once and BIST (which cuts tester dependence) are worth their silicon area. It also means that a multi-die package makes known-good-die testing at wafer sort much more important, because the failure of any one die after assembly loses the whole package. The packaging chapter picks this up.

### Yield: why area is expensive

**Die yield** Y is the fraction of dies on a wafer that work. Take a first, simple picture: defects land at random on the wafer, with an average density D<sub>0</sub> (defects per unit area), and any one defect inside the die area A kills the die. The expected number of defects in a die is then λ = A × D<sub>0</sub>, and the probability that a die has none comes from the Poisson distribution:

**Y = e<sup>−A·D<sub>0</sub></sup>** (the Poisson model)

Real defects are not uniform: they cluster, so some dies collect several while others collect none, which raises the yield above the Poisson value for large dies. Murphy's model (1964) lets the density itself vary, and for a triangular spread gives **Y = ((1 − e<sup>−A·D<sub>0</sub></sup>) / (A·D<sub>0</sub>))²**. The **Seeds model**, with an exponential density, is **Y = 1 / (1 + A·D<sub>0</sub>)**. The **negative-binomial model**, **Y = (1 + A·D<sub>0</sub> / α)<sup>−α</sup>**, has a cluster parameter α: for α of about 10 or more it approaches the Poisson result, for α = 5 it is close to Murphy's, and for α = 1 it matches Seeds (all from the Leachman notes). Choose by the data you have: Leachman states that Poisson is accurate for small dies (about 0.25 cm² and below, or A·D<sub>0</sub> below 1), while for large dies negative binomial is the most flexible, and if there is no data to fit α, the Murphy model is frequently used.

Take a defect density of D<sub>0</sub> = 0.1 per cm². This value is illustrative. For scale, Cerebras's January 2025 blog quotes a figure of 0.001 defects per mm² (which is the same thing) for TSMC's 5 nm process as reported by a trade publication; real densities are foundry secrets and change as a process matures. Computed with a script:

| Die area | Poisson | Murphy | Negative binomial (α = 5) | Seeds |
|---|---|---|---|---|
| 100 mm² | 0.905 | 0.906 | 0.906 | 0.909 |
| 200 mm² | 0.819 | 0.821 | 0.822 | 0.833 |
| 400 mm² | 0.670 | 0.679 | 0.681 | 0.714 |
| 814 mm² | 0.443 | 0.468 | 0.470 | 0.551 |

For small dies the models agree. For large dies they spread apart, and that spread is exactly the uncertainty a chip planner faces before a new die has been measured. Where Poisson says 44 %, the others say 47 % to 55 %.

The yield is only half of the cost problem. A 300 mm wafer holds fewer large dies. A common approximation for the number of whole dies is DPW = π(d/2)² / A − π·d / √(2A), where d is the wafer diameter and the second term accounts for partial dies lost at the edge (it is an approximation, and it ignores scribe lanes and other layout detail). For d = 300 mm: 100 mm² gives 640 dies per wafer, 200 mm² gives 306, 400 mm² gives 143, 814 mm² gives 63. Multiplying by the Poisson yield gives the good dies per wafer, 579, 251, 96 and 28. Since a wafer costs the same whatever is printed on it, the cost of a good die scales as 1 / (good dies per wafer), so relative to the 100 mm² die the 814 mm² die costs 579 / 28.1 = **20.6 times** as much, though its area is only 8.14 times larger. Silicon cost grows faster than area. This is the basic economic force behind the reticle limit and chiplets.

The reticle limit is the maximum size of a pattern a lithography scanner can expose in one shot. ASML lists a maximum exposure field of 26 mm × 33 mm for its NXE:3600D EUV system, which is 858 mm². NVIDIA states a die size of 814 mm² for the full GH100 die of the H100 (2022), already about 95 % of that limit (814 / 858). No single chip can be larger without stitching exposures. The manufacturing chapter explains the optics behind the number.

```figure
id: yield-vs-area-plot
kind: plot
what: Line chart, die area on the x axis from 0 to 860 mm², and die yield on the y axis from 0 to 1. Four curves for Poisson, Murphy, negative binomial (alpha = 5) and Seeds at D0 = 0.1 per cm2. Markers at 100, 200, 400 and 814 mm2 with the table values. A second panel below shows relative cost per good die (normalised to 1.0 at 100 mm2), rising through 2.3, 6.0 and 20.6 at 200, 400 and 814 mm2 (Poisson, 300 mm wafer, edge-loss approximation).
teaches: Yield falls exponentially with area, dies per wafer fall inversely with area, so cost per good die rises much faster than area, and the models agree for small dies but diverge for large ones.
```

### Redundancy and harvesting

If part of the die can be switched off or replaced, a defect there no longer kills the whole die. Two things are used:

- **Redundancy** is spare hardware included on purpose, such as spare memory rows and columns, or spare cores. The Cerebras Hot Chips 31 slides describe the first wafer-scale engine this way: uniform small cores that allow redundancy "at very low cost", with redundant cores and redundant fabric links so that a defective core is replaced and the 2D mesh is restored. In its 2025 blog, Cerebras describes its latest part, WSE-3, as having about 970,000 physical cores of which 900,000 are active (a vendor statement).
- **Harvesting** is the practice of selling a die with some units disabled as a lower SKU. NVIDIA's documentation of the Hopper architecture lists 144 SMs (streaming multiprocessors, the compute building blocks) in the full GH100 die, and 132 in the SXM5 version of the H100 and 114 in the PCIe version. The document does not explain the gap, but this is the visible form of the practice: the full die is the design, the shipping SKUs enable fewer units.

A small model shows how much this can matter. Suppose (an invented split, to show the effect) an 814 mm² die contains 144 identical units of 3 mm² each, a total of 432 mm², and the other 382 mm² is logic that must be perfect. Use D<sub>0</sub> = 0.001 per mm² (0.1 per cm²). The chance a 3 mm² unit is defect-free is e<sup>−0.003</sup> = 0.997, and for the whole uncore region it is e<sup>−0.382</sup> = 0.682.

- Need all 144 units: 0.682 × 0.997<sup>144</sup> = 0.682 × 0.649 = **0.443**, the same as the whole-die Poisson figure, as it must be.
- Accept any die with at least 132 good units: the probability of 132 or more good units out of 144 is almost 1, so the yield is about **0.682**.

Harvesting lifts the usable fraction from 44 % to about 68 % in this model, and no more than 68 %, since a defect in the uncore cannot be harvested. The result is limited by the part of the die you cannot switch off, which is why designers try to make that share small and uniform, and why caches, memory controllers, and fabric are where the remaining yield loss concentrates. Real yield is also lowered by parametric failures (a die that works but misses frequency or power targets) and by clustered defects that take out several units together, neither of which are in this model.

### Binning

After sort and final test, working dies are not identical. Variation in the process means each die has a different maximum frequency, leakage current and minimum working voltage. **Binning** sorts the dies by measured characteristics into product grades. The ISQED 2010 paper by Sartori and co-authors defines speed binning as test procedures to determine the maximum operating frequency of a processor, and notes that it is common practice to speed-bin processors for graded pricing. The consequence is that a processor can be designed around typical conditions and not worst-case ones: parts that cannot reach the top frequency are sold as slower grades and not thrown away. The same paper points out that for multi-core chips the maximum frequency varies between cores on the same die, which makes the metric less obvious than for single-core parts.

Bins can be set by frequency, by power (leakage), by the minimum voltage at which the die works, and by the number of working units. A leakier die that meets frequency may be unsuitable for a power-limited product. For an AI accelerator, the SKU ladder is typically a function of enabled compute units, clock and power limit. Note the link back to the signoff chapter: signoff sets the **guaranteed** frequency at worst-case corners, and binning places each die at the speed it actually achieves, so most parts run faster than the signoff number. The data-centre product you buy specifies a bin, and the datasheet number is a promise about the worst part in that bin.

## How to read a wafer bin map

A **wafer map** draws the wafer as a circle with a notch or flat that fixes its orientation, divided into the rectangular grid of dies. Each die is coloured or labelled by its test result (its bin). Bin numbering is a company convention, so the legend defines which bin is which. Read it in this order.

1. **Legend and counts.** What does each bin mean (pass at speed A, pass at speed B, fail scan, fail memory, fail parametric, not tested)? What fraction is in each? The headline yield is the passing bins divided by the dies tested.
2. **Edge.** A ring of failures at the rim usually comes from process non-uniformity near the wafer edge, not from defects. Leachman describes edge loss as the most common systematic pattern in a benchmarking study, and notes it affects large dies more than small ones.
3. **Clusters and scratches.** A clump of failures or a streak across the wafer points to a particle event, a scratch or a localised process problem, as opposed to a random sprinkle of isolated failures that fits the Poisson picture.
4. **Radial or zonal patterns.** A centre-to-edge gradient of speed bins suggests a process gradient across the wafer, not defects.
5. **Repeating patterns.** If the same position in every exposure field fails across the wafer, the cause is repeated for each field: a mask defect, or a lens or reticle problem, because every field is printed from the same mask.
6. **Fail type.** Check which test failed. Failures on a specific memory instance or a specific block are design or layout signals, not random defects.

```figure
id: wafer-bin-map
kind: diagram
what: A 300 mm wafer drawn as a circle with a notch at the bottom, filled with a grid of about 60 rectangular dies (each of the order of 800 mm2). Colour code: green = bin 1 (full speed, all 144 units), yellow = bin 2 (132 units), orange = bin 3 (lower frequency), red = fail. About 40 percent green, 25 percent yellow, a ring of red and orange at the rim, one red cluster of 3 dies near the lower left, and a legend with counts. Inset: a close-up showing a single die flagged with the failing block name.
teaches: How to read a bin map: legend first, then rim effects, clusters, gradients and repeating patterns, and how each pattern maps to a different cause.
```

## Worked example: yield and cost of one big die against four small ones

Here are the calculations a planner would do early on, with all the inputs flagged as assumptions: D<sub>0</sub> = 0.1 per cm², Poisson yield, 300 mm wafers, and a known-good-die test that is perfect.

**Option A: one die of 814 mm².** Dies per wafer: π × 150² / 814 − π × 300 / √(2 × 814) = 86.8 − 23.4 = 63.5. Yield: e<sup>−8.14 × 0.1</sup> = 0.443. Good dies per wafer: 28.1. The wafer area spent per good die is 814 / 0.443 = 1,837 mm².

**Option B: four dies of 203.5 mm²**, joined in a package. Yield of each: e<sup>−2.035 × 0.1</sup> = 0.816. The wafer area spent per good set of four, assuming perfect testing so that only good dies are assembled: 4 × 203.5 / 0.816 = 998 mm². That is about 54 % of option A.

The ratio ignores some effects and so overstates the gain. More small dies fit on a wafer, which helps B further, because there is less edge loss. Against that, B pays for the packaging that joins the four dies, the die-to-die interface area on each die, the extra test steps, and the bandwidth and latency between chiplets. The calculation shows only that yield provides a strong reason to split large designs, and the next chapters show what it costs to do so.

With harvesting, option A improves too, as the previous section showed, so the comparison depends on how much of the big die can be disabled. That is why real designs pair the two: large regular arrays that can be harvested, and chiplets for the parts that cannot.

## Common mistakes

- **Treating a yield model as a measurement.** Poisson, Murphy, Seeds and negative binomial are models with different assumptions about how defects cluster, and the defect density comes from the fab, not from the model. For large dies, the choice of model is itself a source of uncertainty.
- **Quoting a defect density without a source, a process and a date.** It changes with process maturity and differs between layers. A number from a blog about one process in one year is not a general constant.
- **Assuming 99 % coverage means 1 % bad parts.** Fault coverage and defect level are different things, and at modest yield even high coverage leaves thousands of bad parts per million (the Williams-Brown arithmetic above).
- **Forgetting that scan adds delay and hold risk.** The scan mux sits in the functional data path, and shift paths have no logic between the flops. Both show up in signoff.
- **Believing a harvested part is a defective part.** A harvested SKU passes its own specification. The units disabled in it, or some of them, may be perfectly good ones switched off to fill a product tier. Do not infer from SM counts which reason applied.
- **Believing harvesting can fix any defect.** It only helps for defects in units you can disable. A defect in the shared logic still kills the die.
- **Reading a wafer map as only pass and fail.** The spatial pattern is the diagnosis. The same yield from random defects, an edge ring and a repeating-field pattern calls for three different fixes.
- **Treating JTAG as only a debug port.** It is also the standard way to reach scan, BIST and boundary-scan, and it is a security surface.

## Check yourself

<details><summary>1. A die of 300 mm² is made at a defect density of 0.2 per cm². What yield do the Poisson and Murphy models give, and which one would you trust more for a die of this size?</summary>

Area is 3.0 cm², so A·D<sub>0</sub> = 0.6. Poisson: e<sup>−0.6</sup> = 0.549. Murphy: ((1 − e<sup>−0.6</sup>) / 0.6)<sup>2</sup> = (0.4512 / 0.6)<sup>2</sup> = 0.565. They differ by under 2 points. Leachman says Poisson is accurate for dies of about 0.25 cm² and below, or A·D<sub>0</sub> below 1. This die is larger than 0.25 cm², though A·D<sub>0</sub> is below 1, so both are reasonable; a fitted negative-binomial model would be best if defect-cluster data were available, and Murphy is the usual fallback when it is not.
</details>

<details><summary>2. For the circuit y = (a OR b) AND c, give a test vector that detects the internal net n = a OR b stuck-at-1, and explain each step.</summary>

To activate the fault, n must be 0 in the good circuit, so a = 0 and b = 0. To propagate, the AND gate passes n only if c = 1. With (a, b, c) = (0, 0, 1) the good circuit gives y = 0 and the faulty circuit (n forced to 1) gives y = 1, so the fault is observable at y. If c were 0, y would be 0 in both cases and nothing would be detected.
</details>

<details><summary>3. A block has 2 million scan flip-flops in 200 balanced chains, needs 3,000 patterns and shifts at 50 MHz. How long does the scan test take, and what happens if a decompressor lets you drive 4,000 internal chains from the same pins?</summary>

L = 2,000,000 / 200 = 10,000. Cycles ≈ 3,000 × (10,000 + 1) = 30.0 million, and at 50 MHz that is 0.60 s. With 4,000 chains, L = 500, and 3,000 × 501 / 50 MHz = 0.030 s, which is 20 times less, from the same pins. The limit is how many bits each pattern really needs to specify and how many X values the compactor must handle.
</details>

<details><summary>4. Fault coverage is 98 % and the process yield is 70 %. Use the Williams-Brown model to estimate the defect level. Is that acceptable for a data-centre part?</summary>

DL = 1 − 0.70<sup>(1 − 0.98)</sup> = 1 − 0.70<sup>0.02</sup> = 1 − 0.99289 = 0.0071, about 7,100 bad parts per million shipped. That is far above what data-centre buyers usually accept, so you would need higher coverage (each tenth of a percent matters), extra tests such as at-speed and cell-aware patterns, burn-in, or a system-level test. The model assumes Poisson defects and that fault coverage represents defect coverage, so treat the number as an estimate of scale.
</details>

<details><summary>5. A wafer map shows the same die position failing in every exposure field across the whole wafer, while the rest of each field passes. A colleague suspects random particles. Why is that unlikely, and what is more likely?</summary>

Random particles fall independently of the exposure grid, so they would not line up with one position inside every field. A repeating pattern means something is repeated for each field: the same reticle (mask) was used for every exposure, so a mask defect, or a systematic problem at that location of the pattern, prints the same flaw in every field. The follow-up is to inspect the mask or look at the layout feature at that location.
</details>

<details><summary>6. An 814 mm² die has 382 mm² of logic that cannot be disabled. At 0.1 defects per cm², what is the best possible yield from harvesting, however many units you are willing to switch off?</summary>

The yield cannot exceed the chance that the non-harvestable area is defect-free: e<sup>−(382 / 100) × 0.1</sup> = e<sup>−0.382</sup> = 0.682. Even if every other unit could be switched off, that is the limit, so shrinking the share of the die that cannot be disabled is what raises it.
</details>

## Go deeper

**Try it.** Write a ten-line script that implements Poisson, Murphy, Seeds and negative-binomial yield and the dies-per-wafer approximation, and plot good dies per wafer against area for a defect density you choose. Then vary D<sub>0</sub> by a factor of 2 either way, and see how fast the large-die end changes. Then take the four-vector example above, write the circuit in Verilog, and check in simulation that each of the four vectors really distinguishes the good circuit from a copy with the fault forced in.

**Read.** *VLSI Test Principles and Architectures: Design for Testability* by Laung-Terng Wang, Cheng-Wen Wu and Xiaoqing Wen (Morgan Kaufmann, 2006) is a standard graduate textbook on scan, ATPG and BIST. *Essentials of Electronic Testing for Digital, Memory and Mixed-Signal VLSI Circuits* by Michael Bushnell and Vishwani Agrawal (Springer, 2000) is another standard reference. For yield, B. T. Murphy's "Cost-size optima of monolithic integrated circuits" (Proceedings of the IEEE, 1964) is the origin of the Murphy model, and T. W. Williams and N. C. Brown's "Defect level as a function of fault coverage" (IEEE Transactions on Computers, 1981) is the origin of the defect-level formula. Leachman's notes in the Sources are a short, readable treatment.

**Where this goes next.** The next chapter, Transistors at scale, explains the devices whose variation drives binning. After that, the chapter on manufacturing explains the reticle limit and where defects come from, and the chapter on advanced packaging and chiplets takes up the splitting of large dies and the known-good-die problem.
