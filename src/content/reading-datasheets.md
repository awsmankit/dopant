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
  - an LED needs a resistor to set its current | voltage-current-resistance
  - ceramic X7R capacitors lose value under DC voltage | capacitors-inductors-rc
reviewed: 2026-11-29
sources:
  - Understanding and Interpreting Standard-Logic Data Sheets (Texas Instruments application report SZZA036C, 2016) | https://www.ti.com/lit/an/szza036c/szza036c.pdf
  - Semiconductor and IC Package Thermal Metrics (Texas Instruments application report SPRA953D, 2024) | https://www.ti.com/lit/an/spra953d/spra953d.pdf
  - TLHR540x, TLHY540x High Efficiency LED, 5 mm (Vishay, document 83012, Rev 2.7, 2024) | https://www.vishay.com/docs/83012/tlhr540x_tlhy540x.pdf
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
- Read a limit off a graph, and estimate how hot a part gets.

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

*Preview:* the rulers use the ATmega328P, the chip on an Arduino Uno, which [the microcontroller chapter](#/chapter/microcontrollers-arduino) teaches. Here you only read its numbers: a supply voltage and two currents, as on any part.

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

A specification is only true under the conditions printed beside it. Vishay's TLHR5400 red LED gives its **forward voltage** (the voltage across the lit LED) at 20 mA and its brightness at 10 mA, both at 25 °C. Its 30 mA current limit holds only while the air around it is at most 65 °C.

```figure
id: led-conditions
kind: interactive
what: Three rows of the Vishay TLHR5400 red LED datasheet (document 83012), each with its conditions in blue - DC forward current at most 30 mA (absolute maximum, Tamb ≤ 65 °C), forward voltage 2 V typical and 3 V maximum (IF = 20 mA, 25 °C), brightness at least 1.6 and typically 10 mcd (IF = 10 mA, 25 °C) - under the table heading "Tamb = 25 °C unless otherwise specified". Sliders set the learner's LED current (0 to 40 mA) and air temperature (−40 to 100 °C); each row turns green (applies), amber (other conditions) or red (over the limit), and clicking a row explains why.
teaches: A specified value belongs to its test conditions; when the current or temperature differs, the printed number is no longer a promise.
```

<details class="more"><summary>More detail: the LED's full table, conditions on other parts, and a transistor preview</summary>

**The TLHR5400 (Vishay, document 83012, Rev 2.7, 2024).** Absolute maximum ratings, at 25 °C unless stated: reverse voltage 6 V; DC forward current 30 mA at T<sub>amb</sub> ≤ 65 °C; surge current 1 A for pulses of at most 10 µs; power 100 mW at T<sub>amb</sub> ≤ 65 °C; junction temperature 100 °C; operating range −40 °C to +100 °C; thermal resistance from junction to air 350 K/W. Characteristics at 25 °C: forward voltage 2 V typical and 3 V maximum at 20 mA; luminous intensity at least 1.6 mcd and typically 10 mcd at 10 mA (mcd, millicandela, measures brightness as the eye sees it); dominant wavelength 612 to 630 nm at 10 mA. Its typical graphs show the LED dimmer when hot (Fig. 8) and its voltage rising with current (Fig. 5).

Always read three things beside a number: the temperature (the table heading often says "T<sub>A</sub> = 25°C unless otherwise noted"), the supply voltage and load, and any footnote.

**A capacitor's value has conditions too.** Murata's 4.7 µF, 25 V X7R part (GRM31CR71E475KA88) stays within ±15 % from −55 °C to +125 °C with no voltage applied. With a steady DC voltage across it an X7R loses much more: Murata's plotted example, a 0.1 µF, 50 V X7R, falls to roughly half at 50 V (read from a graph).

**Temperature can change a number by orders of magnitude.** The 1N4148 diode's reverse leakage current is at most 25 nA at 20 V and 25 °C, and at most 50 µA at the same voltage with the junction at 150 °C: a factor of 50 × 10<sup>−6</sup> / 25 × 10<sup>−9</sup> = 2000.

**Preview: the 2N3904 transistor (onsemi, Rev 9, 2021),** taught in [the transistor chapter](#/chapter/transistors-bjt-mosfet). Its gain (output current ÷ input current) is guaranteed as at least 40, 70, 100 (at most 300), 60 and 30 at 0.1, 1, 10, 50 and 100 mA, all at V<sub>CE</sub> = 1.0 V. The well-known "100 to 300" is the 10 mA row only. Note 2 says the gain is measured with a pulse test (at most 300 µs, duty cycle at most 2 %) so the part does not heat up. Other maximum ratings: V<sub>CEO</sub> 40 V, I<sub>C</sub> 200 mA continuous, 625 mW at 25 °C. V<sub>CE(sat)</sub> is at most 0.2 V at I<sub>C</sub> = 10 mA with I<sub>B</sub> = 1 mA: a forced gain of 10, not the 100 to 300 of the other rows.

**The 1N4148 (Vishay, Rev 1.6, 2024),** taught in [the diode chapter](#/chapter/diodes-leds). Absolute maximum: reverse voltage 75 V, repetitive peak reverse 100 V, forward current 300 mA continuous, 150 mA average. Guarantees: forward voltage at most 1 V at 10 mA, reverse current at most 25 nA at 20 V and 25 °C, capacitance at most 4 pF, and a reverse recovery time of 4 ns or 8 ns depending on the test circuit: two rows, two sets of conditions.

</details>

## Read a limit off a graph

Some limits come as graphs. Read the axes first, then find your point. The LED's Fig. 1 plots its allowed current against air temperature: flat at 30 mA up to 65 °C, then a straight line to 0 mA at 100 °C. At 80 °C you are 20 of those 35 degrees from the end, so the limit is 30 × 20 / 35 ≈ 17 mA.

```figure
id: led-derating-graph
kind: interactive
what: The Vishay TLHR5400 red LED's maximum DC current against ambient temperature, redrawn from document 83012 Fig. 1: temperature 0 to 100 °C across, current 0 to 40 mA up, a green allowed area under a line that is flat at 30 mA to 65 °C and falls straight to 0 mA at 100 °C. The learner drags an operating point; dashed guides and two marks read off the most current at that temperature and the hottest air for that current. Buttons jump to 20 mA at 25 °C, 20 mA at 80 °C and 10 mA at 85 °C.
teaches: How to read and interpolate a limit graph to check that a current and temperature are inside a rating (17 mA allowed at 80 °C; 20 mA allowed up to about 77 °C).
```

<details class="more"><summary>More detail: graph habits, and a speed-grade graph (preview)</summary>

Three habits for graphs:

- **Read the axes first.** On a log axis equal spacing means equal ratios. A straight line on log-log axes is a power law.
- **Read the legend and conditions.** A family of curves has one curve per value of a third variable. The Vishay 1N4148's Figure 1 plots forward voltage against junction temperature, one curve per forward current (0.1, 1, 10 and 100 mA): the voltage depends strongly on current and falls as temperature rises. "0.7 V per silicon diode" is a rule of thumb for a mid-range current, not a datasheet value.
- **Know what the graph is.** Curves are typical and not guaranteed unless the caption says otherwise, and reading one is accurate to a few percent of the axis at best. The LED's Fig. 1 sits under the heading "Typical characteristics", but its flat part is the 30 mA absolute maximum "at T<sub>amb</sub> ≤ 65 °C" from the ratings table, and it ends at the 100 °C junction limit. The line in between is a straight-line interpolation: 30 × (100 − T) / 35 mA, so 12.9 mA at 85 °C, and 20 mA is allowed up to 100 − 35 × 20 / 30 ≈ 76.7 °C.

**Preview: the ATmega328P speed grade (Microchip DS40002061B, 2020),** for [the microcontroller chapter](#/chapter/microcontrollers-arduino). Its fastest allowed clock depends on its supply (Figure 29-1), linear between 1.8 V (4 MHz) and 2.7 V (10 MHz) and between 2.7 V and 4.5 V (20 MHz), flat to 5.5 V. A 16 MHz clock needs at least 2.7 + (16 − 10) / 10 × 1.8 = 3.78 V, and 3.3 V allows about 10 + (0.6 / 1.8) × 10 = 13.3 MHz, so a 3.3 V board must use a lower clock, for example 8 MHz. Before powering such a board, read the pinout and package (Sections 1 and 39), the absolute maximums (29.1), the VCC range and this graph.

</details>

## Decode what is printed on the part

Small parts carry codes, not words. Colour bands give a resistor's value: digits, then a multiplier, then the tolerance.

```figure
id: resistor-colour-code
kind: interactive
what: A through-hole resistor with clickable bands and the IEC 60062 colour table beside it. The learner picks a colour for each band and reads the decode (digits, multiplier, tolerance), with worked examples such as violet-green-yellow-gold = 75 × 10^4 = 750 kΩ ±5 %, brown-black-orange-gold = 10 kΩ ±5 % and the five-band red-yellow-white-orange-brown = 249 kΩ ±1 %. A "Turn it round" button reads the same resistor from the wrong end.
teaches: How to read bands from the end nearest the first band, which band is the multiplier, which is the tolerance, and why reading from the wrong end gives a wrong value.
```

Tiny parts print digits instead: the significant figures, then the number of zeros. `103` is 10 and three zeros, 10 000 Ω = 10 kΩ. A capacitor counts in picofarads, so `104` is 100 000 pF = 100 nF.

A part number is a row of fields, each decoded from the maker's own table. Start with the Murata capacitor; the 2N3904 and ATmega328P are previews of later chapters.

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

A **package** is the body a part is sealed in. Through-hole leads go through holes in the board; surface-mount parts sit on pads. **Pitch** is the spacing between pins, and a thermal pad is a metal pad underneath that carries heat away.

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

Heat flows like current through a resistor. An LED's chip, its **junction**, sits R<sub>thJA</sub> × P above the air. P is the power turned to heat (V × I), and R<sub>thJA</sub>, the **thermal resistance** from junction to air, is in °C per watt. The TLHR5400 lists 350 °C/W and a 100 °C junction limit. At 2 V and 20 mA, P = 40 mW, so the chip sits 0.04 × 350 = 14 °C above the air.

```figure
id: led-heat
kind: interactive
what: A heat path drawn like a circuit - the LED chip (junction) at the top, a resistor labelled RthJA 350 °C/W, the air at the bottom, and an arrow carrying the heat P in mW - beside a thermometer scale from 0 to 120 °C with the air temperature, the junction temperature, the rise between them and a red 100 °C limit line. Sliders set the LED current (0 to 40 mA) and the air temperature (0 to 100 °C), and a switch picks the typical 2 V or maximum 3 V forward voltage. Read-outs give P = V × I, the rise and the junction temperature. Numbers from the Vishay TLHR5400 datasheet.
teaches: Thermal resistance as a resistor in a heat path (temperature like voltage, power like current), and the estimate T junction = T air + RthJA × P against a limit.
```

This explains the graph: at 65 °C air, the rated 100 mW lifts the chip 0.1 × 350 = 35 °C, exactly to its 100 °C limit. Bigger parts add a step, junction to case to air, so a heat sink on the case helps. *Preview:* the next drawing shows this for the 2N3904 transistor of [the transistor chapter](#/chapter/transistors-bjt-mosfet); read only its heat numbers.

```figure
id: thermal-chain
kind: interactive
what: A thermal resistor chain drawn like a circuit: heat P enters at the junction, flows through RθJC (83.3 °C/W for the 2N3904) to the case and on to the 25 °C ambient, with RθJA (200 °C/W) as the total. A temperature scale shows ambient, the junction temperature and the 150 °C limit. Beside it, a derating plot shows allowed power falling linearly from 625 mW at 25 °C to 0 at 150 °C (400 mW at 70 °C), with a draggable operating point and power and ambient knobs.
teaches: Thermal resistance as a resistor chain (temperature as voltage, power as current), and derating as the straight line that results.
```

<details class="more"><summary>More detail: thermal resistance, derating, and ESD ratings</summary>

**Junction temperature** T<sub>J</sub> is the temperature of the chip inside the part. The TLHR5400 LED lists 100 °C, the 2N3904 150 °C and the 1N4148 175 °C. **Thermal resistance** is the temperature rise per watt along a heat path, in °C/W (or K/W, the same size of step): R<sub>θJA</sub> (Vishay writes R<sub>thJA</sub>) from die to surrounding air, R<sub>θJC</sub> from die to package surface, used with a heat sink. Then

T<sub>J</sub> = T<sub>A</sub> + R<sub>θJA</sub> × P.

For the LED with its worst-case 3 V at 20 mA, P = 60 mW and the chip sits 21 °C above the air. The LED's two 65 °C limits agree with this sum: 65 + 350 × 0.1 = 100 °C. Above 65 °C the allowed power falls 1/350 W, about 2.9 mW, per degree, which is the straight line of Fig. 1.

**The 2N3904 (preview).** It lists R<sub>θJA</sub> = 200 °C/W and R<sub>θJC</sub> = 83.3 °C/W. At T<sub>A</sub> = 25 °C the 150 °C limit allows (150 − 25) / 200 = 0.625 W, the 625 mW the datasheet lists. **Derating** lowers the allowed power as the air warms: 5.0 mW/°C above 25 °C (1/200). At 70 °C that is 625 − 5 × 45 = 400 mW, and at 85 °C, 625 − 5 × 60 = 325 mW.

Texas Instruments warns that R<sub>θJA</sub> is measured on a standardised test board, and calls using it to predict junction temperature in a real system "a misapplication" that can give "extremely erroneous values", because the real board is a different heat sink. Unless its test conditions are reported, the number "should be considered suspect". Use it to compare packages and for a first estimate, and measure or model the real board when the margin is small.

**ESD ratings.** TI's report describes ratings for the human body model (HBM) and the charged device model (CDM), tested to JEDEC standards. They say how much static the part survives during handling, not during operation, and do not mean you can skip static precautions.

</details>

## Common mistakes

- **Designing to the absolute maximum.** The LED's 30 mA is a damage limit, not a target.
- **Budgeting with typical values.** Use the worst-case minimum or maximum.
- **Ignoring the conditions.** The LED's 30 mA holds only up to 65 °C air.
- **Reading a typical graph as a spec.**
- **Plugging a chip in rotated.** Check the notch or dot every time.
- **Treating R<sub>thJA</sub> as exact.** It is measured on a test board, not yours.
- **Guessing the letters at the end of a part number, or trusting an old copy.** Check the ordering table, the revision and the errata (the maker's list of known faults).
- **Reading colour bands from the wrong end.**

## Check yourself

<details><summary>1. A datasheet lists a power supply part's output current as 1.5 A typical and 1.0 A minimum at 25 °C. Your design needs 1.2 A at 70 °C. Can you rely on it?</summary>

No. The guaranteed number is the 1.0 A minimum, which is below your 1.2 A need, and it is stated at 25 °C. The 1.5 A typical is not a guarantee, and your temperature is different. Check the datasheet's conditions and its graphs for the behaviour at 70 °C, and choose a part with a guaranteed margin.
</details>

<details><summary>2. A resistor has bands brown, black, red, silver. A second has bands yellow, violet, orange, gold. What are their values and tolerances? Which of them would you use for a precision divider?</summary>

Brown-black-red-silver: digits 1 and 0, multiplier ×100, so 10 × 100 = 1 kΩ, and silver is ±10 %. Yellow-violet-orange-gold: digits 4 and 7, multiplier ×1000, so 47 kΩ, and gold is ±5 %. Neither is a precision part. For a divider you would look for a 1 % part (five bands, last band brown) or tighter, because the divider's ratio error follows the tolerances of both resistors.
</details>

<details><summary>3. A tiny surface-mount capacitor is marked <kbd>224</kbd> and a resistor <kbd>2201</kbd>. What are the values?</summary>

For the capacitor, 22 × 10<sup>4</sup> pF = 220,000 pF = 220 nF = 0.22 µF. For the resistor, the four-digit code is 220 × 10<sup>1</sup> = 2,200 Ω = 2.2 kΩ. A different code on a given part could mean something else, so confirm with the manufacturer's marking guide if it matters.
</details>

<details><summary>4. A TLHR5400 red LED runs at 15 mA in a box whose air reaches 85 °C. Is it inside its rating? What is the hottest air it could take at 15 mA?</summary>

No. At 85 °C the derating line allows 30 × (100 − 85) / 35 ≈ 12.9 mA, and 15 mA is more than that. Reading the graph the other way, 15 mA is half of 30 mA, so it is allowed until the line has fallen halfway: 65 + 35 / 2 = 82.5 °C. Lower the current to about 12 mA (a larger resistor), or keep the box cooler.
</details>

<details><summary>5. The Murata 4.7 µF capacitor in the part-number drawing is rated 25 V (its <kbd>1E</kbd> field), and Murata defines rated voltage as the most that may be applied continuously. Can you use it across a 24 V supply, and what else from the previous chapter should worry you?</summary>

The 25 V is a limit, and 24 V is under it, so it is allowed, but with only 1 V of margin for any spike when the supply switches on. The bigger worry is that X7R ceramics lose capacitance with a steady DC voltage across them, and the loss grows towards the rating (Murata's plotted 0.1 µF, 50 V example falls to roughly half at 50 V). Near 24 V expect far less than 4.7 µF. Choose a 50 V part, or check that exact part's DC-voltage curve and design with the lower value.
</details>

<details><summary>6. Two datasheets for a part you have not met differ on the maximum supply current: 12 mA in one and 9 mA in the other. What do you do?</summary>

First check that they describe the same part and the same conditions: the same revision, the same supply voltage, clock speed and temperature. Then find out which one is from the manufacturer of the part you will buy. If you cannot resolve it, design with the larger value (12 mA), contact the manufacturer, and check the errata and the revision history to see whether one is out of date.
</details>

<details><summary>7. A TLHR5400 red LED runs at 10 mA in a box at 50 °C. Which of these printed numbers still apply as printed: the 30 mA limit, the 3 V maximum forward voltage, the 1.6 mcd minimum brightness?</summary>

Only the 30 mA limit: its condition is air at most 65 °C, and 50 °C meets it, with 10 mA well inside. The 3 V maximum is stated at 20 mA and 25 °C, so it is not promised here; at less current an LED takes less voltage, so 3 V is still a sensible upper estimate for choosing the resistor. The 1.6 mcd is stated at the right current but at 25 °C, so at 50 °C it is not promised, and the typical graphs show the LED dimmer when hot.
</details>

## Go deeper

**Practise on a real document.** Download the TLHR5400 datasheet (under Sources). Write down three absolute maximums, one guaranteed value with its conditions and one typical value, then find Fig. 1 and redo the 80 °C read.

**Read the guide behind a vendor's format.** TI's report on standard-logic datasheets defines every parameter, section by section.

**Buy and measure.** Measure a few 1 % and 5 % resistors of the same marked value and compare the spread with the tolerance, allowing for your multimeter's accuracy.

**Where this goes next.** The power supply chapter reads a regulator's limits. The diode, transistor and microcontroller chapters return to the 1N4148, 2N3904 and ATmega328P datasheets used in the previews here.
