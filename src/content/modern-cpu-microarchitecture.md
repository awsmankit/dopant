---
title: "Modern CPUs: superscalar, out-of-order, branch prediction, SIMD"
summary: How a fast CPU starts several instructions per cycle, guesses branches, runs ahead out of order while committing in order, and adds many numbers with one instruction, and why AI accelerators leave most of this out.
level: advanced
minutes: 30
format: lessons
prerequisites: [pipelining-hazards, caches-memory-hierarchy]
needs:
  - instructions such as lw and add, and registers x0 to x31 | instruction-sets-riscv
  - a pipeline, its stalls, and flushing wrong instructions after a branch | pipelining-hazards
  - CPI, the average clock cycles per instruction | pipelining-hazards
  - a cache miss makes a load wait many cycles | caches-memory-hierarchy
  - a counter that steps between a few states | state-machines-counters
  - a precise exception stops after exactly the instructions before it | virtual-memory-interrupts-io-buses
reviewed: 2026-11-30
sources:
  - Intel 64 and IA-32 Architectures Optimization Reference Manual, Volume 1, order number 248966-049 (January 2024), section 2.3 Golden Cove | https://cdrdv2-public.intel.com/814198/248966-Optimization-Reference-Manual-V1-049.pdf
  - Kocher et al., Spectre Attacks - Exploiting Speculative Execution (IEEE S&P 2019 paper) | https://spectreattack.com/spectre.pdf
  - Lipp et al., Meltdown (arXiv:1801.01207, 2018) | https://arxiv.org/abs/1801.01207
  - Jouppi et al., In-Datacenter Performance Analysis of a Tensor Processing Unit (ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Hameed et al., Understanding Sources of Inefficiency in General-Purpose Chips (ISCA 2010) | https://csl.stanford.edu/~christos/publications/2010.efficiency.isca.pdf
  - RISC-V Vector Extension specification (archived repository, v-spec.adoc) | https://raw.githubusercontent.com/riscvarchive/riscv-v-spec/master/v-spec.adoc
  - Branch predictor (two-bit counters, gshare, return stack; settled basics only) | https://en.wikipedia.org/wiki/Branch_predictor
---

## Why this matters

The processor from the earlier chapters finishes at most one instruction per clock cycle. Laptop and server processors start several per cycle, from code written as if each instruction ran after the last. The machinery that does this fills much of a CPU core, and it is exactly what an AI accelerator leaves out.

## What you will be able to do

- Say when a wider core runs a program faster.
- Trace a two-bit branch predictor and price a wrong guess.
- Explain how a core runs instructions out of order yet commits them in order, and how SIMD lanes lead to GPUs.

## Start several instructions per cycle

A **superscalar** core starts several instructions in the same clock cycle. Its **issue width** is the most it can start per cycle. An instruction that needs an earlier result must wait for it, so extra width only helps when there is independent work.

```figure
id: superscalar-issue-width
kind: interactive
what: Eight instructions A to H in a row, with a clickable circle between each pair that makes the second need the first one's result (drawn as an orange arrow). Below, an issue grid with one row per clock cycle and one column per issue slot; each instruction sits in the cycle and slot where it starts, and unused slots are tinted red. An orange handle on the grid's right edge drags the width from 1 to 4. Read-outs give the cycles, instructions per cycle and slots used.
teaches: Width sets the most instructions a core can start per cycle, but dependences decide how many it actually starts; with pairs of dependent instructions, 4 wide is no faster than 2 wide.
```

<details class="more"><summary>More detail: IPC, the three limits, and reading a real core's widths</summary>

**Instructions per cycle (IPC)** is the inverse of CPI. A 4-wide core can reach an IPC of up to 4, a CPI as low as 0.25. Three things stop real programs reaching the width:

1. **True dependences.** An instruction that needs another's result must wait for it. The longest chain of dependent instructions, weighted by how long each takes, is the **critical path**, and no machine finishes sooner.
2. **Branches.** Instructions after a branch are not known to be needed until it is decided.
3. **Memory.** A load that misses the cache takes many cycles, and everything that depends on it waits.

**Reading a vendor diagram.** Follow an instruction's path. Intel's manual for its Golden Cove core (section 2.3, 2024) gives these widths:

| Stage | Golden Cove, per Intel |
|---|---|
| Front end | 32 KB instruction cache; fetch 32 bytes per cycle; six decoders; a micro-op cache delivering up to 8 micro-ops per cycle |
| Allocate and rename | 6 micro-ops per cycle, the narrowest point |
| Execution | 12 ports, including three load ports and two store-data ports |
| Retirement (commit) | 8 micro-ops per cycle |
| Data caches | 48 KB first level; 1.25 MB mid-level on client parts, 2 MB on server parts |

An x86 instruction can be up to 15 bytes long, which makes decoding several per cycle hard, so these cores split instructions into simpler **micro-ops** and keep decoded ones in a micro-op cache. Peak IPC cannot exceed the narrowest stage, here 6. The diagram does not show latencies, the reorder buffer's size or the clock; the manual says only that key buffers grew significantly. Never infer numbers a figure does not give.

</details>

## Guess which way a branch goes

A **branch** (the test of an if or a loop) is decided several stages into the pipeline, but fetching cannot wait. A **branch predictor** guesses. A **two-bit saturating counter** counts from 0 to 3: taken adds 1, not taken subtracts 1, and 2 or 3 predicts taken. One surprise does not flip it.

```figure
id: branch-predictor-fsm
kind: interactive
what: The two-bit counter as four states in a row, 0 strongly not taken, 1 weakly not taken, 2 weakly taken, 3 strongly taken, with taken arrows to the right, not-taken arrows to the left and loops at the ends. Below, a trace of 12 runs of a loop branch (taken 9 times, not taken once, then taken again) showing the counter, its prediction, the actual outcome, a tick or cross, and what a one-bit predictor would score. Clicking an outcome flips it; clicking a state sets the start; the transition used at the current step is highlighted. Read-outs give the accuracy of both predictors.
teaches: A two-bit counter mispredicts a loop branch only at the loop exit (11 of 12 right here), while a one-bit predictor also misses the first branch of the next run.
```

<details class="more"><summary>More detail: from fixed rules to history, and where the target comes from</summary>

- **Static prediction.** A fixed rule, such as "backward branches are taken (they close loops), forward ones are not."
- **One bit.** Remember the last outcome. A loop of 10 iterations misses twice per run: at the exit, and again at the first branch of the next run. Over 100 runs (1,000 branches), starting from not taken, that is 200 misses.
- **Two bits.** The exit costs one miss per run: 100 in the same test. A table of these counters, chosen by the branch's address, is a **bimodal** predictor.
- **History.** A counter alone cannot learn a pattern: a branch that alternates taken, not taken is missed 500 times in 1,000. If the counter is also chosen by the outcomes of the last few branches (the **history**), it learns that after "taken, not taken" comes "taken". With counters starting at 1 and an empty history, 2 bits of history learn the alternation (2 misses, the warm-up), but not the 10-iteration loop (104 misses per 1,000); 10 bits learn the loop too (18 misses). **Gshare** chooses the counter by combining the history with the branch address (XOR). Real predictors combine several and are not fully published.

The core must also know **where** a taken branch goes before it is decoded. A **branch target buffer** (BTB) is a small cache of recent branch targets, chosen by the branch's address. Returns from functions go to different places depending on the caller, so many cores predict them with a **return stack**, a small hardware copy of the call stack.

</details>

## A wrong guess costs a flush

Running ahead on a guess is **speculation**. When the guess is wrong, the core throws away everything fetched after the branch and restarts. The lost cycles are the **misprediction penalty**, roughly the stages between fetch and where the branch is decided. On a wide core, a few wrong guesses per hundred branches cost almost half the speed.

```figure
id: mispredict-cost
kind: interactive
what: A plot of instructions per cycle (0 to 6) against the share of branches guessed wrong (0 to 10 %) for an illustrative 6-wide core where 20 % of instructions are branches. An orange dot is dragged along the curve. Below, a bar splits the cycles to run 100 instructions into useful work (green) and cycles lost to flushes (red). A choice of 5, 15 or 25 cycles sets the penalty.
teaches: The cost of wrong guesses is branches × miss rate × penalty, and on a wide core it quickly dominates: 5 % wrong with a 15-cycle penalty drops 6 instructions per cycle to about 3.2.
```

<details class="more"><summary>More detail: the arithmetic, and how speculation leaked secrets</summary>

CPI rises by (branches per instruction) × (misprediction rate) × (penalty). With 20 % branches and a 15-cycle penalty, that adds 0.06 at 2 % wrong, 0.15 at 5 % and 0.30 at 10 %. A 6-wide core has an ideal CPI of 1/6 = 0.167; at 5 % wrong it becomes 0.317, an IPC of about 3.2. These rates and the penalty are illustrative.

**Spectre and Meltdown.** Wrong-path work is discarded, so registers and memory are unchanged. But it can change which data sits in the cache, and an attacker can measure that by timing. In Spectre (Kocher et al.), the first example is a bounds check:

```c
if (x < array1_size)
    y = array2[array1[x] * 4096];
```

The attacker calls this with valid `x` until the predictor learns the branch is taken, then passes an out-of-bounds `x` so that `array1[x]` is a secret byte. While `array1_size` is slow to arrive from memory, the core guesses "in bounds" and loads `array2[secret * 4096]` into the cache. The result is thrown away, but timing which line of `array2` is cached reveals the secret. The paper's mitigations include a serialising instruction (such as `lfence`) after bounds checks, masking indexes so they cannot go far out of range, and keeping untrusted code in a separate process.

Meltdown (Lipp et al.) "exploits side effects of out-of-order execution on modern processors to read arbitrary kernel-memory locations": on affected processors a forbidden load passed its data to later instructions before the permission fault took effect. Operating systems changed how kernel memory is mapped, and later processors changed the hardware. Any shared structure whose timing can be observed can leak.

</details>

## Run ahead, then commit in order

An **out-of-order** core lets later instructions run while an earlier one waits, for example on a load that misses the cache. A **reorder buffer** (ROB) holds every instruction in program order. Results **commit**, becoming official, only from its head, so a wrong guess or a crash is undone cleanly.

```figure
id: ooo-pipeline-structures
kind: interactive
what: Six instructions (two loads, three adds and a multiply) on a 2-wide core, as a timeline with one row per instruction, a coloured bar while it runs and a C where it commits. The first load is slow (a cache miss, 12 cycles); clicking either load makes it fast or slow. An orange marker is dragged along the cycles; beside or below, the reorder buffer at that cycle lists the six in program order as waiting, running, done and waiting, or committed, with an arrow at the head. A switch compares out-of-order and in-order issue.
teaches: Independent instructions run ahead of a slow load, but nothing commits until every older instruction has, so the core looks in order from outside.
```

<details class="more"><summary>More detail: the scheduler, precise exceptions, a schedule to check, and memory tricks</summary>

**Waiting for inputs.** After renaming (next lesson), instructions wait in a **scheduler** (also called reservation stations or an issue queue). Each entry tracks which inputs are ready. When a result is produced, its tag is broadcast to every entry; ready entries with a free unit are picked to run. This **wakeup and select** loop runs every cycle, which is one reason the scheduler cannot be very large.

**Precise exceptions.** Registers and memory change only at commit. If an instruction faults, or a branch was mispredicted, everything younger in the ROB is discarded, so an exception handler sees exactly the instructions before the fault.

**A schedule you can check.** Teaching latencies: load 4 cycles, add 1, multiply 3. Each cycle, the core starts the oldest ready instructions, up to its width.

| # | Instruction | Needs |
|---|---|---|
| 0 | `lw x1, 0(x10)` | (none) |
| 1 | `add x2, x1, x3` | 0 |
| 2 | `lw x4, 0(x11)` | (none) |
| 3 | `add x5, x4, x6` | 2 |
| 4 | `mul x7, x2, x5` | 1, 3 |
| 5 | `add x8, x9, x9` | (none) |

| Core | Start cycle of 0 to 5 | Last result ready |
|---|---|---|
| In order, 1 wide | 1, 5, 6, 10, 11, 12 | cycle 13 |
| Out of order, 1 wide | 1, 5, 2, 6, 7, 3 | cycle 9 |
| In order, 2 wide | 1, 5, 5, 9, 10, 10 | cycle 12 |
| Out of order, 2 wide | 1, 5, 1, 5, 6, 2 | cycle 8 |

The critical path is load, add, multiply: 4 + 1 + 3 = 8 cycles, and the 2-wide out-of-order core reaches it, so more width would not help.

**Memory tricks.** Loads and stores wait in a **load queue** and **store queue**. A load whose address matches an older store takes the data straight from it (**store-to-load forwarding**). A load may run before an older store whose address is still unknown; if they turn out to overlap, the core flushes from the load, as for a wrong branch. A **non-blocking cache** keeps serving hits while several misses are outstanding. **Prefetchers** spot patterns such as a, a + s, a + 2s and fetch a + 3s early.

**Simultaneous multithreading (SMT)** lets two threads share one core's units and caches, each with its own registers, so one thread's stalls fill with the other's work. Some structures are split: Intel's manual says Golden Cove's micro-op queue holds 144 micro-ops for one thread, or 72 per thread with SMT on.

</details>

## Give every result a fresh register

Programs reuse register names. If a later instruction writes x1 while an earlier one still needs the old x1, it must wait, even though no value passes between them. **Register renaming** gives every result its own hidden **physical register**, so only real dependences are left.

```figure
id: register-renaming
kind: interactive
what: Four instructions, lw x1, add x2 from x1, a second lw x1, and add x4 from x1, with arcs on the left: solid green arcs where an instruction needs a value, dashed red arcs where it only shares the name x1. Clicking the rename table switches renaming on, rewriting the code with physical registers p32 to p35; the red arcs vanish. A timeline below shows the four instructions on a 2-wide core finishing in cycle 10 without renaming and in cycle 5 with it.
teaches: Reusing a register name creates waits that carry no data, and renaming removes them so the two loads can start together.
```

<details class="more"><summary>More detail: the names of the false dependences, and the map table</summary>

A true dependence is **read after write (RAW)**: the later instruction reads a value the earlier one writes. Two kinds only share a name. **Write after read (WAR)**: the later instruction overwrites a register an earlier one has not read yet. **Write after write (WAW)**: two instructions write the same register, and the later value must win. In an in-order pipeline these cannot go wrong; once instructions finish out of order, they can.

The core has more physical registers than the program's 32 architectural ones, a **map table** from each architectural name to its current physical register, and a **free list** of unused physical registers. Each instruction that writes a register takes a free one and updates the map; later readers are pointed at it. The old physical register is freed when the next write to that name commits. No data is copied: only names change.

</details>

## One instruction, many numbers

**SIMD** (single instruction, multiple data) applies one operation to several numbers at once, each in its own **lane** of a wide register. A GPU runs the same idea across thousands of lanes. The first Google TPU had 65,536 multiply-accumulate units and none of the guessing machinery above.

```figure
id: simd-vector-lanes
kind: interactive
what: Three rows of numbers a, b and c = a + b (10 by default, up to 16), grouped by brackets into the passes of a vector loop. A vector register of 4 lanes of 32 bits sits below, showing the selected pass: each lane adds one pair at the same time, and lanes with nothing to do are marked off. Dragging the end of the rows changes how many numbers there are; dragging the register's edge sets 1, 2, 4 or 8 lanes; clicking a bracket selects a pass.
teaches: One vector instruction does a lane's worth of adds at once, so 10 numbers on 4 lanes take 3 vector adds (4, 4 and 2 numbers) instead of 10, and the same loop handles any length.
```

<details class="more"><summary>More detail: SIMD on real CPUs, a RISC-V vector loop, and why accelerators drop the rest</summary>

A 128-bit register holds 128 ÷ 32 = 4 single-precision numbers, a 256-bit register 8, a 512-bit register 16. x86 offers SSE, AVX and AVX-512 (128, 256 and 512 bits); Arm has NEON and SVE; RISC-V has the V extension.

Fixed-width SIMD bakes the width into the program. RISC-V V is **vector-length agnostic**: `vsetvli` takes the number of elements left (the AVL) and returns `vl`, how many this pass handles. The specification requires `vl` = AVL when AVL fits in the hardware maximum (VLMAX), and `vl` = VLMAX when AVL is at least twice it; in between, any value from half the AVL (rounded up) to VLMAX is allowed. So 10 elements on 4 lanes take 3 passes: 4, 4, 2 on hardware that takes as many as fit, or 4, 3, 3 on hardware that splits evenly. This loop follows the specification's examples:

```asm
# z[i] = x[i] + y[i]   a0 = n, a1 = &x, a2 = &y, a3 = &z
vvadd32:
    vsetvli t0, a0, e32, m1, ta, ma   # t0 = vl for this pass
    vle32.v v0, (a1)                  # load vl elements of x
    vle32.v v1, (a2)                  # load vl elements of y
    vadd.vv v2, v0, v1                # element-wise add
    vse32.v v2, (a3)                  # store vl elements of z
    slli    t1, t0, 2                 # bytes processed = vl * 4
    add     a1, a1, t1
    add     a2, a2, t1
    add     a3, a3, t1
    sub     a0, a0, t0                # n -= vl
    bnez    a0, vvadd32
    ret
```

With 4 lanes, n = 1,000 takes 250 passes; with 8, 125.

**Why AI accelerators leave out the guessing.** The TPU paper says the TPU has "none of the sophisticated microarchitectural features that consume transistors and energy to improve the average case but not the 99th-percentile case: no caches, branch prediction, out-of-order execution, multiprocessing, speculative prefetching, address coalescing, multithreading, context switching". Hameed et al. (2010) found an ASIC 500 times more energy-efficient than a chip of four simple processors on a video encoder: an arithmetic operation cost hundreds of femtojoules in their 90 nm process, so even with SIMD over 90 % of the energy was overhead (fetching instructions, reading registers, control). Only units doing hundreds of operations per instruction came within 3 times of the ASIC. Dense neural-network maths has regular loops and known shapes, so an accelerator spends that silicon on arithmetic and local memory instead, and leaves branchy code to a CPU.

</details>

## Common mistakes

- **Thinking wider always means faster.** Width helps only when instructions do not need each other's results.
- **Thinking out of order means results appear out of order.** Instructions run out of order but commit in order, from the head of the reorder buffer.
- **Thinking a wrong guess costs one cycle.** It costs the whole flush: every instruction fetched after the branch.
- **Thinking renaming copies data.** It only changes which physical register a name points to.

## Check yourself

<details><summary>1. Eight instructions each need the result of the one before, and each takes one cycle. How many cycles do they take on a 1-wide core, and on a 4-wide core?</summary>

8 cycles on both. Each instruction must wait for the one before, so only one can start per cycle, however wide the core is. Width needs independent work.
</details>

<details><summary>2. A branch is taken 7 times, then not taken once, over and over. A two-bit counter starts at 3. How many wrong guesses does it make in each group of 8?</summary>

One. The counter stays at 3 while the branch is taken. The not-taken outcome is a miss and moves it to 2, which still predicts taken, so the next taken outcome is right and moves it back to 3.
</details>

<details><summary>3. In the timeline, the add that writes x8 finishes in cycle 2 but commits much later. Why must it wait?</summary>

Results commit only from the head of the reorder buffer, in program order. The slow load before it has not finished, so the add waits. If the load faults or an earlier guess was wrong, the add's result can still be thrown away cleanly.
</details>

<details><summary>4. In the renaming drawing, why can both loads start in cycle 1 once renaming is on?</summary>

Without renaming, the second load would overwrite x1 while the first add still needs the old value, so it waits for the add. With renaming it writes its own physical register (p34), so nothing it does can disturb the add, and it only has to wait for its own inputs.
</details>

<details><summary>5. A core with 8 lanes of 32 bits adds two lists of 20 numbers. How many vector adds does it need, and how many lanes are idle in the last one?</summary>

3 adds, handling 8, 8 and 4 numbers on hardware that takes as many as fit, so 4 lanes are idle in the last one. Scalar code would need 20 adds.
</details>

<details><summary>Challenge (uses More detail): 6. 25 % of instructions are branches, the predictor is 96 % accurate, the penalty is 12 cycles and the ideal CPI is 0.25. What is the CPI, and what if accuracy rises to 98 %?</summary>

Wrong guesses per instruction: 0.25 × 0.04 = 0.01, costing 0.01 × 12 = 0.12 cycles, so CPI = 0.25 + 0.12 = 0.37. At 98 %: 0.25 × 0.02 × 12 = 0.06, so CPI = 0.31. That is 0.37 ÷ 0.31 = 1.19 times faster from two points of accuracy.
</details>

<details><summary>Challenge (uses More detail): 7. Why does the Spectre bounds-check attack first call the code with valid values?</summary>

To train the branch predictor. After many in-bounds calls it predicts the check passes, so on the malicious call, while `array1_size` is still arriving from memory, the core speculates down the in-bounds path and runs the out-of-bounds load.
</details>

<details><summary>Challenge (uses More detail): 8. Latencies: load 4, add 1, multiply 3. What is the least time for lw x1; add x2 from x1; mul x3 from x2; add x4 from x3; and an independent lw x7?</summary>

The chain load, add, multiply, add takes 4 + 1 + 3 + 1 = 9 cycles. The independent load overlaps it. No core, however wide, can beat 9 cycles, because each step needs the previous result.
</details>

## Go deeper

**Try it.** On Linux, time the same summing loop with an `if` over a sorted and a shuffled array, and count `perf stat -e branches,branch-misses`: the difference is mispredictions.

**Read.** Intel's optimization manual, section 2.3, for a real core diagram. The Spectre and Meltdown papers are short. The TPU and Hameed papers give the energy argument in their authors' words.

**Books.** Hennessy and Patterson, *Computer Architecture: A Quantitative Approach*; Shen and Lipasti, *Modern Processor Design*.

**Next.** Several of these cores on one chip, sharing memory.
