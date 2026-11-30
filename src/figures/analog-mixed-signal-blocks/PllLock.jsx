import { useEffect, useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { linear, log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { PLL, pllOutput, pllCanLock, refNoiseGainDb, loopBandwidthRule, simulatePll, lockTime } from './amsModel.js';
import { Box, Arrow } from './amsParts.jsx';
import { useParentWidth, fmtHz } from './amsUtil.js';

// Aha: the loop drags the VCO until the divided output matches the reference, so the output is
// exactly N × Fref; if the VCO cannot reach that frequency, the loop never locks.

const T_MAX = 1.6e-6; // seconds shown on the plot
const F_LO = 8e9;
const F_HI = 22e9;
const ANIM_MS = 2400;

function layout(narrow) {
  if (narrow) {
    return {
      W: 420, H: 480, cy: 64, bh: 48, fs: 14,
      ref: { x: 6, w: 80 }, pfd: { x: 104, w: 70 }, filt: { x: 190, w: 92 }, vco: { x: 298, w: 56 },
      outX: 412, tap: 380, fbY: 142, div: { x: 190, w: 92, y: 120, h: 44 }, nTrack: [176, 300, 190], refTrack: [16, 76, 116],
      plot: { l: 54, r: 408, t: 250, b: 420 },
    };
  }
  return {
    W: 760, H: 480, cy: 70, bh: 50, fs: 13,
    ref: { x: 16, w: 112 }, pfd: { x: 170, w: 100 }, filt: { x: 312, w: 122 }, vco: { x: 476, w: 86 },
    outX: 650, tap: 600, fbY: 150, div: { x: 330, w: 92, y: 126, h: 48 }, nTrack: [296, 456, 198], refTrack: [30, 116, 124],
    plot: { l: 70, r: 740, t: 250, b: 430 },
  };
}

export default function PllLock() {
  const svgRef = useRef(null);
  const narrow = useParentWidth(svgRef) < 560;
  const reduced = useReducedMotion();
  const L = layout(narrow);
  const [fref, setFref] = useState(100e6);
  const [n, setN] = useState(160);
  const [run, setRun] = useState({ fref: 100e6, n: 160, fStart: PLL.vcoMin, id: 0 });
  const [pAnim, setP] = useState(0);
  const p = reduced ? 1 : pAnim;

  const trace = useMemo(() => simulatePll({ fref: run.fref, n: run.n, fStart: run.fStart, cycles: T_MAX * run.fref }), [run]);
  const idx = Math.min(trace.length - 1, Math.max(0, Math.floor(p * (trace.length - 1))));
  const fNow = trace[idx].f;

  useEffect(() => {
    if (reduced) return undefined;
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const q = Math.min(1, Math.max(0, (t - t0) / ANIM_MS));
      setP(q);
      if (q < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, reduced]);

  const restart = (nf, nn) => {
    setFref(nf);
    setN(nn);
    setP(0);
    setRun((r) => ({ fref: nf, n: nn, fStart: fNow, id: r.id + 1 }));
  };

  const target = pllOutput(fref, n);
  const ok = pllCanLock(fref, n);
  const tLock = lockTime(trace, target);
  const tNow = trace[idx].t;
  const status = !ok ? 'cannot lock' : tLock !== null && tNow >= tLock ? `locked after ${(tLock * 1e6).toFixed(2)} µs` : 'locking…';

  const { plot: P } = L;
  const xs = linear([0, T_MAX], [P.l, P.r]);
  const ys = linear([F_LO, F_HI], [P.b, P.t]);
  const shown = trace.slice(0, idx + 1);
  const path = shown.map((q, i) => `${i ? 'L' : 'M'}${xs(q.t).toFixed(1)},${ys(q.f).toFixed(1)}`).join('');
  const targetY = ys(Math.min(F_HI, Math.max(F_LO, target)));

  const nx = log10([PLL.nMin, PLL.nMax], [L.nTrack[0], L.nTrack[1]]);
  const rx = linear([0, PLL.refs.length - 1], [L.refTrack[0], L.refTrack[1]]);
  const refIdx = PLL.refs.indexOf(fref);
  const { cy, bh, fs } = L;
  const top = cy - bh / 2;

  return (
    <FigureFrame
      title="A PLL locks the VCO to N × the reference"
      kind="interactive"
      hint="Drag the orange knob under ÷ N to change N, or the one under the reference to change its frequency, and watch the VCO lock."
      caption="The phase detector compares the reference with the VCO's output divided by N and nudges the VCO until they match. Then the output is exactly N × Fref. Ask for a frequency outside the VCO's range and the loop can only push it to the edge: it never locks."
      illustrative="the VCO range of 10 to 20 GHz and the loop's speed are invented; the loop is retuned for each N so it always settles in about 30 reference cycles, with the overshoot of a typical damped loop."
      description={`Reference ${fmtHz(fref)}, N = ${n}, target output ${fmtHz(target)}. The VCO is at ${fmtHz(Math.round(fNow / 1e6) * 1e6)}; status: ${status}. Reference noise reaches the output ${refNoiseGainDb(n).toFixed(1)} dB higher; a loop bandwidth of about ${fmtHz(loopBandwidthRule(fref))} by the factor-of-ten rule of thumb.`}
      controls={
        <>
          <Readout label="Target N × Fref" value={fmtHz(target)} tone={ok ? undefined : 'bad'} />
          <Readout label="Status" value={status} tone={ok ? (status.startsWith('locked') ? 'good' : undefined) : 'bad'} />
          <Readout label="Reference noise at output" value={`+${refNoiseGainDb(n).toFixed(1)} dB`} />
          <Readout label="Loop bandwidth, about Fref ÷ 10" value={fmtHz(loopBandwidthRule(fref))} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${L.W} ${L.H}`} role="group" aria-label="PLL block diagram and its output frequency over time" style={{ userSelect: 'none' }}>
        {/* forward path */}
        <Box x={L.ref.x} y={top} w={L.ref.w} h={bh} lines={['Reference', fmtHz(fref)]} fs={fs} />
        <Arrow pts={[[L.ref.x + L.ref.w, cy], [L.pfd.x, cy]]} />
        <Box x={L.pfd.x} y={top} w={L.pfd.w} h={bh} lines={['Phase', 'detector']} fs={fs} />
        <Arrow pts={[[L.pfd.x + L.pfd.w, cy], [L.filt.x, cy]]} />
        <Box x={L.filt.x} y={top} w={L.filt.w} h={bh} lines={narrow ? ['Pump +', 'loop filter'] : ['Charge pump', '+ loop filter']} fs={fs} />
        <Arrow pts={[[L.filt.x + L.filt.w, cy], [L.vco.x, cy]]} />
        <Box x={L.vco.x} y={top} w={L.vco.w} h={bh} lines={['VCO']} fs={fs + 1} fill="#f6c9a6" stroke={ui.accent} />
        <Arrow pts={[[L.vco.x + L.vco.w, cy], [L.outX, cy]]} color={ui.accent} width={2.6} />
        <text x={L.outX} y={cy - 12} textAnchor="end" fontSize={fs + 3} fontWeight="800" fill={ui.accent}>{fmtHz(Math.round(fNow / 1e7) * 1e7)}</text>
        {!narrow && (
          <>
            <text x={(L.pfd.x + L.pfd.w + L.filt.x) / 2} y={cy - 8} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>error</text>
            <text x={(L.filt.x + L.filt.w + L.vco.x) / 2} y={cy - 8} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>volts</text>
          </>
        )}

        {/* feedback path through the divider */}
        <circle cx={L.tap} cy={cy} r="3.5" fill={ui.ink} />
        <path d={`M${L.tap},${cy} L${L.tap},${L.fbY} L${L.div.x + L.div.w},${L.fbY}`} fill="none" stroke={ui.ink} strokeWidth="2" />
        <Box x={L.div.x} y={L.div.y} w={L.div.w} h={L.div.h} lines={['÷ N', `N = ${n}`]} fs={fs} fill="#fde3cc" stroke={ui.accent} />
        <Arrow pts={[[L.div.x, L.fbY], [L.pfd.x + L.pfd.w / 2, L.fbY], [L.pfd.x + L.pfd.w / 2, cy + bh / 2]]} />
        <text x={L.pfd.x + L.pfd.w / 2 + 6} y={L.fbY - 8} fontSize={fs - 1.5} fill={ui.ink}>
          {`${narrow ? '' : 'F_out ÷ N = '}${fmtHz(Math.round(fNow / n / 1e5) * 1e5)}`}
        </text>

        {/* N knob */}
        <line x1={L.nTrack[0]} x2={L.nTrack[1]} y1={L.nTrack[2]} y2={L.nTrack[2]} stroke={ui.grid} strokeWidth="5" strokeLinecap="round" />
        {[10, 100, 1000].map((v) => (
          <text key={v} x={nx(v)} y={L.nTrack[2] + 20} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{v}</text>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={nx(n)}
          y={L.nTrack[2]}
          axis="x"
          label="Divide ratio N"
          valueText={`N = ${n}, output ${fmtHz(target)}`}
          onDrag={({ x }) => {
            const v = Math.round(Math.min(PLL.nMax, Math.max(PLL.nMin, nx.invert(x))));
            if (v !== n) restart(fref, v);
          }}
          onStep={(dir, big) => restart(fref, Math.min(PLL.nMax, Math.max(PLL.nMin, n + dir * (big ? 10 : 1))))}
        />

        {/* reference knob */}
        <line x1={L.refTrack[0]} x2={L.refTrack[1]} y1={L.refTrack[2]} y2={L.refTrack[2]} stroke={ui.grid} strokeWidth="5" strokeLinecap="round" />
        {PLL.refs.map((f, i) => (
          <text key={f} x={rx(i)} y={L.refTrack[2] + 20} textAnchor="middle" fontSize={fs - 2.5} fill={ui.ink2}>{f / 1e6}</text>
        ))}
        <text x={rx(1)} y={L.refTrack[2] + 34} textAnchor="middle" fontSize={fs - 2.5} fill={ui.ink2}>MHz</text>
        <DragHandle
          svgRef={svgRef}
          x={rx(refIdx)}
          y={L.refTrack[2]}
          axis="x"
          label="Reference frequency"
          valueText={fmtHz(fref)}
          onDrag={({ x }) => {
            const i = Math.round(Math.min(PLL.refs.length - 1, Math.max(0, rx.invert(x))));
            if (PLL.refs[i] !== fref) restart(PLL.refs[i], n);
          }}
          onStep={(dir) => {
            const i = Math.min(PLL.refs.length - 1, Math.max(0, refIdx + dir));
            if (i !== refIdx) restart(PLL.refs[i], n);
          }}
        />

        {/* plot of the VCO frequency over time */}
        <rect x={P.l} y={ys(PLL.vcoMax)} width={P.r - P.l} height={ys(PLL.vcoMin) - ys(PLL.vcoMax)} fill={ui.blue} opacity="0.07" />
        {[PLL.vcoMin, PLL.vcoMax].map((f) => (
          <line key={f} x1={P.l} x2={P.r} y1={ys(f)} y2={ys(f)} stroke={ui.blue} strokeDasharray="5 4" opacity="0.6" />
        ))}
        <text x={P.l + 6} y={ys(PLL.vcoMin) - 6} fontSize={fs - 2} fill={ui.blue}>VCO can reach 10 to 20 GHz</text>
        {[10e9, 12e9, 14e9, 16e9, 18e9, 20e9].map((f) => (
          <text key={f} x={P.l - 6} y={ys(f) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{f / 1e9}</text>
        ))}
        <text x={P.l - 6} y={P.t - 10} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>GHz</text>
        {[0, 0.4e-6, 0.8e-6, 1.2e-6, 1.6e-6].map((t) => (
          <text key={t} x={xs(t)} y={P.b + 17} textAnchor={t === T_MAX ? 'end' : 'middle'} fontSize={fs - 2} fill={ui.ink2}>{`${(t * 1e6).toFixed(1)} µs`}</text>
        ))}
        <line x1={P.l} x2={P.r} y1={P.b} y2={P.b} stroke={ui.ink2} />
        <line x1={P.l} x2={P.l} y1={P.t} y2={P.b} stroke={ui.ink2} />
        <line x1={P.l} x2={P.r} y1={targetY} y2={targetY} stroke={ok ? ui.ok : ui.bad} strokeWidth="1.6" strokeDasharray="7 5" />
        <text x={P.r - 6} y={targetY + (target > 19e9 ? 16 : -6)} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={ok ? ui.ok : ui.bad}>
          {ok ? `target N × Fref = ${fmtHz(target)}` : `target ${fmtHz(target)}: out of the VCO's reach`}
        </text>
        <path d={path} fill="none" stroke={ui.accent} strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx={xs(trace[idx].t)} cy={ys(fNow)} r="4" fill={ui.accent} />
      </svg>
    </FigureFrame>
  );
}
