---
title: "Clocks and timing: setup, hold and the critical path"
summary: How the clock makes digital design tractable, the setup and hold inequalities that set a chip's maximum frequency, skew and jitter, clock-domain crossing, resets, and how to read a timing report.
level: intermediate
minutes: 55
prerequisites: [latches-flip-flops]
reviewed: 2026-11-27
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

A chip's clock frequency is not a number you choose. It falls out of the slowest register-to-register path in the design, plus a margin for the clock's own imperfections. Every architectural decision in an accelerator, such as how deep to pipeline a multiply-accumulate unit, how wide to make an adder, or how many cycles to give a memory read, is a decision about how much logic fits in one clock period. If you can read a timing path, you can see why a design stops at 800 MHz and what would have to change to reach a higher number.

The clock is also where much of a chip's power and its hardest bugs live. A clock network touches every flip-flop, so it switches more often than any signal in the design, and designers turn it off (clock gating) wherever they can. Large chips contain several clocks (a core clock, a memory-interface clock, a link clock), and data that crosses between them can fail in rare and intermittent ways that no simulation shows. The techniques at the end of this chapter, synchronisers and asynchronous FIFOs, are in every SoC and every accelerator that talks to memory or to other chips.

This chapter builds directly on clock-to-Q, setup, hold and metastability from "Latches, flip-flops and registers". The full treatment of timing on real chips, "Timing closure, power integrity and signoff", assumes you can do the arithmetic here by hand.

## What you will be able to do

- Explain why synchronous design reduces a whole circuit to a set of register-to-register paths.
- Write and apply the setup and hold inequalities, including clock skew, and compute maximum frequency, slack and the critical path.
- Say how a hold violation differs from a setup violation, and why only one of them can be fixed by slowing the clock.
- Distinguish skew, jitter and duty cycle, and say what each costs.
- Explain clock trees, clock gating and why a naively gated clock can glitch.
- Choose a safe way to cross clock domains: two-flop synchroniser, handshake or asynchronous FIFO with Gray-code pointers.
- Explain how resets are distributed and why reset release must be synchronised.
- Estimate the benefit and cost of pipelining a path.
- Read a static timing report.

## Core ideas

### Why synchronous design works

In a **synchronous** design, all state lives in flip-flops driven by one clock, and the logic between flip-flops is purely combinational (the previous chapters). The clock period T is the time between rising edges, and the clock frequency is f = 1/T. The **duty cycle** is the fraction of the period for which the clock is high; 50 % is the usual target.

The idea is an abstraction. Between edges, signals are allowed to do whatever they like: glitch, ripple, settle. Only the values at the edges matter. So you do not analyse the whole circuit's continuous-time behaviour. You analyse each **timing path**, a route from the output of one flip-flop (the **launch** flip-flop) through combinational logic to the input of another (the **capture** flip-flop), and check two things: the new data arrives before the next capture edge (setup), and the old data is not destroyed before the capture flip-flop has taken it (hold). If every path passes both checks, the design behaves as its cycle-by-cycle model says, and the model is what simulation and RTL describe. This is why timing analysis can be done statically, by adding up delays, without simulating any input patterns.

### The setup constraint and maximum frequency

Launch at edge 0. The data leaves the launch flip-flop after its clock-to-Q delay t<sub>cq</sub>, travels through the logic with delay t<sub>logic</sub>, and must be stable at the capture flip-flop t<sub>su</sub> before the next edge at time T. For the slowest case (use the maximum delays):

**t<sub>cq,max</sub> + t<sub>logic,max</sub> + t<sub>su</sub> ≤ T**

Rearranged, T ≥ t<sub>cq</sub> + t<sub>logic</sub> + t<sub>su</sub>, and the maximum frequency is f<sub>max</sub> = 1/T<sub>min</sub>. The two flip-flop terms, t<sub>cq</sub> + t<sub>su</sub>, are a fixed **overhead** paid every cycle, whatever the logic does. The **slack** of a path is how much room is left:

slack = T − (t<sub>cq</sub> + t<sub>logic</sub> + t<sub>su</sub> + margins)

Positive slack means the path meets timing; negative means it fails. The **critical path** is the path with the smallest slack. It sets the maximum frequency, and making any other path faster does not change it. Static timing analysis tools (STA) compute this for every path of the design. In the language of that field, slack is the difference between the **required time** and the **arrival time** at a node.

**Clock skew** and **uncertainty** modify the formula. Define skew as the arrival time of the clock at the capture flip-flop minus its arrival time at the launch flip-flop (sources differ on the sign convention, so always check which one a tool or text uses). With this definition, a capture clock that arrives later gives the data more time:

**t<sub>cq,max</sub> + t<sub>logic,max</sub> + t<sub>su</sub> ≤ T + skew − t<sub>uncertainty</sub>**

where t<sub>uncertainty</sub> is a margin for jitter and other clock imperfections.

**A worked computation.** Suppose (invented but plausible round numbers) t<sub>cq</sub> = 0.35 ns, t<sub>su</sub> = 0.10 ns, an uncertainty margin of 0.05 ns, zero skew, and a path through three gates of 0.20, 0.25 and 0.30 ns.

- Logic delay: 0.20 + 0.25 + 0.30 = 0.75 ns.
- T<sub>min</sub> = 0.35 + 0.75 + 0.10 + 0.05 = **1.25 ns**, so f<sub>max</sub> = 1 / 1.25 ns = **800 MHz**.

Now consider four paths in one design, with the same overhead (0.35 + 0.10 + 0.05 = 0.50 ns) and a clock period of T = 1.6 ns (625 MHz):

| Path | Logic delay | Total | Slack at T = 1.6 ns |
|---|---|---|---|
| A to B, 3 gates | 0.75 ns | 1.25 ns | +0.35 ns |
| C to D, 2 gates | 0.40 ns | 0.90 ns | +0.70 ns |
| E to F, 5 gates | 1.00 ns | 1.50 ns | **+0.10 ns** |
| G to H, 4 gates | 0.90 ns | 1.40 ns | +0.20 ns |

E to F is the critical path. Its total of 1.50 ns means the design reaches 1/1.50 ns = 667 MHz and no further, however fast A to B is made. To go faster, you must shorten E to F: restructure the logic, use faster (and larger) gates, or split it with a register (pipelining, below).

```figure
id: setup-path-timing
kind: timing
what: A timing diagram of a launch flip-flop FF1, combinational logic and a capture flip-flop FF2, for T = 1.6 ns and the E to F path (overhead tcq 0.35, logic 1.00, setup 0.10, uncertainty 0.05). Traces: CLK with rising edges at 0 and 1.6 ns; FF1 Q (changes at 0.35 ns after the launch edge); the logic output at FF2 D (settles at 1.35 ns); a hatched uncertainty band from 1.45 to 1.50 ns and a shaded setup window from 1.50 to 1.60 ns before the capture edge; and a bracket from 1.35 ns to 1.45 ns marked 'slack +0.10 ns'. Below, a path diagram FF1 -> five gates -> FF2 with each delay labelled.
teaches: How tcq, logic delay and setup add up against the clock period, and how slack is measured on a timing diagram.
```

### The hold constraint

Hold is the opposite worry: the **new** data launched at an edge must not arrive at the capture flip-flop so early that it overwrites the **old** data the capture flip-flop is still trying to capture at that same edge. The capture flip-flop needs its input stable for t<sub>h</sub> after its clock edge, and its clock edge may arrive later than the launch edge by the skew. Using the *minimum* delays:

**t<sub>cq,min</sub> + t<sub>logic,min</sub> ≥ t<sub>h</sub> + skew**

Notice what is absent: the clock period T. A hold violation happens at one edge, not across a whole cycle, so **slowing the clock does not fix it**. A hold violation is a design bug present at every frequency. A chip with a hold violation is not just slow; it can fail at any clock speed, and the failure cannot be fixed after manufacturing by lowering the frequency.

Example, using round numbers: t<sub>cq,min</sub> = 0.25 ns, minimum logic delay 0.05 ns (the path is nearly a direct wire, as in a shift register), t<sub>h</sub> = 0.04 ns.

- With skew of 0.10 ns: slack = (0.25 + 0.05) − (0.04 + 0.10) = +0.16 ns. Met.
- With skew of 0.40 ns: slack = 0.30 − (0.04 + 0.40) = **−0.14 ns**. Violated.

The fix is to add at least 0.14 ns of delay to the short path (insert delay cells, called hold buffers), or reduce the skew. Hold fixing is a routine step of physical design: tools insert buffers on short paths after the clock tree is built. The cost of hold buffers is area and power, and extra delay on a path that may then become a setup problem. It follows that **skew helps one check and hurts the other**: a later capture clock adds setup slack and removes hold slack; an earlier capture clock does the reverse.

```figure
id: hold-path-timing
kind: timing
what: A timing diagram for a short path FF1 -> wire -> FF2 with the capture clock delayed 0.40 ns relative to the launch clock. Traces: CLK1 (launch) rising at 0; CLK2 (capture) rising at 0.40 ns; FF1 Q changing at 0.25 ns (tcq,min); FF2 D showing the new value arriving at 0.30 ns, with a shaded hold window from the capture edge at 0.40 ns to 0.44 ns (th = 0.04 ns) after which D may change. The new data must not arrive before 0.44 ns, and it arrives 0.14 ns too early, marked 'hold violation: -0.14 ns'. A second copy below shows the fixed version with a 0.15 ns delay cell added, and the data arriving at 0.45 ns, just after the window.
teaches: Why hold depends on skew and not on the clock period, and how a delay cell fixes it.
```

### Skew, jitter and duty cycle

Three imperfections of a real clock are often confused.

- **Skew** is a *spatial* difference: the same clock edge arrives at different flip-flops at different times, because of different wire lengths, buffer delays and loads. It is nearly constant from cycle to cycle. Skew is analysed per pair of connected flip-flops, as above. Sometimes designers add skew deliberately ("useful skew") to borrow time for a critical path.
- **Jitter** is a *temporal* variation: the edges of the same clock at the same flip-flop do not arrive at exactly equal intervals, because of noise in the oscillator, the PLL and the supply. Cycle-to-cycle jitter shortens some periods; the design must work with the shortest. Jitter is covered by the uncertainty margin in the setup formula.
- **Duty cycle** is the ratio of high time to period. If it departs from 50 %, the high or low phase gets shorter. A flip-flop has a **minimum pulse width**: the SN74HC74 datasheet requires the clock high and low for at least 16 ns each at V<sub>CC</sub> = 4.5 V, which gives a minimum period of 32 ns, 31.25 MHz, consistent with the 31 MHz it quotes for its clock frequency. A skewed duty cycle can violate pulse width at a frequency that would pass at 50 %. Latch-based circuits and double-data-rate interfaces, which use both edges, are especially sensitive to duty cycle.

```figure
id: skew-jitter-duty
kind: diagram
what: Three small stacked panels. Skew: two flip-flops FF1 and FF2 with a clock wire to each of different length, and two clock waveforms showing the same rising edge at 0 ns and 0.4 ns, labelled 'skew = +0.4 ns (capture later)'. Jitter: one clock waveform drawn five times overlaid, edges slightly spread, labelled 'edge position varies cycle to cycle'. Duty cycle: three clock waveforms at 30 %, 50 % and 70 % high, with the minimum pulse width marked as a bracket.
teaches: The difference between a spatial offset (skew), a random timing error (jitter) and a shape error (duty cycle).
```

### Clock distribution, trees and gating

A single clock source drives thousands to millions of flip-flops. One wire cannot drive them all with equal delay, so the design uses a **clock tree**: a hierarchy of buffers that fans the clock out to all flip-flops, with the branches built and balanced so that arrival times are nearly equal (low skew). Building and balancing it is the job of **clock tree synthesis** in physical design, a later chapter. The tree is a large capacitance switching twice per cycle at the highest frequency in the chip, which makes it a major consumer of dynamic power (P = α·C·V²·f with α = 1 for a clock), so designers reduce it.

**Clock gating** stops the clock to a block that has nothing to do, so its flip-flops do not switch, saving the dynamic power of the clocked inputs and the downstream tree, at the cost of extra logic. It differs from the enable multiplexer shown in the last chapter, which keeps clocking the flip-flop and feeds its own value back.

The obvious implementation, AND the clock with an enable, is dangerous. If the enable changes while the clock is high, the AND output changes in the middle of a high pulse: a truncated or spurious clock pulse that can corrupt state. The standard fix is an **integrated clock-gating cell**, which puts a latch (transparent when the clock is low) on the enable before the AND, so the enable can only change while the clock is low and is held during the high phase. This is the same hazard idea as in the combinational logic chapter, now applied to a signal for which any glitch is fatal.

### Multiple clock domains and crossing between them

A **clock domain** is the set of flip-flops driven by one clock. A real chip has several: the processor core, a memory controller, a PCIe or Ethernet link, a slow peripheral bus. Two clocks that are not derived from each other have no fixed phase relationship, so a signal sent from domain A to domain B can change at any moment relative to B's clock. By the previous chapter, that means setup and hold violations will sometimes occur, and the receiving flip-flop will sometimes be metastable. This is a **clock-domain crossing (CDC)**. Static timing analysis cannot prove a crossing safe, because there is no fixed edge relationship to analyse, so crossings must be designed with known structures, and checked with dedicated CDC tools.

**Single-bit level signals: the two-flip-flop synchroniser.** Pass the signal through two flip-flops in the receiving domain. The first may go metastable; it has a full clock period to resolve before the second samples it, which pushes the failure rate down by the factor e<sup>S/τ</sup> of the last chapter. Ginosar's tutorial describes the outcome: the second flip-flop's output is a clean signal that rises either one or two cycles after the input did, trading unpredictable analogue behaviour for an uncertain delay of one cycle. For the parameters of the last chapter's example (τ = 10 ps, T<sub>W</sub> = 20 ps, 1 GHz clock, data at 100 MHz) and a resolution time reduced by an assumed 0.10 ns of clock-to-Q and 0.05 ns of setup, S = 1 − 0.10 − 0.05 = 0.85 ns, giving an MTBF of about 1.3 × 10<sup>23</sup> years. Because the MTBF decreases roughly linearly with the number of synchronisers, a chip with 1,000 of them has about 1.3 × 10<sup>20</sup> years per failure, which is still fine for these parameters, but the tutorial notes that low voltage and extreme temperatures can raise τ by orders of magnitude, so the margin must be checked for the worst operating corner.

The synchroniser works only for a signal that stays stable for long enough: a pulse in a fast domain that is shorter than the receiving clock period can be missed completely. Crossing from fast to slow needs the signal held for more than one receiving cycle, or a handshake.

**Never synchronise a multi-bit value bit by bit.** Ginosar's tutorial states why: even if all bits change together, some may be captured one cycle later than others because of metastability, and the receiver sees a value that was never sent. The tutorial also warns against two parallel synchronisers on the same signal, which can resolve differently. Safe methods for multi-bit data:

- **Handshake.** Synchronise only control signals. The sender places data on a bus (held stable), raises a request; the receiver synchronises the request, then captures the data, and raises an acknowledge, which the sender synchronises back before changing the data. It is safe and slow: a few cycles in each domain per transfer.
- **Asynchronous FIFO.** A memory that the sender writes in its clock domain and the receiver reads in its own, with pointers that tell each side how full the FIFO is. It sustains one transfer per cycle in steady state. The crossing is the pointers, and here **Gray code** is the key.

**Gray code.** A Gray code counts so that exactly one bit changes between consecutive values (and from the last value back to the first). The 3-bit sequence, computed by script, is 000, 001, 011, 010, 110, 111, 101, 100. Compare the ordinary binary step from 3 to 4, 011 to 100, in which all three bits change. If a receiving clock samples at that instant, each changing bit may be captured as old or new, so the receiver can read any of the 2<sup>3</sup> = 8 patterns, including 000 and 111, values that were never on the pointer. In the Gray sequence the step from 3 to 4 is 010 to 110, a single bit change, so a sample is either the old value or the new value, and both are valid pointers. Cummings's FIFO paper uses exactly this: Gray-code pointers synchronised into the other clock domain, then compared.

**The asynchronous FIFO.** Following the paper, with a FIFO of 2<sup>(n−1)</sup> words and n-bit pointers (one extra bit to tell full from empty):

- The write pointer lives in the write clock domain, the read pointer in the read domain. Each is kept as a Gray code and passed through a two-flip-flop synchroniser into the other domain.
- **Empty** is detected in the read domain: the read pointer equals the (synchronised) write pointer.
- **Full** is detected in the write domain. With binary pointers the rule is "equal except for the top bit"; with Gray pointers it is: the top two bits differ and all other bits are equal (the paper's code compares the two MSBs with inverted values). I checked this rule exhaustively for an 8-deep FIFO with 4-bit Gray pointers over all pointer pairs that can occur.
- The synchronised pointers are stale by a couple of cycles, so each flag is **pessimistic**: "full" and "empty" appear exactly on time but are removed a couple of cycles late. The FIFO can therefore never overflow or underflow, it merely holds back the sender or receiver a little longer.
- Gray counters need power-of-two depths in this basic form.

```figure
id: async-fifo-gray
kind: schematic
what: An asynchronous FIFO block diagram. Left, the write clock domain (wclk) with a write-pointer Gray counter, the full-flag logic and the write port of a dual-port memory. Right, the read clock domain (rclk) with a read-pointer Gray counter, the empty-flag logic and the read port. Two crossing arrows between the domains, each passing through a pair of flip-flops labelled 'two-flop synchroniser', one carrying the Gray-coded write pointer to the read domain and the other carrying the Gray-coded read pointer to the write domain. A dashed vertical line marks the clock-domain boundary. A small table in a corner lists the 3-bit Gray sequence with the one changing bit highlighted.
teaches: Which signals cross the clock-domain boundary (only the Gray-coded pointers, through synchronisers), and where full and empty are computed.
```

### PLLs and multiplied clocks

Crystals oscillate at modest frequencies, from kilohertz to tens of megahertz. A chip makes its fast clock with a **phase-locked loop (PLL)**: a feedback circuit with an oscillator, a divider in the feedback path and a phase detector that compares the divided output with a reference. The loop locks when the divided output matches the reference in frequency and phase, so the output frequency is N times the reference, where N is the divider ratio. For example, a 100 MHz reference and N = 20 gives 2,000 MHz, a 0.5 ns period. The PLL's own noise contributes jitter to every clock derived from it, which is part of the uncertainty margin above. The analog design of PLLs is covered in "Analog and mixed-signal blocks: PLLs, SerDes, ADCs and I/O". Clocks derived from one PLL with integer ratios keep a known relationship, which is why some crossings (say, a 2:1 ratio from one source) can be analysed by timing tools while truly unrelated clocks cannot.

### Resets

Registers need a known state at power-up, so a **reset** signal must reach all of them. The reset is distributed through a buffered tree like a clock. The problem is the **release** of an asynchronous reset. The SN74HC74 datasheet lists a "PRE or CLR inactive" setup time (5 ns at V<sub>CC</sub> = 4.5 V and 25 °C): the reset must be released at least that long before the clock edge, or the flip-flop may go metastable, like any violated setup. The Cummings, Mills and Golson paper names this **recovery** time, and adds that if reset release is not aligned to the clock, different flip-flops may see the removal in different clock cycles, so some start running a cycle before others.

The standard solution is the **reset synchroniser**: assert the reset asynchronously (so that it works even if the clock is not running), but release it synchronously. A pair of flip-flops with D tied high and the external reset on their asynchronous clear: while reset is low both are cleared immediately. When reset is released, the 1 is clocked through the two flip-flops, so the internal reset releases two clock edges later and in step with the clock. The paper says that without a synchroniser the usefulness of the asynchronous reset in the final system is void.

### Pipelining: spending flip-flops to buy frequency

If the critical path is too long, split the logic into stages with registers in between. With total logic delay D, perfectly divided into k equal stages, and per-stage overhead t<sub>ov</sub> = t<sub>cq</sub> + t<sub>su</sub> + margin:

**T<sub>k</sub> = D/k + t<sub>ov</sub>**

Take D = 4.0 ns and t<sub>ov</sub> = 0.5 ns (script):

| Stages k | T (ns) | f (MHz) | Speed-up vs k = 1 | Latency (ns) |
|---|---|---|---|---|
| 1 | 4.50 | 222 | 1.00 | 4.50 |
| 2 | 2.50 | 400 | 1.80 | 5.00 |
| 4 | 1.50 | 667 | 3.00 | 6.00 |
| 8 | 1.00 | 1000 | 4.50 | 8.00 |
| 16 | 0.75 | 1333 | 6.00 | 12.00 |

The trends are the point. Throughput (one result per cycle) rises, but less than proportionally, because the overhead t<sub>ov</sub> does not shrink; the limit is f = 1/t<sub>ov</sub> = 2,000 MHz however many stages you add. **Latency** (the time for one result to emerge) grows, because each added stage adds its overhead. And the number of flip-flops grows with k, along with clock power. Real stages are never perfectly balanced, so the longest stage sets T. These trade-offs are exactly why pipeline depth is a primary design decision in processors and accelerators, and why the chapter "Pipelining and hazards" has to deal with the new problem that pipelining creates: later operations depending on earlier ones that are still in flight.

```figure
id: pipeline-tradeoff
kind: plot
what: Two curves against the number of pipeline stages k (x axis, 1 to 16, log scale): clock frequency in MHz (left axis, rising from 222 and flattening toward the 2000 MHz limit shown as a dashed horizontal line), and latency in ns (right axis, rising from 4.5 to 12). Markers at k = 1, 2, 4, 8, 16 with the numbers from the table. Below the plot, the 4.0 ns logic path drawn as a bar cut into 1, 2, 4 and 8 equal segments with a 0.5 ns register box between segments.
teaches: That pipelining raises throughput with diminishing returns, increases latency, and is bounded by the register overhead.
```

## How to read a static timing report

A timing report lists the worst paths with every delay on them. Formats vary by tool, but they all follow the same logic. Below is an invented illustrative report in a generic style (it is not the output of any specific tool), with numbers consistent with the E to F path above, for a 1.6 ns clock, zero clock-network delay and no skew:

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

Read it in this order.

1. **Startpoint and endpoint.** The launching and capturing flip-flops, the clock for each, and the check type (max or setup; min or hold for the other kind).
2. **Data arrival time.** Start at the launch edge (0 ns), add the clock network delay to the launch flip-flop, then the clock-to-Q delay, then each gate and wire delay in turn. Every line shows the increment and the running total. Here 0.35 + 0.18 + 0.22 + 0.25 + 0.16 + 0.19 = 1.35 ns.
3. **Data required time.** Start at the capture edge (T = 1.60 ns), add the capture clock's network delay, then subtract the uncertainty margin and the setup time: 1.60 − 0.05 − 0.10 = 1.45 ns.
4. **Slack** = required − arrival = 1.45 − 1.35 = **+0.10 ns**. MET means non-negative. A negative number is labelled VIOLATED, and the size of the shortfall tells you how much logic delay to remove.
5. **Look at the biggest increments** to find where to optimise, here the AOI21 at 0.25 ns. Cells with large delays often have large loads, so check the fan-out and wire length.

A hold report is the same in reverse: the arrival time uses minimum delays, the required time is the capture edge plus the hold time (and skew), and slack = arrival − required.

```figure
id: sta-report-annotated
kind: diagram
what: The static timing report above, drawn as a two-column layout: the text on the left; on the right, a horizontal time axis from 0 to 1.6 ns with the path drawn as a staircase of coloured segments (clock-to-Q in blue, five gates in grey with their delays, ending at 1.35 ns) and the required-time marker at 1.45 ns with the 0.10 ns slack as a green bracket. Arrows from report lines to the matching segments.
teaches: How each line of a timing report maps to a segment on the time axis, and how arrival, required time and slack relate.
```

```figure
id: timing-path-explorer
kind: interactive
what: An interactive path explorer. The learner drags sliders for clock period, clock-to-Q, setup, skew, uncertainty and the delay of each of five gates on a launch-to-capture path, and a bar chart redraws arrival time, required time, setup slack and (for a second short path) hold slack, with the report line turning red when slack goes negative. A toggle adds a pipeline register in the middle of the path and shows the new period limit.
teaches: How each parameter moves setup and hold slack, and that skew trades one against the other.
```

## Common mistakes

- **Ignoring the register overhead.** The period is not just the logic delay; t<sub>cq</sub> and t<sub>su</sub> are paid every cycle.
- **Trying to fix hold by slowing the clock.** Hold is independent of the period. Add delay to the short path instead.
- **Using maximum delays for hold or minimum delays for setup.** Setup uses the slowest case, hold the fastest, and the two cases may be different manufacturing and temperature corners.
- **Optimising a path that is not critical.** Speeding up a path with positive slack leaves the maximum frequency unchanged.
- **Quoting a datasheet's maximum clock frequency as the speed of a design.** It limits the clock waveform, not the path budget through a chain of parts (see the SN74HC74 example in the previous chapter).
- **Gating a clock with a plain AND gate.** Enable changes during the high phase create clock glitches. Use a latch-based gating cell.
- **Synchronising each bit of a bus separately.** Bits can arrive in different cycles. Synchronise a control signal, or use Gray-coded pointers in an asynchronous FIFO.
- **Assuming a short pulse crosses a domain.** A pulse shorter than the receiving clock period can be missed. Hold it, or use a handshake.
- **Releasing an asynchronous reset unsynchronised.** Flip-flops leave reset in different cycles or go metastable.
- **Trusting simulation for CDC.** RTL simulation changes every bit at exactly the same instant, so it never shows a crossing failing; Cummings notes that FIFO pointer problems are nearly impossible to find by testing.
- **Pipelining without counting the latency and the added flip-flops.** Throughput improves; delay and area do not.

## Check yourself

<details><summary>1. A path has t<sub>cq</sub> = 0.30 ns, four gates of 0.15 ns each, and t<sub>su</sub> = 0.08 ns, with 0.04 ns of clock uncertainty and no skew. What is the minimum period and the maximum frequency? What is the slack at 1 GHz?</summary>

Logic = 4 × 0.15 = 0.60 ns. T<sub>min</sub> = 0.30 + 0.60 + 0.08 + 0.04 = 1.02 ns, so f<sub>max</sub> = 1 / 1.02 ns = 980 MHz. At 1 GHz (T = 1.00 ns) the slack is 1.00 − 1.02 = −0.02 ns: the path fails by 20 ps. Removing 20 ps of delay, about 13 % of one gate, would fix it.
</details>

<details><summary>2. The same design has a shift-register path with t<sub>cq,min</sub> = 0.20 ns, no logic (0 ns), t<sub>h</sub> = 0.05 ns and a capture clock 0.30 ns later than the launch clock. Is hold met? What is the smallest delay you must add? Does lowering the frequency help?</summary>

Hold slack = (0.20 + 0) − (0.05 + 0.30) = −0.15 ns, a violation. Add at least 0.15 ns of delay on the data path (or reduce the skew by 0.15 ns). Lowering the frequency does not help: the inequality does not contain the clock period.
</details>

<details><summary>3. In the setup path of question 1, the capture clock arrives 0.10 ns later than the launch clock (skew = +0.10 ns). What are the new minimum period and f<sub>max</sub>? What happens to the hold slack of a short path between the same flip-flops?</summary>

The skew term moves to the right-hand side: 0.30 + 0.60 + 0.08 + 0.04 ≤ T + 0.10, so T ≥ 1.02 − 0.10 = 0.92 ns, f<sub>max</sub> ≈ 1.087 GHz. Setup improves by exactly the skew. The same skew subtracts from hold slack: a short path between these flip-flops whose hold slack was +0.05 ns with zero skew drops to −0.05 ns, so the skew has traded hold margin for setup margin.
</details>

<details><summary>4. A 3-bit binary counter in the write domain goes 3 to 4 (011 to 100). A reader in an unrelated clock domain samples it at that instant. List the values the reader could see, then show that a Gray-coded counter cannot cause the same problem.</summary>

All three bits change, and each may be captured as old or new: the possible readings are 011, 010, 001, 000, 111, 110, 101 and 100, all 8 patterns, of which only 3 and 4 are legitimate. The Gray codes for 3 and 4 are 010 and 110, which differ in only one bit, so the reader sees either 010 or 110 (decoding to 3 or 4), both valid.
</details>

<details><summary>5. A 4 ns logic path with 0.5 ns register overhead is cut into k equal stages. Compute f and latency for k = 3, and find the k needed to reach at least 1.2 GHz, if perfectly balanced.</summary>

k = 3: T = 4.0/3 + 0.5 = 1.833 ns, f = 545 MHz, latency = 3 × 1.833 = 5.5 ns. For 1.2 GHz we need T ≤ 0.8333 ns, so 4.0/k + 0.5 ≤ 0.8333, 4.0/k ≤ 0.3333, k ≥ 12 stages. Latency is then 12 × 0.8333 = 10 ns, more than twice the unpipelined 4.5 ns, and 12 ranks of flip-flops are needed.
</details>

<details><summary>6. An 8-deep asynchronous FIFO uses 4-bit Gray pointers. Why does the pointer have one more bit than the 3 address bits, and how are full and empty told apart?</summary>

With only 3 bits, equal pointers could mean empty or full. The extra bit records how many times each pointer has wrapped, so pointers equal in all 4 bits mean empty (the reader has caught up), while pointers that differ in the two top Gray bits and agree on the rest mean the writer is exactly 8 words ahead: full. The write side compares against a synchronised, slightly stale read pointer, so "full" can clear a couple of cycles late. That is safe: it only delays the sender and can never let it overwrite unread data.
</details>

## Go deeper

**Do it.**
- Take any small Verilog design (a counter feeding an adder, say) through an open-source flow (Yosys with OpenSTA or nextpnr, covered in the FPGA chapter) and find the critical path in the timing report. Change the logic and watch the critical path and slack move.
- Build the two-flip-flop synchroniser from two 74HC74 flip-flops, feed it a button press, and observe on an oscilloscope that its output rises one or two clock edges after the button.
- Implement the 3-bit binary-to-Gray conversion (g = b XOR (b >> 1)) and its inverse in software and check that consecutive values differ by one bit.

**Read.**
- Ginosar, *Metastability and Synchronizers: A Tutorial*, in the sources, especially the sections on the two-flip-flop synchroniser and why data must not be synchronised bit by bit.
- Cummings, *Simulation and Synthesis Techniques for Asynchronous FIFO Design*, in the sources, for the full pointer logic and the code.
- Cummings, Mills and Golson, *Asynchronous and Synchronous Reset Design Techniques, Part Deux*, in the sources, for reset recovery, removal and the reset synchroniser.
- *Digital Design and Computer Architecture* by Harris and Harris, for the timing chapter with worked setup and hold examples.

**Where this goes next.** The next chapter builds counters and state machines from registers and logic, and the maximum-frequency inequality you just learned bounds each of them. In the later chapters on RTL design for synthesis and on timing closure and signoff, the same ideas appear with real tools, real libraries and corner analysis, and the chapter on FPGAs shows these reports on a real device.
