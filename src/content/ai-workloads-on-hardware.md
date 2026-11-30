---
title: "What neural networks ask of hardware: GEMM, convolution and attention"
summary: Count the FLOPs and the bytes of the operations inside a neural network, compute their arithmetic intensity, and see which operations a chip must feed with compute and which with memory bandwidth.
level: advanced
minutes: 25
format: lessons
prerequisites: [gpu-architecture, binary-arithmetic-number-formats]
needs:
  - tiling, reusing a block of data held on chip before fetching the next | caches-memory-hierarchy
  - FP16, a 16-bit floating-point number stored in 2 bytes | binary-arithmetic-number-formats
  - DRAM, the large off-chip memory, and SRAM, the small fast on-chip memory | memory-sram-dram
  - memory bandwidth, the bytes per second a chip can read from its memory | gpu-architecture
  - a profile, the list of where a program spends its time | performance-analysis
reviewed: 2026-11-30
sources:
  - Scaling Laws for Neural Language Models (Kaplan et al., 2020; parameter and FLOP counts per token) | https://arxiv.org/abs/2001.08361
  - Efficiently Scaling Transformer Inference (Pope et al., 2022; prefill, decode, KV cache) | https://arxiv.org/abs/2211.05102
  - ZeRO. Memory Optimizations Toward Training Trillion Parameter Models (Rajbhandari et al., 2019; bytes per parameter in mixed-precision Adam) | https://arxiv.org/abs/1910.02054
  - GPU Performance Background User's Guide (NVIDIA; arithmetic intensity, linear layer, element-wise layers) | https://docs.nvidia.com/deeplearning/performance/dl-performance-gpu-background/index.html
  - FlashAttention (Dao et al., 2022; attention memory traffic) | https://arxiv.org/abs/2205.14135
  - LLaMA. Open and Efficient Foundation Language Models (Touvron et al., 2023; Table 2 model shapes) | https://arxiv.org/abs/2302.13971
  - Efficient Processing of Deep Neural Networks, a Tutorial and Survey (Sze et al., 2017; convolution as matrix multiplication) | https://arxiv.org/abs/1703.09039
  - GQA. Training Generalized Multi-Query Transformer Models (Ainslie et al., 2023; fewer key-value heads) | https://arxiv.org/abs/2305.13245
  - Attention Is All You Need (Vaswani et al., 2017; d_ff = 4 × d_model in the base model) | https://arxiv.org/abs/1706.03762
---

## Why this matters

An AI chip is built around a few operations. To size its multipliers and its memory, count two things for each: **FLOPs** (floating-point operations, the arithmetic) and **bytes moved** (the data read and written). Their ratio decides whether a layer waits on the multipliers or on memory.

## What you will be able to do

- Count a layer's FLOPs and bytes and compute its arithmetic intensity.
- Explain why prefill is compute-bound and decode is memory-bound.
- Size a model's training memory and its KV cache.

## A layer is a matrix multiply

A linear layer is a **GEMM** (general matrix multiply): C = A × B, with A of M × K and B of K × N. Each output needs K multiply-adds, 2 FLOPs each: **FLOPs = 2 × M × N × K**. Minimum **bytes** in FP16: (M×K + K×N + M×N) × 2. **Arithmetic intensity** = FLOPs ÷ bytes.

```figure
id: gemm-flops-bytes
kind: interactive
what: The matrices of C = A × B laid out with B (K × N, the weights) above C (M × N) and A (M × K, the tokens) to its left, side lengths on a log scale. Orange dots on the edges of C and A drag M, N and K between 1 and 4096. Beside them the live counts: FLOPs = 2 × M × N × K, bytes = (MK + KN + MN) × 2 with a bar of each matrix's share, and the intensity in FLOP per byte (1365 for 4096 cubed, 1.0 for one token). Buttons load a big square, one token, 64 tokens and a 3 × 3 convolution written as a GEMM (3136 × 576 × 64).
teaches: The FLOPs are a product of all three sides but the bytes are a sum of areas, so big matrices do many FLOPs per byte and a matrix with one thin side does few.
```

<details class="more"><summary>More detail: conventions, square matrices, convolution</summary>

**Counting.** Each of the M × N outputs is a dot product of length K: K multiplications and K additions, counted as K **multiply-accumulates (MACs)** of two FLOPs each. Vendor spec sheets use the same convention: a lane that does one fused multiply-add per cycle is credited with two FLOPs per cycle. Some papers count a MAC as one operation, so check which convention a number uses. Every element of A is used N times, every element of B M times, and every element of C sums K products. That reuse makes the matrix multiply the best case for hardware.

**Minimum bytes** is a lower bound: it assumes the chip keeps what it needs on chip until it is finished with it, so nothing is fetched twice. Real traffic is higher when on-chip memory is too small, which is what tiling addresses. Sze et al. and NVIDIA's performance guide define arithmetic intensity the same way, operations divided by bytes accessed; the roofline paper, in the next chapter, calls it operational intensity and counts only the bytes that reach DRAM.

**Square matrices.** With M = N = K = n in FP16, FLOPs are 2n³ and bytes 6n², so the intensity is n ÷ 3:

| n | FLOPs | Minimum bytes | FLOP per byte |
|---|---|---|---|
| 64 | 5.2 × 10<sup>5</sup> | 2.5 × 10<sup>4</sup> | 21 |
| 256 | 3.4 × 10<sup>7</sup> | 3.9 × 10<sup>5</sup> | 85 |
| 1024 | 2.1 × 10<sup>9</sup> | 6.3 × 10<sup>6</sup> | 341 |
| 4096 | 1.4 × 10<sup>11</sup> | 1.0 × 10<sup>8</sup> | 1365 |

**Convolution.** A 2-D convolution with N<sub>b</sub> images, an H<sub>o</sub> × W<sub>o</sub> output, C<sub>in</sub> input channels, C<sub>out</sub> filters and an R × S kernel does 2 × N<sub>b</sub> × H<sub>o</sub> × W<sub>o</sub> × C<sub>out</sub> × C<sub>in</sub> × R × S FLOPs. Unrolling every R × S × C<sub>in</sub> input patch into a row of a matrix (**im2col**; Sze et al. call it a Toeplitz matrix) turns it into a GEMM with M = N<sub>b</sub> × H<sub>o</sub> × W<sub>o</sub>, K = C<sub>in</sub> × R × S and N = C<sub>out</sub>.

For a 3 × 3 convolution, 64 channels in and out, a 56 × 56 map, batch 1, FP16, stride 1 and size-keeping padding: M = 3136, K = 576, N = 64 and FLOPs = 2 × 3136 × 64 × 576 = 2.31 × 10<sup>8</sup>. Reading the input, weights and output once (0.88 MB) gives 264 FLOP per byte. Built in memory, the im2col matrix holds 3136 × 576 × 2 = 3.61 MB, nine times the 0.40 MB input, because each value appears in nine patches; writing it and reading it back drops the intensity to about 29. Sze et al. warn that the matrix form "can lead to either inefficiency in storage, or a complex memory access pattern". Libraries instead build patches while loading tiles (implicit GEMM), and accelerators reuse the overlap of neighbouring windows. Because every weight is applied at every position, a convolution keeps high intensity even at batch 1.

</details>

## The token count sets the intensity

In a transformer, M is the number of tokens processed together. One token reads each weight for a single multiply-add: about 1 FLOP per byte. M tokens give about M. Below the chip's balance point a layer waits on memory (**memory-bound**); above it, on arithmetic (**compute-bound**).

```figure
id: linear-layer-intensity-vs-tokens
kind: interactive
what: Log-log plot of arithmetic intensity (FLOP per byte, 1 to 2000) against the number of tokens M (1 to 2048) for a 4096 × 4096 FP16 linear layer. The curve follows a dashed 2M ÷ b = M guide at small M and bends over, with marked points at M = 1 (1.0), 8 (8.0), 64 (62), 256 (228) and 2048 (1024). A dashed line marks the A100 FP16 Tensor Core ridge of 200.6 FLOP per byte, with the compute-bound region above it shaded. An orange dot dragged along the curve reads out M, the FLOPs, the weight and activation bytes, the intensity and whether the layer is memory- or compute-bound on that chip.
teaches: Intensity rises in proportion to the number of tokens that share one read of the weights, so batching and prompt length decide whether a linear layer is memory-bound or compute-bound.
```

<details class="more"><summary>More detail: the 2M ÷ b rule and the balance point</summary>

The weights are the B matrix: K × N values. When M is much smaller than K and N, they dominate the bytes (K × N × b against M × (K + N) × b), and intensity ≈ 2MKN ÷ (KN × b) = 2M ÷ b: M FLOP per byte in FP16 (b = 2). For a 4096 × 4096 layer the exact values are 1.0, 8.0, 62, 228 and 1024 at M = 1, 8, 64, 256 and 2048.

NVIDIA's guide (V100, FP16) gives a layer with 1024 inputs and 4096 outputs an intensity of 315 at batch 512 and 1 at batch 1. The formula agrees: 2 × 512 × 1024 × 4096 = 4.29 × 10<sup>9</sup> FLOPs over 13.6 MB is 315; one token is 8.39 × 10<sup>6</sup> FLOPs over 8.40 MB, 1.0.

More multipliers cannot fix the small-M case: each weight is used once per token, and a weight used once costs a full memory read. The **balance point** (the roofline's ridge) is the chip's peak FLOP rate divided by its memory bandwidth. For an NVIDIA A100 GPU: {{num:a100.fp16Tensor}} (TFLOPS: 10<sup>12</sup> FLOPs per second, FP16 on its Tensor Cores) ÷ {{num:a100.memBandwidth}} = 200.6 FLOP per byte. The next chapter builds this into the roofline.

</details>

## Attention grows with the square of the sequence

Attention compares every token with every other: for N tokens, softmax(Q × Kᵀ) × V builds an N × N score matrix per head. Its FLOPs, 4 × N² × d<sub>model</sub> per layer (d<sub>model</sub>: each token's vector width), grow with N². Fused kernels such as FlashAttention keep that matrix in on-chip SRAM.

```figure
id: attention-dataflow
kind: interactive
what: One attention head drawn to scale for d_h = 128. Q and Kᵀ (N × d_h strips) feed a matmul box (2·N²·d_h) producing the N × N score matrix S, a softmax box gives P (N × N), and a second matmul with V gives O. Dragging the corner of S changes N from 256 to 32,768. In the unfused view red arrows send S and P to DRAM and back (4 × the score matrix per layer); a toggle switches to the fused view, where a green on-chip SRAM box encloses S and P and only one tile exists at a time. Read-outs give N, the score-matrix size for a whole layer (32 heads, d_model = 4096, FP16), the DRAM traffic and the intensity.
teaches: Where the quadratic cost sits, and why fusing the three steps keeps the large matrix out of DRAM.
```

<details class="more"><summary>More detail: the traffic and FlashAttention</summary>

For one head, Q, K and V are N × d<sub>h</sub>. **Scores** S = QKᵀ cost 2 × N × N × d<sub>h</sub> FLOPs; **softmax** is element-wise work on N × N values; **output** O = PV costs another 2 × N × N × d<sub>h</sub>. Over h heads (d<sub>model</sub> = h × d<sub>h</sub>) the two products cost 4 × N² × d<sub>model</sub> per layer without the causal mask; a causal model needs about half.

For d<sub>model</sub> = 4096, 32 heads, N = 2048 and FP16, the score matrix for one layer is 32 × 2048 × 2048 × 2 = 268 MB. Writing it, reading it for the softmax, writing the probabilities and reading them back adds about 1.07 GB of traffic per layer, for a sequence whose Q, K and V are only 50 MB together. At N = 32,768 the score matrix alone would be 68.7 GB per layer.

FlashAttention (Dao et al., 2022) processes blocks of K and V in on-chip SRAM and never writes the N × N matrix to DRAM. The paper shows the standard algorithm needs Θ(Nd + N²) DRAM accesses and FlashAttention Θ(N²d²M<sup>−1</sup>), where M is the SRAM size: the on-chip memory size sets how much DRAM traffic attention needs. Per head the matrix multiplies are small (d<sub>h</sub> is often 64 or 128), a poor shape for a large array, so implementations batch across heads and sequences.

</details>

## Training costs three times the arithmetic

A forward pass does one multiply-add per parameter per token: 2N FLOPs for N parameters. Training adds two backward matrix multiplies (6N) and keeps gradients and Adam's running averages: 16 bytes per parameter in mixed precision, against 2 to serve FP16 weights.

```figure
id: training-vs-inference-memory
kind: interactive
what: Two memory columns on a 0 to 260 GB scale: Inference (FP16 weights, 2 bytes per parameter) and Training, stacked from FP16 weights (2 B), FP16 gradients (2 B), FP32 master copy, momentum and variance (4 B each). A red dashed line marks one 80 GB device. An orange dot on a model-size scale (0.5 to 15 billion parameters, the example model marked at 6.44) drags both columns. Beside them, three boxes give the FLOPs per token: forward Y = XW, backward dX = dY Wᵀ and backward dW = Xᵀ dY, each 2N.
teaches: Serving a model needs 2 bytes per parameter and training 16, plus three times the FLOPs per token, so a model that serves from one device may not train on it.
```

<details class="more"><summary>More detail: whole-model counts and training bytes</summary>

**Parameters.** A standard decoder layer has four attention matrices (Q, K, V and output, each d<sub>model</sub> × d<sub>model</sub>) and an MLP of two d<sub>model</sub> × d<sub>ff</sub> matrices. With d<sub>ff</sub> = 4 d<sub>model</sub> (the original Transformer's base model used 512 and 2048), that is 4d² + 8d² = **12 d² per layer**, the N ≈ 12 n<sub>layer</sub> d<sub>model</sub>² that Kaplan et al. (2020) give for non-embedding parameters. LLaMA's gated MLP uses three matrices of width 2/3 × 4d, again about 8d². For the smallest model in Table 2 of the LLaMA paper (d<sub>model</sub> = 4096, 32 heads, 32 layers), 12 × 32 × 4096² = 6.44 × 10<sup>9</sup>, close to the 6.7 B the paper reports; most of the gap is the embedding tables.

**FLOPs per token.** One MAC per parameter gives about 2N per token forward (Kaplan et al.; Pope et al. use the same for inference): 12.9 GFLOP for this model. Attention adds 4 × context × d<sub>model</sub> per layer, which equals the 24 d² of the matrix multiplies at a context of 6 d<sub>model</sub> (24,576 tokens here): minor for short prompts, major for very long ones.

**Backward.** For Y = XW the backward pass computes dX = dY × Wᵀ and dW = Xᵀ × dY, each a GEMM the size of the forward one, so a training step is about **6N FLOPs per token**, as in Kaplan et al.

**Memory.** The ZeRO paper counts, for mixed-precision Adam, 2 bytes for the FP16 weight, 2 for its gradient, and 4 + 4 + 4 for the FP32 master copy, momentum and variance: 16 bytes per parameter. For 6.44 × 10<sup>9</sup> parameters that is 103 GB, before the activations (layer outputs) kept for the backward pass or recomputed. Inference needs 12.9 GB of FP16 weights. The precision chapter explains the FP32 copy.

</details>

## Prefill and decode: one layer, two workloads

Serving a language model has two phases. **Prefill** pushes the whole prompt through at once: over 1000 FLOPs per byte. **Decode** then makes one token per sequence per step and reads every weight for it: about 1 FLOP per byte at small batch.

```figure
id: layer-ops-table-visual
kind: interactive
what: One layer of the example model (d_model = 4096, 32 heads, d_ff = 16384, FP16) split into five operations, QKV projection, attention, output projection, MLP up and MLP down, each with its own colour. Two clickable tabs choose Prefill of a 2048-token prompt or Decode against 2048 cached tokens; in Decode an orange dot drags the batch from 1 to 256 sequences. Two stacked bars show each operation's share of the FLOPs and of the bytes, and a table lists GFLOP, MB and FLOP per byte per operation with the layer total (893.4 GFLOP, 738.2 MB, 1210 for prefill; 0.436 GFLOP, 436.4 MB, 1.0 for decode at batch 1; 27.9 GFLOP, 2560 MB, 10.9 at batch 64).
teaches: The mix of FLOPs and bytes changes completely between prefill and decode, and attention takes over the bytes when the batch grows.
```

<details class="more"><summary>More detail: the worked tables</summary>

The layer is the 32-layer model above with ordinary multi-head attention. Attention bytes assume the fused form: read Q, K and V (or the cache), write the output, no score matrix. Pope et al. describe the same split: prefill runs in parallel over the input tokens, decode runs one step at a time.

**Prefill, one sequence of 2048 tokens**

| Operation | GFLOP | MB | FLOP per byte |
|---|---|---|---|
| QKV projection (2048 × 12288 × 4096) | 206.2 | 167.8 | 1229 |
| Attention (QKᵀ and PV) | 68.7 | 67.1 | 1024 |
| Output projection | 68.7 | 67.1 | 1024 |
| MLP up | 274.9 | 218.1 | 1260 |
| MLP down | 274.9 | 218.1 | 1260 |
| **Layer total** | **893.4** | **738.2** | **1210** |

**Decode, one new token against 2048 cached tokens, batch 1**

| Operation | GFLOP | MB | FLOP per byte |
|---|---|---|---|
| QKV projection | 0.101 | 100.7 | 1.0 |
| Attention | 0.034 | 33.6 | 1.0 |
| Output projection | 0.034 | 33.6 | 1.0 |
| MLP up | 0.134 | 134.3 | 1.0 |
| MLP down | 0.134 | 134.3 | 1.0 |
| **Layer total** | **0.436** | **436.4** | **1.0** |

Decode does about 2000 times fewer FLOPs but moves 59 % as many bytes, because all 402 MB of weights are read for one token.

**Decode, batch 64.** The weights are read once for all 64 sequences, so the four weight-bound operations rise to about 63 FLOP per byte. Attention bytes grow with the batch, from 33.6 MB to 2149 MB, and stay at 1.0. The layer totals 27.9 GFLOP over 2560 MB, 10.9 FLOP per byte, and attention is 84 % of the bytes.

Over 32 layers, prefill is 28.6 TFLOP for the prompt and a batch-1 decode step 14.0 GFLOP: the 2N ≈ 12.9 GFLOP per token plus the attention term.

</details>

## The KV cache grows with every token

Decode keeps every earlier token's key and value vectors so it need not recompute them: the **KV cache**. Per sequence: 2 × layers × key-value heads × head size × tokens × bytes per value. Batching shares the weights, not the caches.

```figure
id: kv-cache-growth
kind: interactive
what: Each sequence's cache drawn as a card, 32 layer stripes high and as wide as its context. Dragging the card's right edge sets the context from 256 to 8192 tokens; dragging the stack's top corner up adds sequences (1 to 64, one card per doubling). The formula 2 × 32 × KV heads × 128 × tokens × sequences × 2 B is filled in live. Below, a KV-cache bar is compared with a bar for the 12.9 GB of shared FP16 weights. A switch chooses 32 key-value heads (one per query head) or 8 (grouped-query attention).
teaches: The cache grows with tokens × sequences and can outgrow the model itself, while sharing key-value heads divides it.
```

<details class="more"><summary>More detail: larger models and grouped-query attention</summary>

The example model has 32 layers and 32 heads of 128 values (d<sub>model</sub> = 4096), in FP16: 2 × 32 × 32 × 128 × 2 = 524,288 bytes, 0.5 MiB per token (1 MiB = 2<sup>20</sup> bytes, 1 GiB = 2<sup>30</sup>). One 4096-token sequence needs 2 GiB. For the 65 B model in the LLaMA table (80 layers, 64 heads of 128, d<sub>model</sub> = 8192) it is 2.5 MiB per token and 10 GiB at 4096 tokens.

**Grouped-query attention** (Ainslie et al., 2023) lets several query heads share one key-value head. With 8 key-value heads for 64 query heads, the 65 B shape would need one eighth: 0.31 MiB per token. This is a model design decision driven by memory.

**Why batching does not help attention.** A linear layer's weights are shared by every sequence in the batch, so its intensity is the batch size. Each sequence reads its own cache: doubling the batch doubles both the attention FLOPs (4 × context × d<sub>model</sub> per sequence per layer) and its bytes (2 × context × d<sub>model</sub> × b), leaving 2 ÷ b = 1 FLOP per byte in FP16. With grouped-query attention it rises to the number of query heads that share a key-value head.

</details>

## Reading a profile table

A profiler lists each operation's time, and often its FLOPs and bytes. Sort by time, then divide FLOPs by bytes. A slow row far below the balance point waits on memory; only moving fewer bytes will speed it up.

```figure
id: profile-table-reading
kind: interactive
what: A modelled profile table for one layer of batch-64 decode on an NVIDIA A100 (312 TFLOPS, 1,555 GB/s), with rows for the five operations and columns for time share (as a bar), GFLOP, MB, FLOP per byte and achieved TFLOPS. Clicking the Time header sorts the rows; attention rises to the top at 84 % of the time and 1.0 FLOP per byte. Clicking a row opens a panel that derives its intensity, its memory and compute times, and its achieved TFLOPS. A note gives the chip's ridge, 200.6 FLOP per byte; intensities below it are red.
teaches: How to turn a time, FLOP and byte column into intensity and achieved throughput, and how to find the row that deserves attention.
```

<details class="more"><summary>More detail: four steps, and what each operation wants</summary>

1. **Sort by total time**, not by call count; a few operations usually cover most of it.
2. **Compute achieved throughput**: FLOPs ÷ time and bytes ÷ time, against the chip's peak compute and bandwidth.
3. **Compute intensity**: FLOPs ÷ bytes. Below about 10 is memory-bound; in the hundreds, compute-bound on most current chips.
4. **Look for the gap.** High intensity but low achieved FLOP/s means a software problem (small shapes, poor tiling). Low intensity near peak bandwidth is already as good as it gets unless the algorithm changes.

In the modelled batch-64 decode above, attention takes 84 % of the time and the layer reaches about 17 TFLOPS, 5 % of the peak. This is a model of a profile, not a measurement.

**Operations with no reuse.** **Element-wise** operations (activation functions, residual adds, scaling) read each value, do a few FLOPs and write it back. ReLU in FP16 is about 1 FLOP per 4 bytes, 0.25 FLOP per byte, as in NVIDIA's guide, which also puts layer normalisation below 10; a residual add of two FP16 tensors is 1 FLOP per 6 bytes. **Softmax** is element-wise with a maximum and a sum along each row. The cure is **fusion**: one kernel (or the epilogue of the matrix multiply that made the data) reads and writes the tensor once instead of once per operation. **Embedding lookups** read a few rows of a large table and do no arithmetic; they need capacity and random-access bandwidth, and dominate recommendation models.

| Operation | FLOP per byte | Limited by | Hardware it rewards |
|---|---|---|---|
| Large GEMM (prefill, training, big batch) | Hundreds to thousands | MAC throughput | Dense matrix units, SRAM to tile |
| Linear layer at 1 to 8 tokens | 1 to 8 | Bandwidth for weights | Fast memory, smaller weights |
| Convolution | Often hundreds | Compute or on-chip reuse | Window reuse, large scratchpads |
| Attention in prefill | Hundreds if fused | Compute, then SRAM size | Big on-chip memory, fast softmax |
| Attention over the KV cache | About 1 | Bandwidth and capacity | Large, fast memory, cache compression |
| Element-wise, normalisation, softmax | Below 10 | Bandwidth | Fusion, vector units |
| Embedding lookup | No arithmetic | Capacity, random access | Large memory, many requests in flight |

</details>

## Common mistakes

- **Counting a multiply-add as one FLOP** when comparing with a spec sheet, which counts two.
- **Assuming batching fixes decode.** It shares the weight reads, not the KV-cache reads.
- **Sizing training by the weights.** Mixed-precision Adam needs 16 bytes per parameter, plus stored layer outputs.
- **Treating minimum bytes as measured traffic.** Real kernels move more, so real intensity is lower.
- **Ignoring attention at long context.** Its FLOPs grow with the square of the sequence length.
- **Forgetting precision.** Halving the bytes per value doubles the intensity for the same FLOPs.

## Check yourself

<details><summary>1. A linear layer maps 8192 inputs to 28672 outputs and is applied to 16 tokens in FP16. What are its FLOPs, minimum bytes and arithmetic intensity?</summary>

FLOPs = 2 × 16 × 28672 × 8192 = 7.52 × 10<sup>9</sup>. Bytes = (16 × 8192 + 8192 × 28672 + 16 × 28672) × 2 = (131,072 + 234,881,024 + 458,752) × 2 = 470.9 MB. Intensity = 7.52 × 10<sup>9</sup> ÷ 4.709 × 10<sup>8</sup> = 15.96, about 16 FLOP per byte: the token count, as expected. The weights are 99.7 % of the bytes.
</details>

<details><summary>2. Why does doubling the batch of sequences leave the intensity of decode attention unchanged, but raise the intensity of the output projection?</summary>

The output projection multiplies every sequence's token by one shared weight matrix: doubling the batch doubles the FLOPs but not the weight bytes, so intensity nearly doubles. Attention reads each sequence's own KV cache: doubling the batch doubles both the FLOPs and the bytes, so it stays at about 1 FLOP per byte.
</details>

<details><summary>3. A model has 40 layers and 40 heads of 128 values, in FP16. How big is the KV cache for 8 sequences of 4096 tokens? And with 8 key-value heads instead of 40?</summary>

Per token: 2 × 40 × 40 × 128 × 2 = 819,200 bytes. For 8 × 4096 = 32,768 tokens: 26.8 × 10<sup>9</sup> bytes, which is 25 GiB (26.8 GB). With 8 key-value heads the cache is one fifth: 5 GiB. The model's parameter count says nothing about this number.
</details>

<details><summary>4. Estimate the training memory of a 13 × 10<sup>9</sup>-parameter model with mixed-precision Adam, ignoring stored layer outputs. Does it fit on one 80 GB accelerator? Does serving it in FP16?</summary>

16 bytes per parameter: 13 × 10<sup>9</sup> × 16 = 208 GB, so training does not fit; it must be split across devices (the subject of the ZeRO paper) and the layer outputs still come on top. Serving needs 13 × 10<sup>9</sup> × 2 = 26 GB of weights, which fits, with room for a KV cache.
</details>

<details><summary>5. A chip's balance point is 200 FLOP per byte. For a 4096 × 4096 FP16 linear layer, is prefill of a 2048-token prompt memory- or compute-bound? And decode with 8 sequences?</summary>

Intensity is about the number of tokens sharing each weight read. Prefill shares it among 2048 tokens (1024 FLOP per byte once the token bytes are counted): compute-bound. Decode with 8 sequences gives about 8 FLOP per byte: memory-bound, using about 4 % of the arithmetic the chip could do.
</details>

<details><summary>Challenge (uses More detail): 6. An im2col matrix for a 3 × 3 convolution with stride 1 is built in memory. How much larger is it than the input, ignoring edges, and what does that do to intensity?</summary>

Each input value appears in R × S = 9 patches, so the matrix is about 9 times the input (exactly 9.0 in the 56 × 56 example, where padding keeps the size). Writing it and reading it back raises the bytes from 0.88 MB to about 8.1 MB, so intensity falls from 264 to about 29 FLOP per byte. Building patches while loading tiles avoids the extra traffic.
</details>

## Go deeper

**Count a real model.** From an open-weight model's configuration, compare 12 × layers × d<sub>model</sub>² with its stated size and compute its KV cache per token; embeddings, gated MLPs and grouped-query attention explain most gaps.

**Measure it.** Time `torch.matmul` on a 4096 × 4096 weight matrix for 1, 8, 64 and 512 tokens and compute achieved FLOP/s and bytes/s: the left half of a roofline.

**Read.** Section 2 of Pope et al. on prefill and decode costs, the first sections of FlashAttention, and the Sze et al. tutorial for convolution and dataflow.

**Next:** the roofline chapter turns intensity into a speed limit for a real chip.
