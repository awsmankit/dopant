import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { amdahl, layoutFlame, PROFILE } from './perfModel.js';

// Aha: a box's width is its share of the run, and that share caps what speeding it up can save.
// Making gelu ten times faster saves almost nothing; the wide matmul box is where effort pays.

const BOXES = layoutFlame(PROFILE);
const DEPTH = Math.max(...BOXES.map((b) => b.depth)) + 1;
const FACTORS = [1, 1.5, 2, 3, 4, 5, 10];
const WARM = ['#f0a25c', '#e8833a', '#f3b76b', '#de6b2c', '#f6c983'];

export default function ProfileHotspot() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [sel, setSel] = useState('gelu');
  const [k, setK] = useState(10);
  const box = BOXES.find((b) => b.name === sel);
  const speed = amdahl(box.share, k);
  const after = 1 / speed;

  const W = narrow ? 380 : 680;
  const fs = narrow ? 13 : 13;
  const L = 14;
  const R = 14;
  const xs = linear([0, 1], [L, W - R]);
  const rowH = 30;
  const top = 34;
  const rowY = (d) => top + (DEPTH - 1 - d) * rowH;
  const graphBottom = top + DEPTH * rowH;
  const barY = graphBottom + 64;
  const H = barY + 58;

  const x0 = xs(box.x0);
  const fullW = xs(box.x0 + box.share) - x0;
  const fastW = fullW / k;
  const snapK = (v) => FACTORS.reduce((b, c) => (Math.abs(Math.log(c / v)) < Math.abs(Math.log(b / v)) ? c : b), 1);
  const stepK = (d) => setK((f) => FACTORS[Math.max(0, Math.min(FACTORS.length - 1, FACTORS.indexOf(f) + d))]);
  const pct = (v) => `${Number((v * 100).toFixed(1))} %`;

  return (
    <FigureFrame
      title="A flame graph shows where to spend effort"
      kind="interactive"
      hint="Click a box to pick a function, then drag the orange edge of that box to the left to make the function faster. Compare gelu with matmul."
      caption="Each box is a function; it sits on top of the function that called it, and its width is the share of samples in which it was running. Making a narrow box ten times faster saves almost nothing; the widest boxes are the hot spots."
      illustrative="an invented profile of one training step on a CPU. Boxes are ordered alphabetically, not by time, as in a real flame graph."
      description={`Flame graph: main 100 %, train_step 95 %; above it backward 40 %, forward 50 %, optimizer 5 %; above forward gelu 7 %, layernorm 8 %, matmul 35 %; above matmul gemm_kernel 33 %. Selected: ${sel}, ${pct(box.share)} of the run, made ${k}× faster: the whole run takes ${pct(after)} of the time, a speedup of ${speed.toFixed(2)}×.`}
      controls={
        <>
          <Readout label="Function" value={`${sel} (${pct(box.share)})`} />
          <Readout label="Made faster by" value={`${k}×`} />
          <Readout label="Whole run" value={`${speed.toFixed(2)}× faster`} tone={speed < 1.1 ? 'bad' : 'good'} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Flame graph of a training step">
          <defs>
            <pattern id="flame-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="7" height="7" fill={ui.paper} />
              <line x1="0" y1="0" x2="0" y2="7" stroke={ui.ok} strokeWidth="2.5" />
            </pattern>
          </defs>
          <text x={L} y={18} fontSize={fs} fill={ui.ink2}>
            {narrow ? '↑ called functions sit on their caller' : '↑ each function sits on the function that called it · width = share of samples · order is alphabetical, not time'}
          </text>
          {BOXES.map((b, i) => {
            const bx = xs(b.x0);
            const bw = xs(b.x0 + b.share) - bx;
            const y = rowY(b.depth);
            const active = b.name === sel;
            const label = `${b.name} ${Math.round(b.share * 100)} %`;
            const fits = bw > label.length * fs * 0.56 + 6;
            const fitsName = bw > b.name.length * fs * 0.56 + 6;
            return (
              <g
                key={b.name}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`${b.name}, ${Math.round(b.share * 100)} % of samples`}
                onClick={() => setSel(b.name)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSel(b.name);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <rect x={bx + 0.5} y={y + 1} width={Math.max(0, bw - 1)} height={rowH - 2} rx="2" fill={WARM[i % WARM.length]} stroke={active ? ui.ink : 'none'} strokeWidth="2.5" />
                {active && k > 1 && <rect x={bx + fastW} y={y + 1} width={Math.max(0, bw - fastW)} height={rowH - 2} fill="url(#flame-hatch)" stroke={ui.ok} />}
                {(fits || fitsName) && (
                  <text x={bx + 5} y={y + rowH / 2 + 5} fontSize={fs} fontWeight={active ? 800 : 600} fill={ui.ink}>
                    {fits ? label : b.name}
                  </text>
                )}
              </g>
            );
          })}
          <DragHandle
            svgRef={svgRef}
            x={x0 + fastW}
            y={rowY(box.depth) + rowH / 2}
            axis="x"
            hitRadius={16}
            label={`Speed-up of ${sel}`}
            valueText={`${sel} ${k} times faster`}
            onDrag={({ x }) => setK(snapK(fullW / Math.max(1, x - x0)))}
            onStep={(d) => stepK(-d)}
          >
            <rect x={-4} y={-rowH / 2 - 3} width={8} height={rowH + 6} rx="3" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
          </DragHandle>
          <text x={L} y={graphBottom + 22} fontSize={fs} fill={ui.ink}>
            <tspan fontWeight="800">{sel}</tspan>: {pct(box.share)} of the run, {k}× faster
            {k > 1 ? <tspan fill={ui.ok}> saves {pct(box.share - box.share / k)}</tspan> : ''}
          </text>

          {/* the whole run */}
          <text x={L} y={barY - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Whole run: {pct(after)} of the time → <tspan fill={speed < 1.1 ? ui.bad : ui.ok}>{speed.toFixed(2)}× faster</tspan>
          </text>
          <rect x={xs(0)} y={barY} width={xs(1) - xs(0)} height={22} fill="url(#flame-hatch)" stroke={ui.ok} />
          <rect x={xs(0)} y={barY} width={xs(after) - xs(0)} height={22} fill={ui.ink2} />
          <text x={xs(0)} y={barY + 40} fontSize={fs - 1} fill={ui.ink2}>0</text>
          <text x={xs(1)} y={barY + 40} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>the original run</text>
        </svg>
      </div>
    </FigureFrame>
  );
}
