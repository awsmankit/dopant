# ChipCraft fact research (chapters 2-10 part data)

Checked 2026-11-27. Rule: every number below was read from the document named, or is flagged.
Tags used on every row:
- PRIMARY = I downloaded the manufacturer / standards document and read its text (or rendered the page image).
- SECONDARY = read from a web page that is not the maker or the standard.
- GRAPH = value read off a plotted curve, accuracy about +/- 5 % of the axis, not a tabulated spec.
- DERIVED = my arithmetic from a stated formula, shown so it can be re-checked.
- UNVERIFIED = could not be confirmed; do not show to learners.

Suggested `kind` for `facts.js`: tables from datasheets are `datasheet`; Ohm-type laws and the I2C RC derivation are `physics`; anything we choose (for example "learners use 20 mA per pin") is `assumption`.

---

## 1. Arduino Uno R3 and ATmega328P

Sources
- Uno R3 tech specs (Arduino docs source): https://raw.githubusercontent.com/arduino/docs-content/main/content/hardware/uno/boards/uno-rev3/tech-specs.yml (the rendered page https://docs.arduino.cc/hardware/uno-rev3/ is client-side rendered and its table did not come through a fetch). PRIMARY (Arduino's own docs repository).
- Uno R3 datasheet A000066: https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf (footer "Modified 19/11/2026", revision 5). PRIMARY.
- ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (2020): https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf . PRIMARY. This is the full datasheet (800+ pages). Section numbers below are from it.
- Arduino core: https://raw.githubusercontent.com/arduino/ArduinoCore-avr/master/cores/arduino/wiring.c , `wiring_analog.c`, `Arduino.h`, `boards.txt`. PRIMARY (source code).
- analogRead reference: https://raw.githubusercontent.com/arduino/reference-en/master/Language/Functions/Analog%20IO/analogRead.adoc (source of https://docs.arduino.cc/language-reference/en/functions/analog-io/analogRead/). PRIMARY.

| Item | Value | Test condition / location | Source type |
|---|---|---|---|
| Board I/O voltage | 5 V | Uno tech-specs.yml "I/O Voltage: 5V" | PRIMARY |
| Chip supply range | VCC 1.8 V to 5.5 V | ATmega DS Table 29-8 header (TA -40 to 85 C, VCC 1.8-5.5 V). Max frequency vs VCC: Fig 29-1, 20 MHz needs VCC 4.5-5.5 V | PRIMARY |
| Board input voltage | 7-12 V nominal | Uno tech-specs.yml; Uno datasheet 2.2 gives VIN 7 min, 12 max; note says VIN absolute max 20 V, not recommended | PRIMARY |
| Clock | 16 MHz (ATmega328P; also 16 MHz on the 16U2) | tech-specs.yml; `boards.txt` `uno.build.f_cpu=16000000L` | PRIMARY |
| Flash / SRAM / EEPROM | 32 KB / 2 KB / 1 KB | tech-specs.yml; datasheet features list 32 KB flash, 2 KB SRAM, 1 KB EEPROM for the 328P | PRIMARY |
| Flash usable by sketches | 32256 bytes (bootloader takes the rest) | `boards.txt` `uno.upload.maximum_size=32256`, `uno.upload.maximum_data_size=2048` | PRIMARY |
| Recommended current per I/O pin | 20 mA | tech-specs.yml "DC Current per I/O Pin: 20 mA". Matches the chip's DC test condition IOL/IOH = 20 mA at VCC = 5 V (DS Table 30-1 notes 3 and 4) | PRIMARY |
| Absolute-maximum current per I/O pin | 40.0 mA | DS Section 29.1 "DC Current per I/O Pin . . . 40.0mA" (stress rating, not for continuous use) | PRIMARY |
| Absolute-maximum current VCC and GND pins | 200.0 mA | DS Section 29.1 "DC Current VCC and GND Pins . . . 200.0mA" | PRIMARY |
| Port-group sum limits | Source: ports C0-C5, D0-D4, ADC7, RESET sum <= 150 mA; ports B0-B5, D5-D7, ADC6, XTAL1/2 sum <= 150 mA. Sink: three groups each <= 100 mA (C0-C5+ADC6/7; B0-B5, D5-D7, XTAL; D0-D4+RESET) | DS Table 30-1 notes 3 and 4 (steady state, non-transient) | PRIMARY |
| Pin output levels at 20 mA | VOL <= 0.9 V at IOL = 20 mA, VCC = 5 V, TA = 85 C; VOH >= 4.2 V at IOH = -20 mA, VCC = 5 V, TA = 85 C | DS Table 30-1 (the 105 C-grade table; it is the only table in this document that lists VOL/VOH, and it quotes the 85 C row) | PRIMARY |
| Input thresholds | VIL <= 0.3 VCC, VIH >= 0.6 VCC for VCC 2.4-5.5 V | DS Table 30-1 | PRIMARY |
| Pull-up resistor (INPUT_PULLUP) | 20 kOhm min, 50 kOhm max | DS Table 30-1 "RPU" | PRIMARY |
| ADC resolution | 10 bits, 0 to 1023 | DS 24.1 features; Table 29-15 "Resolution 10 bits"; Arduino analogRead doc | PRIMARY |
| ADC reference (Arduino default) | AVCC (5 V on the Uno), code 0x3FF = VREF - 1 LSB; internal 1.1 V (1.0-1.2 V) optional | DS 24.2 and Table 24-3 (REFS=01 AVCC; REFS=11 1.1 V); `Arduino.h` line 83 `DEFAULT 1` for the 328P; Table 29-15 VINT 1.0/1.1/1.2 V | PRIMARY |
| ADC 5 V step | 5 V / 1024 = 4.9 mV per count | analogRead doc | PRIMARY (arithmetic is DERIVED, stated in the doc) |
| ADC conversion | Normal conversion = 13 ADC clock cycles; first after enable = 25 cycles | DS 24.4 text and Table 24-1 | PRIMARY |
| ADC clock | Datasheet: input clock 50-200 kHz for full resolution; Table 29-15 clock 50-1000 kHz | DS 24.4 and Table 29-15 | PRIMARY |
| Arduino ADC prescaler | /128 at 16 MHz = 125 kHz | `wiring.c` comment "16 MHz / 128 = 125 KHz" | PRIMARY |
| analogRead() time | 13 / 125 kHz = 104 us per conversion, about 9615 per second | DERIVED from the two rows above. Arduino's text says "about 100 microseconds ... about 10,000 times a second" (analogRead.adoc line 19) | DERIVED + PRIMARY |
| ADC accuracy | Absolute accuracy 2 LSB at VREF = 4 V, VCC = 4 V, ADC clock 200 kHz; INL 0.5 LSB; DNL 0.25 LSB | DS Table 29-15 | PRIMARY |
| Serial (UART) peripheral | 1x USART with fractional baud generator, 1x SPI, 1x I2C (TWI) | Uno datasheet features | PRIMARY |

Disagreements and traps
- The Uno datasheet PDF contradicts itself on clock: Features says "up to 16 MHz", Section 3.2 says "ATmega328P running at up to 20 MHz". The chip can do 20 MHz at 4.5-5.5 V (DS Fig 29-1), the board's crystal is 16 MHz. I trust tech-specs.yml and `boards.txt` (16 MHz).
- The Uno datasheet lists "2.7-5.5 volts" under the ATmega16U2 block only. Do not quote it as the Uno's supply.
- 40 mA is the chip's absolute maximum, not a recommended current. The recommended figure on the Arduino page is 20 mA. Web pages that say "Uno pins give 40 mA" are quoting the absolute maximum.
- 3.3 V pin current (the old "50 mA" claim): the current tech-specs.yml and datasheet do not give it. UNVERIFIED for the current board revision; leave out.
- The Uno datasheet's "PMax" row is literally "xx mA": the board's maximum power consumption is not published there.
- There is no single "total current across all I/O pins" figure for the Uno. The datasheet gives the 200 mA VCC/GND absolute maximum plus the port-group sums above. Teach the port-group sums or just "keep the total well under 100-150 mA".

---

## 2. 2N3904 NPN transistor

Source: onsemi 2N3903/2N3904 data sheet, Rev 9, August 2021 (publication 2N3903/D): https://www.onsemi.com/pdf/datasheet/2n3903-d.pdf — PRIMARY. All values at TA = 25 C unless noted. (The URL I was given for Diodes Inc, ds30041, turned out to be a different 600 mA part, so I used onsemi only.)

| Item | Value | Condition | Source type |
|---|---|---|---|
| hFE at 10 mA | 100 min, 300 max | IC = 10 mA, VCE = 1.0 V | PRIMARY |
| hFE at 100 mA | 30 min, no maximum given | IC = 100 mA, VCE = 1.0 V | PRIMARY |
| hFE other points | 40 min at 0.1 mA, 70 min at 1 mA, 60 min at 50 mA | VCE = 1.0 V | PRIMARY |
| VCE(sat) | 0.2 V max at IC = 10 mA, IB = 1 mA; 0.3 V max at IC = 50 mA, IB = 5 mA | pulse test 300 us, 2 % duty | PRIMARY |
| VBE(sat) | 0.65 V min, 0.85 V max at IC = 10 mA, IB = 1 mA; 0.95 V max at IC = 50 mA, IB = 5 mA | same | PRIMARY |
| VBE(on) | No tabulated value. Figure 17 ("ON" voltages) plots VBE at VCE = 1.0 V: about 0.65 V at 1 mA, about 0.72 V at 10 mA, about 0.85 V at 50 mA, about 1.0 V at 200 mA (25 C) | Fig 17 | GRAPH |
| Typical VCE(sat) | about 0.1 V at IC = 10 mA and IC/IB = 10 | Fig 17 | GRAPH |
| IC maximum | 200 mA continuous | Maximum Ratings | PRIMARY |
| Power dissipation | 625 mW at TA = 25 C (derate 5.0 mW/C); 1.5 W at TC = 25 C | Maximum Ratings | PRIMARY |
| Voltage limits | VCEO 40 V, VCBO 60 V, VEBO 6.0 V | Maximum Ratings | PRIMARY |
| Junction temperature | -55 to +150 C | Maximum Ratings | PRIMARY |
| Switching | td 35 ns, tr 35 ns, ts 200 ns, tf 50 ns max | VCC = 3 V, IC = 10 mA, IB1 = IB2 = 1 mA | PRIMARY |

Traps
- Most "VBE = 0.7 V" lesson text is a rule of thumb. The datasheet only guarantees VBE(sat) 0.65-0.85 V at 10 mA. Treat 0.7 V as `physics`/rule-of-thumb and say so.
- hFE has a 3:1 spread at one current (100-300 at 10 mA) and falls at 100 mA (30 min). Use "forced beta of 10" (IC/IB = 10) for saturated switching because that is how the datasheet defines VCE(sat).

---

## 3. 1N4148 and 1N4007

Sources
- Vishay 1N4148, Rev 1.6, 07-Nov-2024, doc 81857: https://www.vishay.com/docs/81857/1n4148.pdf — PRIMARY.
- Diodes Inc 1N4001-1N4007, DS28002 Rev 11-3, July 2024: https://www.diodes.com/assets/Datasheets/ds28002.pdf — PRIMARY. (Its characteristic curves would not render legibly; table values only.)
- Vishay 1N4001-1N4007, rev 29-Apr-2020, doc 88503: https://www.vishay.com/docs/88503/1n4001.pdf — PRIMARY (second source for the 1N4007).

| Part | Item | Value | Condition | Source type |
|---|---|---|---|---|
| 1N4148 | VF | 1 V max (no typical given) | IF = 10 mA, 25 C | PRIMARY |
| 1N4148 | VF, typical curve | about 0.55 V at 0.1 mA, 0.62 V at 1 mA, 0.72 V at 10 mA, 0.88 V at 100 mA | Fig 1, Tj = 25 C | GRAPH |
| 1N4148 | Reverse voltage VR | 75 V DC; VRRM 100 V; breakdown V(BR) 100 V min at IR = 100 uA | 25 C | PRIMARY |
| 1N4148 | Max forward current | IF 300 mA continuous; IFRM 500 mA repetitive; IF(AV) 150 mA average; IFSM 2 A for 1 us | 25 C | PRIMARY |
| 1N4148 | Leakage | 25 nA max at VR = 20 V; 5 uA max at VR = 75 V | 25 C | PRIMARY |
| 1N4148 | Reverse recovery | trr 4 ns max (IF = 10 mA, VR = 6 V, iR = 0.1 x IR, RL = 100 ohm); 8 ns max (IF = IR = 10 mA, iR = 1 mA) | | PRIMARY |
| 1N4148 | Capacitance | 4 pF max | VR = 0, f = 1 MHz | PRIMARY |
| 1N4007 | VF | 1.0 V max (Diodes) / 1.1 V max (Vishay) | IF = 1.0 A, 25 C | PRIMARY (two makers differ) |
| 1N4007 | Reverse voltage | VRRM = VR = 1000 V; VR(RMS) 700 V | | PRIMARY (both agree) |
| 1N4007 | Average forward current | IO 1.0 A | Diodes: TA = 75 C, leads at 9.5 mm; Vishay IF(AV) 1.0 A | PRIMARY |
| 1N4007 | Surge | IFSM 30 A, 8.3 ms half sine | | PRIMARY |
| 1N4007 | Reverse current | 5 uA max at 25 C, 50 uA max at 100 C (Diodes) / 125 C (Vishay) at rated VR | | PRIMARY |
| 1N4007 | Capacitance | 8 pF (1N4007, Diodes) / 15 pF (Vishay, all types) | 4 V, 1 MHz | PRIMARY |

Traps
- "A silicon diode drops 0.7 V" is a typical figure. The 1N4148 datasheet only bounds VF at 1 V at 10 mA; the curve says about 0.72 V at 10 mA but 0.55 V at 0.1 mA and 0.88 V at 100 mA. Tie the number to a current.
- Diodes Inc marks the 1N4001-1N4007 "NOT RECOMMENDED FOR NEW DESIGNS" (DS28002 header). Still the standard teaching part and widely sold.
- 1N4007 VF max differs by maker (1.0 V vs 1.1 V). I would quote "about 1 V max at 1 A" and name the maker.

---

## 4. Capacitors: electrolytic tolerance/polarity and X7R behaviour

Sources
- Vishay BCcomponents "Aluminum Electrolytic Capacitors" introduction, doc 28356, rev 13-Feb-2026: https://www.vishay.com/docs/28356/alucapsintrobcc.pdf — PRIMARY (a maker's general-information document). I tried the Panasonic catalog (industrial.panasonic.com) but the host timed out repeatedly, so it is not used.
- Rubycon YXF series sheet (now marked obsolete): https://www.rubycon.co.jp/wp-content/uploads/catalog-aluminum/YXF.pdf — PRIMARY, but obsolete part; used only as an example of the tolerance line.
- Murata GRM31CR71E475KA88 reference sheet (JEMCGC-2701X): https://pim.murata.com/asset/pim4/ceramicCapacitorSMD/GRM31CR71E475KA88-01-EN_PDF_CERAMICCAPACITORSMD — PRIMARY.

Electrolytic
- Tolerance: Vishay doc 28356, "Tolerance on rated capacitance" preferred values: -20/+20 % letter M, -10/+50 % T, -10/+30 % Q, -10/+10 % K ("These values depend on the relevant series"). Marking section: "M for +/-20 %", "K for +/-10 %", "T for -10/+50 %", "Q for -10/+30 %", per IEC 60062. PRIMARY.
- Typical series line: Rubycon YXF "Capacitance Tolerance +/-20 % (20 C, 120 Hz)". PRIMARY.
- Polarity: Vishay doc 28356, Marking: "Polarity identification: Strip, band or negative symbol ('-' sign) to indicate the negative terminal and / or a '+' sign to identify the positive terminal." Also defines "Reverse voltage (Urev): the maximum voltage applied in the reverse polarity direction" (no numeric limit in that document). PRIMARY.
- UNVERIFIED: how much reverse voltage a typical part survives (Vishay gives the definition only). Do not show a number.
- Note: manufacturer marking varies by series (stripe, minus sign, or plus sign). The convention "stripe marks the negative lead" is the common case, not a universal rule. On through-hole radial parts the negative lead is also usually the shorter one, which I did NOT verify here.

Ceramic X7R (Murata GRM31CR71E475KA88, 1206, 4.7 uF, 25 V, temperature code R7)
- Temperature: "R1, R7: Within +/-15 % (-55 C to +125 C)" at no bias; reference temperature 25 C. Table 4 row 8. PRIMARY.
- Under bias (same table): "50 % of the rated voltage: B1 within +10/-30 %, R1 within +15/-40 %". Only B1 and R1 are listed with bias; the R7 row has no bias spec. PRIMARY.
- DC bias: Murata Notice section 5, "The capacitance value of a high dielectric constant type capacitor changes depending on the DC voltage applied ... the rate of capacitance change becomes larger as voltage increases, even if the applied voltage is below the rated voltage." Their example curve is X7R(R7) 0.1 uF, 50 V rated. Read off that plot: roughly -10 % at 20 V, -25 % at 30 V, -40 % at 40 V, -50 % at 50 V (rated). GRAPH, one example part; accuracy about +/- 5 points. The size of the effect depends strongly on case size and capacitance; this is one example, not a general rule. The 10 uF 6.3 V example in the same notice shows a different curve.
- Not found: a Murata/KEMET numeric DC-bias table for a specific part. KEMET's DC-bias page was fetched but contained no readable numbers.

---

## 5. E12 and E24 series, and the resistor colour code

Sources
- IEC 60063:2015 (Preferred number series for resistors and capacitors), free preview sample from iTeh: https://cdn.standards.iteh.ai/samples/21131/0b431abe83d64551accdfaebc210796e/IEC-60063-2015.pdf — PRIMARY (Table 1 and Table 3 are inside the preview).
- Vishay E-Series Values, doc 28372, rev 22-Aug-12 ("according to IEC 60063"): https://www.vishay.com/docs/28372/e-series.pdf — PRIMARY, agrees with the standard.
- IEC 60062:2016 (Marking codes for resistors and capacitors), free preview sample from iTeh: https://cdn.standards.iteh.ai/samples/20940/4ae014b83a7c49adb888d27fd4b35b6b/IEC-60062-2016.pdf — PRIMARY (the preview includes Table 1 and Clause 3.3). Official page: https://webstore.iec.ch/en/publication/25395 (not opened). Suggested URL for `SOURCES.iec60062` in facts.js, which currently has none.
- ROHM application note 67AN061E "List of Nominal Resistance Values" (Dec 2024): https://fscdn.rohm.com/en/products/databook/applinote/passive/resistor/common/list_of_nominal_resistance_values_an-e.pdf — PRIMARY (manufacturer). Confirms the historical-rounding note below.

E series (per decade, IEC 60063 Table 1, two significant digits)
- E12: 10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82
- E24: 10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91
- E6: 10, 15, 22, 33, 47, 68. E3: 10, 22, 47.
- Derivation: "The E12 series is derived from the E24 series by omitting every second term" (IEC 60063). Each value times 10^n.
- Tolerance pairing, IEC 60063 Table 3: E6 +/-20 %, E12 +/-10 %, E24 +/-5 %, E48 +/-2 %, E96 +/-1 %. Wider than +/-20 %: E3.
- Note in IEC 60063: E24 values 27 to 47 and 82 "divert from the exact" geometric rule for historical reasons (ratio 10^(1/24) = 1.101, ROHM Table 3). So "each value is 21 % bigger" for E12 is approximate: ratio 1.212 theoretical.

Colour code (IEC 60062:2016 Table 1; code, significant numeral, multiplier, tolerance %, TCR 10^-6/K)

| Colour | Digit | Multiplier | Tolerance % | TCR ppm/K |
|---|---|---|---|---|
| None | - | - | +/-20 | - |
| Pink | - | x10^-3 | - | - |
| Silver | - | x10^-2 | +/-10 | - |
| Gold | - | x10^-1 | +/-5 | - |
| Black | 0 | x1 | - | +/-250 |
| Brown | 1 | x10 | +/-1 | +/-100 |
| Red | 2 | x100 | +/-2 | +/-50 |
| Orange | 3 | x1 k | +/-0.05 | +/-15 |
| Yellow | 4 | x10 k | +/-0.02 | +/-25 |
| Green | 5 | x100 k | +/-0.5 | +/-20 |
| Blue | 6 | x1 M | +/-0.25 | +/-10 |
| Violet | 7 | x10 M | +/-0.1 | +/-5 |
| Grey | 8 | x100 M | +/-0.01 | +/-1 |
| White | 9 | x1 G | - | - |

Band rules (IEC 60062:2016 Clause 3.3), PRIMARY:
- 3 bands (digit, digit, multiplier): tolerance +/-20 %; example blue-grey-red = 6.8 kOhm +/-20 % (Fig 1).
- 4 bands: two digits, multiplier, then "the last and wider band" for tolerance; example violet-green-yellow-gold = 750 kOhm +/-5 % (Fig 2). This matches the `colorCode` fact in facts.js.
- 5 bands: three digits, multiplier, tolerance; example red-yellow-white-orange-brown = 249 kOhm +/-1 % (Fig 3).
- 6th band (optional) is TCR, only with the 3-digit format.
- Pink (x10^-3) is new in the 2016 edition (clause on code colours). The first band is the one nearest an end of the body, bands placed so the reading cannot be mistaken (summary of Clause 3.2; the standard's wording was only partly visible in the preview).

Traps
- A colour chart I was shown (reproduced from memory, not from a source) gave grey as +/-0.05 % and orange/yellow as no tolerance. I did not survey web charts, but that one disagrees with the standard. IEC 60062:2016 Table 1 says grey +/-0.01 %, orange +/-0.05 %, yellow +/-0.02 %. For a 4-band teaching resistor only gold, silver (and none) matter. The IEC text uses Table 1 only; I did not check EIA RS-198.
- That chart also lacked pink. Treat charts without a source as unreliable.

---

## 6. I2C, SPI, UART

I2C. Source: NXP UM10204 "I2C-bus specification and user manual", Rev. 7.0, 1 October 2021. The nxp.com URL (https://www.nxp.com/docs/en/user-guide/UM10204.pdf) returned 404 to me; I read an identical copy from a mirror (https://www.pololu.com/file/0J435/UM10204.pdf, same bytes as the Internet Archive copy of the nxp URL). PRIMARY document, mirror download. Check the live NXP link before shipping.

| Item | Value | Where | Source type |
|---|---|---|---|
| Standard-mode clock | 0 to 100 kHz (kbit/s) | Table 11, fSCL; also Section 3.1.1 | PRIMARY |
| Fast-mode clock | 0 to 400 kHz | Table 11 | PRIMARY |
| Fast-mode Plus / High-speed / UFm | 1 MHz / 3.4 Mbit/s / 5 Mbit/s (UFm is unidirectional, push-pull) | Table 11, Section 3.1.1, abstract | PRIMARY |
| Open-drain rule | "Both SDA and SCL are bidirectional lines, connected to a positive supply voltage via a current-source or pull-up resistor. When the bus is free, both lines are HIGH. The output stages of devices connected to the bus must have an open-drain or open-collector to perform the wired-AND function." | Section 3.1.1 | PRIMARY |
| Logic levels | VIL max 0.3 VDD; VIH min 0.7 VDD | Table 10 | PRIMARY |
| Sink current | VOL max 0.4 V at 3 mA sink, VDD > 2 V (Standard and Fast); IOL min 3 mA at VOL 0.4 V; Fm+ 20 mA | Table 10 | PRIMARY |
| Max rise time | Standard 1000 ns; Fast 300 ns (min 20 ns); Fm+ 120 ns | Table 11 (tr) | PRIMARY |
| Max bus capacitance | 400 pF (Standard, Fast); 550 pF (Fm+) | Table 11 (Cb) | PRIMARY |
| Pull-up sizing | Rp(max) = tr / (0.8473 x Cb) (Eq. 1); Rp(min) = (VDD - VOL(max)) / IOL (Eq. 2). The 0.8473 comes from V(t) = VDD(1 - e^(-t/RC)) between 0.3 VDD and 0.7 VDD (t1 = 0.3566749 RC, t2 = 1.2039729 RC) | Section 7.1, page 50 | PRIMARY |
| Worked values (mine) | Standard-mode, Cb = 100 pF: Rp(max) = 1000 ns / (0.8473 x 100 pF) = 11.8 kOhm. Fast-mode, Cb = 100 pF: 300 ns gives 3.54 kOhm. 5 V, VOL 0.4 V, 3 mA: Rp(min) = 1.53 kOhm | | DERIVED |
| ATmega328P cross-check | TWI up to 400 kHz, needs fCK > max(16 fSCL, 250 kHz); VOL 0.4 V at 3 mA; tr max 300 ns | ATmega DS Table 29-14 | PRIMARY |

Table numbering note: in Rev 7.0, Table 10 is the I/O-stage electrical table (VIL, VIH, VOL, IOL) and Table 11 is the bus timing table (fSCL, tr, Cb). The Rev 7.0 text in Section 7.1 says the rise time is "from Table 10", but tr is actually in Table 11 (a cross-reference slip in the manual). Earlier revisions numbered the tables differently, so always name the revision.
Also: Rev 7.0 uses "controller / target", the older documents "master / slave".

SPI. There is no formal standard.
- Primary vendor reference I could read: Microchip ATmega48A/.../328P DS40002061B, Section 19 "SPI". Full-duplex three-wire synchronous transfer, master or slave, LSB- or MSB-first, "four combinations of SCK phase and polarity" set by CPHA/CPOL (Table 19-2: mode 0 CPOL=0 CPHA=0 sample on rising edge; mode 1 CPOL=0 CPHA=1; mode 2 CPOL=1 CPHA=0; mode 3 CPOL=1 CPHA=1). Pins MOSI, MISO, SCK, SS (Table 19-1). Clock = fosc/2, /4, /8, /16, /32, /64, /128 (Table 19-5, seven programmable rates plus double speed). 16 MHz / 2 = 8 MHz maximum SCK on the Uno. PRIMARY.
- Analog Devices: "Introduction to SPI Interface" (Analog Dialogue 52-09): https://www.analog.com/en/resources/analog-dialogue/articles/introduction-to-spi-interface.html and AN-1248 "SPI Interface": https://www.analog.com/en/resources/app-notes/an-1248.html . I could NOT open either page (analog.com timed out on every attempt). A web search summary says AN-1248 calls SPI a "de facto standard, but not a de jure" one and that the signals are SCLK/MOSI/MISO/CS with modes 0-3. That is SECONDARY and UNVERIFIED against the page text. Fetch AN-1248 before putting a quote on the site.

UART (ATmega328P USART, DS Section 20)
- Frame, Section 20.4: "1 start bit; 5, 6, 7, 8, or 9 data bits; no, even or odd parity bit; 1 or 2 stop bits" (30 valid combinations); start bit always low, stop bit always high, idle line high, LSB sent first. 8N1 = 1 start + 8 data + no parity + 1 stop = 10 bit times per byte (DERIVED from the frame definition). PRIMARY.
- Baud: BAUD = fOSC / (16 (UBRRn + 1)) normal mode (Table 20-1). At fosc = 16 MHz (Table 20-7): 9600 baud UBRR = 103, error 0.2 %; 115.2k baud UBRR = 8, error -3.5 % (U2X = 0) or UBRR = 16, error 2.1 % (U2X = 1); 57.6k 2.1 % (U2X = 0); 250k and 1M exact. Listed rates: 2400, 4800, 9600, 14.4k, 19.2k, 28.8k, 38.4k, 57.6k, 76.8k, 115.2k, 230.4k, 250k, 0.5M, 1M. PRIMARY.
- "Typical baud rates" is a convention; the datasheet table is the only primary list I used.
- Ten bit times at 9600 baud = 1.04 ms per byte (DERIVED).

---

## 7. Breadboard and PCB basics

- Breadboard pitch 0.1 in (2.54 mm): BusBoard BB830/SB830 datasheet Rev 2: https://www.busboard.com/documents/datasheets/BPS-DAT-(KIT-BB830+SB830)-Datasheet.pdf . Says the SB830 board has "1258 holes ... drilled on 0.1" (2.54mm) centers" and "the same pattern and spacing as a standard 830 connection point BB830 solderless plug-in breadboard". Also: BB830 830 tie points, rated 36 V, 2 A, wire size 21-26 AWG (0.4-0.7 mm). PRIMARY for that maker; the claim "all breadboards are 0.1 in" is a convention. (Adafruit's product 239 page does not state the pitch.)
- DIP packages on the same 0.1 in grid: ATmega datasheet Section 39.4, 28P3 drawing, "Pitch e .100 BSC", shoulder-to-shoulder width .290-.335 in (nominal .310), overall row spacing eB .430 in max. PRIMARY.
- Copper weight: 1 oz/ft^2 = a layer of copper whose mass is 1 oz per square foot.
  - Thickness from mass: 28.3495 g / 0.092903 m^2 = 305.1 g/m^2; at copper density 8.96 g/cm^3 that is 34.06 um. DERIVED.
  - Eurocircuits states 34.798 um, "1.37 mil", rounded to 35 um in industry, with IPC-4562 allowing up to 10 % under (https://www.eurocircuits.com/technical-guidelines/understanding-manufacturing-tolerances-on-a-pcb/tolerances-on-copper-thickness/ ; read through a summarising fetch, SECONDARY-ish).
  - IPC-4562A is reported to list 1 oz at a nominal 1.35 mil (34.3 um): SECONDARY, not checked against the standard.
  - TI application note SNVA766 uses 1.4 mil for 1 oz traces (= 35.6 um). PRIMARY for TI's usage.
  - BusBoard SB830 datasheet says "1oz/ft2 copper" without giving a thickness. PRIMARY.
  - Recommendation: say "1 oz copper is about 35 um (1.4 mil)". The spread across sources is 34.0 to 35.6 um, so do not show more than two significant figures.
- IPC-2221 trace current: I = k x dT^0.44 x A^0.725, I in amps, dT = temperature rise in C, A = cross-section in square mils (width x thickness), k = 0.048 external layers, k = 0.024 internal layers. The TI application note SNVA766 (April 2017, https://www.ti.com/lit/an/snva766/snva766.pdf) states exactly these: "For IPC-2221 internal layers: k = 0.024, b = 0.44, c = 0.725; external layers: k = 0.048, b = 0.44, c = 0.725" and the width form Width = (Current / (k x dT^b))^(1/c) / Thickness. PRIMARY for TI's statement; SECONDARY for IPC-2221 itself, which is paywalled (I did not read it). The section number "IPC-2221 Section 6.2" comes only from web calculators: UNVERIFIED.
  - DERIVED examples (1 oz = 1.4 mil, external, dT = 10 C): a 10 mil (0.254 mm) wide trace has A = 14 mil^2 and I = 0.048 x 10^0.44 x 14^0.725 = 0.90 A. Inner layer: 0.45 A. Width for 1 A at dT = 10 C, external, 1.378 mil copper = 11.8 mil (0.30 mm).
  - Limits: the curves behind the formula date from old MIL-STD-275 tests and the usual validity range is 10-100 C rise and up to about 35 A (secondary-source statements, UNVERIFIED). IPC-2152 (2009) is the newer test-based standard and is less conservative. For teaching use say "conservative rule of thumb".

---

## 8. MOSFETs

Sources
- Infineon/International Rectifier IRLZ44NPbF, document PD-94831 (11/11/03): https://www.infineon.com/dgdl/irlz44npbf.pdf?fileId=5546d462533600a40153567206892720 — PRIMARY, table checked on the rendered page.
- onsemi 2N7000G, Rev 8, April 2011: https://www.onsemi.com/download/data-sheet/pdf/2n7000-d.pdf — PRIMARY (an old revision; the current PDF at https://www.onsemi.com/pdf/datasheet/2n7000-d.pdf returned a web page, not a PDF).
- Vishay Siliconix 2N7000/2N7002/VQ1000/BS170, doc 70226, Rev F 16-Jul-01: https://www.vishay.com/docs/70226/70226.pdf — PRIMARY, agrees on the 2N7000 headline numbers. Also old.

| Part | Item | Value | Condition | Source type |
|---|---|---|---|---|
| IRLZ44N | VGS(th) | 1.0 V min, 2.0 V max | VDS = VGS, ID = 250 uA | PRIMARY |
| IRLZ44N | RDS(on) | 0.022 ohm max at VGS = 10 V, ID = 25 A; 0.025 ohm max at 5.0 V, 25 A; 0.035 ohm max at 4.0 V, 21 A | TJ = 25 C, pulse <= 300 us, duty <= 2 % | PRIMARY (all are Max column) |
| IRLZ44N | Other limits | VDSS 55 V; ID 47 A at TC 25 C (VGS 10 V), 33 A at 100 C; VGS +/-16 V max; PD 110 W; RthJA 62 C/W | | PRIMARY |
| IRLZ44N | Gate charge, capacitance | Qg 48 nC (max) at VGS 5 V, ID 25 A; Ciss 1700 pF typ | | PRIMARY |
| 2N7000 | VGS(th) | 0.8 V min, 3.0 V max | VDS = VGS, ID = 1 mA | PRIMARY (onsemi and Vishay agree) |
| 2N7000 | rDS(on) | 5.0 ohm max at VGS = 10 V, ID = 0.5 A; 6.0 ohm max at VGS = 4.5 V, ID = 75 mA | TC = 25 C, pulse 300 us | PRIMARY (onsemi) |
| 2N7000 | Other | VDSS 60 V; ID 200 mA continuous, 500 mA pulsed; VGS +/-20 V; PD 350 mW at TC 25 C; Ciss 60 pF max | | PRIMARY |
| 2N7000 | Vishay version | rDS(on) 5 ohm max at 10 V; features text quotes "Low On-Resistance: 2.5 ohm" and "Low Threshold: 2.1 V" (typical) | | PRIMARY |

Traps
- 2N7000 is not strictly logic-level. Its VGS(th) can be as high as 3 V, and its on-resistance is only guaranteed at 4.5 V for a small 75 mA load (6 ohm max). At 3.3 V logic it may not turn on fully. IRLZ44N is a genuine logic-level part: rated at VGS 4 V and 5 V.
- "RDS(on) = 22 mohm" for the IRLZ44N is the maximum at VGS = 10 V, not at 5 V; at 5 V it is 25 mohm max, at 4 V 35 mohm max. The first-page headline "RDS(on) = 0.022 ohm" omits the gate voltage.
- Threshold voltage is where the transistor just starts conducting (250 uA or 1 mA), not where it is "on".

CMOS inverter transfer characteristic (university source)
- Michigan State University ECE 410 (Prof. A. Mason) Lecture Notes 7.1-7.5, "CMOS Inverter: DC Analysis": https://www.egr.msu.edu/classes/ece410/mason/files/Ch7.pdf — read in full for these points. PRIMARY (course notes).
  - VOH = VDD when Vin = 0 V (pMOS on, nMOS off); VOL = 0 V when Vin = VDD (pMOS off, nMOS on).
  - Transition regions: Vin < Vtn: nMOS cutoff, pMOS triode; Vin = Vout (mid point, about VDD/2): both saturated, maximum current; Vin > VDD - |Vtp|: nMOS triode, pMOS cutoff.
  - Noise margins: VNMH = VOH - VIH, VNML = VIL - VOL, where VIL and VIH are the input voltages at which the VTC slope is -1.
  - Switching threshold: VM = (VDD - |Vtp| + Vtn sqrt(Bn/Bp)) / (1 + sqrt(Bn/Bp)); equal sizes give Bn/Bp = mu_n/mu_p, about 2 to 3, so Wp is made larger than Wn to centre VM.
- Same material also in UC Davis EEC 118 Lecture 4 (https://www.ece.ucdavis.edu/~ramirtha/EEC118/S11/lecture4.pdf), downloaded but only skimmed: SECONDARY use only.
- The "VM = VDD/2 needs Wp about 2 Wn" point is a rule of thumb (mobility ratio 2 to 3, depends on process). Say "about 2 to 3 times".

---

## Open items before these go into facts.js

1. ADI SPI quote (de facto, not de jure): fetch AN-1248 when analog.com is reachable. Until then use the Microchip Section 19 numbers only.
2. IPC-2221 itself and the "Section 6.2" citation: not read; only TI's reproduction of the constants. Cite TI SNVA766, say "as given in".
3. Reverse-voltage tolerance of electrolytics, Uno 3.3 V pin limit, and per-part 1 oz thickness per IPC-4562A: UNVERIFIED.
4. Panasonic electrolytic catalog (primary for "negative stripe on the can") could not be fetched. Vishay doc 28356 covers it as a primary document.
5. UM10204 live nxp.com URL returns 404; the content was read from a mirror. Re-test before linking.
6. The 2N7000 datasheets found are from 2001-2011; a current onsemi revision would be better if the PDF host serves it.
