// Model for the clock-tree-htree figure: a balanced H-tree over a unit square, with a simple delay
// model. All delays are illustrative, chosen so the leaves land near the chapter's example labels
// (0.51 to 0.53 ns). Wire delay is taken as linear in length (a first-order stand-in for buffered
// segments), and each leaf buffer's delay grows with the number of flip-flops it drives.
export const CLOCK = {
  rootBuf: 0.1, // ns
  levelBuf: 0.08, // ns, each of the three intermediate buffer levels
  wirePerUnit: 0.16, // ns per die side of wire
  leafBase: 0.04, // ns
  leafPerFlop: 0.0025, // ns per flip-flop driven
  macroInternal: 0.05, // ns of clock latency inside the macro (from its timing model)
  delayBuf: 0.045, // ns, the delay buffer in front of the macro's clock pin
  macroPin: [1.08, 0.96], // the macro sits to the right of the register area
};

// Leaf cluster sizes: deterministic, giving three leaf buffer delays.
const FLOPS = [8, 4, 12, 8, 12, 8, 4, 8, 8, 12, 8, 4, 4, 8, 12, 8];

/**
 * H-tree geometry over [0,1]². Returns the segments of each level and, for each of the 16 leaves,
 * its tap position (the end of the tree) and the wire length from the root.
 */
export function hTree() {
  const segments = [];
  let nodes = [{ x: 0.5, y: 0.5, len: 0 }];
  const halves = [0.25, 0.25, 0.125, 0.125];
  halves.forEach((h, level) => {
    const horizontal = level % 2 === 0;
    const next = [];
    for (const n of nodes) {
      const a = horizontal ? { x: n.x - h, y: n.y } : { x: n.x, y: n.y - h };
      const b = horizontal ? { x: n.x + h, y: n.y } : { x: n.x, y: n.y + h };
      segments.push({ level, x1: a.x, y1: a.y, x2: b.x, y2: b.y, from: n });
      next.push({ ...a, len: n.len + h }, { ...b, len: n.len + h });
    }
    nodes = next;
    // buffers sit at the new branch points (levels 0..2) and at the leaves (level 3)
  });
  const leaves = nodes.map((n, i) => ({ x: n.x, y: n.y, wire: n.len, flops: FLOPS[i] }));
  return { segments, leaves };
}

export const leafBufferDelay = (flops, c = CLOCK) => c.leafBase + c.leafPerFlop * flops;

/** Arrival at a leaf's flip-flops (ns). `offset` = how far the learner dragged its buffer off the tap. */
export function leafArrival(leaf, offset = { dx: 0, dy: 0 }, c = CLOCK) {
  const extra = Math.abs(offset.dx) + Math.abs(offset.dy); // Manhattan detour
  return c.rootBuf + 3 * c.levelBuf + c.wirePerUnit * (leaf.wire + extra) + leafBufferDelay(leaf.flops, c);
}

/**
 * The macro's clock pin is fed from the level-2 branch point at (0.75, 0.75): only two buffer levels
 * and a stub of wire, so without help it would see its clock early.
 */
export function macroArrival(withDelayBuffer, c = CLOCK) {
  const tap = { x: 0.75, y: 0.75 };
  const toTap = 0.25 + 0.25;
  const stub = Math.abs(c.macroPin[0] - tap.x) + Math.abs(c.macroPin[1] - tap.y);
  return c.rootBuf + 2 * c.levelBuf + c.wirePerUnit * (toTap + stub) + (withDelayBuffer ? c.delayBuf : 0) + c.macroInternal;
}

export function skew(arrivals) {
  return Math.max(...arrivals) - Math.min(...arrivals);
}
