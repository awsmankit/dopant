---
title: "Printed circuit boards: reading and designing them"
summary: What a PCB is made of, how a schematic becomes a board and a fabrication package, how to size traces and vias from sourced rules, and how to read a real board and its layout.
level: intermediate
minutes: 25
format: lessons
prerequisites: [reading-schematics, serial-buses-uart-i2c-spi, power-supplies-regulators]
needs:
  - reading a schematic | reading-schematics
  - decoupling capacitors | power-supplies-regulators
  - resistance and heat in a wire | voltage-current-resistance
  - impedance | capacitors-inductors-rc
  - footprints and pin 1 | reading-datasheets
reviewed: 2026-11-29
sources:
  - Printed circuit board (substrates, copper weight, layers, vias, mask, assembly) | https://en.wikipedia.org/wiki/Printed_circuit_board
  - Texas Instruments application note SNVA766, PCB Layout Guideline for Automotive LED Drivers (April 2017), IPC-2221 trace and via current equations | https://www.ti.com/lit/an/snva766/snva766.pdf
  - JLCPCB PCB manufacturing capabilities (one fabricator's published limits, read 2026-11-27) | https://jlcpcb.com/capabilities/pcb-capabilities
  - KiCad 9.0 documentation, PCB Editor | https://docs.kicad.org/9.0/en/pcbnew/pcbnew.html
  - Ucamco, the Gerber format | https://www.ucamco.com/en/gerber
  - Arduino UNO R3 datasheet A000066 (board topology table) | https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf
  - ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B, package list | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Electrical resistivity and conductivity (copper at 20 °C) | https://en.wikipedia.org/wiki/Electrical_resistivity_and_conductivity
---

## Why this matters

A schematic says which pins connect. The printed circuit board (PCB) decides how long, wide and close every wire is, and where its current returns. An AI accelerator card is a PCB too, and laying out a board is a coarse preview of chip physical design (placing and wiring the parts inside a chip).

## What you will be able to do

- Read a board layer by layer and follow a net.
- Walk a design from schematic to Gerber files.
- Size a power trace, and keep fast signals over a whole ground plane.

## Copper on fibreglass, joined by vias

A PCB is thin copper layers bonded between sheets of **FR-4**, glass cloth in epoxy. Plated holes called **vias** join the layers. A common 4-layer board is signal, ground, power, signal. Copper is sold by weight: **1 oz** copper is about 35 µm thick.

```figure
id: pcb-4layer-stackup
kind: 3d
what: A 3D piece of a 1.6 mm, 4-layer board cut through a row of vias. From the top - solder mask with silkscreen, top copper (signal, 1 oz, about 35 µm), prepreg, inner ground plane (0.5 oz), core, inner power plane (0.5 oz), prepreg, bottom copper (signal, 1 oz) and the bottom mask. The top layer can be dragged up to peel the board apart, and each via clicked to show which layers it joins - a through via reaches all four, a blind via stops at the ground plane, and a buried via joins the two inner layers, invisible from outside.
teaches: The layer order of a typical 4-layer board, what cores and prepreg are, and the difference between through, blind and buried vias.
```

<details class="more"><summary>More detail: substrates, copper weight, vias and stack-ups</summary>

**Substrate.** The insulator is most often **FR-4**, a woven glass cloth impregnated with epoxy. Other substrates exist: PTFE-based laminates for radio frequency, polyimide films for flexible boards and aluminium cores for heat. A 1.6 mm board is a common standard thickness; the fabricator in the sources lists 0.4 to 2.0 mm for standard FR-4.

**Copper weight** is given in ounces per square foot: the thickness of a layer whose mass is one ounce per square foot. 28.35 g per 0.0929 m² is 305 g/m², and at copper's density of 8.96 g/cm³ that is 34 µm. Published values range from 34.0 to 35.6 µm, so say "about 35 µm" (1.4 mil, where a mil is 0.001 in). Common choices are 1 oz outside and 0.5 oz inside (that fabricator's default for inner layers), with 2 oz and more for high current.

**Vias.** A **through via** goes through all layers. A **blind via** joins an outer layer to inner layers, a **buried via** joins inner layers only, and a **microvia** is a very small laser-drilled via used in high-density interconnect (HDI) boards. Through vias are the cheapest; the others add process steps and cost.

**Stack-ups.** A 2-layer board has copper on both sides of one FR-4 core. A multilayer board is built from **cores** (cured laminate with copper on both sides) and **prepreg** (uncured glass-epoxy sheets that melt and bond the layers in a hot press). Signal, ground, power, signal is a convention, not a rule, but a common one: a solid plane next to each signal layer gives every signal a nearby return path, and the planes carry power with low resistance and inductance. A 6-layer board adds two more signal layers, often routed between planes.

</details>

## Read a board one layer at a time

Each layer is a separate drawing with one job. Copper conducts, the **solder mask** keeps solder off everything but the pads, and the **silkscreen** labels parts for people. Hide the mask, then click a pad to follow its net.

```figure
id: pcb-layer-viewer
kind: interactive
what: A made-up 32 × 20 mm two-layer board drawn the way a layout tool shows it - a 2-pin power connector J1 at the left edge, an 8-pin chip U1, a decoupling capacitor C1 beside U1's supply pin, a resistor R1 and an LED D1. Buttons show and hide the silkscreen, solder mask, top copper (red), bottom copper (blue, almost all one ground pour), drill holes and board outline. Clicking anything on the board names its layer and job; clicking copper highlights its whole net on both layers, including the vias that take ground down to the pour.
teaches: What each layer of a board is for, that the copper doing the work is mostly hidden under mask and silkscreen, and how to follow a net from pin to pin.
```

<details class="more"><summary>More detail: how to read a real board, worked on an Arduino UNO</summary>

Read a layout screenshot or a physical board in this order.

1. **Edges first.** Connectors sit at the edge. A power jack or screw terminals mark the power entry, USB or Ethernet mark data in, headers are outputs.
2. **Follow power from the entry.** Look for the fuse (F), a reverse-polarity diode (D), big capacitors (C) and the regulator (U). A wide trace or a copper pour is usually power.
3. **Find the main chip,** the biggest U. Pin 1 is a dot or notch on the package, and on the board a dot or a different pad shape, often square. Count pins counter-clockwise from pin 1, viewed from the component side (for dual in-line packages and QFPs).
4. **Find its support parts.** Small capacitors at the supply pins are decoupling. A crystal (Y or X) with two small capacitors is the clock. A resistor, capacitor and button on one pin make a reset circuit.
5. **Pick one net and follow it.** In a layout tool, click it to highlight it. On a real board, follow the trace and note where it dives through a via.
6. **Read the colours and legend.** Tools differ, so open the layer panel. Reference designators: R, C, L, D, Q, U, J (connector), SW (switch), F (fuse), X or Y (crystal or oscillator), TP (test point).

**The surface finish** protects exposed pads: HASL (hot-air solder levelling), ENIG (electroless nickel with immersion gold) or OSP (an organic coating) are the options the fabricator in the sources lists. It offers mask in green, purple, red, yellow, blue, white and black.

**An Arduino UNO R3,** using the board topology table in its datasheet. X1 is the 2.1 × 5.5 mm power jack and X2 the USB-B connector: the two power entries. D1 (a CGRA4007-G rectifier diode) is the first part after the jack; a series diode is a common way to block a reversed plug, though the table does not say so. PC1 and PC2 are 25 V electrolytic capacitors (EEE-1EA470WP), and U1 (SPX1117M3-L-5) is the 5 V regulator. U3 is the ATmega16U2, the USB-serial processor, so the board has two microcontrollers. U5 is an LMV358 dual op-amp, Y1 the clock part (ECS-160-20-4X-DU), and ICSP and ICSP1 the programming headers of the two chips. The table gives no trace paths, so confirm each one against the board or the published schematic.

</details>

## From schematic to Gerber files

Every board takes the same path: schematic, footprints, placement, routing, a design-rule check, then **Gerber files**, one picture per layer, for the fabricator. The thin lines that show what must still be connected are the **ratsnest**.

```figure
id: schematic-to-board-flow
kind: animation
what: The same small board through eight steps on a clickable rail - the schematic (J1, U1, C1 100 nF, R1, D1 and four nets); footprints imported in a heap with dashed ratsnest lines; placement, where the parts slide into place and the ratsnest shortens; routing with top traces, ground vias and a bottom ground pour; a design-rule check that flags a via 0.07 mm from another net's pad against a 0.10 mm rule; the fix, with 0 errors; six Gerber pictures (top and bottom copper, mask, silkscreen, drill, outline); and the made board with its parts.
teaches: The order of the design flow, that the check loops back to routing until it is clean, and that the fabricator receives pictures of layers rather than a circuit.
```

<details class="more"><summary>More detail: the steps in KiCad, the output files, and assembly</summary>

The KiCad 9.0 documentation describes the flow every EDA (electronic design automation) tool shares:

1. **Schematic, with a footprint assigned to every symbol.**
2. **Update the PCB from the schematic.** KiCad calls this the preferred way to move design data to the board. It adds the footprints and gives each pad its **net**. The thin lines that show what must still be connected are the **ratsnest**.
3. **Board setup.** Layer count and stack-up (KiCad supports only even numbers of copper layers), the minimum clearances and widths your fabricator can make, and **net classes**: groups of nets with their own width, clearance and via size.
4. **Outline and placement.** Draw the outline on the Edge.Cuts layer (its shapes must close exactly). Place connectors, main chips and critical parts first.
5. **Routing.** Draw traces, change layers with vias, and pour copper zones for ground and power. Refill zones before generating outputs.
6. **Design-rule check.** Every clearance, width, drill, annular ring and unconnected net is checked against your rules.
7. **Outputs:**

| Output | What it is | Used for |
|---|---|---|
| Gerber files | One file per layer: copper, mask, silkscreen, outline. Ucamco calls Gerber the de facto standard for PCB data transfer | Fabrication |
| Drill files | Hole positions and sizes, plated and unplated | Fabrication |
| Bill of materials (BOM) | Every part, value, footprint, reference designators and manufacturer part number | Purchasing, assembly |
| Pick-and-place file | X, Y, rotation and side of every part | The assembly machine |
| Schematic and assembly drawing, PDF | For people | Review, rework |

**Fabrication** etches and laminates the board and applies the finish. **Assembly** puts the parts on. For surface-mount (SMT) parts a metal stencil prints **solder paste** (tiny solder spheres in flux) onto the pads, a pick-and-place machine sets the parts on the paste, and a **reflow oven** melts the paste into joints. Through-hole parts are soldered by hand, by wave soldering or by selective soldering.

</details>

## A footprint is part of the design

A **footprint** is the land pattern a real part solders to: copper pads, plus mask, paste, silkscreen and keep-out. If it does not match the part you buy, no later step can fix it.

```figure
id: footprint-anatomy
kind: layout
what: A to-scale top view of a QFN-32 land pattern (5 × 5 mm package, 0.5 mm pitch, the ATmega328P's 32M1-A package) and a 0603 resistor footprint. Clicking a layer (copper pads, solder-mask openings, paste openings, silkscreen, courtyard) explains its job. A loose chip can be dragged onto the QFN footprint and clicked to turn it until its pin-1 dot meets the footprint's pin-1 mark.
teaches: What a land pattern contains beyond the pads, and why the footprint, pin 1 included, belongs to the design rather than being just a drawing of the part.
```

<details class="more"><summary>More detail: footprint names, and the 0603 trap</summary>

Besides the pads, a footprint has a silkscreen outline, a **courtyard** (the keep-out area around the part) and openings for solder paste and mask. Names often encode the size: KiCad's 0603 resistor is `R_0603_1608Metric`, the imperial code 0603 (0.06 × 0.03 in, which is 1.6 × 0.8 mm). A metric "0603" is a much smaller part (0.6 × 0.3 mm), so check which system a library uses. Print a footprint at 1:1 and lay the real part on it before ordering.

</details>

## The design-rule check measures gaps

Copper of different nets must stay a minimum distance apart. The **design-rule check (DRC)** measures every gap against your fabricator's limits. It cannot tell you whether the circuit is right.

```figure
id: drc-clearance-route
kind: interactive
what: A to-scale close-up (80 px per mm) of a 0.25 mm signal trace routed between two pads, past a ground via (0.8 mm pad, 0.3 mm drill) and between two ground traces. The trace's straight run is dragged up and down; a faint band shows its 0.10 mm keep-out. The check runs on every move and circles any gap under 0.10 mm with its size, or marks a short when copper touches. Read-outs give the gap to the via, the gap to the nearest ground trace and the verdict.
teaches: What a clearance rule is, how the check flags a gap that is too small, and that passing it says nothing about whether the design works.
```

<details class="more"><summary>More detail: one fabricator's limits, annular rings, thermal reliefs and cost</summary>

**Design for manufacturing** (DFM) means staying within what the fabricator can build reliably. The page in the sources (read 2026-11-27; limits change and differ between fabricators, so use your own fabricator's current page) states:

| Item | Published value |
|---|---|
| Minimum trace width and spacing, 2-layer, 1 oz | 0.10 mm / 0.10 mm (4 / 4 mil) |
| Minimum trace width and spacing, multilayer | 0.09 mm / 0.09 mm (3.5 / 3.5 mil) |
| Preferred minimum via hole | 0.2 mm (0.15 mm minimum, which costs more) |
| Annular ring, plated hole, 2-layer 1 oz | 0.25 mm recommended, 0.18 mm absolute minimum |
| Silkscreen minimum line width and text height | 0.15 mm and 1.0 mm |

The **annular ring** is the copper left around a hole: (pad diameter − drill) / 2. A 0.6 mm pad on a 0.3 mm hole leaves 0.15 mm, below the recommended 0.25 mm, so enlarge the pad. Drills wander, and a thin ring can break out of the pad.

**Clearance** grows with voltage. For low-voltage boards the fabricator's minimum is the practical limit; above a few tens of volts, or for mains, check the applicable standard (this course does not cover mains). A **thermal relief** joins a pad to a copper pour through a few narrow spokes, so the pad heats up during soldering instead of leaking heat into the pour and leaving a cold joint. High-current pads are often joined solidly or with wide spokes.

**Panelisation** puts many copies of a board on one panel, held by tabs or V-grooves, so the assembly line handles them together. **Fiducials** are copper marks the pick-and-place machine uses to find the board.

**Cost drivers:** layer count, board area, the smallest trace, space and drill you use, copper weight, surface finish, quantity and delivery time. Assembly adds costs per unique part, per placement, and for fine-pitch or bottom-side parts.

</details>

## Wider traces carry more current

Current heats a trace. The **IPC-2221** rule of thumb gives the width needed for a current and a temperature rise. A trace buried inside the board is allowed half the current of the same trace on the surface. Widths are often given in **mil**: a thousandth of an inch, 0.0254 mm.

```figure
id: trace-current-plot
kind: plot
what: Allowed current (0 to 6 A) against trace width (0 to 120 mil, with mm below), for 1 oz copper at a 10 °C rise by the IPC-2221 formula as TI states it. The outer-layer curve passes 0.90 A at 10 mil, 1.48 A at 20 mil, 2.88 A at 50 mil and 4.76 A at 100 mil; the inner-layer curve is half of those. A dot dragged along the outer curve sets the width; a to-scale strip above shows the trace, and read-outs give both currents and the resistance and voltage drop of 100 mm of that trace.
teaches: Current capacity grows a little less than in proportion to width, an inner trace carries about half, and voltage drop can limit a power trace before heating does.
```

<details class="more"><summary>More detail: the formula, vias, voltage drop and a worked power path</summary>

TI's application note SNVA766 states the IPC-2221 curve fit as **I = k × ΔT<sup>0.44</sup> × A<sup>0.725</sup>**, with I in amperes, ΔT the allowed rise in °C, A the cross-section in square mils (width × thickness, 1.4 mil for 1 oz), k = 0.048 for external and 0.024 for internal layers. Solved for width: width (mil) = (I / (k × ΔT<sup>0.44</sup>))<sup>1/0.725</sup> / thickness (mil). It is a conservative rule of thumb from old test data, not a law: real rise depends on nearby copper, planes, airflow and board thickness. IPC-2152 is the newer, test-based standard. IPC-2221 itself is paywalled, so the constants are quoted as TI gives them.

For 1 oz copper at ΔT = 10 °C:

| Width | Width in mm | External current | Internal current |
|---|---|---|---|
| 10 mil | 0.254 | 0.90 A | 0.45 A |
| 20 mil | 0.508 | 1.48 A | 0.74 A |
| 50 mil | 1.27 | 2.88 A | 1.44 A |
| 100 mil | 2.54 | 4.76 A | 2.38 A |

Signal traces carry milliamps, so manufacturing and impedance set their width: a 10 mil trace at 0.5 A rises only about 2.7 °C by this formula. Power traces are where it matters: 1 A needs about 11.6 mil (0.30 mm) outside and about 30 mil (0.77 mm) inside; with 2 oz copper (2.8 mil) the outer width halves to 5.8 mil.

**Vias** use the same equation with the barrel cross-section, A = π × (drill + plating) × plating, at the 1 mil minimum plating. An 8 mil drill gives A = π × 9 × 1 = 28.3 mil² and 1.49 A at a 10 °C rise, as TI reports; a 0.3 mm (11.8 mil) drill gives 1.9 A. Use several vias where a power trace changes layer, so one bad via cannot cut the supply.

**Voltage drop.** Copper's resistivity is 1.68 × 10<sup>−8</sup> Ω·m at 20 °C, and R = ρL / (wt). For 1 oz copper the sheet resistance is 1.68 × 10<sup>−8</sup> / 35 × 10<sup>−6</sup> = 0.48 mΩ per square, so a trace's resistance is 0.48 mΩ times its length in widths. 100 mm of 0.254 mm trace is about 394 squares, 0.19 Ω: 95 mV at 0.5 A. Resistance rises about 0.4 % per kelvin.

**Worked power path:** 1.5 A, 50 mm, top layer, 1 oz, 5 V.

1. Width for 10 °C: (1.5 / (0.048 × 10<sup>0.44</sup>))<sup>1/0.725</sup> / 1.4 = 20.4 mil = 0.52 mm.
2. Drop at that width: R = 1.68 × 10<sup>−8</sup> × 0.05 / (0.52 × 10<sup>−3</sup> × 35 × 10<sup>−6</sup>) = 46 mΩ, so 69 mV, 1.4 % of 5 V. The drop, not the heat, may set the width.
3. Use 1.5 mm (59 mil): 3.2 A by the formula, more than 2 × margin; 16 mΩ, 24 mV, and 1.5<sup>2</sup> × 0.016 = 36 mW dissipated.
4. On an inner layer the width for 1.5 A is 53 mil = 1.35 mm, 2.6 times the outer width.
5. At a layer change, one 0.3 mm via carries about 1.9 A on paper; use two or four.
6. A 0.3 mm drill needs a 0.8 mm pad for a 0.25 mm ring; 0.6 mm would leave 0.15 mm.
7. Put 100 nF next to each chip supply pin and a bulk capacitor at the load end, so current steps are not pulled through 16 mΩ of trace.

</details>

## A ground plane carries the return current

Every signal current flows back to its source. A solid ground plane gives a fast signal a low-impedance (easy) return path right under its trace. Cut a slot in the plane and the return has to go around it, so the loop grows.

```figure
id: return-path-plane
kind: interactive
what: Top view of a trace running from a driver to a receiver over a ground plane on the layer below, with a slot cut up from the plane's bottom edge. The slot's end is dragged up; while it stops short of the trace the blue return current runs straight under the trace, and once it passes under the trace the return detours around the slot's end, the added loop is shaded red, and read-outs give the extra path length and loop area.
teaches: A fast signal's return current flows in the plane directly under its trace, and a gap in the plane forces a detour that enlarges the current loop.
```

<details class="more"><summary>More detail: placement and routing rules</summary>

- **Decoupling capacitors next to the pins they serve,** on the same side as the chip, with short, wide connections or a via straight to the plane. The loop of capacitor, power pin and ground sets how fast it can supply current; a capacitor two centimetres away is mostly a capacitor on paper.
- **Keep loops small.** Loop area sets how much a circuit radiates and picks up. Route signals over an unbroken ground plane so the return runs underneath.
- **Return paths.** At high frequency the return current takes the path of least inductance, right under the trace. At DC it spreads along the path of least resistance. Do not route fast signals across plane gaps; the next chapter explains the physics.
- **Separate noisy and sensitive circuits.** Keep switching regulators, motor drivers and fast clocks away from analog inputs. The ATmega328P datasheet's ADC section advises short analog tracks over an analog ground plane, away from fast switching digital tracks.
- **Crystals** close to their chip, short traces, ground around them, nothing routed underneath.
- **Connectors** at the edge, with power entry and protection first on the path.
- **Test points** on the power rails, reset and key signals, and reference designators that stay visible after assembly.
- **Turns at 45°.** At low speed a 90° corner is electrically harmless; the habit is tidiness and manufacturing, and acute angles are traditionally avoided because they can trap etchant.
- **Route power as a tree from the source,** so a heavy load does not share a narrow section with a sensitive one.

</details>

## Common mistakes

- **Wrong footprint.** Wrong pin spacing, a mirrored pin 1 or a misread size code (inch "0603" is 1.6 × 0.8 mm, metric 0.6 × 0.3 mm) is unfixable later.
- **Trusting DRC as a design review.** It checks gaps, not a capacitor placed too far away.
- **Treating IPC-2221 as exact.** It is a cautious rule of thumb, blind to voltage drop.
- **Power through one via or a thin neck,** such as thin spokes joining a pad to a copper pour.
- **Fast signals across a plane gap.** The return detours and the loop grows.
- **Using the fabricator's minimum everywhere.** It costs more, and fewer boards come out good.
- **Stale copper pours, or no test points (probe pads).** Refill and re-run DRC before export.

## Check yourself

<details><summary>Challenge (uses More detail): 1. How wide must an external 1 oz trace be to carry 3 A with a 20 °C rise by the IPC-2221 formula as given by TI, and what does it carry on an inner layer of the same width?</summary>

Width = (3 / (0.048 × 20<sup>0.44</sup>))<sup>1/0.725</sup> / 1.4. 20<sup>0.44</sup> = 3.737, so the bracket is 3 / 0.1794 = 16.72; raised to 1/0.725 = 1.379 gives 48.7; divided by 1.4 is 34.8 mil (0.88 mm). On an inner layer (k = 0.024) the same trace carries half: 1.5 A for the same 20 °C rise. It is a conservative rule of thumb, so a 0.88 mm trace carrying 3 A is a minimum, not a recommendation.
</details>

<details><summary>Challenge (uses More detail): 2. A designer uses a 0.2 mm (8 mil) wide, 35 µm thick, 80 mm long trace to feed a 0.4 A sensor board at 3.3 V. What are its resistance and the voltage at the far end? Is heating a concern?</summary>

R = 1.68 × 10<sup>−8</sup> × 0.080 / (0.2 × 10<sup>−3</sup> × 35 × 10<sup>−6</sup>) = 1.344 × 10<sup>−9</sup> / 7 × 10<sup>−9</sup> = 0.192 Ω. The drop is 0.4 × 0.192 = 77 mV, so the far end sees 3.223 V, 2.3 % low, which may be tolerable but eats into a 5 % supply tolerance. Heating: the formula gives about 0.76 A for a 10 °C rise at 8 mil (0.048 × 10<sup>0.44</sup> × (8 × 1.4)<sup>0.725</sup>) and the load is 0.4 A, so the rise is small, about 2 °C. The voltage drop is the problem, so widen the trace or shorten it.
</details>

<details><summary>3. You open a board and find a square pad with a nearby dot on the silkscreen at one corner of a 20-pin IC footprint. What is it, and how do you number the pins from it?</summary>

It marks pin 1. Pins are numbered counter-clockwise (when viewed from the component side) around a dual in-line or quad package, starting from pin 1. Check the chip's datasheet pinout, shown from the top, to confirm the orientation; the dot on the footprint should match the dot or notch on the chip body. A chip mounted rotated by 180° has its pin 1 on the wrong pad, and the usual symptoms are that it gets hot or does nothing.
</details>

<details><summary>4. A 4-layer board has signals on top and bottom and planes inside. A designer routes a 100 MHz clock on the top layer across a slot cut in the ground plane to make room for a connector. What goes wrong?</summary>

The clock's return current wants to flow in the ground plane directly below the trace. The slot blocks that path, so the return must go around the end of the slot. The loop formed by the signal and its return becomes much larger, and a larger loop means more inductance, more radiated emission and more pickup, and it also disturbs the signal. Fix by routing the clock around the slot, or by placing the clock on a layer that has an unbroken plane next to it, or by keeping the slot out from under the signal path.
</details>

<details><summary>5. The annular ring is the ring of copper left around a hole, from the hole's edge to the pad's edge. Your fabricator recommends a 0.25 mm ring for 2-layer boards. You want a plated via with a 0.3 mm drill. What pad diameter do you use?</summary>

Pad diameter = drill + 2 × ring = 0.3 + 2 × 0.25 = 0.8 mm. A 0.6 mm pad would give a 0.15 mm ring, which is below the recommended 0.25 mm and below the 0.18 mm absolute minimum the fabricator lists for 2-layer 1 oz boards.
</details>

<details><summary>6. The design-rule check on your board reports 0 errors. Name two problems it would not have caught.</summary>

DRC compares copper against the rules and the netlist. It would not catch a decoupling capacitor placed far from its chip's supply pin, a fast trace routed over a gap in the ground plane, a power trace that meets the width rule but is too thin for its current, a footprint with pin 1 in the wrong place, or a wrong connection that is faithfully copied from a wrong schematic.
</details>

## Go deeper

**Design a board.** Install KiCad (free and open source), lay out a small LED circuit as a 2-layer board with a ground pour on the bottom, set power nets to at least 0.5 mm, run DRC against your fabricator's published limits, and open the Gerbers in KiCad's Gerber viewer.

**Read real designs.** Open the Arduino UNO R3 design files and find its sections in the order of the reading fold above.

**Read more.** The KiCad 9.0 PCB Editor manual; Howard Johnson and Martin Graham, *High-Speed Digital Design: A Handbook of Black Magic*; Eric Bogatin, *Signal and Power Integrity: Simplified*.

**Next chapter:** what changes when edges are fast: transmission lines, controlled impedance and power integrity.
