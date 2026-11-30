// Block diagrams of the four chips, at one level of abstraction (viewBox 520 × 340). Boxes are placed for
// readability, not to scale. Inside x < 400 is the chip; the column at x ≥ 410 is outside it.
// Text restates the chapter and its sources (see chipsModel.js for the list).

export const VIEW = { w: 520, h: 340, chipRight: 394, outsideX: 416 };

// kind: compute | memory | link | control | offmem | host
export const DIAGRAMS = {
  tpuv1: {
    title: 'TPU v1 (2015): a coprocessor card',
    blocks: [
      { id: 'ub', label: 'Unified buffer', sub: '24 MiB SRAM', x: 22, y: 56, w: 138, h: 196, kind: 'memory', detail: 'Holds each layer’s inputs and results (the activations). Software decides what lives here; it is not a cache. Almost a third of the die.' },
      { id: 'fifo', label: 'Weight FIFO', sub: 'a queue, 4 tiles deep', x: 170, y: 56, w: 216, h: 44, kind: 'memory', detail: 'A queue of weight tiles fetched from the DDR3 outside the chip, four tiles deep, feeding the matrix unit.' },
      { id: 'mxu', label: 'Matrix unit', sub: '256 × 256 = 65,536 MACs', x: 170, y: 108, w: 216, h: 104, kind: 'compute', detail: 'A systolic array of 8-bit multiply-accumulate (MAC) cells: values pass between neighbours, so the big buffer is read far less often. 65,536 × 2 × 700 MHz = 92 TOPS (int8). About a quarter of the die.' },
      { id: 'acc', label: 'Accumulators', sub: '4 MiB of 32-bit sums', x: 170, y: 220, w: 216, h: 48, kind: 'memory', detail: '4,096 vectors of 256 32-bit sums that collect the matrix unit’s results, sized so the compiler can double-buffer at full speed.' },
      { id: 'act', label: 'Activation unit', sub: 'non-linear functions', x: 170, y: 276, w: 216, h: 48, kind: 'compute', detail: 'Applies the layer’s non-linear function to the sums before they go back to the unified buffer.' },
      { id: 'ctrl', label: 'Control', sub: '≈ 2 % of the die', x: 22, y: 262, w: 138, h: 62, kind: 'control', detail: 'About a dozen instructions, sent by the host. No caches, branch prediction or out-of-order execution: deterministic timing suited the response-time limits.' },
      { id: 'ddr', label: 'DDR3 DRAM', sub: '8 GiB weights|34 GB/s', x: 416, y: 56, w: 100, h: 124, kind: 'offmem', largest: true, detail: 'The weights live in 8 GiB of DDR3 on the card, read at only 34 GB/s. Four of the six production apps were limited by this bandwidth.' },
      { id: 'host', label: 'Host CPU', sub: 'PCIe Gen3 x16', x: 416, y: 214, w: 100, h: 110, kind: 'host', detail: 'Sends instructions and data over PCIe Gen3 x16, the bus a disk card would use. The TPU does not fetch its own instructions. There is no chip-to-chip network.' },
    ],
    arrows: [
      { x1: 416, y1: 77, x2: 386, y2: 77 },
      { x1: 416, y1: 268, x2: 394, y2: 268 },
    ],
  },
  tpuv4: {
    title: 'TPU v4 (2020): one node of a supercomputer',
    blocks: [
      { id: 'tc0', label: 'TensorCore 0', sub: '4 matrix units', x: 22, y: 56, w: 178, h: 150, kind: 'compute', grid: [2, 2], detail: 'Four 128 × 128 matrix multiply units and a vector unit. Two cores × 4 × 16,384 MACs × 2 × 1,050 MHz = 275 TFLOPS (BF16 or int8).' },
      { id: 'tc1', label: 'TensorCore 1', sub: '4 matrix units', x: 208, y: 56, w: 178, h: 150, kind: 'compute', grid: [2, 2], detail: 'The second core, identical. Each core also has vector memory: 32 MiB on the chip in all.' },
      { id: 'cmem', label: 'CMEM scratchpad', sub: '128 MiB, shared', x: 22, y: 214, w: 364, h: 50, kind: 'memory', detail: 'Common memory: 128 MiB of on-chip SRAM that software fills, shared by both cores. Turning it off cost 1.2× performance on average. With vector and SparseCore memory, 170 MiB on chip.' },
      { id: 'sc', label: 'SparseCores ×4', sub: 'for embeddings', x: 22, y: 272, w: 178, h: 52, kind: 'compute', detail: 'Small cores for the table lookups (embeddings) of recommendation models: 5× to 7× faster lookups for about 5 % of the die area and power.' },
      { id: 'ici', label: 'ICI links ×6', sub: '50 GB/s each', x: 208, y: 272, w: 178, h: 52, kind: 'link', detail: 'Inter-chip interconnect: six links at 50 GB/s join each chip to its neighbours in a 3D torus.' },
      { id: 'hbm', label: 'HBM2', sub: '32 GiB|1,200 GB/s', x: 416, y: 56, w: 100, h: 150, kind: 'offmem', largest: true, detail: 'High-bandwidth memory (HBM): DRAM chips stacked in the same package as the TPU, 32 GiB at 1,200 GB/s.' },
      { id: 'ocs', label: 'Optical|switches', sub: 'to 4,096 chips', x: 416, y: 230, w: 100, h: 94, kind: 'link', detail: 'Optical circuit switches join 64-chip blocks (4 × 4 × 4) into slices of up to 4,096 chips, route around failed hosts and change the topology. Under 5 % of system cost, under 3 % of system power.' },
    ],
    arrows: [
      { x1: 416, y1: 131, x2: 394, y2: 131 },
      { x1: 416, y1: 298, x2: 386, y2: 298 },
    ],
  },
  h100: {
    title: 'H100 SXM (2022): a general GPU with tensor cores',
    blocks: [
      { id: 'sms', label: '132 SMs', sub: 'each: 4 tensor cores, 128 FP32 cores', x: 22, y: 56, w: 364, h: 150, kind: 'compute', grid: [12, 11], detail: 'A streaming multiprocessor (SM) is one GPU core: 4 tensor cores (matrix units), 128 FP32 lanes, a 256 KB register file and 256 KB of L1 cache and shared memory. 132 of the die’s 144 SMs are switched on. 989.5 TFLOPS FP16 dense (datasheet).' },
      { id: 'l2', label: 'L2 cache', sub: '50 MB', x: 22, y: 214, w: 364, h: 50, kind: 'memory', detail: 'A cache the hardware manages, shared by every SM: 50 MB enabled of 60 MB on the full die. With registers and L1, about 116 MB of SRAM on the chip.' },
      { id: 'nvl', label: 'NVLink ×18', sub: '900 GB/s in total', x: 22, y: 272, w: 178, h: 52, kind: 'link', detail: 'Eighteen fourth-generation NVLink links, 900 GB/s in total, to other GPUs, through NVSwitch chips in bigger systems.' },
      { id: 'pcie', label: 'PCIe Gen 5 x16', sub: '128 GB/s to the host', x: 208, y: 272, w: 178, h: 52, kind: 'link', detail: 'To the host CPU: 128 GB/s in total, 64 GB/s each way.' },
      { id: 'hbm', label: 'HBM3 ×5', sub: '80 GB|3.35 TB/s', x: 416, y: 56, w: 100, h: 268, kind: 'offmem', largest: true, stacks: 5, detail: '80 GB in five working HBM3 stacks (the package carries six), 3.35 TB/s by the datasheet. The 2022 whitepaper gave a preliminary 3,000 GB/s.' },
    ],
    arrows: [{ x1: 416, y1: 131, x2: 394, y2: 131 }],
  },
  wse2: {
    title: 'WSE-2: one whole wafer',
    blocks: [
      { id: 'wafer', label: '84 dies, one wafer', sub: '850,000 cores · 40.8 GB SRAM', x: 22, y: 56, w: 232, h: 268, kind: 'memory', largest: true, grid: [7, 12], detail: 'A 46,000 mm² wafer that is never cut up: 84 die-sized regions joined by wires across the gaps. Memory sits inside every core: 850,000 × 48 kB = 40.8 GB of SRAM, 20 PB/s in total.' },
      { id: 'core', label: 'One core', sub: '48 kB SRAM|4 FMAC units', x: 264, y: 56, w: 122, h: 150, kind: 'compute', detail: 'Half of each core is SRAM. Four 16-bit fused multiply-accumulate (FMAC) units for FP16 or BF16 at 1.1 GHz, 30 mW peak. It computes when data arrives, so it can skip zeros.' },
      { id: 'fabric', label: 'Fabric', sub: '2D mesh', x: 264, y: 214, w: 122, h: 110, kind: 'link', detail: 'Each core has a five-port router (four neighbours and its own core), one clock cycle per hop, 220 Pb/s across the wafer. Wires cross the gaps between dies with spare links, because a wafer always has defects.' },
      { id: 'memx', label: 'MemoryX', sub: 'DRAM + flash|1.2 Tb/s in', x: 416, y: 56, w: 100, h: 132, kind: 'offmem', detail: 'The weights of a big model live outside, in DRAM and flash, and stream in one layer at a time at 1.2 Tb/s (150 GB/s). Each weight is used on a batch of activations held on the wafer, then dropped.' },
      { id: 'swarm', label: 'SwarmX', sub: 'joins systems', x: 416, y: 212, w: 100, h: 112, kind: 'link', detail: 'Sends the same weights to several CS-2 systems and adds up their gradients on the way back. Scaling across systems is data-parallel only.' },
    ],
    arrows: [
      { x1: 416, y1: 122, x2: 394, y2: 122 },
      { x1: 416, y1: 268, x2: 394, y2: 268 },
    ],
  },
};

/** The block holding the most memory capacity, and whether it sits on the chip. */
export function largestMemory(chipId) {
  const b = DIAGRAMS[chipId].blocks.find((k) => k.largest);
  return { block: b, onChip: b.x < VIEW.chipRight };
}

/**
 * Where to draw each block. Wide screens use the layout above; on phones the blocks outside the chip
 * move into a row under it, so the drawing can be narrower and its text larger.
 */
export function placeDiagram(chipId, narrow) {
  const d = DIAGRAMS[chipId];
  const chipBottom = VIEW.h - 2;
  if (!narrow) {
    return { blocks: d.blocks, arrows: d.arrows, w: VIEW.w, h: VIEW.h + 4, outside: { x: VIEW.outsideX + 50, y: 39, anchor: 'middle' }, chipBottom };
  }
  const outs = d.blocks.filter((b) => b.x >= VIEW.outsideX);
  const gap = 8;
  const span = VIEW.chipRight - 10;
  const bw = (span - gap * (outs.length - 1)) / outs.length;
  const top = VIEW.h + 36;
  const bh = 110;
  const moved = new Map(outs.map((b, i) => [b.id, { ...b, x: 10 + i * (bw + gap), y: top, w: bw, h: bh, horizontal: true }]));
  const blocks = d.blocks.map((b) => moved.get(b.id) ?? b);
  const arrows = [...moved.values()].map((b) => ({ x1: b.x + b.w / 2, y1: top, x2: b.x + b.w / 2, y2: chipBottom }));
  return { blocks, arrows, w: VIEW.chipRight + 6, h: top + bh + 6, outside: { x: 14, y: top - 10, anchor: 'start' }, chipBottom };
}
