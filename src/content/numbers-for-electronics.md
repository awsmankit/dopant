---
title: "The numbers of electronics: units, powers of ten and graphs"
summary: The few maths tools every later chapter relies on, each tried on a part from the bench - unit prefixes, units inside a formula, percentages, squares, log axes, the 63 % rule and decibels.
level: foundation
minutes: 25
format: lessons
prerequisites: [voltage-current-resistance]
needs:
  - what voltage, current and resistance are | voltage-current-resistance
  - current = voltage ÷ resistance (Ohm's law) | voltage-current-resistance
  - power = voltage × current | voltage-current-resistance
  - why an LED needs a resistor in series | voltage-current-resistance
reviewed: 2026-11-29
sources:
  - The International System of Units (SI Brochure, 9th edition), Table 7 SI prefixes and the decibel (BIPM) | https://www.bipm.org/documents/20126/41483022/SI-Brochure-9-EN.pdf
  - Metric (SI) prefixes (NIST Office of Weights and Measures) | https://www.nist.gov/pml/owm/metric-si-prefixes
  - Guide for the Use of the International System of Units, NIST Special Publication 811 (2008), section 8.7 on the neper, bel and decibel | https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication811e2008.pdf
  - NIST Digital Library of Mathematical Functions, section 4.2, the value of e | https://dlmf.nist.gov/4.2
  - IEC 60062:2016 Marking codes for resistors and capacitors, preview with Table 1 colour code and the RKM code | https://cdn.standards.iteh.ai/samples/20940/4ae014b83a7c49adb888d27fd4b35b6b/IEC-60062-2016.pdf
  - Kingbright WP7113ID red LED datasheet (the bench chapter's LED) | https://www.kingbrightusa.com/images/catalog/SPEC/WP7113ID.pdf
  - Apple 20W USB-C Power Adapter user guide (output ratings) | https://cdsassets.apple.com/live/6GJYWVAV/user/locale/en-gb/20W-usb-c-power-adapter-ug.pdf
---

## Why this matters

Electronics numbers span huge ranges, from millionths of an amp to millions of ohms, and they always come with units. Every later chapter quietly uses a few maths tools to handle them. Here they are, each tried on a part you met on the bench, with a drawing to play with.

## What you will be able to do

- Rewrite any value with the right prefix, and keep units straight in a formula.
- Use percentages, squares and square roots on real parts.
- Read a log axis, the 63 % rule and a value in decibels.

## Prefixes: a ladder of thousands

A **prefix** is a letter in front of a unit that multiplies it. Each rung of the ladder is 1,000 times the one below: k (kilo) means × 1,000, m (milli) means ÷ 1,000, and µ (the Greek letter mu, for micro) means ÷ 1,000,000. The small raised number counts zeros: 10<sup>3</sup> = 1,000 and 10<sup>−3</sup> = 0.001. Datasheets often write 4.7 kΩ as 4.7 × 10<sup>3</sup> Ω, called **scientific notation**. The drawing adds M (mega, × 1,000,000) and G (giga) above, and n (nano) and p (pico) below.

```figure
id: prefix-ladder
kind: interactive
what: A vertical ladder of eight rungs, from G (giga, 10^9) at the top through M, k, the plain unit, m, µ and n down to p (pico, 10^-12), each labelled with its name and power of ten and joined by "× 1,000" steps. An orange marker sits on the ladder at the value of an example quantity (LED current 13.9 mA, a 10 kΩ resistor or a phone charger's 2.22 A, picked by clicking). Dragging the marker up or down changes the value, and three read-outs rewrite it live with the best prefix, as a plain decimal and in scientific notation; the rung that gives a number from 1 to 999 is highlighted.
teaches: A prefix is just a power of ten, each rung is a thousand times the next, and the right prefix keeps the number between 1 and 999.
```

<details class="more"><summary>More detail: scientific notation, and how parts lists write values</summary>

**Scientific notation** writes a number as one digit, a decimal point, the rest, and a power of ten: 4,700 Ω is 4.7 × 10<sup>3</sup> Ω, which is 4.7 kΩ. A negative power divides: 13.9 mA is 0.0139 A, or 1.39 × 10<sup>−2</sup> A. Calculators and spreadsheets often show 4.7 × 10<sup>3</sup> as `4.7E3`.

Parts lists and resistor bodies often use the **RKM code** from IEC 60062: a letter stands where the decimal point would be and gives the multiplier. R is ohms, K is kilohms and M is megohms, so 4R7 is 4.7 Ω, 4K7 is 4.7 kΩ and 1M0 is 1 MΩ.

Capitals matter: m (milli) is a thousandth, M (mega) is a million, so 1 mΩ and 1 MΩ are 10<sup>9</sup> times apart.

| Prefix | Symbol | Multiplies by |
|---|---|---|
| tera | T | 10<sup>12</sup> |
| giga | G | 10<sup>9</sup> = 1,000,000,000 |
| mega | M | 10<sup>6</sup> = 1,000,000 |
| kilo | k | 10<sup>3</sup> = 1,000 |
| milli | m | 10<sup>−3</sup> = 0.001 |
| micro | µ | 10<sup>−6</sup> = 0.000 001 |
| nano | n | 10<sup>−9</sup> |
| pico | p | 10<sup>−12</sup> |
| femto | f | 10<sup>−15</sup> |

The table follows the BIPM SI Brochure, Table 7. SI prefixes always mean powers of ten.

</details>

## Units inside a formula

Ohm's law, I = V ÷ R, works in plain volts, ohms and amps. Mix in a prefix on one side only and the answer is 1,000 times wrong. The shortcut is to keep prefixes in matching pairs: **volts ÷ kilohms = milliamps**, and volts ÷ megohms = microamps. Predict 9 V across 4.7 kΩ, then check.

```figure
id: units-in-formula
kind: interactive
what: A 9 V battery driving one resistor, with a current meter in the loop. Beside the resistor is a value scale from 100 Ω to 1 MΩ in steps of 1, 2.2 and 4.7 per tenfold; the learner drags the resistor's value along it. Three lines of working update live: in plain units (9 V ÷ 4,700 Ω = 0.00191 A), with the matching pair of prefixes (9 V ÷ 4.7 kΩ = 1.91 mA), and the mix-up in red (9 ÷ 4.7 = 1.91 read as amps, 1,000 times too big). The pair switches between ohms and amps, kilohms and milliamps, and megohms and microamps as the value crosses 1 kΩ and 1 MΩ.
teaches: Convert to plain units or keep prefixes in matching pairs; a prefix dropped on one side makes the answer 1,000 times wrong.
```

<details class="more"><summary>More detail: more matching pairs, subscripts and turning a formula round</summary>

The same trick works for power, P = V × I: **volts × milliamps = milliwatts**. The LED's 220 Ω resistor on the bench had 3.06 V across it and 13.9 mA through it: 3.06 × 13.9 = 42.5 mW. A phone charger label works in plain units: Apple's 20 W USB-C adapter gives 5 V at 3 A (15 W) or 9 V at 2.22 A, and 9 × 2.22 = 19.98 W, about 20 W.

**Subscripts.** A small label below a letter, as in V<sub>LED</sub> or R<sub>1</sub>, only names which voltage or which resistor. It is not a calculation.

**Turning the formula round.** I = V ÷ R, V = I × R and R = V ÷ I are the same fact. The bench challenge needed R: the resistor drops 7.1 V at 10 mA, so R = 7.1 V ÷ 0.010 A = 710 Ω. With the matching pair it is 7.1 V ÷ 10 mA = 0.71 kΩ, the same thing.

</details>

## Percent and tolerance

A **percentage** is a ratio, written as parts per hundred, so ±5 % means the same on any value. A resistor's **tolerance** says how far it may be from its printed value. A gold band means ±5 %: a 10 kΩ part can be anywhere from 9.5 to 10.5 kΩ. Current goes the opposite way, because it is the voltage times 1 ÷ R.

```figure
id: tolerance-band
kind: interactive
what: A 10 kΩ resistor drawn with brown, black and orange bands and a fourth tolerance band; clicking that band cycles it through gold (±5 %), silver (±10 %), no band (±20 %) and brown (±1 %). Below it, a number line from 7.5 kΩ to 12.5 kΩ shades the allowed range, with an orange "measured" marker the learner drags; a read-out says how many percent off the marker is and whether it is inside the tolerance. A second line shows the current that the same resistor would pass from 9 V, shaded from 0.857 mA to 0.947 mA for ±5 %.
teaches: Tolerance is a percentage of the printed value, and because current is the voltage times 1 ÷ R, the current range is flipped and slightly lopsided.
```

<details class="more"><summary>More detail: percent off, the lopsided current and other band colours</summary>

**Percent off** = (measured − printed) ÷ printed × 100. A 10 kΩ resistor that measures 9.83 kΩ is (9.83 − 10) ÷ 10 × 100 = −1.7 % off: inside ±5 %.

**One over R.** From 9 V, the 10.5 kΩ end gives 9 ÷ 10.5 = 0.857 mA, 4.8 % below the 0.9 mA you expect, and the 9.5 kΩ end gives 9 ÷ 9.5 = 0.947 mA, 5.3 % above. Close to ±5 %, but not quite even. With a ±20 % part (8 kΩ to 12 kΩ) the swing is −16.7 % to +25 %.

**Only the ratio matters.** When two quantities are proportional, you can reason with ratios alone: 10 % more volts across the same resistor gives 10 % more current, whatever the actual values.

IEC 60062 gives the tolerance colours: brown ±1 %, red ±2 %, gold ±5 %, silver ±10 %, and no band ±20 %.

</details>

## Squares and square roots

The heat in a resistor is P = I<sup>2</sup> × R, where I<sup>2</sup> (I squared) means I × I. Double the current and the heat goes up four times, just as a square with twice the side has four times the area. A **square root** (√) undoes a square: it tells you which current gives a certain heat.

```figure
id: power-square
kind: interactive
what: A square whose side is the current through the bench's 220 Ω LED resistor, drawn on a grid in milliamps from 0 to 40 mA; its area stands for the heat. The learner drags the square's orange corner. A faint copy of the starting square (13.9 mA, 42.5 mW) tiles the new square to show how many fit, and a dashed outline marks the resistor's ¼ W limit at 33.7 mA. Read-outs show the current, the current squared, the power P = I² × R and how many times the starting power that is.
teaches: Power grows with the square of the current, so doubling the current means four times the heat, and the square root runs the sum backwards.
```

<details class="more"><summary>More detail: the worked numbers, and where I² × R comes from</summary>

**Where it comes from.** Power is P = V × I, and Ohm's law says V = I × R. Put one into the other: P = I × R × I = I<sup>2</sup> × R. In the same way P = V<sup>2</sup> ÷ R.

**The bench resistor.** At 13.9 mA, P = 0.0139 × 0.0139 × 220 = 0.0425 W = 42.5 mW, the same answer as 3.06 V × 13.9 mA.

**Backwards with a square root.** A small resistor is rated for 0.25 W. The current that reaches that in 220 Ω is I = √(0.25 ÷ 220) = √0.001136 = 0.0337 A, or 33.7 mA.

**The square root of 2.** √2 ≈ 1.414. To double the heat you raise the current only 1.414 times, and to halve it you multiply the current by 1 ÷ √2 ≈ 0.707. That 0.707 comes back in the decibel lesson.

</details>

## Graphs, and the log axis

A **graph** pairs two quantities: one across (the x axis) and one up (the y axis), each with its unit. This one shows the current from 9 V through resistors from 100 Ω to 1 MΩ. On a **log axis** each equal step multiplies by 10, so tiny and huge values both fit. Click an axis to switch it.

```figure
id: linear-log-graph
kind: interactive
what: A graph of the current from a 9 V battery (y axis, from 9 µA to 90 mA) against the resistance (x axis, 100 Ω to 1 MΩ), drawn as the curve I = 9 V ÷ R with marked points at 100 Ω, 1 kΩ, 10 kΩ, 100 kΩ and 1 MΩ. Clicking either axis switches it between linear and log spacing, with a smooth change; on a linear x axis the first four points crowd into the left edge, on a log axis they sit evenly apart, and with both axes log the curve becomes a straight line. An orange dot can be dragged along the curve, and a read-out gives its resistance and current.
teaches: How to read a value off a graph, and that on a log axis every equal step is ×10, which spreads out values that a linear axis would crush together.
```

<details class="more"><summary>More detail: reading the ticks of a log axis</summary>

On a log axis the labelled ticks are usually 1, 10, 100, 1,000 and so on: each gap is one **decade**, a factor of 10. The small ticks between them are 2, 3, 4 … 9 times the decade below, and they bunch up towards the right, because 2 is a big step up from 1 but 9 is only a small step up from 8. A log axis never reaches zero.

The word comes from the **logarithm**: log<sub>10</sub> of a number is the power of ten that makes it. log<sub>10</sub>(1,000) = 3, because 10<sup>3</sup> = 1,000. A log axis spaces values by their logarithm.

With both axes on a log scale, I = 9 V ÷ R is a straight line: every step of ×10 to the right is a step of ÷10 down.

</details>

## Closing a gap: the 63 % rule

Many things in electronics settle towards a target: fast while far away, slower as they get close. Then each equal stretch of time, called the **time constant** and written τ (the Greek letter tau), closes 63 % of the gap that is left. After five of them, less than 1 % remains.

```figure
id: gap-closing
kind: interactive
what: A level rising from 0 % towards a dashed target line at 100 %, drawn against time in time constants from 0 to 5 τ. The learner drags an orange time marker along the time axis (or steps it one τ at a time); a bar beside the curve shows the gap that is left, with each τ shown as a bracket that closes 63 % of the gap still open. Read-outs show the time, how much of the gap is closed (63.2 %, 86.5 %, 95.0 %, 98.2 %, 99.3 % at 1 to 5 τ) and how much is left.
teaches: In an exponential approach each time constant closes the same fraction, 63 %, of what is left, so the value gets very close but never quite arrives.
```

<details class="more"><summary>More detail: where 63.2 % comes from</summary>

This shape is called an **exponential approach**. How fast the value moves is proportional to the gap still left, so it slows down as it closes in.

The exact figure is 1 − 1 ÷ e = 0.632, where e ≈ 2.718 is a constant of nature, like π. So each τ leaves 1 ÷ e ≈ 36.8 % of the gap that was there before, and the leftovers multiply:

| Time | Gap left | Gap closed |
|---|---|---|
| 1 τ | 36.8 % | 63.2 % |
| 2 τ | 13.5 % | 86.5 % |
| 3 τ | 5.0 % | 95.0 % |
| 4 τ | 1.8 % | 98.2 % |
| 5 τ | 0.7 % | 99.3 % |

Treating 5 τ as "settled" is a common rule of thumb, not a law: 0.7 % is still there. The next chapters on capacitors use exactly this picture.

</details>

## Decibels: ratios you can add

A **decibel** (dB) writes a ratio as a number you add instead of multiply. For voltages, × 10 is 20 dB and × 2 is about 6 dB, so 26 dB is × 20. A drop of 3 dB leaves about 70.7 % of the voltage, which is half the power: power goes with the voltage squared, and 0.707 × 0.707 = 0.5. Drag the needle and watch both ratios.

```figure
id: db-dial
kind: interactive
what: A half-circle dial from −40 dB to +40 dB with landmark ticks at −40, −20, −6, −3, 0, +3, +6, +20 and +40 dB. The learner drags the orange needle round the dial. Read-outs show the voltage ratio (10 to the power dB ÷ 20) and the power ratio (10 to the power dB ÷ 10), for example +6 dB as voltage × 2.00 and power × 3.98, and −3 dB as voltage × 0.708 and power × 0.501; near a landmark, a plain sentence says what it means.
teaches: Decibels are a lookup of ratios: 20 dB is ten times the voltage, 6 dB about twice, −3 dB about 0.707 of the voltage and half the power.
```

<details class="more"><summary>More detail: the two decibel formulas, and a key to Greek letters</summary>

**Voltage and power use different formulas** (NIST SP 811, section 8.7):

- for a voltage (or current) ratio, dB = 20 × log<sub>10</sub>(ratio);
- for a power ratio, dB = 10 × log<sub>10</sub>(ratio).

The 20 is there because power goes with the voltage squared, so the same change is the same number of decibels either way. Doubling the voltage is 20 × log<sub>10</sub>(2) = 6.02 dB and gives four times the power, which is 10 × log<sub>10</sub>(4) = 6.02 dB too. Half the power is −3.01 dB, and the voltage is then 1 ÷ √2 ≈ 0.707 of what it was.

A decibel value is always relative to something. On a datasheet, look for what the 0 dB reference is.

**Greek letters you will meet in this course**

| Letter | Name | What it usually stands for |
|---|---|---|
| Ω | omega (capital) | the ohm, the unit of resistance |
| µ | mu | micro, a millionth |
| π | pi | about 3.14, the ratio of a circle's edge to its width |
| τ | tau | a time constant |
| θ | theta | an angle; on datasheets also a thermal resistance |
| β | beta | a gain or a fraction, such as a transistor's current gain |
| Γ | gamma (capital) | a reflection, in the high-speed boards chapter |
| Δ | delta (capital) | "change in", as in ΔV, a change in voltage |

</details>

## Common mistakes

- **Dropping a prefix.** 9 V ÷ 4.7 kΩ is 1.91 mA, not 1.91 A. Write units at every step.
- **Mixing up m and M.** Milli is a thousandth, mega a million.
- **Expecting straight lines.** Twice the current is four times the heat.
- **Reading a log axis as linear.** Halfway between 1 kΩ and 100 kΩ is 10 kΩ, not 50 kΩ.
- **Treating voltage and power decibels alike.** 20 dB is ten times the voltage but a hundred times the power.
- **Expecting the gap to close.** After 5 τ, 0.7 % is still left.

## Check yourself

<details><summary>1. A sensor's datasheet says it draws 0.000 45 A while asleep. Write that with a prefix that leaves a number from 1 to 999, and in scientific notation.</summary>

Move the decimal point three places per rung. 0.000 45 A is 0.45 mA, which is still below 1, so go one more rung: 450 µA. In scientific notation it is 4.5 × 10<sup>−4</sup> A.
</details>

<details><summary>2. 5 V is across a 2.2 kΩ resistor. How much current flows? Use the matching-pair shortcut, then check in plain units.</summary>

Volts ÷ kilohms = milliamps: 5 ÷ 2.2 = 2.27 mA. In plain units, 5 V ÷ 2,200 Ω = 0.00227 A, the same thing. Writing 2.27 A would be 1,000 times too much.
</details>

<details><summary>3. A 470 Ω resistor has a silver band (±10 %). What range may it measure? Your meter reads 455 Ω: is it in tolerance?</summary>

10 % of 470 Ω is 47 Ω, so the range is 423 Ω to 517 Ω. 455 Ω is (455 − 470) ÷ 470 × 100 = −3.2 % off, well inside ±10 %.
</details>

<details><summary>4. The 220 Ω resistor in the LED circuit makes 42.5 mW at 13.9 mA. If the current were three times as large, how much heat would it make, and is that safe for a ¼ W resistor?</summary>

Heat goes with the current squared, so three times the current gives 3 × 3 = 9 times the heat: 9 × 42.5 mW = 383 mW, or 0.383 W. That is over the 0.25 W rating, so the resistor would run too hot.
</details>

<details><summary>5. On a log axis, the ticks for 1 kΩ and 10 kΩ are 2 cm apart. How far from the 1 kΩ tick is 1 MΩ, and where is 100 Ω?</summary>

Each ×10 is the same 2 cm step. 1 kΩ to 1 MΩ is three steps of ×10 (10 k, 100 k, 1 M), so 6 cm to the right. 100 Ω is one step of ÷10, so 2 cm to the left.
</details>

<details><summary>6. A reading starts at 0 V and settles towards 5 V with a time constant of 1 ms. About where is it after 1 ms, and after 3 ms?</summary>

After one time constant it has closed 63.2 % of the gap: 0.632 × 5 V = 3.16 V. After three (3 ms) it has closed 95.0 %: 4.75 V.
</details>

<details><summary>7. An amplifier makes the voltage 10 times bigger. How many decibels is that? A cable loses 3 dB of power: what fraction of the power is left?</summary>

Ten times the voltage is 20 dB. A loss of 3 dB is about half the power (and about 0.707 of the voltage).
</details>

## Go deeper

**See the source tables.** The BIPM SI Brochure lists every prefix in Table 7, from quecto to quetta. NIST Special Publication 811 explains how to write units, and its section 8.7 covers the decibel.

**Practise on a real kit.** Take five resistors, read their bands, measure each with a multimeter and work out how many percent off it is.

**Next chapter:** series, parallel and voltage dividers, where ratios and 1 ÷ R do real work.
