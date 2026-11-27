---
title: "Measuring performance: CPI, Amdahl and profiling"
summary: The processor performance equation, Amdahl's and Gustafson's laws, how to measure and summarise results honestly, how profilers and counters find bottlenecks, and how to spot a misleading performance claim.
level: intermediate
minutes: 50
prerequisites: [caches-memory-hierarchy]
reviewed: 2026-11-27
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
---

## Why this matters

"Chip A is 3× faster than chip B" is the most common sentence in AI hardware, and it is wrong, incomplete or misleading more often than it is useful. Faster at what, measured how, against which baseline, at what power, at what latency target? Deciding whether an accelerator design is good, or whether a kernel is worth optimising, starts with measurements you can trust and numbers you can interpret.

This chapter gives you the tools to do that: the equation that breaks execution time into parts, the laws that bound what parallelism and offloading can achieve, the statistics that separate a real difference from noise, and the profilers and counters that point at the actual bottleneck. These are what you use to read a vendor's benchmark chart critically, to validate your own accelerator model against reality, and to decide where to spend design effort. The next chapters on GPUs and the roofline model rely on all of it.

## What you will be able to do

- Use the processor performance equation to compare designs and explain why clock rate and MIPS mislead.
- Apply Amdahl's law and Gustafson's law, including to offloading work to an accelerator, and say which one fits a situation.
- Design a measurement: warm up, repeat, summarise with the right statistics, and report variation.
- Describe latency, throughput and tail latency, and relate them with Little's law.
- Choose between sampling and tracing, use performance counters, and read a flame graph.
- Compare designs on energy as well as time.
- Spot common tricks in performance charts and claims, and apply a step-by-step method to find a bottleneck.

This chapter assumes you know what a CPU pipeline and a cache are, and that CPI means cycles per instruction.

## Core ideas

### The processor performance equation

For a given program on a given machine:

**execution time = instructions × CPI × clock period = (instructions × CPI) ÷ clock frequency**

where CPI is the average number of cycles per instruction. It is an identity, not a model: time is the number of instructions executed, times the average cycles each takes, times the duration of a cycle. It also tells you what can be changed. Instruction count depends on the program, the compiler and the instruction set. CPI depends on the microarchitecture and the program (cache misses, branch mispredictions, dependences). The clock period depends on the circuit design and the process technology. Improving one while worsening another can lose overall.

Example. Machine A runs at 3 GHz with CPI 1.2; machine B runs at 2.5 GHz with CPI 0.9; both execute 10<sup>9</sup> instructions of the same program.

- A: 10<sup>9</sup> × 1.2 ÷ (3 × 10<sup>9</sup>) = **0.40 s**
- B: 10<sup>9</sup> × 0.9 ÷ (2.5 × 10<sup>9</sup>) = **0.36 s**

B is 0.40 ÷ 0.36 = 1.11× faster despite the lower clock. Clock rate alone says nothing.

#### Why MIPS misleads

**MIPS** (millions of instructions per second) = instruction count ÷ (time × 10<sup>6</sup>) = clock rate ÷ (CPI × 10<sup>6</sup>). It counts instructions, but instructions differ in how much work they do. Machine X runs a program in 1.0 × 10<sup>9</sup> instructions at CPI 1.5 and 2 GHz: time = 10<sup>9</sup> × 1.5 ÷ (2 × 10<sup>9</sup>) = 0.75 s, which is 1333 MIPS. Machine Y has a simpler instruction set, needs 2.0 × 10<sup>9</sup> instructions for the same program at CPI 1.0 and 2 GHz: time = 1.0 s, which is 2000 MIPS. Y has the higher MIPS and is slower. The same trap applies to FLOPS or TOPS quoted without saying what the operations accomplish, a theme the later chapters on AI workloads and numerics return to.

```figure
id: perf-equation-breakdown
kind: diagram
what: The equation time = instructions x CPI x clock period drawn as three labelled boxes multiplied together. Under each box, the factors that influence it as short lists: instructions (algorithm, compiler, instruction set), CPI (pipeline, caches, branch prediction, memory), clock period (circuit design, process, power). Below, the two worked machines A and B (3 GHz, CPI 1.2, 0.40 s; 2.5 GHz, CPI 0.9, 0.36 s) as small bar charts of time split into the three factors.
teaches: That execution time is a product of three independent-looking factors, each owned by a different part of the design, and that improving one while hurting another can lose.
```

CPI is itself a sum of components: a base CPI that the pipeline would achieve with no stalls, plus stall cycles per instruction from branches, cache misses and structural hazards. Writing CPI as a sum lets you attribute time to causes. Branches and cache misses are covered in the earlier chapters; the method at the end of this chapter uses this sum directly.

### Amdahl's law

Suppose a fraction p of a program's execution time can be sped up (by parallelism or by a faster unit) and the rest, 1 − p, cannot. If the improvable part gets N times faster, the overall speedup is

**speedup = 1 ÷ ((1 − p) + p ÷ N)**

Gustafson's 1988 paper states the law in the form speedup = (s + p) ÷ (s + p ÷ N), where s and p are the serial and parallel times, and attributes it to Gene Amdahl's 1967 argument. Note the consequence: as N grows without limit, the speedup tends to 1 ÷ (1 − p), the inverse of the serial fraction.

With p = 0.9:

| Processors N | Speedup = 1 ÷ (0.1 + 0.9 ÷ N) |
|---|---|
| 8 | 4.71 |
| 64 | 8.77 |
| 1024 | 9.91 |
| limit | 10 |

A program that is 90 % parallel can never go more than 10× faster, however many processors you add. The law applies equally to accelerators. Suppose a profile shows a matrix kernel taking 70 % of runtime and an accelerator runs it 20× faster: speedup = 1 ÷ (0.30 + 0.70 ÷ 20) = 1 ÷ 0.335 = **2.99**, with a ceiling of 1 ÷ 0.30 = 3.33 however fast the accelerator is. Now include transfer costs. For a 10 s program, the kernel takes 7 s, and the accelerator does it in 0.35 s; if moving data to and from the accelerator costs another 0.5 s, the total is 3 + 0.35 + 0.5 = 3.85 s, a speedup of 2.60. Overheads count as extra serial time, which is why an accelerator that is superb in isolation can disappoint in a system.

#### Gustafson's law

Amdahl's law holds the problem size fixed. Gustafson observed that in practice people scale the problem to use the machine they have. If s′ is the serial fraction of the time on the *parallel* machine, the scaled speedup is

**scaled speedup = N + (1 − N) × s′**

a straight line with a gentle slope. With s′ = 0.1 and N = 64 it is 64 + (1 − 64) × 0.1 = **57.7**, while Amdahl's law with the same 10 % serial fraction would give a limit of 10. The two are different questions, not competing facts: Amdahl answers "how much faster will this fixed job run?" and Gustafson answers "how much larger a job can I finish in the same time?" Training a larger model on more accelerators in the same wall-clock time is a Gustafson-style question. Latency-bound serving of one fixed request is an Amdahl-style one.

```figure
id: amdahl-gustafson-plot
kind: plot
what: Speedup (y axis, 0 to 70) against number of processors N (x axis, 1 to 64, log scale or linear). Three curves: ideal linear speedup (dashed diagonal), Amdahl's law with parallel fraction 0.9 (flattening toward a horizontal dashed asymptote at 10, with points at N=8 giving 4.71 and N=64 giving 8.77), and Gustafson's scaled speedup with serial fraction 0.1 (nearly straight, reaching 57.7 at N=64).
teaches: How the same serial fraction limits a fixed-size problem to a plateau while a scaled problem keeps gaining, and that the choice of law depends on whether the work grows with the machine.
```

### Measuring: what to run

**Microbenchmarks** time a tiny piece of code or one hardware feature (a loop of dependent adds, memory latency by pointer chasing, a single matrix multiply). They isolate one effect and are easy to reason about, but they can be unrepresentative: a kernel that fits in cache says nothing about a real model. **Real workloads** (an entire application or model run on real data) capture interactions but are harder to interpret. Good practice is to use both: real workloads to decide what matters, microbenchmarks to understand why.

**Benchmark suites** standardise this. Two matter here, and each is defined by what it deliberately does and does not measure.

- **SPEC CPU 2017** measures compute-intensive performance across 43 benchmarks drawn from real applications, and by design depends on the processor, the memory hierarchy and the compilers together. SPECspeed is time-based and SPECrate is throughput-based (several concurrent copies). Each benchmark's score is the ratio of a historical reference machine's time to the measured time; the suite score is a geometric mean of those ratios, taken from the median of three runs. It is not meant to stress networking, graphics or I/O, and SPEC says its results should only be compared with other SPEC CPU 2017 results.
- **MLPerf Inference** (MLCommons) defines each benchmark by a dataset and a quality target. As described in the 2019 paper (its first version), almost all implementations must reach a quality target within 1 % of the FP32 reference model's accuracy, so a system cannot win by quietly degrading the model. It defines four scenarios: single-stream (one query at a time; metric is 90th-percentile latency), multistream (queries of several samples at a fixed interval; metric is the number of streams supported), server (random Poisson arrivals with a latency bound; metric is queries per second under that bound) and offline (all data available, unconstrained latency; metric is throughput). Its "closed" division requires the reference model so that platforms are compared apples to apples, and the "open" division allows other models. Power is measured at the wall for the whole system. Details change between versions, so check the current rules before relying on any figure.

Neither suite replaces measuring your own workload; SPEC's overview says so explicitly.

### Measuring: how to run

Performance numbers are random variables. Run times vary with cache state, operating-system activity, clock-frequency changes, thermal throttling and, on accelerators, the arrival of other work. Hoefler and Belli's survey of 120 papers found that it is often unclear whether reported improvements are deterministic or observed by chance. Rules that follow from this:

1. **Warm up.** The first run pays for cold caches, lazy loading, just-in-time compilation and clock ramp-up. Discard it (and say so), or report it separately.
2. **Repeat.** One run proves nothing. Run enough times to estimate the spread.
3. **Report the spread.** An illustrative example, with invented run times in seconds: 10.8, 10.1, 10.2, 10.0, 10.3, 10.1, 10.2, 10.4, 10.1, 10.2, 10.0, 10.3. Over all 12 runs the mean is 10.225 s, the standard deviation 0.218 s and the 95 % confidence interval for the mean ±0.138 s (using the t-distribution with 11 degrees of freedom, t = 2.201). Dropping the first run as warm-up gives mean 10.173 s, standard deviation 0.127 s and ±0.085 s. The median is 10.2 s either way. The single warm-up run inflated the standard deviation by about 70 % and shifted the mean.
4. **Do not assume a normal distribution.** Run times are often skewed with a long upper tail; Hoefler and Belli's Rule 6 says not to assume normality of collected data without checking, so test the assumption before using methods that depend on it.
5. **Control and document the environment.** Pin frequencies, fix thread placement, note compiler flags, software versions and input data. Their Rule 9: document all varying factors and their levels.
6. **Use the whole application and all the resources.** A speedup measured on a fraction of a program or on idle hardware does not carry over.

### Latency, throughput and tail latency

**Latency** is the time for one task from request to response. **Throughput** is tasks completed per unit time. They are different goals: batching raises throughput and raises latency. **Little's law** relates them: the average number of tasks in the system L equals the arrival rate λ times the average time each spends in the system W (L = λW). A server handling 1000 requests per second with an average latency of 20 ms has on average 1000 × 0.020 = 20 requests in flight; this is how you size queues, batch buffers and accelerator concurrency.

For services, the average hides what users feel. The **99th-percentile (p99) latency** is the value that 99 % of requests are faster than. For 20 invented latencies in ms (8, 9, 9, 10, 10, 10, 11, 11, 12, 12, 12, 13, 13, 14, 15, 16, 18, 22, 35, 120), the mean is 19.0 ms, the median (p50) is 12 ms, p90 is 22 ms, p95 is 35 ms and p99 (nearest-rank method: the 20th of 20 values) is 120 ms. The mean is more than half as large again as the median, and describes almost nobody's experience.

Tail latency compounds with scale. Dean and Barroso give the example of a service where one request in a hundred is slow: if a user request must wait for responses from 100 such servers, the chance that at least one is slow is 1 − 0.99<sup>100</sup> = **63 %**, which matches their figure of 63 % of user requests taking more than one second in that setting. With one-in-10,000 slow requests per server and 2,000 servers, 1 − 0.9999<sup>2000</sup> = **18 %**, which they describe as "almost one in five". This is why inference benchmarks such as MLPerf specify tail percentiles and why serving systems are designed around p99, not the mean. The same arithmetic applies to a collective operation across thousands of accelerators: it finishes when the slowest participant does.

```figure
id: latency-distribution
kind: plot
what: A histogram of the 20 example latencies in milliseconds (x axis, 0 to 130 ms, bins of 10 ms) with vertical lines marking the median (12 ms), mean (19.0 ms), p90 (22 ms), p95 (35 ms) and p99 (120 ms). The long right tail is shaded. An inset shows the fan-out curve: probability that at least one of N servers is slow, 1 - 0.99^N, for N from 1 to 200, passing through 63 percent at N=100.
teaches: Why the mean misdescribes a skewed latency distribution, and how a rare slow event becomes common when a request depends on many components.
```

### Profiling: finding where time goes

A **profiler** attributes time or events to parts of a program. Two approaches:

- **Sampling.** Every so often, interrupt the program and record where it is (the program counter and usually the call stack). After many samples, the parts with the most samples are where time goes. Overhead is low and independent of the program's call rate, but the result is statistical, and short events can be missed. Linux `perf record` samples on a hardware-counter overflow or a target frequency (the perf tutorial gives a default target of 1000 Hz), and `perf report` summarises the samples by function.
- **Tracing (instrumentation).** Record every event of interest (every function entry, kernel launch, memory copy) with a timestamp. You get exact ordering and durations, and can see gaps between events, at the cost of overhead and large logs. GPU timeline tools such as NVIDIA Nsight Systems work this way for kernel launches and copies.

Neither is better; sampling finds hot spots cheaply, and tracing explains timelines, such as an accelerator idle while the host prepares the next batch.

#### Hardware performance counters

CPUs and accelerators contain **performance counters**: registers that count events such as cycles, retired instructions, branch mispredictions and cache misses. `perf stat` reports the totals for a run. Five points from the perf documentation and practice:

- The number of counters is limited. With more events requested than counters, the kernel rotates them and scales each count by time enabled over time running, which the tutorial calls "an estimate not an actual count".
- Event names such as `cache-misses` are generic and are mapped by the kernel to hardware-specific events; the tutorial notes that it usually indicates last-level-cache misses. Check what your CPU's event really counts.
- Interrupt-based sampling "introduces skids": the recorded instruction can be a few instructions past the one that caused the event. Take care attributing a cost to a single line.
- The `cycles` event does not tick while the CPU is idle and does not track wall-clock time under frequency scaling.
- Derived metrics make counters usable: IPC = instructions ÷ cycles; **MPKI** = misses per thousand instructions.

Vendor tools sit on the same foundations. Intel VTune Profiler, AMD uProf, and for GPUs NVIDIA Nsight Compute, present counters, derived ratios and guidance for a specific architecture.

#### Flame graphs

A **flame graph** (Brendan Gregg) visualises sampled stack traces. Each box is a function (a stack frame). The **y axis is stack depth**: the root is at the bottom and callees are stacked above their callers. The **width of a box is its frequency**: the share of samples in which that function appeared on the stack, so wide boxes are where the time goes. The **x axis is not time**; the page states that it is "sorted alphabetically (it is not the passage of time)", with identical stacks merged. Colour carries no meaning in the original. To read one, look for the widest boxes near the top, which are time spent in the function itself (on-CPU) rather than in its callees, and then follow them down to see who called them.

```figure
id: flame-graph-reading
kind: photo-annotated
what: A small invented flame graph for a training step on a CPU: root box "main" spanning the full width, above it "train_step" (95 percent), then "forward" (50 percent), "backward" (40 percent), "optimizer" (5 percent); above forward a wide "matmul" box (35 percent) and narrow "layernorm" (8 percent) and "gelu" (7 percent); above matmul a "gemm_kernel" box. Callouts mark: the y axis is stack depth, width is share of samples, the x axis order is alphabetical not time, and the widest top-level box is the optimisation target.
teaches: How to read a flame graph: width equals samples, height equals call depth, and where to start looking for hot code.
```

### Simulators and analytical models

You cannot always measure: the chip may not exist yet. **Simulators** model hardware in software. The open-source **gem5** simulator is described by its project as a modular platform for computer-system architecture research, covering system-level architecture and processor microarchitecture. It offers several CPU models, from a simple fixed one-CPI model up to a detailed out-of-order model, plus event-driven cache and DRAM models, and can run full systems or application binaries. The trade-off is always speed against detail: simple models run fast and are rough; detailed models are slow, and are only as accurate as their configuration and validation. **Analytical models**, equations such as the performance equation or the roofline model (covered in its own chapter), run instantly and give insight, but they omit effects. Use analytical models to find the shape of the answer, simulators to refine it, and measurement of real hardware to check both whenever you can.

### Energy-aware metrics

Time alone is not the goal. **Energy per task** E = average power × time. A faster design that draws more power may use more energy. The **energy-delay product (EDP)** = E × T, and **ED²P** = E × T², weight speed more heavily. A worked comparison with invented numbers: design X draws 100 W and finishes a task in 1.0 s: E = 100 J, EDP = 100 J·s. Design Y draws 60 W and takes 1.5 s: E = 90 J (less), EDP = 135 J·s (worse), ED²P = 202.5 against 100. Y wins on energy, X wins on EDP: which metric is right depends on the product (a battery-powered device and a latency-critical server weigh them differently). Always state the metric. MLPerf's power measurements are taken at the wall for the entire system, so they include the host, memory and fans, not only the accelerator chip; comparing a system-level figure with a chip-level one is not valid.

## Worked example: finding the bottleneck from counters

You are told a program runs slower than expected. A `perf stat` run (invented numbers, to illustrate the method) reports: 8.0 × 10<sup>9</sup> instructions, 6.0 × 10<sup>9</sup> cycles, 10 × 10<sup>6</sup> last-level-cache misses, 80 × 10<sup>6</sup> branch mispredictions.

1. **Compute the top-level metric.** IPC = 8.0 ÷ 6.0 = **1.33**. If the core can sustain 4 per cycle, 1.33 is a third of the width: there is stall time to explain.
2. **Normalise events.** LLC misses per thousand instructions = 10 × 10<sup>6</sup> ÷ 8.0 × 10<sup>9</sup> × 1000 = **1.25 MPKI**. Branch mispredictions = 80 × 10<sup>6</sup> ÷ 8.0 × 10<sup>9</sup> × 1000 = **10 MPKI**.
3. **Bound each cause.** With an assumed 200-cycle DRAM latency, 10 × 10<sup>6</sup> misses cost at most 2.0 × 10<sup>9</sup> cycles, which is 2.0 ÷ 6.0 = **33 %** of all cycles as an upper bound (out-of-order cores overlap misses, so the real stall is smaller). With an assumed 15-cycle misprediction penalty, 80 × 10<sup>6</sup> × 15 = 1.2 × 10<sup>9</sup> cycles, or **20 %**.
4. **Decide.** Branch mispredictions are a firm 20 % and the memory bound is up to 33 %; neither explains everything, so the remaining cycles are in the core (dependences, issue width). The next step is to look at the code: a sampling profile to see where those events concentrate, and a flame graph to see which function. Fix the biggest identified cost, re-measure, and repeat.
5. **Predict the gain before coding.** If the optimisation removes the whole 20 % branch cost, time falls from 1.0 to 0.8 of the original, a speedup of 1.25. If it removes only half of it, 1.11. Amdahl's law applies to every optimisation.

## How to read performance charts and claims honestly

Performance results arrive as bar charts, tables and a sentence of text. Read them in this order.

1. **Read the axis.** Does the y axis start at zero? A bar chart truncated at 90 makes a 5 % difference look like a threefold one. On a log axis, equal vertical gaps are equal ratios, so a small visual gap may be a large factor. Check that units and rates are labelled; Hoefler and Belli recommend writing flop for a count and flop/s for a rate.
2. **Find the baseline.** "3× faster" than what? Hoefler and Belli's Rule 1: report whether the base case is a single parallel process or the best serial execution, and the absolute performance of the base case. Ratios without absolute values cannot be interpreted. Is the baseline tuned and recent, or a stale library on old hardware?
3. **Check peak versus sustained.** A chip's peak figure is a product of unit counts and clock rate that no real program reaches. A system that sustains 40 TFLOPS on a 100 TFLOPS peak runs at 40 % of peak, which can be excellent for a real model or poor for a dense kernel. Ask what fraction of peak the *baseline* achieved too.
4. **Check the workload.** Is it one benchmark chosen because it flatters the design, or a suite? Are batch size, sequence length and precision stated? Does the quality target hold (MLPerf requires accuracy within 1 % of the reference)?
5. **Check the system boundary.** Chip, card, server or whole rack? Power measured where?
6. **Check the summary statistic.** The way results are averaged can change the ranking. Take two machines and two benchmarks, with times in seconds: A takes 1 and 1000; B takes 10 and 100. Normalise to A: B's ratios are 10 and 0.1, arithmetic mean 5.05, so B looks five times *slower*. Normalise to B instead: A's ratios are 0.1 and 10, arithmetic mean 5.05, so A looks five times slower. Both cannot be true. The geometric mean of ratios is 1.0 either way (it does not depend on which machine is the baseline), and total time is 1001 s for A and 110 s for B, so B finishes the whole job 9.1× faster. Hoefler and Belli's guidance: use the arithmetic mean only for costs such as times, the harmonic mean for rates, avoid averaging ratios if the underlying costs or rates are available, and use the geometric mean for ratios only if they are not. Their example: an HPL-style run of 100 Gflop taking 10, 100 and 40 s has rates 10, 1 and 2.5 Gflop/s; the arithmetic mean of the rates, 4.5 Gflop/s, is wrong, and the harmonic mean, 2 Gflop/s, matches the total work over total time (300 Gflop over 150 s). SPEC uses the geometric mean of ratios, a convention; knowing what it hides is part of reading the result.
7. **Look for the missing.** Error bars, run counts, variation, the cases where the design lost. A chart that shows only wins on a hand-picked set deserves the question "what is not shown?"

```figure
id: normalisation-trap
kind: table-visual
what: A 2x2 table of run times for machines A and B on benchmarks 1 and 2 (A: 1 s and 1000 s; B: 10 s and 100 s), followed by two small bar charts side by side. Left chart, results normalised to A, showing B at 10 and 0.1 with the arithmetic mean 5.05 marked. Right chart, results normalised to B, showing A at 0.1 and 10 with the arithmetic mean 5.05 marked. A caption row gives geometric mean 1.0 for both and total times 1001 s versus 110 s.
teaches: That averaging normalised ratios with the arithmetic mean can rank each machine as slower than the other, and that the choice of summary has to be justified.
```

## A method for bottleneck analysis

1. **Define the goal and the metric.** Latency at a percentile, throughput, energy per task. Without a target, you cannot know when to stop.
2. **Establish a reliable baseline.** Warm up, repeat, record the spread and the environment.
3. **Measure end to end first.** Where does the wall-clock time go among host, transfers and accelerator? Amdahl's law tells you which part is worth attacking.
4. **Find the hot spot with a profile.** Sampling profile and flame graph on the CPU; timeline on the accelerator; look for idle gaps as well as long operations.
5. **Classify the limiter.** Use counters and simple arithmetic bounds to decide whether the code is limited by compute throughput, memory bandwidth, memory latency, branches, parallelism (not enough independent work to fill the machine), or overheads such as launches and synchronisation. The roofline chapter turns this into a systematic picture for compute and memory.
6. **Form a hypothesis and predict the effect.** Calculate the speedup you expect before changing anything.
7. **Change one thing, re-measure, compare statistically.** If the confidence intervals overlap, you have not shown a difference.
8. **Repeat until the target is met or the next bottleneck costs more than it gives.**

## Common mistakes

- **Quoting clock rate, MIPS or peak FLOPS as performance.** Each is one factor or an upper bound.
- **Timing one run.** One sample has no spread and may include warm-up.
- **Averaging ratios.** The arithmetic mean of speedups can contradict itself; summarise the underlying times or rates.
- **Reporting the mean latency of a service.** Users and SLAs experience the tail.
- **Optimising what is not on the critical path.** Amdahl's law: a 10× speedup of 5 % of the runtime yields 1 ÷ (0.95 + 0.005) = 1.05×.
- **Trusting a profile blindly.** Skid, multiplexed counters and sampling noise all exist; confirm with a second view.
- **Forgetting transfer and launch overheads when offloading.** They are serial time.
- **Comparing across different quality targets or system boundaries.** A faster result at lower accuracy, or chip power against system power, is not a like-for-like comparison.
- **Using only performance metrics.** A design that is 5 % faster and 40 % more energy-hungry may be worse for the product.

## Check yourself

<details><summary>1. A program runs 4 × 10<sup>9</sup> instructions at CPI 1.5 on a 2 GHz core. How long does it take? A compiler change cuts instructions by 20 % but raises CPI to 1.7. Is it a win?</summary>

Original: 4 × 10<sup>9</sup> × 1.5 ÷ (2 × 10<sup>9</sup>) = 3.0 s. New: 3.2 × 10<sup>9</sup> × 1.7 ÷ (2 × 10<sup>9</sup>) = 2.72 s. It is a win of 3.0 ÷ 2.72 = 1.10×, because the instruction count fell by more than CPI rose (0.8 × 1.7 = 1.36 < 1.5). Instruction count and CPI trade off through the product.
</details>

<details><summary>2. 80 % of a job parallelises perfectly. What speedup do you get on 16 processors, and what is the maximum for any number?</summary>

1 ÷ (0.2 + 0.8 ÷ 16) = 1 ÷ 0.25 = 4.0. The limit is 1 ÷ 0.2 = 5. Sixteen processors already give 80 % of the maximum, and doubling them to 32 gives 1 ÷ (0.2 + 0.025) = 4.44, a small gain for a doubling in hardware.
</details>

<details><summary>3. A job has a serial portion that takes 5 % of the time on a 100-processor machine (s′ = 0.05). What is Gustafson's scaled speedup, and why is it much higher than Amdahl's law would suggest for a 5 % serial fraction?</summary>

Scaled speedup = N + (1 − N) × s′ = 100 + (1 − 100) × 0.05 = 100 − 4.95 = 95.05. Amdahl's law with a 5 % serial fraction of the fixed-size job gives 1 ÷ (0.05 + 0.95 ÷ 100) = 16.8, with a limit of 20. The two answer different questions: Gustafson assumes the parallel part grows with N while the serial part stays the same size, so the run time stays constant and the problem grows; Amdahl holds the problem fixed.
</details>

<details><summary>4. A request fans out to 50 servers in parallel. Each server independently has a 2 % chance of being slow (over the target). What fraction of requests are slow overall? What per-server slow rate keeps the overall rate under 1 %?</summary>

P(at least one slow) = 1 − 0.98<sup>50</sup> = 1 − 0.364 = 0.636, so about 64 % of requests are slow. For an overall rate below 1 % we need (1 − q)<sup>50</sup> > 0.99, so q < 1 − 0.99<sup>1/50</sup> = 1 − 0.99980 = 0.0002, about 0.02 %. A tail that is rare per component dominates at scale.
</details>

<details><summary>5. Chip P has times 2 s and 8 s on two benchmarks, and chip Q has 4 s and 4 s. Which is faster by total time, and what does the geometric mean of the ratio of Q to P say?</summary>

Totals: P takes 10 s, Q takes 8 s, so Q finishes the pair 1.25× faster. Ratios Q ÷ P: 4 ÷ 2 = 2 and 4 ÷ 8 = 0.5. The arithmetic mean of those ratios is 1.25 (Q looks 25 % slower), but the geometric mean is √(2 × 0.5) = 1.0 (equal). Three summaries, three stories: which is right depends on the question. If both benchmarks run once, total time answers it; the geometric mean answers "which is better on average per benchmark in relative terms".
</details>

<details><summary>6. Design X: 80 W, 2.0 s per task. Design Y: 50 W, 3.0 s per task. Compute energy, EDP and ED²P for each, and say which you would choose for a phone and which for a latency-critical server.</summary>

X: E = 160 J, EDP = 320 J·s, ED²P = 640. Y: E = 150 J, EDP = 450 J·s, ED²P = 1350. Y uses 6 % less energy but X is better on EDP (by 1.4×) and much better on ED²P (2.1×). A battery-powered phone, which mostly cares about energy per task, might favour Y; a server with a latency target would favour X. The right metric depends on the product's constraint.
</details>

## Go deeper

**Do it.** Pick a small program you wrote (a matrix multiply, a sort, a PyTorch training step) and apply the method. Time it 30 times, drop the warm-up, report the median and a 95 % confidence interval. On Linux, run `perf stat -e cycles,instructions,branch-misses,cache-misses` on it and compute IPC and MPKI. Record with `perf record -g` and generate a flame graph with Brendan Gregg's FlameGraph scripts. Then change one thing (a loop order, a compiler flag) and test whether the difference exceeds the noise. On a GPU, use NVIDIA Nsight Systems to view the timeline and look for gaps between kernels.

**Read.** Hoefler and Belli's twelve rules are short and apply well beyond supercomputing. Gustafson's one-page-and-a-half paper is a model of clarity. Dean and Barroso's *The Tail at Scale* shows how latency statistics shape system design. The SPEC CPU 2017 overview and the MLPerf Inference paper show how benchmark designers handle quality, scenarios and statistical confidence.

**Books.** *Computer Architecture: A Quantitative Approach* by Hennessy and Patterson develops the performance equation, Amdahl's law and benchmarking in its opening chapter. *Systems Performance* by Brendan Gregg covers methodology, profilers and counters in depth.

**Where this goes next.** The GPU chapter applies these tools to massively parallel hardware. The roofline chapter extends the bottleneck method into a plot that relates compute and memory limits, and the chapter on scaling out uses Amdahl-style reasoning for communication.
