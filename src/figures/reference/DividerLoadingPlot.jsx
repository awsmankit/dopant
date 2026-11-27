import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10, linear, decadeTicks, si } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { DIVIDER, loadedOutput, errorPercent } from './dividerModel.js';

// Reference implementation for figure authors: a 2D interactive figure built only from the kit.
// The learner drags the dot along the curve itself; arrow keys move it a tenth of a decade (Shift: a
// whole decade). Position works on log10(RL) so every decade gets the same travel.
const W = 640;
const H = 300;
const M = { l: 56, r: 20, t: 18, b: 44 };
const RL_MIN = 1e3;
const RL_MAX = 1e7;

export default function DividerLoadingPlot() {
  const [logRl, setLogRl] = useState(5); // 100 kΩ
  const svgRef = useRef(null);
  const clampLog = (v) => Math.min(7, Math.max(3, v));
  const rl = 10 ** logRl;
  const vout = loadedOutput(rl);
  const err = errorPercent(rl);

  const x = log10([RL_MIN, RL_MAX], [M.l, W - M.r]);
  const y = linear([0, 5], [H - M.b, M.t]);
  const path = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 200; i++) {
      const r = 10 ** (3 + (4 * i) / 200);
      pts.push(`${i ? 'L' : 'M'}${x(r).toFixed(1)},${y(loadedOutput(r)).toFixed(1)}`);
    }
    return pts.join('');
  }, [x, y]);

  return (
    <FigureFrame
      title="A load pulls the divider's output down"
      kind="interactive"
      hint="Drag the orange dot along the curve. Where does the load stop mattering?"
      caption={`A 12 V divider (R1 = 15 kΩ, R2 = 10 kΩ) gives 4.8 V with nothing connected. Drag the load: it only stops mattering once it is far larger than R2.`}
      description={`Plot of the divider output against load resistance on a log axis from 1 kΩ to 10 MΩ. The output is 3.0 V at a 10 kΩ load, 4.53 V at 100 kΩ, 4.77 V at 1 MΩ, and approaches the unloaded 4.8 V as the load grows. The current setting is ${si(rl, 'Ω')}, giving ${vout.toFixed(2)} V, ${err.toFixed(1)} % below the unloaded value.`}
      controls={
        <>
          <Readout label="Load" value={si(rl, 'Ω')} />
          <Readout label="Output" value={`${vout.toFixed(2)} V`} />
          <Readout label="Below unloaded" value={`${err.toFixed(1)} %`} tone={err > 6 ? 'bad' : err < 1 ? 'good' : undefined} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Divider output voltage against load resistance">
        {decadeTicks(RL_MIN, RL_MAX).map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={M.t} y2={H - M.b} stroke={ui.grid} />
            <text x={x(t)} y={H - M.b + 18} textAnchor="middle" fontSize="12" fill={ui.ink2}>{si(t, 'Ω')}</text>
          </g>
        ))}
        {[0, 1, 2, 3, 4, 5].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke={ui.grid} />
            <text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill={ui.ink2}>{v} V</text>
          </g>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle" fontSize="12" fill={ui.ink2}>load resistance (log scale)</text>
        <line x1={M.l} x2={W - M.r} y1={y(DIVIDER.vin * 0.4)} y2={y(DIVIDER.vin * 0.4)} stroke={ui.ink2} strokeDasharray="5 4" />
        <text x={W - M.r - 4} y={y(4.8) - 6} textAnchor="end" fontSize="12" fill={ui.ink2}>unloaded 4.8 V</text>
        <line x1={x(DIVIDER.r2)} x2={x(DIVIDER.r2)} y1={M.t} y2={H - M.b} stroke={ui.blue} strokeDasharray="2 4" />
        <text x={x(DIVIDER.r2) + 6} y={H - M.b - 8} fontSize="12" fill={ui.blue}>load = R2</text>
        <path d={path} fill="none" stroke={ui.ink} strokeWidth="2.5" />
        <line x1={x(rl)} x2={x(rl)} y1={y(vout)} y2={H - M.b} stroke={ui.accent} strokeWidth="1.5" />
        <DragHandle
          svgRef={svgRef}
          x={x(rl)}
          y={y(vout)}
          axis="x"
          label="Load resistance"
          valueText={`${si(rl, 'Ω')}, output ${vout.toFixed(2)} volts`}
          onDrag={(p) => setLogRl(clampLog(Math.log10(x.invert(p.x))))}
          onStep={(dir, big) => setLogRl(clampLog(logRl + dir * (big ? 1 : 0.1)))}
        />
      </svg>
    </FigureFrame>
  );
}
