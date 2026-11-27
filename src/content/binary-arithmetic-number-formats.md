---
title: Binary, arithmetic and number formats
summary: Two's complement, adders, multipliers, fixed-point and IEEE 754 floating point (FP32, FP16, BF16), with the bit-level decoding you need and why each format costs the hardware it does.
level: intermediate
minutes: 55
prerequisites: [boolean-algebra-combinational]
reviewed: 2026-11-27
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

Multipliers are the unit that an AI accelerator repeats in enormous arrays, and a multiplier's size and energy are set by the number format it multiplies. Choosing FP32, FP16, BF16 or INT8 is, among other things, a hardware decision: it changes the area of each multiplier, the energy per operation, and how many fit on a die. To make that decision, or to understand why accelerator vendors made theirs, you need to know what the bits mean and what the circuit has to do to them.

This chapter builds the arithmetic datapath from the gates of the previous chapter: how integers are represented, how an adder is built and why its delay grows with width, how multipliers cut the work, and how floating point packs a number into sign, exponent and fraction fields. Every decoding example was computed with a script, and you should be able to repeat them by hand.

The later chapters "The datapath and the ALU", "Systolic arrays and dataflow" and "Number formats and quantization" assume everything here.

## What you will be able to do

- Convert between binary, hexadecimal and decimal, and write a signed number in two's complement at any width.
- Add and subtract in binary, and read the carry and overflow flags correctly.
- Build a full adder and a ripple-carry adder, and explain how carry-lookahead and prefix adders shorten the carry path.
- Multiply with shift-and-add, and say what array, Booth and Wallace-tree multipliers change.
- Use fixed-point (Q-format) numbers, including the scaling after a multiply.
- Decode and encode FP32, FP16 and BF16 by hand: sign, exponent, fraction, subnormals, infinity, NaN.
- Explain why floating-point units cost more than integer units, using published energy figures with their caveats.
- Predict byte order in memory for a multi-byte value.

## Core ideas

### Binary and hexadecimal

A binary number is a sum of powers of two: 1011<sub>2</sub> = 1×8 + 0×4 + 1×2 + 1×1 = 11. A group of 8 bits is a **byte**. Binary is unwieldy to read, so engineers use **hexadecimal** (base 16): each hex digit (0 to 9, then A to F for 10 to 15) stands for exactly 4 bits, called a **nibble**. Converting is a matter of grouping: 1101 1110 1010 1101 1011 1110 1110 1111 is 0xDEADBEEF, which is 3,735,928,559 as an unsigned number. The prefix 0x marks hexadecimal in C, Verilog (as 'h) and most languages.

An n-bit unsigned number holds 0 to 2<sup>n</sup> − 1. Eight bits give 0 to 255, and 32 bits give 0 to 4,294,967,295.

### Two's complement

Hardware needs a way to store negative numbers so that the same adder works for both signs. **Two's complement** does this. In an n-bit two's-complement number, the top bit has weight −2<sup>n−1</sup> rather than +2<sup>n−1</sup>:

value = −b<sub>n−1</sub>·2<sup>n−1</sup> + (b<sub>n−2</sub>·2<sup>n−2</sup> + … + b<sub>0</sub>)

This gives a range of −2<sup>n−1</sup> to 2<sup>n−1</sup> − 1: for 8 bits −128 to 127, for 16 bits −32,768 to 32,767, for 32 bits −2,147,483,648 to 2,147,483,647. The top bit is the **sign bit**, 1 for negative. The range is asymmetric: there is one more negative number than positive.

| Bits | Unsigned | Signed |
|---|---|---|
| 0000 | 0 | 0 |
| 0111 | 7 | 7 |
| 1000 | 8 | −8 |
| 1011 | 11 | −5 |
| 1111 | 15 | −1 |

To negate a number, **invert all the bits and add 1**. For −5 in 8 bits, start from +5 = 00000101, invert to 11111010 and add 1 to get 11111011 = 0xFB. Check with the formula: −128 + 64 + 32 + 16 + 8 + 2 + 1 = −5. ✓ Negating the most negative number (−128 = 10000000) gives itself, which is a well-known trap.

The reason for the scheme is that an n-bit adder works modulo 2<sup>n</sup>, and a negative number −x is stored as 2<sup>n</sup> − x, which is congruent to −x. So the very same adder, with no change, adds signed and unsigned numbers, and subtraction becomes a + (−b) = a + ~b + 1, where ~b is the bitwise inversion. For example, 7 − 5 in 4 bits is 0111 + 1010 + 1 = 1 0010: the result bits are 0010 = 2, and the carry out is 1.

**Sign extension.** To widen a two's-complement number, copy the sign bit into the new upper bits. −5 as 8 bits, 0xFB, becomes 0xFFFB as 16 bits. The value is preserved because each added 1 at the top adds a weight that cancels with the old sign weight. Widening an *unsigned* number pads with zeros instead. Mixing the two up is a classic bug, and in hardware descriptions it is a common one.

### Adders

A **half adder** adds two bits: sum = a ⊕ b, carry = a·b. A **full adder** adds two bits and a carry-in:

- sum = a ⊕ b ⊕ c<sub>in</sub>
- c<sub>out</sub> = ab + c<sub>in</sub>(a ⊕ b), which is the majority function of a, b and c<sub>in</sub>.

I verified the full adder against all eight input combinations: sum + 2 × c<sub>out</sub> always equals a + b + c<sub>in</sub>.

A **ripple-carry adder** chains n full adders, with each carry-out feeding the next stage's carry-in. It is small and simple, and slow: the carry may have to travel through every stage. With the carry path of one full adder taking about two gate delays (an AND then an OR, in a simple model that ignores real transistor-level detail), an n-bit ripple adder has a worst-case delay near 2n gate delays: 16 for 8 bits and 64 for 32 bits. The delay grows linearly with width, which is the problem the next ideas address.

**Carry-lookahead.** Define for each bit position a **generate** signal g<sub>i</sub> = a<sub>i</sub>b<sub>i</sub> (this position makes a carry by itself) and a **propagate** signal p<sub>i</sub> = a<sub>i</sub> ⊕ b<sub>i</sub> (this position passes an incoming carry along). Then c<sub>i+1</sub> = g<sub>i</sub> + p<sub>i</sub>c<sub>i</sub>. Expanding this recurrence gives each carry as a two-level function of the inputs, with no waiting for the previous stage:

- c<sub>1</sub> = g<sub>0</sub> + p<sub>0</sub>c<sub>0</sub>
- c<sub>2</sub> = g<sub>1</sub> + p<sub>1</sub>g<sub>0</sub> + p<sub>1</sub>p<sub>0</sub>c<sub>0</sub>
- c<sub>3</sub> = g<sub>2</sub> + p<sub>2</sub>g<sub>1</sub> + p<sub>2</sub>p<sub>1</sub>g<sub>0</sub> + p<sub>2</sub>p<sub>1</sub>p<sub>0</sub>c<sub>0</sub>

and the sum bit is s<sub>i</sub> = p<sub>i</sub> ⊕ c<sub>i</sub>. I checked a 4-bit adder built from these formulas against ordinary addition for all 512 input combinations (two 4-bit operands and a carry-in). The cost is that the gates get wider and more numerous as the position grows. So practical designs apply the idea in groups: 4-bit lookahead blocks that produce group generate and propagate signals, which are combined by a second lookahead level, and so on. With 4-bit groups, 16 bits need 2 levels and 64 bits need 3, so the delay grows like log<sub>4</sub> n rather than n. Modern designs use **parallel-prefix adders** (Kogge-Stone and Brent-Kung are the best-known layouts), which generalise the same idea with different trade-offs between depth, wiring and area. The choice among them is made by the designer or tool for each timing target.

```figure
id: full-adder-ripple
kind: schematic
what: A full adder at gate level (two XOR gates, two AND gates, one OR gate, with the signals a, b, cin, sum and cout labelled), then four of them chained into a 4-bit ripple-carry adder with the carry path highlighted in the accent orange from c0 through c4 (red is reserved for unknown values). Under it a small bar showing the worst-case path crossing every stage.
teaches: Where the sum and carry come from, and why the carry chain makes the delay grow with the number of bits.
```

**Carry and overflow.** An adder produces an n-bit result and a carry-out. What they mean depends on whether you treat the operands as unsigned or signed, and processors keep flags:

- **C (carry):** the carry-out of the top bit. For unsigned addition, C = 1 means the result did not fit.
- **V (signed overflow):** the true result is outside the signed range. It happens when the two operands have the same sign and the result has the other sign. Equivalently V = (carry into the top bit) XOR (carry out of it); I checked this equals the sign rule for all 65,536 pairs of 8-bit operands.
- **N (negative):** the top bit of the result. **Z (zero):** all result bits are zero.

Overflow cannot happen when you add numbers of opposite sign. For subtraction, using a + ~b + 1, the carry flag has the opposite sense in many instruction sets, so check the architecture's definition (for ARM, C = 1 after a subtraction means no borrow).

### Comparators and shifters

Comparators were built in the previous chapter. In arithmetic, a **subtractor** gives a comparison for free: compute a − b and inspect the flags. For unsigned numbers, a < b is exactly "no carry out" (C = 0, in the convention above). For signed numbers, a < b is N ≠ V.

A **shifter** moves bits left or right. A left shift by k multiplies by 2<sup>k</sup>. A **logical** right shift fills with zeros and divides an unsigned number by 2<sup>k</sup>, rounding down. An **arithmetic** right shift copies the sign bit into the vacated bits, so it divides a signed number by 2<sup>k</sup> rounding toward −∞. A **barrel shifter** shifts by any amount in one pass: log<sub>2</sub> n stages of 2:1 muxes, where stage j shifts by 2<sup>j</sup> or by 0. A 32-bit barrel shifter has 5 stages, which is 32 × 5 = 160 two-to-one muxes, and a 64-bit one has 6 stages.

### Multipliers

Multiplying two n-bit numbers gives a 2n-bit result. The **shift-and-add** method is the long multiplication you learned in school, with a simplification: each multiplier bit either adds a shifted copy of the multiplicand (bit = 1) or adds nothing (bit = 0). Take 13 × 11, with 11 = 1011<sub>2</sub>:

| Multiplier bit | Partial product |
|---|---|
| bit 0 = 1 | 13 → 00001101 |
| bit 1 = 1 | 13 << 1 → 00011010 |
| bit 2 = 0 | 0 → 00000000 |
| bit 3 = 1 | 13 << 3 → 01101000 |

The sum is 13 + 26 + 104 = 143 = 10001111<sub>2</sub>. ✓

In hardware, a **sequential multiplier** does this one bit per clock cycle with one adder (n cycles). An **array multiplier** forms all n<sup>2</sup> partial-product bits with AND gates at once (64 for 8 × 8, 1,024 for 32 × 32) and adds them in a grid of adders. It is fast and regular, but summing n rows one after another is slow. Two ideas speed it up and shrink it:

- **Wallace tree** (or Dadda): instead of adding rows pairwise with carry propagation, use full adders as **3:2 compressors** that turn three bits of the same weight into one sum bit and one carry bit of the next weight, with no carry rippling inside a layer. Each layer cuts the number of rows by about a third. For 8 rows it takes 8 → 6 → 4 → 3 → 2, which is 4 layers (my count agrees with the 4-layer 8 × 8 figure in the Wallace-tree article), and then one ordinary fast adder produces the final sum. For 16 rows it is 6 layers, and for 32 rows 8. The depth grows like log n, at the price of irregular wiring and more gates.
- **Booth recoding** (radix-4): recode the multiplier into digits from {−2, −1, 0, +1, +2}, each made from three overlapping multiplier bits (digit = −2·b<sub>2i+1</sub> + b<sub>2i</sub> + b<sub>2i−1</sub>). An n-bit signed multiplier then needs only n/2 partial products, each a shifted multiplicand (×1, ×2 by a shift, or negated). As an example, −93 as an 8-bit number gives digits −1, 1, −2, −1 from least significant: −1 + 4 − 32 − 64 = −93. ✓ (I checked the recoding for several 8-bit values.) The negation is done by inverting and adding a 1, so the recoding saves rows but adds small selection logic to each.

A modern multiplier is a combination: Booth-recoded partial products, a Wallace or Dadda tree, and a fast final adder.

```figure
id: multiplier-partial-products
kind: diagram
what: Two panels for the 8-bit by 8-bit multiplier. Left, a dot diagram of the 8 partial-product rows (each row shifted one place left), then the Wallace reduction drawn layer by layer, 8 rows to 6 to 4 to 3 to 2 rows, with groups of three dots circled into full adders. Right, the same multiplier with radix-4 Booth recoding: only 4 partial-product rows. A line of numbers underneath compares the layer counts.
teaches: Why a multiplier is a big array of partial products, how a compressor tree reduces them in log depth, and how Booth recoding halves the rows.
```

### Fixed-point numbers

A **fixed-point** number is an integer with an agreed scale factor: the binary point sits at a fixed position that the hardware does not store. In the **Qm.n** notation, a number has m integer bits and n fraction bits, and its value is the stored integer divided by 2<sup>n</sup>. In Q8.8 (16 bits in all), the resolution is 2<sup>−8</sup> = 0.00390625, and a signed value runs from −128 to 128 − 2<sup>−8</sup> = 127.99609375.

Adding two numbers of the same format is an ordinary integer add. Multiplication doubles the fraction bits. Take 1.5 × 2.25 in Q8.8: the stored integers are 384 and 576, the product is 221,184, in Q16.16. To return to Q8.8, shift right by 8: 864, which is 864/256 = 3.375. ✓ The shift discards low bits, which must be rounded and not merely truncated, or the result is biased downward. Representing a real value rounds it to the nearest multiple of the resolution, so the error is at most half a unit in the last place (ulp), 2<sup>−9</sup> in Q8.8. For example π becomes 804/256 = 3.140625, an error of about 0.00097.

Fixed-point arithmetic is far cheaper than floating point, and it is the base of integer quantisation (INT8) in neural-network inference. You must also handle **overflow** yourself: either choose enough integer bits, or **saturate** (clamp to the largest or smallest value) rather than wrap around, which converts a large error into a small one.

### IEEE 754 floating point

Floating point is scientific notation in binary: value = (−1)<sup>sign</sup> × significand × 2<sup>exponent</sup>. The IEEE 754 standard, first published in 1985, defines formats, rounding and special values. A number is stored as three fields: a 1-bit **sign**, a biased **exponent** field with e bits, and a **fraction** field with m bits.

| Format | Total bits | Sign | Exponent | Fraction | Exponent bias |
|---|---|---|---|---|---|
| FP32 (binary32) | 32 | 1 | 8 | 23 | 127 |
| FP16 (binary16) | 16 | 1 | 5 | 10 | 15 |
| BF16 (bfloat16) | 16 | 1 | 8 | 7 | 127 |

BF16 is not an IEEE 754 format. It was designed for machine learning: it keeps FP32's 8-bit exponent and has fewer fraction bits, which, as the Google Cloud article puts it, gives it the same dynamic range as FP32.

**Normal numbers.** If the exponent field E is neither all zeros nor all ones, the value is

(−1)<sup>S</sup> × (1 + F / 2<sup>m</sup>) × 2<sup>E − bias</sup>

The leading 1 of the significand is implied, a "hidden bit", so FP32 has 24 bits of precision, FP16 has 11 and BF16 has 8. The exponent is stored with a bias so that it needs no sign.

**Special values** (for an exponent field E and fraction F):

| E | F | Meaning |
|---|---|---|
| all 0 | 0 | ±0 (zero has a sign; −0 compares equal to +0) |
| all 0 | not 0 | **subnormal**: (−1)<sup>S</sup> × (F / 2<sup>m</sup>) × 2<sup>1 − bias</sup> |
| all 1 | 0 | ±∞ |
| all 1 | not 0 | **NaN** (not a number) |

**Subnormal** (also called denormal) numbers have no hidden bit. They fill the gap between zero and the smallest normal number, giving **gradual underflow**. Without them, two different numbers could subtract to exactly zero, and Goldberg's paper discusses this as the reason the standard includes them. The same paper notes that they are the most controversial part of the standard, and in hardware they are costly: some processors handle them slowly, and many ML formats and units flush them to zero instead. Google's article says bfloat16 flushes denormals to zero. **NaN** results from invalid operations such as 0/0 or ∞ − ∞ and propagates through further arithmetic; a NaN compares unequal to everything, itself included. Dividing a finite non-zero number by zero gives ±∞.

The extreme values follow from the formulas. All of these were computed by script:

| Format | Largest finite | Smallest normal | Smallest subnormal | Relative spacing (2<sup>−m</sup>) |
|---|---|---|---|---|
| FP32 | (2 − 2<sup>−23</sup>) × 2<sup>127</sup> ≈ 3.4028 × 10<sup>38</sup> | 2<sup>−126</sup> ≈ 1.1755 × 10<sup>−38</sup> | 2<sup>−149</sup> ≈ 1.4013 × 10<sup>−45</sup> | 2<sup>−23</sup> ≈ 1.19 × 10<sup>−7</sup> |
| FP16 | (2 − 2<sup>−10</sup>) × 2<sup>15</sup> = 65,504 | 2<sup>−14</sup> ≈ 6.1035 × 10<sup>−5</sup> | 2<sup>−24</sup> ≈ 5.96 × 10<sup>−8</sup> | 2<sup>−10</sup> ≈ 9.77 × 10<sup>−4</sup> |
| BF16 | (2 − 2<sup>−7</sup>) × 2<sup>127</sup> ≈ 3.3895 × 10<sup>38</sup> | 2<sup>−126</sup> ≈ 1.1755 × 10<sup>−38</sup> | 2<sup>−133</sup> ≈ 9.18 × 10<sup>−41</sup> | 2<sup>−7</sup> = 7.8125 × 10<sup>−3</sup> |

The last column is the gap between 1.0 and the next larger number (machine epsilon). The gap doubles every time the exponent increases by one. Within [1, 2) the numbers are evenly spaced, and in [2, 4) the spacing is twice as large, and so on. Floating point has constant *relative* precision and variable *absolute* precision.

Two consequences matter in practice. FP16 overflows above 65,504 (a value of 65,520 or more rounds to infinity, and the script confirms 70,000 does), so activations and gradients that FP32 handles can overflow in FP16. BF16 trades precision for range: it covers nearly the same range as FP32 but resolves only about 2 to 3 decimal digits. Integers are exact only up to 2<sup>24</sup> = 16,777,216 in FP32, 2<sup>11</sup> = 2048 in FP16 and 2<sup>8</sup> = 256 in BF16.

```figure
id: fp-bit-layouts
kind: table-visual
what: Three horizontal bit-field bars drawn to the same bit scale: FP32 (1 sign box, 8 exponent boxes, 23 fraction boxes), FP16 (1, 5, 10) and BF16 (1, 8, 7), with the sign in one colour, exponent in another and fraction in a third. Under each bar the bias and value formula. Beneath the three, a row showing the 0x40490FDB FP32 pattern for pi split into S, E and F with the decoded numbers, and the FP16 pattern 0x4248 and BF16 pattern 0x4049 for the same value.
teaches: How the same number is laid out in the three formats and how to read the fields; that BF16 shares FP32's exponent and FP16 shares neither.
```

```figure
id: float-number-line
kind: plot
what: A number line from 1 to 16 on a linear axis with tick marks showing every representable FP16 value (ticks at spacing 2^-10 in [1,2), 2^-9 in [2,4), 2^-8 in [4,8) and so on), drawn at a zoom where the doubling of spacing at each power of two is clear. A second strip underneath shows the BF16 ticks (spacing 2^-7 in [1,2)). A callout marks that 2049 is not representable in FP16.
teaches: That floating-point spacing doubles at every power of two, and what 'relative precision' means.
```

**Rounding.** The standard requires that the result of an operation be what you would get by computing it exactly and then rounding to the destination format (Goldberg). The default mode is **round to nearest, ties to even**: if the exact result is exactly halfway between two representable numbers, pick the one whose last fraction bit is 0. The standard also defines rounding toward zero, toward +∞ and toward −∞. Hardware keeps extra bits during an addition (a guard bit, a round bit and a sticky bit that records whether any lower bits were non-zero) to get the correctly rounded result.

Rounding explains why floating point is not associative. In FP16, 2048 + 1 gives 2048: the exact result 2049 sits exactly halfway between 2048 and 2050, and the tie goes to the even fraction, which is 2048's. The script confirms a consequence: summing the number 1.0 repeatedly in FP16 stalls at 2048 after 2048 additions, because every further +1 is a tie that rounds back down. The same effect is why accumulations are normally carried out in a wider format than the inputs, a point the chapter on AI numerics develops.

### Why floating point costs more than integer arithmetic

An integer adder is one carry-propagate adder. A floating-point adder, in outline, must (a) compare the exponents and subtract them, (b) shift the smaller operand's significand right by the difference to **align** it, (c) add or subtract the significands, (d) count the leading zeros of the result and shift left to **normalise** it, (e) round, and (f) detect and handle zero, infinity, NaN, overflow and subnormals. That is several adders and shifters in series. A floating-point multiplier needs an integer multiplier of the *significand* width (24 × 24 for FP32), an exponent adder, a one-bit normalisation step and a rounder.

The significand multiplier is the part that grows fastest, since multiplier area grows roughly with the square of the width. Google's article states that "the physical size of a hardware multiplier scales with the square of the mantissa width", and that bfloat16 multipliers are about half the size of a typical FP16 multiplier and eight times smaller than an FP32 multiplier. A quick check with significand widths (including the hidden bit) of 24, 11 and 8 gives squares of 576, 121 and 64, ratios of 0.53 for BF16 against FP16 and 9 for FP32 against BF16, which agree in order of magnitude with those claims. That is an estimate of the multiplier core only.

Published energy numbers show the same pattern. Horowitz's ISSCC 2014 keynote lists rough energy costs for a 45 nm process at 0.9 V (Figure 1.1.9):

| Operation | 8-bit integer | 16-bit float | 32-bit integer | 32-bit float |
|---|---|---|---|---|
| Add | 0.03 pJ | 0.4 pJ | 0.1 pJ | 0.9 pJ |
| Multiply | 0.2 pJ | 1.1 pJ | 3.1 pJ | 3.7 pJ |

From these figures (my arithmetic): a 32-bit floating add costs 0.9 / 0.1 = 9 times a 32-bit integer add, a 32-bit floating multiply costs 3.7 / 0.2 = 18.5 times an 8-bit integer multiply, and 3.7 / 1.1 = 3.4 times a 16-bit floating multiply. The caveat is large: these are rough figures for one old process (45 nm), they exclude the cost of moving the operands, and absolute numbers on current processes are different, but the ratios between formats are why accelerators use narrow formats wherever the accuracy allows. The same figure shows that a DRAM access costs 1.3 to 2.6 nJ, which is more than 350 times the most expensive operation in the table (1.3 nJ / 3.7 pJ ≈ 351), so moving data matters even more than arithmetic. That is a major theme of the later chapters.

### Endianness

A 32-bit value occupies four bytes in memory, and **endianness** is the order of those bytes. A **little-endian** system stores the least significant byte at the lowest address. A **big-endian** system stores the most significant byte first. The value 0x12345678 at address 0 is stored as 78 56 34 12 (little-endian) or 12 34 56 78 (big-endian); I confirmed this with a script. x86 processors are little-endian, and so are base RISC-V implementations. Network protocols use big-endian order ("network byte order"). Byte order matters when you read binary files, send data between machines, or interpret a memory dump: the FP32 value of π, 0x40490FDB, appears in a little-endian dump as DB 0F 49 40. Bits within a byte are not reordered; endianness concerns bytes.

## Worked examples

### 1. Eight-bit additions and their flags

Add pairs of 8-bit values and read the flags (script output).

| a + b | Result (hex, binary) | Unsigned meaning | Signed meaning | C | V |
|---|---|---|---|---|---|
| 0x64 + 0x32 (100 + 50) | 0x96 = 10010110 | 150, correct | −106, **wrong** | 0 | 1 |
| 0xFF + 0x01 | 0x00 | 0, **wrong** (needs 256) | 0 = −1 + 1, correct | 1 | 0 |
| 0x7F + 0x01 (127 + 1) | 0x80 | 128, correct | −128, **wrong** | 0 | 1 |
| 0x80 + 0x80 | 0x00 | 0, **wrong** | 0, **wrong** (−256) | 1 | 1 |
| 0xF0 + 0x20 | 0x10 | 16, **wrong** (needs 272) | 16 = −16 + 32, correct | 1 | 0 |

The same bits, the same adder and the same result bits are right or wrong depending on how you interpret them, and the flags say which. C reports unsigned overflow and V reports signed overflow. Software or later hardware (a branch instruction) chooses which to test.

### 2. Decoding and encoding floating-point numbers

**Decode 0xC0A00000 as FP32.** In binary: 1 10000001 01000000000000000000000. The sign is 1 (negative). The exponent field is 10000001 = 129, so the exponent is 129 − 127 = 2. The fraction is 0100…0, which is 2<sup>−2</sup> = 0.25, so the significand is 1.25. The value is −1.25 × 2<sup>2</sup> = **−5.0**. ✓

**Decode 0xC500 as FP16.** In binary: 1 10001 0100000000. Sign 1. Exponent field 10001 = 17, so exponent 17 − 15 = 2. Fraction 0100000000 = 256/1024 = 0.25, significand 1.25. Value −1.25 × 4 = **−5.0**, the same number in a different layout.

**Encode π.** π = 3.14159265… = 1.5707963… × 2<sup>1</sup>, so the exponent is 1.

- FP32: exponent field 1 + 127 = 128 = 10000000. The fraction is 0.5707963… × 2<sup>23</sup> = 4,788,187 (rounded to the nearest integer), which is 0x490FDB. The pattern is **0x40490FDB**, and it decodes to 3.1415927410125732 (error about 8.7 × 10<sup>−8</sup>).
- FP16: exponent field 1 + 15 = 16 = 10000, fraction 0.5707963 × 1024 = 584.4955… → 584 (after rounding), so **0x4248**, decoding to 3.140625.
- BF16: exponent field 128, fraction 0.5707963 × 128 = 73.06 → 73 = 0x49. The pattern is **0x4049**, decoding to 3.140625, the same as FP16 here. In practice BF16 is made from FP32 bits by keeping the top 16 bits with round-to-nearest-even applied to the dropped bits. For π, truncation and rounding both give 0x4049.

**A value that cannot be stored exactly: 0.1.** In FP32 it is 0x3DCCCCCD, which is 0.100000001490116…; in FP16 it is 0x2E66 = 0.0999755859375; in BF16 it is 0x3DCD = 0.10009765625. Each is the nearest representable value. Decimal 0.1 has an infinite repeating binary expansion (0.000110011…), so no binary format can hold it.

**Largest FP16 subnormal.** The fraction field is all ones (1023), so the value is (1023/1024) × 2<sup>−14</sup> ≈ 6.0976 × 10<sup>−5</sup>, just under the smallest normal number 2<sup>−14</sup> ≈ 6.1035 × 10<sup>−5</sup>. The spacing continues smoothly across the boundary.

### 3. Multiplying in fixed point

Multiply −1.5 by 2.25 in Q8.8. The integers are −384 and 576. The product is −221,184, a Q16.16 number. Shift right by 8 (an arithmetic shift): −864. In Q8.8 that is −864 / 256 = −3.375. ✓ A shift of a negative number rounds toward −∞, so if the product were not an exact multiple of 256, truncation would round down; adding 128 before the shift (half an ulp) rounds to nearest.

## How to read number-format diagrams

Vendor documents and papers draw number formats as a row of boxes, one per field, with the sign on the left.

1. **Read the box widths.** The labels are the bit counts, such as S:1, E:8, M:23 (M for mantissa, the same as the fraction). The sum of the widths is the word size.
2. **Find the bias.** It is usually listed beside the exponent, or implied by the format (2<sup>e−1</sup> − 1).
3. **Check for the hidden bit.** The value formula tells you: 1.M means a hidden leading 1.
4. **Read the special-value table**: which exponent patterns mean zero, subnormals, infinity and NaN, because some ML formats change these (for example by dropping infinities or using fewer NaN patterns, which a later chapter covers).
5. **Check the bit order.** Diagrams put the most significant bit on the left, and bit 0 on the right. Hexadecimal dumps follow the same order within a word, but byte order in memory may be reversed (endianness).
6. **Decode a sample.** Split the hex pattern into fields by grouping bits, as in the worked examples. This is the fastest way to confirm you have understood a format.

## Common mistakes

- **Treating the same bits as signed and unsigned interchangeably.** 0xFF is 255 or −1, and comparisons, shifts and extensions differ.
- **Zero-extending a signed value.** Use sign extension. A signed byte 0xFB becomes 0xFFFB, not 0x00FB.
- **Confusing C and V.** C is for unsigned and V for signed overflow.
- **Forgetting that −128 has no positive counterpart.** abs(−128) overflows in 8 bits.
- **Assuming a ripple-carry adder is fast.** Delay grows with width. At 64 bits the carry path is the critical path of the ALU.
- **Truncating instead of rounding** after a fixed-point multiplication, which adds a steady bias.
- **Comparing floats for equality.** 0.1 + 0.2 style errors come from rounding; compare within a tolerance, and remember that NaN ≠ NaN.
- **Assuming floating-point addition is associative.** The order of summation changes the result (the FP16 sum stalling at 2048 shows how badly).
- **Thinking BF16 is "FP16 with more range" in every respect.** It has fewer fraction bits than FP16: about 2 to 3 decimal digits.
- **Quoting energy-per-operation numbers without the process node.** The Horowitz figures are for 45 nm at 0.9 V; the ratios are more transferable than the absolute values.
- **Ignoring byte order** when interpreting a memory dump or exchanging binary data.

## Check yourself

<details><summary>1. Write −37 as an 8-bit two's-complement number in binary and hex. Then sign-extend it to 16 bits.</summary>

+37 = 00100101. Invert: 11011010. Add 1: 11011011 = 0xDB. Check: −128 + 64 + 16 + 8 + 2 + 1 = −37. ✓ Sign extension copies the top bit (1) eight times: 1111 1111 1101 1011 = 0xFFDB.
</details>

<details><summary>2. An 8-bit adder adds 0x9C + 0x75. Give the result bits, C and V, and say whether the unsigned and the signed interpretations are correct.</summary>

0x9C = 156 unsigned or −100 signed; 0x75 = 117. The sum is 273 unsigned, which is 0x111, so the 8-bit result is 0x11 and C = 1; the unsigned answer is wrong. As signed numbers, −100 + 117 = 17 = 0x11, which is correct. The operands have opposite signs, so V = 0. Result 0x11, C = 1, V = 0.
</details>

<details><summary>3. A ripple-carry adder's carry path takes 2 gate delays per bit, and a 4-bit lookahead block takes 4 gate delays to produce its group carry. Roughly how many gate delays does a 32-bit ripple adder need for the carry, and how does a two-level scheme with 4-bit groups compare for 16 bits?</summary>

Ripple, 32 bits: 32 × 2 = 64 gate delays. For 16 bits with 4-bit groups, a second lookahead level combines the four group signals, so the carry passes through about two lookahead levels instead of 16 stages. At 4 gate delays per level that is about 8, against 16 × 2 = 32 for a 16-bit ripple adder. The delays here come from a simplified model, not from a real library, but the point stands: lookahead trades extra gates for a delay that grows with log n instead of n.
</details>

<details><summary>4. Decode 0x3E200000 as FP32, and give its FP16 and BF16 encodings.</summary>

0x3E200000 = 0 01111100 01000000000000000000000. The exponent field 01111100 = 124, so the exponent is −3. The fraction is 0.25, so the significand is 1.25. Value = 1.25 × 2<sup>−3</sup> = 0.15625. FP16: the exponent field is −3 + 15 = 12 = 01100 and the fraction is 0.25 × 1024 = 256 = 0100000000, so 0 01100 0100000000 = 0x3100. BF16: the exponent field is 124 and the fraction is 0.25 × 128 = 32 = 0100000, so 0 01111100 0100000 = 0x3E20. (A script confirms all three.)
</details>

<details><summary>5. Why does BF16 need a much smaller multiplier than FP16 even though both are 16 bits wide?</summary>

The multiplier core multiplies the significands, 11 bits for FP16 (10 stored plus the hidden bit) and 8 bits for BF16 (7 plus the hidden bit). Multiplier area scales roughly with the square of the width: 11<sup>2</sup> = 121 against 8<sup>2</sup> = 64, so BF16 is about 53 % of the FP16 size, matching Google's "about half". BF16 spends its extra bits on the exponent, which only needs an 8-bit adder. The format is cheaper to multiply, and it is also coarser: 7 fraction bits against 10.
</details>

<details><summary>6. Using the Horowitz figures, how many 16-bit floating-point multiplies cost the same energy as one 32-bit floating-point multiply? As one 8-bit integer multiply? What caveat applies?</summary>

3.7 pJ / 1.1 pJ = 3.4 FP16 multiplies per FP32 multiply. 1.1 pJ / 0.2 pJ = 5.5 integer 8-bit multiplies per FP16 multiply, and 3.7 / 0.2 = 18.5 per FP32 multiply. The caveat: these are rough figures for 45 nm at 0.9 V from 2014, ignoring data movement and control, so use the ratios as an indication of format cost and not as numbers for a current chip.
</details>

## Go deeper

**Do it.**
- Write a function that takes a 32-bit pattern and prints the sign, exponent and fraction fields and the decoded value, including subnormals, infinities and NaN. Check it against your language's float-to-bits function. Then do the same for FP16 and BF16.
- Build a 4-bit ripple-carry adder from the gate simulator on this site when its interactive version appears, or from 74HC283 4-bit adders on a breadboard, and observe the carry delay with an oscilloscope by adding 1111 + 0001.
- Implement an 8×8 shift-and-add multiplier and a radix-4 Booth multiplier in software, and compare the number of additions.

**Read.**
- *What Every Computer Scientist Should Know About Floating-Point Arithmetic* by David Goldberg (in the sources). It is long, and the first sections on rounding error, guard digits and the IEEE standard are the part to read.
- *Digital Design and Computer Architecture* by Harris and Harris, for adders, multipliers and number systems from a hardware point of view.
- *Computer Arithmetic: Algorithms and Hardware Designs* by Behrooz Parhami, for a full treatment of adders, multipliers and floating-point units.
- The Horowitz ISSCC 2014 paper in the sources, for the energy picture of computation versus data movement.

**Where this goes next.** The next chapters add memory to logic (latches, flip-flops and registers) and then the clock that times them. Later, the chapter "The datapath and the ALU" assembles these adders, shifters and comparators into an ALU, and "Number formats and quantization" returns to FP16, BF16 and the 8-bit formats with accuracy, scaling and accumulation in detail.
