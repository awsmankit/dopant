---
title: Reading datasheets and part markings
summary: How a datasheet is organised, which numbers are limits, promises or only typical, how to decode markings and packages, and how to check heat, with real parts.
level: foundation
minutes: 20
format: lessons
prerequisites: [reading-schematics]
needs:
  - reading schematic symbols | reading-schematics
  - reading a graph and a log axis | numbers-for-electronics
  - percent and tolerance | numbers-for-electronics
  - frequency and MHz | waves-and-frequency
  - power = volts × amps, and it becomes heat | voltage-current-resistance
reviewed: 2026-11-29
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

A datasheet is the maker's contract: what the part does, what it must never be asked to do, and what is promised. Every board, from a blinking LED to an accelerator, is built from these numbers, and many "impossible" failures trace back to one that was read wrongly.

## What you will be able to do

- Find any number in a datasheet, and tell a limit from a promise from a typical value.
- Decode colour bands, part numbers and packages, and find pin 1.
- Check that your supply, clock and temperature keep a part in spec.

## Read it in the right order

Do not read a datasheet front to back. First read the front page, pinout, specification tables and application circuit; the rest is for later.

```figure
id: datasheet-anatomy
kind: interactive
what: A generic datasheet as a row of page thumbnails in reading order: front page, revision history, pinout, specifications, parameter measurement, detailed description, application, layout, package and ordering. The specification page is split into blocks coloured by grade (absolute maximum ratings red, recommended operating conditions amber, electrical characteristics green, timing blue, typical graphs grey). Numbered badges show the first-read path; a toggle shows the detailed-read path. Hovering a block explains it, and a "Where would you look?" quiz asks the learner to click the block that answers a question.
teaches: Where each kind of information lives, and a first-read path through a long document.
```

<details class="more"><summary>More detail: every section, errata, and choosing a part</summary>

Manufacturers organise datasheets differently, but the contents are similar. Texas Instruments' report on its logic datasheets lists the usual order, which is a good reading path:

1. **Front page.** Title, features, applications, a short description and a table of packages. Confirm the part is what you think it is.
2. **Revision history.** What changed and when. Check you have the latest revision.
3. **Pin configuration and functions.** A pin diagram per package, and a table saying what each pin does.
4. **Specifications.** Absolute maximum ratings, ESD ratings, recommended operating conditions, thermal information, electrical characteristics, timing requirements, switching characteristics and typical characteristics (graphs).
5. **Parameter measurement information.** The test circuits and waveforms behind the numbers.
6. **Detailed description.** A block diagram, how the features work and the operating modes.
7. **Application and implementation.** Typical circuits and worked design procedures.
8. **Power supply recommendations and layout.** Decoupling and board layout advice.
9. **Device support, mechanical, packaging and ordering information.** Package drawings, land patterns and orderable part numbers.

**Errata** are known departures from the datasheet, found after release. The ATmega328P datasheet (Microchip DS40002061B) says its errata content "has been moved to a separate document", so a complete reading includes that document.

**A checklist for choosing a part,** in order:

1. Function and interface: the right job, voltage levels and bus type.
2. Absolute maximum ratings against your worst case, including start-up and faults.
3. Recommended operating range against your supply and temperature, at both extremes.
4. Guaranteed specifications at your conditions, using the worst-case column.
5. Thermal check: power, junction temperature and margin.
6. Package and footprint: can you buy, mount and solder it?
7. Availability, lifecycle and second source: is it "not recommended for new designs"?
8. Errata: is there a known bug that affects you?

A small case: a rectifier for a 0.5 A load needing 50 V reverse voltage. The 1N4148 allows 75 V reverse but only 150 mA average forward current, so it fails by a factor of more than three. The 1N4007 is rated at 1.0 A average (30 A surge) and 1000 V reverse. At 1 A its forward voltage is at most 1.0 V in the Diodes Incorporated datasheet and at most 1.1 V in Vishay's, so the heat is at most about 1.1 V × 0.5 A = 0.55 W, a conservative bound because the voltage at 0.5 A is lower.

**Why datasheets disagree.** The two 1N4007 sheets give different limits (1.0 V against 1.1 V) because each maker specifies with its own test conditions and margins. The Diodes Incorporated sheet is also marked "NOT RECOMMENDED FOR NEW DESIGNS", while the part remains widely sold. Revisions, test conditions and packages differ too. Use the sheet from the maker of the part you actually buy, at the latest revision, and the more conservative number if you cannot tell.

</details>

## Four kinds of number

Every number is one of four kinds: an **absolute maximum** (never cross it), a **recommended operating condition** (design inside it), a **guaranteed** minimum or maximum, or a **typical** value, which promises nothing.

```figure
id: spec-grades-ruler
kind: interactive
what: Three horizontal rulers from the ATmega328P datasheet, each split into coloured zones by the datasheet's own limits, with a draggable orange dot on each. Supply voltage 0 to 7 V: below 1.8 V not described, 1.8 to 5.5 V recommended (green), 5.5 to 6.0 V no promise (amber), above 6.0 V absolute maximum exceeded (red). Current from one I/O pin 0 to 50 mA: up to 20 mA specified, 20 to 40 mA not ensured, above 40 mA absolute maximum exceeded. A supply-current budget at 8 MHz and 5 V, 0 to 12 mA, with marks at typical 5.2 mA and maximum 9 mA. A panel explains the zone the last-moved dot is in.
teaches: Only the recommended range and guaranteed limits are design territory; the absolute maximum is a damage limit, and a typical value must not be used as a budget.
```

<details class="more"><summary>More detail: the four grades, with the ATmega328P's numbers</summary>

| Grade | Where it appears | What it means | How to use it |
|---|---|---|---|
| **Absolute maximum rating** | "Absolute maximum ratings" table | A stress limit. Beyond it the part may be permanently damaged. Functional operation at these conditions is not implied, and long exposure may affect reliability | Stay well inside it in your worst case, including start-up and faults |
| **Recommended operating condition** | "Recommended operating conditions" table | The conditions your circuit should provide for the part to work as specified. TI says these limits are used as test conditions for the other tables | Design inside this range |
| **Guaranteed specification** | "Electrical characteristics", "Timing requirements" (min and max columns) | The maker promises every part meets it, under the stated conditions | Design with these, using the worst-case column |
| **Typical value** | The "typ" column, and the graphs | What a typical part does, usually at 25 °C and a stated supply. No promise | A first estimate, never a guarantee |

The ATmega328P's absolute maximums are: voltage on any pin except RESET from −0.5 V to VCC + 0.5 V, a maximum operating voltage of 6.0 V, 40.0 mA of DC current per I/O pin and 200.0 mA through the VCC and GND pins. Its operating supply range is 1.8 V to 5.5 V, with a speed that depends on the supply. The 40 mA figure is a stress rating, not a drive capability: the datasheet specifies the output voltage at 20 mA (VCC = 5 V) and says pins are not ensured to source or sink more than that test condition (Table 30-1, notes 3 and 4).

Typical and maximum values can be far apart. In Table 29-8 the supply current running at 8 MHz and 5 V is 5.2 mA typical and 9 mA maximum, and the footnote says "Typical values at 25C. Maximum values are test limits in production." The typical is only 58 % of the maximum (5.2 / 9 = 0.58), so budget with the maximum.

Some parameters have no typical column at all. The 2N3904 table has only minimum and maximum columns, and the 1N4148 forward voltage is given only as a maximum of 1 V at 10 mA. Then the graphs are the only place to see what a part usually does, and those curves are typical-only.

**Temperature grades.** The ATmega328P ordering table lists ATmega328P-PU for −40 °C to 85 °C and ATmega328P-PN for −40 °C to 105 °C, both in the same 28-pin DIP. The same datasheet lists −55 °C to +125 °C as an absolute maximum operating temperature, which is a stress rating, not an operating range. Design to the range in the specification and ordering tables. Commercial, industrial, automotive and military grades usually cover different ranges.

</details>

## A number comes with its conditions

A specification is only true under the conditions printed beside it: current, voltage, temperature and footnotes. The 2N3904's well-known gain of "100 to 300" holds at one current only.

```figure
id: hfe-conditions
kind: interactive
what: The 2N3904's guaranteed DC current gain from the onsemi table, one column per test current on a log axis (0.1, 1, 10, 50 and 100 mA, all at VCE = 1.0 V): at least 40, 70, 100 (and at most 300), 60 and 30. A dashed orange line marks the gain the learner's circuit needs and can be dragged up and down; columns whose guaranteed minimum meets it turn green, the rest red. Clicking a column shows its full table row, with TA = 25 °C and the pulse-test footnote.
teaches: A specified value belongs to its test conditions; the same parameter has different guarantees at different currents, and only the minimum is a promise.
```

<details class="more"><summary>More detail: reading the conditions, and two worked reads</summary>

Always read three things beside a number: the temperature (the table heading often says "TA = 25°C unless otherwise noted"), the supply voltage and load, and any footnote. The 2N3904 table's note 2 says the gain is measured with a pulse test, a pulse width of at most 300 µs and a duty cycle of at most 2 %, so the part does not heat up during the measurement.

Temperature can change a number by orders of magnitude. The 1N4148's reverse leakage current is at most 25 nA at 20 V and 25 °C, and at most 50 µA at the same voltage with the junction at 150 °C: a factor of 50 × 10<sup>−6</sup> / 25 × 10<sup>−9</sup> = 2000.

**The 2N3904 (onsemi, Rev 9, 2021).** An NPN transistor in a TO-92 package, pin 1 emitter, 2 base, 3 collector. Maximum ratings: V<sub>CEO</sub> 40 V, V<sub>CBO</sub> 60 V, V<sub>EBO</sub> 6.0 V, I<sub>C</sub> 200 mA continuous, 625 mW at 25 °C. The gain at 10 mA spans 100 to 300 between parts, so a switch that must turn on is designed with the minimum (100) and must still behave with 300. V<sub>CE(sat)</sub> is at most 0.2 V at I<sub>C</sub> = 10 mA with I<sub>B</sub> = 1 mA: a forced gain of 10, not the 100 to 300 of the other rows.

**The 1N4148 (Vishay, Rev 1.6, 2024).** Absolute maximum: reverse voltage 75 V, repetitive peak reverse 100 V, forward current 300 mA continuous, 150 mA average. Guarantees: forward voltage at most 1 V at 10 mA, reverse current at most 25 nA at 20 V and 25 °C, capacitance at most 4 pF, and a reverse recovery time of 4 ns or 8 ns depending on the test circuit: two rows, two sets of conditions.

</details>

## Read a limit off a graph

Some limits come as graphs. Read the axes first, then find your point. The ATmega328P's fastest allowed clock depends on its supply voltage.

```figure
id: speed-grade-graph
kind: interactive
what: The ATmega328P maximum-frequency-versus-supply graph redrawn from DS40002061B Figure 29-1: supply 1.5 to 6 V across, clock 0 to 24 MHz up, a green safe area bounded by straight lines through 4 MHz at 1.8 V, 10 MHz at 2.7 V and 20 MHz at 4.5 V, flat to 5.5 V. The learner drags an operating point; dashed guides and two marks read off the fastest clock at that supply and the lowest supply for that clock. Buttons jump to 5 V and 16 MHz, 3.3 V and 16 MHz, and 3.3 V and 8 MHz.
teaches: How to read and interpolate a specification graph to check that a supply and clock are compatible (16 MHz needs at least 3.78 V; 3.3 V allows about 13.3 MHz).
```

<details class="more"><summary>More detail: log axes, families of curves, and the worked read</summary>

Three habits for graphs:

- **Read the axes first.** On a log axis equal spacing means equal ratios. A straight line on log-log axes is a power law.
- **Read the legend and conditions.** A family of curves has one curve per value of a third variable. The Vishay 1N4148's Figure 1 plots forward voltage against junction temperature, one curve per forward current (0.1, 1, 10 and 100 mA): the voltage depends strongly on current and falls as temperature rises. "0.7 V per silicon diode" is a rule of thumb for a mid-range current, not a datasheet value.
- **Know what the graph is.** Curves are typical and not guaranteed unless the caption says otherwise, and reading one is accurate to a few percent of the axis at best.

**The ATmega328P (Microchip DS40002061B, 2020).** It runs to hundreds of pages, so you do not read it from the front. Before powering a board: pinout and package (Sections 1 and 39), absolute maximums (29.1), the VCC operating range and the speed grade graph (Figure 29-1), which the text says is linear between 1.8 V and 2.7 V and between 2.7 V and 4.5 V. A 16 MHz clock needs at least 2.7 + (16 − 10) / 10 × 1.8 = 3.78 V, and 3.3 V allows about 10 + (0.6 / 1.8) × 10 = 13.3 MHz, so a 3.3 V board must use a lower clock, for example 8 MHz.

</details>

## Decode what is printed on the part

Small parts carry codes, not words. Colour bands give a resistor's value, and a part number is a row of fields, each decoded from the maker's own table.

```figure
id: resistor-colour-code
kind: interactive
what: A through-hole resistor with clickable bands and the IEC 60062 colour table beside it. The learner picks a colour for each band and reads the decode (digits, multiplier, tolerance), with worked examples such as violet-green-yellow-gold = 75 × 10^4 = 750 kΩ ±5 %, brown-black-orange-gold = 10 kΩ ±5 % and the five-band red-yellow-white-orange-brown = 249 kΩ ±1 %. A "Turn it round" button reads the same resistor from the wrong end.
teaches: How to read bands from the end nearest the first band, which band is the multiplier, which is the tolerance, and why reading from the wrong end gives a wrong value.
```

```figure
id: part-number-decode
kind: interactive
what: Three part numbers written large with each field clickable: the Murata GRM31CR71E475KA88 (series; 3.2 × 1.6 mm; thickness 1.6 mm; X7R; 25 V; 47 × 10^5 pF = 4.7 µF; ±10 %; control code), the ATmega328P with ordering suffixes such as -PU and -AU (package and temperature range), and the 2N3904 with suffixes for tape and reel and Pb-free. Suffix buttons change the part being ordered, and a callout explains the selected field.
teaches: That part numbers are structured, that each maker documents its own scheme, and how to decode three of the kinds you will meet.
```

<details class="more"><summary>More detail: the colour table, value codes, part numbers and date codes</summary>

**The resistor colour code** (IEC 60062:2016, Table 1):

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

The first band is the one nearest an end of the body. With four bands, two digits come first, then the multiplier, then the wider tolerance band. With five bands, three digits come first; a sixth band, if present, is the temperature coefficient. The standard's examples: violet-green-yellow-gold is 750 kΩ ±5 %, red-yellow-white-orange-brown is 249 kΩ ±1 %, and blue-grey-red with no tolerance band is 6.8 kΩ ±20 %. Internet charts do not always match the standard (some differ for orange, yellow and grey), and colours are hard to tell apart on small or faded parts, so measure when it matters.

**Value codes.**

- **RKM code (IEC 60062).** A letter replaces the decimal point and sets the multiplier: R ×1, K ×10<sup>3</sup>, M ×10<sup>6</sup>, G ×10<sup>9</sup>. So `4K7` is 4.7 kΩ, `1M0` is 1 MΩ, `4R7` is 4.7 Ω and `33K2` is 33.2 kΩ.
- **Numeric codes.** Significant digits, then the power of ten: `103` is 10 × 10<sup>3</sup> = 10 kΩ, `473` is 47 kΩ, and the four-digit `1002` is 100 × 10<sup>2</sup> = 10 kΩ. IEC 60062 limits the three-character code to values up to the E24 series, since it holds only two significant digits.
- **Capacitor codes** use the same idea in picofarads: `104` is 10 × 10<sup>4</sup> pF = 100 nF, and Murata's `475` is 4.7 µF. A tolerance letter follows: `K` ±10 %, `M` ±20 %, and for electrolytics Vishay also lists T (−10/+50 %) and Q (−10/+30 %).

**Part numbers.** In the JEDEC scheme the first digit counts p-n junctions, so 1N parts are diodes and 2N parts transistors; beyond that the number is arbitrary. onsemi lists `2N3904` (bulk), `2N3904G` (Pb-free), `2N3904RLRA` (tape and reel) and `2N3904RLRAG` (both). Vishay's 1N4148 ordering codes are `1N4148-TAP` and `1N4148TR`, and the part is marked `V4148`. In Microchip's table, `ATmega328P-PU` is package 28P3 (28-lead, 0.300 inch SPDIP), −40 °C to 85 °C; `-AU` is package 32A (32-lead TQFP); a final `R` (as in `-AUR`) means tape and reel. Suffixes are local to each maker, so never guess from another part's pattern.

The Murata `GRM31CR71E475KA88`, field by field from its reference sheet:

| Field | Value | Meaning |
|---|---|---|
| Series | GRM | Chip monolithic ceramic capacitor |
| Length and width | 31 | 3.2 mm × 1.6 mm (±0.2 mm), EIA size 1206 |
| Thickness | C | 1.6 mm ±0.2 mm |
| Temperature characteristic | R7 | X7R: −15 % to +15 % from −55 °C to 125 °C |
| Rated voltage | 1E | DC 25 V |
| Capacitance | 475 | 47 × 10<sup>5</sup> pF = 4.7 µF |
| Tolerance | K | ±10 % |
| Control code | A88 | Murata's internal code |
| Packaging | L | 180 mm reel, 2000 pieces |

**Date codes and top markings.** The onsemi 2N3904 marking is `2N 390x YWWG G`, with "x = 3 or 4, Y = Year, WW = Work Week, G = Pb-Free Package". IEC 60062 defines month and year letter codes too, but makers often use their own, so the datasheet's marking section is the authority. Date codes matter for traceability and for spotting counterfeits.

</details>

## Find pin 1

Every package marks pin 1 with a notch, dot, band or corner mark. From above, pins count counter-clockwise from it. Rotate a chip and supply and ground land on the wrong pins.

```figure
id: package-gallery
kind: 3d
what: Seven package bodies drawn to a common scale as 3D models, each labelled: DIP-28 (0.1 inch pitch, notch at the pin 1 end), TO-92 (flat face, three leads), DO-35 (axial diode with a cathode band), SOIC-8, TQFP-32 (dot at pin 1 corner), QFN-32 (underside shows pads and a central thermal pad), BGA (underside with ball grid and a corner mark). Pin 1 is highlighted on each, and the counter-clockwise numbering path is drawn as an arrow from above.
teaches: How each package looks and mounts, where pin 1 is on each, and the counter-clockwise numbering direction.
```

<details class="more"><summary>More detail: the common packages, and land patterns</summary>

| Package | Mounting | What it looks like | Pitch and notes |
|---|---|---|---|
| DIP (dual in-line) | Through-hole | Two parallel rows of pins | 0.1 in (2.54 mm) pitch, rows 0.3 in or 0.6 in apart. The ATmega328P comes in a 28-pin, 0.300 in SPDIP |
| TO-92 | Through-hole | Plastic half-cylinder, three leads | Small transistors such as the 2N3904. Pin order differs between parts |
| DO-35 | Through-hole | Small cylinder with two axial leads | Small-signal diodes such as the 1N4148; the cathode is marked by a band |
| SOIC (small-outline IC) | Surface-mount | Gull-wing leads on two sides | 1.27 mm pitch |
| QFP (TQFP is the thin version) | Surface-mount | Gull-wing leads on all four sides | The ATmega328P 32A is a 32-lead TQFP |
| QFN (quad flat no-leads) | Surface-mount | Pads underneath, often a central metal pad for heat | The ATmega328P's 32M1-A has 0.50 mm pitch, and its bottom pad should be soldered to ground |
| BGA (ball grid array) | Surface-mount | A grid of solder balls underneath | Pitches such as 1.27 mm and 0.8 mm are in use |

In a DIP you count down the left side from the notch end and up the right: the ATmega328P pinout shows pins 1 to 14 on the left and 15 to 28 on the right. A TO-92 pinout read from the wrong side is the same trap.

The **land pattern** (footprint) is the copper pad pattern on the board that matches the package drawing, larger than the leads to leave room for solder. Datasheets often include a recommended one. A footprint that does not match the part you bought is a classic, expensive mistake: check pitch, pad size and orientation before ordering boards. The printed circuit board chapter covers footprints in detail.

</details>

## Will it overheat?

Heat flows like current through a resistor: the junction sits R<sub>θJA</sub> × P above the air. For a 2N3904 that is 200 °C/W, so 0.3 W at 25 °C gives 85 °C, against a 150 °C limit.

```figure
id: thermal-chain
kind: interactive
what: A thermal resistor chain drawn like a circuit: heat P enters at the junction, flows through RθJC (83.3 °C/W for the 2N3904) to the case and on to the 25 °C ambient, with RθJA (200 °C/W) as the total. A temperature scale shows ambient, the junction temperature and the 150 °C limit. Beside it, a derating plot shows allowed power falling linearly from 625 mW at 25 °C to 0 at 150 °C (400 mW at 70 °C), with a draggable operating point and power and ambient knobs.
teaches: Thermal resistance as a resistor chain (temperature as voltage, power as current), and derating as the straight line that results.
```

<details class="more"><summary>More detail: thermal resistance, derating, and ESD ratings</summary>

**Junction temperature** T<sub>J</sub> is the temperature of the silicon. The 2N3904 lists 150 °C as the top of its junction range, and the 1N4148 lists 175 °C. **Thermal resistance** is the temperature rise per watt along a heat path, in °C/W (or K/W): R<sub>θJA</sub> from die to surrounding air, R<sub>θJC</sub> from die to package surface, used with a heat sink. The 2N3904 lists R<sub>θJA</sub> = 200 °C/W and R<sub>θJC</sub> = 83.3 °C/W, and

T<sub>J</sub> = T<sub>A</sub> + R<sub>θJA</sub> × P.

At T<sub>A</sub> = 25 °C the 150 °C limit allows (150 − 25) / 200 = 0.625 W, the 625 mW the datasheet lists. **Derating** lowers the allowed power as the air warms: 5.0 mW/°C above 25 °C (1/200, the reciprocal of R<sub>θJA</sub>). At 70 °C that is 625 − 5 × 45 = 400 mW, and at 85 °C, 625 − 5 × 60 = 325 mW.

Texas Instruments warns that R<sub>θJA</sub> is measured on a standardised test board, and calls using it to predict junction temperature in a real system "a misapplication" that can give "extremely erroneous values", because the real board is a different heat sink. Unless its test conditions are reported, the number "should be considered suspect". Use it to compare packages and for a first estimate, and measure or model the real board when the margin is small.

**ESD ratings.** TI's report describes ratings for the human body model (HBM) and the charged device model (CDM), tested to JEDEC standards. They say how much static the part survives during handling, not during operation, and do not mean you can skip static precautions.

</details>

## Common mistakes

- **Designing to the absolute maximum.** 40 mA per pin is a damage limit, not a drive current.
- **Budgeting with typical values.** Use the worst-case minimum or maximum.
- **Ignoring the conditions.** The gain at 10 mA is not the gain at 100 mA.
- **Reading a typical graph as a spec.**
- **Plugging a chip in rotated.** Check the notch or dot every time.
- **Treating R<sub>θJA</sub> as exact.** It comes from a test board.
- **Guessing suffixes, or trusting an old copy.** Check the ordering table, the revision and the errata.
- **Reading colour bands from the wrong end.**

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

<details><summary>7. A circuit needs a 2N3904 to give a current gain of at least 50 while carrying 100 mA. Does the datasheet guarantee it?</summary>

No. At I<sub>C</sub> = 100 mA (V<sub>CE</sub> = 1.0 V) the guaranteed minimum is only 30. The 100 minimum applies at 10 mA. Either drive the base harder (design for a gain of 30 or less), or choose a part specified for that current.
</details>

## Go deeper

**Practise on the real documents.** Download the 2N3904 and ATmega328P datasheets (under Sources). For each, write down the pinout, three absolute maximums, three recommended conditions and one guaranteed value with its conditions, then compare with this chapter.

**Read the guide behind a vendor's format.** TI's report on standard-logic datasheets defines every parameter, section by section.

**Buy and measure.** Measure a few 1 % and 5 % resistors of the same marked value and compare the spread with the tolerance, allowing for your multimeter's accuracy.

**Where this goes next.** The power supply chapter starts by reading a regulator datasheet; the diode, transistor and microcontroller chapters each take one of these parts further.
