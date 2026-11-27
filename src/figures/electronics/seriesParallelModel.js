// Models for the "series" and "parallel" lessons and the "spot it on a schematic" lesson. Currents and
// voltages come from the project's DC solver, so the drawings show what the circuit really does.
import { solveDC } from '../../sim/dc.js';

export const SERIES_DEFAULT = { vs: 9, r: [1000, 2200, 4700] };
export const PARALLEL_DEFAULT = { vs: 9, r: [1000, 2200, 4700] };

/** Battery vs driving R1, R2, R3 one after another in a single loop. */
export function solveSeries({ vs, r }) {
  const res = solveDC([
    { id: 'V', type: 'vsource', a: 'n0', b: '0', volts: vs },
    { id: 'R1', type: 'resistor', a: 'n0', b: 'n1', ohms: r[0] },
    { id: 'R2', type: 'resistor', a: 'n1', b: 'n2', ohms: r[1] },
    { id: 'R3', type: 'resistor', a: 'n2', b: '0', ohms: r[2] },
  ]);
  const b = res.branches;
  const drops = [b.R1.voltage, b.R2.voltage, b.R3.voltage];
  return {
    current: b.R1.current,
    currents: [b.R1.current, b.R2.current, b.R3.current],
    drops,
    sum: drops[0] + drops[1] + drops[2],
    rTotal: r[0] + r[1] + r[2],
  };
}

/** Battery vs with R1, R2, R3 each connected straight across it. */
export function solveParallel({ vs, r }) {
  const res = solveDC([
    { id: 'V', type: 'vsource', a: 'top', b: '0', volts: vs },
    { id: 'R1', type: 'resistor', a: 'top', b: '0', ohms: r[0] },
    { id: 'R2', type: 'resistor', a: 'top', b: '0', ohms: r[1] },
    { id: 'R3', type: 'resistor', a: 'top', b: '0', ohms: r[2] },
  ]);
  const b = res.branches;
  const currents = [b.R1.current, b.R2.current, b.R3.current];
  const total = currents[0] + currents[1] + currents[2];
  return { currents, total, rTotal: vs / total, smallest: Math.min(...r) };
}

// The "spot it" circuit: what is connected to what. Each part lists the two nodes its ends touch.
export const SPOT_PARTS = [
  { id: 'B1', nodes: ['A', 'G'], battery: true },
  { id: 'R1', nodes: ['A', 'B'] },
  { id: 'R2', nodes: ['B', 'C'] },
  { id: 'R3', nodes: ['C', 'G'] },
  { id: 'R4', nodes: ['C', 'G'] },
];

const connectionsAt = (parts, node) => parts.filter((p) => p.nodes.includes(node)).length;

/**
 * How two parts relate, decided only by their nodes (never by how the drawing looks):
 * - 'parallel' when both ends share the same two nodes;
 * - 'series' when they share exactly one node and nothing else connects there;
 * - otherwise 'neither', with the reason.
 */
export function relation(parts, idA, idB) {
  const a = parts.find((p) => p.id === idA);
  const b = parts.find((p) => p.id === idB);
  const shared = a.nodes.filter((n) => b.nodes.includes(n));
  if (shared.length === 2) return { kind: 'parallel', shared };
  if (shared.length === 1) {
    const others = connectionsAt(parts, shared[0]) - 2;
    return others === 0 ? { kind: 'series', shared } : { kind: 'neither', shared, reason: 'branch', others };
  }
  return { kind: 'neither', shared, reason: 'apart' };
}
