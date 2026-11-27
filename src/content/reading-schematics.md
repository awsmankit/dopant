---
title: Reading schematics
summary: What a schematic shows and leaves out, the symbols and conventions, a five-step method for reading an unfamiliar one, the sub-circuits you will see everywhere, and how a schematic becomes a netlist.
level: foundation
minutes: 35
prerequisites: [series-parallel-dividers]
reviewed: 2026-11-27
sources:
  - KiCad 9.0 Schematic Editor manual (wires, junctions, labels, power symbols, buses, no-connect flags, hierarchy, ERC, netlists) | https://docs.kicad.org/9.0/en/eeschema/eeschema.html
  - Arduino UNO Rev3 schematic (A000066, file UNO-TH_Rev3e) | https://docs.arduino.cc/resources/schematics/A000066-schematics.pdf
  - ATmega48A/PA/88A/PA/168A/PA/328/P data sheet DS40002061B (Microchip, 2020) | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Electronic symbol (symbol standards overview) | https://en.wikipedia.org/wiki/Electronic_symbol
  - Reference designator | https://en.wikipedia.org/wiki/Reference_designator
  - Netlist | https://en.wikipedia.org/wiki/Netlist
---

## Why this matters

A schematic is the standard way to say how a circuit is connected. Every board you meet, every reference design in a datasheet and every evaluation kit comes with one. If you can read schematics, you can look at an unfamiliar board and learn what it does, and you can check whether a circuit in a datasheet matches the one on your desk.

The skill carries into chip design more directly than it might seem. A netlist, the machine-readable form of a schematic, is also what logic synthesis produces from your Verilog: a list of cells and the nets that join them. Reading a schematic is practice for reading a gate-level netlist of a billion cells. The chapter on synthesis and standard cells uses the same ideas of instances, pins and nets, at a different scale.

Schematics also lead to specific mistakes: a wrong polarity, a missing pull-up, an unconnected power pin. Knowing the conventions is how you spot them before the board is built, and not after.

## What you will be able to do

- Say what a schematic does and does not tell you.
- Tell a connected junction from a wire that merely crosses another.
- Recognise the common symbols and read reference designators and values.
- Read a net, a net label, a power symbol and a bus.
- Read an unfamiliar schematic with a five-step method.
- Recognise nine common sub-circuits on sight.
- Turn a small schematic into a netlist, and a netlist back into a schematic.

## Core ideas

### What a schematic is, and is not

A **schematic** is a drawing of a circuit's electrical connections. It shows which pin of which part connects to which other pins, and the values of the parts. It does not show where the parts are on the board, how long the wires are, how big the parts are or how the signals are routed. A resistor drawn next to a chip may be on the other side of the board. Layout is the job of a different document (the PCB layout).

So you read a schematic for connectivity. The things you look at are the nets, which are the sets of points joined by wire, all at the same voltage. Two pins are connected if they are on the same net, whether a drawn wire joins them or a shared name does.

### Wires, junctions and crossings

The commonest source of error in reading a schematic is deciding whether two crossing lines connect.

- A **junction dot** on a crossing means the wires are connected.
- A crossing **without a dot** means they are not. They simply pass over each other.
- A wire that ends on the side of another wire connects to it, and drawing tools put a dot there.

The KiCad manual says it directly: "Only wire ends create connections; if a wire crosses the middle of another wire, a connection will not be made", and junction dots are added automatically where a wire starts or ends on top of another wire. Older hand-drawn schematics sometimes use a small hop (a bump) at a crossing to show there is no connection, but the dot rule is the dependable one. If a drawing has crossings and no dots at all, look for a note about its convention in the legend or title block.

```figure
id: junction-vs-crossing
kind: schematic
what: Three small drawings side by side. Left: two wires crossing at right angles with a filled dot at the crossing, labelled "connected". Middle: two wires crossing with no dot, labelled "not connected". Right: one wire ending on the middle of another with a dot, labelled "connected (T junction)". Under each, the net names that result (one net NET1 on the left and right, two nets NET1 and NET2 in the middle).
teaches: The junction dot rule, and that a crossing alone never connects two wires.
```

### Net labels, power symbols and buses

Drawing every wire makes a schematic unreadable, so tools let you name nets and connect them by name instead.

**Net labels.** Two points with the same label are on the same net. Many tools distinguish a *local* label, which connects only within one sheet, from a *global* label, which connects everywhere in the design. In KiCad, a net can have only one name, and two different labels on the same net are an error that the design-rule checker reports.

**Power symbols.** Symbols for supply rails and ground, such as `+5V` and `GND`, work as global labels. In the KiCad manual, two power symbols with the same value connect to each other anywhere in the schematic. This is why a schematic has no wires back to a battery: every ground symbol is the same net.

**Ground symbols.** There are several kinds of ground, and the symbol and name say which. Signal (or circuit) ground is the 0 V reference of the circuit. Chassis ground is the metal enclosure, and earth ground is the building's protective earth. Shapes vary between tools and companies (a stack of shorter and shorter horizontal lines, a downward arrow, a rake of slanted lines), so rely on the name beside the symbol and the legend. The different grounds may or may not be joined on the board, and the schematic has to say so. For this course, "ground" is the 0 V reference unless noted.

**Buses.** A bus is a group of related nets drawn as one thick line. Tools write ranges differently, which catches people out: KiCad names a bus `DATA[0..7]`, while Verilog writes `DATA[7:0]`. In KiCad, bus entries (the 45-degree stubs) are graphical only. The connection is made by the net label on the stub, so `DATA3` on a stub joins the `DATA3` net and nothing else. Also in KiCad it is not possible to connect a pin directly to a bus.

**Hierarchical sheets.** Large designs are split into sheets. A sheet symbol stands for a whole sub-schematic, with pins that match labels inside it. In KiCad each sheet is its own file. Read the top sheet for the block structure, then open a sheet only when you need the detail.

**No-connect markers.** A small cross on a pin means the pin is intentionally left unconnected. Without it, an unconnected pin is likely a mistake, and the checker complains.

### Symbols

The symbols are standardised, but by more than one standard. Wikipedia names IEC 60617 as the current international standard, and says IEEE 315 (also known as ANSI Y32.2) was inactivated without replacement in 2019, so you will see drawings in both styles. The best-known difference is the resistor: a zig-zag in the US style and a plain rectangle in the IEC style. Read the value next to it and the reference designator, and the style does not matter.

| Part | What the symbol looks like | What to check |
|---|---|---|
| Resistor | Zig-zag (US) or open rectangle (IEC), two terminals | The value, such as 10 k |
| Capacitor | Two parallel plates | The value (nF, µF, pF) and the voltage rating if shown |
| Polarised capacitor | The same, with a `+` mark, or one plate curved | Which end is positive; it matters |
| Inductor | A row of loops (coil) or a filled bar | The value (µH, mH) |
| Diode | A triangle pointing at a bar | The bar is the cathode; conventional current flows from anode (triangle) to cathode (bar) |
| LED | A diode with two arrows pointing away | The same polarity rule |
| Zener diode | A diode with a bent bar | Which way it is placed relative to the supply |
| BJT (NPN, PNP) | A vertical bar with a base lead, and collector and emitter leads; the emitter has an arrow | The emitter arrow points out of an NPN and into a PNP |
| MOSFET | A gate drawn separately from a channel, with source and drain leads | N-channel or P-channel (arrow direction), and which pin is source |
| Op-amp | A triangle with `+` and `−` inputs on the left, output at the point | The power pins, which are often hidden or on a separate unit |
| Switch | A break in a line with a movable contact | Normally open or normally closed |
| Crystal | A rectangle between two parallel plates | Its two terminals go to the oscillator pins, with capacitors to ground |
| Connector | A box or row of numbered pins | The pin numbers and the net labels on each |
| Fuse | A rectangle with a line through it, or an S-curve in a box | The current rating |
| Ground | One of several symbols (signal, chassis, earth) | Which net it ties to |
| Supply rail | An arrow or bar with a name, such as `+3V3` | The voltage |

The later chapters on diodes, transistors and amplifiers explain what each part does. Here you only need to recognise them, and to know which end is which when the symbol has two different ends.

```figure
id: symbol-sheet
kind: table-visual
what: A reference sheet drawing each symbol from the table twice where the styles differ: resistor (US zig-zag and IEC rectangle), capacitor and polarised capacitor, inductor, diode, LED, Zener, NPN and PNP (emitter arrows highlighted), N-channel and P-channel MOSFET, op-amp with + and - labelled, switch, crystal, connector, fuse, and three ground symbols (signal, chassis, earth). Each symbol has its pins labelled (anode and cathode, base collector and emitter, gate drain and source).
teaches: A single page of symbols to compare against when reading, with the pin names that are easy to confuse.
```

### Reference designators, values and pin numbers

Every part has a **reference designator**, a letter and a number such as `R4`, `C7`, `U2`, `D1`. The letters follow common practice (R for resistor, C for capacitor, L for inductor, D for diode, Q for transistor, U for an integrated circuit, J for a connector, SW for a switch, F for a fuse, X or Y for a crystal), and Wikipedia notes that practice does not always follow the standards. The number makes each one unique.

A part that is several parts in one package gets a trailing letter. On the Arduino Uno Rev3 schematic, the op-amp chip is drawn as two units, `U5A` and `U5B`, and a resistor network as `RN1A`, `RN1B` and so on. The KiCad manual says the same: a symbol with multiple units has a reference designator with a trailing letter for the unit. A multi-unit part may have a unit drawn far from the others, so use the designator to find them all.

**Values** are written beside the designator: `10K`, `100n`, `47u`, `22p`, `330R`. A letter often stands in for the decimal point, so `4K7` is 4.7 kΩ and `2u2` is 2.2 µF. Prefixes are the same as in every drawing: n is nano, u or µ is micro, p is pico.

**IC pin numbers.** An integrated circuit symbol is a box with pins on its sides, each with a number and a name. The numbers match the physical package. On the ATmega328P, for example, the 28-pin dual in-line package has pin 1 as PC6 (which carries the reset function), pins 7 and 8 as VCC and GND, pins 9 and 10 as the crystal connections, and pin 20 as AVCC. Pin 1 on the package is marked with a notch or a dot; the next chapter covers how to find it on a real part. The pin positions on the symbol often do not match the package. Designers group pins by function, so power is on one side and the I/O ports on another.

**Hidden power pins.** Many symbols leave out the supply pins, or draw them as a separate unit, to keep the drawing neat. The KiCad manual advises against invisible power pins, because the connection to a global net happens without being drawn. If an IC in a drawing has no visible VCC and GND, look for a separate power unit, or assume the tool has connected them for you. A chip whose supply pins are not visible is therefore not necessarily unpowered, and it is not necessarily powered either. Check the symbol's pin list and the tool's power-pin settings, and on a real board check the supply pins with a meter.

### What a good schematic looks like

Convention gives schematics a reading order: inputs on the left, outputs on the right, positive supplies at the top and ground at the bottom, so the signal flows left to right and current flows downward. A well-drawn schematic groups parts by function, one block per task (power, clock, USB, the main chip, connectors), labels every important net, and puts a title block with name, revision and date in a corner.

Many real schematics break these rules. The Uno Rev3 schematic is a single A3 sheet with a grid reference around the border (columns 1 to 8, rows A to E), and it places power circuitry at the top, the USB chip on the left, the main microcontroller in the middle and the headers on the right. Signals go in several directions. Use the convention as a starting guess, and let the arrows and names correct you. The border grid is useful in its own right: a note such as "see 3D" means "look in column 3, row D".

```figure
id: uno-schematic-annotated
kind: photo-annotated
what: The Arduino Uno Rev3 schematic (Arduino file UNO-TH_Rev3e, A3, one sheet) with coloured overlays and numbered callouts matching the five-step method below. Callout 1 outlines the power section (DC jack and diode, the regulators U1 and U2, the +5V, +3V3, VIN and GND symbols). Callout 2 marks the inputs (USB connector on the left, DC jack, the reset switch) and the outputs (the header rows on the right). Callout 3 outlines the main IC, the ATmega328P (ZU4), and the USB chip (U3). Callout 4 outlines the sub-circuits: the clock resonator, the reset circuit, the LED indicator resistors, the decoupling capacitors. Callout 5 traces one signal from a header pin to the microcontroller pin.
teaches: How the five steps divide a real schematic into regions, and how a crowded drawing yields to the method.
```

## How to read an unfamiliar schematic

Use this method every time. It takes a few minutes and usually gives you the whole story.

1. **Find power and ground.** Locate the supply rails (`+5V`, `+3V3`, `VIN`, `GND`) and trace where they come from: a connector, a battery, a regulator. Knowing the voltages tells you what the circuit can do.
2. **Find the inputs and outputs.** These are connectors, switches, sensors on one side and LEDs, motors, output headers on the other. Name each one.
3. **Find the main IC or ICs.** Look for the biggest box or the one most pins attach to. Read its part number, then open its datasheet (the next chapter covers how).
4. **Identify the sub-circuits.** Group the small parts into blocks you recognise: a divider, a filter, a pull-up, a decoupling capacitor, a crystal circuit. The next section lists them.
5. **Trace one signal end to end.** Pick an input, follow it through every part until it leaves, and write down each part and net you cross. Doing this once makes the rest of the drawing make sense.

On the Uno Rev3 schematic, for example, step 1 finds `VIN` after a diode `D1` from the DC jack, a regulator `U1` whose output is the `+5V` rail, and a second regulator `U2` producing `+3V3`. Step 2 finds the USB connector, the DC jack and the reset switch on the input side, and the header sockets for digital pins 0 to 13 and the analog sockets `AD0` to `AD5` on the output side. Step 3 finds two ICs, `ZU4` (ATMEGA328P-PU) and `U3` (ATMEGA16U2-MU). The part numbers tell you the 328P is the main controller and the 16U2 handles the USB connection. Step 4 finds the 16 MHz resonator at the 328P's clock pins, the reset switch with a pull-up on the reset pin, and 100 nF capacitors by the supply pins. Step 5 can follow a header pin such as `IO13` to pin 19 of the 328P, which is PB5 in the datasheet's naming.

## Sub-circuits to recognise on sight

| Sub-circuit | How it looks on a schematic | What it does |
|---|---|---|
| Voltage divider | Two resistors in series from a rail to ground, with a wire leaving from the middle | Sets a lower voltage (see the previous chapter) |
| RC filter | A resistor in series with a signal, and a capacitor from the far side of it to ground | Passes slow changes and smooths fast ones |
| Pull-up and pull-down | One resistor from a signal to a rail (pull-up) or to ground (pull-down), often 10 kΩ | Holds a line at a defined level when nothing else drives it |
| Decoupling capacitor | A capacitor, often 100 nF, from an IC's supply pin to ground, drawn right beside the IC | Supplies the chip's brief current demands locally |
| LED with series resistor | An LED in series with a resistor between a pin or rail and ground | The resistor limits the current |
| Transistor switch | A transistor with its output side in the load's path and a resistor at its input | Lets a small signal switch a larger load |
| Crystal oscillator circuit | A crystal across two clock pins of an IC, with a small capacitor from each pin to ground | Sets the frequency of the chip's clock |
| Reset circuit | A pull-up resistor on the reset pin, a push button to ground, often a capacitor | Holds the chip out of reset until the button is pressed |
| Level shifter | A dedicated IC, or a transistor (in the simple form, with a pull-up on each side), between two parts that use different supply voltages | Lets a 3.3 V part and a 5 V part talk |

On the Uno Rev3 schematic, the USB chip has a crystal-type clock circuit with two 22 pF capacitors and a 1 MΩ resistor around a 16 MHz crystal, and the main chip uses a three-terminal ceramic resonator labelled `CSTCE16M0V53-R0 16MHZ` in place of a crystal and two capacitors. Both are clock circuits, drawn differently.

```figure
id: subcircuit-gallery
kind: schematic
what: A gallery of nine small schematics, one per row of the table: divider (R1 over R2, output in the middle), RC filter (R in series, C to ground), pull-up (R from pin to +5V) with a button to ground, decoupling (100 nF from VCC to GND beside a four-pin IC symbol), LED with series resistor (pin to R to LED to GND), NPN transistor switch (base resistor, load to +5V, emitter to GND), crystal with two 22 pF capacitors to GND on XTAL1 and XTAL2, reset circuit (10 kΩ pull-up to +5V, button to GND), and a two-rail level shifter with a MOSFET and two pull-ups. Each is labelled with its name.
teaches: The nine shapes by sight, so a large schematic can be broken into blocks at a glance.
```

## Worked example: an LED and a button

This is the kind of schematic you will draw for your first microcontroller project, and a good one to read in full.

A 5 V Arduino-style board `U1` has a push-button `SW1` and an LED `D1`. The parts are:

- `U1`: the board, with pins `5V`, `GND`, `D2` (an input) and `D13` (an output).
- `R2`: 10 kΩ from `5V` to `D2`.
- `SW1`: a push-button between `D2` and `GND`.
- `R1`: 330 Ω from `D13` to the LED's anode.
- `D1`: an LED, anode to `R1`, cathode to `GND`.

**Reading it.** Step 1: the rails are `5V` and `GND`, both supplied by `U1` (power comes from the board). Step 2: the input is `SW1` and the output is `D1`. Step 3: the main part is `U1`. Step 4: `R2` with `SW1` is a pull-up and button, and `R1` with `D1` is an LED with series resistor. Step 5: follow the button signal. When `SW1` is open, no current flows in `R2`, so `D2` sits at `5V` (apart from the tiny input leakage). When `SW1` is closed, `D2` is connected to `GND` and sees 0 V, and `R2` carries 5 V / 10 kΩ = 0.5 mA, which dissipates 5 V × 0.5 mA = 2.5 mW. So the button is **active low**: pressed reads 0, released reads 1. That is a convention you will see everywhere.

**The LED.** The resistor sets the current. For a red LED, a common rule of thumb is a drop of about 2 V (the LED's real drop depends on its colour and current, as the diode chapter explains). The current is (5 V − 2 V) / 330 Ω = 9.1 mA. The resistor for a target of 10 mA would be 3 V / 10 mA = 300 Ω, and the nearest standard value is 330 Ω. The current is below the 20 mA that the Arduino Uno's tech specs list as the recommended DC current per I/O pin, so the output pin can drive it directly.

**The internal pull-up.** The ATmega328P has internal pull-up resistors that can replace `R2`, with a datasheet value of 20 kΩ minimum and 50 kΩ maximum (DS40002061B, Table 30-1). Pressing the button would then carry 5 V / 20 kΩ = 0.25 mA at most and 5 V / 50 kΩ = 0.10 mA at least. The external 10 kΩ gives a stiffer, better-defined high but wastes five times the current of a 50 kΩ pull-up.

**The netlist.** A schematic is stored in a machine-readable form. A netlist, in its simplest form, lists the components and the nodes they connect to, in the words of Wikipedia. For this circuit, with each net listed along with the pins on it:

```text
net 5V       : U1.5V   R2.1
net BTN      : R2.2    SW1.1   U1.D2
net GND      : U1.GND  SW1.2   D1.K
net LED_DRV  : U1.D13  R1.1
net LED_A    : R1.2    D1.A
```

Each line is a net (a set of pins at one voltage), and each entry is `part.pin`. This is a net-based form of netlist. The other common form lists each part with its nets, such as the SPICE style `R1 LED_DRV LED_A 330`, and both carry the same information. A board-layout tool reads exactly this to know which pads to join with copper. The check is mechanical: no net has only one pin (that would be an unconnected wire), no pin is missing from the list, and every part appears. Count the entries to check: `U1` appears four times and each of the four other parts twice, so 4 + 4 × 2 = 12 pin entries across five nets (2 + 3 + 3 + 2 + 2 = 12), and the two totals agree.

```figure
id: led-button-schematic
kind: schematic
what: The LED and button circuit drawn in standard style. At the top a 5V rail, at the bottom GND. Left branch: R2 (10 kΩ) from 5V down to a node labelled BTN, which goes to U1 pin D2 on a box labelled U1 at the centre, and SW1 from BTN down to GND. Right branch: U1 pin D13 to R1 (330 Ω) to the anode of D1 (LED), cathode to GND. Arrows mark the 0.5 mA through R2 when the button is pressed and the 9.1 mA through the LED. Each net is labelled BTN, LED_DRV and LED_A.
teaches: How a small real circuit is read from rails to inputs to outputs, with pull-up and series resistor identified.
```

## Common mistakes

- **Reading position as connection.** Two parts drawn close together are not connected unless a wire or a net name joins them.
- **Missing the junction dot.** A crossing without a dot is not a connection.
- **Missing a connection by name.** Two labels with the same name are one net, even on different sheets (global) and even with no wire between them. The reverse is also true: a typo (`SDA` and `SDA1`) makes two nets where you wanted one.
- **Reversing polarity.** A diode, an LED, an electrolytic capacitor and an IC all have orientation. Check the cathode bar, the `+` mark and pin 1.
- **Forgetting power.** A circuit that works on paper but has an IC without a supply, or without a ground, does nothing. Check that every IC's supply pins are on a rail.
- **Floating inputs.** An input pin connected to nothing reads an unpredictable value. An unused pin should be pulled high or low or marked no-connect, as the datasheet says.
- **Trusting the layout of the drawing.** A schematic has to be read for connections. A neat-looking one can be wrong.
- **Assuming a symbol means one thing.** Resistor and capacitor styles differ, and designators vary by company. Use the value and the context.

## Check yourself

<details><summary>1. In a schematic, a line labelled <kbd>SDA</kbd> leaves a microcontroller on sheet 1, and a line labelled <kbd>SDA</kbd> enters a sensor on sheet 2, with no wire between them. Are they connected? What if one is labelled <kbd>SDA</kbd> and the other <kbd>SDA1</kbd>?</summary>

If the labels are global (or the sheets are connected through hierarchical pins), the two are on the same net, because the same name means the same net. If the label is local to its sheet, they are not connected, because local labels connect only within one sheet. `SDA` and `SDA1` are different names and so different nets, which is a common typo-class error that the design checker will not catch because both nets may have valid connections.
</details>

<details><summary>2. A designer writes <kbd>4K7</kbd> next to R3 and <kbd>2u2</kbd> next to C5. What are the values, and how would the same parts be written on a drawing that uses prefixes with a decimal point?</summary>

`4K7` is 4.7 kΩ, with the K in the place of the decimal point, and `2u2` is 2.2 µF. With a decimal point they would be 4.7K (or 4.7 kΩ) and 2.2u (or 2.2 µF).
</details>

<details><summary>3. In the worked example the button is pressed while <kbd>D2</kbd> is read by the microcontroller. If the pull-up were 4.7 kΩ instead of 10 kΩ, what current flows through the button when pressed, and what is the power in the resistor?</summary>

The current is 5 V / 4.7 kΩ = 1.06 mA. The power in the resistor is 5 V × 1.06 mA = 5.3 mW, which is about 2.1 times the 2.5 mW with 10 kΩ. A lower pull-up gives a stiffer high level, with more current and power when the button is down.
</details>

<details><summary>4. An LED with a 2 V drop is driven from a 3.3 V pin through a resistor. You want about 5 mA. What resistor, and which E12 value is nearest? What current does that value give?</summary>

R = (3.3 V − 2 V) / 5 mA = 260 Ω. The E12 values near it are 220 Ω and 270 Ω, and 270 Ω is the nearest. The current is 1.3 V / 270 Ω = 4.8 mA. With 220 Ω it would be 5.9 mA. The 2 V drop is a rule of thumb, and the real current depends on the LED.
</details>

<details><summary>5. A schematic shows a bus labelled <kbd>ADDR[0..11]</kbd> in KiCad. How many nets does it contain, and what would the same bus be called in Verilog?</summary>

`[0..11]` is 12 nets, ADDR0 to ADDR11. In Verilog the same signals would be a 12-bit vector, `ADDR[11:0]`. The numbering order is a tool convention, and the connections are made by the net labels on the bus entries, not by the bus line.
</details>

<details><summary>6. The designator <kbd>U5B</kbd> appears on a schematic, and you cannot find a part <kbd>U5</kbd>. Is the drawing wrong?</summary>

No. The `B` shows it is the second unit of a multi-unit part, and `U5A` is the first. On the Arduino Uno Rev3 schematic, U5A and U5B are the two op-amps in one LMV358 package. The package is one physical part with one footprint, and its supply pins may be drawn on one unit or in a separate one.
</details>

## Go deeper

**Draw it yourself.** Install KiCad, which is free and open source, and redraw the LED and button circuit. Run the design-rule check, then export the netlist and open the file in a text editor to see the nets. Then change the circuit (remove the pull-up, leave a pin unconnected) and read the errors it reports. The errors tell you what the tool considers a mistake.

**Read a real schematic.** Download the Arduino Uno Rev3 schematic linked in Sources. Apply the five steps without looking at any other document, and see how much of the board you can explain. Then check your reading against the datasheet of one IC on it.

**Build it.** Wire the LED and button circuit on a breadboard to a real Arduino Uno with a 330 Ω resistor, a 10 kΩ resistor and a push-button. The microcontroller chapter shows the code that reads the pin and drives the LED.

**Where this goes next.** The next chapter, on datasheets and part markings, teaches you to read the documents behind the part numbers on a schematic. Later, the chapter on printed circuit boards covers how a schematic becomes a layout, and the logic and synthesis chapters meet netlists of gates.
