---
title: Chip-to-chip links and scaling out
summary: How accelerators are wired together, how to compute the time of an all-reduce from link bandwidth and latency, and which parallelism strategy puts which traffic on which link.
level: advanced
minutes: 55
prerequisites: [memory-systems-for-ai, performance-analysis]
reviewed: 2026-11-27
sources:
  - NVIDIA H100 Tensor Core GPU Architecture whitepaper, V1.02, 2022 (mirror copy of NVIDIA's document) | https://www.hpctech.co.jp/assets/images/info/catalog/pdf/gtc22-whitepaper-hopper_v1.02.pdf
  - Jouppi et al., TPU v4, an optically reconfigurable supercomputer for ML (ISCA 2023) | https://arxiv.org/abs/2304.01433
  - Thakur, Rabenseifner, Gropp, Optimization of collective communication operations in MPICH (2005) | https://www.mcs.anl.gov/~thakur/papers/ijhpca-coll.pdf
  - NVIDIA nccl-tests, performance notes (algorithm and bus bandwidth) | https://github.com/NVIDIA/nccl-tests/blob/master/doc/PERFORMANCE.md
  - NVIDIA NCCL user guide, collective operations | https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/usage/collectives.html
  - NVIDIA NCCL user guide, environment variables (NCCL_ALGO) | https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/env.html
  - Narayanan et al., Efficient large-scale language model training on GPU clusters using Megatron-LM (SC 2021) | https://arxiv.org/abs/2104.04473
  - Rajbhandari et al., ZeRO, memory optimizations toward training trillion parameter models (2020) | https://arxiv.org/abs/1910.02054
  - Korthikanti et al., Reducing activation recomputation in large transformer models (2022) | https://arxiv.org/abs/2205.05198
  - Lepikhin et al., GShard, scaling giant models with conditional computation and automatic sharding (2020) | https://arxiv.org/abs/2006.16668
  - Llama Team, The Llama 3 herd of models (Meta, 2024) | https://arxiv.org/abs/2407.21783
  - Al-Fares, Loukissas, Vahdat, A scalable, commodity data center network architecture (SIGCOMM 2008) | https://cseweb.ucsd.edu/~vahdat/papers/sigcomm08.pdf
  - Kim, Dally, Scott, Abts, Technology-driven, highly-scalable dragonfly topology (ISCA 2008) | https://research.google.com/pubs/archive/34926.pdf
  - UALink Consortium, Introducing UALink 200G 1.0 specification (white paper, 2025) | https://ualinkconsortium.org/wp-content/uploads/2025/04/UALink-1.0-White_Paper_FINAL.pdf
  - IEEE SA, IEEE 802.3df-2024, 800 Gb/s Ethernet amendment | https://standards.ieee.org/ieee/802.3df/11107/
  - PCI Express, version table (settled basics only) | https://en.wikipedia.org/wiki/PCI_Express
---

## Why this matters

A frontier model does not fit on one accelerator, and even a model that fits would take too long to train on one. Training and serving large models therefore means hundreds to tens of thousands of chips that must exchange data every step. When the exchange is slow, the chips wait, and the money spent on compute is wasted. For an AI chip designer this decides concrete things: how many link lanes to put on the die edge, how much die area and power the SerDes (the serial transceivers that drive the pins) may take, whether the chip exposes load/store access to its neighbours' memory or only message passing, and which collective operations the hardware should accelerate.

The reverse view matters as much. The chip's compute, memory bandwidth and link bandwidth have to be balanced against the workload, and the balance is computable. This chapter gives you the model for that: the latency-bandwidth (α–β) cost model, the time formulas for the collectives, the bisection bandwidth of the common topologies, and the communication volume of each parallelism strategy. With them you can look at a cluster diagram and say which link a given kind of traffic should use, and where the training run will stall.

## What you will be able to do

- Place PCIe, proprietary GPU links, Ethernet or InfiniBand, and TPU-style torus links on a bandwidth scale, and say what each is used for.
- Compute bisection bandwidth for a ring, torus, fat tree or dragonfly, and turn it into a lower bound for an all-to-all.
- Derive the ring all-reduce time, evaluate it with the α–β model, and find the message size where latency stops mattering.
- Estimate the communication volume per layer or per step for data, tensor, pipeline, expert and sequence parallelism, and decide which parallelism belongs on which link.
- Read a cluster topology diagram, including oversubscription ratios, and judge claims such as "900 GB/s" with the right question.
- Explain why failures become a design constraint at scale, using published numbers.

## Core ideas

This chapter assumes you know the memory-bandwidth arithmetic from the memory-systems chapter (bandwidth is width × rate) and the habit, from the performance-analysis chapter, of asking which resource bounds a computation. A link is one more resource with a bandwidth, and a collective is one more kernel with a roofline.

### Scale-up and scale-out

Engineers commonly split the machine into two network levels. The **scale-up domain** is a group of accelerators connected by a very high bandwidth, low latency fabric, often with load/store access to each other's memory: eight GPUs on one board behind NVLink switches, or one TPU pod. The **scale-out network** connects many such domains through ordinary network adapters and switches (InfiniBand or Ethernet). The words are industry usage, not a standard, and the boundary moves with each generation. What stays true is that bandwidth per accelerator drops, and latency rises, each time traffic crosses to a higher level. Good software puts the most communication-hungry parallelism on the fastest level.

### Link technologies, with dated numbers

Link rates change every generation, so treat the figures below as dated examples. Every one comes from a document listed in Sources.

| Link | Figure (year, source) | Notes |
|---|---|---|
| PCIe Gen 5 x16 | 32 GT/s per lane, about 63 GB/s per direction after 128b/130b encoding (specification of 2019; computed in this chapter) | The H100 whitepaper (2022) quotes 128 GB/s total, 64 GB/s each way, which ignores encoding overhead. |
| PCIe 6.0 / 7.0 | 64 GT/s (specification 2022) and 128 GT/s (specification 2025) per lane, PAM4 signalling with forward error correction and 256-byte FLITs | Wikipedia's version table lists about 121 and 242 GB/s per direction for x16. |
| NVLink 4 (H100) | 18 links × 25 GB/s per direction × 2 directions = 900 GB/s per GPU (NVIDIA whitepaper, 2022) | The A100's NVLink 3 has 12 links and 600 GB/s. An NVLink 4 link uses two differential pairs per direction; NVLink 3 used four. |
| NVLink Switch System | Up to 256 GPUs over NVLink, 2:1 tapered between nodes and the second-level switches (whitepaper, 2022) | Endpoints do not share one address space; software sets up connections explicitly. |
| InfiniBand NDR | 400 Gb/s per port, one per GPU in a DGX H100 (whitepaper, 2022) | 400 Gb/s = 50 GB/s per direction. |
| Ethernet | 800 Gb/s Ethernet standardised as IEEE 802.3df, approved February 2024 | Meta trained Llama 3 on RoCE (RDMA over Converged Ethernet) at 400 Gbps per GPU (Meta, 2024). |
| TPU v4 ICI | 6 links at 50 GB/s per chip, 3D torus; TPU v3 had 4 links at 70 GB/s, 2D torus (ISCA 2023) | The paper does not say whether the figure is per direction. |
| UALink 200G 1.0 | 200G lanes, four lanes form a "station" of 800 Gbps each way, up to 1,024 accelerators with load/store semantics (white paper, 2025) | An open consortium alternative to proprietary scale-up links; its PHY is based on Ethernet's. |

Three patterns follow from the table. First, the gap between levels is large: NVLink at 450 GB/s per direction is about 7 times a PCIe Gen 5 x16 link (450 / 63.0 = 7.1) and 9 times a 400 Gb/s NIC (450 / 50). Second, the physical layer is shared: PCIe 6.0, UALink and 800G Ethernet all use PAM4 serial links, so progress in SerDes design (a later chapter) lifts all of them. Third, the optical question is about reach and cost. The TPU v4 paper reports optical links as more than 10 times as expensive as electrical ones, which is why it keeps electrical links inside racks and uses optics, with optical circuit switches, only between racks.

```figure
id: link-bandwidth-ladder
kind: plot
what: A horizontal bar chart on a log axis from 10 to 1000 GB/s per direction. Bars, bottom to top - 400 Gb/s NIC (50), PCIe Gen 5 x16 (63), TPU v4 ICI single link (50), NVLink 4 per GPU (450). Each bar is annotated with its source and year, and the memory-system bandwidth of an HBM3 stack is left out so that only chip-to-chip links appear.
teaches: Bandwidth per accelerator falls by roughly 7 to 9 times when traffic leaves the NVLink domain, which is why parallelism placement matters.
```

### Topologies and bisection bandwidth

A **topology** describes which nodes connect to which. **Bisection bandwidth** is the total bandwidth across the narrowest cut that splits the nodes into two equal halves. It matters because a pattern in which every node talks to every node must push half of all data across that cut.

- **Ring** of N nodes: a cut severs 2 links. Bisection does not grow with N.
- **Mesh and torus.** A k × k × k 3D torus (N = k³) wraps each dimension around. Cutting the middle plane of one dimension severs k² links, and the wrap-around severs another k², so the bisection is **2k² links**. A mesh without wrap-around has only k². The TPU v4 paper states that the wrap-around links of a 3D torus double the bisection bandwidth. Per chip, the bisection is 2k² / k³ = 2/k links, which shrinks as the torus grows. The paper also describes a twisted torus, which rewires some links to improve the worst-case bisection of non-cubic slices.
- **Fat tree** (a Clos network). Built from identical k-port switches in three layers, a fat tree supports **k³ / 4 hosts** at full bisection bandwidth (Al-Fares et al., 2008): 27,648 hosts with 48-port switches, 65,536 with 64-port switches. Full bisection means 1:1 **oversubscription**, the ratio of host bandwidth to bisection bandwidth. Real clusters often taper the upper layers: the Llama 3 RoCE cluster has full bisection within a pod of 3,072 GPUs and a 1:7 oversubscription at the aggregation layer that joins eight pods (Meta, 2024).
- **Dragonfly** (Kim, Dally, Scott, Abts, 2008). Groups of routers act as one high-radix virtual router. Each router has p terminals, a − 1 local links to the other routers of its group, and h global links to other groups, so its radix is p + a + h − 1. The largest network has N = a·p·(a·h + 1) terminals and one global hop between any two groups. The paper balances load with a = 2p = 2h. With p = h = 4 and a = 8, the radix is 15 and N = 8 × 4 × 33 = 1,056. The design minimises long, expensive global cables.

All-to-all traffic gives the lower bound. Suppose each of N nodes holds S bytes to be spread evenly over all N nodes. A quarter of the total, N·S/4, must cross the bisection in each direction. If the bisection carries B<sub>bis</sub> per direction, the time is at least **N·S / (4·B<sub>bis</sub>)**. For a k³ torus with per-direction link rate b, B<sub>bis</sub> = 2k²·b, so the bound is **k·S / (8b)**: it grows with the torus side. For a full-bisection fat tree, B<sub>bis</sub> = (N/2)·b and the bound is S / (2b), independent of N. With S = 1 GB per node and b = 50 GB/s (an assumed link rate), a 4×4×4 torus gives 10 ms, 8×8×8 gives 20 ms and 16×16×16 (4,096 chips) gives 40 ms, while a full fat tree gives 10 ms at every size. This is why all-to-all-heavy workloads (embedding lookups, mixture-of-experts) care about bisection, and why the TPU v4 paper ties its embedding performance to it.

```figure
id: topology-bisection-cuts
kind: diagram
what: Four small topologies drawn side by side with the bisection cut shown as a dashed red line and the severed links highlighted and counted. (a) a ring of 8 nodes, cut severs 2 links. (b) a 4x4 2D torus drawn as a grid with wrap-around arcs, cut severs 8 links (2k with k=4). (c) a 2-level fat tree with 4 leaf switches and 2 spines, 8 hosts, cut separating the two halves of hosts with 4 uplinks. (d) a dragonfly with 3 groups of 4 routers, fully connected inside each group and one global link between each pair of groups.
teaches: How to count the links crossing the narrowest equal split, and how bisection grows (or does not) with node count.
```

### Collectives and the α–β model

A **collective** is an operation in which all ranks (processes, one per accelerator) take part. The ones that matter, as defined in the NCCL documentation:

- **AllReduce:** combine data from all ranks with an operation such as sum and leave the full result on every rank.
- **ReduceScatter:** reduce across ranks, and give each rank one equal block of the result.
- **AllGather:** each rank contributes a block, and every rank ends up with the concatenation.
- **AlltoAll:** rank i sends its j-th chunk to rank j.
- **Broadcast:** copy a buffer from one rank to all.

An all-reduce is a reduce-scatter followed by an all-gather, which is why their costs are related.

The **α–β model**, used by Thakur, Rabenseifner and Gropp (2005), says that sending a message of n bytes between two ranks takes **α + nβ**. Here α is the latency, a startup cost paid once per message, and β = 1/B is the time per byte on a link of bandwidth B. It ignores contention, protocol overhead and the cost of the arithmetic of the reduction, so it gives a clean lower-level estimate and not a prediction of a measured run.

### Deriving the ring all-reduce

Arrange N ranks in a ring. Each rank holds S bytes, cut into N chunks of S/N bytes.

1. **Reduce-scatter.** In each of N − 1 steps, every rank sends one chunk to its neighbour and receives one from its other neighbour, adding the received chunk into its own copy. All ranks send at once, on different links, so there is no contention. After N − 1 steps each rank holds one chunk that is the sum over all ranks.
2. **All-gather.** In N − 1 more steps the finished chunks travel around the ring until every rank has all of them.

Each step costs α + (S/N)·β, and there are 2(N − 1) steps:

**T<sub>ring</sub> = 2(N − 1)·α + 2·((N − 1)/N)·S/B**

The same shape appears in the MPICH paper: the ring all-gather costs (p − 1)α + ((p − 1)/p)·nβ, and the all-reduce is that plus a reduce-scatter. Two facts to remember:

- **The bandwidth term barely depends on N.** The factor 2(N − 1)/N rises from 1 at N = 2 toward 2 for large N. Each rank sends about 2S bytes in total however many ranks there are. This is what makes data parallelism scale. NCCL's test suite uses the same argument: the best possible time is S·2(N − 1) / (N·B), so it reports **bus bandwidth = algorithm bandwidth × 2(N − 1)/N**, with algorithm bandwidth = S/t. A reduce-scatter or all-gather has the factor (N − 1)/N.
- **The latency term grows linearly with N.** For many ranks and small messages the ring is dominated by 2(N − 1)α. Setting the two terms equal gives the crossover size **S\* ≈ N·α·B**. Below it, you are latency-bound. The MPICH paper gives the remedy: recursive halving and doubling (Rabenseifner's algorithm) keeps the same bandwidth term but has latency 2·lg p·α. NCCL implements both a ring and a tree algorithm and lets you choose with the NCCL_ALGO variable (its documented values include Ring and Tree plus several newer ones).

```figure
id: ring-allreduce-steps
kind: diagram
what: Four ranks (R0 to R3) in a ring, each holding a 4-element vector split into chunks A, B, C, D. Panels show reduce-scatter steps 1 to 3 (each rank sends one chunk right, receives one from the left and adds), ending with R0 holding the full sum of chunk B, R1 holding C, R2 holding D and R3 holding A, then all-gather steps 1 to 3 ending with every rank holding all four summed chunks. Each panel is labelled with bytes sent per rank (S/4 per step).
teaches: Why every link carries one chunk at a time with no contention, and why the total traffic per rank is 2(N-1)/N times S.
```

### What each parallelism strategy communicates

Training splits work along different axes, and each axis has a characteristic collective and volume. Counts below are numbers of elements, so multiply by bytes per element. The symbols: b is micro-batch size, s is sequence length, h is hidden size, Ψ is the number of parameters, t, p and d are the tensor-, pipeline- and data-parallel degrees.

| Strategy | What is split | Communication | Volume (source) |
|---|---|---|---|
| Data parallel | The batch | One gradient all-reduce per step | 2Ψ elements moved per rank (ZeRO paper, 2020) |
| ZeRO stage 3 / FSDP-style sharding | Batch, plus optimiser state, gradients and parameters | Reduce-scatter of gradients, all-gather of parameters in forward and again in backward | 3Ψ, which is 1.5× data parallel (ZeRO paper) |
| Tensor parallel | Each layer's matrices | Two all-reduces in the forward and two in the backward pass, per layer | 8·b·s·h·(t − 1)/t per layer per device per microbatch (Megatron-LM, 2021) |
| Pipeline parallel | Layers across stages | Point-to-point activations between consecutive stages | b·s·h per boundary, per direction, per microbatch (Megatron-LM) |
| Sequence (with tensor) parallel | Activations along the sequence in the regions between tensor-parallel blocks | The all-reduce is replaced by reduce-scatter plus all-gather, with the same bandwidth (Korthikanti et al., 2022) | No extra volume |
| Context parallel | Attention over a long sequence | Llama 3 all-gathers K and V (small, because of grouped-query attention) | Meta, 2024 |
| Expert parallel | Experts of a mixture-of-experts layer | Two all-to-alls per layer: tokens to experts, results back (GShard, 2020) | See the model below |

For the expert row, a simple model that is mine, not a published formula: let each device hold T tokens of hidden size h, route each token to its top-k experts, and assume uniform routing over N devices. Each device sends 2·k·T·h·(N − 1)/N elements per layer per forward pass (dispatch and combine). It ignores capacity limits and load imbalance, both of which make real traffic worse.

The ZeRO paper's memory accounting is the reason sharding exists: mixed-precision Adam needs 2Ψ bytes of parameters, 2Ψ of gradients and 12Ψ of optimiser state, 16Ψ bytes per replica. A 7.5-billion-parameter model therefore needs 16 × 7.5 = 120 GB of model state before activations, more than one 80 GB device holds.

**Placement follows volume.** Tensor parallelism moves the most data and sits on the critical path, so it goes on the fastest link, inside the NVLink domain. Pipeline parallelism moves one activation per stage boundary and tolerates slower links. Data-parallel gradient traffic is large but can overlap the backward pass, so it goes outermost. Meta's Llama 3 paper states the rule directly: parallelism dimensions are ordered [TP, CP, PP, DP], where the innermost needs the highest bandwidth and lowest latency and is usually confined to one server, and data parallelism (FSDP) is outermost because it tolerates latency by prefetching weights and reducing gradients asynchronously.

```figure
id: parallelism-placement
kind: diagram
what: A cluster drawn as four nested boxes. Innermost, 8 GPUs in one server joined by an NVLink/NVSwitch fabric labelled 450 GB/s per direction and carrying tensor parallelism (and context parallelism). Next, servers in a rack or pod joined by 400 Gb/s (50 GB/s) NICs and a leaf switch, carrying pipeline parallelism point-to-point. Outermost, pods joined by an aggregation layer with a 1:7 oversubscription label, carrying data-parallel gradient reduction. Each level shows its collective and approximate bytes per layer or per step.
teaches: That the parallelism with the most traffic per FLOP must sit on the widest link, and that the oversubscribed outer level is reserved for the most latency-tolerant traffic.
```

### Overlap, scaling efficiency and reliability

Communication costs nothing if it runs while the chips compute. A data-parallel all-reduce can start on gradients of late layers while earlier layers are still in their backward pass. Define **scaling efficiency** as T<sub>compute</sub> / (T<sub>compute</sub> + T<sub>exposed comm</sub>), where "exposed" means communication that does not overlap compute. If 10 % of compute time is exposed, efficiency is 1/1.1 = 91 %. Tensor-parallel all-reduces are usually harder to hide because the next operation depends on their result.

A sourced anchor for what real runs achieve: Llama 3 405B pre-training reached 430 BF16 TFLOPs per GPU (43 % model FLOPs utilisation) on 8,192 GPUs and 400 TFLOPs (41 %) on 16,384 GPUs, falling to 380 TFLOPs (38 %) with 131,072-token sequences on 16,384 GPUs (Meta, Table 4, 2024). These figures include every cause of lost time, not only communication.

**Reliability becomes a first-order cost.** In a 54-day period of Llama 3 405B pre-training on up to 16K H100 GPUs, Meta recorded 466 job interruptions: 47 planned and 419 unexpected, about 78 % of the unexpected ones attributed to confirmed or suspected hardware problems. Because training is synchronous, a single GPU failure can force a restart of the job. That is 419 / 54 = 7.8 unexpected interruptions per day, one every 54 × 24 / 419 = 3.1 hours. If failures are independent, the interruption rate of a job grows in proportion to the number of components, so the same hardware on twice as many chips fails twice as often. Hence the design pressure toward fast checkpointing, link-level error detection and retry (the H100 whitepaper lists link-level error detection and packet replay for NVLink), and, in the TPU v4 design, optical circuit switches that route around failed units: the paper's goodput analysis shows that routing around failed hosts keeps more of the machine usable than static wiring does.

## Worked examples

### 1. One all-reduce, two levels

Reduce S = 1 GB (decimal) of gradients across 1,024 GPUs arranged as 128 servers of 8. Assumptions, all illustrative and not measurements: NVLink gives 450 GB/s per direction per GPU with α = 1 µs, each GPU has one 400 Gb/s NIC (50 GB/s, as in the DGX H100's eight 400 Gb/s adapters) with α = 5 µs, and every NIC can be driven at full rate.

**Inside one server, 8 GPUs, ring:** bandwidth term 2 × (7/8) × 1 GB / 450 GB/s = 3.89 ms, latency term 2 × 7 × 1 µs = 0.014 ms. Total **3.90 ms**.

**A single flat ring over all 1,024 ranks.** The latency term alone is 2 × 1,023 × 5 µs = **10.2 ms**. The bandwidth side is set by the node's off-node capacity: eight NICs give 400 GB/s per direction per server, and each server must send about 2·S·(127/128) off-node, so 2 × (127/128) × 1 GB / 400 GB/s = 4.96 ms. The latency term more than doubles the total.

**Hierarchical all-reduce** (a scheme you can derive from the pieces above; the NCCL_ALGO list in Sources shows that real libraries offer several algorithms and choose by message size and topology):

1. Reduce-scatter inside each server: (7/8) × 1 GB / 450 GB/s + 7 × 1 µs = 1.95 ms. Each GPU now owns a 125 MB shard.
2. All-reduce of that shard across the 128 servers, each GPU using its own NIC in parallel: 2 × (127/128) × 0.125 GB / 50 GB/s = 4.96 ms of bandwidth plus 2 × 127 × 5 µs = 1.27 ms of latency.
3. All-gather inside each server: 1.95 ms.

Total: 1.95 + 4.96 + 1.27 + 1.95 = **10.1 ms**, about 99 GB/s of algorithm bandwidth (1 GB / 10.1 ms), against 10.2 ms of latency alone for the flat ring. The inter-server bandwidth term (4.96 ms) is the floor in both designs, because the server's NICs are the narrowest cut.

**Where is latency irrelevant?** For the inter-server phase the per-GPU shard S/8 equals the crossover N·α·B at N = 128: 128 × 5 µs × 50 GB/s = 32 MB, so S\* = 8 × 32 = 256 MB. A 1 GB gradient is bandwidth-bound (4×), and a 16 MB bucket would be latency-bound.

```figure
id: allreduce-time-vs-size
kind: plot
what: A log-log plot of all-reduce time (ms, 0.01 to 1000) against message size (1 MB to 10 GB) across 1,024 GPUs with the worked-example parameters. Curve 1 - flat ring, time = 2x1023x5 us + 2x(1023/1024)xS/(400 GB/s), where 400 GB/s is the server's total NIC bandwidth. Curve 2 - hierarchical, time = the sum of the three phases in the worked example. A vertical marker at S* = 256 MB where the latency and bandwidth terms of the inter-server phase are equal, and the point (1 GB, 10.1 ms) labelled.
teaches: Small messages are latency-bound, large messages are bandwidth-bound, and a hierarchical algorithm reduces the latency term without changing the bandwidth floor.
```

### 2. Can tensor parallelism run across servers?

Take one transformer layer with h = 8,192, s = 4,096, micro-batch b = 1, tensor-parallel degree t = 8, BF16 (2 bytes).

- Volume: 8·b·s·h·(t − 1)/t = 8 × 4,096 × 8,192 × 7/8 = 234.9 million elements = **470 MB** per layer per device, forward plus backward.
- Compute: a layer has 12h² parameters, so the forward pass costs 2 × 12h² × b·s FLOPs and forward plus backward is 72·b·s·h² = 1.98 × 10¹³ FLOPs; per device it is 1/8 of that, 2.48 × 10¹². This ignores the attention-score matmuls, which add a fraction s/(6h) = 8.3 %. At an assumed 400 TFLOPs sustained per GPU (the same order as the Llama 3 figures above) that is **6.2 ms**.
- Over NVLink at 450 GB/s: 470 MB / 450 GB/s = **1.04 ms**, 17 % of the compute time.
- Over a 50 GB/s NIC: 470 MB / 50 GB/s = **9.4 ms**, more than the compute time even if overlapped perfectly.
- Break-even link bandwidth: 470 MB / 6.2 ms = **76 GB/s**.

Pipeline traffic for the same layer shape is b·s·h × 2 bytes = 67 MB per stage boundary per microbatch, and a stage normally has many layers, so pipeline parallelism needs a small fraction of the bytes per FLOP. These figures are why the standard recipe is tensor parallelism inside the NVLink domain and pipeline or data parallelism between servers (Megatron-LM's first takeaway, 2021).

## How to read a cluster topology diagram

A topology diagram is a graph: boxes are devices, lines are links, and the information is in the labels. Read it in this order.

1. **Find the leaves.** These are the accelerators, usually grouped in a box (a server or board). Note how many and which chip.
2. **Identify each link type from its label,** not from the drawing. A thick line is not necessarily a fast link. Find the unit and whether it is per direction or total, per link or per chip.
3. **Walk one path** between two accelerators in the same server, then in different servers, then in different pods. Write the bandwidth of the narrowest link at each level.
4. **Find the switch layers and count the uplinks versus downlinks** of each switch. The ratio is the oversubscription.
5. **Compute the bisection** for the whole system and compare it with the per-accelerator injection bandwidth.

Worked read-through of the Llama 3 RoCE cluster (Meta, 2024), described in text: 8 GPUs per server joined by NVLink, 16 GPUs per rack on two servers behind one top-of-rack switch. At the middle layer, 192 racks join to form a pod: 192 × 16 = 3,072 GPUs with full bisection bandwidth. At the top, eight pods join: 8 × 3,072 = 24,576 GPUs, the "24K" of the paper (training used up to 16K). Each GPU has a 400 Gbps interconnect. The aggregation layer is oversubscribed 1:7, so a job that crosses pods gets a fraction of the bandwidth that a job inside a pod gets, and the scheduler and the parallelism configuration are made topology-aware to keep traffic inside pods. The narrowest link therefore depends on where the ranks are placed, which is the whole point of the exercise.

Read vendor bandwidth figures with the same suspicion. The H100 whitepaper (2022) gives 57.6 TB/s "all-to-all" bandwidth for 256 GPUs on the NVLink Switch System; divided by 256, that is 225 GB/s per GPU, a quarter of the 900 GB/s of a single GPU's links. The whitepaper text does not define the term, so ask whether such a number is per direction or total, bisection or sum of injection, and for which message size.

```figure
id: llama3-cluster-topology
kind: diagram
what: The Llama 3 RoCE cluster drawn as a three-level tree. Bottom - a server with 8 GPUs joined by NVLink; two servers (16 GPUs) behind one top-of-rack switch. Middle - 192 racks joined by cluster switches into a pod of 3,072 GPUs with full bisection bandwidth. Top - 8 pods joined by aggregation switches, link labelled 1:7 oversubscription, total 24,576 GPUs. A second column lists, per level, the link rate (400 Gbps per GPU on the network) and the arithmetic 16, 3,072, 24,576.
teaches: How to read levels, fan-out and oversubscription off a diagram, and where the narrow cut of a real cluster lies.
```

## Common mistakes

- **Confusing total and per-direction bandwidth.** NVLink's 900 GB/s is 450 GB/s each way, and the PCIe comparison in vendor material is made against total. Always write "per direction" next to the figure.
- **Mixing bits and bytes.** A 400 Gb/s NIC delivers 50 GB/s at most, before protocol overhead.
- **Treating the ring all-reduce as if it scaled badly with N.** Its bandwidth term is nearly flat in N. The term that grows is latency, which matters for small messages.
- **Using peak link bandwidth as achieved bandwidth.** The α–β model ignores protocol overhead, congestion and imbalance. Measure with a collective benchmark such as nccl-tests and report bus bandwidth.
- **Ignoring topology when placing ranks.** The same job can be fast or slow depending on whether its tensor-parallel group sits in one NVLink domain.
- **Assuming bisection grows with size.** For a torus, bisection per chip falls as 2/k, so all-to-all bounds worsen as the system grows.
- **Forgetting failures.** At tens of thousands of chips the question is not whether a component fails during a run but how often, and how quickly the job recovers.

## Check yourself

<details><summary>1. A 64-rank ring all-reduce moves 4 MB over 50 GB/s links with α = 5 µs. Which term dominates, and what message size is the crossover?</summary>

Bandwidth term: 2 × (63/64) × 4 MB / 50 GB/s = 0.158 ms. Latency term: 2 × 63 × 5 µs = 0.63 ms. Latency dominates by about 4×. The crossover is S\* = N·α·B = 64 × 5 µs × 50 GB/s = 16 MB. A tree or recursive-halving algorithm, with latency near 2·lg 64 · α = 60 µs, would help here.
</details>

<details><summary>2. Why is the ring all-reduce's per-rank traffic nearly independent of the number of ranks, and what does that imply for data parallelism?</summary>

Each rank sends N − 1 chunks of S/N in the reduce-scatter and again in the all-gather, so 2(N − 1)/N × S, which approaches 2S. Doubling the rank count barely changes the bandwidth term, so data parallelism scales as long as the latency term and the network's bisection allow it. Only when messages are small or the network is oversubscribed does it break down.
</details>

<details><summary>3. All-to-all of 1 GB per node: compare an 8×8×8 torus with 512 hosts on a full-bisection fat tree, both with 50 GB/s links.</summary>

Torus: k·S/(8b) = 8 × 1 GB / (8 × 50 GB/s) = 20 ms. Fat tree: S/(2b) = 1 GB / 100 GB/s = 10 ms. At 4,096 nodes the torus bound doubles to 40 ms (k = 16) while the fat tree stays at 10 ms. The price is the fat tree's switch hardware, which grows with size, while the torus uses only the links on the chips.
</details>

<details><summary>4. A layer has h = 4,096, s = 2,048, b = 1, t = 4, BF16. Can its tensor-parallel traffic be hidden behind compute on a 50 GB/s link at 300 TFLOPs sustained?</summary>

Volume: 8 × 2,048 × 4,096 × (3/4) × 2 bytes = 100.7 MB. Compute per device: 72 × 2,048 × 4,096² / 4 = 6.18 × 10¹¹ FLOPs, which takes 2.06 ms at 300 TFLOPs. The link needs 100.7 MB / 2.06 ms = 48.8 GB/s just to equal compute time, so on 50 GB/s the communication is as long as the compute and cannot be fully hidden if it is on the critical path. On 450 GB/s NVLink it takes 0.22 ms, about 11 % of compute.
</details>

<details><summary>5. If Llama 3's rate of unexpected interruptions (419 in 54 days on 16,384 GPUs) scaled linearly with GPU count, how often would a 1,024-GPU job be interrupted?</summary>

Rate = 419 / 54 = 7.76 per day on 16,384 GPUs. Scaling by 1,024 / 16,384 gives 0.485 per day, one every 2.06 days. This assumes independent, equally likely failures across all components, and that interruptions scale with GPU count, which is a model; real failures include shared components such as network and power.
</details>

<details><summary>6. A dragonfly has p = h = 3 terminals and global links per router and a = 6 routers per group. What is the router radix and the largest network size?</summary>

Radix = p + a + h − 1 = 3 + 6 + 3 − 1 = 11. Groups = a·h + 1 = 19, and N = a·p·(a·h + 1) = 6 × 3 × 19 = 342 terminals. The choice a = 2p = 2h follows the paper's load-balance rule.
</details>

## Go deeper

**Measure it.** If you have two or more GPUs, build NVIDIA's nccl-tests and run its all-reduce benchmark over a sweep of message sizes. Plot bus bandwidth against size and find where it saturates; compare the knee with N·α·B using your own fitted α and B. The result is the plot in this chapter, with your hardware's numbers.

**Simulate topologies.** Write a short script that counts bisection links for ring, torus and fat-tree graphs with a graph library, and check them against the formulas above.

**Read next.** The Megatron-LM paper (Narayanan et al.) for the pipeline schedules and the communication analysis; the ZeRO paper for the sharding stages; the Llama 3 paper's training-infrastructure section for a modern, fully described cluster; the TPU v4 paper for optical circuit switching. For the underlying algorithms, the Thakur, Rabenseifner and Gropp paper is short and readable. For topologies, *Principles and Practices of Interconnection Networks* by Dally and Towles is the standard text.

**Where this goes next.** The case-studies chapter compares how real chips choose their links. The designing-an-accelerator chapter turns the formulas here into a sizing exercise for the I/O of a new chip, and the advanced-packaging chapter covers the die-to-die links that sit one level below everything in this one.
