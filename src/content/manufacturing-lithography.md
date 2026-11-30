---
title: 'Manufacturing: wafers, lithography and process steps'
summary: How a chip is built layer by layer on a silicon wafer, how lithography prints each layer and what limits it (the Rayleigh criterion, EUV, multi-patterning, OPC), how copper wiring is made, and why one exposure caps the size of a die.
level: advanced
minutes: 20
format: lessons
prerequisites: [transistor-scaling-devices]
needs:
  - tape-out and masks | big-picture
  - doping silicon to make n and p regions | diodes-leds
  - metal layers and vias above the transistors | physical-design-reading-layouts
  - die size and yield | dft-test-yield
  - FinFET and nanosheet transistors | transistor-scaling-devices
reviewed: 2026-11-30
sources:
  - Chenming Hu, Modern Semiconductor Devices for Integrated Circuits, chapter 3, Device fabrication technology | https://www.chu.berkeley.edu/wp-content/uploads/2020/01/Chenming-Hu_ch3.pdf
  - Chris A. Mack, Lithography, resolution and immersion (lecture 48, CHE 323/384, University of Texas at Austin) | https://www.lithoguru.com/scientist/CHE323/Lecture48.pdf
  - ASML, The Rayleigh criterion for resolution | https://www.asml.com/en/technology/lithography-principles/rayleigh-criterion
  - ASML, Pushing k1 further (illumination and optical proximity correction) | https://www.asml.com/en/technology/lithography-principles/pushing-k1-further
  - ASML, Light and lasers (KrF, ArF and EUV sources) | https://www.asml.com/en/technology/lithography-principles/light-and-lasers
  - ASML, TWINSCAN NXE:3600D EUV lithography system | https://www.asml.com/en/products/euv-lithography-systems/twinscan-nxe-3600d
  - ASML, TWINSCAN NXT:2050i DUV lithography system | https://www.asml.com/en/products/duv-lithography-systems/twinscan-nxt2050i
  - ASML, TWINSCAN EXE:5000 High-NA EUV lithography system | https://www.asml.com/en/products/euv-lithography-systems/twinscan-exe-5000
  - ZEISS SMT, EUV lithography, the light behind the digital age | https://www.zeiss.com/semiconductor-manufacturing-technology/inspiring-technology/euv-lithography.html
  - Heil et al. (ZEISS and ASML), Anamorphic high-NA optics enabling EUV lithography with sub 8 nm resolution (EUVL Symposium, 2015) | https://euvlsymposium.lbl.gov/pdf/2015/Oral_Wednesday/Session9_EUV%20Lithography%20Extendibility/S9.2_Heil.pdf
  - ASML, How immersion lithography saved Moore's law | https://asml.com/en/en/news/stories/2023/how-immersion-lithography-saved-moores-law
  - Rapidus, Semiconductor front-end processing, an overview of the manufacturing steps | https://www.rapidus.inc/en/tech/te0009/
  - SIA and BCG, Strengthening the global semiconductor supply chain in an uncertain era (April 2021; step counts, cycle time, fab cost) | https://www.semiconductors.org/wp-content/uploads/2021/05/BCG-x-SIA-Strengthening-the-Global-Semiconductor-Value-Chain-April-2021_1.pdf
  - Patel, The dark side of the semiconductor design renaissance (SemiAnalysis, 24 July 2022; mask set cost estimates) | https://newsletter.semianalysis.com/p/the-dark-side-of-the-semiconductor
  - Optical proximity correction | https://en.wikipedia.org/wiki/Optical_proximity_correction
  - Multiple patterning | https://en.wikipedia.org/wiki/Multiple_patterning
  - Wafer (electronics) | https://en.wikipedia.org/wiki/Wafer_(electronics)
  - Siemens process (polysilicon) | https://en.wikipedia.org/wiki/Siemens_process
  - IEEE IRDS, 2022 Executive Summary (lithography share of equipment cost, inspection needs) | https://irds.ieee.org/images/files/pdf/2022/2022IRDS_ES.pdf
  - Cerebras, Wafer-scale deep learning (Hot Chips 31, 2019) | https://old.hotchips.org/hc31/HC31_1.13_Cerebras.SeanLie.v02.pdf
  - NVIDIA, NVIDIA Hopper architecture in depth (technical blog) | https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/
---

## Why this matters

After tape-out your design becomes a stack of masks, one per layer, printed onto silicon with light. How fine light can print sets your design rules, how many masks a layer needs sets the cost, and the size of one exposure caps how big an AI chip's die can be.

## What you will be able to do

- Walk one layer round the fab loop, and tell the front end of line from the back end.
- Compute the finest pattern a scanner prints with CD = k₁ × λ / NA.
- Explain why dense layers need several masks, corrected masks, and a die under 858 mm².

## Every layer goes round the same loop

A **fab** (chip factory) builds chips on a **wafer**, a thin disc of pure silicon, one layer at a time. Each layer goes round one loop: **deposit** a film, **pattern** it with light, **etch** away the rest, **implant** dopant atoms, **polish** flat.

```figure
id: fab-process-loop
kind: interactive
what: A ring of five stations (deposit, pattern, etch, implant, polish) beside a cross-section of the wafer. The station that does the next step glows; clicking it advances one step, and clicking the wrong one says which station is next. Nine steps build one layer, deposit a film, coat with photoresist, expose through a mask, develop, etch, strip the resist, implant dopants beside the line, deposit an insulator and polish it flat, with a counter of steps and masks used and a note that a whole chip takes 400 to 1,400 steps and about 12 weeks.
teaches: One layer is one trip round a short loop of operations and one mask, and a chip is that loop repeated hundreds of times.
```

<details class="more"><summary>More detail: every kind of step, and how long a wafer takes</summary>

Hu's textbook chapter and the Rapidus overview (in the sources) list the operations. About a third of all steps, by the Rapidus count, are cleaning.

| Step | What it does | Examples |
|---|---|---|
| **Cleaning** | Removes particles and contaminants with ultra-pure chemicals and water | Before almost every other step |
| **Oxidation** | Grows silicon dioxide in a furnace, 900 to 1,100 °C | Isolation, gate oxide in older processes |
| **Deposition** | Adds a thin film: CVD (chemical vapour deposition) by reaction in a gas, ALD (atomic layer deposition) one atomic layer at a time, PVD (physical vapour deposition, sputtering) by knocking atoms off a target | Insulators, metals, high-k gate films |
| **Lithography** | Transfers a pattern into a light-sensitive layer, the photoresist | Every patterned layer |
| **Etch** | Removes material where the resist does not protect it; dry (plasma) etching cuts straight down, wet etching mostly does not | Fins, gates, contact and via holes |
| **Ion implantation** | Fires dopant ions into the silicon in a controlled dose and depth | Wells, source and drain |
| **Anneal** | Heats the wafer to repair crystal damage and activate the dopants | After implantation |
| **CMP** | Chemical-mechanical polishing: a rotating pad and a slurry make the surface flat | Before the next lithography layer |

Hu makes two points about why the steps are there. Implantation damages the crystal and leaves the dopants electrically inactive, so an anneal always follows; furnace anneals of about 30 minutes at 900 °C spread the dopants too far for shallow junctions, so a rapid anneal of about 20 s at 1,050 °C replaced them. And CMP exists because lithography has a small depth of focus: the surface must be flat for the next layer to be sharp.

**How long it takes.** The SIA and BCG report (2021) gives 400 to 1,400 steps "depending on the specific product", and an average **cycle time** (time for a wafer to go through the fab) of "about 12 weeks", up to "14-20 weeks" for advanced processes. A yield problem found when the finished wafer is tested was therefore created weeks or months earlier.

**Keeping it under control.** A fab cannot test a transistor until the end, so it measures constantly in between. **Metrology** tools measure printed widths, film thickness and **overlay** (how well one layer lines up with the one below); inspection tools scan for particles and pattern errors. If a measurement drifts out of its band, the lot is held and the tool adjusted (statistical process control). The IRDS 2022 summary lists catching killer defects at high capture rates and low cost as an inspection need. Fabs are **cleanrooms**: the SIA and BCG report says urban air holds 35,000,000 particles of 0.5 µm or larger per cubic metre, while a chip cleanroom permits none of that size.

</details>

## Copper wires: fill a groove, polish the top

The loop first builds the transistors, the **front end of line (FEOL)**, then the metal wiring above them, the **back end of line (BEOL)**. Copper is hard to etch, so each wire is a groove etched in an insulator, filled with copper and polished flat: the **damascene** process.

```figure
id: damascene-sequence
kind: interactive
what: A cross-section of one copper wire level built in four steps, each driven by dragging a handle on the drawing. Step 1, drag the insulating (dielectric) surface up to deposit it, then resist is patterned on top. Step 2, drag the trench floor down to etch the groove. Step 3, drag the copper surface up to electroplate copper over a thin barrier liner until it overfills the trench and covers the surface. Step 4, drag the polishing pad down to remove the excess copper by CMP, leaving copper only in the trench with a thin cap on top. Step controls move between the four steps.
teaches: How a copper wire is formed by filling a groove and polishing, and why this order of steps (etch the insulator, fill, polish) replaced etching metal.
```

<details class="more"><summary>More detail: why copper, why a liner, and why wiring is expensive</summary>

Aluminium wiring was patterned by etching the metal. Copper has 40 % lower resistance than aluminium and much better resistance to electromigration (metal atoms slowly pushed along by the current), but dry etching it is difficult, so it is built by damascene (Hu, Fig. 3–23):

1. Deposit an insulator (a **low-k dielectric**, with a lower dielectric constant than SiO₂, to cut wire capacitance and crosstalk).
2. Pattern and etch a trench. In **dual damascene** a via hole below it is etched too, so one fill makes a wire and its via.
3. Deposit a thin barrier liner (Hu gives TiN as an example), needed because copper diffuses quickly through insulators, then fill with copper by electroplating.
4. Polish away the excess copper with CMP, leaving metal only in the trench.

Hu notes that "making the interconnects consumes a large part of the IC fabrication budget", because every metal layer repeats the loop. The bottom metal layers are thin and dense and use the tightest, most expensive patterning; the top layers are thick, carry power, and use relaxed pitches.

</details>

## Light sets the smallest feature

In **lithography** a **scanner** shines light through a **mask** (or reticle) onto light-sensitive **photoresist**. The smallest printable feature is CD = k₁ × λ / NA: λ is the wavelength, NA (**numerical aperture**) how wide a cone of light the lens collects, and k₁ never below 0.25. Today's scanners use 193 nm **DUV** (deep ultraviolet) light through water at NA 1.35, or 13.5 nm **EUV** (extreme ultraviolet) at NA 0.33, or 0.55 for High-NA EUV.

```figure
id: rayleigh-interactive
kind: interactive
what: Two panels. The optics panel has three drag handles on the drawing, the light source (13.5, 193 or 248 nm), the edge of the lens (its width sets NA, with water shown once NA passes the dry limit) and a k1 marker from the 0.25 floor to 0.5, plus a depth-of-focus band on the wafer that shrinks as NA grows. The wafer panel shows the finest pitch one exposure prints, a row of target lines whose pitch is dragged and which are coloured by the exposure that prints them, and bars comparing half-pitch and depth of focus for ArF dry (NA 0.93), ArF immersion (1.35), EUV (0.33) and High-NA EUV (0.55) at k1 = 0.25; clicking a bar row loads that system.
teaches: How wavelength, NA and k1 trade resolution against depth of focus, and why splitting the pattern or a shorter wavelength is the only way past the k1 = 0.25 limit.
```

<details class="more"><summary>More detail: the numbers for today's scanners, immersion and EUV</summary>

The formula is the **Rayleigh criterion**. Mack writes it R = k₁ × λ / NA with R the half-pitch (half the centre-to-centre spacing of a dense line pattern); ASML writes CD for the same quantity. NA = n × sin θ, with n the refractive index between lens and wafer. k₁ bundles the resist, the illumination shape and mask tricks. Mack and ASML both give 0.25 as the physical limit for one exposure. The depth of focus scales as λ / NA² in the simple form Mack gives, which overestimates it at high NA, so use it to compare rows only.

| System | λ | NA | Half-pitch at k₁ = 0.25 | Pitch | λ / NA² |
|---|---|---|---|---|---|
| ArF dry (largest practical lens, sin θ ≈ 0.93, Mack) | 193 nm | 0.93 | 51.9 nm | 103.8 nm | 223 nm |
| ArF immersion | 193 nm | 1.35 | 35.7 nm | 71.5 nm | 106 nm |
| EUV | 13.5 nm | 0.33 | 10.2 nm | 20.5 nm | 124 nm |
| High-NA EUV | 13.5 nm | 0.55 | 6.1 nm | 12.3 nm | 45 nm |

**Checked against the makers.** ASML's NXT:2050i immersion scanner (NA 1.35, 193 nm) gives "production resolutions down to 40 nm (C-quad) and 38 nm (dipole)": k₁ = 38 × 1.35 / 193 = 0.27. The NXE:3600D EUV scanner lists 13 nm at NA 0.33: k₁ = 13 × 0.33 / 13.5 = 0.32. The High-NA EXE:5000 "will provide 8 nm resolution": k₁ = 8 × 0.55 / 13.5 = 0.33. Production runs above the 0.25 floor because it needs margin.

**Immersion.** In air NA cannot pass 1. Filling the gap between lens and wafer with ultra-pure water (refractive index 1.436 at 193 nm, Mack; Hu gives 1.43) lets NA reach 1.35. ASML says the 157 nm alternative stalled on lens-material problems and that immersion entered volume production in 2006. It still prints many layers of the most advanced chips.

**DUV light** (deep ultraviolet) comes from excimer lasers: krypton fluoride at 248 nm, argon fluoride (ArF) at 193 nm (ASML, Light and lasers).

**EUV** (extreme ultraviolet) uses 13.5 nm light, "more than 14 times shorter" than DUV (ASML).

- **The light is made from tin.** Tin droplets about 25 µm across are hit first by a weak laser pulse that flattens them, then by a strong one that turns them into a plasma that emits 13.5 nm light (ASML). ZEISS gives 60,000 droplets per second. Older textbooks, such as the 2009 edition of Hu's chapter, mention a xenon source; production sources use tin.
- **Mirrors and vacuum.** Air and glass absorb 13.5 nm light, so ZEISS's optics are "based entirely on highly reflective mirrors operating in a vacuum environment", and the mask is a mirror too, not a transparent plate.
- **Mirrors lose light.** Each multilayer mirror (alternating molybdenum and silicon) reflects "up to 70 percent" (ZEISS). Six mirrors at 70 % pass 0.7⁶ = 12 %; ten pass 0.7¹⁰ = 2.8 %. That is why the source must be so powerful.
- **Few photons.** One 13.5 nm photon carries 1,239.8 eV·nm / 13.5 nm = 91.8 eV, 14.3 times a 193 nm photon (6.4 eV). At 30 mJ/cm² (the dose ASML quotes for the NXE:3600D's throughput), that is 3 × 10⁻¹⁶ J/nm² ÷ 1.47 × 10⁻¹⁷ J = about 20 photons per nm², so a 10 nm × 10 nm square gets about 2,000, and their random arrival varies by about 1 / √2,000 = 2.2 %. At 193 nm the same dose gives about 29,000 photons and 0.6 %. These random effects, called **stochastics**, show up as rough edges and occasional missing or bridged features. The counts are for incident photons; fewer are absorbed, so real noise is higher.

</details>

## Too dense for one mask? Split it

When lines sit closer than one exposure can print (76 nm apart on ASML's best immersion scanner), alternate lines go on two masks, printed one after the other. Each mask sees twice the spacing. Tighter still needs a third mask, or EUV.

```figure
id: multi-patterning-split
kind: interactive
what: A row of lines across a 320 nm window at a pitch dragged with an orange handle (24 to 120 nm), with a 76 nm ruler for the finest pitch of one immersion exposure. Each line is coloured by its mask, A, B or C, and clicking a line moves it to the next mask; red arcs join lines on the same mask that are closer than 76 nm. Below, each mask is drawn on its own with its tightest pitch and whether it prints in one exposure. Read-outs give the pitch, the fewest masks needed, the masks in use and the number of conflicts.
teaches: Splitting a dense pattern over two masks doubles each mask's pitch; when three neighbouring lines are all too close, two masks cannot work and a third mask or a shorter wavelength is needed.
```

<details class="more"><summary>More detail: LELE, spacers, and what splitting costs</summary>

**LELE** (litho-etch-litho-etch) is the split in the drawing: adjacent features go on different masks, each exposed and etched in turn. **SADP** (self-aligned double patterning) prints one line pattern (the **mandrel**), deposits a film on its sidewalls (the **spacers**), removes the mandrel and uses the spacers as the pattern: two spacers per line, so half the pitch. Doing it twice, **SAQP**, quarters the pitch. Hu describes another split: vertical lines on one mask and horizontal lines on another.

**Worked example: a 40 nm pitch.** At the k₁ = 0.25 floor, one immersion exposure reaches a 71.5 nm pitch; ASML's stated 38 nm half-pitch makes it 76 nm in production. 76 / 40 = 1.9, so two masks, each at 80 nm: just enough. At 36 nm, two masks give 72 nm, under 76, so three are needed. EUV at NA 0.33 prints 40 nm in one exposure, at k₁ = 20 × 0.33 / 13.5 = 0.49, a comfortable value.

**The cost.** Every extra pass adds coating, exposure, etch and often a mask, and errors in overlay between the passes show up as uneven line spacing. One EUV exposure is one pass, but on a more expensive tool, with the stochastic limits above. Which wins depends on the layer and the process; a fab's process-integration team decides, not a formula.

</details>

## The mask is not the picture you want

Light blurs the image, so corners round off and line ends pull back. **Optical proximity correction (OPC)** software pre-distorts the mask, adding a **hammerhead** at a line end and a **serif** at a corner, so the print lands closer to the drawing.

```figure
id: opc-line-end
kind: interactive
what: An L-shaped wire 40 nm wide. A dashed outline shows the drawn shape, grey shows the mask, orange the corrections, and blue what prints, computed as the mask blurred and cut at the level that prints a long line at 40 nm. One orange handle at the line end drags out a hammerhead (longer and wider), another at the outer corner drags out a serif. Read-outs give how far the printed line end and the outer corner fall short of the drawing (about 10 nm and 14 nm with no correction) and how far the print spills outside the drawn edges; buttons reset to no correction or load a correction that puts the line end on target and more than halves the corner loss.
teaches: A plain copy of the layout prints with short line ends and rounded corners; OPC corrects them by changing the mask, so the mask no longer looks like the layout, and corners can be improved but not made perfectly square.
```

<details class="more"><summary>More detail: what else changes the mask</summary>

Hu's example: two lines that print fine alone may bridge when close together, so the lines are drawn slightly thinner on the mask; fine-tuning a large layout this way, pattern by pattern, needs "much computational resource". The Wikipedia article on OPC lists line-end shortening and width differences between dense and sparse regions as the most visible effects, and **sub-resolution assist features** (extra thin lines near a feature that help it print without printing themselves). Corner rounding is the hardest to fix fully. Other ways of lowering k₁ change the mask or the light: **phase-shift masks** (Hu), and **off-axis illumination** and shaped light sources (ASML, Pushing k1 further). ASML calls this computation **computational lithography**, often tuned together with the scanner's illumination. The foundry runs OPC on your layout after tape-out.

</details>

## One exposure has a size limit

A scanner prints one **field** at a time, at most 26 mm × 33 mm (858 mm²), from a mask four times larger. A die must fit in one field, and the biggest AI chips nearly fill it. High-NA EUV halves the field.

```figure
id: reticle-field-limit
kind: interactive
what: Left, to one scale, a 152 mm mask plate with a 104 mm × 132 mm pattern, reduced 4× to a 26 mm × 33 mm field tiled over a 300 mm wafer. Right, one field enlarged with a die whose orange corner is dragged to resize it, and read-outs of its area, its share of the 858 mm² field and the exposures it needs on 0.33 NA EUV and on High-NA EUV. A toggle switches to the 26 mm × 16.5 mm (429 mm²) High-NA field, and a button loads the 814 mm² GH100 die.
teaches: Where the reticle limit comes from, how big the largest die can be in one exposure, and why High-NA halves the field.
```

<details class="more"><summary>More detail: wafers, masks, and what they cost</summary>

**From sand to wafer.** Silicon about 98 % pure is made from quartz. The Siemens process turns it into trichlorosilane, distils it and deposits it back as polysilicon with impurities below one part per billion. In the **Czochralski process** a seed crystal is pulled slowly from molten silicon to grow a single-crystal ingot, which is sliced and polished into wafers. Wafers grew from 1 inch (1960) to **300 mm** (1999), 775 µm thick; a 450 mm size was proposed but its consortium wound down in 2017 (Wikipedia). A 300 mm wafer has π × 150² = 70,686 mm², about 82 full fields.

**The mask.** The scanner reduces 4×, so a 26 × 33 mm field is 104 × 132 mm on the mask, which fits a standard 152 mm plate. ASML lists the 26 mm × 33 mm field for both the NXT:2050i and the NXE:3600D. High-NA EUV uses **anamorphic** optics, 4× in one direction and 8× in the other, keeping the mask size; ASML: "the anamorphic mirrors require an exposure field half the size of that in NXE systems", 26 × 16.5 = 429 mm². NVIDIA's full GH100 die is 814 mm², 95 % of a field and 1.9 times a High-NA field. A larger die needs exposures **stitched** together, which is not routine (Cerebras's wafer-scale chip adds wiring across the gaps between fields, done "in partnership with TSMC"). This limit is one reason large accelerators split into chiplets, the subject of the next chapter.

**A mask defect repeats.** A particle on a wafer ruins the dies it touches; a defect on the mask prints in every field of every wafer. Masks are inspected and covered by a **pellicle**, a thin membrane that holds falling particles out of focus.

**Cost.** A design needs one mask per patterned layer, more with multi-patterning. Hu's 2009 text says a typical flow used lithography "over 20 times"; leading-edge flows use far more. SemiAnalysis (July 2022, an analyst estimate) puts a mask set "beyond $1M" at 28 nm, "beyond $10M" at 7 nm, and says sets "will begin to push into the $40M range" past 3 nm. The SIA and BCG report (2021) gives "roughly $5 billion" to "$20 billion" to build a fab, and the IRDS 2022 summary says lithography tools take "close to 40%" of a leading-edge line's equipment cost. A **foundry** spreads that across many customers; for a fabless AI chip team, its process and design rules are a given.

</details>

## Common mistakes

- **Mixing up "front end".** In a fab it means the transistors (FEOL); industry reports use it for the whole wafer fab, with packaging and test as the back end.
- **Saying EUV makes transistors smaller.** It prints finer patterns, and not on every layer.
- **Thinking k₁ can keep falling.** Below 0.25, split the pattern over masks or use a shorter wavelength.
- **Forgetting the cost of a wide lens.** Higher NA shrinks the depth of focus.
- **Treating the mask as a copy of the layout.** OPC reshapes it.
- **Calling 858 mm² a wafer limit.** It is one exposure; a wafer holds many fields.

## Check yourself

<details><summary>1. An ArF immersion scanner has NA 1.35 and λ = 193 nm. An engineer prints 45 nm half-pitch lines in one exposure. What k₁ is that, and is it plausible?</summary>

k₁ = CD × NA / λ = 45 × 1.35 / 193 = 0.315. It is above the 0.25 floor, so it is plausible with some margin.
</details>

<details><summary>2. A layer needs lines at a 48 nm pitch. How many immersion masks does it take, and can EUV at NA 0.33 print it in one exposure?</summary>

One immersion exposure prints no finer than 76 nm. 76 / 48 = 1.6, so two masks, each with lines 96 nm apart. For EUV the half-pitch is 24 nm: k₁ = 24 × 0.33 / 13.5 = 0.59, well above 0.25, so one exposure is enough.
</details>

<details><summary>3. A team plans a 600 mm² die. Does it fit one exposure on 0.33 NA EUV? On High-NA EUV?</summary>

The normal field is 26 × 33 = 858 mm², so yes. The High-NA field is half that, 429 mm², so the die would need two stitched exposures on any layer printed with High-NA, or a split into smaller dies.
</details>

<details><summary>4. In the fab loop, why does the polish step come before the next layer is patterned, and why is resist stripped before implanting?</summary>

Polishing makes the surface flat so the next layer's image is in focus everywhere. After the etch, the patterned film itself blocks the dopant ions, so the resist has done its job and is removed.
</details>

<details><summary>5. Why are copper wires made by filling a groove instead of etching a copper film?</summary>

Copper is hard to etch. So the groove is etched in the insulator, which etches easily, then filled with copper and polished flat. The copper left in the groove is the wire.
</details>

<details><summary>Challenge (uses More detail): 6. EUV light reflects off eight mirrors at 68 % each. What fraction reaches the wafer, and what does that mean for the source?</summary>

0.68⁸ = 0.046, about 4.6 %. More than 95 % is lost, mostly as heat in the mirrors, so the tin-plasma source must make far more light than the wafer needs.
</details>

<details><summary>Challenge (uses More detail): 7. A yield problem appears when finished wafers are tested. Roughly when was it caused, and why does a fab measure between steps?</summary>

Cycle time is about 12 weeks, 14 to 20 on advanced processes (SIA and BCG, 2021), so the cause may be months old and many wafers since have the same flaw. Metrology and inspection between steps catch a drifting tool early.
</details>

## Go deeper

**Read.** Chenming Hu's chapter 3 (in the sources) is a free, clear tour of the whole flow. ASML's "Lithography principles" pages explain resolution, light sources and OPC. Chris Mack's lecture notes at lithoguru.com cover resolution, focus and immersion.

**Try.** Use the Rayleigh drawing to find the k₁ behind each ASML resolution figure in the sources.

**Next chapter:** advanced packaging and chiplets, which starts where the reticle limit ends.
