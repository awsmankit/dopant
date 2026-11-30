// Address split for a cache geometry. Plain functions so the figures never do arithmetic inline.

const log2 = (n) => {
  const l = Math.log2(n);
  if (!Number.isInteger(l)) throw new RangeError(`${n} is not a power of two`);
  return l;
};

/** Geometry of a cache: capacity and line size in bytes, ways per set (Infinity or lines = fully associative). */
export function geometry({ capacity, line, ways, addrBits = 32 }) {
  const lines = capacity / line;
  const w = !Number.isFinite(ways) || ways >= lines ? lines : ways;
  const sets = lines / w;
  const offsetBits = log2(line);
  const indexBits = log2(sets);
  const tagBits = addrBits - indexBits - offsetBits;
  return { capacity, line, ways: w, lines, sets, offsetBits, indexBits, tagBits, addrBits, fullyAssociative: sets === 1 };
}

/** Split an address (unsigned 32-bit number) into tag, index and offset values for a geometry. */
export function splitAddress(addr, g) {
  const a = addr >>> 0;
  const offset = a & (2 ** g.offsetBits - 1);
  const index = Math.floor(a / 2 ** g.offsetBits) & (2 ** g.indexBits - 1);
  const tag = Math.floor(a / 2 ** (g.offsetBits + g.indexBits));
  return { tag, index, offset };
}

/** Which field ('tag' | 'index' | 'offset') address bit `bit` (0 = least significant) belongs to. */
export function fieldOfBit(bit, g) {
  if (bit < g.offsetBits) return 'offset';
  if (bit < g.offsetBits + g.indexBits) return 'index';
  return 'tag';
}

/** Valid + tag storage as a fraction of the data array (counts only the valid and tag bits). */
export function tagOverhead(g) {
  return (g.tagBits + 1) / (g.line * 8);
}

/** Total tag bits stored in the whole cache. */
export const tagStorageBits = (g) => g.lines * g.tagBits;

export const bitOf = (addr, bit) => (Math.floor((addr >>> 0) / 2 ** bit) & 1);
export const flipBit = (addr, bit) => ((addr >>> 0) ^ (2 ** bit)) >>> 0;

/** Parse a hex string such as "0x12345678" or "12345678"; returns null if invalid or over 32 bits. */
export function parseHexAddress(s) {
  const t = String(s).trim().replace(/^0x/i, '').replace(/[_\s]/g, '');
  if (!/^[0-9a-f]{1,8}$/i.test(t)) return null;
  return parseInt(t, 16) >>> 0;
}

export const hex = (v, digits = 0) => `0x${(v >>> 0).toString(16).toUpperCase().padStart(digits, '0')}`;

// The geometries the chapter tabulates.
export const SKYLAKE_L1D = geometry({ capacity: 32 * 1024, line: 64, ways: 8 });
export const SMALL_4K = (ways) => geometry({ capacity: 4096, line: 16, ways });
