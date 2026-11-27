---
title: "Modern CPUs: superscalar, out-of-order, branch prediction, SIMD"
summary: How a high-performance CPU finds parallelism in one instruction stream, the machinery that does it, what that machinery costs in energy and security, and why AI accelerators leave most of it out.
level: advanced
minutes: 50
prerequisites: [pipelining-hazards, caches-memory-hierarchy]
reviewed: 2026-11-27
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

The processor you built in the earlier chapters finishes at most one instruction per cycle. Server and laptop CPUs routinely start several per cycle, from a program written as if each instruction ran after the last. The machinery that makes that work is the most elaborate logic on a CPU die, and it is exactly what an AI accelerator removes.

If you design AI chips, you need both halves of that story. You need to know what a big out-of-order core buys, so you understand why the host CPU is good at branchy, irregular code and poor at dense tensor math. And you need to know what it costs, so you can argue, with numbers, for a design that spends the same silicon on multiply-accumulate units and on-chip memory instead. The vector (SIMD) extensions at the end of the chapter are the CPU's own small step toward accelerator-style execution, and the chapter on GPUs generalises them.

## What you will be able to do

- State the three limits on instruction-level parallelism (true dependences, control flow, memory) and say which hardware structure attacks each.
- Schedule a short instruction sequence on in-order and out-of-order cores and find the critical-path lower bound.
- Explain what register renaming, reservation stations and the reorder buffer each do, and why precise exceptions survive out-of-order execution.
- Simulate a two-bit counter and a history-based branch predictor by hand and estimate the CPI cost of mispredictions.
- Read a vendor's CPU block diagram front to back and extract the width of each stage.
- Strip-mine a loop with RISC-V vector instructions.
- Explain, at the concept level, how speculation leaks secrets, and give a sourced argument for why accelerators drop out-of-order machinery.

This chapter assumes you know the five-stage pipeline, hazards and forwarding, and how caches work.

## Core ideas

### Instruction-level parallelism and its limits

**Instruction-level parallelism (ILP)** is the number of instructions in a program that could run at the same time because none needs another's result. A pipeline overlaps the stages of consecutive instructions. A **superscalar** core goes further and starts several instructions in the same cycle. Its **issue width** is the maximum number it starts per cycle. A core with width 4 can reach an **IPC** (instructions per cycle) of up to 4, so CPI as low as 0.25.

Three things stop real programs reaching the width.

1. **True (RAW) data dependences.** An instruction that needs another's result must wait for it. No amount of hardware removes this. The longest chain of dependent instructions, weighted by latency, is the **critical path**, and it is a lower bound on execution time.
2. **Control dependences.** As a rule of thumb, typical programs have a branch every few instructions, and the instructions after a branch are not known to be needed until it resolves.
3. **Memory.** A load that misses the cache takes many cycles, and everything that depends on it waits.

The techniques below find independent instructions further ahead in the program (dynamic scheduling), guess the direction of branches (prediction and speculation), and hide cache misses (memory-level techniques).

### Out-of-order execution: three problems, three structures

An **in-order** core issues instructions in program order, so one stalled instruction blocks every later one even when the later ones are independent. An **out-of-order (OoO)** core lets younger instructions run while an older one waits. It needs to solve three problems.

**Problem 1: false dependences.** Two instructions can share a register name without sharing data. A write-after-read (WAR) or write-after-write (WAW) conflict only exists because the program reuses an architectural register, not because a value flows between them. (The earlier hazard chapter noted these cannot occur in a simple in-order pipeline; they become real when instructions complete in a different order than they start.) **Register renaming** removes them. The core has more **physical registers** than the ISA has architectural registers, plus a map table from architectural to physical names. Each instruction that writes a register gets a fresh physical register, and later readers are pointed at it. Only true RAW dependences remain.

**Problem 2: waiting for operands.** Renamed instructions go into a **scheduler** (also called reservation stations or an issue queue). Each entry holds an instruction and tracks which of its source operands are ready. When a result is produced, its tag is broadcast to the entries; an entry whose operands are all ready and whose execution unit is free is selected to execute. This is the **wakeup and select** loop, and it runs every cycle on the critical path of the core, which is one reason scheduler size is limited.

**Problem 3: giving the illusion of order.** Instructions finish out of order, but the architecture must look in-order. The **reorder buffer (ROB)** is a queue holding every in-flight instruction in program order. An instruction enters at allocation, executes whenever its operands arrive, marks itself done, and **retires (commits)** only when it is at the head of the ROB and all older instructions have retired. Architectural state (registers, memory) is only updated at retirement. If an instruction faults, or a branch it followed turns out to be mispredicted, everything younger than it in the ROB is simply discarded. This is how **precise exceptions** (see the chapter on virtual memory and interrupts) survive out-of-order execution: a handler sees the effects of exactly the retired instructions.

```figure
id: ooo-pipeline-structures
kind: diagram
what: A block diagram of an out-of-order core in program-to-result order. Boxes from left to right: fetch with branch predictor, decode, rename (with a map table and a free list of physical registers), then three parallel destinations: the reorder buffer (a circular queue with head and tail pointers, entries marked done or not done), the scheduler/reservation stations, and the load/store queues. The scheduler feeds execution ports (integer, multiply, load/store address, floating-point/vector); results broadcast back to the scheduler and the physical register file and mark ROB entries done. A retirement arrow from the ROB head updates architectural state. Label which parts run in order (fetch to rename, retire) and which out of order (scheduler to execution).
teaches: Where renaming, dynamic scheduling and in-order retirement sit relative to each other, and that only the middle of the machine runs out of order.
```

### The cost of ILP: a schedule you can compute

Take six instructions. The latencies are hypothetical teaching values: load 4 cycles, add 1, multiply 3. A cycle number is when the instruction issues, and its result can be used `latency` cycles later.

| # | Instruction | Depends on |
|---|---|---|
| 0 | `lw x1, 0(x10)` | (none) |
| 1 | `add x2, x1, x3` | 0 |
| 2 | `lw x4, 0(x11)` | (none) |
| 3 | `add x5, x4, x6` | 2 |
| 4 | `mul x7, x2, x5` | 1, 3 |
| 5 | `add x8, x9, x9` | (none) |

The critical path is load → add → multiply: 4 + 1 + 3 = **8 cycles**. No machine can finish sooner. I scheduled the sequence with a short script that issues, each cycle, the oldest ready instructions up to the width:

| Core | Issue cycle of instructions 0 to 5 | Last result ready |
|---|---|---|
| In-order, 1-wide | 1, 5, 6, 10, 11, 12 | cycle 13 |
| Out-of-order, 1-wide | 1, 5, 2, 6, 7, 3 | cycle 9 |
| In-order, 2-wide | 1, 5, 5, 9, 10, 10 | cycle 12 |
| Out-of-order, 2-wide | 1, 5, 1, 5, 6, 2 | cycle 8 |

Read it row by row. The in-order cores sit idle for three cycles after each load: the second load cannot even start until the first add has issued. Out-of-order execution starts the second load in cycle 1 or 2 and overlaps the two load latencies. The 2-wide OoO core reaches 8 cycles, the critical-path bound, so a wider core could not help this sequence. A 6-instruction sequence in 8 cycles is an IPC of 0.75 at best: the dependence chain, not the width, limits the program.

The **cost** of this speed is hardware. The ROB, scheduler and register file must be large enough to hold the instructions between a stalled one and the independent work behind it, and the scheduler is searched and broadcast to every cycle, which costs area and energy.

### Branch prediction and speculation

A pipeline cannot wait for a branch to resolve before fetching the next instruction. The front end **predicts** the branch's direction and target and **speculates**: it fetches, executes and holds the results of instructions along the predicted path. If the prediction was right, nothing is lost. If wrong, the core must flush the wrongly fetched instructions and restart from the right path. The lost time is the **misprediction penalty**, roughly the number of pipeline stages between fetch and branch resolution. Modern high-performance cores typically lose between 10 and 20 cycles per mispredicted branch (a typical range reported in the branch-predictor literature, not a law).

Their cost in CPI is easy to estimate. Say 20 % of instructions are branches and a mispredict costs 15 cycles. Then CPI rises by 0.2 × (misprediction rate) × 15: **0.06** at a 2 % rate, **0.15** at 5 %, **0.30** at 10 %. On a core whose ideal CPI is 1/6 = 0.167 (6-wide), a 5 % rate adds 0.15 and brings CPI to 0.317, an IPC of about 3.2, close to half the ideal. These rates and penalties are illustrative.

#### Predictors, from simple to strong

- **Static prediction.** A fixed rule, such as "backward branches are taken (they are loops), forward branches are not." No state, no learning.
- **One-bit predictor.** Remember the last outcome. A loop that runs 10 iterations, then repeats, takes 9 taken branches and 1 not-taken at its exit. A one-bit predictor mispredicts the exit, and then mispredicts the first branch of the next run of the loop, **twice per loop**: in a simulation of 100 repetitions (1000 branches), 200 mispredictions.
- **Two-bit saturating counter.** A counter from 0 to 3. States 0 and 1 predict not taken, 2 and 3 predict taken; each taken outcome adds 1 (up to 3), each not-taken subtracts 1 (down to 0). Because the prediction only flips after two deviations, the loop-exit branch costs **one** misprediction per loop: 100 in the same simulation, half the one-bit figure. A table of these counters, indexed by the branch's address, is the **bimodal** predictor.
- **History-based predictors.** A counter alone cannot learn a pattern. A branch that alternates taken, not-taken, taken, … is mispredicted 500 times in 1000 by a two-bit counter (it hovers around the middle). If the table is also indexed by the outcomes of the last few branches (the **history**), the predictor sees that after "taken, not-taken" comes "taken". With just 2 bits of history, the alternating pattern is learned and only 2 of 1000 are mispredicted (the warm-up). **Gshare** forms its table index by XOR-ing the global history with the branch address. History length matters: our 10-iteration loop is not learnable with 2 bits of history (104 mispredictions per 1000), but with 10 bits it is (18, the warm-up). Real designs combine several predictors and history lengths and choose among them; the exact designs are proprietary and not fully published.

```figure
id: branch-predictor-fsm
kind: diagram
what: Left, the two-bit saturating counter as a four-state diagram: strongly not taken (0), weakly not taken (1), weakly taken (2), strongly taken (3), with arrows for taken moving right and not-taken moving left, saturating at the ends, and the prediction (N or T) labelled on each state. Right, a trace table for a loop branch that is taken 9 times then not taken once, repeated, showing counter value, prediction and hit/miss for 12 consecutive executions, with a single miss at each loop exit.
teaches: Why a two-bit counter tolerates one anomalous outcome, and how to trace a predictor by hand.
```

#### Targets and returns

Direction is only half of it. To fetch the next instruction in the following cycle, the front end must know the **target address** before the branch is even decoded. A **branch target buffer (BTB)** is a cache, indexed by the branch's address, that stores the targets of recently seen branches. Function **returns** have a target that depends on the caller, so BTBs predict them badly; many processors predict returns with a **return stack buffer**, a small hardware stack that mirrors the call stack (the literature typically reports 4 to 16 entries; the figure varies by design).

### Memory-level techniques

Loads and stores add a problem the register-based machinery does not solve: dependences through memory are not known until the addresses are computed.

- **Load queue and store queue.** In-flight loads and stores are held, in program order, until they retire. A younger load first searches older stores; if one writes the same address, its data is **forwarded** to the load directly (**store-to-load forwarding**) without waiting for the cache.
- **Memory disambiguation.** A load may be ahead of an older store whose address is not yet known. Waiting wastes time; guessing "no conflict" is usually right. The core lets the load go ahead speculatively and, when the store address resolves, checks whether the guess was wrong. If so, it flushes from the load, as with a branch misprediction.
- **Non-blocking caches.** A blocking cache stops on a miss. A non-blocking cache tracks outstanding misses in a small table (often called miss status holding registers or fill buffers) and keeps serving hits, and allows several misses in flight: **memory-level parallelism**. An OoO core's large window exists partly to find the second and third miss while the first is outstanding.
- **Prefetchers.** Hardware watches the stream of addresses and fetches ahead. A simple stride prefetcher notices addresses a, a + s, a + 2s and requests a + 3s early. Useful for regular access patterns, harmless to results, but able to waste bandwidth when wrong.

### The front end

An x86 instruction can be from 1 to 15 bytes, and decoding several per cycle is hard, so high-performance x86 cores decode into simple internal **micro-operations (µops)**, and cache the decoded µops in a **µop cache** so loops skip the decoders. RISC-V and Arm have more regular encodings, which makes decoding easier. Intel's manual for the Golden Cove core gives concrete widths: legacy decode fetches 32 bytes per cycle (up from 16) and has six decoders (up from four), and the µop cache delivers up to eight µops per cycle. The front end is "decoupled": a branch predictor runs ahead and feeds a queue of fetch addresses, and a µop queue buffers decoded work for the back end.

### SIMD and vector extensions

A different way to get parallelism, from the program rather than the hardware's guessing, is **SIMD** (single instruction, multiple data). One instruction applies the same operation to many elements held in a wide register. A 128-bit register holds 128 ÷ 32 = 4 single-precision floats, a 256-bit register 8, a 512-bit register 16. x86 offers this through SSE, AVX and AVX-512 (128, 256 and 512 bits), Arm through NEON and SVE; RISC-V through the V extension.

Fixed-width SIMD bakes the register width into the program, so wider hardware needs recompiled code. The RISC-V Vector extension is **vector-length agnostic**: the program asks the hardware how many elements it can process this time. The instruction `vsetvli rd, rs1, vtype` takes the **application vector length (AVL)**, the number of elements left (`rs1`), and an element width (SEW, here 32 bits) and grouping (LMUL), and returns in `rd` the number the hardware will process, `vl`. The specification guarantees `vl = AVL` if AVL ≤ VLMAX (the hardware maximum), `vl` = VLMAX if AVL ≥ 2 × VLMAX, and something in between otherwise. The loop below adds two arrays of `n` 32-bit integers. It follows the strip-mining pattern in the specification's examples:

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

The same binary runs on any vector width. With hardware that handles 4 elements per pass (VLMAX = 4 with `e32, m1`), n = 1000 takes 250 passes; with 8 elements it takes 125. With n = 10 and VLMAX = 4, `vl` takes the values 4, 4, 2: the last pass handles the **tail** without a separate cleanup loop.

```figure
id: simd-vector-lanes
kind: diagram
what: Two views of c[i] = a[i] + b[i] for 10 elements of 32 bits. Left, scalar code, ten add instructions one per cycle. Right, a vector register of 4 lanes of 32 bits, three passes of the loop with vl = 4, 4, 2, each pass loading a, loading b, one vadd.vv across all lanes, storing c; the last pass shows two lanes inactive.
teaches: How one instruction operates on several elements, and how a length-agnostic loop handles any n including the tail.
```

#### Simultaneous multithreading

An out-of-order core often cannot find enough ILP in one thread to fill its execution units. **Simultaneous multithreading (SMT)** lets two (or more) threads share one core, each with its own architectural registers and program counter, but sharing the execution ports and caches. Instructions from both threads are in the pipeline at once, so one thread's stalls fill with the other's work. Some structures are partitioned between threads: Intel's manual says the µop queue of Golden Cove holds 144 µops for one thread, or 72 per thread when SMT is active. SMT improves throughput per core but slows each thread, and it is a source of side-channel leaks, since two threads share the same caches.

### Security: speculation leaks

Speculative execution is meant to be invisible: wrong-path work is discarded, so the architectural state is unchanged. But wrong-path instructions can change **microarchitectural state**, such as which line is in the cache, and an attacker can measure that by timing. The two papers in the sources define the attacks.

**Spectre** (Kocher et al.) makes a victim speculatively run code it should not. The paper's first example is a bounds check:

```c
if (x < array1_size)
    y = array2[array1[x] * 4096];
```

The attacker first calls this code with valid values of `x` so the predictor learns that the branch is taken. Then it supplies an out-of-bounds `x` chosen so that `array1[x]` is a secret byte k. If `array1_size` is slow to arrive from memory, the processor predicts "in bounds" and speculatively executes the body, loading `array2[k * 4096]` into the cache. The processor then discards the result, but that cache line stays, and the attacker finds which of `array2`'s lines is cached by timing accesses. The cache line reveals k. The paper lists mitigations, including serialising instructions (such as `lfence`) after bounds checks, replacing bounds checks by index masking so that the index cannot go far out of range, and running untrusted code in separate processes so that there is no secret to reach.

**Meltdown** (Lipp et al.) differs: it "exploits side effects of out-of-order execution on modern processors to read arbitrary kernel-memory locations", even though kernel address ranges are marked as inaccessible to user code. In outline, on affected processors a load from a forbidden address can pass its data to dependent instructions before the permission fault takes effect, and those instructions leave a trace in the cache. Operating systems responded by changing how kernel memory is mapped, and later processors changed the hardware.

The lesson for chip designers is that performance features have security consequences, and that any structure that is shared and timing-observable can be a channel. It is also part of the argument for simple, non-speculative accelerators.

## Why accelerators drop this machinery

Everything above costs area and energy, and buys speed on code with irregular control and memory behaviour. An accelerator for dense neural-network math has regular loops, known tensor shapes and abundant data parallelism, so it needs little of it. Two published sources make the point with numbers.

**The Google TPU paper (Jouppi et al., ISCA 2017).** The first-generation TPU's matrix unit has 65,536 8-bit multiply-accumulate units and a peak of 92 tera-operations per second, with a 28 MiB software-managed on-chip memory. The paper states that the TPU, being single-threaded, has "none of the sophisticated microarchitectural features that consume transistors and energy to improve the average case but not the 99th-percentile case: no caches, branch prediction, out-of-order execution, multiprocessing, speculative prefetching, address coalescing, multithreading, context switching". It attributes the chip's small size and low power partly to this minimalism, and notes that deterministic execution suits the 99th-percentile response-time targets of inference services.

**The Hameed et al. study (ISCA 2010).** The authors measured a general-purpose multiprocessor built from simple Tensilica cores running an H.264 video encoder, and found a custom ASIC 500× more energy-efficient. The study's findings: the energy of the actual arithmetic is tiny (hundreds of femtojoules per operation in the 90 nm process they used), so even after adding wide SIMD units and fused instructions, over 90 % of the energy was still "overhead" (instruction fetch, register access, control). Only large special-purpose functional units doing hundreds of operations per instruction brought the design within 3× of the ASIC's energy. Their cores were simple in-order designs, so an out-of-order core's overhead per instruction is, if anything, larger. The 90 nm numbers are dated; the relationship (per-instruction overhead dwarfs the arithmetic, so amortise it over many operations) is the durable lesson.

This is why the matrix-multiply hardware in the next chapters is organised around large arrays of arithmetic units fed from local memories, with control reduced to sequencing. The trade-off is real: such a design runs the code its designers anticipated very well, and a branchy, irregular program poorly, which is why a CPU stays in every system.

## Worked example: scheduling a block, and counting what a flush costs

Use the six-instruction sequence above on a 2-wide OoO core with a six-entry window.

1. **Rename.** The writes to `x1`, `x2`, `x4`, `x5`, `x7`, `x8` each get a new physical register. There are no WAR or WAW conflicts in this sequence anyway; renaming matters when the compiler reuses `x1` for a second load.
2. **Cycle 1.** Instructions 0 and 2 (both loads) have no dependences, so both issue. Instruction 5 (`add x8, x9, x9`) is ready too, but the width is 2 and the older instructions have priority.
3. **Cycle 2.** Instruction 5 issues, and nothing else is ready: the add instructions wait for loads that complete in cycle 5 (issue 1 + latency 4).
4. **Cycle 5.** Instructions 1 and 3 issue, both depending only on a load that has now delivered.
5. **Cycle 6.** Instruction 4 (the multiply) issues, since its inputs from cycle 5 add results are ready, and its result arrives 3 cycles later: the last result is ready at the end of cycle 8, matching the critical path.
6. **Retire.** Results become visible in program order. Instruction 5 completed in cycle 2 but cannot retire until instructions 0 to 4 have retired. If instruction 1 had been a faulting instruction, instructions 2 to 5 would be discarded.

Now add a mispredicted branch just before instruction 0. The window of six instructions fetched down the wrong path is flushed, and the front end restarts: with a 15-cycle penalty (hypothetical), the sequence's 8 cycles become 23, so one misprediction nearly triples the time of this block.

## How to read a CPU microarchitecture block diagram

Vendor diagrams look different but share a structure. Read them in the order an instruction travels.

1. **Find the front end.** Look for the instruction cache, branch predictor (BPU), decoders, µop cache, and the queue after them. Note the widths on the arrows or in the text: Intel's Golden Cove diagram shows a 32 KB instruction cache, six decoders and a µop cache.
2. **Find the allocation/rename stage.** This is the narrowest point, the **machine width**. The Golden Cove section states allocation of 6 µops per cycle (up from 5) and retirement of 8 (up from 4). Peak IPC cannot exceed the narrowest of fetch, decode, allocation and retirement.
3. **Find the scheduler and the execution ports.** Count ports and what each does: integer ALUs, address generation units, load and store data ports, vector/FMA units. The manual's table lists 12 ports for Golden Cove (up from 10), including three load ports and two store-data ports.
4. **Find the load/store path and caches.** Load buffer, store buffer, data TLB, L1 data cache (48 KB in Golden Cove), then the mid-level cache (1.25 MB on client parts, 2 MB on server parts, per the manual).
5. **Ask what is missing.** The diagram shows capacities and widths, not latencies, ROB size, predictor details or clock. The manual says only that key buffers were "significantly" enlarged. Never infer numbers the figure does not give.
6. **Convert widths to bounds.** A 6-wide allocation limits sustained throughput to 6 µops per cycle; real programs reach far less because of the three ILP limits.

```figure
id: golden-cove-reading-guide
kind: photo-annotated
what: The Golden Cove core pipeline diagram from the Intel optimization manual (Figure 2-1) redrawn with numbered callouts: 1 front end (32 KB instruction cache, branch predictor, decode, µop cache, µop queue), 2 allocate/rename (6 µops per cycle), 3 scheduler, 4 execution ports P0 to P11 grouped into integer, vector and memory, 5 load and store buffers with the data TLB, 6 48 KB L1 data cache and the mid-level cache. A side column notes the quoted width at each stage.
teaches: A reading order for any out-of-order core diagram, and which numbers on it bound throughput.
```

## Common mistakes

- **Equating a wider core with a faster program.** The critical path and misprediction penalties cap IPC; width only helps when independent work exists.
- **Thinking out-of-order means results become visible out of order.** Execution is out of order; retirement, and so architectural state, is in order.
- **Confusing renaming with caching.** Renaming maps architectural names to physical registers to remove false dependences; no data is copied or reused.
- **Believing a mispredicted branch is just one lost cycle.** The penalty is the depth of the pipeline up to branch resolution, plus all the wrong-path work.
- **Calling speculation a bug.** It is a design choice that works as long as its architecturally visible effects are undone. The vulnerabilities come from effects the architecture does not define, like cache state.
- **Assuming fixed-width SIMD code is portable across widths.** AVX code written for 256 bits does not use 512-bit hardware; vector-length-agnostic code does.
- **Quoting a CPU's width as its performance.** Decode or allocation width is an upper bound, not a measurement.

## Check yourself

<details><summary>1. A 4-wide in-order core runs code with CPI 1.6. What fraction of its peak throughput is it achieving, and what does that suggest about whether widening to 8 would help?</summary>

Peak is IPC 4 (CPI 0.25). Achieved IPC is 1 ÷ 1.6 = 0.625, or 0.625 ÷ 4 = 16 % of peak. The width is mostly unused, so stalls from dependences, branches or cache misses dominate; widening to 8 would not help, since the limit is not width.
</details>

<details><summary>2. Compute the critical path of: `lw x1,0(x5)` (4 cycles), `add x2,x1,x1` (1), `mul x3,x2,x2` (3), `add x4,x3,x6` (1), and an independent `lw x7,0(x8)` (4). What is the minimum time for all five, and can any machine beat it?</summary>

The chain `lw → add → mul → add` is 4 + 1 + 3 + 1 = 9 cycles. The independent load takes 4 cycles and can overlap with the chain. The lower bound is therefore 9 cycles, and no machine can do better, however wide, because each instruction in the chain needs the previous result.
</details>

<details><summary>3. A branch is taken 7 times, then not taken once, repeating. A two-bit counter starts at 3 (strongly taken). How many mispredictions per period in steady state? Compare with a one-bit predictor.</summary>

Two-bit: on the single not-taken outcome the counter goes 3 → 2 but still predicts taken, so the exit is one miss; the next taken outcome moves 2 → 3. One miss per 8 branches. One-bit: the exit is a miss and sets the state to not-taken, so the next taken outcome is also a miss: two per 8. The two-bit counter halves the misses on this pattern.
</details>

<details><summary>4. 25 % of instructions are branches, the predictor is 96 % accurate, the penalty is 12 cycles and the ideal CPI is 0.25. What is the CPI, and how much does it improve if accuracy rises to 98 %?</summary>

Mispredicts per instruction: 0.25 × 0.04 = 0.01, costing 0.01 × 12 = 0.12 cycles, so CPI = 0.25 + 0.12 = 0.37. At 98 %: 0.25 × 0.02 × 12 = 0.06, CPI = 0.31. That is a speedup of 0.37 ÷ 0.31 = 1.19, about 19 %, from two points of accuracy.
</details>

<details><summary>5. A loop of `n = 1000` 32-bit elements runs on vector hardware with VLMAX = 8 at `e32, m1`. How many iterations does the strip-mined loop execute, and what are the last `vl` values if n = 1003?</summary>

1000 ÷ 8 = 125 passes. For n = 1003: 125 passes of 8 cover 1000 elements, then 3 remain, so a 126th pass runs with vl = 3. Total 126 passes. The specification guarantees vl = AVL whenever AVL ≤ VLMAX, so the tail is handled by the same loop.
</details>

<details><summary>6. Why does the Spectre bounds-check example need the attacker to first call the function with in-bounds values?</summary>

To train the branch predictor. The predictor decides which way to speculate from past outcomes of that branch. Repeated in-bounds calls teach it that the check usually passes, so on the malicious call, while the real bounds comparison waits for `array1_size` to arrive from memory, the core speculates down the "in bounds" path and executes the out-of-bounds load.
</details>

## Go deeper

**Experiments.** On any Linux machine, run the same sorting or summation loop over a sorted and a shuffled array and compare run times: the loop has a data-dependent branch and the difference is branch misprediction. Use `perf stat -e branches,branch-misses` to count them. Write your own version of the predictor simulation here, feed it traces from a small program, and compare bimodal and gshare accuracy. If you built the CPU in the earlier chapters, add a two-bit branch predictor to your pipeline and measure the CPI change on your test program.

**Read.** The Intel optimization manual's microarchitecture chapters, which show real diagrams. The Spectre and Meltdown papers are short and readable, and the Hameed and TPU papers give the energy argument in the authors' words. For an open design to study, the RISC-V BOOM out-of-order core is documented and has published design descriptions.

**Books.** *Computer Architecture: A Quantitative Approach* by Hennessy and Patterson has full chapters on instruction-level parallelism, dynamic scheduling, speculation and vector processing. *Modern Processor Design* by Shen and Lipasti covers superscalar design in depth.

**Where this goes next.** The next chapter puts several of these cores on one chip and asks what happens when they share memory. The GPU chapter then shows a design that drops most of this machinery and spends the area on thousands of simple lanes instead.
