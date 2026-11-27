---
title: Counters and state machines
summary: How a register plus next-state logic becomes a finite state machine, how counters (binary, Gray, ring, Johnson, LFSR) are special cases, and how to design, encode and read both.
level: intermediate
minutes: 45
prerequisites: [clocks-and-timing]
reviewed: 2026-11-27
sources:
  - State Machine Coding Styles for Synthesis (Cummings, SNUG 1998) | https://www.csee.umbc.edu/~ameyk1/CummingsSNUG1998SJ_FSM.pdf
  - Efficient Shift Registers, LFSR Counters, and Long Pseudo-Random Sequence Generators (Alfke, XAPP052, 1996) | https://docs.amd.com/v/u/en-US/xapp052
  - Vivado Design Suite User Guide Synthesis UG901 v2025.1 (FSM encoding and FSM_SAFE_STATE) | https://www.ecs.csun.edu/~smirzaei/docs/ece524/ug901-vivado-synthesis-en-us-2025.1.pdf
  - Counters (class notes, IIT (ISM) Dhanbad) | https://people.iitism.ac.in/~sarun/notes/phc504/12_counters.html
  - Linear-feedback shift register | https://en.wikipedia.org/wiki/Linear-feedback_shift_register
---

## Why this matters

Every digital chip is a pile of combinational logic that computes, and registers that remember. The part that decides *what to do next* is a finite state machine (FSM): a small register that holds "where am I in the sequence" and logic that updates it every clock. An accelerator is full of them. One FSM walks a DMA engine through "fetch descriptor, issue read, wait for data, write to SRAM, signal done". Another sequences a systolic array through load weights, stream activations, drain results. A counter is the simplest FSM of all, and the loop nests of a tiled matrix multiply are counters chained together: when the inner counter wraps, it enables the outer one.

This chapter also builds the habit you need for the Verilog chapters that follow. Before you write any hardware description, you should be able to say how many flip-flops the design has, what the next-state function is, and what happens in the states you did not intend. A design you can draw as a state diagram and a table is a design you can write, simulate and debug.

It assumes you know what a D flip-flop does at a clock edge and what setup time, hold time and the critical path mean (the previous chapters). It uses no Verilog; the language comes next.

## What you will be able to do

- Draw an FSM as a register plus next-state logic plus output logic, and say whether it is a Moore or a Mealy machine.
- Read a state diagram and a state table, and turn either into flip-flops and gate equations.
- Choose between binary, Gray and one-hot state encoding, and count the flip-flops and illegal states each one creates.
- Design a counter of any modulus, size its width, and compute the terminal count for a given clock tick.
- Explain why a ripple counter is slow and glitchy, and why a Gray counter changes one bit per step.
- Build and check a small LFSR, and know what it is used for and where it fails.
- Design a sequence detector and a traffic-light controller from scratch, and check each with a trace.

## Core ideas

### The FSM model: state register, next-state logic, output logic

A **finite state machine** has a finite set of states, one of which is current. At each clock edge it moves to a next state that depends on the current state and on the inputs. In hardware this is three blocks, matching the block diagram in Cummings' paper:

1. A **state register**: n flip-flops that hold the current state, clocked together.
2. **Next-state logic**: combinational logic computing the next state from the current state and the inputs.
3. **Output logic**: combinational logic computing the outputs.

```figure
id: fsm-block-diagram
kind: diagram
what: The standard FSM block diagram, left to right. Inputs enter a box "next-state logic" along with the fed-back state. Its output "next state" goes into a box "state register (n D flip-flops)" with the clock and a reset arrow entering from below. The register's output "state" goes back to the next-state logic and also to a box "output logic". A dashed arrow from the inputs to the output-logic box is labelled "Mealy machines only". Outputs leave on the right.
teaches: The three parts of every FSM, where the only memory is, and that the dashed input-to-output path is the only structural difference between Moore and Mealy.
```

The state register is the only memory. Everything else is combinational, so the timing rule from the previous chapter applies unchanged: clock-to-Q of the state register, plus the delay through the next-state logic, plus setup, must fit inside one clock period.

Two classes follow from how the outputs are computed. In a **Moore machine** the outputs depend only on the current state. In a **Mealy machine** at least one output depends on the current state *and* an input. The consequences are practical:

| | Moore | Mealy |
|---|---|---|
| Output is a function of | state | state and inputs |
| Output changes | only after a clock edge (plus logic delay) | as soon as an input changes, between edges |
| Reaction to an input | one cycle later than Mealy | in the same cycle |
| Number of states | often more | often fewer |
| Risk | none special | an input glitch can pass straight to the output |

Neither is better. If another block samples your output on the next clock edge, a Mealy output that settles in time is fine and one cycle faster; if the output drives something asynchronous, such as a clock enable that feeds a clock gate or a pin on a board, you want the stable, state-only output of a Moore machine, or an output taken from its own flip-flop.

### State diagrams and state tables

A **state diagram** draws each state as a circle and each transition as an arrow labelled with the condition that takes it. A **state table** lists the same information in rows: current state, input, next state, output. They hold the same information, and you should be comfortable moving from one to the other. The next section shows how to read them, and the worked examples draw them.

Two rules make a state table correct. Every state must have a transition defined for every input combination, even if it is "stay here". And exactly one transition must be true at a time, since the register can only load one next state. A diagram that violates either is not yet a machine.

### From table to hardware: state encoding

To build the machine you give each state a binary code. This choice is the **state encoding**, and it affects the number of flip-flops, the amount of logic and the speed. The common styles, as listed by Cummings, are:

- **Binary** (sequential): the minimum number of flip-flops, ⌈log₂ N⌉ for N states. Five states need 3 flip-flops.
- **Gray**: codes assigned so that states connected by transitions differ in one bit.
- **One-hot**: one flip-flop per state, exactly one of them 1. Five states need 5 flip-flops. Deciding "am I in state S?" is reading one bit, and a flip-flop's next value depends on only the few transitions into its state.
- **Johnson**: a shift-register code that steps through 2n codes with n flip-flops, described below.

The trade-off is flip-flops against logic. Binary uses fewest flip-flops but needs decoding logic on both the input and output side of the register. One-hot uses more flip-flops but its logic is shallow. On an FPGA, where each logic cell comes with a flip-flop at no extra cost, one-hot is attractive: the Vivado synthesis guide (UG901 v2025.1) says one-hot is the default encoding for state machines of up to 32 states and "usually a good choice for optimizing speed or reducing power dissipation", with only two bits toggling per transition. In a standard-cell ASIC, a flip-flop is far larger than a NAND gate, so the answer depends on the design, and synthesis tools let you try each. Treat the choice as an experiment, not a rule.

Encoding creates **unused states**. N states in n flip-flops leave 2<sup>n</sup> − N codes that the machine should never enter. With 5 states, binary leaves 8 − 5 = 3 illegal codes, and one-hot leaves 32 − 5 = 27. A power-up glitch, a bad reset or (in radiation environments) a flipped bit can put the machine in one of them. If the next-state logic was minimised by treating those rows as don't-cares, the machine can wander forever or lock up. The safe habits are: define the next state for every code, sending unused codes to the reset state, or tell the tool to do it. UG901 documents a `FSM_SAFE_STATE` attribute that makes Vivado add logic to detect an illegal state and return the machine to a known state on the next clock; its example is a one-hot machine found in the illegal pattern 0101.

Always reset the state register to a defined state. A machine that has no defined reset state is not a machine you can simulate or test.

### Counters

A **counter** is an FSM whose state is its output and whose next state is "the next one in a fixed sequence". The simplest is the **binary up counter**: next = current + 1, wrapping at 2<sup>n</sup>. In hardware it is an incrementer feeding a register. Bit i toggles when all lower bits are 1, so each flip-flop's D input is Q<sub>i</sub> XOR (Q<sub>0</sub> AND … AND Q<sub>i−1</sub>). That AND chain is the carry path of the adder you met earlier, so its delay grows with width and sets the maximum clock of a wide counter. All the flip-flops share one clock, which is why this is called a **synchronous counter**.

Useful variations are small changes to the same structure:

- **Enable**: the count advances only when an enable input is 1. This is how a slow tick (below) drives a counter without a slow clock.
- **Up/down**: add or subtract one according to a direction input.
- **Load**: when a load input is 1, the register takes a given value, such as the start of a timer.
- **Modulo-N**: count 0 to N − 1, then return to 0. The wrap is detected by comparing with the **terminal count** N − 1 and loading 0 (or reloading a start value) on the next edge. The width is ⌈log₂ N⌉ bits.

A modulo-N counter produces a periodic *tick*: a one-cycle pulse every N clocks. For a 100 MHz clock and a 1 Hz tick, N = 100 000 000. Since 2<sup>26</sup> = 67 108 864 is too small and 2<sup>27</sup> = 134 217 728 is enough, the counter needs 27 bits, and its terminal count is 99 999 999 (hexadecimal 5F5E0FF). The tick should be used as a **clock enable** on logic that stays on the fast clock, not as a divided clock that feeds other flip-flops: a counter output used as a clock creates a new clock domain, with all the problems the clocking chapter described.

```figure
id: counter-code-waveforms
kind: waveform
what: Eight clock cycles side by side, with the same time axis for three counters starting at zero. Top: a 3-bit binary counter (Q2 Q1 Q0) showing 000, 001, 010, 011, 100, 101, 110, 111, with the 011 to 100 transition marked "3 bits change". Middle: a 3-bit Gray counter showing 000, 001, 011, 010, 110, 111, 101, 100 with exactly one trace changing at each edge, including the wrap from 100 to 000. Bottom: a 4-bit Johnson counter (Q1 to Q4) showing 0000, 1000, 1100, 1110, 1111, 0111, 0011, 0001 and then 0000 again, with each output a square wave of period 8 clocks shifted by one clock from its neighbour.
teaches: What each counter code looks like on a waveform, that Gray changes one bit per step, and that Johnson outputs are evenly phase-shifted square waves.
```

#### Ripple counters

In a **ripple (asynchronous) counter**, only the first flip-flop is clocked by the clock. Each later flip-flop is clocked by the output of the one before it, wired as a toggle stage. It needs no AND gates, so it is the smallest counter, but each stage adds its own clock-to-Q delay: a 4-bit ripple counter takes 4 stage delays to settle. Other drawbacks follow. During the ripple, the output shows wrong intermediate values. For a standard ripple up counter going from 0111 to 1000, the outputs pass through 0110, 0100 and 0000 before reaching 1000, which a decoder watching for a value can mistake for a real count. The flip-flops are not on a common clock, so static timing analysis and synchronous design rules do not apply to them in the normal way. As an illustration with an *assumed* 0.5 ns per stage, a 16-bit ripple counter takes 16 × 0.5 = 8 ns to settle after a clock edge, while a synchronous counter settles after one clock-to-Q plus its carry logic. The class notes in the sources compare the two in the same terms: ripple counters have a cumulative settling time, and synchronous counters have a settling time of one flip-flop delay, "at the price of increased hardware". You will meet ripple counters in old datasheets and in the internals of some clock dividers; for new synchronous designs, use synchronous counters.

```figure
id: ripple-counter-glitch
kind: timing
what: A 4-bit ripple counter's four outputs Q0 to Q3 against the input clock, at the instant of the count 0111 to 1000. After the clock edge, Q0 falls first, then Q1 one stage delay later, then Q2, then Q3 rises last, with vertical dashed lines marking each stage delay (t, 2t, 3t, 4t). Below the traces, the 4-bit value is shown as 0111, 0110, 0100, 0000, 1000, with the three wrong intermediate values highlighted.
teaches: Why a ripple counter's output is only valid after the whole chain has settled, and where the false intermediate counts come from.
```

#### Gray-code counters

In a **Gray code**, consecutive values differ in exactly one bit. The binary-to-Gray conversion is g = b XOR (b >> 1), and the inverse is a running XOR from the top bit down (b<sub>i</sub> = g<sub>i</sub> XOR b<sub>i+1</sub>). For 3 bits the sequence is 000, 001, 011, 010, 110, 111, 101, 100, and the last code (100) is also one bit away from the first (000), so the sequence wraps cleanly. Compare binary 011 to 100, where all three bits change at once.

A Gray counter is the standard pointer in an asynchronous FIFO, the use covered in the clocking chapter: if a pointer in another clock domain is sampled while it is changing, a one-bit change can only be read as the old value or the new value, never as a code from somewhere else. A binary pointer changing several bits at once can be sampled as any mixture.
The cyclic property is guaranteed for 2<sup>n</sup> codes. Other lengths need care. If you simply count 0 to N − 1 in Gray, the wrap from the last code back to 000 usually changes several bits. A known trick is to take a centred section of the 2<sup>n</sup> sequence of even length N: for N = 10, the Gray codes of binary 3 to 12, which are 0010, 0110, 0111, 0101, 0100, 1100, 1101, 1111, 1110, 1010, form a closed loop with one bit changing at every step including the wrap. (This was checked by script here for lengths 6, 10 and 12; it needs an even N.)

#### Ring and Johnson counters

A **ring counter** is a shift register whose last output feeds the first input. Initialise it to 1000 and it cycles 1000, 0100, 0010, 0001: n states in n flip-flops, and every state is already one-hot, so decoding is free. A **Johnson counter** (twisted-ring counter) feeds the *inverted* last output into the first stage. A 4-bit one runs through 0000, 1000, 1100, 1110, 1111, 0111, 0011, 0001 and then repeats. That is 2n = 8 states from n = 4 flip-flops, a modulus of 2n as the class notes state. Any state is recognised by looking at only two adjacent bits (for example, 1000 is the only state with Q1 = 1 and Q2 = 0), so decoding needs 2-input gates and the decoded outputs change in a clean sequence.

Both counters share a danger: they use only some of the 2<sup>n</sup> codes. The 4-bit Johnson counter has 16 possible states, and a script that follows the feedback rule from every one of them finds two separate 8-state loops. The loop above is the legal one. The other, which contains 0010, 1001, 0100, 1010, 1101, 0110, 1011, 0101, never leads to the legal loop. If the counter powers up there, it stays there. A 6-bit Johnson counter has 64 states, of which the legal 12-state cycle is one of six loops. The fix is to add logic that forces the legal sequence from illegal states, or to reset the register to a legal value, which is part of the reset discipline of the previous section.

#### LFSR counters and pseudo-random sequences

A **linear-feedback shift register (LFSR)** is a shift register whose input bit is the XOR of selected stages (the *taps*). Wikipedia describes it as "a shift register whose input bit is a linear function of its previous state". With the right taps, an n-bit LFSR steps through every nonzero n-bit pattern before repeating: a **maximal-length** sequence of 2<sup>n</sup> − 1 states. It is a counter whose "count" is not binary. Its next-state logic is a single XOR gate or a few of them (the tap table below lists 2 or 4 taps for small widths), with no carry chain, so it is small and fast. The price is that its value is not a binary number you can compare or add.

Take 4 stages Q1 to Q4 (Q1 is the stage that receives the new bit), with taps on Q4 and Q3, as listed for n = 4 in Table 3 of Xilinx application note XAPP052: new Q1 = Q4 XOR Q3, and each other stage takes the value of the one before it. Reading the register as Q4Q3Q2Q1 and starting from 0001, the states are:

0001, 0010, 0100, 1001, 0011, 0110, 1101, 1010, 0101, 1011, 0111, 1111, 1110, 1100, 1000, and then 0001 again.

That is 15 states, 2<sup>4</sup> − 1, as the theory predicts; the sequence was generated by script. The one missing pattern is 0000: with XOR feedback the all-zero state feeds back a 0 and never leaves, a **lock-up state**. XAPP052 notes that replacing the XOR with an XNOR moves the lock-up state to all-ones, which is convenient on an FPGA where flip-flops come up as zeros; from 0000 the XNOR version walks through 15 states and never reaches 1111 (also checked by script). Either way, the register must be initialised to a legal state.

```figure
id: lfsr-4bit-schematic
kind: schematic
what: Four D flip-flops in a row, labelled Q1, Q2, Q3, Q4 from left to right on one shared clock, each Q feeding the next D. An XOR gate takes inputs from Q3 and Q4, and its output feeds back to the D input of Q1. Beneath, the state sequence starting 0001 (written Q4Q3Q2Q1) listed in a column of 15 entries, with a loop arrow from the last (1000) back to the first, and the 0000 state drawn separately with a self-loop labelled "lock-up".
teaches: How little hardware a maximal-length LFSR needs, how the state sequence follows from the feedback, and what the lock-up state is.
```

XAPP052's Table 3 lists taps for maximum-length LFSR counters up to 168 bits. For example n = 5 uses stages 5 and 3, n = 8 uses 8, 6, 5 and 4, and a script confirmed the maximal period for the entries for n = 3 to 8. Those taps are not the only ones that work, as the note says. Pick them from a table rather than by guessing, because most tap choices do not give a maximal sequence.

LFSRs are used for cheap pseudo-random bits (test patterns, noise, the random bits hardware stochastic rounding needs), as the core of CRC calculators and scramblers, and as pattern generators for built-in self-test, which the design-for-test chapter returns to. Their weakness is the word "linear": the output is predictable, so an LFSR is not a source of cryptographic randomness.

## Worked example: a sequence detector, Moore versus Mealy

**Specification.** A serial input x arrives one bit per clock. The output z must be 1 when the last four bits received are 1011. Overlaps count: the stream 1011011 contains two matches.

**States.** Each state remembers the longest suffix of the input so far that is also a prefix of 1011. That gives S0 (no useful suffix), S1 (the last bit is 1), S10 (the last two bits are 10) and S101. For the Moore version, add S1011 (match found).

**Transitions.** The only subtle ones are those that follow a failed or completed match, where you fall back to the longest remaining suffix. From S101, an input 0 makes the last bits 1010, whose longest suffix that is a prefix of 1011 is 10, so go to S10. In the Moore S1011, an input 1 gives the suffix 1, so go to S1; an input 0 gives 10, so go to S10.

```figure
id: seq-detector-state-diagrams
kind: diagram
what: Two state diagrams side by side for the overlapping 1011 detector. Left, Mealy: four circles S0, S1, S10, S101 with arrows labelled input/output. S0 loops on 0/0 and goes to S1 on 1/0; S1 loops on 1/0 and goes to S10 on 0/0; S10 goes to S0 on 0/0 and to S101 on 1/0; S101 goes to S10 on 0/0 and to S1 on 1/1 (the only arrow with output 1, highlighted). Right, Moore: five circles with the output written inside each (z=0 in S0, S1, S10, S101; z=1 in S1011), arrows labelled only by input: S101 goes to S1011 on 1, S1011 goes to S1 on 1 and S10 on 0, other arrows as in the Mealy diagram. A reset arrow points to S0 in both.
teaches: How to read arrows labelled input/output versus state-only outputs, and why the Moore machine needs one more state than the Mealy machine.
```

**Mealy table**, with the encoding S0 = 00, S1 = 01, S10 = 11, S101 = 10 (a Gray-style assignment) and state bits (a, b):

| a b | x = 0: next, z | x = 1: next, z |
|---|---|---|
| 00 (S0) | 00, 0 | 01, 0 |
| 01 (S1) | 11, 0 | 01, 0 |
| 11 (S10) | 00, 0 | 10, 0 |
| 10 (S101) | 11, 0 | 01, **1** |

Reading the rows off the table and simplifying gives the equations, with ¬ for NOT, ⊕ for XOR, · for AND and + for OR: **a<sub>next</sub> = ¬x·(a ⊕ b) + a·b·x**, **b<sub>next</sub> = (a ⊕ b) + ¬a·x**, **z = a·¬b·x**. I checked all eight rows against these three equations by script. The machine is two flip-flops and a handful of gates, and because z depends on x it is a Mealy output.

**The trace.** For the input 0 1 0 1 1 0 1 1 1 0 1 1, with one bit per clock cycle:

| Cycle | x | Mealy state | Mealy z | Moore state (same cycle) | Moore z |
|---|---|---|---|---|---|
| 1 | 0 | S0 | 0 | S0 | 0 |
| 2 | 1 | S0 | 0 | S0 | 0 |
| 3 | 0 | S1 | 0 | S1 | 0 |
| 4 | 1 | S10 | 0 | S10 | 0 |
| 5 | 1 | S101 | **1** | S101 | 0 |
| 6 | 0 | S1 | 0 | S1011 | **1** |
| 7 | 1 | S10 | 0 | S10 | 0 |
| 8 | 1 | S101 | **1** | S101 | 0 |

The Mealy output rises in cycle 5, while the final 1 of the pattern is still on the input. The Moore output rises in cycle 6, a cycle later, because it can only report what the register has already seen. The same pattern repeats at the end of the stream (the overlapping match ending at cycle 12 is detected in cycle 12 by the Mealy machine and cycle 13 by the Moore machine). I ran both machines against a direct string search on 2000 random streams and they agreed, with the Moore output delayed by one cycle.

## Worked example: a traffic-light controller

**Specification.** Two roads, north-south (NS) and east-west (EW). A 1 Hz tick is available as an enable. NS is green for 5 s, then yellow for 2 s, then EW green 5 s, then EW yellow 2 s, and repeat. This is a simplified controller: a real one adds an all-red clearance interval, sensors and pedestrian phases.

**States and encoding.** Four states, so two flip-flops (a, b), assigned in a loop where each step changes one bit: NSG = 00, NSY = 01, EWG = 11, EWY = 10. Moving to the next state is a = b, b = ¬a; I checked that this sends 00 to 01 to 11 to 10 and back to 00.

**The timer.** A down counter t is loaded with duration − 1 whenever the state changes (4 for a 5 s green, 1 for a 2 s yellow) and counts down on each tick. The condition *expired* is t = 0. Next state: if expired, advance, otherwise hold: **a<sub>next</sub> = expired ? b : a** and **b<sub>next</sub> = expired ? ¬a : b**.

**Outputs.** This is a Moore machine: the lights depend only on (a, b). NS red = a. EW red = ¬a. NS green = ¬a·¬b, NS yellow = ¬a·b, EW green = a·b, EW yellow = a·¬b. Exactly one of the NS lights and one of the EW lights is on in every state, and NS and EW are never both green or yellow, because the two groups use a and ¬a.

A script run of this design gives the 14-tick pattern NSG ×5, NSY ×2, EWG ×5, EWY ×2, so a full cycle is 5 + 2 + 5 + 2 = 14 s, and then it repeats from NSG.

```figure
id: traffic-light-fsm
kind: diagram
what: A state diagram with four circles in a loop, NSG (00), NSY (01), EWG (11), EWY (10), each with its outputs inside (for NSG, NS green on and EW red on, and so on). Clockwise arrows are labelled "expired"; each circle has a self-loop labelled "not expired" with the duration beside it (5, 2, 5, 2 ticks). Beside it, a small box "tick counter" with arrows labelled "load duration-1 on state change" and "expired = (count = 0)" feeding back to the diagram.
teaches: How a state machine and a counter cooperate: the counter measures time, the FSM decides what comes next.
```

**One-hot version.** The same machine in one-hot has four flip-flops, one per state, and no decoding: each output is just a flip-flop (NS green = NSG flip-flop, NS red = EWG OR EWY, and so on). Each flip-flop's next value is "I was set and I am not expired, or my predecessor was set and expired". The two encodings implement the same state diagram, so choose by the cost in flip-flops and gates for your target, as above.

## Handshakes as state machines

Control logic between two blocks is often an FSM that follows a handshake. A minimal *start/done* handshake between a controller and a worker has three states. In IDLE the worker waits for start = 1. In BUSY it does the work and raises done when it has finished. In DONE it holds done = 1 until it sees start = 0, then returns to IDLE. The last rule matters: without it, a start signal held high would be mistaken for a second request. This three-state machine is an example you can build, not a standard protocol. The valid/ready handshake that real on-chip buses use is also a small FSM on each side, and a later chapter on synthesisable RTL treats it in detail.

Control units inside processors are FSMs too: the control unit in a multi-cycle CPU steps through fetch, decode, execute and write-back states, and the later CPU chapters return to this.

## How to read a state diagram

1. **Find the reset arrow** (often a short arrow from nowhere, or from a filled dot, into one state). That is where the machine starts.
2. **Check what the labels mean.** An arrow labelled with a condition alone (x = 1, or just "start") is a Moore-style transition. An arrow labelled "input/output" (1/0) is Mealy: the output is produced during the transition. Outputs written inside a circle belong to the state, which means Moore.
3. **Look for defaults.** Many diagrams omit "stay in this state" self-loops, or mark them with an asterisk and a footnote ("all other input conditions"). Cummings' benchmark diagram does this. If a diagram omits them, the table must still define them.
4. **Walk a short input sequence** from the reset state, writing the state and output at each clock. If the machine does what the specification says, move on to the next test.
5. **Check completeness.** For each circle, the outgoing conditions should cover every input combination exactly once. If two arrows can be true at the same time, or none can, the diagram has a bug.
6. **Count the states** and ask how many flip-flops they imply, and what happens in the unused codes.

## Common mistakes

- **Treating the output as one cycle earlier or later than it is.** A Moore output appears one clock after the transition that caused it, a Mealy output appears in the same cycle as its input. Mixing them up produces off-by-one bugs between blocks.
- **Incomplete transitions.** A state with no defined next state for some input leaves that input undefined, and simulation and synthesis can then disagree.
- **No reset, or a reset only to the reachable codes.** Without it the machine starts in an unknown state. With one-hot or Johnson encodings, an illegal start state can be permanent.
- **Using a counter output as a clock.** Build a tick and use it as an enable.
- **Wrong counter width.** A modulo-N counter needs ⌈log₂ N⌉ bits, and the terminal count is N − 1, not N. A counter that counts to N has N + 1 states.
- **Binary pointers across clock domains.** Use Gray code, and remember it is only one-bit-per-step if the sequence is a true Gray sequence, as the length-N note above warns.
- **Seeding an LFSR with all zeros (XOR type) or all ones (XNOR type).** It sits in the lock-up state forever.
- **Choosing taps at random.** Most do not give maximal length. Use a published table.
- **Feeding Mealy outputs to asynchronous inputs.** A glitch on an input becomes a glitch on the output.

## Check yourself

<details><summary>1. An FSM has 13 states. How many flip-flops does it need in binary encoding, and how many in one-hot? How many unused codes does each leave?</summary>

Binary needs ⌈log₂ 13⌉ = 4 flip-flops (2<sup>3</sup> = 8 is too few, 2<sup>4</sup> = 16 is enough), leaving 16 − 13 = 3 unused codes. One-hot needs 13 flip-flops and leaves 2<sup>13</sup> − 13 = 8192 − 13 = 8179 unused codes, of which none is legal. The large number of illegal codes in one-hot is why checking for a single hot bit (or using a safe-state attribute) is a design decision, not an afterthought.
</details>

<details><summary>2. A board has a 12 MHz clock and you want a 1 ms tick. How many bits does the counter need and what is its terminal count?</summary>

The period count is 12 000 000 Hz × 0.001 s = 12 000 clocks. 2<sup>13</sup> = 8192 is too small and 2<sup>14</sup> = 16 384 is enough, so 14 bits. The counter runs 0 to 11 999, so the terminal count is 11 999 and the tick is asserted in the cycle where the count equals 11 999.
</details>

<details><summary>3. You need an overlapping detector for the pattern 11 (two consecutive 1s). How many states does a Mealy machine need, and a Moore machine? Which asserts its output first?</summary>

Mealy: two states, S0 (last bit was 0 or nothing yet) and S1 (last bit was 1). The output is 1 on the transition S1 on x = 1, and S1 stays in S1 on a 1 (so 111 gives two matches). Moore: three states, S0, S1 and S11 (output 1). From S11 an input of 1 stays in S11 and an input of 0 goes to S0. The Mealy machine asserts its output in the same cycle as the second 1; the Moore machine one cycle later.
</details>

<details><summary>4. A 6-flip-flop Johnson counter powers up in a random state. What is the chance it starts in the legal sequence, and what should the design do?</summary>

It has 2<sup>6</sup> = 64 possible states, and the legal sequence has 2 × 6 = 12 of them. If every power-up state were equally likely, the chance would be 12/64 = 18.75 %. A script that follows the feedback rule from every state finds six separate loops: five of length 12 (one of them the legal one) and one of length 4, which is 5 × 12 + 4 = 64. The other 52 states sit in illegal loops that never join the legal one, so the design must reset the register to a legal value or add recovery logic.
</details>

<details><summary>5. A 5-bit maximal LFSR uses XOR taps on Q5 and Q3 (new Q1 = Q5 XOR Q3, other stages shift Q1 to Q2 and so on). If the state is Q5Q4Q3Q2Q1 = 11000, what is the next state, and how long is the full sequence?</summary>

The new Q1 is Q5 XOR Q3 = 1 XOR 0 = 1. The other stages shift up one place: new Q5 = old Q4 = 1, new Q4 = old Q3 = 0, new Q3 = old Q2 = 0, new Q2 = old Q1 = 0. The next state is 10001. The maximal period is 2<sup>5</sup> − 1 = 31 states.
</details>

<details><summary>6. Convert binary 0110 to Gray code, and Gray 1101 back to binary. Why does a Gray pointer help when it crosses a clock domain?</summary>

Binary to Gray: 0110 XOR (0110 >> 1 = 0011) = 0101. Gray to binary, top bit down: b3 = 1, b2 = 1 XOR 1 = 0, b1 = 0 XOR 0 = 0, b0 = 0 XOR 1 = 1, which gives 1001. Because only one bit changes per step, a receiving clock domain that samples the pointer mid-change gets either the old value or the new value, and never a code that was not on the sequence.
</details>

## Go deeper

**Do it.** Write the sequence detector and the traffic-light controller as state tables on paper, then implement them after the Verilog and FPGA chapters and compare a simulated waveform with the trace above. Try both binary and one-hot encodings on the same machine and read the resource report to see the flip-flop and LUT difference.

**Read.** Clifford Cummings, *State Machine Coding Styles for Synthesis* (SNUG 1998), is a short paper that covers the FSM model, Moore versus Mealy, the encoding styles above and how each is coded in Verilog, and it is the one to read before you write your first FSM in code. Peter Alfke's Xilinx application note XAPP052 has the LFSR tap table and the lock-up discussion. The synthesis attributes (`fsm_encoding`, `fsm_safe_state`) are defined in the Vivado Synthesis user guide (UG901). For more on the hazards in combinational output logic and FSM theory at textbook depth, a standard digital-design text such as Harris and Harris, *Digital Design and Computer Architecture*, covers FSM design, state encoding and counters in its sequential-logic chapter.

**Where this goes next.** The Verilog chapter shows how each of these machines is written. After the CPU chapters, the control unit of a processor is the same idea: a state register and logic that decides the control signals for each step.
