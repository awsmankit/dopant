// Data and maths for "Chip-to-chip links and scaling out". Every figure in this folder reads its numbers
// from here, and interconnectModel.test.js checks them against hand-worked values from the chapter.
//
// Units: bytes, seconds and bytes per second unless a name says otherwise. GB = 10^9 bytes.

// ---------------------------------------------------------------------------------------------------------
// Links: lanes × rate per lane × encoding efficiency.

/**
 * PCI Express generations. Rates per lane (GT/s, giga-transfers per second, the raw bit rate on the wire in
 * each direction): 5.0 = 32, 6.0 = 64 (January 2022) and 7.0 = 128 (June 2025) from PCI-SIG's release
 * announcements; earlier rates, years and line codes from Wikipedia's PCI Express table (PCI-SIG's own site
 * could not be read). `eff` is the fraction of transferred bits that carry data after the line code.
 */
export const PCIE = [
  { gen: '1.0', year: 2003, gtps: 2.5, code: '8b/10b', eff: 8 / 10, signal: 'NRZ' },
  { gen: '2.0', year: 2007, gtps: 5, code: '8b/10b', eff: 8 / 10, signal: 'NRZ' },
  { gen: '3.0', year: 2010, gtps: 8, code: '128b/130b', eff: 128 / 130, signal: 'NRZ' },
  { gen: '4.0', year: 2017, gtps: 16, code: '128b/130b', eff: 128 / 130, signal: 'NRZ' },
  { gen: '5.0', year: 2019, gtps: 32, code: '128b/130b', eff: 128 / 130, signal: 'NRZ' },
  { gen: '6.0', year: 2022, gtps: 64, code: '242B/256B flit', eff: 242 / 256, signal: 'PAM4' },
  { gen: '7.0', year: 2025, gtps: 128, code: '242B/256B flit', eff: 242 / 256, signal: 'PAM4' },
];

export const LANE_OPTIONS = [1, 2, 4, 8, 16];

/** Data bandwidth of a link in GB/s, in one direction. */
export function linkGBps(gtps, lanes, eff = 1) {
  return (gtps * lanes * eff) / 8;
}

export function pcieLink(gen, lanes) {
  const g = PCIE.find((p) => p.gen === gen);
  return {
    ...g,
    lanes,
    rawGBps: linkGBps(g.gtps, lanes), // before the line code, one direction
    dataGBps: linkGBps(g.gtps, lanes, g.eff), // after the line code, one direction
  };
}

/**
 * NVLink as published by NVIDIA. Gen 4 (H100): H100 whitepaper (2022) and NVIDIA's H100 product page.
 * Gens 5 and 6: NVIDIA's NVLink page (gen 6 marked preliminary there). Bandwidths are both directions added.
 */
export const NVLINK = {
  gen3: { gpu: 'A100', links: 12, pairsPerDirection: 4, linkGBpsEachWay: 25, totalGBps: 600 },
  gen4: { gpu: 'H100', links: 18, pairsPerDirection: 2, linkGBpsEachWay: 25, totalGBps: 900 },
  gen5: { gpu: 'Blackwell', links: 18, totalGBps: 1800 },
  gen6: { gpu: 'Vera Rubin', links: 36, totalGBps: 3000 },
};

export function nvlinkPerGpu(g) {
  const eachWay = g.links * g.linkGBpsEachWay;
  return { eachWay, total: 2 * eachWay, perPairGbps: (g.linkGBpsEachWay * 8) / g.pairsPerDirection };
}

/** A network card's line rate in Gb/s to GB/s (bits to bytes), before protocol overhead. */
export const gbitToGB = (gbit) => gbit / 8;

export const H100_NVLINK_EACH_WAY = 450; // GB/s, 18 × 25
export const NIC_400G_EACH_WAY = gbitToGB(400); // 50 GB/s

// ---------------------------------------------------------------------------------------------------------
// Scale-up vs scale-out: two 8-GPU servers like a DGX H100 (NVLink + NVSwitch inside, one 400 Gb/s NIC per
// GPU to the network).

export const SERVER_GPUS = 8;

export function pathBetween(a, b) {
  if (a === b) return { kind: 'self', hops: [], eachWayGBps: null };
  const sa = Math.floor(a / SERVER_GPUS);
  const sb = Math.floor(b / SERVER_GPUS);
  if (sa === sb) {
    return { kind: 'scale-up', hops: ['NVLink', 'NVSwitch', 'NVLink'], eachWayGBps: H100_NVLINK_EACH_WAY };
  }
  return {
    kind: 'scale-out',
    hops: ['PCIe', 'network card', '400 Gb/s cable', 'network switch', '400 Gb/s cable', 'network card', 'PCIe'],
    eachWayGBps: NIC_400G_EACH_WAY,
  };
}

// ---------------------------------------------------------------------------------------------------------
// Topologies as graphs. Vertices are GPUs (ids 0..N-1) followed by switches. Each edge is one link.
// `side[v]` (0 or 1) is the straight middle cut the figure draws; the tests check it is a minimal
// balanced cut by brute force for small N.

export const TOPOLOGY_SIZES = [4, 8, 16, 32, 64];
export const TOPOLOGIES = ['ring', 'torus', 'switch', 'fat-tree'];

/** Rows and columns of the 2D torus for N GPUs (columns ≥ rows, both powers of two). */
export function torusShape(n) {
  const [rows, cols] = { 4: [2, 2], 8: [2, 4], 16: [4, 4], 32: [4, 8], 64: [8, 8] }[n];
  return { rows, cols };
}

/** Leaves and GPUs per leaf of a two-level fat tree (leaf-spine) for N GPUs. Spines = GPUs per leaf. */
export function fatTreeShape(n) {
  const leaves = { 4: 2, 8: 2, 16: 4, 32: 4, 64: 8 }[n] ?? 2;
  return { leaves, perLeaf: n / leaves, spines: n / leaves };
}

export function buildTopology(kind, n) {
  const edges = [];
  const seen = new Set();
  const add = (a, b) => {
    if (a === b) return;
    const k = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (seen.has(k)) return;
    seen.add(k);
    edges.push([a, b]);
  };
  const side = [];
  const vertices = [];
  for (let i = 0; i < n; i++) vertices.push({ id: i, type: 'gpu' });

  if (kind === 'ring') {
    for (let i = 0; i < n; i++) {
      add(i, (i + 1) % n);
      side[i] = i < n / 2 ? 0 : 1;
    }
    return { kind, n, vertices, edges, side };
  }
  if (kind === 'torus') {
    const { rows, cols } = torusShape(n);
    const id = (r, c) => r * cols + c;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        add(id(r, c), id(r, (c + 1) % cols));
        add(id(r, c), id((r + 1) % rows, c));
        side[id(r, c)] = c < cols / 2 ? 0 : 1;
        vertices[id(r, c)].row = r;
        vertices[id(r, c)].col = c;
      }
    }
    return { kind, n, vertices, edges, side, rows, cols };
  }
  if (kind === 'switch') {
    const s = n;
    vertices.push({ id: s, type: 'switch' });
    for (let i = 0; i < n; i++) {
      add(i, s);
      side[i] = i < n / 2 ? 0 : 1;
    }
    side[s] = 0;
    return { kind, n, vertices, edges, side };
  }
  if (kind === 'fat-tree') {
    const { leaves, perLeaf, spines } = fatTreeShape(n);
    const leafId = (l) => n + l;
    const spineId = (k) => n + leaves + k;
    for (let l = 0; l < leaves; l++) vertices.push({ id: leafId(l), type: 'leaf', index: l });
    for (let k = 0; k < spines; k++) vertices.push({ id: spineId(k), type: 'spine', index: k });
    for (let i = 0; i < n; i++) {
      const l = Math.floor(i / perLeaf);
      add(i, leafId(l));
      side[i] = l < leaves / 2 ? 0 : 1;
      vertices[i].leaf = l;
    }
    for (let l = 0; l < leaves; l++) {
      side[leafId(l)] = l < leaves / 2 ? 0 : 1;
      for (let k = 0; k < spines; k++) add(leafId(l), spineId(k));
    }
    for (let k = 0; k < spines; k++) side[spineId(k)] = k < spines / 2 ? 0 : 1;
    return { kind, n, vertices, edges, side, leaves, perLeaf, spines };
  }
  throw new Error(`unknown topology ${kind}`);
}

function adjacency(t) {
  const adj = t.vertices.map(() => []);
  for (const [a, b] of t.edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj;
}

/** Links crossed from GPU `src` to every vertex (breadth-first search). */
export function hopsFrom(t, src) {
  const adj = adjacency(t);
  const dist = t.vertices.map(() => Infinity);
  dist[src] = 0;
  const q = [src];
  for (let i = 0; i < q.length; i++) {
    for (const w of adj[q[i]]) {
      if (dist[w] === Infinity) {
        dist[w] = dist[q[i]] + 1;
        q.push(w);
      }
    }
  }
  return dist;
}

/** Number of links that cross a given split. */
export function cutLinks(t, side) {
  return t.edges.filter(([a, b]) => side[a] !== side[b]).length;
}

export function topologyStats(t) {
  const adj = adjacency(t);
  let worst = 0;
  for (let g = 0; g < t.n; g++) {
    const d = hopsFrom(t, g);
    for (let h = 0; h < t.n; h++) worst = Math.max(worst, d[h]);
  }
  const maxPorts = Math.max(...adj.map((a) => a.length));
  const switchPorts = Math.max(0, ...t.vertices.filter((v) => v.type !== 'gpu').map((v) => adj[v.id].length));
  return {
    gpus: t.n,
    links: t.edges.length,
    worstHops: worst,
    bisection: cutLinks(t, t.side),
    maxPorts,
    switchPorts,
    switches: t.vertices.length - t.n,
  };
}

/** Brute-force smallest number of links cut by any split of the GPUs into two equal halves (small N only). */
export function minBisectionBruteForce(t) {
  const n = t.n;
  const others = t.vertices.length - n;
  let best = Infinity;
  const side = new Array(t.vertices.length).fill(0);
  // Fix GPU 0 on side 0 to halve the work.
  const total = 1 << (n - 1);
  for (let mask = 0; mask < total; mask++) {
    let ones = 0;
    for (let i = 1; i < n; i++) if (mask & (1 << (i - 1))) ones++;
    if (ones !== n / 2) continue;
    side[0] = 0;
    for (let i = 1; i < n; i++) side[i] = mask & (1 << (i - 1)) ? 1 : 0;
    for (let s = 0; s < 1 << others; s++) {
      for (let j = 0; j < others; j++) side[n + j] = (s >> j) & 1;
      best = Math.min(best, cutLinks(t, side));
    }
  }
  return best;
}

// ---------------------------------------------------------------------------------------------------------
// Ring all-reduce, simulated chunk by chunk.
//
// N GPUs each hold S bytes cut into N chunks. holds[r][c] is a bitmask of whose contributions GPU r's copy
// of chunk c contains. Reduce-scatter step s (0-based): GPU r sends chunk (r - s) mod N to GPU r+1, which
// adds it in. All-gather step s: GPU r sends chunk (r + 1 - s) mod N to GPU r+1, which copies it.

const mod = (a, n) => ((a % n) + n) % n;

export function ringAllReduce(n) {
  const full = (1 << n) - 1;
  let holds = Array.from({ length: n }, (_, r) => Array.from({ length: n }, () => 1 << r));
  const steps = [{ phase: 'start', index: 0, sends: [], holds, chunksSentPerGpu: 0 }];
  for (let s = 0; s < n - 1; s++) {
    const sends = [];
    const next = holds.map((row) => row.slice());
    for (let r = 0; r < n; r++) {
      const c = mod(r - s, n);
      const to = mod(r + 1, n);
      sends.push({ from: r, to, chunk: c });
      next[to][c] = holds[to][c] | holds[r][c];
    }
    holds = next;
    steps.push({ phase: 'reduce-scatter', index: s + 1, sends, holds, chunksSentPerGpu: s + 1 });
  }
  for (let s = 0; s < n - 1; s++) {
    const sends = [];
    const next = holds.map((row) => row.slice());
    for (let r = 0; r < n; r++) {
      const c = mod(r + 1 - s, n);
      const to = mod(r + 1, n);
      sends.push({ from: r, to, chunk: c });
      next[to][c] = holds[r][c];
    }
    holds = next;
    steps.push({ phase: 'all-gather', index: s + 1, sends, holds, chunksSentPerGpu: n - 1 + s + 1 });
  }
  return { n, full, steps };
}

/** Bytes each GPU sends (and receives) in a ring all-reduce of S bytes over N GPUs. */
export function ringBytesPerGpu(n, s) {
  return (2 * (n - 1) * s) / n;
}

/**
 * α–β model of a ring all-reduce: 2(N − 1) steps, each costing α plus one chunk (S/N bytes) over a link of
 * B bytes per second in each direction.
 */
export function ringAllReduceTime({ n, bytes, bw, alpha }) {
  const latency = 2 * (n - 1) * alpha;
  const bandwidth = ringBytesPerGpu(n, bytes) / bw;
  return { latency, bandwidth, total: latency + bandwidth, limitedBy: latency > bandwidth ? 'latency' : 'bandwidth' };
}

/** Message size at which the two terms are equal: 2(N−1)α = 2(N−1)/N·S/B  ⇒  S* = N·α·B. */
export function crossoverBytes(n, alpha, bw) {
  return n * alpha * bw;
}

/**
 * Two-level (hierarchical) all-reduce over `servers` servers of `perServer` GPUs: reduce-scatter inside each
 * server, ring all-reduce of each GPU's shard across servers (each GPU on its own NIC), all-gather inside.
 */
export function hierarchicalAllReduceTime({ servers, perServer, bytes, inner, outer }) {
  const g = perServer;
  const rs = ((g - 1) / g) * (bytes / inner.bw) + (g - 1) * inner.alpha;
  const mid = ringAllReduceTime({ n: servers, bytes: bytes / g, bw: outer.bw, alpha: outer.alpha });
  return { reduceScatter: rs, across: mid, allGather: rs, total: 2 * rs + mid.total };
}

// ---------------------------------------------------------------------------------------------------------
// Parallelism: what each strategy stores and sends, for a toy model of `layers` transformer layers.
// A layer has 12·h² parameters (attention 4h², MLP 8h²). Volumes from Megatron-LM (Narayanan et al., 2021):
// tensor parallel moves 8·b·s·h·(t − 1)/t elements per layer per GPU per micro-batch (four all-reduces,
// two forward and two backward); pipeline parallel sends b·s·h elements across each stage boundary per
// micro-batch, forward, and the same back. Data parallel all-reduces every gradient once per step.

export const TOY_MODEL = { layers: 8, h: 8192, s: 4096, b: 1, bytes: 2, gpus: 4 };

export function layerParams(h) {
  return 12 * h * h;
}

export function parallelismPlan(strategy, m = TOY_MODEL) {
  const weightBytes = m.layers * layerParams(m.h) * m.bytes;
  const act = m.b * m.s * m.h * m.bytes; // one activation tensor
  const g = m.gpus;
  if (strategy === 'data') {
    return {
      strategy,
      weightsPerGpu: weightBytes,
      collective: 'all-reduce of all gradients',
      howOften: 'once per training step',
      messages: 1,
      bytesPerGpu: ringBytesPerGpu(g, weightBytes),
      hides: true,
      link: 'any; can be the slowest, outermost level',
    };
  }
  if (strategy === 'tensor') {
    const perLayer = ((8 * m.b * m.s * m.h * (g - 1)) / g) * m.bytes;
    return {
      strategy,
      weightsPerGpu: weightBytes / g,
      collective: 'all-reduce of activations',
      howOften: '4 per layer (2 forward, 2 backward)',
      messages: 4 * m.layers,
      perLayer,
      bytesPerGpu: perLayer * m.layers,
      hides: false,
      link: 'the fastest: NVLink inside one server',
    };
  }
  if (strategy === 'pipeline') {
    return {
      strategy,
      weightsPerGpu: weightBytes / g,
      collective: 'point-to-point: activations forward, their gradients back',
      howOften: '2 per stage boundary',
      messages: 2,
      perBoundary: act,
      bytesPerGpu: 2 * act, // a middle stage sends one activation forward and one gradient back
      hides: true,
      link: 'between servers is fine',
    };
  }
  throw new Error(`unknown strategy ${strategy}`);
}

/** Time to move `bytes` over a link of `gbps` GB/s. */
export const seconds = (bytes, gbps) => bytes / (gbps * 1e9);
