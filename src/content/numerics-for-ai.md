---
title: "Number formats and quantization: FP16, BF16, FP8, INT8"
summary: The bit layouts, ranges and precisions of the formats AI hardware uses, how scaling and accumulation keep narrow formats accurate, how quantization works, and how format choice sets multiplier cost and the peak numbers on a spec sheet.
level: advanced
minutes: 25
format: lessons
prerequisites: [binary-arithmetic-number-formats, ai-workloads-on-hardware]
needs:
  - the sign, exponent and fraction bits of FP32, FP16 and BF16, and the bias | binary-arithmetic-number-formats
  - round to nearest, ties to even, and why float gaps grow with the number | binary-arithmetic-number-formats
  - a multiplier's size grows with the square of its width | binary-arithmetic-number-formats
  - int8 weights stored as whole numbers times a shared scale | ai-on-small-devices
  - a matrix multiply is many multiply-accumulate (MAC) steps | ai-workloads-on-hardware
reviewed: 2026-11-30
sources:
  - FP8 Formats for Deep Learning (Micikevicius et al., 2022) | https://arxiv.org/abs/2209.05433
  - OCP Microscaling Formats (MX) Specification, Version 1.0 (Open Compute Project, September 2023) | https://www.opencompute.org/documents/ocp-microscaling-formats-mx-v1-0-spec-final-pdf
  - Microscaling Data Formats for Deep Learning (Rouhani et al., 2023) | https://arxiv.org/abs/2310.10537
  - Mixed Precision Training (Micikevicius et al., ICLR 2018) | https://arxiv.org/abs/1710.03740
  - A Study of BFLOAT16 for Deep Learning Training (Kalamkar et al., 2019) | https://arxiv.org/abs/1905.12322
  - Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference (Jacob et al., CVPR 2018) | https://arxiv.org/abs/1712.05877
  - A Survey of Quantization Methods for Efficient Neural Network Inference (Gholami et al., 2021) | https://arxiv.org/abs/2103.13630
  - LLM.int8(). 8-bit Matrix Multiplication for Transformers at Scale (Dettmers et al., 2022) | https://arxiv.org/abs/2208.07339
  - NVIDIA A100 Tensor Core GPU Architecture whitepaper (2020) | https://images.nvidia.com/aem-dam/en-zz/Solutions/data-center/nvidia-ampere-architecture-whitepaper.pdf
  - NVIDIA H100 Tensor Core GPU datasheet (July 2023; copy hosted by a reseller) | https://openzeka.com/wp-content/uploads/2023/12/h100-datasheet-1.pdf
  - In-Datacenter Performance Analysis of a Tensor Processing Unit (Jouppi et al., ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Learning both Weights and Connections for Efficient Neural Networks (Han et al., 2015; 45 nm energy table) | https://arxiv.org/abs/1506.02626
---

## Why this matters

Every AI chip picks its number formats. Fewer bits per number mean smaller multipliers and fewer bytes to move, so more work from the same silicon. Too few, and numbers overflow, vanish or blur. This chapter shows where that line is, and the tricks that move it.

## What you will be able to do

- Decode an FP8 byte, and say what range and precision each format gives.
- Keep sums accurate, and quantize numbers to 8 bits with a scale and zero point.
- Say what a narrower format saves on a chip.

## Exponent bits buy range, mantissa bits buy precision

A float spends some bits on the **exponent**, which sets its **range** (how large and how small), and the rest on the **mantissa**, which sets its **precision** (how fine the steps). FP16 and BF16 both have 16 bits; BF16 moves three of them to the exponent.

```figure
id: format-bit-layouts
kind: interactive
what: Clickable bit boxes drawn to one bit scale for FP32 (1+8+23), TF32 (1+8+10 inside a 32-bit container), FP16 (1+5+10), BF16 (1+8+7), FP8 E5M2 (1+5+2), FP8 E4M3 (1+4+3), FP6 E3M2 and E2M3, FP4 E2M1 (1+2+1) and INT8, coloured sign, exponent and mantissa. Each row shows its value now, its largest value and the gap after 1.0; clicking a bit flips it and a panel decodes the row. Buttons set every row to 1.0, 1 plus one step, the largest value or the smallest value above 0, and a box rounds a typed number into every format.
teaches: How each format spends its bits on range (exponent) versus precision (mantissa), and how BF16 and FP16 differ although both are 16 bits.
```

<details class="more"><summary>More detail: all formats in one table</summary>

The value of a normal number is (−1)<sup>S</sup> × 2<sup>E − bias</sup> × (1 + M / 2<sup>m</sup>), for an exponent field E of e bits and a mantissa field M of m bits; when E = 0 it is a subnormal, (−1)<sup>S</sup> × 2<sup>1 − bias</sup> × (M / 2<sup>m</sup>). The bias is 2<sup>e−1</sup> − 1 for every format here. Near 1.0 neighbours are 2<sup>−m</sup> apart, so a correctly rounded number is within a relative 2<sup>−(m+1)</sup> of the truth. All values below were computed by enumerating every code (the model is tested against IEEE 754, the FP8 paper and the OCP specification).

| Format | Bits (S, E, M) | Bias | Max | Min normal | Min subnormal | Gap after 1.0 |
|---|---|---|---|---|---|---|
| FP32 | 32 (1, 8, 23) | 127 | 3.40 × 10<sup>38</sup> | 1.18 × 10<sup>−38</sup> | 1.4 × 10<sup>−45</sup> | 1.19 × 10<sup>−7</sup> |
| TF32 | 19 used (1, 8, 10) | 127 | 3.40 × 10<sup>38</sup> | 1.18 × 10<sup>−38</sup> | not applicable | 9.77 × 10<sup>−4</sup> |
| FP16 | 16 (1, 5, 10) | 15 | 65,504 | 6.10 × 10<sup>−5</sup> | 5.96 × 10<sup>−8</sup> | 9.77 × 10<sup>−4</sup> |
| BF16 | 16 (1, 8, 7) | 127 | 3.39 × 10<sup>38</sup> | 1.18 × 10<sup>−38</sup> | 9.18 × 10<sup>−41</sup> | 7.81 × 10<sup>−3</sup> |
| FP8 E5M2 | 8 (1, 5, 2) | 15 | 57,344 | 6.10 × 10<sup>−5</sup> | 1.53 × 10<sup>−5</sup> | 0.25 |
| FP8 E4M3 | 8 (1, 4, 3) | 7 | 448 | 0.0156 | 0.00195 | 0.125 |
| FP6 E3M2 | 6 (1, 3, 2) | 3 | 28 | 0.25 | 0.0625 | 0.25 |
| FP6 E2M3 | 6 (1, 2, 3) | 1 | 7.5 | 1.0 | 0.125 | 0.125 |
| FP4 E2M1 | 4 (1, 2, 1) | 1 | 6 | 1.0 | 0.5 | 0.5 |
| INT8 | 8, two's complement | none | 127 (min −128) | not applicable | not applicable | 1 (at every size) |

- **BF16** (bfloat16) has FP32's 8-bit exponent and only 7 mantissa bits; the A100 whitepaper describes it as "8-bit exponent, 7-bit mantissa, and 1 sign-bit". Its range matches FP32's, its steps are 8 times coarser than FP16's, and Kalamkar et al. cite the wider range as the reason to train in it.
- **TF32** is not a storage format. Per the A100 whitepaper, Tensor Cores (the GPU's matrix units) read FP32 data, multiply it with 1 sign, 8 exponent and 10 mantissa bits, and produce FP32 results: FP32's range with FP16's precision.
- **FP6 and FP4** are defined in the OCP microscaling specification and have no infinities or NaNs. FP4 has just fifteen distinct values: 0, ±0.5, ±1, ±1.5, ±2, ±3, ±4, ±6.
- **INT8** steps are always 1, so its relative error is 0.4 % near 127 and 50 % near 1. It needs a scale factor to fit the data (the quantization lesson below).

</details>

## FP8 splits one byte two ways

**FP8** fits a float in one byte, split two ways. **E4M3** (4 exponent, 3 mantissa bits) has finer steps up to 448; **E5M2** has coarser steps up to 57,344. E4M3 drops infinity and keeps one NaN (not-a-number) code, so its top exponent still holds numbers.

```figure
id: fp8-code-chart
kind: interactive
what: Two 8 by 16 grids of the positive FP8 codes 0x00 to 0x7F, one read as E4M3 and one as E5M2, each cell coloured by kind (zero, subnormal, normal shaded from light to dark orange as the exponent grows, infinity, NaN), with the largest value outlined (0x7E = 448 and 0x7B = 57,344) and a count of how each format spends its 256 codes. Clicking a cell, using the arrow keys or a jump button selects that byte in both grids, and two panels decode it field by field in each format.
teaches: The same byte means different numbers in E4M3 and E5M2; E5M2 keeps IEEE-style infinities and NaNs while E4M3 spends only two codes on NaN and gains the values 256 to 448.
```

<details class="more"><summary>More detail: the FP8 table, scaling and overflow</summary>

The FP8 paper (Micikevicius et al., 2022, Table 1) defines both encodings:

| | E4M3 | E5M2 |
|---|---|---|
| Exponent bias | 7 | 15 |
| Infinities | none | S.11111.00 |
| NaN | S.1111.111 | S.11111.{01, 10, 11} |
| Max normal | S.1111.110 = 1.75 × 2<sup>8</sup> = 448 | S.11110.11 = 1.75 × 2<sup>15</sup> = 57,344 |
| Min normal | 2<sup>−6</sup> | 2<sup>−14</sup> |
| Min subnormal | 2<sup>−9</sup> | 2<sup>−16</sup> |

**E5M2** follows IEEE conventions: it is FP16 with fewer mantissa bits. **E4M3** keeps only one NaN pattern instead of reserving its top exponent, which, the paper says, extends its range "from 17 to 18 binades" (a binade is one factor of two) and adds seven magnitudes: 256, 288, 320, 352, 384, 416 and 448. An IEEE-style E4M3 would stop at 240. Of the 256 codes, E4M3 has 238 normal numbers, 14 subnormals, 2 zeros and 2 NaNs; E5M2 has 240 normal, 6 subnormal, 2 zeros, 2 infinities and 6 NaNs.

**Which tensors use which.** The paper uses E4M3 for weights and activations and E5M2 for gradients, which need more range.

**Scaling and overflow.** FP8's range is too narrow to cover every tensor with one fixed scale, so each tensor is multiplied by its own scale factor before conversion, chosen so its largest magnitude lands near the format's maximum. Values that still overflow are **saturated** to the largest value. A matrix product is unscaled once per dot product, which is cheap next to its many multiply-accumulates. When converting to E4M3, infinities and NaNs both become NaN, since E4M3 has no infinity. Skipping weight updates on overflow, as FP16 training does, works poorly for FP8 because overflows are much more frequent.

**Decode one by hand.** E4M3 0 1111 110: E = 15, M = 6, so 2<sup>15 − 7</sup> × (1 + 6/8) = 256 × 1.75 = 448.

</details>

## Every number snaps to its nearest neighbour

Converting to a narrower format rounds each number to the nearest value that exists. Floats keep about the same relative error across their range; integers are exact near their maximum but crude near zero. Numbers too small round to 0.

```figure
id: representable-values-number-line
kind: interactive
what: Three stacked number lines on a log axis from 0.01 to 500 with every positive value of FP4 E2M1 (0.5 to 6), FP8 E4M3 (126 values up to 448) and INT8 with scale 1 (1 to 127) drawn as ticks and each maximum dashed. An orange probe dragged along the axis is rounded by each format, with the value it becomes and its error shown on each line.
teaches: Floating-point values are spaced geometrically, giving constant relative precision, while integers are spaced evenly, and each format covers a different span.
```

<details class="more"><summary>More detail: rounding, FP16 against BF16, loss scaling</summary>

**Rounding.** The default is **round to nearest, ties to even**. **Stochastic rounding** rounds up with a probability equal to how close the value is to the upper neighbour, so the errors average out to zero; it needs a random-number source in the datapath, and the TPU paper notes that the first TPU does not support it. The FP8 paper leaves the rounding mode to the implementation.

**FP16 against BF16** (computed with the chapter's tested model). An activation of 70,000 overflows FP16 (largest 65,504) to infinity; BF16 stores it as 70,144, because its neighbours in [65,536, 131,072) are 512 apart (0.2 % error). A gradient of 10<sup>−9</sup> is below half FP16's smallest subnormal (2.98 × 10<sup>−8</sup>) and becomes 0; BF16 stores 9.97 × 10<sup>−10</sup> (0.3 % off). But 257 needs precision: BF16 rounds it to 256 (gap 2 there), FP16 keeps it exactly (gap 0.25). In FP8 E4M3 the gap between 256 and 448 is 32, so 300 becomes 288 (4 % off) and 500 saturates to 448.

**Loss scaling.** FP16 training loses small gradients. The mixed-precision paper found about 5 % of one network's weight-gradient values below 2<sup>−24</sup>, where FP16 turns them to zero, and that values in [2<sup>−27</sup>, 2<sup>−24</sup>) mattered for accuracy. Multiplying the loss by a constant scales every gradient by the same factor (the chain rule); the gradients are divided by it afterwards. A gradient of 3 × 10<sup>−9</sup> is 0 in FP16; scaled by 1024 it is 3.07 × 10<sup>−6</sup>, which FP16 stores as 52 subnormal steps, 3.10 × 10<sup>−6</sup>, and which unscales to 3.03 × 10<sup>−9</sup>, 0.9 % off. The scale is capped by overflow: with 1024, gradients above 65,504 / 1024 = 63.97 overflow. The paper reports scale factors from 8 to 32K working. BF16 training usually does without, because its range equals FP32's.

</details>

## Keep the running sum wide

A matrix multiply adds thousands of products into one **accumulator**, a running sum. In FP16 the sum stops growing once half its step exceeds what is added, so matrix units multiply narrow numbers but accumulate in FP32, or in 32-bit integers for INT8.

```figure
id: narrow-sum-stall
kind: interactive
what: A plot of the running sum against the number of additions (0 to 10,000) when 0.1 is added 10,000 times, with the exact line dashed and four computed curves, FP16 numbers with an FP16 sum (flat at 256 after 2,208 additions), BF16 with a BF16 sum (flat at 32 after 277), FP16 numbers with an FP32 sum (999.76) and FP32 throughout (999.90). An orange cursor is dragged along the additions axis; a magnifier below shows the neighbouring values of the chosen sum, the sum plus 0.1, and where that rounds to.
teaches: A narrow accumulator stops adding small values once its gap exceeds twice the value added, which is why matrix units keep the sum in a wider format than the inputs.
```

<details class="more"><summary>More detail: the script, and integer accumulators</summary>

```python
import struct

def fp16(x):   # round to the nearest FP16 value
    return struct.unpack('e', struct.pack('e', x))[0]

def bf16(x):   # keep the top 16 bits of FP32, round to nearest even
    b = struct.unpack('>I', struct.pack('>f', x))[0]
    b = (b + 0x7FFF + ((b >> 16) & 1)) & 0xFFFF0000
    return struct.unpack('>f', struct.pack('>I', b))[0]

def fp32(x):
    return struct.unpack('f', struct.pack('f', x))[0]

for name, num, acc in (("FP16", fp16, fp16), ("BF16", bf16, bf16),
                       ("FP16 in, FP32 sum", fp16, fp32), ("FP32", fp32, fp32)):
    s = 0.0
    for _ in range(10000):
        s = acc(s + num(0.1))   # the number and the running sum are both rounded
    print(name, round(s, 4))
```

It prints 256.0, 32.0, 999.7559 and 999.9029. In FP16 the gap in [256, 512) is 2<sup>8−10</sup> = 0.25; adding 0.1 is less than half of that, so 256 + 0.1 rounds back to 256. BF16's gap in [32, 64) is 2<sup>5−7</sup> = 0.25 and the sum sticks at 32. The FP32 sum of FP16 inputs is short of 1000 only because 0.1 in FP16 is 0.0999756. Stochastic rounding is another cure: each sum is noisy but no longer stuck.

This is why the mixed-precision recipe does FP16 arithmetic "that accumulates into single-precision outputs", and why the FP8 paper expects FP8 matrix operations to produce higher-precision outputs.

**Integers.** The product of two INT8 values is at most 128 × 128 = 16,384 = 2<sup>14</sup> in size. A signed 16-bit accumulator (up to 32,767) can overflow after two such products; a signed 32-bit one is safe for ⌊(2<sup>31</sup> − 1) / 16,384⌋ = 131,071 worst-case terms. The first TPU's matrix unit does 8-bit multiplies and collects the products in 32-bit accumulators.

</details>

## Integers need a scale and a zero point

**Quantization** stores each real number r as an 8-bit code q, with r = S × (q − Z). **Asymmetric**: the 256 codes span the smallest to the largest number, so the **scale** S = (largest − smallest) ÷ 255, and the **zero point** Z is the code for 0. **Symmetric**: Z = 0 and codes −127 to 127.

```figure
id: int8-scale-zero-point
kind: interactive
what: Six draggable numbers (starting at −0.62, 0, 0.31, 1.24, 2.05 and 0.77) on a line from −2.6 to 2.6, with dashed drop lines to two combs of 8-bit codes on the same scale, asymmetric (codes 0 to 255 from the smallest to the largest number, the zero point marked at real 0, Z = 59 at the start) and symmetric (codes −127 to 127 centred on 0, with the never-used part of the range shaded red). A zoomed strip around the picked number shows every nearby code of both schemes, the code each scheme picks and the error. Read-outs give both scales, the zero point and each scheme's largest error against S/2.
teaches: Asymmetric quantization uses all 256 codes on the data's own range with an exact zero, while symmetric quantization wastes codes on lopsided data and has wider steps; either way the error is at most half a step.
```

<details class="more"><summary>More detail: worked example, granularity, PTQ and QAT</summary>

This follows Jacob et al., who write r = S × (q − Z) with unsigned 8-bit codes. Exact zero matters because padding and ReLU outputs are zeros. If the data is all positive or all negative, the range is widened to include 0.

**By hand**, for −0.62, 0, 0.31, 1.24, 2.05 and 0.77: S = (2.05 + 0.62) / 255 = 0.010471, and Z = round(0.62 / 0.010471) = round(59.2) = 59. The value 1.24 becomes round(1.24 / 0.010471) + 59 = 118 + 59 = 177, which comes back as 0.010471 × 118 = 1.2355, an error of −0.0045. The largest error is 0.0048, within S / 2 = 0.0052. Symmetric: S = 2.05 / 127 = 0.016142, 1.24 becomes 77, and the largest error is 0.0066 (S / 2 = 0.0081). Its step is 54 % larger for the same 8 bits, because the codes below −0.62 are never used.

```python
x = [-0.62, 0.0, 0.31, 1.24, 2.05, 0.77]

# asymmetric, unsigned 8-bit codes 0..255: r = S * (q - Z)
S = (max(x) - min(x)) / 255
Z = round(-min(x) / S)
q = [min(255, max(0, round(v / S) + Z)) for v in x]
err = max(abs(S * (qi - Z) - v) for qi, v in zip(q, x))
print("asym S=%.6f Z=%d q=%s max error %.4f" % (S, Z, q, err))

# symmetric, signed 8-bit codes -127..127, Z = 0
S2 = max(abs(v) for v in x) / 127
q2 = [min(127, max(-127, round(v / S2))) for v in x]
err2 = max(abs(S2 * qi - v) for qi, v in zip(q2, x))
print("sym  S=%.6f q=%s max error %.4f" % (S2, q2, err2))
```

Symmetric quantization leaves −128 unused so that the codes are balanced around 0. Gholami et al. note it is widely used in practice; asymmetric fits skewed data such as post-ReLU activations better, at the cost of extra terms in the integer matrix multiply.

**Granularity.** A scale can belong to a whole tensor (per-tensor), to each output channel of a weight matrix (per-channel), or to each small block of values (per-block). Finer scales follow the data better and cost more storage and bookkeeping.

**When.** **Post-training quantization (PTQ)** converts a trained model, often with a small calibration set to pick the scales. **Quantization-aware training (QAT)** simulates the rounding during training so the model learns to tolerate it. Jacob et al.'s integer-only scheme uses 8-bit operands and 32-bit accumulators.

</details>

## One outlier spoils a shared scale

Large language models carry a few huge values, called **outliers**. A scale must fit the largest value it covers, so one outlier coarsens every step. Smaller blocks contain the damage: the **microscaling (MX)** formats give every 32 numbers their own power-of-two scale.

```figure
id: outlier-block-scaling
kind: interactive
what: A block of 32 values drawn as stems, 31 small ones between −0.6 and 0.6 and one outlier whose size (0.6 to 100, starting at 40) is dragged on a log ruler. Three rows below show what comes back for the small values, true values as hollow circles and results as coloured stems, for INT8 with one scale for all 32, INT8 with one scale per 8 (the outlier's block shaded), and an MXFP4 block with a shared power-of-two scale, each with its rms error as a share of the small values' size. At an outlier of 40 the errors are 0.088, 0.040 and 0.379.
teaches: One large value sets the scale for its whole block, so smaller blocks, or keeping outliers apart, are what make 8-bit and 4-bit formats work on real models.
```

<details class="more"><summary>More detail: outliers in LLMs, and MX formats</summary>

**Outliers.** Dettmers et al. (2022) report feature values up to 20 times larger than the rest. They appear in about 25 % of transformer layers at first and, from about 6.7 billion parameters, in all layers and 75 % of sequence dimensions, concentrated in only six feature dimensions. Zeroing those dimensions degraded perplexity by 600 % to 1000 %, so they cannot just be clipped. Their LLM.int8() keeps the outlier dimensions in 16-bit and quantizes the rest to INT8.

**MX formats** (OCP specification v1.0, September 2023). A block of k = 32 elements shares one 8-bit scale X in a format called E8M0 (an exponent only, so X is a power of two); the elements are stored in a narrow type. The formats are MXFP8 (E5M2 or E4M3), MXFP6 (E3M2 or E2M3), MXFP4 (E2M1) and MXINT8. A block costs d × 32 + 8 bits, so d + 8/32 bits per element: 4.25 for MXFP4, 8.25 for MXFP8. The example conversion sets the shared exponent to ⌊log<sub>2</sub> max|v|⌋ minus the exponent of the element format's largest normal (2 for E2M1), then divides and rounds each element. In a dot product of two blocks the two scales factor out, so the sum runs on narrow elements and the scales are applied once per block.

**The drawing's numbers.** With an outlier of 40, the small values (rms 0.379) come back with an rms error of 0.088 under one INT8 scale (23 % of their size), 0.040 with a scale per 8, and 0.379 for MXFP4: the shared scale is X = 2<sup>⌊log<sub>2</sub> 40⌋ − 2</sup> = 8, every small value rounds to zero, and the outlier itself becomes 32. With the outlier replaced by 0.6, X = 0.125 and MXFP4's error drops to 0.047. It is one made-up block, not a benchmark.

**Published results.** In Rouhani et al.'s direct-cast inference tests, MXINT8 stayed close to the FP32 baseline, 6-bit formats were close after fine-tuning, and MXFP4 lost noticeably more on several models. They also trained large transformers with 6-bit MX weights, activations and gradients to FP32-matching accuracy.

</details>

## Fewer bits: smaller multipliers, fewer bytes

A multiplier grows with the square of its significand width (the mantissa bits plus the hidden 1), and fewer bits also mean fewer bytes to move. So a matrix unit's peak usually doubles as the format halves: the A100 does {{num:a100.fp16Tensor}} in FP16 and 624 TOPS in INT8.

```figure
id: mac-unit-by-format
kind: interactive
what: Three multiply-accumulate units drawn to relative scale, FP16 inputs (11 × 11 multiplier, area 121, exponent adder, alignment shifter, FP32 accumulator), INT8 inputs (8 × 8 multiplier, area 64, 32-bit integer accumulator) and MXFP4 elements (2 × 2 multiplier, area 4, wide accumulator and one E8M0 scale add per 32 elements). Below, an orange handle dragged along a log ruler of significand widths (2 to 24 bits, with FP4, E5M2, E4M3 and INT4, BF16 and INT8, FP16 and FP32 marked) resizes a multiplier square against the dashed 24 × 24 FP32 one, with read-outs of w² and how many times smaller than FP32 it is.
teaches: That the multiplier shrinks quickly with significand width, that the accumulator stays wide in every case, and where block scaling adds a small amount of logic.
```

<details class="more"><summary>More detail: area, energy, memory and spec sheets</summary>

**Area.** With significand widths of 24 (FP32), 11 (FP16), 8 (BF16 and INT8), 4 (E4M3 and INT4), 3 (E5M2) and 2 (FP4), the squares are 576, 121, 64, 16, 9 and 4. This first-order rule ignores Booth encoding, exponent logic, alignment and rounding, so real savings are smaller.

**Energy.** The TPU paper, citing Dally, says that 8-bit integer multiplies can be 6× less energy and 6× less area than IEEE 754 16-bit float multiplies, and integer addition has a 13× energy and 38× area advantage. In the 45 nm table Han et al. reproduce from Horowitz, a 32-bit integer multiply costs 3.1 pJ and a 32-bit float multiply 3.7 pJ. Such numbers belong to one process and one era.

**Memory.** Bytes scale with bits. The 6.44 × 10<sup>9</sup>-parameter model of the roofline chapter has 25.8 GB of weights in FP32, 12.9 GB in FP16 or BF16, 6.44 GB in FP8 or INT8, 3.22 GB at 4 bits and 3.42 GB in MXFP4 (4.25 bits per element). For memory-bound decode, fewer bytes per token is a direct speed-up.

**Reading a precision table.** The A100 whitepaper (2020, Table 1, 40 GB part, boost clock) lists FP32 {{num:a100.fp32}}, FP16 78 and BF16 39 TFLOPS (trillion floating-point operations per second) on the ordinary cores, and on the Tensor Cores TF32 156, FP16 312, BF16 312, INT8 624 TOPS and INT4 1,248 TOPS, each next to a figure twice as large marked "Effective TFLOPS / TOPS using the new Sparsity feature". The H100 SXM datasheet (2023) lists TF32 989, BF16 and FP16 1,979, FP8 and INT8 3,958, with the footnote "With sparsity"; the dense FP16 rate is {{num:h100.fp16TensorDense}}. Ask four questions:

1. **Which unit and which formats?** A100 FP16 is 78 TFLOPS on ordinary cores and 312 on Tensor Cores. A later table in the same whitepaper lists the FP16 Tensor Core rate separately with FP16 and with FP32 accumulation (312 for both on the A100), so check the accumulator too.
2. **Dense or sparse?** Sparse figures assume weights pruned to the hardware's pattern (two zeros in every four); halve them for dense work.
3. **At which clock?** Peak rates are at the boost clock; sustained clocks under power limits can be lower.
4. **What counts as one operation?** A multiply-accumulate counts as two. FP8 is quoted in TFLOPS and INT8 in TOPS, with the same value on the H100.

</details>

## Common mistakes

- **Comparing formats by bit count.** FP16 and BF16 are both 16 bits, with very different ranges.
- **Summing in the input format.** An FP16 sum of 0.1s stops at 256.
- **One scale for numbers with an outlier.** The rest share a few codes, or all round to zero.
- **Quoting a peak without its format.** The biggest number is usually the narrowest format.
- **Assuming fewer bits is always faster.** Only if the chip has a unit for that format, or memory is the bottleneck, and accuracy survives.

## Check yourself

<details><summary>1. In FP8, what do the bytes 0x7E and 0x7F mean as E4M3, and why can E4M3 reach 448 when an IEEE-style format with the same split would stop at 240?</summary>

0x7E (0 1111 110) is 2<sup>15 − 7</sup> × 1.75 = 448, the largest E4M3 value; 0x7F (0 1111 111) is NaN, E4M3's only special code. An IEEE-style format reserves the whole top exponent for infinity and NaN, so its largest number would sit one exponent lower (1.875 × 2<sup>7</sup> = 240). E4M3 drops infinity and keeps one NaN code, so the top exponent holds the numbers 256 to 448.
</details>

<details><summary>2. A colleague sums 10,000 small FP16 numbers in an FP16 variable and gets a total far too small. What went wrong, and what is the fix?</summary>

As the sum grows, the gap between neighbouring FP16 values grows with it. Once half that gap is bigger than the number being added, every addition rounds back to the old sum and is lost (0.1s stop at 256). The fix is to keep the running sum in a wider format, FP32, as matrix units do, while the inputs stay FP16.
</details>

<details><summary>3. Activations after a ReLU6 run from 0 to 6. Pick symmetric or asymmetric 8-bit quantization, and give the step S for each.</summary>

Asymmetric: S = (6 − 0) / 255 = 0.0235, with zero point Z = 0, so all 256 codes cover the data. Symmetric: S = 6 / 127 = 0.047, twice as coarse, and the codes −127 to −1 are never used because no value is negative. Asymmetric is the better fit for this one-sided data.
</details>

<details><summary>4. One weight in a block of 32 is 50 times larger than the others. Why does it hurt the other 31, and what limits the damage?</summary>

The block's single scale must fit the largest value, so every step becomes about 50 times coarser and the small weights round to a few codes or to zero. Smaller blocks, each with its own scale, limit the damage to the outlier's own block, as the INT8 row with a scale per 8 shows.
</details>

<details><summary>Challenge (uses More detail): 5. A spec sheet lists a GPU at 2,000 TFLOPS FP8 and 1,000 TFLOPS BF16, both marked "with sparsity". A colleague says FP8 will halve the time to generate each token in decode. Evaluate.</summary>

Both are sparse peaks, so the dense rates are 1,000 and 500 TFLOPS. A ratio of 2 is what compute-bound work (large-batch prefill) might gain. Decode is memory-bound, so its time follows bytes: FP8 weights halve the weight reads, but the KV cache and any activations kept in BF16 do not shrink. The speed-up is between 1 and 2, and needs software that runs the model in FP8 and accuracy that holds.
</details>

<details><summary>Challenge (uses More detail): 6. How many GB do the weights of a 70 × 10<sup>9</sup>-parameter model take in FP16, and in MXFP4 with 32-element blocks? What if the blocks were 16 elements?</summary>

FP16: 70 × 10<sup>9</sup> × 2 bytes = 140 GB. MXFP4 costs 4 + 8/32 = 4.25 bits per element: 70 × 10<sup>9</sup> × 4.25 / 8 = 37.2 GB. With 16-element blocks it is 4 + 8/16 = 4.5 bits, 39.4 GB: finer blocks follow outliers better and cost 6 % more storage.
</details>

<details><summary>Challenge (uses More detail): 7. An INT8 dot product has 8,192 terms. Is a signed 32-bit accumulator safe? Is a signed 24-bit one?</summary>

The worst-case product is 2<sup>14</sup>, so the worst-case sum is 8,192 × 2<sup>14</sup> = 2<sup>27</sup> ≈ 1.34 × 10<sup>8</sup>. 32 bits hold up to 2<sup>31</sup> − 1, so it is safe (up to 131,071 terms). 24 bits hold up to 2<sup>23</sup> − 1 ≈ 8.4 × 10<sup>6</sup>, so worst-case inputs could overflow it beyond 511 terms, although typical data would not; a designer must choose between relying on typical data and saturating.
</details>

## Go deeper

**Build it.** Write a function that rounds a float to E4M3 with ties to even and saturation, and check it against 256, 288, … 448 from the FP8 paper; PyTorch's `torch.float8_e4m3fn` gives a reference. Then quantize one layer of a small trained model per-tensor, per-channel and per-block, and compare the errors.

**Read.** The FP8 paper by Micikevicius et al. is short and exact about encodings. The OCP MX specification defines the block formats in 15 pages. Jacob et al. give the integer-only scheme and Dettmers et al. the outlier story.

**Next:** memory systems for AI, where these byte counts set how fast a model can decode.
