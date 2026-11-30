import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { RUNS, runStats } from './perfModel.js';

// Aha: one run says nothing about the spread, and the cold first run drags the mean up and inflates the
// spread. Dropping it and keeping many runs gives a tight, honest range for the mean.

const Y0 = 9.8;
const Y1 = 10.9;

export default function RunSpread() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [drop, setDrop] = useState(0); // runs discarded as warm-up
  const [done, setDone] = useState(RUNS.length); // runs made so far
  const kept = RUNS.slice(drop, done);
  const st = runStats(kept);
  const one = kept.length < 2;

  const W = narrow ? 380 : 680;
  const fs = narrow ? 14 : 13;
  const P = { l: 54, r: 34, t: 46, h: narrow ? 210 : 220 };
  const xs = linear([0.5, RUNS.length + 0.5], [P.l, W - P.r]);
  const ys = linear([Y0, Y1], [P.t + P.h, P.t]);
  const base = P.t + P.h;
  const H = base + 82;
  const clampY = (v) => Math.max(P.t, Math.min(base, v));

  const setD = (v) => setDrop(Math.max(0, Math.min(Math.min(5, done - 1), Math.round(v))));
  const setN = (v) => setDone(Math.max(drop + 1, Math.min(RUNS.length, Math.round(v))));
  const s3 = (v) => v.toFixed(3);

  return (
    <FigureFrame
      title="Warm up, repeat, report the spread"
      kind="interactive"
      hint="Drag the left tab to throw away the warm-up run, and drag the right tab to change how many runs you made. Watch the shaded range of the mean."
      caption="The first run is slow because nothing is warmed up yet. Dropping it, and keeping many runs, narrows the shaded band: the range where the true mean probably lies (95 % confidence). With one run there is no spread to report at all."
      illustrative="the twelve run times are the chapter's invented example. The band uses the t-distribution, which assumes the runs are independent and roughly normal."
      description={one
        ? `Only run ${drop + 1} is kept (${RUNS[drop]} s): one run has no spread, so nothing can be said about the noise.`
        : `Runs ${drop + 1} to ${done} kept (${st.n} runs): mean ${s3(st.mean)} s, median ${st.median.toFixed(2)} s, standard deviation ${s3(st.sd)} s, 95 % confidence interval of the mean ± ${s3(st.ci)} s.`}
      controls={
        <>
          <Readout label="Runs kept" value={st.n} />
          <Readout label="Mean" value={one ? '–' : `${s3(st.mean)} s`} />
          <Readout label="Median" value={one ? '–' : `${st.median.toFixed(2)} s`} />
          <Readout label="Standard deviation" value={one ? 'unknown' : `${s3(st.sd)} s`} tone={one ? 'bad' : undefined} />
          <Readout label="95 % range of the mean" value={one ? 'unknown' : `± ${s3(st.ci)} s`} tone={one ? 'bad' : st.ci < 0.1 ? 'good' : undefined} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Run times of twelve runs">
          {[9.8, 10, 10.2, 10.4, 10.6, 10.8].map((v) => (
            <g key={v}>
              <line x1={P.l} x2={W - P.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
              <text x={P.l - 6} y={ys(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v.toFixed(1)}</text>
            </g>
          ))}
          <text x={14} y={P.t + P.h / 2} textAnchor="middle" fontSize={fs} fill={ui.ink2} transform={`rotate(-90 14 ${P.t + P.h / 2})`}>run time (s)</text>
          {/* kept window */}
          <rect x={xs(drop + 0.5)} y={P.t} width={xs(done + 0.5) - xs(drop + 0.5)} height={P.h} fill={ui.paper} opacity="0.6" />
          {!one && (
            <g>
              <rect x={xs(drop + 0.5)} y={clampY(ys(st.mean + st.ci))} width={xs(done + 0.5) - xs(drop + 0.5)} height={clampY(ys(st.mean - st.ci)) - clampY(ys(st.mean + st.ci))} fill={ui.blue} opacity="0.16" />
              <line x1={xs(drop + 0.5)} x2={xs(done + 0.5)} y1={ys(st.mean)} y2={ys(st.mean)} stroke={ui.blue} strokeWidth="2.5" />
            </g>
          )}
          {one && (
            <text x={(P.l + W - P.r) / 2} y={P.t + 30} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.bad}>
              One run: no spread, so no way to tell signal from noise
            </text>
          )}
          {RUNS.map((t, i) => {
            const n = i + 1;
            const isKept = i >= drop && i < done;
            const notRun = i >= done;
            return (
              <g key={n}>
                <circle cx={xs(n)} cy={ys(t)} r={narrow ? 7 : 6} fill={isKept ? ui.ink : 'none'} stroke={notRun ? ui.grid : ui.ink2} strokeWidth="1.5" strokeDasharray={notRun ? '2 2' : undefined} />
                <text x={xs(n)} y={base + 16} textAnchor="middle" fontSize={fs - 1} fill={notRun ? ui.grid : ui.ink2}>{n}</text>
              </g>
            );
          })}
          {!one && (
            <text x={xs(done + 0.5) - 4} y={clampY(ys(st.mean + st.ci)) - 6} textAnchor="end" fontSize={fs} fontWeight="800" fill={ui.blue} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
                mean {st.mean.toFixed(2)} ± {st.ci.toFixed(2)} s
              </text>
          )}
          <text x={xs(1) + 12} y={ys(RUNS[0]) + 4} fontSize={fs - 1} fill={ui.ink2}>
            {narrow ? 'cold' : 'first run: cold caches'}
          </text>
          <text x={P.l - 6} y={base + 18} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>run</text>
          {/* tabs */}
          <line x1={xs(drop + 0.5)} x2={xs(drop + 0.5)} y1={P.t - 14} y2={base} stroke={ui.accent} strokeWidth="2" strokeDasharray="5 3" />
          <line x1={xs(done + 0.5)} x2={xs(done + 0.5)} y1={P.t} y2={base + 26} stroke={ui.accent} strokeWidth="2" strokeDasharray="5 3" />
          <DragHandle
            svgRef={svgRef}
            x={xs(drop + 0.5)}
            y={P.t - 24}
            axis="x"
            label="Warm-up runs discarded"
            valueText={`${drop} warm-up run${drop === 1 ? '' : 's'} discarded`}
            onDrag={({ x }) => setD(xs.invert(x) - 0.5)}
            onStep={(d) => setD(drop + d)}
          >
            <rect x={-30} y={-11} width={60} height={22} rx="6" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
            <text y={5} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill="#fff">drop {drop}</text>
          </DragHandle>
          <DragHandle
            svgRef={svgRef}
            x={xs(done + 0.5)}
            y={base + 44}
            axis="x"
            label="Runs made"
            valueText={`${done} runs made`}
            onDrag={({ x }) => setN(xs.invert(x) - 0.5)}
            onStep={(d) => setN(done + d)}
          >
            <rect x={-30} y={-11} width={60} height={22} rx="6" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
            <text y={5} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill="#fff">{done} runs</text>
          </DragHandle>
        </svg>
      </div>
    </FigureFrame>
  );
}
