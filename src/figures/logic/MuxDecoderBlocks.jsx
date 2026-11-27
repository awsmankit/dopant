import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { Gate, InputSwitch, Junction, KitStyle, ValueTag, Wire } from './circuitKit.jsx';
import { gatePins, gatePinsDown, levelColor } from './circuitGeom.js';
import { evaluateBlock } from './blocksModel.js';
import { useWidth } from './circuitHooks.js';

// Four building blocks drawn at gate level, each with clickable inputs. Values come from the gate-level
// simulator (blocksModel.js); every wire is coloured by its value, so the learner can follow which
// input reaches the output.

const PW = 360; // panel viewBox width

function useBlock(block, initial) {
  const [inp, setInp] = useState(initial);
  const v = useMemo(() => evaluateBlock(block, inp), [block, inp]);
  const flip = (k) => setInp((s) => ({ ...s, [k]: 1 - s[k] }));
  return [inp, v, flip];
}

function Panel({ title, sub, foot, h, label, children }) {
  return (
    <div style={{ background: '#fffaf0', border: `1.5px solid ${ui.grid}`, borderRadius: 10, padding: '8px 10px 6px' }}>
      <div style={{ fontWeight: 800, fontSize: '0.95rem', color: ui.ink }}>{title}</div>
      <div style={{ fontSize: '0.8rem', color: ui.ink2, minHeight: '1.2em' }}>{sub}</div>
      <svg className="fk-svg" viewBox={`0 0 ${PW} ${h}`} role="group" aria-label={label}>
        <KitStyle />
        {children}
      </svg>
      <div className="fk-num" style={{ fontSize: '0.8rem', color: ui.ink2, borderTop: `1px solid ${ui.grid}`, paddingTop: 4 }}>
        {foot}
      </div>
    </div>
  );
}

/** A 2:1 mux symbol (trapezoid) at (x, y) of size w × h. Pins: in0, in1 on the left, out right, sel bottom. */
function muxGeom(x, y, w, h) {
  const inset = h * 0.18;
  return { x, y, w, h, inset, in0: [x, y + h * 0.27], in1: [x, y + h * 0.73], out: [x + w, y + h / 2], sel: [x + w / 2, y + h - inset / 2] };
}
function MuxShape({ g, active }) {
  return (
    <g>
      <path
        d={`M${g.x},${g.y} L${g.x + g.w},${g.y + g.inset} L${g.x + g.w},${g.y + g.h - g.inset} L${g.x},${g.y + g.h} Z`}
        fill="#fffaf0"
        stroke={active ? ui.accent : ui.ink}
        strokeWidth={active ? 2.2 : 1.8}
      />
      <text x={g.x + 5} y={g.in0[1] + 4} fontSize="10" fontWeight="700" fill={ui.ink2}>
        0
      </text>
      <text x={g.x + 5} y={g.in1[1] + 4} fontSize="10" fontWeight="700" fill={ui.ink2}>
        1
      </text>
    </g>
  );
}

// --- 1. 2:1 mux from NAND gates -------------------------------------------------------------------
function Mux2Panel() {
  const [inp, v, flip] = useBlock('mux2', { A: 1, B: 0, S: 0 });
  const not = gatePins('NOT', 100, 84, 26, 22);
  const n1 = gatePins('NAND', 190, 40, 36, 30);
  const n2 = gatePins('NAND', 190, 140, 36, 30);
  const n3 = gatePins('NAND', 270, 90, 36, 30);
  return (
    <Panel
      title="1. A 2:1 mux from NAND gates"
      sub="Y = S′A + SB: S = 0 passes A, S = 1 passes B."
      h={240}
      label="Two-to-one multiplexer built from three NAND gates and an inverter"
      foot={`3 NAND + 1 NOT · Y = ${v.Y} (passing ${inp.S ? 'B' : 'A'})`}
    >
      <path
        d={inp.S ? `M53,${n2.ins[0][1]} H${n2.ins[0][0]} M${n2.out[0]},${n2.out[1]} H250 V${n3.ins[1][1]} H${n3.ins[1][0]} M${n3.out[0]},${n3.out[1]} H330` : `M53,${n1.ins[0][1]} H${n1.ins[0][0]} M${n1.out[0]},${n1.out[1]} H250 V${n3.ins[0][1]} H${n3.ins[0][0]} M${n3.out[0]},${n3.out[1]} H330`}
        stroke={ui.accent}
        strokeOpacity="0.2"
        strokeWidth="10"
        fill="none"
        strokeLinejoin="round"
      />
      <Wire points={[[53, n1.ins[0][1]], n1.ins[0]]} value={v.A} />
      <Wire points={[[53, n2.ins[0][1]], n2.ins[0]]} value={v.B} />
      <Wire points={[[53, 212], [160, 212], [160, n2.ins[1][1]], n2.ins[1]]} value={v.S} />
      <Wire points={[[80, 212], [80, not.ins[0][1]], not.ins[0]]} value={v.S} />
      <Junction x={80} y={212} value={v.S} />
      <Wire points={[not.out, [160, not.out[1]], [160, n1.ins[1][1]], n1.ins[1]]} value={v.Sn} />
      <Wire points={[n1.out, [250, n1.out[1]], [250, n3.ins[0][1]], n3.ins[0]]} value={v.n1} />
      <Wire points={[n2.out, [250, n2.out[1]], [250, n3.ins[1][1]], n3.ins[1]]} value={v.n2} />
      <Wire points={[n3.out, [330, n3.out[1]]]} value={v.Y} width={3.2} />
      <Gate type="NOT" x={100} y={84} w={26} h={22} value={v.Sn} />
      <Gate type="NAND" x={190} y={40} w={36} h={30} value={v.n1} />
      <Gate type="NAND" x={190} y={140} w={36} h={30} value={v.n2} />
      <Gate type="NAND" x={270} y={90} w={36} h={30} value={v.Y} />
      <text x={140} y={not.out[1] - 8} fontSize="10.5" fontWeight="700" fill={ui.ink2}>
        S′
      </text>
      <ValueTag x={342} y={n3.out[1]} value={v.Y} size={18} />
      <text x={342} y={n3.out[1] + 26} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
        Y
      </text>
      <InputSwitch x={38} y={n1.ins[0][1]} value={inp.A} label="A" onToggle={() => flip('A')} name="Mux A" labelSide="top" />
      <InputSwitch x={38} y={n2.ins[0][1]} value={inp.B} label="B" onToggle={() => flip('B')} name="Mux B" labelSide="top" />
      <InputSwitch x={38} y={212} value={inp.S} label="S" onToggle={() => flip('S')} name="Mux select S" labelSide="top" />
    </Panel>
  );
}

// --- 2. 4:1 mux tree -------------------------------------------------------------------------------
function Mux4Panel() {
  const [inp, v, flip] = useBlock('mux4', { D0: 0, D1: 1, D2: 1, D3: 0, S0: 1, S1: 0 });
  const m0 = muxGeom(120, 30, 30, 80);
  const m1 = muxGeom(120, 128, 30, 80);
  const m2 = muxGeom(236, 50, 32, 136);
  const sel = inp.S1 * 2 + inp.S0;
  const dy = [m0.in0[1], m0.in1[1], m1.in0[1], m1.in1[1]];
  const hl = { stroke: ui.accent, strokeOpacity: 0.2, strokeWidth: 10, fill: 'none', strokeLinejoin: 'round' };
  const first = sel < 2 ? m0 : m1;
  return (
    <Panel
      title="2. A 4:1 mux as a tree of 2:1 muxes"
      sub="S0 picks within each pair, S1 picks the pair."
      h={240}
      label="Four-to-one multiplexer built from three two-to-one multiplexers"
      foot={`3 muxes in 2 levels (8:1 = 7 in 3) · Y = D${sel} = ${v.Y}`}
    >
      {/* selected path */}
      <path d={`M53,${dy[sel]} H${first.x} M${first.out[0]},${first.out[1]} H200 V${sel < 2 ? m2.in0[1] : m2.in1[1]} H${m2.x} M${m2.out[0]},${m2.out[1]} H320`} {...hl} />
      {[0, 1, 2, 3].map((i) => (
        <Wire key={i} points={[[53, dy[i]], [i < 2 ? m0.x : m1.x, dy[i]]]} value={v[`D${i}`]} />
      ))}
      <Wire points={[m0.out, [200, m0.out[1]], [200, m2.in0[1]], m2.in0]} value={v['m.l0_0']} />
      <Wire points={[m1.out, [200, m1.out[1]], [200, m2.in1[1]], m2.in1]} value={v['m.l0_1']} />
      <Wire points={[m2.out, [322, m2.out[1]]]} value={v.Y} width={3.2} />
      {/* select lines */}
      <Wire points={[[80, 226], [100, 226], [100, 120], [m0.sel[0], 120], m0.sel]} value={v.S0} />
      <Wire points={[[100, 214], [m1.sel[0], 214], m1.sel]} value={v.S0} />
      <Junction x={100} y={214} value={v.S0} />
      <Wire points={[[212, 226], [m2.sel[0], 226], m2.sel]} value={v.S1} />
      <MuxShape g={m0} active={sel < 2} />
      <MuxShape g={m1} active={sel >= 2} />
      <MuxShape g={m2} active />
      <ValueTag x={336} y={m2.out[1]} value={v.Y} size={18} />
      <text x={336} y={m2.out[1] + 26} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
        Y
      </text>
      {[0, 1, 2, 3].map((i) => (
        <InputSwitch key={i} x={38} y={dy[i]} value={inp[`D${i}`]} label={`D${i}`} onToggle={() => flip(`D${i}`)} name={`Mux input D${i}`} size={22} labelSide="left" />
      ))}
      <InputSwitch x={68} y={226} value={inp.S0} label="S0" onToggle={() => flip('S0')} name="Select S0" size={22} labelSide="left" />
      <InputSwitch x={200} y={226} value={inp.S1} label="S1" onToggle={() => flip('S1')} name="Select S1" size={22} labelSide="left" />
    </Panel>
  );
}

// --- 3. 3-to-8 decoder -----------------------------------------------------------------------------
function DecoderPanel() {
  const [inp, v, flip] = useBlock('dec3', { C: 1, B: 0, A: 1 });
  const rails = [
    { net: 'C', x: 40 },
    { net: 'Cn', x: 62 },
    { net: 'B', x: 96 },
    { net: 'Bn', x: 118 },
    { net: 'A', x: 152 },
    { net: 'An', x: 174 },
  ];
  const rx = Object.fromEntries(rails.map((r) => [r.net, r.x]));
  const top = 112;
  const rowH = 28;
  const GX = 228;
  const sel = inp.C * 4 + inp.B * 2 + inp.A;
  return (
    <Panel
      title="3. A 3-to-8 decoder"
      sub="Each AND gate is one minterm: exactly one output is 1."
      h={350}
      label="Three-to-eight decoder built from three inverters and eight three-input AND gates"
      foot={`3 NOT + 8 AND3 · input ${inp.C}${inp.B}${inp.A} selects Y${sel}`}
    >
      {/* rails */}
      {['C', 'B', 'A'].map((k) => {
        const x = rx[k];
        const nx = rx[`${k}n`];
        const ng = gatePinsDown('NOT', nx - 9, 62, 18, 18);
        return (
          <g key={k}>
            <Wire points={[[x, 40], [x, top + 7 * rowH + 20]]} value={v[k]} />
            <Wire points={[[x, 52], [nx, 52], ng.ins[0]]} value={v[k]} />
            <Junction x={x} y={52} value={v[k]} />
            <Wire points={[ng.out, [nx, top + 7 * rowH + 20]]} value={v[`${k}n`]} />
            <Gate type="NOT" dir="down" x={nx - 9} y={62} w={18} h={18} value={v[`${k}n`]} />
            <text x={nx + 4} y={100} fontSize="10" fontWeight="700" fill={ui.ink2}>
              {k}′
            </text>
          </g>
        );
      })}
      {Array.from({ length: 8 }, (_, k) => {
        const y = top + k * rowH;
        const p = gatePins('AND', GX, y - 2, 28, 24, 3);
        const ins = [k & 4 ? 'C' : 'Cn', k & 2 ? 'B' : 'Bn', k & 1 ? 'A' : 'An'];
        const on = k === sel;
        return (
          <g key={k}>
            {on && <rect x={GX - 6} y={y - 6} width={PW - GX + 2} height={rowH + 2} rx="6" fill={ui.accent} opacity="0.12" />}
            {ins.map((n, j) => (
              <g key={n}>
                <Wire points={[[rx[n], p.ins[j][1]], p.ins[j]]} value={v[n]} width={1.6} />
                <circle cx={rx[n]} cy={p.ins[j][1]} r="2.6" fill={levelColor(v[n])} />
              </g>
            ))}
            <Wire points={[p.out, [300, p.out[1]]]} value={v[`Y${k}`]} width={on ? 3 : 2} />
            <Gate type="AND" x={GX} y={y - 2} w={28} h={24} highlight={on} />
            <ValueTag x={312} y={p.out[1]} value={v[`Y${k}`]} size={15} />
            <text x={326} y={p.out[1] + 4} fontSize="11.5" fontWeight={on ? 800 : 600} fill={on ? ui.accent : ui.ink}>
              Y{k}
            </text>
          </g>
        );
      })}
      <InputSwitch x={rx.C} y={24} value={inp.C} label="C" onToggle={() => flip('C')} name="Decoder input C (most significant)" size={24} labelSide="left" />
      <InputSwitch x={rx.B} y={24} value={inp.B} label="B" onToggle={() => flip('B')} name="Decoder input B" size={24} labelSide="left" />
      <InputSwitch x={rx.A} y={24} value={inp.A} label="A" onToggle={() => flip('A')} name="Decoder input A (least significant)" size={24} labelSide="left" />
    </Panel>
  );
}

// --- 4. priority encoder ---------------------------------------------------------------------------
function PriorityPanel() {
  const [inp, v, flip] = useBlock('prio4', { I3: 0, I2: 1, I1: 1, I0: 0 });
  const rails = { I3: 40, I2: 76, I1: 112, I0: 148 };
  const bottom = 262;
  const y1 = gatePins('OR', 220, 60, 40, 30);
  const not = gatePins('NOT', 168, 106, 20, 18);
  const and = gatePins('AND', 222, 104, 34, 28);
  const y0 = gatePins('OR', 280, 140, 36, 30);
  const vv = gatePins('OR', 220, 190, 42, 60, 4);
  const hi = [3, 2, 1, 0].find((i) => inp[`I${i}`] === 1);
  const tap = (net, pin) => (
    <g key={`${net}${pin[1]}`}>
      <Wire points={[[rails[net], pin[1]], pin]} value={v[net]} width={1.8} />
      <circle cx={rails[net]} cy={pin[1]} r="2.6" fill={levelColor(v[net])} />
    </g>
  );
  return (
    <Panel
      title="4. A 4-input priority encoder"
      sub="V = I3 + I2 + I1 + I0 · Y1 = I3 + I2 · Y0 = I3 + I2′I1"
      h={290}
      label="Four-input priority encoder with outputs V, Y1 and Y0"
      foot={hi === undefined ? 'no input active: V = 0 (Y = 00 means nothing)' : `highest active input I${hi} → Y1 Y0 = ${v.Y1}${v.Y0}, V = 1`}
    >
      {Object.entries(rails).map(([n, x]) => (
        <Wire key={n} points={[[x, 48], [x, bottom]]} value={v[n]} />
      ))}
      {tap('I3', y1.ins[0])}
      {tap('I2', y1.ins[1])}
      {tap('I2', not.ins[0])}
      {tap('I1', and.ins[1])}
      {tap('I3', y0.ins[0])}
      {vv.ins.map((p, j) => tap(`I${3 - j}`, p))}
      <Wire points={[not.out, and.ins[0]]} value={v.I2n} width={1.8} />
      <Wire points={[and.out, [268, and.out[1]], [268, y0.ins[1][1]], y0.ins[1]]} value={v.t} />
      <Wire points={[y1.out, [318, y1.out[1]]]} value={v.Y1} width={3} />
      <Wire points={[y0.out, [318, y0.out[1]]]} value={v.Y0} width={3} />
      <Wire points={[vv.out, [318, vv.out[1]]]} value={v.V} width={3} />
      <Gate type="OR" x={220} y={60} w={40} h={30} />
      <Gate type="NOT" x={168} y={106} w={20} h={18} value={v.I2n} />
      <Gate type="AND" x={222} y={104} w={34} h={28} />
      <Gate type="OR" x={280} y={140} w={36} h={30} />
      <Gate type="OR" x={220} y={190} w={42} h={60} />
      {[
        ['Y1', y1.out[1]],
        ['Y0', y0.out[1]],
        ['V', vv.out[1]],
      ].map(([n, y]) => (
        <g key={n}>
          <ValueTag x={330} y={y} value={v[n]} size={17} />
          <text x={341} y={y + 5} fontSize="12.5" fontWeight="800" fill={ui.ink}>
            {n}
          </text>
        </g>
      ))}
      {Object.keys(rails).map((n) => (
        <InputSwitch key={n} x={rails[n]} y={34} value={inp[n]} label={n} onToggle={() => flip(n)} name={`Encoder input ${n}`} size={24} labelSide="top" />
      ))}
    </Panel>
  );
}

export default function MuxDecoderBlocks() {
  const [ref, width] = useWidth();
  return (
    <FigureFrame
      title="Four building blocks, gate by gate"
      kind="interactive"
      hint="Click the input boxes in any block and follow the orange 1s and blue 0s through the gates to the outputs."
      caption="Every block is a handful of gates: a 2:1 mux is 3 NANDs and an inverter, a 4:1 mux is three 2:1 muxes in two levels (an 8:1 is seven in three), a 3-to-8 decoder is one AND gate per output, and a priority encoder is three OR-style equations."
      description="Four gate-level blocks with clickable inputs. A 2:1 multiplexer Y = NAND(NAND(A, S′), NAND(B, S)) passes A when S = 0 and B when S = 1. A 4:1 multiplexer built from three 2:1 multiplexers: S0 selects within each pair and S1 selects between the pairs. A 3-to-8 decoder with inverted and true rails for C, B, A feeding eight three-input AND gates; exactly one output is 1, for example input 101 selects Y5. A 4-input priority encoder with V = I3 + I2 + I1 + I0, Y1 = I3 + I2 and Y0 = I3 + I2′I1, which reports the highest active input."
    >
      <div ref={ref} style={{ display: 'grid', gridTemplateColumns: width > 620 ? '1fr 1fr' : '1fr', gap: 12, padding: 12, alignItems: 'start' }}>
        <Mux2Panel />
        <Mux4Panel />
        <DecoderPanel />
        <PriorityPanel />
      </div>
    </FigureFrame>
  );
}
