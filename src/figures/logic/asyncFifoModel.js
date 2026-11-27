// Model for the async-fifo-gray figure: an 8-word asynchronous FIFO with 4-bit Gray-code pointers
// (Cummings' design as described in "Clocks and timing"). Each side only sees the other side's pointer
// through a two-flip-flop synchroniser, so its flag uses a pointer that is two of its own clock
// edges old. State objects are immutable; every clock edge returns a new state.

export const PTR_BITS = 4;
export const DEPTH = 8;
const MASK = (1 << PTR_BITS) - 1;

export const toGray = (b) => b ^ (b >> 1);
export function fromGray(g) {
  let b = 0;
  for (let x = g; x; x >>= 1) b ^= x;
  return b;
}
export const bits = (v, n = PTR_BITS) => v.toString(2).padStart(n, '0');

/** Empty (read domain): the read pointer equals the synchronised write pointer. */
export const emptyRule = (rGray, wGraySync) => rGray === wGraySync;

/** Full (write domain): the top two bits differ and all other bits are equal. */
export const fullRule = (wGray, rGraySync) => wGray === (rGraySync ^ 0b1100);

export function createFifo() {
  return { wbin: 0, rbin: 0, wq1: 0, wq2: 0, rq1: 0, rq2: 0, mem: Array(DEPTH).fill(null), next: 1, lastRead: null, event: 'reset' };
}

export function flags(st) {
  return {
    full: fullRule(toGray(st.wbin), st.rq2),
    empty: emptyRule(toGray(st.rbin), st.wq2),
    count: (st.wbin - st.rbin) & MASK, // true occupancy (no single clock domain can see this)
  };
}

/** One write-clock edge. With write = true, writes the next data word unless the FIFO looks full. */
export function wclk(st, write) {
  const { full } = flags(st);
  const out = { ...st, mem: st.mem.slice(), rq2: st.rq1, rq1: toGray(st.rbin) };
  if (write && full) return { ...out, event: 'write blocked: full' };
  if (!write) return { ...out, event: 'write clock edge' };
  out.mem[st.wbin & (DEPTH - 1)] = st.next;
  out.wbin = (st.wbin + 1) & MASK;
  out.next = st.next + 1;
  out.event = `wrote ${st.next}`;
  return out;
}

/** One read-clock edge. With read = true, reads one word unless the FIFO looks empty. */
export function rclk(st, read) {
  const { empty } = flags(st);
  const out = { ...st, mem: st.mem.slice(), wq2: st.wq1, wq1: toGray(st.wbin) };
  if (read && empty) return { ...out, event: 'read blocked: empty' };
  if (!read) return { ...out, event: 'read clock edge' };
  out.lastRead = st.mem[st.rbin & (DEPTH - 1)];
  out.mem[st.rbin & (DEPTH - 1)] = null;
  out.rbin = (st.rbin + 1) & MASK;
  out.event = `read ${out.lastRead}`;
  return out;
}

/** Every value a receiver could capture if it samples while `from` changes to `to` bit by bit. */
export function possibleSamples(from, to, n = PTR_BITS) {
  const diff = from ^ to;
  const changing = [];
  for (let i = 0; i < n; i++) if (diff & (1 << i)) changing.push(i);
  const res = new Set();
  for (let m = 0; m < 1 << changing.length; m++) {
    let v = from;
    changing.forEach((bit, k) => {
      if (m & (1 << k)) v ^= 1 << bit;
    });
    res.add(v);
  }
  return [...res].sort((a, b) => a - b);
}
