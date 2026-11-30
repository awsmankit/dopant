// Memory-mapped I/O and DMA, for the figures soc-bus-topology and dma-offload.
// The SoC, its memory map and its register maps are invented for teaching (no real product).

const KiB = 1024;
const MiB = 1024 * KiB;
const GiB = 1024 * MiB;

// path: the blocks a load or store passes through on its way from the CPU.
export const REGIONS = [
  { id: 'rom', name: 'Boot ROM', base: 0x0000_1000, size: 4 * KiB, kind: 'memory', path: ['cpu', 'axi', 'rom'] },
  { id: 'plic', name: 'Interrupt controller', base: 0x0c00_0000, size: 64 * MiB, kind: 'device', path: ['cpu', 'axi', 'bridge', 'plic'] },
  {
    id: 'uart',
    name: 'UART',
    base: 0x1000_0000,
    size: 4 * KiB,
    kind: 'device',
    path: ['cpu', 'axi', 'bridge', 'uart'],
    registers: [
      { name: 'DATA', offset: 0x00, access: 'RW', note: 'A write sends a byte. A read takes the next received byte out of the queue, so two reads give different bytes.' },
      { name: 'STATUS', offset: 0x04, access: 'RO', note: 'Bit 0 = a received byte is waiting. It changes by itself, so a cached copy would go stale.' },
    ],
  },
  {
    id: 'dma',
    name: 'DMA engine',
    base: 0x1000_1000,
    size: 4 * KiB,
    kind: 'device',
    path: ['cpu', 'axi', 'bridge', 'dma'],
    registers: [
      { name: 'CTRL', offset: 0x00, access: 'RW', note: 'Writing 1 to bit 0 starts a copy.' },
      { name: 'STATUS', offset: 0x04, access: 'W1C', note: 'Bit 0 = done. Write 1 to clear it; writing 0 leaves it alone.' },
      { name: 'SRC', offset: 0x08, access: 'RW', note: 'Source address of the copy.' },
      { name: 'DST', offset: 0x0c, access: 'RW', note: 'Destination address of the copy.' },
      { name: 'LEN', offset: 0x10, access: 'RW', note: 'Number of bytes to copy.' },
    ],
  },
  { id: 'sram', name: 'Scratchpad SRAM', base: 0x2000_0000, size: 1 * MiB, kind: 'memory', path: ['cpu', 'axi', 'sram'] },
  { id: 'dram', name: 'DRAM', base: 0x8000_0000, size: 2 * GiB, kind: 'memory', path: ['cpu', 'axi', 'dram'] },
];

// An address nothing answers, to show what happens on a hole in the map.
export const HOLE = 0x4000_0000;

export const fmtAddr = (a) => {
  const h = a.toString(16).padStart(8, '0');
  return `0x${h.slice(0, 4)}_${h.slice(4)}`;
};

export const fmtSize = (s) => (s >= GiB ? `${s / GiB} GiB` : s >= MiB ? `${s / MiB} MiB` : `${s / KiB} KiB`);

/** Which region answers an address (null: nothing, the interconnect returns an error). */
export function decode(addr, regions = REGIONS) {
  return regions.find((r) => addr >= r.base && addr < r.base + r.size) ?? null;
}

/** Map checks a reader should do: overlaps, sizes that are powers of two, bases aligned to their size. */
export function checkMap(regions = REGIONS) {
  const problems = [];
  const sorted = [...regions].sort((a, b) => a.base - b.base);
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    if (prev.base + prev.size > sorted[i].base) problems.push(`${prev.id} overlaps ${sorted[i].id}`);
  }
  for (const r of regions) {
    if (!Number.isInteger(Math.log2(r.size))) problems.push(`${r.id}: size is not a power of two`);
    if (r.base % r.size !== 0) problems.push(`${r.id}: base is not aligned to its size`);
  }
  return problems;
}

// ---- DMA against a CPU copy (figure dma-offload) ----
// The CPU copies with 32-bit (4-byte) loads and stores: one load and one store per word. With DMA it
// writes four registers (SRC, DST, LEN, then CTRL to start) and later handles one interrupt.
export const WORD_BYTES = 4;
export const DMA_SETUP_WRITES = 4;

export function copyWork(bytes) {
  const words = Math.ceil(bytes / WORD_BYTES);
  return {
    words,
    cpu: { loads: words, stores: words, instructions: 2 * words },
    dma: { registerWrites: DMA_SETUP_WRITES, interrupts: 1 },
  };
}
