import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Toggle } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Gate } from './circuitKit.jsx';
import { useWidth } from './circuitHooks.js';
import { DEFAULTS, bestSplit, holdCheck, setupCheck } from './timingPathModel.js';

// A launch flip-flop, five gates and a capture flip-flop on one time axis. The learner drags the edges
// of the delay bars, the capture clock edge (period), the capture clock's arrival (skew) and the setup
// and uncertainty blocks; setup and hold slack are recomputed by the tested model while dragging.

const GATES = [
  { name: 'u1', cell: 'NAND2', type: 'NAND' },
  { name: 'u2', cell: 'NOR2', type: 'NOR' },
  { name: 'u3', cell: 'AOI21', type: 'NOR' },
  { name: 'u4', cell: 'NAND2', type: 'NAND' },
  { name: 'u5', cell: 'INV', type: 'NOT' },
];
const T_MAX = 2.4;
const snap = (v) => Math.round(v * 100) / 100;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ns = (v) => `${v.toFixed(2)} ns`;
const signed = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)} ns`;
const GATE_FILL = ['#d9c39b', '#c8ad80'];

function BarHandle({ h = 26 }) {
  return (
    <>
      <rect x={-5} y={-h / 2 - 3} width={10} height={h + 6} rx={4} fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
      <rect x={-2.5} y={-h / 2} width={5} height={h} rx={2.5} fill={ui.accent} stroke="#fff" strokeWidth="1.2" />
    </>
  );
}

function Bracket({ x1, x2, y, ok, label }) {
  const c = ok ? ui.ok : ui.bad;
  const a = Math.min(x1, x2);
  const b = Math.max(x1, x2);
  return (
    <g>
      <path d={`M${a},${y - 5} V${y} H${b} V${y - 5}`} fill="none" stroke={c} strokeWidth="2" />
      <text x={(a + b) / 2} y={y + 14} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={c}>
        {label}
      </text>
    </g>
  );
}

export default function TimingPathExplorer() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [p, setP] = useState(DEFAULTS);
  const [pipe, setPipe] = useState(false);
  const set = (patch) => setP((q) => ({ ...q, ...patch }));

  const W = narrow ? 470 : 780;
  const LW = narrow ? 84 : 118;
  const x = linear([0, T_MAX], [LW, W - 16]);
  const tAt = (px) => x.invert(px);
  const fs = narrow ? 10.5 : 11.5;

  const setup = setupCheck(p);
  const hold = holdCheck(p);
  const split = bestSplit(p);
  const capEdge = p.period + p.skew;

  // setup rows: one path, or two pipeline stages
  const rows = pipe
    ? [
        { label: 'stage 1', gates: [0, split.k], skew: 0, check: split.stages[0] },
        { label: 'stage 2', gates: [split.k, 5], skew: p.skew, check: split.stages[1] },
      ]
    : [{ label: 'data path', gates: [0, 5], skew: p.skew, check: setup }];
  const worstSlack = Math.min(...rows.map((r) => r.check.slack));
  const limit = pipe ? split.minPeriod : setup.minPeriod;

  // vertical layout
  const yAxis = 132;
  const yClk1 = 150;
  const yClk2 = 196;
  const yRow0 = 252;
  const rowGap = 62;
  const yHold = yRow0 + rows.length * rowGap + 24;
  const H = yHold + 66;
  const barH = 24;

  // clock waveform with rising edges at edge + k * period, high for half a period
  const clockPath = (edge, y) => {
    const hi = y;
    const lo = y + 20;
    const edges = [];
    for (let k = -1; k <= 2; k++) edges.push([edge + k * p.period, true], [edge + k * p.period + p.period / 2, false]);
    edges.sort((a, b) => a[0] - b[0]);
    let high = edges.filter(([e]) => e <= 0).reduce((_, [, rise]) => rise, false);
    let d = `M${x(0)},${high ? hi : lo}`;
    for (const [e, rise] of edges) {
      if (e <= 0 || e > T_MAX) continue;
      d += ` L${x(e)},${high ? hi : lo} L${x(e)},${rise ? hi : lo}`;
      high = rise;
    }
    return `${d} L${x(T_MAX)},${high ? hi : lo}`;
  };

  const ticks = [];
  for (let t = 0; t <= T_MAX + 1e-9; t += narrow ? 0.4 : 0.2) ticks.push(Number(t.toFixed(1)));

  // schematic geometry
  const sx0 = narrow ? 14 : 30;
  const sx1 = W - (narrow ? 14 : 30);
  const ffW = narrow ? 40 : 50;
  const gx = (i) => sx0 + ffW + 30 + ((sx1 - sx0 - 2 * ffW - 60) * (i + 0.5)) / 5 - 15;

  return (
    <FigureFrame
      title="Explore a timing path: setup slack, hold slack and skew"
      kind="interactive"
      hint="Drag the orange bars: a gate's delay, the capture clock edge (period) or the capture clock's late arrival (skew). Watch both slacks."
      caption="Setup compares the slowest arrival with the next capture edge, so a longer period or a later capture clock helps it. Hold compares the fastest arrival with the same edge, so the period does not matter, and the same skew that adds setup slack takes it away from hold."
      description={`Launch flip-flop, five gates of ${p.gates.map((g) => g.toFixed(2)).join(', ')} ns and a capture flip-flop. Clock period ${ns(p.period)}, clock-to-Q ${ns(p.tcq)}, setup ${ns(p.setup)}, uncertainty ${ns(p.uncertainty)}, skew ${signed(p.skew)}. Data arrives at ${ns(setup.arrival)}, is required by ${ns(setup.required)}, setup slack ${signed(setup.slack)}; the fastest clock for this path is ${Math.round(setup.fmaxMHz)} MHz. Hold check on a short path (${ns(p.tcqMin)} clock-to-Q, ${ns(p.logicMin)} logic, ${ns(p.hold)} hold): slack ${signed(hold.slack)}.${pipe ? ` With a pipeline register after gate ${split.k} the period limit becomes ${ns(split.minPeriod)} (${Math.round(split.fmaxMHz)} MHz).` : ''}`}
      controls={
        <>
          <Readout label="Setup slack" value={`${signed(worstSlack)} ${worstSlack >= 0 ? 'MET' : 'VIOLATED'}`} tone={worstSlack >= 0 ? 'good' : 'bad'} />
          <Readout label="Hold slack" value={`${signed(hold.slack)} ${hold.slack >= 0 ? 'MET' : 'VIOLATED'}`} tone={hold.slack >= 0 ? 'good' : 'bad'} />
          <Readout label="Fastest clock" value={`${ns(limit)} → ${Math.round(1000 / limit)} MHz`} />
          <Toggle label={`Add a pipeline register (after gate ${split.k})`} checked={pipe} onChange={setPipe} />
          <Button onClick={() => { setP(DEFAULTS); setPipe(false); }}>Reset to the chapter's path</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Timing path from a launch flip-flop through five gates to a capture flip-flop, on a time axis">
          {/* ---- schematic ---- */}
          <line x1={sx0 + ffW} x2={sx1 - ffW} y1={62} y2={62} stroke={ui.ink} strokeWidth="2" />
          <rect x={sx0} y={34} width={ffW} height={56} rx="6" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.8" />
          <text x={sx0 + ffW / 2} y={58} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>FF1</text>
          <text x={sx0 + ffW / 2} y={74} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>launch</text>
          <rect x={sx1 - ffW} y={34} width={ffW} height={56} rx="6" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.8" />
          <text x={sx1 - ffW / 2} y={58} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>FF2</text>
          <text x={sx1 - ffW / 2} y={74} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>capture</text>
          {GATES.map((g, i) => (
            <g key={g.name}>
              <rect x={gx(i) - 4} y={44} width={44} height={36} fill="#fffaf0" />
              <Gate type={g.type} x={gx(i)} y={50} w={g.type === 'NOT' ? 26 : 30} h={24} />
              <text x={gx(i) + 15} y={26} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>{narrow ? g.name : `${g.name} ${g.cell}`}</text>
              <text x={gx(i) + 15} y={100} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.ink} className="fk-num">{p.gates[i].toFixed(2)}</text>
            </g>
          ))}
          {pipe && (
            <g>
              <rect x={(gx(split.k - 1) + gx(split.k)) / 2 + 2} y={40} width={26} height={44} rx="4" fill={ui.accent} opacity="0.9" />
              <text x={(gx(split.k - 1) + gx(split.k)) / 2 + 15} y={66} textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">FF</text>
            </g>
          )}
          <text x={sx0} y={112} fontSize="10" fill={ui.ink2}>delays in ns</text>

          {/* ---- time axis ---- */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={yAxis + 4} y2={H - 16} stroke={ui.grid} />
              <text x={x(t)} y={yAxis} textAnchor="middle" fontSize="10" fill={ui.ink2} className="fk-num">{t.toFixed(1)}</text>
            </g>
          ))}
          <text x={W - 16} y={yAxis - 14} textAnchor="end" fontSize="10" fill={ui.ink2}>time after the launch edge (ns)</text>

          {/* clocks */}
          <text x={LW - 8} y={yClk1 + 14} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>{narrow ? 'clk FF1' : 'launch clock'}</text>
          <path d={clockPath(0, yClk1)} fill="none" stroke={ui.ink} strokeWidth="2" />
          <text x={x(p.period) + 9} y={yClk1 - 5} fontSize="10.5" fontWeight="700" fill={ui.accent}>period T = {ns(p.period)}</text>
          <text x={LW - 8} y={yClk2 + 14} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>{narrow ? 'clk FF2' : 'capture clock'}</text>
          <path d={clockPath(p.skew, yClk2)} fill="none" stroke={ui.ink} strokeWidth="2" />
          <text x={Math.min(x(capEdge) + 9, W - 110)} y={yClk2 - 5} fontSize="10.5" fontWeight="700" fill={ui.accent}>skew {signed(p.skew)}</text>
          <line x1={x(capEdge)} x2={x(capEdge)} y1={yClk2} y2={yHold - 30} stroke={ui.ink2} strokeDasharray="3 3" />
          {pipe && p.skew !== 0 && <line x1={x(p.period)} x2={x(p.period)} y1={yClk1 + 20} y2={yRow0 + barH + 4} stroke={ui.ink2} strokeDasharray="3 3" />}
          <line x1={x(p.skew)} x2={x(p.skew)} y1={yClk2} y2={H - 22} stroke={ui.ink2} strokeDasharray="3 3" />

          {/* setup rows */}
          {rows.map((row, ri) => {
            const y = yRow0 + ri * rowGap;
            const segs = [{ key: 'tcq', label: 'tcq', d: p.tcq, fill: ui.blue, ink: '#fff' }];
            for (let i = row.gates[0]; i < row.gates[1]; i++) segs.push({ key: i, label: GATES[i].name, d: p.gates[i], fill: GATE_FILL[i % 2], ink: ui.ink });
            let t0 = 0;
            const placed = segs.map((s) => {
              const o = { ...s, t0, t1: t0 + s.d };
              t0 += s.d;
              return o;
            });
            const edge = p.period + row.skew;
            const req = row.check.required;
            const ok = row.check.slack >= 0;
            return (
              <g key={row.label}>
                <text x={LW - 8} y={y + barH / 2 + 4} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>{row.label}</text>
                {placed.map((s) => (
                  <g key={s.key}>
                    <rect x={x(s.t0)} y={y} width={Math.max(0, x(s.t1) - x(s.t0))} height={barH} fill={s.fill} stroke="#fffaf0" strokeWidth="1" />
                    {x(s.t1) - x(s.t0) > 26 && (
                      <text x={(x(s.t0) + x(s.t1)) / 2} y={y + barH / 2 + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill={s.ink}>{s.label}</text>
                    )}
                  </g>
                ))}
                {/* uncertainty then setup, ending at the capture edge */}
                <rect x={x(edge - p.setup - p.uncertainty)} y={y} width={x(edge - p.setup) - x(edge - p.setup - p.uncertainty)} height={barH} fill={ui.ink2} opacity="0.25" />
                <rect x={x(edge - p.setup)} y={y} width={x(edge) - x(edge - p.setup)} height={barH} fill={ui.accent} opacity="0.3" />
                {!narrow && (
                  <>
                    <text x={x(edge - p.setup / 2)} y={y - 5} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>setup</text>
                    <text x={x(edge - p.setup - p.uncertainty / 2)} y={y - 5} textAnchor="end" fontSize="9.5" fill={ui.ink2}>uncert.</text>
                  </>
                )}
                <line x1={x(req)} x2={x(req)} y1={y - 2} y2={y + barH + 4} stroke={ui.ink} strokeWidth="1.5" />
                <Bracket x1={x(row.check.arrival)} x2={x(req)} y={y + barH + 12} ok={ok} label={`slack ${signed(row.check.slack)}`} />
                {!narrow && (
                  <text x={x(edge) + 6} y={y + barH / 2 + 4} fontSize="10" fill={ui.ink2}>
                    arrives {row.check.arrival.toFixed(2)}, required {req.toFixed(2)}
                  </text>
                )}
                {placed.slice(row.gates[0] === 0 ? 0 : 1).map((s) => (
                  <DragHandle
                    key={`h${s.key}`}
                    svgRef={svgRef}
                    x={x(s.t1)}
                    y={y + barH / 2}
                    axis="x"
                    hitRadius={14}
                    label={s.key === 'tcq' ? 'Clock-to-Q delay' : `Delay of gate ${GATES[s.key].name}`}
                    valueText={ns(s.d)}
                    onDrag={(pt) => {
                      const d = clamp(snap(tAt(pt.x) - s.t0), s.key === 'tcq' ? 0.1 : 0.02, 0.7);
                      if (s.key === 'tcq') set({ tcq: d });
                      else set({ gates: p.gates.map((g, k) => (k === s.key ? d : g)) });
                    }}
                    onStep={(dir, big) => {
                      const d = clamp(snap(s.d + dir * (big ? 0.05 : 0.01)), s.key === 'tcq' ? 0.1 : 0.02, 0.7);
                      if (s.key === 'tcq') set({ tcq: d });
                      else set({ gates: p.gates.map((g, k) => (k === s.key ? d : g)) });
                    }}
                  >
                    <BarHandle h={barH} />
                  </DragHandle>
                ))}
                {ri === rows.length - 1 && (
                  <>
                    <DragHandle
                      svgRef={svgRef}
                      x={x(edge - p.setup)}
                      y={y + barH / 2}
                      axis="x"
                      hitRadius={12}
                      label="Setup time"
                      valueText={ns(p.setup)}
                      onDrag={(pt) => set({ setup: clamp(snap(edge - tAt(pt.x)), 0.02, 0.4) })}
                      onStep={(dir) => set({ setup: clamp(snap(p.setup - dir * 0.01), 0.02, 0.4) })}
                    >
                      <BarHandle h={barH - 8} />
                    </DragHandle>
                    <DragHandle
                      svgRef={svgRef}
                      x={x(edge - p.setup - p.uncertainty)}
                      y={y + barH / 2}
                      axis="x"
                      hitRadius={12}
                      label="Clock uncertainty margin"
                      valueText={ns(p.uncertainty)}
                      onDrag={(pt) => set({ uncertainty: clamp(snap(edge - p.setup - tAt(pt.x)), 0, 0.3) })}
                      onStep={(dir) => set({ uncertainty: clamp(snap(p.uncertainty - dir * 0.01), 0, 0.3) })}
                    >
                      <BarHandle h={barH - 8} />
                    </DragHandle>
                  </>
                )}
              </g>
            );
          })}

          {/* hold row: short path at the same edge */}
          <text x={LW - 8} y={yHold + barH / 2 - 2} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>short path</text>
          <text x={LW - 8} y={yHold + barH / 2 + 11} textAnchor="end" fontSize="10" fill={ui.ink2}>(hold check)</text>
          <rect x={x(0)} y={yHold} width={x(p.tcqMin) - x(0)} height={barH} fill={ui.blue} opacity="0.85" />
          <text x={(x(0) + x(p.tcqMin)) / 2} y={yHold + barH / 2 + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">tcq,min</text>
          <rect x={x(p.tcqMin)} y={yHold} width={x(p.tcqMin + p.logicMin) - x(p.tcqMin)} height={barH} fill={GATE_FILL[0]} />
          <rect x={x(p.skew)} y={yHold - 4} width={Math.max(2, x(p.skew + p.hold) - x(p.skew))} height={barH + 8} fill={ui.accent} opacity="0.35" />
          {!narrow && <text x={x(p.skew + p.hold) + 4} y={yHold - 6} fontSize="9.5" fill={ui.ink2}>hold window</text>}
          <Bracket x1={x(hold.arrival)} x2={x(hold.required)} y={yHold + barH + 12} ok={hold.slack >= 0} label={`hold slack ${signed(hold.slack)}`} />
          <DragHandle
            svgRef={svgRef}
            x={x(p.tcqMin + p.logicMin)}
            y={yHold + barH / 2}
            axis="x"
            hitRadius={14}
            label="Delay of the short path's logic (add a hold buffer)"
            valueText={ns(p.logicMin)}
            onDrag={(pt) => set({ logicMin: clamp(snap(tAt(pt.x) - p.tcqMin), 0, 0.6) })}
            onStep={(dir) => set({ logicMin: clamp(snap(p.logicMin + dir * 0.01), 0, 0.6) })}
          >
            <BarHandle h={barH} />
          </DragHandle>

          {/* clock handles last so they sit on top */}
          <DragHandle
            svgRef={svgRef}
            x={x(p.period)}
            y={yClk1 + 10}
            axis="x"
            label="Clock period"
            valueText={ns(p.period)}
            onDrag={(pt) => set({ period: clamp(snap(tAt(pt.x)), 0.6, 1.9) })}
            onStep={(dir, big) => set({ period: clamp(snap(p.period + dir * (big ? 0.1 : 0.01)), 0.6, 1.9) })}
          >
            <BarHandle h={24} />
          </DragHandle>
          <DragHandle
            svgRef={svgRef}
            x={x(capEdge)}
            y={yClk2 + 10}
            axis="x"
            label="Capture clock skew"
            valueText={signed(p.skew)}
            onDrag={(pt) => set({ skew: clamp(snap(tAt(pt.x) - p.period), -0.3, 0.5) })}
            onStep={(dir) => set({ skew: clamp(snap(p.skew + dir * 0.01), -0.3, 0.5) })}
          >
            <BarHandle h={24} />
          </DragHandle>
        </svg>
      </div>
    </FigureFrame>
  );
}
