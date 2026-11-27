---
title: "Printed circuit boards: reading and designing them"
summary: What a PCB is made of, how a schematic becomes a board and a fabrication package, how to size traces and vias from sourced rules, and how to read a real board and its layout.
level: intermediate
minutes: 55
prerequisites: [reading-schematics, serial-buses-uart-i2c-spi, power-supplies-regulators]
reviewed: 2026-11-27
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

A schematic says which pins connect. It says nothing about how long a wire is, how wide, where it runs, or where the current returns. The printed circuit board (PCB) is where those physical facts are decided, and they change how a circuit behaves: a trace that is too thin heats up and drops voltage, a decoupling capacitor placed two centimetres from its chip does not decouple, and a clock routed across a gap in the ground plane radiates.

For AI hardware the link is direct. An accelerator card is a PCB with a large package, several memory stacks beside it, a bank of voltage regulators feeding a very large current at a low voltage, and PCIe or other high-speed links at the edge. Layout decides whether that power arrives cleanly and whether those links work. Printed circuit board design also reads like a coarse preview of chip physical design: a netlist, layers, vias, placement, routing, and design-rule and connectivity checks, at feature sizes thousands of times larger. If you can read a board layout, the physical-design chapters later in the course will feel familiar.

## What you will be able to do

- Name the parts of a board (substrate, copper, traces, pads, vias, mask, silkscreen) and read a stack-up.
- Follow the path from schematic to fabricated and assembled board, and say what each output file is for.
- Size a power trace and its vias with the IPC-2221 equations, and check the voltage drop.
- Apply the basic placement and routing rules: decoupling, short loops, return paths, analog and digital separation.
- Read a real board and a layout screenshot: find power, the main chip, the clock, connectors, pin 1 and a given net.
- Check a design against a fabricator's limits and name the main cost drivers.

## Core ideas

### What a PCB is

A printed circuit board is a stack of thin copper layers separated by insulating material, with holes plated with copper to connect the layers. The insulator, the **substrate**, is most often **FR-4**, a woven glass-cloth impregnated with epoxy. (Other substrates exist: PTFE-based laminates for radio frequency, polyimide films for flexible boards and aluminium cores for heat.) Copper is etched into the pattern of the circuit.

**Copper weight.** Copper thickness is specified in **ounces per square foot**: the thickness of a layer whose mass is one ounce per square foot. Converting: 28.35 g per 0.0929 m² is 305 g/m², and at copper's density of 8.96 g/cm³ that is 34 µm. Sources round this to 35 µm (1.4 mil, where a mil is 0.001 in), and published values range from 34.0 to 35.6 µm, so use "about 35 µm". The common choices are 1 oz on outer layers (35 µm) and 0.5 oz on inner layers (the fabricator in the sources lists 0.5 oz as its default for inner layers), with 2 oz and heavier for high-current boards.

**Features on a board:**

- A **trace** is a copper track carrying a signal or current.
- A **pad** is a piece of copper where a component lead or terminal is soldered.
- A **via** is a hole plated with copper that connects layers. A **through via** goes through all layers. A **blind via** connects an outer layer to inner layers without going through the whole board, a **buried via** connects inner layers only, and a **microvia** is a very small laser-drilled via used in high-density interconnect (HDI) boards. Through vias are the cheapest, and the others add process steps and cost.
- A **plane** or **pour** is a large area of copper, usually ground or power.
- The **solder mask** is the coating, usually green, that covers the copper except at pads. It stops solder from bridging between pads. Fabricators offer several colours (the one in the sources lists green, purple, red, yellow, blue, white and black).
- The **silkscreen** (or legend) is printed ink on top of the mask with reference designators, outlines and pin-1 marks.
- The **surface finish** protects exposed copper pads: HASL (hot-air solder levelling), ENIG (electroless nickel with immersion gold) or OSP (an organic coating) are the options the same fabricator lists.

A 1.6 mm board is a common standard thickness; the sources list 0.4 to 2.0 mm for standard FR-4 options.

**Stack-ups.** A **stack-up** lists the layers in order. A 2-layer board has copper on top and bottom with one core of FR-4 between them. A multilayer board is built from **cores** (cured laminate with copper on both sides) and **prepreg** (uncured glass-epoxy sheets that melt and bond the layers in a hot press). A 4-layer board has four copper layers, and a common arrangement is signal, ground, power, signal: the two inner layers are solid planes. This is a convention, not a rule, but it is common for a reason. A solid ground plane close to the signal layers gives every signal a nearby return path and the planes distribute power with low resistance and low inductance, which the next chapter treats in depth. A 6-layer board adds two more signal layers, often routed between planes.

```figure
id: pcb-4layer-stackup
kind: 3d
what: An exploded 3D cross-section of a 4-layer 1.6 mm board. From top to bottom - solder mask, top copper (signal, 35 µm, 1 oz), prepreg, inner layer 1 (ground plane, 17.5 µm, 0.5 oz), core, inner layer 2 (power plane, 17.5 µm), prepreg, bottom copper (signal, 35 µm), solder mask. A plated through via crosses all layers with annular rings on every layer; a blind via connects top to inner layer 1 only; a buried via connects the two inner layers. Silkscreen text sits on the top mask.
teaches: The layer order of a typical 4-layer board, what cores and prepreg are, and the difference between through, blind and buried vias.
```

### From schematic to board

The flow is the same in every EDA (electronic design automation) tool, and the free KiCad 9.0 documentation describes it:

1. **Schematic with footprints assigned.** Every symbol is linked to a **footprint**, the physical land pattern for the part. A footprint has copper pads at the right spacing, an outline in silkscreen, a **courtyard** (the keep-out area around the part), and openings for solder paste and mask. Footprint names often encode the size: a 0603 resistor in KiCad is `R_0603_1608Metric`, meaning the imperial size code 0603 (0.06 × 0.03 in, which is 1.6 × 0.8 mm). Be careful: a metric "0603" code refers to a much smaller part (0.6 × 0.3 mm), so always check which system a library uses.
2. **Update the PCB from the schematic.** KiCad calls this the preferred way to transfer design information to the board. It adds the footprints and assigns each pad its **net** (the connection list, the netlist) by pin and pad number. At this point the board shows a tangle of thin lines called the **ratsnest** showing what must be connected.
3. **Board setup.** Set the copper layer count and stack-up (KiCad supports only even numbers of copper layers), the minimum clearances and widths that your fabricator can make, and **net classes**: groups of nets with their own track width, clearance and via size. Power nets get wide tracks, signal nets get the default.
4. **Outline and placement.** Draw the board outline on the Edge.Cuts layer (its shapes must close exactly). Place the connectors, the main chips and the critical parts first, then the rest, following the placement rules below.
5. **Routing.** Draw the traces, using the interactive router, and change layers with vias. Pour copper zones for ground and power; zone fills must be refreshed before generating outputs.
6. **Design rule check (DRC).** The tool checks every clearance, width, drill, annular ring and unconnected net against your rules. DRC does not know whether your circuit is right: it only knows whether the board matches the rules and the netlist.
7. **Outputs.** Generate what the fabricator and assembler need:

| Output | What it is | Used for |
|---|---|---|
| Gerber files | One file per layer: copper, mask, silkscreen, outline. Ucamco calls Gerber the de facto standard for PCB data transfer; the layer files carry copper, solder mask, legend, drill and route data | Fabrication |
| Drill files | Hole positions and sizes (plated and unplated) | Fabrication |
| Bill of materials (BOM) | Every part, its value, footprint, reference designators and a manufacturer part number | Purchasing, assembly |
| Pick-and-place (position) file | X, Y position, rotation and side of every part | The assembly machine |
| Schematic and assembly drawing, PDF | For people | Review, rework |

**Fabrication** etches and laminates the board and applies the finish. **Assembly** puts the parts on. For surface-mount (SMT) parts, a thin metal stencil prints **solder paste** (a mixture of tiny solder spheres and flux) onto the pads, a pick-and-place machine sets the components on the paste, and the board passes through a **reflow oven** in which the paste melts and then solidifies, forming the joints. Through-hole parts are soldered by hand, by wave soldering (the board passes over a wave of molten solder) or by selective soldering.

```figure
id: schematic-to-board-flow
kind: diagram
what: A left-to-right flow chart. Schematic (with footprints) -> netlist -> PCB editor (ratsnest, placement, routing, copper zones) -> DRC loop (arrow back to routing) -> outputs, branching into Gerber + drill files to the fabricator (bare board) and BOM + pick-and-place to the assembler (stencil, paste, pick-and-place, reflow). The assembled board goes to a final box labelled bring-up.
teaches: The complete path from a drawing to a working board, and which output file goes to which stage.
```

```figure
id: footprint-anatomy
kind: layout
what: A top view of a QFN-32 footprint for a 5 x 5 mm package with 0.5 mm pitch (the ATmega328P's 32M1-A package) and, beside it, a 0603 resistor footprint. Labelled parts - copper pads (with dimensions), the exposed ground pad in the centre, pin-1 marker, silkscreen outline, courtyard rectangle, solder-mask openings (slightly larger than pads) and paste openings. The 0603 footprint shows two pads about 1.6 mm apart centre to centre (the exact spacing depends on the footprint library).
teaches: What a land pattern contains beyond the pads, and why the footprint is part of the design rather than just a drawing of the part.
```

### Trace width, current and voltage drop

Current heats a trace through I²R, and the heat has to leave through the board. The design question is how wide a trace must be for a given current and an acceptable temperature rise. The common rule is the **IPC-2221** curve fit. TI's application note SNVA766 states it as, for the current in amperes:

I = k × ΔT<sup>0.44</sup> × A<sup>0.725</sup>

where ΔT is the allowed temperature rise in °C, A is the copper cross-section in **square mils** (width × thickness, with thickness 1.4 mil for 1 oz), and k = 0.048 for external layers and k = 0.024 for internal layers. Solved for width: width (mil) = (I / (k × ΔT<sup>0.44</sup>))<sup>1/0.725</sup> / thickness (mil). This is a conservative rule of thumb from old test data, not a physical law: the real temperature rise depends on nearby copper, planes, airflow and board thickness, and a newer standard, IPC-2152, is test-based. The standard itself is paywalled, so these constants are quoted as TI gives them.

For 1 oz copper (1.4 mil), ΔT = 10 °C, from my calculation of the formula:

| Width | Width in mm | External current | Internal current |
|---|---|---|---|
| 10 mil | 0.254 | 0.90 A | 0.45 A |
| 20 mil | 0.508 | 1.48 A | 0.74 A |
| 50 mil | 1.27 | 2.88 A | 1.44 A |
| 100 mil | 2.54 | 4.76 A | 2.38 A |

Read the table as follows. Signal traces carry milliamps, so their width is set by what the fabricator can make and by impedance, not by current. A 10 mil trace carrying 0.5 A would rise only about 2.7 °C by this formula. Power traces are where the table matters: 1 A on an external layer needs about 11.6 mil (0.30 mm) for a 10 °C rise, and the same current on an inner layer needs about 30 mil (0.77 mm). A heavier copper weight cuts the width: with 2 oz (2.8 mil) the same 1 A needs 5.8 mil.

**Vias carry current too.** TI uses the same equation with the via barrel cross-section, A = π × (drill diameter + plating thickness) × plating thickness, and the 1 mil minimum plating. For an 8 mil drill, A = π × 9 × 1 = 28.3 mil², and the equation gives 1.49 A for a 10 °C rise, the same value TI reports. For a 0.3 mm (11.8 mil) drill it gives 1.9 A. Use several vias in parallel where a power trace changes layer, both for current and so that one bad via does not cut the supply.

**Voltage drop is often the real limit.** Copper's resistivity is 1.68 × 10<sup>−8</sup> Ω·m at 20 °C. For a trace of length L, width w and thickness t, R = ρ L / (w t). For 1 oz copper (35 µm) the **sheet resistance** is ρ / t = 1.68 × 10<sup>−8</sup> / 35 × 10<sup>−6</sup> = 0.48 mΩ per square, so a trace's resistance is 0.48 mΩ times its length in widths. A 100 mm long, 0.254 mm wide trace is about 394 squares, and its resistance is 0.19 Ω, which drops 95 mV at 0.5 A. That is a problem for a 3.3 V supply and invisible for a slow signal. The resistance rises with temperature by about 0.4 % per kelvin, so a warm trace is a little worse.

```figure
id: trace-current-plot
kind: plot
what: A plot of allowed current (y axis, 0 to 6 A) against trace width (x axis, 0 to 120 mil, with a second axis in mm), for 1 oz copper (1.4 mil) at a 10 °C rise. Two curves from the IPC-2221 formula - external layers (k = 0.048) passing through 0.90 A at 10 mil, 1.48 A at 20 mil, 2.88 A at 50 mil and 4.76 A at 100 mil, and internal layers (k = 0.024) at exactly half of those values. A shaded note reads "conservative rule of thumb, not a law".
teaches: How current capacity grows with width (slightly less than proportionally) and that an inner trace carries about half of what an outer trace does by this rule.
```

**Clearance and thermal reliefs.** The minimum spacing between copper at different voltages grows with voltage, and for low-voltage boards the fabricator's minimum (4 mil in the capabilities page used here for 2-layer 1 oz boards) is the practical limit, but check the applicable standard for anything above a few tens of volts or for mains-connected designs, which this course does not cover. A **thermal relief** connects a pad to a copper pour through a few narrow spokes instead of a solid connection. The spokes limit how fast heat leaves the pad during soldering, so the joint reaches solder temperature and does not become a cold joint, at the cost of slightly higher resistance (so high-current pads are often connected solidly, or with wide spokes).

### Placement and routing principles

These are the rules that separate a board that works from one that nearly works. The reasoning for each comes from earlier chapters.

- **Decoupling capacitors next to the pins they serve.** The power chapter showed that the loop formed by the capacitor, the chip's power pin and ground sets how fast the capacitor can supply current. Put the capacitor on the same side as the chip, with its pad as close as possible to the pin and a short, wide path (or a via directly to the plane) on both terminals. A capacitor two centimetres away is mostly a capacitor on paper.
- **Keep loops small.** Any signal current flows in a loop with its return. The loop area determines how much it radiates and how much it picks up. The way to keep it small is to route the signal over an uninterrupted ground plane and so the return current can run directly underneath.
- **Return paths.** A signal's return current flows back to its source, and at high frequencies it prefers the path of least inductance, which is directly under the trace on the nearest plane. A **split** in the plane (a gap or a slot) under a fast trace forces the return to detour, which increases the loop and the radiation. Do not route fast signals across plane gaps. The next chapter explains why.
- **Separate noisy and sensitive circuits.** Keep switching regulators, motor drivers and fast clocks away from analog inputs and reference voltages. The ATmega328P datasheet, in its ADC section, advises keeping analog tracks short, over an analog ground plane, and away from fast switching digital tracks.
- **Crystals** go close to their chip with short traces and a ground area around them, with no other signals routed underneath.
- **Connectors** go at the board edge, with the power entry and its protection first on the path.
- **Add test points** on the power rails, the reset line and the key signals; the bring-up chapter will explain why you will be glad of them. Put reference designators on the silkscreen where they stay visible after assembly.
- **Turn traces at 45° and avoid acute angles.** Routing convention prefers 45° turns to 90° ones. At low speed the electrical effect is negligible, and the habit is mostly about tidiness and manufacturing; acute angles are traditionally avoided because they can trap etchant.
- **Route power as a tree from the source**, so that a heavy load does not share a narrow section with a sensitive one.

```figure
id: decoupling-placement-layout
kind: layout
what: Two side-by-side top-view layouts of the same 4-pin power corner of a QFP chip. Left, a bad placement - a 100 nF capacitor 15 mm from the VCC pin, connected by a long thin trace, with its ground returning by a long path; the current loop is outlined in red, large. Right, a good placement - the capacitor adjacent to the pin with a short trace and a via straight down to the ground plane on the capacitor's ground pad; the loop is outlined small. Loop areas are labelled approximately.
teaches: How placement sets the loop area of a decoupling capacitor, and why close and short beats value.
```

### DFM basics and cost drivers

**Design for manufacturing** (DFM) means designing within what the fabricator can build reliably. The fabricator publishes its limits, and the page used for this chapter (read on 2026-11-27; limits change and differ between fabricators and processes, so use your own fabricator's current page) states, for example:

| Item | Published value |
|---|---|
| Minimum trace width and spacing, 2-layer, 1 oz | 0.10 mm / 0.10 mm (4 / 4 mil) |
| Minimum trace width and spacing, multilayer | 0.09 mm / 0.09 mm (3.5 / 3.5 mil) |
| Preferred minimum via hole | 0.2 mm (0.15 mm hole minimum, which costs more) |
| Annular ring, plated hole, 2-layer 1 oz | 0.25 mm recommended, 0.18 mm absolute minimum |
| Silkscreen minimum line width and text height | 0.15 mm and 1.0 mm |

The **annular ring** is the copper left around a drilled hole, equal to (pad diameter − drill diameter) / 2. A 0.6 mm pad with a 0.3 mm hole has an annular ring of 0.15 mm, below the recommended value of 0.25 mm for 2 layers, and so you would increase the pad. Drills wander a little, and a ring that is too small can break out of the pad.

**Panelisation** groups many copies of a board on one larger panel so that the assembly line can process them together. The boards are held by small tabs or separated by V-grooves and broken apart afterwards. **Fiducials** are small copper marks that the pick-and-place machine uses to find the board's position.

The main **cost drivers** are the number of layers, the board area, the smallest trace, space and drill sizes you use (each tightens the process), the copper weight, the surface finish, the quantity and the delivery time. Assembly adds its own costs per unique part, per placement, and for fine-pitch or bottom-side parts.

## How to read a PCB layout and a real board

You are given a layout screenshot or a physical board. Read it in this order.

1. **Find the board's job from its edges.** Connectors are at the edge. A power jack or screw terminals mark the power entry, a USB or Ethernet connector marks data in, and headers are the outputs. Read their labels on the silkscreen.
2. **Follow power from the entry.** Look for the fuse (F), the reverse-polarity diode (D), the big capacitors (C) and the regulator (U). A wide trace or a copper pour on the top or bottom layer is usually power. Regulator output capacitors sit right at the regulator.
3. **Find the main chip.** It is the biggest U. Pin 1 is marked by a dot or notch on the package, and on the board by a dot or a different pad shape, usually square. Count pins counter-clockwise from pin 1 when the board is viewed from the component side (for dual in-line packages and QFPs).
4. **Find its support parts.** Small capacitors touching the supply pins are decoupling. A crystal (Y or X) with two small capacitors is the clock. A resistor and capacitor and a button on one pin make a reset circuit.
5. **Pick one net and follow it.** Use the schematic's net name or the reference designators printed on the board. In a layout tool you can click a net to highlight it. On a physical board, follow the trace, and note where it dives through a via to another layer. A via looks like a ring or a dot, often with a visible hole.
6. **Read the layer colours and legend.** Tools differ, so open the layer panel. Typically one colour is used per copper layer (top, bottom, inner), another for silkscreen, another for the outline (the Edge.Cuts layer in KiCad), and another for drills and for the courtyard. The reference designators begin with R, C, L, D, Q, U, J (connector), SW (switch), F (fuse), X or Y (crystal or oscillator), TP (test point).

**A worked read of a real board: the Arduino UNO R3.** The Arduino datasheet's "board topology" table gives the reference designators of the main parts, and they tell you what to look for. X1 is the 2.1 × 5.5 mm power jack and X2 is the USB-B connector: the two power entries. D1 (a CGRA4007-G rectifier diode) is the first part to look for after the jack; a diode in series with the supply is a common way to block a reversed plug, though the table does not say what it is used for here. PC1 and PC2 are two 25 V SMD electrolytic capacitors (EEE-1EA470WP), and U1 (SPX1117M3-L-5) is the 5 V regulator, so the power path is a trace from X1 toward U1 with its capacitors alongside. U3 is the ATmega16U2, which the Uno specifications describe as the USB-serial processor, so the board has two microcontrollers. U5 is an LMV358 dual operational amplifier. Y1 is the clock part, listed as an oscillator with the ECS-160-20-4X-DU part number. The ICSP and ICSP1 pin headers are the in-circuit serial programming connectors for the two chips. The datasheet lists the main processor as the ATmega328P module J-ZU4. The reading method is the one above: edges first (X1, X2, the headers), then power (D1, PC1, PC2, U1), then the two chips and Y1, then follow a net from a header pin to its chip pin. The datasheet table does not give the path of any particular trace, so confirm each one against the board or the published schematic.

```figure
id: uno-board-annotated
kind: photo-annotated
what: A top-view photograph of an Arduino UNO R3 with numbered callouts matching the reference designators in the datasheet topology table - X1 power jack, X2 USB-B, D1 rectifier, PC1 and PC2 electrolytic capacitors, U1 regulator, U3 ATmega16U2, U5 LMV358, Y1 clock part, the ATmega328P, ICSP and ICSP1 headers, the reset button and the pin-13 LED. Coloured arrows trace the power path from X1 through D1 and U1 to the 5 V header pin, and a second arrow traces the USB data path X2 to U3 to the ATmega328P's TX and RX pins.
teaches: How to identify the sections of a real board by reference designator and follow power and data paths across it.
```

## Worked example: sizing the power path of a small board

A board takes 5 V and feeds a 1.5 A load 50 mm away through a trace on the top layer (external, 1 oz). Check the trace, the vias and the drop.

1. **Width for the temperature.** Width = (1.5 / (0.048 × 10<sup>0.44</sup>))<sup>1/0.725</sup> / 1.4 = 20.4 mil = 0.52 mm for a 10 °C rise.
2. **Voltage drop at that width.** R = 1.68 × 10<sup>−8</sup> × 0.05 / (0.52 × 10<sup>−3</sup> × 35 × 10<sup>−6</sup>) = 46 mΩ, so the drop at 1.5 A is 69 mV. On 5 V that is 1.4 %, probably acceptable, but this is far more than the heating suggests the trace can take. So the voltage drop, not the heating, may set the width.
3. **Choose a width with margin.** Use 1.5 mm (59 mil). The formula gives 3.2 A for a 10 °C rise, a margin of more than 2 ×. Resistance falls to 16 mΩ, the drop to 24 mV and the dissipation to 1.5<sup>2</sup> × 0.016 = 36 mW.
4. **If the trace must run on an inner layer,** use k = 0.024: the width for 1.5 A is 53 mil = 1.35 mm, 2.6 times the external width.
5. **Vias at a layer change.** A 0.3 mm drill carries about 1.9 A per via at a 10 °C rise by the TI equation, so one via suffices on paper, but use at least two (or four) for margin and redundancy.
6. **Check against the fabricator.** A 1.5 mm trace is far wider than the 0.10 mm minimum, and 0.3 mm drills are above the 0.2 mm preferred minimum, so there is no manufacturing issue. A 0.6 mm pad with a 0.3 mm drill has a 0.15 mm ring, below the 0.25 mm recommended, so make the via pads 0.8 mm (ring 0.25 mm).
7. **Place the decoupling.** A 100 nF capacitor goes next to each IC supply pin, and a larger bulk capacitor at the load's end of the trace to supply sudden current steps so they are not pulled through 16 mΩ of trace.

## Common mistakes

- **Wrong footprint.** A footprint that does not match the part (pitch, pad size, pin order, or the imperial/metric 0603 mix-up) cannot be fixed after fabrication. Print the footprint at 1:1 and lay the part on it before ordering.
- **Footprint pin 1 mirrored.** Check pin numbering against the datasheet's top view, especially for connectors and diodes, whose pad numbering is easy to get backwards.
- **Trusting DRC as a design review.** DRC passes if rules are met. It does not tell you that a decoupling capacitor is too far from its pin, or that a signal crosses a plane split.
- **Treating the IPC-2221 table as exact.** It is a conservative rule of thumb for temperature rise, and it says nothing about voltage drop.
- **Power through a single via or a thin neck.** Check the narrowest point along the current's path, including pads, thermal reliefs and via counts.
- **Splitting or breaking the ground plane under fast signals.** The return detours and the loop grows.
- **Forgetting test points and silkscreen** until the board is back and you cannot probe it.
- **Using the fabricator's minimum for everything.** The tightest rules cost more and lower yield. Use the minimum only where you need it.
- **Not updating zone fills before output.** Gerbers from an old fill omit new clearances. Refill and re-run DRC before every release.

## Check yourself

<details><summary>1. How wide must an external 1 oz trace be to carry 3 A with a 20 °C rise by the IPC-2221 formula as given by TI, and what does it carry on an inner layer of the same width?</summary>

Width = (3 / (0.048 × 20<sup>0.44</sup>))<sup>1/0.725</sup> / 1.4. 20<sup>0.44</sup> = 3.737, so the bracket is 3 / 0.1794 = 16.72; raised to 1/0.725 = 1.379 gives 48.7; divided by 1.4 is 34.8 mil (0.88 mm). On an inner layer (k = 0.024) the same trace carries half: 1.5 A for the same 20 °C rise. It is a conservative rule of thumb, so a 0.88 mm trace carrying 3 A is a minimum, not a recommendation.
</details>

<details><summary>2. A designer uses a 0.2 mm (8 mil) wide, 35 µm thick, 80 mm long trace to feed a 0.4 A sensor board at 3.3 V. What are its resistance and the voltage at the far end? Is heating a concern?</summary>

R = 1.68 × 10<sup>−8</sup> × 0.080 / (0.2 × 10<sup>−3</sup> × 35 × 10<sup>−6</sup>) = 1.344 × 10<sup>−9</sup> / 7 × 10<sup>−9</sup> = 0.192 Ω. The drop is 0.4 × 0.192 = 77 mV, so the far end sees 3.223 V, 2.3 % low, which may be tolerable but eats into a 5 % supply tolerance. Heating: the formula gives about 0.76 A for a 10 °C rise at 8 mil (0.048 × 10<sup>0.44</sup> × (8 × 1.4)<sup>0.725</sup>) and the load is 0.4 A, so the rise is small, about 2 °C. The voltage drop is the problem, so widen the trace or shorten it.
</details>

<details><summary>3. You open a board and find a square pad with a nearby dot on the silkscreen at one corner of a 20-pin IC footprint. What is it, and how do you number the pins from it?</summary>

It marks pin 1. Pins are numbered counter-clockwise (when viewed from the component side) around a dual in-line or quad package, starting from pin 1. Check the chip's datasheet pinout, shown from the top, to confirm the orientation; the dot on the footprint should match the dot or notch on the chip body. A chip mounted rotated by 180° has its pin 1 on the wrong pad, and the usual symptoms are that it gets hot or does nothing.
</details>

<details><summary>4. A 4-layer board has signals on top and bottom and planes inside. A designer routes a 100 MHz clock on the top layer across a slot cut in the ground plane to make room for a connector. What goes wrong?</summary>

The clock's return current wants to flow in the ground plane directly below the trace. The slot blocks that path, so the return must go around the end of the slot. The loop formed by the signal and its return becomes much larger, and a larger loop means more inductance, more radiated emission and more pickup, and it also disturbs the signal. Fix by routing the clock around the slot, or by placing the clock on a layer that has an unbroken plane next to it, or by keeping the slot out from under the signal path.
</details>

<details><summary>5. Your fabricator recommends a 0.25 mm annular ring for 2-layer boards. You want a plated via with a 0.3 mm drill. What pad diameter do you use?</summary>

Pad diameter = drill + 2 × ring = 0.3 + 2 × 0.25 = 0.8 mm. A 0.6 mm pad would give a 0.15 mm ring, which is below the recommended 0.25 mm and below the 0.18 mm absolute minimum the fabricator lists for 2-layer 1 oz boards.
</details>

## Go deeper

**Design a board.** Install KiCad (free and open source), draw the LED and button circuit from the microcontroller chapter around an ATmega328P (or use a ready-made Arduino-compatible reference circuit), assign footprints, and lay out a 2-layer board with a solid ground pour on the bottom. Set the net classes so that power nets are at least 0.5 mm wide, run DRC against your chosen fabricator's published limits, and generate the Gerber and drill files. View them with KiCad's Gerber viewer to see what the fabricator will see. Fabrication of small 2-layer boards from the low-cost fabricators costs little, and your first real board is the best way to learn.

**Read real designs.** Open-source hardware boards publish their schematic and layout files. Read the Arduino UNO R3 reference design files from Arduino's documentation site, and identify the sections in the order above. Compare how the designers placed the USB chip's support parts relative to the main chip.

**Reference reading.** The KiCad 9.0 PCB Editor manual (listed in the sources) is the practical guide to the flow in this chapter. For the theory behind the placement rules, see the next chapter and Howard Johnson and Martin Graham's *High-Speed Digital Design: A Handbook of Black Magic*, and Eric Bogatin's *Signal and Power Integrity: Simplified*.

**Where this goes next.** The next chapter covers what changes when edges are fast: transmission lines, controlled impedance and power integrity. The chapter on debugging and bring-up shows how to test the board you designed. The physical-design chapters later reuse the same vocabulary (netlist, placement, routing, DRC) at chip scale.
