import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { DragHandle } from '../kit/drag.jsx';
import { BitButtons, Gate, InputSwitch, LevelLegend, Junction, KitStyle, ValueTag, WaveStrip, Wire } from './circuitKit.jsx';
import { gatePinsDown, valueAt } from './circuitGeom.js';
import { usePlayhead, useWidth } from './circuitHooks.js';
import { BITS, binary, rippleTransition, toBits, worstCaseDelay } from './adderModel.js';

// A 4-bit ripple-carry adder drawn at gate level (each stage is logic.js's 5-gate full adder). The
// learner clicks the a and b bits on the drawing; the gate-level simulation is replayed one gate delay
// at a time so the carry can be seen walking from stage to stage.

const BW = 165; // width of one full-adder stage
const ML = 74; // left margin (carry out)
const MR = 84; // right margin (carry in)
const W = ML + BITS * BW + MR;
const GW = 34; // gate thickness
const GL = 30; // gate length
const WAVE_Y = 398;
const H = WAVE_Y + 4 * 26 + 44;

function stageGeom(i) {
  const bx = ML + (BITS - 1 - i) * BW;
  const x1 = gatePinsDown('XOR', bx + 21, 96, GW, GL);
  const g = gatePinsDown('AND', bx + 101, 96, GW, GL);
  const s = gatePinsDown('XOR', bx + 21, 174, GW, GL);
  const p = gatePinsDown('AND', bx + 67, 174, GW, GL);
  const o = gatePinsDown('OR', bx + 101, 238, GW, GL);
  return { bx, x1, g, s, p, o, aX: bx + 38, bX: bx + 86, sw: 40 };
}

export default function FullAdderRipple() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const [ab, setAb] = useState({ a: 15, b: 0, prevA: 15, prevB: 0, n: 0 });
  const run = useMemo(() => rippleTransition(ab.prevA, ab.prevB, ab.a, ab.b), [ab]);
  const [t, setT, playing] = usePlayhead(run.settle, ab.n, 420);
  const v = (net) => valueAt(run.waves[net], t);
  const changing = (net) => run.waves[net].some((e) => e.time === t && t > 0);

  const setInputs = (a, b) => setAb((s) => ({ a, b, prevA: s.a, prevB: s.b, n: s.n + 1 }));
  const flip = (which, i) => setInputs(which === 'a' ? ab.a ^ (1 << i) : ab.a, which === 'b' ? ab.b ^ (1 << i) : ab.b);

  const total = ab.a + ab.b;
  const settledSum = run.sum + (run.cout === 1 ? 16 : 0);
  const done = t >= run.settle;
  const sumNow = run.nets.s.map((n) => v(n));
  const coutNow = v('cout');
  const aBits = toBits(ab.a);
  const bBits = toBits(ab.b);
  const furthest = run.carryTimes.reduce((m, ct, i) => (ct > 0 ? i : m), 0);

  const xT = (tt) => ML + 70 + (tt / 8) * (W - MR - ML - 70);

  return (
    <FigureFrame
      title="Watch the carry ripple through a 4-bit adder"
      kind="interactive"
      hint="Click b0 to add 1 to 1111, and watch the carry walk left through every stage. Click any a or b bit to try other sums."
      caption="Each stage is a full adder of five gates (two XOR, two AND, one OR). A carry entering a stage needs an AND and an OR, two gate delays, before it leaves, so in the worst case the answer is only ready after 2 × 4 = 8 gate delays; a 32-bit ripple adder needs 64."
      description={`Gate-level 4-bit ripple-carry adder. Now A = ${binary(ab.a)} (${ab.a}) and B = ${binary(ab.b)} (${ab.b}); the sum is ${binary(settledSum % 16)} with carry out ${run.cout}, which is ${settledSum}. After the last input change the outputs settled after ${run.settle} gate delays; the worst case for this adder is ${worstCaseDelay()} gate delays, reached when a carry travels from bit 0 to the carry out (for example 1111 + 0001).`}
      controls={
        <>
          {width < 560 && (
            <>
              <BitButtons label="A (click to flip)" bits={[3, 2, 1, 0].map((i) => ({ value: aBits[i], name: `Bit ${i} of A`, label: `a${i}=${aBits[i]}`, onToggle: () => flip('a', i) }))} />
              <BitButtons label="B" bits={[3, 2, 1, 0].map((i) => ({ value: bBits[i], name: `Bit ${i} of B (button)`, label: `b${i}=${bBits[i]}`, onToggle: () => flip('b', i) }))} />
            </>
          )}
          <Readout label="A + B" value={`${binary(ab.a)} + ${binary(ab.b)} = ${ab.a} + ${ab.b}`} />
          <Readout label="Sum on the wires now" value={`${coutNow}${sumNow.slice().reverse().join('')} ${done ? `= ${total}` : '(not ready)'}`} tone={done ? 'good' : 'bad'} />
          <Readout label="Ready after" value={ab.n === 0 ? `click a bit (worst case ${worstCaseDelay()})` : `${run.settle} gate delays (worst case ${worstCaseDelay()})`} />
          <Button onClick={() => setInputs(15, 1)}>Worst case: 1111 + 0001</Button>
          <Button onClick={() => setInputs(5, 10)}>No carries: 0101 + 1010</Button>
          <Button onClick={() => setAb((s) => ({ ...s, n: s.n + 1 }))} disabled={playing}>
            Replay
          </Button>
        </>
      }
    >
      <div ref={wrapRef}>
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Four full adders chained into a ripple-carry adder">
        <KitStyle />
        <LevelLegend x={W - 150} y={22} />
        {/* time readout */}
        <text x={ML - 50} y={22} fontSize="13" fontWeight="800" fill={done ? ui.ok : ui.accent} className="fk-num">
          t = {t} gate delay{t === 1 ? '' : 's'}
          {done ? ' · settled' : ' · rippling…'}
        </text>

        {Array.from({ length: BITS }, (_, i) => {
          const G = stageGeom(i);
          const st = run.nets.stages[i];
          const cinX = G.bx + BW;
          const cinY = 154;
          const isCarryLive = run.carryTimes[i + 1] > 0;
          return (
            <g key={i}>
              {/* stage box */}
              <rect x={G.bx + 6} y={60} width={BW - 12} height={262} rx="10" fill="none" stroke={ui.grid} strokeWidth="1.5" />
              <text x={G.bx + BW - 12} y={76} textAnchor="end" fontSize="10.5" fontWeight="700" fill={ui.ink2}>
                stage {i}
              </text>
              {/* carry path underlay */}
              {(
                <path
                  d={`M${cinX},${cinY} H${G.p.ins[1][0]} V${G.p.ins[1][1]} M${G.p.out[0]},${G.p.out[1]} V226 H${G.o.ins[0][0]} V${G.o.ins[0][1]} M${G.o.out[0]},${G.o.out[1]} V292 H${G.bx + 8} V${cinY} H${G.bx}`}
                  fill="none"
                  stroke={ui.accent}
                  strokeOpacity={isCarryLive ? 0.2 : 0.08}
                  strokeWidth="11"
                  strokeLinejoin="round"
                />
              )}
              {/* a, b inputs */}
              <Wire points={[[G.aX, 53], [G.aX, 68], [G.x1.ins[0][0], 68], G.x1.ins[0]]} value={v(st.a)} />
              <Wire points={[[G.aX, 68], [G.g.ins[0][0], 68], G.g.ins[0]]} value={v(st.a)} />
              <Junction x={G.aX} y={68} value={v(st.a)} />
              <Wire points={[[G.bX, 53], [G.bX, 82], [G.x1.ins[1][0], 82], G.x1.ins[1]]} value={v(st.b)} />
              <Wire points={[[G.bX, 82], [G.g.ins[1][0], 82], G.g.ins[1]]} value={v(st.b)} />
              <Junction x={G.bX} y={82} value={v(st.b)} />
              {/* x = a xor b */}
              <Wire points={[G.x1.out, [G.x1.out[0], 140], [G.s.ins[0][0], 140], G.s.ins[0]]} value={v(st.x)} />
              <Wire points={[[G.x1.out[0], 140], [G.p.ins[0][0], 140], G.p.ins[0]]} value={v(st.x)} />
              <Junction x={G.x1.out[0]} y={140} value={v(st.x)} />
              {/* carry in */}
              <Wire points={[[cinX, cinY], [G.s.ins[1][0], cinY], G.s.ins[1]]} value={v(st.cin)} width={3.2} />
              <Wire points={[[G.p.ins[1][0], cinY], G.p.ins[1]]} value={v(st.cin)} width={3.2} />
              <Junction x={G.p.ins[1][0]} y={cinY} value={v(st.cin)} />
              {/* g and p into the OR */}
              <Wire points={[G.g.out, [G.g.out[0], 230], [G.o.ins[1][0], 230], G.o.ins[1]]} value={v(st.g)} />
              <Wire points={[G.p.out, [G.p.out[0], 226], [G.o.ins[0][0], 226], G.o.ins[0]]} value={v(st.p)} width={3.2} />
              {/* sum out */}
              <Wire points={[G.s.out, [G.s.out[0], 334]]} value={v(st.s)} />
              {/* carry out, to the next stage on the left */}
              <Wire points={[G.o.out, [G.o.out[0], 292], [G.bx + 8, 292], [G.bx + 8, cinY], [G.bx, cinY]]} value={v(st.cout)} width={3.2} />

              <Gate type="XOR" dir="down" x={G.bx + 21} y={96} w={GW} h={GL} highlight={changing(st.x)} />
              <Gate type="AND" dir="down" x={G.bx + 101} y={96} w={GW} h={GL} highlight={changing(st.g)} />
              <Gate type="XOR" dir="down" x={G.bx + 21} y={174} w={GW} h={GL} highlight={changing(st.s)} />
              <Gate type="AND" dir="down" x={G.bx + 67} y={174} w={GW} h={GL} highlight={changing(st.p)} />
              <Gate type="OR" dir="down" x={G.bx + 101} y={238} w={GW} h={GL} highlight={changing(st.cout)} />

              <InputSwitch x={G.aX} y={G.sw} value={aBits[i]} label={`a${i}`} name={`Bit ${i} of A`} labelSide="left" onToggle={() => flip('a', i)} />
              <InputSwitch x={G.bX} y={G.sw} value={bBits[i]} label={`b${i}`} name={`Bit ${i} of B`} labelSide="right" onToggle={() => flip('b', i)} />
              <ValueTag x={G.s.out[0]} y={340} value={v(st.s)} size={18} />
              <text x={G.s.out[0] + 16} y={345} fontSize="12" fontWeight="800" fill={ui.ink}>
                s{i}
              </text>
            </g>
          );
        })}
        {/* carry in and carry out terminals */}
        <text x={W - MR + 18} y={150} fontSize="12" fontWeight="800" fill={ui.ink}>
          c0 = 0
        </text>
        <Wire points={[[W - MR + 14, 154], [W - MR, 154]]} value={0} width={3.2} />
        <ValueTag x={ML - 24} y={154} value={coutNow} size={18} />
        <text x={ML - 24} y={136} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>
          c4
        </text>
        <text x={ML - 24} y={178} textAnchor="middle" fontSize="10" fill={ui.ink2}>
          carry
        </text>
        <text x={ML - 24} y={190} textAnchor="middle" fontSize="10" fill={ui.ink2}>
          out
        </text>
        <text x={W - MR + 18} y={172} fontSize="10" fill={ui.ink2}>
          carry in
        </text>

        {/* carries against time */}
        <text x={ML} y={WAVE_Y - 14} fontSize="12" fontWeight="800" fill={ui.ink}>
          When each carry settles (time in gate delays)
        </text>
        <WaveStrip
          rows={[1, 2, 3, 4].map((k) => ({ label: k === 4 ? 'c4 (out)' : `c${k}`, wave: run.waves[run.nets.carry[k]] }))}
          t0={0}
          t1={8}
          x0={ML}
          x1={W - MR}
          y0={WAVE_Y}
          rowH={26}
          traceH={14}
          labelW={70}
          tick={1}
          tMax={done ? 8 : t}
          cursor={t}
          tickLabel={(tt) => tt}
          highlightRows={furthest > 0 ? [furthest - 1] : []}
        />
        <line x1={xT(run.settle)} x2={xT(run.settle)} y1={WAVE_Y - 4} y2={WAVE_Y + 4 * 26} stroke={ui.ok} strokeWidth="1.5" />
        <text x={Math.min(xT(run.settle) + 4, W - MR - 60)} y={WAVE_Y + 4 * 26 + 30} fontSize="11" fontWeight="700" fill={ui.ok}>
          sum ready at {run.settle}
        </text>
        <DragHandle
          svgRef={svgRef}
          x={xT(t)}
          y={WAVE_Y + 4 * 26 + 12}
          axis="x"
          label="Replay time"
          valueText={`${t} gate delays`}
          onDrag={(p) => setT(Math.max(0, Math.min(run.settle, Math.round(((p.x - ML - 70) / (W - MR - ML - 70)) * 8))))}
          onStep={(dir) => setT(Math.max(0, Math.min(run.settle, t + dir)))}
        />
      </svg>
      </div>
    </FigureFrame>
  );
}
