---
title: Reading schematics
summary: What a schematic shows and leaves out, the symbols and conventions, a five-step method for reading an unfamiliar one, the sub-circuits you will see everywhere, and how a schematic becomes a netlist.
level: foundation
minutes: 20
format: lessons
prerequisites: [series-parallel-dividers]
needs:
  - series and parallel, and what a node is | series-parallel-dividers
  - what a resistor and an LED do | voltage-current-resistance
  - what a capacitor is | capacitors-rc-timing
reviewed: 2026-11-29
sources:
  - KiCad 9.0 Schematic Editor manual (wires, junctions, labels, power symbols, buses, no-connect flags, hierarchy, ERC, netlists) | https://docs.kicad.org/9.0/en/eeschema/eeschema.html
  - Arduino UNO Rev3 schematic (A000066, file UNO-TH_Rev3e) | https://docs.arduino.cc/resources/schematics/A000066-schematics.pdf
  - ATmega48A/PA/88A/PA/168A/PA/328/P data sheet DS40002061B (Microchip, 2020) | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Electronic symbol (symbol standards overview) | https://en.wikipedia.org/wiki/Electronic_symbol
  - Reference designator | https://en.wikipedia.org/wiki/Reference_designator
  - Netlist | https://en.wikipedia.org/wiki/Netlist
---

## Why this matters

Every board and reference design comes with a schematic. Reading one tells you what a board does and whether your circuit matches it. It is also practice for chip work: chip-design tools turn a design into a **netlist**, the same list of parts and connections a schematic stores. The last lesson writes one.

## What you will be able to do

- Tell what connects to what: wires, dots, names and power symbols.
- Read an unfamiliar schematic with a five-step method.
- Spot common sub-circuits, and write a small circuit as a netlist.

## A schematic shows connections, not places

A schematic says which pins are joined. It does not say where parts sit on the board. Drag the parts around: the drawing changes, the netlist does not.

```figure
id: schematic-connectivity
kind: interactive
what: A small schematic on a sheet: R1 (330 Ω) and an LED D1 in series from a +5V symbol to a ground symbol, and C1 (100 nF) from +5V to ground. Every part and both symbols can be dragged anywhere; the wires re-route, wires of one net share a colour, and junction dots mark where a net branches. A panel shows the netlist (+5V: C1.1 R1.1; no name: D1.A R1.2; GND: C1.2 D1.K) and read-outs count the moves and the wire crossings. Buttons switch between a tidy layout (supply at the top, ground at the bottom) and a messy one with crossings.
teaches: A schematic records connectivity only. Any arrangement of the same parts and wires is the same circuit; layout conventions only make it easier to read.
```

<details class="more"><summary>More detail: what a schematic leaves out, and good layout</summary>

A **schematic** shows which pin of which part connects to which other pins, and the values of the parts. It does not show where the parts are on the board, how long the wires are, how big the parts are or how the signals are routed. A resistor drawn next to a chip may be on the other side of the board. That is the job of a different document, the PCB layout.

So you read a schematic for its **nets**: sets of points joined together, all at the same voltage. Two pins are connected if they are on the same net, whether a drawn wire joins them or a shared name does.

Convention gives schematics a reading order: inputs on the left, outputs on the right, positive supplies at the top and ground at the bottom, so signals flow left to right and current flows downward. A well-drawn schematic groups parts by function (power, clock, USB, the main chip, connectors), labels every important net, and has a title block with name, revision and date.

Many real schematics break these rules. The Arduino Uno Rev3 schematic is a single A3 sheet with a grid reference around the border (columns 1 to 8, rows A to E). It places power circuitry at the top, the USB chip on the left, the main microcontroller in the middle and the headers on the right, and signals go in several directions. Use the convention as a starting guess. The border grid helps: a note such as "see 3D" means "look in column 3, row D".

</details>

## A dot connects, a crossing does not

Two wires that cross are joined only if a dot sits on the crossing. A wire that ends on another always connects. Click the crossings to add or remove dots.

```figure
id: junction-vs-crossing
kind: interactive
what: Three small drawings side by side. Left: two wires crossing with a junction dot, one net NET1 (A, B, C, D). Middle: two wires crossing with no dot, two nets NET1 (A, B) and NET2 (C, D). Right: one wire ending on the middle of another, one net NET1 (A, B, C). Each crossing point can be clicked to add or remove its dot, and the net names and colours update; hovering a wire lights its whole net.
teaches: The junction dot rule, and that a crossing alone never connects two wires.
```

<details class="more"><summary>More detail: tools and older drawings</summary>

The KiCad manual says it directly: "Only wire ends create connections; if a wire crosses the middle of another wire, a connection will not be made". Junction dots are added automatically where a wire starts or ends on top of another wire.

Older hand-drawn schematics sometimes use a small hop (a bump) at a crossing to show there is no connection, but the dot rule is the dependable one. If a drawing has crossings and no dots at all, look for a note about its convention in the legend or title block.

</details>

## Names connect, too

Pins can also be joined by name. Two labels with the same name are one net, and every ground symbol is the same ground. One wrong character makes a new net.

```figure
id: net-labels-connect
kind: interactive
what: Two sheets side by side with no wire between them. Sheet 1 holds U1, a microcontroller; sheet 2 holds U2, a sensor. Each chip's VCC pin ends on a +3V3 power symbol, its GND pin on a ground symbol, and its SDA and SCL pins on labels. Clicking a label cycles it between a global label (flag shape), a local label (plain text on the wire) and a typo (SDA1). A netlist panel lists the nets; nets with only one pin turn red.
teaches: The same name on global labels or power symbols is one net on every sheet; a local label connects only on its own sheet, and a misspelt name is a separate net.
```

<details class="more"><summary>More detail: labels, ground, buses and sheets</summary>

**Net labels.** Two points with the same label are on the same net. Many tools distinguish a *local* label, which connects only within one sheet, from a *global* label, which connects everywhere in the design. In KiCad a net can have only one name, and two different labels on the same net are an error that the checker reports.

**Power symbols.** Symbols such as `+5V` and `GND` work as global labels: in KiCad, two power symbols with the same value connect anywhere in the schematic. That is why a schematic has no wires back to a battery.

**Ground symbols.** Signal (or circuit) ground is the 0 V reference of the circuit. Chassis ground is the metal enclosure, and earth ground is the building's protective earth. Shapes vary between tools and companies, so rely on the name beside the symbol and the legend. The different grounds may or may not be joined on the board, and the schematic has to say so. In this course, "ground" is the 0 V reference unless noted.

**Buses.** A bus is a group of related nets drawn as one thick line. KiCad names a bus `DATA[0..7]`, while Verilog writes `DATA[7:0]`. In KiCad, bus entries (the 45-degree stubs) are graphical only: the label on the stub makes the connection, so `DATA3` joins the `DATA3` net and nothing else. A pin cannot connect directly to a bus.

**Hierarchical sheets.** A sheet symbol stands for a whole sub-schematic, with pins that match labels inside it. In KiCad each sheet is its own file. Read the top sheet for the block structure, then open a sheet when you need the detail.

**No-connect markers.** A small cross on a pin means it is left unconnected on purpose. Without one, an unconnected pin is likely a mistake, and the checker complains.

</details>

## Symbols: find which end is which

What matters in a symbol is the end that differs: the LED's bar (its cathode, the side current leaves by) or the capacitor's + mark. Beside each sit its name (`R4`) and value (`10K`). A letter can stand in for the decimal point: `4K7` is 4.7 kΩ and `2u2` is 2.2 µF.

*Preview:* the sheet also holds parts taught later: [diodes](#/chapter/diodes-leds), [transistors and MOSFETs](#/chapter/transistors-bjt-mosfet), the [op-amp](#/chapter/op-amps-analog-basics) and the crystal, which sets a chip's clock ([microcontrollers](#/chapter/microcontrollers-arduino)). For now, learn the parts you know.

```figure
id: symbol-sheet
kind: interactive
what: A grid of 21 symbol tiles: resistor (US zig-zag and IEC rectangle), capacitor and polarised capacitor, inductor, diode, LED, Zener, NPN and PNP transistors, N-channel and P-channel MOSFETs, op-amp, switch, crystal, connector, fuse, signal, chassis and earth ground, and a supply rail. Pin names that are easy to confuse are in blue (anode and cathode, base collector and emitter, gate drain and source). Hovering or tapping a tile enlarges it and lights up in orange the part of the symbol that tells its ends apart.
teaches: A single page of symbols to compare against when reading, with the pin names that are easy to confuse.
```

<details class="more"><summary>More detail: symbols, designators, values, pins</summary>

The symbols are standardised by more than one standard. Wikipedia names IEC 60617 as the current international standard, and says IEEE 315 (also known as ANSI Y32.2) was inactivated without replacement in 2019, so you will see both styles. The best-known difference is the resistor: a zig-zag in the US style, a plain rectangle in the IEC style.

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

**Reference designators.** Every part has a letter and a number such as `R4`, `C7`, `U2`, `D1`. Common practice: R resistor, C capacitor, L inductor, D diode, Q transistor, U integrated circuit, J connector, SW switch, F fuse, X or Y crystal. Wikipedia notes that practice does not always follow the standards.

**Multi-unit parts** get a trailing letter. On the Uno Rev3 schematic the op-amp chip is drawn as two units, `U5A` and `U5B`, and a resistor network as `RN1A`, `RN1B` and so on. Units can sit far apart, so use the designator to find them all.

**Values.** A letter often stands in for the decimal point: `4K7` is 4.7 kΩ and `2u2` is 2.2 µF. n is nano, u or µ is micro, p is pico.

**IC pin numbers** match the physical package. On the ATmega328P's 28-pin DIP, pin 1 is PC6 (which carries the reset function), pins 7 and 8 are VCC and GND, pins 9 and 10 the crystal connections, and pin 20 is AVCC. The pin positions on a symbol usually follow function, not the package.

**Hidden power pins.** Many symbols leave out the supply pins, or draw them as a separate unit. The KiCad manual advises against invisible power pins, because the connection happens without being drawn. A chip with no visible supply pins is not necessarily unpowered, nor necessarily powered: check the symbol's pin list, and on a real board check the supply pins with a meter.

</details>

## Read any schematic in five steps

Find power and ground, the inputs and outputs, the main chip, the small sub-circuits; then trace one signal end to end. It works even on the crowded Arduino Uno sheet.

```figure
id: uno-schematic-annotated
kind: interactive
what: A simplified redraw of the Arduino Uno Rev3 schematic (UNO-TH_Rev3e, one A3 sheet) with its border grid (columns 1 to 8, rows A to E). Numbered circles 1 to 5 sit on the regions each step looks at: the power section (DC jack, D1, regulators U1 and U2, +5V and +3V3), the inputs and outputs (USB connector, headers), the two ICs (ZU4, ATMEGA328P-PU, and U3, ATMEGA16U2-MU), the sub-circuits (resonator, crystal, reset, decoupling, LED indicators), and the signal IO13 traced to pin 19 (PB5). Clicking a circle or step button lights that region and explains it.
teaches: How the five steps divide a real schematic into regions, and how a crowded drawing yields to the method.
```

<details class="more"><summary>More detail: the Uno read-through</summary>

1. **Find power and ground.** Locate the supply rails (`+5V`, `+3V3`, `VIN`, `GND`) and trace where they come from: a connector, a battery, a regulator.
2. **Find the inputs and outputs.** Connectors, switches and sensors on one side; LEDs, motors and output headers on the other.
3. **Find the main IC.** The biggest box, or the one most pins attach to. Read its part number, then open its datasheet.
4. **Identify the sub-circuits.** Group the small parts into blocks you recognise (the next lesson lists them).
5. **Trace one signal end to end.** Follow an input through every part until it leaves, and write down each part and net you cross.

On the Uno Rev3 schematic, step 1 finds `VIN` after a diode `D1` from the DC jack, a regulator `U1` whose output is the `+5V` rail, and a second regulator `U2` producing `+3V3`. Step 2 finds the USB connector, the DC jack and the reset switch on the input side, and the header sockets for digital pins 0 to 13 and analog sockets `AD0` to `AD5` on the output side. Step 3 finds `ZU4` (ATMEGA328P-PU), the main controller, and `U3` (ATMEGA16U2-MU), which handles USB. Step 4 finds the 16 MHz resonator at the 328P's clock pins, the reset switch with a pull-up on the reset pin, and 100 nF capacitors by the supply pins. Step 5 can follow a header pin such as `IO13` to pin 19 of the 328P, which is PB5 in the datasheet.

</details>

## Nine small circuits you will see everywhere

Most of a schematic is built from a few small blocks. Learn their shapes, and a big drawing breaks into named pieces around the main chip.

Six use parts you know: the divider, RC filter, pull-up with a button, decoupling capacitor, LED with resistor and reset circuit. *Preview:* the transistor switch and level shifter belong to [the transistor chapter](#/chapter/transistors-bjt-mosfet), the crystal to [microcontrollers](#/chapter/microcontrollers-arduino). For now, learn only their shapes.

```figure
id: subcircuit-gallery
kind: interactive
what: A gallery of nine small schematics, each labelled: voltage divider (R1 over R2, output from the middle), RC filter (R in series, C to ground), pull-up with a button (10 kΩ to +5V, button to ground), decoupling capacitor (100 nF from VCC to GND beside an IC), LED with series resistor, NPN transistor switch (base resistor, load to +5V), crystal with two 22 pF capacitors on XTAL1 and XTAL2, reset circuit (10 kΩ pull-up, button to ground) and a MOSFET level shifter between 3V3 and 5V. Hovering a tile explains its tell; a "Test yourself" mode hides the names.
teaches: The nine shapes by sight, so a large schematic can be broken into blocks at a glance.
```

<details class="more"><summary>More detail: what each one does</summary>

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

On the Uno Rev3 schematic, the USB chip has a crystal circuit with two 22 pF capacitors and a 1 MΩ resistor around a 16 MHz crystal, while the main chip uses a three-terminal ceramic resonator labelled `CSTCE16M0V53-R0 16MHZ` in place of a crystal and two capacitors. Both are clock circuits, drawn differently.

</details>

## Read one in full, then write its netlist

A button with a pull-up and an LED with its resistor. Read it in five steps, then see it as a netlist, the text a board tool reads.

```figure
id: led-button-schematic
kind: interactive
what: The LED and button circuit with a 5V rail at the top and GND at the bottom. Left: R2 (10 kΩ) from 5V to net BTN, which goes to pin D2 of the board U1, and SW1 from BTN to GND. Right: pin D13 drives net LED_DRV into R1 (330 Ω), then net LED_A into the anode of the LED D1, cathode to GND, with 9.1 mA marked. A probe can be dragged onto any wire to light its whole net and read its voltage; SW1 can be clicked to press it (D2 reads 0, R2 carries 0.5 mA). Buttons walk the five reading steps, and a panel shows the same circuit as a five-net netlist.
teaches: How a small real circuit is read from rails to inputs to outputs, with pull-up and series resistor identified, and how the drawing maps to a netlist.
```

<details class="more"><summary>More detail: the numbers and the netlist</summary>

The parts: `U1`, the board, with pins `5V`, `GND`, `D2` (an input) and `D13` (an output); `R2`, 10 kΩ from `5V` to `D2`; `SW1`, a push-button from `D2` to `GND`; `R1`, 330 Ω from `D13` to the LED's anode; `D1`, an LED with its cathode to `GND`.

**The button.** With `SW1` open, no current flows in `R2`, so `D2` sits at 5 V (apart from tiny input leakage). With `SW1` closed, `D2` is at 0 V, and `R2` carries 5 V / 10 kΩ = 0.5 mA, which dissipates 5 V × 0.5 mA = 2.5 mW. The button is **active low**: pressed reads 0, released reads 1.

**The LED.** For a red LED a common rule of thumb is a drop of about 2 V (the real drop depends on colour and current). The current is (5 V − 2 V) / 330 Ω = 9.1 mA. For 10 mA you would need 3 V / 10 mA = 300 Ω, and the nearest standard value is 330 Ω. That is below the 20 mA the Arduino Uno's tech specs list as the recommended DC current per I/O pin.

**The internal pull-up.** The ATmega328P's internal pull-ups could replace `R2`; the datasheet gives 20 kΩ minimum and 50 kΩ maximum (DS40002061B, Table 30-1). A press would then carry between 5 V / 50 kΩ = 0.10 mA and 5 V / 20 kΩ = 0.25 mA. The external 10 kΩ gives a better-defined high, but uses five times the current of a 50 kΩ pull-up.

**The netlist.** A netlist, in its simplest form, lists the components and the nodes they connect to. Here each net is listed with its pins, as `part.pin`:

```text
net 5V       : U1.5V   R2.1
net BTN      : R2.2    SW1.1   U1.D2
net GND      : U1.GND  SW1.2   D1.K
net LED_DRV  : U1.D13  R1.1
net LED_A    : R1.2    D1.A
```

The other common form lists each part with its nets, such as the SPICE-style line `R1 LED_DRV LED_A 330`; both carry the same information. To check one: no net may have only one pin, and every pin must appear once. `U1` appears four times and the four other parts twice each, so 4 + 4 × 2 = 12 entries, and the five nets hold 2 + 3 + 3 + 2 + 2 = 12.

</details>

## Common mistakes

- **Reading position as connection.** Only wires and names connect.
- **Missing the dot.** A crossing without one is not a connection.
- **Missing a name.** Matching global labels are one net; a typo (`SDA1`) makes two.
- **Reversing polarity.** Check the LED's bar, the capacitor's `+` mark and pin 1.
- **Forgetting power.** Every chip's supply pins must reach a supply, even when the symbol does not draw them.
- **Floating inputs.** An unconnected input reads at random. Tie it through a resistor to the supply (high) or ground (low), or, if unused on purpose, mark it with a no-connect cross.

## Check yourself

<details><summary>1. In a schematic, a line labelled <kbd>SDA</kbd> leaves a microcontroller on sheet 1, and a line labelled <kbd>SDA</kbd> enters a sensor on sheet 2, with no wire between them. Are they connected? What if one is labelled <kbd>SDA</kbd> and the other <kbd>SDA1</kbd>?</summary>

If the labels are global, the two are on the same net, because the same name means the same net. If the labels are local, they are not connected, because a local label connects only on its own sheet. `SDA` and `SDA1` are different names and so different nets: one wrong character makes a new net, a common typo that a design checker may not catch when both nets have other connections.
</details>

<details><summary>2. A designer writes <kbd>4K7</kbd> next to R3 and <kbd>2u2</kbd> next to C5. What are the values, and how would the same parts be written on a drawing that uses prefixes with a decimal point?</summary>

`4K7` is 4.7 kΩ, with the K in the place of the decimal point, and `2u2` is 2.2 µF. With a decimal point they would be 4.7K (or 4.7 kΩ) and 2.2u (or 2.2 µF).
</details>

<details><summary>3. In the worked example the button is pressed while <kbd>D2</kbd> is read by the microcontroller. If the pull-up were 4.7 kΩ instead of 10 kΩ, what current flows through the button when pressed, and what is the power in the resistor?</summary>

The current is 5 V / 4.7 kΩ = 1.06 mA. The power in the resistor is 5 V × 1.06 mA = 5.3 mW, which is about 2.1 times the 2.5 mW with 10 kΩ. A lower pull-up gives a stiffer high level, with more current and power when the button is down.
</details>

<details><summary>4. An LED with a 2 V drop is driven from a 3.3 V pin through a resistor. You want about 5 mA. What resistor, and which standard value is nearest if the shop stocks 220 Ω and 270 Ω? What current does that value give?</summary>

R = (3.3 V − 2 V) / 5 mA = 260 Ω. Of 220 Ω and 270 Ω (two of the E12 standard values), 270 Ω is the nearest. The current is 1.3 V / 270 Ω = 4.8 mA. With 220 Ω it would be 5.9 mA. The 2 V drop is a rule of thumb, and the real current depends on the LED.
</details>

<details><summary>5. In the sub-circuit gallery, a 10 kΩ resistor runs from a signal to +5V, and a button from the same signal to ground. What is this block called, and what voltage does the signal sit at with the button released and pressed?</summary>

It is a pull-up with a button. Released, no current flows through the resistor, so there is no voltage across it and the signal sits at 5 V. Pressed, the button joins the signal to ground, so it reads 0 V, and the resistor carries 5 V / 10 kΩ = 0.5 mA. Without the resistor, the released signal would float and read at random.
</details>

<details><summary>6. In the first drawing (R1 and an LED D1 in series from +5V to ground, and C1 from +5V to ground), how many nets are there, and which pins does each hold? Does dragging C1 to the far corner of the sheet change the answer?</summary>

Three nets: `+5V` holds C1.1 and R1.1; the unnamed net between the resistor and the LED holds R1.2 and D1.A; `GND` holds C1.2 and D1.K. Dragging C1 changes nothing, because a schematic records connections, not places: the wires re-route but every pin stays on the same net.
</details>

## Go deeper

**Draw it yourself.** Redraw the LED and button circuit in KiCad (free). Run the electrical rules check, export the netlist and read it. Then leave a pin unconnected and read the errors.

**Read a real one.** Download the Arduino Uno Rev3 schematic (under Sources) and apply the five steps before reading anything else.

**Build it** on a breadboard with an Arduino Uno, a 330 Ω resistor, a 10 kΩ resistor and a push-button.

**Next chapter:** datasheets and part markings, the documents behind the part numbers on a schematic.
