---
title: "Clocks and timing: setup, hold and the critical path"
summary: How the slowest path between two flip-flops sets a chip's clock speed, what setup and hold slack mean, why pipelining speeds a design up, and how signals cross safely between clocks.
level: intermediate
minutes: 30
format: lessons
prerequisites: [latches-flip-flops]
needs:
  - a flip-flop copies its input at a clock edge, with setup, hold and clock-to-Q times | latches-flip-flops
  - metastability, when a flip-flop samples an input that is changing | latches-flip-flops
  - every logic gate adds a small delay | cmos-logic-gates
  - period = 1 ÷ frequency | waves-and-frequency
  - counting in binary with a few bits | binary-arithmetic-number-formats
reviewed: 2026-11-29
sources:
  - SN74HC74 dual D-type positive-edge-triggered flip-flop datasheet, SCLS094F (Texas Instruments, 2021) | https://www.ti.com/lit/ds/symlink/sn74hc74.pdf
  - Metastability and Synchronizers, A Tutorial (R. Ginosar, IEEE Design & Test, 2011, author's pre-publication version) | https://webee.technion.ac.il/~ran/papers/MetastabilitySynchronizersTutorialIEEEDT2011.pdf
  - Simulation and Synthesis Techniques for Asynchronous FIFO Design (C. Cummings, SNUG San Jose 2002) | https://userpages.cs.umbc.edu/tinoosh/cmpe316/tutorials/FIFO.pdf
  - Asynchronous and Synchronous Reset Design Techniques, Part Deux (C. Cummings, D. Mills, S. Golson, SNUG Boston 2003) | https://docenti.ing.unipi.it/f.baronti/didattica/SE/2018/Ppt/CummingsSNUG2003Boston_Resets.pdf
  - Static timing analysis (slack, required and arrival time) | https://en.wikipedia.org/wiki/Static_timing_analysis
  - Clock skew (definition, positive and negative skew, harmful skew) | https://en.wikipedia.org/wiki/Clock_skew
  - Clock gating (purpose and power effect) | https://en.wikipedia.org/wiki/Clock_gating
  - Phase-locked loop (clock multiplication) | https://en.wikipedia.org/wiki/Phase-locked_loop
---

## Why this matters

A chip's clock speed is not picked freely. It falls out of the slowest path between two flip-flops. Every design choice, from adder width to pipeline depth, decides how much logic fits in one clock period. This chapter shows that sum.

## What you will be able to do

- Work out the fastest clock a path allows, and its slack.
- Tell a setup problem from a hold problem, and fix each.
- Speed a design up by pipelining, and pass signals safely between clocks.

## The clock edge is a deadline

At a clock edge the **launch** flip-flop sends data through the logic to the **capture** flip-flop, which needs it a **setup** time before the next edge. So the shortest period is clock-to-Q + logic + setup, and the highest frequency is 1 ÷ that.

```figure
id: register-path-budget
kind: interactive
what: A launch flip-flop FF1, a logic block and a capture flip-flop FF2 on one clock. Below, on a time axis from 0 to 2 ns, a bar of delays (clock-to-Q 0.35 ns, three gates of 0.20, 0.25 and 0.30 ns, setup 0.10 ns, margin 0.05 ns) and a clock whose next rising edge sits at the end of the bar. The learner drags the end of the logic; the period, the sum T = 0.35 + logic + 0.10 + 0.05 and f = 1 ÷ T update (1.25 ns and 800 MHz for the chapter's path, 0.50 ns and 2,000 MHz with no logic).
teaches: The shortest clock period is clock-to-Q plus logic plus setup (plus a margin), the highest frequency is one over it, and the flip-flops' share is paid even with no logic.
```

<details class="more"><summary>More detail: the full formula and the worked example</summary>

In a **synchronous** design all state lives in flip-flops on one clock, and the logic between them has no memory. Between edges, signals may glitch and ripple; only their values at the edges matter. So you never analyse the whole circuit at once. You check each **timing path**, from one flip-flop's output through logic to another flip-flop's input, for two things: the new data arrives before the next capture edge (setup), and the old data is not destroyed before the capture flip-flop has taken it (hold). If every path passes both, the design behaves as its cycle-by-cycle description says. This is why timing can be checked by adding up delays, without trying any input patterns.

Launch at edge 0. The data leaves after the clock-to-Q delay t<sub>cq</sub>, crosses the logic in t<sub>logic</sub>, and must be stable t<sub>su</sub> before the next edge at time T. Using the slowest delays:

**t<sub>cq,max</sub> + t<sub>logic,max</sub> + t<sub>su</sub> ≤ T + skew − t<sub>uncertainty</sub>**

Here **skew** is the arrival time of the clock at the capture flip-flop minus its arrival at the launch flip-flop (sources differ on the sign, so check which one a tool uses), and t<sub>uncertainty</sub> is a margin for jitter and other clock imperfections. With zero skew, T<sub>min</sub> = t<sub>cq</sub> + t<sub>logic</sub> + t<sub>su</sub> + margin and f<sub>max</sub> = 1/T<sub>min</sub>. The flip-flop terms t<sub>cq</sub> + t<sub>su</sub> are an **overhead** paid every cycle, whatever the logic does.

**Worked example** (invented but plausible round numbers): t<sub>cq</sub> = 0.35 ns, t<sub>su</sub> = 0.10 ns, an uncertainty margin of 0.05 ns, zero skew, and three gates of 0.20, 0.25 and 0.30 ns.

- Logic delay: 0.20 + 0.25 + 0.30 = 0.75 ns.
- T<sub>min</sub> = 0.35 + 0.75 + 0.10 + 0.05 = **1.25 ns**, so f<sub>max</sub> = 1 / 1.25 ns = **800 MHz**.

</details>

## Slack and the critical path

**Slack** is the time the data is required minus the time it arrives. Negative slack is a violation. The path with the least slack, the **critical path**, alone sets the clock.

```figure
id: critical-path-slack
kind: interactive
what: Four paths, A to B (0.75 ns of logic), C to D (0.40), E to F (1.00) and G to H (0.90), drawn as bars of clock-to-Q plus logic against one clock on a 0 to 2 ns axis, each with a margin and setup block ending at the clock edge and a slack bracket between arrival and required time. At T = 1.6 ns the slacks are +0.35, +0.70, +0.10 and +0.20 ns, and E to F is marked critical. The learner drags the clock edge (slack turns red below 1.50 ns for E to F) and the end of any path's logic; the highest clock, 667 MHz, only moves when the critical path changes.
teaches: Slack is required time minus arrival time, negative slack is a violation, and only the critical path sets the highest clock frequency.
```

<details class="more"><summary>More detail: the four paths</summary>

All four paths share the same flip-flops, so the same overhead (0.35 + 0.10 + 0.05 = 0.50 ns), checked at T = 1.6 ns (625 MHz). Here slack = T − (t<sub>cq</sub> + t<sub>logic</sub> + t<sub>su</sub> + margin).

| Path | Logic delay | Total | Slack at T = 1.6 ns |
|---|---|---|---|
| A to B, 3 gates | 0.75 ns | 1.25 ns | +0.35 ns |
| C to D, 2 gates | 0.40 ns | 0.90 ns | +0.70 ns |
| E to F, 5 gates | 1.00 ns | 1.50 ns | **+0.10 ns** |
| G to H, 4 gates | 0.90 ns | 1.40 ns | +0.20 ns |

E to F is the critical path. Its total of 1.50 ns means the design reaches 1/1.50 ns = 667 MHz and no further, however fast A to B is made. To go faster you must shorten E to F: restructure the logic, use faster (and larger) gates, or split it with a register (pipelining, below). **Static timing analysis** (STA) tools do this sum for every path in a design; in their language, slack is the **required time** minus the **arrival time** at a point.

</details>

## Hold: too early is also a failure

**Hold** is the opposite check: at one edge, new data must not reach the capture flip-flop before it has finished taking the old value. The period is not part of this race, so slowing the clock never fixes it. Extra delay on the short path does.

```figure
id: hold-race
kind: interactive
what: A whole-cycle clock strip (0 to 2 ns) with a draggable period, and a zoomed view of the first 0.7 ns after one edge. In the zoom, FF1's clock edge at 0, FF2's clock edge delayed by the skew (draggable, 0.10 ns at first), FF2's data input changing from the old to the new value when the short path's delay (clock-to-Q 0.25 ns plus 0.05 ns of logic, draggable as a hold buffer) runs out, and a shaded hold window of 0.04 ns after FF2's edge. A bracket shows hold slack: +0.16 ns at 0.10 ns of skew, −0.14 ns at 0.40 ns. Dragging the period never changes it.
teaches: Hold is a race at a single clock edge, made worse by a late capture clock; the clock period does not appear in it, and adding delay to the short path fixes it.
```

<details class="more"><summary>More detail: the hold sum</summary>

The capture flip-flop needs its input stable for t<sub>h</sub> after its own clock edge, and that edge may arrive later than the launch edge by the skew. Using the **minimum** delays:

**t<sub>cq,min</sub> + t<sub>logic,min</sub> ≥ t<sub>h</sub> + skew**

The clock period T is absent: a hold violation happens at one edge, not across a cycle. A chip with a hold violation can fail at any clock speed, and lowering the frequency after manufacture cannot rescue it.

Example (round numbers): t<sub>cq,min</sub> = 0.25 ns, minimum logic delay 0.05 ns (nearly a direct wire, as in a shift register), t<sub>h</sub> = 0.04 ns.

- Skew 0.10 ns: slack = (0.25 + 0.05) − (0.04 + 0.10) = +0.16 ns. Met.
- Skew 0.40 ns: slack = 0.30 − (0.04 + 0.40) = **−0.14 ns**. Violated.

The fix is at least 0.14 ns of extra delay on the short path (delay cells called **hold buffers**), or less skew. Tools insert hold buffers routinely after the clock network is built. They cost area and power, and the added delay can turn into a setup problem on the same path.

</details>

## Skew helps setup and hurts hold

**Skew** means the capture flip-flop's clock arrives later (or earlier) than the launch flip-flop's. A late capture clock gives the long path more time and the short path less.

```figure
id: timing-path-explorer
kind: interactive
what: A launch flip-flop, five gates (u1 to u5, 0.18, 0.22, 0.25, 0.16 and 0.19 ns, the E to F path) and a capture flip-flop above a time axis with the launch clock and the capture clock. Orange bars can be dragged: the end of each delay, the clock period (1.6 ns at first), the capture clock's late arrival (skew), the setup and uncertainty blocks, and a short path's delay for the hold check. Readouts show setup slack (+0.10 ns at first), hold slack and the fastest clock; a toggle adds a pipeline register at the best split point.
teaches: How each delay, the period and the skew move setup and hold slack, and that the same skew that adds setup slack removes hold slack.
```

<details class="more"><summary>More detail: jitter, clock trees, PLLs and timing reports</summary>

**Three clock imperfections.** **Skew** is a difference in *place*: the same edge reaches different flip-flops at different times, because of wire lengths, buffers and loads. It is nearly constant cycle to cycle, and designers sometimes add it on purpose ("useful skew") to lend time to a critical path. **Jitter** is a difference in *time*: edges of the same clock at the same flip-flop do not come at exactly equal intervals, because of noise in the oscillator, the PLL and the supply. The design must work with the shortest period, and the uncertainty margin covers it. **Duty cycle** is the share of the period the clock is high. A flip-flop has a **minimum pulse width**: the SN74HC74 datasheet requires the clock high and low for at least 16 ns each at V<sub>CC</sub> = 4.5 V, a minimum period of 32 ns (31.25 MHz), consistent with its quoted 31 MHz clock frequency. A lopsided duty cycle can violate pulse width at a frequency that passes at 50 %.

**Clock trees and gating.** One clock source drives thousands to millions of flip-flops through a **clock tree**, a balanced hierarchy of buffers that keeps skew low; building it is **clock tree synthesis**, a physical-design step. The tree switches every cycle at the highest frequency in the chip, so it is a major user of dynamic power (P = α·C·V²·f, with α = 1 for a clock). **Clock gating** stops the clock to an idle block to save that power. ANDing the clock with an enable is dangerous: if the enable changes while the clock is high, the output gets a cut-short or extra pulse that can corrupt state. An **integrated clock-gating cell** puts a latch, transparent while the clock is low, on the enable before the AND, so the enable can only change while the clock is low.

**PLLs.** Crystals oscillate at kilohertz to tens of megahertz. A **phase-locked loop (PLL)** multiplies this: an oscillator, a divider by N in its feedback path and a phase detector that compares the divided output with the reference. Locked, the output is N times the reference: 100 MHz and N = 20 gives 2,000 MHz, a 0.5 ns period. Its noise adds jitter to every clock derived from it. Clocks from one PLL with integer ratios keep a known relationship, so timing tools can analyse crossings between them; unrelated clocks cannot be analysed.

**Reading a timing report.** An invented, generic-style report (not from a specific tool) for the E to F path at 1.6 ns, zero clock-network delay and no skew:

```text
Startpoint: reg_e (rising edge-triggered flip-flop clocked by clk)
Endpoint:   reg_f (rising edge-triggered flip-flop clocked by clk)
Path type:  max (setup)

  Point                          Incr     Path
  clock clk (rise edge)          0.00     0.00
  clock network delay            0.00     0.00
  reg_e/CK -> reg_e/Q            0.35     0.35
  u1 (NAND2)                     0.18     0.53
  u2 (NOR2)                      0.22     0.75
  u3 (AOI21)                     0.25     1.00
  u4 (NAND2)                     0.16     1.16
  u5 (INV)                       0.19     1.35
  data arrival time                       1.35

  clock clk (rise edge)          1.60     1.60
  clock uncertainty             -0.05     1.55
  library setup time reg_f      -0.10     1.45
  data required time                      1.45

  slack (MET)                             0.10
```

1. **Startpoint and endpoint**: the launch and capture flip-flops, their clock, and the check (max for setup, min for hold).
2. **Arrival**: start at the launch edge, add clock network delay, clock-to-Q and each gate in turn: 0.35 + 0.18 + 0.22 + 0.25 + 0.16 + 0.19 = 1.35 ns.
3. **Required**: start at the capture edge (1.60 ns), add its clock network delay, subtract uncertainty and setup: 1.60 − 0.05 − 0.10 = 1.45 ns.
4. **Slack** = required − arrival = 1.45 − 1.35 = **+0.10 ns**. A negative slack is labelled VIOLATED.
5. **Biggest increments** show where to optimise, here the AOI21 at 0.25 ns; large delays often mean large loads.

A hold report runs the same way with minimum delays: required time = capture edge + hold time (and skew), and slack = arrival − required.

</details>

## Pipelining splits a long path

**Pipelining** puts a register (a row of flip-flops) in the middle of a long path, so each part gets a whole clock period and the clock can run faster. But every stage pays the flip-flop share again, and one result takes longer to come out (more **latency**).

```figure
id: pipeline-split
kind: interactive
what: A 4.0 ns bar of logic between two flip-flops. The learner clicks the bar to drop an orange pipeline register, drags registers along it, or uses Add a register, Split evenly and Remove one (up to 8 stages). Each stage shows its logic delay, the longest one outlined in red. Below, on a 0 to 16 ns scale, the clock period (longest stage + 0.5 ns overhead) and the latency (stages × period): 4.50 ns and 222 MHz with no register, 2.50 ns and 400 MHz with one in the middle (latency 5.00 ns), 1.00 ns and 1,000 MHz with eight even stages (latency 8.00 ns).
teaches: A register in a long path shortens the critical path and raises the clock; the longest stage sets the period, and each stage adds overhead and latency.
```

<details class="more"><summary>More detail: the pipelining table</summary>

With total logic delay D split perfectly into k equal stages, and a per-stage overhead t<sub>ov</sub> = t<sub>cq</sub> + t<sub>su</sub> + margin:

**T<sub>k</sub> = D/k + t<sub>ov</sub>**

For D = 4.0 ns and t<sub>ov</sub> = 0.5 ns (computed by script):

| Stages k | T (ns) | f (MHz) | Speed-up vs k = 1 | Latency (ns) |
|---|---|---|---|---|
| 1 | 4.50 | 222 | 1.00 | 4.50 |
| 2 | 2.50 | 400 | 1.80 | 5.00 |
| 4 | 1.50 | 667 | 3.00 | 6.00 |
| 8 | 1.00 | 1000 | 4.50 | 8.00 |
| 16 | 0.75 | 1333 | 6.00 | 12.00 |

Throughput (one result per cycle) rises, but less than in proportion, because t<sub>ov</sub> never shrinks; the limit is 1/t<sub>ov</sub> = 2,000 MHz however many stages you add. Latency grows, because each stage adds its overhead, and the flip-flop count and clock power grow with k. Real stages are never perfectly balanced, so the longest one sets T. The chapter "Pipelining and hazards" deals with the new problem pipelining creates: later operations that depend on earlier ones still in flight.

</details>

## A signal from another clock needs a synchroniser

The flip-flops on one clock form a **clock domain**, and big chips have several. A signal from another domain can change right at an edge and leave a flip-flop **metastable**, stuck between 0 and 1. A **synchroniser**, two flip-flops in a row, gives it a period to settle.

```figure
id: cdc-synchroniser-waves
kind: interactive
what: An input from another clock passes through FF1 and FF2, both on this chip's 1 ns clock. Waveforms for the clock (edges 0 to 4), the input, FF1's output and FF2's output, with red windows around each clock edge. The learner drags the input's rising edge. Away from a window, FF1 rises after the next edge and FF2 one edge later. Inside a window, FF1 shows a wavy metastable stretch and settles to 0 or 1 (a switch picks which); FF2's output is always a clean step, on the first, second or third edge after the input.
teaches: A two-flip-flop synchroniser turns a possibly metastable input into a clean signal, at the cost of an uncertain delay of one cycle.
```

<details class="more"><summary>More detail: how safe, short pulses and resets</summary>

Two clocks not derived from each other have no fixed phase relationship, so a crossing (**clock-domain crossing, CDC**) will sometimes violate setup or hold. Static timing analysis cannot prove a crossing safe, so crossings are built from known structures and checked with dedicated CDC tools.

**How safe.** The first flip-flop has a full period to resolve before the second samples it, which pushes failures down by the factor e<sup>S/τ</sup> from the previous chapter. Ginosar's tutorial describes the outcome: a clean output that rises one or two cycles after the input did. For the previous chapter's example (τ = 10 ps, T<sub>W</sub> = 20 ps, 1 GHz clock, data at 100 MHz) and a resolution time reduced by an assumed 0.10 ns of clock-to-Q and 0.05 ns of setup, S = 1 − 0.10 − 0.05 = 0.85 ns, an MTBF of about 1.3 × 10<sup>23</sup> years. MTBF falls roughly in proportion to the number of synchronisers, so 1,000 of them give about 1.3 × 10<sup>20</sup> years. The tutorial warns that low voltage and extreme temperatures can raise τ by orders of magnitude, so check the worst operating corner.

**Short pulses.** A pulse shorter than the receiving clock period can be missed completely. Hold it for more than one receiving cycle, or use a **handshake**: the sender holds data stable and raises a request; the receiver synchronises the request, takes the data and raises an acknowledge, which the sender synchronises back before changing the data. Safe, but a few cycles per transfer.

**Resets.** Registers need a known state at power-up, so a reset reaches them all through a buffered tree. Releasing an asynchronous reset is the risky part: the SN74HC74 datasheet lists a "PRE or CLR inactive" setup time (5 ns at V<sub>CC</sub> = 4.5 V and 25 °C), and Cummings, Mills and Golson call this **recovery** time. Released at a random moment, different flip-flops can leave reset in different cycles. The **reset synchroniser** asserts reset at once but releases it through two flip-flops with D tied high, so the internal reset ends two clock edges later, in step with the clock.

</details>

## Counters cross in Gray code

Never pass a number between clocks bit by bit: its bits can be caught in different cycles. In **Gray code** only one bit changes per count, so a value caught mid-change is the old one or the new one. A **FIFO** (first in, first out buffer) passes its counters this way.

```figure
id: async-fifo-gray
kind: interactive
what: An 8-word asynchronous FIFO. Left, the write clock domain with a Write block, the write pointer in binary and Gray, and the full flag; right, the read clock domain with a Read block, the read pointer and the empty flag; a dual-port memory across the top. Each Gray pointer crosses the dashed clock-domain boundary through two synchroniser flip-flops. The learner clicks Write and Read (one clock edge each). Below, the values a receiver could capture while the pointer steps, for example 3 to 4: 8 possible values in binary, only the old or the new one in Gray.
teaches: Only the Gray-coded pointers cross the clock-domain boundary, through synchronisers; a Gray pointer sampled mid-change is always a value that was really sent.
```

<details class="more"><summary>More detail: how the FIFO decides full and empty</summary>

Ginosar's tutorial explains why bus bits must not be synchronised separately: even if all bits change together, metastability can make some of them arrive a cycle later than others. It also warns against two parallel synchronisers on the same signal, which can resolve differently.

The 3-bit Gray sequence (computed by script) is 000, 001, 011, 010, 110, 111, 101, 100, and back to 000 with one bit changing. The binary step from 3 to 4, 011 to 100, changes all three bits, so a sample can read any of the 2<sup>3</sup> = 8 patterns. In Gray, 3 to 4 is 010 to 110, a single bit.

Following Cummings's paper, a FIFO of 2<sup>(n−1)</sup> words uses n-bit pointers, one extra bit to tell full from empty:

- The write pointer lives in the write domain and the read pointer in the read domain. Each is kept in Gray code and passed through a two-flip-flop synchroniser to the other side.
- **Empty** (read side): the read pointer equals the synchronised write pointer.
- **Full** (write side): with Gray pointers, the top two bits differ and all the others are equal. This rule was checked exhaustively for an 8-deep FIFO with 4-bit pointers.
- The synchronised pointers are a couple of cycles old, so flags are **pessimistic**: full and empty appear on time but clear a little late. The FIFO never overflows or underflows; it only holds a side back slightly longer. In steady state it moves one word per cycle.
- In this basic form the depth must be a power of two.

</details>

## Common mistakes

- **Forgetting the flip-flops' share.** The period is clock-to-Q + logic + setup, not the logic alone.
- **Slowing the clock to fix hold.** Hold does not depend on the period. Add delay to the short path.
- **Speeding up a path that is not critical.** The highest frequency stays the same.
- **Expecting pipelining to be free.** Each register adds latency and flip-flops.
- **Passing a counter between clocks bit by bit.** Use Gray code through a synchroniser.
- **Trusting a passed test.** Clock-crossing failures are rare and random, so tests seldom catch them.

## Check yourself

<details><summary>1. A path has a clock-to-Q of 0.30 ns, four gates of 0.15 ns each, a setup time of 0.08 ns and a 0.04 ns margin. What are the shortest period and the highest frequency? What is the slack at 1 GHz?</summary>

Logic = 4 × 0.15 = 0.60 ns. Shortest period = 0.30 + 0.60 + 0.08 + 0.04 = 1.02 ns, so the highest frequency is 1 / 1.02 ns = 980 MHz. At 1 GHz (a 1.00 ns period) the slack is 1.00 − 1.02 = −0.02 ns: the path fails by 20 ps. Removing 20 ps of delay, about 13 % of one gate, would fix it.
</details>

<details><summary>2. A shift-register path has a clock-to-Q of 0.20 ns, no logic, a hold time of 0.05 ns, and the capture clock arrives 0.30 ns after the launch clock. Is hold met? What is the smallest delay to add? Does lowering the frequency help?</summary>

The new data arrives at 0.20 ns, but the capture flip-flop needs the old value until 0.30 + 0.05 = 0.35 ns. Hold slack = 0.20 − 0.35 = −0.15 ns, a violation. Add at least 0.15 ns of delay to the path (or cut the skew by 0.15 ns). Lowering the frequency does not help: the clock period is not part of the hold check.
</details>

<details><summary>3. Why does a synchroniser use two flip-flops, and what does it cost?</summary>

The first flip-flop may go metastable when the input changes near a clock edge. The second one only looks a whole clock period later, by which time the first has almost always settled, so the rest of the chip sees a clean 0 or 1. The cost is delay: the signal arrives one or two cycles late, and which one is not predictable.
</details>

<details><summary>4. A 3-bit binary counter in one clock domain goes from 3 to 4 (011 to 100) just as a reader in another clock domain samples it. Which values could the reader see? Why can a Gray-coded counter not cause the same problem?</summary>

All three bits change, and each may be caught old or new: 011, 010, 001, 000, 111, 110, 101 or 100, all 8 patterns, of which only 3 and 4 were really sent. The Gray codes for 3 and 4 are 010 and 110, which differ in one bit, so the reader sees 010 or 110: 3 or 4, both valid.
</details>

<details><summary>5. A 4.0 ns logic path with 0.5 ns of flip-flop overhead per stage is cut into 3 equal stages. What are the clock frequency and the latency? How many equal stages reach at least 1.2 GHz?</summary>

Each stage has 4.0 / 3 = 1.333 ns of logic, so the period is 1.333 + 0.5 = 1.833 ns, 545 MHz, and the latency is 3 × 1.833 = 5.5 ns. For 1.2 GHz the period must be at most 0.8333 ns, so each stage may hold 0.3333 ns of logic: 4.0 / 0.3333 = 12 stages. The latency is then 12 × 0.8333 = 10 ns, more than twice the unpipelined 4.5 ns.
</details>

<details><summary>Challenge (uses More detail): 6. In question 1, the capture clock arrives 0.10 ns after the launch clock. What are the new shortest period and highest frequency? What happens to the hold slack of a short path between the same flip-flops?</summary>

The skew adds to the time available: 0.30 + 0.60 + 0.08 + 0.04 ≤ T + 0.10, so T ≥ 0.92 ns, about 1.087 GHz. Setup improves by exactly the skew. The same skew is subtracted from hold slack: a short path with +0.05 ns of hold slack at zero skew drops to −0.05 ns. The skew has traded hold margin for setup margin.
</details>

<details><summary>Challenge (uses More detail): 7. An 8-deep asynchronous FIFO uses 4-bit Gray pointers. Why does the pointer have one more bit than the 3 address bits, and how are full and empty told apart?</summary>

With only 3 bits, equal pointers could mean empty or full. The extra bit records how many times each pointer has wrapped: pointers equal in all 4 bits mean empty, while pointers that differ in the top two Gray bits and agree on the rest mean the writer is exactly 8 words ahead, full. The write side compares against a slightly stale read pointer, so full can clear a couple of cycles late; that only delays the sender and never overwrites unread data.
</details>

## Go deeper

- Build the synchroniser from two 74HC74 flip-flops, feed it a button, and watch on an oscilloscope that its output rises one or two clock edges later.
- Later, in the FPGA chapter, find the critical path in a real timing report (Yosys with nextpnr) and watch it move as you change the logic.
- Read Ginosar's tutorial and Cummings's FIFO and reset papers (in the sources), and the timing chapter of *Digital Design and Computer Architecture* by Harris and Harris.

**Next:** counters and state machines, whose speed the same sum limits.
