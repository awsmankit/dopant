---
title: Chip-to-chip links and scaling out
summary: How accelerators are wired together with fast serial links and switches, what an all-reduce costs and why, and which way of splitting a model puts which traffic on which link.
level: advanced
minutes: 30
format: lessons
prerequisites: [memory-systems-for-ai, performance-analysis]
needs:
  - bandwidth is width times rate | memory-systems-for-ai
  - differential pairs and fast serial signals | high-speed-signal-integrity
  - DMA, moving data without the CPU | virtual-memory-interrupts-io-buses
  - asking which resource limits a job | performance-analysis
  - FLOPs and bytes of a matrix multiply | ai-workloads-on-hardware
reviewed: 2026-11-30
sources:
  - NVIDIA, NVLink and NVLink Switch (product page with per-GPU bandwidth by generation), as read 2026-11-30 | https://www.nvidia.com/en-us/data-center/nvlink/
  - NVIDIA H100 Tensor Core GPU product page (specifications - NVLink 900 GB/s, PCIe Gen5 128 GB/s), as read 2026-11-30 | https://www.nvidia.com/en-us/data-center/h100/
  - NVIDIA H100 Tensor Core GPU Architecture whitepaper, V1.02, 2022 (mirror copy of NVIDIA's document) | https://www.hpctech.co.jp/assets/images/info/catalog/pdf/gtc22-whitepaper-hopper_v1.02.pdf
  - PCI-SIG, PCI-SIG releases PCIe 7.0 specification at 128.0 GT/s (press release of 11 June 2025, as reprinted by Signal Integrity Journal) | https://www.signalintegrityjournal.com/articles/3984-pci-sig-releases-pcie-70-specification-to-support-the-bandwidth-demands-of-artificial-intelligence-at-1280-gt-s-transfer-rates
  - PCI-SIG, PCI-SIG releases PCIe 6.0 specification (press release of January 2022, as reprinted by Signal Integrity Journal) | https://www.signalintegrityjournal.com/articles/2390-pci-sig-releases-pcie-60-specification-delivering-record-performance-to-power-big-data-applications
  - PCI Express, version table (settled basics only) | https://en.wikipedia.org/wiki/PCI_Express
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
---

## Why this matters

A large model does not fit on one chip, and training it on one would take far too long. So hundreds to thousands of chips share the work and swap data at every step. While a chip waits for data it computes nothing, so the links between chips decide how much of the compute you paid for gets used.

## What you will be able to do

- Work out a link's bandwidth from its lanes and its rate per lane.
- Time a ring all-reduce and say whether latency or bandwidth limits it.
- Decide which way of splitting a model goes on which link.

## A link is lanes times rate

Chips talk through **SerDes** (serialiser-deserialiser) blocks, which turn a wide, slow bus into one very fast bit stream. Each stream runs on a **lane**: a differential pair in each direction. Bandwidth is lanes × rate per lane, minus the bits spent on encoding.

```figure
id: link-bandwidth-ladder
kind: interactive
what: Two chips, each with a SerDes block at its edge, joined by up to 16 lanes drawn as an orange wire going right and a blue wire going left. Dragging the handle under the bundle sets 1, 2, 4, 8 or 16 lanes. Below, a clickable ladder of PCIe generations 1.0 to 7.0 shows each one's rate per lane (2.5 to 128 GT/s). A log scale at the bottom places the link's GB/s each way next to a 400 Gb/s network card (50 GB/s) and one H100's NVLink (450 GB/s each way).
teaches: A link's bandwidth is lanes times rate per lane times the encoding efficiency, each PCIe generation doubles the rate, and even a 16-lane PCIe 5.0 link is far below a GPU-to-GPU link.
```

<details class="more"><summary>More detail: PCIe generations, encoding, NVLink lanes and other links</summary>

**GT/s** (giga-transfers per second) is the raw bit rate on one lane in one direction, before encoding. A **line code** spends some bits on keeping the receiver locked: PCIe 1.0 and 2.0 send 10 bits for every 8 (8b/10b), 3.0 to 5.0 send 130 for every 128. PCIe 6.0 switched to **PAM4** (four voltage levels, two bits per symbol), with error correction and data packed in 256-byte **flits** (fixed-size packets), 242 bytes of which carry data.

| PCIe | Year | Rate per lane | Line code | x16, each way |
|---|---|---|---|---|
| 1.0 | 2003 | 2.5 GT/s | 8b/10b | 4 GB/s |
| 2.0 | 2007 | 5 GT/s | 8b/10b | 8 GB/s |
| 3.0 | 2010 | 8 GT/s | 128b/130b | 15.8 GB/s |
| 4.0 | 2017 | 16 GT/s | 128b/130b | 31.5 GB/s |
| 5.0 | 2019 | 32 GT/s | 128b/130b | 63.0 GB/s |
| 6.0 | 2022 | 64 GT/s | PAM4, flits | 121 GB/s |
| 7.0 | 2025 | 128 GT/s | PAM4, flits | 242 GB/s |

The 64 and 128 GT/s rates come from PCI-SIG's release announcements (January 2022 and June 2025); PCI-SIG's own website could not be read, so the older rows come from Wikipedia's table. Worked: 32 GT/s × 16 lanes × 128/130 ÷ 8 bits = **63.0 GB/s** each way.

**Vendors add both directions and skip encoding.** PCI-SIG quotes "up to 256 GB/s via x16" for 6.0 (2 × 64 × 16 ÷ 8) and 512 GB/s for 7.0. NVIDIA lists the H100's PCIe Gen5 as 128 GB/s: 64 each way before encoding.

**NVLink lanes.** The H100 whitepaper (2022): a fourth-generation NVLink link uses two differential pairs each way and carries 25 GB/s each way, so about 100 Gb/s of data per pair. The H100 has 18 links: 18 × 25 = 450 GB/s each way, 900 GB/s in total. The A100's third generation used four pairs per link and 12 links, 600 GB/s in total.

| Other links (dated) | Figure |
|---|---|
| InfiniBand NDR | 400 Gb/s per port, one per GPU in a DGX H100 (whitepaper, 2022); 400 Gb/s = 50 GB/s each way |
| Ethernet | 800 Gb/s standardised as IEEE 802.3df (approved February 2024); Meta trained Llama 3 at 400 Gb/s per GPU (2024) |
| TPU v4 ICI | 6 links at 50 GB/s per chip in a 3D torus; TPU v3 had 4 links at 70 GB/s in a 2D torus (ISCA 2023; the paper does not say whether per direction) |
| UALink 200G 1.0 | 200G lanes, four make an 800 Gb/s each-way "station", up to 1,024 accelerators with load/store access (white paper, 2025) |

PCIe 6.0, UALink and 800G Ethernet all use PAM4 serial lanes, so better SerDes lifts all of them. Optics carry signals further but cost more: the TPU v4 paper reports optical links as more than 10 times as expensive as electrical ones, so it keeps copper inside racks.

</details>

## Scale up inside the box, scale out between boxes

GPUs in one server form a **scale-up** domain: NVIDIA's **NVLink** links run to **NVSwitch** chips that connect any GPU to any other. Servers are joined (**scale-out**) by network cards and switches running InfiniBand or Ethernet. Leaving the server cuts bandwidth per GPU about ninefold.

```figure
id: scale-up-vs-scale-out
kind: interactive
what: Two 8-GPU servers stacked above and below a network switch. In each server every GPU has a green NVLink to an NVSwitch bar labelled 450 GB/s each way, and a network card cabled to the shared network switch labelled 400 Gb/s, 50 GB/s each way. GPU 0 of server 1 is the sender; clicking any GPU highlights the path a 1 GB message takes, either through the NVSwitch or out through network card, switch and network card, with the bandwidth and the time (2.2 ms or 20 ms).
teaches: Inside a server, traffic goes over NVLink at 450 GB/s each way; between servers it drops to a network card's 50 GB/s, so the fast domain has a hard edge.
```

<details class="more"><summary>More detail: NVLink generations, bigger NVLink domains, and RDMA</summary>

NVIDIA's NVLink page (read November 2026) gives the bandwidth per GPU, both directions added:

| NVLink | GPUs | Links per GPU | Per GPU | NVLink Switch domain |
|---|---|---|---|---|
| 4th generation | Hopper (H100) | 18 | 900 GB/s | 8 GPUs, 7.2 TB/s in total |
| 5th generation | Blackwell | 18 | 1,800 GB/s | 8 or 72 GPUs; 130 TB/s for 72 |
| 6th generation | Vera Rubin | 36 | 3,000 GB/s | 72 GPUs, 216 TB/s (marked preliminary) |

The domain totals are GPUs × per-GPU bandwidth: 8 × 900 GB/s = 7.2 TB/s, 72 × 1.8 TB/s = 129.6 TB/s. The switches can also add numbers on the way through (NVIDIA calls this SHARP, in-network reduction), which takes work off the GPUs in an all-reduce.

The H100 whitepaper also describes an **NVLink Switch System** of up to 256 GPUs across servers, with the second-level switches 2:1 tapered (half as much bandwidth upward as downward). Unlike NVLink inside a server, its GPUs do not share one address space; software sets up connections, as it would on InfiniBand. Its "57.6 TB/s all-to-all" figure is 225 GB/s per GPU (57.6 ÷ 256), a quarter of a GPU's 900 GB/s, and the whitepaper does not say how it is measured.

**Scale-up** and **scale-out** are industry usage, not a standard, and the boundary moves each generation. Scale-up links usually allow **load/store**: one GPU reads another's memory with ordinary instructions. Scale-out uses **RDMA** (remote direct memory access): like DMA, but the network card writes straight into another server's memory without its CPU. **RoCE** is RDMA over Ethernet; Llama 3 was trained on it.

</details>

## Topologies: hops, links and the middle cut

A **topology** is the wiring pattern. Count three things: links (the cost), the most **hops** (links crossed) any message needs, and how many links cross when you cut the machine in half, the **bisection**. When every chip talks to every chip, half the data must squeeze through that cut.

```figure
id: topology-bisection-cuts
kind: interactive
what: Four clickable tabs choose a ring, a 2D torus (a grid whose edges wrap around, drawn as dashed stubs), one central switch, or a two-level fat tree of leaf and spine switches. Plus and minus buttons double or halve the GPUs between 4 and 64. A red dashed line cuts the machine in half and the links it severs turn red. Clicking a GPU colours every GPU by its hop count from it. Read-outs give links, the longest trip, links across the cut and the most ports on one box (for 16 GPUs - ring 16 links, 8 hops, 2 cut; torus 32, 4, 8; switch 16, 2, 8 with 16 ports; fat tree 32, 4, 8).
teaches: A ring stays at 2 links across the middle however big it gets, a torus grows slowly, and switched networks keep trips short and the middle cut wide at the price of switch ports.
```

<details class="more"><summary>More detail: torus and fat-tree formulas, an all-to-all bound, and reading a real cluster</summary>

- **Ring** of N: the cut severs 2 links whatever N is; the longest trip is N/2 hops.
- **Torus.** A k × k × k 3D torus (N = k³) wraps each dimension. Cutting the middle plane severs k² links and the wrap-around another k², so the bisection is **2k² links**; per chip that is 2/k, which shrinks as the torus grows. The TPU v4 paper states that the wrap-around links double the bisection, and describes a twisted torus for non-cubic slices.
- **Fat tree** (a Clos network) built from identical k-port switches in three layers supports **k³/4 hosts** at full bisection (Al-Fares et al., 2008): 27,648 hosts with 48-port switches, 65,536 with 64-port ones. **Oversubscription** is host bandwidth divided by bisection bandwidth; 1:1 is full.
- **Dragonfly** (Kim, Dally, Scott, Abts, 2008): groups of routers act as one big virtual router. With p terminals, a − 1 local links and h global links per router, the radix is p + a + h − 1 and the largest network has N = a·p·(a·h + 1) terminals. With p = h = 4 and a = 8: radix 15, N = 8 × 4 × 33 = 1,056.

**All-to-all bound.** If each of N nodes holds S bytes to spread evenly over all nodes, N·S/4 bytes must cross the cut each way, taking at least N·S / (4·B<sub>bis</sub>). For a k³ torus with link rate b each way, B<sub>bis</sub> = 2k²·b and the bound is k·S/(8b); for a full fat tree it is S/(2b) at any size. With S = 1 GB and an assumed b = 50 GB/s: 10 ms for 4×4×4, 20 ms for 8×8×8, 40 ms for 16×16×16, against 10 ms for the fat tree. This is why mixture-of-experts and embedding lookups care about bisection.

**Reading a cluster diagram.** Find the accelerators and how they group; read each link's label, not its thickness, and note whether it is per direction or total; walk one path inside a server, between servers and between pods, writing down the narrowest link; count uplinks against downlinks at each switch layer (the oversubscription). Worked: Meta's Llama 3 cluster (2024) has 8 GPUs per server on NVLink, 2 servers (16 GPUs) per rack switch, 192 racks per pod (3,072 GPUs at full bisection), and 8 pods (24,576 GPUs) joined at 1:7 oversubscription, with 400 Gb/s per GPU. A job that crosses pods gets far less bandwidth, so scheduling keeps traffic inside pods.

</details>

## All-reduce, one chunk at a time

Data-parallel training ends each step with an **all-reduce**: every GPU needs the sum of all GPUs' gradients. The ring version cuts the data into N chunks: N − 1 steps of passing and adding (**reduce-scatter**), then N − 1 steps of passing finished chunks on (**all-gather**).

```figure
id: ring-allreduce-steps
kind: animation
what: Two to six GPUs (four at first) on a ring, each holding its data as chunks A, B, C, D drawn as cells with one coloured stripe per GPU whose numbers the chunk already contains. Each step draws an arrow from every GPU to its right-hand neighbour carrying one chunk letter. After three reduce-scatter steps GPU 0 owns the full sum of B, GPU 1 of C, GPU 2 of D and GPU 3 of A (green outlines); after three all-gather steps every GPU holds every summed chunk. Next, Back, Play, a click on the ring's centre, and plus and minus buttons for the GPU count; read-outs count chunks sent per GPU, ending at 6 chunks, 1.5 GB of a 1 GB buffer.
teaches: Every link carries one chunk per step with no waiting, and each GPU sends 2(N − 1)/N times its data in total, which never exceeds twice the data however many GPUs join.
```

<details class="more"><summary>More detail: the collectives, and counting the traffic</summary>

A **collective** is an operation all GPUs take part in. The NCCL library defines:

- **AllReduce:** combine everyone's data (for example by summing) and leave the result on every GPU.
- **ReduceScatter:** combine, and give each GPU one equal block of the result.
- **AllGather:** each GPU contributes a block; every GPU ends with all blocks.
- **AlltoAll:** GPU i sends its j-th block to GPU j.
- **Broadcast:** copy one GPU's buffer to all.

An all-reduce is a reduce-scatter followed by an all-gather. In the ring, each GPU sends N − 1 chunks of S/N bytes in each phase, so it sends, and receives, **2 × (N − 1)/N × S** bytes. That is S for 2 GPUs and approaches 2S for many, which is why data parallelism scales. The nccl-tests benchmark uses the same count: it reports **bus bandwidth = algorithm bandwidth × 2(N − 1)/N**, where algorithm bandwidth is S divided by the measured time.

</details>

## What an all-reduce costs

Each of the 2(N − 1) steps pays a fixed start-up delay α (the latency) plus one chunk of S/N bytes over the link bandwidth B. Small messages are limited by latency, which grows with N. Large ones are limited by bandwidth, which hardly does. The two are equal at S = N × α × B.

```figure
id: allreduce-time-vs-size
kind: interactive
what: A log-log plot of ring all-reduce time (1 µs to 1 s) against data per GPU (10 kB to 10 GB), with α = 5 µs and B = 50 GB/s. A flat blue dashed line is the latency part 2(N − 1)α, a green dashed slope the bandwidth part, and a black curve their sum. A dotted vertical line marks the crossover N·α·B. An orange dot dragged along the curve sets the message size; a blue dot dragged up the latency line sets N from 2 to 1,024. At 64 GPUs and 4 MB the total is 0.79 ms, latency-bound, with the crossover at 16 MB.
teaches: Small messages are latency-bound and large ones bandwidth-bound; more GPUs raise the latency floor and push the crossover to larger messages, but barely move the bandwidth part.
```

<details class="more"><summary>More detail: the formula, faster algorithms, a two-level example and overlap</summary>

**T<sub>ring</sub> = 2(N − 1)·α + 2 × (N − 1)/N × S/B.** Setting the terms equal gives S\* = N·α·B exactly. This is the **α–β model** of Thakur, Rabenseifner and Gropp (2005): a message of n bytes costs α + n/B. It ignores contention, protocol overhead and the time to add numbers, so it is a floor, not a prediction.

For small messages, recursive halving and doubling (Rabenseifner's algorithm, same paper) keeps the bandwidth term with only 2·log₂N·α of latency. NCCL implements ring and tree algorithms, among others, selectable with `NCCL_ALGO`.

**Two levels, worked.** 1 GB across 1,024 GPUs, 128 servers of 8. Assumed: NVLink 450 GB/s each way with α = 1 µs; one 400 Gb/s card (50 GB/s) per GPU with α = 5 µs.

- One server alone, ring: 2 × 7/8 × 1 GB ÷ 450 GB/s = 3.89 ms, plus 14 µs: **3.90 ms**.
- Flat ring over 1,024 GPUs: latency alone is 2 × 1,023 × 5 µs = **10.2 ms**.
- Hierarchical: reduce-scatter inside each server, 7/8 × 1 GB ÷ 450 GB/s + 7 µs = 1.95 ms, leaving each GPU a 125 MB shard; ring all-reduce of the shard across 128 servers, each GPU on its own card, 2 × 127/128 × 0.125 GB ÷ 50 GB/s = 4.96 ms plus 2 × 127 × 5 µs = 1.27 ms; all-gather inside, 1.95 ms. Total **10.1 ms**, against 10.2 ms of latency alone for the flat ring.

**Overlap.** Communication that runs while the GPUs compute costs nothing. Scaling efficiency is T<sub>compute</sub> / (T<sub>compute</sub> + T<sub>exposed</sub>); with 10 % exposed, 1/1.1 = 91 %. Gradient all-reduces can start on late layers while earlier ones are still in the backward pass.

</details>

## Split the model: data, tensor, pipeline

**Data parallel**: every GPU has a full copy and a slice of the batch. **Tensor parallel**: every layer's matrices are split across GPUs. **Pipeline parallel**: each GPU runs a few whole layers. Tensor parallelism talks most often, and the next layer waits for it, so it goes on the fastest link.

```figure
id: parallelism-placement
kind: interactive
what: Three clickable tabs (Data, Tensor, Pipeline) above four GPU boxes, each showing a toy model's 8 layers as bars with the part that GPU holds coloured - all of every layer (data), a quarter of every layer (tensor) or two whole layers (pipeline). Arrows show the traffic - one gradient all-reduce per step, an all-reduce after every layer, or activations forward and gradients back between neighbours. Read-outs give weights per GPU, bytes sent per GPU (19.3 GB per step, 3.22 GB or 134 MB per micro-batch) and the time over NVLink at 450 GB/s and over a 50 GB/s network card.
teaches: Each way of splitting a model sends different traffic at a different rate; tensor parallelism's frequent, blocking all-reduces need the fastest link, pipeline traffic is small, and data-parallel traffic can overlap compute on the slowest link.
```

<details class="more"><summary>More detail: traffic per strategy, sharding, a worked placement check, and failures</summary>

Volumes are numbers of elements (multiply by bytes per element): b micro-batch size, s sequence length, h hidden size, Ψ parameters, t tensor-parallel degree.

| Strategy | What is split | Traffic | Volume (source) |
|---|---|---|---|
| Data parallel | The batch | One gradient all-reduce per step | 2Ψ per GPU (ZeRO paper, 2020) |
| ZeRO stage 3 / FSDP | Batch, plus optimiser state, gradients and weights | Reduce-scatter of gradients; all-gather of weights in forward and again in backward | 3Ψ, 1.5 × data parallel (ZeRO) |
| Tensor parallel | Each layer's matrices | Two all-reduces forward and two backward per layer | 8·b·s·h·(t − 1)/t per layer per GPU per micro-batch (Megatron-LM, 2021) |
| Pipeline parallel | Layers into stages | Activations to the next stage, gradients back | b·s·h per boundary each way per micro-batch (Megatron-LM) |
| Sequence (with tensor) | Activations along the sequence between tensor-parallel blocks | All-reduce becomes reduce-scatter plus all-gather | No extra volume (Korthikanti et al., 2022) |
| Context parallel | Attention over a long sequence | Llama 3 all-gathers keys and values | (Meta, 2024) |
| Expert parallel | Experts of a mixture-of-experts layer | Two all-to-alls per layer, tokens out and results back | (GShard, 2020) |

**Why sharding exists.** Mixed-precision Adam needs 2Ψ bytes of weights, 2Ψ of gradients and 12Ψ of optimiser state: 16Ψ bytes. A 7.5-billion-parameter model needs 16 × 7.5 = 120 GB before activations, more than an 80 GB GPU holds (ZeRO).

**Can tensor parallelism cross servers?** One layer, h = 8,192, s = 4,096, b = 1, t = 8, BF16: 8 × 4,096 × 8,192 × 7/8 × 2 bytes = **470 MB** per layer per GPU. Compute: 72·b·s·h² = 1.98 × 10¹³ FLOPs forward and backward (ignoring the attention scores, about s/(6h) = 8.3 % more), 2.47 × 10¹² per GPU, **6.2 ms** at an assumed 400 TFLOPs. Over NVLink, 470 MB ÷ 450 GB/s = **1.04 ms**; over a 50 GB/s card, **9.4 ms**, longer than the compute. Break-even: 470 MB ÷ 6.2 ms = 76 GB/s. Pipeline traffic for the same layer is 4,096 × 8,192 × 2 bytes = 67 MB per boundary. Hence Megatron-LM's rule: tensor parallelism inside the NVLink domain, pipeline and data parallelism between servers. Llama 3 orders its dimensions [tensor, context, pipeline, data] from innermost to outermost.

**Real runs and failures.** Llama 3 405B reached 430 BF16 TFLOPs per GPU (43 % of peak) on 8,192 GPUs and 400 TFLOPs (41 %) on 16,384 (Meta, 2024). Over 54 days on up to 16,384 GPUs Meta logged 419 unexpected interruptions, about 78 % from confirmed or suspected hardware: one every 54 × 24 ÷ 419 = 3.1 hours. Because training is synchronous, one failed GPU can stop the job, so the rate grows with the number of parts. Hence fast checkpointing, link-level retry (NVLink has error detection and packet replay) and, in TPU v4, optical switches that route around failed hosts.

</details>

## Common mistakes

- **Mixing total and one-way bandwidth.** The H100's 900 GB/s of NVLink is 450 GB/s each way. Write "each way" next to every figure.
- **Mixing bits and bytes.** A 400 Gb/s network card moves at most 50 GB/s.
- **Expecting the ring all-reduce to choke on bandwidth as GPUs are added.** Bytes per GPU stay under twice the data; the latency part is what grows.
- **Putting tensor parallelism across servers.** Its all-reduce after every layer then waits on a link nine times slower.
- **Trusting peak link numbers.** Real links lose some bandwidth to protocol overhead and congestion; measure what yours delivers.

## Check yourself

<details><summary>1. A PCIe 5.0 lane runs at 32 GT/s. About how many GB/s does a 16-lane link carry each way, before encoding? How many lanes would match one H100's NVLink (450 GB/s each way)?</summary>

32 × 16 ÷ 8 = 64 GB/s each way (63.0 GB/s after 128b/130b encoding). Matching 450 GB/s would take 450 ÷ 4 = about 112 lanes at 4 GB/s each: seven x16 links' worth of pins and SerDes.
</details>

<details><summary>2. Eight GPUs in one server ring-all-reduce 1 GB of gradients over NVLink at 450 GB/s each way. How many bytes does each GPU send, and how long does the bandwidth part take?</summary>

2 × (8 − 1)/8 × 1 GB = 1.75 GB per GPU. 1.75 GB ÷ 450 GB/s = 3.89 ms. With α = 1 µs the latency part is only 2 × 7 × 1 µs = 14 µs.
</details>

<details><summary>3. A 64-GPU ring all-reduces 4 MB per GPU over 50 GB/s links with α = 5 µs. Which part dominates, and at what size do the two parts become equal?</summary>

Latency: 2 × 63 × 5 µs = 0.63 ms. Bandwidth: 2 × 63/64 × 4 MB ÷ 50 GB/s = 0.16 ms. Latency dominates by about 4 times. The crossover is N × α × B = 64 × 5 µs × 50 GB/s = 16 MB. Gradients are usually grouped into bigger buckets for this reason.
</details>

<details><summary>4. You have 64 GPUs and a workload where every GPU sends data to every other. Compare a ring with a fat tree by the links crossing the middle cut.</summary>

A ring has 2 links across the cut at any size, so all that traffic squeezes through 2 links. A full fat tree has 32 (one per GPU on either side, N/2), 16 times as many, at the price of switches and 4-hop trips.
</details>

<details><summary>5. A team spreads an 8-way tensor-parallel group over two servers to fit a bigger model. What happens to its speed, and what would you change?</summary>

Every layer now ends with an all-reduce that crosses the network cards, about nine times slower than NVLink, and the next layer waits for it. Keep the tensor-parallel group inside one server and use pipeline or data parallelism between servers.
</details>

<details><summary>Challenge (uses More detail): 6. All-to-all of 1 GB per node with 50 GB/s links: compare an 8×8×8 torus with 512 hosts on a full-bisection fat tree.</summary>

Torus: k·S/(8b) = 8 × 1 GB ÷ (8 × 50 GB/s) = 20 ms. Fat tree: S/(2b) = 1 GB ÷ 100 GB/s = 10 ms. At 4,096 nodes (k = 16) the torus bound doubles to 40 ms while the fat tree stays at 10 ms; the fat tree pays for it in switches.
</details>

<details><summary>Challenge (uses More detail): 7. A layer has h = 4,096, s = 2,048, b = 1, t = 4, BF16. Can its tensor-parallel traffic hide behind compute on a 50 GB/s link at 300 TFLOPs?</summary>

Traffic: 8 × 2,048 × 4,096 × 3/4 × 2 bytes = 100.7 MB. Compute per GPU: 72 × 2,048 × 4,096² ÷ 4 = 6.18 × 10¹¹ FLOPs, 2.06 ms at 300 TFLOPs. The link would need 100.7 MB ÷ 2.06 ms = 48.8 GB/s just to keep up, so on 50 GB/s it cannot be hidden. On NVLink it takes 0.22 ms, about 11 % of the compute.
</details>

<details><summary>Challenge (uses More detail): 8. If Llama 3's 419 unexpected interruptions in 54 days on 16,384 GPUs scaled with GPU count, how often would a 1,024-GPU job be interrupted?</summary>

419 ÷ 54 = 7.76 per day; × 1,024/16,384 = 0.485 per day, about one every 2.1 days. This assumes independent failures spread evenly over GPUs; shared parts such as network and power break the assumption.
</details>

## Go deeper

**Measure it.** With two or more GPUs, build NVIDIA's nccl-tests, run the all-reduce test over a range of sizes, and find where bus bandwidth levels off; compare it with N × α × B.

**Read.** Megatron-LM (Narayanan et al.) for tensor and pipeline parallelism, the ZeRO paper for sharding, Llama 3's infrastructure section for a real cluster, the TPU v4 paper for optical switching, and Thakur, Rabenseifner and Gropp for the algorithms. *Principles and Practices of Interconnection Networks* by Dally and Towles is the standard topology text.

**Next:** power, heat and performance per watt.
