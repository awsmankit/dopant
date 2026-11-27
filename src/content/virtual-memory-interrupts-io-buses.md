---
title: Virtual memory, interrupts, I/O and on-chip buses
summary: How a processor isolates programs with page tables, reacts to events with traps and interrupts, talks to devices with registers, DMA and bus protocols, and how a host driver controls an accelerator.
level: advanced
minutes: 55
prerequisites: [caches-memory-hierarchy, serial-buses-uart-i2c-spi]
reviewed: 2026-11-27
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

A GPU or AI accelerator is not a computer on its own. It sits behind a host CPU that allocates its memory, loads its programs, and tells it when to start. Every step of that conversation uses the machinery in this chapter: the host's page tables decide which memory the device may touch (through an IOMMU), the driver starts work by writing to a memory-mapped register, a DMA engine moves the tensors, and the device reports back with an interrupt or a status word the host polls.

Inside the chip, the accelerator's compute blocks, SRAMs, DMA engines and control CPU are joined by an on-chip bus or network, commonly speaking a handshake protocol such as AXI. If you design or verify such a chip, you will write and review register maps, handshake logic and address decoders. If you only program one, you will meet page faults, pinned memory and DMA mappings whenever performance suddenly falls.

The chapter uses RISC-V because its privileged specification is public, short and precise. The ideas are the same on x86 and Arm; only field layouts and register names differ.

## What you will be able to do

- Split a virtual address into page-table indices and walk a page table by hand, including what each flag bit in an entry does.
- Explain what a TLB is for, estimate its effect on average memory-access time, and say what causes a page fault.
- Follow what the hardware and the software each do when a trap (an exception or an interrupt) occurs, and read the trap CSRs.
- Compute the address of a register in a memory-mapped peripheral and explain why a device register is not like ordinary memory.
- Explain DMA, the cache-coherence problem it creates, and what an IOMMU adds.
- Read a VALID/READY waveform, state the AXI rules that prevent deadlock, and check an AXI burst for legality.
- Describe the path of a command from a driver to an accelerator: queue, doorbell, DMA, completion.

This chapter assumes you know how caches work and how two chips exchange bytes over a serial bus.

## Core ideas

### What virtual memory is for

Programs on a general-purpose machine use **virtual addresses**: addresses in a private space that the hardware translates into **physical addresses**, the addresses that actually select a location in DRAM or a device. This indirection buys three things.

1. **Isolation.** Each process has its own address space, so one process cannot read or corrupt another's memory, nor the operating system's.
2. **Flexibility.** The operating system can place a process's data anywhere in physical memory, in scattered pieces, and can leave parts of the address space unmapped (empty) or move them to disk.
3. **Protection with granularity.** Each page can be marked read-only, executable or user-accessible, so a bug that writes into code, or runs data as code, becomes a fault instead of silent damage.

Memory is divided into fixed-size **pages**, usually 4 KiB (1 KiB = 1024 bytes; 4 KiB = 4096 bytes = 2<sup>12</sup>). A virtual address splits into a **virtual page number (VPN)**, which is translated, and a **page offset** (the low 12 bits), which is copied unchanged. The translation maps a virtual page to a **physical page number (PPN)**. The data structure that stores the mapping is the **page table**.

### Privilege levels: who may change the mapping

Protection only works if the code being protected cannot switch it off. Hardware therefore runs code at a **privilege level**, and certain operations (changing the page table, disabling interrupts, touching some registers) are only allowed at higher levels. RISC-V defines three: User (U, encoding 00) for applications, Supervisor (S, 01) for an operating-system kernel, and Machine (M, 11) for the lowest-level firmware. Only M is mandatory. A system may implement M alone (simple embedded systems), M and U, or all three (systems running Unix-like operating systems), as the RISC-V privileged specification lists. x86 and Arm have the same idea under other names (rings; exception levels).

A U-mode program asks the kernel for services with an instruction (`ecall` in RISC-V) that deliberately causes an exception. The hardware switches to a higher privilege level and jumps to a handler the kernel installed; the program cannot jump into the kernel at an arbitrary address.

### Page tables: the Sv39 format

A flat table with one entry per virtual page would be enormous for a 64-bit address space, and mostly empty. Real systems use a **multi-level page table**: a tree in which each level is indexed by a slice of the virtual address. RISC-V's Sv39 scheme (a 39-bit virtual address space, 512 GiB) uses three levels. The specification defines:

- The virtual address is 39 bits: VPN[2] (bits 38:30), VPN[1] (bits 29:21), VPN[0] (bits 20:12), and a 12-bit page offset. Each VPN field is 9 bits, so it selects one of 2<sup>9</sup> = 512 entries. (For 64-bit addresses, bits 63 to 39 must all equal bit 38, or the access faults.)
- A page table is exactly one page (4096 bytes) holding 512 page-table entries (PTEs) of 8 bytes each: 512 × 8 = 4096.
- The physical page number of the root table sits in the `satp` register, together with a mode field that selects Sv39 (or Bare, meaning no translation).
- A physical address has a 44-bit PPN and a 12-bit offset (56 bits in total).

Each 64-bit PTE has this layout, from the specification (Figure 70):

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

The R, W and X bits do double duty. If all three are zero, the entry is a **pointer** to the next-level table. Otherwise it is a **leaf**, a final translation, and the bits give the permissions. (A writable page must also be readable; `W=1, R=0` is reserved.) If V is 0 the entry is invalid, and software may use the other 63 bits for its own purposes, for example to record where a swapped-out page lives on disk. Any level can hold a leaf, so Sv39 also supports 2 MiB megapages (a leaf at level 1) and 1 GiB gigapages (a leaf at level 2); each must be aligned to its own size.

```figure
id: sv39-page-walk
kind: diagram
what: A three-level Sv39 page-table walk for the worked example address 0x40123456. At left the 39-bit virtual address split into VPN[2]=1, VPN[1]=0, VPN[0]=291 (0x123) and offset 0x456. Three boxes of 512 entries each, labelled root table at physical 0x80001000, level-1 table at 0x80002000, level-0 table at 0x80003000, with arrows from each VPN field to the selected entry (physical addresses 0x80001008, 0x80002000, 0x80003918). The final leaf entry 0x20048cd7 points to physical page 0x80123, joined with offset 0x456 to give physical address 0x80123456. The satp register feeds the root.
teaches: How the three index fields select one entry per level, that each step is a memory read, and how the final physical address is assembled.
```

### The translation algorithm

The specification (section 12.3.2) states the algorithm; for Sv39, LEVELS is 3 and PTESIZE is 8. In plain words:

1. Start at the root table, whose address is `satp.PPN × 4096`, at level i = 2.
2. Read the PTE at (table address) + VPN[i] × 8.
3. If V = 0, or the entry has reserved bits set, or R = 0 with W = 1: raise a **page fault**.
4. If R = 1 or X = 1, this is a leaf: go to step 5. Otherwise it points to a lower table: set i = i − 1 (a fault if that would be below 0), set the table address to PTE.PPN × 4096, and go back to step 2.
5. At a leaf, check that the page is allowed: the U bit against the current privilege mode, then R, W and X against the access type. A superpage whose PPN is not aligned also faults. Violations raise a page fault. If the A bit is clear (or the access is a store and D is clear), either hardware sets those bits atomically, or (with the Svade extension) it raises a page fault and software sets them.
6. The physical address is the leaf's PPN concatenated with the page offset. For a megapage or gigapage leaf at level i > 0, the lower VPN fields are copied into the physical address instead.

The A and D bits tell the operating system which pages are in use and which are modified: it can evict a page not accessed recently, and must write back to disk only pages whose D bit is set.

### Why a TLB exists

Without help, every load or store in Sv39 first needs three memory reads for page-table entries, then the real access: four memory accesses instead of one. The remedy is the **translation lookaside buffer (TLB)**, a small cache of recent translations, indexed by virtual page number, usually fully or highly associative, and sitting beside the L1 cache. On a hit the physical page number comes back in about the time of a cache lookup. On a miss, a hardware **page-table walker** (or, on some architectures, software) performs the walk above, and the result is installed in the TLB. The RISC-V specification calls this structure an address-translation cache, and allows it to hold stale entries until software executes `SFENCE.VMA`, the instruction that flushes cached translations after the kernel edits a page table.

An entry usually also carries an **address-space identifier (ASID)**, so that switching between processes does not require flushing the whole TLB: entries from other processes simply do not match. Mappings marked global (G=1) match in every address space, which suits the kernel's own pages.

A simplified model estimates the effect on average access time (it ignores that page-table entries may sit in the data caches, and takes a flat memory latency). Let a TLB lookup cost 1 cycle, a memory access 100 cycles, and a miss cost three extra memory reads:

- Hit rate 99 %: 1 + 100 + 0.01 × (3 × 100) = **104 cycles**.
- Hit rate 90 %: 1 + 100 + 0.10 × 300 = **131 cycles**.

These numbers are illustrative, not measured from any chip. The shape carries over: translation is nearly free on a hit and costs more than the access itself on a miss.

**TLB reach** is the memory the TLB can cover: entries × page size. A hypothetical 64-entry TLB with 4 KiB pages covers 64 × 4 KiB = 256 KiB. The same TLB with 2 MiB megapages covers 64 × 2 MiB = 128 MiB. This is why programs that stream through gigabytes, such as a CPU preparing training data, benefit from huge pages: each TLB entry covers 512 times more memory.

### Sparse trees, and what a page fault is

The tree saves memory because absent regions need no tables. Take a small process using three separate regions: some code near address 0x10000, a heap at 0x40123456, and a stack near the top of the 39-bit space at 0x3fffffe000. These have different VPN[2] values (0, 1 and 255), so the process needs one root table, three level-1 tables and three level-0 tables: 7 tables × 4096 bytes = **28 KiB**. A flat table covering all 2<sup>27</sup> virtual pages would need 2<sup>27</sup> × 8 bytes = 1 GiB, even for this tiny program.

A **page fault** is the hardware's report that it cannot complete a translation or access. The cause is encoded in the trap's cause code: instruction page fault (12), load page fault (13) or store/AMO page fault (15). Most faults are not errors; the operating system uses V=0 entries and permission bits deliberately:

- **Demand paging.** The kernel maps nothing at first. The first touch faults, and the handler allocates a physical page, fills in a PTE and returns; the instruction re-executes and succeeds.
- **Copy-on-write.** After `fork`, parent and child share pages marked read-only. The first write faults, and the handler copies the page and maps the copy writable.
- **Swapping.** A page evicted to disk has V=0. The next access faults and the handler reads it back.
- **A real bug.** A wild pointer hits an unmapped address and the kernel kills the process.

A page fault costs far more than a cache miss: it runs operating-system code, and if disk is involved, millions of cycles. Accelerator memory management inherits the same machinery: a device that translates addresses through an IOMMU has its own translations that can miss, and in some designs fault, with a cost far above a cache miss.

### Exceptions and interrupts: the trap

A **trap** transfers control from the running program to a handler. There are two kinds.

- An **exception** is synchronous: caused by the instruction that is executing, such as a page fault, an illegal instruction, a misaligned access, or an `ecall`.
- An **interrupt** is asynchronous: caused by an event outside the instruction stream, such as a timer expiring, a network packet arriving, or an accelerator finishing a job.

Handlers rely on the hardware providing **precise exceptions**: when the handler runs, the architectural state looks as if every instruction before the faulting one has completed and none after it has started. Without this, a page fault could not be fixed and the instruction safely retried. Out-of-order processors, covered in the next chapter, need extra machinery to keep this promise.

#### What RISC-V does on a trap into M-mode

The specification defines the sequence; supervisor-mode traps work the same way with `s`-prefixed registers.

1. `mepc` is written with the address of the instruction that was interrupted or faulted.
2. `mcause` is written with the reason. Its top bit is the Interrupt flag; the lower bits are the exception code.
3. `mtval` receives an extra datum, such as the faulting address for a page fault.
4. In `mstatus`, the previous interrupt-enable bit is saved (MPIE ← MIE), interrupts are disabled (MIE ← 0), and the previous privilege mode is saved in MPP.
5. The program counter jumps to the address in `mtvec`.

Return is the `mret` instruction: it restores MIE from MPIE, the privilege mode from MPP, and jumps to `mepc`. Disabling interrupts on entry lets the handler save registers without being interrupted mid-save.

`mtvec` holds a base address and a mode. In Direct mode every trap jumps to the base. In Vectored mode, synchronous exceptions still jump to the base, but interrupts jump to base + 4 × cause. A machine timer interrupt has cause code 7, so it jumps to base + 4 × 7 = base + 0x1c, a figure the specification itself gives as an example. Each slot is four bytes, enough for one jump instruction.

Cause codes are fixed by the specification: interrupt 7 is the machine timer, interrupt 11 the machine external interrupt (from a platform interrupt controller), exception 2 is illegal instruction, 8, 9 and 11 are `ecall` from U-, S- and M-mode, and 12, 13 and 15 are the three page faults. Because the top bit of `mcause` is the interrupt flag, a machine timer interrupt on a 64-bit core reads as 0x8000000000000007, and on a 32-bit core as 0x80000007; a load page fault reads simply 13.

#### Delegation

By default every trap goes to M-mode, which would then have to forward each page fault to the kernel. The `medeleg` and `mideleg` registers let M-mode delegate chosen exceptions and interrupts directly to S-mode, which uses the parallel registers `sepc`, `scause`, `stval` and `stvec`.

#### Interrupt controllers and latency

A core has only a few interrupt inputs, but a system has many sources. An **interrupt controller** collects them, applies priorities and masks, and presents one request to each core. RISC-V's Platform-Level Interrupt Controller (PLIC) works like this, from its specification:

- Each source has a priority; priority 0 means "never interrupt", and ties go to the lower source ID.
- Each target (a privilege mode on one core, called a context) has an enable bit per source and a threshold; a source interrupts only if it is enabled and its priority is above the threshold.
- To service an interrupt the handler **claims** it by reading the claim register, which returns the ID of the highest-priority pending source (or zero) and atomically clears that source's pending bit. When finished it **completes** it by writing the same ID back to the same address, which lets the source's gateway forward its next request.

The memory map is part of the specification, and you can compute an address from it. For source 35 and context 1 (offsets from the PLIC base): the source's priority register is at 4 × 35 = 0x8c; its pending bit is bit 35 mod 32 = 3 of the word at 0x1000 + 4 × (35 ÷ 32) = 0x1004; its enable bit is bit 3 of the word at 0x2000 + 0x80 × 1 + 4 × 1 = 0x2084; and context 1's threshold and claim/complete registers are at 0x200000 + 0x1000 × 1 = 0x201000 and 0x201004.

**Interrupt latency** is the time from the event to the first instruction of useful handler work. It has parts: the device raising its line, the controller arbitrating, the core flushing in-flight instructions, trap entry, saving registers and decoding the cause. A hard real-time controller needs a bounded worst case; a server cares more about throughput.

A device that completes thousands of operations per second can generate more interrupts than a core can take. High-performance drivers therefore choose between **polling** (repeatedly checking a status word: it burns cycles but has no trap-entry cost) and interrupts, and some devices coalesce several completions into one interrupt. The SPDK storage library takes the extreme choice: it does not enable interrupts and polls completion entries instead, which it describes as usually more efficient because interrupts are expensive.

### Memory-mapped I/O

A device is controlled through **registers**: small words that configure it, start it and report status. In **memory-mapped I/O (MMIO)**, those registers occupy physical addresses, so the CPU reaches them with ordinary loads and stores. The platform's address decoder sends accesses in the DRAM range to the memory controller and accesses in a peripheral's range to that peripheral.

A device register is not ordinary memory, and the differences cause real bugs:

- **Reads can have side effects.** Reading the PLIC claim register clears a pending bit. Reading a UART receive register removes a byte from its FIFO. Reading the same address twice gives different results.
- **Caching and reordering must be disabled or controlled.** Caching a status register would make the CPU read a stale copy forever. Page tables carry a memory-type attribute for this: the PBMT field of a RISC-V PTE (the Svpbmt extension) can mark a page as I/O, as non-cacheable memory, or leave the platform default, and the architecture's memory-ordering rules treat I/O accesses specially. Drivers also use explicit fences when a store to one register must be visible before a store to another.

### DMA: letting devices move data themselves

Copying a 4096-byte buffer to a device with 32-bit MMIO stores takes 4096 ÷ 4 = 1024 stores, and the CPU is occupied for all of them. With **direct memory access (DMA)**, a device (or a DMA engine, a small dedicated controller) reads or writes memory itself, as a bus master. The CPU writes a descriptor (source address, destination address, length), starts the engine with one register write, and does other work until an interrupt or status flag says it is done.

DMA introduces three problems that every driver and every accelerator integrator must handle, and which the Linux kernel's DMA documentation spells out.

**Addresses.** A device sees **bus addresses**, which are not necessarily CPU physical addresses. In the kernel's words, "in some systems, bus addresses are identical to CPU physical addresses, but in general they are not." Also, a device with a narrow address register can only reach part of memory, so a driver must declare the device's addressing capability (a DMA mask) and must not use DMA if that fails. The driver asks the kernel to map a buffer and gets back the address the device should use.

**Contiguity.** A buffer contiguous in virtual memory is usually scattered across physical pages. A DMA engine with one start address and a length cannot follow that, so the kernel must allocate physically contiguous memory, or the engine must support **scatter-gather** lists of (address, length) fragments, or an IOMMU must hide the scattering.

**Coherence.** If a CPU cache holds a dirty copy of a buffer, a device reading DRAM sees stale data; if a device writes DRAM, the CPU's cache holds the old value. The kernel distinguishes two kinds of mapping: **coherent** mappings, long-lived, kept in sync without explicit flushes, and **streaming** mappings, set up for one transfer, where the driver must hand ownership back and forth, so the kernel flushes or invalidates cache lines at the right moments. Where the interconnect keeps device accesses coherent with CPU caches in hardware, this software work shrinks; the chapter on multicore cache coherence covers that mechanism.

An **IOMMU** is the device-side counterpart of the MMU. It translates and checks the addresses that devices issue, using its own page tables. It lets a device see a contiguous range that is really scattered, and it prevents a faulty or malicious device from reading or overwriting memory it was not given. For an accelerator, the IOMMU is what lets a user-space process hand the device a buffer safely; its translations are cached in a TLB-like structure with the same kind of miss cost.

### On-chip buses and the valid/ready handshake

Inside a chip, blocks communicate over an **interconnect**: a bus, or a network of switches. The widely used family is Arm's AMBA. Three of its protocols show the range.

**APB (Advanced Peripheral Bus)** is the simple one, for low-speed registers. The specification's state machine has three states: IDLE, SETUP and ACCESS. A transfer starts by asserting the peripheral select (PSELx) for exactly one cycle with PENABLE low (SETUP), then PENABLE goes high (ACCESS) with the address, write flag and write data held stable. The peripheral holds PREADY low to insert wait cycles and drives it high to finish. The shortest transfer therefore takes two cycles, and a peripheral that needs 3 wait cycles takes 2 + 3 = 5. This version of the specification also defines PSLVERR, a slave error response in the last cycle of a transfer. There is no pipelining and no burst: simplicity and low gate count are the point.

**AXI (Advanced eXtensible Interface)** is the high-performance one. It splits a link between a **manager** (called master in the 2020 text) and a **subordinate** (slave) into five independent channels: write address (AW), write data (W), write response (B), read address (AR) and read data (R). Each channel carries its own VALID/READY handshake. Because addresses, data and responses travel separately, a manager can issue many requests before any data returns, and read and write traffic do not block each other.

#### The handshake

Every AXI channel uses the same rule, and it is worth knowing exactly. The **source** sets VALID when its information (address, data or response) is available. The **destination** sets READY when it can accept. A transfer happens on a rising clock edge at which both are high. The specification adds rules:

- A source must not wait for READY before asserting VALID.
- Once VALID is asserted, it must stay asserted, with the information stable, until the transfer happens.
- A destination may wait for VALID before asserting READY, may assert READY earlier, and may deassert READY again before VALID arrives.
- Interfaces must have no combinational path from inputs to outputs.

The first rule is the deadlock preventer: if both sides waited for the other to go first, nothing would ever happen. The same pattern is the standard way to build a flow-controlled pipeline stage anywhere on a chip, AXI or not, and you will write it in RTL often. Across channels, the specification adds dependencies of the same kind. For a read, the subordinate must wait for both ARVALID and ARREADY before asserting RVALID, and must not wait for RREADY before asserting RVALID. For a write, the response channel B may only come after the last data beat.

```figure
id: valid-ready-handshake
kind: waveform
what: A clock and the signals VALID, READY and INFORMATION over about eight cycles, showing three cases on one diagram. Case 1, VALID first: VALID rises after edge T1 with data, READY rises after T2, transfer marked at edge T3. Case 2, READY first: READY is already high, VALID rises, transfer in one cycle. Case 3, both rise together. Transfer edges are marked with a dot, and a note shows that the data must not change while VALID is high and READY low.
teaches: A transfer is exactly the clock edge where VALID and READY are both high, in either order, and VALID must be held until then.
```

#### Bursts

AXI is burst-based. The manager sends one address and describes the burst: its length (AxLEN, the number of beats minus 1), its beat size (AxSIZE, with an encoding such as 0b100 for 16 bytes), and its type: FIXED (same address each beat, for FIFOs), INCR (incrementing) or WRAP (wrapping within an aligned block, for cache-line fills). AXI4 allows INCR bursts of 1 to 256 beats; other types are limited to 16. The total size is beats × bytes per beat.

Two rules are easy to check by arithmetic. First, **a burst must not cross a 4 KiB address boundary**, which guarantees a burst never straddles two subordinates. A 16-byte-wide burst of 8 beats starting at 0x0FC0 covers 8 × 16 = 128 bytes, ending at 0x0FC0 + 127 = 0x103F. That is in a different 4 KiB page than the start, so it is illegal, and the manager must split it into two. Second, a 128-bit (16-byte) bus carrying a 256-beat INCR burst moves 256 × 16 = 4096 bytes, exactly one 4 KiB region, and so only fits if the burst starts at a 4 KiB-aligned address. The encoded length for 256 beats is AxLEN = 255, and for 16 beats AxLEN = 15.

For a WRAP burst of 4 beats of 4 bytes starting at 0x34, the wrap boundary is the start address aligned down to the burst's total size (16 bytes): 0x30. The addresses are 0x34, 0x38, 0x3c, then 0x30, which lets a cache fetch the missing word of a line first.

Raw link bandwidth is width × clock: a 128-bit bus at 1 GHz moves 16 bytes × 10<sup>9</sup>/s = 16 GB/s in each direction (1 GB = 10<sup>9</sup> bytes). That is a ceiling; wait states, short bursts and arbitration reduce it.

Transactions carry IDs. Requests with the same ID and destination stay in order, and their responses return in order; requests with different IDs can complete out of order. That lets a fast subordinate (an SRAM) answer before a slow one (DRAM) without waiting.

AXI4-Lite is a subset with burst length 1, for control registers. A typical SoC uses full AXI for data paths and AXI-Lite or APB behind bridges for register access.

#### From a bus to a network

A shared bus does not scale: only one transfer proceeds at a time, and wire length limits the clock. Large chips instead use a **crossbar** (every manager can reach every subordinate, as long as the destinations differ) or a **network-on-chip (NoC)**: a mesh or ring of small routers that forward packets, the same idea as a data-centre network on a die. The block interfaces usually stay AXI-like, and the NoC carries those transactions between routers. Chips with many compute tiles depend on one, and the design problems (topology, deadlock avoidance, buffering) are those of any network.

```figure
id: soc-bus-topology
kind: diagram
what: A block diagram of a small accelerator SoC. A CPU core and a DMA engine as AXI managers; an AXI interconnect in the centre; subordinates to the right: DRAM controller, on-chip SRAM, and an AXI-to-APB bridge leading to an APB bus with UART, timer, interrupt controller and a register block. Interrupt lines from the DMA engine and UART run to the interrupt controller, then one line to the CPU. Each link is labelled with its protocol (AXI or APB).
teaches: How a typical SoC separates a fast data path from a slow register path with a bridge, and where interrupts travel compared to data.
```

### How a host drives an accelerator

Put the pieces together for a PCIe-attached accelerator. Real drivers differ in detail, but most follow the **command-queue and doorbell** pattern, and the NVMe storage interface documents it publicly (via the SPDK documentation).

1. At start-up the driver allocates a **submission queue** in host memory, an array of fixed-size command structures (64 bytes each in NVMe), and a **completion queue** of fixed-size entries (16 bytes each), and tells the device their addresses through registers. The device's registers appear in a window of host physical addresses (on PCIe, set by the device's base address registers).
2. To submit work, the driver writes a command into the next free slot, then writes the new tail index to a 32-bit **doorbell register** in the device. One doorbell write can publish a batch of commands.
3. The device fetches the commands by DMA, does the work, writes results by DMA, and writes a **completion entry** into the completion queue. Each entry has a phase bit that flips on each pass through the ring, so the host can tell a new entry from an old one without a separate counter.
4. The host notices via an interrupt or by polling the phase bit, processes the entry, and writes a **head doorbell** to tell the device that the slot can be reused.

Each side owns one pointer of each queue: the host owns the submission tail and the completion head; the device owns the submission head and the completion tail. This single-writer discipline avoids locks. GPUs and AI accelerators use the same pattern for their kernel-launch and copy queues; the commands are kernel descriptors instead of disk reads, and the doorbell is the cheap register write that starts a launch. The pattern has a fixed cost per submission (one MMIO write, one DMA fetch, one completion write), which is why work is submitted in batches.

The data buffers are the other half. The accelerator's DMA needs addresses it can use, so the driver **pins** the pages (prevents the OS from moving or swapping them) and either creates IOMMU mappings or passes physical addresses. That is why accelerator frameworks ask for pinned host memory for fast transfers.

### Boot flow

After reset a core begins executing at a fixed **reset vector**, an address chosen by the platform (the RISC-V specification leaves reset and NMI vector locations to a platform specification). DRAM is not yet initialised, so the first code must live in on-chip ROM or flash. A common chain on a RISC-V Linux system is boot ROM, then M-mode firmware, then a bootloader, then the kernel in S-mode. OpenSBI is an open-source M-mode firmware that implements the Supervisor Binary Interface, through which S-mode software requests services from M-mode. The exact stages differ between platforms; the pattern of small trusted code bringing up the next larger stage is universal. An accelerator typically boots a small embedded control core from ROM, which loads further firmware and only then exposes its queues to the host.

## Worked example: one load, from address to data

Setting: Sv39, `satp` holds mode Sv39 and root PPN 0x80001, so the root table is at physical 0x80001000. A process in U-mode executes a load from virtual address 0x40123456. All table contents below are invented for the example, but the encoding is exactly the specification's.

**Split the address.** 0x40123456 in binary is 0100 0000 0001 0010 0011 0100 0101 0110. Bits 38:30 give VPN[2] = 1; bits 29:21 give VPN[1] = 0; bits 20:12 give VPN[0] = 0x123 = 291; bits 11:0 give the offset 0x456. Check: (1 << 30) | (0 << 21) | (0x123 << 12) | 0x456 = 0x40123456.

**Walk.**

1. Level 2. The PTE is at 0x80001000 + 1 × 8 = **0x80001008**. It contains 0x20000801: V = 1, R = W = X = 0, so it points to a table at PPN 0x20000801 >> 10 = 0x80002, physical 0x80002000.
2. Level 1. The PTE is at 0x80002000 + 0 × 8 = **0x80002000**. It contains 0x20000c01, again a pointer, to the table at PPN 0x80003, physical 0x80003000.
3. Level 0. The PTE is at 0x80003000 + 291 × 8 = **0x80003918**. It contains **0x20048cd7**. In binary the low byte is 1101 0111: V = 1, R = 1, W = 1, X = 0, U = 1, G = 0, A = 1, D = 1. A leaf, read-write, user-accessible, already marked accessed and dirty. Its PPN is 0x20048cd7 >> 10 = 0x80123.

**Result.** The physical address is PPN 0x80123 joined with offset 0x456: 0x80123 × 4096 + 0x456 = **0x80123456**. Three PTE reads happened before the data read. With a TLB hit on this virtual page, none of them would.

**Variations.** With U = 0 in the leaf, or V = 0, the same load would raise a load page fault (cause 13); a store to a page with W = 0 would raise a store page fault (cause 15). In each case `mepc` holds the address of the instruction, `mtval` holds 0x40123456, and `mcause` holds the code.

## How to read a memory map, a register map and a bus timing diagram

These three documents appear in every SoC datasheet. Reading them correctly is a skill in itself.

**Memory map.** A table of address ranges and what responds there. Read it in this order: (1) the address width, so you know the top of the space; (2) the base and size of each region, and check that no two overlap; (3) the **type** of each region: normal memory, device registers, reserved; (4) the attributes: cacheable, executable, ordered.  Check that each size is a power of two and each base is aligned to its size, because simple address decoders compare only the high bits. Here is an invented example for a small accelerator SoC (not a real product):

| Base | Size | What |
|---|---|---|
| 0x0000_1000 | 4 KiB | Boot ROM |
| 0x0C00_0000 | 64 MiB | PLIC (interrupt controller) |
| 0x1000_0000 | 4 KiB | UART |
| 0x1000_1000 | 4 KiB | DMA engine registers |
| 0x2000_0000 | 1 MiB | Accelerator scratchpad SRAM |
| 0x8000_0000 | 2 GiB | DRAM window |

**Register map.** For each peripheral, a table of registers: **offset** from the peripheral's base, name, width, reset value, and the **access type** of each field. Common access types: RW (read and write), RO (read-only, writes ignored), WO (write-only), and W1C (write 1 to clear: writing a 1 clears that bit, writing 0 leaves it, which lets software clear one status bit without a read-modify-write that might lose another). Always compute the absolute address as base + offset. For a hypothetical DMA engine at 0x1000_1000 with a CTRL register at offset 0x00, a STATUS register at 0x04 and a length register at 0x10, STATUS is at 0x1000_1004. Look at reserved bits (usually "write zero, ignore on read") and at which registers have side effects on read.

**Bus timing diagram.** Follow these steps. First find the clock and note on which edge signals are sampled (the rising edge, in AMBA). Then group the signals by direction. Find the transfer: for VALID/READY, the first rising edge where both are high; for APB, the first edge in ACCESS where PREADY is high. Check what must stay stable between phases, such as the address and write data from SETUP into ACCESS. Count cycles from request to transfer to get latency, and note who waited for whom.

```figure
id: apb-write-timing
kind: timing
what: An APB write transfer with 3 wait states, over 6 clock cycles. Signals: PCLK, PSEL, PENABLE, PADDR, PWRITE, PWDATA, PREADY. Cycle 1 is idle (all low). Cycle 2 is SETUP: PSEL=1, PENABLE=0, address, write and data valid. Cycles 3 to 5 are ACCESS with PENABLE=1 and PREADY=0 (three wait states, the signals stay stable). Cycle 6 is the final ACCESS cycle with PREADY=1; the transfer completes at the end of this cycle. Labels mark the SETUP and ACCESS phases and the 2 + 3 = 5 cycle total.
teaches: How to read a bus timing diagram: phases, stable signals, and where the transfer actually completes.
```

## Common mistakes

- **Thinking a page fault is always an error.** Demand paging, copy-on-write and swapping all use faults on purpose. Only a fault the kernel cannot resolve kills the process.
- **Not flushing after changing a page table.** Hardware may cache translations, so the kernel must execute `SFENCE.VMA`; otherwise stale mappings stay in use.
- **Treating device registers as memory.** A cached or reordered access to a status or claim register gives wrong behaviour.
- **Assuming DMA addresses equal CPU addresses.** Bus addresses can differ, and an IOMMU may remap them. Use the mapping the kernel gives you.
- **Ignoring DMA coherence.** A device reads stale data from DRAM if a CPU cache holds a newer copy, unless a flush or hardware coherence prevents it.
- **Making VALID depend on READY.** It is the textbook deadlock. A source must present VALID unconditionally; only the destination may wait.
- **Letting an AXI burst cross a 4 KiB boundary.** The rule is checkable by arithmetic: start address plus beats × bytes per beat, minus one, must stay in the same 4 KiB block.

## Check yourself

<details><summary>1. A 64-bit RISC-V system uses Sv39 and 4 KiB pages. How many bits are in the page offset and in each VPN field, and how large is one page table?</summary>

The offset is 12 bits, because 2<sup>12</sup> = 4096. The 39-bit virtual address minus 12 offset bits leaves 27 bits, split across 3 levels as 9 bits each. A table has 2<sup>9</sup> = 512 entries of 8 bytes: 512 × 8 = 4096 bytes, one page.
</details>

<details><summary>2. Decompose the virtual address 0x00000000C0001ABC into Sv39 VPN fields and offset.</summary>

0xC0001ABC = binary 1100 0000 0000 0000 0001 1010 1011 1100. Offset (bits 11:0) = 0xABC. VPN[0] (bits 20:12) = 0x1 = 1. VPN[1] (bits 29:21) = 0. VPN[2] (bits 38:30) = 0xC0001ABC >> 30 = 3, because 0xC0000000 = 3 × 2<sup>30</sup>. So VPN[2] = 3, VPN[1] = 0, VPN[0] = 1, offset 0xABC. Check: 3 × 2<sup>30</sup> + 1 × 4096 + 0xABC = 0xC0000000 + 0x1000 + 0xABC = 0xC0001ABC.
</details>

<details><summary>3. A TLB lookup costs 1 cycle, a memory access 100 cycles, and an Sv39 walk 3 memory reads. By what percentage does average access time rise when the hit rate falls from 99 % to 90 %?</summary>

At 99 %: 1 + 100 + 0.01 × 300 = 104 cycles. At 90 %: 1 + 100 + 0.10 × 300 = 131 cycles. The rise is (131 − 104) / 104 = 26 %. A 9-point change in hit rate makes every memory access a quarter slower on average, under this model, which ignores caching of page-table entries.
</details>

<details><summary>4. A vectored-mode `mtvec` has base 0x80000000. At what address does the handler run for a machine external interrupt (cause 11)? For a page fault?</summary>

For the interrupt, the program counter is base + 4 × 11 = 0x80000000 + 0x2c = 0x8000002c. A page fault is a synchronous exception, and in Vectored mode all exceptions go to the base address, 0x80000000, not to an offset.
</details>

<details><summary>5. A manager wants to read 512 bytes over a 64-bit AXI4 bus using INCR bursts, starting at address 0x1F80. What AxLEN and AxSIZE would a single burst use, and is a single burst legal?</summary>

A 64-bit bus moves 8 bytes per beat (AxSIZE = 0b011), so 512 / 8 = 64 beats and AxLEN = 63. The burst covers 0x1F80 up to 0x1F80 + 512 − 1 = 0x217F. The start is in the 4 KiB block 0x1000 to 0x1FFF and the end in 0x2000 to 0x2FFF, so it crosses a 4 KiB boundary and is illegal. The manager must split it at 0x2000: the first burst has (0x2000 − 0x1F80) / 8 = 16 beats (AxLEN = 15) and the second has 48 beats (AxLEN = 47).
</details>

<details><summary>6. A driver writes a command and then rings a doorbell. Why must the command contents be visible to the device before the doorbell, and what could the driver need to ensure that?</summary>

The doorbell tells the device there is work; the device then fetches the command by DMA. If the doorbell write could overtake the command write, the device would read an old or half-written command. The driver needs a memory barrier (or equivalent ordering guarantee) between the two stores, and if the queue memory is cached and the device is not coherent, a cache flush of the command's lines. The Linux DMA documentation notes that even coherent memory still needs barriers for ordering.
</details>

## Go deeper

**Read the specification, not a summary.** The RISC-V privileged manual's chapters on Sv39 and on machine-level CSRs are short and precise; reading section 12.3.2 once makes the walk algorithm permanent. Then read the PLIC specification. For AXI, read chapter A3 (single-interface requirements) of the AMBA AXI and ACE specification, which contains the handshake and burst rules.

**Do it.** Write a page-table walker in Python that takes a dictionary of physical memory and a virtual address, and check it against the worked example here and against a few addresses of your own. Then, if you built the CPU in the earlier chapters, add a machine-mode trap to it: `mepc`, `mcause`, `mtvec` and `mret` are about 30 lines of Verilog, and a timer interrupt is the simplest test. On Linux, run `perf stat -e dTLB-load-misses,page-faults` on a program that walks a large array with a 4 KiB stride and again with a stride of 64 bytes, and compare.

**Books.** *Computer Organization and Design: RISC-V Edition* by Patterson and Hennessy covers virtual memory, exceptions and I/O at this level. *Operating Systems: Three Easy Pieces* by Remzi and Andrea Arpaci-Dusseau (free online) explains paging and TLBs from the software side.

**Where this goes next.** The next chapter shows how modern CPUs execute instructions out of order and speculatively, which is why precise exceptions are hard. The multicore chapter treats cache coherence in hardware, which removes some of the DMA problems above. The GPU chapter and the memory-systems chapter pick up unified virtual memory and the host link.
