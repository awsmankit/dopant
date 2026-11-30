---
title: Counters and state machines
summary: How a register plus an adder makes a counter, how a register plus two blocks of logic makes a finite state machine, Moore versus Mealy, how many flip-flops a machine needs, and the LFSR.
level: intermediate
minutes: 20
format: lessons
prerequisites: [clocks-and-timing]
needs:
  - a flip-flop copies D to Q at the clock edge, and a register is a row of them | latches-flip-flops
  - AND, OR, NOT and XOR gates | boolean-algebra-combinational
  - binary numbers, and an adder that adds two of them | binary-arithmetic-number-formats
  - logic must settle before the next clock edge | clocks-and-timing
reviewed: 2026-11-29
sources:
  - State Machine Coding Styles for Synthesis (Cummings, SNUG 1998) | https://www.csee.umbc.edu/~ameyk1/CummingsSNUG1998SJ_FSM.pdf
  - Efficient Shift Registers, LFSR Counters, and Long Pseudo-Random Sequence Generators (Alfke, XAPP052, 1996) | https://docs.amd.com/v/u/en-US/xapp052
  - Vivado Design Suite User Guide Synthesis UG901 v2025.1 (FSM encoding and FSM_SAFE_STATE) | https://www.ecs.csun.edu/~smirzaei/docs/ece524/ug901-vivado-synthesis-en-us-2025.1.pdf
  - Counters (class notes, IIT (ISM) Dhanbad) | https://people.iitism.ac.in/~sarun/notes/phc504/12_counters.html
  - Linear-feedback shift register | https://en.wikipedia.org/wiki/Linear-feedback_shift_register
---

## Why this matters

Chips do things in order: fetch, wait, write, signal done. A **counter** counts clock ticks. A **finite state machine (FSM)** remembers which step it is on and picks the next one. Together they are the control logic of every chip, AI accelerators included.

## What you will be able to do

- Build a counter from a register and an adder, and say when it wraps.
- Split any state machine into its three parts, and tell Moore from Mealy.
- Count the flip-flops a machine needs, and say what a linear-feedback shift register (LFSR) does.

## A counter is a register plus an adder

A **register** (a row of flip-flops on one clock) holds the count. An **adder** works out count + 1, and each clock edge loads it back. n flip-flops hold 2ⁿ states, so the count runs 0 to 2ⁿ − 1, then **wraps** to 0.

```figure
id: counter-register-adder
kind: interactive
what: A register of 3 flip-flops (Q2 Q1 Q0) whose output, labelled Q, feeds a "+ 1" adder; the adder's sum loops back over the top into the register, labelled with the next count. A clock-edge button under the register loads it. The adder's carry out drops away below it, turning red at the top count. On the right, a ring of all 2ⁿ states (8 for 3 flip-flops) with the current one lit and the step from the top value back to 0 marked "wrap". Buttons on the register add or remove a flip-flop (1 to 4); clicking a flip-flop flips its bit and clicking a ring state loads it.
teaches: A counter is a register feeding an adder that feeds it back. n flip-flops give 2ⁿ states, and at the top value the carry has no flip-flop to go to, so the count wraps to 0.
```

<details class="more"><summary>More detail: inside the adder, ticks and ripple counters</summary>

**Inside the adder.** Bit i flips when all the bits below it are 1, so each flip-flop's input is Q<sub>i</sub> XOR (Q<sub>0</sub> AND … AND Q<sub>i−1</sub>). That AND chain is the adder's carry path: it grows with the width and sets the fastest clock a wide counter can use. All the flip-flops share one clock, so this is a **synchronous counter**.

**Options.** An **enable** input lets the count advance only when it is 1. **Up/down** adds or subtracts 1. **Load** puts a given value in the register, such as the start of a timer. A **modulo-N** counter counts 0 to N − 1 and then returns to 0: it compares the count with the **terminal count** N − 1, and needs ⌈log₂ N⌉ bits.

**Ticks.** A modulo-N counter makes a one-cycle pulse every N clocks. For a 1 Hz tick from a 100 MHz clock, N = 100 000 000. 2<sup>26</sup> = 67 108 864 is too small and 2<sup>27</sup> = 134 217 728 is enough, so the counter needs 27 bits, with terminal count 99 999 999 (hexadecimal 5F5E0FF). Use the tick as a **clock enable** for logic that stays on the fast clock. Do not use it as a clock: that creates a new clock domain, with all the problems of the clocking chapter.

**Ripple counters.** Here only the first flip-flop sees the clock; each later one is clocked by the output of the one before. It needs no AND gates, but each stage adds its own delay, and the output passes through wrong values on the way. Going from 0111 to 1000 it shows 0110, 0100 and 0000 first, which a circuit watching for a value can mistake for a real count. With an *assumed* 0.5 ns per stage, a 16-bit ripple counter takes 16 × 0.5 = 8 ns to settle. The class notes in the sources put it the same way: ripple counters settle cumulatively, synchronous ones in one flip-flop delay "at the price of increased hardware". Use synchronous counters in new designs.

</details>

## A state machine is a register plus two blocks of logic

A **finite state machine (FSM)** is a counter whose next step depends on inputs. Its **state register** holds the current state, **next-state logic** works out the next one from the state and the inputs, and **output logic** makes the outputs. Only the register remembers, and it changes only at a clock edge.

```figure
id: fsm-block-diagram
kind: interactive
what: The standard FSM block diagram running the chapter's 1011 detector. A clickable input x enters a "next-state logic" box, which also receives the state fed back from the "state register" box and shows the next state it has worked out. The register shows the current state and its flip-flops (2 for the Mealy version, 3 for the Moore version) and has a clock-edge button. The register's output also feeds an "output logic" box that shows z. A dashed wire from x to the output logic can be clicked to connect it (Mealy) or cut it (Moore). A strip underneath records x and z for each clock cycle.
teaches: The three parts of every FSM, that only the register remembers and only changes at a clock edge, and that the wire from the inputs to the output logic is the only difference between Mealy and Moore.
```

<details class="more"><summary>More detail: timing, state tables, reset and handshakes</summary>

**Timing.** The state register is the only memory; everything else is ordinary logic. So the rule from the clocking chapter applies: the register's clock-to-Q delay, plus the delay through the next-state logic, plus setup time, must fit in one clock period.

**State tables.** A **state table** lists the same facts as a state diagram, one row per state and input: current state, input, next state, output. Two rules make it correct. Every state needs a next state for every input combination, even if it is "stay here". And exactly one transition must be true at a time, because the register can load only one next state.

**Reset.** Always reset the state register to a defined state. A machine with no reset state cannot be simulated or tested.

**Handshakes.** Control between two blocks is often a small FSM. A minimal start/done handshake has three states. In IDLE the worker waits for start = 1. In BUSY it works and raises done when finished. In DONE it holds done = 1 until it sees start = 0, then returns to IDLE; without that last rule, a start held high would look like a second request. This is an example, not a standard protocol. The valid/ready handshake of real on-chip buses is also a small FSM on each side. The control unit of a processor that takes several cycles per instruction steps through fetch, decode, execute and write-back states, and the CPU chapters return to it.

</details>

## Moore and Mealy answer at different times

**Moore** outputs depend on the state only; **Mealy** outputs depend on the state and the inputs. Both machines here spot the bits 1011 in a stream. Mealy answers during the final 1; Moore needs a fifth state and answers one clock later.

```figure
id: seq-detector-state-diagrams
kind: interactive
what: Two state diagrams side by side for the overlapping 1011 detector, fed the same bits. Left, Mealy: four circles S0, S1, S10, S101 with arrows labelled input/output; the only arrow with output 1 is S101 to S1 on input 1. Right, Moore: five circles with the output inside each (z=1 only in S1011), arrows labelled by input only. The learner feeds each bit by clicking an arrow leaving the highlighted state, or the 0 and 1 buttons; both current states light up, and a trace underneath lists the input, both states and both outputs for each cycle.
teaches: How to read arrows labelled input/output versus outputs written inside states, that the Moore machine needs one more state, and that its output comes one clock after the Mealy output.
```

<details class="more"><summary>More detail: designing the detector, and reading a state diagram</summary>

**Specification.** A serial input x arrives one bit per clock. Output z must be 1 when the last four bits are 1011. Overlaps count: 1011011 has two matches.

**States.** Each state remembers the longest end of the input so far that is also a start of 1011: S0 (nothing useful), S1 (last bit 1), S10, S101, and for Moore S1011 (match found). After a failed or finished match, fall back to the longest part that still fits. From S101 an input 0 leaves 1010, whose useful end is 10, so go to S10. From the Moore S1011, 1 goes to S1 and 0 goes to S10.

**Mealy table**, encoded S0 = 00, S1 = 01, S10 = 11, S101 = 10, with state bits (a, b):

| a b | x = 0: next, z | x = 1: next, z |
|---|---|---|
| 00 (S0) | 00, 0 | 01, 0 |
| 01 (S1) | 11, 0 | 01, 0 |
| 11 (S10) | 00, 0 | 10, 0 |
| 10 (S101) | 11, 0 | 01, **1** |

With ¬ for NOT, ⊕ for XOR, · for AND and + for OR: **a<sub>next</sub> = ¬x·(a ⊕ b) + a·b·x**, **b<sub>next</sub> = (a ⊕ b) + ¬a·x**, **z = a·¬b·x**. All eight rows were checked against these equations by script: two flip-flops and a handful of gates.

**Trace** for the input 0 1 0 1 1 0 1 1 1 0 1 1, states shown during each cycle:

| Cycle | x | Mealy state | Mealy z | Moore state | Moore z |
|---|---|---|---|---|---|
| 1 | 0 | S0 | 0 | S0 | 0 |
| 2 | 1 | S0 | 0 | S0 | 0 |
| 3 | 0 | S1 | 0 | S1 | 0 |
| 4 | 1 | S10 | 0 | S10 | 0 |
| 5 | 1 | S101 | **1** | S101 | 0 |
| 6 | 0 | S1 | 0 | S1011 | **1** |
| 7 | 1 | S10 | 0 | S10 | 0 |
| 8 | 1 | S101 | **1** | S101 | 0 |

The overlapping match ending at cycle 12 is seen in cycle 12 by the Mealy machine and cycle 13 by the Moore machine.

| | Moore | Mealy |
|---|---|---|
| Output depends on | state | state and inputs |
| Output changes | only after a clock edge | as soon as an input changes |
| Number of states | often more | often fewer |
| Risk | none special | an input glitch can pass straight to the output |

Neither is better. If the next block samples your output on the next clock edge, a Mealy output that settles in time is fine and a cycle faster. If the output drives something without a clock, such as a pin on a board, use a Moore output, or one taken straight from a flip-flop.

**Reading a state diagram.** (1) Find the reset arrow: that is where the machine starts. (2) Arrows labelled input/output (1/0) mean Mealy; outputs written inside circles mean Moore. (3) Many diagrams leave out "stay here" loops; the table must still define them. (4) Walk a short input from reset, writing the state and output each clock. (5) For each circle, the outgoing conditions must cover every input exactly once. (6) Count the states and work out the flip-flops and the unused codes.

</details>

## A traffic light is a state machine plus a counter

Four states loop in order: north-south (NS) green, NS yellow, east-west (EW) green, EW yellow. A down counter times each one, and the state moves on only when it reaches 0. The lights depend on the state alone: a Moore machine.

```figure
id: traffic-light-fsm
kind: interactive
what: A state diagram with four circles in a loop, NSG (ab = 00), NSY (01), EWG (11), EWY (10), each showing its north-south and east-west lights. Arrows between them are labelled "expired"; each circle has a self-loop labelled "not expired" with its duration (5, 2, 5, 2 ticks). In the middle, a tick counter with a tick button shows the count and whether it has expired. On the right, the state bits a and b and two traffic lights driven by the output equations. Underneath, the 14 seconds of one cycle, which can be clicked to jump.
teaches: How a state machine and a counter cooperate: the counter measures time, the FSM decides what comes next.
```

<details class="more"><summary>More detail: encoding, timer and outputs</summary>

**Specification.** A 1 Hz tick is used as an enable. North-south (NS) is green for 5 s, then yellow for 2 s, then east-west (EW) green 5 s and yellow 2 s, and repeat. This is simplified: a real controller adds an all-red gap, sensors and pedestrian phases.

**Encoding.** Four states need two flip-flops (a, b), assigned so each step changes one bit: NSG = 00, NSY = 01, EWG = 11, EWY = 10. Moving on is a = b, b = ¬a, which sends 00 to 01 to 11 to 10 and back to 00.

**Timer.** A down counter t is loaded with duration − 1 when the state changes (4 for green, 1 for yellow) and counts down each tick. *expired* means t = 0. Next state: **a<sub>next</sub> = expired ? b : a**, **b<sub>next</sub> = expired ? ¬a : b**.

**Outputs.** NS red = a, EW red = ¬a, NS green = ¬a·¬b, NS yellow = ¬a·b, EW green = a·b, EW yellow = a·¬b. NS and EW can never both be green or yellow, because one group uses a and the other ¬a. A script run gives NSG ×5, NSY ×2, EWG ×5, EWY ×2: a 14 s cycle.

**One-hot version.** One flip-flop per state, four in all, and no decoding: each light is read straight from flip-flops (NS red = EWG OR EWY). Each flip-flop's next value is "I was set and not expired, or my predecessor was set and expired".

</details>

## k flip-flops hold up to 2ᵏ states

To build a machine, each state gets a binary code, its **state encoding**. k flip-flops hold up to 2ᵏ codes, so 5 states need 3 flip-flops and leave 3 codes unused. **One-hot** encoding uses one flip-flop per state instead. A glitch can still land in an unused code, so send every unused code back to reset.

```figure
id: state-encoding-flip-flops
kind: interactive
what: A row of state circles (2 to 16, starting at 5) ending in an orange drag handle; dragging it adds or removes states. Below, the flip-flops the machine needs, and for binary encoding a grid of every code those flip-flops can hold, with each state's code labelled and the unused codes hatched in red. Clicking an unused code explains that a safe design sends it to the reset state S0. In one-hot mode there is one flip-flop under each state, and a bar drawn to scale compares the used codes with all 2ᴺ codes.
teaches: k flip-flops hold up to 2ᵏ states, so one more state can cost a whole flip-flop; binary uses the fewest flip-flops, one-hot uses more but simpler logic; and every encoding leaves unused codes that need a defined next state.
```

<details class="more"><summary>More detail: encodings, Gray, ring and Johnson counters</summary>

**The common encodings** (as listed by Cummings): **binary**, ⌈log₂ N⌉ flip-flops for N states; **Gray**, codes chosen so states joined by an arrow differ in one bit; **one-hot**, one flip-flop per state, where checking "am I in state S?" is reading one bit; **Johnson**, below. Binary needs decoding logic on both sides of the register; one-hot needs more flip-flops but shallow logic. In an FPGA (field-programmable gate array, a chip whose logic you configure), every logic cell comes with a flip-flop, so one-hot is attractive: the Vivado synthesis guide (UG901 v2025.1) makes it the default for machines of up to 32 states and calls it "usually a good choice for optimizing speed or reducing power dissipation". In a custom chip a flip-flop is far larger than a NAND gate, so try both.

**Unused codes.** 5 states leave 8 − 5 = 3 codes in binary and 32 − 5 = 27 in one-hot. A power-up glitch, a bad reset or a flipped bit can land the machine there. If the next-state logic treated those codes as "don't care", the machine can wander or lock up. Define the next state for every code, or ask the tool to: UG901's `FSM_SAFE_STATE` attribute adds logic that detects an illegal state and returns to a known one.

**Gray counters.** Consecutive Gray codes differ in exactly one bit: 000, 001, 011, 010, 110, 111, 101, 100, and back to 000. Binary to Gray is g = b XOR (b >> 1); back again is a running XOR from the top bit down. A Gray counter is the standard pointer for passing a count between clock domains: sampled mid-change, a one-bit change reads as the old or the new value, never a stray code. The wrap is only one bit for 2ⁿ codes; for other even lengths, take a centred section, such as the Gray codes of 3 to 12 for N = 10 (0010 … 1010), which also closes with one bit (checked by script).

**Ring and Johnson counters.** A **ring counter** is a shift register whose last output feeds the first: 1000, 0100, 0010, 0001. A **Johnson counter** feeds back the *inverted* last output: 0000, 1000, 1100, 1110, 1111, 0111, 0011, 0001, so 2n = 8 states from 4 flip-flops, as the class notes state, and any state is recognised from two neighbouring bits. Both leave codes unused. Following the 4-bit Johnson rule from all 16 codes finds two separate 8-state loops; the other one (0010, 1001, 0100, 1010, 1101, 0110, 1011, 0101) never joins the legal loop. Reset the register to a legal value, or add logic that forces it back.

</details>

## An LFSR counts with one XOR gate

A **linear-feedback shift register (LFSR)** shifts its bits along one place each clock and feeds back the XOR of two of them. With the right pair, the **taps**, an n-bit LFSR visits all 2ⁿ − 1 non-zero patterns before repeating. All zeros is a trap: 0 XOR 0 = 0, so it never leaves.

```figure
id: lfsr-4bit-schematic
kind: interactive
what: Four D flip-flops Q1 to Q4 on one shared clock, each Q feeding the next D, with an XOR gate on Q4 and Q3 feeding back into D1; every wire is coloured by its value. A clock-edge button shifts once. On the right, the 15 states starting at 0001 (read Q4Q3Q2Q1) arranged in a ring with the current one lit, and below, the 0000 lock-up state with a loop to itself. Clicking a flip-flop flips its bit; a switch swaps the XOR for an XNOR, which moves the lock-up state to 1111.
teaches: How little hardware a maximal-length LFSR needs, how the state sequence follows from the feedback, and what the lock-up state is.
```

<details class="more"><summary>More detail: the sequence, taps and uses</summary>

With taps on Q4 and Q3, as listed for n = 4 in Table 3 of Xilinx note XAPP052, new Q1 = Q4 XOR Q3 and each other stage takes the value of the one before. From 0001 (read Q4Q3Q2Q1) the states are 0001, 0010, 0100, 1001, 0011, 0110, 1101, 1010, 0101, 1011, 0111, 1111, 1110, 1100, 1000, then 0001 again: 15 = 2<sup>4</sup> − 1 states (generated by script). XAPP052 notes that an XNOR moves the lock-up state to all ones, handy where flip-flops power up as zeros.

The same table lists taps for maximal-length LFSRs up to 168 bits; for example n = 5 uses stages 5 and 3, and n = 8 uses 8, 6, 5 and 4 (a script confirmed the full period for n = 3 to 8). Take taps from a table: most choices do not give a maximal sequence. An LFSR has no carry chain, so it is small and fast, but its value is not a binary number you can compare or add.

LFSRs make cheap pseudo-random bits (test patterns, noise, the random bits that stochastic rounding needs), and are the core of CRC checkers, scramblers and built-in self-test. The output is predictable, so an LFSR is not a source of secure randomness.

</details>

## Common mistakes

- **Off by one clock.** A Moore output appears one clock after the input that caused it; a Mealy output appears in the same cycle.
- **Forgetting the wrap.** An n-bit counter holds 0 to 2ⁿ − 1. One more needs another flip-flop.
- **Counting flip-flops wrong.** 5 states need 3 flip-flops, not 2.
- **No reset.** The state register can then start in any code, including an unused one.
- **Leaving unused codes undefined.** A glitch can land there; send them back to reset.
- **Starting an LFSR at all zeros.** It stays there for ever.

## Check yourself

<details><summary>1. A counter has 5 flip-flops. How many states does it have, what is its highest count, and what comes after it?</summary>

2<sup>5</sup> = 32 states, so it counts 0 to 31. After 31 (11111) the adder gives 100000, which needs a sixth flip-flop. The carry is lost and the register loads 00000: the count wraps to 0.
</details>

<details><summary>2. In the three-part drawing of an FSM, the input changes halfway between two clock edges. Which parts change at once, and which waits?</summary>

The next-state logic changes at once, because it is just gates. In a Mealy machine the output logic, and so the output, changes at once too; in a Moore machine the output does not, because it sees only the state. The state register waits for the next clock edge, then loads the next state.
</details>

<details><summary>3. An FSM has 13 states. How many flip-flops does it need with binary codes, and how many codes are left unused? And with one-hot?</summary>

2<sup>3</sup> = 8 is too few and 2<sup>4</sup> = 16 is enough, so binary needs 4 flip-flops, leaving 16 − 13 = 3 unused codes. One-hot needs 13 flip-flops, which hold 2<sup>13</sup> = 8192 codes, so 8192 − 13 = 8179 are unused. Every one of them needs a defined next state.
</details>

<details><summary>4. You need a detector for two 1s in a row (overlaps count, so 111 gives two matches). How many states does a Mealy machine need, and a Moore machine? Which says z = 1 first?</summary>

Mealy: two states, S0 (last bit 0, or nothing yet) and S1 (last bit 1). On x = 1 from S1 it outputs 1 and stays in S1. Moore: three states, S0, S1 and S11 (output 1 inside it); from S11 a 1 stays in S11 and a 0 goes to S0. The Mealy machine says z = 1 during the second 1; the Moore machine one clock later.
</details>

<details><summary>5. A 5-bit maximal LFSR feeds back Q5 XOR Q3 into Q1, and the other bits shift up one place (Q1 to Q2, and so on). If Q5Q4Q3Q2Q1 = 11000, what is the next state, and how many states are in its full sequence?</summary>

New Q1 = Q5 XOR Q3 = 1 XOR 0 = 1. The others shift up: new Q5 = old Q4 = 1, new Q4 = old Q3 = 0, new Q3 = old Q2 = 0, new Q2 = old Q1 = 0. The next state is 10001. A maximal 5-bit LFSR has 2<sup>5</sup> − 1 = 31 states (all but 00000).
</details>

<details><summary>Challenge (uses More detail): 6. A board has a 12 MHz clock and you want a 1 ms tick. How many bits does the counter need, and what is its terminal count?</summary>

12 000 000 Hz × 0.001 s = 12 000 clocks. 2<sup>13</sup> = 8192 is too small and 2<sup>14</sup> = 16 384 is enough, so 14 bits. The counter runs 0 to 11 999, so the terminal count is 11 999, and the tick is 1 in the cycle where the count equals it.
</details>

<details><summary>Challenge (uses More detail): 7. Convert binary 0110 to Gray code, and Gray 1101 back to binary. Why does a Gray pointer help when it crosses a clock domain?</summary>

0110 XOR 0011 = 0101. Back again, top bit down: b3 = 1, b2 = 1 XOR 1 = 0, b1 = 0 XOR 0 = 0, b0 = 1 XOR 0 = 1, giving 1001. Only one bit changes per step, so a clock domain that samples the pointer mid-change reads either the old value or the new one, never a code from elsewhere in the sequence.
</details>

<details><summary>Challenge (uses More detail): 8. A 6-flip-flop Johnson counter powers up in a random state. What is the chance it starts in the legal sequence, and what should the design do?</summary>

There are 2<sup>6</sup> = 64 states and the legal loop has 2 × 6 = 12, so with every state equally likely the chance is 12/64 = 18.75 %. Following the feedback rule from every state gives six loops: five of 12 states and one of 4 (5 × 12 + 4 = 64), and the illegal ones never join the legal one. The design must reset the register to a legal value or add recovery logic.
</details>

## Go deeper

**Do it.** Write the 1011 detector and the traffic light as state tables on paper. After the Verilog and FPGA chapters, build them and compare the simulated waveforms with the trace in this chapter. Try binary and one-hot on the same machine and compare the resource reports.

**Read.** Clifford Cummings, *State Machine Coding Styles for Synthesis* (SNUG 1998): the FSM model, Moore and Mealy, encodings, and how to write each in Verilog. Peter Alfke's XAPP052 has the LFSR tap table. Harris and Harris, *Digital Design and Computer Architecture*, covers state machines and counters at textbook depth.

**Next.** The Verilog chapter writes these machines as code, and a processor's control unit is the same idea again.
