---
title: Boolean algebra and combinational building blocks
summary: The algebra of 0 and 1, how to turn a truth table into a formula and shrink it with a Karnaugh map, and the multiplexers and decoders that every chip is built from.
level: foundation
minutes: 25
format: lessons
prerequisites: [cmos-logic-gates]
needs:
  - a logic gate turns 0 and 1 inputs into a 0 or 1 output | cmos-logic-gates
  - NAND and NOR gates, drawn with a small circle that means invert | cmos-logic-gates
  - a gate takes a short time to switch | cmos-logic-gates
  - binary numbers and bits | programming-from-zero
reviewed: 2026-11-29
sources:
  - Karnaugh map (construction, grouping rules, don't-cares) | https://en.wikipedia.org/wiki/Karnaugh_map
  - Hazard (logic) (static hazards, consensus terms) | https://en.wikipedia.org/wiki/Hazard_(logic)
  - Boolean algebra (laws and identities) | https://en.wikipedia.org/wiki/Boolean_algebra
  - Logic gate (distinctive-shape and rectangular symbol sets, ANSI/IEEE Std 91 and IEC 60617-12) | https://en.wikipedia.org/wiki/Logic_gate
  - SN74HC138 3-line to 8-line decoder datasheet, SCLS107G (Texas Instruments, 2021) | https://www.ti.com/lit/ds/symlink/sn74hc138.pdf
---

## Why this matters

Most of a chip is logic that turns 0s and 1s into other 0s and 1s. **Boolean algebra** is the arithmetic of that logic: it turns a table of wanted outputs into gates, and makes the circuit smaller.

## What you will be able to do

- Check a logic rule, such as De Morgan's laws, by testing every input pattern.
- Turn a truth table into a formula and shrink it with a Karnaugh map.
- Say what multiplexers and decoders do, and why real gates can glitch.

## AND, OR and NOT

A **truth table** lists a circuit's output for every input pattern. **AND** gives 1 only when all its inputs are 1, **OR** gives 1 when any input is 1, and **NOT** flips 0 and 1. Logic whose output depends only on its inputs right now is called **combinational**.

```figure
id: and-or-not-table
kind: interactive
what: Two clickable input boxes, A and B, wired to an AND gate, an OR gate and a NOT gate (fed by A), each output shown as a coloured 0 or 1. Beside them a four-row truth table with columns A, B, AB, A + B and A′; the row matching the current inputs is highlighted, and clicking a row sets the inputs.
teaches: What AND, OR and NOT do, and that a combinational output is fixed by the present inputs alone, one row per input pattern.
```

<details class="more"><summary>More detail: notation, XOR and loops</summary>

AND is written A·B or just AB, OR is written A + B, and NOT is written A′ or with a bar over the letter. The "+" means OR, not addition, so 1 + 1 = 1. NOT is applied first, then AND, then OR: AB + C means (A·B) + C.

**XOR** (exclusive OR, written A ⊕ B) is 1 when its inputs differ: A ⊕ B = AB′ + A′B. It is one-bit addition without the carry, and the basis of parity and equality checks.

The number of possible functions grows very fast: n inputs allow 2<sup>2<sup>n</sup></sup> different truth tables. That is 16 for two inputs, 256 for three, 65,536 for four and 4,294,967,296 for five, which is why you need a method rather than intuition.

A combinational circuit has no loops: no output feeds back, through gates alone, to its own input. A loop of gates can settle, oscillate or hold a value depending on delays. A ring of three inverters is an oscillator, and two cross-coupled NAND gates are a memory cell (a latch, the subject of a later chapter). Design tools flag such loops, and you break them with a register. Feedback through a flip-flop is fine, and is what makes state machines possible.

</details>

## Laws you can check row by row

Rules such as **De Morgan's laws** and the **distributive law** rewrite a formula into a cheaper one. A law says two expressions are equal, so you can test it on every row.

```figure
id: boolean-law-check
kind: interactive
what: A row of five rules to pick from - (AB)′ = A′ + B′, (A + B)′ = A′B′, A(B + C) = AB + AC, A + BC = (A + B)(A + C) and the false (AB)′ = A′B′. Below, the truth table of the chosen rule with columns for the inputs, the left side, the right side and a tick or cross per row. Rows that disagree are red. Clicking a row writes out both sides with the numbers put in.
teaches: A law is two expressions that agree on every input pattern; checking all rows proves it, and one bad row disproves it.
```

<details class="more"><summary>More detail: all the laws</summary>

Every law below can be checked by listing all input patterns; each was checked that way over all eight patterns of A, B and C.

| Law | AND form | OR form |
|---|---|---|
| Identity | A·1 = A | A + 0 = A |
| Null | A·0 = 0 | A + 1 = 1 |
| Idempotent | A·A = A | A + A = A |
| Complement | A·A′ = 0 | A + A′ = 1 |
| Double negation | (A′)′ = A | |
| Commutative | AB = BA | A + B = B + A |
| Associative | (AB)C = A(BC) | (A + B) + C = A + (B + C) |
| Distributive | A(B + C) = AB + AC | A + BC = (A + B)(A + C) |
| Absorption | A(A + B) = A | A + AB = A |
| De Morgan | (AB)′ = A′ + B′ | (A + B)′ = A′B′ |
| Consensus | (A + B)(A′ + C)(B + C) = (A + B)(A′ + C) | AB + A′C + BC = AB + A′C |

The OR form of the distributive law, A + BC = (A + B)(A + C), has no counterpart in ordinary arithmetic, so it is easy to forget. Every row has a mirror: swapping AND with OR and 0 with 1 in a true law gives another true law. This is the **duality principle**.

</details>

## De Morgan: push the bubble

On a logic drawing, a small circle (a **bubble**) means NOT. De Morgan's laws let you push a bubble back through a gate: it lands on every input, and AND turns into OR, or OR into AND.

```figure
id: de-morgan-bubble-push
kind: interactive
what: One large gate with clickable inputs A and B. It starts as a NAND (an AND shape with a bubble on the output). The bubble is an orange handle that can be dragged back through the gate; past half-way it splits onto both inputs and the shape becomes OR. A heading shows the current formula, (AB)′ = A′ + B′, and a four-row table shows both drawings give the same output for every input. A switch starts from NOR instead, giving (A + B)′ = A′B′.
teaches: De Morgan's laws as a drawing rule - a NAND is an OR with inverted inputs, and a NOR is an AND with inverted inputs.
```

<details class="more"><summary>More detail: reading logic diagrams</summary>

Pushing bubbles is how a circuit is converted to all-NAND form, and how you read a diagram that has bubbles on both inputs and outputs. By De Morgan, an AND with bubbles on both inputs is a NOR.

There are two sets of gate symbols, both defined in ANSI/IEEE Std 91-1984 (with its supplement) and in IEC 60617-12. The **distinctive-shape** set is the one drawn in this chapter: AND has a flat back and a round front, OR a curved back and a pointed front, and a triangle is a buffer. The **rectangular** set draws every gate as a box with a label inside: **&** for AND, **≥1** for OR, **=1** for XOR and **1** for a buffer. Datasheets often use the rectangular style, so learn both.

1. **Bubbles mean inversion.** A bubble on an input usually marks an active-low input: one that does its job at 0.
2. **Active-low names.** A signal with an overbar, a trailing "n" or "_b" (such as cs_n) is asserted when it is low.
3. **Trace left to right.** Inputs are on the left and outputs on the right. Write the value on each wire as you go.
4. **Junctions.** A dot marks a connection; two wires that cross without a dot are not connected.
5. **Buses.** A thick line, or a line with a slash and a number, is a group of wires: a slash labelled 8 is an 8-bit bus. A[7:0] means bits 7 down to 0 of A. One block drawn on a bus stands for one copy per bit.
6. **Blocks.** Larger parts (mux, decoder, adder) are drawn as labelled boxes.

</details>

## From a truth table to a formula

For each row where the output is 1, write an AND term that is 1 on that row only, called a **minterm**. OR the minterms together and you have the **sum of products**. Terms that differ in one input then merge: A′BC + ABC = BC.

```figure
id: truth-table-to-sop
kind: interactive
what: A three-input truth table (A, B, C) whose output column f is clickable. Each row set to 1 shows its minterm beside it (A′BC for row 011). A panel writes f as the OR of those minterms, and below it the same function with the fewest terms, as clickable coloured chips that outline the rows each term covers. It starts with the majority vote, f = A′BC + AB′C + ABC′ + ABC, which shrinks to AB + AC + BC.
teaches: A truth table converts directly into a sum of products, and merging terms that differ in one input gives the same function with fewer gates.
```

<details class="more"><summary>More detail: minterms, maxterms, majority</summary>

A **minterm** is an AND of every input, each plain or with a NOT, that is 1 on exactly one row. A **maxterm** is an OR of every input that is 0 on exactly one row. The **product of sums (POS)** is the AND of the maxterms of the rows where the output is 0.

The 3-input **majority** function is 1 when at least two of A, B, C are 1: rows 011, 101, 110 and 111. Its sum of products is A′BC + AB′C + ABC′ + ABC. The minterms 011 and 111 differ only in A, and A′BC + ABC = BC(A′ + A) = BC. Doing the same for the other pairs gives AB + AC + BC: three 2-input ANDs and one 3-input OR. Its product of sums is (A + B)(A + C)(B + C), equal on every row.

</details>

## Karnaugh maps group neighbours

A **Karnaugh map** (K-map) is a truth table folded into a grid. Its axes run in **Gray code** order, 00, 01, 11, 10, where each step changes one bit, so side-by-side cells differ in one input. The edges wrap round.

```figure
id: kmap-gray-neighbours
kind: interactive
what: A 3-input K-map with rows A = 0 and 1 and columns BC. Each cell shows its A B C bits. Clicking a cell shades its three neighbours (left, right with wrap-round, and above or below) green if they differ in one input or red if two, and underlines the changed bits. A coloured mark sits on every shared edge. Clicking the BC header switches the columns between Gray order (all 12 pairs green) and binary order 00, 01, 10, 11 (4 pairs red).
teaches: Gray-code ordering is what makes neighbouring K-map cells differ in exactly one input, including across the wrapped edges.
```

Cover the 1s with groups of 1, 2, 4 or 8 neighbouring cells. Each group becomes one AND term, and a bigger group drops more inputs. Cells marked X are **don't-cares**: input patterns that never happen, usable as 1 or 0.

```figure
id: kmap-bcd-ge5
kind: interactive
what: A 4-variable Karnaugh map for "BCD digit is 5 or more" with A (the 8s bit), B, C, D; rows AB and columns CD in Gray order 00, 01, 11, 10, minterm numbers in each corner. Row 00 is 0 0 0 0, row 01 is 0 1 1 1, row 11 is X X X X and row 10 is 1 1 X X. Clicking a cell cycles it 0, 1, X. An exact minimiser draws the groups as coloured rectangles and writes the shortest sum of products, f = A + BD + BC; a second card shows the answer if X cells must be 0 (A′BD + A′BC + AB′C′).
teaches: How groups of 2, 4 and 8 cells each drop variables, and how don't-cares let groups grow.
```

<details class="more"><summary>More detail: grouping rules and a worked example</summary>

1. Cover every 1 with a rectangle of 1s whose size is a power of two (1, 2, 4, 8, 16).
2. Make each group as large as possible. A group of 2<sup>k</sup> cells drops k inputs.
3. Use as few groups as possible; groups may overlap and wrap round the edges.
4. Each group becomes one AND term of the inputs that do not change across it.

**Worked example.** A 4-bit input ABCD holds one decimal digit in binary (BCD, binary-coded decimal), so 0000 to 1001 occur and 1010 to 1111 never do. The output is 1 when the digit is 5 or more. Rows 10 to 15 are don't-cares. The 8 cells of rows AB = 11 and 10 give **A**; the 2 × 2 block at CD = 01 and 11 in rows 01 and 11 gives **BD**; the block at CD = 11 and 10 in the same rows gives **BC**. So f = A + BD + BC = A + B(C + D): three 2-input gates. Without the don't-cares the best is A′BD + A′BC + AB′C′, 9 literals against 5. Check: 0110 (6) has B = C = 1, so f = 1; 0100 (4) makes every term 0. Inputs 10 to 15 give 1, which is fine only because they cannot occur.

K-maps are practical to about four inputs. Tools use algorithms instead: the Quine-McCluskey method is the exact classic, and heuristic minimisers such as Espresso handle larger functions.

Testing every input works while 2<sup>n</sup> is small. For a 32-bit adder with two 32-bit inputs, 2<sup>64</sup> ≈ 1.8 × 10<sup>19</sup> patterns take about 584 years at 10<sup>9</sup> tests per second, so large blocks are checked by formal methods and structured random testing.

</details>

## Muxes and decoders choose by number

A **multiplexer** (mux) is a switch: n select lines choose which one of 2<sup>n</sup> inputs reaches the output. A **decoder** does the reverse job: it turns an n-bit number into one active line out of 2<sup>n</sup>.

```figure
id: mux-decoder-blocks
kind: schematic
what: Four building blocks drawn at gate level, each with clickable inputs and wires coloured by value. (1) A 2:1 mux from three NAND gates and one inverter, inputs A, B, S, output Y. (2) A 4:1 mux built as a tree of three 2:1 muxes, with select lines S0 and S1 and the chosen path highlighted. (3) A 3-to-8 decoder from three inverters and eight 3-input AND gates, outputs Y0 to Y7, exactly one of them 1. (4) A 4-input priority encoder with its three output equations.
teaches: How each block is built from gates, how bigger blocks are built from smaller ones, and that n select or input bits choose one of 2^n.
```

<details class="more"><summary>More detail: gate counts, encoders, comparators, parity</summary>

**Mux.** A 2:1 mux is Y = S′A + SB: S = 0 passes A and S = 1 passes B. From NANDs it is Y = NAND(NAND(A, S′), NAND(B, S)): three NANDs and one inverter. A 2<sup>n</sup>:1 mux is a tree of 2<sup>n</sup> − 1 two-input muxes in n levels: a 4:1 is three in two levels, an 8:1 seven in three. A mux can make any function: wire n − 1 inputs to the selects and feed each data input with 0, 1, the last input or its NOT. For BCD ≥ 5 an 8:1 mux with selects A, B, C needs data inputs 0, 0, D, 1, 1, 1, 1, 1. FPGA (field-programmable gate array) lookup tables use the same idea.

**Decoder.** An n-to-2<sup>n</sup> decoder has one AND gate (one minterm) per output. It picks one memory row, register or device from an address. With an enable that carries data, it is a **demultiplexer**. The SN74HC138 is a 3-to-8 decoder with three enables and active-low outputs: with G1 high, G2A and G2B low and CBA = 000, only Y0 is low; CBA = 111 pulls only Y7 low; if any enable is inactive, all outputs are high. Its datasheet gives 18 ns typical and 36 ns maximum from A, B or C to any Y at V<sub>CC</sub> = 4.5 V, 25 °C and 50 pF load.

**Encoders.** An encoder turns one active line into its binary number. A **priority encoder** reports the highest active input. For four inputs: V = I<sub>3</sub> + I<sub>2</sub> + I<sub>1</sub> + I<sub>0</sub>, Y<sub>1</sub> = I<sub>3</sub> + I<sub>2</sub>, Y<sub>0</sub> = I<sub>3</sub> + I<sub>2</sub>′I<sub>1</sub>. The valid flag V separates "I<sub>0</sub> active" from "nothing active".

**Comparators.** Equality: XNOR each bit pair (1 when bits match) and AND the results. Magnitude, for 2 bits: A > B = a<sub>1</sub>b<sub>1</sub>′ + (a<sub>1</sub> XNOR b<sub>1</sub>)·a<sub>0</sub>b<sub>0</sub>′.

**Parity and the critical path.** The XOR of n bits is 1 when an odd number are 1, which detects single-bit errors. n bits need n − 1 two-input XORs. A chain of 7 for 8 bits is 7 gates deep; a balanced tree of the same 7 gates is 3 deep. A block's slowest input-to-output path, the **critical path**, sets how fast it settles, which is why trees beat chains.

</details>

## Real gates glitch

Each gate takes a moment to switch. When one AND term hands the output to another, the output can drop to 0 for an instant, though the formula says 1. This glitch is a **static hazard**.

```figure
id: static-hazard-timing
kind: interactive
what: The circuit f = AB + A′C with clickable inputs A, B and C, one gate delay per gate, and a dashed extra gate BC that can be clicked in. Below, waveforms for A, A′, AB, A′C and f. With B = C = 1, dropping A from 1 to 0 makes AB fall at t = 1 and A′C rise at t = 2, so f dips to 0 from t = 2 to t = 3. With the BC gate added, f stays at 1.
teaches: Why a function that should stay at 1 can still glitch, and how an extra, logically redundant term removes it.
```

<details class="more"><summary>More detail: the glitch step by step</summary>

Set B = C = 1, so f = A + A′ = 1 either way, and let A fall at t = 0, with one time unit per gate. At t = 1 the AB gate falls and A′ rises. At t = 2, A′C rises, but the OR gate has already seen AB = 0 and A′C = 0, so f falls. At t = 3 the OR gate sees A′C = 1 and f returns to 1: a **static-1 hazard**.

The fix is the **consensus term** BC, which holds f at 1 while B = C = 1 whatever A does. On a K-map, the hazard shows as two touching groups with no group covering the boundary. Per the Hazard article, a two-level AND-OR circuit can have static-1 hazards but no static-0 hazards; the dual holds for OR-AND circuits.

In a **synchronous** design, outputs are only read by flip-flops at clock edges, long after glitches die down, so hazards are harmless as long as the logic settles within the clock period. They matter when a combinational output drives something that reacts to any edge: a clock, a clock gate, an asynchronous reset or a latch enable.

</details>

## Common mistakes

- **Reading + as adding.** In this algebra 1 + 1 = 1.
- **Moving a bubble without swapping the gate.** (AB)′ is A′ + B′, not A′B′.
- **Binary order on a K-map axis.** Use 00, 01, 11, 10, or neighbours stop differing in one input.
- **Groups of 3 or 6 cells.** A group holds 1, 2, 4 or 8 cells.
- **Forgetting that the map wraps.** The left and right edges are neighbours.
- **Using don't-cares for inputs that can happen.** The output on an X cell is whatever the grouping chose.
- **Deleting an extra term because the formula does not need it.** It may be the one that stops a glitch.

## Check yourself

<details><summary>1. A mux has 32 data inputs. How many select lines does it need? How many outputs does a decoder with a 5-bit input have?</summary>

5 select lines, because 2<sup>5</sup> = 32. The decoder has 2<sup>5</sup> = 32 outputs, and exactly one is active for each input number.
</details>

<details><summary>2. A 3-input truth table has f = 1 only on rows ABC = 001 and 110. Write its sum of products. Can the two terms merge?</summary>

f = A′B′C + ABC′. They cannot merge: the rows differ in all three inputs, and terms merge only when they differ in exactly one.
</details>

<details><summary>3. Use De Morgan's law to rewrite (A + B)′. How does the gate drawing change?</summary>

(A + B)′ = A′B′. The NOR (an OR with a bubble on the output) becomes an AND with a bubble on each input. Check one row: A = 0, B = 1 gives (0 + 1)′ = 0, and 1·0 = 0.
</details>

<details><summary>4. Why are a K-map's axes labelled 00, 01, 11, 10 instead of 00, 01, 10, 11?</summary>

In Gray order each step changes one bit, so side-by-side cells differ in one input and can be grouped. In binary order, 01 and 10 sit side by side but differ in two bits, as do 11 and 00 across the wrapped edge.
</details>

<details><summary>5. A 3-input function is 1 on rows 1, 3, 5, 6 and 7 (row number = 4A + 2B + C). Put it on a K-map and find the shortest sum of products.</summary>

Rows A = 0 and 1, columns BC = 00, 01, 11, 10. A = 0: 0, 1, 1, 0. A = 1: 0, 1, 1, 1. The four cells with C = 1 form a group of 4: **C**. Row 6 (110) pairs with row 7: **AB**. So f = C + AB. Check row 2 (010): C = 0 and AB = 0, so f = 0, as required.
</details>

<details><summary>Challenge (uses More detail): 6. Simplify Y = AB + AB′C + A′C with the laws, and name the laws you used.</summary>

AB + AB′C = A(B + B′C) = A(B + C), because B + B′C = (B + B′)(B + C) = B + C (OR form of the distributive law, then complement and identity). So Y = AB + AC + A′C = AB + C(A + A′) = AB + C. Check A = 1, B = 0, C = 1: the original gives 0 + 1 + 0 = 1 and AB + C gives 1.
</details>

<details><summary>Challenge (uses More detail): 7. A 16:1 mux is a tree of 2:1 muxes, each with 0.2 ns delay. How many muxes and levels? What is the delay from a data input, and from the last-level select?</summary>

2<sup>4</sup> − 1 = 15 muxes in 4 levels (8 + 4 + 2 + 1). A data input passes all four: 4 × 0.2 = 0.8 ns. The last-level select drives only the final mux: 0.2 ns. The critical path is the longest, 0.8 ns.
</details>

<details><summary>Challenge (uses More detail): 8. A 16-input parity check uses 2-input XORs of 100 ps each. How many gates, and how deep as a chain and as a tree?</summary>

15 XORs either way. A chain is 15 deep, 1.5 ns; a balanced tree is log<sub>2</sub> 16 = 4 deep, 400 ps: 3.75 times faster for the same gates.
</details>

<details><summary>Challenge (uses More detail): 9. In f = AB + A′C with B = 1 and C = 0, can a glitch occur when A changes?</summary>

No. With C = 0 the term A′C is always 0, so f = A: the output is meant to change once, through the single AB path. A static hazard needs a constant output handed between two terms, which needs B = C = 1.
</details>

## Go deeper

- Write a short script that prints the truth table of any expression and checks two expressions on every row. It catches your own algebra errors.
- Build the BCD ≥ 5 circuit in a free logic simulator such as Logisim Evolution or Digital, and test it against its truth table.
- Wire a 74HC138 decoder on a breadboard, with switches for inputs and LEDs for outputs.
- Read *Digital Design: Principles and Practices* by John F. Wakerly, or *Digital Design and Computer Architecture* by Sarah Harris and David Harris.

**Next chapter:** adders, shifters and number formats, built from these blocks.
