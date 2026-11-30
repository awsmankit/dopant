---
title: Binary, arithmetic and number formats
summary: How gates add, how hardware stores negative numbers and spots overflow, and what the sign, exponent and fraction bits of FP32, FP16 and BF16 mean, with why narrow formats make smaller multipliers.
level: intermediate
minutes: 20
format: lessons
prerequisites: [boolean-algebra-combinational]
needs:
  - binary, hex, and that an Arduino int goes wrong past 32,767 | programming-from-zero
  - scientific notation, a number times a power of ten | numbers-for-electronics
  - every gate takes a short time to switch, its propagation delay | cmos-logic-gates
  - AND, OR and XOR gates and their truth tables | boolean-algebra-combinational
reviewed: 2026-11-29
sources:
  - Two's complement (definition, negation, sign extension, overflow) | https://en.wikipedia.org/wiki/Two%27s_complement
  - Carry-lookahead adder (generate and propagate signals) | https://en.wikipedia.org/wiki/Carry-lookahead_adder
  - Wallace tree (partial-product reduction and its layer count) | https://en.wikipedia.org/wiki/Wallace_tree
  - IEEE 754 (formats, special values, rounding modes) | https://en.wikipedia.org/wiki/IEEE_754
  - What Every Computer Scientist Should Know About Floating-Point Arithmetic (D. Goldberg, 1991, ACM Computing Surveys; Oracle reprint) | https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html
  - BFloat16, the secret to high performance on Cloud TPUs (Google Cloud blog) | https://cloud.google.com/blog/products/ai-machine-learning/bfloat16-the-secret-to-high-performance-on-cloud-tpus
  - Computing's energy problem (and what we can do about it) (M. Horowitz, ISSCC 2014, Figure 1.1.9) | https://gwern.net/doc/cs/hardware/2014-horowitz-2.pdf
  - Endianness (byte order) | https://en.wikipedia.org/wiki/Endianness
---

## Why this matters

An AI chip is mostly adders and multipliers, copied thousands of times. How big and power-hungry each one is depends on its number format: 8-bit integers (INT8), or the floating-point formats FP32, FP16 and BF16. This chapter builds an adder from gates and shows what every bit of those formats means.

## What you will be able to do

- Build an adder from gates and say why a wide one is slow.
- Write negative numbers in two's complement and spot overflow.
- Read the sign, exponent and fraction bits of FP32, FP16 and BF16.

## Adding two bits

In binary, 1 + 1 = 10: a **sum** bit of 0 and a **carry** of 1 into the next column. A **half adder** makes both with two gates: sum = A XOR B, carry = A AND B. A **full adder** also adds a **carry-in** from the column to its right.

```figure
id: one-bit-adder
kind: interactive
what: A full adder at gate level, drawn as two dashed half-adder boxes (an XOR and an AND each) and an OR that collects their carries. A, B and carry-in are clickable switches; every wire takes the logic colours (1 orange, 0 blue); the sum and carry-out appear as tags on the right with the sum written as a two-bit binary number. Under it the eight-row truth table, with the current row highlighted and every row clickable.
teaches: Sum = A XOR B and carry = A AND B for two bits; a full adder is two half adders and an OR, and its two outputs are the twos and ones digits of A + B + carry-in.
```

<details class="more"><summary>More detail: the full adder's equations</summary>

- sum = a ⊕ b ⊕ c<sub>in</sub> (⊕ is XOR)
- c<sub>out</sub> = ab + c<sub>in</sub>(a ⊕ b), which is the majority function of a, b and c<sub>in</sub>: it is 1 when at least two inputs are 1.

The drawing uses the usual five gates: two XOR, two AND and one OR. Checked against all eight input combinations: sum + 2 × c<sub>out</sub> always equals a + b + c<sub>in</sub>.

</details>

## Chain them and the carry ripples

Line up four full adders, each carry-out feeding the next column's carry-in, and you have a **ripple-carry adder**. In the worst case, 1111 + 0001, the carry walks through every column, so the wider the adder, the longer it takes to settle.

```figure
id: full-adder-ripple
kind: interactive
what: A 4-bit ripple-carry adder at gate level, four five-gate full-adder stages side by side with clickable a and b bit switches above each stage, carry-in on the right and carry-out on the left. After each click the gate-level simulation replays one gate delay at a time, so the carry can be seen moving left stage by stage, and a strip below marks when each carry c1 to c4 settles on a 0 to 8 gate-delay scale. Buttons load the worst case (1111 + 0001) and a no-carry case (0101 + 1010).
teaches: Where the sum and carry come from, and why the carry chain makes the delay grow with the number of bits.
```

<details class="more"><summary>More detail: the delay in numbers, and faster adders</summary>

In a simple model, the carry path through one full adder takes two gate delays (an AND then an OR). An n-bit ripple adder then has a worst-case delay near 2n gate delays: 8 for the 4 bits in the figure, 16 for 8 bits and 64 for 32 bits. The delay grows in proportion to the width.

**Carry-lookahead.** For each bit, a **generate** signal g<sub>i</sub> = a<sub>i</sub>b<sub>i</sub> says the column makes a carry by itself, and a **propagate** signal p<sub>i</sub> = a<sub>i</sub> ⊕ b<sub>i</sub> says it passes an incoming carry on. Then c<sub>i+1</sub> = g<sub>i</sub> + p<sub>i</sub>c<sub>i</sub>. Expanding this gives every carry straight from the inputs, without waiting:

- c<sub>1</sub> = g<sub>0</sub> + p<sub>0</sub>c<sub>0</sub>
- c<sub>2</sub> = g<sub>1</sub> + p<sub>1</sub>g<sub>0</sub> + p<sub>1</sub>p<sub>0</sub>c<sub>0</sub>
- c<sub>3</sub> = g<sub>2</sub> + p<sub>2</sub>g<sub>1</sub> + p<sub>2</sub>p<sub>1</sub>g<sub>0</sub> + p<sub>2</sub>p<sub>1</sub>p<sub>0</sub>c<sub>0</sub>

and the sum bit is s<sub>i</sub> = p<sub>i</sub> ⊕ c<sub>i</sub>. A 4-bit adder built from these formulas was checked against ordinary addition for all 512 input combinations. The gates get wider at every position, so real designs work in groups: 4-bit lookahead blocks whose group signals feed a second lookahead level, and so on. With 4-bit groups, 16 bits need 2 levels and 64 bits need 3, so the delay grows like log<sub>4</sub> n instead of n. Modern **parallel-prefix adders** (Kogge-Stone and Brent-Kung are the best known) generalise the idea, with different trade-offs between depth, wiring and area.

</details>

## Negative numbers: invert and add 1

Hardware stores negative numbers in **two's complement**: the top bit counts as minus its usual value. In 4 bits, 1011 is −8 + 2 + 1 = −5. To negate a number, invert every bit and add 1. Four bits hold −8 to +7; n bits hold −2ⁿ⁻¹ to 2ⁿ⁻¹ − 1.

```figure
id: twos-complement-wheel
kind: interactive
what: A wheel of the sixteen 4-bit patterns, 0000 at the top counting clockwise, each wedge showing its pattern and its signed value (0 to +7 on the right in green, −8 to −1 on the left in purple), with a dashed seam at the bottom between 0111 (+7) and 1000 (−8). Clicking a wedge marks it as picked, outlines the pattern with every bit inverted, and draws a one-step +1 arrow to the negative, which is the mirror image across the vertical line through 0 and −8. The centre shows the picked pattern, its place-value sum and its negative; a panel spells out invert and add 1. Buttons pick +5, +1, −8 and 0.
teaches: The top bit is worth −2ⁿ⁻¹; negation is invert and add 1, which mirrors the wheel; the range is lopsided, so −8 has no positive partner.
```

<details class="more"><summary>More detail: why it works, and sign extension</summary>

The value of an n-bit two's-complement number is

value = −b<sub>n−1</sub>·2<sup>n−1</sup> + (b<sub>n−2</sub>·2<sup>n−2</sup> + … + b<sub>0</sub>)

The ranges are −128 to 127 for 8 bits, −32,768 to 32,767 for 16 bits and −2,147,483,648 to 2,147,483,647 for 32 bits. The top bit is the **sign bit**, 1 for negative.

| Bits | Unsigned | Signed |
|---|---|---|
| 0000 | 0 | 0 |
| 0111 | 7 | 7 |
| 1000 | 8 | −8 |
| 1011 | 11 | −5 |
| 1111 | 15 | −1 |

For −5 in 8 bits, start from +5 = 00000101, invert to 11111010 and add 1: 11111011 = 0xFB. Check: −128 + 64 + 32 + 16 + 8 + 2 + 1 = −5. Negating the most negative number (−128 = 10000000) gives itself, a well-known trap.

Why it works: an n-bit adder works modulo 2<sup>n</sup>, and −x is stored as 2<sup>n</sup> − x, which is the same thing modulo 2<sup>n</sup>. So the same adder, unchanged, adds signed and unsigned numbers, and subtraction becomes a + (−b) = a + ~b + 1, where ~b is b with every bit inverted. For example 7 − 5 in 4 bits is 0111 + 1010 + 1 = 1 0010: the result bits are 0010 = 2, and a carry falls off the top.

**Sign extension.** To widen a two's-complement number, copy the sign bit into the new upper bits: −5 as 8 bits, 0xFB, becomes 0xFFFB as 16 bits. Widening an unsigned number pads with zeros instead. Mixing the two up is a classic bug, in software and in hardware descriptions.

</details>

## Overflow: the sum falls off the wheel

If two numbers of the same sign give a result of the other sign, the true answer did not fit: that is **overflow**. In 4 bits, 7 + 1 gives 1000, which reads as −8. An Arduino `int` (16 bits) typically wraps the same way at 32,767 + 1.

```figure
id: overflow-wheel
kind: interactive
what: The same 4-bit wheel. An orange handle outside the ring sets the first number a; an arrow inside the ring walks b steps from it (clockwise for positive b, anticlockwise for negative) and its draggable tip is the 4-bit result. The arrow and result turn red, and the bottom seam between +7 and −8 is labelled as crossed, when the sum overflows. The centre shows a + b and the result; a panel shows the column addition in bits and says why it did or did not overflow. Buttons load 7 + 1, 3 + 6, 5 + (−3) and −8 + (−1).
teaches: The adder only moves around the wheel; crossing the +7 | −8 seam is exactly the case where two numbers of the same sign give a result of the other sign, and numbers of opposite sign can never overflow.
```

<details class="more"><summary>More detail: flags, comparisons and shifts</summary>

An adder produces n result bits and a carry out of the top bit. Processors keep **flags** about the result:

- **C (carry):** the carry out of the top bit. For unsigned numbers, C = 1 means the result did not fit.
- **V (signed overflow):** same-sign operands gave a result of the other sign. Equivalently, V = (carry into the top bit) XOR (carry out of it); this was checked against the sign rule for all 65,536 pairs of 8-bit operands.
- **N (negative):** the top bit of the result. **Z (zero):** all result bits are 0.

| a + b (8 bits) | Result | Unsigned meaning | Signed meaning | C | V |
|---|---|---|---|---|---|
| 0x64 + 0x32 (100 + 50) | 0x96 | 150, correct | −106, wrong | 0 | 1 |
| 0xFF + 0x01 | 0x00 | 0, wrong (needs 256) | −1 + 1 = 0, correct | 1 | 0 |
| 0x7F + 0x01 (127 + 1) | 0x80 | 128, correct | −128, wrong | 0 | 1 |
| 0x80 + 0x80 | 0x00 | 0, wrong | 0, wrong (−256) | 1 | 1 |
| 0xF0 + 0x20 | 0x10 | 16, wrong (needs 272) | −16 + 32 = 16, correct | 1 | 0 |

The same bits are right or wrong depending on how you read them, and the flags say which. For subtraction (a + ~b + 1) many instruction sets flip the sense of C; on ARM, C = 1 after a subtraction means no borrow. Check the architecture's definition.

**Comparisons.** Subtract and read the flags. Unsigned a < b is C = 0 in the convention above; signed a < b is N ≠ V.

**Shifts.** A left shift by k multiplies by 2<sup>k</sup>. A **logical** right shift fills with zeros and divides an unsigned number by 2<sup>k</sup>, rounding down. An **arithmetic** right shift copies the sign bit in, dividing a signed number by 2<sup>k</sup> and rounding toward −∞. A **barrel shifter** shifts by any amount at once with log<sub>2</sub> n stages of 2-to-1 multiplexers, stage j shifting by 2<sup>j</sup> or not: 5 stages and 32 × 5 = 160 multiplexers for 32 bits, 6 stages for 64 bits.

</details>

## Floating point: sign, exponent, fraction

**Floating point** is scientific notation in binary: a **sign** bit, a **fraction**, and a power of two set by the **exponent** bits. **FP32** has 1 sign, 8 exponent and 23 fraction bits. **FP16** has 1, 5 and 10. **BF16** (bfloat16) has 1, 8 and 7: FP32's range with fewer digits. FP32 stores the exponent plus 127, its **bias**.

```figure
id: fp-bit-layouts
kind: interactive
what: Three rows of clickable bit boxes to the same bit scale, FP32 (1 sign, 8 exponent, 23 fraction bits, bias 127), FP16 (1, 5, 10, bias 15) and BF16 (1, 8, 7, bias 127), coloured by field, each with its hex pattern, the decoded S, E and F, the value formula and the value with its kind (normal, subnormal, zero, infinity or NaN). A dashed outline shows that the top 16 bits of FP32 hold the same sign and exponent fields as BF16. A number box and presets (π, 1, 0.1, 65,504, 70,000, 1e-6, −0) store one value in all three formats; π gives 0x40490FDB, 0x4248 and 0x4049.
teaches: How the same number is laid out in the three formats and how to read the fields; that BF16 shares FP32's exponent and FP16 shares neither.
```

<details class="more"><summary>More detail: decoding, special values and byte order</summary>

The IEEE 754 standard, first published in 1985, defines formats, rounding and special values.

| Format | Total bits | Sign | Exponent | Fraction | Bias |
|---|---|---|---|---|---|
| FP32 (binary32) | 32 | 1 | 8 | 23 | 127 |
| FP16 (binary16) | 16 | 1 | 5 | 10 | 15 |
| BF16 (bfloat16) | 16 | 1 | 8 | 7 | 127 |

BF16 is not an IEEE 754 format. It was designed for machine learning: it keeps FP32's 8-bit exponent, which, as the Google Cloud article puts it, gives it the same dynamic range as FP32.

**Normal numbers.** If the exponent field E is neither all zeros nor all ones, the value is (−1)<sup>S</sup> × (1 + F / 2<sup>m</sup>) × 2<sup>E − bias</sup>, where F is the fraction field and m its width. The leading 1 is implied (a **hidden bit**), so FP32 has 24 bits of precision, FP16 11 and BF16 8.

| E | F | Meaning |
|---|---|---|
| all 0 | 0 | ±0 (zero has a sign; −0 compares equal to +0) |
| all 0 | not 0 | **subnormal**: (−1)<sup>S</sup> × (F / 2<sup>m</sup>) × 2<sup>1 − bias</sup> |
| all 1 | 0 | ±∞ |
| all 1 | not 0 | **NaN** (not a number) |

Subnormals have no hidden bit and fill the gap between zero and the smallest normal number (gradual underflow). Goldberg's paper explains why the standard includes them and notes that they are its most controversial part; some processors handle them slowly, and many ML units flush them to zero (Google's article says bfloat16 flushes denormals to zero). NaN comes from invalid operations such as 0/0 or ∞ − ∞, spreads through later arithmetic and compares unequal to everything, itself included. A finite non-zero number divided by zero gives ±∞.

**Decode 0xC0A00000 as FP32.** 1 10000001 01000000000000000000000. Sign 1, so negative. Exponent field 129, so the power is 129 − 127 = 2. Fraction 0.25, so 1.25. Value −1.25 × 2<sup>2</sup> = −5.0. As FP16 the same number is 0xC500: 1 10001 0100000000, exponent 17 − 15 = 2.

**Encode π** = 1.5707963… × 2<sup>1</sup>. FP32: exponent field 128, fraction 0.5707963… × 2<sup>23</sup> rounded = 4,788,187 = 0x490FDB, so 0x40490FDB, which decodes to 3.1415927410125732. FP16: exponent field 16, fraction 584, so 0x4248 = 3.140625. BF16: exponent field 128, fraction 73, so 0x4049 = 3.140625. In practice BF16 is made from FP32 by keeping the top 16 bits, rounding to nearest even on the dropped bits.

**0.1 cannot be stored exactly.** FP32 0x3DCCCCCD = 0.100000001490116…, FP16 0x2E66 = 0.0999755859375, BF16 0x3DCD = 0.10009765625. Decimal 0.1 is a repeating binary fraction (0.000110011…).

**Byte order (endianness).** A 32-bit value takes four bytes in memory. **Little-endian** systems (x86, and base RISC-V) store the least significant byte first; **big-endian** systems and network protocols store the most significant first. 0x12345678 is stored as 78 56 34 12 or 12 34 56 78, and FP32 π appears in a little-endian memory dump as DB 0F 49 40. Bits within a byte are not reordered.

**Reading a format diagram.** Read the box widths (S:1, E:8, M:23, where M, the mantissa, is the fraction), find the bias (usually 2<sup>e−1</sup> − 1), check the value formula for a hidden 1, read the special-value table (some ML formats change it), note that bit 0 is on the right, then decode a sample pattern.

</details>

## The gaps grow with the numbers

A float format has as many values between 1 and 2 as between 2 and 4, so the gap between neighbours doubles at every power of two. FP16 has 1,024 values in each such range: near 2,048 its gap is 2, so 2,049 cannot be stored.

```figure
id: float-number-line
kind: interactive
what: A number line from 1 to 16 with every BF16 value marked as a tick, shaded by power-of-two range and labelled with each range's FP16 and BF16 gap. A draggable magnifier on the line opens a zoomed window below with the FP16 ticks and the BF16 ticks drawn as two strips, a dashed line where the gap doubles, and a count of values in the window. A button zooms to 2,048, where the FP16 gap is 2 and 2,049 falls between two values.
teaches: That floating-point spacing doubles at every power of two, so the gap grows with the size of the number while the gap relative to the number stays about the same.
```

<details class="more"><summary>More detail: largest and smallest values, and rounding</summary>

All computed by script:

| Format | Largest finite | Smallest normal | Smallest subnormal | Gap after 1.0 (2<sup>−m</sup>) |
|---|---|---|---|---|
| FP32 | (2 − 2<sup>−23</sup>) × 2<sup>127</sup> ≈ 3.4028 × 10<sup>38</sup> | 2<sup>−126</sup> ≈ 1.1755 × 10<sup>−38</sup> | 2<sup>−149</sup> ≈ 1.4013 × 10<sup>−45</sup> | 2<sup>−23</sup> ≈ 1.19 × 10<sup>−7</sup> |
| FP16 | (2 − 2<sup>−10</sup>) × 2<sup>15</sup> = 65,504 | 2<sup>−14</sup> ≈ 6.1035 × 10<sup>−5</sup> | 2<sup>−24</sup> ≈ 5.96 × 10<sup>−8</sup> | 2<sup>−10</sup> ≈ 9.77 × 10<sup>−4</sup> |
| BF16 | (2 − 2<sup>−7</sup>) × 2<sup>127</sup> ≈ 3.3895 × 10<sup>38</sup> | 2<sup>−126</sup> ≈ 1.1755 × 10<sup>−38</sup> | 2<sup>−133</sup> ≈ 9.18 × 10<sup>−41</sup> | 2<sup>−7</sup> = 7.8125 × 10<sup>−3</sup> |

The last column is the gap between 1.0 and the next number (machine epsilon). Floating point has constant *relative* precision and variable *absolute* precision. FP16 overflows above 65,504 (65,520 or more rounds to infinity, and 70,000 does), so values that FP32 handles can overflow in FP16. BF16 covers nearly FP32's range but resolves only about 2 to 3 decimal digits. Whole numbers are exact only up to 2<sup>24</sup> = 16,777,216 in FP32, 2<sup>11</sup> = 2048 in FP16 and 2<sup>8</sup> = 256 in BF16. The largest FP16 subnormal, (1023/1024) × 2<sup>−14</sup> ≈ 6.0976 × 10<sup>−5</sup>, sits just under the smallest normal number, so the spacing continues smoothly across the boundary.

**Rounding.** The result of an operation must equal the exact result rounded to the destination format (Goldberg). The default is **round to nearest, ties to even**: halfway cases go to the neighbour whose last fraction bit is 0. The standard also defines rounding toward zero, toward +∞ and toward −∞. Hardware keeps a guard bit, a round bit and a sticky bit during an addition to round correctly.

Rounding is why float addition is not associative. In FP16, 2048 + 1 gives 2048: 2049 is exactly halfway between 2048 and 2050, and the tie goes to 2048's even fraction. Summing 1.0 repeatedly in FP16 stalls at 2048 for the same reason. That is why sums are usually kept in a wider format than the inputs.

</details>

## Fewer bits, smaller multipliers

A multiplier makes one partial-product bit, with one AND gate, for every pair of input bits, so its size grows with the square of the width. Floats multiply only their fraction bits plus one implied leading 1: 24 bits for FP32, 11 for FP16, 8 for BF16. That is why AI chips favour narrow formats.

```figure
id: multiplier-partial-products
kind: interactive
what: A square grid of dots, one per AND gate of an n-bit by n-bit multiplier (bits of x across, bits of y down), with the active n × n square in orange and a draggable corner handle that sets n from 2 to 24. Dashed squares mark 8 × 8 (BF16 and INT8), 11 × 11 (FP16) and 24 × 24 (FP32) and are clickable. Read-outs give n × n and the size relative to an 8 × 8 multiplier.
teaches: A multiplier's partial products grow with the square of the width, so FP32's 24-bit multiplier has 9 times the dots of BF16's 8-bit one and FP16's 11-bit one about twice as many.
```

<details class="more"><summary>More detail: multiplier designs, fixed point and energy</summary>

**Shift-and-add.** Multiplying two n-bit numbers gives a 2n-bit result. Each bit of the multiplier either adds a shifted copy of the multiplicand (bit = 1) or nothing (bit = 0). For 13 × 11, with 11 = 1011<sub>2</sub>:

| Multiplier bit | Partial product |
|---|---|
| bit 0 = 1 | 13 → 00001101 |
| bit 1 = 1 | 13 << 1 → 00011010 |
| bit 2 = 0 | 0 → 00000000 |
| bit 3 = 1 | 13 << 3 → 01101000 |

The sum is 13 + 26 + 104 = 143 = 10001111<sub>2</sub>.

A **sequential multiplier** does one bit per clock cycle with one adder (n cycles). An **array multiplier** forms all n<sup>2</sup> partial-product bits at once (64 for 8 × 8, 1,024 for 32 × 32) and adds them in a grid of adders. Two ideas make it faster and smaller:

- **Wallace tree** (or Dadda): full adders act as **3:2 compressors**, turning three bits of the same weight into a sum bit and a carry bit with no rippling inside a layer. 8 rows go 8 → 6 → 4 → 3 → 2, which is 4 layers (matching the Wallace-tree article's 8 × 8 example), then one fast adder makes the final sum. 16 rows take 6 layers and 32 rows 8: depth grows like log n.
- **Booth recoding** (radix-4): recode the multiplier into digits from {−2, −1, 0, +1, +2}, each from three overlapping bits (digit = −2·b<sub>2i+1</sub> + b<sub>2i</sub> + b<sub>2i−1</sub>), which halves the partial products. −93 in 8 bits gives digits −1, 1, −2, −1 from the least significant: −1 + 4 − 32 − 64 = −93.

A modern multiplier combines Booth-recoded partial products, a Wallace or Dadda tree and a fast final adder.

**Fixed point.** A **fixed-point** number is an integer with an agreed scale: in **Qm.n** format it has m integer bits and n fraction bits, and its value is the stored integer ÷ 2<sup>n</sup>. Q8.8 has a resolution of 2<sup>−8</sup> = 0.00390625 and a signed range of −128 to 127.99609375. Adding is an ordinary integer add; multiplying doubles the fraction bits. 1.5 × 2.25 in Q8.8: 384 × 576 = 221,184 in Q16.16; shift right by 8 to get 864 = 3.375. With signs, −384 × 576 = −221,184, and an arithmetic shift gives −864 = −3.375. Round instead of truncating (add 128 before the shift) or the results drift downward, and saturate (clamp to the largest value) rather than wrap on overflow. Fixed point is the basis of INT8 quantisation in neural-network inference.

**Why floats cost more.** A float adder must compare and subtract the exponents, shift the smaller fraction to **align** it, add, count leading zeros and shift to **normalise**, round, and handle zero, infinity, NaN, overflow and subnormals. A float multiplier needs an integer multiplier of the significand width (24 × 24 for FP32), an exponent adder, a one-bit normalising shift and a rounder. Google's article states that "the physical size of a hardware multiplier scales with the square of the mantissa width", and that bfloat16 multipliers are about half the size of FP16 ones and eight times smaller than FP32 ones. The squares of 24, 11 and 8 (576, 121 and 64) give 0.53 for BF16 against FP16 and 9 for FP32 against BF16, which agree in size with those claims, for the multiplier core only.

**Energy.** Horowitz's ISSCC 2014 keynote lists rough energies for a 45 nm process at 0.9 V (Figure 1.1.9):

| Operation | 8-bit integer | 16-bit float | 32-bit integer | 32-bit float |
|---|---|---|---|---|
| Add | 0.03 pJ | 0.4 pJ | 0.1 pJ | 0.9 pJ |
| Multiply | 0.2 pJ | 1.1 pJ | 3.1 pJ | 3.7 pJ |

So a 32-bit float add costs 0.9 / 0.1 = 9 times a 32-bit integer add, and a 32-bit float multiply 3.7 / 0.2 = 18.5 times an 8-bit integer multiply. These are rough figures for one old process and exclude moving the operands; the ratios transfer better than the absolute values. The same figure puts a DRAM access at 1.3 to 2.6 nJ, more than 350 times the dearest operation in the table (1.3 nJ / 3.7 pJ ≈ 351), so moving data matters even more than arithmetic.

</details>

## Common mistakes

- **Mixing up signed and unsigned.** 1111 is 15 or −1; the bits alone do not say which.
- **Forgetting the lopsided range.** Four bits reach −8 but only +7, so negating −8 gives −8.
- **Expecting a wide ripple-carry adder to be fast.** Its delay grows with every bit.
- **Thinking BF16 is a better FP16.** It has FP32's range but only 7 fraction bits against FP16's 10.
- **Expecting floats to be evenly spaced.** The gap doubles at every power of two; FP16 cannot store 2,049.

## Check yourself

<details><summary>1. A half adder gets A = 1 and B = 1. What are its sum and carry, and what number do they make together?</summary>

Sum = A XOR B = 0, carry = A AND B = 1. Together, carry then sum, they read 10 in binary, which is 2: the right answer to 1 + 1.
</details>

<details><summary>2. Write −3 as a 4-bit two's-complement number.</summary>

+3 = 0011. Invert every bit: 1100. Add 1: 1101. Check with the top bit worth −8: −8 + 4 + 1 = −3.
</details>

<details><summary>3. A 4-bit adder adds 0110 + 0011. What bits come out, what signed value do they read as, and did it overflow?</summary>

6 + 3 = 9, and the bits are 1001, which reads as −8 + 1 = −7. Both numbers were positive and the result is negative, so it overflowed: 9 is above +7, the largest 4-bit signed number.
</details>

<details><summary>4. Can 5 + (−3) overflow in 4 bits? Work it out in bits.</summary>

No: numbers of opposite sign can never overflow. 0101 + 1101 = 1 0010. The fifth bit falls off, leaving 0010 = 2, which is correct.
</details>

<details><summary>5. FP16 has 1,024 values between each power of two and the next. What is the gap between neighbouring FP16 values between 1,024 and 2,048?</summary>

The range from 1,024 to 2,048 is 1,024 wide and holds 1,024 values, so the gap is 1. Every whole number there can be stored, but no halves. Above 2,048 the gap doubles to 2.
</details>

<details><summary>6. Why does a BF16 multiplier come out about half the size of an FP16 one, though both formats are 16 bits?</summary>

The multiplier works on the fraction bits plus the implied 1: 8 bits for BF16, 11 for FP16. Its size grows with the square: 8 × 8 = 64 against 11 × 11 = 121, about 0.53. BF16 spends its spare bits on the exponent, which only needs a small adder, and pays with coarser steps.
</details>

<details><summary>Challenge (uses More detail): 7. Write −37 as an 8-bit two's-complement number in binary and hex, then sign-extend it to 16 bits.</summary>

+37 = 00100101. Invert: 11011010. Add 1: 11011011 = 0xDB. Check: −128 + 64 + 16 + 8 + 2 + 1 = −37. Sign extension copies the top bit (1) eight times: 1111 1111 1101 1011 = 0xFFDB.
</details>

<details><summary>Challenge (uses More detail): 8. An 8-bit adder adds 0x9C + 0x75. Give the result bits, C and V, and say whether the unsigned and signed readings are right.</summary>

0x9C = 156 unsigned or −100 signed; 0x75 = 117. The unsigned sum 273 = 0x111, so the 8-bit result is 0x11 and C = 1: the unsigned answer is wrong. Signed, −100 + 117 = 17 = 0x11, correct. The operands have opposite signs, so V = 0.
</details>

<details><summary>Challenge (uses More detail): 9. Decode 0x3E200000 as FP32, and give its FP16 and BF16 patterns.</summary>

0 01111100 01000000000000000000000. Exponent field 124, so the power is −3; fraction 0.25, so 1.25 × 2<sup>−3</sup> = 0.15625. FP16: exponent field −3 + 15 = 12 = 01100, fraction 0.25 × 1024 = 256, so 0 01100 0100000000 = 0x3100. BF16: exponent field 124, fraction 0.25 × 128 = 32, so 0 01111100 0100000 = 0x3E20.
</details>

<details><summary>Challenge (uses More detail): 10. With the Horowitz figures, how many 16-bit float multiplies cost the same energy as one 32-bit float multiply, and how many 8-bit integer multiplies as one 16-bit float multiply? What caveat applies?</summary>

3.7 / 1.1 = 3.4, and 1.1 / 0.2 = 5.5. These are rough 2014 figures for 45 nm at 0.9 V that ignore moving data, so treat them as an indication of format cost, not numbers for a current chip.
</details>

## Go deeper

**Do it.** Write a function that prints the sign, exponent and fraction of a 32-bit pattern and its value, including subnormals, infinities and NaN, and check it against your language's float-to-bits function. Then add FP16 and BF16. Implement shift-and-add and radix-4 Booth multipliers and count their additions.

**Read.** Goldberg's *What Every Computer Scientist Should Know About Floating-Point Arithmetic* (in the sources), the first sections. *Digital Design and Computer Architecture* by Harris and Harris for adders and multipliers in hardware, and Parhami's *Computer Arithmetic: Algorithms and Hardware Designs* for the full treatment.

**Next:** latches, flip-flops and registers, which add memory to logic.
