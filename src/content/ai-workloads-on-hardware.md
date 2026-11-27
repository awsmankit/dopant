---
title: "What neural networks ask of hardware: GEMM, convolution and attention"
summary: Count the FLOPs and the bytes of the operations inside a neural network, compute their arithmetic intensity, and see which operations a chip must feed with compute and which with memory bandwidth.
level: advanced
minutes: 55
prerequisites: [gpu-architecture, binary-arithmetic-number-formats]
reviewed: 2026-11-27
sources:
  - Scaling Laws for Neural Language Models (Kaplan et al., 2020; parameter and FLOP counts per token) | https://arxiv.org/abs/2001.08361
  - Efficiently Scaling Transformer Inference (Pope et al., 2022; prefill, decode, KV cache) | https://arxiv.org/abs/2211.05102
  - ZeRO. Memory Optimizations Toward Training Trillion Parameter Models (Rajbhandari et al., 2019; bytes per parameter in mixed-precision Adam) | https://arxiv.org/abs/1910.02054
  - GPU Performance Background User's Guide (NVIDIA; arithmetic intensity, linear layer, element-wise layers) | https://docs.nvidia.com/deeplearning/performance/dl-performance-gpu-background/index.html
  - FlashAttention (Dao et al., 2022; attention memory traffic) | https://arxiv.org/abs/2205.14135
  - LLaMA. Open and Efficient Foundation Language Models (Touvron et al., 2023; Table 2 model shapes) | https://arxiv.org/abs/2302.13971
  - Efficient Processing of Deep Neural Networks, a Tutorial and Survey (Sze et al., 2017; convolution as matrix multiplication) | https://arxiv.org/abs/1703.09039
  - GQA. Training Generalized Multi-Query Transformer Models (Ainslie et al., 2023; fewer key-value heads) | https://arxiv.org/abs/2305.13245
---

## Why this matters

An AI accelerator is designed around a short list of operations. Before you can decide how many multiply-accumulate units a chip needs, how big its on-chip memory should be, or how fast its memory must be, you need to know what the software will ask it to do, in numbers. Those numbers are FLOPs (how much arithmetic) and bytes (how much data must move). Their ratio, the arithmetic intensity, is the single most useful quantity in the rest of this part of the course.

A chip designer who reads a model the way you read a PyTorch graph sees `nn.Linear`, `softmax` and `LayerNorm`. A designer who reads it the way a hardware engineer does sees three kinds of load: dense matrix multiplication that can keep thousands of multipliers busy, data-hungry operations that spend their time waiting on memory, and a growing cache of past keys and values that competes with the weights for capacity. The same model can be one kind of load during training or prompt processing and another during token-by-token generation. This chapter gives you the counting method and the vocabulary. The next chapters turn it into a performance model, a datapath and a memory system.

## What you will be able to do

- Count the FLOPs and the minimum bytes of a matrix multiplication, a linear layer, a convolution and an attention block, and compute their arithmetic intensity.
- Explain why a linear layer's intensity is set by the number of tokens processed together, and why single-token generation is memory-bound.
- Compute parameter count, per-token FLOPs, training memory and KV-cache size for a transformer from its shape.
- Classify the operations in a model as compute-bound or memory-bound, and say which hardware feature each one needs.
- Read a per-operation profile table and spot the operations that matter.

## Core ideas

### The unit of work: the matrix multiply

A **GEMM** (general matrix multiply) computes C = A × B, where A is M × K, B is K × N and C is M × N. Each of the M × N outputs is a dot product of length K, so it needs K multiplications and K additions. Count those as K **multiply-accumulates (MACs)**, and count each MAC as two floating-point operations:

**FLOPs = 2 × M × N × K**

This convention matters because vendor spec sheets use it: a chip that does one fused multiply-add per cycle per lane is credited with two FLOPs per cycle per lane. Some papers count a MAC as one operation, so always check which convention a number uses. The factor of 2 is a counting convention; the M × N × K is the actual amount of work.

A GEMM is a three-nested loop with a lot of structure. Every element of A is used N times, every element of B is used M times, and every element of C accumulates K products. That reuse is what makes matrix multiplication the best case for hardware, and it is why nearly everything in a neural network is arranged so that it becomes one.

### Bytes moved and arithmetic intensity

The **minimum bytes** a GEMM must move is the data it has to read and write at least once: A, B and C. With b bytes per element:

**Bytes ≥ (M×K + K×N + M×N) × b**

This is a lower bound. It assumes that the chip keeps whatever it needs on chip until it is finished with it, so that no element is fetched twice. Real traffic is higher when the on-chip memory is too small, which is the subject of tiling in a later chapter.

**Arithmetic intensity** is FLOPs divided by bytes, in FLOP per byte. Sze et al. and NVIDIA's performance guide use the same definition: operation count divided by the bytes accessed in memory. (The roofline paper introduced in the next chapter calls it operational intensity and counts only the bytes that reach DRAM; the idea is the same.)

For a square GEMM with M = N = K = n in FP16 (b = 2 bytes), the arithmetic is 2n³ FLOPs, and the bytes are 3n² × 2 = 6n², so the intensity is n / 3 FLOP per byte. I computed the table below with a script.

| n | FLOPs | Minimum bytes | FLOP per byte |
|---|---|---|---|
| 64 | 5.2 × 10<sup>5</sup> | 2.5 × 10<sup>4</sup> | 21 |
| 256 | 3.4 × 10<sup>7</sup> | 3.9 × 10<sup>5</sup> | 85 |
| 1024 | 2.1 × 10<sup>9</sup> | 6.3 × 10<sup>6</sup> | 341 |
| 4096 | 1.4 × 10<sup>11</sup> | 1.0 × 10<sup>8</sup> | 1365 |

The FLOPs grow with n³ and the bytes with n², so large matrices have high intensity. That is the central fact of AI hardware: *big matrix multiplies do much arithmetic for each byte, small or skinny ones do not.*

### Linear layers: the token count sets the intensity

A linear layer applies a weight matrix of shape K × N to a batch of M input vectors. In a transformer, M is the number of tokens processed at the same time (all the tokens in a prompt, or one token per sequence in a batch during generation), K is the input width and N is the output width. The weights are the B matrix.

When M is much smaller than K and N, the weight matrix dominates the bytes: K × N × b against M × (K + N) × b for the activations. The intensity becomes

2MKN / (K × N × b) = 2M / b

which is M FLOP per byte for FP16. The script confirms it for a 4096 × 4096 weight matrix:

| Tokens M | FLOP per byte (FP16) |
|---|---|
| 1 | 1.0 |
| 8 | 8.0 |
| 64 | 62 |
| 256 | 228 |
| 2048 | 1024 |

NVIDIA's guide gives the same comparison for a different shape on a V100 GPU, with FP16 data (its documentation was last updated in 2023): a layer with 4096 outputs and 1024 inputs has an intensity of 315 FLOP per byte at batch size 512 and 1 at batch size 1. The formula above reproduces both: 2 × 512 × 1024 × 4096 = 4.29 × 10<sup>9</sup> FLOPs over 13.6 MB gives 315, and for one token it gives 8.39 × 10<sup>6</sup> FLOPs over 8.40 MB, which is 1.0.

So the same layer is nearly the best case for the hardware when many tokens arrive together and nearly the worst case when one does. A chip designer cannot fix this by adding multipliers. It is a property of the workload: each weight is used once per token, and a weight that is used once costs a full memory access.

```figure
id: linear-layer-intensity-vs-tokens
kind: plot
what: Plot of arithmetic intensity (FLOP per byte, log y axis from 1 to 2000) against the number of tokens M (log x axis, 1 to 2048) for a 4096 × 4096 FP16 linear layer. A straight diagonal line follows M at small M and bends over towards 2048 on the right. Markers at M = 1 (1.0), 8 (8.0), 64 (62), 256 (228) and 2048 (1024).
teaches: Intensity rises in proportion to the number of tokens that share one read of the weights, so batching and prompt length decide whether a linear layer is memory-bound or compute-bound.
```

### Convolution as a matrix multiply

A 2-D convolution with a batch of N<sub>b</sub> images, output size H<sub>o</sub> × W<sub>o</sub>, C<sub>in</sub> input channels, C<sub>out</sub> filters and an R × S kernel does

**FLOPs = 2 × N<sub>b</sub> × H<sub>o</sub> × W<sub>o</sub> × C<sub>out</sub> × C<sub>in</sub> × R × S**

This is a seven-deep loop nest (the direct form). You can rewrite it as a GEMM by unrolling every R × S × C<sub>in</sub> input patch into a row of a matrix. The method is usually called **im2col**, and Sze et al. describe it as mapping the convolution to a (relaxed) Toeplitz matrix. The GEMM has M = N<sub>b</sub> × H<sub>o</sub> × W<sub>o</sub> (one row per output position), K = C<sub>in</sub> × R × S and N = C<sub>out</sub>.

Take a 3 × 3 convolution with 64 input and 64 output channels on a 56 × 56 feature map, batch 1, FP16, stride 1, padding that keeps the size. The GEMM is M = 3136, K = 576, N = 64 and the FLOPs are 2 × 3136 × 64 × 576 = 2.31 × 10<sup>8</sup>, the same as the direct formula. If the im2col matrix is built in memory, it holds 3136 × 576 × 2 = 3.61 MB, nine times the 0.40 MB input, because each input value appears in nine patches. The intensity against the ideal traffic (input, weights and output once each, 0.88 MB) is 264 FLOP per byte. If the unrolled matrix is written and read back, the intensity falls to about 29. This is the cost the Sze survey points to when it says the matrix form has redundant data and "can lead to either inefficiency in storage, or a complex memory access pattern".

Hardware and libraries avoid the cost in two ways. Software can generate patches on the fly while loading tiles (often called implicit GEMM), and a dedicated accelerator can reuse the overlap of neighbouring windows directly, as the dataflow section of the systolic-array chapter shows. Convolutions have a built-in source of reuse that a linear layer lacks: each weight is applied at every spatial position, so intensity stays high even at batch 1.

### Attention

Self-attention for one head takes query, key and value matrices Q, K and V, each of shape N × d<sub>h</sub> for a sequence of N tokens, and computes **softmax(Q × K<sup>T</sup> / √d<sub>h</sub>) × V**. Three steps:

1. **Scores** S = Q K<sup>T</sup>: an N × N matrix, costing 2 × N × N × d<sub>h</sub> FLOPs.
2. **Softmax** over each row of S: element-wise work on N × N values.
3. **Output** O = P V, where P is the softmax result: another 2 × N × N × d<sub>h</sub> FLOPs.

Summed over all heads (h heads of size d<sub>h</sub> make d<sub>model</sub> = h × d<sub>h</sub>), the two matrix multiplies cost **4 × N² × d<sub>model</sub> FLOPs** per layer per sequence, without the causal mask. A causal model needs only about half of that. The cost grows with the square of the sequence length, and so does the score matrix: h × N × N elements per layer.

For d<sub>model</sub> = 4096, h = 32, N = 2048 and FP16, the score matrix for one layer is 32 × 2048 × 2048 × 2 = 268 MB. A straightforward implementation writes it to DRAM, reads it for the softmax, writes the probabilities and reads them back: about 1.07 GB of extra traffic per layer for a sequence whose Q, K and V together are only 50 MB. At N = 32768 the score matrix alone would be 68.7 GB per layer. FlashAttention (Dao et al., 2022) is the standard software fix: it processes blocks of K and V in on-chip SRAM and never writes the N × N matrix to DRAM, so the DRAM traffic stops growing with N² in the way the unfused version does. The paper proves that the standard algorithm needs Θ(N d + N²) DRAM accesses and FlashAttention needs Θ(N² d² M<sup>−1</sup>), where M is the SRAM size. The lesson for hardware is that the size of the on-chip memory sets how much DRAM traffic attention needs.

The attention matrix multiplies are small per head (d<sub>h</sub> is often 64 or 128), which is a poor shape for a large array. Real implementations batch across heads and sequences to compensate.

```figure
id: attention-dataflow
kind: diagram
what: Boxes and arrows for one attention head. Q (N × d_h) and K^T (d_h × N) feed a matmul box producing S (N × N), drawn as a large square. S feeds a softmax box producing P (N × N), which with V (N × d_h) feeds a second matmul box producing O (N × d_h). Label each box with its FLOPs (2·N²·d_h for the matmuls) and shade the N × N matrices to show that they dominate memory. A second panel draws the same computation as tiles streaming through on-chip SRAM so that the N × N square never leaves the chip.
teaches: Where the quadratic cost sits, and why fusing the three steps keeps the large matrix out of DRAM.
```

### Everything else: element-wise work, normalisation and embeddings

Not every operation reuses its data. **Element-wise** operations (activation functions, residual adds, scaling) read each element, do a few FLOPs, and write it back. For ReLU in FP16 that is about one operation for 4 bytes (2 read, 2 written), 0.25 FLOP per byte, and NVIDIA's guide gives the same figure; it also puts layer normalisation below 10 FLOP per byte. A residual add of two FP16 tensors is 1 FLOP for 6 bytes. These operations are **memory-bound**: their time is set by how fast the chip can stream the tensor, not by its multipliers. The cure is software, not silicon: **fusing** a chain of such operations into one kernel (or into the epilogue of the matrix multiplication that produced the data) reads and writes the tensor once instead of once per operation.

**Softmax** is also element-wise on the score matrix, with a reduction (a maximum and a sum) along each row. **Embedding lookups** are gathers: they read a few rows of a large table and do no arithmetic. They need capacity and random-access bandwidth, not multipliers, and they are a major cost in recommendation models.

### A whole transformer layer: parameters and FLOPs per token

A standard decoder layer has four attention weight matrices (Q, K, V and output, each d<sub>model</sub> × d<sub>model</sub>) and a feed-forward block with two matrices of size d<sub>model</sub> × d<sub>ff</sub>. With d<sub>ff</sub> = 4 d<sub>model</sub> (the ratio of the original Transformer's base model, 512 to 2048) the parameter count is

4 d² + 2 × 4 d² = **12 d² per layer**

which matches the formula N ≈ 12 n<sub>layer</sub> d<sub>model</sub>² in Kaplan et al. (2020) for non-embedding parameters. LLaMA's gated feed-forward block uses three matrices of width 2/3 × 4d instead, which gives the same 8 d², so the same formula applies. For the shape in Table 2 of the LLaMA paper for its smallest model (d<sub>model</sub> = 4096, 32 heads, 32 layers), 12 × 32 × 4096² = 6.44 × 10<sup>9</sup> parameters, close to the 6.7 B the paper reports; the difference is presumably the embedding tables and norm weights.

Each parameter takes part in one MAC per token in the forward pass, so the forward pass costs about **2N FLOPs per token**, with N the parameter count, plus an attention term that grows with context length. Kaplan et al. write it as C<sub>forward</sub> ≈ 2N + 2 n<sub>layer</sub> n<sub>ctx</sub> d<sub>attn</sub>, and Pope et al. use the 2N figure for inference. For N = 6.44 × 10<sup>9</sup> that is 12.9 GFLOP per token. The attention term equals the matrix-multiply term when the context length reaches about 6 d<sub>model</sub> (24,576 here, from 4 N d against 24 d² per token per layer without the causal discount), which is why context length is a minor FLOP cost for short prompts and a major one for very long ones.

### Training and inference

Training adds a backward pass. For Y = X W, the backward pass computes the gradient with respect to the input, dX = dY × W<sup>T</sup>, and with respect to the weights, dW = X<sup>T</sup> × dY. Each is a GEMM of the same size as the forward one, so the backward pass costs twice the forward pass and a training step costs about **6N FLOPs per token**, the same figure as in Kaplan et al.

Training also needs memory that inference does not. In the usual mixed-precision setup with Adam, ZeRO's paper counts, per parameter, 2 bytes for the FP16 weight, 2 for the FP16 gradient, and 4 + 4 + 4 for the FP32 master copy, the momentum and the variance: **16 bytes per parameter**. For 6.44 × 10<sup>9</sup> parameters that is 103 GB, before any activations, which must be stored for the backward pass or recomputed. Inference needs only the weights: 12.9 GB in FP16 for the same model. The precision chapter explains why training keeps an FP32 copy.

### Inference: prefill, decode and the KV cache

Generating text has two phases. **Prefill** processes the whole prompt in one pass: M is the prompt length, the matrices are large, and the work is compute-heavy. **Decode** generates one token per step, per sequence. Each step needs the weights of the entire model and the keys and values of every earlier token. Pope et al. describe the same split: prefill runs in parallel over the input tokens, decode must run sequentially.

To avoid recomputing keys and values for earlier tokens, the model stores them: the **KV cache**. Per token it holds one key and one value vector of size d<sub>model</sub> in every layer: 2 × n<sub>layer</sub> × d<sub>model</sub> × b bytes. For the 32-layer, d<sub>model</sub> = 4096 model in FP16, that is 2 × 32 × 4096 × 2 = 524,288 bytes, 0.5 MiB per token, so one sequence of 4096 tokens needs 2 GiB. For the 65 B model in the LLaMA table (80 layers, d<sub>model</sub> = 8192), it is 2.5 MiB per token and 10 GiB at 4096 tokens. The cache belongs to one sequence: batching more sequences multiplies it, while the weights are shared.

Models can shrink the cache by sharing key-value heads between several query heads. Ainslie et al. (2023) describe grouped-query attention, which uses fewer key-value heads than query heads. If a 65 B-shaped model kept 8 key-value heads for 64 query heads, the cache would be one eighth of the figure above, 0.31 MiB per token. This is a model design decision driven by memory.

The key consequence for hardware: during decode, a linear layer's intensity is the number of sequences in the batch, but attention over the KV cache has an intensity of about 1 FLOP per byte *no matter how many sequences you batch*, because each sequence reads its own cache. With grouped-query attention the intensity rises to the number of query heads that share a key-value head.

### What each operation wants from the hardware

| Operation | Intensity | Limiting resource | Hardware features it rewards |
|---|---|---|---|
| Large GEMM (prefill, training, big batch) | hundreds to thousands | Multiply-accumulate throughput | Dense matrix units, enough SRAM to tile, high clock or array size |
| Linear layer at 1 to 8 tokens | 1 to 8 | DRAM bandwidth for weights | High-bandwidth memory, low-precision weights, weight compression |
| Convolution | Often hundreds | Compute, or on-chip reuse | Local reuse of windows, large register or scratchpad storage |
| Attention scores and output (prefill) | Hundreds if fused | Compute, then SRAM capacity | On-chip memory big enough for tiles, fast softmax unit |
| Attention over KV cache (decode) | About 1 | DRAM bandwidth and capacity | Large, fast memory, cache compression |
| Element-wise, normalisation, softmax | Below 10 | DRAM bandwidth | Fusion support, vector units, an on-chip path from the matrix unit |
| Embedding lookup | None (gather) | Memory capacity and random-access rate | Large memory, many outstanding requests |

## Worked example: one layer, prefill and decode

Take the layer of the 32-layer model above (d<sub>model</sub> = 4096, 32 heads, d<sub>ff</sub> = 16384, FP16, ordinary multi-head attention), and count each operation's FLOPs and minimum bytes. Attention bytes assume the fused form: read Q, K and V, write the output, no score matrix. The script gave these results.

**Prefill, one sequence of 2048 tokens**

| Operation | GFLOP | MB | FLOP per byte |
|---|---|---|---|
| QKV projection (2048 × 12288 × 4096) | 206.2 | 167.8 | 1229 |
| Attention (QK<sup>T</sup> and PV) | 68.7 | 67.1 | 1024 |
| Output projection | 68.7 | 67.1 | 1024 |
| MLP up | 274.9 | 218.1 | 1260 |
| MLP down | 274.9 | 218.1 | 1260 |
| **Layer total** | **893.4** | **738.2** | **1210** |

Every operation has an intensity above 1000: prefill is compute-bound on any chip whose compute-to-bandwidth ratio is below that.

**Decode, one new token against 2048 cached tokens, batch 1**

| Operation | GFLOP | MB | FLOP per byte |
|---|---|---|---|
| QKV projection | 0.101 | 100.7 | 1.0 |
| Attention | 0.034 | 33.6 | 1.0 |
| Output projection | 0.034 | 33.6 | 1.0 |
| MLP up | 0.134 | 134.3 | 1.0 |
| MLP down | 0.134 | 134.3 | 1.0 |
| **Layer total** | **0.436** | **436.4** | **1.0** |

The same layer does 2000 times fewer FLOPs but moves 59% as many bytes (436 MB against 738 MB), because the weights (402 MB) must be read in full for a single token. Intensity falls from 1210 to 1.

**Decode with a batch of 64 sequences, 2048 tokens of cache each**

The weight matrices are read once for all sequences, so their intensity rises to about 62. The attention bytes grow in proportion to the batch, from 33.6 MB to 2149 MB, and its intensity stays at 1.0. The layer total is 27.9 GFLOP over 2560 MB, an intensity of 10.9, and attention is now 84% of the bytes. Batching helps the weights and does nothing for the cache.

Multiplying by 32 layers: prefill is 28.6 TFLOP for the prompt, and a batch-1 decode step is 14.0 GFLOP, matching the 2N ≈ 12.9 GFLOP per token plus the attention term.

```figure
id: layer-ops-table-visual
kind: table-visual
what: A horizontal stacked bar for each of three cases (prefill of 2048 tokens, decode at batch 1, decode at batch 64 with 2048 cached tokens). Each bar is split into the five operations (QKV projection, attention, output projection, MLP up, MLP down), once by FLOPs and once by bytes, using the numbers in the three tables. A column on the right gives the total FLOP per byte (1210, 1.0, 10.9).
teaches: The mix of FLOPs and bytes changes completely between prefill and decode, and attention takes over the byte count when the batch grows.
```

## How to read a model's profile table

A profiler table lists, for each operation or kernel, its name, the number of calls, the time and share of total time, and sometimes the FLOPs and bytes it performed. Read it in four steps.

1. **Sort by total time**, not by call count. A few operations usually cover most of the time.
2. **Compute achieved throughput**: FLOPs divided by time, and bytes divided by time. Compare each with the chip's peak compute and peak bandwidth (the next chapter turns this into a picture).
3. **Compute intensity**: FLOPs divided by bytes for the row. Below about 10 it is a memory-bound row; in the hundreds, compute-bound for most current chips.
4. **Look for the gap**: a row with high intensity but low achieved FLOP/s has a software or utilisation problem (small shapes, poor tiling). A row with low intensity near peak bandwidth is already as good as it gets, unless you change the algorithm (fuse, batch, quantise).

If you were to model the batch-64 decode case above on a chip with peak compute of 312 TFLOPS and 1555 GB/s (the A100 figures in the next chapter), attention would take about 84% of the time and the whole layer would achieve about 17 TFLOPS, 5% of peak. The profile table of a real run on that workload would show the same shape: the matmul kernels are not the problem, the attention kernel is. This is a model of a profile, not a measurement.

```figure
id: profile-table-reading
kind: table-visual
what: A mock profiler table with columns Operation, Calls, Time (%), GFLOP, MB moved, FLOP per byte, achieved TFLOPS, using the batch-64 decode numbers from the worked example. The attention row is highlighted with arrows pointing from its 84% time share to its FLOP per byte of 1.0, with a note on how each column is derived from the others.
teaches: How to turn a time, FLOP and byte column into intensity and achieved throughput, and how to find the row that deserves attention.
```

## Common mistakes

- **Counting a MAC as one FLOP when comparing with a spec sheet.** Vendor peak numbers count a multiply and an add separately. Check the convention in every paper you read.
- **Treating parameters as the cost of a forward pass.** The 2N rule says each parameter costs one MAC per token. It does not mean that FLOPs and bytes are proportional: bytes depend on how many tokens share each weight read.
- **Assuming batching fixes decode.** It fixes the weight reads, not the KV-cache reads, which grow with batch size.
- **Ignoring activation memory in training.** The 16 bytes per parameter covers weights, gradients and optimiser state only.
- **Forgetting that bytes depend on precision and on fusion.** Halving b doubles intensity for the same FLOPs; an unfused chain of element-wise operations moves the tensor several times.
- **Using the minimum-bytes intensity as if it were measured.** It is an upper bound on intensity: it assumes ideal on-chip reuse.
- **Believing attention is always negligible.** It is small at short context and equals the other matrix multiplies at roughly six times d<sub>model</sub> tokens in the example above.

## Check yourself

<details><summary>1. A linear layer maps 8192 inputs to 28672 outputs and is applied to 16 tokens in FP16. What are its FLOPs, minimum bytes and arithmetic intensity?</summary>

FLOPs = 2 × 16 × 28672 × 8192 = 7.52 × 10<sup>9</sup>. Bytes = (16 × 8192 + 8192 × 28672 + 16 × 28672) × 2 = (131,072 + 234,881,024 + 458,752) × 2 = 471.0 MB. Intensity = 7.52 × 10<sup>9</sup> / 4.71 × 10<sup>8</sup> = 15.96, about 16 FLOP per byte, which is the token count, as the 2M/b rule predicts. The weights are 99.8% of the bytes.
</details>

<details><summary>2. Why does doubling the batch of sequences leave the intensity of decode attention unchanged, but raise the intensity of the output projection?</summary>

The output projection multiplies the batch of token vectors by one shared weight matrix. Doubling the batch doubles the FLOPs but not the weight bytes, so intensity almost doubles. Attention reads each sequence's own keys and values. Doubling the batch doubles both the FLOPs (4 × ctx × d per sequence) and the bytes (2 × ctx × d × b per sequence), so FLOP per byte stays at 2/b, which is 1 for FP16.
</details>

<details><summary>3. A model has 40 layers, d<sub>model</sub> = 5120 and full multi-head attention, in FP16. How big is the KV cache for 8 sequences of 4096 tokens? How many GiB if the model instead used 8 key-value heads for 40 query heads?</summary>

Per token: 2 × 40 × 5120 × 2 bytes = 819,200 bytes. For 8 × 4096 = 32,768 tokens, that is 26.8 × 10<sup>9</sup> bytes, which is 25 GiB. With 8 key-value heads for 40 query heads the cache is one fifth of that, 5 GiB. The parameter count of the model, which a weight-only estimate would use, tells you nothing about this number.
</details>

<details><summary>4. Estimate the training memory of a 13 × 10<sup>9</sup>-parameter model with mixed-precision Adam, ignoring activations. Does it fit on a single 80 GB accelerator?</summary>

16 bytes per parameter gives 13 × 10<sup>9</sup> × 16 = 208 GB. It does not fit on a single 80 GB device. Sharding the optimiser state, gradients and weights across devices (the subject of the ZeRO paper) or reducing the precision of the state is required, and activations still have to be added.
</details>

<details><summary>5. An im2col matrix for a 3 × 3 convolution with stride 1 is built in memory. By what factor is it larger than the input feature map, ignoring edges? What does that do to intensity?</summary>

Each input value appears in R × S = 9 patches, so the matrix is about 9 times larger than the input (9.0 in the 56 × 56 example, where padding keeps the size). If it is written to memory and read back, the bytes rise from 0.88 MB to about 8.1 MB, and intensity falls by roughly a factor of 9, from 264 to 29 FLOP per byte in the example. Generating patches while loading tiles avoids the extra traffic.
</details>

## Go deeper

**Do the counting yourself.** Take a model you know, such as a 1.3 B or 7 B open-weight language model. Read its configuration (layers, hidden size, heads, key-value heads, feed-forward width), compute 12 × n<sub>layer</sub> × d<sub>model</sub>² and compare with its stated size, then compute its KV cache per token. If the numbers disagree, work out why: embeddings, gated feed-forward layers and grouped-query attention are the usual causes.

**Measure it.** Time `torch.matmul` on a 4096 × 4096 weight matrix for 1, 8, 64 and 512 tokens on any GPU you have access to, and compute achieved FLOP/s and bytes/s for each. The plot you get is the left half of a roofline, which the next chapter builds.

**Read.** Section 2 of Pope et al. (*Efficiently Scaling Transformer Inference*) works through the memory and compute costs of prefill and decode for large models. The first sections of the FlashAttention paper explain attention in terms of memory traffic. For convolution and dataflow, the tutorial by Sze, Chen, Yang and Emer (*Efficient Processing of Deep Neural Networks*) is the standard reference.

**Where this goes next.** The roofline chapter turns intensity into a performance bound for a real chip. The systolic-array chapter shows the hardware built for the GEMM, the numerics chapter covers what happens when b gets smaller, and the memory chapter works out what the decode case demands of DRAM.
