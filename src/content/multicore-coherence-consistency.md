---
title: "Multicore: cache coherence and memory consistency"
summary: Why chips have many cores, how hardware keeps private caches coherent (snooping, directories, MESI), what memory-ordering rules programmers can rely on, and why GPUs and accelerators take a different path.
level: advanced
minutes: 55
prerequisites: [modern-cpu-microarchitecture]
reviewed: 2026-11-27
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

A modern server CPU holds dozens of cores, and an AI accelerator holds hundreds or thousands of compute units. All of them touch the same data: model weights, activations, work queues, locks. Whether they see the same values at the same time is a question about caches (coherence) and about ordering (consistency), and getting either wrong produces bugs that appear once in a million runs.

For an AI chip designer the chapter has two uses. First, it explains why a CPU pays so much for shared memory (snoop traffic, directories, atomic instructions) and why GPUs and accelerators mostly refuse to pay it: they make the programmer state where synchronisation happens. Second, it is the background for the host-to-accelerator links covered later, where the question "is the device's memory coherent with the CPU's caches?" decides how simple the programming model is.

## What you will be able to do

- Explain the power and ILP arguments that pushed the industry to multicore, with a computed example.
- State the two coherence invariants, trace the MESI protocol through a two-core example, and read a state-transition diagram.
- Compare snooping and directory protocols and say when each scales.
- Recognise false sharing and fix it.
- Distinguish coherence from consistency, and predict which outcomes of a small litmus test are allowed under sequential consistency, TSO and a weak model.
- Use fences, atomics, compare-and-swap and a spinlock correctly, and say what each costs.
- Explain why GPUs and many accelerators are not hardware-coherent, and what coherent chip-to-chip links change.

This chapter assumes you know the out-of-order core, caches and the memory hierarchy from the earlier chapters.

## Core ideas

### Why multicore: the walls

For decades, each process generation made transistors faster and smaller, and designers turned that into higher clock rates and more elaborate single cores. Around the mid-2000s that stopped paying. The Berkeley report "The Landscape of Parallel Computing Research" (2006) states the new conventional wisdom as three walls:

- the **power wall**: power is expensive and transistors are "free", so a chip can hold more transistors than there is power to switch;
- the **memory wall**: loads and stores are slow while multiplies are fast; the report says modern microprocessors can take 200 clocks to reach DRAM while a floating-point multiply may take four;
- the **ILP wall**: there are diminishing returns from finding more instruction-level parallelism, the machinery of the previous chapter.

The report's conclusion was that "increasing parallelism is the primary method of improving processor performance". Put several simpler cores on a die and rely on software parallelism.

The power argument is easy to see with the standard model of dynamic power, P ∝ C·V²·f (switched capacitance, supply voltage squared, frequency). Suppose, as a simplification that holds only over a limited range, that voltage must scale with frequency, so P ∝ f³ per core. Take one core at frequency f as the baseline: power 1, throughput 1. Now two cores at half the frequency: power 2 × 0.5³ = **0.25**, and throughput 2 × 0.5 = **1.0** if the work is perfectly parallel. Two cores at 0.8 f give power 2 × 0.8³ = 1.02 and throughput 1.6. The same power buys 60 % more throughput. The model ignores leakage power and assumes perfectly parallel work; the chapter on performance analysis shows why the second assumption is usually false. A later chapter covers power in detail.

### Shared memory and the coherence problem

In a **shared-memory** multiprocessor, all cores read and write one address space. Each core has private caches (L1, often L2) and the cores share a last-level cache and DRAM. The problem: if core 0 caches address A and core 1 then writes A, core 0's cached copy is stale. Without a mechanism to prevent that, programs would read old values indefinitely.

**Cache coherence** is the hardware mechanism that makes the private caches behave as if there were a single copy of each memory location. The Primer by Sorin, Hill and Wood defines it with two invariants:

1. **Single-writer, multiple-reader (SWMR).** At any given (logical) time, for any memory location, either exactly one core may write it (and read it), or any number of cores may read it.
2. **Data-value invariant.** The value of a location at the start of an epoch equals its value at the end of its last read-write epoch.

Time is divided into **epochs** in which either one writer or several readers hold the location. Most protocols are **invalidate protocols**: to write, a core first sends messages that remove all other copies; to read, it obtains the current value and ends any other core's write epoch. Coherence is per location. It says nothing about the order in which writes to different locations become visible; that is consistency, later in this chapter.

Coherence is tracked at the granularity of a **cache line**, typically 64 bytes on current x86 and many other designs (a design parameter, not a law). One line holds 64 ÷ 8 = 8 eight-byte variables.

### The MESI protocol

Each line in each cache is in one of four **stable states**. The Primer defines them as follows:

| State | Meaning |
|---|---|
| **M** (Modified) | Valid, exclusive, owned, and dirty. This cache may read and write; no other cache has a valid copy; memory is stale. |
| **E** (Exclusive) | Valid, exclusive, clean. Read-only until written; no other cache has a copy; memory is up to date. |
| **S** (Shared) | Valid, read-only. Other caches may have copies. |
| **I** (Invalid) | Not present or stale; may not be read or written. |

The E state is the "E" in MESI, and the reason it exists is a common pattern: read a line, then write it. In MSI (without E), the read miss gets the line in S, and the later store needs a second transaction for write permission. In MESI, a read miss with no other sharers gets the line in E, and the later store silently changes E to M with no bus traffic. The Primer notes this can eliminate half of the coherence transactions in that common scenario and that the E state is used in almost all commercial protocols. (Some protocols add an **Owned** state, which allows a dirty line to be shared while one cache remains responsible for supplying it; MOESI.)

Real protocols have additional **transient states** while a request is in flight, which are the hard part to design and verify. The stable-state picture below is what you need to reason about behaviour.

```figure
id: mesi-state-diagram
kind: diagram
what: The four MESI states as nodes (M, E, S, I) with labelled transitions. From I: local read with no other sharer goes to E; local read with sharers goes to S; local write goes to M (issuing a read-for-ownership that invalidates others). From E: local write goes to M silently (no bus transaction); remote read goes to S; remote write goes to I. From S: local write goes to M (issuing an upgrade/invalidate); remote write goes to I; remote read stays S. From M: local read and write stay M; remote read goes to S (supplying data and writing back); remote write goes to I (supplying data). Local events drawn in one colour, remote (snooped) events in another.
teaches: How each core's local actions and other cores' observed requests move a line between the four states, and which transitions generate bus traffic.
```

### Snooping and directory protocols

Coherence needs a way for caches to learn about each other's requests.

**Snooping.** Requests are broadcast on a shared medium that every cache watches (snoops). Each cache checks its tags and responds if it has the line. With a bus, all caches see the same requests in the same order, which makes the protocol simple. The cost is that every request goes to every cache: with N cores, a write miss causes N − 1 tag lookups. A single shared bus also saturates as cores are added.

**Directory.** A **directory** records, for each line, which caches hold it and in what state. A cache sends its request to the line's **home** node (the place holding that line's directory entry), which forwards messages only to the caches that matter. For a 64-core chip and a line shared by 3 cores, a write miss needs invalidations to 3 caches, instead of lookups in 63. Directories scale to many cores and to networks that are not buses, but they add the directory storage and an extra hop of latency for requests. Designs can combine the two, for example snooping within a small group of cores and a directory between groups.

### A worked MESI trace

Two cores, one line holding variable A. I ran the sequence through a small script that implements the stable-state MESI rules (the script is a simplified model, with a single line and no transient states):

| Step | C0 state | C1 state | What happens |
|---|---|---|---|
| start | I | I | Both caches empty |
| C0 reads A | **E** | I | Miss; no other sharer, so the line arrives in E from memory |
| C1 reads A | **S** | **S** | Miss; C0 supplies or memory supplies; both now S |
| C0 writes A = 5 | **M** | **I** | C0 holds S, so it sends an invalidate (upgrade); C1 goes to I |
| C1 reads A | **S** | **S** | C1 misses; C0 holds the dirty line, supplies the data, memory is updated; M → S |
| C1 writes A = 6 | **I** | **M** | C1 sends an invalidate; C0 goes to I |
| C0 writes A = 7 | **M** | **I** | C0 misses (it is I); it fetches the line with intent to write; C1's dirty data is supplied, and C1 goes to I |

Note what each step costs: only the first access and the transfers between cores generate traffic. A core repeatedly writing a line it already holds in M generates none.

### False sharing

Coherence works on whole lines, so two cores can interfere without sharing any data. If core 0 increments `counter[0]` and core 1 increments `counter[1]`, and both 8-byte counters lie in the same 64-byte line, every write by one core invalidates the other's copy, though the variables are independent. The line **ping-pongs** between caches. In the worst case, with strictly alternating writes, N increments by each core cause 2 × N line transfers: 20 for N = 10, and 2,000,000 for N = 1,000,000, each of which takes far longer than a hit in a core's own cache. The Primer defines **false sharing** exactly this way: two cores reading and writing different data that happen to reside on the same cache block.

The fix is to place data that different cores write on different lines, by padding or aligning each counter to 64 bytes. Four counters then use 4 × 64 = 256 bytes instead of 4 × 8 = 32, trading memory for speed. Larger lines make false sharing more likely, as the Primer notes.

```figure
id: false-sharing-line
kind: diagram
what: Two panels. Left, one 64-byte cache line drawn as eight 8-byte slots, with counter[0] in slot 0 (written by core 0) and counter[1] in slot 1 (written by core 1); arrows show the line bouncing between core 0's L1 and core 1's L1, each write marked invalidate. Right, the padded layout: two separate 64-byte lines, one per counter, each staying in its own core's L1 in state M with no arrows between caches.
teaches: Why independent variables on one line interfere, and how padding to line size removes the ping-pong.
```

### Interconnects for cores, and NUMA

Coherence messages travel on the on-chip interconnect, which connects cores, caches and memory controllers. Common topologies:

- **Bus.** One shared set of wires. Simple, and a natural ordering point for snooping, but it serialises all traffic.
- **Crossbar.** Any input to any output at once. Fast and expensive; it grows with the square of the number of ports.
- **Ring.** Each node connects to two neighbours. Cheap, but the distance grows with the number of nodes: the average hop count between two nodes on a bidirectional 64-node ring is 16 (computed by enumerating all pairs).
- **Mesh.** Nodes on a 2-D grid, each connected to its neighbours. On an 8 × 8 mesh the average Manhattan distance between node pairs (including a node to itself) is 5.25 hops, against 16 for the 64-node ring, and the mesh also has far more total bandwidth.

A **NUMA** (non-uniform memory access) system has memory attached to different parts of the machine, such as each socket's own DRAM, so access time depends on where the data lives. Software places data near the threads that use it, and a directory is the usual coherence mechanism across sockets. The rule of thumb: coherence and synchronisation are cheap within a core's private cache, more expensive across the shared cache, and much more across sockets.

### Consistency: the order in which operations appear

Coherence gives each location a single story. **Memory consistency** says what order of reads and writes to *different* locations another core may observe. The RISC-V manual puts it plainly: a memory consistency model is a set of rules specifying the values that can be returned by loads of memory.

The intuitive model is **sequential consistency (SC)**: the result of any execution is as if all cores' operations were interleaved in a single order, with each core's operations in program order. It is the model most people assume. It is also expensive to implement, because it forbids many optimisations: a core cannot let a load pass an earlier store that is still waiting in a buffer.

Real hardware uses a **store buffer**: when a core executes a store, it parks the value in a FIFO buffer and continues, rather than waiting for ownership of the line. The core's own loads check the buffer first; other cores cannot see the buffered value yet. This makes stores effectively free, and it changes what other cores can observe.

The classic test is **store buffering (SB)**. Two cores, with x and y initially 0:

| Core 0 | Core 1 |
|---|---|
| `x = 1` | `y = 1` |
| `r1 = y` | `r2 = x` |

Under SC, I enumerated every interleaving: the possible results (r1, r2) are (0,1), (1,0) and (1,1). The outcome (0,0) is impossible, because whichever store comes last in the interleaving is preceded by the other store. With store buffers, both stores sit in buffers while both loads read memory, so **(0,0) is allowed**. The x86-TSO paper shows exactly this example and notes it cannot arise from any interleaving, so "modern x86 multiprocessors do not have a sequentially consistent semantics".

**Total Store Order (TSO)** is the model x86 implements (as formalised by the x86-TSO paper), and the model that a store-buffer machine gives you: SC plus store buffering. Loads are not reordered with older loads; stores are not reordered with older stores; stores are not reordered with older loads; but a load may pass an older store to a *different* address. That single relaxation is all that distinguishes TSO from SC. In my simulation of the **message passing (MP)** test (core 0 writes `x = 1` then `y = 1`; core 1 reads `r1 = y` then `r2 = x`), TSO forbids the outcome r1 = 1, r2 = 0, exactly like SC: the data is always visible once the flag is.

**Weak (relaxed) models** allow more. RISC-V's RVWMO (RISC-V Weak Memory Ordering) says that code on one hart appears to execute in order to that hart, but another hart may observe its memory instructions "being executed in a different order", so multithreaded code "may require explicit synchronization". (A **hart** is RISC-V's term for a hardware thread.) Under a weak model, the message-passing outcome r1 = 1, r2 = 0 is permitted unless the programmer orders the accesses: the writes may become visible in either order, or the reads may execute in either order. ARM, POWER and others are also relaxed, with differences in detail. RISC-V also defines an optional Ztso extension that gives TSO behaviour.

| Model | Store → load reordering | Message passing (r1=1, r2=0) | Examples |
|---|---|---|---|
| SC | no | forbidden | an idealised reference |
| TSO | yes (via store buffer) | forbidden | x86; RISC-V with Ztso |
| Weak | yes | allowed unless ordered | RISC-V RVWMO, Arm, POWER |

```figure
id: litmus-sb-timeline
kind: timing
what: The store-buffering test on two cores, drawn as two timelines with a store buffer box under each core. Core 0 executes store x=1 into its store buffer, then load y, which reads 0 from memory because core 1's store y=1 is still in core 1's buffer; core 1 does the mirror image. After both loads, the buffers drain to memory. The final registers r1=0 and r2=0 are circled with a caption saying this is impossible under sequential consistency but allowed under TSO. A second row shows the same test with a fence between store and load on each core, where the loads wait until the buffer drains and the outcome (0,0) is impossible.
teaches: How store buffering produces an outcome no interleaving can, and how a fence restores it.
```

### Fences

A **fence** (barrier) instruction orders the memory operations before it relative to those after it. In RISC-V, `FENCE` takes a predecessor set and a successor set, each any combination of device input (I), output (O), memory reads (R) and writes (W): no other hart can observe any operation in the successor set before any operation in the predecessor set. The instruction format is fm (4 bits), pred (4), succ (4) in the top 12 bits, then `rs1`, a function code, `rd` and the opcode 0001111. I computed the encodings: `fence rw,rw` is 0x0330000F, `fence w,w` is 0x0110000F, and `fence r,r` is 0x0220000F. `FENCE.TSO` (fm = 1000, `rw,rw`, encoded 0x8330000F) orders everything except store-to-load, which is what x86-TSO gives for free.

The two tests, fixed:

```
# SB, fixed: the fence forces the store to be visible before the load
core 0:  sw x1, 0(x_x)      core 1:  sw x1, 0(x_y)
         fence w,r                   fence w,r
         lw r1, 0(x_y)               lw r2, 0(x_x)

# MP, fixed: ordering on both sides
core 0:  sw x1, 0(x_x)      core 1:  lw r1, 0(x_y)   # spin until r1 == 1
         fence w,w                   fence r,r
         sw x1, 0(x_y)               lw r2, 0(x_x)   # now guaranteed to see x == 1
```

On x86 the equivalent of the SB fence is `MFENCE`, which in the x86-TSO model flushes the thread's store buffer. In practice, programmers rarely write fences by hand. They use language-level atomics (C11 and C++11 `memory_order_acquire`, `memory_order_release`, `memory_order_seq_cst`) and the compiler emits the right fences for each target. A **release** store orders everything before it ahead of it; an **acquire** load orders everything after it behind it; the message-passing idiom is "write data, release-store the flag" and "acquire-load the flag, read data".

The cost of a fence is lost overlap: the core must drain its store buffer, and, on an out-of-order core, hold back later memory operations until earlier ones are visible. That can mean waiting for coherence transactions to complete, so use only as much ordering as the algorithm needs.

### Atomics and locks

Ordering is not enough when several cores update the same location: two cores doing `counter = counter + 1` each read, add and write back, and one update can be lost. An **atomic read-modify-write** performs the whole sequence indivisibly. Hardware typically implements it by getting the line in M (exclusive) state and holding it for the duration, so no other core can intervene.

RISC-V's "A" extension offers two styles. **AMO** (atomic memory operation) instructions such as `amoadd.w` and `amoswap.w` do one read-modify-write in a single instruction. **LR/SC** (load-reserved, store-conditional) is a pair: `lr` loads and places a reservation on the address; `sc` stores only if no other hart has written the reserved bytes in between, writing a nonzero value to its destination register on failure. The RISC-V manual gives a compare-and-swap built from LR/SC:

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

**Compare-and-swap (CAS)** writes a new value only if the location still holds an expected one. It is the building block of lock-free data structures: read the current value, compute a new one, CAS, retry on failure.

A **spinlock** uses an atomic swap to acquire a lock. The manual's example, a test-and-test-and-set lock, reads: loop on an ordinary load until the lock looks free, then try `amoswap.w.aq` (acquire) to take it, and release with `amoswap.w.rl` (release) storing 0. The `.aq` and `.rl` bits give the acquire and release ordering, so no separate fences are needed.

Why test first? Think in terms of the coherence protocol. In a **test-and-set** lock, each waiting core repeatedly executes a swap, which is a write: each attempt needs the line in M state and steals it from whoever holds it. In a simple model, 8 waiters attempting every 50 cycles for 1000 cycles generate up to 8 × 1000 ÷ 50 = 160 ownership transfers during one hold, all of it interconnect traffic that delays the lock holder. In **test-and-test-and-set**, the waiters spin on a plain load, which hits in each core's own cache with the line in S state and generates no traffic until the holder writes 0. The release invalidates the 8 copies once, they re-read, and one wins the swap.

The general cost of synchronisation is therefore coherence transfers. A lock or an atomic counter updated by many cores is a single line passed from cache to cache, so contended atomics do not scale with core count. Designs that avoid it include per-core counters combined at the end, and padding to avoid false sharing.

### GPUs and accelerators

Everything above is the price of a **hardware-coherent** shared memory. The second edition of the Primer explains that early GPUs chose not to implement hardware cache coherence for their L1 caches, because graphics workloads do not share data or synchronise often (the L1 caches do not enforce the SWMR invariant). The absence has a visible consequence for programmers: in the model the Primer describes, a GPU fence orders operations only with respect to threads in the same thread block (the same CTA, in NVIDIA's PTX terms), and early GPU programmers who needed threads in different blocks to synchronise had to use loads and stores that bypass the L1 and meet at the shared L2.

GPU programming models therefore expose **scopes**. NVIDIA's PTX memory model (ISA version 9.5) has every strong operation specify one of four scopes: `.cta` (threads in the same thread block), `.cluster` (the same cluster of blocks), `.gpu` (all threads on the same device) and `.sys` (all threads in the program, including other devices and the host). Synchronisation within a block can go through the nearest cache and is cheap; synchronisation at system scope is the most expensive. The programmer pays only for the sharing they ask for. The next chapter builds on this when it describes thread blocks.

Most AI accelerators go further: they have no cache coherence in the CPU sense. Data lives in software-managed on-chip memories, a DMA engine moves it, and the compiler schedules transfers and synchronisation explicitly. This follows from the previous chapter's argument: coherence hardware costs area, energy and latency that dense, regular workloads do not need.

At the system level, the question reappears for CPU-to-device links. If a device's memory and the CPU's caches are not coherent, software must flush and invalidate caches and pin buffers around every transfer (as in the earlier chapter on DMA). A **cache-coherent interconnect** lets the device and the CPU share memory directly. The Compute Express Link consortium describes CXL as a "cache-coherent interconnect for processors, memory expansion and accelerators" which "maintains memory coherency between the CPU memory space and memory on attached devices". A later chapter on chip-to-chip links covers what the available links offer.

## Worked example: a producer, a consumer and a counter

Two threads share a work queue slot and a completion counter on a RISC-V machine with RVWMO.

**The slot (message passing).** The producer writes the task descriptor `task` and then sets `ready = 1`. The consumer spins until `ready == 1` and then reads `task`. Without ordering, the consumer may observe `ready = 1` and a stale `task`, because RVWMO may make the stores visible in either order. Add `fence w,w` between the producer's stores and `fence r,r` between the consumer's flag read and data read, or use a release store of `ready` and an acquire load. With either, the consumer is guaranteed to see the new descriptor.

**The counter.** Both threads increment `done` after finishing a task. A plain `lw`, `addi`, `sw` can lose an update: both read 5 and both write 6. Use `amoadd.w`, a single atomic read-modify-write; the final value is always 7 after two increments from 5.

**The layout.** Suppose `ready` and `done` are adjacent 4-byte variables in the same 64-byte line, written by different cores. Every `ready` write invalidates the line in the core that increments `done`, and the reverse, so the pair ping-pongs. Align each to 64 bytes. The cost is 128 bytes instead of 8 for the two variables, and the traffic disappears.

**What the check costs.** If the consumer instead took a test-and-set lock around the whole queue, and eight consumers polled it, the model above predicts up to 160 transfers per 1000 cycles of lock hold. Per-thread queues or a test-and-test-and-set lock avoid it.

## How to read a coherence state-transition diagram

A protocol diagram (such as the stable-state MESI diagram figure above, or the tables in the Primer) has a conventional structure.

1. **Nodes are line states in one cache.** Read the diagram as the life of one line in one core's cache, not of the whole system.
2. **Arrows are events, labelled event / action.** There are two kinds of event: **local** (this core's load or store) and **remote** (a request from another core observed by snooping, or a forwarded request in a directory protocol). A label such as "Store / invalidate others" means: on a local store, send invalidations.
3. **Start from I** and follow a load, then a store, to see how a line reaches E, S and M.
4. **Check the traffic.** Transitions with no bus action (E → M, or M staying M on a hit) are the cheap ones. Transitions that issue a request (I → S, S → M) cost latency and bandwidth.
5. **Look for what is hidden.** Basic diagrams show only stable states. A real controller has transient states, such as "waiting for data after a store miss", and it must handle a remote request that arrives while a line is in transition; this is where bugs live.
6. **Pair the views.** For any two-core scenario, draw both cores' diagrams side by side and check the SWMR invariant after each step: never an M beside any valid copy, and never two M copies.

## Common mistakes

- **Confusing coherence with consistency.** Coherence is about one location; consistency is about the order across locations. A fully coherent machine can still show the SB outcome (0,0).
- **Assuming sequential consistency.** Code that works on x86 may fail on a weaker ARM or RISC-V core, because TSO forbids reorderings that weaker models allow.
- **Using a `volatile` or plain flag for synchronisation.** Without atomics or fences, neither the compiler nor the hardware must keep the order you wrote; use the language's atomic types.
- **Ignoring false sharing.** A multithreaded loop that scales on one thread and collapses on two is a sign of it.
- **Assuming an atomic increment is free.** Each one needs the line exclusively; many cores updating one atomic serialise.
- **Spinning with a write.** A test-and-set loop floods the interconnect; spin on a read first.
- **Thinking fences make writes arrive faster.** They constrain order; they do not speed anything up, and they cost overlap.
- **Treating GPU memory as CPU-style coherent.** Across thread blocks, communication needs the right scope and ordering, and plain loads and stores may not be visible.

## Check yourself

<details><summary>1. A line is in state E in core 0's cache. Core 0 writes to it. What happens on the bus, and what state results?</summary>

Nothing is sent on the bus. In E, core 0 has the only copy and it is clean, so the cache silently changes the state from E to M and writes the data. This silent upgrade is the reason MESI has an E state: a read followed by a write costs one transaction rather than two.
</details>

<details><summary>2. Three cores read a line (all in S), then one writes it. List the resulting states, and count the invalidations in a directory protocol versus the lookups in a snooping protocol on a 16-core chip.</summary>

The writer ends in M and the other two go to I. The directory knows the two other sharers, so it sends 2 invalidations. A snooping protocol broadcasts the request and every one of the other 16 − 1 = 15 caches looks up its tags, though only two have the line.
</details>

<details><summary>3. Four threads each increment their own 8-byte counter in a global array `long c[4]` in a tight loop, and the program is no faster than with one thread. Why, and what is the fix? How much memory does the fix use?</summary>

All four counters occupy 4 × 8 = 32 bytes, inside one 64-byte line, so the cores take turns owning it: false sharing. Pad or align each counter to 64 bytes. The array then uses 4 × 64 = 256 bytes, and each core keeps its line in M with no coherence traffic.
</details>

<details><summary>4. Which of these final results (r1, r2) are possible in the SB test under SC, and under TSO? Core 0: x=1; r1=y. Core 1: y=1; r2=x. Initially x=y=0.</summary>

Under SC: (0,1), (1,0), (1,1); never (0,0), because the store that comes later in any interleaving is preceded by the other store, so one of the loads sees a 1. Under TSO all four are possible, including (0,0), because each store can sit in its core's store buffer while the other core's load reads the old value from memory. A `fence w,r` between the store and the load on each core (or `MFENCE` on x86) removes (0,0).
</details>

<details><summary>5. In a message-passing program the producer writes data, then flag; the consumer waits on the flag, then reads data. Is a fence needed on x86? On RISC-V with RVWMO? Why do the answers differ?</summary>

On x86 (TSO), stores are not reordered with other stores and loads not with other loads, so the pattern works as written, apart from compiler reordering, which atomics or compiler barriers handle. On RVWMO, the two stores (or the two loads) may be observed in either order, so you need `fence w,w` on the producer and `fence r,r` on the consumer, or release/acquire operations. They differ because TSO is stronger: it forbids load→load and store→store reordering, which RVWMO allows.
</details>

<details><summary>6. Eight cores contend for one lock for 1000 cycles. Why does test-and-test-and-set generate far less traffic than test-and-set?</summary>

Test-and-set retries with an atomic swap, which is a write, so each retry needs the line exclusively and moves it between caches (up to 8 × 1000 ÷ 50 = 160 transfers if each core retries every 50 cycles). In test-and-test-and-set the waiters spin on a plain load, which hits in their own cache with the line shared; no messages are sent until the holder releases, which invalidates the copies once. Then each waiter misses and re-reads, and one swap succeeds.
</details>

## Go deeper

**Experiments.** Write two threads that increment adjacent counters, then counters 64 bytes apart (C with `_Alignas(64)`, or Rust with `#[repr(align(64))]`), and time both on your machine; the gap is false sharing. Check your hardware's line size first, because it is not 64 bytes everywhere. For consistency, run the SB litmus test in a loop on real hardware with `herd7` and the `litmus7` tool from the diy suite, which exist for exactly this purpose, and compare the counts on x86 and on an Arm or RISC-V machine if you have one.

**Read.** The Primer by Sorin, Hill and Wood (free to download from the sources above) is the standard introduction, with full protocol tables; its second edition adds the chapter on GPUs. The x86-TSO paper is short and shows how to present a memory model as an abstract machine. The RISC-V unprivileged manual's chapters on the A extension and RVWMO have litmus tests with explanations.

**Books.** *Computer Architecture: A Quantitative Approach* by Hennessy and Patterson has chapters on multiprocessors and thread-level parallelism. *The Art of Multiprocessor Programming* by Herlihy and Shavit covers locks, atomics and lock-free structures from the software side.

**Where this goes next.** The next chapter, on measuring performance, turns the question "does adding cores help?" into numbers using Amdahl's law. The GPU chapter then takes the scoped, non-coherent model to its limit.
