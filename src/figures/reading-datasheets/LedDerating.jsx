import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { useNarrow } from './useNarrow.js';
import { LED, ledMaxCurrent, ledMaxTemp } from './datasheetModel.js';

// The Vishay TLHR5400 red LED's current limit against air temperature (document 83012, Fig. 1),
// redrawn. Drag the operating point (air temperature, LED current): under the line the LED is inside
// its rating; above it, it is not. Guide marks read the two answers off the graph: the most current
// at this temperature, and the hottest air for this current.

const H = 340;
const I_TOP = 40;
function layout(narrow) {
  const W = narrow ? 380 : 560;
  const M = { l: narrow ? 44 : 58, r: narrow ? 14 : 24, t: 26, b: 54 };
  return { W, M, xs: linear([0, 100], [M.l, W - M.r]), ys: linear([0, I_TOP], [H - M.b, M.t]) };
}
const PRESETS = [
  { t: 25, i: 20, label: '20 mA at 25 °C' },
  { t: 80, i: 20, label: '20 mA at 80 °C' },
  { t: 85, i: 10, label: '10 mA at 85 °C' },
];
const clampT = (t) => Math.min(100, Math.max(0, Math.round(t)));
const clampI = (i) => Math.min(I_TOP, Math.max(0, Math.round(i * 2) / 2));
const fmtI = (i) => `${Number(i.toFixed(1))} mA`;
const fmtT = (t) => `${Number(t.toFixed(1))} °C`;

export default function LedDerating() {
  const svgRef = useRef(null);
  const [boxRef, narrow] = useNarrow();
  const { W, M, xs, ys } = layout(narrow);
  const [pt, setPt] = useState({ t: 80, i: 20 });
  const { t, i } = pt;
  const iMax = ledMaxCurrent(t);
  const tMax = ledMaxTemp(i);
  const ok = i <= iMax + 1e-9;
  const verdictText = ok ? 'Inside the rating' : i > LED.ifMax ? 'Over 30 mA at any temperature' : 'Too much current for this air temperature';
  const line = [
    [0, LED.ifMax],
    [LED.tFlat, LED.ifMax],
    [LED.tjMax, 0],
  ];
  const area = [[0, 0], ...line].map(([a, b]) => `${xs(a)},${ys(b)}`).join(' ');

  const onKeyDown = (e) => {
    const big = e.shiftKey;
    const moves = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] };
    if (!(e.key in moves)) return;
    e.preventDefault();
    const [dt, di] = moves[e.key];
    setPt((p) => ({ t: clampT(p.t + dt * (big ? 5 : 1)), i: clampI(p.i + di * (big ? 4 : 1)) }));
  };

  return (
    <FigureFrame
      title="Reading a limit off the LED's derating graph"
      kind="interactive"
      hint="Drag the orange dot to an air temperature and a current, or use the arrow keys (left and right for °C, up and down for mA)."
      caption="Under the line the LED is inside its rating. 30 mA is allowed only up to 65 °C; at 80 °C the line allows about 17 mA, so 20 mA is too much there."
      description={`Vishay TLHR5400 red LED, maximum DC current against ambient temperature (Fig. 1 of document 83012): 30 mA from 0 °C to 65 °C, then a straight line down to 0 mA at 100 °C. Operating point ${fmtT(t)}, ${fmtI(i)}: ${verdictText}. Most current at this temperature: ${fmtI(iMax)}.${tMax !== null ? ` Hottest air for this current: ${fmtT(tMax)}.` : ''}`}
      controls={
        <>
          <Readout label={ok ? 'In rating' : 'Out of rating'} value={`${fmtT(t)}, ${fmtI(i)}`} tone={ok ? 'good' : 'bad'} />
          <Readout label="Most current at this temperature" value={fmtI(iMax)} />
          <Readout label="Hottest air for this current" value={tMax !== null ? fmtT(tMax) : 'none: over 30 mA'} />
          {PRESETS.map((p) => (
            <Button key={p.label} onClick={() => setPt({ t: p.t, i: p.i })}>{p.label}</Button>
          ))}
        </>
      }
    >
      <div ref={boxRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="LED maximum current against air temperature">
          {[0, 10, 20, 30, 40].map((v) => (
            <g key={`y${v}`}>
              <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
              <text x={M.l - 8} y={ys(v) + 4} textAnchor="end" fontSize="12.5" fill={ui.ink2}>{v}</text>
            </g>
          ))}
          {[0, 20, 40, 65, 80, 100].map((v) => (
            <g key={`x${v}`}>
              <line x1={xs(v)} x2={xs(v)} y1={H - M.b} y2={H - M.b + 5} stroke={ui.ink2} />
              <text x={xs(v)} y={H - M.b + 19} textAnchor="middle" fontSize="12.5" fontWeight={v === 65 ? 800 : 400} fill={ui.ink2}>{v}</text>
            </g>
          ))}
          <text x={(M.l + W - M.r) / 2} y={H - 12} textAnchor="middle" fontSize="13" fill={ui.ink}>air temperature around the LED, °C</text>
          <text x={M.l - 8} y={M.t - 10} fontSize="13" fill={ui.ink}>LED current, mA</text>

          <polygon points={area} fill={ui.ok} opacity="0.14" />
          <polyline points={line.map(([a, b]) => `${xs(a)},${ys(b)}`).join(' ')} fill="none" stroke={ui.ok} strokeWidth="3" />
          <circle cx={xs(LED.tFlat)} cy={ys(LED.ifMax)} r="4" fill={ui.ok} />
          <text x={xs(LED.tFlat) + 8} y={ys(LED.ifMax) - 8} fontSize="12" fontWeight="700" fill={ui.ok}>30 mA up to 65 °C</text>
          <circle cx={xs(LED.tjMax)} cy={ys(0)} r="4" fill={ui.ok} />
          <text x={xs(narrow ? 30 : 32)} y={ys(12)} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ok}>inside the rating</text>

          {/* guide lines from the operating point */}
          <line x1={xs(t)} x2={xs(t)} y1={ys(i)} y2={ys(0)} stroke={ui.accent} strokeDasharray="4 4" opacity="0.7" />
          <line x1={M.l} x2={xs(t)} y1={ys(i)} y2={ys(i)} stroke={ui.accent} strokeDasharray="4 4" opacity="0.7" />
          {Math.abs(ys(iMax) - ys(i)) > 24 && (
            <g>
              <circle cx={xs(t)} cy={ys(iMax)} r="5" fill="#fff" stroke={ui.ink} strokeWidth="2" />
              <text x={xs(t) + (t > 80 ? -9 : 9)} y={ys(iMax) + (iMax > i ? -8 : 18)} textAnchor={t > 80 ? 'end' : 'start'} fontSize="12.5" fontWeight="700" fill={ui.ink}>max {fmtI(iMax)}</text>
            </g>
          )}
          {tMax !== null && Math.abs(xs(tMax) - xs(t)) > 24 && (
            <g>
              <circle cx={xs(tMax)} cy={ys(i)} r="5" fill="#fff" stroke={ui.ink} strokeWidth="2" />
              <text x={xs(tMax) + (tMax < t ? -8 : 8)} y={ys(i) - 9} textAnchor={tMax < t ? 'end' : 'start'} fontSize="12.5" fontWeight="700" fill={ui.ink}>up to {fmtT(tMax)}</text>
            </g>
          )}
          <g onKeyDown={onKeyDown}>
            <DragHandle
              svgRef={svgRef}
              x={xs(t)}
              y={ys(i)}
              axis="xy"
              label="Operating point: air temperature and LED current"
              valueText={`${fmtT(t)}, ${fmtI(i)}, ${verdictText}`}
              onDrag={({ x, y }) => setPt({ t: clampT(xs.invert(x)), i: clampI(ys.invert(y)) })}
            >
              <circle r="12" fill={ok ? ui.accent : ui.bad} opacity="0.22" />
              <circle r="8" fill={ok ? ui.accent : ui.bad} stroke="#fff" strokeWidth="2" />
            </DragHandle>
          </g>
        </svg>
      </div>
    </FigureFrame>
  );
}
