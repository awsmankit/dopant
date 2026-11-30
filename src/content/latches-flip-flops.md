---
title: Latches, flip-flops and registers
summary: How two gates in a loop remember a bit, how a D latch and an edge-triggered flip-flop differ, why data must sit still around the clock edge, and how flip-flops on one clock make a register.
level: intermediate
minutes: 20
format: lessons
prerequisites: [boolean-algebra-combinational]
needs:
  - a NOR gate outputs 1 only when both inputs are 0 | cmos-logic-gates
  - combinational logic has no memory, and a multiplexer picks one of two inputs | boolean-algebra-combinational
  - a clock is a square wave, and its rising edge is the step from low to high | waves-and-frequency
  - a register holds a number as bits | programming-from-zero
  - datasheets give minimum and typical timing values | reading-datasheets
reviewed: 2026-11-29
sources:
  - SN74HC74 dual D-type positive-edge-triggered flip-flop datasheet, SCLS094F (Texas Instruments, 2021) | https://www.ti.com/lit/ds/symlink/sn74hc74.pdf
  - Metastability and Synchronizers, A Tutorial (R. Ginosar, IEEE Design & Test, 2011, author's pre-publication version) | https://webee.technion.ac.il/~ran/papers/MetastabilitySynchronizersTutorialIEEEDT2011.pdf
  - Flip-flop (electronics) (SR, D, T and JK behaviour) | https://en.wikipedia.org/wiki/Flip-flop_(electronics)
  - Metastability (electronics) | https://en.wikipedia.org/wiki/Metastability_(electronics)
---

## Why this matters

The gates so far have no memory: their output depends only on their inputs right now. A chip has to remember: a count, the next instruction, the weights and partial sums inside an AI accelerator. This chapter builds memory from two gates, then the **flip-flop**, the one-bit store every chip is full of.

## What you will be able to do

- Trace how a latch remembers a bit, and why S = R = 1 is avoided.
- Tell a latch from a flip-flop on a waveform.
- Explain setup and hold times, metastability and the two-flip-flop fix.

## Two gates in a loop remember a bit

A NOR gate outputs 1 only when both its inputs are 0. Feed each NOR's output into the other's input and the pair holds its value: an **SR latch** (set–reset), a circuit that stores one bit. S = 1 sets Q to 1, R = 1 resets it to 0, and both at 0 hold. S = R = 1 is forbidden.

```figure
id: sr-latch-nor
kind: interactive
what: An SR latch from two cross-coupled NOR gates, R into the top gate and S into the bottom one, outputs Q and Q-bar, with the feedback wires crossing in the middle and every wire coloured by its value. S and R are clickable switches on the drawing; a four-row table (hold, set, reset, forbidden) beside it can also be clicked to apply a row. A waveform strip below records S, R, Q and Q-bar for the last eight input settings, and with S = R = 1 a button releases both together, which makes the simulated latch oscillate.
teaches: How feedback stores a bit, which inputs set and reset it, and why the 1, 1 input is avoided.
```

<details class="more"><summary>More detail: the equations, why 1, 1 is forbidden, and the NAND version</summary>

Two inverters in a loop already store a bit: Q = 1 with the other node at 0, or the reverse. Each holds the other in place for as long as there is power. This is a **bistable** circuit. A third balance point, with both nodes near the middle of the supply, is unstable, like a ball on a hilltop; it comes back under metastability below.

Replacing each inverter with a two-input NOR gives a way in: Q = NOR(R, Q̄) and Q̄ = NOR(S, Q).

| S | R | Next state |
|---|---|---|
| 0 | 0 | **hold**: Q keeps its previous value |
| 1 | 0 | **set**: Q = 1 |
| 0 | 1 | **reset**: Q = 0 |
| 1 | 1 | **forbidden**: Q = Q̄ = 0, so they are no longer opposites |

The trouble with 1, 1 comes when you leave it. If S and R return to 0 together, both gates see two zeros and try to go to 1, then each makes the other fall, and so on. In a simulation where every gate has exactly one unit of delay, the latch oscillates for ever (the drawing shows this). Real gates are never exactly equal, so the latch falls into 0 or 1 at random, or, if the race is close, goes metastable. The fix is to design the logic so S and R are never 1 together.

**A worked trace.** Start with Q = 0 and apply (S, R) = 00, 10, 00, 01, 00. Hold at 0; set, Q̄ = NOR(1, 0) = 0 then Q = NOR(0, 0) = 1; hold, Q stays 1 although S has gone; reset, Q = 0; hold at 0.

Built from NAND gates, the roles invert: the inputs are active low (S̄ and R̄), 11 holds and 00 is forbidden.

</details>

## A D latch is open while its enable is high

Put two AND gates in front of the SR latch and you get a **D latch**, with a data input D and an **enable** input EN. While EN = 1 the latch is **transparent**: Q copies D. While EN = 0 it holds, whatever D does.

```figure
id: d-latch-gated
kind: interactive
what: A gated D latch drawn as D and EN switches feeding an inverter and two AND gates (S = D and EN, R = (not D) and EN) into an SR latch block with outputs Q and Q-bar; every wire is coloured by its value and S and R carry value tags. D and EN are clicked on the drawing. A strip below records D, EN and Q for the last ten clicks, with the steps where EN = 1 shaded as latch open, and a status line says whether Q is copying D or holding.
teaches: While its enable is high a D latch is transparent and Q follows D; while the enable is low it holds, and its wiring makes S = R = 1 impossible.
```

<details class="more"><summary>More detail: why the forbidden input cannot happen, and racing latches</summary>

S = D·EN and R = D̄·EN. Because R gets the opposite of D, S and R can never both be 1, so the forbidden input is removed by construction. A NAND-only version needs four NAND gates: two to gate the inputs and two for the latch.

A latch is **level-sensitive**: for as long as its enable is 1, any change at D passes through. If several latches in a row are open at the same time, data can race through all of them in one go, and the circuit behaves like logic with a loop instead of a memory. That is the reason for the flip-flop in the next lesson.

</details>

## A flip-flop only looks at the clock edge

A **flip-flop** copies D to Q only at the clock's **rising edge**, the instant the clock steps from 0 to 1, and ignores D the rest of the time. Drag D's changes and compare it with a D latch whose enable is the clock.

```figure
id: latch-vs-flipflop
kind: interactive
what: Waveforms on one time axis with four rising clock edges, numbered and marked by dashed lines. Rows from the top: CLK, D (four changes with orange handles that can be dragged left and right), the Q of a D latch whose enable is CLK, and the Q of a positive-edge D flip-flop. The latch row is shaded while CLK is high (latch open); circles on D mark the value the flip-flop takes at each edge. A toggle adds a master latch row, open while CLK is low, and relabels the flip-flop row as the slave. Read-outs count how often each Q changed.
teaches: A latch passes every change of D while its enable is high, while a flip-flop takes D only at the rising edge and holds it for the whole cycle; two latches open on opposite clock halves make the flip-flop.
```

<details class="more"><summary>More detail: two latches back to back make a flip-flop</summary>

The classic **master-slave** flip-flop is two D latches in a row with opposite enables. The master is open while CLK = 0; the slave, which reads the master, is open while CLK = 1.

- While CLK = 0 the master follows D and the slave holds, so Q does not change.
- At the rising edge the master closes on the value D had at that instant, and the slave opens and copies it to Q.
- While CLK = 1 the master is closed, so changes at D are ignored.

The two latches are never open at the same time, so there is never a straight path from D to Q. The figure's model checks that the master-slave pair gives exactly the flip-flop's output for 200 random D patterns. Real flip-flop cells use cleverer transistor circuits, but this is the standard way to understand them.

Most designs use flip-flops because every state change then happens at one instant, which makes timing easy to check. Latches appear where area or timing tricks matter, and inside clock-gating cells. An unintended latch in a hardware description is a classic bug.

**A worked trace.** A flip-flop starts at Q = 0 and sees D = 1, 1, 0, 0, 1 just before edges 1 to 5, with a short pulse on D halfway between edges 3 and 4. Q after each edge: 1, 1, 0, 0, 1. The pulse is never at an edge, so it is never seen.

</details>

## D must sit still around the edge

A real flip-flop needs D steady for a short **setup time** before the edge and a **hold time** after it. Q then changes after a short delay, the **clock-to-Q** time. For the 74HC74 chip at 4.5 V these are 20 ns, 0 ns and about 20 ns.

```figure
id: dff-timing-window
kind: interactive
what: A timing diagram for a positive-edge D flip-flop with the SN74HC74 numbers. CLK rises at 0 ns; D has two edges that can be dragged (starting at −25 ns and +30 ns); Q follows 20 ns after the edge, marked tcq. A shaded window from −20 ns to 0 ns, with brackets tsu = 20 ns and th = 0 ns, says keep D still here. Dragging D's rising edge into the window turns Q into a hatched unknown with a fan of lines that settle late to 0 or 1, labelled setup violation: Q may be wrong or metastable.
teaches: Where the setup and hold window sits around the clock edge, what clock-to-Q measures, and what the datasheet numbers look like on a diagram.
```

<details class="more"><summary>More detail: the datasheet numbers, and why hold time matters</summary>

From the SN74HC74 datasheet at V<sub>CC</sub> = 4.5 V and 25 °C:

| Parameter | Value |
|---|---|
| Setup time, data before CLK↑ (t<sub>su</sub>) | 20 ns minimum |
| Hold time, data after CLK↑ (t<sub>h</sub>) | 0 ns minimum |
| Clock pulse duration, high or low (t<sub>w</sub>) | 16 ns minimum |
| Clock to Q or Q̄ propagation delay (t<sub>pd</sub>) | 20 ns typical, 35 ns maximum |
| Clock frequency | up to 31 MHz guaranteed (50 MHz typical maximum) |

Setup and hold are *requirements* on whatever drives D; clock-to-Q is a *delay* of the flip-flop. Inside the master latch, setup is the time D needs to get through its input gates before the latch closes, and hold is how long D must wait until it has fully closed. In modern chips these times are a small fraction of a nanosecond and depend on the edges' speed, the load and the process, so timing tools read them from tables.

**Chaining two.** Connect Q of one 74HC74 to D of another on the same clock. In the worst case the new value leaves the first 35 ns after the edge and must be steady 20 ns before the next one, so the period must be at least 35 + 20 = 55 ns, about 18 MHz. That is below the 31 MHz clock limit, which the datasheet says "refers specifically to the triggering waveform", not to a chain of parts. The next chapter turns this sum into a general method.

**Why hold matters.** In a chain, the second flip-flop must capture the first one's *old* value. The new value arrives clock-to-Q after the edge; if that is shorter than the second flip-flop's hold time (plus any lateness of its clock), the new value slips in and the data jumps two stages in one cycle. Slowing the clock does not fix this.

</details>

## Too close to the edge: metastability

If D changes inside that window, the flip-flop can hang between 0 and 1 for a while before it falls to one side. This is **metastability**. It always ends, but nobody can say when; the longer you wait, the less likely it is still undecided.

```figure
id: metastability-resolution
kind: interactive
what: Two panels. Left, the voltage difference between the two latch nodes on a log axis (1 pV to 1 V) against time (0 to 400 ps), with straight lines for starting differences of 100 mV, 1 mV, 1 µV and 1 pV, all with the same slope set by tau = 10 ps; an orange dot drags the starting difference and a read-out shows when it reaches the legal level. Right, the mean time between failures (MTBF, log axis from 1 s to 10^40 s, with lines for a minute, a year and the age of the universe) against the resolution time S from 0 to 1.2 ns for tau = 10 ps, TW = 20 ps, FC = 1 GHz and FD = 100 MHz; an orange dot drags S. A toggle adds the curve for tau = 20 ps.
teaches: A metastable latch settles exponentially fast on average but with no upper limit, and a little more waiting time makes failures enormously rarer.
```

<details class="more"><summary>More detail: why it happens, and the MTBF formula</summary>

A latch is a pair of gates that amplify each other, and the middle voltage is a balance point of that loop, an unstable one. Near it, the difference ΔV between the two nodes grows as ΔV(t) = ΔV₀·e<sup>t/τ</sup>, where **τ** is a time constant of the latch. The smaller the start ΔV₀, the longer it takes to reach a legal level, and ΔV₀ depends on exactly when D changed and on noise, which nobody controls. The chance that a metastable latch is still undecided after time t is e<sup>−t/τ</sup>. Ginosar notes that the output most likely looks like a clean 0 or 1 and may change again later than the normal clock-to-Q.

**It cannot be eliminated.** Whenever an input can change at any moment relative to a clock, some changes land in the window. You can only make failures rare. With T<sub>W</sub> the width of the window, F<sub>C</sub> the clock frequency, F<sub>D</sub> the rate the input changes and S the time allowed to settle:

**MTBF = e<sup>S/τ</sup> / (T<sub>W</sub> · F<sub>C</sub> · F<sub>D</sub>)**

Ginosar's example for a 28 nm process: τ = 10 ps, T<sub>W</sub> = 20 ps, F<sub>C</sub> = 1 GHz, F<sub>D</sub> = 100 MHz. The entry rate is 20×10<sup>−12</sup> × 10<sup>9</sup> × 10<sup>8</sup> = 2×10<sup>6</sup> per second.

| Resolution time S | e<sup>S/τ</sup> | MTBF |
|---|---|---|
| 0.2 ns | e<sup>20</sup> | about 4 minutes (243 s) |
| 0.3 ns | e<sup>30</sup> | about 62 days |
| 0.5 ns | e<sup>50</sup> | about 8 × 10<sup>7</sup> years |
| 1.0 ns | e<sup>100</sup> | about 4 × 10<sup>29</sup> years |

Each extra τ·ln 10 ≈ 23 ps multiplies the MTBF by ten. Doubling τ to 20 ps, which the tutorial says can happen at low supply voltage or extreme temperature (τ may grow by orders of magnitude), cuts the 1 ns figure to about 8 × 10<sup>7</sup> years. These numbers illustrate the formula; they are not typical values for any process.

</details>

## Two flip-flops in a row: a synchroniser

A signal from outside, such as a button, can change at any moment, so sometimes it hits the window. Pass it through two flip-flops on the same clock: the second waits a whole cycle for the first to settle. This pair is a **synchroniser**.

```figure
id: synchroniser-two-flops
kind: interactive
what: A button with no clock feeds flip-flop FF1, whose output feeds FF2, both on one clock wire, and FF2 feeds the rest of the chip. Below, waveforms for CLK (five numbered rising edges), the button, FF1 Q and FF2 Q, with a shaded window around each edge. The button's step can be dragged; inside a window the window turns red and FF1 shows a hatched hang before settling to 0 or 1 (chosen with a control). FF2 always rises cleanly, one or two cycles after the edge the step met.
teaches: The second flip-flop gives the first a whole clock period to settle, so the rest of the chip sees a clean value, sometimes one cycle later.
```

<details class="more"><summary>More detail: what it guarantees, and what it does not</summary>

Ginosar's tutorial lists every case: FF1 may catch the change, miss it, or hang and settle either way. In all of them FF2 rises one or two cycles after the input, and it is never metastable, except once every MTBF. A synchroniser trades the analogue uncertainty of metastability for a digital one: one cycle late, or two.

It fails only when FF1 hangs for about a full clock period, which the MTBF formula covers with S close to one period. The tutorial also warns to place the two flip-flops close together, because wire delay between them eats into S, and that feeding one outside signal into two separate synchronisers is dangerous: one may settle to 1 while the other settles to 0. Signals that cross between two clocks get the full treatment in the next chapter.

</details>

## A register is flip-flops sharing one clock

A **register** is N flip-flops whose clock inputs are wired together, so all N bits load on the same edge and hold until the next one. A 32-bit register is 32 flip-flops on one clock wire.

```figure
id: register-4bit
kind: interactive
what: Four D flip-flops side by side, bits 3 to 0, each with a clickable D switch above and its Q value below, and one clock wire running under all four to their clock pins. Clicking the clock wire (or its button) sends one rising edge, which flashes along the wire and loads all four Q bits at once. Read-outs show D and Q in binary and hex and the number of edges sent; a note says whether Q already equals D or is waiting for the edge.
teaches: A register stores a multi-bit number: all bits load together at one clock edge and hold in between, whatever D does.
```

<details class="more"><summary>More detail: enable, reset, shift registers and other flip-flops</summary>

**Enable.** To load only on some cycles, put a 2:1 multiplexer in front of each D: D = EN ? new : Q. With EN = 0 the flip-flop reloads its own value. Stopping the clock instead (clock gating) saves power and is covered in the next chapter.

**Reset.** A **synchronous reset** is logic in front of D that forces 0 at the next edge. An **asynchronous reset** acts on the flip-flop at once, whatever the clock does. The SN74HC74 has active-low PRE (preset) and CLR (clear) pins that override the clock; with both low the datasheet lists both outputs high and calls this "nonstable", as it does not persist when the pins are released, the same problem as S = R = 1. Releasing an asynchronous reset near a clock edge can cause metastability.

**Shift register.** Chain the flip-flops, each Q to the next D, on one clock. At every edge each bit moves one place. Shifting in 1, 0, 1, 1, 0, 0, 0, 0 into stages Q0 to Q3:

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

Each stage captures its neighbour's *old* value, which works because Q changes only clock-to-Q after the edge. Shift registers turn serial data into parallel and back, and delay a signal by a set number of cycles.

**T and JK.** A **T (toggle)** flip-flop flips its output at each edge when T = 1: D = Q ⊕ T. With T = 1 it halves the clock frequency, a use the SN74HC74 datasheet lists ("divide a clock signal by 2 or 4"). A **JK** flip-flop holds (00), sets (10), resets (01) or toggles (11). Modern designs use D flip-flops with logic in front, since every other type can be made that way.

**In AI chips.** A systolic array keeps weights and partial sums in registers inside each unit; a pipeline is logic cut into stages by registers. Every flip-flop is clocked, so unless its clock is gated it uses power even when its value does not change.

</details>

## Common mistakes

- **Mixing up latch and flip-flop.** A latch passes D through for as long as its enable is 1; a flip-flop takes D only at the rising edge.
- **Letting S and R both be 1.** Releasing them together leaves Q unpredictable.
- **Changing D right at the edge.** Inside the setup and hold window, Q may be wrong or metastable.
- **Feeding a button straight into the logic.** Pass any outside signal through a synchroniser first.
- **Expecting the new value at once.** Q changes clock-to-Q after the edge, and the next flip-flop takes it at the following edge.

## Check yourself

<details><summary>1. A NOR SR latch holds Q = 1. You set R = 1, then return R to 0. What is Q now, and why does it stay that way?</summary>

R = 1 resets the latch: Q = 0, Q̄ = 1. When R returns to 0 both inputs are 0, which is hold, and the loop keeps Q = 0 because each gate's output holds the other in place. It stays 0 until S = 1.
</details>

<details><summary>2. A D latch has EN = 0 and Q = 0. D goes 0 → 1 → 0, and then EN goes to 1. What does Q do?</summary>

Nothing. While EN = 0 the latch is closed, so the pulse on D is ignored. When EN goes to 1 the latch opens and copies D, which is 0 by then, so Q stays 0 throughout.
</details>

<details><summary>3. A clock is high from 0 to 10 and from 20 to 30, with rising edges at 0 and 20. D is 0, goes to 1 at time 5 and back to 0 at time 15. Sketch Q for a D latch enabled by the clock, and for a rising-edge flip-flop.</summary>

Latch: open from 0 to 10, so Q rises to 1 at 5. It closes at 10 holding 1, and stays 1 while D falls at 15. It opens at 20, copies D = 0, and Q falls to 0.

Flip-flop: at the edge at 0, D = 0; at the edge at 20, D = 0. Q stays 0 the whole time. The pulse on D never sits at a rising edge.
</details>

<details><summary>4. A 74HC74 at 4.5 V gets a rising clock edge at t = 100 ns. By when must D be steady? D then changes at t = 110 ns: is that allowed? When does Q show the new value, typically?</summary>

Setup is 20 ns, so D must be steady by 80 ns. Hold is 0 ns, so a change at 110 ns, after the edge, is fine. Q changes about 20 ns after the edge, around t = 120 ns.
</details>

<details><summary>5. Why does a synchroniser use two flip-flops instead of one?</summary>

The first flip-flop may go metastable when the outside signal changes inside its window. The second samples the first only at the next edge, a whole clock period later, by when the first has almost always settled. So the rest of the chip sees a clean 0 or 1, possibly one cycle late. With one flip-flop the logic could read a value that is still undecided.
</details>

<details><summary>6. A 16-bit register: how many flip-flops, and how many clock wires? D changes three times between two edges. What does Q show?</summary>

Sixteen flip-flops sharing one clock wire. Q keeps its old value between the edges and, at the next edge, takes whatever D is just before it; the earlier changes are never seen.
</details>

<details><summary>Challenge (uses More detail): 7. In the master-slave flip-flop the master is open while CLK = 0. D = 1 for a long time, falls to 0 while CLK = 1, and returns to 1 before CLK falls. What does Q do?</summary>

While CLK = 1 the master is closed and holds the 1 it had at the rising edge, so the short change of D is ignored and the slave keeps copying 1. Q stays 1. D is only looked at again at the next rising edge.
</details>

<details><summary>Challenge (uses More detail): 8. A synchroniser has τ = 10 ps, T<sub>W</sub> = 20 ps, F<sub>C</sub> = 500 MHz and F<sub>D</sub> = 50 MHz. How long must the settling time S be for an MTBF of at least 100 years?</summary>

The entry rate is 20×10<sup>−12</sup> × 5×10<sup>8</sup> × 5×10<sup>7</sup> = 0.5 per second. 100 years ≈ 3.16×10<sup>9</sup> s. We need e<sup>S/τ</sup> ≥ 3.16×10<sup>9</sup> × 0.5 = 1.58×10<sup>9</sup>, so S/τ ≥ ln(1.58×10<sup>9</sup>) ≈ 21.2 and S ≥ 212 ps. A 2 ns clock period gives far more; in practice you keep a large margin, because τ varies.
</details>

## Go deeper

**Build it.** Make an SR latch from two NOR gates of a 74HC02 with two push buttons, then press both and let go. Wire a 74HC74 as a divide-by-2 (D to Q̄) and look at the output on an oscilloscope.

**Read.** Ginosar's *Metastability and Synchronizers: A Tutorial* (in the sources) is short and clear. In the SN74HC74 datasheet, find the function table and the timing requirements. *Digital Design: Principles and Practices* by John F. Wakerly covers every latch and flip-flop type.

**Next chapter:** clocks and timing, where clock-to-Q, logic delay and setup add up to a chip's top speed.
