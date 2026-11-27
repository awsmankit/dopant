---
title: Boolean algebra and combinational building blocks
summary: The algebra of logic, a repeatable method to turn a truth table into minimal gates with Karnaugh maps, and the multiplexers, decoders and comparators that every datapath is made of.
level: foundation
minutes: 45
prerequisites: [cmos-logic-gates]
reviewed: 2026-11-27
sources:
  - Karnaugh map (construction, grouping rules, don't-cares) | https://en.wikipedia.org/wiki/Karnaugh_map
  - Hazard (logic) (static hazards, consensus terms) | https://en.wikipedia.org/wiki/Hazard_(logic)
  - Boolean algebra (laws and identities) | https://en.wikipedia.org/wiki/Boolean_algebra
  - Logic gate (distinctive-shape and rectangular symbol sets, ANSI/IEEE Std 91 and IEC 60617-12) | https://en.wikipedia.org/wiki/Logic_gate
  - SN74HC138 3-line to 8-line decoder datasheet, SCLS107G (Texas Instruments, 2021) | https://www.ti.com/lit/ds/symlink/sn74hc138.pdf
---

## Why this matters

**Combinational logic** is logic whose outputs depend only on its present inputs, with no memory. An adder, a multiplexer, a comparator and a decoder are all combinational. In every processor and accelerator, the datapath between registers is combinational logic: operand-select multiplexers in front of a multiplier array, the address decoder that picks one row of an SRAM, the comparators in an argmax or a max-pool unit, and the sign-bit test behind an integer ReLU.

Algebra matters because gates cost area, delay and power, and the same function can be built many ways. A function written naively can use several times the gates of its minimal form. Chip designers rarely minimise by hand today, since synthesis tools do it, but they need the algebra to read the tools' output, to recognise a structure in a netlist, and to see why a design is slow. Combinational delay is also what sets a chip's clock rate, which the chapter "Clocks and timing" builds on.

The chapter ends with the one thing hand-minimisation cannot show you: real gates have delay, so outputs can glitch. Knowing when a glitch matters and when it does not is a core skill in digital design.

## What you will be able to do

- Simplify Boolean expressions with the standard laws, including De Morgan's laws, and prove an identity by exhaustive testing.
- Turn a truth table into sum-of-products and product-of-sums form, and minimise up to four variables with a Karnaugh map, using don't-cares.
- Build multiplexers, decoders, priority encoders, comparators and parity trees, and say how many gates each needs.
- Estimate the critical path of a combinational block and explain why a tree beats a chain.
- Spot a static hazard in a two-level circuit and fix it with a consensus term.
- Read logic diagrams in both the distinctive-shape and the IEC rectangular notation, including bus notation.

## Core ideas

### Boolean algebra in one page

Boolean algebra works on values in {0, 1} with three operations: **AND** (written A·B or AB), **OR** (A + B) and **NOT** (A′, or an overbar). Note that "+" means OR here, not addition. Precedence is NOT first, then AND, then OR, so AB + C means (A·B) + C.

The laws below are what you use to simplify. Every one can be checked by listing all input combinations. I verified each with a short script over all eight combinations of A, B and C.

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

Two points deserve emphasis. The OR-distributes-over-AND law (A + BC = (A + B)(A + C)) has no counterpart in ordinary arithmetic, so it is easy to forget. And every row has a mirror: swapping AND with OR and 0 with 1 in a true law gives another true law. This is the **duality principle**.

**De Morgan's laws** are the most useful. They say a NAND is an OR of inverted inputs, and a NOR is an AND of inverted inputs. On a diagram, you can push an inversion bubble through a gate and flip the gate's shape (AND ↔ OR). This is how you convert a circuit to all-NAND form, the technique from the previous chapter, and it is how you read a diagram that mixes bubbles on inputs and outputs.

**XOR** (exclusive OR, written A ⊕ B) is 1 when the inputs differ: A ⊕ B = AB′ + A′B. It is the "add without carry" of one bit and the basis of parity and equality checks.

### From truth table to expression: minterms and maxterms

A **truth table** lists the output for every input combination, 2<sup>n</sup> rows for n inputs. It is a complete, unambiguous specification of a combinational function. Two canonical forms follow directly from it.

- A **minterm** is an AND of every variable, each in true or complemented form, that is 1 for exactly one row. A function's **sum of products (SOP)** is the OR of the minterms of the rows where the output is 1.
- A **maxterm** is an OR of every variable that is 0 for exactly one row. The **product of sums (POS)** is the AND of the maxterms of the rows where the output is 0.

Take the 3-input **majority** function, which is 1 when at least two of A, B, C are 1. The rows with output 1 are ABC = 011, 101, 110, 111, so SOP = A′BC + AB′C + ABC′ + ABC. This is correct but not minimal. Minimal forms come from combining adjacent terms: the minterms 011 and 111 differ only in A, and A′BC + ABC = BC(A′ + A) = BC. Doing the same for the other pairs gives majority = AB + AC + BC, three 2-input ANDs and one 3-input OR. Its POS form is (A + B)(A + C)(B + C), which I confirmed equal by exhaustive check.

The number of functions grows very fast: n variables allow 2<sup>2<sup>n</sup></sup> different truth tables. That is 16 for two variables, 256 for three, 65,536 for four, and 4,294,967,296 for five. This is why you need a method, not intuition.

### Karnaugh maps

A **Karnaugh map (K-map)** is a truth table drawn as a grid in which neighbouring cells differ in exactly one variable. That adjacency is what makes minimisation visual, since two adjacent 1-cells can be merged and the differing variable disappears. The rows and columns are labelled in **Gray code** (00, 01, 11, 10), not binary order, so that adjacency holds, and the map wraps round: the left column is adjacent to the right column, and the top row to the bottom.

The rules for a minimal SOP:

1. Cover every 1 with a rectangle ("group") of 1s whose size is a power of two (1, 2, 4, 8, 16).
2. Make each group as large as possible. A group of 2<sup>k</sup> cells eliminates k variables.
3. Use as few groups as possible, allowing groups to overlap.
4. Each group becomes one product term, containing the variables that do not change across the group.

**Don't-cares** (written X) are inputs that never occur, or whose output you do not care about. Treat each X as a 1 when it helps make a group bigger and as a 0 otherwise. Don't-cares are a real source of savings, as the worked example shows, but only if you are sure those inputs cannot occur, because the circuit's behaviour on them is whatever the minimisation happened to produce.

K-maps are practical to about four variables. For five or six variables the diagrams are error-prone, and tools use algorithms (the Quine-McCluskey method is the exact classic; heuristic minimisers such as Espresso handle larger functions). The principle is the same: merge terms that differ in one variable.

```figure
id: kmap-bcd-ge5
kind: table-visual
what: A 4-variable Karnaugh map for "BCD digit is 5 or more" with variables A (the 8s bit), B, C, D. Columns CD labelled 00, 01, 11, 10 and rows AB labelled 00, 01, 11, 10, in Gray order. Row 00: 0 0 0 0. Row 01: 0 1 1 1. Row 11: X X X X. Row 10: 1 1 X X. Three coloured overlapping rectangles: the whole bottom two rows (8 cells, term A), the 2x2 block at columns 01 and 11 in rows 01 and 11 (term BD), and the 2x2 block at columns 11 and 10 in rows 01 and 11 (term BC). Minterm numbers are in a faint corner of each cell.
teaches: How to place a truth table on a K-map, how groups of 2, 4 and 8 cells each eliminate variables, and how don't-cares let groups grow.
```

### Hazards: gates have delay

Everything so far treated gates as instantaneous. A real gate has a propagation delay (previous chapter), and different paths through a circuit have different delays. A **static hazard** is a momentary glitch on an output that should stay constant when one input changes. A **dynamic hazard** is several changes where one was expected.

The textbook case is f = AB + A′C, implemented as two AND gates, an inverter and an OR gate. Set B = C = 1, so f = A + A′ = 1 either way. Now let A fall from 1 to 0. Assume each gate (the inverter, the ANDs and the OR) takes one time unit:

- At t = 0, A falls.
- At t = 1, the AB gate output falls to 0 and the inverter output A′ rises to 1. The OR gate still shows its old output, 1.
- At t = 2, the A′C gate output (one gate further from the input) rises to 1. Meanwhile the OR gate has seen AB = 0 and A′C = 0 at t = 1, so its output falls to 0 at t = 2.
- At t = 3, the OR gate has seen A′C = 1, and its output rises back to 1.

The output reads 1, then 0 for one unit, then 1: a **static-1 hazard**. The glitch arises because the term that held the output high (AB) switched off before the term that takes over (A′C) switched on. The fix is a **consensus term**: adding BC, a redundant product that holds the output at 1 while B = C = 1 whatever A does. The extra gate is redundant in logic and essential in practice. A K-map shows the problem as two adjacent groups of 1s that are not covered by any common group, and the fix as an extra group covering the boundary. Per the Hazard article, a two-level AND-OR circuit built from an SOP has no static-0 hazards but may have static-1 hazards, and the dual holds for OR-AND circuits.

Do you need to fix hazards? In a fully **synchronous** design (the next chapters), logic outputs are only sampled by flip-flops at clock edges, long after the glitches die down, so hazards are harmless as long as the logic settles within the clock period. This is the usual design practice: register the output before using it elsewhere. Hazards do matter when a combinational output drives something that reacts to any edge: a clock, a clock-gating signal, an asynchronous reset or set, or a latch enable. There, a glitch can corrupt state. Synthesis tools and design rules for those signals deal with this, which later chapters cover.

### Building blocks

Most combinational hardware is made of a few standard blocks. Each is described by its truth table and built from the algebra above.

**Multiplexer (mux).** A 2:1 mux selects one of two data inputs with a select line: Y = S′A + SB, so S = 0 gives A and S = 1 gives B. Built from NANDs it is Y = NAND(NAND(A, S′), NAND(B, S)): three NAND gates and one inverter. A 2<sup>n</sup>:1 mux can be built as a tree of 2<sup>n</sup> − 1 two-input muxes: a 4:1 mux is three 2:1 muxes in two levels, and an 8:1 mux is seven in three levels. I checked the 2:1 and 4:1 constructions exhaustively.

A mux is also a **universal function generator**: connect the n − 1 chosen variables to the selects and feed each data input with 0, 1, the remaining variable or its complement. For the BCD ≥ 5 function below, an 8:1 mux with select inputs A, B, C needs data inputs 0, 0, D, 1, 1, 1, 1, 1 (computed by script). This is also the idea behind the lookup tables in an FPGA, a later chapter.

**Decoder and demultiplexer.** An n-to-2<sup>n</sup> **decoder** takes an n-bit code and asserts exactly one of 2<sup>n</sup> output lines, one AND-gate per output (a minterm). It selects one memory row, one register or one device from an address. A **demultiplexer** is the same circuit with an enable, so that a data bit goes to the chosen output. A real example: the SN74HC138 is a 3-to-8 decoder with three enable inputs and active-low outputs. In its datasheet function table, with the enables G1 = H, G2A = L, G2B = L and select inputs CBA = 000, output Y0 is low and Y1 through Y7 are high; CBA = 111 pulls only Y7 low; if any enable is inactive, all outputs are high. Its datasheet lists a propagation delay from A, B or C to any Y of 18 ns typical and 36 ns maximum at V<sub>CC</sub> = 4.5 V, 25 °C and 50 pF load.

**Encoder and priority encoder.** An **encoder** does the opposite of a decoder: it turns a one-hot input (exactly one line high) into a binary number. A plain encoder breaks if two inputs are high. A **priority encoder** resolves that by reporting the highest-numbered active input. For 4 inputs I<sub>3</sub> to I<sub>0</sub>, with outputs Y<sub>1</sub>Y<sub>0</sub> and a valid flag V:

- V = I<sub>3</sub> + I<sub>2</sub> + I<sub>1</sub> + I<sub>0</sub>
- Y<sub>1</sub> = I<sub>3</sub> + I<sub>2</sub>
- Y<sub>0</sub> = I<sub>3</sub> + I<sub>2</sub>′I<sub>1</sub>

I verified all 16 input patterns. The valid flag V is needed because Y = 00 is otherwise ambiguous between "I<sub>0</sub> active" and "nothing active". Priority encoders appear in interrupt controllers, arbiters and leading-zero counters.

**Comparators.** An **equality** comparator for two n-bit values XNORs each bit pair (XNOR is 1 when bits match) and ANDs the results: 4 XNORs and an AND4 for 4 bits. A **magnitude** comparator decides A > B by looking from the most significant bit: for 2 bits, A > B = a<sub>1</sub>b<sub>1</sub>′ + (a<sub>1</sub> XNOR b<sub>1</sub>)·a<sub>0</sub>b<sub>0</sub>′. It means "A has a 1 where B has a 0 at the top bit, or the top bits match and the same holds for the next bit". Both are verified exhaustively (all 256 input pairs for the 4-bit equality).

**Parity.** The XOR of n bits is 1 when an odd number of them are 1. It detects single-bit errors in memories and links. n bits need n − 1 two-input XOR gates in any arrangement, but the depth differs: a chain of 7 XORs for 8 bits has depth 7, while a balanced tree of the same 7 gates has depth 3 (⌈log<sub>2</sub> 8⌉).

```figure
id: mux-decoder-blocks
kind: schematic
what: Four building blocks drawn at gate level in a row. (1) A 2:1 mux from three NAND2 gates and one inverter, inputs A, B, S, output Y. (2) A 4:1 mux built as a tree of three 2:1 mux symbols, with S0 driving the first level and S1 the second. (3) A 3-to-8 decoder: three inverters and eight AND3 gates, outputs Y0 to Y7, with one output highlighted for input 101. (4) A 4-input priority encoder with the three output equations.
teaches: How each block is built from gates, how bigger blocks are built from smaller ones, and where the gate counts and depths come from.
```

### The critical path

A **combinational path** runs from an input (or a register output) through a series of gates to an output (or a register input). Its delay is the sum of the gate delays along it. The **critical path** is the longest such path, and it determines how fast the block can settle, because the output is only valid after the slowest input-to-output path has finished.

Two consequences. First, a deeper circuit is slower, so tree structures beat chains: the parity tree above, a mux tree, and the carry-lookahead adder in the next chapter all exist to cut depth. Second, the longest path in a diagram is not always the one with the most gates: a path through fewer but slower or more heavily loaded gates can dominate. Tools compute this exactly, and the later chapters on timing show how.

### Combinational loops are bugs

A combinational circuit has no cycles: no output feeds back, through gates alone, to its own input. A loop of gates with no register in it can settle to a stable value, oscillate, or hold state depending on delays, and timing analysis cannot give it a clean answer. A ring of three inverters is an oscillator, and two cross-coupled NAND gates are a memory cell (a latch, the subject of the next chapters). When you write hardware by accident with such a loop, tools flag it, and you must break it with a register or by redesigning the logic. Sequential feedback through a flip-flop is fine and is what makes state machines possible.

## Worked examples

### 1. From specification to gates

**Specification.** A 4-bit input ABCD is a binary-coded decimal (BCD) digit, so values 0000 to 1001 (0 to 9) occur and 1010 to 1111 (10 to 15) never do. The output is 1 when the digit is 5 or more.

1. **Truth table.** The output is 1 for 5, 6, 7, 8 and 9 and 0 for 0 to 4. Rows 10 to 15 are don't-cares.
2. **K-map.** Rows AB, columns CD, both in Gray order (see the figure above). The row 01 has 1s at CD = 01, 11, 10 (digits 5, 7, 6), and row 10 has 1s at CD = 00 and 01 (digits 8, 9), with don't-cares elsewhere in that row and across row 11.
3. **Groups.** The 8 cells of rows 11 and 10 (all four don't-cares in row 11, two in row 10, and the two 1s) give **A**. The 2 × 2 block at CD = 01 and 11 in rows 01 and 11 gives **BD**. The 2 × 2 block at CD = 11 and 10 in rows 01 and 11 gives **BC**.
4. **Result.** f = A + BD + BC = A + B(C + D), which is 3 two-input gates (OR, AND, OR), depth 3. A script that implements Quine-McCluskey reproduces exactly these three prime implicants.
5. **Cost of ignoring don't-cares.** Without them, the best SOP is A′BD + A′BC + AB′C′ (three product terms of three literals: 9 literals against 5 for the other), and the circuit is larger.
6. **Verify.** For every one of the ten valid inputs the formula gives the right output: for example 0110 (6): B = 1, C = 1, so BC = 1, f = 1; 0100 (4): A = 0, B = 1, C = D = 0, so every term is 0, f = 0. For the inputs 10 to 15 the circuit outputs 1 (all of them have A = 1), which is fine only because they cannot occur.

**The method in general:** write the truth table, fill the K-map, group, write the terms, then check by simulating all 2<sup>n</sup> inputs. Exhaustive testing is the standard check for combinational blocks and works only while 2<sup>n</sup> is small: for a 32-bit adder with two 32-bit inputs, 2<sup>64</sup> ≈ 1.8 × 10<sup>19</sup> combinations is about 584 years at 10<sup>9</sup> tests per second. Large blocks are checked by formal methods and by structured random testing, which later chapters cover.

### 2. A glitch you can see

Take f = AB + A′C from the hazard section. With B = C = 1, the circuit's output is a constant 1, yet in a unit-delay model it dips to 0 for one unit when A falls. I ran a unit-delay simulation with and without the consensus gate BC. Without it the output goes 1, 0, 1 as described. With it the output stays at 1 throughout.

```figure
id: static-hazard-timing
kind: timing
what: A timing diagram for f = AB + A'C with B = C = 1, unit gate delays. Traces from top to bottom: A (falls at t = 0), A' (rises at t = 1), AB (falls at t = 1), A'C (rises at t = 2), f without the consensus term (1 until t = 2, dips to 0 for one unit until t = 3, then 1), and f with the consensus term BC added (a flat 1). The glitch is shaded and labelled "static-1 hazard".
teaches: Why a function that is constant 1 can still glitch, and how the redundant consensus term removes it.
```

## How to read logic diagrams

There are two sets of gate symbols, both defined in ANSI/IEEE Std 91-1984 and its supplement and the IEC 60617-12 standard. The **distinctive-shape** set is the traditional one: an AND gate has a flat back and a round front, an OR gate has a curved back and a pointed front, and a triangle is a buffer. The **rectangular** set (IEC) draws every gate as a box with a label inside: **&** for AND, **≥1** for OR, **=1** for XOR and **1** for a buffer. Data sheets often use the rectangular style, so learn both.

1. **Bubbles mean inversion.** A small circle on an input or output inverts the signal at that point. A NAND is an AND with a bubble on the output. By De Morgan, an AND with bubbles on both inputs is a NOR. A mixed-bubble diagram, in which bubbles appear on inputs, usually means "active-low".
2. **Active-low names.** A signal named with an overbar, a trailing "n" or "_b" (such as CS̄ or cs_n) is asserted when it is low. The decoder in the SN74HC138 datasheet has active-low outputs: the chosen output goes low.
3. **Trace left to right.** Inputs are on the left and outputs on the right by convention. Write the value or expression on each wire as you go.
4. **Junctions.** A dot marks a connection; two wires that cross without a dot are not connected.
5. **Buses.** A thick line or a line with a slash and a number is a group of wires: a slash labelled 8 is an 8-bit bus. A name like A[7:0] means bits 7 down to 0 of A. A single block drawn on a bus (for example a 2:1 mux with 8-bit inputs) represents eight copies of it.
6. **Blocks.** Larger parts (mux, decoder, adder) are drawn as labelled boxes, with their function in the label.

```figure
id: logic-diagram-reading
kind: diagram
what: A small gate-level diagram of the BCD >= 5 circuit (OR of C and D, AND with B, OR with A) drawn twice: once in distinctive shapes and once in IEC rectangular boxes (&, >=1), with every wire labelled by its expression, one active-low enable drawn with a bubble, and an 8-bit bus entering a 2:1 mux box with a slash and the number 8. Callouts mark a bubble, a junction dot, a crossing without a dot, and the bus label A[7:0].
teaches: How the same circuit looks in both symbol sets and how to trace values, bubbles, junctions and buses.
```

## Common mistakes

- **Reading "+" as arithmetic.** In Boolean algebra 1 + 1 = 1. A + A′ = 1, not 2.
- **Forgetting that De Morgan flips the operator.** (AB)′ is A′ + B′, not A′B′.
- **Grouping in non-powers of two.** A K-map group of 3 or 6 cells is not a valid group.
- **Forgetting that the K-map wraps.** The left and right edges, and the top and bottom, are adjacent. Missing a wrapped group gives a non-minimal result.
- **Using binary order on a K-map axis.** The order 00, 01, 10, 11 breaks adjacency. It must be 00, 01, 11, 10.
- **Treating don't-cares as free for inputs that can occur.** The circuit's output on those inputs is arbitrary, so you must be sure they never arrive.
- **Deleting a redundant term.** The consensus term BC looks redundant to a minimiser and to algebra, but it removes a hazard. Whether it matters depends on whether the output is sampled by a clock or reacts to edges.
- **Using a chain where a tree would do.** The gate count is the same and the delay grows linearly.
- **Trusting a diagram you only looked at.** Check combinational blocks by simulating every input combination when 2<sup>n</sup> is small enough.
- **Mixing up active-low and active-high.** An enable named en_n is asserted at 0 V.

## Check yourself

<details><summary>1. Simplify Y = AB + AB′C + A′C using the laws, and say which laws you used.</summary>

AB + AB′C = A(B + B′C) = A(B + C), by the distributive law B + B′C = (B + B′)(B + C) = B + C. So the first two terms give AB + AC. Then Y = AB + AC + A′C = AB + C(A + A′) = AB + C. Check at A = 0, B = 1, C = 0: the original gives 0 + 0 + 0 = 0, and AB + C gives 0. At A = 1, B = 0, C = 1: the original gives 0 + 1 + 0 = 1, and AB + C gives 1. ✓
</details>

<details><summary>2. Use De Morgan's law to rewrite Y = A + B′C as a NAND-NAND (two-level) circuit.</summary>

Double-complement the expression and apply De Morgan once: Y = ((A + B′C)′)′ = ((A′)(B′C)′)′ = NAND(A′, NAND(B′, C)). So you need an inverter for A, an inverter for B and two NAND2 gates: NAND(B′, C) first, then NAND with A′. Check A = 0, B = 0, C = 1: the inner NAND is NAND(1, 1) = 0, the outer is NAND(1, 0) = 1, matching Y = 0 + 1·1 = 1. ✓
</details>

<details><summary>3. Fill a 3-variable K-map for the function that is 1 for minterms m1, m3, m5, m6, m7 (index = 4A + 2B + C). Find the minimal SOP.</summary>

Rows A = 0, 1 and columns BC = 00, 01, 11, 10. A = 0: m0 = 0, m1 = 1, m3 = 1, m2 = 0. A = 1: m4 = 0, m5 = 1, m7 = 1, m6 = 1. Groups: the four cells with C = 1 (m1, m3, m5, m7) give **C**, and m6 with m7 gives **AB**. So f = C + AB. Check m6 = 110: AB = 1. ✓ m2 = 010: C = 0, AB = 0, f = 0. ✓
</details>

<details><summary>4. A 16:1 mux is built as a tree of 2:1 muxes. How many muxes and levels does it need? If each 2:1 mux has a delay of 0.2 ns from either its data or its select input, what is the delay from a data input to the output, from the first-level select S0, and from the last-level select S3?</summary>

2<sup>4</sup> − 1 = 15 two-input muxes in 4 levels (8 + 4 + 2 + 1). A signal from a data input or from S0 passes through all four levels: 4 × 0.2 = 0.8 ns. The last-level select S3 drives only the final mux, so its delay is 0.2 ns. Different inputs of the same block have different path delays, and the critical path is the longest one, 0.8 ns.
</details>

<details><summary>5. A 16-input parity check uses XOR2 gates. How many gates are needed, and what is the depth as a chain and as a tree? If an XOR2 has a delay of 100 ps, how much faster is the tree?</summary>

It needs 15 XOR2 gates either way. A chain has depth 15, giving 15 × 100 ps = 1.5 ns. A balanced tree has depth log<sub>2</sub> 16 = 4, giving 400 ps. The tree is 1.5 ns / 0.4 ns = 3.75 times faster for the same gate count.
</details>

<details><summary>6. In f = AB + A′C with B = 1 and C = 0, can a glitch occur when A changes? Explain.</summary>

No. With C = 0 the term A′C is 0 whatever A does, and with B = 1 the output is A. The output is supposed to change from 1 to 0 (or 0 to 1) once, and there is a single path that carries the change: AB. A static hazard requires the output to be constant while an input changes, and requires two terms handing over the output, which needs B = C = 1. With B = 1, C = 0, the output follows A and the change is an ordinary one-time transition.
</details>

## Go deeper

**Do it.**
- Write a 20-line Python or JavaScript script that prints the truth table of any expression and checks two expressions for equality over all inputs. It is the quickest way to learn the laws and to catch your own algebra errors.
- Reproduce the BCD ≥ 5 result with a tool: the free logic simulators Logisim Evolution and Digital can build the circuit and test it against the truth table. Then try the glitch with a delay model, for example by adding a delay to each gate in a simulator that supports it.
- Buy a 74HC138 or 74HC151 and wire a decoder or a mux on a breadboard, with switches for inputs and LEDs for outputs.

**Read.**
- *Digital Design: Principles and Practices* by John F. Wakerly, for K-maps, hazards and the standard building blocks.
- *Digital Design and Computer Architecture* by Sarah Harris and David Harris, which develops the same material toward a processor and uses a hardware description language alongside the diagrams.
- The SN74HC138 datasheet in the sources, which is a good place to practise reading a function table, active-low signals and a timing table together.

**Where this goes next.** The next chapter uses these blocks to build adders, shifters and multipliers, and develops binary, two's-complement and floating-point number formats. The chapter after that adds memory to logic.
