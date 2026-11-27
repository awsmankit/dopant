---
title: Reading datasheets and part markings
summary: How a datasheet is organised, which numbers are guarantees and which are not, how to decode part numbers, markings, colour codes and packages, and how to use thermal data, with worked reads of real parts.
level: foundation
minutes: 40
prerequisites: [reading-schematics]
reviewed: 2026-11-27
sources:
  - Understanding and Interpreting Standard-Logic Data Sheets (Texas Instruments application report SZZA036C, 2016) | https://www.ti.com/lit/an/szza036c/szza036c.pdf
  - Semiconductor and IC Package Thermal Metrics (Texas Instruments application report SPRA953D, 2024) | https://www.ti.com/lit/an/spra953d/spra953d.pdf
  - 2N3903, 2N3904 General Purpose Transistors data sheet, Rev 9 (onsemi, 2021) | https://www.onsemi.com/pdf/datasheet/2n3903-d.pdf
  - 1N4148 Small Signal Fast Switching Diodes, Rev 1.6 (Vishay, 2024) | https://www.vishay.com/docs/81857/1n4148.pdf
  - 1N4001 to 1N4007 1.0A Rectifier data sheet DS28002 (Diodes Incorporated, 2024) | https://www.diodes.com/assets/Datasheets/ds28002.pdf
  - 1N4001 to 1N4007 General Purpose Plastic Rectifier, doc 88503 (Vishay, 2020) | https://www.vishay.com/docs/88503/1n4001.pdf
  - ATmega48A/PA/88A/PA/168A/PA/328/P data sheet DS40002061B (Microchip, 2020) | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - GRM31CR71E475KA88 chip monolithic ceramic capacitor reference sheet (Murata, 2016) | https://pim.murata.com/asset/pim4/ceramicCapacitorSMD/GRM31CR71E475KA88-01-EN_PDF_CERAMICCAPACITORSMD
  - IEC 60062:2016 marking codes for resistors and capacitors (free preview) | https://cdn.standards.iteh.ai/samples/20940/4ae014b83a7c49adb888d27fd4b35b6b/IEC-60062-2016.pdf
  - JEDEC (part-number registration and package outlines) | https://en.wikipedia.org/wiki/JEDEC
  - Aluminum Electrolytic Capacitors introduction, doc 28356 (Vishay, 2026), tolerance letter codes and polarity marking | https://www.vishay.com/docs/28356/alucapsintrobcc.pdf
---

## Why this matters

A datasheet is the contract between a component maker and you. It says what the part does, what it must never be asked to do, and what the maker will guarantee. Every circuit, from a blinking LED to a data-centre accelerator board, depends on numbers taken from datasheets, and nearly every hardware failure that was "not supposed to happen" traces back to a number that was read wrongly or not read at all.

Reading them well is a specific skill. The numbers in a datasheet come in grades: some are limits you must never cross, some are conditions the part is promised to work under, some are measured guarantees and some are only typical. The same table can hold all four, and the test conditions in the next column change what each number means.

The skill scales directly into chip work. An AI accelerator's board is built from datasheet parts (regulators, memory, clock chips, connectors). HBM stacks, SerDes and standard-cell libraries have their own spec documents with the same grades: minimum, typical, maximum, over stated conditions. A chip designer reads the standard-cell library timing tables in a later chapter in exactly the same spirit.

## What you will be able to do

- Navigate a datasheet in reading order and find any number in a minute.
- Distinguish absolute maximum ratings, recommended operating conditions, guaranteed specifications and typical values, and know which to design with.
- Read a graph with log axes and a family of curves, and a table with footnotes.
- Decode part numbers, date codes, resistor and capacitor value codes and the resistor colour code.
- Recognise the common packages, find pin 1, and read a land pattern.
- Use thermal resistance and derating to check whether a part will overheat.
- Run a short checklist before powering a circuit built around a new part.

## Core ideas

### The anatomy of a datasheet, in reading order

Manufacturers organise datasheets differently, but the contents are similar. Texas Instruments' application report on reading its logic datasheets lists the usual sections in order, and the order is a good reading path:

1. **Front page.** The title, a list of features, applications, a short description, and a table of available packages with body sizes. Read this first to confirm the part is what you think it is.
2. **Revision history.** What changed and when. Check that you have the latest revision.
3. **Pin configuration and functions.** A diagram of the pins for each package, and a table that says what each pin does and whether it is an input, output or power pin.
4. **Specifications.** In order: absolute maximum ratings, ESD ratings, recommended operating conditions, thermal information, electrical characteristics, timing requirements, switching characteristics and typical characteristics (graphs).
5. **Parameter measurement information.** The test circuits and waveforms behind the numbers.
6. **Detailed description.** A functional block diagram, how the features work and the operating modes.
7. **Application and implementation.** Typical application circuits, design requirements and worked design procedures.
8. **Power supply recommendations and layout.** Decoupling advice and board layout guidelines.
9. **Device and documentation support, then mechanical, packaging and ordering information.** Package drawings, land patterns and the table of orderable part numbers.

Some datasheets have an **errata** document as well. The ATmega328P datasheet (Microchip DS40002061B) says its errata content "has been moved to a separate document", so a complete reading includes that document. Errata are known departures from the datasheet, found after release. Check for one before trusting a chip that is new to you.

```figure
id: datasheet-anatomy
kind: diagram
what: A page-thumbnail strip of a generic datasheet laid out left to right in reading order, each thumbnail labelled and coloured by purpose. Front page (features, description, package table); pin configuration; specifications block subdivided into absolute maximum ratings (red), recommended operating conditions (amber), electrical characteristics (green), timing (blue), typical characteristics graphs (grey); detailed description with block diagram; application circuit; layout; package drawing and ordering table. Arrows show the path a reader follows for a first read (front page, pinout, abs max, recommended conditions, electrical characteristics, application) and a dotted path for the later detailed read.
teaches: Where each kind of information lives, and a first-read path through a long document.
```

### Four grades of number

The most important distinction in a datasheet is between four kinds of numbers, and the same parameter can appear as more than one.

| Grade | Where it appears | What it means | How to use it |
|---|---|---|---|
| **Absolute maximum rating** | "Absolute maximum ratings" table | A stress limit. Beyond it the part may be permanently damaged. The datasheet says functional operation at these conditions is not implied, and long exposure may affect reliability | Never design to be near it. Check your worst case, including start-up and fault conditions, stays inside |
| **Recommended operating condition** | "Recommended operating conditions" table | The conditions your circuit should provide for the part to work as specified. TI says the limits here are used as test conditions for the other tables | Design inside this range |
| **Guaranteed specification** | "Electrical characteristics", "Timing requirements" (minimum and maximum columns) | The maker promises every part meets it, under the stated conditions | Design with these, using the worst case column |
| **Typical value** | The "typ" column, and the graphs | What a typical part does, usually at 25 °C and a stated supply voltage. No promise | Use for a first estimate and to understand behaviour, never for a guarantee |

Here is the difference in a real datasheet. The ATmega328P datasheet (Microchip DS40002061B) has these absolute maximums: voltage on any pin except RESET from −0.5 V to VCC + 0.5 V, a maximum operating voltage of 6.0 V, 40.0 mA of DC current per I/O pin and 200.0 mA through the VCC and GND pins. Its operating conditions are different: a supply range of 1.8 V to 5.5 V, and a speed that depends on the supply voltage. The 40 mA figure is a stress rating, not a drive capability. A circuit that routinely pulls 40 mA from a pin is outside what the part is specified to do. The Arduino Uno's own tech spec lists 20 mA as the recommended DC current per I/O pin.

Typical and maximum values can be far apart. In the datasheet's DC characteristics for the ATmega328P (Table 29-8) the supply current when running at 8 MHz and 5 V is 5.2 mA typical and 9 mA maximum, and the footnote says "Typical values at 25C. Maximum values are test limits in production." A power budget built on the typical figure would underestimate the guaranteed worst case by 42 % (5.2 / 9 = 0.58, so the typical is 58 % of the maximum). Budget with the maximum.

Some parameters have no typical column at all. The onsemi 2N3904 datasheet's electrical characteristics table has only minimum and maximum columns, and the Vishay 1N4148 forward voltage is given only as a maximum of 1 V at a forward current of 10 mA. When a typical is missing, the graph may be the only place to see what a part usually does, and then you are reading a typical-only curve and should say so.

### Conditions are part of the number

A specification without its test conditions is incomplete. "DC current gain 100 to 300" means nothing until you read "IC = 10 mA, VCE = 1.0 V". The same transistor at IC = 100 mA has a minimum gain of 30. The conditions are in the table's second column or in a line above it, and the footnotes at the bottom add more: the 2N3904 table's note 2 says the values are measured with a pulse test, a pulse width of at most 300 µs and a duty cycle of at most 2 %, so the part does not heat up during the measurement.

Always read three things beside a number: the temperature (usually 25 °C unless stated; the table heading often says "TA = 25°C unless otherwise noted"), the supply voltage and load, and any footnote. A figure quoted at 25 °C may be quite different at 85 °C. The 1N4148's reverse leakage current is at most 25 nA at a reverse voltage of 20 V and 25 °C, and at most 50 µA at the same voltage with the junction at 150 °C. That is a factor of 50 × 10<sup>−6</sup> / 25 × 10<sup>−9</sup> = 2000 between the two rows.

### Temperature ranges and grades

Parts come in grades. The ATmega328P datasheet's ordering table lists ATmega328P-PU with an industrial range of −40 °C to 85 °C and ATmega328P-PN with an industrial range of −40 °C to 105 °C, both in the same 28-pin DIP package. The extra suffix letter bought a wider range. The same datasheet lists −55 °C to +125 °C as an absolute maximum operating temperature, which is a stress rating and not an operating range. The temperature range you can design to is the one in the specification tables and the ordering table, not the absolute maximum. Commercial, industrial, automotive and military grades usually cover different ranges, and the grade you buy decides which datasheet column applies.

### Reading a graph

The typical-characteristics section holds graphs, and each one answers a question the table cannot. Three habits matter.

- **Read the axes first.** Is each axis linear or logarithmic? On a log axis, equal spacing means equal ratios, not equal steps. A graph that looks like a straight line on log-log axes is a power law.
- **Read the legend and the conditions.** A family of curves has one curve per value of a third variable, such as temperature or current. The Vishay 1N4148 datasheet's Figure 1 plots forward voltage against junction temperature with a separate curve for each forward current (0.1 mA, 1 mA, 10 mA and 100 mA). The curves show that the forward voltage depends strongly on the current and falls as the temperature rises. The "0.7 V per silicon diode" figure you may have heard is a rule of thumb for a mid-range current, not a datasheet value.
- **Know what the graph is.** Curves are typical (or sometimes typical and a limit) and are not guaranteed, unless the caption says otherwise. Reading a value off a graph is accurate to a few percent of the axis at best.

### Part numbers, markings and codes

**Part numbers.** A part number encodes information, and reading it saves a lot of time. The JEDEC part-number scheme counts p-n junctions in the first digit, which is why 1N parts are diodes and 2N parts are transistors, as the JEDEC page notes. So `1N4148` is a diode, and `2N3904` is a transistor. Beyond that the number is arbitrary. Manufacturers add suffixes for package, packaging or grade. The onsemi datasheet lists `2N3904` (bulk), `2N3904G` (the G means Pb-free), `2N3904RLRA` (tape and reel) and `2N3904RLRAG` (both). The Vishay 1N4148 sheet lists the ordering codes `1N4148-TAP` and `1N4148TR`, and gives the marking on the part as `V4148`.

The ATmega328P datasheet's ordering table shows how a suffix works. `ATmega328P-PU` is in package 28P3 (28-lead, 0.300 inch wide, skinny plastic dual in-line package, SPDIP) and industrial range −40 °C to 85 °C. `ATmega328P-AU` is in package 32A (32-lead thin quad flat package, TQFP). The letter `R` at the end (for example `-AUR`) means tape and reel, the table's note 5. The decoding is local to each manufacturer, so always check the ordering table of the datasheet and never guess from a pattern on another part.

The Murata ceramic capacitor `GRM31CR71E475KA88` has the maker's part-number system laid out in the reference sheet, one field at a time:

| Field | Value | Meaning (from the Murata sheet) |
|---|---|---|
| Series | GRM | Chip monolithic ceramic capacitor |
| Length and width code | 31 | 3.2 mm × 1.6 mm (±0.2 mm) |
| Thickness code | C | 1.6 mm ±0.2 mm |
| Temperature characteristic | R7 | X7R: −15 % to +15 % from −55 °C to 125 °C |
| Rated voltage | 1E | DC 25 V |
| Capacitance | 475 | 47 × 10<sup>5</sup> pF = 4.7 µF |
| Tolerance | K | ±10 % |
| Control code | A88 | Murata's internal code |
| Packaging | L | 180 mm reel, 2000 pieces |

The sheet also lists the size as 1206, the EIA name for that body size. You will not memorise these codes. What matters is to know that every field exists, and that the maker's own sheet decodes it.

**Date codes and top markings.** Small parts carry a short top marking. The onsemi 2N3904 datasheet shows `2N 390x YWWG G` with the key "x = 3 or 4, Y = Year, WW = Work Week, G = Pb-Free Package". IEC 60062 also defines letter codes for month and year, but manufacturers often use their own, so the datasheet's marking section is the authority. Date codes tell you when a part was made, which matters for traceability and when you are checking for counterfeits.

**Value codes for resistors and capacitors.** Three systems cover most parts.

- **The RKM code (IEC 60062).** A letter replaces the decimal point and marks the multiplier: R for ×1, K for ×10<sup>3</sup>, M for ×10<sup>6</sup> and G for ×10<sup>9</sup>. So `4K7` is 4.7 kΩ, `1M0` is 1 MΩ, `4R7` is 4.7 Ω, `100K` is 100 kΩ. The standard's tables give `33K2` for 33.2 kΩ.
- **Three- and four-digit numeric codes.** Surface-mount resistors are often marked with significant digits followed by a digit giving the power of ten of the multiplier. `103` is 10 × 10<sup>3</sup> = 10 kΩ, `473` is 47 kΩ, `4R7` is 4.7 Ω, and the four-digit `1002` is 100 × 10<sup>2</sup> = 10 kΩ. IEC 60062 calls the three-character system applicable to values from an E series up to E24, because it can express only two significant digits.
- **Capacitor codes.** The same three-digit idea in picofarads: `104` is 10 × 10<sup>4</sup> pF = 100,000 pF = 100 nF. The Murata sheet's `475` is 47 × 10<sup>5</sup> pF = 4.7 µF. A capacitor tolerance letter follows the value: `K` is ±10 % and `M` is ±20 %, as in the Murata sheet and in the marking section of Vishay's electrolytic capacitor guide, which also lists T (−10/+50 %) and Q (−10/+30 %) for electrolytics.

**The resistor colour code.** Through-hole resistors carry coloured bands. The table is from IEC 60062:2016, Table 1.

| Colour | Digit | Multiplier | Tolerance |
|---|---|---|---|
| Black | 0 | ×1 | not used |
| Brown | 1 | ×10 | ±1 % |
| Red | 2 | ×100 | ±2 % |
| Orange | 3 | ×1 k | ±0.05 % |
| Yellow | 4 | ×10 k | ±0.02 % |
| Green | 5 | ×100 k | ±0.5 % |
| Blue | 6 | ×1 M | ±0.25 % |
| Violet | 7 | ×10 M | ±0.1 % |
| Grey | 8 | ×100 M | ±0.01 % |
| White | 9 | ×1 G | not used |
| Gold | – | ×0.1 | ±5 % |
| Silver | – | ×0.01 | ±10 % |
| none | – | – | ±20 % |

The reading rule, from the same standard: the first band is the one nearest an end of the body. With four bands, the first two are digits, the third is the multiplier and the fourth, the last and wider one, is the tolerance. With five bands, three digits come first. A sixth band, if present, is the temperature coefficient. The standard gives these examples: violet-green-yellow-gold is 75 × 10<sup>4</sup> = 750 kΩ ±5 %; red-yellow-white-orange-brown is 249 × 10<sup>3</sup> = 249 kΩ ±1 %; and blue-grey-red with no tolerance band is 68 × 10<sup>2</sup> = 6.8 kΩ ±20 %. For a common case, brown-black-orange-gold is 10 × 10<sup>3</sup> = 10 kΩ ±5 %.

Be careful with colour charts from the internet, which are not always consistent with the standard (some omit colours or give different tolerances for orange, yellow and grey). The table above is the standard's. Colours are also hard to tell apart on small, faded or lit-wrong parts, so measure a resistor with a multimeter if it matters.

```figure
id: resistor-colour-code
kind: table-visual
what: A resistor body drawn four times, one above the other, with coloured bands and a decode line beside each. 1) violet, green, yellow, gold: 75 x 10^4 = 750 kOhm +/-5 %. 2) brown, black, orange, gold: 10 x 10^3 = 10 kOhm +/-5 %. 3) yellow, violet, red, gold: 47 x 10^2 = 4.7 kOhm +/-5 %. 4) red, yellow, white, orange, brown (five bands): 249 x 10^3 = 249 kOhm +/-1 %. Beside them, the colour table from the chapter with each colour swatch.
teaches: How to read bands from the end nearest the first band, which band is the multiplier, and which is the tolerance.
```

```figure
id: part-number-decode
kind: diagram
what: The Murata part number GRM31CR71E475KA88 written large with brackets under each field (GRM, 31, C, R7, 1E, 475, K, A88) and a callout per field giving its meaning from the table (series; 3.2 x 1.6 mm; thickness 1.6 mm; X7R -15/+15 percent from -55 to 125 C; 25 V; 47 x 10^5 pF = 4.7 uF; +/-10 percent; control code). Below it, ATmega328P-PU with brackets for the device, package 28P3 and industrial range -40 to 85 C, and 2N3904RLRAG with brackets for the device, tape-and-reel and Pb-free suffixes.
teaches: That part numbers are structured, that each maker documents its own scheme, and how to decode three of the kinds you will meet.
```

### Packages and footprints

A **package** is the housing around a die. Its outline determines how it is mounted and what it needs on the board. The common ones:

| Package | Mounting | What it looks like | Pitch and notes |
|---|---|---|---|
| DIP (dual in-line package) | Through-hole | Two parallel rows of pins | 0.1 in (2.54 mm) pin spacing, with rows 0.3 in or 0.6 in apart. The ATmega328P comes in a 28-pin, 0.300 in wide version (SPDIP) |
| TO-92 | Through-hole | A plastic half-cylinder with three leads | Small transistors such as the 2N3904. The pin order differs between parts, so check the datasheet |
| DO-35 | Through-hole | A small glass or plastic cylinder with two axial leads | Small-signal diodes such as the 1N4148 (Vishay lists the case as DO-35). The cathode is marked by a band, black on the Vishay part |
| SOIC (small-outline IC) | Surface-mount | Like a DIP with bent-out "gull-wing" leads on two sides | 1.27 mm pitch |
| QFP (quad flat package, TQFP is the thin version) | Surface-mount | Gull-wing leads on all four sides | The ATmega328P 32A is a 32-lead TQFP |
| QFN (quad flat no-leads) | Surface-mount | Pads on the underside and edges, no leads; often a metal pad in the middle for heat | The ATmega328P's 32M1-A has a 0.50 mm lead pitch and the datasheet says the bottom pad should be soldered to ground |
| BGA (ball grid array) | Surface-mount | Pads on the underside with a grid of solder balls | Pitch values such as 1.27 mm and 0.8 mm are in use |

**Pin 1.** The pinout diagram tells you which pin is which, and the package tells you where pin 1 is: a notch at one end of a DIP, a dot or chamfer at one corner of a TQFP or QFN, a band at the cathode end of a diode. Pins are numbered counterclockwise as seen from above, starting from pin 1. In a DIP, you count down the left side from the notch end and up the right. The ATmega328P pinout figure shows this: pins 1 to 14 on the left and 15 to 28 on the right. Plugging a DIP in rotated by 180° puts every pin on the wrong socket hole, including supply and ground, which is a common way to destroy a part, so check the notch every time.

**Land patterns.** The package drawing in the datasheet gives the package's body size, lead pitch and lead width. The **land pattern** (or footprint) is the copper pad pattern on the board that matches it, and datasheets often include a recommended one. The pattern is larger than the leads, to leave room for solder. A mismatch between the footprint on your board and the part you bought is a classic and expensive mistake: check pitch, pad size and orientation against the datasheet before ordering boards. The later chapter on printed circuit boards covers footprints in detail.

```figure
id: package-gallery
kind: 3d
what: Seven package bodies drawn to a common scale as 3D models, each labelled: DIP-28 (0.1 inch pitch, notch at the pin 1 end), TO-92 (flat face, three leads), DO-35 (axial diode with a cathode band), SOIC-8, TQFP-32 (dot at pin 1 corner), QFN-32 (underside shows pads and a central thermal pad), BGA (underside with ball grid and a corner mark). Pin 1 is highlighted on each, and the counter-clockwise numbering path is drawn as an arrow from above.
teaches: How each package looks and mounts, where pin 1 is on each, and the counter-clockwise numbering direction.
```

### Thermal data and derating

Every part turns some electrical power into heat. The datasheet tells you how much heat it can lose and how hot it can get. **Junction temperature** T<sub>J</sub> is the temperature of the silicon, and parts have a maximum (the 2N3904 lists 150 °C as the top of its operating and storage junction range, and the 1N4148 lists a junction temperature of 175 °C).

**Thermal resistance** is the temperature rise per watt along a heat path, in °C/W (also written K/W). **R<sub>θJA</sub>** (junction to ambient) is the rise from the die to the surrounding air, and **R<sub>θJC</sub>** (junction to case) is the rise from the die to the package surface, used when a heat sink is attached. The 2N3904 datasheet lists R<sub>θJA</sub> = 200 °C/W and R<sub>θJC</sub> = 83.3 °C/W. The estimate is

T<sub>J</sub> = T<sub>A</sub> + R<sub>θJA</sub> × P.

At T<sub>A</sub> = 25 °C and P = 0.3 W, a 2N3904 reaches 25 + 200 × 0.3 = 85 °C. The maximum power at T<sub>A</sub> = 25 °C follows from the 150 °C limit: (150 − 25) / 200 = 0.625 W, which is the 625 mW the datasheet lists.

**Derating** is the reduction of the allowed power as the ambient temperature rises. The datasheet gives it as a slope: 625 mW at 25 °C, derated by 5.0 mW/°C above that (which is 1/200, the reciprocal of R<sub>θJA</sub>). At 70 °C the allowed power is 625 − 5 × 45 = 400 mW, and at 85 °C it is 625 − 5 × 60 = 325 mW.

One caution, from Texas Instruments' note on thermal metrics: R<sub>θJA</sub> is measured on a specific standardised test board, and TI describes using it to predict junction temperature in a real system as "a misapplication" that can give "extremely erroneous values", because the real board is a different heat sink. Treat the datasheet R<sub>θJA</sub> as a way to compare packages and to get a first estimate, and measure or model the real board when the margin is small. TI also says that unless the test conditions are reported with an R<sub>θJA</sub> value, the number should be considered suspect.

```figure
id: thermal-chain
kind: diagram
what: A thermal resistor chain drawn like a circuit: a heat source P at the junction, a resistor RthJC (83.3 C/W for the 2N3904) to the case node, a second resistor from case to ambient, and a bypass resistor RthJA (200 C/W) from junction directly to ambient at 25 C. A temperature scale on the left shows ambient 25 C, junction 85 C at 0.3 W, and the 150 C limit. A second small plot shows allowed power falling linearly from 625 mW at 25 C to 0 at 150 C with 400 mW marked at 70 C.
teaches: Thermal resistance as a resistor chain (temperature as voltage, power as current), and derating as the straight line that results.
```

**ESD ratings.** Many datasheets include an ESD (electrostatic discharge) section. TI's report describes ratings for the human body model (HBM) and the charged device model (CDM), tested to JEDEC standards. They say how much static the part survives during handling, not during operation, and they do not mean you can skip static precautions.

## Worked example: three real reads

**The 2N3904 (onsemi, Rev 9, 2021).** First page: an NPN silicon transistor in a TO-92 package with pin 1 emitter, 2 base, 3 collector. Before powering a circuit, check against Maximum Ratings: V<sub>CEO</sub> 40 V, V<sub>CBO</sub> 60 V, V<sub>EBO</sub> 6.0 V, I<sub>C</sub> 200 mA continuous, 625 mW at 25 °C. Then the guarantees: the DC current gain h<sub>FE</sub> at I<sub>C</sub> = 10 mA and V<sub>CE</sub> = 1.0 V is at least 100 and at most 300, a three-to-one spread between parts. A circuit that works only with a gain of 200 will fail for some parts. Design with the minimum (100) for a switch that must turn on, and make sure the circuit still behaves with the maximum (300). The datasheet gives the saturation voltage V<sub>CE(sat)</sub> as at most 0.2 V at I<sub>C</sub> = 10 mA with I<sub>B</sub> = 1 mA. The conditions define the ratio: a forced gain of 10, not the 100 to 300 in the other table. Nothing in the table is "typical", so the only typical-value information is in the graphs.

**The 1N4148 (Vishay, Rev 1.6, 2024).** Absolute maximum: reverse voltage 75 V, repetitive peak reverse 100 V, forward current 300 mA continuous, 150 mA average. Guarantees: forward voltage at most 1 V at I<sub>F</sub> = 10 mA, reverse current at most 25 nA at 20 V and 25 °C, capacitance at most 4 pF, and a reverse recovery time of 4 ns or 8 ns depending on the test circuit. Notice that the recovery time has two rows with different conditions, and that the datasheet says nothing about a typical forward voltage in the table.

**The ATmega328P (Microchip DS40002061B, 2020).** This is a long document (hundreds of pages), so you do not read it from the front. Before powering a board: pinout and package (Section 1 and 39), absolute maximums (29.1), the operating range of VCC, and the speed grade graph (Figure 29-1). The figure plots maximum frequency against supply voltage, with 4 MHz at 1.8 V, 10 MHz at 2.7 V and 20 MHz at 4.5 V and above, and straight lines between the points (the text says it is linear between those voltages). A 16 MHz clock then needs a supply of at least about 2.7 + (16 − 10) / 10 × 1.8 = 3.78 V, so a 3.3 V board (about 13.3 MHz maximum) cannot run at 16 MHz within the specification. A 3.3 V design therefore has to use a lower clock, for example 8 MHz. The result is read from a graph, so it has the graph's accuracy.

```figure
id: speed-grade-graph
kind: plot
what: The ATmega328P maximum-frequency-versus-supply-voltage graph redrawn from DS40002061B Figure 29-1: x axis VCC from 1.8 V to 5.5 V, y axis frequency 0 to 20 MHz, a piecewise linear line through (1.8 V, 4 MHz), (2.7 V, 10 MHz), (4.5 V, 20 MHz) then flat to 5.5 V, with the area below shaded as "safe operating area". Two points are marked: 16 MHz (needs at least 3.78 V by interpolation) and 3.3 V (about 13.3 MHz maximum).
teaches: How to read a specification graph, and how to interpolate on it to check whether your supply and clock are compatible.
```

## How to select a part, and why datasheets disagree

A selection checklist, in order:

1. **Function and interface.** Does it do the job, at the right voltage levels and bus type?
2. **Absolute maximum ratings against your worst case.** Voltage, current, power, temperature, including start-up and faults.
3. **Recommended operating range against your supply and temperature.** Is your supply inside the range at both extremes?
4. **Guaranteed specifications at your conditions.** Use the worst-case column at your temperature, not the typical.
5. **Thermal check.** Compute power, junction temperature and margin.
6. **Package and footprint.** Can you buy it, mount it and solder it? Does it match your board?
7. **Availability, lifecycle and second source.** Is it marked "not recommended for new designs"?
8. **Errata.** Is there a known bug that affects you?

Take a small case: a rectifier for a 0.5 A load needing 50 V reverse voltage. The 1N4148 allows 75 V reverse but only 150 mA average forward current, so it fails the current test by a factor of more than three. The 1N4007 is rated at 1.0 A average (30 A surge) and 1000 V reverse, so it has twice the current margin. At 1 A its forward voltage is at most 1.0 V in the Diodes Incorporated datasheet and at most 1.1 V in Vishay's, so the heat is at most about 1.1 V × 0.5 A = 0.55 W. This power is a conservative bound, because the voltage at 0.5 A is lower than at 1 A.

That example shows why two datasheets for the "same" part can disagree. The two manufacturers' 1N4007 sheets give different forward voltage limits (1.0 V against 1.1 V), because each maker measures and specifies with its own test conditions and margins. The Diodes Incorporated sheet is also marked "NOT RECOMMENDED FOR NEW DESIGNS" at the top, while the part remains widely sold. Other reasons for disagreement are different revisions, different test conditions and different packages. When two sheets disagree, use the sheet from the maker of the part you actually buy, at the latest revision, and use the more conservative number if you cannot tell.

## Common mistakes

- **Designing to the absolute maximum.** It is a limit to stay well clear of, not a capability. A 40 mA pin maximum does not make 40 mA a usable drive current.
- **Using typical values as guarantees.** Typical means a typical part at 25 °C. Use the minimum or maximum, whichever is the worst case.
- **Ignoring the test conditions.** A gain, a resistance or a delay at one current, temperature or voltage is not the value at another.
- **Reading a graph as a spec.** Typical curves are not guaranteed.
- **Misreading the pin 1 marking or the package pinout.** Rotating a DIP by 180° or reading a TO-92 pinout from the wrong side is a quick way to destroy a part.
- **Using R<sub>θJA</sub> as an exact predictor.** It is a comparison figure from a standard test board.
- **Trusting the part number to decode itself.** Suffixes are local to each manufacturer.
- **Trusting an old copy.** Check the revision and the errata.
- **Decoding colour bands from the wrong end.** The first band is the one closer to an end of the body. If you cannot tell, check by measuring.

## Check yourself

<details><summary>1. A datasheet lists a regulator's output current as 1.5 A typical and 1.0 A minimum at 25 °C. Your design needs 1.2 A at 70 °C. Can you rely on it?</summary>

No. The guaranteed number is the 1.0 A minimum, which is below your 1.2 A need, and it is stated at 25 °C. The 1.5 A typical is not a guarantee, and your temperature is different. Check the datasheet's conditions and its graphs for the behaviour at 70 °C, and choose a part with a guaranteed margin.
</details>

<details><summary>2. A resistor has bands brown, black, red, silver. A second has bands yellow, violet, orange, gold. What are their values and tolerances? Which of them would you use for a precision divider?</summary>

Brown-black-red-silver: digits 1 and 0, multiplier ×100, so 10 × 100 = 1 kΩ, and silver is ±10 %. Yellow-violet-orange-gold: digits 4 and 7, multiplier ×1000, so 47 kΩ, and gold is ±5 %. Neither is a precision part. For a divider you would look for a 1 % part (five bands, last band brown) or tighter, because the divider's ratio error follows the tolerances of both resistors.
</details>

<details><summary>3. A tiny surface-mount capacitor is marked <kbd>224</kbd> and a resistor <kbd>2201</kbd>. What are the values?</summary>

For the capacitor, 22 × 10<sup>4</sup> pF = 220,000 pF = 220 nF = 0.22 µF. For the resistor, the four-digit code is 220 × 10<sup>1</sup> = 2,200 Ω = 2.2 kΩ. A different code on a given part could mean something else, so confirm with the manufacturer's marking guide if it matters.
</details>

<details><summary>4. A 2N3904 dissipates 250 mW continuously on a board at 60 °C ambient. Is it within the datasheet limit, and what is the estimated junction temperature?</summary>

The allowed power at 60 °C is 625 − 5 × (60 − 25) = 625 − 175 = 450 mW, so 250 mW is inside the limit. The estimate is T<sub>J</sub> = 60 + 200 × 0.25 = 110 °C, which is below 150 °C. It is only an estimate, because R<sub>θJA</sub> depends on the board. At 250 mW the margin is 40 °C, enough to be comfortable.
</details>

<details><summary>5. The ATmega328P's absolute-maximum voltage on any pin is VCC + 0.5 V. You power it from 3.3 V and connect a 5 V sensor output directly to an input. Is that allowed?</summary>

No. The limit is 3.3 + 0.5 = 3.8 V, and 5 V is above it. The input protection circuitry may conduct and the part can be damaged or behave erratically. You would need a level shifter or a divider. A divider from the previous chapters would give, for example, 5 × 10 / (5.1 + 10) = 3.31 V with 5.1 kΩ and 10 kΩ, as long as the pin loads it lightly.
</details>

<details><summary>6. Two datasheets for a part you have not met differ on the maximum supply current: 12 mA in one and 9 mA in the other. What do you do?</summary>

First check that they describe the same part and the same conditions: the same revision, the same supply voltage, clock speed and temperature. Then find out which one is from the manufacturer of the part you will buy. If you cannot resolve it, design with the larger value (12 mA), contact the manufacturer, and check the errata and the revision history to see whether one is out of date.
</details>

## Go deeper

**Practise on the real documents.** Download the 2N3904 and ATmega328P datasheets (linked under Sources). Without any other help, write down for each: the pinout, three absolute maximums, three recommended operating conditions, and one guaranteed value with its test conditions. Then compare your notes with this chapter.

**Read the guide behind a vendor's format.** The Texas Instruments report on standard-logic datasheets goes section by section through the specification tables and defines every parameter. It is about logic chips, but the ideas apply to all digital parts, and you will meet many of its terms again in the digital logic chapters.

**Buy and measure.** Buy a few 1 % and 5 % resistors with the same marked value and measure them with a multimeter. Compare the spread with the tolerance. Look up your multimeter's accuracy in its manual, since it limits what you can see.

**Where this goes next.** The power supply chapter starts by reading a regulator datasheet and a typical application circuit. The diodes chapter, the transistor chapter and the microcontroller chapter each take one of the parts in this chapter's worked reads in depth.
