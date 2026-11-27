// A100-class memory hierarchy (A100 whitepaper 2020; FlashAttention 2022 for the SRAM/HBM bandwidths;
// H100 datasheet 2023 for the PCIe figure). Capacities in bytes, KB = 1024 B as the whitepaper uses.
const KB = 1024;
export const SMS = 108;

export const LEVELS = [
  { id: 'reg', name: 'Registers', perSM: 256 * KB, total: 256 * KB * SMS, label: '27,648 KB', bandwidth: null, manager: 'the compiler', note: '256 KB per SM across 108 SMs' },
  { id: 'smem', name: 'L1 / shared memory', perSM: 192 * KB, total: 192 * KB * SMS, label: '192 KB × 108 SMs', bandwidth: 'on-chip SRAM about 19 TB/s', manager: 'programmer (shared) or hardware (L1)', note: 'up to 192 KB per SM (164 KB shared)' },
  { id: 'l2', name: 'L2 cache', perSM: null, total: 40 * KB * KB, label: '40 MB', bandwidth: null, manager: 'hardware', note: 'shared by all SMs' },
  { id: 'hbm', name: 'HBM2', perSM: null, total: 40e9, label: '40 GB', bandwidth: '1555 GB/s', manager: 'programmer and runtime', note: '40 GB in five stacks' },
  { id: 'host', name: 'Host memory', perSM: null, total: null, bandwidth: 'over PCIe (H100 Gen5: 128 GB/s)', manager: 'driver and runtime', note: 'size depends on the server' },
];

export const onChipBytes = () => LEVELS.filter((l) => ['reg', 'smem', 'l2'].includes(l.id)).reduce((s, l) => s + l.total, 0);

/** Fastest level (closest to the arithmetic) whose chip-wide capacity holds `bytes`. */
export function fastestThatFits(bytes) {
  return LEVELS.find((l) => l.total !== null && l.total >= bytes) ?? LEVELS[LEVELS.length - 1];
}

export const WORKING_SETS = [
  { label: 'one 64 × 64 FP16 tile', bytes: 64 * 64 * 2 },
  { label: 'KV cache, one 2048-token sequence', bytes: 2 * 32 * 4096 * 2048 * 2 },
  { label: 'FP16 weights, 6.44 B model', bytes: 12 * 32 * 4096 ** 2 * 2 },
  { label: 'FP16 weights, 65 B-shaped model', bytes: 12 * 80 * 8192 ** 2 * 2 },
];

/** Interface bandwidth in GB/s from data pins and per-pin rate in Gb/s. */
export const interfaceGBs = (pins, gbps) => (pins * gbps) / 8;
/** Pins needed to reach `GBs` at `gbps` per pin. */
export const pinsFor = (GBs, gbps) => (GBs * 8) / gbps;

export const INTERFACES = [
  { id: 'gddr6x', label: 'GDDR6X device', pins: 32, rate: 24, rateMin: 19, kind: 'graphics', bw: '76–96 GB/s', dy: 4 },
  { id: 'gddr6x12', label: '12 × GDDR6X (384-bit bus)', pins: 384, rate: 24, kind: 'graphics', bw: '1152 GB/s', dy: 4 },
  { id: 'hbm2', label: 'HBM2 stack (A100)', pins: 1024, rate: 2.43, kind: 'hbm', bw: '311 GB/s', dy: -10 },
  { id: 'a100', label: 'A100: five HBM2 stacks', pins: 5120, rate: 2.43, kind: 'hbm', bw: '1555 GB/s', dy: 24 },
  { id: 'hbm3e', label: 'HBM3E stack (>9.2 Gb/s)', pins: 1024, rate: 9.2, kind: 'hbm', bw: 'about 1.2 TB/s', dy: 4 },
];
