import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { LEAK, dropAfter, holdTimeUs, refreshTrace } from './memoryModel.js';

// How far a stored 1 has dropped against time, for the lecture-notes example (Cs = 50 fF, 1 V of
// tolerable drop). Leakage is a constant current, so the drop is a straight ramp; each refresh rewrites
// the cell to full. Drag the refresh marker along the time axis and the leakage dot on the first ramp.

const W = 520;
const H = 300;
const M = { l: 62, r: 22, t: 30, b: 50 };
const T_MAX = 200;
const xs = linear([0, T_MAX], [M.l, W - M.r]);
const ys = linear([0, 1.4], [M.t + 10, H - M.b]);
const LEAK_T = 10; // µs: where the leakage handle sits on the first ramp
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export default function DramLeak() {
  const svgRef = useRef(null);
  const [interval, setInterval_] = useState(40);
  const [iNa, setINa] = useState(LEAK.iNa);
  const r = refreshTrace({ intervalUs: interval, iNa, tMax: T_MAX });
  const hold = holdTimeUs(LEAK.cFf, LEAK.dropV, iNa);
  const path = r.pts.map(([t, d]) => `${xs(t)},${ys(d)}`).join(' ');
  const refreshes = [];
  for (let t = interval; t <= T_MAX; t += interval) refreshes.push(t);
  const fmt = (v) => `${Number(v.toFixed(1))}`;

  return (
    <FigureFrame
      title="A DRAM cell leaks until it is refreshed"
      kind="interactive"
      hint="Drag the orange marker on the time axis to refresh less often. Drag the blue dot on the slope to change the leakage."
      caption="Leakage drains the cell at a steady rate. Each refresh reads the 1 and writes it back at full strength, so the bit survives only if the refresh comes before the drop reaches the line. If it comes too late, the cell already reads as 0 and the refresh writes back a 0."
      illustrative="the lecture-notes example: Cs = 50 fF, a constant leakage current, and 1 V of tolerable drop. Real DRAM cells hold their charge far longer; DDR4 refreshes every row within 64 ms."
      description={`Leakage ${fmt(iNa)} nA on a 50 fF cell: the 1 drops by ${fmt(dropAfter(1, iNa, LEAK.cFf) * 1000)} mV per microsecond and is lost after a hold time of 50 fF × 1 V / ${fmt(iNa)} nA = ${fmt(hold)} µs. Refresh every ${interval} µs: ${r.survived ? 'the bit survives' : `the bit is lost at ${fmt(r.lostAt)} µs, before the first refresh`}.`}
      controls={
        <>
          <Readout label="Leakage" value={`${fmt(iNa)} nA`} />
          <Readout label="Hold time (C × ΔV / I)" value={`${fmt(hold)} µs`} />
          <Readout label="Refresh every" value={`${interval} µs`} />
          <Readout label="Stored 1" value={r.survived ? 'kept' : 'lost'} tone={r.survived ? 'good' : 'bad'} />
          <Button onClick={() => { setInterval_(40); setINa(LEAK.iNa); }}>Reset</Button>
        </>
      }
    >
      <div style={{ maxWidth: 660, margin: '0 auto' }}>
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Voltage lost by a DRAM cell against time, with refreshes">
        {/* axes and grid */}
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <Label x={M.l - 8} y={ys(v) + 4} anchor="end" size={12} color={ui.ink2}>{v === 0 ? 'full' : `−${v} V`}</Label>
          </g>
        ))}
        {[0, 50, 100, 150, 200].map((t) => (
          <Label key={t} x={xs(t)} y={H - M.b + 18} anchor="middle" size={12} color={ui.ink2}>{t}</Label>
        ))}
        <line x1={M.l} x2={W - M.r} y1={H - M.b} y2={H - M.b} stroke={ui.ink} strokeWidth="1.5" />
        <line x1={M.l} x2={M.l} y1={M.t} y2={H - M.b} stroke={ui.ink} strokeWidth="1.5" />
        <Label x={(M.l + W - M.r) / 2} y={H - 8} anchor="middle" size={12.5} color={ui.ink}>time (µs)</Label>
        <Label x={M.l - 4} y={M.t - 12} size={12.5} color={ui.ink}>voltage of the stored 1</Label>

        {/* the line where a 1 is lost */}
        <line x1={M.l} x2={W - M.r} y1={ys(LEAK.dropV)} y2={ys(LEAK.dropV)} stroke={ui.bad} strokeWidth="2" strokeDasharray="6 4" />
        <Label x={W - M.r - 4} y={ys(LEAK.dropV) + 17} anchor="end" size={12} color={ui.bad} weight={700}>below here it reads as 0</Label>

        {/* refresh marks */}
        {r.survived && refreshes.map((t) => (
          <line key={t} x1={xs(t)} x2={xs(t)} y1={ys(0)} y2={H - M.b} stroke={ui.accent} strokeWidth="1" strokeDasharray="2 4" opacity="0.7" />
        ))}

        {/* the trace */}
        <polyline points={path} fill="none" stroke={signal.high} strokeWidth="3" strokeLinejoin="round" />
        {!r.survived && (
          <g>
            <line x1={xs(r.lostAt)} y1={ys(LEAK.dropV)} x2={xs(Math.min(T_MAX, hold * 1.4))} y2={ys(dropAfter(Math.min(T_MAX, hold * 1.4), iNa, LEAK.cFf))} stroke={signal.highZ} strokeWidth="2.5" strokeDasharray="5 4" />
            <path d={`M${xs(r.lostAt) - 7},${ys(1) - 7} l14,14 M${xs(r.lostAt) + 7},${ys(1) - 7} l-14,14`} stroke={ui.bad} strokeWidth="3" />
            <Label x={xs(r.lostAt) + 10} y={ys(1) - 12} size={12.5} color={ui.bad} weight={800}>lost at {fmt(r.lostAt)} µs</Label>
            <line x1={xs(interval)} x2={xs(interval)} y1={ys(0)} y2={H - M.b} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="3 3" />
            <Label x={xs(interval) + 6} y={ys(0.25)} size={12} color={ui.ink2}>refresh too late:</Label>
            <Label x={xs(interval) + 6} y={ys(0.25) + 15} size={12} color={ui.ink2}>writes back a 0</Label>
          </g>
        )}
        {r.survived && <Label x={W - M.r} y={M.t - 12} anchor="end" size={12} color={ui.ok} weight={700}>each refresh: back to full</Label>}

        {/* leakage handle on the first ramp */}
        <DragHandle
          svgRef={svgRef}
          x={xs(LEAK_T)}
          y={ys(dropAfter(LEAK_T, iNa, LEAK.cFf))}
          axis="y"
          label="Leakage current"
          valueText={`${fmt(iNa)} nA`}
          onDrag={({ y }) => setINa(clamp(Math.round(((ys.invert(y) * LEAK.cFf) / LEAK_T) * 10) / 10, 0.5, 4))}
          onStep={(dir, big) => setINa((v) => clamp(Math.round((v + dir * (big ? 0.5 : 0.1)) * 10) / 10, 0.5, 4))}
        >
          <circle r="11" fill={ui.blue} opacity="0.22" />
          <circle r="7" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
        <Label x={xs(LEAK_T) + 14} y={ys(dropAfter(LEAK_T, iNa, LEAK.cFf)) + 4} size={11.5} color={ui.blue} weight={700}>leakage</Label>

        {/* refresh interval handle on the time axis */}
        <DragHandle
          svgRef={svgRef}
          x={xs(interval)}
          y={H - M.b}
          axis="x"
          label="Refresh interval"
          valueText={`${interval} microseconds`}
          onDrag={({ x }) => setInterval_(clamp(Math.round(xs.invert(x) / 5) * 5, 15, 150))}
          onStep={(dir, big) => setInterval_((v) => clamp(v + dir * (big ? 20 : 5), 15, 150))}
        />
        <Label x={xs(interval)} y={H - M.b - 14} anchor="middle" size={11.5} color={ui.accent} weight={800}>refresh</Label>
      </SchematicSvg>
      </div>
    </FigureFrame>
  );
}
