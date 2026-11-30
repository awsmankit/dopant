---
title: "Systolic arrays and dataflow: build a mini TPU"
summary: Why a grid of multiply-accumulate cells that pass data to their neighbours saves energy, how to step through one cycle by cycle, what weight-, output- and row-stationary dataflows keep still, and how the first TPU's matrix unit works.
level: advanced
minutes: 25
format: lessons
prerequisites: [ai-workloads-on-hardware, datapath-alu]
needs:
  - a matrix multiply is many multiply-accumulates (MACs) | ai-workloads-on-hardware
  - registers that load a new value at each clock edge | latches-flip-flops
  - on-chip SRAM is cheap to read and off-chip DRAM is far more expensive | memory-sram-dram
  - tiling - working on a block that fits, then moving to the next | caches-memory-hierarchy
  - peak speed is units times clock, and memory may not keep up | roofline-bottleneck-analysis
reviewed: 2026-11-30
sources:
  - In-Datacenter Performance Analysis of a Tensor Processing Unit (Jouppi et al., ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Efficient Processing of Deep Neural Networks, a Tutorial and Survey (Sze, Chen, Yang, Emer; Proceedings of the IEEE, 2017) | https://arxiv.org/abs/1703.09039
  - Learning both Weights and Connections for Efficient Neural Networks (Han et al., 2015; 45 nm energy table) | https://arxiv.org/abs/1506.02626
  - Eyeriss v2. A Flexible Accelerator for Emerging Deep Neural Networks on Mobile Devices (Chen et al., 2019) | https://arxiv.org/abs/1807.07928
  - NVIDIA A100 Tensor Core GPU Architecture whitepaper (2020; 2:4 structured sparsity) | https://images.nvidia.com/aem-dam/en-zz/Solutions/data-center/nvidia-ampere-architecture-whitepaper.pdf
---

## Why this matters

The matrix-multiply unit is where an AI chip does its work. The most copied design is the **systolic array**: a grid of small multiply-add cells that pass numbers to their neighbours, so data pulses through it like blood through a heart. Google's first TPU (Tensor Processing Unit) has one with {{num:tpuv1.macs}} cells.

## What you will be able to do

- Trace a matrix multiply through a small systolic array, cycle by cycle.
- Predict its cycles and utilisation, including big matrices cut into tiles.
- Say what weight-, output- and row-stationary designs keep still, and why.

## Fetch once, then pass it on

Reading a number from a large on-chip SRAM buffer costs about six times the energy of the multiply-add that uses it, and DRAM about 200 times. So each number is read once and handed from cell to cell. Each cell is a **processing element (PE)**: it multiplies, adds to its running sum and passes its inputs on.

```figure
id: pass-vs-fetch-energy
kind: interactive
what: An energy ladder across the top (own register 1×, neighbour PE 2×, on-chip buffer 6×, DRAM 200×, relative to one multiply-add), with the buffer and DRAM boxes clickable as the source. Below, two rows of PEs that all need one number. In the first, every PE reads its own copy from the source; in the second, the first PE reads it once and each passes it to its neighbour for 2 units per hop. An orange handle at the end of the row adds or removes PEs (up to 7, or 5 on a phone), and three bars compare the total energy of the two plans with the multiply-adds themselves.
teaches: Reading a number once and passing it between neighbours costs a fraction of reading it again for every PE, which is the energy argument for a systolic array.
```

<details class="more"><summary>More detail: the energy numbers, and the reuse in a matrix multiply</summary>

**Relative costs.** Sze, Chen, Yang and Emer (2017, Fig. 22, from the Eyeriss work of Chen, Emer and Sze) give the energy of one access, normalised to one multiply-accumulate (MAC): a 0.5 to 1.0 kB register file in the PE 1×, another PE over the array's network 2×, a 100 to 500 kB global buffer 6×, DRAM 200×. The tutorial does not state a process node for this figure, so treat the numbers as ratios, not a measurement of one chip.

**Absolute costs.** Han et al. (2015, Fig. 1, from Horowitz's energy table for a 45 nm CMOS process) list the energy of 32-bit operations:

| Operation | Energy |
|---|---|
| Integer add | 0.1 pJ |
| Floating-point add | 0.9 pJ |
| Register file read | 1 pJ |
| Integer multiply | 3.1 pJ |
| Floating-point multiply | 3.7 pJ |
| SRAM read | 5 pJ |
| DRAM read | 640 pJ |

One DRAM read costs as much as about 170 floating-point multiplies (640 ÷ 3.7). The values belong to one old process node; newer nodes change them, but the order (register, then SRAM, then DRAM) still guides designers.

**The design rule.** The TPU paper (Jouppi et al., 2017): "As reading a large SRAM uses much more power than arithmetic, the matrix unit uses systolic execution to save energy by reducing reads and writes of the Unified Buffer."

**Reuse in C = A × B.** With N × N matrices, each element of A and of B is used in N products. Fetching both operands from the buffer for every MAC costs 2N³ reads; reading each element once and passing it along costs 2N², N times fewer. For N = 256 that is a factor of 256.

</details>

## Staggered inputs meet in the right cell

Here each PE keeps one answer, C[i][j]. Every cycle it does acc = acc + a × b, passes a to the right and b downwards. Row i of A starts i cycles late and column j of B j cycles late, so the right pairs meet. The work crosses the array as a diagonal **wavefront**.

```figure
id: systolic-2x2-trace
kind: animation
what: A 2 × 2 grid of PEs, each showing its accumulator, with A = [[1,2],[3,4]] queued on the left (row 1 one cycle late) and B = [[5,6],[7,8]] queued on top (column 1 one cycle late). The learner drags an orange bar, or the blue A values, into the array one cycle at a time (or uses the step controls) through cycles 0 to 3; each step shows the values on every arrow, the new accumulators, and C = [[19,22],[43,50]] filling in as PEs finish.
teaches: How staggered inputs make the right operands meet in the right cell, how the wavefront crosses the array, and when each output is complete.
```

<details class="more"><summary>More detail: the cycle table, and the array in Verilog</summary>

For A = [[1, 2], [3, 4]] and B = [[5, 6], [7, 8]], C = [[19, 22], [43, 50]]. A[i][k] and B[k][j] both reach PE(i, j) at cycle i + j + k.

| Cycle | A enters rows 0, 1 | B enters columns 0, 1 | acc after the cycle: PE(0,0), (0,1), (1,0), (1,1) |
|---|---|---|---|
| 0 | 1, 0 | 5, 0 | 5, 0, 0, 0 |
| 1 | 2, 3 | 7, 6 | 19, 6, 15, 0 |
| 2 | 0, 4 | 0, 8 | 19, 22, 43, 18 |
| 3 | 0, 0 | 0, 0 | 19, 22, 43, 50 |

At cycle 1, PE(0,0) receives 2 from the left and 7 from above and adds 14 to its 5, making 19: C[0][0] is done. PE(0,1) gets the 1 that PE(0,0) passed on, with a new 6 from above. The job takes 4 cycles for 8 MACs on 4 PEs: 8 of 16 PE-cycles busy, 50% utilisation.

The same array in SystemVerilog. The caller staggers the inputs and feeds zeros when a row or column has nothing to send. Holding `clear` high for one cycle empties every PE, including the registers that pass values on.

```systemverilog
module pe #(parameter int W = 8, parameter int ACC = 32) (
  input  logic clk,
  input  logic clear,
  input  logic signed [W-1:0]   a_in, b_in,
  output logic signed [W-1:0]   a_out, b_out,
  output logic signed [ACC-1:0] acc
);
  always_ff @(posedge clk) begin
    if (clear) begin              // empty the PE: sum and both pass registers
      acc <= '0; a_out <= '0; b_out <= '0;
    end else begin
      acc   <= acc + a_in * b_in;  // multiply-accumulate
      a_out <= a_in;               // pass A to the right
      b_out <= b_in;               // pass B downwards
    end
  end
endmodule

module sa #(parameter int N = 3, parameter int W = 8, parameter int ACC = 32) (
  input  logic clk,
  input  logic clear,
  input  logic [N-1:0][W-1:0]          a_left,  // a_left[i] enters row i (staggered by the caller)
  input  logic [N-1:0][W-1:0]          b_top,   // b_top[j] enters column j (staggered by the caller)
  output logic [N-1:0][N-1:0][ACC-1:0] c        // c[i][j] is the sum held in PE(i, j)
);
  logic [N-1:0][N:0][W-1:0] a_wire;  // a_wire[i][j] enters PE(i, j) from the left
  logic [N:0][N-1:0][W-1:0] b_wire;  // b_wire[i][j] enters PE(i, j) from above

  for (genvar i = 0; i < N; i++) begin : g_edge
    assign a_wire[i][0] = a_left[i];
    assign b_wire[0][i] = b_top[i];
  end
  for (genvar i = 0; i < N; i++) begin : g_row
    for (genvar j = 0; j < N; j++) begin : g_col
      pe #(.W(W), .ACC(ACC)) u_pe (
        .clk(clk), .clear(clear),
        .a_in(a_wire[i][j]),    .b_in(b_wire[i][j]),
        .a_out(a_wire[i][j+1]), .b_out(b_wire[i+1][j]),
        .acc(c[i][j])
      );
    end
  end
endmodule
```

The ports are packed arrays (one wide bus, indexed `a_left[i]`), which open-source synthesis reads as well as simulators do. A testbench that feeds the 2 × 2 example with `N = 2` should see the accumulators of the table after cycles 0 to 3 and C = [[19, 22], [43, 50]] after cycle 3. To make it weight stationary, give the PE a weight register with a load control and pass a partial sum downwards instead of B.

</details>

## Fill and drain leave cells idle

On an M × N array with dot products of length K, the job takes K + M + N − 2 cycles. At the start (fill) and the end (drain) the wavefront covers only a corner, so **utilisation**, the share of PE-cycles doing a useful MAC, is K ÷ (K + M + N − 2). Long dot products hide the corners.

```figure
id: systolic-3x3-utilisation
kind: interactive
what: A strip of small 3 × 3 grids, one per cycle of an output-stationary pass, with busy PEs in orange (1, 3, 6, 7, 6, 3, 1 for K = 3), above a plot of utilisation against the dot-product length K on a log axis from 1 to 256, with 43% at K = 3, 75% at K = 12 and 98% at K = 192 marked. The learner drags a dot along the curve; the strip, the cycle count K + 4 and the utilisation update as K grows.
teaches: Fill and drain create idle corners of fixed size, so utilisation approaches 100% only when K is large compared with the array.
```

<details class="more"><summary>More detail: where the formula comes from</summary>

With the outputs kept in place, PE(i, j) does its K MACs in cycles i + j to i + j + K − 1. The last PE finishes at cycle (M − 1) + (N − 1) + (K − 1), so the job takes **T = K + M + N − 2** cycles, and utilisation is the MAC count over the PE-cycles available: **U = M × N × K ÷ (M × N × T) = K ÷ (K + M + N − 2)**.

For a 3 × 3 array and K = 3, T = 7 and the busy PEs per cycle are 1, 3, 6, 7, 6, 3, 1: a triangle filling and a triangle draining, 27 MACs in 63 PE-cycles, 43%. K = 12 gives 75% and K = 192 gives 98%. For a 256 × 256 array, K = 256 gives 33% and K = 16,384 gives 97%.

Small problems waste a big array. Streaming the next problem in straight behind the last one, so its wavefront follows without a gap, hides most of the fill and drain.

</details>

## What stays still: the dataflow

An array can keep one of the three matrices still inside its PEs while the other two stream past. That choice is the **dataflow**. The array above is **output stationary**; the TPU is **weight stationary**. Whatever stays still is read from memory once, then reused by everything that streams past it.

```figure
id: dataflow-comparison
kind: diagram
what: Three 3 × 3 arrays computing the same C = A × B, labelled weight stationary, output stationary and input stationary. In each, the matrix kept in the PEs fills the grid in its colour (B green, C purple, A blue) and animated arrows show the other two streaming in and out of the edges. Clicking any PE explains what it keeps, what flows past it and where its results leave; cards below say what each dataflow reads once per tile and what it streams.
teaches: What each dataflow pins in place, what flows past, and why that changes which buffer is read how often.
```

<details class="more"><summary>More detail: weight stationary step by step, and the classic dataflows</summary>

**Weight stationary.** A K × N tile of weights is loaded first, so PE(k, n) holds W[k][n]. Input A[m][k] enters array row k at cycle m + k and moves right. Each PE multiplies the passing input by its weight and adds it to a partial sum that comes from the PE above and moves to the PE below; finished C[m][n] leave the bottom of column n. A simulation of the 3 × 3 case gives the same result in the same M + K + N − 2 cycles. The weights are read once per tile and reused by every input row, but the array is efficient only if many rows follow each tile: on a 256 × 256 array one isolated tile used by M rows takes M + 510 cycles, so utilisation is M ÷ (M + 510): 0.2% for one row, 28% for 200, 80% for 2048. Real designs overlap one tile's drain with the next tile's fill.

**The taxonomy.** Sze et al. (2017) sort accelerators by what each PE keeps in its local register file:

| Dataflow | Stays in the PE | Examples in Sze et al. |
|---|---|---|
| Weight stationary (WS) | Each weight | nn-X (neuFlow); the TPU's matrix unit is of this kind |
| Output stationary (OS) | Each partial sum, until finished | ShiDianNao and others |
| No local reuse (NLR) | Nothing: no register file; all data moves through the array and the global buffer | DianNao |
| Row stationary (RS) | A row of filter weights; input and partial-sum rows reused through the array | Eyeriss |

WS minimises the energy of reading weights, OS of reading and writing partial sums, NLR spends its area on a bigger global buffer, and RS tries to optimise all three. For C = A × B, WS pins B, OS pins C, and input stationary (by symmetry) pins A.

</details>

## Row stationary: built for convolutions

For convolutions, Eyeriss, a research accelerator, keeps one *row* of the filter in each PE and slides it along one row of the input. Each column of PEs adds its partial sums (running totals) into one output row. Filter rows, input rows and partial sums are all reused inside the array.

```figure
id: row-stationary-mapping
kind: interactive
what: A 3 × 3 filter (green), a 5 × 5 input (blue) and the 3 × 3 output (purple) beside a 3 × 3 set of PEs. PE(r, c) is labelled with the filter row it keeps and the input row it slides along (F1 on I1 and so on) and shows its three partial sums. Clicking a PE lights its filter row, input row and output row and spells out its one-row job and its column's sum; clicking a filter row lights a PE row, an input row a diagonal of PEs, and an output row a PE column.
teaches: In row stationary each PE does a one-row convolution; filter rows are reused across, input rows along diagonals, and partial sums add up down each column.
```

<details class="more"><summary>More detail: how row stationary compares, and Eyeriss</summary>

Sze et al. report a simulation of the convolution layers of AlexNet at batch size 16, with the same number of PEs (256) and the same total area for every dataflow. Row stationary used 1.4× to 2.5× less energy than the others, because WS and OS each save on one kind of data and lose on the other two. For the fully connected layers, where there is less reuse, RS was still 1.3× better at batch 16. These are simulation results under that study's energy model, not silicon measurements, and the ranking depends on the layer shapes.

Eyeriss has a 14 × 12 PE array and a 108 KB global buffer, and maps different layer shapes onto it by replicating and folding, switching off unused PEs. The Eyeriss v2 paper (Chen et al., 2019, 65 nm) notes that accelerators built for large networks often run compact networks poorly, because their layer shapes vary much more, and adds a flexible on-chip network to keep PEs busy.

</details>

## Big matrices are cut into tiles

A weight matrix bigger than the array is cut into array-sized tiles that run one after another. If its sides are not multiples of the array size, the last tiles are partly empty. A 600 × 600 matrix uses 61% of a 256 × 256 array, but only 34% of a 512 × 512 one.

```figure
id: tiling-600-on-256
kind: interactive
what: A weight matrix drawn to scale over a grid of 256 × 256 tiles and, beside it, over 512 × 512 tiles, with the unused part of each partial tile hatched and the width of the partial row and column labelled. The learner drags the orange corner of the matrix to change its shape; each drawing reports its tile passes and the share of array positions used (9 passes and 61% against 4 passes and 34% for 600 × 600).
teaches: How partly empty tiles waste array area when matrix sides do not divide the array size, and why a bigger array can lose on real layer shapes.
```

<details class="more"><summary>More detail: the formula, and the TPU's choice of 256 × 256</summary>

For a K × N weight matrix on an R × C array, **utilisation = K × N ÷ (ceil(K ÷ R) × R × ceil(N ÷ C) × C)**, where ceil rounds up.

A 600 × 600 matrix on 256 × 256 needs ceil(600 ÷ 256) = 3 tiles each way, 9 passes; their 9 × 65,536 = 589,824 positions hold 360,000 weights, 61%. On 512 × 512 it needs 4 passes, 4 × 262,144 = 1,048,576 positions, 34%, and each pass takes about four times as long. The TPU paper uses exactly this matrix, from one of its production LSTM (long short-term memory) networks: 9 steps and 18 µs on 256 × 256 against 4 steps and 32 µs on 512 × 512. Modelling its whole workload, it found performance "slightly degrades" at 512 × 512 for all its applications, and likens the effect to internal fragmentation of large memory pages.

</details>

## Inside the first TPU

Google's first TPU, in use since 2015, is a weight-stationary 256 × 256 array of 8-bit MACs at {{num:tpuv1.clock}}. Its peak is 65,536 MACs × 2 operations × 700 million cycles a second = 91.75 trillion operations per second, which the paper rounds to {{num:tpuv1.peak}}. Weights come down from DRAM; inputs stream in from a 24 MiB on-chip buffer.

```figure
id: tpu-matrix-unit-block
kind: interactive
what: A block diagram of the first TPU's compute path after the paper's Figure 1. DRAM weight memory (8 GiB, 34 GB/s) feeds a four-tile Weight FIFO that feeds the top of the 256 × 256 matrix unit; the 24 MiB Unified Buffer feeds its left side through 256-byte-wide paths; the bottom feeds 4 MiB of 32-bit accumulators (4096 × 256), then the activation unit, which writes back to the Unified Buffer. The learner drags an orange wavefront handle across the array to see when results reach the accumulators, and clicks any block for its size and role.
teaches: Where each operand lives, how it reaches the array, and how a weight-stationary unit is fed and drained.
```

<details class="more"><summary>More detail: the paper's numbers, how to read the diagram, and sparsity</summary>

| Item | Value (Jouppi et al., 2017; 28 nm) |
|---|---|
| Matrix unit | 256 × 256 = 65,536 MACs, 8-bit signed or unsigned integers |
| Clock | 700 MHz |
| Peak | 92 TOPS (65,536 × 2 × 700 MHz = 91.75 × 10<sup>12</sup>) |
| Accumulators | 4 MiB of 32-bit accumulators: 4096 sets of 256 |
| Weight tile | 64 KiB (256 × 256 × 1 byte), plus one more for double buffering; 256 cycles to shift a tile in |
| On-chip buffer | 24 MiB Unified Buffer, managed by software; 28 MiB of on-chip memory in all |
| Weight memory | 8 GiB of off-chip DRAM, behind a weight FIFO (first-in, first-out queue) four tiles deep |
| Instruction | MatrixMultiply takes a B × 256 input and a 256 × 256 weight tile, in B pipelined cycles |

The paper says data flows in from the left, weights are loaded from the top, and "a given 256-element multiply-accumulate operation moves through the matrix as a diagonal wavefront". The datapath is nearly two-thirds of the die, and control is 2%.

- **Accumulator count.** The paper chose 4096 because about 1350 operations per weight byte are needed to reach peak (the roofline's ridge point); it rounded up to 2048 and doubled that for double buffering.
- **Weight shifting.** Each tile is used for B cycles and the next takes 256 to shift in, so double buffering can only hide the shift if B is at least 256 (an inference from those numbers). The paper's counters show weight-shift cycles of 15.9% for MLP0 (a multilayer perceptron run at batch 200) and 0% for CNN0, a convolutional network.
- **No caches, no branch prediction, no out-of-order execution:** timing is predictable, which suits user-facing inference with strict 99th-percentile latency limits.
- **Utilisation.** Against the 92 TOPS peak, the six production networks reached 2.8 to 86 TOPS, and the array was active in 8% to 78% of cycles.

**Reading such a diagram.** Each box in the grid is a PE and each arrow is what moves every cycle. Find what does not move: a matrix drawn inside the boxes, or a register named W[k][n] or acc, names the dataflow. A staircase of delays at the edges is the staggered input, and its depth is the fill time. Buffers around the array (weight FIFO, Unified Buffer, accumulators) show where each operand comes from and goes. Arrow width times clock gives bandwidth: 256 bytes at 700 MHz is 179.2 GB/s from the buffer into the array.

**Sparsity.** The first TPU left out support for skipping zeros "for time-to-deploy reasons". Exploiting zeros needs index data and a way to pick the matching operands. NVIDIA's A100 (2020 whitepaper) supports one fixed pattern, 2:4 structured sparsity (two non-zeros in every four values); its weights compress "by almost 2x" and the Sparse Tensor Core "doubles math throughput by skipping the zeros", but the model must be pruned and fine-tuned to the pattern. Eyeriss v2 instead processes sparse weights and activations in a compressed format, at the price of a more complex array. Irregular sparsity costs control and wiring; structured sparsity moves the cost into the model.

</details>

## Common mistakes

- **Counting only the multiply-adds.** Fill and drain add M + N − 2 cycles to every pass, and partly empty tiles waste PEs. On small problems these can cost more than the maths.
- **Assuming a bigger array is faster.** A 600 × 600 matrix fills 61% of a 256 × 256 array but 34% of a 512 × 512 one.
- **Confusing the dataflow with the grid.** The same square grid can keep the weights, the outputs or the inputs still.
- **Reading the peak as achieved.** {{num:tpuv1.peak}} assumes every PE does a MAC every cycle.

## Check yourself

<details><summary>1. A 4 × 4 output-stationary array multiplies a 4 × 10 matrix by a 10 × 4 matrix. How many cycles does it take, and what is the utilisation?</summary>

T = K + M + N − 2 = 10 + 4 + 4 − 2 = 16 cycles. The MACs are 4 × 4 × 10 = 160 and the PE-cycles 16 × 16 = 256, so utilisation is 160 ÷ 256 = 62.5%, the same as K ÷ T = 10 ÷ 16.
</details>

<details><summary>2. In the 2 × 2 array, why does row 1 of A enter one cycle after row 0? What would go wrong without the delay?</summary>

B[0][0] reaches PE(1,0) only at cycle 1, after PE(0,0) passes it down. A[1][0] must arrive at the same cycle, so row 1 is held back by one. Without the delay, A[1][0] would reach PE(1,0) at cycle 0 and be multiplied by nothing (a zero), and every later pair in that row would be mismatched too.
</details>

<details><summary>3. A 1000 × 300 weight matrix runs on a 128 × 128 array. How many tile passes are needed, and what is the utilisation?</summary>

1000 ÷ 128 rounds up to 8 and 300 ÷ 128 to 3, so 24 passes covering 24 × 128 × 128 = 393,216 positions. The matrix has 300,000 weights: 300,000 ÷ 393,216 = 76.3%. The waste is in the last row of tiles (104 of 128 rows used) and the last column (44 of 128); the corner tile is only 28% full.
</details>

<details><summary>4. In the row-stationary drawing, which PEs use input row 3, and why does each need it?</summary>

PE(1,3), PE(2,2) and PE(3,1), along a diagonal. Each multiplies input row 3 by a different filter row for a different output row: filter row 1 for output row 3, filter row 2 for output row 2, filter row 3 for output row 1. Reading the row once and sharing it saves two reads from the buffer.
</details>

<details><summary>5. A weight-stationary array reads each weight tile once. Why does it still run poorly when only a few input rows use each tile?</summary>

Loading a tile and filling and draining the array take a fixed time per tile. With only a few input rows, the array spends most of its cycles on that overhead instead of MACs, so the weights are reused too few times to pay for loading them.
</details>

<details><summary>Challenge (uses More detail): 6. With Sze et al.'s relative energies, compare reading both operands of one MAC from the global buffer with reading them from the PE's own register file.</summary>

From the buffer: 2 × 6 = 12 units, twelve times the MAC. From the register file: 2 × 1 = 2 units. Keeping an operand in the PE saves up to 6× on that operand's access energy, which is what the stationary dataflows exploit. The ratios come from one design study, not general constants.
</details>

<details><summary>Challenge (uses More detail): 7. The first TPU receives a batch of 64 input rows per weight tile. Why is its array badly used, and what could a designer do?</summary>

Each tile is used for 64 cycles but the next takes 256 cycles to shift in, so even with double buffering the array computes at most 64 of every 256 cycles, 25%, before fill and drain. Options: a larger batch (if the latency limit allows), faster weight loading, a smaller array, or a dataflow that keeps the inputs still.
</details>

<details><summary>Challenge (uses More detail): 8. Why can 2:4 sparsity give a hardware speed-up, while unstructured sparsity at the same density is harder to exploit?</summary>

In 2:4, every group of four values has exactly two non-zeros, so the compressed data and its index have fixed sizes and a small multiplexer can pick the matching two inputs per group: the timing is predictable. With unstructured sparsity the work per PE varies, so the hardware needs more indexing and load balancing and utilisation drops. The price of 2:4 is pruning and fine-tuning the model to fit the pattern.
</details>

## Go deeper

**Run it.** Simulate the Verilog above with Icarus Verilog for the 2 × 2 and 3 × 3 cases and compare the waveforms with the cycle table. Then synthesise a 4 × 4 array of 8-bit PEs for an FPGA and count the DSP blocks it uses.

**Read.** Jouppi et al. (2017), Sections 2, 4 and 7 and Table 3. Sze et al. (2017), Section V-B on dataflows and Eyeriss. H. T. Kung, "Why Systolic Architectures?" (IEEE Computer, 1982), a classic introduction to the idea.

**Next:** the numerics chapter explains what the 8-bit multipliers and 32-bit accumulators mean for accuracy.
