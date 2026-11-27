---
title: 'Manufacturing: wafers, lithography and process steps'
summary: How a chip is built from a silicon wafer through hundreds of deposit, pattern, etch and implant steps, how the Rayleigh criterion limits lithography, what EUV changes, and why the reticle limit caps die size.
level: advanced
minutes: 50
prerequisites: [transistor-scaling-devices]
reviewed: 2026-11-27
sources:
  - Chenming Hu, Modern Semiconductor Devices for Integrated Circuits, chapter 3, Device fabrication technology | https://www.chu.berkeley.edu/wp-content/uploads/2020/01/Chenming-Hu_ch3.pdf
  - Chris A. Mack, Lithography, resolution and immersion (lecture 48, CHE 323/384, University of Texas at Austin) | https://www.lithoguru.com/scientist/CHE323/Lecture48.pdf
  - ASML, TWINSCAN NXE:3600D EUV lithography system | https://www.asml.com/en/products/euv-lithography-systems/twinscan-nxe-3600d
  - ASML, TWINSCAN NXT:2050i DUV lithography system | https://www.asml.com/en/products/duv-lithography-systems/twinscan-nxt2050i
  - ASML, TWINSCAN EXE:5000 High-NA EUV lithography system | https://www.asml.com/en/products/euv-lithography-systems/twinscan-exe-5000
  - ZEISS SMT, EUV lithography, the light behind the digital age | https://www.zeiss.com/semiconductor-manufacturing-technology/inspiring-technology/euv-lithography.html
  - Heil et al. (ZEISS and ASML), Anamorphic high-NA optics enabling EUV lithography with sub 8 nm resolution (EUVL Symposium, 2015) | https://euvlsymposium.lbl.gov/pdf/2015/Oral_Wednesday/Session9_EUV%20Lithography%20Extendibility/S9.2_Heil.pdf
  - ASML, How immersion lithography saved Moore's law | https://asml.com/en/en/news/stories/2023/how-immersion-lithography-saved-moores-law
  - Rapidus, Semiconductor front-end processing, an overview of the manufacturing steps | https://www.rapidus.inc/en/tech/te0009/
  - Wafer (electronics) | https://en.wikipedia.org/wiki/Wafer_(electronics)
  - Siemens process (polysilicon) | https://en.wikipedia.org/wiki/Siemens_process
  - IEEE IRDS, 2022 Executive Summary (lithography share of equipment cost, inspection needs) | https://irds.ieee.org/images/files/pdf/2022/2022IRDS_ES.pdf
  - Cerebras, Wafer-scale deep learning (Hot Chips 31, 2019) | https://old.hotchips.org/hc31/HC31_1.13_Cerebras.SeanLie.v02.pdf
  - NVIDIA, NVIDIA Hopper architecture in depth (technical blog) | https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/
---

## Why this matters

The architecture you design is a set of rectangles on masks, and everything that happens after tape-out is a physical process with limits. How small a feature can be printed, how many masks a layer needs, how large a die can be, and how many dies are ruined by a speck of dust all come from the manufacturing process. Those limits turn into design rules (what the layout tools will let you draw), cost (every extra mask or multi-patterned layer is paid for on every wafer), and architecture (the size ceiling on a single die is the reason that the biggest AI accelerators are built from several dies).

Two things in this chapter reach directly into AI chip decisions. The first is the **reticle limit**: a lithography scanner exposes a fixed maximum field, so there is a maximum die size, and the largest GPUs are already close to it. The second is **EUV lithography**, the technology behind the tightest pitches in the roadmap table of the previous chapter, Transistors at scale, and a technology in which the machines and the optics come from a very small number of specialist suppliers (ASML and ZEISS appear in the Sources). Knowing what EUV does, and what it does not do, keeps you from the wrong claims that circulate about it.

This chapter assumes the transistor structures and roadmap pitches from the previous chapter, and the idea of yield and defect density from the chapter on design for test, yield and binning.

## What you will be able to do

- Trace the path from sand to a polished 300 mm wafer, and name the main front-end process steps and what each one does.
- Use the Rayleigh criterion to compute the smallest printable half-pitch from wavelength and numerical aperture, and compute the depth-of-focus trade-off.
- Explain how immersion, multi-patterning and EUV each extend lithography, and the limits of each.
- Say what EUV really is, why it needs mirrors and vacuum, and what is claimed correctly and incorrectly about it.
- Explain where the reticle limit comes from, compute the field size on the mask, and say what it implies for AI chips.
- Read a process flow and a cross-section sequence, including a copper damascene layer.

## Core ideas

### From sand to wafer

Chips are made on thin disks of single-crystal silicon called **wafers**. The route to one has four stages.

1. **Metallurgical-grade silicon**, about 98 % pure, is made from quartz. It is not nearly pure enough for electronics.
2. **Purification.** In the Siemens process the silicon is converted to trichlorosilane (SiHCl₃), a liquid that can be distilled to remove impurities, and then decomposed back to silicon on heated silicon rods at about 1,150 °C. The result is electronic-grade polysilicon with impurity levels below one part per billion.
3. **Crystal growth.** In the **Czochralski process** a small seed crystal is dipped into molten silicon and slowly pulled out while rotating, and the melt freezes onto it as a single crystal, a cylindrical ingot called a boule. Dopants such as boron or phosphorus are added to the melt to make the wafer p-type or n-type.
4. **Wafer making.** The boule is sliced, and the wafers are ground, etched and polished until they are flat and smooth.

Wafer diameter has grown from 1 inch (1960) to **300 mm**, introduced in 1999 and still the state of the art. A 300 mm wafer is 775 µm thick. A larger 450 mm size was proposed, but its adoption has been repeatedly delayed, and the consortium working on it wound down in 2017 (Wikipedia, "Wafer (electronics)"). Larger wafers matter because every process step is applied to the whole wafer at once, and a bigger wafer holds more dies for the same number of steps. The area of a 300 mm wafer is π × 150² = 70,686 mm², about 82 times the 858 mm² maximum exposure field discussed below.

The crystal orientation matters too: wafers for ICs are cut on the (100) plane for most processes, and a notch marks the orientation so that the devices can be aligned with the crystal axes.

### The front-end loop

Fabrication builds the chip layer by layer, using a small set of operations repeated many times. Hu's textbook chapter and the Rapidus overview in the Sources list them. The full flow for a modern chip has several hundred steps, about a third of which, by the Rapidus count, are cleaning.

| Step | What it does | Examples |
|---|---|---|
| **Cleaning** | Removes particles and contaminants with ultra-pure chemicals and water | Before almost every other step |
| **Oxidation** | Grows silicon dioxide in a furnace, 900 to 1,100 °C | Isolation, gate oxide in older processes |
| **Deposition** | Adds a thin film: CVD (chemical vapour deposition) by reaction in a gas, ALD (atomic layer deposition) one atomic layer at a time, PVD (sputtering) by knocking atoms off a target | Dielectrics, metals, high-k gate films |
| **Lithography** | Transfers a pattern into a light-sensitive layer, the photoresist | Every patterned layer |
| **Etch** | Removes material where the resist does not protect it; dry (plasma) etching is anisotropic, wet etching mostly is not | Fins, gates, contact and via holes |
| **Ion implantation** | Fires dopant ions into the silicon in a controlled dose and depth | Wells, source and drain |
| **Anneal** | Heats the wafer to repair the crystal damage and activate the dopants; rapid thermal annealing does this in seconds so that the dopants do not diffuse far | After implantation |
| **CMP** | Chemical-mechanical polishing: a rotating pad and a slurry planarise the surface | Before the next lithography layer |

The oxidation, implant and anneal steps are the oldest. Hu's chapter makes the key point that implantation damages the crystal and leaves the dopants electrically inactive, so an anneal always follows, and that furnace anneals of about 30 minutes at 900 °C cause too much diffusion for shallow junctions, which is why a rapid anneal of about 20 s at 1,050 °C replaced them. CMP is needed because lithography has a limited depth of focus (the next section), so the surface must be flat for the next layer to be in focus.

The loop is: deposit a film, coat it with resist, expose, develop, etch (or implant), strip the resist, clean, and planarise if needed, then repeat for the next layer. A modern process uses many masks. Hu notes that a typical flow applied lithography "over 20 times", but that is from a 2009 text. Mask counts differ by process and by year, so this chapter quotes no current figure.

### Back-end: copper damascene interconnect

The wiring above the transistors is the **back end of the line**. Aluminium wiring was patterned by etching metal, but copper has 40 % lower resistance than aluminium and much better electromigration resistance, and it cannot easily be dry-etched. So copper is built with the **damascene** process (Hu, Fig. 3–23):

1. Deposit a dielectric (low-k insulator, with a dielectric constant lower than SiO₂ to reduce wire capacitance and crosstalk).
2. Pattern and etch a trench (and, in the **dual damascene** variant, a via hole below it too) into the dielectric.
3. Deposit a thin barrier or liner, needed because copper diffuses quickly through dielectrics, then a copper seed, and fill with copper by electroplating.
4. Polish away the excess copper with CMP, leaving metal only in the trenches.

The wire is made by filling a groove, not by etching metal, which is the reverse of the older method. Each metal layer repeats the loop, so a chip with a dozen or more metal layers goes round it a dozen or more times, which is why Hu notes that "making the interconnects consumes a large part of the IC fabrication budget". The metal stack seen in physical design has thin local layers at the bottom that use the tightest, most expensive patterning, and thick global layers at the top that use relaxed pitches.

```figure
id: damascene-sequence
kind: diagram
what: Four cross-section panels in a row showing a copper damascene layer. Panel 1, blank dielectric over the layer below, with a photoresist pattern on top. Panel 2, the trench etched into the dielectric and the resist stripped. Panel 3, a thin barrier liner (dark line) and copper (orange) overfilling the trench and covering the whole surface. Panel 4, after CMP, the copper only in the trench, flush with the dielectric surface, and a thin cap layer deposited on top. Each panel is labelled with its step.
teaches: How a copper wire is formed by filling a groove and polishing, and why this order of steps (etch dielectric, fill, polish) replaced etching metal.
```

### Lithography: printing the pattern

**Photolithography** transfers a circuit pattern onto the wafer using light. The wafer is coated with a thin layer of **photoresist**, a material whose chemistry changes when light hits it. A pattern master, the **photomask** or **reticle**, is imaged onto the resist by a projection system, a **scanner**. The developer then washes away either the exposed or the unexposed resist, leaving a stencil, which the etch or implant step uses.

In modern systems the reticle carries the pattern four times larger than on the wafer, and the optics reduce it. ASML's NXT:2050i, for example, is stated to have a "4X reduction" and a "full 26 x 33 mm field size". The scanner does not expose the whole wafer at once. It exposes one **field** at a time while the reticle and wafer scan in opposite directions through a slit, then steps to the next field (it was a "stepper" in older systems, Hu notes) and repeats until the wafer is covered. Alignment between one layer and the next, called **overlay**, has to be accurate to a fraction of the smallest feature; Hu gives a rule of thumb of about one-third of the minimum feature size.

#### Resolution: the Rayleigh criterion

The smallest half-pitch R (half the centre-to-centre distance of a repeating line pattern) that an optical system can print is

**R = k₁ × λ / NA**

where λ is the wavelength of the light, NA is the **numerical aperture** of the projection lens (NA = n × sin θ, a measure of how much of the diffracted light the lens can collect, with n the refractive index of the medium between the lens and the wafer), and k₁ is a factor that bundles everything else: the resist, the illumination shape, the mask tricks. This is the form given in Chris Mack's lecture notes. The same notes give the depth of focus (DOF, how far the wafer can be out of focus before the image degrades) in the simple paraxial form **DOF = k₂ × λ / NA²**, with k₂ a constant of order one for this estimate.

The physical limit is **k₁ = 0.25** for a single exposure of a periodic pattern (Mack: "The physical limit for k1 is 0.25"). At k₁ = 0.25, the pitch is λ / (2 NA), the finest pitch for which the lens can still collect the first diffraction orders. Below it, the pattern has no contrast. So there are three levers: lower λ, raise NA, lower k₁ toward 0.25. Mack's lecture shows how all three were used from 1975 to 2010: the wavelength went from 436 to 193 nm (2.3 times), NA from 0.16 to 1.35 (8.4 times) and k₁ from 1.0 to 0.28 (3.5 times), 68 times in all.

Compute the single-exposure limits (k₁ = 0.25) with a script:

| System | λ | NA | Minimum half-pitch (k₁ = 0.25) | Minimum pitch | DOF scale λ / NA² |
|---|---|---|---|---|---|
| ArF dry (Mack: largest practical lens sin θ ≈ 0.93) | 193 nm | 0.93 | 51.9 nm | 103.8 nm | 223 nm |
| ArF immersion | 193 nm | 1.35 | 35.7 nm | 71.5 nm | 106 nm |
| EUV | 13.5 nm | 0.33 | 10.2 nm | 20.5 nm | 124 nm |
| High-NA EUV | 13.5 nm | 0.55 | 6.1 nm | 12.3 nm | 45 nm |

Check these against what manufacturers state. ASML states that the NXT:2050i's 1.35 NA lens gives "production resolutions down to 40 nm (C-quad) and 38 nm (dipole)". With R = 38 nm, NA = 1.35 and λ = 193 nm, k₁ = 38 × 1.35 / 193 = 0.27, close to the 0.25 floor, in agreement with Mack's practical limit of about 38 to 40 nm half-pitch. The ZEISS and ASML talk in the Sources tabulates 12.3 nm for 0.33 NA at k₁ = 0.3 (0.3 × 13.5 / 0.33), and ASML states 8 nm for the High-NA EXE:5000, which is k₁ = 8 × 0.55 / 13.5 = 0.33. ASML also says that 8 nm lets chipmakers "print with a single exposure features 1.7 times smaller", and 8 × 1.7 = 13.6 nm is consistent with the roughly 13 nm for 0.33 NA. The table shows what k₁ = 0.25 would give in principle; real production uses a k₁ above the floor because the process needs margin, and the quoted figures are for specific patterns and illumination conditions.

The DOF column shows the cost of high NA. The paraxial formula overestimates DOF at high NA, so treat it as a comparison between rows and not as a prediction, but the trend is clear: High-NA EUV has about a third of the focus range of 0.33 NA EUV. Resist films have to be thin, and the wafer must be very flat, which is why CMP and wafer flatness matter more at every node.

#### Immersion

The NA of a lens in air cannot exceed 1, as NA = n sin θ and sin θ ≤ 1. **Immersion lithography** fills the gap between the last lens and the wafer with ultra-pure water. At 193 nm water has a refractive index of about 1.44 (Mack gives 1.436; Hu 1.43), so the effective wavelength is shorter and NA can exceed 1: 1.35 in the production scanners above. ASML's account is that the 157 nm alternative stalled because of material problems with calcium-fluoride lenses, and that immersion went into volume production in 2006. It remains the workhorse for many layers, including layers of the most advanced chips.

#### Multi-patterning

When a layer's pitch is below the single-exposure limit (71.5 nm for 193 nm immersion in the table), the pattern is split. In **litho-etch-litho-etch (LELE)** the dense pattern is divided into two sparser masks, exposed and etched one after the other, with a pitch twice as relaxed on each. In **self-aligned double patterning (SADP)** a printed line is used as a template (a mandrel), a spacer film is deposited on its sidewalls, the mandrel is removed, and the spacers become the pattern at half the pitch; repeating it gives **SAQP** at a quarter. A 71.5 nm single-exposure pitch becomes 35.7 nm with a factor-of-two split and 17.9 nm with a factor of four (arithmetic limits; real designs are constrained by other effects). The cost is steps: each extra pass adds deposition, etch and sometimes a mask, and overlay between passes becomes critical, because errors between exposures show up as variation in line spacing.

### EUV lithography

**Extreme ultraviolet (EUV)** lithography uses light of 13.5 nm wavelength, against 193 nm for the immersion scanners. Several facts about it are often garbled, so they are taken one at a time, each from the manufacturers' pages.

- **The wavelength is 13.5 nm**, per ZEISS and ASML.
- **The light is made from tin plasma.** ZEISS describes tin droplets, "60,000 tin droplets per second are fired into a high vacuum", each hit by two consecutive pulses from a high-power laser, which turns the droplet into a plasma that emits 13.5 nm light. (Textbooks from before the technology matured, such as the 2009 edition of Hu's chapter, mention a xenon source; the production source is tin.)
- **It needs mirrors and vacuum.** Almost every material, including air and glass, absorbs 13.5 nm light strongly. ZEISS states that its optical system is "based entirely on highly reflective mirrors operating in a vacuum environment". There are no lenses, and the **mask is reflective**, not transparent.
- **The mirrors are multilayer coatings.** Stacks of up to about 100 layers, each a few nanometres thick, of alternating molybdenum and silicon reflect the light by constructive interference at the right wavelength. ZEISS gives "up to 70 percent" reflectivity.
- **A 13.5 nm photon has about 92 eV**, from E = hc / λ = 1,239.8 eV·nm / 13.5 nm, against 6.4 eV for a 193 nm photon, a ratio of 14.3.

Two consequences follow, and both are computed here from the facts above.

*Light is lost at every mirror.* If every mirror reflects 70 % (the best case), six mirrors leave 0.7⁶ = 12 % of the light and ten leave 0.7¹⁰ = 2.8 %. That is why EUV needs an enormously powerful source for the power that reaches the wafer.

*Photons are few, and noise is random.* Take a dose of 30 mJ/cm², a figure ASML uses as the condition for its throughput specifications and used here only as an illustration. At 13.5 nm one photon carries 91.8 eV = 1.47 × 10⁻¹⁷ J, and 30 mJ/cm² is 0.03 J/cm² = 3 × 10⁻¹⁶ J/nm² (1 cm² = 10¹⁴ nm²), so the dose is 3 × 10⁻¹⁶ / 1.47 × 10⁻¹⁷ = about 20 photons per nm², so a 10 nm × 10 nm area receives about 2,000 photons, and their random arrival (shot noise) varies by about 1 / √2,000 = 2.2 %. At 193 nm the same dose carries about 290 photons per nm², 29,000 in the same area, and 0.6 % noise. With each photon so energetic and so few of them per feature, random effects (called **stochastics**) show up as roughness and occasional missing or bridged features in the smallest patterns. The figures above count incident photons only, and the absorbed number in the resist is lower, so the true noise is higher.

What EUV does and does not change. It lets the same k₁ reach much smaller pitches: about 12 nm half-pitch at k₁ = 0.3 with 0.33 NA, against the 38 nm of immersion, so layers that would need several exposures with 193 nm light can be printed in fewer. It does not make transistors smaller by itself (the transistor structure is the subject of the previous chapter), and it is not the only lithography in a modern fab: a flow with many masks mixes EUV with immersion and other tools, and uses EUV where its cost and its stochastic limits are justified.

**High-NA EUV** raises NA from 0.33 to 0.55 at the same wavelength. ASML's page states that the EXE:5000 "will provide 8 nm resolution" and that its NA of 0.55 is "enabled by new, larger projection optics". There is a catch related to field size, discussed next.

```figure
id: rayleigh-interactive
kind: interactive
what: A calculator with sliders for wavelength (13.5 nm to 248 nm), numerical aperture (0.3 to 1.35, the practical ceiling for water immersion) and k1 (0.25 to 0.5). Outputs: minimum half-pitch R = k1 x lambda / NA, minimum pitch, DOF scale lambda / NA squared, and the number of exposures needed (rounded up) to print a user-entered target pitch given the single-exposure minimum pitch. Preset buttons set the four rows of the table (ArF dry 0.93, ArF immersion 1.35, EUV 0.33, High-NA EUV 0.55), and a bar chart shows half-pitch and DOF side by side.
teaches: How wavelength, NA and k1 trade resolution against depth of focus, and why multi-patterning or a shorter wavelength is the only way past the k1 = 0.25 limit.
```

### The reticle limit

The scanner's exposure field has a maximum size set by its optics. ASML lists a maximum exposure field of **26 mm × 33 mm** on the NXE:3600D EUV system, and a "full 26 x 33 mm field size" on the NXT:2050i immersion system. That is 26 × 33 = **858 mm²**: the largest area of one die (plus its scribe lines and any other structures in the field) that can be printed in one exposure. A larger design needs the pattern to be split across fields and stitched, which is not routine.

The reticle is bigger, because of the 4× reduction. A field of 26 × 33 mm on the wafer is 104 × 132 mm on the mask (4 × 26 = 104, 4 × 33 = 132, matching the dimensions on the ZEISS slide in the Sources). This fits on the standard 6-inch (152 mm) mask.

For **High-NA EUV**, the field halves. The larger NA needs larger angles at the mask, and ZEISS and ASML describe an **anamorphic** optical design that magnifies by 4× in one direction and 8× in the other, keeping the usual mask size and giving a field of 26 mm × 16.5 mm = 429 mm². ASML's page says the same thing in words: "the anamorphic mirrors require an exposure field half the size of that in NXE systems". A die larger than 429 mm² therefore needs stitching two exposures on High-NA, while the same die fits in one on 0.33 NA EUV. This is an engineering trade-off the industry has to manage, and its effect depends on the process layers that use High-NA.

Now the AI chip: NVIDIA's full GH100 die for the H100 is 814 mm² (NVIDIA technical blog), which is 814 / 858 = 95 % of the 858 mm² field, and 1.9 times the High-NA half field of 429 mm². Dies this large are as large as a single exposure allows, and the yield arithmetic of the chapter on design for test, yield and binning shows what that costs. This is the physical origin of the chiplet movement that the packaging chapter covers. (An exception is the wafer-scale chip from the chapter on design for test, yield and binning: Cerebras describes adding wires across the scribe lines "in partnership with TSMC", which needs special design and process support.)

```figure
id: reticle-field-limit
kind: diagram
what: Three nested rectangles drawn to scale. A 104 mm x 132 mm reticle pattern area with an arrow labelled 4x reduction pointing to a 26 mm x 33 mm exposure field (858 mm2) on a circular 300 mm wafer outline with a grid of fields. Inside the field, a die of 814 mm2 drawn to scale leaving a thin margin for scribe lines. A second field outline of 26 mm x 16.5 mm (429 mm2) is shown dashed for High-NA EUV, with a note that the mask size is unchanged and the magnification is 4x in x and 8x in y.
teaches: Where the reticle limit comes from, how big the largest die can be in one exposure, and why High-NA halves the field.
```

### Metrology, process control and yield

A fab cannot test a transistor until the end, so it measures constantly in between. **Metrology** tools measure the critical dimensions of printed patterns, film thickness and overlay between layers; inspection tools scan wafers for defects such as particles and pattern errors. Data from these in-line measurements drive **statistical process control**: if a measurement drifts out of its band, the lot is held and the equipment adjusted before more wafers are made wrong. The IRDS 2022 summary lists detecting multiple killer defects at high capture rates and low cost of ownership as a requirement for inspection.

Particles are the enemy, and fabs are **cleanrooms** in which the air is filtered continuously, and wafers travel in sealed carriers. A particle on a wafer or on a reticle can kill every die it touches. A defect on a *reticle* is a special case: it prints in every field, at the same place on every die. That is why a repeating pattern on a wafer bin map (see the chapter on design for test, yield and binning) points at the mask and not at random contamination, and why reticles are inspected and protected by a pellicle (a thin transparent membrane held above the pattern so that falling particles stay out of focus).

Defect density, then, comes from the whole process: each of the hundreds of steps adds a small chance of a killer defect, and the product of these decides D₀ in the yield models of the chapter on design for test, yield and binning. Wafers spend weeks to a few months in the fab, depending on the process, so a defect problem found at wafer sort is a problem created long before.

### The foundry business

Hu's chapter describes the structure: integrated device manufacturers both design and fabricate chips; a larger number of **fabless** companies only design them and leave fabrication to **silicon foundries**, which specialise in manufacturing. A large wafer fab can process tens of thousands of wafers a month (Hu gives 40,000). A foundry sells wafers made to a customer's design on a defined process, with a process design kit (PDK) that gives the design rules and models, and its income depends on keeping the very expensive equipment busy with many customers' designs. Lithography tools are the most expensive part of the tool set. The IRDS 2022 executive summary says lithography tools demand "close to 40%" of the total equipment cost of a leading-edge production line. A fab for leading-edge logic is a multi-billion-dollar investment, and I do not quote a specific figure because it varies by site and year. For a fabless AI chip company this means the foundry's process is a given, wafer capacity is a supply-chain constraint, and design rules are the interface to everything above.

## How to read a process flow and a cross-section sequence

A **process flow** is an ordered list of steps; a **cross-section sequence** draws the wafer after each step. Read them together.

1. **Start at the substrate.** Find the silicon at the bottom, then read upward in time, one step per panel.
2. **Classify each step by what it does to the picture.** *Adds* a layer (deposition, oxidation, epitaxy): a new band appears over everything. *Removes* (etch, CMP): material disappears, and note whether it is selective (only one material) and whether the sidewalls are vertical (dry) or sloped. *Patterns* (litho): a resist layer with openings appears, a temporary layer that is removed after the etch. *Modifies* (implant, anneal): no new layer, but a region is shaded as doped.
3. **Follow the masks.** Every lithography step is a mask. Counting them gives the layer count, and the mask names (for example "gate", "contact", "metal 1") tell you what each defines.
4. **Ask what each step enables.** The reason for a CMP step is the next layer's focus. The reason for a liner before copper is diffusion. If you cannot give the reason for a step, find it.

Worked read of the damascene sequence above: panel 1 is a deposit (dielectric) plus a litho pattern (resist). Panel 2 is an etch (trench) and a strip (resist gone). Panel 3 adds liner and copper, overfilled so the trench is full everywhere. Panel 4 is a CMP step (copper only in the trench) and a cap deposit. Two masks' worth of work (trench and via, in the dual variant) produce one metal level and one via level.

## Worked example: how many exposures for a given pitch?

A layer needs a metal pitch of 40 nm. Which patterning options reach it, and how many exposures does each need? Use k₁ = 0.25 as the floor, so the numbers are best cases.

**193 nm immersion, NA 1.35.** The single-exposure minimum pitch is 2 × 0.25 × 193 / 1.35 = 71.5 nm. To print 40 nm, the pattern must be split: 71.5 / 40 = 1.79, so at least a factor of 2 (two exposures, LELE, or SADP with one litho). Doubling gives 71.5 / 2 = 35.7 nm minimum, below 40 nm, so it works on paper. Practical limits (overlay between exposures, k₁ above 0.25 in production) make a split of two a tight fit at 40 nm, and a design might use a factor of four (SAQP: 71.5 / 4 = 17.9 nm) for a tighter layer.

**EUV, NA 0.33.** The single-exposure minimum pitch is 2 × 0.25 × 13.5 / 0.33 = 20.5 nm, so 40 nm is printed in one exposure at k₁ = 40 / 2 × 0.33 / 13.5 = 0.49 on the half-pitch. A relaxed k₁ of that size means a comfortable process window and a simpler mask set.

Compare the cost per layer. Two or four exposures with 193 nm immersion mean two or four trips through coat, expose, develop and etch, and the overlay error between them counts. One EUV exposure is one trip, at the price of an EUV scanner's higher cost per wafer pass and the stochastic limits discussed above. Which wins depends on the layer, the process and the maturity of the tools, and that is the sort of decision made by a process-integration team, and not something that can be settled from a formula. What the formula does tell you is the structure of the choice: below a pitch of about 71.5 nm, immersion alone cannot print the layer in one exposure.

## Common mistakes

- **Saying EUV makes transistors smaller.** EUV is a way of printing patterns. The transistor structure and the pitch targets come from the device and design-rule work in the previous chapter. EUV is one tool among several.
- **Saying all layers use EUV.** A leading-edge flow mixes EUV with immersion and other tools; EUV is not used for every layer.
- **Saying EUV uses lenses, or works in air.** Light at 13.5 nm is absorbed by air and glass, so EUV scanners use mirrors in vacuum and a reflective mask.
- **Treating a node name as the printed feature size.** The scanner's resolution is about half-pitch in one pattern type, and the node name (see the previous chapter) is neither.
- **Forgetting the DOF cost of high NA.** A higher NA improves resolution and shrinks the focus range as NA², so every higher-NA step brings tighter flatness and thinner resist.
- **Treating the reticle limit as a wafer limit.** The limit is the exposure field of the scanner, 26 mm × 33 mm (858 mm²) on 0.33 NA EUV and 193 nm immersion systems, and about half of it on High-NA EUV. A wafer holds many fields.
- **Thinking k₁ can be reduced forever.** For a single exposure of a periodic pattern it cannot go below 0.25. Beyond that you split the pattern or shorten the wavelength.
- **Assuming a fab is a clean factory that only makes mistakes by accident.** Defects are inherent at a rate set by the whole process, and a yield of 100 % is not a realistic goal for a large die.
- **Quoting fab costs or step counts from memory.** These change by site and by year. Use a dated, sourced number.

## Check yourself

<details><summary>1. An ArF immersion scanner has NA = 1.35 and λ = 193 nm. A process engineer reports printing 45 nm half-pitch lines in a single exposure. What k₁ is that, and is it plausible?</summary>

k₁ = R × NA / λ = 45 × 1.35 / 193 = 0.315. It is above the 0.25 floor and in the normal range for production (ASML quotes 38 nm for a dipole pattern, which is k₁ = 0.27), so it is plausible, with comfortable margin.
</details>

<details><summary>2. You want to print a 24 nm half-pitch pattern. Can a single 193 nm immersion exposure do it? What is the minimum number of exposures on that tool, and can 0.33 NA EUV do it in one?</summary>

The single-exposure limit for immersion is 35.7 nm half-pitch, so no. Two exposures give an effective limit of 35.7 / 2 = 17.9 nm, which is enough on paper, so two (LELE or SADP). EUV at 0.33 NA has a limit of 10.2 nm half-pitch at k₁ = 0.25, so 24 nm is a single exposure with k₁ = 24 × 0.33 / 13.5 = 0.59, an easy value. In practice, the cost comparison depends on the tools.
</details>

<details><summary>3. A High-NA EUV tool has a 26 mm × 16.5 mm field. A design team plans a die of 600 mm². Can it be printed in one exposure on High-NA? On a 0.33 NA EUV tool? What does the answer mean for the design?</summary>

The High-NA field is 26 × 16.5 = 429 mm², so a 600 mm² die does not fit and needs two exposures stitched together (the layers printed on High-NA, at least). The 0.33 NA field is 26 × 33 = 858 mm², so it fits, with some margin for the scribe line. The design must either accept stitching on those layers, use 0.33 NA, or be split into smaller dies.
</details>

<details><summary>4. The reticle for a 0.33 NA scanner has 4× reduction. What area of the reticle carries the pattern for one full 26 mm × 33 mm field, and why is a defect on the reticle worse than a defect on one wafer?</summary>

The pattern area on the reticle is (4 × 26) × (4 × 33) = 104 × 132 mm. A reticle defect is imaged in every field of every wafer exposed with it, at the same position within each field, so it can reduce yield on all of them, where a particle on a wafer affects only that wafer. Reticles are inspected before use and protected by a pellicle.
</details>

<details><summary>5. A 13.5 nm EUV beam passes through eight mirrors, each reflecting 68 % (a value plausible for multilayer mirrors, in line with the "up to 70 percent" stated by ZEISS). What fraction of the light is left, and what does it imply for the source?</summary>

0.68⁸ = 0.0457, about 4.6 %. More than 95 % of the light is lost on the way, mostly as heat in the mirrors, so the source must make far more power than the wafer needs, and every mirror's reflectivity matters a great deal.
</details>

<details><summary>6. A wafer step implants boron into silicon at the source and drain. The next step is not another film or lithography, but a 20 s heating at 1,050 °C. What is it, and why is it needed?</summary>

It is a rapid thermal anneal. Implantation damages the crystal lattice and leaves most dopant atoms in places where they do not act as dopants, so a heat step repairs the damage and moves the atoms into lattice sites where they are electrically active. A short anneal at high temperature does this with little diffusion, so the junction stays shallow, while a long furnace anneal spreads the dopant too far.
</details>

## Go deeper

**Compute and compare.** Write a small script (or use the interactive figure when it exists) that takes λ, NA and k₁ and returns minimum half-pitch, pitch and a DOF scale, then reproduce the table in this chapter. Then check each result against the ASML product pages in the Sources and write down the k₁ implied by each manufacturer's resolution figure.

**Read.** Chenming Hu's chapter 3 (in the Sources) is a free, clear introduction to the whole process flow. Chris Mack's *Fundamental Principles of Optical Lithography* (Wiley, 2007) is the standard book on resolution, DOF and resist, and his website lithoguru.com has lecture notes and the lecture used here. For the EUV optics, the ZEISS and ASML pages in the Sources are the manufacturers' own descriptions, and the 2015 Heil et al. talk explains why High-NA optics are anamorphic. For the industry view, the IRDS roadmap documents (from the previous chapter) include lithography and metrology.

**Where this goes next.** The next chapter, Advanced packaging and chiplets, begins where the reticle limit and the yield curve end: how several dies are joined in one package. After that, the chapter on tape-out and cost shows how mask and wafer costs enter a project's budget.
