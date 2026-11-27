---
title: Latches, flip-flops and registers
summary: How feedback turns gates into memory, how a master-slave pair makes an edge-triggered flip-flop, what setup, hold and clock-to-Q mean, and why metastability can be made rare but never impossible.
level: intermediate
minutes: 45
prerequisites: [boolean-algebra-combinational]
reviewed: 2026-11-27
sources:
  - SN74HC74 dual D-type positive-edge-triggered flip-flop datasheet, SCLS094F (Texas Instruments, 2021) | https://www.ti.com/lit/ds/symlink/sn74hc74.pdf
  - Metastability and Synchronizers, A Tutorial (R. Ginosar, IEEE Design & Test, 2011, author's pre-publication version) | https://webee.technion.ac.il/~ran/papers/MetastabilitySynchronizersTutorialIEEEDT2011.pdf
  - Flip-flop (electronics) (SR, D, T and JK behaviour) | https://en.wikipedia.org/wiki/Flip-flop_(electronics)
  - Metastability (electronics) | https://en.wikipedia.org/wiki/Metastability_(electronics)
---

## Why this matters

Everything so far was combinational: outputs are a function of present inputs and nothing else. A computer has to remember. It remembers the program counter, the registers, the accumulator of a multiply-accumulate unit, the partial results in a pipeline. The element that holds one bit of this state is the **flip-flop**, and a group of flip-flops sharing a clock is a **register**.

For an AI-chip designer the register is the unit of state in every structure that matters. A systolic array holds weights and partial sums in registers inside each processing element. A pipeline is combinational logic cut into stages by registers. The register file of a CPU or the operand collector of a GPU core is an array of them. The area, the power (every flip-flop is clocked, so unless its clock is gated it burns clock power even when its value does not change) and the speed of a design are, to a large degree, a count of flip-flops and the logic between them.

The chapter also introduces the three numbers that appear on every timing report, **clock-to-Q**, **setup** and **hold**, and a failure mode with no analogue in software: **metastability**, where a flip-flop caught between two values takes an unpredictable time to decide. The next chapter, "Clocks and timing", builds the whole timing analysis from these.

## What you will be able to do

- Explain how two inverters in a loop store a bit, and trace an SR latch through set, reset, hold and the forbidden input.
- Build a gated D latch and a master-slave D flip-flop from gates, and say what differs between a latch and a flip-flop.
- Describe enable, synchronous and asynchronous reset, shift-register, T and JK behaviour.
- Read setup, hold, clock-to-Q and pulse-width numbers from a real flip-flop datasheet.
- Read a flip-flop timing diagram and trace a register's contents cycle by cycle.
- Explain metastability, state the mean-time-between-failures formula, and compute it for a given synchroniser.

## Core ideas

### Feedback makes memory

Take two inverters and connect each one's output to the other's input. The loop has two stable states: Q = 1 with the second node at 0, or Q = 0 with the second node at 1. Each inverter's output holds the other in place, so the circuit keeps its state indefinitely as long as it has power. This is a **bistable** circuit. A third state exists, with both nodes near the middle of the supply, but it is unstable like a ball balanced on a hill. This matters in the section on metastability.

A loop with no way in is useless, so replace each inverter with a two-input gate, which gives an input that can force the state. Using NOR gates gives the **SR latch** (set-reset): Q = NOR(R, Q̄) and Q̄ = NOR(S, Q). The behaviour is:

| S | R | Next state |
|---|---|---|
| 0 | 0 | **hold**: Q keeps its previous value |
| 1 | 0 | **set**: Q = 1 |
| 0 | 1 | **reset**: Q = 0 |
| 1 | 1 | **forbidden**: Q = Q̄ = 0, which breaks the rule that they are complements |

The input 11 is forbidden because of what happens when you leave it. If both S and R return to 0 together, both gates see two zeros and try to go to 1; each then makes the other fall; and so on. I simulated this with every gate given exactly one unit of delay: the latch oscillates between 11 and 00 forever. Real gates are never exactly equal, so the latch falls into one state or the other at random, or, if the race is close enough, enters the metastable state described below. The standard solution is to design the surrounding logic so that S and R can never be 1 together.

The same structure from NAND gates has the roles inverted: the inputs are active-low (S̄ and R̄), the hold input is 11, and the forbidden input is 00.

```figure
id: sr-latch-nor
kind: schematic
what: An SR latch from two cross-coupled NOR gates drawn in the usual symmetrical layout, with R at the top left and S at the bottom left, outputs Q (top right) and Q-bar (bottom right), the feedback wires crossing in the middle. Below it, a four-row table (hold, set, reset, forbidden) and a small timing trace of S, R, Q for the sequence set, hold, reset, hold, with the (S=1, R=1) release shown as a dashed uncertain output.
teaches: How feedback stores a bit, which input values set and reset it, and why the 1,1 input is avoided.
```

### The gated D latch

An SR latch changes state whenever S or R changes, which is hard to control. The **gated D latch** adds an enable (or clock) input EN and a single data input D. Feed the SR latch with S = D·EN and R = D̄·EN, so that:

- when EN = 1, the latch follows D: Q = D. It is **transparent**.
- when EN = 0, S = R = 0 and the latch **holds** its value, whatever D does.

The input D̄ makes S and R complementary, so they can never both be 1: the forbidden input is removed by construction. A NAND-based version needs four NAND gates: two to form the gated inputs, two to form the cross-coupled latch. I simulated this structure and it behaves as described, following D when EN = 1 and holding when EN = 0.

A latch is **level-sensitive**: while its enable is active, any change at D passes through to Q. Data can race through several transparent latches in a row, so a circuit made of latches that are all transparent at the same time behaves as unclocked combinational logic with a loop. This is why the next idea matters.

### The edge-triggered flip-flop: two latches back to back

A **flip-flop** samples its input only at an instant, a clock edge, and ignores it the rest of the time. The classic **master-slave** construction uses two D latches with opposite enables. The first (master) is transparent while the clock is low. The second (slave) is transparent while the clock is high, and reads the master's output.

- While CLK = 0: the master follows D, and the slave holds, so Q does not change.
- At the rising edge: the master stops following D and holds the value D had at the edge. At the same moment the slave becomes transparent and copies the master. Q changes to that value.
- While CLK = 1: the master holds, so changes in D are ignored. The slave is transparent but its input is not changing. Q is stable.
- At the falling edge: the slave closes and the master opens again.

The two latches are never transparent at the same time, so no path ever exists from D to Q. The result is a **positive-edge-triggered D flip-flop**: Q takes the value of D that was present at the rising edge of the clock and holds it for a whole cycle. I verified a gate-level master-slave flip-flop built from two of the NAND latches above against an ideal edge-triggered model over 200 random cycles, including the cases where D changes while the clock is high. The outputs agree in every cycle.

Real flip-flop cells are built with transistor-level circuits that use fewer devices than two full gate-level latches, but the master-slave structure is the standard way to understand them.

```figure
id: ms-flipflop
kind: schematic
what: A master-slave D flip-flop drawn as two D latch blocks in series. The first latch's enable is driven by an inverter from CLK (so it is transparent when CLK is low), the second latch's enable is CLK directly. D enters the first latch, the middle wire is labelled "master output", Q leaves the second. Below it, a timing diagram with CLK, D, master output and Q, shading the intervals when each latch is transparent and marking the rising edge where the value of D is captured.
teaches: Why two opposite-phase latches give edge-triggered behaviour, and which latch is transparent when.
```

**Latch versus flip-flop.** A latch is level-sensitive and transparent during its enable. A flip-flop is edge-triggered and never transparent. A flip-flop is built from two latches, so it needs more transistors than one latch. Most synchronous design uses flip-flops, because they make timing analysis simple: all state changes happen at one instant. Latches are used where area or time-borrowing matters, and inside clock-gating cells. An unintended latch in a hardware description is a classic bug, which the chapter on Verilog discusses.

### Registers, enables and resets

A **register** is a group of flip-flops sharing a clock, holding a multi-bit value. A 32-bit register is 32 flip-flops with their clock inputs joined.

**Enable.** Often a register should only load on some cycles. The common implementation puts a 2:1 multiplexer in front of each flip-flop: D = EN ? new : Q. When EN = 0 the flip-flop reloads its own value. (The alternative, gating the clock, saves power and is covered in the next chapter.)

**Reset and set.** A flip-flop needs a defined start state. A **synchronous reset** is just logic in front of D that forces 0 when the reset signal is active, taking effect at the next clock edge. An **asynchronous reset** acts on the flip-flop itself, immediately, whatever the clock does. The SN74HC74 datasheet has asynchronous PRE (preset) and CLR (clear) pins, both active low, which override the clock. If both are low, the datasheet lists both outputs as high and calls the condition "nonstable": it does not persist when the pins are released. This is the same forbidden-input problem as the SR latch. Asynchronous reset gives a fast, clock-independent reset but its release must be timed against the clock, a point the next chapter develops.

**Shift register.** Connect flip-flops in a chain, each Q to the next D, all on the same clock. At each edge every bit moves one place. Shifting in the serial pattern 1, 0, 1, 1, 0, 0, 0, 0 into four stages Q0 to Q3 (script output; Q0 is the first stage), the stages after each clock edge are:

| Edge | Input | Q0 Q1 Q2 Q3 |
|---|---|---|
| 1 | 1 | 1 0 0 0 |
| 2 | 0 | 0 1 0 0 |
| 3 | 1 | 1 0 1 0 |
| 4 | 1 | 1 1 0 1 |
| 5 | 0 | 0 1 1 0 |
| 6 | 0 | 0 0 1 1 |
| 7 | 0 | 0 0 0 1 |
| 8 | 0 | 0 0 0 0 |

After edge 4 the register holds the first four bits in reverse arrival order. A shift register converts serial data to parallel and back, and delays a signal by a chosen number of cycles. Note that each stage must capture the *old* output of its neighbour, not the new one. This works because of the edge-triggered flip-flop and its clock-to-Q delay, which keeps Q stable for a moment after the edge, the point of the hold-time discussion below.

**T and JK flip-flops.** A **T (toggle) flip-flop** inverts its output on each clock edge when T = 1 and holds when T = 0: D = Q ⊕ T. With T = 1 it divides the clock frequency by two, which the SN74HC74 datasheet lists as a typical use ("divide a clock signal by 2 or 4"). A **JK flip-flop** has inputs J (set) and K (reset); J = K = 0 holds, J = 1 K = 0 sets, J = 0 K = 1 resets, and J = K = 1 toggles. It was the usual building block in older discrete logic. Modern designs, and the hardware description languages that generate them, use D flip-flops with logic in front, because every other type can be made that way.

### Timing parameters: clock-to-Q, setup and hold

A flip-flop captures reliably only if its data input is stable in a small window around the clock edge. Three numbers describe it:

- **Setup time (t<sub>su</sub>):** the minimum time D must be stable *before* the clock edge.
- **Hold time (t<sub>h</sub>):** the minimum time D must stay stable *after* the clock edge.
- **Clock-to-Q delay (t<sub>cq</sub>):** the time from the clock edge until Q has the new value.

The master latch explains them: it needs time for D to settle through its input gates before it closes (setup), and the input must not change until the master has fully closed (hold). The clock-to-Q delay is the delay through the slave latch and its output stage.

The SN74HC74 datasheet gives actual numbers at V<sub>CC</sub> = 4.5 V and 25 °C:

| Parameter | Value |
|---|---|
| Setup time, data before CLK↑ (t<sub>su</sub>) | 20 ns minimum |
| Hold time, data after CLK↑ (t<sub>h</sub>) | 0 ns minimum |
| Clock pulse duration, high or low (t<sub>w</sub>) | 16 ns minimum |
| Clock to Q or Q̄ propagation delay (t<sub>pd</sub>) | 20 ns typical, 35 ns maximum |
| Clock frequency | up to 31 MHz guaranteed (50 MHz typical maximum) |

Setup and hold are *requirements* on the circuit that drives the flip-flop. Clock-to-Q is a *delay* of the flip-flop. The minimum pulse widths of 16 ns high and 16 ns low give a minimum period of 32 ns, which is 31.25 MHz, consistent with the 31 MHz limit. A zero hold time, as here, is common but not universal. In modern processes these times are a small fraction of a nanosecond, but they are not constants: they depend on the clock slew, the data slew, the load and the process corner, which is why timing tools read them from tables.

Why the hold requirement matters: a second flip-flop capturing the first one's output sees the output change t<sub>cq</sub> after the edge. If t<sub>cq</sub> is shorter than the second flip-flop's hold time (plus any clock skew), the new value arrives too early and corrupts the capture. This is the reason a shift register works at all and where hold violations come from, as the next chapter explains.

```figure
id: dff-timing-window
kind: timing
what: A timing diagram for a positive-edge D flip-flop. Traces: CLK (a rising edge marked at t=0), D (changes at -25 ns, again at +30 ns), Q (changes at +20 ns after the edge, the typical clock-to-Q). Around the edge, a shaded "forbidden window" from t = -20 ns (setup, 20 ns) to t = 0 ns (hold, 0 ns) with brackets labelled tsu and th, and an arrow from the clock edge to the Q change labelled tcq. A second, dashed D transition inside the window shows the Q output in an undetermined state (a fan of possible levels), labelled "setup violation: Q may be wrong or metastable".
teaches: Where the setup and hold window sits relative to the clock edge, what clock-to-Q measures, and what the datasheet numbers (20 ns, 0 ns, 20 ns typical) look like on a diagram.
```

### Metastability

If D changes inside the setup-hold window, the master latch closes while its internal nodes are part-way between 0 and 1. A latch is a pair of cross-coupled amplifiers, and the middle voltage is an equilibrium of the feedback loop, an unstable one. If the nodes start extremely close to that point, they take a long time to move away from it. A flip-flop in this condition is **metastable**. Ginosar's tutorial notes that the output is most likely to look like a clean 0 or 1, and may change again later; the defining symptom is an output that changes later than the nominal clock-to-Q. It eventually settles to 0 or 1 after an unpredictable time.

The physics is simple. Let the voltage difference between the two nodes be ΔV. Near the balance point it grows exponentially, ΔV(t) = ΔV₀·e<sup>t/τ</sup>, where **τ** is a time constant of the latch (roughly its capacitance divided by its feedback gain). The smaller ΔV₀ is, the longer the latch takes to reach a legal level. The initial difference is set by exactly when D changed relative to the clock and by noise, which no designer controls, so the resolution time is random. The probability that a latch metastable at time zero is still unresolved after time t is e<sup>−t/τ</sup>, which falls exponentially.

**It cannot be eliminated.** A flip-flop must decide between two outcomes based on an analogue quantity (when an edge arrived relative to the clock). Whenever an input can change at an arbitrary moment relative to a clock, some changes will land in the vulnerable window, and, as the tutorial puts it, we cannot guarantee that a latch will never become metastable. What you can do is make the failure rare enough. The tutorial gives the arithmetic. Let T<sub>W</sub> be the width of the vulnerable window, F<sub>C</sub> the clock frequency, F<sub>D</sub> the rate at which the asynchronous data changes, and S the time you allow for the latch to resolve before using its output. The rate of entering metastability is T<sub>W</sub>·F<sub>C</sub>·F<sub>D</sub>. The chance that it is still unresolved after S is e<sup>−S/τ</sup>. So the failure rate is T<sub>W</sub>·F<sub>C</sub>·F<sub>D</sub>·e<sup>−S/τ</sup> and

**MTBF = e<sup>S/τ</sup> / (T<sub>W</sub> · F<sub>C</sub> · F<sub>D</sub>)**

Take the tutorial's example for a 28 nm process: τ = 10 ps, T<sub>W</sub> = 20 ps, F<sub>C</sub> = 1 GHz, data changing every ten clock cycles (F<sub>D</sub> = 100 MHz), and one full clock cycle (S = 1 ns) allowed for resolution. The entry rate is 20×10<sup>−12</sup> × 10<sup>9</sup> × 10<sup>8</sup> = 2×10<sup>6</sup> per second. The exponent is S/τ = 1 ns / 10 ps = 100, so e<sup>100</sup> ≈ 2.7×10<sup>43</sup>, and MTBF ≈ 2.7×10<sup>43</sup> / 2×10<sup>6</sup> ≈ 1.3×10<sup>37</sup> s ≈ 4×10<sup>29</sup> years, matching the tutorial. Then the sensitivity, from my computation with the same parameters:

| Resolution time S | e<sup>S/τ</sup> | MTBF |
|---|---|---|
| 0.2 ns | e<sup>20</sup> | about 4 minutes (243 s) |
| 0.3 ns | e<sup>30</sup> | about 62 days |
| 0.5 ns | e<sup>50</sup> | about 8 × 10<sup>7</sup> years |
| 1.0 ns | e<sup>100</sup> | about 4 × 10<sup>29</sup> years |

Each extra τ·ln 10 ≈ 23 ps of resolution time multiplies the MTBF by ten. That is the leverage: give the first flip-flop time to settle, and failures vanish. The same parameters also show the danger: doubling τ to 20 ps (which can happen at low supply voltage or extreme temperature, according to the tutorial, which says τ may increase by orders of magnitude) cuts the 1 ns MTBF from 4 × 10<sup>29</sup> years to about 8 × 10<sup>7</sup> years, which is still safe here, but the margin has dropped by a factor of about 5 × 10<sup>21</sup>. These parameters are those of one example, so treat them as an illustration of the formula and not as typical values for any process.

The practical remedy, the **two-flip-flop synchroniser**, and its place in clock-domain crossing are the subject of the next chapter.

```figure
id: metastability-resolution
kind: plot
what: Two panels. Left: the voltage difference between the latch nodes (log y axis, from 1 pV to 1 V) against time (linear x axis, 0 to 400 ps; with tau = 10 ps even a 1 pV start resolves in about 0.28 ns), drawn as straight lines from different starting differences (100 mV, 1 mV, 1 uV, 1 pV), all with the same slope (tau = 10 ps scale is annotated), so a smaller starting difference crosses the 'legal level' line later. Right: MTBF (log y axis, seconds from 1 to 1e40, with horizontal reference lines for 1 minute, 1 year, and the age of the universe) against resolution time S from 0 to 1.2 ns for tau = 10 ps, TW = 20 ps, FC = 1 GHz, FD = 100 MHz, with the four rows of the table marked.
teaches: That metastability resolves exponentially fast on average with an unbounded random tail, and that small increases in the resolution time raise the MTBF enormously.
```

## Worked examples

### 1. Tracing an SR latch

Start with Q = 0 (so Q̄ = 1) and apply the (S, R) sequence 00, 10, 00, 01, 00. Use Q = NOR(R, Q̄), Q̄ = NOR(S, Q).

1. (0, 0): Q = NOR(0, 1) = 0, Q̄ = NOR(0, 0) = 1. **Hold**, Q = 0.
2. (1, 0): Q̄ = NOR(1, 0) = 0, then Q = NOR(0, 0) = 1. **Set**, Q = 1, Q̄ = 0.
3. (0, 0): Q = NOR(0, 0) = 1, Q̄ = NOR(0, 1) = 0. **Hold**, Q stays 1. The latch remembers the set although S has gone.
4. (0, 1): Q = NOR(1, 0) = 0, then Q̄ = NOR(0, 0) = 1. **Reset**, Q = 0.
5. (0, 0): hold, Q = 0.

The script reproduces this settling (two unit delays after each change) and the oscillation after the 11 → 00 release.

### 2. Tracing a flip-flop

A positive-edge D flip-flop with initial Q = 0 sees D = 1, 1, 0, 0, 1 just before successive rising edges 1 to 5, and D glitches high for a short period between edges 3 and 4 (in the middle of the clock period, away from the edges). What is Q after each edge?

- Edge 1: D = 1, so Q = 1.
- Edge 2: D = 1, so Q = 1 (no change).
- Edge 3: D = 0, so Q = 0.
- The glitch between edges 3 and 4 is not sampled (it is not present at an edge), so Q stays 0 throughout.
- Edge 4: D = 0, so Q = 0.
- Edge 5: D = 1, so Q = 1.

For the SN74HC74 at 4.5 V and 25 °C, each change of Q appears 20 ns typical (35 ns maximum) after its edge, and D must be stable at least 20 ns before each edge.

Now connect the Q of one such flip-flop directly to the D of a second one on the same clock. Using the worst-case numbers, the new value leaves the first flip-flop at most 35 ns after the edge and must then be stable 20 ns before the next edge, so the period must be at least 35 + 20 = 55 ns, about 18 MHz. That is below the 31 MHz clock-frequency limit in the same datasheet. There is no contradiction: the datasheet says the clock-frequency figure "refers specifically to the triggering waveform", the limit on the clock pulses themselves, and says nothing about a chain of parts. To know whether a chain of flip-flops works at a given frequency you add up the path: clock-to-Q, any logic, and setup. The next chapter turns this into a general method.

### 3. A shift register and hold time

In the 4-stage shift register above, at edge 3 the input is 1, Q0 = 0 (from edge 2), Q1 = 1 and Q2 = 0. After the edge: Q0 = 1, Q1 = 0, Q2 = 1, Q3 = 0. Q1 loaded the *old* Q0 (0), and Q2 loaded the *old* Q1 (1). If Q0 reached stage 1's D input earlier than stage 1's hold time allows (because of a fast clock-to-Q and a slow-arriving clock at stage 1), stage 1 would capture the *new* Q0 value, and the data would race through two stages in one cycle. That is a hold violation.

## How to read flip-flop timing diagrams

Timing diagrams show signals against time, with time running left to right. Read them in this order.

1. **Find the clock.** The active edge is marked by an arrow or by the data sheet's symbol (↑ for rising). Everything is timed relative to that edge.
2. **Find what the flip-flop samples.** The data value at the edge, not before or after, determines the new Q. Mark the data value at each edge.
3. **Find the delays.** The delay from the clock edge to the Q transition is t<sub>cq</sub>. A diagram may show a range, a minimum and a maximum, as a shaded transition.
4. **Find the windows.** The setup time is marked before the edge and the hold time after it. D must not change inside the combined window. Shaded or crossed regions on a data line mean "may change here" or "don't care".
5. **Read buses and unknowns.** A bus drawn as two parallel lines with values inside, crossing at the transitions, shows the contents change; a hatched or X region means unknown or invalid.
6. **Check the control pins.** Asynchronous set and reset act regardless of the clock, so look for them on separate lines and note whether they are active-low (a bar over the name or an "n" suffix).

For a register, draw the table of values: for each clock edge, the value of D just before it and the value of Q just after it. This is the cycle-by-cycle trace you will do all through the course.

```figure
id: register-timing-trace
kind: waveform
what: A waveform diagram of a 4-bit register with enable. Traces from top to bottom: CLK (6 rising edges numbered 1 to 6), EN (high only at edges 2 and 4), D[3:0] as a bus with hex values 3, 5, 5, A, A, C changing between edges, Q[3:0] as a bus changing just after edges 2 and 4 to 5 and A, and an asynchronous RESET_N pulse low between edges 4 and 5 that forces Q to 0 immediately, without waiting for an edge. Cursors mark each edge and the small clock-to-Q delay.
teaches: How to read a bus-register waveform: a register only changes after an active edge with enable, holds otherwise, and an asynchronous reset acts immediately.
```

## Common mistakes

- **Confusing latch and flip-flop.** A latch is transparent for a whole phase of the clock, and a flip-flop samples at an edge.
- **Driving an SR latch with S = R = 1 and then releasing.** The result is unpredictable. Use a D latch or design the inputs to be exclusive.
- **Thinking setup and hold are about the clock-to-Q.** Setup and hold are constraints on D around the edge. Clock-to-Q is a delay after the edge.
- **Ignoring hold time because the setup check passed.** Hold violations do not depend on the clock period, so slowing the clock does not fix them.
- **Thinking metastability only happens with unusual signals.** It happens whenever an asynchronous signal is sampled, including a button press, an incoming data pin and a signal from another clock domain.
- **Believing a longer settle time makes metastability "impossible".** It makes failures rarer by a factor of e<sup>S/τ</sup>, which can be huge, but the probability stays above zero.
- **Reading the MTBF from a single example.** τ and T<sub>W</sub> depend on process, voltage and temperature, and can change by orders of magnitude.
- **Releasing an asynchronous reset at an arbitrary time.** Releasing it near a clock edge can put flip-flops into metastability, like any other asynchronous input.
- **Using the output of a flip-flop in the same cycle it changes.** The new value is available only after clock-to-Q. In the cycle after the edge, the logic downstream sees it.

## Check yourself

<details><summary>1. An SR latch built from NOR gates holds Q = 1. What input sequence resets it, and what must you ensure about the inputs afterwards?</summary>

Apply S = 0, R = 1: Q = NOR(1, Q̄) = 0, then Q̄ = NOR(0, 0) = 1. Q = 0. Then return to S = 0, R = 0 to hold. You must make sure S and R are never both 1, since releasing from (1, 1) leaves the outcome unpredictable (in a unit-delay model the latch oscillates, and a real one goes to a random state or turns metastable).
</details>

<details><summary>2. A master-slave flip-flop has the master transparent while CLK = 0. D = 1 for a long time, then goes to 0 while CLK = 1, and returns to 1 before CLK falls. What does Q do?</summary>

While CLK = 1 the master is closed and holds the value of D at the rising edge (1). The brief change in D during the high phase is ignored, and the slave copies the held 1. Q stays 1 the whole time. Only at the next rising edge is D sampled again.
</details>

<details><summary>3. Using the SN74HC74 values at 4.5 V and 25 °C, a signal D must reach the flip-flop before a rising edge at t = 100 ns. By when must D be stable? If D then holds for 5 ns after the edge, is the hold requirement met? When does Q show the new value (typical and worst case)?</summary>

Setup: D must be stable at least 20 ns before the edge, so by t = 80 ns. Hold: the requirement is 0 ns minimum, so holding for 5 ns more than meets it. Q changes 20 ns typical after the edge, at t = 120 ns, and at the latest 35 ns after, at t = 135 ns.
</details>

<details><summary>4. A synchroniser has τ = 10 ps, T<sub>W</sub> = 20 ps, F<sub>C</sub> = 500 MHz and F<sub>D</sub> = 50 MHz. How long must the resolution time S be for an MTBF of at least 100 years?</summary>

The entry rate is T<sub>W</sub>·F<sub>C</sub>·F<sub>D</sub> = 20×10<sup>−12</sup> × 5×10<sup>8</sup> × 5×10<sup>7</sup> = 0.5 per second. 100 years = 100 × 3.156×10<sup>7</sup> s = 3.16×10<sup>9</sup> s. We need e<sup>S/τ</sup> ≥ MTBF × rate = 3.16×10<sup>9</sup> × 0.5 = 1.58×10<sup>9</sup>, so S/τ ≥ ln(1.58×10<sup>9</sup>) = 21.2, so S ≥ 21.2 × 10 ps = 212 ps. A clock period of 2 ns leaves far more than this, so a single stage of resolution time is plenty. In practice you would take a margin of several orders of magnitude because τ varies.
</details>

<details><summary>5. In a shift register, the clock reaches stage 2 1 ns later than it reaches stage 1. Stage 1 has t<sub>cq</sub> = 0.5 ns (and no logic between the stages), and stage 2 has a hold time of 0.2 ns. Is there a hold problem? What fixes it?</summary>

Stage 1 launches its new value at 0.5 ns after its own edge (call that edge t = 0), so the new value reaches stage 2's D at t = 0.5 ns. Stage 2's clock edge occurs at t = 1 ns, and its D must stay at the old value until 0.2 ns after that edge, t = 1.2 ns. The new value arrives 1.2 − 0.5 = 0.7 ns too early: hold slack = 0.5 − (1 + 0.2) = −0.7 ns. Stage 2 captures the new value instead of the old one, so data races through two stages in one cycle. The fix is to delay the data path by at least 0.7 ns (insert buffers), or reduce the clock skew. Slowing the clock does not help, because hold does not depend on the period. The next chapter covers skew.
</details>

<details><summary>6. Why can a metastable flip-flop's output not simply be "read twice and compared"?</summary>

Because metastability can last for an unbounded random time, any reading taken at a fixed time has some chance of still catching the output in transition, and the second reading may differ from the first, which is the problem you wanted to solve. The only available remedy is to wait long enough that the chance becomes negligible (a larger S) and to pass the signal through a further flip-flop, so that a signal which resolved late is simply seen one cycle later, not seen half-resolved by the rest of the design.
</details>

## Go deeper

**Do it.**
- Build an SR latch from two NOR gates of a 74HC02 and two push buttons. Press both buttons and release them in different orders, and watch the unpredictable result of releasing from 11.
- Wire a 74HC74 as a divide-by-2 (connect D to Q̄ and drive CLK from a button or a 1 kHz source) and check the output with an oscilloscope. Chain two to divide by four.
- Use a logic simulator to build the 4-NAND D latch and the master-slave flip-flop and compare the waveforms against an ideal flip-flop.

**Read.**
- *Metastability and Synchronizers: A Tutorial* by Ran Ginosar (IEEE Design & Test, 2011), listed in the sources. It is short and clear, and the part about why parallel synchronisers on one signal are dangerous is worth the time.
- The SN74HC74 datasheet in the sources: find the function table, the timing requirements table and the setup/hold waveform in the parameter-measurement section.
- *Digital Design: Principles and Practices* by John F. Wakerly, for the full treatment of latches and flip-flop types.

**Where this goes next.** The next chapter, "Clocks and timing: setup, hold and the critical path", combines clock-to-Q, setup and the logic delay of the previous chapters into the rule that sets a design's maximum clock frequency, and then shows how to move signals safely between clocks. After that, counters and state machines are built from the registers described here.
