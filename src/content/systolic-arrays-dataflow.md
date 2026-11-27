---
title: "Systolic arrays and dataflow: build a mini TPU"
summary: Why a grid of multiply-accumulate cells that pass data to their neighbours saves energy, how to step through one cycle by cycle, what weight-, output- and row-stationary dataflows keep still, and how the first TPU's matrix unit works.
level: advanced
minutes: 55
prerequisites: [ai-workloads-on-hardware, datapath-alu]
reviewed: 2026-11-27
sources:
  - In-Datacenter Performance Analysis of a Tensor Processing Unit (Jouppi et al., ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Efficient Processing of Deep Neural Networks, a Tutorial and Survey (Sze, Chen, Yang, Emer; Proceedings of the IEEE, 2017) | https://arxiv.org/abs/1703.09039
  - Learning both Weights and Connections for Efficient Neural Networks (Han et al., 2015; 45 nm energy table) | https://arxiv.org/abs/1506.02626
  - Eyeriss v2. A Flexible Accelerator for Emerging Deep Neural Networks on Mobile Devices (Chen et al., 2019) | https://arxiv.org/abs/1807.07928
  - NVIDIA A100 Tensor Core GPU Architecture whitepaper (2020; 2:4 structured sparsity) | https://images.nvidia.com/aem-dam/en-zz/Solutions/data-center/nvidia-ampere-architecture-whitepaper.pdf
---

## Why this matters

The matrix-multiply unit is the part of an AI chip that does the work, and a systolic array is the most widely copied way to build one. Google's first TPU put 65,536 multiply-accumulate (MAC) cells into one array. Its authors report that this array plus its memory made up most of the die and that control logic was 2%. Many accelerators since then use the same idea or a close relative, and the tensor cores in GPUs perform the same kind of small matrix multiply-accumulate.

To design or evaluate such a unit, you need to answer three questions that this chapter works through. Where does each operand come from and how many times is it reused? How long does a given matrix multiplication take on an array of a given size, including the time to fill and drain it? And what is kept still inside the array while other data moves past, since that choice sets the energy cost, the buffer sizes and which layers run well? The last part of the chapter shows how to build a small array in Verilog, which the course's FPGA work can then run.

## What you will be able to do

- Explain why data reuse in a local array cuts energy, using sourced energy figures.
- Trace a matrix multiplication through a 2 × 2 and a 3 × 3 systolic array cycle by cycle, and predict its latency and utilisation.
- Compute how many tile passes and how much utilisation a matrix of any size gets on an array of any size.
- Distinguish weight-stationary, output-stationary, no-local-reuse and row-stationary dataflows, and say what each moves.
- Describe the first-generation TPU's matrix unit from the published paper, and read a systolic-array diagram.

## Core ideas

### The energy argument

Arithmetic is cheap and moving data is expensive. Han et al. (2015), using a 45 nm CMOS energy table, give the following energy per operation on 32-bit values: integer add 0.1 pJ, integer multiply 3.1 pJ, floating-point multiply 3.7 pJ, a read from a 32 KB SRAM 5 pJ, and a read from off-chip DRAM 640 pJ. Memory access dominates: a DRAM read costs more than 170 floating-point multiplies at that node. The numbers are a snapshot of one old process node, and absolute values change with the process, but the ordering of the costs (register, then SRAM, then DRAM, each step an order of magnitude or two) has held up well enough that accelerator designers still plan around it.

Sze et al. (2017) show the same ordering as relative costs for a memory hierarchy of an accelerator, normalised to one MAC: a register file in the processing element costs about 1×, another processing element about 2×, a 100 to 500 kB global buffer about 6×, and DRAM about 200×. (The figure is from the Eyeriss line of work; the text I read does not give its process node, so treat the numbers as a ratio, not a measurement for a particular chip.) A MAC that reads both operands from the global buffer pays roughly twelve times the cost of the multiply for the reads alone. A MAC whose operands come from a neighbouring cell pays a small multiple.

The TPU paper states the design rule directly: "As reading a large SRAM uses much more power than arithmetic, the matrix unit uses systolic execution to save energy by reducing reads and writes of the Unified Buffer."

A matrix multiplication has plenty of reuse to exploit. In C = A × B with N × N matrices, each element of A is used in N products and each element of B in N products. A design that fetches both operands from the buffer for every MAC does 2N³ buffer reads. A systolic array that reads each element of A and B once from the buffer and passes them along does 2N² reads, N times fewer. For N = 256 that is a factor of 256.

### What a systolic array is

A **systolic array** is a regular grid of identical processing elements (PEs), each connected only to its neighbours. Data pulses through the grid in a fixed rhythm, like blood through the heart, which is where the name comes from. Each PE does one MAC per clock cycle on whatever arrives, stores a small amount of state, and passes data on to the next PE. There is no instruction fetch and no cache inside the array, and no data travels farther than one cell per cycle. Short, local wires and a uniform structure are what make large arrays practical to lay out and to clock fast.

The **processing element** in the simplest design contains a multiplier, an adder, an accumulator register and two pass-through registers. It does this each cycle:

- take the value arriving from the left (call it a) and the value arriving from above (call it b),
- compute acc ← acc + a × b,
- pass a to the right neighbour and b to the neighbour below, through registers.

This variant keeps the **output stationary**: the accumulator for one element of C sits in one PE for the whole computation.

### A 2 × 2 array, cycle by cycle

Compute C = A × B for A = [[1, 2], [3, 4]] and B = [[5, 6], [7, 8]]. The answer is C = [[19, 22], [43, 50]]. PE(i, j) is responsible for C[i][j] and needs the products A[i][k] × B[k][j] for k = 0 and 1.

Matrix A enters from the left, one row per array row, and B enters from the top, one column per array column. The timing has to be arranged so that A[i][k] and B[k][j] meet in PE(i, j). The trick is **skew**: row i of A is delayed by i cycles and column j of B by j cycles, so that A[i][k] reaches PE(i, j) at cycle i + j + k, and so does B[k][j]. The inputs at the edges and the accumulators after each cycle are as follows (I simulated this array with a script that also checks the result against a plain matrix multiplication).

| Cycle | A enters rows 0, 1 | B enters columns 0, 1 | acc after the cycle: PE(0,0), (0,1), (1,0), (1,1) |
|---|---|---|---|
| 0 | 1, 0 | 5, 0 | 5, 0, 0, 0 |
| 1 | 2, 3 | 7, 6 | 19, 6, 15, 0 |
| 2 | 0, 4 | 0, 8 | 19, 22, 43, 18 |
| 3 | 0, 0 | 0, 0 | 19, 22, 43, 50 |

At cycle 1, PE(0,0) receives 2 from the left and 7 from above and adds 14 to its 5, making 19, which is C[0][0] and is done. PE(0,1) receives the value 1 that PE(0,0) passed on at cycle 0, together with a new 6 from above, and so starts. PE(1,0) receives 3 from the left and the 5 that PE(0,0) passed down. The computation moves through the array as a diagonal wavefront. The whole multiplication takes 4 cycles for 8 MACs on 4 PEs, so the cells are busy for 8 of 16 PE-cycles: 50% utilisation.

```figure
id: systolic-2x2-trace
kind: animation
what: A 2 × 2 grid of PE boxes, each showing its accumulator, with arrows rightwards between PEs in a row (carrying A values) and downwards between PEs in a column (carrying B values). A step-through control advances cycles 0 to 3 of the table, highlighting the values on each arrow and the new accumulator in each PE. Skewed input queues are drawn on the left (A rows, row 1 delayed by one cycle) and on top (B columns, column 1 delayed by one cycle). Matrices A = [[1,2],[3,4]], B = [[5,6],[7,8]] are shown beside the array and C fills in as PEs finish.
teaches: How skewed inputs make the right operands meet in the right cell, how the wavefront crosses the array, and when each output is complete.
```

### Latency, fill, drain and utilisation

For an array with M rows and N columns that computes the product of an M × K matrix by a K × N matrix, with the output stationary, PE(i, j) does its K MACs at cycles i + j to i + j + K − 1. The last PE finishes at cycle (M − 1) + (N − 1) + (K − 1), so the total time is

**T = K + M + N − 2 cycles**

and the utilisation is the MAC count divided by the PE-cycles available:

**U = M × N × K / (M × N × T) = K / (K + M + N − 2)**

For the 2 × 2 example, K = 2, M = N = 2 gives T = 4 and U = 0.5. For a 3 × 3 array multiplying 3 × 3 matrices, T = 7 and the number of busy PEs in cycles 0 to 6 is 1, 3, 6, 7, 6, 3, 1: a triangle filling and then a triangle draining, adding up to the 27 MACs, so U = 27 / 63 = 43%. The **fill** and **drain** are the corner triangles. They cost a fixed number of cycles per pass, so a long dot product (large K) amortises them: with N = 3, K = 12 gives 75% and K = 192 gives 98%. For a 256 × 256 array, K = 256 gives 33% and K = 16384 gives 97%.

Two lessons follow. Small matrices waste a big array, and streaming a long sequence through without stopping, so that the next problem's wavefront follows the previous one, hides the fill and drain.

```figure
id: systolic-3x3-utilisation
kind: diagram
what: Seven small 3 × 3 grids in a row, one for each cycle 0 to 6 of a 3 × 3 output-stationary multiplication, with active PEs shaded. The shaded counts are 1, 3, 6, 7, 6, 3, 1 and form a diagonal band sweeping from the top-left to the bottom-right corner. Below, a bar chart of utilisation against K for a 3 × 3 array: 43% at K = 3, 75% at K = 12, 98% at K = 192.
teaches: Fill and drain create idle cells at the corners, and utilisation approaches 100% only when K is large compared with the array size.
```

### Weight-stationary arrays

The TPU keeps the **weights** still instead. A K × N tile of the weight matrix is loaded into the array so that PE(k, n) holds W[k][n]. The inputs stream in from the left: element A[m][k] enters array row k at cycle m + k (the skew again) and moves right across the array. Each PE multiplies the passing value by its stored weight and adds the result to a **partial sum** that arrives from the PE above and moves to the PE below. Finished results C[m][n] emerge from the bottom of column n.

This computes the same product, and I checked in simulation that the 3 × 3 case gives the same result in the same T = M + K + N − 2 cycles. What changes is what moves: the weights never move during the computation, the activations stream right, the partial sums stream down. The advantage is that the matrix whose reuse matters most in inference, the weights, is read from memory once per tile and reused for every row of input that follows. The cost is that the weights must be loaded first, and that the array computes efficiently only if many input rows follow each weight tile. For a 256 × 256 array and one weight tile, a batch of M input rows takes M + 510 cycles, so the utilisation of one isolated tile is M / (M + 510): 0.2% for one row, 28% for 200 rows, 80% for 2048 rows. A real design overlaps one tile's drain with the next tile's fill.

### Dataflow: what stays still

The choice of which operand stays in a PE is the **dataflow**. Sze et al. classify the dataflows of accelerator designs into four types, by the data type that they hold in a register file inside each PE so that it is read from there repeatedly:

| Dataflow | Stays in the PE | Moves through the array | Used by (examples in Sze et al.) |
|---|---|---|---|
| Weight stationary (WS) | Each weight | Inputs broadcast or streamed; partial sums accumulate across PEs | nn-X (neuFlow); the TPU's matrix unit is of this kind |
| Output stationary (OS) | Each partial sum, until the output is complete | Inputs streamed; weights broadcast | ShiDianNao and others |
| No local reuse (NLR) | Nothing; no register file in the PE | All three data types move through the array and the global buffer | DianNao, a design from UCLA |
| Row stationary (RS) | A row of filter weights; input and partial-sum rows are reused through the array | A 1-D convolution per PE; rows reused diagonally and partial sums summed vertically | Eyeriss |

Weight stationary minimises the energy of reading weights, output stationary minimises the energy of reading and writing partial sums, no local reuse spends its area on a larger global buffer instead of register files, and row stationary tries to optimise all three data types at once. By symmetry one can also keep the *inputs* still (input stationary) and stream the weights; Sze et al.'s taxonomy lists the four above.

The classification is about GEMM as much as convolution: in C = A × B, a weight-stationary array pins B, an output-stationary array pins C, and an input-stationary one pins A. Each choice makes one operand read once and reused many times, at the price of streaming the other two.

Sze et al. report a simulation that compared the dataflows on the convolution layers of AlexNet at batch size 16, with the same number of PEs (256) and the same total area for every design. Row stationary used 1.4× to 2.5× less energy than the others, because the weight-stationary and output-stationary designs each save on one data type and lose on the other two. This is a simulation result under that study's energy model and workload, not a measurement on silicon, and the ranking depends on the layer shapes. For the fully connected layers they find less difference, since there is little reuse to exploit: RS was still 1.3× better at batch 16.

A real accelerator is not rigid. Eyeriss, built for row stationary, has a 14 × 12 PE array and a 108 KB global buffer, and it maps different layer shapes onto the fixed array by replication and folding, clock-gating the unused PEs. The Eyeriss v2 paper (2019, 65 nm) observes that many accelerators designed for large networks do not perform well on compact networks, which have much more variation in layer shapes, and adds a flexible on-chip network (a hierarchical mesh) to improve utilisation.

```figure
id: dataflow-comparison
kind: diagram
what: Three side-by-side panels for the same C = A × B on a small array, labelled "weight stationary", "output stationary" and "input stationary". In each, the matrix kept in the PEs is drawn inside the grid in a solid colour, and the other two matrices are drawn as arrows streaming into the edges and out of the bottom or right. A caption under each panel lists what is read from the buffer once per tile and what is read once per MAC.
teaches: What each dataflow pins in place, what flows past, and why that changes which buffer is read how often.
```

### Tiling large matrices

A matrix larger than the array is cut into tiles that fit. Take a 600 × 600 weight matrix on a 256 × 256 array. It needs ceil(600 / 256) = 3 tiles in each direction, 9 tile passes in all, and the 9 × 256 × 256 = 589,824 weight positions hold 360,000 real weights, so utilisation is 61%. The TPU paper uses exactly this example, a 600 × 600 matrix from one of its production LSTMs, to explain why it did *not* build a bigger array: on a 512 × 512 unit the same matrix needs 4 passes, 4 × 512 × 512 = 1,048,576 positions for 360,000 weights, a utilisation of 34%, and each pass takes four times as long. The paper's estimate is 9 steps and 18 µs on the 256 × 256 unit against 4 steps and 32 µs on the larger one. The general formula for a K × N weight matrix on an R × C array is

**U = K × N / (ceil(K / R) × R × ceil(N / C) × C)**

Bigger arrays are better for big layers and worse for odd-sized ones. The TPU paper compares the options by modelling the production workload and finds that performance "slightly degrades" going from 256 × 256 to 512 × 512 for all its applications, which it likens to internal fragmentation in a page-based memory.

```figure
id: tiling-600-on-256
kind: diagram
what: A 600 × 600 square drawn to scale and overlaid with a grid of 256 × 256 tiles, 3 by 3, in which the first two rows and columns are full tiles and the last row and column are partial tiles (88 wide or tall, filled in a different colour for the wasted area). A second drawing shows the same matrix on 512 × 512 tiles, 2 by 2, with a larger wasted area. Labels give 9 passes, 61% utilisation for the first and 4 passes, 34% utilisation for the second.
teaches: How tile quantisation wastes array area when matrix dimensions do not divide the array size, and why a bigger array can lose on real layer shapes.
```

## The matrix unit of the first TPU

The TPU in the ISCA 2017 paper is a weight-stationary systolic design built for 8-bit integer inference. The following are the paper's reported facts, with its 28 nm process and the 2015 deployment.

| Item | Value (Jouppi et al., 2017) |
|---|---|
| Matrix unit | 256 × 256 = 65,536 MACs, 8-bit signed or unsigned integer operands |
| Clock | 700 MHz |
| Peak | 92 TOPS (computed: 65,536 × 2 × 700 MHz = 91.75 × 10<sup>12</sup>) |
| Accumulators | 4 MiB of 32-bit accumulators: 4096 sets of 256 values |
| Weight tile | 64 KiB (256 × 256 × 1 byte); one extra tile for double buffering; 256 cycles to shift a tile in |
| On-chip buffer | 24 MiB Unified Buffer (software-managed); 28 MiB of on-chip memory in total |
| Weight memory | 8 GiB of off-chip DRAM, with a four-tile-deep weight FIFO in front of the matrix unit |
| Instruction | MatrixMultiply multiplies a B × 256 input by a 256 × 256 constant weight tile and takes B pipelined cycles |

The weights move from DRAM through the weight FIFO into the array, while the activations stream from the Unified Buffer through the array and the 32-bit sums are collected in the accumulators, where the activation unit applies the non-linearity. The paper describes the wavefront in the same terms as above: data flows in from the left, weights are loaded from the top, and "a given 256-element multiply-accumulate operation moves through the matrix as a diagonal wavefront".

A few consequences follow from these numbers.

- **One row per cycle.** The matrix unit takes one 256-element input vector per cycle and produces one 256-element partial sum per cycle. At 700 MHz, that is the peak above.
- **Accumulator size comes from the roofline.** The paper picked 4096 accumulator sets because the number of operations needed per weight byte to reach peak (the ridge point) was about 1350, so it rounded up to 2048 and doubled it for double buffering.
- **Weight shifting versus batch size.** Each weight tile is used for as many cycles as the batch has rows B, and the next tile takes 256 cycles to shift in. By my inference, double buffering hides the shift only if B ≥ 256. The paper's counters are consistent with this: weight shift cycles are 15.9% of cycles for MLP0 (batch 200) and 0% for CNN0, whose convolution layers presumably reuse each weight tile across many spatial positions (my explanation).
- **Deterministic execution.** There are no caches, no branch prediction, no out-of-order execution. The paper argues this suits user-facing inference with 99th-percentile latency limits.

Utilisation was the real story: of the 92 TOPS peak, the six production networks achieved between 2.8 and 86 TOPS, and the paper's counters show the array was active in only 8% to 78% of cycles. The roofline chapter shows how these numbers fall out of the chip's memory bandwidth.

## Sparsity

The first TPU omitted sparse support ("for time-to-deploy reasons", with sparsity set as a high priority for future designs). Hardware that exploits zeros needs index metadata and a way to select the matching operands. NVIDIA's A100 (2020 whitepaper) supports one fixed pattern, 2:4 structured sparsity, in which two of every four consecutive values are non-zero. Because the pattern is regular, the weights are compressed for a reduction in storage and bandwidth "by almost 2x", and the Sparse Tensor Core "doubles math throughput by skipping the zeros". The cost is that the model has to be pruned and fine-tuned to the pattern, and the whitepaper's training-time benefit is described as an active research area. Eyeriss v2 takes the other route and processes sparse weights and activations in a compressed format, at the price of a more flexible, more complex array. The general point is that irregular sparsity costs control and wiring, and structured sparsity moves the cost into the model.

## Build a mini systolic array in Verilog

The array above is small enough to write in a few dozen lines. The processing element below is the output-stationary one from this chapter. The skewing of the inputs is done outside the array by the code that feeds it; each row of A is presented one cycle later than the row above, and the same for columns of B. The accumulator must be cleared before the first operand reaches a PE: hold `clear` high for a cycle with zero inputs before each new multiplication.

```systemverilog
module pe #(parameter int W = 8, parameter int ACC = 32) (
  input  logic clk,
  input  logic clear,
  input  logic signed [W-1:0]   a_in, b_in,
  output logic signed [W-1:0]   a_out, b_out,
  output logic signed [ACC-1:0] acc
);
  always_ff @(posedge clk) begin
    a_out <= a_in;               // pass A to the right
    b_out <= b_in;               // pass B downwards
    if (clear) acc <= '0;
    else       acc <= acc + a_in * b_in;
  end
endmodule

module sa #(parameter int N = 3, parameter int W = 8, parameter int ACC = 32) (
  input  logic clk,
  input  logic clear,
  input  logic signed [W-1:0]   a_left [N],   // row inputs, skewed by the caller
  input  logic signed [W-1:0]   b_top  [N],   // column inputs, skewed by the caller
  output logic signed [ACC-1:0] c [N][N]
);
  logic signed [W-1:0] a_wire [N][N+1];
  logic signed [W-1:0] b_wire [N+1][N];

  for (genvar i = 0; i < N; i++) begin : g_a
    assign a_wire[i][0] = a_left[i];
  end
  for (genvar j = 0; j < N; j++) begin : g_b
    assign b_wire[0][j] = b_top[j];
  end
  for (genvar i = 0; i < N; i++) begin : g_row
    for (genvar j = 0; j < N; j++) begin : g_col
      pe #(.W(W), .ACC(ACC)) u_pe (
        .clk(clk), .clear(clear),
        .a_in(a_wire[i][j]),   .b_in(b_wire[i][j]),
        .a_out(a_wire[i][j+1]), .b_out(b_wire[i+1][j]),
        .acc(c[i][j])
      );
    end
  end
endmodule
```

A testbench should apply the 2 × 2 example above (set `N = 2`), feed rows and columns with the skew from the table, wait K + M + N − 2 = 4 cycles, and compare `c` with [[19, 22], [43, 50]]. Then try N = 3 and compare against the cycle counts and busy-PE counts above. Extending it to a weight-stationary array means adding a weight register to the PE with a load control, passing a partial sum downwards instead of B, and reading the results from the bottom row.

## How to read a systolic-array or dataflow diagram

1. **Find the grid and the arrows.** Each box is a PE; arrows between boxes show what moves each cycle. Horizontal arrows usually carry one operand and vertical arrows the other or the partial sums. Arrows from the edge to the array are the inputs, and results leave from the side the partial sums flow to.
2. **Find what does not move.** A matrix drawn inside the boxes, or a register labelled with an index (W[k][n] or acc), is the stationary operand, and it names the dataflow.
3. **Look for the skew.** A staircase of delays at the edges, or diagonal lines across the array, is the timing that makes operands meet. Count the staircase steps to find the fill time.
4. **Read the memory boxes.** Buffers outside the array (weight FIFO, unified buffer, accumulators) with their sizes show where each operand comes from and goes back to. The TPU's block diagram has a Weight FIFO and Unified Buffer feeding the matrix unit, and the accumulators below it.
5. **Check the bandwidth.** Multiply the width of each arrow by the clock rate. The TPU's inputs are 256 bytes wide at 700 MHz, which is 179.2 GB/s from the buffer into the array.

On the TPU's diagram, weights enter at the top, data at the left, and the results at the bottom flow to the accumulators. Reading it with the steps above, the stationary object is the weight tile, the dataflow is weight stationary, and the staircase tells you that after loading a tile, the first output emerges roughly 256 cycles later.

```figure
id: tpu-matrix-unit-block
kind: diagram
what: A block diagram of the first-generation TPU's compute path in the style of the paper's Figure 1. DRAM weight memory (8 GiB, 34 GB/s) feeds a four-tile Weight FIFO that feeds the top of a 256 × 256 matrix unit; the 24 MiB Unified Buffer feeds the left side through 256-byte-wide paths; the bottom of the array feeds 4 MiB of 32-bit accumulators (4096 × 256), then the activation unit, which writes back to the Unified Buffer. Each arrow is labelled with its width, and the figure shows the diagonal wavefront inside the array.
teaches: Where each operand lives, how it reaches the array, and how a weight-stationary unit is fed and drained.
```

## Common mistakes

- **Counting only the array when estimating speed.** The fill and drain of K + M + N − 2 cycles, the weight-load time, and the tile quantisation can cost more than the MACs themselves for small problems.
- **Assuming a bigger array is always faster.** The TPU paper's 512 × 512 option was slower on its own workload because of fragmentation, and a bigger array needs a bigger batch to keep busy.
- **Confusing the dataflow with the array shape.** A square grid of MACs can run weight-, output- or input-stationary. The dataflow is the plan for what stays in each PE and what moves, not the geometry.
- **Calling every peak number achieved.** The TPU's peak was 92 TOPS, and its production networks ran at 2.8 to 86 TOPS.
- **Quoting a dataflow's energy advantage without its conditions.** The 1.4× to 2.5× figure is from a simulation of AlexNet convolution layers at batch 16 with a fixed area and 256 PEs.
- **Forgetting accumulator width.** Products of 8-bit operands are 16 bits and their sums over hundreds of terms need 32 bits or the accumulator overflows. The next chapter covers this.

## Check yourself

<details><summary>1. A 4 × 4 output-stationary array multiplies a 4 × 10 matrix by a 10 × 4 matrix. How many cycles does it take, and what is the utilisation?</summary>

T = K + M + N − 2 = 10 + 4 + 4 − 2 = 16 cycles. The MACs are 4 × 4 × 10 = 160, and the PE-cycles are 16 × 16 = 256, so the utilisation is 160 / 256 = 62.5%. Check with U = K / (K + M + N − 2) = 10 / 16.
</details>

<details><summary>2. A weight matrix of 1000 × 300 is run on a 128 × 128 array. How many tile passes are needed and what is the utilisation?</summary>

ceil(1000 / 128) = 8 and ceil(300 / 128) = 3, so 24 passes covering 24 × 128 × 128 = 393,216 positions. The matrix has 300,000 weights, so utilisation is 300,000 / 393,216 = 76.3%. The waste is in the last row of tiles (1000 − 7 × 128 = 104 of 128 rows used) and the last column of tiles (300 − 2 × 128 = 44 of 128 columns used), and the corner tile is the emptiest: 104 × 44 of its 128 × 128 positions hold weights, 28%.
</details>

<details><summary>3. In the energy model quoted from Sze et al. (register file 1×, global buffer 6×, DRAM 200× a MAC), compare the cost of reading both operands for one MAC from the global buffer with reading them from the PE's own register file.</summary>

From the buffer: 2 × 6 = 12 units of energy per MAC for the reads, 12× the cost of the MAC itself. From the register file: 2 × 1 = 2 units, twice the MAC cost. Keeping an operand in the PE and reusing it therefore saves up to 6× on that operand's access energy, and this is what the weight-stationary and row-stationary dataflows exploit. The energies are relative and from a particular design study, not general constants.
</details>

<details><summary>4. A weight-stationary 256 × 256 array receives a batch of 64 input rows per weight tile. Why is it badly utilised, and what can the designer do?</summary>

Each tile is used for 64 cycles but takes 256 cycles to shift in. The array computes for 64 cycles and then waits for the next tile (even with double buffering, the shift is longer than the compute), so utilisation is at most 64 / 256 = 25% before any fill and drain. The designer can raise the batch (but latency limits may forbid it, as in the TPU paper's 7 ms limit), widen the paths that load weights, use a smaller array, or choose a dataflow that keeps the activations still instead.
</details>

<details><summary>5. Why can a sparse pattern such as 2:4 give a hardware speed-up, while arbitrary unstructured sparsity at the same density is harder to exploit?</summary>

In 2:4 sparsity, every group of four values has exactly two non-zeros, so the compressed data has a fixed size, the metadata has a fixed format, and a small multiplexer can pick the matching two activations per group, so the Tensor Core can be built with predictable timing. With unstructured sparsity, groups hold varying numbers of non-zeros, so the work per PE becomes irregular, the hardware needs more indexing and load balancing, and utilisation drops. The price of 2:4 is that the model must be trained or fine-tuned to fit the pattern.
</details>

## Go deeper

**Run the Verilog.** Write the testbench described above, simulate the 2 × 2 and 3 × 3 cases with a free simulator, and compare the waveforms with the cycle table in this chapter. Then synthesise a 4 × 4 array of 8-bit PEs for an FPGA and see how many DSP blocks it uses. The FPGA chapters of this course show the flow.

**Change the dataflow.** Rewrite the PE as weight-stationary and count how the cycle count and register count change. Then write a short script that computes, for a given array size and layer shape, the tile passes, utilisation and buffer reads for each dataflow.

**Read.** The TPU paper by Jouppi et al. is the best case study in the field: read Sections 2 and 4 and Table 3. Section VI of the Sze, Chen, Yang and Emer tutorial covers the dataflow taxonomy and the Eyeriss row-stationary design in depth. For the history, look up H. T. Kung's article "Why Systolic Architectures?" (IEEE Computer, 1982), which the TPU paper traces its design to through its own references.

**Where this goes next.** The numerics chapter explains what the 8-bit multipliers and 32-bit accumulators in the array mean for accuracy. The memory chapter covers the DRAM and on-chip buffers that feed the array, and the design chapter at the end of this part uses the formulas here to size a matrix unit.
