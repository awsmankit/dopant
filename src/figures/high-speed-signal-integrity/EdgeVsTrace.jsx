import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { signal, ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import {
  PS_PER_IN,
  traceDelay,
  edgeLength,
  voltageAlong,
  endsDiffer,
  verdict,
  lengthForFraction,
  WIRE_BELOW,
  LINE_ABOVE,
} from './siModel.js';

// The edge laid out on the board. The plot shows the voltage along a long matched trace at the moment
// the driver finishes switching: the edge has travelled one "edge length" (rise time ÷ 170 ps per inch).
// The learner drags the edge's foot (rise time) and the receiver (trace length). If the trace is much
// shorter than the edge, both ends move together (a wire); if not, they disagree (a transmission line).

const L_MIN = 0.2;
const L_MAX = 12;
const TR_MIN = 50;
const TR_MAX = 2000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const VERDICT = {
  wire: { text: 'acts like a wire', color: ui.ok, tone: 'good' },
  grey: { text: 'grey zone: depends how much ringing you accept', color: '#b38600', tone: undefined },
  line: { text: 'a transmission line: terminate it', color: ui.bad, tone: 'bad' },
};

const ps = (v) => (v >= 1000 ? `${(v / 1000).toFixed(2)} ns` : `${Math.round(v)} ps`);
const inch = (v) => `${v < 1 ? v.toFixed(2) : v.toFixed(1)} in`;

export default function EdgeVsTrace() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [len, setLen] = useState(2);
  const [tr, setTr] = useState(1000);

  const W = narrow ? 400 : 720;
  const fs = narrow ? 14 : 12.5;
  const X0 = narrow ? 44 : 70;
  const X1 = W - (narrow ? 20 : 40);
  const x = linear([0, L_MAX], [X0, X1]);
  const PT = 96;
  const PB = narrow ? 206 : 210;
  const y = linear([0, 1], [PB, PT]);
  const TY = PB + 54; // trace row
  const ZY = TY + 34; // zone band
  const H = ZY + (narrow ? 62 : 52);

  const eLen = edgeLength(tr);
  const T = traceDelay(len);
  const diff = endsDiffer(len, tr);
  const v = verdict(len, tr);
  const vd = VERDICT[v];
  const vEnd = voltageAlong(len, tr);

  // the edge along the whole board (ghost), and the part on the trace (filled)
  const ghost = `M${x(0)},${y(1)} L${x(Math.min(eLen, L_MAX))},${y(voltageAlong(Math.min(eLen, L_MAX), tr))} L${x(L_MAX)},${y(voltageAlong(L_MAX, tr))}`;
  const pts = [0, Math.min(eLen, len), len].map((d) => `${x(d)},${y(voltageAlong(d, tr))}`);
  const filled = `M${x(0)},${y(0)} L${pts.join(' L')} L${x(len)},${y(0)} Z`;

  const wireEnd = lengthForFraction(tr, WIRE_BELOW);
  const lineStart = lengthForFraction(tr, LINE_ABOVE);
  const zones = [
    { a: 0, b: wireEnd, c: ui.ok, label: 'wire' },
    { a: wireEnd, b: lineStart, c: '#b38600', label: 'grey' },
    { a: lineStart, b: L_MAX, c: ui.bad, label: 'line' },
  ].map((z) => ({ ...z, a: Math.min(z.a, L_MAX), b: Math.min(z.b, L_MAX) }));

  return (
    <FigureFrame
      title="Is this trace a wire or a line?"
      kind="interactive"
      hint="Drag the orange foot of the edge to change the rise time, and drag the receiver to change the trace length."
      caption={`A signal covers about ${Math.round(PS_PER_IN)} ps per inch, so a rising edge is physically spread along the board. When the trace is short next to the edge, both ends rise together: a wire. When it is not, the two ends disagree at the same instant, and the trace is a transmission line.`}
      illustrative="a linear edge on a matched stripline (εr = 4.04, so 170 ps per inch), with no reflections. The 1/6 and 1/2 thresholds are a rule of thumb, not a law."
      description={`Rise time ${ps(tr)}, so the edge is ${inch(eLen)} long on the board. Trace ${inch(len)} long, one-way delay ${ps(T)}, which is ${(T / tr).toFixed(2)} of the rise time. When the driver finishes switching, the far end is ${Math.round(diff * 100)} % of the swing behind the near end. Verdict: ${vd.text}.`}
      controls={
        <>
          <Button onClick={() => setTr(1000)} primary={tr === 1000}>1 ns edge</Button>
          <Button onClick={() => setTr(100)} primary={tr === 100}>100 ps edge</Button>
          <Readout label="Trace delay T" value={`${inch(len)} × 170 ps = ${ps(T)}`} />
          <Readout label="T ÷ rise time" value={(T / tr).toFixed(2)} tone={vd.tone} />
          <Readout label="Verdict" value={v === 'grey' ? 'grey zone' : v === 'wire' ? 'wire' : 'transmission line'} tone={vd.tone} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A rising edge laid out along a trace">
        <text x={10} y={20} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>Voltage along the trace</text>
        <text x={10} y={38} fontSize={fs - 0.5} fill={ui.ink2}>at the moment the driver finishes switching</text>

        {/* axes */}
        <line x1={X0} x2={X1} y1={y(0)} y2={y(0)} stroke={ui.ink2} />
        <line x1={X0} x2={X0} y1={y(0)} y2={y(1) - 6} stroke={ui.ink2} />
        <text x={X0 - 6} y={y(1) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>high</text>
        <text x={X0 - 6} y={y(0) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>low</text>

        {/* the edge laid out on the board */}
        <path d={ghost} fill="none" stroke={signal.high} strokeWidth="2" strokeDasharray="6 5" opacity="0.55" />
        <path d={filled} fill={signal.high} opacity="0.22" />
        <polyline points={pts.join(' ')} fill="none" stroke={signal.high} strokeWidth="3" />
        {eLen < L_MAX - 0.3 && (
          <text x={x(eLen) + 8} y={y(0) - 8} fontSize={fs - 1} fill={ui.ink2}>edge foot</text>
        )}
        {/* edge length bracket */}
        <g>
          <line x1={x(0)} x2={x(Math.min(eLen, L_MAX))} y1={PT - 12} y2={PT - 12} stroke={ui.accent} strokeWidth="1.5" />
          <line x1={x(0)} x2={x(0)} y1={PT - 17} y2={PT - 7} stroke={ui.accent} strokeWidth="1.5" />
          {eLen <= L_MAX && <line x1={x(eLen)} x2={x(eLen)} y1={PT - 17} y2={PT - 7} stroke={ui.accent} strokeWidth="1.5" />}
          <text
            x={eLen < 4 ? x(Math.min(eLen, L_MAX)) + 8 : (x(0) + x(Math.min(eLen, L_MAX))) / 2}
            y={PT - 18}
            textAnchor={eLen < 4 ? 'start' : 'middle'}
            fontSize={fs}
            fontWeight="800"
            fill={ui.accent}
          >
            {`a ${ps(tr)} edge is ${inch(eLen)} long`}
          </text>
        </g>

        {/* the two ends disagree */}
        {diff > 0.03 && (
          <g>
            <line x1={x(len)} x2={x(len)} y1={y(1)} y2={y(vEnd)} stroke={vd.color} strokeWidth="2" />
            <line x1={x(len) - 5} x2={x(len) + 5} y1={y(1)} y2={y(1)} stroke={vd.color} strokeWidth="2" />
            <line x1={x(len) - 5} x2={x(len) + 5} y1={y(vEnd)} y2={y(vEnd)} stroke={vd.color} strokeWidth="2" />
            <line x1={x(0)} x2={x(len)} y1={y(1)} y2={y(1)} stroke={vd.color} strokeDasharray="3 3" />
          </g>
        )}
        <text
          x={len > 6 ? x(len) - 8 : x(len) + 8}
          y={y(Math.max(vEnd, 0) + (1 - vEnd) / 2) + 4}
          textAnchor={len > 6 ? 'end' : 'start'}
          fontSize={fs}
          fontWeight="800"
          fill={vd.color}
          paintOrder="stroke"
          stroke={ui.paper}
          strokeWidth="4"
        >
          {`ends differ by ${Math.round(diff * 100)} %`}
        </text>
        <DragHandle
          svgRef={svgRef}
          x={x(Math.min(eLen, L_MAX))}
          y={y(0)}
          axis="x"
          label="Rise time (the length of the edge on the board)"
          valueText={`${ps(tr)}, ${inch(eLen)} of trace`}
          onDrag={(p) => setTr(Math.round(clamp(x.invert(p.x) * PS_PER_IN, TR_MIN, TR_MAX) / 10) * 10)}
          onStep={(dir, big) => setTr((t) => clamp(t + dir * (big ? 100 : 10), TR_MIN, TR_MAX))}
        />

        {/* the trace: driver, copper, receiver */}
        <path d={`M${X0 - 30},${TY - 11} L${X0 - 30},${TY + 11} L${X0 - 8},${TY} Z`} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
        <text x={X0 - 30} y={TY + 28} fontSize={fs - 1} fill={ui.ink2}>driver</text>
        <line x1={X0 - 8} x2={x(len)} y1={TY} y2={TY} stroke="#c47a45" strokeWidth="7" strokeLinecap="round" />
        <text x={(X0 + x(len)) / 2} y={TY - 10} textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>{len > 1.2 ? `trace, ${inch(len)}` : ''}</text>
        <DragHandle
          svgRef={svgRef}
          x={x(len)}
          y={TY}
          axis="x"
          label="Receiver position (trace length)"
          valueText={`${inch(len)}, delay ${ps(T)}`}
          onDrag={(p) => setLen(Math.round(clamp(x.invert(p.x), L_MIN, L_MAX) * 10) / 10)}
          onStep={(dir, big) => setLen((l) => Math.round(clamp(l + dir * (big ? 1 : 0.1), L_MIN, L_MAX) * 10) / 10)}
        >
          <circle r="16" fill={ui.accent} opacity="0.18" className="fk-drag__halo" />
          <path d="M-2,-11 L-2,11 L18,0 Z" fill="#fffaf0" stroke={ui.accent} strokeWidth="2.2" />
          <text x="0" y="30" textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.accent}>receiver</text>
        </DragHandle>

        {/* zones of the rule of thumb */}
        {zones.map((z) => z.b > z.a && (
          <rect key={z.label} x={x(z.a)} y={ZY} width={x(z.b) - x(z.a)} height="9" fill={z.c} opacity="0.55" />
        ))}
        {[0, 2, 4, 6, 8, 10, 12].map((d) => (
          <g key={d}>
            <line x1={x(d)} x2={x(d)} y1={ZY + 9} y2={ZY + 14} stroke={ui.ink2} />
            <text x={x(d)} y={ZY + 27} textAnchor="middle" fontSize={fs - 1.5} fill={ui.ink2}>{d === 12 ? '12 in' : d}</text>
          </g>
        ))}
        <text x={X0} y={ZY + (narrow ? 46 : 44)} fontSize={fs - 1} fill={ui.ink2}>
          <tspan fill={ui.ok} fontWeight="800">wire</tspan> under 1/6 of the rise time ·{' '}
          <tspan fill={ui.bad} fontWeight="800">line</tspan> over 1/2
        </text>
      </svg>
    </FigureFrame>
  );
}
