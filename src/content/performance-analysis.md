---
title: "Measuring performance: CPI, Amdahl and profiling"
summary: Run time as instructions × CPI × clock period, how much faster more cores or an accelerator can make a program (Amdahl and Gustafson), how to time code honestly, and how a profile shows what to speed up.
level: intermediate
minutes: 25
format: lessons
prerequisites: [caches-memory-hierarchy]
needs:
  - instructions, the steps a processor carries out one after another | instruction-sets-riscv
  - clock frequency and clock period | clocks-and-timing
  - pipeline stalls, when an instruction waits extra cycles | pipelining-hazards
  - cache misses, and why memory is slow | caches-memory-hierarchy
  - threads running on several cores at once | multicore-coherence-consistency
reviewed: 2026-11-30
sources:
  - Gustafson, Reevaluating Amdahl's Law (CACM, May 1988; states Amdahl's law and the scaled-speedup alternative) | https://dl.acm.org/doi/10.1145/42411.42415
  - Hoefler and Belli, Scientific Benchmarking of Parallel Computing Systems (SC15) | https://htor.inf.ethz.ch/publications/img/hoefler-scientific-benchmarking.pdf
  - Dean and Barroso, The Tail at Scale (CACM, February 2013) | https://www.barroso.org/publications/TheTailAtScale.pdf
  - SPEC CPU 2017 overview | https://www.spec.org/cpu2017/Docs/overview.html
  - Reddi et al., MLPerf Inference Benchmark (arXiv:1911.02549, ISCA 2020) | https://arxiv.org/pdf/1911.02549
  - MLCommons, MLPerf Inference benchmark page | https://mlcommons.org/benchmarks/inference-datacenter/
  - Linux perf wiki, tutorial | https://perfwiki.github.io/main/tutorial/
  - Brendan Gregg, Flame Graphs | https://www.brendangregg.com/flamegraphs.html
  - gem5 simulator, About | https://www.gem5.org/about/
  - Cycles per instruction (weighted CPI from an instruction mix, worked examples) | https://en.wikipedia.org/wiki/Cycles_per_instruction
  - Iron law of processor performance | https://en.wikipedia.org/wiki/Iron_law_of_processor_performance
  - Python documentation, time module (perf_counter and process_time) | https://docs.python.org/3/library/time.html
  - Linux man page clock_gettime(2) (wall-clock and per-process CPU-time clocks) | https://man7.org/linux/man-pages/man2/clock_gettime.2.html
---

## Why this matters

"Chip A is 3× faster" is the most common claim in AI hardware, and often misleading. Before you design an accelerator or tune a program, you need to know where the time goes, how much a speed-up can possibly give, and whether a measured difference is real.

## What you will be able to do

- Work out run time from instruction count, CPI and clock.
- Predict the best speed-up from more cores or an accelerator.
- Time code honestly and use a profile to choose what to speed up.

## Time is three numbers multiplied

Run time = instructions × CPI × clock period. **CPI** (cycles per instruction) is how many clock ticks an instruction takes on average. This is the **iron law** of performance: a slower clock still wins if it needs enough fewer cycles.

```figure
id: perf-equation-breakdown
kind: interactive
what: A rectangle whose width is the instruction count (0.5 to 1.5 billion) and whose height is the CPI (0.5 to 2), so its area is the number of clock cycles; its right edge and top edge are dragged. Beside it a clock waveform whose period is set by dragging its second rising edge (1 to 5 GHz). Below, a time bar shows cycles × period, with marks for machine A (3 GHz, CPI 1.2, 0.40 s) and machine B (2.5 GHz, CPI 0.9, 0.36 s), and buttons load each machine.
teaches: Run time is the product of instruction count, CPI and clock period, so a machine with the slower clock can finish first.
```

<details class="more"><summary>More detail: two machines worked through, and why clock rate and MIPS mislead</summary>

Machine A runs at 3 GHz with CPI 1.2; machine B runs at 2.5 GHz with CPI 0.9; both execute 10<sup>9</sup> instructions of the same program.

- A: 10<sup>9</sup> × 1.2 ÷ (3 × 10<sup>9</sup>) = **0.40 s**
- B: 10<sup>9</sup> × 0.9 ÷ (2.5 × 10<sup>9</sup>) = **0.36 s**

B is 0.40 ÷ 0.36 = 1.11× faster despite the lower clock. The equation is an identity, not a model, and it says who can change what. Instruction count depends on the program, the compiler and the instruction set. CPI depends on the microarchitecture and the program (cache misses, branch mispredictions, dependences). The clock period depends on the circuit design and the manufacturing process. Improving one while worsening another can lose overall. The name "iron law" is credited to Douglas Clark, from work with Joel Emer in the 1980s.

**MIPS** (millions of instructions per second) = instructions ÷ (time × 10<sup>6</sup>) = clock rate ÷ (CPI × 10<sup>6</sup>). It counts instructions, but instructions differ in how much work they do. Machine X runs a program in 1.0 × 10<sup>9</sup> instructions at CPI 1.5 and 2 GHz: 0.75 s, which is 1333 MIPS. Machine Y has a simpler instruction set, needs 2.0 × 10<sup>9</sup> instructions at CPI 1.0 and 2 GHz: 1.0 s, which is 2000 MIPS. Y has the higher MIPS and is slower. The same trap applies to FLOPS (floating-point operations per second) or TOPS quoted without saying what the operations achieve.

**Peak versus sustained.** A chip's peak figure is its number of units times its clock rate; no real program reaches it. A system that sustains 40 TFLOPS on a 100 TFLOPS peak runs at 40 % of peak, which can be excellent for a real model or poor for a dense kernel. Ask what fraction of peak the baseline reached too.

</details>

## CPI is an average over the mix

Different kinds of instruction take different numbers of cycles. A program's CPI is their average, weighted by how often each kind runs: multiply each share by its cycles and add.

```figure
id: cpi-instruction-mix
kind: interactive
what: Five columns side by side for load, store, arithmetic, branch and jump instructions. Each column's width is its share of the instructions (50, 25, 15, 8 and 2 %) and its height is its cycles (5, 4, 4, 3 and 3), so its area is its part of the CPI. A dashed line at the average height is labelled CPI = 4.40. Tabs under the columns drag the boundaries between kinds; clicking a column and dragging its top changes its cycles.
teaches: CPI is a weighted average, so the most common kind of instruction matters most, and the CPI changes with the program's mix.
```

<details class="more"><summary>More detail: the example mix, CPI as base plus stalls, and reading it from counters</summary>

The drawing's starting mix is illustrative, not a measurement: it is the classic textbook-style example given in Wikipedia's *Cycles per instruction* article, for a simple processor that takes several cycles per instruction: CPI = (5 × 50 + 4 × 25 + 4 × 15 + 3 × 8 + 3 × 2) ÷ 100 = 440 ÷ 100 = **4.4**. The same article's second example: 45,000 integer arithmetic instructions at 1 cycle and 55,000 others (data transfer, floating point and control) at 2 cycles give CPI = 155,000 ÷ 100,000 = 1.55; at 400 MHz the run takes 1.55 × 100,000 ÷ (400 × 10<sup>6</sup>) = 0.3875 ms.

On a pipelined processor, CPI is better written as a sum: a **base CPI** the pipeline reaches with no stalls, plus stall cycles per instruction from branch mispredictions, cache misses and other hazards. Writing it as a sum tells you which cause to attack.

**Reading it from counters.** Processors have **performance counters**: registers that count events such as cycles, instructions, branch mispredictions and cache misses. On Linux, `perf stat` reports the totals. Suppose (invented numbers, to show the method) a run reports 8.0 × 10<sup>9</sup> instructions, 6.0 × 10<sup>9</sup> cycles, 10 × 10<sup>6</sup> last-level-cache misses and 80 × 10<sup>6</sup> branch mispredictions.

1. **IPC** (instructions per cycle, 1 ÷ CPI) = 8.0 ÷ 6.0 = **1.33**. If the core can finish 4 per cycle, there is stall time to explain.
2. **MPKI** (misses per thousand instructions): cache 10 × 10<sup>6</sup> ÷ 8.0 × 10<sup>9</sup> × 1000 = **1.25**; branches **10**.
3. **Bound each cause.** With an assumed 200-cycle memory latency, the misses cost at most 2.0 × 10<sup>9</sup> cycles, **33 %** of all cycles (an upper bound: out-of-order cores overlap misses). With an assumed 15-cycle misprediction penalty, 80 × 10<sup>6</sup> × 15 = 1.2 × 10<sup>9</sup> cycles, **20 %**.
4. **Predict the gain.** Removing the whole branch cost gives 1 ÷ 0.8 = 1.25×; removing half of it, 1.11×.

</details>

## Amdahl: what you leave alone sets the limit

If a fraction p of the run gets n times faster, the whole program speeds up by 1 ÷ ((1 − p) + p ÷ n). However big n gets, it never passes 1 ÷ (1 − p). So an AI accelerator that runs the matrix maths 20× faster may speed the program up only 3×.

```figure
id: amdahl-offload-bars
kind: interactive
what: Three time bars for a 10 s program. The top bar splits into everything else and matrix maths (70 % to start), with a draggable boundary. The middle bar shows the same program with an accelerator (speed chosen by dragging a marker on a 1× to 100× scale) plus 0.5 s of data transfer, which can be switched off; at 20× it is 3.85 s, 2.60× faster. The bottom bar shows an infinitely fast accelerator: only the other work and the transfer remain, a limit of 2.86× (3.33× without the transfer).
teaches: Only the offloaded part gets faster; the rest of the program and the data movement set a ceiling that no accelerator can beat.
```

<details class="more"><summary>More detail: the numbers, and the law as Gustafson states it</summary>

With p = 0.9:

| Processors n | Speedup = 1 ÷ (0.1 + 0.9 ÷ n) |
|---|---|
| 8 | 4.71 |
| 64 | 8.77 |
| 1024 | 9.91 |
| limit | 10 |

A program that is 90 % parallel can never go more than 10× faster, however many processors you add.

**The accelerator example.** A profile shows a matrix kernel taking 70 % of a 10 s program and an accelerator runs it 20× faster: speedup = 1 ÷ (0.30 + 0.70 ÷ 20) = 1 ÷ 0.335 = **2.99**, with a ceiling of 1 ÷ 0.30 = 3.33. If moving data to and from the accelerator costs another 0.5 s, the total is 3 + 0.35 + 0.5 = 3.85 s, a speedup of **2.60**. Overheads count as extra serial time, which is why an accelerator that is superb on its own can disappoint in a system.

Gustafson's 1988 paper states the law as speedup = (s + p) ÷ (s + p ÷ N), where s and p are the serial and parallel times, and attributes it to Gene Amdahl's 1967 argument.

</details>

## More cores: the same job, or a bigger one

Amdahl keeps the job fixed. **Gustafson's law** asks how much more work n cores finish in the same time: scaled speedup = n − (n − 1) × s, where s is the serial share of the run on n cores. Training a bigger model on more chips is this kind of question.

```figure
id: amdahl-gustafson-plot
kind: interactive
what: Speedup (0 to 70) against core count n (1 to 64). The ideal diagonal, Amdahl's law with serial share 10 % flattening towards a dashed ceiling at 10 (4.71 at n = 8, 8.77 at 64), and Gustafson's scaled speedup with the same serial share, a nearly straight line reaching 57.7 at 64. A marker on the axis drags n; under the plot, time bars for one core, n cores on the same job, and n cores on n times the work, with a draggable boundary that sets the serial share.
teaches: The same serial share caps a fixed job at a plateau while a job that grows with the machine keeps gaining, and which law applies depends on whether the work grows.
```

<details class="more"><summary>More detail: the formula, and which law fits</summary>

Gustafson writes the scaled speedup as N + (1 − N) × s′, the same thing, where s′ is the serial share of the time on the *parallel* machine. With s′ = 0.1 and N = 64 it is 64 + (1 − 64) × 0.1 = **57.7**, while Amdahl's law with the same 10 % serial share gives a limit of 10.

The two answer different questions; they do not contradict each other. Amdahl answers "how much faster will this fixed job run?" and Gustafson answers "how much larger a job can I finish in the same time?" Training a larger model on more accelerators in the same time is a Gustafson-style question. Serving one fixed request as fast as possible is an Amdahl-style one.

</details>

## Wall-clock time is what you wait for

**Wall-clock time** runs from start to finish, like a stopwatch. **CPU time** adds up the time the processor spent running your program, over all its threads. Waiting for a disk or an accelerator adds wall-clock time but no CPU time.

```figure
id: wall-vs-cpu-time
kind: interactive
what: Four thread lanes on a 0 to 5 s time axis. Thread 1 works for 1 s, then waits (a grey block whose right edge is dragged, 0 to 2 s), then 2 s of work is shared between 1 to 4 threads, chosen by dragging a tab down the lanes. A stopwatch bracket above shows the wall-clock time; a bar below adds every busy stretch end to end to show the CPU time, which stays at 3 s.
teaches: Waiting adds wall-clock time but no CPU time, and more threads cut wall-clock time without cutting CPU time, so the two can differ in either direction.
```

<details class="more"><summary>More detail: timers, latency, throughput and the slow tail</summary>

**Timers.** In Python, `time.perf_counter()` is a wall-clock timer that includes time spent sleeping; `time.process_time()` is "the sum of the system and user CPU time of the current process" and excludes sleep. On Linux, `CLOCK_PROCESS_CPUTIME_ID` "measures CPU time consumed by all threads in the process". Measure what the user waits for with a wall-clock timer.

**Latency** is the time for one task from request to response. **Throughput** is tasks completed per unit time. Batching raises throughput and raises latency. **Little's law** links them: the average number of tasks in the system equals the arrival rate times the average time each spends there (L = λW). A server handling 1000 requests per second at 20 ms average latency has 1000 × 0.020 = 20 requests in flight on average.

**The tail.** The **p99 latency** (99th percentile) is the value 99 % of requests are faster than. For 20 invented latencies in ms (8, 9, 9, 10, 10, 10, 11, 11, 12, 12, 12, 13, 13, 14, 15, 16, 18, 22, 35, 120), the mean is 19.0 ms, the median 12 ms, p90 22 ms, p95 35 ms and p99 (nearest rank: the 20th of 20) 120 ms. The mean describes almost nobody's experience. Dean and Barroso: if one request in a hundred is slow and a user request waits for 100 servers, 1 − 0.99<sup>100</sup> = **63 %** of user requests are slow; with one in 10,000 and 2,000 servers, 1 − 0.9999<sup>2000</sup> = **18 %**. A collective operation across thousands of accelerators likewise finishes when the slowest one does.

**Benchmark suites** fix what to run. **SPEC CPU 2017** has 43 benchmarks drawn from real applications and measures the processor, memory and compiler together, not networking, graphics or I/O. Each score is a reference machine's time over the measured time; the suite score is the geometric mean of those ratios, using the median of three runs or the slower of two. SPEC says no standard benchmark replaces measuring your own application. **MLPerf Inference** defines each benchmark by a dataset and a quality target (in its first version, almost all within 1 % of the FP32 reference model's accuracy) and four scenarios: single-stream (90th-percentile latency), multistream (streams supported), server (queries per second under a latency bound) and offline (throughput). Its closed division requires the reference model; power is measured at the wall for the whole system. Check the current rules before relying on a figure.

</details>

## Warm up, repeat, report the spread

The first run is often slow: caches are cold and code is still loading. Throw it away, run many times, and report the spread, not one number. If two results' ranges overlap, you have not shown a difference.

```figure
id: run-time-spread
kind: interactive
what: Twelve run times as dots against run number (9.8 to 10.9 s); run 1 is 10.8 s, the others 10.0 to 10.4 s. A tab above the plot drags the warm-up cut, a tab below drags how many runs were made. The kept runs get a mean line and a shaded 95 % confidence band; read-outs give the mean, median, standard deviation and band (10.225 ± 0.138 s with all twelve, 10.173 ± 0.085 s without run 1). With one run kept, the figure says there is no spread.
teaches: One run tells you nothing about noise; a cold first run skews the mean and inflates the spread; more runs narrow the range of the mean.
```

<details class="more"><summary>More detail: the statistics, averaging results fairly, and energy</summary>

**The numbers.** The twelve invented run times are 10.8, 10.1, 10.2, 10.0, 10.3, 10.1, 10.2, 10.4, 10.1, 10.2, 10.0, 10.3 s. Over all 12 the mean is 10.225 s, the standard deviation 0.218 s and the 95 % confidence interval of the mean ±0.138 s (t-distribution, 11 degrees of freedom, t = 2.201). Dropping the first run gives 10.173 s, 0.127 s and ±0.085 s. The median is 10.2 s either way. The single warm-up run inflated the standard deviation by about 70 %.

**Rules** (after Hoefler and Belli, whose survey of 120 papers found it often unclear whether reported gains were real or chance): warm up and say so; repeat; report the spread; do not assume a normal distribution without checking (run times often have a long upper tail); control and document the environment (clock frequencies, thread placement, compiler flags, versions, inputs); measure the whole application.

**Averaging.** Two machines, two benchmarks: A takes 1 s and 1000 s; B takes 10 s and 100 s. Normalised to A, B's ratios are 10 and 0.1, arithmetic mean 5.05: B looks five times slower. Normalised to B, A looks five times slower. Both cannot be true. The geometric mean of ratios is 1.0 either way, and total time is 1001 s against 110 s, so B finishes the whole job 9.1× faster. Hoefler and Belli: use the arithmetic mean for times, the harmonic mean for rates, and summarise ratios only when the underlying times are not available. A 100 Gflop job taking 10, 100 and 40 s has rates 10, 1 and 2.5 Gflop/s: their arithmetic mean, 4.5, is wrong; the harmonic mean, 2, matches 300 Gflop over 150 s.

**Reading someone else's chart.** Does the axis start at zero? What is the baseline, and is it tuned? Peak or sustained? One flattering workload or a suite? Chip, card or whole system? Where are the error bars and the cases where the design lost?

**Energy.** Energy per task = average power × time. Design X draws 100 W for 1.0 s: 100 J. Design Y draws 60 W for 1.5 s: 90 J, less energy. The **energy-delay product** (EDP = energy × time) is 100 J·s for X and 135 J·s for Y, so X wins on EDP; ED²P (energy × time²) weights speed more (100 against 202.5). Which metric is right depends on the product, so always state it.

</details>

## Profile first, then speed up the hot spot

A **profiler** records where the program is many times a second and shows which functions take the most time: the **hot spot**. Making a function that takes 7 % of the time faster saves at most 7 %. The roofline chapter then asks whether a hot spot is waiting on arithmetic or on memory.

```figure
id: flame-graph-reading
kind: interactive
what: An invented flame graph of one training step on a CPU: main at the bottom (100 %), train_step above it (95 %), then backward (40 %), forward (50 %) and optimizer (5 %), with gelu (7 %), layernorm (8 %) and matmul (35 %) on forward and gemm_kernel (33 %) on matmul, ordered alphabetically. Clicking a box selects it; dragging its right edge makes that function 1× to 10× faster, hatching the time saved. A bar below shows the whole run: gelu 10× faster gives 1.07×, matmul 10× faster gives 1.46×.
teaches: How to read a flame graph (width is share of samples, height is call depth, order is not time), and that only the wide boxes are worth speeding up.
```

<details class="more"><summary>More detail: sampling and tracing, counter pitfalls, simulators, and a method</summary>

**Sampling** interrupts the program every so often and records where it is (the program counter and the call stack). Overhead is low, but the result is statistical and short events can be missed. Linux `perf record` targets 1000 samples per second by default; `perf report` sums them by function. **Tracing** records every event of interest with a timestamp (every function entry, kernel launch, memory copy): exact order and gaps, at the cost of overhead. GPU timeline tools such as NVIDIA Nsight Systems work this way, and show an accelerator sitting idle while the host prepares the next batch.

**Flame graphs** (Brendan Gregg) draw sampled stacks. The y axis is stack depth from the bottom; the width of a box is how often it was on the stack; the x axis is "sorted alphabetically (it is not the passage of time)". Look for the widest boxes, then follow them down to see who called them.

**Counter pitfalls,** from the perf tutorial: with more events than counters, counts are scaled, "an estimate not an actual count"; `cache-misses` usually means last-level-cache misses; sampling "introduces skids", so the recorded instruction may be a little past the culprit; and the `cycles` event does not count while the processor is idle, so it is not wall-clock time. Vendor tools (Intel VTune, AMD uProf, NVIDIA Nsight Compute) build on the same counters.

**Before the chip exists,** use models. The gem5 simulator models processors from a simple fixed-CPI core to a detailed out-of-order one, with caches and DRAM; detailed models are slow and only as good as their validation. Analytical models such as the iron law or the roofline run instantly but leave effects out.

**A method.** 1. Set the goal and metric (p99 latency, throughput, energy per task). 2. Get a reliable baseline. 3. Measure end to end: host, transfers, accelerator. 4. Profile to find the hot spot. 5. Classify the limit: compute, memory bandwidth, memory latency, branches, too little parallel work, or overheads. 6. Predict the gain with Amdahl's law before changing anything. 7. Change one thing, re-measure, compare the spreads. 8. Repeat until the target is met.

</details>

## Common mistakes

- **Quoting clock rate as speed.** Run time also depends on instruction count and CPI.
- **Speeding up what is not the hot spot.** Making 5 % of the run 10× faster gives 1 ÷ (0.95 + 0.005) = 1.05×.
- **Forgetting the data transfer to an accelerator.** It is time the accelerator cannot shrink.
- **Timing one run, or keeping the warm-up run.** One run has no spread; a cold run skews the mean.
- **Mixing up CPU time and wall-clock time.** Users wait for the wall clock.

## Check yourself

<details><summary>1. A program runs 4 × 10<sup>9</sup> instructions at CPI 1.5 on a 2 GHz core. How long does it take? A compiler change cuts instructions by 20 % but raises CPI to 1.7. Is it a win?</summary>

Original: 4 × 10<sup>9</sup> × 1.5 ÷ (2 × 10<sup>9</sup>) = 3.0 s. New: 3.2 × 10<sup>9</sup> × 1.7 ÷ (2 × 10<sup>9</sup>) = 2.72 s. It is a win of 3.0 ÷ 2.72 = 1.10×, because the instruction count fell by more than CPI rose (0.8 × 1.7 = 1.36 < 1.5).
</details>

<details><summary>2. Half of a program's instructions take 1 cycle, 30 % take 3 cycles and 20 % take 2 cycles. What is the CPI, and which kind adds the most to it?</summary>

CPI = 0.5 × 1 + 0.3 × 3 + 0.2 × 2 = 0.5 + 0.9 + 0.4 = 1.8. The 3-cycle kind adds the most (0.9), even though it is not the most common.
</details>

<details><summary>3. 80 % of a job parallelises perfectly. What speedup do you get on 16 cores, and what is the most any number of cores can give?</summary>

1 ÷ (0.2 + 0.8 ÷ 16) = 1 ÷ 0.25 = 4.0. The limit is 1 ÷ 0.2 = 5. Doubling to 32 cores gives 1 ÷ (0.2 + 0.025) = 4.44, a small gain for twice the hardware.
</details>

<details><summary>4. A job's serial part takes 5 % of the run on a 100-core machine. What is Gustafson's scaled speedup, and why is it so much higher than Amdahl's limit of 20?</summary>

100 − 99 × 0.05 = 95.05. Gustafson lets the job grow with the machine, so the parallel part grows while the serial part stays the same size. Amdahl keeps the job fixed, so the serial part ends up dominating.
</details>

<details><summary>5. A profile shows a function on the stack in 20 % of samples. You make it 4× faster. How much faster is the whole run?</summary>

1 ÷ (0.8 + 0.2 ÷ 4) = 1 ÷ 0.85 = 1.18×. Even removing the function entirely could not beat 1 ÷ 0.8 = 1.25×.
</details>

<details><summary>6. A program reports 8 s of CPU time but only 2 s of wall-clock time. What is going on? Another reports 1 s of CPU time and 5 s of wall-clock time. What is it doing?</summary>

The first is running on about four threads at once, each adding its busy time to the CPU total. The second spends most of its time waiting, for example for a disk, the network or an accelerator, which adds wall-clock time but no CPU time.
</details>

<details><summary>Challenge (uses More detail): 7. A request fans out to 50 servers in parallel, each with a 2 % chance of being slow. What fraction of requests are slow? What per-server rate keeps it under 1 %?</summary>

1 − 0.98<sup>50</sup> = 1 − 0.364 = 0.636, so about 64 %. For under 1 %, (1 − q)<sup>50</sup> > 0.99, so q < 1 − 0.99<sup>1/50</sup> ≈ 0.0002, about 0.02 %. A tail that is rare per server dominates at scale.
</details>

<details><summary>Challenge (uses More detail): 8. Chip P takes 2 s and 8 s on two benchmarks; chip Q takes 4 s and 4 s. Which is faster by total time, and what do the arithmetic and geometric means of Q's time ratios to P say?</summary>

Totals: P 10 s, Q 8 s, so Q finishes the pair 1.25× faster. Ratios Q ÷ P are 2 and 0.5: arithmetic mean 1.25 (Q looks 25 % slower), geometric mean √(2 × 0.5) = 1.0 (equal). Three summaries, three stories; if both benchmarks run once, total time answers the question.
</details>

<details><summary>Challenge (uses More detail): 9. Design X: 80 W, 2.0 s per task. Design Y: 50 W, 3.0 s per task. Compute energy and EDP for each, and say which suits a phone and which a latency-critical server.</summary>

X: 160 J, EDP 320 J·s. Y: 150 J, EDP 450 J·s. Y uses about 6 % less energy, which favours a battery-powered phone; X is 1.4× better on EDP and faster, which favours a server with a latency target.
</details>

## Go deeper

**Do it.** Time a small program 30 times with `time.perf_counter()`, drop the warm-up, and report the median and a 95 % range. On Linux, run `perf stat -e cycles,instructions,branch-misses,cache-misses` and work out IPC; record with `perf record -g` and draw a flame graph with Brendan Gregg's FlameGraph scripts.

**Read.** Hoefler and Belli's twelve benchmarking rules; Gustafson's short paper; Dean and Barroso's *The Tail at Scale*; *Computer Architecture: A Quantitative Approach* by Hennessy and Patterson.

**Next.** The GPU chapter applies these tools to massively parallel hardware; the roofline chapter turns "which limit is it?" into a plot.
