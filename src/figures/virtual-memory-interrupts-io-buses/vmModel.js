// Virtual pages and the TLB, for the chapter "Virtual memory, interrupts, I/O and on-chip buses".
// Pure data and maths; the figures only draw what these functions return.

export const PAGE_BYTES = 4096; // 4 KiB pages (RISC-V Sv39 base page size)

// ---- Two programs, one physical memory (figure virtual-address-pages) ----
// A toy machine: each program sees 8 virtual pages (32 KiB); physical memory has 12 pages (48 KiB).
// Pages 3 to 6 of each program are unmapped (the gap between its heap and its stack). Invented layout.
export const VIRTUAL_PAGES = 8;
export const PHYSICAL_PAGES = 12;
export const PROGRAMS = {
  A: { name: 'Program A', map: { 0: 2, 1: 7, 2: 4, 7: 10 } },
  B: { name: 'Program B', map: { 0: 5, 1: 9, 2: 0, 7: 3 } },
};
export const PAGE_ROLE = { 0: 'code', 1: 'data', 2: 'heap', 7: 'stack' };

/** Translate a virtual address with a page map { virtualPage: physicalPage }. */
export function translate(map, va) {
  const page = Math.floor(va / PAGE_BYTES);
  const offset = va % PAGE_BYTES;
  const phys = map[page];
  if (phys === undefined) return { page, offset, fault: true };
  return { page, offset, phys, pa: phys * PAGE_BYTES + offset, fault: false };
}

/** Which program owns each physical page (for colouring the drawing). */
export function physicalOwners(programs = PROGRAMS) {
  const owner = Array(PHYSICAL_PAGES).fill(null);
  for (const [key, p] of Object.entries(programs)) {
    for (const [v, phys] of Object.entries(p.map)) owner[phys] = { program: key, page: Number(v) };
  }
  return owner;
}

// ---- The TLB (figure tlb-stride-hits) ----
// A simplified cost model, the same one as the chapter: a TLB lookup costs 1 cycle, a memory access 100
// cycles, and a TLB miss costs an Sv39 walk of 3 extra memory reads. It ignores that page-table entries
// may sit in the data caches. Illustrative numbers, not measured from any chip.
export const COST = { tlb: 1, memory: 100, walkReads: 3 };

/** Average cycles per access for a TLB hit rate (0..1). */
export function averageCycles(hitRate) {
  return COST.tlb + COST.memory + (1 - hitRate) * COST.walkReads * COST.memory;
}

// The program reads a 16 KiB array at virtual 0x40120000 (the heap of the chapter's Sv39 example, whose
// 4 KiB pages map to physical 0x80120000 onward), one read every `stride` bytes, once through.
export const ARRAY_BASE = 0x40120000;
export const ARRAY_BYTES = 16384;
export const PHYS_BASE = 0x80120000;
export const STRIDES = [64, 128, 256, 512, 1024, 2048, 4096];
export const PAGE_SIZES = { small: 4096, mega: 2 * 1024 * 1024 }; // 4 KiB and 2 MiB (an Sv39 megapage)
export const TLB_ENTRIES = 4; // a tiny TLB, so it can be drawn

/**
 * Run the array walk through a TLB with `entries` entries (least recently used replaced first).
 * Returns every access with hit or miss, the final TLB contents, and the totals.
 */
export function strideRun(stride, pageBytes = PAGE_SIZES.small, { base = ARRAY_BASE, bytes = ARRAY_BYTES, entries = TLB_ENTRIES } = {}) {
  const tlb = []; // virtual page base addresses, least recently used first
  const accesses = [];
  for (let off = 0; off < bytes; off += stride) {
    const va = base + off;
    const pageBase = va - (va % pageBytes);
    const at = tlb.indexOf(pageBase);
    const hit = at !== -1;
    if (hit) tlb.splice(at, 1);
    else if (tlb.length === entries) tlb.shift();
    tlb.push(pageBase);
    accesses.push({ off, va, pageBase, hit });
  }
  const misses = accesses.filter((a) => !a.hit).length;
  const hitRate = 1 - misses / accesses.length;
  // The example maps this region with a constant shift (0x40000000 -> 0x80000000), for both page sizes.
  const physOf = (vbase) => vbase - base + PHYS_BASE;
  return {
    accesses,
    misses,
    hitRate,
    avg: averageCycles(hitRate),
    tlb: tlb.map((v) => ({ virt: v, phys: physOf(v), size: pageBytes })),
  };
}

/** TLB reach: how much memory the TLB's entries cover. */
export const tlbReach = (entries, pageBytes) => entries * pageBytes;
