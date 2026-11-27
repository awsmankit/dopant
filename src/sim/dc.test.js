import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  solveDC,
  seriesResistance,
  parallelResistance,
  voltageDivider,
  DIODE_MODELS,
  BJT_MODELS,
} from './dc.js';
import { solveCircuit, ledForwardVoltage, LED_MODEL } from './ledCircuit.js';

const close = (actual, expected, tol, msg) =>
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg}: expected ${expected} ± ${tol}, got ${actual}`,
  );

const R = (id, a, b, ohms) => ({ id, type: 'resistor', a, b, ohms });
const V = (id, a, b, volts) => ({ id, type: 'vsource', a, b, volts });

/** Largest KCL violation over every node: sum of currents leaving the node through all components. */
function worstKcl(netlist, result) {
  const sums = new Map();
  const add = (node, i) => {
    if (/^(0|gnd)$/i.test(String(node))) return;
    sums.set(node, (sums.get(node) || 0) + i);
  };
  for (const c of netlist.components) {
    const br = result.branches[c.id];
    if (c.type === 'npn') {
      add(c.collector, br.ic);
      add(c.base, br.ib);
      add(c.emitter, br.ie);
    } else {
      add(c.a, br.current);
      add(c.b, -br.current);
    }
  }
  return Math.max(0, ...[...sums.values()].map(Math.abs));
}

// ---- closed-form helpers ----

test('helpers: series, parallel and divider closed forms', () => {
  assert.equal(seriesResistance(100, 220, 330), 650);
  assert.equal(seriesResistance([100, 220]), 320);
  close(parallelResistance(100, 100), 50, 1e-12, 'two equal');
  close(parallelResistance(1000, 2000, 3000), 1 / (1 / 1000 + 1 / 2000 + 1 / 3000), 1e-9, 'three');
  assert.equal(parallelResistance(100, 0), 0);
  assert.equal(parallelResistance(100, Infinity), 100);
  assert.equal(voltageDivider(10, 1000, 1000), 5);
});

// ---- linear networks ----

test('series resistors match the closed form', () => {
  const nl = { components: [V('V1', 'in', '0', 9), R('R1', 'in', 'a', 100), R('R2', 'a', 'b', 220), R('R3', 'b', '0', 330)] };
  const r = solveDC(nl);
  assert.equal(r.converged, true);
  assert.deepEqual(r.warnings, []);
  const i = 9 / seriesResistance(100, 220, 330);
  close(r.branches.R1.current, i, 1e-9, 'R1 current');
  close(r.branches.R3.current, i, 1e-9, 'R3 current');
  close(r.nodes.a, 9 - i * 100, 1e-9, 'node a');
  close(r.nodes.b, i * 330, 1e-9, 'node b');
  close(r.branches.V1.current, -i, 1e-9, 'source current is negative (delivering)');
});

test('parallel resistors match the closed form', () => {
  const nl = { components: [V('V1', 'in', '0', 12), R('R1', 'in', '0', 470), R('R2', 'in', '0', 1000), R('R3', 'in', 'gnd', 2200)] };
  const r = solveDC(nl);
  const rp = parallelResistance(470, 1000, 2200);
  close(-r.branches.V1.current, 12 / rp, 1e-9, 'total current');
  close(r.branches.R2.current, 12 / 1000, 1e-9, 'branch current');
  assert.equal(r.nodes.gnd, 0);
});

test('voltage divider unloaded and loaded', () => {
  const div = (extra) => ({
    components: [V('V1', 'in', '0', 10), R('R1', 'in', 'out', 4700), R('R2', 'out', '0', 3300), ...extra],
  });
  const unloaded = solveDC(div([]));
  close(unloaded.nodes.out, voltageDivider(10, 4700, 3300), 1e-9, 'unloaded');
  const loaded = solveDC(div([R('RL', 'out', '0', 2200)]));
  const expected = voltageDivider(10, 4700, parallelResistance(3300, 2200));
  close(loaded.nodes.out, expected, 1e-9, 'loaded');
  assert.ok(loaded.nodes.out < unloaded.nodes.out - 1, 'the load pulls the output down');
});

const bridge = (r5) => ({
  components: [
    V('V1', 'in', '0', 10),
    R('R1', 'in', 'a', 1000),
    R('R2', 'in', 'b', 2200),
    R('R3', 'a', '0', 3300),
    R('R4', 'b', '0', 4700),
    R('R5', 'a', 'b', r5),
  ],
});

test('bridge network: KCL at every node and KVL around loops', () => {
  const nl = bridge(1500);
  const r = solveDC(nl);
  assert.equal(r.converged, true);
  assert.ok(worstKcl(nl, r) < 1e-9, `KCL residual ${worstKcl(nl, r)}`);
  const b = r.branches;
  // loop in -> a -> b -> in through R1, R5, R2
  close(b.R1.voltage + b.R5.voltage - b.R2.voltage, 0, 1e-9, 'KVL top loop');
  // loop a -> 0 -> b -> a through R3, R4, R5
  close(b.R3.voltage - b.R4.voltage - b.R5.voltage, 0, 1e-9, 'KVL bottom loop');
  // loop through the source
  close(b.V1.voltage - b.R1.voltage - b.R3.voltage, 0, 1e-9, 'KVL source loop');
  assert.ok(Math.abs(b.R5.current) > 1e-6, 'unbalanced bridge carries current in R5');
});

test('balanced bridge carries no current in the middle resistor', () => {
  const nl = { components: [V('V1', 'in', '0', 10), R('R1', 'in', 'a', 1000), R('R2', 'in', 'b', 2000), R('R3', 'a', '0', 3000), R('R4', 'b', '0', 6000), R('R5', 'a', 'b', 470)] };
  const r = solveDC(nl);
  close(r.branches.R5.current, 0, 1e-12, 'bridge current');
});

test('power conservation: supplied equals dissipated', () => {
  const nl = bridge(1500);
  const r = solveDC(nl);
  close(r.power.supplied, r.power.dissipated, 1e-9, 'supplied vs dissipated');
  const total = Object.values(r.branches).reduce((s, x) => s + x.power, 0);
  close(total, 0, 1e-9, 'signed powers sum to zero');
  assert.ok(r.power.supplied > 0);
});

test('power conservation with a current source and nonlinear parts', () => {
  const nl = {
    components: [
      V('V1', 'in', '0', 9),
      R('R1', 'in', 'a', 330),
      { id: 'D1', type: 'led', a: 'a', b: 'k' },
      R('R2', 'k', '0', 100),
      { id: 'I1', type: 'isource', a: '0', b: 'k', amps: 0.002 },
      { id: 'Q1', type: 'npn', collector: 'in', base: 'a', emitter: 'e' },
      R('R3', 'e', '0', 1000),
    ],
  };
  const r = solveDC(nl);
  assert.equal(r.converged, true);
  close(r.power.supplied, r.power.dissipated, 1e-9, 'supplied vs dissipated');
  assert.ok(worstKcl(nl, r) < 1e-9, `KCL residual ${worstKcl(nl, r)}`);
});

// ---- switch ----

test('switch: open removes the element, closed is an ideal wire', () => {
  const mk = (closed) => ({ components: [V('V1', 'in', '0', 5), { id: 'S1', type: 'switch', a: 'in', b: 'a', closed }, R('R1', 'a', '0', 1000)] });
  const open = solveDC(mk(false));
  assert.equal(open.branches.S1.current, 0);
  close(open.nodes.a, 0, 1e-12, 'a is at ground through R1');
  close(open.branches.S1.voltage, 5, 1e-9, 'full supply across the open switch');
  const closed = solveDC(mk(true));
  close(closed.nodes.a, 5, 1e-12, 'a follows the supply');
  close(closed.branches.S1.current, 0.005, 1e-12, 'switch current');
});

// ---- LED / diode ----

test('Chapter 1 LED circuit (5 V, 220 ohm, red LED) matches ledCircuit.js', () => {
  const ref = solveCircuit({ supplyVolts: 5, ohms: 220, switchClosed: true, led: 'forward' });
  const nl = { components: [V('V1', 'p', '0', 5), R('R1', 'p', 'a', 220), { id: 'D1', type: 'led', a: 'a', b: '0' }] };
  const r = solveDC(nl);
  assert.equal(r.converged, true);
  close(r.branches.D1.current, ref.current, 1e-6, 'LED current');
  close(r.branches.R1.current, ref.current, 1e-6, 'resistor current');
  close(r.nodes.a, ref.nodes.B, 1e-4, 'LED voltage');
  close(r.nodes.a, ledForwardVoltage(r.branches.D1.current), 1e-6, 'forward voltage vs ledForwardVoltage');
  close(r.branches.R1.voltage + r.nodes.a, 5, 1e-9, 'KVL');
  assert.equal(DIODE_MODELS.redLed.n, LED_MODEL.idealityFactor);
});

test('LED agrees with ledCircuit.js across supplies and resistors', () => {
  for (const supply of [2, 3.3, 5, 9, 12]) {
    for (const ohms of [47, 220, 1000, 10000]) {
      const ref = solveCircuit({ supplyVolts: supply, ohms, switchClosed: true, led: 'forward' });
      const r = solveDC([V('V1', 'p', '0', supply), R('R1', 'p', 'a', ohms), { id: 'D1', type: 'led', a: 'a', b: '0' }]);
      assert.equal(r.converged, true, `${supply} V ${ohms} ohm`);
      close(r.branches.D1.current, ref.current, 1e-6, `${supply} V ${ohms} ohm`);
    }
  }
});

test('reverse-biased diode and LED carry about zero current', () => {
  for (const type of ['diode', 'led']) {
    for (const supply of [1, 5, 12]) {
      const nl = { components: [V('V1', 'p', '0', supply), R('R1', 'p', 'a', 220), { id: 'D1', type, a: '0', b: 'a' }] };
      const r = solveDC(nl);
      assert.equal(r.converged, true, `${type} ${supply} V`);
      assert.ok(Math.abs(r.branches.D1.current) < 1e-8, `${type} ${supply} V: ${r.branches.D1.current}`);
      close(r.nodes.a, supply, 1e-6, 'whole supply sits across the diode');
    }
  }
});

test('1N4148 conducts with the expected silicon drop', () => {
  const r = solveDC([V('V1', 'p', '0', 5), R('R1', 'p', 'a', 1000), { id: 'D1', type: 'diode', a: 'a', b: '0' }]);
  assert.equal(r.converged, true);
  assert.ok(r.nodes.a > 0.5 && r.nodes.a < 0.9, `drop ${r.nodes.a}`);
  close(r.branches.D1.current, (5 - r.nodes.a) / 1000, 1e-9, 'current');
});

// ---- BJT ----

const switchCircuit = (baseDrive) => ({
  components: [
    V('VCC', 'vcc', '0', 5),
    R('RC', 'vcc', 'c', 1000),
    ...baseDrive,
    { id: 'Q1', type: 'npn', collector: 'c', base: 'b', emitter: '0' },
  ],
});

test('BJT as a switch: saturates with 10 kohm base resistor from 5 V', () => {
  const nl = switchCircuit([R('RB', 'vcc', 'b', 10000)]);
  const r = solveDC(nl);
  assert.equal(r.converged, true);
  assert.ok(r.branches.Q1.vce < 0.3, `Vce ${r.branches.Q1.vce}`);
  assert.ok(r.branches.Q1.vbe > 0.6 && r.branches.Q1.vbe < 0.85, `Vbe ${r.branches.Q1.vbe}`);
  // deep saturation: the forced beta is far below the transistor's Bf
  assert.ok(r.branches.Q1.ic / r.branches.Q1.ib < 20);
  assert.ok(worstKcl(nl, r) < 1e-9);
});

test('BJT as a switch: off with the base at 0 V', () => {
  const nl = switchCircuit([V('VB', 'b', '0', 0)]);
  const r = solveDC(nl);
  assert.equal(r.converged, true);
  close(r.nodes.c, 5, 1e-4, 'collector sits at the supply');
  assert.ok(Math.abs(r.branches.Q1.ic) < 1e-9);
});

test('BJT in the active region: Ic = Bf * Ib for small Ib (ideal parameters)', () => {
  const ideal = { Ise: 0, Vaf: Infinity, Ikf: Infinity, Rb: 0, Rc: 0 };
  for (const ib of [0.5e-6, 2e-6, 5e-6]) {
    const nl = {
      components: [
        V('VCC', 'vcc', '0', 5),
        R('RC', 'vcc', 'c', 1000),
        { id: 'IB', type: 'isource', a: '0', b: 'b', amps: ib },
        { id: 'Q1', type: 'npn', collector: 'c', base: 'b', emitter: '0', params: ideal },
      ],
    };
    const r = solveDC(nl);
    assert.equal(r.converged, true);
    assert.ok(r.branches.Q1.vce > 1, 'stays in the active region');
    close(r.branches.Q1.ic / r.branches.Q1.ib, BJT_MODELS['2N3904'].Bf, BJT_MODELS['2N3904'].Bf * 1e-4, `beta at Ib=${ib}`);
  }
});

test('2N3904 model matches the datasheet: hFE 100 to 300 at 10 mA, Vce(sat) <= 0.2 V', () => {
  // hFE at Ic = 10 mA, Vce = 1 V: base from a current source, collector held at 1 V.
  const nl = {
    components: [
      V('VC', 'c', '0', 1),
      { id: 'IB', type: 'isource', a: '0', b: 'b', amps: 40e-6 },
      { id: 'Q1', type: 'npn', collector: 'c', base: 'b', emitter: '0' },
    ],
  };
  const r = solveDC(nl);
  assert.equal(r.converged, true);
  const q = r.branches.Q1;
  assert.ok(q.ic > 5e-3 && q.ic < 20e-3, `Ic ${q.ic}`);
  const beta = q.ic / q.ib;
  assert.ok(beta >= 100 && beta <= 300, `hFE ${beta}`);

  // Vce(sat) at Ic = 10 mA, Ib = 1 mA: Rc = 490 ohm from 5 V draws about 10 mA when saturated.
  const sat = solveDC({
    components: [
      V('VCC', 'vcc', '0', 5),
      R('RC', 'vcc', 'c', 490),
      { id: 'IB', type: 'isource', a: '0', b: 'b', amps: 0.001 },
      { id: 'Q1', type: 'npn', collector: 'c', base: 'b', emitter: '0' },
    ],
  });
  assert.equal(sat.converged, true);
  close(sat.branches.Q1.ic, 0.01, 0.5e-3, 'Ic near 10 mA');
  assert.ok(sat.branches.Q1.vce <= 0.2, `Vce(sat) ${sat.branches.Q1.vce}`);
});

test('BJT Early effect: collector current rises with Vce', () => {
  const at = (vc) =>
    solveDC({
      components: [
        V('VC', 'c', '0', vc),
        { id: 'IB', type: 'isource', a: '0', b: 'b', amps: 5e-6 },
        { id: 'Q1', type: 'npn', collector: 'c', base: 'b', emitter: '0' },
      ],
    }).branches.Q1.ic;
  assert.ok(at(10) > at(2));
});

// ---- robustness ----

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomCircuit(rand) {
  const supply = 1 + Math.floor(rand() * 12);
  const nNodes = 3 + Math.floor(rand() * 4);
  const comps = [V('V1', 'n0', '0', supply)];
  // a spanning chain keeps everything connected to ground
  for (let i = 0; i < nNodes; i++) {
    const to = i === nNodes - 1 ? '0' : `n${i + 1}`;
    comps.push(R(`Rc${i}`, `n${i}`, to, 10 ** (1 + rand() * 4)));
  }
  const nodeName = () => (rand() < 0.2 ? '0' : `n${Math.floor(rand() * nNodes)}`);
  for (let i = 0; i < 3; i++) {
    const a = nodeName();
    const b = nodeName();
    if (a !== b) comps.push(R(`Rx${i}`, a, b, 10 ** (1 + rand() * 4)));
  }
  const a = `n${Math.floor(rand() * nNodes)}`;
  comps.push({ id: 'D1', type: rand() < 0.5 ? 'led' : 'diode', a, b: rand() < 0.5 ? '0' : `n${Math.floor(rand() * nNodes)}` });
  if (comps[comps.length - 1].a === comps[comps.length - 1].b) comps.pop();
  if (rand() < 0.6) {
    comps.push({ id: 'Q1', type: 'npn', collector: `n${Math.floor(rand() * nNodes)}`, base: `n${Math.floor(rand() * nNodes)}`, emitter: '0' });
  }
  return { components: comps };
}

test('20 seeded random circuits converge with KCL satisfied', () => {
  const rand = seededRandom(20260101);
  for (let k = 0; k < 20; k++) {
    const nl = randomCircuit(rand);
    const r = solveDC(nl);
    assert.equal(r.converged, true, `circuit ${k} did not converge (${r.iterations} iterations)`);
    assert.ok(worstKcl(nl, r) < 1e-9, `circuit ${k}: KCL residual ${worstKcl(nl, r)}`);
    close(r.power.supplied, r.power.dissipated, 1e-9, `circuit ${k} power`);
  }
});

test('singular circuits report warnings instead of throwing', () => {
  // floating node pair: R between two nodes with no path to ground
  const floating = solveDC([V('V1', 'a', '0', 5), R('R1', 'a', '0', 100), R('R2', 'n3', 'n4', 100)]);
  assert.ok(floating.warnings.includes('floating-node:n3'));
  assert.ok(floating.warnings.includes('floating-node:n4'));
  close(floating.nodes.a, 5, 1e-12, 'the rest of the circuit still solves');

  // a node hanging off an open switch
  const dangling = solveDC([V('V1', 'a', '0', 5), { id: 'S1', type: 'switch', a: 'a', b: 'x', closed: false }, R('R1', 'x', 'y', 100)]);
  assert.ok(dangling.warnings.includes('floating-node:x'));

  // a battery shorted by a wire
  const shorted = solveDC([V('V1', 'a', '0', 5), R('W', 'a', '0', 0)]);
  assert.ok(shorted.warnings.some((w) => w.startsWith('short-circuit:')));
  assert.equal(shorted.converged, false);

  // consistent voltage-source loop
  const loop = solveDC([V('V1', 'a', '0', 5), V('V2', 'a', '0', 5), R('R1', 'a', '0', 100)]);
  assert.ok(loop.warnings.some((w) => w.startsWith('voltage-loop:')));
  close(loop.nodes.a, 5, 1e-12, 'voltage');

  // a current source with nowhere to send its current
  const noPath = solveDC([{ id: 'I1', type: 'isource', a: '0', b: 'n1', amps: 0.001 }, { id: 'D1', type: 'diode', a: 'n2', b: 'n1' }]);
  assert.ok(noPath.warnings.some((w) => w.startsWith('current-source-no-path:')));
  assert.equal(noPath.converged, false);
});

test('malformed netlists throw TypeError', () => {
  assert.throws(() => solveDC([{ id: 'X', type: 'flux-capacitor', a: 'a', b: '0' }]), TypeError);
  assert.throws(() => solveDC([R('R1', 'a', '0', -5)]), TypeError);
  assert.throws(() => solveDC([R('R1', 'a', '0', 5), R('R1', 'a', '0', 5)]), TypeError);
});

test('performance: a 30-node circuit solves well under 5 ms', () => {
  const comps = [V('V1', 'n0', '0', 12)];
  for (let i = 0; i < 30; i++) {
    comps.push(R(`Rs${i}`, `n${i}`, `n${i + 1}`, 100 + i * 10));
    comps.push(R(`Rp${i}`, `n${i + 1}`, '0', 1000 + i * 100));
  }
  comps.push({ id: 'D1', type: 'led', a: 'n15', b: 'n16x' });
  comps.push(R('Rd', 'n16x', '0', 100));
  const nl = { components: comps };
  for (let i = 0; i < 20; i++) solveDC(nl); // warm up the JIT
  const runs = 200;
  const t0 = performance.now();
  for (let i = 0; i < runs; i++) solveDC(nl);
  const perSolve = (performance.now() - t0) / runs;
  assert.equal(solveDC(nl).converged, true);
  assert.ok(perSolve < 5, `${perSolve.toFixed(3)} ms per solve`);
});
