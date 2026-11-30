import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { Gate, InputSwitch, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { gatePins } from '../logic/circuitGeom.js';
import { FAULTS, coverage, detects, evalCircuit, faultName, vecKey } from './dftModel.js';
import { useNarrow } from './useNarrow.js';

// y = (a AND b) OR c. Click a wire to break it (stuck at 0, then stuck at 1, then mended), click the inputs,
// and see whether a good chip and the broken chip disagree at y. Vectors can be saved into a test set, and
// the strip of ten faults shows which ones the set catches.

const W = 480;
const H = 236;
const AND = { x: 120, y: 63, w: 52, h: 44 };
const OR = { x: 262, y: 113, w: 56, h: 48 };
const andP = gatePins('AND', AND.x, AND.y, AND.w, AND.h);
const orP = gatePins('OR', OR.x, OR.y, OR.w, OR.h);
const IN = { a: 52, b: 112, c: 196 };
const SW = 36; // input switch centre x
const SW_R = SW + 15;

const WIRES = {
  a: [[SW_R, IN.a], [100, IN.a], [100, andP.ins[0][1]], andP.ins[0]],
  b: [[SW_R, IN.b], [108, IN.b], [108, andP.ins[1][1]], andP.ins[1]],
  n1: [andP.out, [230, andP.out[1]], [230, orP.ins[0][1]], orP.ins[0]],
  c: [[SW_R, IN.c], [240, IN.c], [240, orP.ins[1][1]], orP.ins[1]],
  y: [orP.out, [352, orP.out[1]]],
};
const SITES = { a: [76, IN.a], b: [76, IN.b], c: [160, IN.c], n1: [200, andP.out[1]], y: [336, orP.out[1]] };

function status(vec, fault) {
  if (!fault) return { tone: '', text: 'Click any wire to break it. A real defect, such as a short to ground, often behaves like a wire stuck at 0 or 1.' };
  const good = evalCircuit(vec);
  const bad = evalCircuit(vec, fault);
  if (good[fault.net] === fault.value) {
    return { tone: 'bad', text: `Not activated: in a good chip ${fault.net} is already ${fault.value} with these inputs, so the broken wire changes nothing. Drive ${fault.net} to ${1 - fault.value}.` };
  }
  if (good.y === bad.y) {
    return { tone: 'bad', text: `Activated (${fault.net} should be ${good[fault.net]} but is stuck at ${fault.value}), but the difference is blocked before y: the other input of the gate decides the output on its own.` };
  }
  return { tone: 'ok', text: `Caught. A good chip gives y = ${good.y}, the broken one gives y = ${bad.y}. The vector a b c = ${vecKey(vec)} is a test for ${faultName(fault)}.` };
}

export default function StuckAtFault() {
  // Phones get a narrower drawing: the fault strip on top, the circuit, then the two outputs below it.
  const [wrapRef, narrow] = useNarrow();
  const VW = narrow ? 372 : W;
  const VH = narrow ? 340 : H;
  const DY = narrow ? 56 : 0;
  const [vec, setVec] = useState({ a: 1, b: 1, c: 1 });
  const [fault, setFault] = useState({ net: 'n1', value: 0 });
  const [set, setSet] = useState([]);
  const vals = evalCircuit(vec, fault);
  const good = evalCircuit(vec);
  const caught = fault ? detects(vec, fault) : false;
  const cov = coverage(set);
  const st = status(vec, fault);

  const cycle = (net) =>
    setFault((f) => {
      if (!f || f.net !== net) return { net, value: 0 };
      if (f.value === 0) return { net, value: 1 };
      return null;
    });
  const toggle = (k) => setVec((v) => ({ ...v, [k]: 1 - v[k] }));
  const key = vecKey(vec);
  const inSet = set.some((v) => vecKey(v) === key);

  return (
    <FigureFrame
      title="Break a wire, then find a test that catches it"
      kind="interactive"
      hint="Click a wire's circle to make it stuck at 0 or 1, then click a, b and c until the good chip and the broken chip disagree at y. Add each test you find to the test set."
      caption="A test must do two things: set the broken wire to the opposite of its stuck value, and open a path so the difference reaches the output. Four vectors (001, 010, 100, 110) catch all ten faults."
      description={`Circuit y = (a AND b) OR c with inputs a = ${vec.a}, b = ${vec.b}, c = ${vec.c}. Fault: ${faultName(fault)}. Good chip y = ${good.y}, broken chip y = ${vals.y}: ${fault ? (caught ? 'caught' : 'not caught') : 'no fault placed'}. Test set ${set.map(vecKey).join(', ') || 'empty'} catches ${cov.caught.length} of 10 faults.`}
      controls={
        <>
          <Button primary onClick={() => !inSet && setSet((s) => [...s, vec])} disabled={inSet}>
            {inSet ? `${key} is in the test set` : `Add a b c = ${key} to the test set`}
          </Button>
          <Button onClick={() => setSet([])} disabled={!set.length}>Clear the set</Button>
          <Readout label="Fault coverage" value={`${cov.caught.length} of 10 (${Math.round(cov.coverage * 100)} %)`} tone={cov.coverage === 1 ? 'good' : undefined} />
        </>
      }
    >
      <div ref={wrapRef}>
      <svg className="fk-svg" viewBox={`0 0 ${VW} ${VH}`} role="group" aria-label="Circuit y = (a AND b) OR c with clickable fault sites">
        <KitStyle />
        <g transform={`translate(0 ${DY})`}>
        {Object.entries(WIRES).map(([net, pts]) => (
          <Wire key={net} points={pts} value={vals[net]} width={3} />
        ))}
        <Gate type="AND" {...AND} label="AND" />
        <Gate type="OR" {...OR} label="OR" />
        <text x={SITES.n1[0]} y={SITES.n1[1] - 16} textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.ink2}>n1</text>
        <text x={360} y={orP.out[1] + 5} fontSize="16" fontWeight="800" fill={ui.ink}>y</text>
        {['a', 'b', 'c'].map((k) => (
          <InputSwitch key={k} x={SW} y={IN[k]} value={vec[k]} label={k} name={`Input ${k}`} size={28} onToggle={() => toggle(k)} />
        ))}

        {Object.entries(SITES).map(([net, [x, y]]) => {
          const on = fault?.net === net;
          return (
            <g
              key={net}
              className="lg-click"
              role="button"
              tabIndex={0}
              aria-label={`Wire ${net}: ${on ? `stuck at ${fault.value}` : 'working'}. Click to change.`}
              onClick={() => cycle(net)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  cycle(net);
                }
              }}
            >
              <circle cx={x} cy={y} r="16" fill="transparent" />
              <circle className="lg-click__hover" cx={x} cy={y} r="13" fill={ui.accent} opacity="0" />
              {on ? (
                <>
                  <circle cx={x} cy={y} r="10" fill={ui.bad} stroke="#fff" strokeWidth="2" />
                  <text x={x} y={y + 4.5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">{fault.value}</text>
                  <text x={x} y={y + 26} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={ui.bad}>stuck at {fault.value}</text>
                </>
              ) : (
                <circle cx={x} cy={y} r="7" fill="#fffaf0" stroke={ui.accent} strokeWidth="2" strokeDasharray="3 2" />
              )}
              <circle className="lg-click__focus" cx={x} cy={y} r="14" fill="none" stroke={ui.accent} strokeWidth="2.5" />
            </g>
          );
        })}

        </g>
        {/* the two chips' outputs */}
        {narrow ? (
          <g transform="translate(8 282)">
            <rect x="0" y="0" width="356" height="48" rx="8" fill="#fffaf0" stroke={fault ? (caught ? ui.ok : ui.grid) : ui.grid} strokeWidth="2" />
            <text x="12" y="30" fontSize="14" fill={ui.ink2}>good chip</text>
            <ValueTag x={94} y={25} value={good.y} size={22} />
            <text x="122" y="30" fontSize="14" fill={ui.ink2}>this chip</text>
            <ValueTag x={200} y={25} value={vals.y} size={22} />
            <text x="344" y="31" textAnchor="end" fontSize="16" fontWeight="800" fill={fault ? (caught ? ui.ok : ui.bad) : ui.ink2}>
              {fault ? (caught ? 'caught' : 'not caught') : 'no fault'}
            </text>
          </g>
        ) : (
          <>
            <g transform="translate(384 86)">
              <rect x="0" y="0" width="92" height="104" rx="8" fill="#fffaf0" stroke={fault ? (caught ? ui.ok : ui.grid) : ui.grid} strokeWidth="2" />
              <text x="10" y="24" fontSize="13" fill={ui.ink2}>good chip</text>
              <ValueTag x={70} y={42} value={good.y} size={20} />
              <text x="10" y="70" fontSize="13" fill={ui.ink2}>this chip</text>
              <ValueTag x={70} y={88} value={vals.y} size={20} />
            </g>
            <text x={430} y={214} textAnchor="middle" fontSize="15" fontWeight="800" fill={fault ? (caught ? ui.ok : ui.bad) : ui.ink2}>
              {fault ? (caught ? 'caught' : 'not caught') : 'no fault'}
            </text>
          </>
        )}

        {/* the ten faults and whether the test set catches them */}
        <text x={narrow ? 8 : 10} y={narrow ? 14 : 18} fontSize={narrow ? 13 : 12.5} fontWeight="700" fill={ui.ink2}>test set {set.length ? set.map(vecKey).join(' ') : '(empty)'}</text>
        {FAULTS.map((f, i) => {
          const hit = cov.caught.includes(f.id);
          const x = narrow ? 8 + (i % 5) * 72 : 182 + (i % 5) * 59;
          const y = (narrow ? 22 : 6) + (i < 5 ? 0 : 20);
          return (
            <g key={f.id} transform={`translate(${x} ${y})`}>
              <rect width={narrow ? 68 : 55} height="17" rx="5" fill={hit ? ui.ok : '#fffaf0'} stroke={hit ? ui.ok : ui.grid} strokeWidth="1.5" />
              <text x={narrow ? 34 : 27.5} y="12.5" textAnchor="middle" fontSize={narrow ? 11.5 : 10.5} fontWeight="700" fill={hit ? '#fff' : ui.ink2}>
                {f.net} s-a-{f.value}
              </text>
            </g>
          );
        })}
      </svg>
      </div>
      <div className={`fk-panel${st.tone ? ` fk-panel--${st.tone}` : ''}`} aria-live="polite">
        <p>{st.text}</p>
      </div>
    </FigureFrame>
  );
}
