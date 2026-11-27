---
title: Caches and the memory hierarchy
summary: Why processors have a hierarchy of memories, how a cache finds a line (tag, index, offset), the three kinds of misses, write policies, AMAT, and how access patterns and tiling create locality, including why AI accelerators use software-managed scratchpads.
level: advanced
minutes: 70
prerequisites: [pipelining-hazards, memory-sram-dram]
reviewed: 2026-11-27
sources:
  - Intel 64 and IA-32 Architectures Optimization Reference Manual, Volume 1 (order number 248966-049, January 2024), Table 2-14 (Skylake client cache parameters) and Table 2-7 (Ice Lake client) | https://cdrdv2-public.intel.com/814198/248966-Optimization-Reference-Manual-V1-049.pdf
  - Wei Wang, Cache Designs (lecture slides: placement, AMAT, the three kinds of miss, replacement and write policies) | https://wwang.github.io/teaching/slides/Comp_Arch/Cache_Designs.pdf
  - Anton Burtsev, 250P Computer Systems Architecture, Lecture 10 Caches (University of Utah) | https://users.cs.utah.edu/~aburtsev/250P/lectures/lecture10-caches/lecture10-caches.pdf
  - Jouppi et al., In-Datacenter Performance Analysis of a Tensor Processing Unit, ISCA 2017 (arXiv 1704.04760) | https://arxiv.org/pdf/1704.04760
  - NVIDIA CUDA C++ Best Practices Guide, version 13.5 (shared memory as a user-managed cache) | https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html
  - The RISC-V Instruction Set Manual, Volume I (Unprivileged), document version 20261126, sections 4.15 (Zic64b), 4.20 (cache-management operations) and Table 4 (HINTs) | https://github.com/riscv/riscv-isa-manual
  - Valgrind Cachegrind manual (cache simulation events and annotation) | https://valgrind.org/docs/manual/cg-manual.html
---

## Why this matters

In the pipeline chapter, memory was an idealisation: instruction fetch and data access each took one cycle. Real main memory does not work that way. A DRAM access, as seen from a processor core, takes on the order of a hundred nanoseconds on many systems (a rule of thumb, which you will measure yourself below), while the core can start a new instruction every fraction of a nanosecond. Memory is also where a processor spends much of its energy. The fix is a **hierarchy**: a small, fast memory close to the core that holds copies of the data most likely to be needed next, backed by larger, slower ones. A **cache** is such a memory that fills and evicts automatically, with no help from the program.

For AI hardware, this chapter explains a design choice that separates accelerators from CPUs. The Google TPU paper (2017) describes a chip with a 24 MiB Unified Buffer that is part of "28 MiB software-managed on-chip memory" and says the chip has none of the CPU features it lists, among them "caches" and "speculative prefetching". NVIDIA's CUDA guide describes GPU shared memory as on-chip, with much higher bandwidth and lower latency than global memory, and as usable as a "user-managed cache". Both choices replace automatic caching with memory that software controls, because in a neural-network kernel the programmer or compiler knows in advance which data will be reused. The technique that exploits this, **tiling**, is the same locality idea that makes caches work, applied by software. To judge those designs you first need to know what a cache does and what it costs.

## What you will be able to do

- Split an address into tag, index and offset for any cache geometry, and compute how many bits of tag storage a cache needs.
- Trace an access sequence through direct-mapped, set-associative and fully associative caches, and classify each miss as compulsory, capacity or conflict.
- Compare write-through with write-back and write-allocate with no-write-allocate by counting memory traffic.
- Compute average memory access time (AMAT) for one and for several cache levels, and turn miss rates into a CPI penalty.
- Predict which loop order and tile size will behave well in a cache, and explain why accelerators use scratchpads.
- Read a cache block diagram and a cache-miss profile.

## Core ideas

### Locality and the hierarchy

Programs do not access memory at random. Two patterns make caches work:

- **Temporal locality:** an address used now will probably be used again soon (a loop counter, the instructions of a loop body).
- **Spatial locality:** addresses near one just used will probably be used soon (the next element of an array, the next instruction).

A hierarchy exploits both. Hardware keeps a copy of recently used data in a small fast memory (temporal), and brings in a whole block of neighbouring bytes at a time instead of one word (spatial). The memories at each level, from the processor outward, are registers, one or more levels of SRAM cache, and DRAM main memory. Each level is larger, slower and cheaper per bit than the one above it. Smaller SRAM is faster because of shorter wires and fewer entries to search, which is why you cannot simply make the L1 cache big.

Documented numbers for one real core show the shape. In Intel's Optimization Reference Manual (January 2024 edition), the Skylake client microarchitecture has a 32 KB, 8-way first-level data cache with 64-byte lines and a fastest latency of 4 cycles; a 256 KB, 4-way second-level cache at 12 cycles; and a third-level cache of up to 2 MB per core and up to 16 ways at 44 cycles. The same manual gives a later core (Ice Lake client) a 48 KB, 8-way L1 data cache at 5 cycles and a 512 KB, 8-way L2 at 13 cycles. These figures are specific to those cores and generations, and they change from one generation to the next. The ratios are the lesson: each level is roughly 3 to 4 times slower than the one before, and main memory is much further out.

You can measure the hierarchy on your own machine with a **pointer-chasing** loop: build a linked list through a buffer in random order, so each load depends on the previous one and neither hardware prefetching nor out-of-order overlap can hide the latency, then time loads while growing the buffer. The program is in the "Go deeper" section; I compiled it with clang and ran it on one laptop-class machine in 2026 and got these latencies (they will differ on yours, and run-to-run noise is a few percent):

| Buffer size | Time per dependent load |
|---|---|
| 4 KiB to 64 KiB | about 1 ns |
| 256 KiB | about 4 ns |
| 1 MiB | about 6 ns |
| 4 MiB | about 8 ns |
| 16 MiB | about 32 ns |
| 64 MiB | about 102 ns |
| 256 MiB | about 120 ns |

The steps appear where the buffer outgrows a level: about 1 ns while it fits in the L1 cache, then a few nanoseconds, then more than 100 ns once it is far larger than any cache. The span from L1 to DRAM is about two orders of magnitude, in line with the rule of thumb above.

```figure
id: memory-hierarchy-latency
kind: plot
what: A log-log plot with buffer size on the x axis (4 KiB to 256 MiB, log scale) and time per dependent load on the y axis (0.5 ns to 200 ns, log scale), showing the nine measured points from the pointer-chasing table as a stepped curve with a flat part near 1 ns at small sizes and a rise to about 120 ns. A vertical dashed line and label mark where each cache level might end, with the label "boundaries depend on the machine". To the right, a small table gives the Skylake client documented latencies (L1 4 cycles, L2 12 cycles, L3 44 cycles) for comparison.
teaches: That latency rises in steps as the working set outgrows each cache level, with about two orders of magnitude between the L1 and DRAM.
```

### What a cache stores: lines, tags and the address split

A cache does not store individual bytes. It stores **lines** (also called blocks), fixed-size chunks of consecutive memory, commonly 64 bytes. The RISC-V manual has an extension, Zic64b, which says that if present, cache blocks must be 64 bytes in size and naturally aligned. A line is always loaded from, and written back to, an address that is a multiple of the line size.

To find a line, the cache splits a memory address into three fields, from the least significant end:

- The **offset** selects a byte within the line: log<sub>2</sub>(line size) bits.
- The **index** selects which place in the cache to look: log<sub>2</sub>(number of sets) bits.
- The **tag** is the remaining high bits. It is stored with the line, to say which of the many memory blocks that map to this place is currently held there.

Each line also has a **valid bit**, to say it holds real data (all lines are invalid after reset). A lookup reads the entry at the index, compares its stored tag with the address's tag, and checks the valid bit. If the tag matches and the line is valid, it is a **hit**, and the offset selects the bytes. Otherwise it is a **miss**, and the line is fetched from the next level.

### Placement: direct-mapped, set-associative, fully associative

Where may a given memory block live?

- **Direct-mapped:** exactly one place, chosen by the index. One tag comparison per lookup. Cheap and fast, but two blocks with the same index keep evicting each other.
- **Fully associative:** anywhere in the cache. A lookup compares the tag with every line at once, so it needs one comparator per line. There is no index (zero index bits).
- **Set-associative:** the cache is divided into **sets** of *w* lines (*w* **ways**). The index selects a set, and the block may live in any of its *w* ways. A lookup does *w* tag comparisons in parallel. This is the compromise used in practice: the Skylake L1 data cache above is 8-way.

The number of sets is capacity ÷ (line size × ways). Direct-mapped is the case w = 1 and fully associative is the case with a single set.

Worked address splits (computed with a script, 32-bit addresses unless stated):

| Cache | Sets | Offset bits | Index bits | Tag bits |
|---|---|---|---|---|
| Skylake L1D: 32 KiB, 8-way, 64 B lines | 64 | 6 | 6 | 20 |
| 4 KiB, direct-mapped, 16 B lines | 256 | 4 | 8 | 20 |
| 4 KiB, 2-way, 16 B lines | 128 | 4 | 7 | 21 |
| 4 KiB, 4-way, 16 B lines | 64 | 4 | 6 | 22 |
| 4 KiB, fully associative, 16 B lines | 1 | 4 | 0 | 28 |

Doubling the ways halves the sets and moves one bit from the index to the tag. Take the address 0x12345678 in the Skylake-style L1D: the low 6 bits of 0x678 (0110 0111 1000) are 111000 = 56, the offset; the next 6 bits are 011001 = 25, the index; and the rest, 0x12345, is the tag.

Tags are overhead. In the 32 KiB, 8-way cache there are 32768 / 64 = 512 lines, each storing 512 bits of data plus a valid bit and a 20-bit tag (32-bit addresses), so the tag and valid bits add 21 / 512 = 4.1 % to the data array. With 48-bit physical addresses the tag is 36 bits and the overhead is 37 / 512 = 7.2 %. (This counts only the valid and tag bits; real caches also store replacement state, dirty bits and error-correction codes.) A software-managed scratchpad of the same capacity has no tags at all, and does not need the parallel comparators either.

```figure
id: cache-address-breakdown
kind: diagram
what: A 32-bit address drawn as a bar split into tag (bits 31 to 12, 20 bits), index (bits 11 to 6, 6 bits) and offset (bits 5 to 0, 6 bits) for the 32 KiB 8-way 64 B cache, with the example 0x12345678 written in binary under it and the fields labelled tag 0x12345, index 25, offset 56. Below it, three smaller bars for the 4 KiB cache at 1, 2 and 4 ways and fully associative, showing the index shrinking and the tag growing one bit per doubling of the ways, aligned so that the offset field is in the same place in all.
teaches: How the same address is split differently for different cache geometries, and how associativity trades index bits for tag bits.
```

```figure
id: set-associative-cache-block-diagram
kind: schematic
what: A 4-way set-associative cache lookup. The address is split at the top into tag, index and offset. The index feeds a row decoder that selects one set in a tag array and a data array, each drawn as four columns (ways 0 to 3). For each way, a comparator compares the stored tag with the address tag and ANDs the result with that way's valid bit, giving four hit signals. A 4-to-1 multiplexer driven by those hit signals (through an encoder) picks the data of the matching way, and a second multiplexer driven by the offset picks the word within the 64-byte line. The OR of the four hit signals is the cache hit output. Hit and miss paths are marked, with the miss path going to the next level.
teaches: That a set-associative lookup reads all ways of one set in parallel, compares every tag at once and selects the data of the way that matches.
```

### Misses: the three Cs

A miss is classified by its cause (a standard model, due to Hill):

- **Compulsory** (cold) misses: the first access to a block. No cache of any size avoids these, except by fetching ahead (prefetching).
- **Capacity** misses: the working set is larger than the cache, so a block was evicted and then needed again. A fully associative cache of the same size would also miss.
- **Conflict** misses: the cache has room, but too many blocks map to the same set. A fully associative cache of the same size would have hit.

Take the 64-byte cache with 16-byte lines (4 lines) and the sequence of 14 word loads below, in which four distinct blocks (0x00, 0x40, 0x80, 0xC0) all map to set 0 of the direct-mapped and 2-way versions. C is a compulsory miss, X a conflict miss and H a hit (script output):

| # | Address | Direct-mapped (4 sets) | 2-way (2 sets) | Fully associative |
|---|---|---|---|---|
| 1 | 0x00 | C | C | C |
| 2 | 0x04 | H | H | H |
| 3 | 0x08 | H | H | H |
| 4 | 0x0C | H | H | H |
| 5 | 0x40 | C | C | C |
| 6 | 0x00 | X | H | H |
| 7 | 0x44 | X | H | H |
| 8 | 0x04 | X | H | H |
| 9 | 0x80 | C | C | C |
| 10 | 0x40 | X | X | H |
| 11 | 0x00 | X | X | H |
| 12 | 0xC0 | C | C | C |
| 13 | 0x00 | X | H | H |
| 14 | 0x40 | X | X | H |
| | **Hits / misses** | 3 / 11 | 7 / 7 | 10 / 4 |

The first access to each 16-byte block misses once (spatial locality gives the three hits right after it), and all four caches have the same 4 compulsory misses. The direct-mapped cache has 7 conflict misses, the 2-way cache 3, and the fully associative cache none. Higher associativity removes conflict misses. A capacity miss needs more distinct blocks than lines: cycle through 5 blocks twice with a 4-line fully associative LRU cache and the second pass is five capacity misses, because each block is evicted just before it is needed again.

### Replacement

When a set is full, the cache must choose a victim. **LRU** (least recently used) evicts the line unused for the longest time. Exact LRU for 8 ways must track the order of 8 lines, 8! = 40,320 possibilities, which takes 16 bits per set (log<sub>2</sub> 40,320 = 15.3), so hardware often uses **pseudo-LRU** (a binary tree of 7 bits for 8 ways), **random**, or **FIFO**. For direct-mapped caches there is no choice to make.

### Writes

A store changes data that the next level also holds. Two decisions determine what happens:

- **Write-through** sends every store to the next level as well as updating the cache. **Write-back** updates only the cache, marks the line **dirty** (one extra bit per line) and writes it back when it is evicted.
- On a store miss, **write-allocate** fetches the line into the cache first and then writes it; **no-write-allocate** sends the store to memory and leaves the cache unchanged.

Common pairings are write-back with write-allocate (the Skylake L1D table above lists its update policy as write-back) and write-through with no-write-allocate. Count the traffic for a loop that stores to the same word 100 times, then reads another address that maps to the same line and evicts it (a script counted this):

| Policy | Memory reads | Memory writes |
|---|---|---|
| Write-through, no-write-allocate | 1 | 100 |
| Write-through, write-allocate | 2 | 100 |
| Write-back, write-allocate | 2 | 1 |

Write-back turns 100 stores into one line write-back and one initial fill. Write-through is simpler (no dirty bits, and memory is always up to date) but sends every store out.

### Average memory access time

**AMAT** is the average time of one memory access:

AMAT = hit time + miss rate × miss penalty

where the miss penalty is the extra time to get the data from the next level. For several levels, the penalty of one level is the AMAT of the next, using the **local** miss rate (misses at that level divided by the accesses that reach it). The **global** miss rate is misses divided by all accesses from the processor, and equals the product of the local rates along the way.

With an L1 hit time of 4 cycles, an L1 miss rate of 5 % and a memory access of 200 cycles, an L1-only system has AMAT = 4 + 0.05 × 200 = **14.0 cycles**. Adding an L2 with a 14-cycle hit time and a local miss rate of 20 % gives AMAT = 4 + 0.05 × (14 + 0.20 × 200) = 4 + 0.05 × 54 = **6.7 cycles**. The L2 has a global miss rate of 0.05 × 0.20 = 1 %. These miss rates and the 200-cycle memory time are assumptions for the example, and the 4-cycle hit time is the Skylake L1D figure.

With the Skylake client latencies from the manual (4, 12, 44 cycles), assumed local miss rates of 5 % (L1), 40 % (L2) and 50 % (L3) and a 200-cycle memory access: AMAT = 4 + 0.05 × (12 + 0.40 × (44 + 0.50 × 200)) = 4 + 0.05 × (12 + 0.40 × 144) = 4 + 0.05 × 69.6 = **7.48 cycles**.

### Cache misses in the pipeline

A miss in an in-order pipeline stalls it, as a load-use hazard does, but for the whole miss penalty. Take the pipeline of the previous chapter, whose base CPI was 1.32 with its assumed instruction mix (30 % loads and stores). Add assumed miss rates of 2 % for instruction fetches and 5 % for data accesses, with a 20-cycle penalty (an L2 hit, say). Instruction fetch happens every instruction, so it adds 1.0 × 0.02 × 20 = 0.40 cycles per instruction. Data accesses happen for 0.30 of the instructions, so they add 0.30 × 0.05 × 20 = 0.30. The CPI becomes 1.32 + 0.40 + 0.30 = **2.02**, which is 1.53 times slower than with perfect memory. Even a 2 % to 5 % miss rate costs half the performance, and a miss that goes all the way to DRAM costs far more. This is why out-of-order cores, prefetchers and non-blocking caches (modern-CPU chapter) exist: they overlap miss time with useful work.

### Access patterns, prefetching and tiling

How a program walks through memory decides its miss rate more than the cache parameters do. Take a 1024 × 1024 matrix of 4-byte integers stored row by row (row-major), summed by two loop orders. Row order visits consecutive addresses. Column order jumps by a row, 4096 bytes, between accesses. I simulated the 32 KiB, 8-way, 64-byte-line LRU cache (the Skylake L1D geometry) on the two address streams:

| Loop order | Accesses | Misses | Miss rate |
|---|---|---|---|
| Row order | 1,048,576 | 65,536 | 6.25 % |
| Column order | 1,048,576 | 1,048,576 | 100 % |

Row order misses once per 64-byte line, which holds 16 integers: 1 / 16 = 6.25 %, the compulsory minimum, so spatial locality is perfect. Column order misses every time, for two reasons. Each access is in a different line, so nothing is reused within a line before the loop moves on. Worse, the stride of 4096 bytes puts every access in the same set: the 64 sets are selected by address bits 11 to 6, and adding 4096 changes only bit 12 and above, so all 1024 rows map to the same set, which has only 8 ways. This is a **conflict miss** pattern caused by a power-of-two stride.

The same effect shows up in real timing. Summing a 4096 × 4096 integer matrix (64 MiB) in C in the two orders on one machine took 0.005 s in row order and 0.052 to 0.055 s in column order, a ratio of 10.9 to 11.5 in two runs. The program computes the same sum in both cases. (This is a measurement on one machine, not a law.)

```c
/* sum a N x N int matrix stored row by row; N = 4096; array a, sums sum_rows and sum_cols */
for (int i = 0; i < N; i++)          /* row order: consecutive addresses */
    for (int j = 0; j < N; j++)
        sum_rows += a[(size_t)i * N + j];

for (int j = 0; j < N; j++)          /* column order: stride of N * 4 bytes */
    for (int i = 0; i < N; i++)
        sum_cols += a[(size_t)i * N + j];
```

**Tiling** (also called blocking) restructures a loop nest so that it works on a small block that fits in the cache and reuses it fully before moving on. A matrix transpose B[j][i] = A[i][j] reads A along rows but writes B along columns. With the same 32 KiB cache, the 1024 × 1024 matrices and a write-back, write-allocate policy, the simulation gave:

| Version | Accesses | Misses | Miss rate |
|---|---|---|---|
| Naive loops, row width 1024 | 2,097,152 | 1,114,112 | 53.12 % |
| Tiled 16 × 16, row width 1024 | 2,097,152 | 1,114,112 | 53.12 % |
| Tiled 16 × 16, row width padded to 1040 | 2,097,152 | 131,072 | 6.25 % |

The last row reaches the compulsory minimum (two matrices of 65,536 lines each, 131,072 misses). The second row is the surprise: tiling alone did nothing, because the 16 rows of a tile are 4096 bytes apart and fall into one 8-way set, so the tile cannot stay in the cache. Padding each row by 16 integers (one line) shifts successive rows to successive sets, and then the tile fits. Tiling creates locality only if the tile really fits in the cache the hardware has.

**Prefetching** brings lines in before they are requested. Hardware prefetchers detect sequential or strided streams, and software can help: the RISC-V Zicbop extension defines cache-block prefetch instructions (PREFETCH.R, PREFETCH.W and PREFETCH.I). They are HINTs, encoded as `ori` instructions with rd = x0, so a core without the extension executes them as an `ori` that writes nothing and has no effect. A prefetch helps only when it is early enough to hide the latency and does not evict lines still needed.

### Caches versus scratchpads in AI hardware

A cache gives you locality without asking: the program is unchanged. The costs are the tag and comparator hardware (4 % to 7 % of the data array in the example above, plus the comparators and replacement state), latency that varies with hits and misses, and behaviour the programmer cannot predict, such as the power-of-two conflict above. A **scratchpad** is an on-chip SRAM that software addresses directly: software decides what goes in and when (usually with a DMA engine that copies blocks from DRAM), so there are no tags, no misses and a fixed access time. The TPU paper puts the case for determinism directly: the chip has none of the "time-varying optimizations of CPUs and GPUs (caches, out-of-order execution, multithreading, multiprocessing, prefetching, ...) that help average throughput more than guaranteed latency." GPUs use both: automatic caches, and shared memory that the programmer manages as a "user-managed cache".

Neural-network kernels suit scratchpads because the access pattern is known in advance: the loop nest of a matrix multiply is fixed. The tile size is then a software choice, and the benefit is computable. For C = A × B with N × N matrices, if every multiply-accumulate fetched both operands from main memory there would be 2N³ loads. Keep a T × T tile of C resident, and for each of the N / T steps along the shared dimension load a T × T tile of A and of B: 2T² loads per step, 2T² × N / T = 2NT per C tile, and (N / T)² C tiles, so **2N³ / T** loads in total, a factor T fewer (ignoring the N² traffic for C itself). For N = 4096 and T = 64, that is 137,438,953,472 loads against 2,147,483,648. The price is capacity: the three tiles need 3T² elements, which is 3 × 64² × 4 bytes = 48 KiB in fp32. The roofline chapter formalises this as arithmetic intensity, and the AI-workload and memory-system chapters return to it.

```figure
id: tiled-matmul-reuse
kind: diagram
what: Three N x N matrices A, B and C drawn as squares. In C, one T x T tile is highlighted (the "resident" tile). In A, the T-row band belonging to that C tile is shaded, with one T x T tile highlighted and an arrow showing it moves left to right along the shared dimension K in steps of T; in B, the matching T-column band is shaded and one T x T tile highlighted moving top to bottom. A side box lists the arithmetic: loads per step 2T^2, steps N/T, tiles (N/T)^2, total 2N^3/T, with the numbers N = 4096, T = 64 filled in (2,147,483,648 loads versus 137,438,953,472 without reuse), and the on-chip footprint 3T^2 elements = 48 KiB in fp32.
teaches: How a tile held on-chip cuts main-memory traffic by a factor of T, and what capacity that needs.
```

## How to read a cache block diagram

1. **Find the address at the top** and its split into tag, index and offset, with bit ranges. Check that the three widths add up to the address width, and that index = log<sub>2</sub>(sets), offset = log<sub>2</sub>(line size).
2. **Follow the index to the arrays.** The tag array and the data array are usually drawn side by side, each as *w* columns for a *w*-way cache and as many rows as there are sets. A decoder selects one row of both.
3. **Look at the comparators.** One comparator per way compares the stored tag with the address tag; the output is ANDed with the valid bit. A direct-mapped cache has one comparator and a fully associative cache has one per line.
4. **Follow the data out.** The hit signals select a way (a multiplexer), and the offset selects the word in the line (another multiplexer). The OR of the hit signals is the cache's hit output. Everything on the miss path (the request to the next level, the choice of a victim, the write-back of a dirty line) is drawn separately, usually as a state machine or a box labelled "refill".
5. **Check the labels for policy:** the replacement bits next to each set, the dirty bit next to the valid bit, and any write buffer on the path to the next level.

## How to read a cache-miss profile

Cache profilers (Valgrind's Cachegrind is one, and is documented in the sources) simulate a configurable cache, with the L1 instruction, L1 data and last-level caches set by size, associativity and line size, and report events per function and per source line. Its event names include `Ir` (instructions executed), `Dr` and `Dw` (data reads and writes), and `D1mr` and `D1mw` (L1 data read and write misses), with `DLmr` and `DLmw` for last-level misses. The annotated output has the counts next to each source line. The numbers below are what such a report would look like for the two loops above, with N = 1024 and the 32 KiB, 8-way, 64 B cache. They come from my own simulator, not from running Valgrind:

```text
       Dr      D1mr
1,048,576    65,536   sum_rows += a[i*N + j];   /* row order */
1,048,576 1,048,576   sum_cols += a[i*N + j];   /* column order */
```

Read it in this order. First, the **miss rate** per line: D1mr / Dr = 6.25 % and 100 %. Second, the **total cost**: multiply the misses by the penalty of the next level, so 1,048,576 misses at 12 cycles (an L2 hit) is 12.6 million stall cycles for the column loop, against 0.79 million for the row loop. Third, **ask which of the three Cs is responsible**: a miss rate equal to 1 / (accesses per line) means compulsory misses that only prefetching can hide; a rate that jumps when the data size crosses the cache size means capacity, which tiling fixes; a rate that is high even for small data, or changes sharply with a power-of-two size, means conflicts, which padding or changing the layout fixes. Fourth, check whether the hot lines are the ones you expect, because a profile whose worst line is not in your inner loop points to something else, such as data structure layout.

## Common mistakes

- **Treating the offset, index and tag widths as independent.** They must sum to the address width, and the index width follows from capacity, line size and ways.
- **Using the global miss rate where AMAT needs the local one.** The penalty of L1 includes the L2 hit time plus L2's local miss rate times the memory time.
- **Assuming bigger always means faster.** A larger cache has a longer hit time, and tiles larger than the cache do not help.
- **Ignoring power-of-two strides.** Arrays whose row length is a power of two can map a whole column into one set. Pad the rows, or choose tile sizes with the associativity in mind.
- **Confusing write-back with write-allocate.** They are independent choices (what happens on a hit versus a miss, both tied to write traffic).
- **Reading a high miss rate as a bug in the cache.** The cache did what it was designed to do; the access pattern did not have locality.
- **Counting a hit rate from one run as a property of the program.** It depends on cache size, associativity and line size, and on the data size and layout.
- **Quoting one generation's latency as universal.** The Skylake L1 is 4 cycles and the Ice Lake L1 is 5. Quote the chip, the figure and the year.
- **Assuming a scratchpad is just a cache without tags.** The programmer or compiler becomes responsible for every copy, and a missing copy is a bug, not a slowdown.

## Check yourself

<details><summary>1. A 16 KiB, 4-way cache has 32-byte lines and 32-bit addresses. How many sets, and how are the bits of 0xDEADBEEF split?</summary>

Sets = 16,384 / (32 × 4) = 128. Offset = log<sub>2</sub> 32 = 5 bits, index = log<sub>2</sub> 128 = 7 bits, tag = 32 − 5 − 7 = 20 bits. For 0xDEADBEEF: the low 5 bits are 01111 = 15 (the offset); the index is bits 11 to 5, which is 1110111 = 119; the tag is the top 20 bits, 0xDEADB.
</details>

<details><summary>2. L1 hit time 3 cycles with an 8 % miss rate. The L2 hit time is 15 cycles with a local miss rate of 25 %. Memory takes 150 cycles. What is the AMAT, and the global L2 miss rate?</summary>

AMAT = 3 + 0.08 × (15 + 0.25 × 150) = 3 + 0.08 × 52.5 = 3 + 4.2 = 7.2 cycles. The global L2 miss rate is the L1 miss rate times the L2 local miss rate: 0.08 × 0.25 = 2 %.
</details>

<details><summary>3. A loop cycles through 6 distinct blocks, one after another, repeatedly. The cache is fully associative with 4 lines and LRU replacement. What kind of miss occurs on later passes, and what would change if the cache were direct-mapped with 8 lines?</summary>

On every pass after the first, each access misses: LRU always evicts the block that is needed soonest, since the sequence is longer than the cache. These are capacity misses (the working set of 6 blocks exceeds 4 lines). With 8 direct-mapped lines, all 6 blocks fit, so there are no capacity misses: they hit on later passes, unless two of the 6 blocks share an index, in which case those two would produce conflict misses.
</details>

<details><summary>4. A loop does `count++` on a global variable 1,000 times (a load and a store each time) and then moves on. Compare the memory traffic of write-through with no-write-allocate against write-back with write-allocate.</summary>

The first load misses and brings the line in under either policy, and everything after that hits. With write-through, every one of the 1,000 stores also goes to memory: 1 memory read and 1,000 memory writes. With write-back, the stores only update the cache and mark the line dirty, and the line is written back once when it is evicted: 1 memory read and 1 memory write.
</details>

<details><summary>5. In the 32 KiB, 8-way, 64-byte-line cache, a program reads array elements 2,048 bytes apart (a stride of 2,048 B). How many different sets are used, and how much of the cache can the array use?</summary>

The set index is address bits 11 to 6. A stride of 2,048 = 2<sup>11</sup> bytes changes bit 11 and above, so the index alternates between 0 and 32 (bit 11 toggles) and uses only 2 of the 64 sets. With 8 ways each, the array can occupy at most 2 × 8 = 16 lines of the 512, 1 KiB of the 32 KiB cache, however long it is, so a loop over more than 16 such elements keeps missing (a script confirmed the 2 sets).
</details>

<details><summary>6. An accelerator has 1 MiB of scratchpad and runs fp32 matrix multiplies with N = 4096. What is the largest power-of-two tile size T for which A, B and C tiles fit, and by what factor does it reduce main-memory loads?</summary>

The three tiles need 3 × T² × 4 bytes. For T = 256: 3 × 65,536 × 4 = 786,432 bytes (768 KiB), which fits in 1,048,576 bytes. For T = 512: 3 × 262,144 × 4 = 3,145,728 bytes (3 MiB), which does not. So T = 256. Loads fall from 2N³ to 2N³ / T, a factor of T = 256: 2 × 4096³ / 256 = 536,870,912 loads. This ignores double-buffering (which needs room for the next tiles while computing), so a real design would use less than the full 1 MiB.
</details>

## Go deeper

**Measure it.** The pointer-chasing program below prints the time per dependent load as the buffer grows. It compiles cleanly with `clang -O2 -Wall -Wextra` and I ran it to get the table above. Find where the steps are on your machine and compare them with your CPU's documented cache sizes. The largest buffers also include the cost of address translation (a later chapter), so the last steps mix two effects.

```c
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <time.h>

static double now_ns(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return ts.tv_sec * 1e9 + ts.tv_nsec;
}

static uint64_t rng_state = 88172645463325252ULL;
static uint64_t rng(void) {                 /* xorshift64 */
    rng_state ^= rng_state << 13;
    rng_state ^= rng_state >> 7;
    rng_state ^= rng_state << 17;
    return rng_state;
}

int main(void) {
    const long steps = 20000000;
    for (size_t kib = 4; kib <= 262144; kib *= 4) {
        size_t n = kib * 1024 / sizeof(void *);
        void **buf = malloc(n * sizeof(void *));
        size_t *idx = malloc(n * sizeof(size_t));
        if (!buf || !idx) return 1;
        for (size_t i = 0; i < n; i++) idx[i] = i;
        for (size_t i = n - 1; i > 0; i--) {            /* Sattolo: one cycle through all slots */
            size_t j = rng() % i;
            size_t t = idx[i]; idx[i] = idx[j]; idx[j] = t;
        }
        for (size_t i = 0; i < n; i++) buf[i] = &buf[idx[i]];
        void **p = buf;
        for (size_t s = 0; s < n && s < 1000000; s++) p = (void **)*p;   /* warm up */
        double t0 = now_ns();
        for (long s = 0; s < steps; s++) p = (void **)*p;
        double t1 = now_ns();
        printf("%8zu KiB  %6.2f ns per load  (%p)\n", kib, (t1 - t0) / steps, (void *)p);
        free(buf); free(idx);
    }
    return 0;
}
```

Then time the row and column loops above on a 4096 × 4096 matrix, change N to 4097 and see what the power-of-two effect does to the column order. For a cache simulator you can drive with your own traces, use Cachegrind (Linux) with `--D1=32768,8,64` to match the geometry in this chapter.

**Where this goes next.** The next chapter adds virtual memory, which puts an address translation in front of the cache, and DMA and I/O, which move data without the processor. The multicore chapter adds the problem of keeping several caches consistent. The memory-systems chapter for AI returns to DRAM and HBM bandwidth, and to on-chip SRAM as caches versus scratchpads, with real accelerators.

**Read.** The Intel Optimization Reference Manual (Volume 1) lists cache parameters and prefetch behaviour for each of its microarchitectures. The TPU paper (Jouppi et al., 2017) is short and shows how a design with no caches is justified. *Computer Architecture: A Quantitative Approach* by Hennessy and Patterson has a full chapter on memory hierarchy design, with the three Cs and the AMAT equations used here. For an AI-focused treatment of tiling, read the FlashAttention paper by Dao et al. (2022), which restructures attention to move less data between GPU memory levels.
