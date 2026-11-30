---
title: "Multicore: cache coherence and memory consistency"
summary: Why chips have many cores, how the MESI protocol keeps their private caches agreeing, why false sharing slows code down, and in what order cores see each other's writes under SC, TSO and RISC-V's RVWMO, with fences.
level: advanced
minutes: 30
format: lessons
prerequisites: [modern-cpu-microarchitecture]
needs:
  - caches, cache lines, hits and misses | caches-memory-hierarchy
  - write-back caches and the dirty bit | caches-memory-hierarchy
  - RISC-V loads, stores and registers | instruction-sets-riscv
  - out-of-order cores that reorder work | modern-cpu-microarchitecture
  - dynamic power and the supply voltage | cmos-logic-gates
reviewed: 2026-11-30
sources:
  - Asanovic et al., The Landscape of Parallel Computing Research - A View from Berkeley (UCB/EECS-2006-183) | https://www2.eecs.berkeley.edu/Pubs/TechRpts/2006/EECS-2006-183.pdf
  - Sorin, Hill and Wood, A Primer on Memory Consistency and Cache Coherence (1st edition, 2011) | https://web.cs.ucla.edu/~harryxu/courses/295/fall13/synth-coherence.pdf
  - Nagarajan, Sorin, Hill and Wood, A Primer on Memory Consistency and Cache Coherence, Second Edition (2020), chapter 10 on GPUs | https://pages.cs.wisc.edu/~markhill/papers/primer2020_2nd_edition.pdf
  - Sewell et al., x86-TSO - A Rigorous and Usable Programmer's Model for x86 Multiprocessors (CACM 2010) | https://www.cl.cam.ac.uk/~pes20/weakmemory/cacm.pdf
  - The RISC-V Instruction Set Manual, Volume I - Unprivileged Architecture (version 20260120; FENCE, RVWMO, Ztso, atomics) | https://docs.riscv.org/reference/isa/_attachments/riscv-unprivileged.pdf
  - NVIDIA, Parallel Thread Execution ISA version 9.5, Memory Consistency Model (scopes) | https://docs.nvidia.com/cuda/parallel-thread-execution/index.html
  - Compute Express Link consortium, About CXL | https://www.computeexpresslink.org/about-cxl
---

## Why this matters

A server CPU has dozens of cores and an AI chip thousands of compute units, all sharing weights, queues and locks. Two questions decide whether they agree: do their caches hold the same value, and in what order does each core see the others' writes? Get either wrong and a bug appears once in a million runs.

## What you will be able to do

- Trace the MESI state of a cache line as cores read and write it.
- Spot false sharing and fix it with padding.
- Say which results a two-core test may give under SC, TSO and RISC-V's model, and where a fence goes.

## Many slower cores beat one fast core

By the mid-2000s single cores stopped getting much faster. A faster clock needs a higher supply voltage, so power rises roughly with the cube of the clock rate. Several slower cores do more work for the same power, if the program can be split between them.

```figure
id: multicore-power-tradeoff
kind: interactive
what: A row of one to eight cores, each drawn as a bar whose height is its clock rate, with an orange handle that drags every core's clock between 0.3 and 1.0 of the full rate and buttons on the drawing to add or remove a core. Two gauges below show power and work per second, both relative to one core at the full clock, with a dashed power budget line at 1; the power bar turns red past the budget. A button sets the clock that exactly fits the budget (0.79 for two cores, 0.63 for four).
teaches: Power grows with the cube of the clock in this model while work grows only with the clock, so at one power budget more, slower cores do more work, if the job splits.
```

<details class="more"><summary>More detail: the three walls, and the arithmetic</summary>

The Berkeley report "The Landscape of Parallel Computing Research" (2006) describes the new conventional wisdom as three walls:

- the **power wall**: power is expensive and transistors are "free", so a chip can hold more transistors than there is power to switch;
- the **memory wall**: loads and stores are slow while multiplies are fast; the report says modern microprocessors can take 200 clocks to reach DRAM while a floating-point multiply may take four;
- the **ILP wall**: there are diminishing returns from finding more instruction-level parallelism, the out-of-order machinery of the previous chapter.

Its conclusion: "increasing parallelism is the primary method of improving processor performance".

**The arithmetic.** Dynamic power is P ∝ C·V²·f (switched capacitance, supply voltage squared, clock frequency). Suppose, as a simplification that holds only over a limited range, that the voltage must scale with the frequency, so P ∝ f³ per core. One core at full clock: power 1, work 1. Two cores at half the clock: power 2 × 0.5³ = **0.25**, work 2 × 0.5 = **1.0**. Two cores at 0.8: power 2 × 0.8³ = 1.02, work **1.6**. Four cores at (1/4)<sup>1/3</sup> ≈ 0.63: power 1.0, work 2.52.

The model ignores leakage power and assumes the work splits perfectly; the next chapter, on measuring performance, shows why the second assumption usually fails.

</details>

## Private caches can disagree

Each core keeps copies of recently used memory in its own private cache. If core 1 writes A, core 0's copy is now **stale** (out of date). **Cache coherence** is the hardware that keeps every copy agreeing, usually by deleting (**invalidating**) the other copies before a write.

```figure
id: stale-copy-coherence
kind: interactive
what: Two cores, each with Read and Write buttons and a private write-back cache showing its copy of A, above a shared memory holding A = 4. A dashed link between the caches, labelled coherence OFF, can be clicked to switch coherence on. With it off, after core 0 reads A, core 1 reads A and writes 5, core 0 reads 4 again and its copy turns red as stale. With it on, core 1's write deletes core 0's copy, so core 0 misses and reads 5. A button steps through this four-access example, and read-outs count stale reads.
teaches: Private caches can return an old value after another core writes, and coherence prevents it by invalidating the other copies on a write.
```

<details class="more"><summary>More detail: the two rules a coherent system keeps</summary>

The Primer by Sorin, Hill and Wood defines coherence with two invariants:

1. **Single-writer, multiple-reader (SWMR).** For any memory location, at any given (logical) time, either exactly one core may write it (and read it), or any number of cores may only read it.
2. **Data-value invariant.** The value of the location at the start of an epoch is the same as its value at the end of its last read-write epoch.

Time is divided into **epochs** in which either one writer or several readers hold the location. Most protocols are **invalidate protocols**: to write, a core first removes all other copies; to read, it obtains the current value and ends any other core's write epoch.

Coherence is tracked per **cache line**, 64 bytes on current x86 cores and many others (a design choice, not a law). One line holds 64 ÷ 8 = 8 eight-byte variables. Coherence says nothing about the order in which writes to *different* locations become visible; that is consistency, at the end of this chapter.

</details>

## MESI: four states for every line

The common protocol, **MESI**, tags each line in each cache with one of four states: **M**odified (the only copy, changed), **E**xclusive (the only copy, unchanged), **S**hared (read-only; others may hold it) or **I**nvalid. The core's own reads and writes, and requests it **snoops** (overhears) from other cores, move the line between them.

```figure
id: mesi-state-diagram
kind: interactive
what: Left, three cores each with Read and Write buttons and a private copy of variable A showing its MESI state and value, joined by a bus to memory (A = 4 at the start). Right, the MESI state diagram with nodes M, E, S and I and the cores currently in each state marked C0, C1, C2. From I, a read goes to E if no other cache has the line or to S if one does, and a write goes to M with a read for ownership (GetM). E goes to M silently on a write. S goes to M with an Upgrade. Another core's read moves E and M to S (M also writes back); another core's write moves E, S and M to I. Each click lights the transitions it caused, solid orange for the core that acted and dashed blue for the cores that snooped it, names the bus message (GetS, GetM, Upgrade or none) and says who supplied the data. A button replays the chapter's six-step trace; read-outs count accesses and bus messages.
teaches: How a core's own accesses and other cores' requests move a line between the four states, and that only misses and upgrades cost bus traffic.
```

<details class="more"><summary>More detail: the states, a worked trace, and how to read a protocol diagram</summary>

| State | Meaning (from the Primer) |
|---|---|
| **M** (Modified) | Valid, exclusive, owned and dirty. This cache may read and write; no other cache has a valid copy; memory is stale. |
| **E** (Exclusive) | Valid, exclusive, clean and owned. Read-only until written; no other cache has a copy. |
| **S** (Shared) | Valid, read-only. Other caches may have copies. |
| **I** (Invalid) | Not present or stale; may not be read or written. |

**Which version.** The drawing follows the snooping MESI protocol of the Primer (section 7.3), stable states only. Its requests are **GetS** (a read miss), **GetM** (a write miss, often called read for ownership) and **Upgrade** (S to M without moving data, which the Primer lists among common transactions). A cache holding the line in E or M is its owner and supplies the data; a line going from M to S is also written back to memory. Textbook versions differ in details such as whether a cache in E or memory supplies the data.

**Why E exists.** A core often reads a line and then writes it. Without E (the MSI protocol) that costs two transactions: GetS, then GetM. With E, a read miss with no other sharers gets the line in E, and the write changes E to M silently. The Primer notes this can eliminate half of the coherence transactions in that common case, and that E is used in almost all commercial protocols. Some protocols add an **Owned** state (MOESI) so a dirty line can be shared.

**A worked trace** (two cores, memory starts at A = 4; the figure's Replay button runs it):

| Step | C0 | C1 | Bus | What happens |
|---|---|---|---|---|
| C0 reads A | E | I | GetS | No other copy, so the line comes from memory in E |
| C1 reads A | S | S | GetS | C0 owns it in E and supplies the data |
| C0 writes A = 5 | M | I | Upgrade | C0 already has the data; C1 drops its copy |
| C1 reads A | S | S | GetS | C0 supplies 5 and writes it back; memory now 5 |
| C1 writes A = 6 | I | M | Upgrade | C0 drops its copy |
| C0 writes A = 7 | M | I | GetM | C0 has no copy; C1 supplies 6 and goes to I; memory still 5 |

Here every access costs a bus message because the line keeps changing hands. A core writing again and again to a line it holds in M sends none.

**Reading a protocol diagram.** Each node is the state of one line in one cache. Each arrow is an event: a **local** one (this core's load or store) or a **remote** one (another core's request, snooped or forwarded by a directory). Start from I and follow a read, then a write. Arrows that send no message (E to M, hits in M) are the cheap ones. Real controllers also have **transient states**, such as "waiting for data after a write miss", and must handle a request that arrives mid-transition; that is where bugs live. For a two-core trace, check after each step that an M or E copy never sits beside another valid copy.

</details>

## Snooping or a directory

With **snooping**, every request is broadcast and every cache checks whether it holds the line. A **directory** keeps a list of which caches hold each line and messages only those. Broadcasting is simple for a few cores; the list wins with many. Many AI accelerators skip hardware coherence altogether.

```figure
id: snoop-vs-directory
kind: interactive
what: Two grids of the same cores side by side, 4, 16 or 64 of them (chosen by buttons on the drawing). Core 0 is the writer, marked W; clicking any other core gives it a copy of the line, marked S (cores 5 and 10 at the start). In the snooping grid every other core is shaded blue because it must check the broadcast request. In the directory grid an arrow goes from the writer to the line's home directory entry, which lists the sharers, and blue arrows go only to the sharers. Read-outs give the caches that check under snooping (n − 1) and the invalidations the directory sends.
teaches: Snooping disturbs every cache on every request, while a directory disturbs only the sharers, so directories scale to many cores at the cost of storage and an extra hop.
```

<details class="more"><summary>More detail: costs, on-chip networks, NUMA, and why GPUs and accelerators skip coherence</summary>

**Snooping.** On a shared bus all caches see requests in the same order, which keeps the protocol simple. The cost: a write miss on N cores causes N − 1 tag lookups, and one bus saturates as cores are added. **Directory.** A request goes to the line's **home** (the place holding its directory entry), which forwards messages only to the caches that matter: for a 64-core chip and a line shared by 3 cores, 3 invalidations instead of 63 lookups. It costs directory storage and an extra hop. Designs combine both, for example snooping within a small group of cores and a directory between groups.

**On-chip networks.** A **bus** is one shared set of wires: simple, a natural ordering point, but it serialises all traffic. A **crossbar** connects any input to any output at once; its cost grows with the square of the number of ports. A **ring** links each node to two neighbours: the average distance on a 64-node bidirectional ring is 16 hops. A **mesh** puts nodes on a grid: 5.25 hops on average for 8 × 8 (both averages count a node to itself), with far more total bandwidth.

**NUMA** (non-uniform memory access): memory is attached to different parts of the machine, such as each socket, so access time depends on where data lives, and a directory is the usual mechanism between sockets.

**GPUs and accelerators.** The Primer's second edition explains that early GPUs did not implement hardware coherence for their L1 caches, because graphics workloads rarely share data. NVIDIA's PTX memory model (ISA version 9.5) makes strong operations name a **scope**: `.cta` (one thread block), `.cluster`, `.gpu` or `.sys` (including the host and other devices). The programmer pays only for the sharing they ask for. Most AI accelerators go further: data lives in software-managed on-chip memories, a DMA engine moves it, and the compiler schedules transfers. Between CPU and device, the Compute Express Link consortium describes CXL as a "cache-coherent interconnect for processors, memory expansion and accelerators".

</details>

## False sharing

Coherence moves whole 64-byte lines. Two cores writing different variables in the same line still take the line from each other on every write: **false sharing**. Keep data that different cores write on different lines.

```figure
id: false-sharing-line
kind: animation
what: Two 64-byte cache lines drawn as eight 8-byte slots each. counter[0], written by core 0, sits in slot 0 of line 0; counter[1], written by core 1, is a blue block the learner drags to any slot of either line. Below, each core's cache shows the MESI state of both lines. A step-through plays ten increments by each core, strictly alternating, and a red arrow shows the line moving between the caches whenever both counters share a line. Read-outs give the line fetches so far and in total: 20 for ten increments each when shared, 2 when the counters are on separate lines, and 2,000,000 against 2 for a million each.
teaches: Independent variables on one line make it ping-pong between caches, and padding each to its own line stops the traffic at the cost of memory.
```

<details class="more"><summary>More detail: the numbers, padding, atomics and locks</summary>

The Primer defines **false sharing** as two cores reading and writing different data that happen to reside on the same cache block, and notes that larger blocks make it more likely. With strictly alternating writes, N increments by each core cost 2 × N line fetches, all but the first from the other core: 20 for N = 10 and 2,000,000 for N = 1,000,000, each far slower than a hit.

The fix is padding. Four padded counters use 4 × 64 = 256 bytes instead of 4 × 8 = 32:

```c
struct padded_counter {
  _Alignas(64) long count; /* each counter starts a new 64-byte line */
};
struct padded_counter counters[4]; /* 4 x 64 = 256 bytes */
```

**Atomics.** When two cores do `counter = counter + 1`, each reads, adds and writes back, and one update can be lost. An **atomic read-modify-write** does the whole step indivisibly; hardware typically gets the line in M and holds it. RISC-V's "A" extension has **AMOs** (atomic memory operations such as `amoadd.w` and `amoswap.w`) and **LR/SC** (load-reserved, store-conditional): `sc` stores only if no other hart wrote the reserved bytes since the `lr`, and writes a nonzero value to its destination on failure. (A **hart** is RISC-V's word for a hardware thread.) The manual builds compare-and-swap from them:

```asm
# a0 = address, a1 = expected value, a2 = new value; returns a0 = 0 on success
cas:
    lr.w  t0, (a0)        # load original value
    bne   t0, a1, fail    # doesn't match, so fail
    sc.w  t0, a2, (a0)    # try to update
    bnez  t0, cas         # retry if store-conditional failed
    li    a0, 0
    jr    ra
fail:
    li    a0, 1
    jr    ra
```

**Locks.** In a **test-and-set** lock, waiting cores retry an atomic swap, which is a write, so each retry takes the line in M. In a simple model, 8 waiters retrying every 50 cycles during a 1000-cycle hold cause up to 8 × 1000 ÷ 50 = 160 transfers. **Test-and-test-and-set** spins on a plain load first, which hits in each waiter's own cache in S and sends nothing until the release. The manual's spinlock does this, taking the lock with `amoswap.w.aq` and releasing it with `amoswap.w.rl`. Any line that many cores update is passed from cache to cache, so contended atomics do not scale; per-core counters combined at the end do.

</details>

## Store buffers break the obvious order

Coherence covers one address. **Memory consistency** says in what order a core may see writes to *different* addresses. **Sequential consistency (SC)** acts as if all operations take turns in one list, each core's in program order. Real cores park stores in a **store buffer** (a queue of writes waiting for the cache), so a later load can go first.

```figure
id: litmus-sb-timeline
kind: interactive
what: The store-buffering test. Core 0 runs x = 1 then r1 = y; core 1 runs y = 1 then r2 = x; x and y start at 0. The learner clicks the four operations in the order memory performs them; each gets a number, appears in a strip labelled "The order memory performs them", and each load shows the value it gets. Beside each core an arrow between its two operations is solid (kept in program order), dashed (may swap) or red (this order breaks it) for the chosen model, SC, TSO (x86) or RVWMO (RISC-V). A grid of the four results (r1, r2) marks each allowed or never under that model, and clicking one fills in an order that gives it. Clickable slots add a fence w,r on either core. A panel says whether the order is allowed and why.
teaches: Under SC one of the loads must see a 1, but letting a load go ahead of its core's earlier store, as a store buffer does, allows r1 = 0, r2 = 0; a fence between them on both cores forbids it again.
```

<details class="more"><summary>More detail: why SC forbids (0,0), and what TSO is</summary>

Under SC the possible results (r1, r2) are (0,1), (1,0) and (1,1): whichever store comes last in the single order is preceded by the other store, so the load after it sees a 1. With store buffers, both stores sit in buffers while both loads read memory, giving **(0,0)**. The x86-TSO paper shows exactly this test and notes that the result cannot arise from any interleaving, so "modern x86 multiprocessors do not have a sequentially consistent semantics".

**Total store order (TSO)**, x86's model as formalised by that paper, is SC plus a store buffer. Loads are not reordered with older loads, stores not with older stores, stores not with older loads; only a load may pass an older store to a *different* address. A core's own loads check its buffer first. RISC-V offers TSO as the optional **Ztso** extension.

| Model | Load may pass an earlier store | Message passing r1 = 1, r2 = 0 | Examples |
|---|---|---|---|
| SC | no | forbidden | an idealised reference |
| TSO | yes (store buffer) | forbidden | x86; RISC-V with Ztso |
| Weak (relaxed) | yes | allowed unless ordered | RISC-V RVWMO, Arm, POWER |

</details>

## Relaxed ordering and fences

RISC-V's model, **RVWMO** (RISC-V Weak Memory Ordering), lets two writes, or two reads, to different addresses appear in either order. A flag can then arrive before its data. A **fence** instruction stops that: no other core sees what comes after it before what came before it.

```figure
id: litmus-mp-fences
kind: interactive
what: The message-passing test in the same layout. Core 0, the producer, writes the data x = 1 then the flag y = 1; core 1, the consumer, reads the flag r1 = y then the data r2 = x. The learner clicks operations into a memory order or clicks a result in the grid; arrows show which pairs the chosen model (SC, TSO or RVWMO, starting at RVWMO) keeps in order. Clickable slots add a fence w,w on the producer and a fence r,r on the consumer. Under RVWMO the result r1 = 1, r2 = 0 stays allowed with either fence alone and becomes never only with both; under SC and TSO it is never.
teaches: RVWMO lets the flag be seen before the data, and a fence is needed on both sides, the producer's writes and the consumer's reads, to forbid it.
```

<details class="more"><summary>More detail: the rules, the encodings, and the fixed code</summary>

**Checked against the specification.** The RISC-V manual (chapter 18) defines RVWMO by one global memory order that must respect **preserved program order** and the load value axiom. None of its thirteen preserved-program-order rules orders two stores, or two loads, to different addresses without a fence, an acquire or release bit, or a dependency between them. So the message-passing result r1 = 1, r2 = 0 is permitted. The manual's summary: memory instructions from another hart "may observe the memory instructions from the first hart being executed in a different order".

**FENCE** takes a predecessor and a successor set, each any mix of device input (I), output (O), memory reads (R) and writes (W). The top 12 bits are fm (4 bits), pred (4) and succ (4), then `rs1`, funct3 = 000, `rd` and opcode 0001111. Encodings: `fence rw,rw` 0x0330000F, `fence w,w` 0x0110000F, `fence r,r` 0x0220000F, `fence w,r` 0x0120000F. `FENCE.TSO` (fm = 1000, `rw,rw`, 0x8330000F) orders everything except a store before a later load, which is what TSO gives for free.

Message passing, fixed (a0 holds the address of x, a1 of y):

```asm
# core 0, producer
    li    t0, 1
    sw    t0, 0(a0)     # x = 1, the data
    fence w, w          # data before flag
    sw    t0, 0(a1)     # y = 1, the flag

# core 1, consumer
wait:
    lw    t1, 0(a1)     # r1 = y
    beqz  t1, wait      # spin until the flag is 1
    fence r, r          # flag before data
    lw    t2, 0(a0)     # r2 = x, now guaranteed to be 1
```

For store buffering, `fence w,r` between each core's store and load removes (0,0); on x86 the equivalent is `MFENCE`, which in the x86-TSO model flushes the store buffer.

Programmers rarely write fences by hand. C11 atomics name the ordering, and the compiler emits the right fences for each target: a **release** store keeps everything before it ahead of it, an **acquire** load keeps everything after it behind it.

```c
#include <stdatomic.h>

int data;
atomic_int flag;

void producer(void) {
  data = 42;
  atomic_store_explicit(&flag, 1, memory_order_release);
}

int consumer(void) {
  while (!atomic_load_explicit(&flag, memory_order_acquire)) {
  }
  return data; /* sees 42 */
}
```

A fence costs lost overlap: the core may have to drain its store buffer and hold back later memory operations until earlier ones are visible. Use only as much ordering as the algorithm needs.

</details>

## Common mistakes

- **Mixing up coherence and consistency.** Coherence is about one address; consistency is about the order across addresses. A fully coherent machine can still give r1 = 0, r2 = 0 in the store-buffering test.
- **Assuming code that works on x86 works everywhere.** TSO keeps two writes in order; RVWMO does not.
- **Handing over data with a plain flag.** Without a fence, neither the compiler nor the hardware has to keep your order.
- **Ignoring false sharing.** Counters written by different cores in one line can stop a program getting faster with more cores.
- **Thinking a fence makes writes arrive sooner.** It only forbids some orders, and the core may wait at it.

## Check yourself

<details><summary>1. A line is in state E in core 0's cache. Core 0 writes to it. What goes on the bus, and what state results?</summary>

Nothing goes on the bus. In E, core 0 has the only copy and it is unchanged, so the cache silently changes E to M and writes the data. That silent change is why MESI has an E state: a read followed by a write costs one bus message instead of two.
</details>

<details><summary>2. Three cores read a line (all in S), then one of them writes it. What are the three states afterwards? On a 16-core chip, how many caches does the write disturb with snooping, and with a directory?</summary>

The writer ends in M and the other two go to I. Snooping broadcasts the request, so all 16 − 1 = 15 other caches check their tags, though only two hold the line. The directory knows the two other sharers and sends just 2 invalidations.
</details>

<details><summary>3. Four threads each increment their own 8-byte counter in an array of four, in a tight loop, and the program is no faster than with one thread. Why, and what is the fix? How much memory do the padded counters use?</summary>

All four counters fit in 4 × 8 = 32 bytes, inside one 64-byte line, so the cores take turns owning the line: false sharing. Put each counter on its own 64-byte line. The four then use 4 × 64 = 256 bytes, and each core keeps its line in M with no traffic.
</details>

<details><summary>4. In the store-buffering test (core 0: x = 1, then r1 = y; core 1: y = 1, then r2 = x; both start at 0), which results are possible under SC, and which under TSO?</summary>

Under SC: (0,1), (1,0) and (1,1), never (0,0), because whichever store comes last in the single order is preceded by the other store, so the load after it reads 1. Under TSO all four, including (0,0): each store can wait in its core's store buffer while the other core's load reads the old 0. A `fence w,r` on both cores removes (0,0).
</details>

<details><summary>5. A producer writes data and then a flag; a consumer waits for the flag and then reads the data. Is a fence needed under TSO (x86)? Under RVWMO? Where?</summary>

Under TSO, no hardware fence: writes stay in order and reads stay in order, so seeing the flag means seeing the data (the compiler must still be told not to reorder them). Under RVWMO, yes, on both sides: `fence w,w` between the producer's two writes and `fence r,r` between the consumer's two reads. One fence alone still lets the other side reorder.
</details>

<details><summary>Challenge (uses More detail): 6. Eight cores wait for a lock held for 1000 cycles. Why does test-and-test-and-set cause far less traffic than test-and-set?</summary>

Test-and-set retries with an atomic swap, a write, so each retry takes the line in M and moves it between caches: up to 8 × 1000 ÷ 50 = 160 transfers if each core retries every 50 cycles. Test-and-test-and-set spins on a plain load, which hits in each waiter's cache in S and sends nothing until the holder releases the lock. The release invalidates the copies once; the waiters re-read and one swap succeeds.
</details>

## Go deeper

**Try it.** Time two threads incrementing adjacent counters, then counters 64 bytes apart (check your machine's line size first). Run the store-buffering test on real hardware with `litmus7` from the diy tool suite, and compare an x86 machine with an Arm or RISC-V one.

**Read.** The Primer by Sorin, Hill and Wood (free, under Sources) is the standard introduction; its second edition adds GPUs. The x86-TSO paper is short. The RISC-V manual's RVWMO chapter and its appendix of litmus tests explain each rule.

**Books.** Hennessy and Patterson, *Computer Architecture: A Quantitative Approach*; Herlihy and Shavit, *The Art of Multiprocessor Programming*.

**Next:** measuring performance, where Amdahl's law asks whether more cores help.
