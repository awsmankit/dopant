import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { DELAYS, clockPeriod, fetchDecodeShare, ghz, pathSegments, pathTotal } from './datapathModel.js';

// Aha: one clock for every instruction, so the period is the slowest path (lw). Shrinking the
// memory moves the clock twice as much as its own share suggests (lw reads memory twice); shrinking
// the ALU barely moves it; and an R-type instruction always sits idle for the data-memory time.

const COLORS = { tpcq: '#8a7a68', imem: ui.accent, dec: '#b38600', rf: '#2a6b43', mux1: '#c9b393', alu: ui.blue, dmem: ui.accent, mux2: '#c9b393', setup: '#8e1f6b' };
const DRAG = {
  imem: { delay: 'mem', min: 40, max: 280, label: 'memory read time (both memories)' },
  rf: { delay: 'rfRead', min: 20, max: 200, label: 'register file read time' },
  alu: { delay: 'alu', min: 20, max: 220, label: 'ALU time' },
};
const snap4 = (v) => Math.round(v / 4) * 4;

function BarHandle({ h }) {
  return (
    <>
      <rect x={-6} y={-h / 2 - 4} width={12} height={h + 8} rx={5} fill={ui.accent} opacity="0.25" className="fk-drag__halo" />
      <rect x={-3} y={-h / 2} width={6} height={h} rx={3} fill="#fff" stroke={ui.accent} strokeWidth="2" />
    </>
  );
}

export default function CriticalPath() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [t, setT] = useState(DELAYS);
  const lw = pathSegments('lw', t);
  const r = pathSegments('R', t);
  const period = clockPeriod(t);
  const idle = period - pathTotal('R', t);

  const W = narrow ? 360 : 720;
  const L = narrow ? 58 : 84;
  const x = linear([0, 1200], [L, W - 16]);
  const barH = narrow ? 30 : 34;
  const yLw = 64;
  const yR = 150;
  const H = narrow ? 336 : 280;
  const fs = narrow ? 10 : 10.5;

  const set = (key, v) => {
    const g = DRAG[key];
    setT((p) => ({ ...p, [g.delay]: Math.max(g.min, Math.min(g.max, snap4(v))) }));
  };

  const bar = (segs, y, kind) =>
    segs.map((s) => {
      const w = x(s.end) - x(s.start);
      return (
        <g key={`${kind}${s.key}`}>
          <rect x={x(s.start)} y={y} width={w} height={barH} fill={COLORS[s.key]} stroke="#fbeed6" strokeWidth="1" />
          {w > (narrow ? 22 : 26) && (
            <text x={x(s.start) + w / 2} y={y + barH / 2 + (w > 62 && !narrow ? -2 : 4)} textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff" className="fk-num">{s.ps}</text>
          )}
          {w > 62 && !narrow && (
            <text x={x(s.start) + w / 2} y={y + barH / 2 + 11} textAnchor="middle" fontSize="9" fill="#fff">{s.short}</text>
          )}
        </g>
      );
    });

  const ticks = [];
  for (let v = 0; v <= 1200; v += narrow ? 400 : 200) ticks.push(v);

  return (
    <FigureFrame
      title="The slowest instruction sets the clock"
      kind="interactive"
      hint="Drag the white handles: the end of the instruction memory (both memories change), the register read, or the ALU. Watch the clock period line."
      caption="Every instruction gets the same clock period, so it must fit lw, the longest path. An R-type instruction is finished early and waits. Making the memory faster helps twice, because lw reads memory twice; making the ALU faster helps much less."
      illustrative="element delays are the illustrative values from Harris and Harris's RISC-V textbook slides for a made-up technology: clock-to-Q 40, memory read 200, decoder 70, register file read 100, mux 25, ALU 120 and register file setup 60 ps."
      description={`lw path: ${lw.map((s) => `${s.label} ${s.ps} ps`).join(', ')}; total ${pathTotal('lw', t)} ps. R-type path: ${pathTotal('R', t)} ps. Clock period ${period} ps, ${ghz(period).toFixed(2)} GHz. An R-type instruction is idle for ${idle} ps of each cycle.`}
      controls={
        <>
          <Readout label="Clock period (lw path)" value={`${period} ps = ${ghz(period).toFixed(2)} GHz`} />
          <Readout label="R-type idle per cycle" value={`${idle} ps`} tone={idle > 0 ? 'bad' : undefined} />
          <Readout label="Fetch + decode share" value={`${Math.round(fetchDecodeShare(t))} %`} />
          <Button onClick={() => setT(DELAYS)}>Reset to the textbook delays</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Delay bars for the lw and R-type paths against the clock period">
          {ticks.map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={30} y2={narrow ? 214 : H - 50} stroke={ui.grid} />
              <text x={x(v)} y={24} textAnchor="middle" fontSize="10" fill={ui.ink2} className="fk-num">{v}</text>
            </g>
          ))}
          <text x={L - 8} y={yLw + barH / 2 + 4} textAnchor="end" fontSize="12.5" fontWeight="800" fill={ui.ink}>lw</text>
          <text x={L - 8} y={yR + barH / 2 + 4} textAnchor="end" fontSize="12.5" fontWeight="800" fill={ui.ink}>R-type</text>
          {bar(lw, yLw, 'lw')}
          {bar(r, yR, 'r')}
          {/* idle gap */}
          <rect x={x(pathTotal('R', t))} y={yR} width={Math.max(0, x(period) - x(pathTotal('R', t)))} height={barH} fill="url(#cp-hatch)" stroke={ui.bad} strokeDasharray="4 3" />
          <defs>
            <pattern id="cp-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="#fbe7e2" />
              <line x1="0" y1="0" x2="0" y2="8" stroke={ui.bad} strokeWidth="2" opacity="0.4" />
            </pattern>
          </defs>
          {idle > 0 && (
            <text x={(x(pathTotal('R', t)) + x(period)) / 2} y={yR + barH + 16} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.bad}>{idle} ps idle</text>
          )}
          {/* clock period */}
          <line x1={x(period)} x2={x(period)} y1={36} y2={yR + barH + 24} stroke={ui.ink} strokeWidth="2.2" />
          <text x={narrow ? x(period) - 6 : x(period) + 6} y={46} textAnchor={narrow ? 'end' : 'start'} fontSize="11.5" fontWeight="800" fill={ui.ink} className="fk-num">clock period {period} ps</text>
          <text x={L - 8} y={24} textAnchor="end" fontSize="10" fill={ui.ink2}>ps</text>
          <text x={x(pathTotal('lw', t)) - 6} y={yLw + barH + 14} textAnchor="end" fontSize="10.5" fontWeight="700" fill={ui.ink} className="fk-num">{pathTotal('lw', t)} ps</text>
          <text x={x(pathTotal('R', t)) - 4} y={yR - 6} textAnchor="end" fontSize="10.5" fontWeight="700" fill={ui.ink} className="fk-num">{pathTotal('R', t)} ps</text>

          {/* handles on the lw bar */}
          {lw
            .filter((s) => DRAG[s.key])
            .map((s) => (
              <DragHandle
                key={s.key}
                svgRef={svgRef}
                x={x(s.end)}
                y={yLw + barH / 2}
                axis="x"
                hitRadius={12}
                label={DRAG[s.key].label}
                valueText={`${s.ps} ps; clock period ${period} ps`}
                onDrag={({ x: px }) => set(s.key, x.invert(px) - s.start)}
                onStep={(dir, big) => set(s.key, s.ps + dir * (big ? 20 : 4))}
              >
                <BarHandle h={barH} />
              </DragHandle>
            ))}

          {/* legend */}
          {lw.filter((s, i, a) => a.findIndex((q) => COLORS[q.key] === COLORS[s.key] && q.short === s.short) === i).map((s, i) => {
            const per = narrow ? 2 : 4;
            const lx = (narrow ? 10 : L) + (i % per) * (narrow ? 170 : 158);
            const ly = (narrow ? 236 : H - 34) + Math.floor(i / per) * 18;
            return (
              <g key={`lg${s.key}`}>
                <rect x={lx} y={ly - 9} width="10" height="10" fill={COLORS[s.key]} />
                <text x={lx + 14} y={ly} fontSize={narrow ? 10.5 : 9.5} fill={ui.ink} className="fk-num">{s.label} {s.key === 'imem' ? '(×2 in lw)' : ''}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
