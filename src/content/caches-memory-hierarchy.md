---
title: Caches and the memory hierarchy
summary: Why processors keep small fast copies of memory close to the core, how a cache splits an address into tag, index and offset, hits and the three kinds of miss, LRU, write policies, AMAT, and how tiling creates the reuse AI chips depend on.
level: advanced
minutes: 30
format: lessons
prerequisites: [pipelining-hazards, memory-sram-dram]
needs:
  - SRAM is small and fast, DRAM is big, dense and slow | memory-sram-dram
  - binary, hexadecimal and powers of two | binary-arithmetic-number-formats
  - load and store instructions read and write memory at an address | instruction-sets-riscv
  - CPI, and how a stall slows a pipeline | pipelining-hazards
reviewed: 2026-11-30
sources:
  - Intel 64 and IA-32 Architectures Optimization Reference Manual, Volume 1 (order number 248966-049, January 2024), Table 2-14 (Skylake client cache parameters) and Table 2-7 (Ice Lake client) | https://cdrdv2-public.intel.com/814198/248966-Optimization-Reference-Manual-V1-049.pdf
  - Wei Wang, Cache Designs (lecture slides, placement, AMAT, the three kinds of miss, replacement and write policies) | https://wwang.github.io/teaching/slides/Comp_Arch/Cache_Designs.pdf
  - Anton Burtsev, 250P Computer Systems Architecture, Lecture 10 Caches (University of Utah) | https://users.cs.utah.edu/~aburtsev/250P/lectures/lecture10-caches/lecture10-caches.pdf
  - Jouppi et al., In-Datacenter Performance Analysis of a Tensor Processing Unit, ISCA 2017 (arXiv 1704.04760) | https://arxiv.org/pdf/1704.04760
  - NVIDIA CUDA C++ Best Practices Guide, version 13.5 (shared memory as a user-managed cache) | https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html
  - The RISC-V Instruction Set Manual, Volume I (Unprivileged), document version 20261126, sections 4.15 (Zic64b), 4.20 (cache-management operations) and Table 4 (HINTs) | https://github.com/riscv/riscv-isa-manual
  - Valgrind Cachegrind manual (cache simulation events and annotation) | https://valgrind.org/docs/manual/cg-manual.html
---

## Why this matters

The pipeline chapter pretended memory answers in one cycle. Real main memory (DRAM) is about a hundred times slower. A **cache** is a small, fast SRAM next to the core that keeps copies of recently used data, so most loads never wait for DRAM. AI chips face the same wall.

## What you will be able to do

- Split an address into tag, index and offset.
- Say why an access hits or misses.
- Work out the average access time, and why tiling helps AI chips.

## Memory comes in layers

Programs reuse data they touched recently (**temporal locality**) and data next to it (**spatial locality**), so a small fast copy catches most accesses. **L1** (level 1) is the smallest, fastest cache, then come L2, L3 and DRAM.

```figure
id: memory-hierarchy-latency
kind: interactive
what: A log-log plot of time per dependent load (about 1 ns to 120 ns) against buffer size (4 KiB to 256 MiB) from one pointer-chasing measurement, drawn as nine points joined by a line, with shaded zones labelled fits in L1, larger caches and DRAM. An orange dot snaps to the measured points as it is dragged along the curve; beside the plot, a stack of registers, L1 cache, L2 and L3 caches, and main memory lights the level the data lives in. Read-outs give the size, the time per load and how many times slower it is than the smallest buffer.
teaches: Latency rises in steps as the working set outgrows each level, with about two orders of magnitude between L1 and DRAM, and each level is bigger and slower than the one above.
```

<details class="more"><summary>More detail: one real core, and measuring yours</summary>

Each level is larger, slower and cheaper per bit than the one above it. Smaller SRAM is faster because of shorter wires and fewer entries to search, which is why you cannot simply make the L1 cache big.

**Documented numbers.** Intel's Optimization Reference Manual (January 2024 edition) gives the Skylake client core a 32 KB, 8-way L1 data cache with 64-byte lines and a fastest latency of 4 cycles; a 256 KB, 4-way L2 at 12 cycles; and an L3 of up to 2 MB per core and up to 16 ways at 44 cycles. A later core (Ice Lake client) has a 48 KB, 8-way L1 data cache at 5 cycles and a 512 KB, 8-way L2 at 13 cycles. These change every generation; the ratios are the lesson. Each level is roughly 3 to 4 times slower than the one before, and DRAM is much further out.

**Measuring.** A **pointer-chasing** loop builds a linked list through a buffer in random order, so each load depends on the previous one and nothing can hide the latency. Timing it while the buffer grows gave these results on one laptop-class machine in 2026 (yours will differ; run-to-run noise is a few per cent):

| Buffer size | Time per dependent load |
|---|---|
| 4 KiB to 64 KiB | about 1 ns |
| 256 KiB | about 4 ns |
| 1 MiB | about 6 ns |
| 4 MiB | about 8 ns |
| 16 MiB | about 32 ns |
| 64 MiB | about 102 ns |
| 256 MiB | about 120 ns |

The program, which compiles cleanly with `clang -O2 -Wall -Wextra`. The largest buffers also pay for address translation (next chapter), so the last steps mix two effects.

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

</details>

## An address splits in three

A cache holds **lines** (often 64 bytes) in **sets** of a few **ways** (slots). The **offset** bits pick a byte in the line, the **index** bits pick the set, and the rest, the **tag**, is stored to name the block.

Sets = size ÷ (line × ways); offset bits = log<sub>2</sub>(line); index bits = log<sub>2</sub>(sets).

```figure
id: cache-address-breakdown
kind: interactive
what: Three settings drawn as pills with arrows, cache size (1 to 64 KiB), line size (16 to 128 B) and ways (1 to 16, or fully associative), above the formula sets = size ÷ (line × ways) worked out for the current choice. Under it, a 32-bit address shown as hex digits over 32 clickable bits, coloured and boxed as tag (blue), index (orange) and offset (green), each labelled with its width, its value and where the width comes from (log2 of the line size, log2 of the sets, 32 minus the rest). A strip of the cache's sets marks the one the address lands in. Starts at 32 KiB, 64 B, 8-way with 0x12345678: tag 0x12345, set 25, byte 56.
teaches: How the size, line size and ways fix the widths of the three fields, and that doubling the ways halves the sets and moves one bit from the index into the tag while the offset stays put.
```

<details class="more"><summary>More detail: worked splits and tag cost</summary>

Each line also has a **valid bit**, which says it holds real data (all lines are invalid after reset). A cache may place a block in exactly one line (**direct-mapped**, one way per set), anywhere (**fully associative**, one set and no index bits), or anywhere in one set (**set-associative**, the usual compromise). The RISC-V Zic64b extension says that, if present, cache blocks are 64 bytes and naturally aligned, so a line always starts at a multiple of its size.

Worked splits, 32-bit addresses (computed and tested in the figure's model):

| Cache | Sets | Offset bits | Index bits | Tag bits |
|---|---|---|---|---|
| Skylake L1D: 32 KiB, 8-way, 64 B lines | 64 | 6 | 6 | 20 |
| 4 KiB, direct-mapped, 16 B lines | 256 | 4 | 8 | 20 |
| 4 KiB, 2-way, 16 B lines | 128 | 4 | 7 | 21 |
| 4 KiB, 4-way, 16 B lines | 64 | 4 | 6 | 22 |
| 4 KiB, fully associative, 16 B lines | 1 | 4 | 0 | 28 |

For 0x12345678 in the Skylake-style L1D: the low 6 bits of 0x678 (0110 0111 1000) are 111000 = 56, the offset; the next 6 bits are 011001 = 25, the index; the rest, 0x12345, is the tag.

**Tags are overhead.** The 32 KiB, 8-way cache has 32768 / 64 = 512 lines, each with 512 bits of data plus a valid bit and a 20-bit tag: 21 / 512 = 4.1 % extra. With 48-bit physical addresses the tag is 36 bits and the overhead 37 / 512 = 7.2 %. Real caches also store replacement state, dirty bits and error-correcting codes.

</details>

## A lookup checks every way at once

The index picks one set, and every way's tag in it is compared with the address tag at once. A match on a valid line is a **hit**. Otherwise it is a **miss**: the line comes from the next level and replaces the **least recently used** (LRU) one.

```figure
id: set-associative-cache-block-diagram
kind: interactive
what: A working 4-way set-associative cache with 4 sets of 64-byte lines and 16-bit addresses (tag bits 15 to 8, index bits 7 and 6, offset bits 5 to 0). The address fields at the top are clicked to change them. The index drives a decoder that selects one set in a tag array and a data array, each four ways wide; four comparators check each way's stored tag against the address tag, each ANDed with its valid bit, and an OR of the four gives hit or miss. A way-select multiplexer, driven by the hit signals through an encoder, and a word-select multiplexer driven by the offset pick the data. Before Look up, the drawing previews the result and marks the way that would be filled (free or LRU); after it, a miss refills that way from the next level. Preset sequences (four blocks in one set, five blocks in one set, walking an array) feed accesses one at a time, with hit and miss counts and a history of each access's kind.
teaches: A set-associative lookup reads all ways of one set in parallel, compares every tag at once and selects the matching way; a block can sit in any way of its set, and a full set evicts its least recently used line.
```

<details class="more"><summary>More detail: reading the diagram, and LRU cost</summary>

1. **Find the address at the top** and its split into tag, index and offset, with bit ranges. Check the three widths add up to the address width.
2. **Follow the index to the arrays.** The tag array and data array are drawn with *w* columns for a *w*-way cache and one row per set. A decoder selects one row of both.
3. **Look at the comparators.** One per way, each ANDed with the valid bit. A direct-mapped cache has one comparator; a fully associative cache has one per line.
4. **Follow the data out.** The hit signals select a way (a multiplexer), the offset selects the word (another multiplexer), and the OR of the hit signals is the hit output. The miss path (request to the next level, choosing a victim, writing back a dirty line) is usually drawn separately, as a state machine or a box labelled "refill".
5. **Check the policy labels:** replacement bits per set, a dirty bit next to the valid bit, and any write buffer towards the next level.

**LRU is expensive.** Exact LRU for 8 ways must track the order of 8 lines, 8! = 40,320 possibilities, which needs 16 bits per set (log<sub>2</sub> 40,320 = 15.3). Hardware often uses **pseudo-LRU** (a binary tree of 7 bits for 8 ways), random or first-in first-out instead. A direct-mapped cache has no choice to make.

</details>

## Three kinds of miss

A **compulsory** miss is a block's first use. A **conflict** miss means too many blocks want one set. A **capacity** miss means the data does not fit at all. A **direct-mapped** cache has one way per set; a **fully associative** one has one set.

```figure
id: cache-miss-kinds
kind: animation
what: A row of numbered address chips (the chapter's 14 reads 0x00, 0x04, 0x08, 0x0C, 0x40, 0x00, 0x44, 0x04, 0x80, 0x40, 0x00, 0xC0, 0x00, 0x40, or a second pattern of five blocks read twice) above three panels, each a 64-byte cache of four 16-byte lines, direct-mapped (4 sets of 1 way), 2-way (2 sets of 2) and fully associative (1 set of 4), all with LRU. Stepping, or clicking a chip, runs every cache up to that read; each panel shows the block in each line, highlights the line used, labels the result hit, compulsory, conflict or capacity miss, and keeps a coloured strip of letters and running totals (3 hits and 11 misses, 7 and 7, 10 and 4 for the first pattern).
teaches: Every cache has the same compulsory misses, associativity removes conflict misses, and capacity misses come from a working set bigger than the cache.
```

<details class="more"><summary>More detail: the trace, and prefetching</summary>

The classification is Hill's "three Cs": a miss is compulsory if the block was never used before, conflict if a fully associative cache of the same size would have hit, and capacity otherwise. For the 14 reads (C compulsory, X conflict, H hit):

| # | Address | Direct-mapped | 2-way | Fully associative |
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

The four blocks 0x00, 0x40, 0x80 and 0xC0 all map to set 0 of the direct-mapped and 2-way caches. The hits right after each first use come from spatial locality: the whole 16-byte line arrived. All three caches have the same 4 compulsory misses; the direct-mapped cache adds 7 conflict misses, the 2-way 3, and the fully associative none.

**Capacity.** Read five blocks twice with a 4-line fully associative LRU cache, and the whole second pass misses: LRU always evicts the block that is needed next.

**Prefetching** fetches lines before they are asked for, the only way to hide compulsory misses. Hardware prefetchers detect sequential or strided streams. Software can help: the RISC-V Zicbop extension defines PREFETCH.R, PREFETCH.W and PREFETCH.I. They are HINTs, encoded as `ori` with rd = x0, so a core without the extension runs them as an instruction with no effect. A prefetch helps only if it is early enough and does not evict lines still needed.

</details>

## Writes: through or back

**Write-through** sends every store on to memory. **Write-back** only updates the cache, sets the line's **dirty bit**, and writes the line once, when it is pushed out. On a store miss, **write-allocate** reads the line in first.

```figure
id: write-policy-traffic
kind: interactive
what: Three policy cards (write-through with no-write-allocate, write-through with write-allocate, write-back with write-allocate) above a CPU, a one-line cache and main memory joined by arrows for store, write and read line, plus a bypass arrow for a store that skips the cache. The CPU has two buttons, store x and read y, where y needs the same cache line. The cache line shows its valid and dirty bits and whose line it holds; memory counts line reads and writes, and the arrows used by the last action light up with a sentence explaining it. A shortcut runs 100 stores then the read: 1 read and 100 writes, 2 and 100, or 2 and 1.
teaches: Write-through sends every store to memory, while write-back turns many stores into one write of a dirty line when it is evicted, and write-allocate decides whether a store miss brings the line in.
```

<details class="more"><summary>More detail: the traffic table</summary>

The two decisions are independent: write-through or write-back (what a store hit does), and write-allocate or **no-write-allocate** (whether a store miss brings the line in, or just sends the store to memory). The common pairings are write-back with write-allocate (the Intel manual lists the Skylake L1 data cache as write-back) and write-through with no-write-allocate.

Traffic for 100 stores to one word, followed by a read of another address that needs the same line:

| Policy | Memory reads | Memory writes |
|---|---|---|
| Write-through, no-write-allocate | 1 | 100 |
| Write-through, write-allocate | 2 | 100 |
| Write-back, write-allocate | 2 | 1 |

Write-through is simpler (no dirty bits, and memory is always up to date) but sends every store out. Write-back needs one extra bit per line and must write dirty lines back before replacing them.

</details>

## Average memory access time

Every access pays the hit time; only misses go further. **AMAT** (average memory access time) = hit time + miss rate × miss penalty: 4 + 0.05 × 200 = 14 cycles for the L1 and DRAM drawn here. An L2 cuts it to 6.7.

```figure
id: amat-levels
kind: interactive
what: A CPU, an L1 cache (4-cycle hit), an L2 cache (14-cycle hit) and DRAM (200 cycles) joined by bands whose width is the share of accesses that get that far. An orange dot on a track under each band sets that level's miss rate (L1 0 to 20 %, starting at 5 %; L2 0 to 100 % of the accesses that reach it, starting at 20 %); clicking the L2 box removes or restores it. A stacked bar below adds up the average, one coloured segment per level (4 + 0.7 + 2.0 = 6.7 cycles), with the formula written out and a dashed marker for the L1-only value (14 cycles).
teaches: AMAT = hit time + miss rate × miss penalty, where the penalty of one level is the AMAT of the next; a small miss rate to slow DRAM dominates, and a second level hides most of it.
```

<details class="more"><summary>More detail: several levels, and the cost in CPI</summary>

For several levels, the penalty of one level is the AMAT of the next, using the **local** miss rate (misses at that level ÷ accesses that reach it). The **global** miss rate is misses ÷ all accesses from the processor, the product of the local rates: 0.05 × 0.20 = 1 % here.

AMAT = 4 + 0.05 × (14 + 0.20 × 200) = 4 + 0.05 × 54 = **6.7 cycles**. The miss rates and the 200-cycle memory are assumptions; the 4-cycle hit time is the Skylake L1D figure. With Skylake's 4, 12 and 44 cycles, assumed local miss rates of 5 %, 40 % and 50 % and 200-cycle memory: 4 + 0.05 × (12 + 0.40 × (44 + 0.50 × 200)) = 4 + 0.05 × 69.6 = **7.48 cycles**.

**In the pipeline.** A miss stalls an in-order pipeline for the whole penalty. Take the previous chapter's pipeline, with a CPI (cycles per instruction) of 1.32 for its assumed mix (30 % loads and stores). Add assumed miss rates of 2 % for instruction fetches and 5 % for data, with a 20-cycle penalty. Fetches add 1.0 × 0.02 × 20 = 0.40 cycles per instruction and data 0.30 × 0.05 × 20 = 0.30, so CPI = 1.32 + 0.40 + 0.30 = **2.02**, 1.53 times slower than perfect memory. This is why out-of-order cores, prefetchers and caches that keep working during a miss exist (modern-CPU chapter).

</details>

## Tiling creates reuse

Reading a matrix along its rows uses every byte of each line; reading down its columns wastes them. **Tiling** reuses a small on-chip block fully before moving on, cutting a matrix multiply's memory traffic by the tile size. Many AI chips keep tiles in a **scratchpad**: SRAM that software fills.

```figure
id: tiled-matmul-reuse
kind: interactive
what: Three N x N matrices for C = A x B with N = 4096, A to the left of C and B above it. One T x T tile of C is marked on chip; the matching row band of A and column band of B are shaded, and a draggable blue A tile steps along its band (the B tile follows), counting the elements loaded for this C tile. Beside them, two log plots against tile size T (1 to 4096) share an axis. Main-memory loads 2N³/T fall from the no-reuse line 2N³ = 137,438,953,472; an orange dot dragged along this curve sets T. The on-chip footprint 3T² × 4 bytes rises against lines for a 32 KiB L1 cache, a 1 MiB scratchpad and the TPU's 24 MiB Unified Buffer, each labelled with the largest tile that fits. At T = 64: 2,147,483,648 loads and 48 KiB.
teaches: How a tile held on chip cuts main-memory traffic by a factor of T, and that the price is on-chip capacity growing as T².
```

<details class="more"><summary>More detail: loop order, miss profiles, scratchpads</summary>

**Loop order.** Sum a 1024 × 1024 matrix of 4-byte integers stored row by row, in a simulated 32 KiB, 8-way, 64-byte-line LRU cache (tested in this chapter's model):

| Loop order | Accesses | Misses | Miss rate |
|---|---|---|---|
| Row order | 1,048,576 | 65,536 | 6.25 % |
| Column order | 1,048,576 | 1,048,576 | 100 % |

Row order misses once per line of 16 integers, 1 / 16 = 6.25 %, the compulsory minimum. Column order jumps 4096 bytes each time. That changes only address bit 12 and above, so the index (bits 11 to 6) never changes: all 1024 rows land in one 8-way set, a conflict pattern caused by a power-of-two stride. On one machine, summing a 4096 × 4096 matrix took 0.005 s in row order and 0.052 to 0.055 s in column order (two runs; one measurement, not a law).

```c
/* sum a N x N int matrix stored row by row; N = 4096; array a, sums sum_rows and sum_cols */
for (int i = 0; i < N; i++)          /* row order: consecutive addresses */
    for (int j = 0; j < N; j++)
        sum_rows += a[(size_t)i * N + j];

for (int j = 0; j < N; j++)          /* column order: stride of N * 4 bytes */
    for (int i = 0; i < N; i++)
        sum_cols += a[(size_t)i * N + j];
```

**Tiling must fit the real cache.** A transpose B[j][i] = A[i][j] of 1024 × 1024 matrices in the same cache (write-back, write-allocate), 2,097,152 accesses: naive loops 1,114,112 misses (53.12 %); 16 × 16 tiles, also 1,114,112, because the 16 rows of a tile are 4096 bytes apart and share one set; 16 × 16 tiles with each row padded to 1040 integers, 131,072 misses (6.25 %), the compulsory minimum.

**Reading a miss profile.** Valgrind's Cachegrind simulates a cache you configure and reports events per source line: `Dr` (data reads) and `D1mr` (L1 data read misses), with `DLmr` for the last level. For the two sum loops it would show D1mr / Dr = 6.25 % and 100 %. Multiply the misses by the next level's penalty: 1,048,576 misses at 12 cycles is 12.6 million stall cycles, against 0.79 million. A rate of 1 / (accesses per line) is compulsory; a jump when the data outgrows the cache is capacity (tile it); a high rate for small data or at power-of-two sizes is conflict (pad it).

**The tiling arithmetic.** For C = A × B with N × N matrices, fetching both operands of every multiply-add from memory is 2N³ loads. Keep a T × T tile of C on chip and, for each of the N / T steps, load a T × T tile of A and of B: 2T² × N / T = 2NT per C tile, times (N / T)² tiles = **2N³ / T**, ignoring C's own N² traffic. For N = 4096 and T = 64: 137,438,953,472 loads become 2,147,483,648. The three tiles need 3T² elements, 3 × 64² × 4 bytes = 48 KiB in FP32.

**Caches against scratchpads.** A cache costs tags and comparators (4 % to 7 % of the data array above) and has latency that varies with hits and misses. The TPU paper says its chip has none of the "time-varying optimizations of CPUs and GPUs (caches, out-of-order execution, multithreading, multiprocessing, prefetching, ...)", and its 24 MiB Unified Buffer is part of "28 MiB software-managed on-chip memory". NVIDIA's CUDA guide describes GPU shared memory as a "user-managed cache". In a neural-network kernel the loop nest is fixed, so software knows what will be reused, and a missing copy is a bug, not a slowdown.

</details>

## Common mistakes

- **Treating the field widths as independent.** Tag, index and offset add up to the address width.
- **Confusing write-back with write-allocate.** One is about store hits, the other about store misses.
- **Using the wrong miss rate in AMAT.** Each level's rate counts only the accesses that reach it.
- **Making tiles too big.** A tile that does not fit on chip gets reloaded.
- **Blaming the cache for a high miss rate.** The access pattern had no locality.

## Check yourself

<details><summary>1. A 16 KiB, 4-way cache has 32-byte lines and 32-bit addresses. How many sets, and how are the bits of 0xDEADBEEF split?</summary>

Sets = 16,384 / (32 × 4) = 128. Offset = log<sub>2</sub> 32 = 5 bits, index = log<sub>2</sub> 128 = 7 bits, tag = 32 − 5 − 7 = 20 bits. For 0xDEADBEEF: the low 5 bits are 01111 = 15 (the offset); the index is bits 11 to 5, which is 1110111 = 119; the tag is the top 20 bits, 0xDEADB.
</details>

<details><summary>2. L1 hit time 3 cycles with an 8 % miss rate. The L2 hit time is 15 cycles, and 25 % of the accesses that reach it miss. Memory takes 150 cycles. What is the AMAT, and what share of all accesses go to memory?</summary>

The L1 miss penalty is the L2's own average: 15 + 0.25 × 150 = 52.5 cycles. AMAT = 3 + 0.08 × 52.5 = 3 + 4.2 = 7.2 cycles. The share of all accesses that reach memory is 0.08 × 0.25 = 2 %.
</details>

<details><summary>3. A loop reads 6 distinct blocks in turn, over and over. The cache is fully associative with 4 lines and LRU. What kind of miss happens on later passes, and what changes with a direct-mapped cache of 8 lines?</summary>

Every access misses on every pass after the first: LRU always evicts the block needed soonest, because the loop is longer than the cache. These are capacity misses (6 blocks, 4 lines). With 8 direct-mapped lines all 6 blocks fit, so later passes hit, unless two of the blocks share an index, in which case those two cause conflict misses.
</details>

<details><summary>4. A loop does `count++` on a global variable 1,000 times (a load and a store each time). Compare the memory traffic of write-through with no-write-allocate and write-back with write-allocate.</summary>

The first load misses and brings the line in under either policy, and everything after that hits. With write-through, all 1,000 stores also go to memory: 1 read and 1,000 writes. With write-back, the stores only update the cache and set the dirty bit, and the line is written once when it is evicted: 1 read and 1 write.
</details>

<details><summary>5. In a 32 KiB, 8-way cache with 64-byte lines, a program reads array elements 2,048 bytes apart. How many sets does it use, and how much of the cache can the array occupy?</summary>

The cache has 32,768 / (64 × 8) = 64 sets, so the index is address bits 11 to 6. A stride of 2,048 = 2<sup>11</sup> bytes changes bit 11 and above, so the index only alternates between 0 and 32: 2 of the 64 sets. With 8 ways each, the array can hold at most 16 lines, 1 KiB of the 32 KiB, so a loop over more than 16 such elements keeps missing.
</details>

<details><summary>6. An accelerator has a 1 MiB scratchpad and runs FP32 matrix multiplies with N = 4096. What is the largest power-of-two tile size T whose A, B and C tiles fit, and by what factor does it cut main-memory loads?</summary>

The three tiles need 3 × T² × 4 bytes. T = 256 needs 786,432 bytes (768 KiB), which fits in 1,048,576; T = 512 needs 3 MiB, which does not. So T = 256, and loads fall by a factor of 256, from 2N³ to 2 × 4096³ / 256 = 536,870,912. A real design leaves room to load the next tiles while computing, so it would use a smaller T.
</details>

## Go deeper

**Measure your machine** with the pointer-chasing program in the first lesson's fold, then time the row and column sums with N = 4096 and N = 4097. Cachegrind (Linux) with `--D1=32768,8,64` simulates the cache used here.

**Read** Hennessy and Patterson, *Computer Architecture: A Quantitative Approach*, on memory hierarchy; the TPU paper (Jouppi et al., 2017), a design with no caches; and FlashAttention (Dao et al., 2022), which tiles attention.

**Next:** virtual memory puts an address translation in front of the cache.
