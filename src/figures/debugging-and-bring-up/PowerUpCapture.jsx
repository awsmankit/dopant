import { useId, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { POWER_UP, railValidAt, defaultReset, powerUpTraces, resetVerdict } from './debugModel.js';

// A four-channel capture of a board powering up: 5 V input, 3.3 V regulator output, reset and the
// crystal. The learner drags the reset release edge; it is only safe once the rail is valid and the
// clock is running. A second board shows the rail collapsing when the supply hits its current limit.

const LANES = [
  { key: 'vin', short: '5 V in', name: 'Ch1  5 V in', vmax: 5.5, color: ui.ink },
  { key: 'rail', short: '3.3 V', name: 'Ch2  3.3 V rail', vmax: 3.8, color: ui.accent },
  { key: 'reset', short: 'reset', name: 'Ch3  reset', vmax: 3.8, color: ui.blue },
  { key: 'clock', short: 'crystal', name: 'Ch4  crystal', vmax: 1, color: ui.ok },
];
const ms = (t) => `${(t * 1000).toFixed(1)} ms`;
const clampT = (t) => Math.min(POWER_UP.window - 2e-3, Math.max(0.5e-3, t));

export default function PowerUpCapture() {
  const svgRef = useRef(null);
  const pat = useId().replace(/:/g, '');
  const narrow = useContainerWidth(svgRef) < 560;
  const [resetAt, setResetAt] = useState(defaultReset);
  const [board, setBoard] = useState('good');
  const fault = board === 'bad';
  const tr = powerUpTraces(resetAt, fault);
  const v = resetVerdict(resetAt);

  const W = narrow ? 400 : 780;
  const x0 = narrow ? 64 : 120;
  const x1 = W - 16;
  const laneH = narrow ? 66 : 60;
  const top = 34;
  const H = top + LANES.length * laneH + 40;
  const fs = narrow ? 15 : 12;
  const tx = linear([0, POWER_UP.window], [x0, x1]);
  const laneY = (i) => top + i * laneH;
  const vy = (i, val) => laneY(i) + laneH - 10 - ((laneH - 20) * val) / LANES[i].vmax;
  const path = (i, pts) => pts.map((p, j) => `${j ? 'L' : 'M'}${tx(p[0]).toFixed(1)},${vy(i, p[1]).toFixed(1)}`).join(' ');
  const mid = laneY(3) + laneH / 2;
  const half = (laneH - 22) / 2;
  const band = `${tr.clockAmp.map((p, j) => `${j ? 'L' : 'M'}${tx(p[0]).toFixed(1)},${(mid - half * p[1]).toFixed(1)}`).join(' ')} ${tr.clockAmp
    .slice()
    .reverse()
    .map((p) => `L${tx(p[0]).toFixed(1)},${(mid + half * p[1]).toFixed(1)}`)
    .join(' ')} Z`;

  const tone = fault ? 'bad' : v.ok ? 'good' : 'bad';
  const message = fault
    ? 'The 3.3 V rail reaches 1.2 V and collapses while the 5 V input sags: the bench supply has hit its current limit. Something loads the 3.3 V rail far too hard, so nothing after it can start. Power off and look for the short.'
    : v.why === 'rail'
      ? 'Reset is released before the 3.3 V rail is valid: the chip would start running on a supply that is still rising.'
      : v.why === 'clock'
        ? 'Reset is released while the crystal is still starting: the chip would start before its clock is steady.'
        : `Healthy: reset waits until the rail is valid and the clock is running, then rises ${ms(resetAt - railValidAt)} after the rail.`;

  return (
    <FigureFrame
      title="Read a power-up on four channels"
      kind="interactive"
      hint="Drag the rising edge of the reset trace earlier, past the clock and the rail."
      caption="Read a power-up in order: the input, then each rail rising cleanly, then the clock, and only then reset going high. A rail that rises and collapses is a short or an overload."
      illustrative="The chapter's example timing: a 1 ms input ramp, the 3.3 V rail 2 ms later, the crystal starting 4 ms after the rail and taking about 2 ms to grow, reset 20 ms after the rail. The crystal's oscillation is drawn as its envelope."
      description={
        fault
          ? 'Faulty board: the 5 V input rises in 1 ms then sags; the 3.3 V rail rises to 1.2 V at about 2.6 ms and collapses to zero; reset and the crystal never start.'
          : `Healthy board over 50 ms: 5 V input rises in 1 ms; the 3.3 V rail rises from 2 ms and is valid at 3 ms; the crystal starts at 7 ms and is full by 9 ms; reset rises at ${ms(resetAt)}. ${message}`
      }
      controls={
        <>
          <Segmented label="Board" value={board} options={[{ value: 'good', label: 'Healthy' }, { value: 'bad', label: 'Shorted 3.3 V rail' }]} onChange={setBoard} />
          {!fault && <Readout label="Reset rises at" value={ms(resetAt)} tone={tone} />}
          {!fault && <Readout label="After the rail is valid" value={ms(resetAt - railValidAt)} />}
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Four-channel power-up capture">
        <defs>
          <pattern id={pat} width="3" height="10" patternUnits="userSpaceOnUse">
            <rect width="3" height="10" fill={ui.ok} opacity="0.18" />
            <line x1="1" x2="1" y1="0" y2="10" stroke={ui.ok} strokeWidth="1" />
          </pattern>
        </defs>
        <rect x={x0} y={top - 6} width={x1 - x0} height={LANES.length * laneH + 6} rx="4" fill="#fffaf0" stroke={ui.ink} />
        {[0, 10, 20, 30, 40, 50].map((t) => (
          <g key={t}>
            <line x1={tx(t / 1000)} x2={tx(t / 1000)} y1={top - 6} y2={top + LANES.length * laneH} stroke={ui.grid} strokeDasharray="2 3" />
            <text x={tx(t / 1000)} y={top + LANES.length * laneH + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{`${t}`}</text>
          </g>
        ))}
        <text x={x1} y={top + LANES.length * laneH + 32} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>time, ms</text>
        {LANES.map((l, i) => (
          <g key={l.key}>
            {i > 0 && <line x1={x0} x2={x1} y1={laneY(i)} y2={laneY(i)} stroke="#e3c99c" />}
            <text x={x0 - 8} y={laneY(i) + laneH / 2 + 4} textAnchor="end" fontSize={fs} fontWeight="700" fill={l.color}>
              {narrow ? l.short : l.name}
            </text>
          </g>
        ))}
        {!fault && (
          <>
            <line x1={tx(railValidAt)} x2={tx(railValidAt)} y1={top - 6} y2={top + LANES.length * laneH} stroke={ui.accent} strokeDasharray="5 4" />
            <line x1={tx(POWER_UP.clockFull)} x2={tx(POWER_UP.clockFull)} y1={top - 6} y2={top + LANES.length * laneH} stroke={ui.ok} strokeDasharray="5 4" />
            <text x={tx(railValidAt) - 2} y={top - 12} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={ui.accent}>rail valid</text>
            <text x={tx(POWER_UP.clockFull) + 2} y={top - 12} fontSize={fs - 1} fontWeight="700" fill={ui.ok}>clock running</text>
          </>
        )}
        <path d={path(0, tr.vin)} fill="none" stroke={LANES[0].color} strokeWidth="2.2" />
        <path d={path(1, tr.rail)} fill="none" stroke={LANES[1].color} strokeWidth="2.4" />
        <path d={path(2, tr.reset)} fill="none" stroke={LANES[2].color} strokeWidth="2.4" />
        <path d={band} fill={`url(#${pat})`} stroke={ui.ok} strokeWidth="1" />
        {fault && (
          <>
            <text x={tx(5e-3)} y={vy(1, 1.6)} fontSize={fs} fontWeight="800" fill={ui.bad}>rises to 1.2 V, then collapses: current limit hit</text>
            <text x={tx(5e-3)} y={vy(0, 4.4) + 14} fontSize={fs - 1} fontWeight="700" fill={ui.bad}>input sags</text>
            <text x={tx(10e-3)} y={mid + 4} fontSize={fs - 1} fill={ui.ink2}>no clock, no reset release</text>
          </>
        )}
        {!fault && (
          <>
            <line x1={tx(railValidAt)} x2={tx(resetAt)} y1={vy(2, 3.3) - 2} y2={vy(2, 3.3) - 2} stroke={ui.blue} strokeWidth="1.2" />
            {resetAt - railValidAt > 6e-3 && (
              <text x={(tx(railValidAt) + tx(resetAt)) / 2} y={vy(2, 3.3) - 6} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.blue}>{ms(resetAt - railValidAt)}</text>
            )}
            <DragHandle
              svgRef={svgRef}
              x={tx(resetAt)}
              y={vy(2, 1.65)}
              axis="x"
              label="Reset release time"
              valueText={`${ms(resetAt)}; ${v.ok ? 'safe' : 'too early'}`}
              onDrag={({ x }) => setResetAt(clampT(tx.invert(x)))}
              onStep={(dir, big) => setResetAt(clampT(resetAt + dir * (big ? 5e-3 : 1e-3)))}
            >
              <circle r="15" fill={v.ok ? ui.accent : ui.bad} opacity="0.22" className="fk-drag__halo" />
              <rect x="-6" y="-11" width="12" height="22" rx="4" fill={v.ok ? ui.accent : ui.bad} stroke="#fff" strokeWidth="2" />
            </DragHandle>
          </>
        )}
      </svg>
      <div className={`fk-panel fk-panel--${tone === 'good' ? 'ok' : 'bad'}`} aria-live="polite">
        <p>{message}</p>
      </div>
    </FigureFrame>
  );
}
