import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Toggle } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear, log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { offloadRun } from './perfModel.js';

// Aha: an accelerator shrinks only the part it runs. The rest of the program (and the time spent moving
// data) stays, so even an infinitely fast accelerator cannot beat 1 ÷ (1 − p).

const TOTAL = 10; // seconds, the chapter's example program
const TRANSFER = 0.5;
const FACTORS = [1, 2, 3, 5, 10, 20, 30, 50, 100];
const SERIAL = ui.ink2;
const KERNEL = ui.blue;

export default function AmdahlOffload() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [pc, setPc] = useState(70); // per cent of the run that is matrix maths
  const [factor, setFactor] = useState(20);
  const [move, setMove] = useState(true);
  const p = pc / 100;
  const r = offloadRun({ total: TOTAL, p, factor, transfer: move ? TRANSFER : 0 });

  const W = narrow ? 380 : 680;
  const fs = narrow ? 14 : 13;
  const L = 16;
  const xs = linear([0, TOTAL], [L, W - 16]);
  const rowH = 28;
  const rows = [36, 118, 200];
  const rulerY = 292;
  const fx = log10([1, 100], [L + 20, W - 36]);
  const H = rulerY + 46;

  const setP = (v) => setPc(Math.max(5, Math.min(95, Math.round(v))));
  const snapF = (v) => FACTORS.reduce((b, c) => (Math.abs(Math.log(c / v)) < Math.abs(Math.log(b / v)) ? c : b), 1);
  const stepF = (d) => setFactor((f) => FACTORS[Math.max(0, Math.min(FACTORS.length - 1, FACTORS.indexOf(f) + d))]);
  const s1 = (v) => (v >= 10 || Number.isInteger(v) ? v.toFixed(v >= 10 ? 1 : 0) : v.toFixed(2));
  const sec = (v) => `${Number(v.toFixed(2))} s`;

  const bar = (y, parts) => {
    let t = 0;
    return parts.map(([len, fill, label, id]) => {
      const x0 = xs(t);
      t += len;
      const w = xs(t) - x0;
      return (
        <g key={id}>
          <rect x={x0} y={y} width={Math.max(0, w)} height={rowH} fill={fill} stroke={ui.paper} strokeWidth="1" />
          {label && w > label.length * (fs * 0.55) + 8 && (
            <text x={x0 + w / 2} y={y + rowH / 2 + 5} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill="#fff">
              {label}
            </text>
          )}
        </g>
      );
    });
  };

  return (
    <FigureFrame
      title="Offload to an accelerator: the part you leave behind sets the limit"
      kind="interactive"
      hint="Drag the orange edge in the top bar to change how much of the run is matrix maths, and drag the marker on the speed scale to make the accelerator faster."
      caption={`Only the blue part gets faster. The brown part, and the time to move data, stay, so with ${pc} % of the run on the accelerator the whole program can never run more than ${s1(r.best)}× faster.`}
      illustrative="a 10 s program as in the chapter's example; the data transfer is a fixed 0.5 s and nothing overlaps."
      description={`A ${TOTAL} s program: ${sec(r.serial)} the accelerator cannot run and ${sec(TOTAL * p)} of matrix maths. With an accelerator ${factor}× faster the maths takes ${sec(r.kernel)}${move ? `, plus ${TRANSFER} s to move data` : ''}: ${sec(r.time)} in total, a speedup of ${r.speedup.toFixed(2)}×. Even an infinitely fast accelerator leaves ${sec(r.serial + r.transfer)}, a limit of ${r.best.toFixed(2)}×.`}
      controls={
        <>
          <Toggle label={`Count ${TRANSFER} s to move data to and from the accelerator`} checked={move} onChange={setMove} />
          <Readout label="Speedup" value={`${r.speedup.toFixed(2)}×`} />
          <Readout label="Limit, infinitely fast" value={`${r.best.toFixed(2)}×`} tone="bad" />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Time bars before and after offloading">
          <defs>
            <pattern id="offload-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="#e9cfa2" />
              <line x1="0" y1="0" x2="0" y2="8" stroke={ui.ink2} strokeWidth="3" />
            </pattern>
          </defs>

          <text x={L} y={rows[0] - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>CPU only: {TOTAL} s</text>
          {bar(rows[0], [[r.serial, SERIAL, 'everything else', 'a'], [TOTAL * p, KERNEL, `matrix maths ${pc} %`, 'b']])}
          <DragHandle
            svgRef={svgRef}
            x={xs(r.serial)}
            y={rows[0] + rowH / 2}
            axis="x"
            label="Share of the run that is matrix maths"
            valueText={`${pc} % matrix maths`}
            onDrag={({ x }) => setP(100 - (xs.invert(x) / TOTAL) * 100)}
            onStep={(d, big) => setP(pc - d * (big ? 10 : 1))}
          >
            <rect x={-6} y={-rowH / 2 - 6} width={12} height={rowH + 12} rx="4" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          </DragHandle>

          <text x={L} y={rows[1] - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>
            {narrow ? 'Accelerator' : 'With an accelerator'} {factor}× faster: {sec(r.time)} →{' '}
            <tspan fill={ui.accent}>{r.speedup.toFixed(2)}×{narrow ? '' : ' faster'}</tspan>
          </text>
          {bar(rows[1], [
              [r.serial, SERIAL, 'everything else', 'a'],
              [r.transfer, 'url(#offload-hatch)', '', 't'],
              [r.kernel, KERNEL, 'maths', 'k'],
            ])}
          {move && (
            <text x={xs(r.serial + r.transfer / 2)} y={rows[1] + rowH + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
              move data
            </text>
          )}
          <line x1={xs(r.time)} x2={xs(r.time)} y1={rows[1] - 4} y2={rows[1] + rowH + 4} stroke={ui.ink} strokeWidth="1.5" />

          <text x={L} y={rows[2] - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Infinitely fast accelerator: {sec(r.serial + r.transfer)} →{' '}
            <tspan fill={ui.bad}>at most {r.best.toFixed(2)}×</tspan>
          </text>
          {bar(rows[2], [[r.serial, SERIAL, 'everything else', 'a'], [r.transfer, 'url(#offload-hatch)', '', 't']])}
          <rect x={xs(r.serial + r.transfer)} y={rows[2]} width={Math.max(0, xs(TOTAL) - xs(r.serial + r.transfer))} height={rowH} fill="none" stroke={ui.ink2} strokeDasharray="4 4" />
          <text x={xs(TOTAL) - 6} y={rows[2] + rowH / 2 + 5} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>
            {narrow ? 'saved' : 'time saved'}
          </text>

          {/* accelerator speed scale */}
          <text x={L} y={rulerY - 22} fontSize={fs} fontWeight="800" fill={ui.ink}>Accelerator speed on the maths</text>
          <line x1={fx(1)} x2={fx(100)} y1={rulerY} y2={rulerY} stroke={ui.ink2} strokeWidth="2" />
          {FACTORS.filter((f) => !narrow || [1, 2, 5, 10, 20, 50, 100].includes(f)).map((f) => (
            <g key={f}>
              <line x1={fx(f)} x2={fx(f)} y1={rulerY - 5} y2={rulerY + 5} stroke={ui.ink2} />
              <text x={fx(f)} y={rulerY + 22} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{f}×</text>
            </g>
          ))}
          <DragHandle
            svgRef={svgRef}
            x={fx(factor)}
            y={rulerY}
            axis="x"
            label="Accelerator speed"
            valueText={`${factor} times faster`}
            onDrag={({ x }) => setFactor(snapF(fx.invert(Math.max(fx(1), Math.min(fx(100), x)))))}
            onStep={(d) => stepF(d)}
          />
        </svg>
      </div>
    </FigureFrame>
  );
}
