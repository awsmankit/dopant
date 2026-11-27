---
title: "Designing an AI accelerator: from workload to architecture"
summary: The design process for an AI accelerator, with the real exploration tools, published error bars for early estimates, build-versus-buy choices, a fully computed sizing exercise for a small inference chip, and a design review checklist.
level: expert
minutes: 75
prerequisites: [real-ai-chips-case-studies, roofline-bottleneck-analysis, power-thermals-efficiency]
reviewed: 2026-11-27
sources:
  - Parashar et al., Timeloop, a systematic approach to DNN accelerator evaluation (ISPASS 2019) | https://accelergy.mit.edu/timeloop.pdf
  - Timeloop project website (Timeloop and Sparseloop) | https://timeloop.csail.mit.edu/
  - Wu, Emer, Sze, Accelergy, an architecture-level energy estimation methodology for accelerator designs (ICCAD 2019) | https://accelergy.mit.edu/paper.pdf
  - Accelergy project website | https://accelergy.mit.edu/
  - Samajdar et al., SCALE-Sim, systolic CNN accelerator simulator (2018) | https://arxiv.org/abs/1811.02883
  - SCALE-Sim v2 repository README | https://github.com/scalesim-project/scale-sim-v2
  - Kwon et al., Understanding reuse, performance, and hardware cost of DNN dataflows, a data-centric approach using MAESTRO (MICRO 2019 version of the 2018 arXiv paper) | https://arxiv.org/abs/1805.02566
  - MAESTRO project website | https://maestro.ece.gatech.edu/
  - Gemmini repository README | https://github.com/ucb-bar/gemmini
  - Chipyard repository README | https://github.com/ucb-bar/chipyard
  - NVDLA, the NVIDIA Deep Learning Accelerator | https://nvdla.org/
  - CACTI repository README | https://github.com/HewlettPackard/cacti
  - Ramulator 2.0 repository README | https://github.com/CMU-SAFARI/ramulator2
  - Jouppi et al., In-datacenter performance analysis of a tensor processing unit (ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Horowitz, Computing's energy problem (and what we can do about it), ISSCC 2014 | https://gwern.net/doc/cs/hardware/2014-horowitz-2.pdf
  - O'Connor et al., Fine-grained DRAM (MICRO 2017) | https://www.cs.utexas.edu/~skeckler/pubs/MICRO_2017_Fine_Grained_DRAM.pdf
  - Lie, Cerebras architecture deep dive, IEEE Micro 2023 (core area and SRAM figures) | https://8968533.fs1.hubspotusercontent-na2.net/hubfs/8968533/IEEE%20Micro%202023-03%20Hot%20Chips%2034%20Cerebras%20Architecture%20Deep%20Dive.pdf
  - NVIDIA H100 Tensor Core GPU Architecture whitepaper, V1.02, 2022 (preliminary specifications) | https://www.hpctech.co.jp/assets/images/info/catalog/pdf/gtc22-whitepaper-hopper_v1.02.pdf
  - JEDEC LPDDR5X announcement (July 2021), as summarised by ThinkComputers | https://thinkcomputers.org/jedec-announces-new-and-updated-lpddr5x-memory-standard-up-to-8533-mbps-for-5g-and-ai-tech/
  - PCI Express version table (per-lane rates and encoding) | https://en.wikipedia.org/wiki/PCI_Express
---

## Why this matters

Designing an accelerator is a sequence of bets made with incomplete information, long before there is RTL. You choose a workload, a memory system, an array size and a dataflow, and then spend a year of engineering on the consequences. The people who do this well are not the ones who know the most about any one block. They are the ones who can build a quantitative model quickly, check it against what is known, and say where it could be wrong.

This chapter is that method. It covers how to write down targets, which analytical models to build first, which exploration tools exist and what each really does (each was checked against its own paper or documentation), how far early estimates can be trusted according to published validations, and where a team should build or license. It then works one design end to end, a small inference accelerator for a language model, with every number computed, so that you can see how a requirement becomes a bandwidth, a MAC count, a buffer size and a power budget. It ends with a design-review checklist and the failure modes that sank or hobbled real designs.

## What you will be able to do

- Turn a workload and a target (latency, throughput, power, area, cost, schedule) into quantitative requirements on bandwidth, compute and memory.
- Choose which model to build first, and know what each of Timeloop, Accelergy, SCALE-Sim, MAESTRO, CACTI, Ramulator, Gemmini and Chipyard does and does not do.
- State the published accuracy of those tools and why those numbers do not transfer automatically to your design.
- Size a PE array, an SRAM hierarchy and a memory interface from a workload, show the arithmetic, and identify the binding constraint.
- Compare an accelerator with a GPU baseline without cheating, and name the typical failure modes before a design review does.

## Core ideas

This chapter assumes everything from the case-studies chapter (the six-axis template and the habit of computing a ridge point), the roofline chapter, and the power chapter's energy table.

### The process as a loop

An accelerator design runs through the same stages in order, but each stage reaches back and revises the one before.

1. **Targets.** Workloads, service-level requirements, and the budgets: power, area, cost, schedule.
2. **Analytical model.** A spreadsheet-level model that ties the workload to bytes, operations and joules.
3. **Architecture.** Array size, dataflow, memory hierarchy, numerics, interconnect, host interface, software interface.
4. **Design-space exploration.** Tools that search mappings and parameters over many candidates.
5. **Detailed models.** Cycle-accurate simulation, then RTL, then physical estimates.
6. **Review and commitment.** The point at which the cost of change jumps.

The first TPU is a useful reminder of how hard the schedule constrains stage 3: the paper reports that the chip was "designed, verified, built, and deployed in datacenters in just 15 months", and its own what-if analysis lists the features that the schedule excluded, such as a GDDR5 interface and sparsity support. A real schedule is one of the targets, so write it down with the others.

### Define the workloads and the targets

Write the workload as a set of concrete models and phases, not as "AI". For a language model that means parameter count, layer count, hidden size, attention layout, context length, precision, and separate figures for the prompt (**prefill**) and the generation (**decode**) phases, because they have different bottlenecks. Then write the targets with units, and decide which are hard constraints and which are objectives:

- **Latency or throughput service level.** Time to first token, tokens per second per user, 99th-percentile response time (the first TPU paper was designed around a 99th-percentile limit of 7 ms for one application).
- **Power** in watts at the board or module level, and thermal environment.
- **Area** in mm² of the die, which maps to cost through yield (a later chapter).
- **Cost** per unit and the non-recurring cost of the design.
- **Time to market,** and the software that has to exist by then.

### Build the analytical model first

Before any tool, build the model by hand. Four relations cover most of a first-order design.

- **Bytes and operations per unit of work.** For a transformer decode step: operations ≈ 2 × parameters plus attention (4 × layers × context × hidden size), and bytes ≈ weight bytes plus the KV cache that must be read.
- **The roofline:** attainable rate = min(peak compute, bandwidth × intensity). The ridge point is peak compute divided by bandwidth.
- **The energy model:** energy = Σ (accesses at each level × energy per access) + operations × energy per operation, using the energy table from the power chapter (Horowitz, ISSCC 2014: 8-bit multiply 0.2 pJ, 32-bit add 0.1 pJ, 32 KB SRAM read 20 pJ per 64 bits, DRAM access about 1.3 to 2.6 nJ per 64 bits, all in 45 nm) and a memory figure such as the 3.97 pJ/bit (HBM2) and 14.0 pJ/bit (GDDR5) published by O'Connor et al. in 2017.
- **A capacity check:** weights, activations and the KV cache must fit somewhere.

This model is the baseline that every later, more detailed result is compared against. If a detailed model disagrees with it by a large factor, one of them is wrong, and finding out which teaches you something.

### Architecture choices and what decides each

| Choice | Decided by | Rule used in this chapter |
|---|---|---|
| Memory interface (type, width, rate) | Bytes per unit of work × required rate | Bandwidth needed = bytes per token × tokens per second; compare with peak × an assumed efficiency |
| PE array size | The compute-bound phase (prefill, training, large batch) | MACs = required peak operations ÷ (2 × clock) |
| Clock | Process, power and timing closure | Pick from what physical design can close; unknown early, so treat as a parameter |
| Dataflow | Which operand is reused (see the systolic-array chapter) | Stationary operand = the one with the most reuse per fetch |
| SRAM hierarchy and sizes | Tile sizes needed to reach the ridge point; double buffering; working sets | Reuse needed = ridge point ÷ operations per byte per fetch |
| Numerics | Accuracy target and bytes per parameter | Fewer bytes per weight raises tokens per second when memory-bound |
| Sparsity support | Whether the workloads are sparse and how much area the support costs | Only if utilisation gains pay for the added control |
| Interconnect | Model size versus memory per chip; parallelism needed | Previous chapter's volume formulas |
| Host interface | Command, data and weight-load traffic | Weight load time = weight bytes ÷ link bandwidth |

### Design-space exploration: the real tools

The following were checked against their own papers or documentation. Each has a different scope, and each is only as good as its inputs.

| Tool | What it is (from its own sources) | Use it for |
|---|---|---|
| **Timeloop** (Parashar et al., ISPASS 2019) | An infrastructure for evaluating and exploring DNN accelerator designs: a concise representation of architecture and constraints, an analytical **model** that projects performance, area and energy, and a **mapper** that searches the space of mappings (the mapspace) of a workload onto the architecture. Its project site describes support for dense and sparse tensor algebra (Sparseloop). | Evaluating a dataflow and memory hierarchy fairly, by searching the mapping for each candidate |
| **Accelergy** (Wu, Emer, Sze, ICCAD 2019) | An architecture-level **energy** estimation methodology. It takes an architecture description built from user-defined components and runtime action counts (for example, "the cache is read 200 times") and estimates energy without a complete hardware description. Component energies come from plug-ins; the paper's examples use an Aladdin energy table and CACTI. | Energy per workload early in design, usually in combination with Timeloop |
| **MAESTRO** (Kwon et al., arXiv 2018, MICRO 2019) | A cost model that estimates runtime, energy and related costs for a DNN model, a dataflow written as "data-centric directives" and a hardware configuration; its paper uses it for design-space exploration at about 0.17 million designs per second. | Fast sweeps of dataflow and buffer choices |
| **SCALE-Sim** (Samajdar et al., 2018; v2 repository) | A configurable, cycle-accurate simulator for systolic-array accelerators. Inputs: a configuration file (array shape, SRAM sizes, dataflow) and a topology file of layers (or GEMM shapes); outputs: compute cycles, stalls, utilisation, bandwidth reports and SRAM and DRAM access traces. Version 3 adds DRAM modelling with Ramulator. | Cycle counts and bandwidth demand of a systolic array |
| **CACTI** | An analytical tool that takes cache or memory parameters and estimates access time, power, cycle time and area. Its README says it supports 90, 65, 45 and 32 nm technology nodes, so for current processes you need a memory compiler or vendor data. | First-order SRAM area and energy, and its limits |
| **Ramulator 2.0** | A "modern, modular, extensible, and fast cycle-accurate DRAM simulator", with models for DDR, LPDDR and HBM standards in its latest guide. | DRAM timing and bandwidth utilisation under a given access pattern |
| **Gemmini** | A "full-system, full-stack DNN hardware exploration and evaluation platform" written in Chisel: a systolic-array accelerator attached through RoCC with custom RISC-V instructions to a Rocket or BOOM core, supporting output-stationary and weight-stationary dataflows, with a software-managed scratchpad and an accumulator memory. | Generating RTL for a systolic design and running software on it |
| **Chipyard** | "An open source framework for agile development of Chisel-based systems-on-chip", including Rocket, BOOM and CVA6 cores, accelerators such as Gemmini and NVDLA, software and FPGA-accelerated simulation (FireSim), and automated VLSI flows (Hammer). | Building and simulating a full SoC around an accelerator |
| **NVDLA** | NVIDIA's open "deep learning inference accelerator", described as scalable, highly configurable, with Verilog, a C model, a compiler and Linux drivers. | A real open baseline to read, extend or compare against |

Pick tools by the question. "Which tiling and dataflow is best on this memory hierarchy?" is a Timeloop or MAESTRO question. "How many cycles does a 32 × 32 systolic array need for these layers, and what bandwidth does it demand?" is a SCALE-Sim question. "Does my RTL meet the model?" needs RTL, which Gemmini or Chipyard can generate and which verification chapters cover.

Mapping matters as much as architecture, and the Timeloop paper puts a number on it: for the VGG conv3_2 layer on a 1,024-MAC architecture similar to NVDLA, 480 thousand mappings were all within 5 % of peak performance but varied by nearly 19× in energy efficiency, and only one was energy-optimal. A design evaluated with a naive mapping looks up to an order of magnitude worse than it is.

```figure
id: dse-tool-landscape
kind: diagram
what: A horizontal axis of abstraction from left (fast, coarse) to right (slow, detailed) with tools placed along it - spreadsheet roofline, MAESTRO and Timeloop analytical models, Accelergy and CACTI energy and area estimators, SCALE-Sim cycle-accurate systolic simulation and Ramulator DRAM simulation, RTL from Gemmini or NVDLA in Chipyard with FPGA-accelerated simulation, then synthesis and layout estimates. Under each tool, a short label for its inputs and outputs, and above the axis the typical number of candidates evaluated (very many on the left, few on the right).
teaches: Use fast, coarse models to prune a huge space and slow, detailed models to confirm a few finalists, and check each against the one next to it.
```

### Early estimates and their error bars

The published validations are specific, so quote them specifically.

- **Timeloop (ISPASS 2019):** validated against two designs, an NVDLA-derived architecture (with an in-house simulator as the reference) and Eyeriss (65 nm), on 107 DeepBench workloads. Energy projections for all 107 workloads were within 8 % of the baseline. Performance accuracy, measured as Timeloop's cycles divided by reference cycles, ranged from 78 % to 99 % with a mean of 95 %, and was 90 % to 99 % on all but six outlier workloads. The lower accuracy of those six came from data layout and transfer order in the hardware, which a throughput-based model does not capture.
- **Accelergy (ICCAD 2019):** on Eyeriss (65 nm, post-layout reference, AlexNet), total estimated energy was within 5 % of post-layout results and the per-component breakdown within 8 %.
- **MAESTRO:** runtime within 3.9 % absolute error on average against RTL simulation of two accelerators (MAERI and Eyeriss), and the paper also describes itself as within 90 to 95 % accuracy of open-source RTL while 1,029× to 4,116× faster, at 10 ms per run against hours for RTL simulation.
- **SCALE-Sim:** validated against an in-house RTL model of an output-stationary systolic array running matrix multiplications.

Four cautions apply to using them. First, each is validated on designs the tool's authors know well; a novel dataflow or memory system is outside that evidence. Second, the reference is itself a model or a post-layout estimate, not silicon. Third, the tools model data movement and arithmetic, not clock trees, control logic, leakage, wiring congestion or the host. Fourth, technology inputs go stale: CACTI's own README lists nothing newer than 32 nm, and the Horowitz energy table is for 45 nm. No general error bound for early area and power estimates of a new architecture appears in the sources used here, so keep your margin explicit and large, and refuse to quote more digits than the inputs support.

### The hardware–software interface

Decide early how software commands the chip. Three designs appear in this course's sources.

- **A small instruction set executed by the chip.** The first TPU had about a dozen CISC-style instructions with a repeat field, sent over PCIe by the host; its average cycles per instruction was 10 to 20 (Jouppi et al., 2017). A long-running matrix instruction amortises the slow link.
- **Custom instructions on a host core.** Gemmini adds RISC-V custom instructions through the RoCC interface of a Rocket or BOOM core, so an ordinary C program drives the accelerator.
- **A command queue and descriptors.** A driver writes descriptors of tile operations into memory and rings a doorbell register; the chip fetches and executes them. This is how discrete accelerators are usually driven, and the virtual-memory and I/O chapter covers its parts (DMA, doorbells, IOMMUs).

The programming model has to match: the compiler chapter's list of what an accelerator must expose (explicit memory, few large primitives, predictable timing, a documented interface) is also a list of what the hardware–software interface must provide. Co-design means writing the compiler's view of the chip, with its tile sizes and latencies, in the same document as the architecture, and checking that a real kernel can reach the roofline on the model.

### Build versus buy

Not every block is worth designing. A reasonable split, which a team should revisit against its own numbers:

| Block | Usual choice | Why |
|---|---|---|
| Standard cells, SRAM compilers | From the foundry and its PDK | Tied to the process and verified by the foundry |
| General-purpose control core | License or use open RISC-V (Rocket, BOOM and CVA6 are in Chipyard) | A control core adds little differentiation and plenty of verification risk |
| On-chip interconnect | Standard protocols and IP | Interoperability with other IP |
| DRAM or HBM controller and PHY, PCIe controller and PHY, SerDes | Licensed | Analog-heavy, tightly bound to the process, costly to get wrong |
| MAC array, dataflow control, on-chip buffers, DMA engines | Build | This is the differentiating part and the focus of the architecture |
| Compiler and runtime | Build, on top of an existing framework such as MLIR, TVM or Triton | A chip with no compiler cannot be used, as the compiler chapter shows |

The decision factors are schedule risk, non-recurring cost, the need to differentiate, and quality (area and power) of the available IP. The first TPU's choice to be a coprocessor driven by the host, rather than a CPU-integrated part, is a build-versus-buy decision made for schedule reasons.

### Evaluating against a GPU baseline fairly

Comparisons with a GPU are the single most common source of misleading claims, and you will be asked for one. Hold constant: the model, its precision and accuracy; the batch size and latency service level (a chip serving one user at 20 tokens per second and a GPU serving 64 users at 213 tokens per second each are at different service points); the power measurement (measured at the wall or the board, including memory and host); and the software maturity (a tuned GPU stack against a first compiler). Compare per dollar and per watt at the same service level, and compare each against its own contemporary baseline as the first TPU paper does. The sizing exercise below shows the batch-size effect in numbers.

### Typical failure modes

- **Low utilisation.** The first TPU's measured throughput on six production workloads ranged from 2.8 to 86.0 TOPS against a 92 TOPS peak, with a mean of 21.4 TOPS (23 %). For one CNN the paper's counters showed the matrix unit active in less than half the cycles, about half of the 65,536 MACs holding useful weights on those cycles because of shallow layers, and about 35 % of cycles waiting for weights.
- **A memory bottleneck.** On the same chip four of six applications were memory-bandwidth limited, and the paper's hypothetical GDDR5 version would have tripled performance.
- **Missing software.** The paper's own summary of why the TPU succeeded includes that applications were written in TensorFlow, so they ported with little rework.
- **Benchmarks that are not the workload.** The TPU v4 paper explains that its production recommendation models scale differently from the MLPerf DLRM benchmark, for reasons such as model size and batch limits.
- **Optimising for the wrong phase.** Sizing compute for the memory-bound decode phase wastes area, and sizing memory for the compute-bound prefill phase wastes bandwidth.

## Worked example: sizing a small inference accelerator

The target: an accelerator in a 7 nm-class process that runs a language model for a single user. All inputs below are assumptions chosen for the exercise, and every derived number was computed with a script. The technology inputs are labelled by source.

### Step 1. Workload

A decoder-only transformer, INT8 weights and INT8 KV cache, 24 layers, hidden size d = 2,048, feed-forward width 4d, multi-head attention with the KV width equal to d, context length 2,048.

- Parameters: 12 d² per layer × 24 layers = 12 × 2,048² × 24 = **1.208 billion** (embeddings ignored).
- Weight bytes at INT8: **1.208 GB**.
- KV cache per token: K and V, 2 × 2,048 B per layer × 24 layers = 98,304 B. At 2,048 tokens: **201.3 MB**.
- Decode step at full context: operations = 2 × 1.208 × 10⁹ (weights) + 4 × 24 × 2,048 × 2,048 (attention) = 2.416 × 10⁹ + 0.403 × 10⁹ = **2.82 GOP**. Bytes = 1.208 + 0.201 = **1.409 GB**. Intensity = 2.82 / 1.409 = **2.0 op/B**: strongly memory-bound.
- Prefill of 512 tokens: operations = 2 × 1.208 × 10⁹ × 512 + 4 × 24 × 512² × 2,048 / 2 (causal attention, half the scores) = 1.237 × 10¹² + 0.026 × 10¹² = **1.263 TOP**.

### Step 2. Targets

Decode at least **20 tokens/s** for one user; a 512-token prompt processed in at most **2 s**; power **5 W**; the memory is **LPDDR5X** on a 64-bit interface at 8,533 Mbit/s per pin (the maximum in JEDEC's 2021 announcement, as summarised in the source list); die area budget 100 mm².

### Step 3. Memory bandwidth (the decode bound)

- Required: 1.409 GB × 20 = **28.2 GB/s**.
- Available: 8.533 × 10⁹ × 64 / 8 = **68.3 GB/s** peak. Assume 70 % achievable (an assumption to be replaced by a measurement or Ramulator result): 47.8 GB/s.
- Maximum decode rate: 47.8 / 1.409 = **33.9 tokens/s**, a margin of 1.7× over the 20-token target. The requirement is 41 % of peak bandwidth.

The memory, not the array, sets the decode speed. A 4-bit weight format would shrink the bytes to 0.604 + 0.201 = 0.805 GB per token (using the same KV cache) and the bound to 47.8 / 0.805 = 59 tokens/s, at some accuracy cost that is outside this sizing.

### Step 4. Array size (the prefill bound)

Decode needs only 2.82 GOP × 20 = 56 GOPS. Prefill is what needs the compute.

- Sustained rate for 2 s: 1.263 / 2 = **0.63 TOPS**. At an assumed 60 % utilisation: 1.05 TOPS peak.
- With an assumed 800 MHz clock, MACs = 1.05 × 10¹² / (2 × 0.8 × 10⁹) = **658**.
- Round to a 32 × 32 array: 1,024 MACs, peak **1.64 TOPS** (1,024 × 2 × 0.8 GHz).
- Prefill time at 60 % utilisation: 1.263 / (0.6 × 1.638) = **1.28 s**. A 16 × 32 array (512 MACs) would take 2.57 s and miss the target; 2,048 MACs would take 0.64 s.

| MACs | Peak (TOPS) | Prefill time at 60 % (s) | Meets 2 s? |
|---|---|---|---|
| 256 | 0.41 | 5.14 | no |
| 512 | 0.82 | 2.57 | no |
| 1,024 | 1.64 | 1.28 | yes |
| 2,048 | 3.28 | 0.64 | yes, with margin |
| 4,096 | 6.55 | 0.32 | yes, extra area unused in decode |

The ridge point of the chosen design is 1.638 × 10¹² / 47.8 × 10⁹ = **34 op/B**. A weight byte fetched from DRAM supports 2 operations per prompt token processed together, so at least 34 / 2 = **17 tokens** must share each weight fetch for prefill to be compute-bound. In decode with batch 1, utilisation is the memory-bound rate over the peak: 47.8 GB/s × 2.0 op/B = 95.6 GOPS, **5.8 %** of peak. That is the correct number for this design, not a defect.

```figure
id: sizing-roofline
kind: plot
what: A log-log roofline for the designed chip. X axis arithmetic intensity (op per byte, 0.5 to 1,000), y axis attainable GOPS (10 to 3,000). Memory slope from 47.8 GB/s, ceiling at 1,638 GOPS, ridge at 34 op/B. Three marked points - decode at batch 1 (2.0 op/B, 95.6 GOPS, 5.8 percent of peak), prefill in chunks of 64 tokens (128 op/B, at the ceiling) and prefill in chunks of 17 tokens (34 op/B, at the ridge). A dashed line shows the 20 tokens per second requirement (56 GOPS at 2.0 op/B).
teaches: Decode sits far left of the ridge and sets the memory requirement, while prefill sits right of it and sets the array size, so one chip can be sized by two different phases.
```

### Step 5. On-chip memory

Process prefill in chunks of T = 64 tokens (above the 17-token minimum) so that weights, streamed once per chunk, are reused by 64 tokens: intensity 2 × 64 = 128 op/B, 3.7× the ridge. Sizing the buffers for one chunk:

- Feed-forward hidden activations: 64 × 8,192 × 1 B = **512 KiB**.
- Input, output and residual vectors: 3 × 64 × 2,048 = **384 KiB**.
- Weight double buffer: 2 × 128 KiB = **256 KiB**.
- Attention score block, 64 × 64 INT32 values (an online-softmax style block, as in the compiler chapter): **16 KiB**.
- Total 1,168 KiB; round up to **2 MiB**, leaving room for accumulators and control state.

### Step 6. Area (order of magnitude)

Technology inputs come from two sources. For the **28 nm** first TPU, the matrix unit is about a quarter of the die and the die is at most 331 mm² (the paper lists it as "NA" and says it is at most half the 662 mm² Haswell die). So 65,536 MACs occupy at most 0.25 × 331 = 83 mm², at most **1,263 µm² per MAC** including its systolic registers, and 1,024 MACs at most **1.3 mm²**. The 24 MiB unified buffer is "almost a third" of the die, at most 110 mm², so at most **4.6 mm² per MiB**; 2 MiB is at most 9.2 mm². The 28 nm total is at most about **10.5 mm²**. For a 7 nm reference, the Cerebras core is about 38,000 µm² and half of it holds 48 kB of SRAM: 19,000 µm² / 393,216 bits = 0.048 µm² per bit, or 0.41 mm² per MiB, so 2 MiB is about **0.81 mm²**, 11× less than the 28 nm bound. That figure includes the periphery of one particular macro, not a general density.

Either way, MACs and SRAM are a few percent of the 100 mm² budget. The area of the LPDDR5X controller and PHY, the host interface, the control core, the network on chip and the pad ring is not available from the sources used here; get it from IP vendors' datasheets. For a small accelerator the die is likely to be set by I/O and PHYs, not compute.

### Step 7. Power (decode at 20 tokens per second)

- **MAC energy:** 8-bit multiply 0.2 pJ + 32-bit add 0.1 pJ = 0.3 pJ per MAC (Horowitz, 45 nm, a pessimistic figure for 7 nm). MACs per second: 1.409 × 10⁹ per token × 20 = 28.2 × 10⁹. Power: **8 mW**.
- **SRAM:** each weight byte is written to and read from an on-chip buffer: 2 accesses. Horowitz gives 20 pJ per 64-bit read for 32 KB (2.5 pJ/byte) and 100 pJ for 1 MB (12.5 pJ/byte). For 28.2 GB/s × 2 accesses × (2.5 to 12.5 pJ): **0.14 to 0.70 W**.
- **DRAM:** 28.2 GB/s × 8 bits × 3.97 pJ (the HBM2 figure) = **0.90 W**, and with the GDDR5 figure of 14.0 pJ/bit, **3.16 W**. The LPDDR5X energy per bit is not in the sources used here and must come from the memory vendor.
- **Modelled total:** 0.90 + 0.14 + 0.008 = **1.04 W** at the low end and 3.16 + 0.70 + 0.008 = **3.87 W** at the high end, or 0.052 to 0.19 J per token. Clock tree, leakage, the control core, PHY static power and the host interface are not modelled, so the 5 W budget leaves 1.1 to 3.9 W for them.

DRAM dominates the energy by a wide margin: at the low end it is 86 % of the modelled total (0.90 / 1.04). Compute energy is negligible. The design lever for power is bytes per token (quantisation, KV compression, batching users), not MAC efficiency.

### Step 8. Host interface

Loading 1.208 GB of weights over PCIe Gen 4 x4 (16 GT/s × 4 lanes × 128/130 / 8 = 7.88 GB/s) takes 1.208 / 7.88 = **0.15 s**, and decode traffic is a few bytes per token. A narrow link is enough; the choice is driven by the product (an SoC block would use an on-chip bus instead).

### Step 9. Compare with a GPU, fairly

Same model, same INT8 weights, 1.209 GB of weights and 0.201 GB of KV cache per sequence. Take an H100's preliminary 3,000 GB/s and the 700 W TDP (whitepaper, 2022) as upper bounds, since decode is memory-bound at these sizes.

- **Batch 1:** a step reads 1.409 GB: 0.470 ms, 2,129 tokens/s, 700 W × 0.470 ms = **0.33 J per token** at TDP.
- **Batch 64:** a step reads 1.208 + 64 × 0.201 = 14.09 GB: 4.70 ms, 13,624 tokens/s in total, **213 tokens/s per user**, and 700 W × 4.70 ms / 64 = **0.051 J per token**.

The small accelerator's modelled 0.05 to 0.19 J per token (plus unmodelled terms) is comparable to a GPU at batch 64 and much better than a GPU at batch 1, but it serves one user at 20 to 34 tokens per second in 5 W, where the GPU serves 64 at 213 each in 700 W. Which is "better" depends on the service point, which is the whole reason to hold it fixed. The numbers use the GPU's TDP, not a measurement, and ignore GPU host and system power, so they bound the comparison, they do not settle it.

```figure
id: sizing-energy-breakdown
kind: plot
what: A stacked horizontal bar chart of decode power at 20 tokens per second for the designed chip, in two bars. Low case - DRAM 0.90 W, SRAM 0.14 W, MAC 0.008 W, total 1.04 W. High case - DRAM 3.16 W, SRAM 0.70 W, MAC 0.008 W, total 3.87 W. A dashed vertical line at the 5 W budget and a hatched region labelled unmodelled (clock, leakage, control, PHY static, host) filling from the total to 5 W.
teaches: At batch 1 the energy is almost all data movement, so the largest lever is bytes per token and the biggest uncertainty is the DRAM energy per bit.
```

## Design review checklist

Use this at every review. If you cannot answer an item, that is the finding.

1. **Workload.** Which models, phases and shapes? Where did they come from, and what changes in two years?
2. **Targets.** Latency, throughput, power, area, cost and schedule, each with a number and a priority.
3. **Roofline.** Peak compute, bandwidth at each memory level, and the ridge point, at the precision actually used. Where does each phase sit?
4. **Bytes.** Bytes per unit of work including weights, activations and KV cache; capacity check against every memory.
5. **Energy.** A table of accesses by level with energy per access, its source and process node, and the dominant term.
6. **Utilisation.** Predicted utilisation by layer type, with the cause of each shortfall (shapes, stalls, bandwidth).
7. **Mapping.** How was the mapping chosen for each layer, and what would a naive one cost?
8. **Numerics.** Formats, accumulator width, scaling, and the accuracy evidence.
9. **Memory hierarchy.** Sizes, double buffering, bank conflicts, and what happens when the working set does not fit.
10. **Interconnect and host.** Volumes, links, command path, boot and weight-load time.
11. **Software.** Is there a compiler path, a library path, a debugger, a profiler, a simulator? Who writes the first ten kernels, and by when?
12. **Build or buy.** For each block, source of IP, licence terms, verification responsibility.
13. **Estimation error.** Which tool produced each number, how was it validated, and what is the margin?
14. **Baseline.** The comparison point, held fixed on model, precision, batch, latency, power measurement and software.
15. **Risks and unknowns.** What is not known, what would change the architecture, and the cheapest experiment to find out.

```figure
id: design-review-sheet
kind: table-visual
what: A one-page review sheet for the sizing exercise. Rows are the fifteen checklist items. Columns are the answer, the number, its source (assumption, sourced figure, or computed), and a status colour. Rows for bandwidth (28.2 GB/s needed against 47.8 GB/s), array size (1,024 MACs, 1.28 s prefill), SRAM (1,168 KiB rounded to 2 MiB), power (1.04 to 3.87 W modelled) and DRAM energy per bit (open) are filled in, and the DRAM energy per bit is marked red.
teaches: A review is a list of numbers with their provenance, and the unfilled or red cells are the work still to do.
```

## How to read a design-space exploration result

A sweep produces many design points, each with a performance, an energy and an area. Plot energy (or energy-delay product) against throughput or area. The **Pareto front** is the set of points for which no other point is better in every metric; everything else is dominated and can be ignored. Read it in this order: find the front; find the knee, where adding area or energy buys little; check which parameters vary along the front (the MAESTRO paper's case study found that its energy-optimised design used 10.6× more SRAM and 80 % of the PEs of its throughput-optimised design, with a 65 % better energy-delay product at 62 % of the throughput, for one VGG16 layer and one dataflow); then ask how far the model's error (above) could move a point across the front. If the error exceeds the distance between two candidates, the model cannot choose between them, and the decision should rest on something else, such as schedule, software or risk.

```figure
id: pareto-front-reading
kind: plot
what: A scatter plot of design candidates with throughput on the x axis and energy per inference on the y axis (lower is better). A staircase line joins the Pareto-optimal points. Dominated points are grey; the front points are coloured and labelled by array size and SRAM size. A shaded error box of plus or minus 8 percent is drawn around two neighbouring front points, overlapping, with a note that the model cannot separate them.
teaches: How to find the Pareto front and the knee, and how to compare the gap between candidates with the error bar of the model that produced them.
```

## Common mistakes

- **Sizing the array for the memory-bound phase.** Decode needs bandwidth, not MACs, and prefill sets the array.
- **Quoting a utilisation without a reference.** 5.8 % is right for batch-1 decode on this design; 5.8 % on a compute-bound layer would be a defect.
- **Trusting a tool outside its validation.** The published errors are for specific designs and nodes.
- **Using old technology inputs silently.** A 45 nm energy table or a 32 nm SRAM model applied to a 5 nm design needs an explicit scaling argument.
- **Forgetting the schedule as a constraint.** A feature that cannot be verified in time is not a feature.
- **Comparing at different service points.** A chip at batch 1 and a GPU at batch 64 are different products.
- **Leaving out the compiler.** If no one owns the software, the performance model is fiction.
- **Treating a model as a measurement.** The sizing exercise is a model; it tells you what to measure first.

## Check yourself

<details><summary>1. In the sizing exercise, the same model had to be served on a chip with 2× the DRAM bandwidth (136.5 GB/s peak, 70 % achievable). What changes in the decode bound and in the array size?</summary>

Achievable bandwidth 95.6 GB/s, so the decode bound becomes 95.6 / 1.409 = 67.8 tokens/s. The array size is set by prefill (compute), not by decode, so it stays 1,024 MACs for the 2 s target. The ridge point rises to 1.638 × 10¹² / 95.6 × 10⁹ = 17 op/B, so only 8.6 prompt tokens per weight fetch are needed to be compute-bound. Power would also rise, because more bytes per second would move if the token rate rose.
</details>

<details><summary>2. A teammate argues for 4,096 MACs "to be safe". Use the table to answer.</summary>

4,096 MACs gives a prefill time of 0.32 s against the 2 s target, 6× margin, and 6.55 TOPS peak. In decode the extra compute is unused: the rate is bandwidth-limited at 47.8 GB/s whatever the array size. It adds area and power (MAC energy at peak 0.3 pJ × 3.3 × 10¹² MAC/s = 1 W at the 45 nm figure) and increases the on-chip buffering needed to feed it (the ridge point rises to 137 op/B, so 69 tokens must share each weight fetch). The right answer is the smallest array that meets the prefill target with margin, here 1,024 to 2,048 MACs.
</details>

<details><summary>3. Timeloop reports that all 107 workloads are within 8 % of its reference on energy, and Accelergy reports total energy within 5 % on Eyeriss. Your new design uses a different dataflow and a 5 nm process. How should you use these figures?</summary>

As evidence that the methods can be accurate on designs where they were calibrated, not as an error bar for yours. Your dataflow was not in the validation, and the technology inputs (energy per access, SRAM area) must come from data for your process. Plan to validate on a small RTL block or a post-synthesis netlist early, and carry an explicit margin in budgets until you have done so.
</details>

<details><summary>4. For the sizing exercise's decode, the modelled DRAM energy is 0.90 to 3.16 W depending on pJ/bit. Which single input should you pin down first, and why?</summary>

The DRAM energy per bit of the chosen memory (LPDDR5X here), because it contributes 86 % of the modelled total at the low end and 82 % (3.16 / 3.87) at the high end, and the two published points differ by 3.5× (14.0 / 3.97). Compute energy is 8 mW, so improving MAC efficiency changes nothing, while a memory with half the energy per bit saves more than the whole compute budget.
</details>

<details><summary>5. Compute the energy per token and tokens per second per user for an H100 at batch 8 under the exercise's assumptions, and say what it tells you.</summary>

Bytes per step = 1.208 + 8 × 0.201 = 2.817 GB; step time 2.817 / 3,000 = 0.939 ms; tokens/s in total 8 / 0.939 ms = 8,520, and 1,065 per user; energy at 700 W TDP = 700 × 0.939 ms / 8 = 0.082 J per token. It sits between batch 1 (0.33 J) and batch 64 (0.051 J). The curve flattens as the KV cache, which grows with batch, becomes the dominant byte count, so the gain from batching has a limit.
</details>

<details><summary>6. What does a Pareto front tell you, and what does it hide?</summary>

It shows which candidates are not beaten in every metric and where the trade-offs lie. It hides the error of the model that placed the points, the metrics that were not plotted (schedule, verification risk, software support), and the workloads that were not in the sweep. Two front points closer together than the model's error cannot be ranked by the model.
</details>

## Go deeper

**Do it yourself.** Reproduce the sizing exercise in a spreadsheet or a short script, then change one assumption at a time (context length, KV width, precision, memory type) and see which constraint binds. Next, install SCALE-Sim and run your 32 × 32 array on the GEMM shapes of one transformer layer, and compare its cycle counts and bandwidth report with the analytical model. If you want RTL, generate a small Gemmini through Chipyard and run its example software.

**Read next.** The Timeloop paper (Parashar et al., ISPASS 2019) is the best account of mapping as a search problem. The Accelergy paper (Wu, Emer and Sze, ICCAD 2019) shows how to build an energy model from components. The MAESTRO paper (Kwon et al.) explains dataflow as a notation. The first TPU paper (Jouppi et al., ISCA 2017) is the model design-review story, with its performance model, its hypothetical redesign and its Section 8 fallacies. For the broader context, *Computer Architecture: A Quantitative Approach* by Hennessy and Patterson covers the methodology of quantitative design.

**Where this goes next.** The chip-design-flow chapter that follows takes a design like this from RTL to GDSII, and the later verification, physical design and tape-out chapters cover how it is checked, laid out and manufactured.
