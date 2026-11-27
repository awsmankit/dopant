---
title: "Number formats and quantization: FP16, BF16, FP8, INT8"
summary: The bit layouts, ranges and precisions of the formats AI hardware uses, how scaling and accumulation keep narrow formats accurate, how quantization works, and how format choice sets multiplier cost and the peak numbers on a spec sheet.
level: advanced
minutes: 60
prerequisites: [binary-arithmetic-number-formats, ai-workloads-on-hardware]
reviewed: 2026-11-27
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

Among the decisions in an AI chip, the choice of number format has some of the highest leverage. A format with half as many bits halves the bytes that cross every memory interface, so it doubles the intensity of memory-bound work. It shrinks every multiplier, so more of them fit on the die and in the power budget. Chips advertise it directly: the peak figure on a spec sheet is a different number for every format.

The choice is limited by accuracy. A narrow format can overflow, flush small values to zero, or add rounding noise that a model cannot tolerate. The craft of AI numerics is therefore in the supporting machinery: scale factors, wide accumulators, and per-block scaling, the parts that make 8-bit and 4-bit arithmetic work in practice. A chip designer needs to know the formats well enough to set the datapath widths, and to judge which format a published TFLOPS or TOPS number refers to.

## What you will be able to do

- Decode the bit layout of FP32, TF32, FP16, BF16, FP8 (E4M3 and E5M2), FP6, FP4 and INT8, and compute each format's range and precision.
- Explain why products are accumulated in a wider format, with an example that fails otherwise.
- Quantize a tensor to INT8 by hand with a scale and zero-point, and compute the error.
- Explain the outlier problem and how per-channel and block scaling address it.
- Estimate how format choice changes multiplier cost and memory traffic, and read a vendor precision table, including its dense and sparse columns.

## Core ideas

### Range and precision

You know the structure from the number-formats chapter: a floating-point number is a sign bit S, an exponent field E of e bits and a mantissa (the trailing significand) field M of m bits. For a normal number with biased exponent E ≠ 0, the value is

**(−1)<sup>S</sup> × 2<sup>E − bias</sup> × (1 + M / 2<sup>m</sup>)**

and for E = 0 (subnormal numbers, which fill the gap near zero) it is (−1)<sup>S</sup> × 2<sup>1 − bias</sup> × (M / 2<sup>m</sup>). These are the rules in the OCP specification for its small formats and in IEEE 754 for the larger ones.

Two properties of a format matter. **Range** is set by the exponent bits: the largest and smallest representable magnitudes. **Precision** is set by the mantissa bits: neighbouring values near 1.0 are 2<sup>−m</sup> apart, and in general the gap between neighbours is the value times between 2<sup>−m−1</sup> and 2<sup>−m</sup>, so a correctly rounded result has a relative error of at most u = 2<sup>−(m+1)</sup>. Floating-point precision is *relative*: it is the same for 0.001 and for 1000, in contrast to integers, where the gap is constant and the relative error grows as values shrink.

### The formats

I computed these tables with a script that enumerates every encoding; the E4M3, E5M2, FP6 and FP4 values match the tables in the FP8 paper and the OCP specification.

| Format | Bits (S, E, M) | Bias | Max | Min normal | Min subnormal | Gap near 1.0 |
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

Some facts behind the table:

- **FP16** is the IEEE half-precision format. Its largest value is (2 − 2<sup>−10</sup>) × 2<sup>15</sup> = 65,504. In the mixed-precision training paper, any value smaller than 2<sup>−24</sup> becomes zero in FP16 (the smallest subnormal is exactly 2<sup>−24</sup>).
- **BF16** (bfloat16) has FP32's 8-bit exponent and only 7 mantissa bits. The A100 whitepaper describes it as "8-bit exponent, 7-bit mantissa, and 1 sign-bit". Its range matches FP32's (3.4 × 10<sup>38</sup>), while its precision is 8 times coarser than FP16's. Kalamkar et al. cite its wider dynamic range as the reason for using it in training. Converting from FP32 is a truncation of the low 16 bits with rounding.
- **TF32** is not a storage format: per the A100 whitepaper it has 1 sign bit, an 8-bit exponent and 10 mantissa bits (19 bits), and the Tensor Cores read FP32 data, use that reduced precision internally and produce an FP32 result. It gives FP32's range with FP16's precision.
- **FP8** comes in two encodings (Micikevicius et al., 2022). E5M2 follows IEEE conventions, with infinities and NaNs, and is IEEE half precision with fewer mantissa bits. E4M3 gives up its infinities and keeps only one NaN pattern (S.1111.111), which frees the top exponent for normal numbers and extends the maximum from 240 to 448, so it has 18 binades of range (a binade is a factor of two). The paper recommends E4M3 for weights and activations and E5M2 for gradients, which need more range. Computed from the table: E5M2 spans 31.8 binades from its smallest subnormal to its maximum, E4M3 17.8.
- **FP6 and FP4** are defined in the OCP microscaling specification. They have no infinities or NaNs. FP4 (E2M1) has just fifteen distinct values: 0, ±0.5, ±1, ±1.5, ±2, ±3, ±4, ±6.
- **INT8** is a two's-complement integer from −128 to 127. The gap between neighbours is constant, so its relative error is 0.4% at 127 and 50% at 1. An integer format therefore needs a scale factor to match the range of the data.

```figure
id: format-bit-layouts
kind: diagram
what: Horizontal bit-field bars drawn to the same bit scale for FP32 (1+8+23), TF32 (1+8+10 inside a 32-bit container), FP16 (1+5+10), BF16 (1+8+7), FP8 E5M2 (1+5+2), FP8 E4M3 (1+4+3), FP6 E3M2 and E2M3, FP4 E2M1 (1+2+1) and INT8. Sign is one colour, exponent a second, mantissa a third, with the bit counts printed inside. A right-hand column lists the maximum value and the gap near 1.0 from the table.
teaches: How each format spends its bits on range (exponent) versus precision (mantissa), and how BF16 and FP16 differ although both are 16 bits.
```

```figure
id: representable-values-number-line
kind: plot
what: Three stacked number lines on a log x axis from 0.01 to 500. The top shows every positive FP4 E2M1 value as a tick (0.5, 1, 1.5, 2, 3, 4, 6), the middle every positive FP8 E4M3 value (dense ticks, with clusters doubling in spacing every power of two up to 448), the bottom the INT8 grid with scale 1 (ticks at 1..127, evenly spaced). Dashed vertical lines mark each format's maximum.
teaches: Floating-point values are spaced geometrically, giving constant relative precision, while integers are spaced evenly, and each format covers a different span.
```

### Special values and overflow

IEEE-style formats (FP32, FP16, BF16, FP8 E5M2) reserve the top exponent code for infinities and NaNs. The 8-bit formats make overflow handling a design decision. The FP8 paper has software scale each tensor so that its largest magnitude is close to the format's maximum, and values that still overflow are *saturated* to the largest representable value; for E4M3 an infinity or NaN converts to NaN. A non-saturating conversion mode is also described for uses that need strict overflow behaviour. Weight-update skipping on overflow, which works for FP16 mixed-precision training, is a poor fit for FP8 because overflows are much more likely and too many updates would be skipped.

### Rounding

Converting to a narrower format needs a rounding rule. The default is **round to nearest, ties to even**, and the OCP specification requires it for FP6, FP4 and INT8. **Stochastic rounding** rounds up with a probability proportional to how close the value is to the upper neighbour, so the rounding error has zero mean. It matters for accumulation, as the next section shows, and it needs a random-number source in the datapath. The TPU paper notes that the first TPU did not support it.

### Why accumulate in a wider format

A dot product of length K adds K products. If the running sum is held in a narrow format, small products fall below half the gap between neighbours of the large sum, and they vanish. This script adds 10,000 copies of 0.1 (exact sum 1000), with the input and the running sum rounded to each format.

```python
import struct

def fp16(x):                       # round to the nearest FP16 value (round to nearest even)
    return struct.unpack('e', struct.pack('e', x))[0]

def bf16(x):                       # keep the top 16 bits of FP32 after round to nearest even
    b = struct.unpack('>I', struct.pack('>f', x))[0]
    b = (b + 0x7FFF + ((b >> 16) & 1)) & 0xFFFF0000
    return struct.unpack('>f', struct.pack('>I', b))[0]

def fp32(x):
    return struct.unpack('f', struct.pack('f', x))[0]

for name, rnd in (("FP16", fp16), ("BF16", bf16), ("FP32", fp32)):
    s = 0.0
    for _ in range(10000):
        s = rnd(s + rnd(0.1))      # inputs and running sum both held in this format
    print("%s accumulator: %.4f (exact sum 1000)" % (name, s))

s = 0.0
for _ in range(10000):
    s = fp32(s + fp16(0.1))        # FP16 inputs, FP32 accumulator
print("FP16 inputs, FP32 accumulator: %.4f" % s)
```

The output is 256.0000 for FP16, 32.0000 for BF16, 999.9029 for FP32, and 999.7559 for FP16 inputs with an FP32 accumulator. The FP16 sum stops at 256 because the gap between neighbours in [256, 512) is 2<sup>8−10</sup> = 0.25, and adding 0.1 is less than half of that, so every addition rounds back to 256. For BF16 the gap in [32, 64) is 2<sup>5−7</sup> = 0.25 and the sum stops at 32. The last line differs from 1000 only because 0.1 rounded to FP16 is 0.0999756, and 10,000 copies of that sum to 999.756.

This is why the mixed-precision recipe of Micikevicius et al. does FP16 arithmetic "that accumulates into single-precision outputs", and why the FP8 paper expects FP8 matrix operations to produce higher-precision outputs. For integers the same rule applies. The product of two INT8 values has magnitude at most 128 × 128 = 16,384 (2<sup>14</sup>), so a 16-bit accumulator overflows after two products and a 32-bit one is safe for dot products of up to 131,071 terms (⌊(2<sup>31</sup> − 1) / 16,384⌋). The TPU's matrix unit accordingly uses 8-bit multipliers and 32-bit accumulators.

Stochastic rounding is the other remedy. Repeating the FP16 sum with stochastic rounding of each addition, 20 runs with different seeds gave results between 978 and 1037 with a mean of 1003.5, against an expected 999.8: each sum is noisy but not stuck.

### Scaling and loss scaling

Formats have a fixed range, but data has its own. The fix is a **scale factor**: multiply the tensor by s before conversion, divide after. In FP16 training, gradients are often very small. The mixed-precision paper found that about 5% of the weight-gradient values in one network had exponents below −24 and would become zero, and that values in the range [2<sup>−27</sup>, 2<sup>−24</sup>) mattered for accuracy. **Loss scaling** multiplies the loss by a constant before backpropagation, which scales all gradients by the same factor by the chain rule, and divides the gradients afterwards. For example, a gradient of 3 × 10<sup>−9</sup> is zero in FP16 (the smallest subnormal is 5.96 × 10<sup>−8</sup>). Scaled by 1024 it is 3.07 × 10<sup>−6</sup>, which FP16 holds as 3.03 × 10<sup>−6</sup> after rounding, a 0.9% error; the largest gradient that can be scaled by 1024 without overflow is 65,504 / 1024 = 63.97. The paper reports constants from 8 to 32K working for the networks it tried. BF16 does not need this because its range equals FP32's.

For FP8 the same idea is needed per tensor, because the dynamic range of E4M3 and E5M2 is too small to cover the important values of all tensors with one fixed scale. The scale is chosen so that the maximum magnitude in the tensor is close to the format maximum, and the unscaling is applied once per dot product, which is cheap next to the many multiply-accumulates in it.

### Quantization: scale and zero-point

**Quantization** maps real values to integers. Jacob et al. use the affine form

**r = S × (q − Z)**

where q is the integer, S the **scale** (a positive real number) and Z the **zero-point**, the integer that represents real 0 exactly. Exact zero matters because padding and ReLU outputs are zeros. For an unsigned B-bit integer with the real range [r<sub>min</sub>, r<sub>max</sub>], S = (r<sub>max</sub> − r<sub>min</sub>) / (2<sup>B</sup> − 1) and Z = round(−r<sub>min</sub> / S). The largest rounding error inside the range is S / 2. In **symmetric** quantization the range is centred on zero, Z = 0 and S = max|r| / 127 for INT8. **Asymmetric** quantization uses the actual minimum and maximum, which wastes less range when the data is skewed (for example, post-ReLU activations), at the cost of extra terms in the integer matrix multiplication. Gholami et al. note that symmetric quantization is widely used in practice.

This snippet quantizes six numbers both ways (the output was produced by running it):

```python
x = [-0.62, 0.0, 0.31, 1.24, 2.05, 0.77]

# asymmetric, unsigned 8-bit: r = S * (q - Z)
lo, hi = min(x), max(x)
S = (hi - lo) / 255
Z = round(-lo / S)
q = [min(255, max(0, round(v / S) + Z)) for v in x]
dq = [S * (qi - Z) for qi in q]
print("asym  S=%.5f Z=%d q=%s" % (S, Z, q))
print("      dequantised", [round(d, 4) for d in dq])
print("      max error  ", round(max(abs(d - v) for d, v in zip(dq, x)), 4), "= S/2 is", round(S / 2, 4))

# symmetric, signed 8-bit, Z = 0, range [-127, 127]
S2 = max(abs(v) for v in x) / 127
q2 = [min(127, max(-127, round(v / S2))) for v in x]
dq2 = [S2 * qi for qi in q2]
print("sym   S=%.5f q=%s" % (S2, q2))
print("      max error  ", round(max(abs(d - v) for d, v in zip(dq2, x)), 4), "= S/2 is", round(S2 / 2, 4))
```

By hand: the range is −0.62 to 2.05, so S = 2.67 / 255 = 0.010471 and Z = round(0.62 / 0.010471) = round(59.2) = 59. The value 1.24 maps to round(1.24 / 0.010471) + 59 = 118 + 59 = 177, which dequantizes to 0.010471 × 118 = 1.2355, an error of −0.0045. The asymmetric version's largest error is 0.0048, within S / 2 = 0.0052. The symmetric version has S = 2.05 / 127 = 0.016142 (the negative half of the range is mostly unused here), maps 1.24 to 77, and has a largest error of 0.0066 (S / 2 = 0.0081). Its step is 54% larger than the asymmetric step for the same 8 bits, because the range is stretched to be symmetric about zero.

**Granularity.** A scale can belong to a whole tensor (per-tensor), to each output channel of a weight matrix (per-channel), or to each small block of values (per-block). Finer granularity follows the data better and costs more scale storage and bookkeeping. **Post-training quantization (PTQ)** converts a trained model, often with a small calibration set to pick the scales. **Quantization-aware training (QAT)** simulates the quantization during training so the model learns to tolerate it. Jacob et al. use the integer-only scheme with 8-bit operands and 32-bit accumulators, which matches the accumulator rule above.

### The outlier problem and microscaling

Large language models contain a few feature dimensions with extreme values. Dettmers et al. (2022) report that magnitudes up to 20 times larger than the others first appear in about 25% of the transformer layers and, from around 6.7 billion parameters, affect all layers and 75% of all sequence dimensions, concentrated in only six feature dimensions. A single scale for the whole tensor is set by the outlier, so the other values collapse into a few integer levels. Zeroing those dimensions degraded validation perplexity by 600% to 1000%, so they cannot simply be clipped. Their remedy, LLM.int8(), keeps the outlier dimensions in 16-bit and quantizes the rest.

A hardware-friendly alternative is **block scaling**, standardised as microscaling (MX) in the OCP specification (version 1.0, September 2023). An MX block is k = 32 elements that share one 8-bit scale X in a format called E8M0 (an unsigned exponent, so X is a power of two) with the elements stored in a narrow type. The concrete formats are MXFP8 (E5M2 or E4M3), MXFP6 (E3M2 or E2M3), MXFP4 (E2M1) and MXINT8. The block stores d × 32 + 8 bits for 32 values, so the cost per element is d + 8/32 bits: MXFP4 uses 4.25 bits and MXFP8 8.25 bits. Converting a block, in the example algorithm in the specification and the paper by Rouhani et al., chooses the shared exponent as ⌊log<sub>2</sub> max|v|⌋ − e<sub>max,elem</sub>, where e<sub>max,elem</sub> is the exponent of the largest normal number of the element format, then divides and rounds each element. The dot product of two blocks is X<sub>A</sub> × X<sub>B</sub> × Σ P<sub>i</sub><sup>(A)</sup> P<sub>i</sub><sup>(B)</sup>: the scales factor out, so the reduction operates only on narrow elements and the two scales are applied once per block.

This experiment shows the principle. A block of 32 has 31 small values (rms 0.379) and one outlier of 40:

```python
import math

v = [0.1 * ((i * 7) % 13 - 6) for i in range(31)] + [40.0]   # 31 small values, 1 outlier
small = v[:31]

def rms(a, b):
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)) / len(a))

def int8_blocks(values, block):
    out = []
    for i in range(0, len(values), block):
        b = values[i:i + block]
        s = max(abs(t) for t in b) / 127
        out += [s * max(-127, min(127, round(t / s))) for t in b]
    return out

GRID = [0.0, 0.5, 1.0, 1.5, 2.0, 3.0, 4.0, 6.0]            # non-negative FP4 E2M1 values
def fp4(t):
    m = min(GRID, key=lambda g: abs(g - abs(t)))
    return math.copysign(m, t)

def mxfp4_block(values):
    shared = math.floor(math.log2(max(abs(t) for t in values))) - 2   # emax of E2M1 is 2
    X = 2.0 ** shared
    return [X * fp4(t / X) for t in values], X

print("rms of the small values:         %.3f" % rms(small, [0.0] * 31))
print("INT8, one scale for 32 values:   %.3f" % rms(int8_blocks(v, 32)[:31], small))
print("INT8, one scale per 8 values:    %.3f" % rms(int8_blocks(v, 8)[:31], small))
d, X = mxfp4_block(v)
print("MXFP4-style block (X=%g):        %.3f" % (X, rms(d[:31], small)))
d2, X2 = mxfp4_block(small + [0.6])
print("MXFP4-style, outlier removed (X=%g): %.3f" % (X2, rms(d2[:31], small)))
```

The rms error on the 31 small values is 0.088 for INT8 with one scale for the block (23% of their rms), 0.040 with one scale per 8 values, 0.379 for the FP4 block, which is 100% of their rms because with the outlier the shared scale is X = 8 and every small value rounds to zero, and 0.047 for FP4 once the outlier is replaced by a normal value (X = 0.125). It is one artificial block, not a benchmark: it illustrates why block size, scale format and outlier handling are design parameters. In Rouhani et al.'s direct-cast inference results, MXINT8 was close to the FP32 baseline across their task suite, 6-bit formats were close after fine-tuning, and MXFP4 lost noticeably more on several models. Their paper also trains large transformers with 6-bit MX weights, activations and gradients to FP32-matching accuracy, and with 4-bit weights at a minor accuracy cost.

### What a narrower format does to a multiply-accumulate unit

The array multiplier in a MAC unit needs about one partial-product bit per pair of significand bits, so its area and switching energy scale roughly with the *square* of the significand width, while the adder and exponent logic scale about linearly. This is a first-order rule that ignores Booth encoding, exponent handling, alignment shifters and rounding, but it explains the direction. With significand widths (including the implicit leading 1) of 24 bits for FP32, 11 for FP16, 8 for BF16 and INT8, 4 for E4M3 and INT4, 3 for E5M2 and 2 for FP4, the squares are 576, 121, 64, 16, 9 and 4. An 8-bit-significand multiplier is about 9 times smaller than a 24-bit one on this measure.

Measured figures are lower than that ratio, because other logic remains. The TPU paper, quoting Dally's data, says that 8-bit integer multiplies can be 6× smaller and use 6× less energy than IEEE 754 16-bit floating-point multiplies, and that integer addition has a 13× energy and 38× area advantage. In the 45 nm table that Han et al. reproduce from Horowitz, a 32-bit integer multiply costs 3.1 pJ and a 32-bit floating-point multiply 3.7 pJ, close because at 32 bits both are dominated by the 24-to-32-bit multiplier. These are process-specific numbers from one node and one era.

In a modern matrix unit, the multiplies are narrow, products are exact in a wider internal format, and the sum is kept in a wide accumulator (FP32 or INT32), so the accumulator and the adder tree set a floor on the cost. Block-scaled formats add one scale multiply or exponent add per block of 32 elements, which is cheap because the reduction runs on the narrow elements. Memory cost scales linearly with bits. For the 6.44 × 10<sup>9</sup>-parameter model of the previous chapters, the weights are 25.8 GB in FP32, 12.9 GB in FP16 or BF16, 6.44 GB in FP8 or INT8, 3.22 GB at 4 bits and 3.42 GB in MXFP4 (4.25 bits per element).

```figure
id: mac-unit-by-format
kind: diagram
what: Three block diagrams of one multiply-accumulate unit drawn to relative scale. Left, FP16 inputs: 11 × 11 significand multiplier, exponent adder, alignment shifter, FP32 accumulator. Middle, INT8 inputs: 8 × 8 multiplier, 32-bit integer accumulator, no shifter. Right, MXFP4 elements: 2 × 2 multiplier, wide integer-style accumulator, one scale (E8M0 exponent add) applied per block of 32. Each block's area is proportional to the square of the significand width and annotated with that number (121, 64, 4).
teaches: That the multiplier shrinks quickly with significand width, that the accumulator stays wide in every case, and where block scaling adds a small amount of logic.
```

### Reading precision tables in vendor specs

The A100 whitepaper (2020) lists these peak rates for the 40 GB part at the GPU boost clock, in its Table 1: FP32 19.5 TFLOPS, FP16 78, BF16 39, and on the Tensor Cores TF32 156, FP16 312, BF16 312, INT8 624 TOPS and INT4 1,248 TOPS, each followed by a second figure twice as large with the note "Effective TFLOPS / TOPS using the new Sparsity feature". The H100 datasheet (2023) lists for the SXM part TF32 989, BF16 and FP16 1,979, and FP8 and INT8 3,958, with a footnote "With sparsity", so the dense values are half: 494.5, 989.5 and 1,979. Reading such a table takes four questions.

1. **Which format are the operands, and which is the accumulator?** Tensor Core FP16 on the A100 is 4× its ordinary-core FP16 (312 against 78): the number refers to a different unit.
2. **Dense or sparse?** If the footnote says sparsity, halve it for dense work. Sparse figures need a model pruned to the hardware's pattern, such as 2:4.
3. **At which clock?** The A100 table is stated at the boost clock; sustained clocks under power limits may be lower.
4. **Is it "FLOPS" or "OPS", and what does one count?** One multiply-accumulate is two operations here. INT8 is quoted in TOPS and FP8 in TFLOPS, but they have the same value on the H100 (3,958).

The ladder in the A100's table is a design pattern: halving the operand width doubles the rate (FP16 → INT8 → INT4: 312, 624, 1,248), which follows from the multiplier arithmetic above. The rates are what the datapath can do; whether a model can use them depends on the accuracy machinery in this chapter.

## Worked example: ranges of FP16 and BF16

A model produces activations as large as 70,000 and gradients as small as 10<sup>−9</sup>. In FP16, 70,000 exceeds the maximum of 65,504 and overflows to infinity, and 10<sup>−9</sup> is below half of the smallest subnormal (2.98 × 10<sup>−8</sup>), so it rounds to zero. In BF16, 70,000 is stored as 70,144 (the gap between BF16 values in [65,536, 131,072) is 512, so a 0.2% error), and 10<sup>−9</sup> is stored as 9.97 × 10<sup>−10</sup>, a relative error of 0.3%. Both come from the script. The price shows up at a value like 257, which BF16 rounds to 256 because its gap between 256 and 512 is 2, while FP16 keeps 257 exactly since its gap in that interval is 0.25. The two 16-bit formats trade range for precision, which is why FP16 training needs loss scaling and BF16 training usually does not.

For FP8 E4M3 the arithmetic is coarser still: between 256 and 448 the gap is 2<sup>8</sup> × 2<sup>−3</sup> = 32, so 300 rounds to 288 (error 12, 4%), and a value of 500 saturates to 448, which is why per-tensor scaling is part of the format's use.

## How to read a number-format diagram

1. **Count the fields** from the left: one sign bit, then the exponent bits, then the mantissa. E4M3 is 1 + 4 + 3.
2. **Find the bias** in the specification: it equals 2<sup>e−1</sup> − 1 for every format in this chapter: 127, 15 and 7 for the larger ones, and 1 for E2M1 and E2M3 and 3 for E3M2, matching the OCP tables.
3. **Check which exponent codes are special.** For IEEE-style formats, all ones means infinity or NaN. For E4M3, only the pattern with all ones in both exponent and mantissa is NaN. FP6 and FP4 have no special codes.
4. **Decode a pattern:** for exponent E and mantissa M, a normal number is 2<sup>E−bias</sup> × (1 + M / 2<sup>m</sup>). Example: E4M3 0 1111 110 has E = 15, M = 6, so 2<sup>8</sup> × 1.75 = 448, the maximum.
5. **For MX formats**, add the block: decode each element, then multiply by 2 raised to (the scale's value minus 127).

## Common mistakes

- **Quoting a peak number without its format and sparsity.** The biggest number on a spec sheet is usually the narrowest format with sparsity.
- **Comparing "bits" as if they were precision.** BF16 and FP16 have the same width and very different ranges, and E4M3 and E5M2 trade the same way.
- **Accumulating in the input format.** The FP16 sum that stopped at 256 is the standard demonstration.
- **Using one scale for a tensor with outliers.** Every other value then shares the few integer levels left over.
- **Treating the INT8 range as symmetric by default.** Two's complement has −128, and the usual symmetric scheme uses ±127; the OCP specification notes that −128 may be left unused to avoid a bias.
- **Assuming lower precision always means a faster model.** It helps only if the datapath supports it, the memory traffic dominates or the format's peak rate is higher, and accuracy survives. Dequantization overhead can eat the gain in software.
- **Taking energy figures out of context.** Picojoule numbers belong to a process node, a circuit style and a year.

## Check yourself

<details><summary>1. In FP8 E4M3, which value does 300 round to, and what happens to 500?</summary>

Values in [256, 512) are spaced 2<sup>8</sup> × 2<sup>−3</sup> = 32 apart (256, 288, 320, ... up to 448, as the FP8 paper lists). 300 lies between 288 and 320, closer to 288 (12 away against 20), so it rounds to 288, an error of 12 or 4%. 500 is above the maximum of 448: with saturating conversion it becomes 448, and a non-saturating conversion produces NaN, because E4M3 has no infinity.
</details>

<details><summary>2. A gradient of 3 × 10<sup>−9</sup> must survive FP16 training. What is the smallest power-of-two loss scale that guarantees it is represented to within 1%, and what limits how large the scale can be?</summary>

Without scaling it is below half the smallest subnormal (2.98 × 10<sup>−8</sup>), so it becomes 0. Subnormals are evenly spaced at 5.96 × 10<sup>−8</sup>, so the rounding error is at most half a step, and the relative error is at most 0.5 / n where n is the scaled value divided by the step. At a scale of 1024, n = 3.07 × 10<sup>−6</sup> / 5.96 × 10<sup>−8</sup> = 51.5, so the error is at most 0.97%. At 512, n = 25.8 and the bound is 1.9%. So 1024 is the smallest power of two that guarantees 1%. Rounding 51.5 to 52 gives 3.10 × 10<sup>−6</sup>, which unscales to 3.03 × 10<sup>−9</sup>, 0.9% off. The scale is limited by overflow: the largest scaled gradient must stay below 65,504, so with a scale of 1024 the largest gradient can be 63.97.
</details>

<details><summary>3. How many GB do the weights of a 70 × 10<sup>9</sup>-parameter model take in FP16 and in MXFP4 with 32-element blocks? What if the block were 16 elements?</summary>

FP16: 70 × 10<sup>9</sup> × 2 bytes = 140 GB. MXFP4 with k = 32 costs 4 + 8/32 = 4.25 bits per element: 70 × 10<sup>9</sup> × 4.25 / 8 = 37.2 GB. With k = 16 the scale overhead is 8/16 = 0.5 bit, so 4.5 bits per element and 39.4 GB: finer blocks track outliers better but cost 6% more storage. These figures ignore the activations, KV cache and any tensors kept in higher precision.
</details>

<details><summary>4. An INT8 dot product has length 8192. Is a 32-bit accumulator safe? Would a 24-bit one be?</summary>

The worst-case product magnitude is 128 × 128 = 16,384 = 2<sup>14</sup>, so the worst-case sum is 8192 × 16,384 = 1.34 × 10<sup>8</sup> = 2<sup>27</sup>. A signed 32-bit accumulator holds up to 2<sup>31</sup> − 1, so it is safe (the worst-case limit is 131,071 terms, computed earlier). A signed 24-bit accumulator holds up to 2<sup>23</sup> − 1 = 8.4 × 10<sup>6</sup>, so it could overflow on a worst-case input, although typical data would not reach it; a designer must decide whether to rely on typical data or to saturate.
</details>

<details><summary>5. A spec sheet lists a GPU at 2,000 TFLOPS FP8 and 1,000 TFLOPS BF16, both marked "with sparsity". A colleague says FP8 is "twice as fast" and will halve decode time. Evaluate.</summary>

Both figures are sparse peaks, so the dense rates are 1,000 and 500 TFLOPS. The ratio of 2 between FP8 and BF16 is the compute roof ratio, and it is what a compute-bound kernel (large-batch prefill) might gain. Decode is memory-bound, so its time depends on bytes: FP8 weights are half the bytes, which halves the weight-read time if the weights are stored in FP8, but KV-cache bytes and any activations kept in BF16 do not shrink. The speed-up is therefore somewhere between 1 and 2, and it needs the software to run the model in FP8 and the accuracy to hold. The peak ratio alone does not tell you.
</details>

## Go deeper

**Run the formats yourself.** Extend the snippets above: write a function that rounds a float to E4M3 with ties to even and saturation, and check it against the values 256, 288, ..., 448 in the FP8 paper. Then quantize the weights of one layer of a small pretrained model to INT8 per-tensor, per-channel and per-block, and plot the error against the layer's largest weight. Most PyTorch builds also expose `torch.float16`, `torch.bfloat16` and `torch.float8_e4m3fn`, which you can compare with your function.

**Read.** The FP8 paper by Micikevicius et al. is short and precise about encodings and recommended use. The OCP Microscaling specification defines the MX formats and the dot-product semantics in 15 pages. For quantization, Jacob et al. give the integer-only scheme, Gholami et al. survey the field, and Dettmers et al. explain the outlier phenomenon. For stochastic rounding in neural-network training, look up Gupta, Agrawal, Gopalakrishnan and Narayanan, "Deep Learning with Limited Numerical Precision" (ICML 2015), which the TPU paper cites.

**Where this goes next.** The memory chapter uses these byte counts to compute how fast a model can decode. The power chapter uses the energy figures, with their caveats, and the final design chapter chooses a datapath format for a small accelerator.
