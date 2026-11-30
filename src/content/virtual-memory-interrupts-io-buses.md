---
title: Virtual memory, interrupts, I/O and on-chip buses
summary: How a processor gives each program its own addresses with page tables and a TLB, reacts to events with traps, talks to devices through registers and DMA, and moves data inside a chip with a valid/ready handshake.
level: advanced
minutes: 30
format: lessons
prerequisites: [caches-memory-hierarchy, serial-buses-uart-i2c-spi]
needs:
  - caches, hits and misses | caches-memory-hierarchy
  - interrupts and interrupt routines | microcontrollers-arduino
  - registers at fixed addresses (memory-mapped I/O) | microcontrollers-arduino
  - hex, binary and bit fields | binary-arithmetic-number-formats
  - reading signals against a clock in a waveform | simulation-testbenches-waveforms
  - RISC-V instructions such as lw, sw and ecall | instruction-sets-riscv
reviewed: 2026-11-30
sources:
  - The RISC-V Instruction Set Manual, Volume II: Privileged Architecture (version 20260120; Sv39, traps, mstatus, mtvec, mcause) | https://docs.riscv.org/reference/isa/_attachments/riscv-privileged.pdf
  - AMBA AXI and ACE Protocol Specification, ARM IHI 0022H (2020) | https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/IHI0022H_amba_axi_protocol_spec.pdf
  - AMBA APB Protocol Specification v2.0, ARM IHI 0024C (2010) | https://www.eecs.umich.edu/courses/eecs373/readings/IHI0024C_amba_apb_protocol_spec.pdf
  - RISC-V Platform-Level Interrupt Controller specification | https://github.com/riscv/riscv-plic-spec/blob/master/riscv-plic.adoc
  - Linux kernel documentation, Dynamic DMA mapping Guide | https://docs.kernel.org/core-api/dma-api-howto.html
  - SPDK documentation, Submitting I/O to an NVMe Device (queues and doorbells) | https://spdk.io/doc/nvme_spec.html
  - OpenSBI README (M-mode firmware and the Supervisor Binary Interface) | https://raw.githubusercontent.com/riscv-software-src/opensbi/master/README.md
---

## Why this matters

An AI accelerator never works alone. A host CPU gives it memory, starts it by writing to one of its registers, lets it copy the data itself, and hears through an interrupt that it has finished. Inside the chip, blocks pass data with a handshake. This chapter shows each piece, using RISC-V.

## What you will be able to do

- Turn a virtual address into a physical one by walking a RISC-V page table.
- Follow a trap from its cause to the handler and back.
- Find the clock edges where a VALID/READY handshake moves data.

## Each program gets its own addresses

Programs use **virtual addresses**. The hardware translates each one to a **physical address**, a real place in memory, one **page** (4 KiB) at a time: it swaps the page number and keeps the **offset** inside the page. Two programs can use the same address safely.

```figure
id: virtual-address-pages
kind: interactive
what: Three columns. Left and right, the 8 virtual pages (32 KiB) of program A and of program B, each labelled code, data, heap, unmapped or stack; in the middle, 12 physical pages, coloured by which program owns them or marked free. One orange marker, dragged up and down, sets a virtual address that both programs use; an arrow from each program's page lands in a different physical page, at the same offset. A panel splits the address into page number and offset and gives each program's physical address, or a page fault for an unmapped page.
teaches: The page number is translated and the offset is kept; each program has its own map, so the same virtual address reaches different memory, and an unmapped page cannot be reached.
```

<details class="more"><summary>More detail: what translation buys, and who may change the map</summary>

The indirection buys three things.

1. **Isolation.** Each process (a running program) has its own address space, so it cannot read or corrupt another's memory, nor the operating system's.
2. **Flexibility.** The operating system can place a process's data anywhere in physical memory, in scattered pieces, and can leave parts of the address space unmapped or move them to disk.
3. **Protection.** Each page can be marked read-only, executable or user-accessible, so a bug that writes into code, or runs data as code, becomes a fault instead of silent damage.

A page is 4 KiB = 4096 bytes = 2<sup>12</sup>, so the low 12 bits of an address are the offset. The rest is the **virtual page number (VPN)**, translated to a **physical page number (PPN)**. The data structure that holds the map is the **page table**.

**Privilege levels.** Protection only works if a program cannot switch it off. RISC-V runs code at a privilege level: User (U, encoding 00) for applications, Supervisor (S, 01) for an operating-system kernel, and Machine (M, 11) for the lowest-level firmware. Only M is mandatory; a system may implement M alone, M and U, or all three (for Unix-like operating systems). Changing the page table, or turning interrupts off, needs a higher level. A U-mode program asks the kernel for a service with `ecall`, an instruction that deliberately causes an exception: the hardware switches up a level and jumps to a handler the kernel installed, never to an address the program chose. x86 and Arm have the same idea under other names (rings; exception levels).

</details>

## Sv39: three table reads per address

RISC-V's **Sv39** scheme uses 39-bit virtual addresses. The page number splits into three 9-bit indices. The `satp` register points to the first **page table**; each index picks one of a table's 512 eight-byte entries, which points to the next table. The last entry gives the physical page.

```figure
id: sv39-page-walk
kind: interactive
what: A 39-bit virtual address as a row of clickable bits, coloured into VPN[2] (bits 38:30), VPN[1] (29:21), VPN[0] (20:12) and the 12-bit offset, for the worked example 0x40123456 (VPN[2] = 1, VPN[1] = 0, VPN[0] = 291, offset 0x456). Below, three 512-entry tables as strips, from satp's root at 0x80001000 down to level 0, each with a draggable marker on the entry its index picks and the entry's address and contents (0x80001008 holds 0x20000801, 0x80002000 holds 0x20000c01, 0x80003918 holds the leaf 0x20048cd7). At the bottom, the physical page 0x80123 joined with the offset gives 0x80123456. Presets switch to a code address, a stack address and an unmapped address that faults at the root; a load or store choice shows a store page fault on read-only code; a step-through reveals one table read at a time.
teaches: Each 9-bit field is an index into one 512-entry table, each level costs a memory read, the offset is copied unchanged, and an empty entry stops the walk with a page fault.
```

<details class="more"><summary>More detail: the entry format, the walk step by step, and the worked example</summary>

**The layout,** from the RISC-V privileged specification:

- The virtual address is 39 bits: VPN[2] (bits 38:30), VPN[1] (29:21), VPN[0] (20:12) and a 12-bit offset. Each 9-bit field selects one of 2<sup>9</sup> = 512 entries. In a 64-bit register, bits 63 to 39 must all equal bit 38, or the access faults. The space is 2<sup>39</sup> bytes = 512 GiB.
- A page table is exactly one page: 512 entries × 8 bytes = 4096 bytes.
- `satp` holds the physical page number of the root table and a mode field that selects Sv39 (or Bare, no translation).
- A physical address is a 44-bit PPN and a 12-bit offset: 56 bits.

Each 64-bit **page-table entry (PTE)**:

| Bits | Field | Meaning |
|---|---|---|
| 63 | N | Svnapot extension (contiguous-translation hint) |
| 62:61 | PBMT | Svpbmt extension (page-based memory types) |
| 60:54 | reserved | must be zero |
| 53:10 | PPN | physical page number (PPN[2] 53:28, PPN[1] 27:19, PPN[0] 18:10) |
| 9:8 | RSW | reserved for supervisor software; hardware ignores them |
| 7 | D | dirty: written since last cleared |
| 6 | A | accessed: read, written or fetched since last cleared |
| 5 | G | global mapping, present in all address spaces |
| 4 | U | accessible from U-mode |
| 3 | X | executable |
| 2 | W | writable |
| 1 | R | readable |
| 0 | V | valid |

If R, W and X are all zero, the entry is a **pointer** to the next table; otherwise it is a **leaf**, and the bits are its permissions. `W=1, R=0` is reserved. If V is 0, the entry is invalid and software may use the other 63 bits, for example to record where a swapped-out page lives on disk. A leaf at level 1 maps a 2 MiB **megapage**, at level 2 a 1 GiB **gigapage**; each must be aligned to its own size.

**The walk** (the specification's translation algorithm, with LEVELS = 3 and PTESIZE = 8):

1. Start at the root, `satp.PPN × 4096`, with level i = 2.
2. Read the PTE at table address + VPN[i] × 8.
3. If V = 0, or reserved bits are set, or R = 0 with W = 1: **page fault**.
4. If R = 1 or X = 1, it is a leaf: go to step 5. Otherwise set i = i − 1 (a fault if below 0), table address = PTE.PPN × 4096, and go to step 2.
5. Check the leaf: U against the current privilege mode, R, W and X against the access type, and superpage alignment. Any violation is a page fault. If A is clear (or the access is a store and D is clear), hardware either sets those bits atomically or, with the Svade extension, raises a page fault so software sets them.
6. The physical address is the leaf's PPN joined to the offset. For a superpage, the lower VPN fields are copied into the physical address.

The A and D bits tell the operating system which pages are in use and which it must write back to disk before reusing them.

**Worked example.** `satp` holds root PPN 0x80001 (table at 0x80001000). A U-mode load from 0x40123456; table contents invented, encoding exact.

- Split: 0x40123456 gives VPN[2] = 1, VPN[1] = 0, VPN[0] = 0x123 = 291, offset 0x456. Check: (1 << 30) | (0 << 21) | (0x123 << 12) | 0x456 = 0x40123456.
- Level 2: PTE at 0x80001000 + 1 × 8 = **0x80001008** holds 0x20000801: V = 1, R = W = X = 0, a pointer to PPN 0x20000801 >> 10 = 0x80002.
- Level 1: PTE at 0x80002000 + 0 × 8 = **0x80002000** holds 0x20000c01, a pointer to PPN 0x80003.
- Level 0: PTE at 0x80003000 + 291 × 8 = **0x80003918** holds **0x20048cd7**. Its low byte 1101 0111 gives V = R = W = 1, X = 0, U = 1, G = 0, A = D = 1: a user read-write leaf, PPN 0x20048cd7 >> 10 = 0x80123.
- Result: 0x80123 × 4096 + 0x456 = **0x80123456**, after three PTE reads.

With U = 0 or V = 0 in the leaf, the same load raises a load page fault (cause 13); a store to a page with W = 0 raises a store page fault (cause 15).

**Sparse trees.** Absent regions need no tables. A process with code near 0x10000, a heap at 0x40123456 and a stack near the top of the lower half of the space, at 0x3fffffe000, has VPN[2] values 0, 1 and 255: one root, three level-1 and three level-0 tables, 7 × 4096 bytes = **28 KiB**. A flat table for all 2<sup>27</sup> virtual pages would need 2<sup>27</sup> × 8 bytes = 1 GiB.

</details>

## The TLB remembers translations

Three extra memory reads before every load would be ruinous. The **TLB** (translation lookaside buffer) is a small cache of recent translations, looked up by page number. Only the first access to a page walks the tables; the rest hit.

```figure
id: tlb-stride-hits
kind: interactive
what: A 16 KiB array at virtual 0x40120000 drawn as a strip of four 4 KiB pages, with one tick per read; tall red ticks are TLB misses, short green ones hits. An orange dot on a ruler sets the step between reads (64 B to 4 KiB). Below, a 4-entry TLB lists the translations it holds (0x40120000 → 0x80120000 and so on), and a bar shows the average time per read on a scale from 101 cycles (all hits) to 401 (all misses). A switch changes to 2 MiB pages, which cover the whole array with one entry.
teaches: Only the first read of each page pays for a walk, so reads close together almost always hit, reads a page apart always miss, and bigger pages cover more memory per TLB entry.
```

<details class="more"><summary>More detail: misses, flushes, reach and huge pages</summary>

A TLB is usually fully or highly associative and sits beside the L1 cache. On a hit the physical page number comes back in about the time of a cache lookup. On a miss, a hardware **page-table walker** (or, on some architectures, software) walks the tables and installs the result. The RISC-V specification calls it an address-translation cache and lets it hold stale entries until software runs `SFENCE.VMA`, the instruction that flushes cached translations after the kernel edits a page table.

An entry usually carries an **address-space identifier (ASID)**, so switching processes does not flush the whole TLB: other processes' entries simply do not match. Global mappings (G = 1) match in every address space, which suits the kernel's own pages.

**A simple cost model** (ignores that PTEs may sit in the data caches, and takes a flat memory latency): a TLB lookup 1 cycle, a memory access 100 cycles, a miss 3 extra memory reads.

- Hit rate 99 %: 1 + 100 + 0.01 × 300 = **104 cycles**.
- Hit rate 90 %: 1 + 100 + 0.10 × 300 = **131 cycles**.

These numbers are illustrative, not measured. The shape carries over: translation is nearly free on a hit and costs more than the access itself on a miss.

**TLB reach** is entries × page size. A hypothetical 64-entry TLB covers 64 × 4 KiB = 256 KiB with 4 KiB pages, and 64 × 2 MiB = 128 MiB with megapages. Programs that stream through gigabytes, such as a CPU preparing training data, benefit from huge pages: each entry covers 512 times more. A device that translates addresses through an IOMMU (see the DMA lesson) has its own translation cache, with the same kind of miss cost.

</details>

## A trap runs a handler, then returns

A **trap** hands control to a **handler**, code the operating system installed. An **exception** comes from the running instruction, such as a load from an unmapped page (a **page fault**). An **interrupt** comes from outside, such as a timer. Registers `mepc` and `mcause` record where and why; `mret` returns.

```figure
id: trap-timeline
kind: interactive
what: A six-instruction program at 0x10000 to 0x10014 (addi, lw, add, sw, addi, addi) beside a handler at mtvec = 0x80000000, whose first row is the hardware's trap entry and whose last is mret. Numbered badges give the order in which rows run; an arrow jumps into the handler and a green arrow returns. In timer-interrupt mode, clicking an instruction makes the timer fire while it runs: it finishes and the return lands on the next instruction. In page-fault mode, clicking the lw or the sw makes it fault: it is marked red, and after the handler maps the page the same instruction runs again. A panel shows mepc, mcause (0x8000000000000007 for the timer, 13 or 15 for the faults), mtval and that interrupts stay off until mret.
teaches: An interrupt is taken between instructions and resumes at the next one; an exception stops the instruction that caused it, which runs again after the handler; mepc and mcause record where and why.
```

<details class="more"><summary>More detail: what the hardware does, cause codes, faults on purpose, interrupt controllers and latency</summary>

**On a trap into M-mode** (S-mode traps work the same way with `s`-prefixed registers):

1. `mepc` gets the address of the instruction that was interrupted or that faulted.
2. `mcause` gets the reason: its top bit is the Interrupt flag, the lower bits the code.
3. `mtval` gets extra information, such as the faulting address for a page fault (or zero, where an implementation does not record it).
4. In `mstatus`, MPIE ← MIE, MIE ← 0 (interrupts off), and the previous privilege mode goes to MPP.
5. The program counter jumps to `mtvec`.

`mret` restores MIE from MPIE and the privilege mode from MPP, and jumps to `mepc`. Turning interrupts off on entry lets the handler save registers without being interrupted.

Handlers rely on **precise exceptions**: when the handler runs, every instruction before the faulting one has completed and none after it has started. Without this, a page fault could not be fixed and the instruction retried. Out-of-order processors, in the next chapter, need extra machinery to keep this promise.

**mtvec modes.** In Direct mode every trap jumps to the base. In Vectored mode exceptions still go to the base, but interrupts jump to base + 4 × cause: the machine timer (cause 7) goes to base + 0x1c, the specification's own example.

**Cause codes:** interrupt 7 machine timer, interrupt 11 machine external (from the interrupt controller); exception 2 illegal instruction, 8, 9 and 11 `ecall` from U, S and M-mode, 12, 13 and 15 instruction, load and store page faults. A machine timer interrupt reads 0x8000000000000007 on a 64-bit core and 0x80000007 on a 32-bit one; a load page fault reads 13.

**Delegation.** By default every trap goes to M-mode. The `medeleg` and `mideleg` registers send chosen exceptions and interrupts straight to S-mode, which uses `sepc`, `scause`, `stval` and `stvec`.

**Most page faults are not errors.** Operating systems use them on purpose:

- **Demand paging.** Nothing is mapped at first; the first touch faults, the handler allocates a page and fills in the PTE, and the instruction runs again.
- **Copy-on-write.** After `fork`, parent and child share read-only pages; the first write faults and the handler gives the writer its own copy.
- **Swapping.** A page moved to disk has V = 0; the next access faults and the handler reads it back.
- **A real bug.** A wild pointer hits an unmapped address and the kernel kills the process.

A page fault costs far more than a cache miss: it runs operating-system code, and millions of cycles if disk is involved.

**Interrupt controllers.** A core has few interrupt inputs and a system has many sources, so a controller collects them. In RISC-V's **PLIC** (Platform-Level Interrupt Controller), each source has a priority (0 means never; ties go to the lower source ID), and each target (a privilege mode on one core, called a context) has an enable bit per source and a threshold: a source interrupts only if enabled and above the threshold. The handler **claims** an interrupt by reading the claim register, which returns the highest-priority pending source and clears its pending bit, and **completes** it by writing the same ID back. For source 35 and context 1 (offsets from the PLIC base): priority at 4 × 35 = 0x8c; pending bit 35 mod 32 = 3 of the word at 0x1000 + 4 × (35 ÷ 32) = 0x1004; enable bit 3 of the word at 0x2000 + 0x80 × 1 + 4 × 1 = 0x2084; threshold at 0x200000 + 0x1000 × 1 = 0x201000 and claim/complete at 0x201004.

**Latency and polling.** Interrupt latency runs from the event to the first useful handler instruction: the device raising its line, arbitration, flushing in-flight instructions, trap entry, saving registers, decoding the cause. A device finishing thousands of operations per second can swamp a core, so fast drivers may **poll** (check a status word repeatedly) or coalesce completions. The SPDK storage library does not enable interrupts at all and polls, which it describes as usually more efficient because interrupts are expensive.

</details>

## Devices are registers at addresses

As on the Arduino, a device is controlled through registers at fixed addresses: **memory-mapped I/O**. On a chip, an **interconnect** passes each load or store to whatever owns that address. Reading a device register can change it, so it is never cached.

```figure
id: soc-bus-topology
kind: interactive
what: A block diagram of a small invented SoC beside its memory map. The CPU connects to an AXI interconnect, which reaches the boot ROM, a scratchpad SRAM, DRAM and an AXI-to-APB bridge; behind the bridge, an APB bus reaches a UART, the DMA engine's registers and the interrupt controller (PLIC). Dashed interrupt lines run from the UART and DMA engine to the PLIC and on to the CPU. Clicking a memory-map row (0x0000_1000 boot ROM 4 KiB, 0x0C00_0000 interrupt controller 64 MiB, 0x1000_0000 UART 4 KiB, 0x1000_1000 DMA engine 4 KiB, 0x2000_0000 SRAM 1 MiB, 0x4000_0000 nothing, 0x8000_0000 DRAM 2 GiB), a block or a register button lights the path from the CPU and explains how that address behaves; the DMA engine's STATUS register sits at 0x1000_1000 + 0x04 = 0x1000_1004.
teaches: Memory and devices share one address space, the interconnect routes by address, device registers sit on a slower bus behind a bridge, and a device register behaves differently from memory.
```

<details class="more"><summary>More detail: reading memory maps and register maps, side effects, and boot</summary>

**Reading a memory map.** Check, in order: the address width; the base and size of each region, and that none overlap; each region's type (memory, device registers, reserved); and its attributes (cacheable, executable). Sizes should be powers of two with each base aligned to its size, because simple address decoders compare only the high bits. The map in the drawing passes these checks.

**Reading a register map.** Each register has an **offset** from the peripheral's base, a width, a reset value, and an access type per field: RW (read and write), RO (read-only), WO (write-only) or W1C (write 1 to clear: writing 1 clears that bit, writing 0 leaves it, so software can clear one status bit without a read-modify-write that might lose another). The absolute address is always base + offset. Note reserved bits (usually write zero, ignore on read) and which registers have side effects on read.

**Why a device register is not memory.**

- **Reads can have side effects.** Reading the PLIC claim register clears a pending bit; reading a UART receive register takes a byte out of its queue.
- **Caching and reordering must be controlled.** A cached status register would be read stale forever. The PBMT field of a RISC-V PTE (Svpbmt) can mark a page as I/O or non-cacheable, and the memory-ordering rules treat I/O accesses specially. Drivers use fences when one register store must be visible before another.

**Two buses.** The **APB** (Advanced Peripheral Bus) is simple and slow, for registers; full **AXI** carries the data. A typical SoC puts AXI on the data paths and AXI-Lite or APB behind bridges for registers. Large chips replace a shared bus with a **crossbar** (every manager reaches every subordinate when the destinations differ) or a **network-on-chip (NoC)**, a mesh or ring of small routers carrying AXI-like transactions as packets. The design problems (topology, deadlock avoidance, buffering) are those of any network.

**Boot.** After reset a core starts at a fixed **reset vector** chosen by the platform (the RISC-V specification leaves it to a platform specification). DRAM is not yet set up, so the first code lives in on-chip ROM or flash. A common RISC-V Linux chain is boot ROM, then M-mode firmware, then a bootloader, then the kernel in S-mode. OpenSBI is open-source M-mode firmware implementing the Supervisor Binary Interface, through which S-mode software asks M-mode for services. An accelerator typically boots a small control core from ROM, which loads more firmware before exposing its queues to the host.

</details>

## DMA copies while the CPU works

Copying 4,096 bytes takes the CPU 1,024 four-byte stores. A **DMA engine** (direct memory access) copies by itself: the CPU writes the source, destination and length into its registers, starts it, and gets an interrupt when it is done.

```figure
id: dma-offload
kind: interactive
what: A buffer strip from 0 to 16 KiB whose end is dragged to set its size (4,096 bytes to start). Below, two timelines. The CPU copies it - the CPU lane is a long red bar of load, store, load, store, 1,024 times for 4 KiB, and other work waits. A DMA engine copies it - the CPU lane has a short orange block for four register writes (SRC, DST, LEN, start), then a green stretch free for other work, then a blue interrupt block, while the DMA engine lane carries the copy. Read-outs give the loads and stores against 4 register writes plus 1 interrupt.
teaches: With DMA, the CPU's work for a copy stays at a few register writes and one interrupt whatever the size, and the CPU is free meanwhile.
```

<details class="more"><summary>More detail: the three DMA problems, the IOMMU, and how a host drives an accelerator</summary>

A device doing DMA reads and writes memory itself, as a bus **manager**. The Linux kernel's DMA documentation spells out three problems every driver must handle.

**Addresses.** A device sees **bus addresses**, which are not necessarily CPU physical addresses: "in some systems, bus addresses are identical to CPU physical addresses, but in general they are not." A device with a narrow address register reaches only part of memory, so the driver declares its addressing capability (a DMA mask) and asks the kernel to map each buffer, getting back the address the device should use.

**Contiguity.** A buffer contiguous in virtual memory is usually scattered across physical pages. An engine with one start address and a length cannot follow that, so the kernel allocates physically contiguous memory, or the engine supports **scatter-gather** lists of (address, length) pieces, or an IOMMU hides the scattering.

**Coherence.** If a CPU cache holds a newer copy of a buffer, a device reading DRAM sees stale data; if a device writes DRAM, the cache holds the old value. The kernel offers **coherent** mappings, long-lived and kept in sync, and **streaming** mappings for one transfer, where ownership passes back and forth and the kernel flushes or invalidates cache lines. Where the interconnect keeps device accesses coherent in hardware, this work shrinks; the multicore chapter covers that.

An **IOMMU** is the device-side counterpart of the CPU's translation hardware: it translates and checks device addresses with its own page tables, gives a device a contiguous view of scattered pages, and stops a faulty or malicious device from touching memory it was not given.

**How a host drives an accelerator.** Most drivers follow the **command-queue and doorbell** pattern, which the NVMe storage interface documents publicly:

1. The driver allocates a **submission queue** in host memory (64-byte commands in NVMe) and a **completion queue** (16-byte entries), and gives the device their addresses through registers. The device's registers appear in a window of host physical addresses (on PCIe, set by its base address registers).
2. To submit work it writes commands into free slots, then writes the new tail index to a 32-bit **doorbell register**. One doorbell can publish a batch.
3. The device fetches the commands by DMA, does the work, writes results by DMA, and writes a **completion entry**. A phase bit that flips on each pass round the ring tells new entries from old.
4. The host notices by interrupt or by polling the phase bit, and writes a **head doorbell** to free the slots.

Each side owns one pointer of each queue, which avoids locks. GPUs and AI accelerators use the same pattern for kernel launches and copies. Each submission has a fixed cost (one register write, one DMA fetch, one completion), which is why work is batched. The driver also **pins** data buffers (stops the operating system moving or swapping them) and maps them for the device, which is why frameworks ask for pinned host memory for fast transfers.

</details>

## VALID and READY: data moves on one edge

Inside a chip, blocks pass data with a **handshake**. The sender raises **VALID** when it has data; the receiver raises **READY** when it can take it. Data moves at a rising clock edge where both are high. Once VALID is up, it stays up until then. Arm's **AXI** bus works this way.

```figure
id: valid-ready-handshake
kind: interactive
what: A waveform over ten clock cycles with edges T0 to T10 and the rows clock, VALID, READY and DATA, starting with the three cases on one diagram - VALID first (VALID rises after T1, READY after T2, transfer at T3), READY first (transfer at T6) and both together (transfer at T9). Clicking a cycle of VALID or READY flips it, and dragging along a row paints it high or low. Green dots mark each transfer edge; shading marks cycles where the sender waits with its data held; dropping VALID before a transfer is flagged as a rule violation. A sender and receiver drawn above show the cycle under the cursor, with items D0, D1, D2 moving across. Presets give an always-ready receiver and a busy one.
teaches: A transfer is exactly the clock edge where VALID and READY are both high, in either order, and VALID must be held, with its data stable, until then.
```

<details class="more"><summary>More detail: the AXI rules, bursts, APB, and reading a bus timing diagram</summary>

**AXI** (Advanced eXtensible Interface, part of Arm's AMBA family) splits a link between a **manager** (master in older texts) and a **subordinate** (slave) into five channels: write address (AW), write data (W), write response (B), read address (AR) and read data (R). Each has its own VALID/READY pair, so a manager can issue many requests before data returns, and reads and writes do not block each other.

**The rules** (AXI specification, chapter A3):

- A source must not wait for READY before asserting VALID.
- Once VALID is asserted, it must stay asserted, with the information stable, until the transfer.
- A destination may wait for VALID before asserting READY, may assert READY earlier, and may drop READY again before VALID arrives.
- There must be no combinational path from inputs to outputs.

The first rule prevents deadlock: if both sides waited for the other, nothing would move. The same pattern is the standard way to build any flow-controlled pipeline stage, and you will write it in RTL often. Across channels, a subordinate must wait for both ARVALID and ARREADY before asserting RVALID, and must not wait for RREADY first; a write response comes only after the last data beat.

**Bursts.** One address describes a burst: AxLEN (beats minus 1), AxSIZE (bytes per beat, for example 0b100 for 16 bytes) and the type: FIXED (same address, for FIFOs), INCR (incrementing) or WRAP (wrapping in an aligned block, for cache-line fills). AXI4 allows INCR bursts of 1 to 256 beats; FIXED bursts are limited to 16 beats, and WRAP bursts must be 2, 4, 8 or 16 beats.

- **A burst must not cross a 4 KiB boundary**, so it never straddles two subordinates. 8 beats of 16 bytes from 0x0FC0 end at 0x0FC0 + 127 = 0x103F, in the next 4 KiB block: illegal, so split it.
- 256 beats × 16 bytes = 4096 bytes fits only from a 4 KiB-aligned start. AxLEN = 255 for 256 beats, 15 for 16.
- A WRAP burst of 4 beats of 4 bytes from 0x34 wraps at the 16-byte boundary 0x30: 0x34, 0x38, 0x3c, 0x30, so a cache gets the missing word first.

Raw bandwidth is width × clock: 128 bits at 1 GHz is 16 bytes × 10<sup>9</sup>/s = 16 GB/s each way, a ceiling that wait states and short bursts reduce. Transactions carry IDs: same-ID requests stay in order, different IDs may complete out of order, so a fast SRAM need not wait behind slow DRAM. AXI4-Lite is a subset with one-beat bursts, for control registers.

**APB** has three states: IDLE, SETUP and ACCESS. A transfer raises the select (PSELx) for one cycle with PENABLE low (SETUP), then PENABLE goes high (ACCESS) with address, write flag and data held stable. The peripheral holds PREADY low to add wait cycles. The shortest transfer is two cycles; 3 wait cycles make 2 + 3 = 5. PSLVERR signals an error in the last cycle. No pipelining, no bursts: simplicity is the point.

**Reading a bus timing diagram.** Find the clock and the sampling edge (rising, in AMBA). Group the signals by direction. Find the transfer: for VALID/READY, the first rising edge where both are high; for APB, the first ACCESS edge with PREADY high. Check what must stay stable between phases. Count cycles from request to transfer, and note who waited for whom.

</details>

## Common mistakes

- **Thinking a page fault is always a bug.** Operating systems fault on purpose: the handler maps the page and the load runs again.
- **Expecting an exception to resume at the next instruction.** It reruns the instruction that trapped; an interrupt resumes at the next one.
- **Forgetting the TLB after changing a page table.** It can still hold the old translation until it is flushed.
- **Caching a device register.** The CPU would keep reading an old copy.
- **Making VALID wait for READY.** If each side waits for the other, nothing ever moves. The sender raises VALID as soon as it has data.

## Check yourself

<details><summary>1. With 4 KiB pages, a program's virtual page 1 is mapped to physical page 7. What physical address does virtual address 0x1A2C reach?</summary>

A 4 KiB page has a 12-bit offset, the last three hex digits. 0x1A2C is page 1, offset 0xA2C. Swap the page number and keep the offset: 7 × 4096 + 0xA2C = 0x7A2C.
</details>

<details><summary>2. Why does Sv39 use 9-bit indices, and how big is one page table?</summary>

Nine bits pick one of 2<sup>9</sup> = 512 entries. At 8 bytes each, a table is 512 × 8 = 4096 bytes: exactly one 4 KiB page. Three 9-bit indices plus the 12-bit offset make the 39 bits.
</details>

<details><summary>3. A program reads a 16 KiB array every 64 bytes, using 4 KiB pages. How many reads are there, and how many TLB misses if the TLB starts empty? What changes with a 4 KiB step?</summary>

16,384 ÷ 64 = 256 reads over 4 pages. Only the first read of each page misses: 4 misses, 252 hits. With a 4 KiB step there are 4 reads, each in a new page, so all 4 miss.
</details>

<details><summary>4. In the trap drawing, a timer interrupt arrives while the add at 0x10008 runs. What is mepc, and where does mret return? What if instead the lw at 0x10004 page-faults?</summary>

The add finishes, so mepc = 0x1000c, the first instruction not yet run, and mret returns there. For the page fault, mepc = 0x10004, the lw itself: after the handler maps the page, the lw runs again.
</details>

<details><summary>5. VALID rises just after edge T1 and READY just after edge T3. At which edge does the data move? Could the sender lower VALID at T2 because nobody took the data?</summary>

At T4, the first rising edge where both are high. No: once VALID is up it must stay up, with the data unchanged, until the transfer.
</details>

<details><summary>Challenge (uses More detail): 6. Split the virtual address 0xC0001ABC into its Sv39 fields.</summary>

0xC0001ABC = 1100 0000 0000 0000 0001 1010 1011 1100. Offset (bits 11:0) = 0xABC. VPN[0] (20:12) = 1. VPN[1] (29:21) = 0. VPN[2] (38:30) = 3, because 0xC0000000 = 3 × 2<sup>30</sup>. Check: 3 × 2<sup>30</sup> + 1 × 4096 + 0xABC = 0xC0001ABC.
</details>

<details><summary>Challenge (uses More detail): 7. With the simple cost model (TLB 1 cycle, memory 100 cycles, a miss 3 extra reads), by how much does the average access time rise when the hit rate falls from 99 % to 90 %?</summary>

At 99 %: 1 + 100 + 0.01 × 300 = 104 cycles. At 90 %: 1 + 100 + 0.10 × 300 = 131 cycles. (131 − 104) / 104 = 26 % slower, under a model that ignores caching of page-table entries.
</details>

<details><summary>Challenge (uses More detail): 8. A vectored-mode mtvec has base 0x80000000. Where does the handler start for a machine external interrupt (cause 11), and for a page fault?</summary>

Interrupt: base + 4 × 11 = 0x80000000 + 0x2c = 0x8000002c. A page fault is an exception, and in Vectored mode all exceptions go to the base, 0x80000000.
</details>

<details><summary>Challenge (uses More detail): 9. A manager wants to read 512 bytes over a 64-bit AXI4 bus with INCR bursts from 0x1F80. What AxLEN and AxSIZE would one burst use, and is it legal?</summary>

8 bytes per beat (AxSIZE = 0b011), so 64 beats and AxLEN = 63. It covers 0x1F80 to 0x1F80 + 511 = 0x217F, crossing the 4 KiB boundary at 0x2000: illegal. Split it there: (0x2000 − 0x1F80) / 8 = 16 beats (AxLEN = 15), then 48 beats (AxLEN = 47).
</details>

<details><summary>Challenge (uses More detail): 10. A driver writes a command, then rings the doorbell. Why must the command be visible to the device first, and what might the driver need?</summary>

The doorbell tells the device to fetch the command by DMA. If the doorbell write overtook the command write, the device would read an old or half-written command. The driver needs a memory barrier between the two stores, and if the queue memory is cached and the device is not coherent, a cache flush of the command's lines. The Linux DMA guide notes that even coherent memory needs barriers for ordering.
</details>

## Go deeper

**Read the specifications.** The RISC-V privileged manual's Sv39 and machine-mode chapters are short and precise; read its virtual address translation process once. For AXI, read chapter A3 of the AMBA AXI specification, which holds the handshake and burst rules.

**Do it.** Write a page-table walker in Python that takes a dictionary of physical memory and a virtual address, and check it against the worked example. On Linux, run `perf stat -e dTLB-load-misses,page-faults` on an array walk with a 4 KiB step, then a 64-byte step.

**Books.** *Computer Organization and Design: RISC-V Edition* by Patterson and Hennessy; *Operating Systems: Three Easy Pieces* by Remzi and Andrea Arpaci-Dusseau, free online.
